/**
 * 8086 Studio - Intel 8086 Simulator
 * Core: Intel 8086 Machine Code Encoder (Opcode + ModR/M + Displacement + Immediate)
 */

import { Operand, MemoryOperand } from '../models/Instruction';
import { RegisterName, SegmentReg, REGISTER_METADATA } from '../models/Registers';

const REG8_CODE: Record<string, number> = {
  AL: 0, CL: 1, DL: 2, BL: 3,
  AH: 4, CH: 5, DH: 6, BH: 7,
};

const REG16_CODE: Record<string, number> = {
  AX: 0, CX: 1, DX: 2, BX: 3,
  SP: 4, BP: 5, SI: 6, DI: 7,
};

const SREG_CODE: Record<string, number> = {
  ES: 0, CS: 1, SS: 2, DS: 3,
};

const SEG_PREFIX: Record<SegmentReg, number> = {
  ES: 0x26,
  CS: 0x2E,
  SS: 0x36,
  DS: 0x3E,
};

const SINGLE_BYTE_OPCODES: Record<string, number> = {
  NOP: 0x90,
  HLT: 0xF4,
  CLC: 0xF8,
  STC: 0xF9,
  CLI: 0xFA,
  STI: 0xFB,
  CLD: 0xFC,
  STD: 0xFD,
  RET: 0xC3,
};

const ALU_EXT: Record<string, number> = {
  ADD: 0,
  OR: 1,
  ADC: 2,
  SBB: 3,
  AND: 4,
  SUB: 5,
  XOR: 6,
  CMP: 7,
};

const JCC_OPCODE: Record<string, number> = {
  JE: 0x74, JZ: 0x74,
  JNE: 0x75, JNZ: 0x75,
  JC: 0x72, JB: 0x72,
  JNC: 0x73, JAE: 0x73,
  JBE: 0x76,
  JA: 0x77,
  JL: 0x7C,
  JGE: 0x7D,
  JLE: 0x7E,
  JG: 0x7F,
  LOOPNE: 0xE0, LOOPNZ: 0xE0,
  LOOPE: 0xE1, LOOPZ: 0xE1,
  LOOP: 0xE2,
};

const SHIFT_EXT: Record<string, number> = {
  ROL: 0,
  ROR: 1,
  RCL: 2,
  RCR: 3,
  SHL: 4,
  SAL: 4,
  SHR: 5,
  SAR: 7,
};

const UNARY_F6_EXT: Record<string, number> = {
  NOT: 2,
  NEG: 3,
  MUL: 4,
  IMUL: 5,
  DIV: 6,
  IDIV: 7,
};

export interface EncodedMachineCode {
  bytes: number[];
  hex: string;
  bin: string;
}

export class MachineCodeEncoder {
  public static formatBytesHex(bytes: number[]): string {
    return bytes.map(b => (b & 0xFF).toString(16).toUpperCase().padStart(2, '0')).join(' ');
  }

  public static formatBytesBin(bytes: number[]): string {
    return bytes.map(b => (b & 0xFF).toString(2).padStart(8, '0')).join(' ');
  }

  private static isSegReg(name: string): boolean {
    return name in SREG_CODE;
  }

  private static is8BitReg(name: string): boolean {
    return name in REG8_CODE;
  }

  private static regCode(name: string): number {
    if (name in REG8_CODE) return REG8_CODE[name];
    if (name in REG16_CODE) return REG16_CODE[name];
    if (name in SREG_CODE) return SREG_CODE[name];
    return 0;
  }

  private static pushImm16(bytes: number[], val: number): void {
    bytes.push(val & 0xFF);
    bytes.push((val >> 8) & 0xFF);
  }

  private static determineIs16(op1?: Operand, op2?: Operand): boolean {
    if (op1?.size === 'BYTE' || op2?.size === 'BYTE') return false;
    if (op1?.size === 'WORD' || op2?.size === 'WORD') return true;
    if (op1?.type === 'register') {
      const meta = REGISTER_METADATA[op1.value as RegisterName];
      return meta ? meta.bits === 16 : true;
    }
    if (op2?.type === 'register') {
      const meta = REGISTER_METADATA[op2.value as RegisterName];
      return meta ? meta.bits === 16 : true;
    }
    return true;
  }

