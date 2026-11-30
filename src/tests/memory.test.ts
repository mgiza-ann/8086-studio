/**
 * 8086 Studio - Intel 8086 Simulator
 * Unit Tests: Memory Segmentation, Little-Endian & Stack
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { Memory } from '../models/Memory';
import { CPU } from '../core/CPU';

describe('Memory & Stack', () => {
  let memory: Memory;

  beforeEach(() => {
    memory = new Memory();
  });

  it('translates Segment:Offset to 20-bit physical address accurately', () => {
    // 0x0710:0x0020 -> (0x0710 * 16) + 0x0020 = 0x07100 + 0x0020 = 0x07120
    const physical = Memory.toPhysicalAddress(0x0710, 0x0020);
    expect(physical).toBe(0x07120);

    // 0xFFFF:0x0010 with 20-bit wrap-around
    const physicalWrap = Memory.toPhysicalAddress(0xFFFF, 0x0010);
    expect(physicalWrap).toBe(((0xFFFF << 4) + 0x0010) & 0xFFFFF);
  });

  it('reads and writes words in little-endian format', () => {
    const physical = 0x02000;
    // Word 0x1234: Low byte (0x34) at physical, High byte (0x12) at physical + 1
    memory.writeWord(physical, 0x1234);

    expect(memory.readByte(physical)).toBe(0x34);
    expect(memory.readByte(physical + 1)).toBe(0x12);
    expect(memory.readWord(physical)).toBe(0x1234);
  });

  it('PUSH decrements SP by 2 and writes word; POP increments SP and retrieves word', () => {
    const cpu = new CPU();
    cpu.registers.set('SS', 0x0720);
    cpu.registers.set('SP', 0x0100);

    const memChanges: any[] = [];
    cpu.push(0xCAFE, memChanges);

    expect(cpu.registers.get('SP')).toBe(0x00FE);
    expect(cpu.memory.readWordSeg(0x0720, 0x00FE)).toBe(0xCAFE);

    const popped = cpu.pop();
    expect(popped).toBe(0xCAFE);
    expect(cpu.registers.get('SP')).toBe(0x0100);
  });
});
