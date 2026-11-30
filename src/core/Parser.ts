/**
 * 8086 Studio - Intel 8086 Simulator
 * Core: Assembly Parser, AST Generator & Label Resolution
 */

import { Instruction, Operand, MemoryOperand, DataDirective } from '../models/Instruction';
import { RegisterName, SegmentReg, REGISTER_METADATA } from '../models/Registers';
import { isRegister, parseNumberLiteral } from '../utils/Validators';
import { Lexer } from './Lexer';

export interface ParseError {
  line: number;
  message: string;
}

export interface ParseResult {
  instructions: Instruction[];
  dataDirectives: DataDirective[];
  labels: Map<string, number>;        // Label -> Instruction index
  labelByteOffsets: Map<string, number>; // Label -> Byte offset
  errors: ParseError[];
}

export class Parser {
  /**
   * Estimates instruction byte size according to Intel 8086 machine code rules
   */
  public static estimateByteLength(opcode: string, operands: Operand[]): number {
    const op = opcode.toUpperCase();
    if (['NOP', 'HLT', 'CLC', 'STC', 'CLI', 'STI', 'CLD', 'STD', 'RET'].includes(op)) {
      return 1;
    }
    if (['INC', 'DEC', 'PUSH', 'POP'].includes(op) && operands.length === 1 && operands[0].type === 'register') {
      return 1; // 1-byte opcode for single reg op in 8086
    }
    if (['JMP', 'JE', 'JZ', 'JNE', 'JNZ', 'JC', 'JB', 'JNC', 'JA', 'JG', 'JL', 'JAE', 'JBE', 'JGE', 'JLE', 'LOOP', 'LOOPE', 'LOOPNE', 'CALL'].includes(op)) {
      return 2; // short jump or call
    }
    if (operands.length === 2 && operands[1].type === 'immediate') {
      return operands[0].size === 'WORD' || (operands[0].type === 'register' && REGISTER_METADATA[operands[0].value as RegisterName]?.bits === 16) ? 3 : 2;
    }
    if (operands.some(o => o.type === 'memory')) {
      return 3;
    }
    return 2;
  }

  /**
   * Parses memory operand string like:
   * "BYTE PTR [BX+SI+4]" or "ES:[BX]" or "[1000H]" or "[BP-2]"
   */
  public static parseMemoryOperand(text: string): MemoryOperand | null {
    let clean = text.trim();
    let sizeSpecifier: 'BYTE' | 'WORD' | undefined;
    let segmentOverride: SegmentReg | undefined;

    // Check size specifiers
    if (/^BYTE\s+(?:PTR\s+)?/i.test(clean)) {
      sizeSpecifier = 'BYTE';
      clean = clean.replace(/^BYTE\s+(?:PTR\s+)?/i, '').trim();
    } else if (/^WORD\s+(?:PTR\s+)?/i.test(clean)) {
      sizeSpecifier = 'WORD';
      clean = clean.replace(/^WORD\s+(?:PTR\s+)?/i, '').trim();
    }

    // Check segment override: e.g. ES:[...]
    const segMatch = clean.match(/^([CDEScs]{2}):/i);
    if (segMatch) {
      const segStr = segMatch[1].toUpperCase();
      if (['CS', 'DS', 'SS', 'ES'].includes(segStr)) {
        segmentOverride = segStr as SegmentReg;
        clean = clean.slice(segMatch[0].length).trim();
      }
    }

    // Must be enclosed in brackets [...]
    if (!clean.startsWith('[') || !clean.endsWith(']')) {
      return null;
    }

    const inside = clean.slice(1, -1).trim();
    if (!inside) return null;

    // Direct number e.g. [1234h]
    const numDirect = parseNumberLiteral(inside);
    if (numDirect !== null) {
      return {
        displacement: numDirect,
        segmentOverride,
        sizeSpecifier,
        rawString: text,
      };
    }

    // Parse tokens inside brackets: split by + or - while keeping sign
    // e.g. "BX + SI - 4"
    const tokens = inside.match(/[+-]?[^+-]+/g) || [];
    let baseReg: 'BX' | 'BP' | undefined;
    let indexReg: 'SI' | 'DI' | undefined;
    let displacement = 0;
    let labelRef: string | undefined;

    for (let rawTok of tokens) {
      let tok = rawTok.trim();
      let sign = 1;
      if (tok.startsWith('+')) {
        tok = tok.slice(1).trim();
      } else if (tok.startsWith('-')) {
        sign = -1;
        tok = tok.slice(1).trim();
      }

      const upper = tok.toUpperCase();
      if (upper === 'BX') {
        baseReg = 'BX';
      } else if (upper === 'BP') {
        baseReg = 'BP';
      } else if (upper === 'SI') {
        indexReg = 'SI';
      } else if (upper === 'DI') {
        indexReg = 'DI';
      } else {
        const val = parseNumberLiteral(tok);
        if (val !== null) {
          displacement += sign * val;
        } else {
          // Label reference or variable name
          labelRef = tok;
        }
      }
    }

    return {
      baseReg,
      indexReg,
      displacement,
      segmentOverride,
      sizeSpecifier,
      labelRef,
      rawString: text,
    };
  }

