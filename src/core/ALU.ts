/**
 * 8086 Studio - Intel 8086 Simulator
 * Core: Arithmetic and Logic Unit (ALU) with Authentic 8086 Flag Generation
 */

import { Flags } from '../models/Flags';

export interface ALUResult {
  value: number;
  highValue?: number; // For MUL/DIV: DX in 16-bit or AH in 8-bit
  isError?: boolean;
  errorMessage?: string;
}

export class ALU {
  /**
   * Calculates Parity Flag (PF):
   * Set if the least-significant byte has an even number of 1-bits.
   */
  public static calculateParity(val: number): boolean {
    const byte = val & 0xFF;
    let count = 0;
    for (let i = 0; i < 8; i++) {
      if ((byte & (1 << i)) !== 0) count++;
    }
    return count % 2 === 0;
  }

  /**
   * ADD dest, src
   * Updates: CF, AF, ZF, SF, PF, OF
   */
  public static add(dest: number, src: number, bits: 8 | 16, flags: Flags): ALUResult {
    const mask = bits === 8 ? 0xFF : 0xFFFF;
    const signBit = bits === 8 ? 0x80 : 0x8000;
    const full = dest + src;
    const result = full & mask;

    // CF: carry out of MSB
    flags.set('CF', full > mask);

    // AF: carry from bit 3 to 4
    flags.set('AF', ((dest & 0x0F) + (src & 0x0F)) > 0x0F);

    // ZF: result is zero
    flags.set('ZF', result === 0);

    // SF: sign bit
    flags.set('SF', (result & signBit) !== 0);

    // PF: parity of low byte
    flags.set('PF', ALU.calculateParity(result));

    // OF: signed overflow: if inputs have same sign and result has different sign
    const destSign = (dest & signBit) !== 0;
    const srcSign = (src & signBit) !== 0;
    const resSign = (result & signBit) !== 0;
    flags.set('OF', destSign === srcSign && destSign !== resSign);

    return { value: result };
  }

  /**
   * ADC dest, src (Add with Carry)
   */
  public static adc(dest: number, src: number, bits: 8 | 16, flags: Flags): ALUResult {
    const mask = bits === 8 ? 0xFF : 0xFFFF;
    const signBit = bits === 8 ? 0x80 : 0x8000;
    const carryIn = flags.get('CF') ? 1 : 0;
    const full = dest + src + carryIn;
    const result = full & mask;

    flags.set('CF', full > mask);
    flags.set('AF', ((dest & 0x0F) + (src & 0x0F) + carryIn) > 0x0F);
    flags.set('ZF', result === 0);
    flags.set('SF', (result & signBit) !== 0);
    flags.set('PF', ALU.calculateParity(result));

    const destSign = (dest & signBit) !== 0;
    const srcSign = (src & signBit) !== 0;
    const resSign = (result & signBit) !== 0;
    flags.set('OF', destSign === srcSign && destSign !== resSign);

    return { value: result };
  }

  /**
   * SUB dest, src
   * Updates: CF, AF, ZF, SF, PF, OF
   */
  public static sub(dest: number, src: number, bits: 8 | 16, flags: Flags): ALUResult {
    const mask = bits === 8 ? 0xFF : 0xFFFF;
    const signBit = bits === 8 ? 0x80 : 0x8000;
    const full = dest - src;
    const result = full & mask;

    // CF: borrow out of MSB (dest < src)
    flags.set('CF', dest < src);

    // AF: borrow from bit 3 to 4
    flags.set('AF', (dest & 0x0F) < (src & 0x0F));

    // ZF
    flags.set('ZF', result === 0);

    // SF
    flags.set('SF', (result & signBit) !== 0);

    // PF
    flags.set('PF', ALU.calculateParity(result));

    // OF: signed overflow in subtraction: dest and src have opposite signs, and result sign differs from dest
    const destSign = (dest & signBit) !== 0;
    const srcSign = (src & signBit) !== 0;
    const resSign = (result & signBit) !== 0;
    flags.set('OF', destSign !== srcSign && destSign !== resSign);

    return { value: result };
  }

