/**
 * 8086 Studio - Intel 8086 Simulator
 * Model: Instruction representation & Operand types
 */

import { RegisterName, SegmentReg } from './Registers';

export type OperandType =
  | 'register'
  | 'immediate'
  | 'memory'
  | 'label';

export interface MemoryOperand {
  baseReg?: 'BX' | 'BP';
  indexReg?: 'SI' | 'DI';
  displacement: number;
  segmentOverride?: SegmentReg;
  sizeSpecifier?: 'BYTE' | 'WORD';
  labelRef?: string;
  rawString: string;
}

export interface Operand {
  type: OperandType;
  value: string | number | MemoryOperand;
  size?: 'BYTE' | 'WORD'; // Explicit or inferred size
}

export interface Instruction {
  id: number;
  line: number;              // 1-based source code line
  byteOffset: number;        // Byte offset in Code Segment (IP)
  byteLength: number;        // Estimated instruction size in bytes
  opcode: string;            // Uppercase mnemonic (e.g. MOV, ADD)
  operands: Operand[];
  rawText: string;           // Original text for display
  label?: string;            // Label attached to this line if any
  comment?: string;          // Extracted comment
}

export interface DataDirective {
  label: string;
  type: 'DB' | 'DW';
  values: number[];
  byteOffset: number;
  line: number;
}
