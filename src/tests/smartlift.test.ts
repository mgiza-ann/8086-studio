/**
 * 8086 Studio - SmartLift 8086 Test Suite
 * Verifies: IN/OUT opcodes & validation, FLAGS preservation, IOPortBus,
 * INT 21h/16h ASCII I/O, and real execution of src/programs/ascensor.asm across all 7 fault cases.
 */

import { describe, it, expect } from 'vitest';
import { Assembler } from '../core/Assembler';
import { CPU } from '../core/CPU';
import { Disassembler } from '../core/Disassembler';
import { IOPortBus } from '../core/IOPortBus';
import { SmartLiftDevice } from '../devices/SmartLiftDevice';
import ascensorAsm from '../programs/ascensor.asm?raw';

function runCycles(cpu: CPU, lift: SmartLiftDevice, simSeconds: number, stepsPerTick = 120): void {
  const dt = 0.05; // 50ms simulated step
  const ticks = Math.ceil(simSeconds / dt);
  for (let t = 0; t < ticks; t++) {
    for (let s = 0; s < stepsPerTick; s++) {
      cpu.step();
    }
    lift.advancePhysics(dt);
  }
}

describe('Intel 8086 IN / OUT Instructions & IOPortBus', () => {
  it('encodes and disassembles authentic Intel 8086 opcodes for all IN/OUT forms', () => {
    const code = `
      ORG 100h
      IN AL, 13h
      IN AX, 14h
      IN AL, DX
      IN AX, DX
      OUT 20h, AL
      OUT 20h, AX
      OUT DX, AL
      OUT DX, AX
      HLT
    `;
    const asm = Assembler.assemble(code);
    expect(asm.success).toBe(true);
    expect(asm.instructions.map(i => i.machineCodeHex)).toEqual([
      'E4 13',
      'E5 14',
      'EC',
      'ED',
      'E6 20',
      'E7 20',
      'EE',
      'EF',
      'F4',
    ]);

    expect(Disassembler.disassembleOne([0xE4, 0x13], 0x0100).mnemonic).toBe('IN AL, 13H');
    expect(Disassembler.disassembleOne([0xE5, 0x14], 0x0102).mnemonic).toBe('IN AX, 14H');
    expect(Disassembler.disassembleOne([0xEC], 0x0104).mnemonic).toBe('IN AL, DX');
    expect(Disassembler.disassembleOne([0xED], 0x0105).mnemonic).toBe('IN AX, DX');
    expect(Disassembler.disassembleOne([0xE6, 0x20], 0x0106).mnemonic).toBe('OUT 20H, AL');
    expect(Disassembler.disassembleOne([0xE7, 0x20], 0x0108).mnemonic).toBe('OUT 20H, AX');
    expect(Disassembler.disassembleOne([0xEE], 0x010A).mnemonic).toBe('OUT DX, AL');
    expect(Disassembler.disassembleOne([0xEF], 0x010B).mnemonic).toBe('OUT DX, AX');
  });

  it('validates illegal IN/OUT operands strictly', () => {
    expect(Assembler.assemble('IN BL, 13h').success).toBe(false);
    expect(Assembler.assemble('IN AL, CX').success).toBe(false);
    expect(Assembler.assemble('IN AL, 1FFh').success).toBe(false);
    expect(Assembler.assemble('OUT 20h, BL').success).toBe(false);
    expect(Assembler.assemble('OUT CX, AL').success).toBe(false);
    expect(Assembler.assemble('OUT 1FFh, AL').success).toBe(false);
  });

  it('executes IN/OUT through IOPortBus without modifying FLAGS', () => {
    const bus = new IOPortBus();
    const lift = new SmartLiftDevice();
    bus.registerDevice(lift);
    const cpu = new CPU(bus);

    const code = `
      ORG 100h
      STC
      IN AL, 13h
      MOV AL, 01h
      OUT 20h, AL
      MOV DX, 0014h
      IN AX, DX
      HLT
    `;
    expect(cpu.loadProgram(code).success).toBe(true);
    cpu.step(); // STC -> CF=1
    const flagsBefore = cpu.flags.toWord();

    cpu.step(); // IN AL, 13h -> floor 2 = 04h
    expect(cpu.registers.get('AL')).toBe(0x04);
    expect(cpu.flags.toWord()).toBe(flagsBefore);

    cpu.step(); // MOV AL, 01h
    cpu.step(); // OUT 20h, AL -> motor UP
    expect(lift.getState().motorCommand).toBe(1);
    expect(cpu.flags.toWord()).toBe(flagsBefore);

    cpu.step(); // MOV DX, 0014h
    cpu.step(); // IN AX, DX -> 150 kg
    expect(cpu.registers.get('AX')).toBe(150);
    expect(cpu.flags.toWord()).toBe(flagsBefore);

    // Undo OUT/IN restores port bus & lift state
    expect(cpu.stepBackward()).toBe(true); // undo IN AX, DX
    expect(cpu.stepBackward()).toBe(true); // undo MOV DX
    expect(cpu.stepBackward()).toBe(true); // undo OUT 20h, AL
    expect(lift.getState().motorCommand).toBe(0);
  });
});