  /**
   * SBB dest, src (Subtract with Borrow)
   */
  public static sbb(dest: number, src: number, bits: 8 | 16, flags: Flags): ALUResult {
    const mask = bits === 8 ? 0xFF : 0xFFFF;
    const signBit = bits === 8 ? 0x80 : 0x8000;
    const borrowIn = flags.get('CF') ? 1 : 0;
    const full = dest - src - borrowIn;
    const result = full & mask;

    flags.set('CF', dest < (src + borrowIn));
    flags.set('AF', (dest & 0x0F) < ((src & 0x0F) + borrowIn));
    flags.set('ZF', result === 0);
    flags.set('SF', (result & signBit) !== 0);
    flags.set('PF', ALU.calculateParity(result));

    const destSign = (dest & signBit) !== 0;
    const srcSign = (src & signBit) !== 0;
    const resSign = (result & signBit) !== 0;
    flags.set('OF', destSign !== srcSign && destSign !== resSign);

    return { value: result };
  }

  /**
   * INC dest
   * Important 8086 Rule: CF is NOT affected by INC!
   * Affects: AF, ZF, SF, PF, OF
   */
  public static inc(dest: number, bits: 8 | 16, flags: Flags): ALUResult {
    const mask = bits === 8 ? 0xFF : 0xFFFF;
    const signBit = bits === 8 ? 0x80 : 0x8000;
    const result = (dest + 1) & mask;

    flags.set('AF', (dest & 0x0F) === 0x0F);
    flags.set('ZF', result === 0);
    flags.set('SF', (result & signBit) !== 0);
    flags.set('PF', ALU.calculateParity(result));
    // OF is set if transitioning from max positive to min negative (0x7F -> 0x80 or 0x7FFF -> 0x8000)
    flags.set('OF', dest === (signBit - 1));

    return { value: result };
  }

  /**
   * DEC dest
   * Important 8086 Rule: CF is NOT affected by DEC!
   * Affects: AF, ZF, SF, PF, OF
   */
  public static dec(dest: number, bits: 8 | 16, flags: Flags): ALUResult {
    const mask = bits === 8 ? 0xFF : 0xFFFF;
    const signBit = bits === 8 ? 0x80 : 0x8000;
    const result = (dest - 1) & mask;

    flags.set('AF', (dest & 0x0F) === 0x00);
    flags.set('ZF', result === 0);
    flags.set('SF', (result & signBit) !== 0);
    flags.set('PF', ALU.calculateParity(result));
    // OF is set if transitioning from min negative to max positive (0x80 -> 0x7F or 0x8000 -> 0x7FFF)
    flags.set('OF', dest === signBit);

    return { value: result };
  }

  /**
   * NEG dest (Two's complement negation: 0 - dest)
   */
  public static neg(dest: number, bits: 8 | 16, flags: Flags): ALUResult {
    const signBit = bits === 8 ? 0x80 : 0x8000;
    const res = ALU.sub(0, dest, bits, flags);
    // CF is 0 only if dest was 0, otherwise 1
    flags.set('CF', dest !== 0);
    // OF is set if dest was 0x80 or 0x8000 (cannot represent negation in same bits)
    flags.set('OF', dest === signBit);
    return res;
  }

  /**
   * CMP dest, src
   * Performs dest - src, updates flags, discards result
   */
  public static cmp(dest: number, src: number, bits: 8 | 16, flags: Flags): void {
    ALU.sub(dest, src, bits, flags);
  }

  /**
   * AND dest, src
   * Sets CF = 0, OF = 0; updates ZF, SF, PF; AF is undefined
   */
  public static and(dest: number, src: number, bits: 8 | 16, flags: Flags): ALUResult {
    const mask = bits === 8 ? 0xFF : 0xFFFF;
    const signBit = bits === 8 ? 0x80 : 0x8000;
    const result = (dest & src) & mask;

    flags.set('CF', false);
    flags.set('OF', false);
    flags.set('ZF', result === 0);
    flags.set('SF', (result & signBit) !== 0);
    flags.set('PF', ALU.calculateParity(result));
    flags.set('AF', false);

    return { value: result };
  }

  /**
   * OR dest, src
   */
  public static or(dest: number, src: number, bits: 8 | 16, flags: Flags): ALUResult {
    const mask = bits === 8 ? 0xFF : 0xFFFF;
    const signBit = bits === 8 ? 0x80 : 0x8000;
    const result = (dest | src) & mask;

    flags.set('CF', false);
    flags.set('OF', false);
    flags.set('ZF', result === 0);
    flags.set('SF', (result & signBit) !== 0);
    flags.set('PF', ALU.calculateParity(result));
    flags.set('AF', false);

    return { value: result };
  }

