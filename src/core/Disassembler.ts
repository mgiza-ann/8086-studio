/**
 * 8086 Studio - Intel 8086 Simulator
 * Core: Intel 8086 Disassembler & Byte-Level Decoder
 * Decodes raw Intel 8086 machine code bytes back into human-readable mnemonics and byte roles.
 */

import { toHex } from '../utils/Formatters';

const REG8_NAMES = ['AL', 'CL', 'DL', 'BL', 'AH', 'CH', 'DH', 'BH'];
const REG16_NAMES = ['AX', 'CX', 'DX', 'BX', 'SP', 'BP', 'SI', 'DI'];
const SREG_NAMES = ['ES', 'CS', 'SS', 'DS'];
const RM16_EXPR = ['BX+SI', 'BX+DI', 'BP+SI', 'BP+DI', 'SI', 'DI', 'BP', 'BX'];
const ALU_NAMES = ['ADD', 'OR', 'ADC', 'SBB', 'AND', 'SUB', 'XOR', 'CMP'];
const SHIFT_NAMES = ['ROL', 'ROR', 'RCL', 'RCR', 'SHL', 'SHR', 'SAL', 'SAR'];
const UNARY_F6_NAMES = ['TEST', 'TEST', 'NOT', 'NEG', 'MUL', 'IMUL', 'DIV', 'IDIV'];

const SINGLE_BYTE_MAP: Record<number, string> = {
  0x90: 'NOP',
  0xF4: 'HLT',
  0xF8: 'CLC',
  0xF9: 'STC',
  0xFA: 'CLI',
  0xFB: 'STI',
  0xFC: 'CLD',
  0xFD: 'STD',
  0xC3: 'RET',
  0x06: 'PUSH ES',
  0x0E: 'PUSH CS',
  0x16: 'PUSH SS',
  0x1E: 'PUSH DS',
  0x07: 'POP ES',
  0x17: 'POP SS',
  0x1F: 'POP DS',
};

const JCC_MAP: Record<number, string> = {
  0x72: 'JB',
  0x73: 'JAE',
  0x74: 'JE',
  0x75: 'JNE',
  0x76: 'JBE',
  0x77: 'JA',
  0x7C: 'JL',
  0x7D: 'JGE',
  0x7E: 'JLE',
  0x7F: 'JG',
  0xE0: 'LOOPNE',
  0xE1: 'LOOPE',
  0xE2: 'LOOP',
};

const SEG_PREFIX_MAP: Record<number, string> = {
  0x26: 'ES',
  0x2E: 'CS',
  0x36: 'SS',
  0x3E: 'DS',
};

export interface ByteAnnotation {
  hex: string;
  bin: string;
  role: 'Prefijo' | 'Opcode' | 'ModR/M' | 'Desplaz.' | 'Inmediato';
  detail: string;
}

export interface DisassembledInstruction {
  offset: number;
  length: number;
  bytes: number[];
  hex: string;
  bin: string;
  mnemonic: string;
  annotations: ByteAnnotation[];
}

export class Disassembler {
  private static bHex(b: number): string {
    return (b & 0xFF).toString(16).toUpperCase().padStart(2, '0');
  }

  private static bBin(b: number): string {
    return (b & 0xFF).toString(2).padStart(8, '0');
  }

  private static signed8(b: number): number {
    const u = b & 0xFF;
    return u > 127 ? u - 256 : u;
  }

  private static signed16(lo: number, hi: number): number {
    const u = ((hi & 0xFF) << 8) | (lo & 0xFF);
    return u > 32767 ? u - 65536 : u;
  }

