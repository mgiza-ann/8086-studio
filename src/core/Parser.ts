/**
 * 8086 Studio - Intel 8086 Simulator
 * Core: Assembly Parser, SymbolTable Integration, Semantic Validator & Two-Pass Machine Code Generation
 */

import { Instruction, Operand, MemoryOperand, DataDirective } from '../models/Instruction';
import { RegisterName, SegmentReg, REGISTER_METADATA } from '../models/Registers';
import { isRegister, parseNumberLiteral } from '../utils/Validators';
import { Lexer } from './Lexer';
import { MachineCodeEncoder } from './MachineCodeEncoder';
import { SymbolTable, VariableDataType } from './SymbolTable';

export interface ParseError {
  line: number;
  message: string;
}

export interface ParseResult {
  programName?: string;
  instructions: Instruction[];
  dataDirectives: DataDirective[];
  symbolTable: SymbolTable;
  labels: Map<string, number>;           // Label -> Instruction index
  labelByteOffsets: Map<string, number>; // Label/Var -> Byte offset
  errors: ParseError[];
}

const ZERO_OP_INSTRUCTIONS = new Set(['NOP', 'HLT', 'CLC', 'STC', 'CLI', 'STI', 'CLD', 'STD', 'RET']);
const ONE_OP_INSTRUCTIONS = new Set([
  'INC', 'DEC', 'NEG', 'MUL', 'IMUL', 'DIV', 'IDIV', 'NOT', 'PUSH', 'POP', 'INT',
  'JMP', 'JE', 'JZ', 'JNE', 'JNZ', 'JC', 'JB', 'JNC', 'JAE', 'JA', 'JBE',
  'JG', 'JL', 'JGE', 'JLE', 'LOOP', 'LOOPE', 'LOOPZ', 'LOOPNE', 'LOOPNZ', 'CALL',
]);
const ONE_OR_TWO_OP_INSTRUCTIONS = new Set(['SHL', 'SAL', 'SHR', 'SAR', 'ROL', 'ROR', 'RCL', 'RCR']);
const TWO_OP_INSTRUCTIONS = new Set([
  'MOV', 'XCHG', 'LEA', 'ADD', 'ADC', 'SUB', 'SBB', 'AND', 'OR', 'XOR', 'TEST', 'CMP',
]);
const BRANCH_INSTRUCTIONS = new Set([
  'JMP', 'JE', 'JZ', 'JNE', 'JNZ', 'JC', 'JB', 'JNC', 'JAE', 'JA', 'JBE',
  'JG', 'JL', 'JGE', 'JLE', 'LOOP', 'LOOPE', 'LOOPZ', 'LOOPNE', 'LOOPNZ', 'CALL',
]);
const INVALID_MEM_REGS = new Set([
  'AX', 'CX', 'DX', 'SP', 'IP', 'AL', 'AH', 'BL', 'BH', 'CL', 'CH', 'DL', 'DH', 'CS', 'DS', 'SS', 'ES',
]);

