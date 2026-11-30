/**
 * 8086 Studio - Intel 8086 Simulator
 * Unit Tests: Assembly Lexer, Parser & Number Literals
 */

import { describe, it, expect } from 'vitest';
import { Parser } from '../core/Parser';
import { parseNumberLiteral } from '../utils/Validators';

describe('Assembly Parser & Validators', () => {
  it('parses various numeric formats: hex (H and 0x), binary (b and 0b), decimal, and characters', () => {
    expect(parseNumberLiteral('10')).toBe(10);
    expect(parseNumberLiteral('-5')).toBe(-5);
    expect(parseNumberLiteral('0x1F')).toBe(31);
    expect(parseNumberLiteral('1FH')).toBe(31);
    expect(parseNumberLiteral('0FFh')).toBe(255);
    expect(parseNumberLiteral('1010b')).toBe(10);
    expect(parseNumberLiteral('0b1100')).toBe(12);
    expect(parseNumberLiteral("'A'")).toBe(65);
  });

  it('parses memory operands with displacements, base and index registers', () => {
    const mem1 = Parser.parseMemoryOperand('[BX]');
    expect(mem1?.baseReg).toBe('BX');
    expect(mem1?.displacement).toBe(0);

    const mem2 = Parser.parseMemoryOperand('[BX+SI+4]');
    expect(mem2?.baseReg).toBe('BX');
    expect(mem2?.indexReg).toBe('SI');
    expect(mem2?.displacement).toBe(4);

    const mem3 = Parser.parseMemoryOperand('BYTE PTR ES:[BP-2]');
    expect(mem3?.sizeSpecifier).toBe('BYTE');
    expect(mem3?.segmentOverride).toBe('ES');
    expect(mem3?.baseReg).toBe('BP');
    expect(mem3?.displacement).toBe(-2);
  });

  it('correctly maps labels to instructions and offsets', () => {
    const code = `
      MOV AX, 1
      START:
      ADD AX, 2
      JMP START
    `;
    const res = Parser.parse(code);
    expect(res.errors.length).toBe(0);
    expect(res.instructions.length).toBe(3);
    expect(res.labels.get('START')).toBe(1);
  });

  it('parses DB and DW data directives', () => {
    const code = `
      NUMS DB 10, 20, 30
      WORD_VAL DW 1000H
    `;
    const res = Parser.parse(code);
    expect(res.errors.length).toBe(0);
    expect(res.dataDirectives.length).toBe(2);
    expect(res.dataDirectives[0].values).toEqual([10, 20, 30]);
    expect(res.dataDirectives[1].values).toEqual([0x1000]);
  });
});
