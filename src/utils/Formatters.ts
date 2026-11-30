/**
 * 8086 Studio - Intel 8086 Simulator
 * Utilities: Number formatting & Radix conversions
 */

export function toHex(value: number, digits: number = 4, suffix: boolean = true): string {
  const safe = (value ?? 0) >>> 0;
  const hex = (safe & ((1 << (digits * 4)) - 1)).toString(16).toUpperCase().padStart(digits, '0');
  return suffix ? `${hex}H` : hex;
}

export function toHexPrefix(value: number, digits: number = 4): string {
  const safe = (value ?? 0) >>> 0;
  const hex = (safe & ((1 << (digits * 4)) - 1)).toString(16).toUpperCase().padStart(digits, '0');
  return `0x${hex}`;
}

export function toDec(value: number, bits: 8 | 16 = 16, signed: boolean = false): string {
  const safe = (value ?? 0) & (bits === 8 ? 0xFF : 0xFFFF);
  if (!signed) {
    return safe.toString(10);
  }
  if (bits === 8) {
    const s8 = safe > 127 ? safe - 256 : safe;
    return s8.toString(10);
  } else {
    const s16 = safe > 32767 ? safe - 65536 : safe;
    return s16.toString(10);
  }
}

export function toBin(value: number, bits: 8 | 16 = 16, spaced: boolean = true): string {
  const safe = (value ?? 0) & (bits === 8 ? 0xFF : 0xFFFF);
  const bin = safe.toString(2).padStart(bits, '0');
  if (!spaced) return bin;
  if (bits === 8) {
    return `${bin.slice(0, 4)} ${bin.slice(4)}`;
  }
  return `${bin.slice(0, 4)} ${bin.slice(4, 8)} ${bin.slice(8, 12)} ${bin.slice(12, 16)}`;
}

export function formatAddress(segment: number, offset: number): string {
  return `${toHex(segment, 4, false)}:${toHex(offset, 4, false)}`;
}

export function formatPhysicalAddress(physical: number): string {
  return `0x${(physical & 0xFFFFF).toString(16).toUpperCase().padStart(5, '0')}`;
}