export class Parser {
  /**
   * Parses memory operand string like:
   * "BYTE PTR [BX+SI+4]" or "ES:[BX]" or "[1000H]" or "[BP-2]"
   */
  public static parseMemoryOperand(text: string, lineNumber?: number, errors?: ParseError[]): MemoryOperand | null {
    let clean = text.trim();
    let sizeSpecifier: 'BYTE' | 'WORD' | undefined;
    let segmentOverride: SegmentReg | undefined;

    if (/^BYTE\s+(?:PTR\s+)?/i.test(clean)) {
      sizeSpecifier = 'BYTE';
      clean = clean.replace(/^BYTE\s+(?:PTR\s+)?/i, '').trim();
    } else if (/^WORD\s+(?:PTR\s+)?/i.test(clean)) {
      sizeSpecifier = 'WORD';
      clean = clean.replace(/^WORD\s+(?:PTR\s+)?/i, '').trim();
    }

    const segMatch = clean.match(/^([CDEScs]{2}):/i);
    if (segMatch) {
      const segStr = segMatch[1].toUpperCase();
      if (['CS', 'DS', 'SS', 'ES'].includes(segStr)) {
        segmentOverride = segStr as SegmentReg;
        clean = clean.slice(segMatch[0].length).trim();
      }
    }

    if (!clean.startsWith('[') || !clean.endsWith(']')) {
      return null;
    }

    const inside = clean.slice(1, -1).trim();
    if (!inside) return null;

    const numDirect = parseNumberLiteral(inside);
    if (numDirect !== null) {
      return {
        displacement: numDirect,
        segmentOverride,
        sizeSpecifier,
        rawString: text,
      };
    }

    const tokens = inside.match(/[+-]?[^+-]+/g) || [];
    let baseReg: 'BX' | 'BP' | undefined;
    let indexReg: 'SI' | 'DI' | undefined;
    let displacement = 0;
    let labelRef: string | undefined;

    for (const rawTok of tokens) {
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
        if (baseReg && errors && lineNumber) {
          errors.push({ line: lineNumber, message: `Modo de direccionamiento inválido: no se pueden combinar ${baseReg} y BX en 8086.` });
        }
        baseReg = 'BX';
      } else if (upper === 'BP') {
        if (baseReg && errors && lineNumber) {
          errors.push({ line: lineNumber, message: `Modo de direccionamiento inválido: no se pueden combinar ${baseReg} y BP en 8086.` });
        }
        baseReg = 'BP';
      } else if (upper === 'SI') {
        if (indexReg && errors && lineNumber) {
          errors.push({ line: lineNumber, message: `Modo de direccionamiento inválido: no se pueden combinar ${indexReg} y SI en 8086.` });
        }
        indexReg = 'SI';
      } else if (upper === 'DI') {
        if (indexReg && errors && lineNumber) {
          errors.push({ line: lineNumber, message: `Modo de direccionamiento inválido: no se pueden combinar ${indexReg} y DI en 8086.` });
        }
        indexReg = 'DI';
      } else if (INVALID_MEM_REGS.has(upper)) {
        if (errors && lineNumber) {
          errors.push({
            line: lineNumber,
            message: `Registro "${upper}" no permitido para direccionamiento indirecto en Intel 8086 (solo BX, BP, SI, DI).`,
          });
        }
      } else {
        const val = parseNumberLiteral(tok);
        if (val !== null) {
          displacement += sign * val;
        } else {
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
   * Parses a single operand token into an Operand object, aware of pre-scanned EQU constants & DB/DW variables
   */
  public static parseOperand(
    token: string,
    knownVariables?: Map<string, VariableDataType>,
    knownConstants?: Map<string, number>,
    lineNumber?: number,
    errors?: ParseError[]
  ): Operand {
    const trimmed = token.trim();

    // Explicit OFFSET symbol (always resolves to address/label, not memory content)
    const offsetMatch = trimmed.match(/^OFFSET\s+([a-zA-Z_@.][a-zA-Z0-9_@.]*)$/i);
    if (offsetMatch) {
      return {
        type: 'label',
        value: offsetMatch[1].trim(),
        size: 'WORD',
      };
    }

    // Memory operand with brackets [...]
    if (trimmed.includes('[') && trimmed.includes(']')) {
      const mem = Parser.parseMemoryOperand(trimmed, lineNumber, errors);
      if (mem) {
        // Resolve EQU constant inside displacement if referenced as labelRef
        if (mem.labelRef && knownConstants?.has(mem.labelRef.toUpperCase())) {
          mem.displacement += knownConstants.get(mem.labelRef.toUpperCase())!;
          mem.labelRef = undefined;
        }
        return {
          type: 'memory',
          value: mem,
          size: mem.sizeSpecifier,
        };
      }
    }

    // Register
    if (isRegister(trimmed)) {
      const reg = trimmed.toUpperCase() as RegisterName;
      const meta = REGISTER_METADATA[reg];
      return {
        type: 'register',
        value: reg,
        size: meta.bits === 8 ? 'BYTE' : 'WORD',
      };
    }

    // Numeric literal
    const num = parseNumberLiteral(trimmed);
    if (num !== null) {
      return {
        type: 'immediate',
        value: num,
      };
    }

    const upper = trimmed.toUpperCase();

    // EQU constant -> immediate
    if (knownConstants?.has(upper)) {
      return {
        type: 'immediate',
        value: knownConstants.get(upper)!,
      };
    }

    // Declared DB/DW/LABEL variable -> direct memory reference (e.g., MOV AL, dataA)
    if (knownVariables?.has(upper)) {
      const varType = knownVariables.get(upper)!;
      const sizeSpecifier: 'BYTE' | 'WORD' = varType === 'DB' ? 'BYTE' : 'WORD';
      const memOp: MemoryOperand = {
        displacement: 0,
        sizeSpecifier,
        labelRef: trimmed,
        rawString: trimmed,
      };
      return {
        type: 'memory',
        value: memOp,
        size: sizeSpecifier,
      };
    }

    // Otherwise, treat as label or unresolved symbol
    return {
      type: 'label',
      value: trimmed,
    };
  }

  /**
   * Validates opcode, operand counts, register compatibility & Intel 8086 restrictions
   */
  private static validateInstructionSyntax(
    opcode: string,
    operands: Operand[],
    lineNumber: number,
    errors: ParseError[]
  ): boolean {
    if (ZERO_OP_INSTRUCTIONS.has(opcode)) {
      if (operands.length !== 0) {
        errors.push({ line: lineNumber, message: `La instrucción ${opcode} no admite operandos.` });
        return false;
      }
      return true;
    }

    if (ONE_OP_INSTRUCTIONS.has(opcode)) {
      if (operands.length !== 1) {
        errors.push({ line: lineNumber, message: `La instrucción ${opcode} requiere exactamente 1 operando.` });
        return false;
      }
      return true;
    }

    if (ONE_OR_TWO_OP_INSTRUCTIONS.has(opcode)) {
      if (operands.length < 1 || operands.length > 2) {
        errors.push({ line: lineNumber, message: `La instrucción ${opcode} requiere 1 o 2 operandos.` });
        return false;
      }
      return true;
    }

    if (opcode === 'IN') {
      if (operands.length !== 2) {
        errors.push({ line: lineNumber, message: 'La instrucción IN requiere exactamente 2 operandos (AL/AX, puerto/DX).' });
        return false;
      }
      const [dst, src] = operands;
      if (dst.type !== 'register' || (dst.value !== 'AL' && dst.value !== 'AX')) {
        errors.push({
          line: lineNumber,
          message: `El destino de IN debe ser el registro AL (8 bits) o AX (16 bits); se recibió "${dst.value}".`,
        });
        return false;
      }
      if (src.type === 'register') {
        if (src.value !== 'DX') {
          errors.push({
            line: lineNumber,
            message: `El puerto indirecto en IN solo puede especificarse con el registro DX; se recibió "${src.value}".`,
          });
          return false;
        }
        return true;
      }
      if (src.type === 'immediate') {
        const portVal = Number(src.value);
        if (!Number.isInteger(portVal) || portVal < 0 || portVal > 0xFF) {
          errors.push({
            line: lineNumber,
            message: `El puerto inmediato de IN debe estar entre 00h y FFh (0..255); para puertos > FFh use DX.`,
          });
          return false;
        }
        return true;
      }
      errors.push({
        line: lineNumber,
        message: 'El segundo operando de IN debe ser un puerto inmediato (00h..FFh) o el registro DX.',
      });
      return false;
    }

    if (opcode === 'OUT') {
      if (operands.length !== 2) {
        errors.push({ line: lineNumber, message: 'La instrucción OUT requiere exactamente 2 operandos (puerto/DX, AL/AX).' });
        return false;
      }
      const [dst, src] = operands;
      if (src.type !== 'register' || (src.value !== 'AL' && src.value !== 'AX')) {
        errors.push({
          line: lineNumber,
          message: `El origen de OUT debe ser el registro AL (8 bits) o AX (16 bits); se recibió "${src.value}".`,
        });
        return false;
      }
      if (dst.type === 'register') {
        if (dst.value !== 'DX') {
          errors.push({
            line: lineNumber,
            message: `El puerto indirecto en OUT solo puede especificarse con el registro DX; se recibió "${dst.value}".`,
          });
          return false;
        }
        return true;
      }
      if (dst.type === 'immediate') {
        const portVal = Number(dst.value);
        if (!Number.isInteger(portVal) || portVal < 0 || portVal > 0xFF) {
          errors.push({
            line: lineNumber,
            message: `El puerto inmediato de OUT debe estar entre 00h y FFh (0..255); para puertos > FFh use DX.`,
          });
          return false;
        }
        return true;
      }
      errors.push({
        line: lineNumber,
        message: 'El primer operando de OUT debe ser un puerto inmediato (00h..FFh) o el registro DX.',
      });
      return false;
    }

    if (TWO_OP_INSTRUCTIONS.has(opcode)) {
      if (operands.length !== 2) {
        errors.push({ line: lineNumber, message: `La instrucción ${opcode} requiere exactamente 2 operandos (destino, origen).` });
        return false;
      }
      if (operands[0].type === 'immediate') {
        errors.push({ line: lineNumber, message: `El destino de ${opcode} no puede ser un valor inmediato.` });
        return false;
      }
      if (operands[0].type === 'memory' && operands[1].type === 'memory') {
        errors.push({ line: lineNumber, message: `Intel 8086 no permite operaciones memoria a memoria directamente en ${opcode}.` });
        return false;
      }
      // Check register-to-register or register-to-typed-memory size mismatch (except LEA which always takes reg16 + mem)
      if (opcode !== 'LEA' && operands[0].size && operands[1].size && operands[0].size !== operands[1].size) {
        if (operands[1].type !== 'immediate') {
          errors.push({
            line: lineNumber,
            message: `Incompatibilidad de tamaño en ${opcode}: destino es ${operands[0].size} (${operands[0].size === 'BYTE' ? '8 bits' : '16 bits'}) y origen es ${operands[1].size} (${operands[1].size === 'BYTE' ? '8 bits' : '16 bits'}).`,
          });
          return false;
        }
      }
      return true;
    }

    errors.push({
      line: lineNumber,
      message: `Instrucción 8086 no soportada o desconocida: "${opcode}".`,
    });
    return false;
  }

  /**
   * Multi-pass Intel 8086 assembly parser with SymbolTable & MachineCodeEncoder
   */
  public static parse(sourceCode: string): ParseResult {
    const lines = Lexer.processLines(sourceCode);
    const instructions: Instruction[] = [];
    const dataDirectives: DataDirective[] = [];
    const symbolTable = new SymbolTable();
    const errors: ParseError[] = [];

    // --- PRE-SCAN PASS: Discover EQU constants & DB/DW/LABEL variable names for forward references ---
    const knownVariables = new Map<string, VariableDataType>();
    const knownConstants = new Map<string, number>();

    for (const lineObj of lines) {
      const { cleanedText, lineNumber } = lineObj;
      if (!cleanedText) continue;

      if (/^END(?:\s+[a-zA-Z_@.][a-zA-Z0-9_@.]*)?$/i.test(cleanedText)) break;

      // EQU directive: "CONST EQU 10"
      const equMatch = cleanedText.match(/^([a-zA-Z_@.][a-zA-Z0-9_@.]*)\s+EQU\s+(.+)$/i);
      if (equMatch) {
        const constName = equMatch[1].trim();
        const constVal = parseNumberLiteral(equMatch[2].trim());
        if (constVal !== null) {
          knownConstants.set(constName.toUpperCase(), constVal);
          symbolTable.defineConstant(constName, constVal, lineNumber);
        } else {
          errors.push({ line: lineNumber, message: `Valor constante inválido en directiva EQU: "${equMatch[2]}"` });
        }
        continue;
      }

      // LABEL directive: "alias LABEL BYTE" or "alias LABEL WORD"
      const lblDirMatch = cleanedText.match(/^([a-zA-Z_@.][a-zA-Z0-9_@.]*)\s+LABEL\s+(BYTE|WORD)$/i);
      if (lblDirMatch) {
        const aliasName = lblDirMatch[1].trim();
        const aliasType: VariableDataType = lblDirMatch[2].toUpperCase() === 'BYTE' ? 'DB' : 'DW';
        knownVariables.set(aliasName.toUpperCase(), aliasType);
        continue;
      }

      // Data directives: "dataA DB 5" or "dataA: DB 5"
      let textNoLabel = cleanedText;
      let prefixLabel: string | undefined;
      const lm = textNoLabel.match(/^([a-zA-Z_@.][a-zA-Z0-9_@.]*)\s*:\s*(.*)$/);
      if (lm) {
        prefixLabel = lm[1].trim();
        textNoLabel = lm[2].trim();
      }
      const dm = textNoLabel.match(/^(?:([a-zA-Z_@.][a-zA-Z0-9_@.]*)\s+)?(DB|DW)\s+(.+)$/i);
      if (dm) {
        const varName = dm[1] ? dm[1].trim() : prefixLabel;
        const varType = dm[2].toUpperCase() as VariableDataType;
        if (varName) {
          knownVariables.set(varName.toUpperCase(), varType);
        }
      }
    }

    let currentByteOffset = 0x0000;
    let pendingLabel: string | undefined;
    let pendingLabelOriginal: string | undefined;
    let programName: string | undefined;

    // --- PASS 1: Parse instructions, directives, symbol offsets & byte lengths ---
    for (const lineObj of lines) {
      const { lineNumber, rawText, cleanedText, comment } = lineObj;
      if (!cleanedText) continue;

      let workingText = cleanedText;

      // Metadata directives: NAME, TITLE, #make_COM#, END
      const nameMatch = workingText.match(/^NAME\s+["']?([^"']+)["']?$/i);
      if (nameMatch) {
        programName = nameMatch[1].trim();
        continue;
      }

      if (/^TITLE\s+.+$/i.test(workingText) || /^#make_[a-zA-Z0-9_]+#$/i.test(workingText)) {
        continue;
      }

      if (/^END(?:\s+[a-zA-Z_@.][a-zA-Z0-9_@.]*)?$/i.test(workingText)) {
        break;
      }

      // Skip already-processed EQU
      if (/^[a-zA-Z_@.][a-zA-Z0-9_@.]*\s+EQU\s+.+$/i.test(workingText)) {
        continue;
      }

      // Process LABEL directive at current byte offset
      const lblDirMatch = workingText.match(/^([a-zA-Z_@.][a-zA-Z0-9_@.]*)\s+LABEL\s+(BYTE|WORD)$/i);
      if (lblDirMatch) {
        const aliasName = lblDirMatch[1].trim();
        const aliasType: VariableDataType = lblDirMatch[2].toUpperCase() === 'BYTE' ? 'DB' : 'DW';
        symbolTable.defineVariable(aliasName, aliasType, currentByteOffset, [0], lineNumber, 'DS');
        continue;
      }

      // Label at start of line: "label:"
      const labelMatch = workingText.match(/^([a-zA-Z_@.][a-zA-Z0-9_@.]*)\s*:\s*(.*)$/);
      if (labelMatch) {
        const origLabel = labelMatch[1].trim();
        const labelName = origLabel.toUpperCase();
        workingText = labelMatch[2].trim();
        symbolTable.defineLabel(origLabel, instructions.length, currentByteOffset, lineNumber);
        pendingLabel = labelName;
        pendingLabelOriginal = origLabel;

        if (!workingText) {
          continue;
        }
      }

      // Data directives: "dataA DB 5, 10" or "numero DW 250"
      const dataMatch = workingText.match(/^(?:([a-zA-Z_@.][a-zA-Z0-9_@.]*)\s+)?(DB|DW)\s+(.+)$/i);
      if (dataMatch) {
        const origVarName = dataMatch[1] ? dataMatch[1].trim() : (pendingLabelOriginal || '');
        const varLabel = origVarName.toUpperCase();
        const type = dataMatch[2].toUpperCase() as VariableDataType;
        const rawValues = dataMatch[3].trim();
        pendingLabel = undefined;
        pendingLabelOriginal = undefined;

        const parsedValues: number[] = [];
        const parts = rawValues.split(/,(?=(?:[^']*'[^']*')*[^']*$)/);
        for (const p of parts) {
          const pt = p.trim();
          if (pt === '?') {
            parsedValues.push(0);
          } else if ((pt.startsWith("'") && pt.endsWith("'")) || (pt.startsWith('"') && pt.endsWith('"'))) {
            const str = pt.slice(1, -1);
            for (let c = 0; c < str.length; c++) {
              parsedValues.push(str.charCodeAt(c));
            }
          } else if (knownConstants.has(pt.toUpperCase())) {
            parsedValues.push(knownConstants.get(pt.toUpperCase())!);
          } else {
            const num = parseNumberLiteral(pt);
            if (num !== null) {
              parsedValues.push(num);
            } else {
              errors.push({ line: lineNumber, message: `Valor numérico o cadena inválida en directiva ${type}: "${pt}"` });
            }
          }
        }

        if (origVarName) {
          symbolTable.defineVariable(origVarName, type, currentByteOffset, parsedValues, lineNumber, 'DS');
        }

        dataDirectives.push({
          label: varLabel,
          type,
          values: parsedValues,
          byteOffset: currentByteOffset,
          line: lineNumber,
        });

        currentByteOffset = (currentByteOffset + (type === 'DB' ? parsedValues.length : parsedValues.length * 2)) & 0xFFFF;
        continue;
      }

      // ORG directive
      const orgMatch = workingText.match(/^ORG\s+(.+)$/i);
      if (orgMatch) {
        const orgArg = orgMatch[1].trim();
        const orgVal = knownConstants.has(orgArg.toUpperCase())
          ? knownConstants.get(orgArg.toUpperCase())!
          : parseNumberLiteral(orgArg);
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

      const operands: Operand[] = [];
      if (operandsText) {
        const rawOps = operandsText.split(/,(?![^\[]*\])/);
        for (const rawOp of rawOps) {
          operands.push(Parser.parseOperand(rawOp, knownVariables, knownConstants, lineNumber, errors));
        }
      }

      // Infer immediate size from destination operand (skip for IN/OUT where imm8 is always an 8-bit port)
      if (operands.length === 2 && opcode !== 'IN' && opcode !== 'OUT') {
        if (operands[0].type === 'register' && operands[1].type === 'immediate') {
          operands[1].size = operands[0].size;
        } else if (operands[0].type === 'memory' && operands[0].size && operands[1].type === 'immediate') {
          operands[1].size = operands[0].size;
        }
      }

      Parser.validateInstructionSyntax(opcode, operands, lineNumber, errors);

      // Pass 1 machine code encoding (exact byte length for layout; pass known offsets for short backward JMPs)
      const pass1Encoded = MachineCodeEncoder.encode(
        opcode,
        operands,
        currentByteOffset,
        symbolTable.getOffsetMap()
      );
      const byteLength = pass1Encoded.bytes.length;

      instructions.push({
        id: instructions.length,
        line: lineNumber,
        byteOffset: currentByteOffset,
        byteLength,
        opcode,
        operands,
        rawText: rawText.trim(),
        label: pendingLabel,
        comment,
        machineCode: pass1Encoded.bytes,
        machineCodeHex: pass1Encoded.hex,
        machineCodeBin: pass1Encoded.bin,
      });

      pendingLabel = undefined;
      pendingLabelOriginal = undefined;
      currentByteOffset = (currentByteOffset + byteLength) & 0xFFFF;
    }

    const labels = symbolTable.getLabelIndexMap();
    const labelByteOffsets = symbolTable.getOffsetMap();

    // --- PASS 2: Resolve branch targets, variable displacements & final machine code ---
    for (const inst of instructions) {
      if (BRANCH_INSTRUCTIONS.has(inst.opcode) && inst.operands.length === 1) {
        const targetLabel = String(inst.operands[0].value).toUpperCase();
        if (!labels.has(targetLabel)) {
          errors.push({
            line: inst.line,
            message: `Etiqueta de salto no definida: "${inst.operands[0].value}".`,
          });
        }
      } else {
        // Validate any unresolved bare symbol operand (neither register, immediate, memory, nor known symbol)
        for (const operand of inst.operands) {
          if (operand.type === 'label') {
            const sym = String(operand.value).toUpperCase();
            if (!labelByteOffsets.has(sym)) {
              errors.push({
                line: inst.line,
                message: `Símbolo, registro o variable no definida: "${operand.value}".`,
              });
            }
          } else if (operand.type === 'memory') {
            const mem = operand.value as MemoryOperand;
            if (mem.labelRef) {
              const sym = mem.labelRef.toUpperCase();
              if (labelByteOffsets.has(sym)) {
                mem.displacement = labelByteOffsets.get(sym)!;
              } else {
                errors.push({
                  line: inst.line,
                  message: `Variable o símbolo de memoria no definido: "${mem.labelRef}".`,
                });
              }
            }
          }
        }
      }

      const finalEncoded = MachineCodeEncoder.encode(
        inst.opcode,
        inst.operands,
        inst.byteOffset,
        labelByteOffsets,
        inst.byteLength
      );
      inst.machineCode = finalEncoded.bytes;
      inst.byteLength = finalEncoded.bytes.length;
      inst.machineCodeHex = finalEncoded.hex;
      inst.machineCodeBin = finalEncoded.bin;
    }

    return {
      programName,
      instructions,
      dataDirectives,
      symbolTable,
      labels,
      labelByteOffsets,
      errors,
    };
  }
}
