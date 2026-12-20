/**
 * 8086 Studio - Intel 8086 Simulator
 * Model: HistoryStep representation for step tracking & undo
 */

import { RegisterName, RawRegistersState } from './Registers';
import { FlagName, FlagsState } from './Flags';
import { MemoryChange } from './Memory';
import { PortIOEvent, IOPortBusSnapshot } from '../core/IOPortBus';

export interface RegisterDelta {
  register: RegisterName;
  oldValue: number;
  newValue: number;
}

export interface FlagDelta {
  flag: FlagName;
  oldValue: boolean;
  newValue: boolean;
}

export interface HistoryStep {
  stepNumber: number;
  line: number;
  ip: number;
  instructionText: string;
  opcode: string;
  explanation: string;
  affectedRegisters: RegisterDelta[];
  affectedFlags: FlagDelta[];
  memoryChanges: MemoryChange[];
  portEvent?: PortIOEvent;
  snapshot: {
    registers: RawRegistersState;
    flags: FlagsState;
    memoryDiff: MemoryChange[];
    ip: number;
    inputQueue?: number[];
    ioBusSnapshot?: IOPortBusSnapshot;
  };
}