describe('INT 21h / INT 16h Console ASCII I/O', () => {
  it('supports blocking INT 21h AH=01h with echo and ASCII <-> number conversion', () => {
    const cpu = new CPU();
    const code = `
      ORG 100h
      MOV AH, 01h
      INT 21h
      SUB AL, '0'
      ADD AL, 2
      MOV DL, AL
      ADD DL, '0'
      MOV AH, 02h
      INT 21h
      HLT
    `;
    expect(cpu.loadProgram(code).success).toBe(true);

    cpu.step(); // MOV AH, 01h
    const blocked = cpu.step(); // INT 21h with empty queue -> waits without crashing
    expect(blocked).toBeNull();
    expect(cpu.isWaitingForInput()).toBe(true);

    cpu.enqueueInputChar('3');
    while (cpu.getStatus() !== 'halted') {
      cpu.step();
    }
    expect(cpu.registers.get('AL')).toBe('5'.charCodeAt(0));
    expect(cpu.getScreenOutput()).toBe('35');
  });

  it('supports non-blocking INT 21h AH=06h (DL=FFh) and AH=0Bh', () => {
    const cpu = new CPU();
    const code = `
      ORG 100h
      MOV AH, 0Bh
      INT 21h
      MOV BL, AL
      MOV AH, 06h
      MOV DL, 0FFh
      INT 21h
      HLT
    `;
    expect(cpu.loadProgram(code).success).toBe(true);
    cpu.step(); // MOV AH, 0Bh
    cpu.step(); // INT 21h -> AL = 00h (empty)
    expect(cpu.registers.get('AL')).toBe(0x00);

    cpu.enqueueInputChar('4');
    cpu.step(); // MOV BL, AL
    cpu.step(); // MOV AH, 06h
    cpu.step(); // MOV DL, 0FFh
    cpu.step(); // INT 21h -> AL = '4', ZF = 0
    expect(cpu.registers.get('AL')).toBe('4'.charCodeAt(0));
    expect(cpu.flags.get('ZF')).toBe(false);
  });
});

