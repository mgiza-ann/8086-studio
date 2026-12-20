/**
 * 8086 Studio - SmartLift 8086
 * Virtual Electromechanical Elevator Device connected to the Intel 8086 CPU via IOPortBus.
 *
 * Strictly enforces the hardware/software boundary:
 *   UI / Physics -> Input Ports (10h..1Ah) -> 8086 CPU (ascensor.asm) -> Output Ports (20h..29h) -> Actuators -> Physics
 *
 * UI clicks NEVER directly move the cabin or doors; they only latch virtual buttons or sensor states.
 */

import { VirtualIODevice, PortDescription } from '../core/IOPortBus';

export const SMARTLIFT_MAX_CAPACITY_KG = 450;
export const SMARTLIFT_FLOORS = [0, 1, 2, 3, 4] as const;
export type FloorNumber = 0 | 1 | 2 | 3 | 4;

export function formatFloorName(floor: number): string {
  return floor === 0 ? 'PB' : `P${floor}`;
}

export function formatFloorLabel(floor: number): string {
  return floor === 0 ? 'Planta Baja (PB)' : `Piso ${floor}`;
}

export const FLOOR_DIRECTORY: Record<FloorNumber, { code: string; area: string; wallTint: string }> = {
  0: { code: 'PB', area: 'Recepción', wallTint: '#525660' },
  1: { code: 'P1', area: 'Electrónica', wallTint: '#4d5563' },
  2: { code: 'P2', area: 'Microprocesadores', wallTint: '#4f525d' },
  3: { code: 'P3', area: 'Laboratorios', wallTint: '#4a555e' },
  4: { code: 'P4', area: 'Dirección', wallTint: '#55515b' },
};

export type PassengerState =
  | 'walking'
  | 'waiting'
  | 'entering'
  | 'inside'
  | 'traveling'
  | 'exiting'
  | 'arrived';

export interface Passenger {
  id: number;
  name: string;
  weight: number;
  originFloor: FloorNumber;
  destFloor: FloorNumber;
  state: PassengerState;
  /** 0..1 animation progress for walking / entering / exiting */
  progress: number;
  /** Time spent waiting inside before pressing cabin button */
  insideDelay: number;
  hasPressedHallCall: boolean;
  hasPressedCabinButton: boolean;
  shirtColor: string;
  pantsColor: string;
  hairColor: string;
  skinTone: string;
  accessory: 'backpack' | 'briefcase' | 'bag' | 'none';
  slotIndex: number; // visual horizontal slot inside cabin / hallway
}

export type FaultType =
  | 'none'
  | 'floor_sensor'
  | 'door_closed_sensor'
  | 'door_open_sensor'
  | 'obstacle'
  | 'overload'
  | 'motor_fault'
  | 'power_cut'
  | 'emergency_stop';

export interface SmartLiftFaults {
  floorSensorsDisabled: [boolean, boolean, boolean, boolean, boolean];
  doorClosedSensorDisabled: boolean;
  doorOpenSensorDisabled: boolean;
  obstacleActive: boolean;
  overloadInjected: boolean;
  motorFault: boolean;
  powerCut: boolean;
  emergencyStop: boolean;
}

export type MotorCommand = 0 | 1 | 2; // 0=stop, 1=up, 2=down
export type DoorCommand = 0 | 1 | 2;  // 0=stop, 1=open, 2=close

export interface SmartLiftState {
  // Continuous physical state
  cabinPos: number;        // 0.0 (PB) .. 4.0 (Piso 4)
  velocity: number;        // floors / sec (signed)
  doorOpen: number;        // 0.0 (closed) .. 1.0 (open)
  pulleyAngle: number;     // degrees
  virtualTicks: number;    // 16-bit virtual timer (10 ticks / sim sec)
  simTimeSec: number;

  // Latched input requests (cleared via ACK ports 27h..29h)
  cabinButtonsMask: number; // Port 10h (bits 0..4)
  hallUpMask: number;       // Port 11h (bits 0..3)
  hallDownMask: number;     // Port 12h (bits 1..4)

  // Momentary service inputs
  doorOpenButtonTimer: number;
  doorCloseButtonTimer: number;
  fanButtonPulse: boolean;
  cabinAlarmButton: boolean;
  resetRequested: boolean;

  // Actuators controlled exclusively via OUT ports (20h..26h)
  motorCommand: MotorCommand; // Port 20h
  doorCommand: DoorCommand;   // Port 21h
  displayFloor: number;       // Port 22h bits 0..3
  displayDirection: 0 | 1 | 2;// Port 22h bits 4..5 (0=idle, 1=up, 2=down)
  displayFault: boolean;      // Port 22h bit 6
  displayOverload: boolean;   // Port 22h bit 7
  lightMode: 0 | 1 | 2;       // Port 23h (0=off, 1=on, 2=emergency)
  alarmActive: boolean;       // Port 24h
  fanActive: boolean;         // Port 25h
  brakeApplied: boolean;      // Port 26h

  // Fault injection
  faults: SmartLiftFaults;

  // Passengers
  passengers: Passenger[];
  nextPassengerId: number;
  followedPassengerId: number | null;
  autoFollowEnabled: boolean;
  perspective: 'hallway' | 'cabin';
  viewedHallFloor: FloorNumber;

  // Derived sensor summary (computed live for UI convenience, identical to ports 13h..17h)
  totalWeightKg: number;
  capacityPercent: number;
  positionSensorMask: number;
  doorOpenSensor: boolean;
  doorClosedSensor: boolean;
  obstacleSensor: boolean;
  overloadSensor: boolean;
  upperLimitSensor: boolean;
  lowerLimitSensor: boolean;
  motionSensor: boolean;
  powerOk: boolean;
  doorStatusLabel: 'Cerrada' | 'Abierta' | 'Abriendo' | 'Cerrando';
}

