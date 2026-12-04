/**
 * 8086 Studio - Intel 8086 Simulator
 * Model: Instruction representation, Operand types & Machine Code
 */

import { SegmentReg } from './Registers';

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
  byteLength: number;        // Encoded machine code size in bytes
  opcode: string;            // Uppercase mnemonic (e.g. MOV, ADD)
  operands: Operand[];
  rawText: string;           // Original text for display
  label?: string;            // Label attached to this line if any
  comment?: string;          // Extracted comment
  machineCode: number[];     // Encoded Intel 8086 machine code bytes
  machineCodeHex: string;    // Formatted hex string (e.g. "B8 05 00")
  machineCodeBin: string;    // Formatted binary string (e.g. "10111000 00000101 00000000")
}

export interface DataDirective {
  label: string;
  type: 'DB' | 'DW';
  values: number[];
  byteOffset: number;
  line: number;
}
