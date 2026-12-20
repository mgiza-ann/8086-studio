/**
 * 8086 Studio - Intel 8086 Simulator
 * Core: Reusable Virtual I/O Port Bus (IN / OUT instructions)
 * Allows connecting virtual hardware devices (such as SmartLift 8086) to the 8086 CPU.
 */

export interface PortDescription {
  description: string;
  component: string;
}

export interface VirtualIODevice {
  readonly id: string;
  readonly name: string;
  readPort8(port: number): number | undefined;
  writePort8(port: number, value: number): boolean;
  readPort16?(port: number): number | undefined;
  writePort16?(port: number, value: number): boolean;
  describePort?(
    port: number,
    direction: 'IN' | 'OUT',
    value: number,
    width: 8 | 16
  ): PortDescription | undefined;
  getSnapshot?(): unknown;
  restoreSnapshot?(snapshot: unknown): void;
}

export interface PortIOEvent {
  id: number;
  stepNumber: number;
  instructionText: string;
  direction: 'IN' | 'OUT';
  port: number;
  value: number;
  width: 8 | 16;
  description: string;
  component: string;
  changed: boolean;
  timestamp: number;
}

export interface PortAccessMeta {
  stepNumber: number;
  instructionText: string;
}

export interface IOPortBusSnapshot {
  fallbackPorts: [number, number][];
  lastPortValues: [string, number][];
  eventLogLength: number;
  changeLogLength: number;
  deviceSnapshots: [string, unknown][];
}

export type IOPortBusListener = (event: PortIOEvent) => void;

export class IOPortBus {
  private devices: Map<string, VirtualIODevice> = new Map();
  private fallbackPorts: Map<number, number> = new Map();
  private lastPortValues: Map<string, number> = new Map();
  private eventLog: PortIOEvent[] = [];
  private changeLog: PortIOEvent[] = [];
  private listeners: Set<IOPortBusListener> = new Set();
  private nextEventId: number = 1;
  private maxLogEntries: number = 400;

  public registerDevice(device: VirtualIODevice): void {
    this.devices.set(device.id, device);
  }

  public unregisterDevice(deviceId: string): void {
    this.devices.delete(deviceId);
  }

  public getDevice<T extends VirtualIODevice = VirtualIODevice>(deviceId: string): T | undefined {
    return this.devices.get(deviceId) as T | undefined;
  }

  public getDevices(): VirtualIODevice[] {
    return Array.from(this.devices.values());
  }