export interface SmartLiftPerspectiveEvent {
  type: 'entered_cabin' | 'exited_cabin' | 'arrived_floor' | 'door_opened' | 'alarm_triggered';
  passengerId?: number;
  floor?: FloorNumber;
}

const AVATAR_PALETTES = [
  { shirt: '#3b82f6', pants: '#1e293b', hair: '#292524', skin: '#f1c27d', accessory: 'backpack' as const },
  { shirt: '#d946ef', pants: '#334155', hair: '#451a03', skin: '#ffdbac', accessory: 'bag' as const },
  { shirt: '#10b981', pants: '#1f2937', hair: '#18181b', skin: '#e0ac69', accessory: 'briefcase' as const },
  { shirt: '#f59e0b', pants: '#0f172a', hair: '#78350f', skin: '#f1c27d', accessory: 'backpack' as const },
  { shirt: '#06b6d4', pants: '#334155', hair: '#1c1917', skin: '#c68642', accessory: 'none' as const },
  { shirt: '#ef4444', pants: '#1e293b', hair: '#27272a', skin: '#ffdbac', accessory: 'bag' as const },
];

export const PORT_MAP = {
  // INPUTS (IN)
  CABIN_BUTTONS: 0x10,
  HALL_UP: 0x11,
  HALL_DOWN: 0x12,
  FLOOR_SENSORS: 0x13,
  WEIGHT_LO: 0x14,
  WEIGHT_HI: 0x15,
  DOOR_SAFETY_SENSORS: 0x16,
  EMERGENCY_POWER_RESET: 0x17,
  TIMER_LO: 0x18,
  TIMER_HI: 0x19,
  SERVICE_BUTTONS: 0x1a,

  // OUTPUTS (OUT)
  MOTOR_MAIN: 0x20,
  MOTOR_DOOR: 0x21,
  DISPLAY_IND: 0x22,
  LIGHTING: 0x23,
  ALARM: 0x24,
  FAN: 0x25,
  BRAKE: 0x26,
  ACK_CABIN: 0x27,
  ACK_HALL_UP: 0x28,
  ACK_HALL_DOWN_RESET: 0x29,
} as const;

export type SmartLiftListener = (state: SmartLiftState, event?: SmartLiftPerspectiveEvent) => void;

const QUICK_PASSENGER_ROSTER: [string, number][] = [
  ['Ana', 68],
  ['Mateo', 82],
  ['Sofía', 64],
  ['Diego', 78],
  ['Valeria', 62],
  ['Sebastián', 84],
  ['Camila', 66],
  ['Martín', 76],
  ['Isabella', 60],
  ['Lucas', 80],
  ['Paula', 65],
  ['Gabriel', 85],
];

export class SmartLiftDevice implements VirtualIODevice {
  public readonly id = 'smartlift-8086';
  public readonly name = 'SmartLift 8086';

  private state: SmartLiftState;
  private listeners: Set<SmartLiftListener> = new Set();
  private tickAccumulator: number = 0;

  constructor() {
    this.state = this.createInitialState();
  }

  private createInitialState(): SmartLiftState {
    // Matches the visual reference: Cabin parked at Floor 2, 150 / 450 kg (2 passengers inside),
    // waiting passengers in the building ready to interact, Brake active, Light on.
    const initialPassengers: Passenger[] = [
      {
        id: 1,
        name: 'Carlos',
        weight: 80,
        originFloor: 2,
        destFloor: 2,
        state: 'inside',
        progress: 1,
        insideDelay: 0,
        hasPressedHallCall: true,
        hasPressedCabinButton: true,
        shirtColor: '#60a5fa',
        pantsColor: '#1e293b',
        hairColor: '#1f2937',
        skinTone: '#e0ac69',
        accessory: 'none',
        slotIndex: 0,
      },
      {
        id: 2,
        name: 'Lucía',
        weight: 70,
        originFloor: 2,
        destFloor: 2,
        state: 'inside',
        progress: 1,
        insideDelay: 0,
        hasPressedHallCall: true,
        hasPressedCabinButton: true,
        shirtColor: '#e2a98f',
        pantsColor: '#27272a',
        hairColor: '#451a03',
        skinTone: '#ffdbac',
        accessory: 'bag',
        slotIndex: 1,
      },
    ];

    const s: SmartLiftState = {
      cabinPos: 2.0,
      velocity: 0,
      doorOpen: 0,
      pulleyAngle: 720,
      virtualTicks: 0,
      simTimeSec: 0,

      cabinButtonsMask: 0,
      hallUpMask: 0,
      hallDownMask: 0,

      doorOpenButtonTimer: 0,
      doorCloseButtonTimer: 0,
      fanButtonPulse: false,
      cabinAlarmButton: false,
      resetRequested: false,

      motorCommand: 0,
      doorCommand: 0,
      displayFloor: 2,
      displayDirection: 0,
      displayFault: false,
      displayOverload: false,
      lightMode: 1,
      alarmActive: false,
      fanActive: false,
      brakeApplied: true,

      faults: {
        floorSensorsDisabled: [false, false, false, false, false],
        doorClosedSensorDisabled: false,
        doorOpenSensorDisabled: false,
        obstacleActive: false,
        overloadInjected: false,
        motorFault: false,
        powerCut: false,
        emergencyStop: false,
      },

      passengers: initialPassengers,
      nextPassengerId: 3,
      followedPassengerId: 1,
      autoFollowEnabled: true,
      perspective: 'cabin',
      viewedHallFloor: 2,

      totalWeightKg: 150,
      capacityPercent: 33,
      positionSensorMask: 0x04,
      doorOpenSensor: false,
      doorClosedSensor: true,
      obstacleSensor: false,
      overloadSensor: false,
      upperLimitSensor: false,
      lowerLimitSensor: false,
      motionSensor: false,
      powerOk: true,
      doorStatusLabel: 'Cerrada',
    };

    this.recomputeDerived(s);
    return s;
  }

