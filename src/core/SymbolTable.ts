/**
 * 8086 Studio - Intel 8086 Simulator
 * Core: Symbol Table (Labels, DB/DW Variables, EQU Constants & LABEL Directives)
 */

import { SegmentReg } from '../models/Registers';

export type SymbolKind = 'label' | 'variable' | 'constant';
export type VariableDataType = 'DB' | 'DW';

export interface VariableSymbol {
  name: string;
  originalName: string;
  type: VariableDataType;
  elementSize: 1 | 2;        // 1 byte for DB, 2 bytes for DW
  elementCount: number;      // Number of elements declared
  totalBytes: number;        // elementSize * elementCount
  segment: SegmentReg;       // Default DS
  offset: number;            // Offset in segment
  initialValues: number[];   // Initial numeric values
  line: number;              // Source code line
}

export interface ConstantSymbol {
  name: string;
  originalName: string;
  value: number;
  line: number;
}

export interface LabelSymbol {
  name: string;
  originalName: string;
  instructionIndex: number;
  byteOffset: number;
  line: number;
}

export class SymbolTable {
  private labels: Map<string, LabelSymbol> = new Map();
  private variables: Map<string, VariableSymbol> = new Map();
  private constants: Map<string, ConstantSymbol> = new Map();

  public defineLabel(name: string, instructionIndex: number, byteOffset: number, line: number): void {
    const key = name.toUpperCase();
    this.labels.set(key, {
      name: key,
      originalName: name,
      instructionIndex,
      byteOffset: byteOffset & 0xFFFF,
      line,
    });
  }

  public defineVariable(
    name: string,
    type: VariableDataType,
    offset: number,
    initialValues: number[],
    line: number,
    segment: SegmentReg = 'DS'
  ): void {
    const key = name.toUpperCase();
    const elementSize: 1 | 2 = type === 'DB' ? 1 : 2;
    const elementCount = Math.max(1, initialValues.length);
    this.variables.set(key, {
      name: key,
      originalName: name,
      type,
      elementSize,
      elementCount,
      totalBytes: elementSize * elementCount,
      segment,
      offset: offset & 0xFFFF,
      initialValues: [...initialValues],
      line,
    });
  }

  public defineConstant(name: string, value: number, line: number): void {
    const key = name.toUpperCase();
    this.constants.set(key, {
      name: key,
      originalName: name,
      value,
      line,
    });
  }

  public hasSymbol(name: string): boolean {
    const key = name.toUpperCase();
    return this.labels.has(key) || this.variables.has(key) || this.constants.has(key);
  }

  public getLabel(name: string): LabelSymbol | undefined {
    return this.labels.get(name.toUpperCase());
  }

  public getVariable(name: string): VariableSymbol | undefined {
    return this.variables.get(name.toUpperCase());
  }

  public getConstant(name: string): ConstantSymbol | undefined {
    return this.constants.get(name.toUpperCase());
  }

  public getAllLabels(): LabelSymbol[] {
    return Array.from(this.labels.values());
  }

  public getAllVariables(): VariableSymbol[] {
    return Array.from(this.variables.values());
  }

  public getAllConstants(): ConstantSymbol[] {
    return Array.from(this.constants.values());
  }

  public getLabelIndexMap(): Map<string, number> {
    const map = new Map<string, number>();
    for (const [k, v] of this.labels.entries()) {
      map.set(k, v.instructionIndex);
    }
    return map;
  }

  public getOffsetMap(): Map<string, number> {
    const map = new Map<string, number>();
    for (const [k, v] of this.labels.entries()) {
      map.set(k, v.byteOffset);
    }
    for (const [k, v] of this.variables.entries()) {
      map.set(k, v.offset);
    }
    return map;
  }

  public clear(): void {
    this.labels.clear();
    this.variables.clear();
    this.constants.clear();
  }
}
