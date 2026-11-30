/**
 * 8086 Studio - Intel 8086 Simulator
 * Utilities: Number Parsing & Syntax Validators
 */

import { RegisterName } from '../models/Registers';

const VALID_REGISTERS = new Set<string>([
  'AX', 'BX', 'CX', 'DX',
  'AH', 'AL', 'BH', 'BL', 'CH', 'CL', 'DH', 'DL',
  'CS', 'DS', 'SS', 'ES',
  'SP', 'BP', 'SI', 'DI', 'IP',
]);

export function isRegister(token: string): boolean {
  return VALID_REGISTERS.has(token.toUpperCase());
}

export function getRegisterName(token: string): RegisterName | null {
  const upper = token.toUpperCase();
  return isRegister(upper) ? (upper as RegisterName) : null;
}

/**
 * Parses numeric literals in formats:
 * - Hex: 0x12, 12H, 0FFH, 0ah
 * - Bin: 1010B, 0b1010
 * - Dec: 123, -45, +10
 * - Char: 'A', "B"
 */
export function parseNumberLiteral(token: string): number | null {
  if (!token) return null;
  const trimmed = token.trim();

  // Character literal 'A'
  if ((trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length === 3) ||
      (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length === 3)) {
    return trimmed.charCodeAt(1);
  }

  // Hex with prefix 0x
  if (/^0x[0-9a-fA-F]+$/i.test(trimmed)) {
    return parseInt(trimmed.slice(2), 16);
  }

  // Binary with prefix 0b
  if (/^0b[01]+$/i.test(trimmed)) {
    return parseInt(trimmed.slice(2), 2);
  }

  // Hex with suffix H (e.g. 05H, FFh, 0FFh, 1234h)
  if (/^[0-9][0-9a-fA-F]*h$/i.test(trimmed)) {
    return parseInt(trimmed.slice(0, -1), 16);
  }

  // Binary with suffix B (e.g. 1010b, 0101B)
  if (/^[01]+b$/i.test(trimmed)) {
    return parseInt(trimmed.slice(0, -1), 2);
  }

  // Decimal
  if (/^[+-]?[0-9]+$/.test(trimmed)) {
    return parseInt(trimmed, 10);
  }

  return null;
}
