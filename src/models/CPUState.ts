/**
 * 8086 Studio - Intel 8086 Simulator
 * Model: Complete CPU Snapshot & Execution Status
 */

import { RawRegistersState } from './Registers';
import { FlagsState } from './Flags';

export type ExecutionStatus =
  | 'idle'
  | 'ready'
  | 'running'
  | 'paused'
  | 'halted'
  | 'error';

export interface CPUStateSnapshot {
  registers: RawRegistersState;
  flags: FlagsState;
  ip: number;
  executedLine: number | null;
  currentLine: number | null;
  nextLine: number | null;
  executedInstructionText?: string;
  nextInstructionText?: string;
  status: ExecutionStatus;
  waitingForInput?: boolean;
  stepCount: number;
  errorMessage?: string;
  memoryVersion: number;
}