  /**
   * Builds ModR/M byte + optional displacement bytes for a register or memory r/m operand
   */
  private static encodeModRM(
    rmOp: Operand,
    regField: number,
    labelOffsets?: Map<string, number>
  ): { prefix?: number; bytes: number[] } {
    if (rmOp.type === 'register') {
      const rm = MachineCodeEncoder.regCode(rmOp.value as string);
      const modrm = (0b11 << 6) | ((regField & 7) << 3) | (rm & 7);
      return { bytes: [modrm] };
    }

    if (rmOp.type === 'memory') {
      const mem = rmOp.value as MemoryOperand;
      const prefix = mem.segmentOverride ? SEG_PREFIX[mem.segmentOverride] : undefined;
      let disp = mem.displacement || 0;
      if (mem.labelRef && labelOffsets?.has(mem.labelRef.toUpperCase())) {
        disp = labelOffsets.get(mem.labelRef.toUpperCase())!;
      }

      // Direct addressing [disp16] (no base, no index)
      if (!mem.baseReg && !mem.indexReg) {
        const modrm = (0b00 << 6) | ((regField & 7) << 3) | 0b110;
        return { prefix, bytes: [modrm, disp & 0xFF, (disp >> 8) & 0xFF] };
      }

      // Base/Index combinations according to 8086 ModR/M table
      let rm = 0;
      if (mem.baseReg === 'BX' && mem.indexReg === 'SI') rm = 0;
      else if (mem.baseReg === 'BX' && mem.indexReg === 'DI') rm = 1;
      else if (mem.baseReg === 'BP' && mem.indexReg === 'SI') rm = 2;
      else if (mem.baseReg === 'BP' && mem.indexReg === 'DI') rm = 3;
      else if (!mem.baseReg && mem.indexReg === 'SI') rm = 4;
      else if (!mem.baseReg && mem.indexReg === 'DI') rm = 5;
      else if (mem.baseReg === 'BP' && !mem.indexReg) rm = 6;
      else if (mem.baseReg === 'BX' && !mem.indexReg) rm = 7;

      const bytes: number[] = [];
      if (disp === 0 && rm !== 6) {
        // mod = 00 (no displacement; BP alone requires mod=01 with disp8=0)
        bytes.push((0b00 << 6) | ((regField & 7) << 3) | rm);
      } else if (disp >= -128 && disp <= 127) {
        // mod = 01 (signed 8-bit displacement)
        bytes.push((0b01 << 6) | ((regField & 7) << 3) | rm);
        bytes.push(disp & 0xFF);
      } else {
        // mod = 10 (16-bit displacement)
        bytes.push((0b10 << 6) | ((regField & 7) << 3) | rm);
        bytes.push(disp & 0xFF);
        bytes.push((disp >> 8) & 0xFF);
      }

      return { prefix, bytes };
    }

    return { bytes: [0x00] };
  }

