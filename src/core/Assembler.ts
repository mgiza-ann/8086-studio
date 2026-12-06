/**
 * 8086 Studio - Intel 8086 Simulator
 * Core: Intel 8086 Assembler Module
 * Orchestrates Lexer -> Parser -> SymbolTable -> MachineCodeEncoder into a structured AssemblyResult
 */

import { Instruction, DataDirective } from '../models/Instruction';
import { Parser, ParseError, ParseResult } from './Parser';
import { SymbolTable, VariableSymbol } from './SymbolTable';

export interface AssemblyResult {
  success: boolean;
  programName?: string;
  instructions: Instruction[];
  dataDirectives: DataDirective[];
  symbolTable: SymbolTable;
  variables: VariableSymbol[];
  labels: Map<string, number>;
  labelByteOffsets: Map<string, number>;
  startOffset: number;
  codeByteCount: number;
  dataByteCount: number;
  errors: ParseError[];
}

export class Assembler {
  public static assemble(sourceCode: string): AssemblyResult {
    const parsed: ParseResult = Parser.parse(sourceCode);
    const variables = parsed.symbolTable.getAllVariables();
    const codeByteCount = parsed.instructions.reduce((sum, inst) => sum + inst.machineCode.length, 0);
    const dataByteCount = parsed.dataDirectives.reduce(
      (sum, d) => sum + (d.type === 'DB' ? d.values.length : d.values.length * 2),
      0
    );
    const startOffset = parsed.instructions.length > 0 ? parsed.instructions[0].byteOffset : 0x0000;

    return {
      success: parsed.errors.length === 0,
      programName: parsed.programName,
      instructions: parsed.instructions,
      dataDirectives: parsed.dataDirectives,
      symbolTable: parsed.symbolTable,
      variables,
      labels: parsed.labels,
      labelByteOffsets: parsed.labelByteOffsets,
      startOffset,
      codeByteCount,
      dataByteCount,
      errors: parsed.errors,
    };
  }
}
