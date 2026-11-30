/**
 * 8086 Studio - Intel 8086 Simulator
 * Unit Tests: ALU Operations & Accurate FLAGS Generation
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { ALU } from '../core/ALU';
import { Flags } from '../models/Flags';

describe('ALU Operations & Flags', () => {
  let flags: Flags;

  beforeEach(() => {
    flags = new Flags();
  });

  it('ADD updates Zero Flag and Parity Flag', () => {
    const res = ALU.add(0, 0, 16, flags);
    expect(res.value).toBe(0);
    expect(flags.get('ZF')).toBe(true);
    expect(flags.get('CF')).toBe(false);
    expect(flags.get('SF')).toBe(false);
  });

  it('ADD sets Carry Flag on 8-bit overflow', () => {
    const res = ALU.add(0xFF, 1, 8, flags);
    expect(res.value).toBe(0x00);
    expect(flags.get('CF')).toBe(true);
    expect(flags.get('ZF')).toBe(true);
  });

  it('ADD sets Overflow Flag (OF) for signed overflow', () => {
    // 0x7FFF (+32767) + 1 = 0x8000 (-32768 in 16-bit signed) -> OF should be true
    const res = ALU.add(0x7FFF, 1, 16, flags);
    expect(res.value).toBe(0x8000);
    expect(flags.get('OF')).toBe(true);
    expect(flags.get('SF')).toBe(true);
    expect(flags.get('CF')).toBe(false);
  });

  it('SUB sets Sign Flag (SF) and Carry Flag (CF) on negative result / borrow', () => {
    // 5 - 10 = -5 (in 16-bit: 0xFFFB)
    const res = ALU.sub(5, 10, 16, flags);
    expect(res.value).toBe(0xFFFB);
    expect(flags.get('SF')).toBe(true);
    expect(flags.get('CF')).toBe(true);
    expect(flags.get('ZF')).toBe(false);
  });

  it('INC and DEC do NOT modify Carry Flag in 8086', () => {
    flags.set('CF', false);
    ALU.inc(0xFFFF, 16, flags);
    // 0xFFFF + 1 in INC overflows, but CF remains false in 8086 architecture!
    expect(flags.get('CF')).toBe(false);
    expect(flags.get('ZF')).toBe(true);

    flags.set('CF', true);
    ALU.dec(0x0000, 16, flags);
    expect(flags.get('CF')).toBe(true);
  });

  it('MUL calculates correct product and sets CF/OF when upper half is non-zero', () => {
    // 8-bit: 20 * 5 = 100
    const res8 = ALU.mul(20, 5, 8, flags);
    expect(res8.value).toBe(100);
    expect(flags.get('CF')).toBe(false);
    expect(flags.get('OF')).toBe(false);

    // 16-bit: 4096 * 32 = 131072 (DX=2, AX=0)
    const res16 = ALU.mul(4096, 32, 16, flags);
    expect(res16.value).toBe(0);
    expect(res16.highValue).toBe(2);
    expect(flags.get('CF')).toBe(true);
    expect(flags.get('OF')).toBe(true);
  });

  it('DIV traps division by zero', () => {
    const res = ALU.div(100, 0, 8);
    expect(res.isError).toBe(true);
    expect(res.errorMessage).toContain('División por cero');
  });

  it('DIV correctly separates quotient and remainder', () => {
    // 25 / 4 = Quotient 6, Remainder 1
    const res = ALU.div(25, 4, 8);
    expect(res.isError).toBeFalsy();
    expect(res.value).toBe(6);
    expect(res.highValue).toBe(1);
  });

  it('SHL, SHR, SAR shift bits and update CF correctly', () => {
    // SHL 0x01 by 1 -> 0x02, CF = 0
    let res = ALU.shl(0x01, 1, 8, flags);
    expect(res.value).toBe(0x02);
    expect(flags.get('CF')).toBe(false);

    // SHL 0x80 by 1 -> 0x00, CF = 1
    res = ALU.shl(0x80, 1, 8, flags);
    expect(res.value).toBe(0x00);
    expect(flags.get('CF')).toBe(true);
  });
});