  public subscribe(listener: IOPortBusListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public read8(port: number, meta?: PortAccessMeta): { value: number; event: PortIOEvent } {
    const p = port & 0xFFFF;
    let value: number | undefined;
    let owner: VirtualIODevice | undefined;

    for (const dev of this.devices.values()) {
      const res = dev.readPort8(p);
      if (res !== undefined) {
        value = res & 0xFF;
        owner = dev;
        break;
      }
    }

    if (value === undefined) {
      value = (this.fallbackPorts.get(p) ?? 0) & 0xFF;
    }

    const event = this.recordEvent('IN', p, value, 8, owner, meta);
    return { value, event };
  }

  public read16(port: number, meta?: PortAccessMeta): { value: number; event: PortIOEvent } {
    const p = port & 0xFFFF;
    let value: number | undefined;
    let owner: VirtualIODevice | undefined;

    for (const dev of this.devices.values()) {
      if (dev.readPort16) {
        const res = dev.readPort16(p);
        if (res !== undefined) {
          value = res & 0xFFFF;
          owner = dev;
          break;
        }
      }
      const lo = dev.readPort8(p);
      const hi = dev.readPort8((p + 1) & 0xFFFF);
      if (lo !== undefined || hi !== undefined) {
        value = (((hi ?? 0) & 0xFF) << 8) | ((lo ?? 0) & 0xFF);
        owner = dev;
        break;
      }
    }

    if (value === undefined) {
      const lo = (this.fallbackPorts.get(p) ?? 0) & 0xFF;
      const hi = (this.fallbackPorts.get((p + 1) & 0xFFFF) ?? 0) & 0xFF;
      value = (hi << 8) | lo;
    }

    const event = this.recordEvent('IN', p, value, 16, owner, meta);
    return { value, event };
  }

  public write8(port: number, rawValue: number, meta?: PortAccessMeta): PortIOEvent {
    const p = port & 0xFFFF;
    const value = rawValue & 0xFF;
    let owner: VirtualIODevice | undefined;

    for (const dev of this.devices.values()) {
      if (dev.writePort8(p, value)) {
        owner = dev;
        break;
      }
    }

    if (!owner) {
      this.fallbackPorts.set(p, value);
    }

    return this.recordEvent('OUT', p, value, 8, owner, meta);
  }

  public write16(port: number, rawValue: number, meta?: PortAccessMeta): PortIOEvent {
    const p = port & 0xFFFF;
    const value = rawValue & 0xFFFF;
    let owner: VirtualIODevice | undefined;

    for (const dev of this.devices.values()) {
      if (dev.writePort16 && dev.writePort16(p, value)) {
        owner = dev;
        break;
      }
      const loHandled = dev.writePort8(p, value & 0xFF);
      const hiHandled = dev.writePort8((p + 1) & 0xFFFF, (value >> 8) & 0xFF);
      if (loHandled || hiHandled) {
        owner = dev;
        break;
      }
    }

    if (!owner) {
      this.fallbackPorts.set(p, value & 0xFF);
      this.fallbackPorts.set((p + 1) & 0xFFFF, (value >> 8) & 0xFF);
    }

    return this.recordEvent('OUT', p, value, 16, owner, meta);
  }

  private recordEvent(
    direction: 'IN' | 'OUT',
    port: number,
    value: number,
    width: 8 | 16,
    owner: VirtualIODevice | undefined,
    meta?: PortAccessMeta
  ): PortIOEvent {
    const key = `${direction}:${port}:${width}`;
    const prev = this.lastPortValues.get(key);
    const changed = prev === undefined || prev !== value;
    this.lastPortValues.set(key, value);

    const desc = owner?.describePort?.(port, direction, value, width);
    const portHex = `${port.toString(16).toUpperCase().padStart(2, '0')}h`;
    const valHex = `${value.toString(16).toUpperCase().padStart(width === 16 ? 4 : 2, '0')}h`;

    const event: PortIOEvent = {
      id: this.nextEventId++,
      stepNumber: meta?.stepNumber ?? 0,
      instructionText: meta?.instructionText ?? `${direction} ${portHex}`,
      direction,
      port,
      value,
      width,
      description:
        desc?.description ??
        (direction === 'IN'
          ? `Lectura de puerto ${portHex}: ${valHex}`
          : `Escritura en puerto ${portHex}: ${valHex}`),
      component: desc?.component ?? (owner ? owner.name : 'Puerto genérico'),
      changed,
      timestamp: Date.now(),
    };

    this.eventLog.push(event);
    if (this.eventLog.length > this.maxLogEntries) {
      this.eventLog.splice(0, this.eventLog.length - this.maxLogEntries);
    }

    if (changed) {
      this.changeLog.push(event);
      if (this.changeLog.length > this.maxLogEntries) {
        this.changeLog.splice(0, this.changeLog.length - this.maxLogEntries);
      }
    }

    for (const listener of this.listeners) {
      listener(event);
    }

    return event;
  }

  public getEventLog(onlyChanges: boolean = false): PortIOEvent[] {
    return onlyChanges ? [...this.changeLog] : [...this.eventLog];
  }

  public clearLog(): void {
    this.eventLog = [];
    this.changeLog = [];
    this.lastPortValues.clear();
  }

  public resetFallbackPorts(): void {
    this.fallbackPorts.clear();
    this.lastPortValues.clear();
  }

  public getSnapshot(): IOPortBusSnapshot {
    const deviceSnapshots: [string, unknown][] = [];
    for (const [id, dev] of this.devices.entries()) {
      if (dev.getSnapshot) {
        deviceSnapshots.push([id, dev.getSnapshot()]);
      }
    }
    return {
      fallbackPorts: Array.from(this.fallbackPorts.entries()),
      lastPortValues: Array.from(this.lastPortValues.entries()),
      eventLogLength: this.eventLog.length,
      changeLogLength: this.changeLog.length,
      deviceSnapshots,
    };
  }

  public restoreSnapshot(snapshot: IOPortBusSnapshot): void {
    this.fallbackPorts = new Map(snapshot.fallbackPorts);
    this.lastPortValues = new Map(snapshot.lastPortValues);
    if (snapshot.eventLogLength < this.eventLog.length) {
      this.eventLog = this.eventLog.slice(0, snapshot.eventLogLength);
    }
    if (snapshot.changeLogLength < this.changeLog.length) {
      this.changeLog = this.changeLog.slice(0, snapshot.changeLogLength);
    }
    for (const [id, devSnap] of snapshot.deviceSnapshots) {
      const dev = this.devices.get(id);
      if (dev?.restoreSnapshot) {
        dev.restoreSnapshot(devSnap);
      }
    }
  }
}
