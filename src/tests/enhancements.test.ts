/**
 * 8086 Studio - Intel 8086 Simulator
 * Unit Tests: FLAGS Initialization (0002H), Machine Code Encoder, Memory Editing & Syntax Validation
 */

import { describe, it, expect } from 'vitest';
import { Flags } from '../models/Flags';
import { Memory } from '../models/Memory';
import { Parser } from '../core/Parser';
import { CPU } from '../core/CPU';
import { Disassembler } from '../core/Disassembler';

describe('FLAGS Initialization & Binary Format', () => {
  it('initializes FLAGS to 0002H (bit 1 reserved = 1, not F202H)', () => {
    const flags = new Flags();
    expect(flags.toWord()).toBe(0x0002);
    expect(flags.toBinaryString(true)).toBe('0000 0000 0000 0010');
    expect(flags.get('IF')).toBe(false);
  });

  it('keeps bit 1 = 1 when flags change', () => {
    const flags = new Flags();
    flags.set('ZF', true); // bit 6 -> 0x0040
    flags.set('CF', true); // bit 0 -> 0x0001
    // 0x0040 | 0x0002 | 0x0001 = 0x0043
    expect(flags.toWord()).toBe(0x0043);
    expect(flags.toBinaryString(false)).toBe('0000000001000011');
  });
});

describe('Intel 8086 Machine Code Encoder', () => {
  it('generates authentic 8086 HEX & BIN machine code for MOV, ADD, PUSH, POP, HLT', () => {
    const res = Parser.parse(`
      MOV AX, 0005H
      MOV BX, 0003H
      ADD AX, BX
      PUSH AX
      POP BX
      HLT
    `);

    expect(res.errors.length).toBe(0);
    expect(res.instructions[0].machineCodeHex).toBe('B8 05 00');
    expect(res.instructions[0].machineCodeBin).toBe('10111000 00000101 00000000');
    expect(res.instructions[1].machineCodeHex).toBe('BB 03 00');
    expect(res.instructions[2].machineCodeHex).toBe('01 D8');
    expect(res.instructions[3].machineCodeHex).toBe('50');
    expect(res.instructions[4].machineCodeHex).toBe('5B');
    expect(res.instructions[5].machineCodeHex).toBe('F4');
  });

  it('encodes relative branch displacements accurately across two passes', () => {
    const res = Parser.parse(`
      MOV CX, 0003H
      BUCLE:
      INC AX
      LOOP BUCLE
      HLT
    `);

    expect(res.errors.length).toBe(0);
    // MOV CX, 3 -> offset 0 (3 bytes: B9 03 00)
    // BUCLE: INC AX -> offset 3 (1 byte: 40)
    // LOOP BUCLE -> offset 4 (2 bytes: E2 FD -> rel8 = 3 - 6 = -3 = 0xFD)
    expect(res.instructions[1].byteOffset).toBe(3);
    expect(res.instructions[2].byteOffset).toBe(4);
    expect(res.instructions[2].machineCodeHex).toBe('E2 FD');
  });

  it('detects unknown opcodes and undefined jump labels during validation', () => {
    const res = Parser.parse(`
      MOV AX, 1
      INVALIDOP AX, BX
      JMP NON_EXISTENT
    `);

    expect(res.errors.length).toBe(2);
    expect(res.errors[0].line).toBe(3);
    expect(res.errors[1].line).toBe(4);
  });
});

