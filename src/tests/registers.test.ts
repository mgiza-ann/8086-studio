/**
 * 8086 Studio - Intel 8086 Simulator
 * Unit Tests: Registers & 16-bit to 8-bit Synchronization
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { Registers } from '../models/Registers';

describe('Registers & Synchronization', () => {
  let registers: Registers;

  beforeEach(() => {
    registers = new Registers();
  });

  it('synchronizes AX when modifying AL and AH', () => {
    registers.set('AH', 0x12);
    registers.set('AL', 0x34);
    expect(registers.get('AX')).toBe(0x1234);
    expect(registers.get('AH')).toBe(0x12);
    expect(registers.get('AL')).toBe(0x34);
  });

  it('synchronizes AH and AL when modifying AX', () => {
    registers.set('AX', 0xABCD);
    expect(registers.get('AH')).toBe(0xAB);
    expect(registers.get('AL')).toBe(0xCD);
  });

  it('synchronizes BX, CX, and DX correctly with their 8-bit halves', () => {
    registers.set('BX', 0x5678);
    expect(registers.get('BH')).toBe(0x56);
    expect(registers.get('BL')).toBe(0x78);

    registers.set('CH', 0xEE);
    registers.set('CL', 0xFF);
    expect(registers.get('CX')).toBe(0xEEFF);

    registers.set('DX', 0x4020);
    expect(registers.get('DH')).toBe(0x40);
    expect(registers.get('DL')).toBe(0x20);
  });

  it('tracks modified registers', () => {
    registers.clearModifiedFlags();
    expect(registers.isModified('AX')).toBe(false);

    registers.set('AL', 0x55);
    expect(registers.isModified('AL')).toBe(true);
    expect(registers.isModified('AX')).toBe(true);
  });

  it('correctly handles segment and pointer registers', () => {
    registers.set('CS', 0x1000);
    registers.set('IP', 0x0200);
    registers.set('SS', 0x2000);
    registers.set('SP', 0x0100);

    expect(registers.get('CS')).toBe(0x1000);
    expect(registers.get('IP')).toBe(0x0200);
    expect(registers.get('SS')).toBe(0x2000);
    expect(registers.get('SP')).toBe(0x0100);
  });
});
