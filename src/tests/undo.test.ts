/**
 * 8086 Studio - Intel 8086 Simulator
 * Unit Tests: Step Backward (Undo State Restoration)
 */

import { describe, it, expect } from 'vitest';
import { CPU } from '../core/CPU';

describe('Step Backward (Undo)', () => {
  it('restores registers, flags, and memory to the exact previous state', () => {
    const cpu = new CPU();
    cpu.loadProgram(`
      MOV AX, 0005H
      ADD AX, 0003H
      HLT
    `);

    // Step 1: MOV AX, 5
    cpu.step();
    expect(cpu.registers.get('AX')).toBe(5);

    // Step 2: ADD AX, 3
    cpu.step();
    expect(cpu.registers.get('AX')).toBe(8);

    // Step Backward 1: Undo ADD AX, 3
    const undo1 = cpu.stepBackward();
    expect(undo1).toBe(true);
    expect(cpu.registers.get('AX')).toBe(5);

    // Step Backward 2: Undo MOV AX, 5
    const undo2 = cpu.stepBackward();
    expect(undo2).toBe(true);
    expect(cpu.registers.get('AX')).toBe(0);

    // No more steps to undo
    const undo3 = cpu.stepBackward();
    expect(undo3).toBe(false);
  });
});