  public subscribe(listener: SmartLiftListener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(event?: SmartLiftPerspectiveEvent): void {
    const snap = this.getState();
    for (const listener of this.listeners) {
      listener(snap, event);
    }
  }

  public getState(): SmartLiftState {
    return {
      ...this.state,
      faults: {
        ...this.state.faults,
        floorSensorsDisabled: [...this.state.faults.floorSensorsDisabled] as [
          boolean,
          boolean,
          boolean,
          boolean,
          boolean
        ],
      },
      passengers: this.state.passengers.map(p => ({ ...p })),
    };
  }

  /**
   * Full scenario reset (resets physical building, cabin position, passengers and faults).
   */
  public resetScenario(): void {
    this.tickAccumulator = 0;
    this.state = this.createInitialState();
    this.emit();
  }

  /**
   * Maintenance RESET button: ONLY sets the virtual RESET input signal (Port 17h bit 2).
   * Does NOT teleport the cabin or directly clear CPU faults.
   */
  public pressMaintenanceReset(): void {
    this.state.resetRequested = true;
    // Also release latched STOP/alarm buttons if user clicks RESET? No—keep STOP independent
    // so Case 7 verifies safe recovery only when STOP=0 and Power=1!
    this.recomputeDerived(this.state);
    this.emit();
  }

  public setEmergencyStop(active: boolean): void {
    this.state.faults.emergencyStop = active;
    this.recomputeDerived(this.state);
    this.emit();
  }

  public toggleEmergencyStop(): void {
    this.setEmergencyStop(!this.state.faults.emergencyStop);
  }

  // --- UI VIRTUAL BUTTON INPUTS (ONLY LATCH INPUT PORTS, NEVER MOVE ELEVATOR) ---

  public pressCabinButton(floor: FloorNumber): void {
    this.state.cabinButtonsMask |= 1 << floor;
    this.emit();
  }

  public pressHallCall(floor: FloorNumber, direction: 'up' | 'down'): void {
    if (direction === 'up') {
      if (floor === 4) return; // Floor 4 has no UP button
      this.state.hallUpMask |= 1 << floor;
    } else {
      if (floor === 0) return; // PB has no DOWN button
      this.state.hallDownMask |= 1 << floor;
    }
    this.emit();
  }

  public pressDoorOpenButton(): void {
    this.state.doorOpenButtonTimer = 1.0;
    this.emit();
  }

  public pressDoorCloseButton(): void {
    this.state.doorCloseButtonTimer = 1.0;
    this.emit();
  }

  public pressCabinAlarmButton(): void {
    this.state.cabinAlarmButton = !this.state.cabinAlarmButton;
    this.emit();
  }

  public toggleFanRequest(): void {
    this.state.fanButtonPulse = !this.state.fanButtonPulse;
    this.emit();
  }

  // --- PERSPECTIVE CONTROLS (VISUAL ONLY, NEVER AFFECTS CPU CONTROL) ---

  public setPerspective(mode: 'hallway' | 'cabin'): void {
    this.state.perspective = mode;
    this.emit();
  }

  public setViewedHallFloor(floor: FloorNumber): void {
    this.state.viewedHallFloor = floor;
    this.emit();
  }

  public setAutoFollow(enabled: boolean): void {
    this.state.autoFollowEnabled = enabled;
    this.emit();
  }

  public setFollowedPassenger(passengerId: number | null): void {
    this.state.followedPassengerId = passengerId;
    if (passengerId !== null) {
      const p = this.state.passengers.find(x => x.id === passengerId);
      if (p) {
        if (p.state === 'inside' || p.state === 'traveling') {
          this.state.perspective = 'cabin';
        } else {
          this.state.perspective = 'hallway';
          this.state.viewedHallFloor = p.state === 'arrived' || p.state === 'exiting' ? p.destFloor : p.originFloor;
        }
      }
    }
    this.emit();
  }

  // --- FAULT INJECTION ---

  public setFault(faultType: FaultType, active: boolean, floorIndex: FloorNumber = 2): void {
    switch (faultType) {
      case 'floor_sensor':
        this.state.faults.floorSensorsDisabled[floorIndex] = active;
        break;
      case 'door_closed_sensor':
        this.state.faults.doorClosedSensorDisabled = active;
        break;
      case 'door_open_sensor':
        this.state.faults.doorOpenSensorDisabled = active;
        break;
      case 'obstacle':
        this.state.faults.obstacleActive = active;
        break;
      case 'overload':
        this.state.faults.overloadInjected = active;
        break;
      case 'motor_fault':
        this.state.faults.motorFault = active;
        break;
      case 'power_cut':
        this.state.faults.powerCut = active;
        break;
      case 'emergency_stop':
        this.state.faults.emergencyStop = active;
        break;
      case 'none':
        break;
    }
    this.recomputeDerived(this.state);
    this.emit();
  }

  public clearAllFaults(): void {
    this.state.faults = {
      floorSensorsDisabled: [false, false, false, false, false],
      doorClosedSensorDisabled: false,
      doorOpenSensorDisabled: false,
      obstacleActive: false,
      overloadInjected: false,
      motorFault: false,
      powerCut: false,
      emergencyStop: false,
    };
    this.recomputeDerived(this.state);
    this.emit();
  }

  // --- PASSENGER MANAGEMENT ---

  public addPassenger(
    name: string,
    weight: number,
    originFloor: FloorNumber,
    destFloor: FloorNumber,
    follow: boolean = false
  ): Passenger {
    const id = this.state.nextPassengerId++;
    const palette = AVATAR_PALETTES[(id - 1) % AVATAR_PALETTES.length];
    const safeWeight = Math.max(20, Math.min(250, Math.round(weight)));
    const p: Passenger = {
      id,
      name: name.trim() || `Pasajero ${id}`,
      weight: safeWeight,
      originFloor,
      destFloor,
      state: 'walking',
      progress: 0,
      insideDelay: 0,
      hasPressedHallCall: false,
      hasPressedCabinButton: false,
      shirtColor: palette.shirt,
      pantsColor: palette.pants,
      hairColor: palette.hair,
      skinTone: palette.skin,
      accessory: palette.accessory,
      slotIndex: (id - 1) % 4,
    };
    this.state.passengers.push(p);

    if (follow || this.state.autoFollowEnabled) {
      this.state.followedPassengerId = p.id;
      this.state.perspective = 'hallway';
      this.state.viewedHallFloor = originFloor;
    }

    this.recomputeDerived(this.state);
    this.emit();
    return p;
  }

  public removePassenger(id: number): void {
    this.state.passengers = this.state.passengers.filter(p => p.id !== id);
    if (this.state.followedPassengerId === id) {
      const next = this.state.passengers.find(p => p.state !== 'arrived');
      this.state.followedPassengerId = next ? next.id : null;
    }
    this.recomputeDerived(this.state);
    this.emit();
  }

  public clearCompletedPassengers(): void {
    this.state.passengers = this.state.passengers.filter(p => p.state !== 'arrived');
    this.recomputeDerived(this.state);
    this.emit();
  }

  /**
   * Adds one realistic named passenger on the cabin's current floor so the user can
   * click repeatedly to watch passengers board one-by-one until crossing 450 kg (overload).
   */
  public addQuickPassengerAtCurrentFloor(): Passenger {
    const prevPerspective = this.state.perspective;
    const prevFollowed = this.state.followedPassengerId;
    const currentFloor = Math.max(0, Math.min(4, Math.round(this.state.cabinPos))) as FloorNumber;
    const destFloor: FloorNumber = currentFloor === 4 ? 0 : ((currentFloor + 1) as FloorNumber);
    const idx = (this.state.nextPassengerId - 1) % QUICK_PASSENGER_ROSTER.length;
    const [name, weight] = QUICK_PASSENGER_ROSTER[idx];

    const p = this.addPassenger(name, weight, currentFloor, destFloor, false);
    // Preserve active perspective so user can watch people board from Cabina OR Pasillo without camera jump
    this.state.perspective = prevPerspective;
    this.state.followedPassengerId = prevFollowed;
    if (this.state.doorOpen >= 0.65 && Math.abs(this.state.velocity) < 0.02) {
      p.state = 'entering';
      p.progress = 0.25;
      p.hasPressedHallCall = true;
    } else {
      // Waiting right at the elevator door & immediately presses hall call button so 8086 opens doors
      p.state = 'waiting';
      p.progress = 0;
      p.hasPressedHallCall = true;
      if (destFloor > currentFloor) {
        this.state.hallUpMask |= 1 << currentFloor;
      } else {
        this.state.hallDownMask |= 1 << currentFloor;
      }
    }
    this.recomputeDerived(this.state);
    this.emit();
    return p;
  }

  /**
   * Lets one passenger currently inside the cabin step out onto the current floor
   * (ideal for naturally relieving an overload > 450 kg during a live demo).
   */
  public unloadOnePassenger(): boolean {
    const insideIdx = [...this.state.passengers]
      .reverse()
      .findIndex(p => p.state === 'inside' || p.state === 'traveling');
    if (insideIdx === -1) return false;
    const realIdx = this.state.passengers.length - 1 - insideIdx;
    const p = this.state.passengers[realIdx];
    const currentFloor = Math.max(0, Math.min(4, Math.round(this.state.cabinPos))) as FloorNumber;
    p.destFloor = currentFloor;
    p.state = this.state.doorOpen >= 0.45 ? 'exiting' : 'arrived';
    p.progress = this.state.doorOpen >= 0.45 ? 0 : 1;
    this.recomputeDerived(this.state);
    this.emit();
    return true;
  }

  public loadScenario(scenario: 'normal' | 'rush' | 'overload'): void {
    // Keep physical cabin position; replace passenger roster with a clean educational scenario
    this.state.passengers = [];
    this.state.nextPassengerId = 1;
    this.state.faults.overloadInjected = false;

    const currentFloor = Math.round(this.state.cabinPos) as FloorNumber;

    if (scenario === 'normal') {
      const origin: FloorNumber = currentFloor === 0 ? 1 : 0;
      const dest: FloorNumber = origin === 0 ? 3 : 4;
      const p1 = this.addPassenger('Elena', 64, origin, dest, true);
      this.state.followedPassengerId = p1.id;
      this.state.perspective = 'hallway';
      this.state.viewedHallFloor = origin;
    } else if (scenario === 'rush') {
      const p1 = this.addPassenger('Sofía', 62, 1, 4, true);
      this.addPassenger('Diego', 78, 3, 0, false);
      this.addPassenger('Valeria', 58, 4, 2, false);
      this.addPassenger('Mateo', 82, 0, 3, false);
      this.state.followedPassengerId = p1.id;
      this.state.perspective = 'hallway';
      this.state.viewedHallFloor = 1;
    } else if (scenario === 'overload') {
      // Spawn 7 realistic passengers (~505 kg total > 450 kg) on current floor
      // so the overload happens visibly and naturally through Port 14h-15h!
      const dest: FloorNumber = currentFloor === 4 ? 0 : 4;
      const group: [string, number][] = [
        ['Jorge', 78],
        ['Roberto', 82],
        ['Andrés', 74],
        ['Camila', 64],
        ['Valentina', 66],
        ['Sebastián', 76],
        ['Martín', 72],
      ];
      group.forEach(([name, kg], idx) => {
        const p = this.addPassenger(name, kg, currentFloor, dest, idx === 0);
        if (idx === 0) {
          this.state.followedPassengerId = p.id;
        }
      });
      this.state.perspective = 'hallway';
      this.state.viewedHallFloor = currentFloor;
    }
    this.recomputeDerived(this.state);
    this.emit();
  }

  // --- PHYSICS & SIMULATION TICK (DRIVEN BY SIMULATED CLOCK ONLY) ---

  public advancePhysics(dtSec: number): void {
    if (dtSec <= 0) return;
    const dt = Math.min(dtSec, 0.1); // clamp for numerical stability
    const s = this.state;
    let emittedEvent: SmartLiftPerspectiveEvent | undefined;

    s.simTimeSec += dt;
    this.tickAccumulator += dt * 10; // 10 virtual ticks per simulated second
    while (this.tickAccumulator >= 1) {
      this.tickAccumulator -= 1;
      s.virtualTicks = (s.virtualTicks + 1) & 0xFFFF;
    }

    // Decay momentary cabin door buttons
    if (s.doorOpenButtonTimer > 0) {
      s.doorOpenButtonTimer = Math.max(0, s.doorOpenButtonTimer - dt);
    }
    if (s.doorCloseButtonTimer > 0) {
      s.doorCloseButtonTimer = Math.max(0, s.doorCloseButtonTimer - dt);
    }

    const hasPower = !s.faults.powerCut;

    // 1. DOOR ACTUATOR PHYSICS (smooth ~2.2s glide for clear classroom visualization)
    const prevDoorOpen = s.doorOpen;
    if (hasPower) {
      const doorSpeed = 0.45; // full open/close in ~2.2s
      if (s.doorCommand === 1) {
        s.doorOpen = Math.min(1, s.doorOpen + doorSpeed * dt);
      } else if (s.doorCommand === 2) {
        // Physically stop door closing against obstacle if sensor triggers (CPU also orders reopen)
        if (!s.obstacleSensor) {
          s.doorOpen = Math.max(0, s.doorOpen - doorSpeed * dt);
        }
      }
    }
    if (prevDoorOpen < 0.98 && s.doorOpen >= 0.98) {
      emittedEvent = { type: 'door_opened', floor: Math.round(s.cabinPos) as FloorNumber };
    }

    // 2. MAIN TRACTION MOTOR & BRAKE PHYSICS (calm ~2.8s/floor glide for clear visualization)
    const maxSpeed = 0.36; // floors per second (~2.8s per floor)
    const accel = 0.72;
    const decel = 1.45;

    const canMotorDrive =
      hasPower &&
      !s.brakeApplied &&
      !s.faults.motorFault &&
      !s.faults.emergencyStop;

    if (canMotorDrive && s.motorCommand === 1) {
      s.velocity = Math.min(maxSpeed, s.velocity + accel * dt);
    } else if (canMotorDrive && s.motorCommand === 2) {
      s.velocity = Math.max(-maxSpeed, s.velocity - accel * dt);
    } else {
      // Decelerate to stop under brake/friction
      const brakeDecel = s.brakeApplied ? decel * 2.5 : decel;
      if (s.velocity > 0) {
        s.velocity = Math.max(0, s.velocity - brakeDecel * dt);
      } else if (s.velocity < 0) {
        s.velocity = Math.min(0, s.velocity + brakeDecel * dt);
      }
    }

    const prevPos = s.cabinPos;
    s.cabinPos = Math.max(0, Math.min(4, s.cabinPos + s.velocity * dt));

    // Mechanical end-stops at PB (0) and Floor 4 (4)
    if ((s.cabinPos <= 0 && s.velocity < 0) || (s.cabinPos >= 4 && s.velocity > 0)) {
      s.velocity = 0;
    }

    // Gentle mechanical floor leveling when stopped very close to a floor
    if (s.motorCommand === 0 && Math.abs(s.velocity) < 0.02) {
      const nearest = Math.round(s.cabinPos);
      const diff = nearest - s.cabinPos;
      if (Math.abs(diff) <= 0.08 && Math.abs(diff) > 0.001) {
        s.cabinPos += Math.sign(diff) * Math.min(Math.abs(diff), 0.4 * dt);
      }
    }

    const deltaPos = s.cabinPos - prevPos;
    s.pulleyAngle = (s.pulleyAngle + deltaPos * 360) % 36000;

    // 3. PASSENGER AUTOMATION (strictly communicates via virtual button ports)
    const cabinAtFloor = this.getAlignedFloor(s.cabinPos);
    const doorsReadyForBoarding = s.doorOpen >= 0.88 && Math.abs(s.velocity) < 0.02;

    for (const p of s.passengers) {
      if (p.state === 'walking') {
        p.progress = Math.min(1, p.progress + dt * 0.75);
        if (p.progress >= 1) {
          p.state = 'waiting';
          p.progress = 0;
          if (!p.hasPressedHallCall) {
            p.hasPressedHallCall = true;
            // Press the REAL exterior call button (up or down)
            if (p.destFloor > p.originFloor) {
              this.state.hallUpMask |= 1 << p.originFloor;
            } else if (p.destFloor < p.originFloor) {
              this.state.hallDownMask |= 1 << p.originFloor;
            } else {
              // Same floor fallback: call up unless on floor 4
              if (p.originFloor < 4) this.state.hallUpMask |= 1 << p.originFloor;
              else this.state.hallDownMask |= 1 << p.originFloor;
            }
          }
        }
      } else if (p.state === 'waiting') {
        // Re-assert call if somehow cleared before boarding and doors aren't open here
        if (cabinAtFloor === p.originFloor && doorsReadyForBoarding) {
          p.state = 'entering';
          p.progress = 0;
        }
      } else if (p.state === 'entering') {
        if (s.doorOpen >= 0.45) {
          p.progress = Math.min(1, p.progress + dt * 0.72);
          if (p.progress >= 1) {
            p.state = 'inside';
            p.progress = 1;
            p.insideDelay = 0.65;
            if (s.autoFollowEnabled && s.followedPassengerId === p.id) {
              s.perspective = 'cabin';
              emittedEvent = { type: 'entered_cabin', passengerId: p.id, floor: p.originFloor };
            }
          }
        }
      } else if (p.state === 'inside') {
        if (!p.hasPressedCabinButton) {
          p.insideDelay -= dt;
          if (p.insideDelay <= 0) {
            p.hasPressedCabinButton = true;
            // Press the REAL interior destination button (Port 10h)
            if (p.destFloor !== p.originFloor) {
              this.state.cabinButtonsMask |= 1 << p.destFloor;
            }
          }
        }
        if (Math.abs(s.velocity) > 0.03) {
          p.state = 'traveling';
        } else if (
          p.hasPressedCabinButton &&
          p.destFloor !== p.originFloor &&
          cabinAtFloor === p.destFloor &&
          doorsReadyForBoarding
        ) {
          p.state = 'exiting';
          p.progress = 0;
        }
      } else if (p.state === 'traveling') {
        if (Math.abs(s.velocity) < 0.02) {
          if (cabinAtFloor === p.destFloor && doorsReadyForBoarding) {
            p.state = 'exiting';
            p.progress = 0;
          } else {
            p.state = 'inside';
          }
        }
      } else if (p.state === 'exiting') {
        if (s.doorOpen >= 0.45) {
          p.progress = Math.min(1, p.progress + dt * 0.72);
          if (p.progress >= 1) {
            p.state = 'arrived';
            p.progress = 1;
            if (s.autoFollowEnabled && s.followedPassengerId === p.id) {
              s.viewedHallFloor = p.destFloor;
              s.perspective = 'hallway';
              emittedEvent = { type: 'exited_cabin', passengerId: p.id, floor: p.destFloor };
            }
          }
        }
      }
    }

    this.recomputeDerived(s);
    this.emit(emittedEvent);
  }

  private getAlignedFloor(pos: number): FloorNumber | null {
    const nearest = Math.round(pos);
    if (nearest >= 0 && nearest <= 4 && Math.abs(pos - nearest) <= 0.08) {
      return nearest as FloorNumber;
    }
    return null;
  }

  private recomputeDerived(s: SmartLiftState): void {
    const insideWeight = s.passengers.reduce((sum, p) => {
      if (p.state === 'inside' || p.state === 'traveling' || (p.state === 'entering' && p.progress >= 0.5)) {
        return sum + p.weight;
      }
      return sum;
    }, 0);

    s.totalWeightKg = insideWeight + (s.faults.overloadInjected ? 480 : 0);
    s.capacityPercent = Math.round((s.totalWeightKg / SMARTLIFT_MAX_CAPACITY_KG) * 100);
    s.powerOk = !s.faults.powerCut;

    // Position sensors (Port 13h): 00h between floors or if faulted or no power
    let posMask = 0;
    if (s.powerOk) {
      const aligned = this.getAlignedFloor(s.cabinPos);
      if (aligned !== null && !s.faults.floorSensorsDisabled[aligned]) {
        posMask = 1 << aligned;
      }
    }
    s.positionSensorMask = posMask;

    const passengerCrossing = s.passengers.some(
      p => (p.state === 'entering' || p.state === 'exiting') && p.progress > 0.1 && p.progress < 0.9
    );

    s.doorOpenSensor = s.powerOk && s.doorOpen >= 0.98 && !s.faults.doorOpenSensorDisabled;
    s.doorClosedSensor = s.powerOk && s.doorOpen <= 0.02 && !s.faults.doorClosedSensorDisabled;
    s.obstacleSensor = s.powerOk && (s.faults.obstacleActive || passengerCrossing);
    s.overloadSensor = s.powerOk && s.totalWeightKg > SMARTLIFT_MAX_CAPACITY_KG;
    s.upperLimitSensor = s.powerOk && s.cabinPos >= 3.96;
    s.lowerLimitSensor = s.powerOk && s.cabinPos <= 0.04;
    s.motionSensor = s.powerOk && Math.abs(s.velocity) > 0.03;

    if (s.doorOpen <= 0.02) s.doorStatusLabel = 'Cerrada';
    else if (s.doorOpen >= 0.98) s.doorStatusLabel = 'Abierta';
    else if (s.doorCommand === 1) s.doorStatusLabel = 'Abriendo';
    else s.doorStatusLabel = 'Cerrando';
  }

  // --- VirtualIODevice PORT INTERFACE ---

  public readPort8(port: number): number | undefined {
    const s = this.state;
    this.recomputeDerived(s);

    switch (port) {
      case PORT_MAP.CABIN_BUTTONS:
        return s.cabinButtonsMask & 0x1F;
      case PORT_MAP.HALL_UP:
        return s.hallUpMask & 0x0F;
      case PORT_MAP.HALL_DOWN:
        return s.hallDownMask & 0x1E;
      case PORT_MAP.FLOOR_SENSORS:
        return s.positionSensorMask & 0x1F;
      case PORT_MAP.WEIGHT_LO:
        return s.totalWeightKg & 0xFF;
      case PORT_MAP.WEIGHT_HI:
        return (s.totalWeightKg >> 8) & 0xFF;
      case PORT_MAP.DOOR_SAFETY_SENSORS: {
        let v = 0;
        if (s.doorOpenSensor) v |= 0x01;
        if (s.doorClosedSensor) v |= 0x02;
        if (s.obstacleSensor) v |= 0x04;
        if (s.overloadSensor) v |= 0x08;
        if (s.upperLimitSensor) v |= 0x10;
        if (s.lowerLimitSensor) v |= 0x20;
        if (s.motionSensor) v |= 0x40;
        return v;
      }
      case PORT_MAP.EMERGENCY_POWER_RESET: {
        let v = 0;
        if (s.faults.emergencyStop) v |= 0x01;
        if (s.powerOk) v |= 0x02;
        if (s.resetRequested) v |= 0x04;
        if (s.cabinAlarmButton) v |= 0x08;
        const anyFault =
          s.faults.motorFault ||
          s.faults.doorClosedSensorDisabled ||
          s.faults.doorOpenSensorDisabled ||
          s.faults.floorSensorsDisabled.some(Boolean);
        if (anyFault) v |= 0x10;
        return v;
      }
      case PORT_MAP.TIMER_LO:
        return s.virtualTicks & 0xFF;
      case PORT_MAP.TIMER_HI:
        return (s.virtualTicks >> 8) & 0xFF;
      case PORT_MAP.SERVICE_BUTTONS: {
        let v = 0;
        if (s.doorOpenButtonTimer > 0) v |= 0x01;
        if (s.doorCloseButtonTimer > 0) v |= 0x02;
        if (s.fanButtonPulse) v |= 0x04;
        return v;
      }
      default:
        return undefined;
    }
  }

  public readPort16(port: number): number | undefined {
    const s = this.state;
    this.recomputeDerived(s);
    if (port === PORT_MAP.WEIGHT_LO) {
      return s.totalWeightKg & 0xFFFF;
    }
    if (port === PORT_MAP.TIMER_LO) {
      return s.virtualTicks & 0xFFFF;
    }
    return undefined;
  }

  public writePort8(port: number, value: number): boolean {
    const s = this.state;
    const v = value & 0xFF;

    switch (port) {
      case PORT_MAP.MOTOR_MAIN: {
        const cmd = (v & 0x03) as MotorCommand;
        s.motorCommand = cmd === 1 || cmd === 2 ? cmd : 0;
        this.emit();
        return true;
      }
      case PORT_MAP.MOTOR_DOOR: {
        const cmd = (v & 0x03) as DoorCommand;
        s.doorCommand = cmd === 1 || cmd === 2 ? cmd : 0;
        this.emit();
        return true;
      }
      case PORT_MAP.DISPLAY_IND: {
        s.displayFloor = Math.min(4, v & 0x0F);
        const dirBits = (v >> 4) & 0x03;
        s.displayDirection = dirBits === 1 || dirBits === 2 ? dirBits : 0;
        s.displayFault = (v & 0x40) !== 0;
        s.displayOverload = (v & 0x80) !== 0;
        this.emit();
        return true;
      }
      case PORT_MAP.LIGHTING: {
        const lm = v & 0x03;
        s.lightMode = lm === 1 || lm === 2 ? lm : 0;
        this.emit();
        return true;
      }
      case PORT_MAP.ALARM: {
        const prev = s.alarmActive;
        s.alarmActive = (v & 0x01) !== 0;
        this.emit(!prev && s.alarmActive ? { type: 'alarm_triggered' } : undefined);
        return true;
      }
      case PORT_MAP.FAN: {
        s.fanActive = (v & 0x01) !== 0;
        this.emit();
        return true;
      }
      case PORT_MAP.BRAKE: {
        s.brakeApplied = (v & 0x01) !== 0;
        this.emit();
        return true;
      }
      case PORT_MAP.ACK_CABIN: {
        s.cabinButtonsMask &= ~(v & 0x1F);
        this.emit();
        return true;
      }
      case PORT_MAP.ACK_HALL_UP: {
        s.hallUpMask &= ~(v & 0x0F);
        this.emit();
        return true;
      }
      case PORT_MAP.ACK_HALL_DOWN_RESET: {
        s.hallDownMask &= ~(v & 0x1E);
        if ((v & 0x80) !== 0) {
          s.resetRequested = false;
          s.cabinAlarmButton = false;
        }
        this.emit();
        return true;
      }
      default:
        return false;
    }
  }

  public describePort(
    port: number,
    direction: 'IN' | 'OUT',
    value: number,
    width: 8 | 16
  ): PortDescription | undefined {
    const maskToFloors = (m: number) => {
      const list: string[] = [];
      for (let f = 0; f <= 4; f++) {
        if (m & (1 << f)) list.push(formatFloorName(f));
      }
      return list.length > 0 ? list.join(', ') : 'ninguno';
    };

    if (direction === 'IN') {
      switch (port) {
        case PORT_MAP.CABIN_BUTTONS:
          return {
            component: 'Botones cabina',
            description: `Botones interiores activos: ${maskToFloors(value)}`,
          };
        case PORT_MAP.HALL_UP:
          return {
            component: 'Llamadas subida ↑',
            description: `Llamadas exteriores ↑: ${maskToFloors(value)}`,
          };
        case PORT_MAP.HALL_DOWN:
          return {
            component: 'Llamadas bajada ↓',
            description: `Llamadas exteriores ↓: ${maskToFloors(value)}`,
          };
        case PORT_MAP.FLOOR_SENSORS: {
          if (value === 0) {
            return {
              component: 'Sensores de piso',
              description: 'Cabina entre pisos o sin señal de sensor de posición',
            };
          }
          const detected = maskToFloors(value);
          return {
            component: 'Sensores de piso',
            description: `Lectura de sensores: ${detected} detectado (bit activo = 1)`,
          };
        }
        case PORT_MAP.WEIGHT_LO:
          return {
            component: 'Sensor de peso',
            description:
              width === 16
                ? `Carga medida en cabina: ${value} / ${SMARTLIFT_MAX_CAPACITY_KG} kg`
                : `Peso (byte bajo): ${value} kg`,
          };
        case PORT_MAP.WEIGHT_HI:
          return {
            component: 'Sensor de peso',
            description: `Peso (byte alto): ${value} (x256 kg)`,
          };
        case PORT_MAP.DOOR_SAFETY_SENSORS: {
          const flags: string[] = [];
          if (value & 0x01) flags.push('Puerta abierta');
          if (value & 0x02) flags.push('Puerta cerrada');
          if (value & 0x04) flags.push('OBSTÁCULO');
          if (value & 0x08) flags.push('SOBRECARGA');
          if (value & 0x10) flags.push('Límite sup.');
          if (value & 0x20) flags.push('Límite inf.');
          if (value & 0x40) flags.push('En movimiento');
          return {
            component: 'Puertas / Seguridad',
            description: flags.length > 0 ? flags.join(' · ') : 'Puerta en tránsito, sin alertas',
          };
        }
        case PORT_MAP.EMERGENCY_POWER_RESET: {
          const parts: string[] = [];
          parts.push(value & 0x02 ? 'Energía OK' : 'CORTE ELÉCTRICO');
          if (value & 0x01) parts.push('STOP EMERGENCIA');
          if (value & 0x04) parts.push('RESET solicitado');
          if (value & 0x08) parts.push('Botón alarma');
          return {
            component: 'Seguridad / Energía',
            description: parts.join(' · '),
          };
        }
        case PORT_MAP.TIMER_LO:
        case PORT_MAP.TIMER_HI:
          return {
            component: 'Temporizador virtual',
            description: width === 16 ? `Reloj virtual: ${value} ticks` : `Reloj virtual (byte): ${value}`,
          };
        case PORT_MAP.SERVICE_BUTTONS: {
          const btns: string[] = [];
          if (value & 0x01) btns.push('Abrir puerta');
          if (value & 0x02) btns.push('Cerrar puerta');
          if (value & 0x04) btns.push('Ventilador');
          return {
            component: 'Botones servicio',
            description: btns.length > 0 ? btns.join(' · ') : 'Sin botones de servicio pulsados',
          };
        }
      }
    } else {
      switch (port) {
        case PORT_MAP.MOTOR_MAIN:
          return {
            component: 'Motor principal',
            description:
              value === 1
                ? 'Control del motor: 01h = SUBIR cabina'
                : value === 2
                ? 'Control del motor: 02h = BAJAR cabina'
                : 'Control del motor: 00h = motor detenido (sin movimiento)',
          };
        case PORT_MAP.MOTOR_DOOR:
          return {
            component: 'Motor de puertas',
            description:
              value === 1
                ? 'Motor puertas: 01h = ABRIR puertas'
                : value === 2
                ? 'Motor puertas: 02h = CERRAR puertas'
                : 'Motor puertas: 00h = detenido',
          };
        case PORT_MAP.DISPLAY_IND: {
          const fl = formatFloorName(Math.min(4, value & 0x0F));
          const dir = ((value >> 4) & 0x03) === 1 ? '↑' : ((value >> 4) & 0x03) === 2 ? '↓' : '•';
          const extra = `${value & 0x40 ? ' [FALLA]' : ''}${value & 0x80 ? ' [SOBRECARGA]' : ''}`;
          return {
            component: 'Pantalla digital',
            description: `Indicador actualizado: ${fl} ${dir}${extra}`,
          };
        }
        case PORT_MAP.LIGHTING:
          return {
            component: 'Iluminación cabina',
            description: value === 1 ? 'Luz encendida' : value === 2 ? 'Luz de emergencia' : 'Luz apagada',
          };
        case PORT_MAP.ALARM:
          return {
            component: 'Alarma',
            description: value & 1 ? 'Alarma ACTIVADA' : 'Alarma desactivada',
          };
        case PORT_MAP.FAN:
          return {
            component: 'Ventilador',
            description: value & 1 ? 'Ventilador encendido' : 'Ventilador apagado',
          };
        case PORT_MAP.BRAKE:
          return {
            component: 'Freno electromagnético',
            description: value & 1 ? 'Freno APLICADO (cabina bloqueada)' : 'Freno LIBERADO',
          };
        case PORT_MAP.ACK_CABIN:
          return {
            component: 'ACK Cabina',
            description: `Confirmación botón interior atendido: ${maskToFloors(value)}`,
          };
        case PORT_MAP.ACK_HALL_UP:
          return {
            component: 'ACK Pasillo ↑',
            description: `Confirmación llamada subida atendida: ${maskToFloors(value)}`,
          };
        case PORT_MAP.ACK_HALL_DOWN_RESET:
          return {
            component: 'ACK Pasillo ↓ / RESET',
            description:
              value & 0x80
                ? 'Confirmación de RESET de mantenimiento'
                : `Confirmación llamada bajada atendida: ${maskToFloors(value)}`,
          };
      }
    }
    return undefined;
  }

  public getSnapshot(): SmartLiftState {
    return this.getState();
  }

  public restoreSnapshot(snapshot: unknown): void {
    if (!snapshot || typeof snapshot !== 'object') return;
    const snap = snapshot as SmartLiftState;
    this.state = {
      ...snap,
      faults: {
        ...snap.faults,
        floorSensorsDisabled: [...snap.faults.floorSensorsDisabled] as [
          boolean,
          boolean,
          boolean,
          boolean,
          boolean
        ],
      },
      passengers: snap.passengers.map(p => ({ ...p })),
    };
    this.emit();
  }
}