describe('SmartLift 8086 — Real Assembly Controller (ascensor.asm)', () => {
  function setupSmartLift() {
    const bus = new IOPortBus();
    const lift = new SmartLiftDevice();
    bus.registerDevice(lift);
    const cpu = new CPU(bus);
    cpu.setCaptureDeviceSnapshots(false);
    const loaded = cpu.loadProgram(ascensorAsm);
    expect(loaded.errors).toEqual([]);
    expect(loaded.success).toBe(true);
    return { bus, lift, cpu };
  }

  it('assembles ascensor.asm cleanly and moves cabin progressively to a requested floor via real IN/OUT', () => {
    const { bus, lift, cpu } = setupSmartLift();

    // Start at floor 2; press hall DOWN button on floor 4 (~2.8s/floor -> ~7.5s total)
    lift.pressHallCall(4, 'down');
    runCycles(cpu, lift, 8.0);

    const st = lift.getState();
    expect(Math.round(st.cabinPos)).toBe(4);
    expect(st.displayFloor).toBe(4);
    expect(st.hallDownMask & 0x10).toBe(0); // ACKed by CPU via OUT 29h!
    expect(bus.getEventLog(true).some(e => e.direction === 'IN' && e.port === 0x13)).toBe(true);
    expect(bus.getEventLog(true).some(e => e.direction === 'OUT' && e.port === 0x20)).toBe(true);
    expect(cpu.getScreenOutput()).toContain('Piso 4');
  });

  it('handles passenger lifecycle & automatic perspective transitions (Hallway -> Cabin -> Hallway)', () => {
    const { lift, cpu } = setupSmartLift();
    lift.loadScenario('normal'); // Elena at PB -> Piso 3, perspective = hallway
    expect(lift.getState().perspective).toBe('hallway');
    expect(lift.getState().viewedHallFloor).toBe(0);

    // Run until cabin arrives at PB, opens doors (~2.2s), Elena enters (~1.4s) -> perspective switches to cabin
    runCycles(cpu, lift, 12.5);
    let st = lift.getState();
    const elena = st.passengers.find(p => p.name === 'Elena')!;
    expect(['inside', 'traveling']).toContain(elena.state);
    expect(st.perspective).toBe('cabin');

    // Continue running until Elena arrives at Piso 3 and exits -> perspective switches back to hallway at P3
    runCycles(cpu, lift, 20.0);
    st = lift.getState();
    const elenaAfter = st.passengers.find(p => p.name === 'Elena')!;
    expect(elenaAfter.state).toBe('arrived');
    expect(st.perspective).toBe('hallway');
    expect(st.viewedHallFloor).toBe(3);
  });

  it('responds to non-blocking ASCII keyboard floor command (0..4) without blocking sensors', () => {
    const { lift, cpu } = setupSmartLift();
    cpu.enqueueInputChar('0');
    runCycles(cpu, lift, 8.0);
    expect(Math.round(lift.getState().cabinPos)).toBe(0);
    expect(cpu.getScreenOutput()).toContain('[CMD] Solicitud ASCII -> Piso 0');
  });

  it('CASE 1: detects disabled floor sensor and engages fault protection', () => {
    const { lift, cpu } = setupSmartLift();
    lift.setFault('floor_sensor', true, 4);
    lift.pressCabinButton(4);
    runCycles(cpu, lift, 10.0);

    const st = lift.getState();
    expect(st.displayFault).toBe(true);
    expect(st.motorCommand).toBe(0);
    expect(st.brakeApplied).toBe(true);
    expect(st.alarmActive).toBe(true);
    expect(cpu.getScreenOutput()).toContain('Sensor de piso');
  });

  it('CASE 2: refuses movement when door-closed sensor is disabled', () => {
    const { lift, cpu } = setupSmartLift();
    lift.setFault('door_closed_sensor', true);
    lift.pressCabinButton(4);
    runCycles(cpu, lift, 6.0);

    const st = lift.getState();
    expect(Math.round(st.cabinPos)).toBe(2); // Did NOT leave floor 2
    expect(st.motorCommand).toBe(0);
    expect(st.displayFault).toBe(true);
    expect(cpu.getScreenOutput()).toContain('puerta cerrada');
  });

  it('CASE 3: blocks movement and opens doors on overload (> 450 kg)', () => {
    const { lift, cpu } = setupSmartLift();
    lift.setFault('overload', true);
    lift.pressCabinButton(4);
    runCycles(cpu, lift, 3.0);

    const st = lift.getState();
    expect(st.totalWeightKg).toBeGreaterThan(450);
    expect(st.motorCommand).toBe(0);
    expect(st.brakeApplied).toBe(true);
    expect(st.displayOverload).toBe(true);
    expect(st.alarmActive).toBe(true);
    expect(st.doorOpen).toBeGreaterThan(0.8);
  });

  it('CASE 4: reopens doors immediately when obstacle occurs during closing', () => {
    const { lift, cpu } = setupSmartLift();
    lift.pressDoorOpenButton();
    runCycles(cpu, lift, 2.8); // Doors glide fully open (~2.2s)
    expect(lift.getState().doorOpen).toBeGreaterThan(0.95);

    lift.pressDoorCloseButton();
    runCycles(cpu, lift, 0.7); // Start closing
    lift.setFault('obstacle', true);
    runCycles(cpu, lift, 2.0); // ASM detects obstacle and reopens

    expect(lift.getState().doorOpen).toBeGreaterThan(0.9);
    expect(cpu.getScreenOutput()).toContain('Obstaculo detectado');
  });

  it('CASE 5: detects motor fault (no progress) and activates safety protection', () => {
    const { lift, cpu } = setupSmartLift();
    lift.setFault('motor_fault', true);
    lift.pressCabinButton(4);
    runCycles(cpu, lift, 3.0);

    const st = lift.getState();
    expect(st.motorCommand).toBe(0);
    expect(st.brakeApplied).toBe(true);
    expect(st.displayFault).toBe(true);
    expect(st.alarmActive).toBe(true);
    expect(cpu.getScreenOutput()).toContain('Fallo de motor');
  });

  it('CASE 6 & CASE 7: STOP halts immediately and RESET recovers safely without teleporting cabin', () => {
    const { lift, cpu } = setupSmartLift();
    lift.pressCabinButton(4);
    runCycles(cpu, lift, 1.2); // Cabin mid-travel between 2 and 3
    const posAtStop = lift.getState().cabinPos;
    expect(posAtStop).toBeGreaterThan(2.1);

    // Case 6: Emergency STOP
    lift.setEmergencyStop(true);
    runCycles(cpu, lift, 0.5);
    expect(lift.getState().motorCommand).toBe(0);
    expect(lift.getState().brakeApplied).toBe(true);
    expect(lift.getState().alarmActive).toBe(true);

    // Case 7a: Press RESET while STOP still engaged -> must reject!
    lift.pressMaintenanceReset();
    runCycles(cpu, lift, 0.5);
    expect(lift.getState().displayFault).toBe(true);
    expect(cpu.getScreenOutput()).toContain('RESET rechazado');

    // Case 7b: Release STOP and press RESET -> recovers safely WITHOUT teleporting
    const posBeforeReset = lift.getState().cabinPos;
    lift.setEmergencyStop(false);
    lift.pressMaintenanceReset();
    runCycles(cpu, lift, 0.25);
    expect(lift.getState().displayFault).toBe(false);
    expect(lift.getState().alarmActive).toBe(false);
    // Cabin did NOT teleport instantaneously on RESET
    expect(Math.abs(lift.getState().cabinPos - posBeforeReset)).toBeLessThan(0.35);
    expect(cpu.getScreenOutput()).toContain('RESET aceptado');
  });

  it('triggers natural overload when 7 passengers board (>450 kg) and recovers when passengers step out', () => {
    const { lift, cpu } = setupSmartLift();
    lift.loadScenario('overload'); // 7 passengers on P2 (~512 kg > 450 kg)
    runCycles(cpu, lift, 5.0);

    const overloaded = lift.getState();
    expect(overloaded.totalWeightKg).toBeGreaterThan(450);
    expect(overloaded.displayOverload).toBe(true);
    expect(overloaded.motorCommand).toBe(0);

    // Unload two passengers naturally -> weight drops below 450 kg -> overload clears
    lift.unloadOnePassenger();
    lift.unloadOnePassenger();
    runCycles(cpu, lift, 2.0);
    expect(lift.getState().totalWeightKg).toBeLessThanOrEqual(450);
    expect(lift.getState().displayOverload).toBe(false);
  });

  it('allows clicking + Persona repeatedly with unique names until crossing 450 kg overload', () => {
    const { lift, cpu } = setupSmartLift();
    // Initially 150 kg (Carlos + Lucía). Add 5 more unique named passengers via + Persona
    const addedNames = new Set<string>();
    for (let i = 0; i < 5; i++) {
      const p = lift.addQuickPassengerAtCurrentFloor();
      addedNames.add(p.name);
    }
    expect(addedNames.size).toBe(5);

    runCycles(cpu, lift, 4.0);
    const st = lift.getState();
    expect(st.totalWeightKg).toBeGreaterThan(450);
    expect(st.displayOverload).toBe(true);
    expect(st.alarmActive).toBe(true);
    expect(st.motorCommand).toBe(0);
  });
});
