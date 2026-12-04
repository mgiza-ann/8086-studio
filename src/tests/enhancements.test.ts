/**
 * 8086 Studio - Intel 8086 Simulator
 * Unit Tests: FLAGS Initialization (0002H), Machine Code Encoder, Memory Editing & Syntax Validation
 */

import { describe, it, expect } from 'vitest';
import { Flags } from '../models/Flags';
import { Memory } from '../models/Memory';
import { Parser } from '../core/Parser';
import { CPU } from '../core/CPU';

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
});