  /**
   * XOR dest, src
   */
  public static xor(dest: number, src: number, bits: 8 | 16, flags: Flags): ALUResult {
    const mask = bits === 8 ? 0xFF : 0xFFFF;
    const signBit = bits === 8 ? 0x80 : 0x8000;
    const result = (dest ^ src) & mask;

    flags.set('CF', false);
    flags.set('OF', false);
    flags.set('ZF', result === 0);
    flags.set('SF', (result & signBit) !== 0);
    flags.set('PF', ALU.calculateParity(result));
    flags.set('AF', false);

    return { value: result };
  }

  /**
   * NOT dest
   * In 8086, NOT does NOT modify any flags!
   */
  public static not(dest: number, bits: 8 | 16): ALUResult {
    const mask = bits === 8 ? 0xFF : 0xFFFF;
    return { value: (~dest) & mask };
  }

  /**
   * TEST dest, src
   * Performs AND, updates flags, discards result
   */
  public static test(dest: number, src: number, bits: 8 | 16, flags: Flags): void {
    ALU.and(dest, src, bits, flags);
  }

  /**
   * MUL src (Unsigned multiply)
   * 8-bit: AL * src -> AX. If AH != 0, CF = OF = 1, else 0
   * 16-bit: AX * src -> DX:AX. If DX != 0, CF = OF = 1, else 0
   */
  public static mul(destAccum: number, src: number, bits: 8 | 16, flags: Flags): ALUResult {
    if (bits === 8) {
      const product = (destAccum & 0xFF) * (src & 0xFF);
      const low = product & 0xFF;
      const high = (product >> 8) & 0xFF;
      const overflow = high !== 0;
      flags.set('CF', overflow);
      flags.set('OF', overflow);
      return { value: product & 0xFFFF, highValue: high };
    } else {
      const product = (destAccum & 0xFFFF) * (src & 0xFFFF);
      const low = product & 0xFFFF;
      const high = Math.floor(product / 0x10000) & 0xFFFF;
      const overflow = high !== 0;
      flags.set('CF', overflow);
      flags.set('OF', overflow);
      return { value: low, highValue: high };
    }
  }

  /**
   * IMUL src (Signed multiply)
   */
  public static imul(destAccum: number, src: number, bits: 8 | 16, flags: Flags): ALUResult {
    if (bits === 8) {
      const sDest = (destAccum & 0x80) ? (destAccum | ~0xFF) : (destAccum & 0xFF);
      const sSrc = (src & 0x80) ? (src | ~0xFF) : (src & 0xFF);
      const product = sDest * sSrc;
      const ax = product & 0xFFFF;
      const alSignExtended = (ax & 0x80) ? (ax | 0xFF00) : (ax & 0x00FF);
      const overflow = ax !== alSignExtended;
      flags.set('CF', overflow);
      flags.set('OF', overflow);
      return { value: ax, highValue: (ax >> 8) & 0xFF };
    } else {
      const sDest = (destAccum & 0x8000) ? (destAccum | ~0xFFFF) : (destAccum & 0xFFFF);
      const sSrc = (src & 0x8000) ? (src | ~0xFFFF) : (src & 0xFFFF);
      const product = BigInt(sDest) * BigInt(sSrc);
      const low = Number(product & 0xFFFFn);
      const high = Number((product >> 16n) & 0xFFFFn);
      const axSign = (low & 0x8000) !== 0;
      const overflow = axSign ? high !== 0xFFFF : high !== 0x0000;
      flags.set('CF', overflow);
      flags.set('OF', overflow);
      return { value: low, highValue: high };
    }
  }