  /**
   * Decodes ModR/M + optional displacement bytes starting at `idx`
   */
  private static decodeModRM(
    bytes: number[],
    idx: number,
    is16: boolean,
    segOverride?: string,
    annotations?: ByteAnnotation[],
    extName?: string
  ): { rmStr: string; regCode: number; nextIdx: number; isMem: boolean } {
    const modrm = bytes[idx] ?? 0;
    const mod = (modrm >> 6) & 0x03;
    const reg = (modrm >> 3) & 0x07;
    const rm = modrm & 0x07;
    let cursor = idx + 1;

    const regLabel = extName ? `/${reg} (${extName})` : (is16 ? REG16_NAMES[reg] : REG8_NAMES[reg]);

    if (mod === 0b11) {
      const rmName = is16 ? REG16_NAMES[rm] : REG8_NAMES[rm];
      annotations?.push({
        hex: Disassembler.bHex(modrm),
        bin: Disassembler.bBin(modrm),
        role: 'ModR/M',
        detail: `mod=11 (reg), reg=${regLabel}, r/m=${rmName}`,
      });
      return { rmStr: rmName, regCode: reg, nextIdx: cursor, isMem: false };
    }

    const prefix = segOverride ? `${segOverride}:` : '';

    if (mod === 0b00 && rm === 0b110) {
      const lo = bytes[cursor] ?? 0;
      const hi = bytes[cursor + 1] ?? 0;
      const disp16 = ((hi & 0xFF) << 8) | (lo & 0xFF);
      annotations?.push({
        hex: Disassembler.bHex(modrm),
        bin: Disassembler.bBin(modrm),
        role: 'ModR/M',
        detail: `mod=00, reg=${regLabel}, directo [disp16]`,
      });
      annotations?.push({
        hex: `${Disassembler.bHex(lo)} ${Disassembler.bHex(hi)}`,
        bin: `${Disassembler.bBin(lo)} ${Disassembler.bBin(hi)}`,
        role: 'Desplaz.',
        detail: `Dirección directa ${toHex(disp16, 4)} (LE)`,
      });
      cursor += 2;
      return { rmStr: `${prefix}[${toHex(disp16, 4)}]`, regCode: reg, nextIdx: cursor, isMem: true };
    }

    const baseExpr = RM16_EXPR[rm];
    annotations?.push({
      hex: Disassembler.bHex(modrm),
      bin: Disassembler.bBin(modrm),
      role: 'ModR/M',
      detail: `mod=${mod.toString(2).padStart(2, '0')}, reg=${regLabel}, r/m=[${baseExpr}]`,
    });

    if (mod === 0b00) {
      return { rmStr: `${prefix}[${baseExpr}]`, regCode: reg, nextIdx: cursor, isMem: true };
    }

    if (mod === 0b01) {
      const d8 = Disassembler.signed8(bytes[cursor] ?? 0);
      annotations?.push({
        hex: Disassembler.bHex(bytes[cursor] ?? 0),
        bin: Disassembler.bBin(bytes[cursor] ?? 0),
        role: 'Desplaz.',
        detail: `Desplazamiento 8-bit (${d8 >= 0 ? `+${d8}` : d8})`,
      });
      cursor += 1;
      const dispTxt = d8 === 0 ? '' : d8 > 0 ? `+${toHex(d8, 2)}` : `-${toHex(-d8, 2)}`;
      return { rmStr: `${prefix}[${baseExpr}${dispTxt}]`, regCode: reg, nextIdx: cursor, isMem: true };
    }

    // mod === 0b10
    const lo = bytes[cursor] ?? 0;
    const hi = bytes[cursor + 1] ?? 0;
    const d16 = Disassembler.signed16(lo, hi);
    annotations?.push({
      hex: `${Disassembler.bHex(lo)} ${Disassembler.bHex(hi)}`,
      bin: `${Disassembler.bBin(lo)} ${Disassembler.bBin(hi)}`,
      role: 'Desplaz.',
      detail: `Desplazamiento 16-bit LE (${d16 >= 0 ? `+${d16}` : d16})`,
    });
    cursor += 2;
    const dispTxt = d16 === 0 ? '' : d16 > 0 ? `+${toHex(d16, 4)}` : `-${toHex(-d16, 4)}`;
    return { rmStr: `${prefix}[${baseExpr}${dispTxt}]`, regCode: reg, nextIdx: cursor, isMem: true };
  }