describe('Execution Line Highlighting & Direct Memory Editing', () => {
  it('distinguishes executedLine and nextLine after stepping', () => {
    const cpu = new CPU();
    cpu.loadProgram(`
      MOV AX, 0005H
      MOV BX, 0003H
      ADD AX, BX
      HLT
    `);

    let snap = cpu.getSnapshot();
    expect(snap.executedLine).toBeNull();
    expect(snap.nextLine).toBe(2);

    cpu.step(); // executes line 2
    snap = cpu.getSnapshot();
    expect(snap.executedLine).toBe(2);
    expect(snap.nextLine).toBe(3);

    cpu.step(); // executes line 3
    snap = cpu.getSnapshot();
    expect(snap.executedLine).toBe(3);
    expect(snap.nextLine).toBe(4);
  });

  it('supports manual byte editing and tracks modified memory states accurately', () => {
    const cpu = new CPU();
    const physical = Memory.toPhysicalAddress(0x0710, 0x0015);
    expect(physical).toBe(0x0710 * 16 + 0x0015);

    cpu.editMemoryByte(physical, 0xAB);
    expect(cpu.memory.readByte(physical)).toBe(0xAB);
    expect(cpu.memory.isEverModified(physical)).toBe(true);
    expect(cpu.memory.isRecentlyModified(physical)).toBe(true);
  });

  it('executes emu8086 .COM style program with name, org 100h, and top-level ret', () => {
    const code = `
name "ejemplo1"

org 100h

mov al, 5       ; bin=00000101b
mov bl, 0Ah     ; hex=0Ah or 10h=00001010b

add bl, al      ; 5 + 10 = 15

ret
`;
    const parsed = Parser.parse(code);
    expect(parsed.errors.length).toBe(0);
    expect(parsed.programName).toBe('ejemplo1');
    expect(parsed.instructions.length).toBe(4);
    expect(parsed.instructions[0].byteOffset).toBe(0x0100);
    expect(parsed.instructions[0].machineCodeHex).toBe('B0 05');
    expect(parsed.instructions[1].machineCodeHex).toBe('B3 0A');
    expect(parsed.instructions[2].machineCodeHex).toBe('00 C3');
    expect(parsed.instructions[3].machineCodeHex).toBe('C3');

    const cpu = new CPU();
    const loaded = cpu.loadProgram(code);
    expect(loaded.success).toBe(true);
    expect(cpu.registers.get('IP')).toBe(0x0100);

    cpu.step(); // mov al, 5
    expect(cpu.registers.get('AL')).toBe(5);
    cpu.step(); // mov bl, 0Ah
    expect(cpu.registers.get('BL')).toBe(10);
    cpu.step(); // add bl, al
    expect(cpu.registers.get('BL')).toBe(15);
    expect(cpu.registers.get('BX')).toBe(0x000F);
    expect(cpu.flags.get('PF')).toBe(true); // 00001111 has 4 ones (even parity)
    expect(cpu.flags.get('ZF')).toBe(false);
    expect(cpu.flags.get('CF')).toBe(false);

    cpu.step(); // ret (program termination)
    expect(cpu.getStatus()).toBe('halted');
  });
});

describe('Intel 8086 Disassembler (Round-Trip Byte Decoding)', () => {
  it('disassembles raw machine code bytes with accurate byte-level annotations', () => {
    const d1 = Disassembler.disassembleOne([0xB0, 0x05], 0x0100);
    expect(d1.mnemonic).toBe('MOV AL, 05H');
    expect(d1.annotations.length).toBe(2);
    expect(d1.annotations[0].role).toBe('Opcode');
    expect(d1.annotations[1].role).toBe('Inmediato');

    const d2 = Disassembler.disassembleOne([0xB3, 0x0A], 0x0102);
    expect(d2.mnemonic).toBe('MOV BL, 0AH');

    const d3 = Disassembler.disassembleOne([0x00, 0xC3], 0x0104);
    expect(d3.mnemonic).toBe('ADD BL, AL');
    expect(d3.annotations[1].role).toBe('ModR/M');

    const d4 = Disassembler.disassembleOne([0xC3], 0x0106);
    expect(d4.mnemonic).toBe('RET');

    const d5 = Disassembler.disassembleOne([0xB8, 0x34, 0x12], 0x0100);
    expect(d5.mnemonic).toBe('MOV AX, 1234H');

    const d6 = Disassembler.disassembleOne([0xE2, 0xFD], 0x0104);
    expect(d6.mnemonic).toBe('LOOP 0103H');
  });
});