  /**
   * DIV src (Unsigned divide)
   * 8-bit: AX / src -> AL (quotient), AH (remainder)
   * 16-bit: DX:AX / src -> AX (quotient), DX (remainder)
   */
  public static div(destAccum: number, src: number, bits: 8 | 16, highAccum: number = 0): ALUResult {
    if (src === 0) {
      return { value: 0, isError: true, errorMessage: 'División por cero (Error de división Intel 8086 INT 0)' };
    }

    if (bits === 8) {
      const dividend = destAccum & 0xFFFF;
      const divisor = src & 0xFF;
      const quotient = Math.floor(dividend / divisor);
      const remainder = dividend % divisor;

      if (quotient > 0xFF) {
        return { value: 0, isError: true, errorMessage: 'Desbordamiento en división (cociente > 8 bits)' };
      }

      return {
        value: quotient & 0xFF,
        highValue: remainder & 0xFF,
      };
    } else {
      const dividend = BigInt((highAccum & 0xFFFF) * 0x10000 + (destAccum & 0xFFFF));
      const divisor = BigInt(src & 0xFFFF);
      const quotient = dividend / divisor;
      const remainder = dividend % divisor;

      if (quotient > 0xFFFFn) {
        return { value: 0, isError: true, errorMessage: 'Desbordamiento en división (cociente > 16 bits)' };
      }

      return {
        value: Number(quotient),
        highValue: Number(remainder),
      };
    }
  }

  /**
   * IDIV src (Signed divide)
   */
  public static idiv(destAccum: number, src: number, bits: 8 | 16, highAccum: number = 0): ALUResult {
    if (src === 0) {
      return { value: 0, isError: true, errorMessage: 'División con signo por cero (INT 0)' };
    }

    if (bits === 8) {
      const dividend = (destAccum & 0x8000) ? (destAccum | ~0xFFFF) : (destAccum & 0xFFFF);
      const divisor = (src & 0x80) ? (src | ~0xFF) : (src & 0xFF);
      const quotient = Math.trunc(dividend / divisor);
      const remainder = dividend % divisor;

      if (quotient < -128 || quotient > 127) {
        return { value: 0, isError: true, errorMessage: 'Desbordamiento en división con signo (fuera de rango 8 bits)' };
      }

      return {
        value: quotient & 0xFF,
        highValue: remainder & 0xFF,
      };
    } else {
      const full32 = ((highAccum & 0xFFFF) << 16) | (destAccum & 0xFFFF);
      const dividend = BigInt.asIntN(32, BigInt(full32));
      const divisor = BigInt.asIntN(16, BigInt(src & 0xFFFF));
      const quotient = dividend / divisor;
      const remainder = dividend % divisor;

      if (quotient < -32768n || quotient > 32767n) {
        return { value: 0, isError: true, errorMessage: 'Desbordamiento en división con signo (fuera de rango 16 bits)' };
      }

      return {
        value: Number(quotient & 0xFFFFn),
        highValue: Number(remainder & 0xFFFFn),
      };
    }
  }

  /**
   * Shift Left / Shift Arithmetic Left (SHL / SAL)
   */
  public static shl(dest: number, count: number, bits: 8 | 16, flags: Flags): ALUResult {
    if (count <= 0) return { value: dest };
    const mask = bits === 8 ? 0xFF : 0xFFFF;
    const signBit = bits === 8 ? 0x80 : 0x8000;
    let res = dest & mask;
    let lastOut = false;

    for (let i = 0; i < count; i++) {
      lastOut = (res & signBit) !== 0;
      res = (res << 1) & mask;
    }

    flags.set('CF', lastOut);
    flags.set('ZF', res === 0);
    flags.set('SF', (res & signBit) !== 0);
    flags.set('PF', ALU.calculateParity(res));

    // For 1-bit shift: OF = CF XOR (high bit of result)
    if (count === 1) {
      const highBit = (res & signBit) !== 0;
      flags.set('OF', lastOut !== highBit);
    }

    return { value: res };
  }

  /**
   * Shift Right (SHR - Logical)
   */
  public static shr(dest: number, count: number, bits: 8 | 16, flags: Flags): ALUResult {
    if (count <= 0) return { value: dest };
    const mask = bits === 8 ? 0xFF : 0xFFFF;
    const signBit = bits === 8 ? 0x80 : 0x8000;
    let res = dest & mask;
    let lastOut = false;

    for (let i = 0; i < count; i++) {
      lastOut = (res & 1) !== 0;
      res = res >>> 1;
    }

    flags.set('CF', lastOut);
    flags.set('ZF', res === 0);
    flags.set('SF', false);
    flags.set('PF', ALU.calculateParity(res));

    if (count === 1) {
      // OF is set to high bit of original operand
      flags.set('OF', (dest & signBit) !== 0);
    }

    return { value: res };
  }