  /**
   * Disassembles a single Intel 8086 instruction from raw bytes
   */
  public static disassembleOne(bytes: number[], startOffset: number = 0): DisassembledInstruction {
    const annotations: ByteAnnotation[] = [];
    let idx = 0;
    let segOverride: string | undefined;

    if (bytes.length === 0) {
      return {
        offset: startOffset,
        length: 0,
        bytes: [],
        hex: '',
        bin: '',
        mnemonic: 'DB 00H',
        annotations: [],
      };
    }

    // Check optional segment override prefix
    if (bytes[idx] in SEG_PREFIX_MAP && bytes.length > 1) {
      segOverride = SEG_PREFIX_MAP[bytes[idx]];
      annotations.push({
        hex: Disassembler.bHex(bytes[idx]),
        bin: Disassembler.bBin(bytes[idx]),
        role: 'Prefijo',
        detail: `Segmento ${segOverride}:`,
      });
      idx++;
    }

    const op = bytes[idx] ?? 0;
    idx++;

    let mnemonic = `DB ${toHex(op, 2)}`;

    // 1. Single-byte opcodes
    if (op in SINGLE_BYTE_MAP) {
      mnemonic = SINGLE_BYTE_MAP[op];
      annotations.push({
        hex: Disassembler.bHex(op),
        bin: Disassembler.bBin(op),
        role: 'Opcode',
        detail: `Instrucción ${mnemonic}`,
      });
    }

    // 2. INC reg16 (0x40..0x47), DEC reg16 (0x48..0x4F)
    else if (op >= 0x40 && op <= 0x4F) {
      const isDec = op >= 0x48;
      const reg = REG16_NAMES[op & 7];
      mnemonic = `${isDec ? 'DEC' : 'INC'} ${reg}`;
      annotations.push({
        hex: Disassembler.bHex(op),
        bin: Disassembler.bBin(op),
        role: 'Opcode',
        detail: `${isDec ? 'DEC' : 'INC'} registro 16-bit (${reg})`,
      });
    }

    // 3. PUSH reg16 (0x50..0x57), POP reg16 (0x58..0x5F)
    else if (op >= 0x50 && op <= 0x5F) {
      const isPop = op >= 0x58;
      const reg = REG16_NAMES[op & 7];
      mnemonic = `${isPop ? 'POP' : 'PUSH'} ${reg}`;
      annotations.push({
        hex: Disassembler.bHex(op),
        bin: Disassembler.bBin(op),
        role: 'Opcode',
        detail: `${isPop ? 'POP' : 'PUSH'} registro 16-bit (${reg})`,
      });
    }

    // 4. XCHG AX, reg16 (0x91..0x97)
    else if (op >= 0x91 && op <= 0x97) {
      const reg = REG16_NAMES[op & 7];
      mnemonic = `XCHG AX, ${reg}`;
      annotations.push({
        hex: Disassembler.bHex(op),
        bin: Disassembler.bBin(op),
        role: 'Opcode',
        detail: `Intercambio compacto AX con ${reg}`,
      });
    }

    // 5. MOV reg8, imm8 (0xB0..0xB7)
    else if (op >= 0xB0 && op <= 0xB7) {
      const reg = REG8_NAMES[op & 7];
      const imm = bytes[idx] ?? 0;
      idx++;
      mnemonic = `MOV ${reg}, ${toHex(imm, 2)}`;
      annotations.push({
        hex: Disassembler.bHex(op),
        bin: Disassembler.bBin(op),
        role: 'Opcode',
        detail: `MOV ${reg}, imm8`,
      });
      annotations.push({
        hex: Disassembler.bHex(imm),
        bin: Disassembler.bBin(imm),
        role: 'Inmediato',
        detail: `Valor 8-bit: ${toHex(imm, 2)} (${imm} dec)`,
      });
    }

    // 6. MOV reg16, imm16 (0xB8..0xBF)
    else if (op >= 0xB8 && op <= 0xBF) {
      const reg = REG16_NAMES[op & 7];
      const lo = bytes[idx] ?? 0;
      const hi = bytes[idx + 1] ?? 0;
      const imm16 = (hi << 8) | lo;
      idx += 2;
      mnemonic = `MOV ${reg}, ${toHex(imm16, 4)}`;
      annotations.push({
        hex: Disassembler.bHex(op),
        bin: Disassembler.bBin(op),
        role: 'Opcode',
        detail: `MOV ${reg}, imm16`,
      });
      annotations.push({
        hex: `${Disassembler.bHex(lo)} ${Disassembler.bHex(hi)}`,
        bin: `${Disassembler.bBin(lo)} ${Disassembler.bBin(hi)}`,
        role: 'Inmediato',
        detail: `Valor 16-bit Little-Endian: ${toHex(imm16, 4)} (${imm16} dec)`,
      });
    }

    // 7. MOV r/m, reg & MOV reg, r/m (0x88..0x8B)
    else if (op >= 0x88 && op <= 0x8B) {
      const is16 = (op & 1) === 1;
      const toReg = (op & 2) !== 0;
      annotations.push({
        hex: Disassembler.bHex(op),
        bin: Disassembler.bBin(op),
        role: 'Opcode',
        detail: `MOV ${toReg ? 'reg, r/m' : 'r/m, reg'} (${is16 ? '16-bit' : '8-bit'})`,
      });
      const mod = Disassembler.decodeModRM(bytes, idx, is16, segOverride, annotations);
      idx = mod.nextIdx;
      const regName = is16 ? REG16_NAMES[mod.regCode] : REG8_NAMES[mod.regCode];
      mnemonic = toReg ? `MOV ${regName}, ${mod.rmStr}` : `MOV ${mod.rmStr}, ${regName}`;
    }

    // 8. MOV sreg (0x8C, 0x8E) & LEA (0x8D)
    else if (op === 0x8C || op === 0x8E || op === 0x8D) {
      annotations.push({
        hex: Disassembler.bHex(op),
        bin: Disassembler.bBin(op),
        role: 'Opcode',
        detail: op === 0x8D ? 'LEA reg16, mem' : 'MOV segmento',
      });
      const mod = Disassembler.decodeModRM(bytes, idx, true, segOverride, annotations);
      idx = mod.nextIdx;
      if (op === 0x8D) {
        mnemonic = `LEA ${REG16_NAMES[mod.regCode]}, ${mod.rmStr}`;
      } else if (op === 0x8C) {
        mnemonic = `MOV ${mod.rmStr}, ${SREG_NAMES[mod.regCode & 3]}`;
      } else {
        mnemonic = `MOV ${SREG_NAMES[mod.regCode & 3]}, ${mod.rmStr}`;
      }
    }

    // 9. MOV r/m, imm (0xC6, 0xC7)
    else if (op === 0xC6 || op === 0xC7) {
      const is16 = op === 0xC7;
      annotations.push({
        hex: Disassembler.bHex(op),
        bin: Disassembler.bBin(op),
        role: 'Opcode',
        detail: `MOV r/m, imm${is16 ? '16' : '8'}`,
      });
      const mod = Disassembler.decodeModRM(bytes, idx, is16, segOverride, annotations, 'MOV');
      idx = mod.nextIdx;
      const ptr = mod.isMem ? (is16 ? 'WORD PTR ' : 'BYTE PTR ') : '';
      if (is16) {
        const lo = bytes[idx] ?? 0;
        const hi = bytes[idx + 1] ?? 0;
        const imm16 = (hi << 8) | lo;
        idx += 2;
        annotations.push({
          hex: `${Disassembler.bHex(lo)} ${Disassembler.bHex(hi)}`,
          bin: `${Disassembler.bBin(lo)} ${Disassembler.bBin(hi)}`,
          role: 'Inmediato',
          detail: `Valor 16-bit LE: ${toHex(imm16, 4)}`,
        });
        mnemonic = `MOV ${ptr}${mod.rmStr}, ${toHex(imm16, 4)}`;
      } else {
        const imm = bytes[idx] ?? 0;
        idx++;
        annotations.push({
          hex: Disassembler.bHex(imm),
          bin: Disassembler.bBin(imm),
          role: 'Inmediato',
          detail: `Valor 8-bit: ${toHex(imm, 2)}`,
        });
        mnemonic = `MOV ${ptr}${mod.rmStr}, ${toHex(imm, 2)}`;
      }
    }

    // 10. XCHG r/m, reg (0x86, 0x87) & TEST r/m, reg (0x84, 0x85)
    else if (op >= 0x84 && op <= 0x87) {
      const is16 = (op & 1) === 1;
      const name = op >= 0x86 ? 'XCHG' : 'TEST';
      annotations.push({
        hex: Disassembler.bHex(op),
        bin: Disassembler.bBin(op),
        role: 'Opcode',
        detail: `${name} r/m, reg (${is16 ? '16-bit' : '8-bit'})`,
      });
      const mod = Disassembler.decodeModRM(bytes, idx, is16, segOverride, annotations);
      idx = mod.nextIdx;
      const regName = is16 ? REG16_NAMES[mod.regCode] : REG8_NAMES[mod.regCode];
      mnemonic = `${name} ${mod.rmStr}, ${regName}`;
    }

    // 10b. MOV AL/AX, [moffs16] & MOV [moffs16], AL/AX (0xA0..0xA3)
    else if (op >= 0xA0 && op <= 0xA3) {
      const is16 = (op & 1) === 1;
      const toMem = (op & 2) !== 0;
      const acc = is16 ? 'AX' : 'AL';
      const lo = bytes[idx] ?? 0;
      const hi = bytes[idx + 1] ?? 0;
      const addr = (hi << 8) | lo;
      idx += 2;
      const prefix = segOverride ? `${segOverride}:` : '';
      annotations.push({
        hex: Disassembler.bHex(op),
        bin: Disassembler.bBin(op),
        role: 'Opcode',
        detail: toMem ? `MOV [disp16], ${acc}` : `MOV ${acc}, [disp16]`,
      });
      annotations.push({
        hex: `${Disassembler.bHex(lo)} ${Disassembler.bHex(hi)}`,
        bin: `${Disassembler.bBin(lo)} ${Disassembler.bBin(hi)}`,
        role: 'Desplaz.',
        detail: `Dirección directa ${toHex(addr, 4)} (LE)`,
      });
      mnemonic = toMem
        ? `MOV ${prefix}[${toHex(addr, 4)}], ${acc}`
        : `MOV ${acc}, ${prefix}[${toHex(addr, 4)}]`;
    }

    // 11. Standard ALU instructions (ADD/OR/ADC/SBB/AND/SUB/XOR/CMP): 0x00..0x3D
    else if (op <= 0x3D && (op & 0x07) <= 5) {
      const aluIdx = (op >> 3) & 0x07;
      const aluName = ALU_NAMES[aluIdx];
      const sub = op & 0x07;
      const is16 = (sub & 1) === 1;

      if (sub === 4 || sub === 5) {
        annotations.push({
          hex: Disassembler.bHex(op),
          bin: Disassembler.bBin(op),
          role: 'Opcode',
          detail: `${aluName} ${is16 ? 'AX, imm16' : 'AL, imm8'}`,
        });
        if (is16) {
          const lo = bytes[idx] ?? 0;
          const hi = bytes[idx + 1] ?? 0;
          const imm16 = (hi << 8) | lo;
          idx += 2;
          annotations.push({
            hex: `${Disassembler.bHex(lo)} ${Disassembler.bHex(hi)}`,
            bin: `${Disassembler.bBin(lo)} ${Disassembler.bBin(hi)}`,
            role: 'Inmediato',
            detail: `Valor 16-bit LE: ${toHex(imm16, 4)}`,
          });
          mnemonic = `${aluName} AX, ${toHex(imm16, 4)}`;
        } else {
          const imm = bytes[idx] ?? 0;
          idx++;
          annotations.push({
            hex: Disassembler.bHex(imm),
            bin: Disassembler.bBin(imm),
            role: 'Inmediato',
            detail: `Valor 8-bit: ${toHex(imm, 2)}`,
          });
          mnemonic = `${aluName} AL, ${toHex(imm, 2)}`;
        }
      } else {
        const toReg = (sub & 2) !== 0;
        annotations.push({
          hex: Disassembler.bHex(op),
          bin: Disassembler.bBin(op),
          role: 'Opcode',
          detail: `${aluName} ${toReg ? 'reg, r/m' : 'r/m, reg'} (${is16 ? '16-bit' : '8-bit'})`,
        });
        const mod = Disassembler.decodeModRM(bytes, idx, is16, segOverride, annotations);
        idx = mod.nextIdx;
        const regName = is16 ? REG16_NAMES[mod.regCode] : REG8_NAMES[mod.regCode];
        mnemonic = toReg ? `${aluName} ${regName}, ${mod.rmStr}` : `${aluName} ${mod.rmStr}, ${regName}`;
      }
    }

    // 12. Group 1 ALU r/m, imm (0x80, 0x81)
    else if (op === 0x80 || op === 0x81) {
      const is16 = op === 0x81;
      const ext = ((bytes[idx] ?? 0) >> 3) & 7;
      const aluName = ALU_NAMES[ext];
      annotations.push({
        hex: Disassembler.bHex(op),
        bin: Disassembler.bBin(op),
        role: 'Opcode',
        detail: `${aluName} r/m, imm${is16 ? '16' : '8'}`,
      });
      const mod = Disassembler.decodeModRM(bytes, idx, is16, segOverride, annotations, aluName);
      idx = mod.nextIdx;
      if (is16) {
        const lo = bytes[idx] ?? 0;
        const hi = bytes[idx + 1] ?? 0;
        const imm16 = (hi << 8) | lo;
        idx += 2;
        annotations.push({
          hex: `${Disassembler.bHex(lo)} ${Disassembler.bHex(hi)}`,
          bin: `${Disassembler.bBin(lo)} ${Disassembler.bBin(hi)}`,
          role: 'Inmediato',
          detail: `Valor 16-bit LE: ${toHex(imm16, 4)}`,
        });
        mnemonic = `${aluName} ${mod.rmStr}, ${toHex(imm16, 4)}`;
      } else {
        const imm = bytes[idx] ?? 0;
        idx++;
        annotations.push({
          hex: Disassembler.bHex(imm),
          bin: Disassembler.bBin(imm),
          role: 'Inmediato',
          detail: `Valor 8-bit: ${toHex(imm, 2)}`,
        });
        mnemonic = `${aluName} ${mod.rmStr}, ${toHex(imm, 2)}`;
      }
    }

    // 13. Group 3 Unary (0xF6, 0xF7): TEST, NOT, NEG, MUL, IMUL, DIV, IDIV
    else if (op === 0xF6 || op === 0xF7) {
      const is16 = op === 0xF7;
      const ext = ((bytes[idx] ?? 0) >> 3) & 7;
      const name = UNARY_F6_NAMES[ext];
      annotations.push({
        hex: Disassembler.bHex(op),
        bin: Disassembler.bBin(op),
        role: 'Opcode',
        detail: `${name} r/m${is16 ? '16' : '8'}`,
      });
      const mod = Disassembler.decodeModRM(bytes, idx, is16, segOverride, annotations, name);
      idx = mod.nextIdx;
      if (ext === 0 || ext === 1) {
        if (is16) {
          const lo = bytes[idx] ?? 0;
          const hi = bytes[idx + 1] ?? 0;
          const imm16 = (hi << 8) | lo;
          idx += 2;
          mnemonic = `TEST ${mod.rmStr}, ${toHex(imm16, 4)}`;
        } else {
          const imm = bytes[idx] ?? 0;
          idx++;
          mnemonic = `TEST ${mod.rmStr}, ${toHex(imm, 2)}`;
        }
      } else {
        mnemonic = `${name} ${mod.rmStr}`;
      }
    }

    // 14. Group 4/5 (0xFE, 0xFF): INC/DEC/PUSH r/m
    else if (op === 0xFE || op === 0xFF) {
      const is16 = op === 0xFF;
      const ext = ((bytes[idx] ?? 0) >> 3) & 7;
      const name = ext === 0 ? 'INC' : ext === 1 ? 'DEC' : ext === 6 ? 'PUSH' : 'GRP5';
      annotations.push({
        hex: Disassembler.bHex(op),
        bin: Disassembler.bBin(op),
        role: 'Opcode',
        detail: `${name} r/m${is16 ? '16' : '8'}`,
      });
      const mod = Disassembler.decodeModRM(bytes, idx, is16, segOverride, annotations, name);
      idx = mod.nextIdx;
      mnemonic = `${name} ${mod.rmStr}`;
    }

    // 15. POP mem16 (0x8F)
    else if (op === 0x8F) {
      annotations.push({
        hex: Disassembler.bHex(op),
        bin: Disassembler.bBin(op),
        role: 'Opcode',
        detail: 'POP m16',
      });
      const mod = Disassembler.decodeModRM(bytes, idx, true, segOverride, annotations, 'POP');
      idx = mod.nextIdx;
      mnemonic = `POP ${mod.rmStr}`;
    }

    // 16. Shifts & Rotations (0xD0..0xD3)
    else if (op >= 0xD0 && op <= 0xD3) {
      const is16 = (op & 1) === 1;
      const byCL = (op & 2) !== 0;
      const ext = ((bytes[idx] ?? 0) >> 3) & 7;
      const name = SHIFT_NAMES[ext];
      annotations.push({
        hex: Disassembler.bHex(op),
        bin: Disassembler.bBin(op),
        role: 'Opcode',
        detail: `${name} r/m${is16 ? '16' : '8'}, ${byCL ? 'CL' : '1'}`,
      });
      const mod = Disassembler.decodeModRM(bytes, idx, is16, segOverride, annotations, name);
      idx = mod.nextIdx;
      mnemonic = `${name} ${mod.rmStr}, ${byCL ? 'CL' : '1'}`;
    }

    // 17. TEST AL/AX, imm (0xA8, 0xA9)
    else if (op === 0xA8 || op === 0xA9) {
      const is16 = op === 0xA9;
      annotations.push({
        hex: Disassembler.bHex(op),
        bin: Disassembler.bBin(op),
        role: 'Opcode',
        detail: `TEST ${is16 ? 'AX, imm16' : 'AL, imm8'}`,
      });
      if (is16) {
        const lo = bytes[idx] ?? 0;
        const hi = bytes[idx + 1] ?? 0;
        const imm16 = (hi << 8) | lo;
        idx += 2;
        mnemonic = `TEST AX, ${toHex(imm16, 4)}`;
      } else {
        const imm = bytes[idx] ?? 0;
        idx++;
        mnemonic = `TEST AL, ${toHex(imm, 2)}`;
      }
    }

    // 18. Conditional Jumps & LOOP (short rel8)
    else if (op in JCC_MAP) {
      const name = JCC_MAP[op];
      const rel8 = Disassembler.signed8(bytes[idx] ?? 0);
      const target = (startOffset + idx + 1 + rel8) & 0xFFFF;
      annotations.push({
        hex: Disassembler.bHex(op),
        bin: Disassembler.bBin(op),
        role: 'Opcode',
        detail: `Salto condicional ${name} rel8`,
      });
      annotations.push({
        hex: Disassembler.bHex(bytes[idx] ?? 0),
        bin: Disassembler.bBin(bytes[idx] ?? 0),
        role: 'Desplaz.',
        detail: `Salto relativo ${rel8 >= 0 ? `+${rel8}` : rel8} → destino ${toHex(target, 4)}`,
      });
      idx++;
      mnemonic = `${name} ${toHex(target, 4)}`;
    }

    // 19. JMP short (0xEB)
    else if (op === 0xEB) {
      const rel8 = Disassembler.signed8(bytes[idx] ?? 0);
      const target = (startOffset + idx + 1 + rel8) & 0xFFFF;
      annotations.push({
        hex: Disassembler.bHex(op),
        bin: Disassembler.bBin(op),
        role: 'Opcode',
        detail: 'JMP corto (rel8)',
      });
      annotations.push({
        hex: Disassembler.bHex(bytes[idx] ?? 0),
        bin: Disassembler.bBin(bytes[idx] ?? 0),
        role: 'Desplaz.',
        detail: `Salto relativo ${rel8 >= 0 ? `+${rel8}` : rel8} → destino ${toHex(target, 4)}`,
      });
      idx++;
      mnemonic = `JMP ${toHex(target, 4)}`;
    }

    // 20. JMP near (0xE9) & CALL near (0xE8)
    else if (op === 0xE8 || op === 0xE9) {
      const name = op === 0xE8 ? 'CALL' : 'JMP';
      const lo = bytes[idx] ?? 0;
      const hi = bytes[idx + 1] ?? 0;
      const rel16 = Disassembler.signed16(lo, hi);
      const target = (startOffset + idx + 2 + rel16) & 0xFFFF;
      annotations.push({
        hex: Disassembler.bHex(op),
        bin: Disassembler.bBin(op),
        role: 'Opcode',
        detail: `${name} cercano (rel16)`,
      });
      annotations.push({
        hex: `${Disassembler.bHex(lo)} ${Disassembler.bHex(hi)}`,
        bin: `${Disassembler.bBin(lo)} ${Disassembler.bBin(hi)}`,
        role: 'Desplaz.',
        detail: `Relativo ${rel16 >= 0 ? `+${rel16}` : rel16} → destino ${toHex(target, 4)}`,
      });
      idx += 2;
      mnemonic = `${name} ${toHex(target, 4)}`;
    }

    // 21. INT imm8 (0xCD)
    else if (op === 0xCD) {
      const intNum = bytes[idx] ?? 0;
      idx++;
      annotations.push({
        hex: Disassembler.bHex(op),
        bin: Disassembler.bBin(op),
        role: 'Opcode',
        detail: 'Interrupción de software (INT imm8)',
      });
      annotations.push({
        hex: Disassembler.bHex(intNum),
        bin: Disassembler.bBin(intNum),
        role: 'Inmediato',
        detail: `Vector de interrupción ${toHex(intNum, 2)}`,
      });
      mnemonic = `INT ${toHex(intNum, 2)}`;
    }

    // 22. IN AL/AX, imm8 (0xE4, 0xE5) & OUT imm8, AL/AX (0xE6, 0xE7)
    else if (op === 0xE4 || op === 0xE5 || op === 0xE6 || op === 0xE7) {
      const isOut = op === 0xE6 || op === 0xE7;
      const is16 = op === 0xE5 || op === 0xE7;
      const reg = is16 ? 'AX' : 'AL';
      const port = bytes[idx] ?? 0;
      idx++;
      annotations.push({
        hex: Disassembler.bHex(op),
        bin: Disassembler.bBin(op),
        role: 'Opcode',
        detail: isOut ? `OUT imm8, ${reg} (escritura a puerto)` : `IN ${reg}, imm8 (lectura de puerto)`,
      });
      annotations.push({
        hex: Disassembler.bHex(port),
        bin: Disassembler.bBin(port),
        role: 'Inmediato',
        detail: `Dirección de puerto E/S ${toHex(port, 2)}`,
      });
      mnemonic = isOut ? `OUT ${toHex(port, 2)}, ${reg}` : `IN ${reg}, ${toHex(port, 2)}`;
    }

    // 23. IN AL/AX, DX (0xEC, 0xED) & OUT DX, AL/AX (0xEE, 0xEF)
    else if (op >= 0xEC && op <= 0xEF) {
      const isOut = op === 0xEE || op === 0xEF;
      const is16 = op === 0xED || op === 0xEF;
      const reg = is16 ? 'AX' : 'AL';
      annotations.push({
        hex: Disassembler.bHex(op),
        bin: Disassembler.bBin(op),
        role: 'Opcode',
        detail: isOut ? `OUT DX, ${reg} (escritura a puerto en DX)` : `IN ${reg}, DX (lectura de puerto en DX)`,
      });
      mnemonic = isOut ? `OUT DX, ${reg}` : `IN ${reg}, DX`;
    }

    const usedBytes = bytes.slice(0, Math.min(idx, bytes.length));
    return {
      offset: startOffset,
      length: usedBytes.length,
      bytes: usedBytes,
      hex: usedBytes.map(Disassembler.bHex).join(' '),
      bin: usedBytes.map(Disassembler.bBin).join(' '),
      mnemonic,
      annotations,
    };
  }
}
