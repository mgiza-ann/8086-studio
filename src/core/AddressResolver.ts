/**
 * 8086 Studio - Intel 8086 Simulator
 * Core: 8086 Addressing Mode & Effective Address Calculator
 */

import { Registers, SegmentReg } from '../models/Registers';
import { MemoryOperand } from '../models/Instruction';
import { Memory } from '../models/Memory';

export interface ResolvedAddress {
  segment: SegmentReg;
  segmentValue: number;
  offset: number;
  physicalAddress: number;
}

export class AddressResolver {
  /**
   * Calculates the Effective Address (EA = offset) and full physical address.
   * Rules of 8086:
   * - If BP is used as base, default segment is SS.
   * - Otherwise, default segment is DS.
   * - Segment prefix overrides the default.
   */
  public static resolve(memOp: MemoryOperand, registers: Registers): ResolvedAddress {
    let offset = memOp.displacement || 0;

    if (memOp.baseReg) {
      offset = (offset + registers.get(memOp.baseReg)) & 0xFFFF;
    }

    if (memOp.indexReg) {
      offset = (offset + registers.get(memOp.indexReg)) & 0xFFFF;
    }

    offset = offset & 0xFFFF;

    // Determine segment
    let segment: SegmentReg = 'DS';
    if (memOp.segmentOverride) {
      segment = memOp.segmentOverride;
    } else if (memOp.baseReg === 'BP') {
      segment = 'SS';
    }

    const segmentVal = registers.get(segment);
    const physical = Memory.toPhysicalAddress(segmentVal, offset);

    return {
      segment,
      segmentValue: segmentVal,
      offset,
      physicalAddress: physical,
    };
  }

  /**
   * Resolves effective address for LEA instruction (only returns the 16-bit offset)
   */
  public static resolveOffsetOnly(memOp: MemoryOperand, registers: Registers): number {
    return AddressResolver.resolve(memOp, registers).offset;
  }
}