  /**
   * Shift Arithmetic Right (SAR)
   */
  public static sar(dest: number, count: number, bits: 8 | 16, flags: Flags): ALUResult {
    if (count <= 0) return { value: dest };
    const mask = bits === 8 ? 0xFF : 0xFFFF;
    const signBit = bits === 8 ? 0x80 : 0x8000;
    let res = dest & mask;
    let lastOut = false;

    for (let i = 0; i < count; i++) {
      lastOut = (res & 1) !== 0;
      const isNeg = (res & signBit) !== 0;
      res = (res >>> 1) | (isNeg ? signBit : 0);
    }

    flags.set('CF', lastOut);
    flags.set('ZF', res === 0);
    flags.set('SF', (res & signBit) !== 0);
    flags.set('PF', ALU.calculateParity(res));

    if (count === 1) {
      flags.set('OF', false);
    }

    return { value: res };
  }

  /**
   * Rotate Left (ROL)
   */
  public static rol(dest: number, count: number, bits: 8 | 16, flags: Flags): ALUResult {
    if (count <= 0) return { value: dest };
    const mask = bits === 8 ? 0xFF : 0xFFFF;
    const signBit = bits === 8 ? 0x80 : 0x8000;
    let res = dest & mask;

    for (let i = 0; i < count; i++) {
      const bit = (res & signBit) !== 0 ? 1 : 0;
      res = ((res << 1) | bit) & mask;
      flags.set('CF', bit === 1);
    }

    if (count === 1) {
      const highBit = (res & signBit) !== 0;
      flags.set('OF', flags.get('CF') !== highBit);
    }

    return { value: res };
  }

  /**
   * Rotate Right (ROR)
   */
  public static ror(dest: number, count: number, bits: 8 | 16, flags: Flags): ALUResult {
    if (count <= 0) return { value: dest };
    const mask = bits === 8 ? 0xFF : 0xFFFF;
    const signBit = bits === 8 ? 0x80 : 0x8000;
    let res = dest & mask;

    for (let i = 0; i < count; i++) {
      const bit = (res & 1) !== 0;
      res = (res >>> 1) | (bit ? signBit : 0);
      flags.set('CF', bit);
    }

    if (count === 1) {
      const highBit = (res & signBit) !== 0;
      const secondBit = (res & (signBit >> 1)) !== 0;
      flags.set('OF', highBit !== secondBit);
    }

    return { value: res };
  }

  /**
   * Rotate through Carry Left (RCL)
   * Shifts MSB into CF and previous CF into LSB. Does not alter ZF, SF, PF, AF.
   */
  public static rcl(dest: number, count: number, bits: 8 | 16, flags: Flags): ALUResult {
    if (count <= 0) return { value: dest };
    const mask = bits === 8 ? 0xFF : 0xFFFF;
    const signBit = bits === 8 ? 0x80 : 0x8000;
    let res = dest & mask;

    for (let i = 0; i < count; i++) {
      const oldCF = flags.get('CF') ? 1 : 0;
      const newCF = (res & signBit) !== 0;
      res = ((res << 1) | oldCF) & mask;
      flags.set('CF', newCF);
    }

    if (count === 1) {
      const highBit = (res & signBit) !== 0;
      flags.set('OF', flags.get('CF') !== highBit);
    }

    return { value: res };
  }

  /**
   * Rotate through Carry Right (RCR)
   * Shifts LSB into CF and previous CF into MSB. Does not alter ZF, SF, PF, AF.
   */
  public static rcr(dest: number, count: number, bits: 8 | 16, flags: Flags): ALUResult {
    if (count <= 0) return { value: dest };
    const mask = bits === 8 ? 0xFF : 0xFFFF;
    const signBit = bits === 8 ? 0x80 : 0x8000;
    let res = dest & mask;

    for (let i = 0; i < count; i++) {
      const oldCF = flags.get('CF');
      const newCF = (res & 1) !== 0;
      res = (res >>> 1) | (oldCF ? signBit : 0);
      flags.set('CF', newCF);
    }

    if (count === 1) {
      const highBit = (res & signBit) !== 0;
      const secondBit = (res & (signBit >> 1)) !== 0;
      flags.set('OF', highBit !== secondBit);
    }

    return { value: res };
  }
}