  /**
   * Encodes an Intel 8086 instruction into authentic machine code bytes
   */
  public static encode(
    opcode: string,
    operands: Operand[],
    currentOffset: number = 0,
    labelOffsets?: Map<string, number>,
    preferredLength?: number
  ): EncodedMachineCode {
    const op = opcode.toUpperCase();
    const bytes: number[] = [];

    const appendModRM = (rmOp: Operand, regField: number, opcodeBytes: number[]) => {
      const encoded = MachineCodeEncoder.encodeModRM(rmOp, regField, labelOffsets);
      if (encoded.prefix !== undefined) bytes.push(encoded.prefix);
      bytes.push(...opcodeBytes, ...encoded.bytes);
    };

    // 1. Single-byte instructions
    if (op in SINGLE_BYTE_OPCODES) {
      bytes.push(SINGLE_BYTE_OPCODES[op]);
    }

    // 2. MOV
    else if (op === 'MOV' && operands.length === 2) {
      const [dst, src] = operands;
      const is16 = MachineCodeEncoder.determineIs16(dst, src);

      if (dst.type === 'register' && src.type === 'immediate') {
        const regName = dst.value as string;
        const val = Number(src.value);
        if (MachineCodeEncoder.is8BitReg(regName)) {
          bytes.push(0xB0 + MachineCodeEncoder.regCode(regName), val & 0xFF);
        } else {
          bytes.push(0xB8 + MachineCodeEncoder.regCode(regName));
          MachineCodeEncoder.pushImm16(bytes, val);
        }
      } else if (dst.type === 'register' && src.type === 'label') {
        const regName = dst.value as string;
        const lblVal = labelOffsets?.get((src.value as string).toUpperCase()) ?? 0;
        bytes.push(0xB8 + MachineCodeEncoder.regCode(regName));
        MachineCodeEncoder.pushImm16(bytes, lblVal);
      } else if (dst.type === 'register' && src.type === 'register') {
        const dName = dst.value as string;
        const sName = src.value as string;
        if (MachineCodeEncoder.isSegReg(sName)) {
          appendModRM(dst, MachineCodeEncoder.regCode(sName), [0x8C]);
        } else if (MachineCodeEncoder.isSegReg(dName)) {
          appendModRM(src, MachineCodeEncoder.regCode(dName), [0x8E]);
        } else {
          appendModRM(dst, MachineCodeEncoder.regCode(sName), [is16 ? 0x89 : 0x88]);
        }
      } else if (dst.type === 'memory' && src.type === 'register') {
        const sName = src.value as string;
        const mem = dst.value as MemoryOperand;
        if (!mem.baseReg && !mem.indexReg && (sName === 'AL' || sName === 'AX')) {
          if (mem.segmentOverride) bytes.push(SEG_PREFIX[mem.segmentOverride]);
          let disp = mem.displacement || 0;
          if (mem.labelRef && labelOffsets?.has(mem.labelRef.toUpperCase())) {
            disp = labelOffsets.get(mem.labelRef.toUpperCase())!;
          }
          bytes.push(sName === 'AX' ? 0xA3 : 0xA2);
          MachineCodeEncoder.pushImm16(bytes, disp);
        } else if (MachineCodeEncoder.isSegReg(sName)) {
          appendModRM(dst, MachineCodeEncoder.regCode(sName), [0x8C]);
        } else {
          appendModRM(dst, MachineCodeEncoder.regCode(sName), [is16 ? 0x89 : 0x88]);
        }
      } else if (dst.type === 'register' && src.type === 'memory') {
        const dName = dst.value as string;
        const mem = src.value as MemoryOperand;
        if (!mem.baseReg && !mem.indexReg && (dName === 'AL' || dName === 'AX')) {
          if (mem.segmentOverride) bytes.push(SEG_PREFIX[mem.segmentOverride]);
          let disp = mem.displacement || 0;
          if (mem.labelRef && labelOffsets?.has(mem.labelRef.toUpperCase())) {
            disp = labelOffsets.get(mem.labelRef.toUpperCase())!;
          }
          bytes.push(dName === 'AX' ? 0xA1 : 0xA0);
          MachineCodeEncoder.pushImm16(bytes, disp);
        } else if (MachineCodeEncoder.isSegReg(dName)) {
          appendModRM(src, MachineCodeEncoder.regCode(dName), [0x8E]);
        } else {
          appendModRM(src, MachineCodeEncoder.regCode(dName), [is16 ? 0x8B : 0x8A]);
        }
      } else if (dst.type === 'memory' && src.type === 'immediate') {
        const val = Number(src.value);
        appendModRM(dst, 0, [is16 ? 0xC7 : 0xC6]);
        if (is16) MachineCodeEncoder.pushImm16(bytes, val);
        else bytes.push(val & 0xFF);
      }
    }

    // 3. XCHG
    else if (op === 'XCHG' && operands.length === 2) {
      const [op1, op2] = operands;
      const is16 = MachineCodeEncoder.determineIs16(op1, op2);
      if (op1.type === 'register' && op2.type === 'register' && is16 && (op1.value === 'AX' || op2.value === 'AX')) {
        const other = op1.value === 'AX' ? (op2.value as string) : (op1.value as string);
        bytes.push(0x90 + MachineCodeEncoder.regCode(other));
      } else if (op2.type === 'register') {
        appendModRM(op1, MachineCodeEncoder.regCode(op2.value as string), [is16 ? 0x87 : 0x86]);
      } else if (op1.type === 'register') {
        appendModRM(op2, MachineCodeEncoder.regCode(op1.value as string), [is16 ? 0x87 : 0x86]);
      }
    }

    // 4. LEA
    else if (op === 'LEA' && operands.length === 2 && operands[0].type === 'register' && operands[1].type === 'memory') {
      appendModRM(operands[1], MachineCodeEncoder.regCode(operands[0].value as string), [0x8D]);
    }

    // 5. ALU two-operand instructions (ADD, OR, ADC, SBB, AND, SUB, XOR, CMP)
    else if (op in ALU_EXT && operands.length === 2) {
      const ext = ALU_EXT[op];
      const [dst, src] = operands;
      const is16 = MachineCodeEncoder.determineIs16(dst, src);

      if (src.type === 'immediate') {
        const val = Number(src.value);
        if (dst.type === 'register' && (dst.value === 'AL' || dst.value === 'AX')) {
          bytes.push((ext << 3) | 0x04 | (is16 ? 1 : 0));
          if (is16) MachineCodeEncoder.pushImm16(bytes, val);
          else bytes.push(val & 0xFF);
        } else {
          appendModRM(dst, ext, [is16 ? 0x81 : 0x80]);
          if (is16) MachineCodeEncoder.pushImm16(bytes, val);
          else bytes.push(val & 0xFF);
        }
      } else if (src.type === 'register') {
        appendModRM(dst, MachineCodeEncoder.regCode(src.value as string), [(ext << 3) | (is16 ? 1 : 0)]);
      } else if (dst.type === 'register' && src.type === 'memory') {
        appendModRM(src, MachineCodeEncoder.regCode(dst.value as string), [(ext << 3) | 0x02 | (is16 ? 1 : 0)]);
      }
    }

    // 6. TEST
    else if (op === 'TEST' && operands.length === 2) {
      const [dst, src] = operands;
      const is16 = MachineCodeEncoder.determineIs16(dst, src);
      if (src.type === 'immediate') {
        const val = Number(src.value);
        if (dst.type === 'register' && (dst.value === 'AL' || dst.value === 'AX')) {
          bytes.push(is16 ? 0xA9 : 0xA8);
        } else {
          appendModRM(dst, 0, [is16 ? 0xF7 : 0xF6]);
        }
        if (is16) MachineCodeEncoder.pushImm16(bytes, val);
        else bytes.push(val & 0xFF);
      } else if (src.type === 'register') {
        appendModRM(dst, MachineCodeEncoder.regCode(src.value as string), [is16 ? 0x85 : 0x84]);
      } else if (dst.type === 'register') {
        appendModRM(src, MachineCodeEncoder.regCode(dst.value as string), [is16 ? 0x85 : 0x84]);
      }
    }

    // 7. INC / DEC
    else if ((op === 'INC' || op === 'DEC') && operands.length === 1) {
      const dst = operands[0];
      const is16 = MachineCodeEncoder.determineIs16(dst);
      if (dst.type === 'register' && is16 && !MachineCodeEncoder.isSegReg(dst.value as string)) {
        bytes.push((op === 'INC' ? 0x40 : 0x48) + MachineCodeEncoder.regCode(dst.value as string));
      } else {
        appendModRM(dst, op === 'INC' ? 0 : 1, [is16 ? 0xFF : 0xFE]);
      }
    }

    // 8. NOT / NEG / MUL / IMUL / DIV / IDIV
    else if (op in UNARY_F6_EXT && operands.length === 1) {
      const dst = operands[0];
      const is16 = MachineCodeEncoder.determineIs16(dst);
      appendModRM(dst, UNARY_F6_EXT[op], [is16 ? 0xF7 : 0xF6]);
    }

    // 9. PUSH / POP
    else if ((op === 'PUSH' || op === 'POP') && operands.length === 1) {
      const dst = operands[0];
      if (dst.type === 'register') {
        const r = dst.value as string;
        if (MachineCodeEncoder.isSegReg(r)) {
          const sregPush: Record<string, number> = { ES: 0x06, CS: 0x0E, SS: 0x16, DS: 0x1E };
          const sregPop: Record<string, number> = { ES: 0x07, CS: 0x0F, SS: 0x17, DS: 0x1F };
          bytes.push(op === 'PUSH' ? sregPush[r] : sregPop[r]);
        } else {
          bytes.push((op === 'PUSH' ? 0x50 : 0x58) + MachineCodeEncoder.regCode(r));
        }
      } else if (dst.type === 'memory') {
        appendModRM(dst, op === 'PUSH' ? 6 : 0, [op === 'PUSH' ? 0xFF : 0x8F]);
      }
    }

    // 10. Shifts & Rotations
    else if (op in SHIFT_EXT && operands.length >= 1) {
      const ext = SHIFT_EXT[op];
      const dst = operands[0];
      const is16 = MachineCodeEncoder.determineIs16(dst);
      const countOp = operands[1];
      if (!countOp || (countOp.type === 'immediate' && Number(countOp.value) === 1)) {
        appendModRM(dst, ext, [is16 ? 0xD1 : 0xD0]);
      } else if (countOp.type === 'register' && countOp.value === 'CL') {
        appendModRM(dst, ext, [is16 ? 0xD3 : 0xD2]);
      } else if (countOp.type === 'immediate') {
        // Note: 8086 hardware requires CL for count > 1; we show shift-by-imm encoding cleanly
        appendModRM(dst, ext, [is16 ? 0xD1 : 0xD0]);
      }
    }

    // 11. Conditional Jumps & Loops (2-byte short relative jump)
    else if (op in JCC_OPCODE && operands.length === 1) {
      const targetName = String(operands[0].value).toUpperCase();
      const targetOffset = labelOffsets?.get(targetName);
      const rel = targetOffset !== undefined ? (targetOffset - (currentOffset + 2)) : 0;
      bytes.push(JCC_OPCODE[op], rel & 0xFF);
    }

    // 12. JMP (short 2-byte if within -128..127 and not reserved as 3-byte near, near 3-byte otherwise)
    else if (op === 'JMP' && operands.length === 1) {
      const targetName = String(operands[0].value).toUpperCase();
      const targetOffset = labelOffsets?.get(targetName);
      if (targetOffset !== undefined) {
        const rel8 = targetOffset - (currentOffset + 2);
        if (rel8 >= -128 && rel8 <= 127 && preferredLength !== 3) {
          bytes.push(0xEB, rel8 & 0xFF);
        } else {
          const rel16 = targetOffset - (currentOffset + 3);
          bytes.push(0xE9);
          MachineCodeEncoder.pushImm16(bytes, rel16);
        }
      } else {
        // Reserve 3-byte near jump on pass 1 for forward targets so offsets remain exact in pass 2
        bytes.push(0xE9, 0x00, 0x00);
      }
    }

    // 13. CALL (3-byte near relative call 0xE8 rel16)
    else if (op === 'CALL' && operands.length === 1) {
      const targetName = String(operands[0].value).toUpperCase();
      const targetOffset = labelOffsets?.get(targetName);
      const rel16 = targetOffset !== undefined ? (targetOffset - (currentOffset + 3)) : 0;
      bytes.push(0xE8);
      MachineCodeEncoder.pushImm16(bytes, rel16);
    }

    // 14. INT imm8 (Software Interrupt 0xCD imm8, e.g. INT 21H -> CD 21)
    else if (op === 'INT' && operands.length === 1) {
      const intNum = Number(operands[0].value) & 0xFF;
      bytes.push(0xCD, intNum);
    }

    // 15. IN (Intel 8086 Port Input: E4 ib, E5 ib, EC, ED)
    else if (op === 'IN' && operands.length === 2) {
      const [dst, src] = operands;
      const is16 = dst.type === 'register' && dst.value === 'AX';
      if (src.type === 'register' && src.value === 'DX') {
        bytes.push(is16 ? 0xED : 0xEC);
      } else if (src.type === 'immediate') {
        bytes.push(is16 ? 0xE5 : 0xE4, Number(src.value) & 0xFF);
      }
    }

    // 16. OUT (Intel 8086 Port Output: E6 ib, E7 ib, EE, EF)
    else if (op === 'OUT' && operands.length === 2) {
      const [dst, src] = operands;
      const is16 = src.type === 'register' && src.value === 'AX';
      if (dst.type === 'register' && dst.value === 'DX') {
        bytes.push(is16 ? 0xEF : 0xEE);
      } else if (dst.type === 'immediate') {
        bytes.push(is16 ? 0xE7 : 0xE6, Number(dst.value) & 0xFF);
      }
    }

    // Fallback if empty
    if (bytes.length === 0) {
      bytes.push(0x90);
    }

    return {
      bytes,
      hex: MachineCodeEncoder.formatBytesHex(bytes),
      bin: MachineCodeEncoder.formatBytesBin(bytes),
    };
  }
}