  /**
   * Parses a single operand token into an Operand object
   */
  public static parseOperand(token: string): Operand {
    const trimmed = token.trim();

    // Check memory operand
    if (trimmed.includes('[') && trimmed.includes(']')) {
      const mem = Parser.parseMemoryOperand(trimmed);
      if (mem) {
        return {
          type: 'memory',
          value: mem,
          size: mem.sizeSpecifier,
        };
      }
    }

    // Check register
    if (isRegister(trimmed)) {
      const reg = trimmed.toUpperCase() as RegisterName;
      const meta = REGISTER_METADATA[reg];
      return {
        type: 'register',
        value: reg,
        size: meta.bits === 8 ? 'BYTE' : 'WORD',
      };
    }

    // Check numeric literal
    const num = parseNumberLiteral(trimmed);
    if (num !== null) {
      return {
        type: 'immediate',
        value: num,
        // Will infer size from destination operand in parser or execution
      };
    }

    // Otherwise, treat as label or symbol
    return {
      type: 'label',
      value: trimmed,
    };
  }

  /**
   * Full program parsing pass
   */
  public static parse(sourceCode: string): ParseResult {
    const lines = Lexer.processLines(sourceCode);
    const instructions: Instruction[] = [];
    const dataDirectives: DataDirective[] = [];
    const labels = new Map<string, number>();
    const labelByteOffsets = new Map<string, number>();
    const errors: ParseError[] = [];

    let currentByteOffset = 0x0000;
    let pendingLabel: string | undefined;

    for (const lineObj of lines) {
      const { lineNumber, rawText, cleanedText, comment } = lineObj;
      if (!cleanedText) continue;

      let workingText = cleanedText;

      // Check for label at start of line: "label:"
      const labelMatch = workingText.match(/^([a-zA-Z_@.][a-zA-Z0-9_@.]*)\s*:\s*(.*)$/);
      if (labelMatch) {
        const labelName = labelMatch[1].toUpperCase();
        workingText = labelMatch[2].trim();
        labels.set(labelName, instructions.length);
        labelByteOffsets.set(labelName, currentByteOffset);
        pendingLabel = labelName;

        if (!workingText) {
          // Line only contained the label
          continue;
        }
      }

      // Check data directives: "label DB val1, val2" or "DB val1"
      const dataMatch = workingText.match(/^(?:([a-zA-Z_@.][a-zA-Z0-9_@.]*)\s+)?(DB|DW)\s+(.+)$/i);
      if (dataMatch) {
        const varLabel = dataMatch[1] ? dataMatch[1].toUpperCase() : (pendingLabel || '');
        const type = dataMatch[2].toUpperCase() as 'DB' | 'DW';
        const rawValues = dataMatch[3].trim();
        pendingLabel = undefined;

        if (varLabel) {
          labels.set(varLabel, instructions.length);
          labelByteOffsets.set(varLabel, currentByteOffset);
        }

        const parsedValues: number[] = [];
        // Split values by commas, handling string literals like 'Hello'
        const parts = rawValues.split(/,(?=(?:[^']*'[^']*')*[^']*$)/);
        for (const p of parts) {
          const pt = p.trim();
          if ((pt.startsWith("'") && pt.endsWith("'")) || (pt.startsWith('"') && pt.endsWith('"'))) {
            const str = pt.slice(1, -1);
            for (let c = 0; c < str.length; c++) {
              parsedValues.push(str.charCodeAt(c));
            }
          } else {
            const num = parseNumberLiteral(pt);
            if (num !== null) {
              parsedValues.push(num);
            } else {
              errors.push({ line: lineNumber, message: `Valor numérico o cadena inválida en directiva ${type}: "${pt}"` });
            }
          }
        }

        dataDirectives.push({
          label: varLabel,
          type,
          values: parsedValues,
          byteOffset: currentByteOffset,
          line: lineNumber,
        });

        currentByteOffset += type === 'DB' ? parsedValues.length : parsedValues.length * 2;
        continue;
      }

      // Check ORG directive
      const orgMatch = workingText.match(/^ORG\s+(.+)$/i);
      if (orgMatch) {
        const orgVal = parseNumberLiteral(orgMatch[1].trim());
        if (orgVal !== null) {
          currentByteOffset = orgVal & 0xFFFF;
        } else {
          errors.push({ line: lineNumber, message: `Valor inválido en directiva ORG: "${orgMatch[1]}"` });
        }
        continue;
      }

      // Standard Instruction: "OPCODE [OPERANDS...]"
      const spaceIdx = workingText.search(/\s/);
      let opcode: string;
      let operandsText = '';

      if (spaceIdx === -1) {
        opcode = workingText.toUpperCase();
      } else {
        opcode = workingText.slice(0, spaceIdx).toUpperCase();
        operandsText = workingText.slice(spaceIdx + 1).trim();
      }

      // Split operands by comma (respecting brackets)
      const operands: Operand[] = [];
      if (operandsText) {
        const rawOps = operandsText.split(/,(?![^\[]*\])/);
        for (const rawOp of rawOps) {
          operands.push(Parser.parseOperand(rawOp));
        }
      }

      // Infer operand sizes if one is register and other is immediate
      if (operands.length === 2) {
        if (operands[0].type === 'register' && operands[1].type === 'immediate') {
          operands[1].size = operands[0].size;
        } else if (operands[0].type === 'memory' && operands[0].size && operands[1].type === 'immediate') {
          operands[1].size = operands[0].size;
        }
      }

      const byteLength = Parser.estimateByteLength(opcode, operands);

      instructions.push({
        id: instructions.length,
        line: lineNumber,
        byteOffset: currentByteOffset,
        byteLength,
        opcode,
        operands,
        rawText,
        label: pendingLabel,
        comment,
      });

      pendingLabel = undefined;
      currentByteOffset = (currentByteOffset + byteLength) & 0xFFFF;
    }

    return {
      instructions,
      dataDirectives,
      labels,
      labelByteOffsets,
      errors,
    };
  }
}
