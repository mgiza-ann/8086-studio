/**
 * 8086 Studio - Intel 8086 Simulator
 * Core: Intel 8086 CPU Execution Engine
 */

import { Registers, RegisterName } from '../models/Registers';
import { Flags } from '../models/Flags';
import { Memory, MemoryChange } from '../models/Memory';
import { Instruction, Operand, MemoryOperand } from '../models/Instruction';
import { HistoryStep, RegisterDelta, FlagDelta } from '../models/HistoryStep';
import { ExecutionStatus, CPUStateSnapshot } from '../models/CPUState';
import { ParseError } from './Parser';
import { Assembler } from './Assembler';
import { SymbolTable, VariableSymbol } from './SymbolTable';
import { ALU } from './ALU';
import { AddressResolver } from './AddressResolver';
import { IOPortBus, PortIOEvent } from './IOPortBus';
import { toHex } from '../utils/Formatters';

export interface ProgramMemoryRegions {
  codeAddresses: Set<number>;
  dataAddresses: Set<number>;
  codeByteCount: number;
  dataByteCount: number;
}

export class CPU {
  public registers: Registers;
  public flags: Flags;
  public memory: Memory;
  public ioBus: IOPortBus;

  private instructions: Instruction[] = [];
  private symbolTable: SymbolTable = new SymbolTable();
  private variables: VariableSymbol[] = [];
  private codeAddresses: Set<number> = new Set();
  private dataAddresses: Set<number> = new Set();
  private labels: Map<string, number> = new Map();
  private labelByteOffsets: Map<string, number> = new Map();
  private instructionIndexByOffset: Map<number, number> = new Map();

  private currentInstructionIndex: number = 0;
  private status: ExecutionStatus = 'idle';
  private errorMessage?: string;
  private history: HistoryStep[] = [];
  private maxHistorySize: number = 400;
  private stepCount: number = 0;
  private callDepth: number = 0;
  private screenOutput: string = '';
  private screenHistory: string[] = [];
  private inputQueue: number[] = [];
  private waitingForInput: boolean = false;
  private captureDeviceSnapshots: boolean = true;

  constructor(ioBus?: IOPortBus) {
    this.registers = new Registers();
    this.flags = new Flags();
    this.memory = new Memory();
    this.ioBus = ioBus || new IOPortBus();
  }

  public setCaptureDeviceSnapshots(enabled: boolean): void {
    this.captureDeviceSnapshots = enabled;
  }

  public enqueueInputChar(charOrCode: string | number): void {
    const code = typeof charOrCode === 'number' ? (charOrCode & 0xFF) : (charOrCode.charCodeAt(0) & 0xFF);
    this.inputQueue.push(code);
    this.waitingForInput = false;
  }

  public enqueueInputString(text: string): void {
    for (let i = 0; i < text.length; i++) {
      this.inputQueue.push(text.charCodeAt(i) & 0xFF);
    }
    if (text.length > 0) {
      this.waitingForInput = false;
    }
  }

  public hasPendingInput(): boolean {
    return this.inputQueue.length > 0;
  }

  public isWaitingForInput(): boolean {
    return this.waitingForInput;
  }

  public clearInputQueue(): void {
    this.inputQueue = [];
    this.waitingForInput = false;
  }

  private formatOpName(op: Operand): string {
    if (op.type === 'memory') {
      const mem = op.value as MemoryOperand;
      return mem.rawString || `[${toHex(mem.displacement, 4)}]`;
    }
    return String(op.value);
  }

  public loadProgram(sourceCode: string): { success: boolean; errors: ParseError[] } {
    this.reset();
    const result = Assembler.assemble(sourceCode);

    if (!result.success) {
      this.status = 'error';
      this.errorMessage = result.errors[0].message;
      return { success: false, errors: result.errors };
    }

    this.instructions = result.instructions;
    this.symbolTable = result.symbolTable;
    this.variables = result.variables;
    this.labels = result.labels;
    this.labelByteOffsets = result.labelByteOffsets;

    this.instructionIndexByOffset.clear();
    this.codeAddresses.clear();
    this.dataAddresses.clear();

    // Authentic .COM memory model (ORG 100H): CS = DS = SS = ES = 0700H, SP = FFFEH (matches EMU8086)
    if (result.startOffset >= 0x0100) {
      this.registers = new Registers({
        CS: 0x0700,
        DS: 0x0700,
        SS: 0x0700,
        ES: 0x0700,
        SP: 0xFFFE,
        IP: result.startOffset,
      });
    }

    const csVal = this.registers.get('CS');
    for (let i = 0; i < this.instructions.length; i++) {
      const inst = this.instructions[i];
      this.instructionIndexByOffset.set(inst.byteOffset, i);
      for (let b = 0; b < inst.machineCode.length; b++) {
        const phys = Memory.toPhysicalAddress(csVal, (inst.byteOffset + b) & 0xFFFF);
        this.memory.loadByteSilent(phys, inst.machineCode[b]);
        this.codeAddresses.add(phys);
      }
    }

    // Initialize data directives (DB/DW variables) in Data Segment (DS)
    const dsVal = this.registers.get('DS');
    for (const data of result.dataDirectives) {
      let offset = data.byteOffset;
      if (data.type === 'DB') {
        for (const val of data.values) {
          const phys = Memory.toPhysicalAddress(dsVal, offset);
          this.memory.loadByteSilent(phys, val & 0xFF);
          this.dataAddresses.add(phys);
          offset = (offset + 1) & 0xFFFF;
        }
      } else {
        for (const val of data.values) {
          const physLo = Memory.toPhysicalAddress(dsVal, offset);
          const physHi = Memory.toPhysicalAddress(dsVal, (offset + 1) & 0xFFFF);
          this.memory.loadByteSilent(physLo, val & 0xFF);
          this.memory.loadByteSilent(physHi, (val >> 8) & 0xFF);
          this.dataAddresses.add(physLo);
          this.dataAddresses.add(physHi);
          offset = (offset + 2) & 0xFFFF;
        }
      }
    }
    this.memory.clearRecentlyModified();

    if (this.instructions.length > 0) {
      this.currentInstructionIndex = 0;
      this.registers.set('IP', this.instructions[0].byteOffset);
      this.status = 'ready';
    } else {
      this.status = 'idle';
    }

    // Save baseline snapshot of initial values
    this.registers.snapshotPrevious();

    return { success: true, errors: [] };
  }

  public getStatus(): ExecutionStatus {
    return this.status;
  }

  public setStatus(s: ExecutionStatus): void {
    this.status = s;
  }

  public getErrorMessage(): string | undefined {
    return this.errorMessage;
  }

  public getCurrentInstruction(): Instruction | null {
    if (this.currentInstructionIndex >= 0 && this.currentInstructionIndex < this.instructions.length) {
      return this.instructions[this.currentInstructionIndex];
    }
    return null;
  }

  public getNextInstruction(): Instruction | null {
    return this.getCurrentInstruction();
  }

  public getInstructions(): Instruction[] {
    return [...this.instructions];
  }

  public getVariables(): VariableSymbol[] {
    return [...this.variables];
  }

  public getSymbolTable(): SymbolTable {
    return this.symbolTable;
  }

  public getProgramRegions(): ProgramMemoryRegions {
    return {
      codeAddresses: new Set(this.codeAddresses),
      dataAddresses: new Set(this.dataAddresses),
      codeByteCount: this.codeAddresses.size,
      dataByteCount: this.dataAddresses.size,
    };
  }

  public getHistory(): HistoryStep[] {
    return [...this.history];
  }

  public getStepCount(): number {
    return this.stepCount;
  }

  public getScreenOutput(): string {
    return this.screenOutput;
  }

  public clearScreen(): void {
    this.screenOutput = '';
  }

  public reset(): void {
    this.registers.reset(false);
    this.flags.reset();
    this.memory.reset();
    this.instructions = [];
    this.symbolTable = new SymbolTable();
    this.variables = [];
    this.codeAddresses.clear();
    this.dataAddresses.clear();
    this.labels.clear();
    this.labelByteOffsets.clear();
    this.instructionIndexByOffset.clear();
    this.currentInstructionIndex = 0;
    this.status = 'idle';
    this.errorMessage = undefined;
    this.history = [];
    this.stepCount = 0;
    this.callDepth = 0;
    this.screenOutput = '';
    this.screenHistory = [];
    this.inputQueue = [];
    this.waitingForInput = false;
  }

  public resetRegistersOnly(): void {
    this.registers.reset(true);
    this.flags.reset();
    this.errorMessage = undefined;
    if (this.instructions.length > 0) {
      this.currentInstructionIndex = 0;
      this.registers.set('IP', this.instructions[0].byteOffset);
      this.status = 'ready';
    } else {
      this.status = 'idle';
    }
    this.history = [];
    this.stepCount = 0;
    this.callDepth = 0;
    this.screenOutput = '';
    this.screenHistory = [];
    this.inputQueue = [];
    this.waitingForInput = false;
    this.memory.clearRecentlyModified();
  }

  /**
   * Reads the value of an operand (register, memory, or immediate)
   */
  public evaluateOperand(op: Operand, defaultBits: 8 | 16 = 16): number {
    switch (op.type) {
      case 'immediate':
        return Number(op.value) & (defaultBits === 8 ? 0xFF : 0xFFFF);
      case 'register': {
        const reg = op.value as RegisterName;
        return this.registers.get(reg);
      }
      case 'memory': {
        const memOp = op.value as MemoryOperand;
        // Check if label reference inside memory (e.g. [my_var])
        if (memOp.labelRef && this.labelByteOffsets.has(memOp.labelRef.toUpperCase())) {
          memOp.displacement = this.labelByteOffsets.get(memOp.labelRef.toUpperCase())!;
        }
        const resolved = AddressResolver.resolve(memOp, this.registers);
        const isByte = op.size === 'BYTE' || memOp.sizeSpecifier === 'BYTE' || defaultBits === 8;
        return isByte
          ? this.memory.readByte(resolved.physicalAddress)
          : this.memory.readWord(resolved.physicalAddress);
      }
      case 'label': {
        const lbl = (op.value as string).toUpperCase();
        if (this.labelByteOffsets.has(lbl)) {
          return this.labelByteOffsets.get(lbl)!;
        }
        throw new Error(`Etiqueta no encontrada: "${op.value}"`);
      }
      default:
        throw new Error(`Tipo de operando no reconocido: ${op.type}`);
    }
  }

  /**
   * Writes a value to destination operand (register or memory)
   */
  public writeDestination(op: Operand, value: number, bits: 8 | 16, memoryChanges: MemoryChange[]): void {
    if (op.type === 'register') {
      const reg = op.value as RegisterName;
      this.registers.set(reg, value);
    } else if (op.type === 'memory') {
      const memOp = op.value as MemoryOperand;
      if (memOp.labelRef && this.labelByteOffsets.has(memOp.labelRef.toUpperCase())) {
        memOp.displacement = this.labelByteOffsets.get(memOp.labelRef.toUpperCase())!;
      }
      const resolved = AddressResolver.resolve(memOp, this.registers);
      if (bits === 8) {
        const oldVal = this.memory.readByte(resolved.physicalAddress);
        this.memory.writeByte(resolved.physicalAddress, value & 0xFF);
        memoryChanges.push({ address: resolved.physicalAddress, oldValue: oldVal, newValue: value & 0xFF });
      } else {
        const oldLow = this.memory.readByte(resolved.physicalAddress);
        const oldHigh = this.memory.readByte((resolved.physicalAddress + 1) & 0xFFFFF);
        this.memory.writeWord(resolved.physicalAddress, value & 0xFFFF);
        memoryChanges.push({ address: resolved.physicalAddress, oldValue: oldLow, newValue: value & 0xFF });
        memoryChanges.push({ address: (resolved.physicalAddress + 1) & 0xFFFFF, oldValue: oldHigh, newValue: (value >> 8) & 0xFF });
      }
    } else {
      throw new Error('El destino debe ser un registro o una posición de memoria.');
    }
  }

  /**
   * Determines bit width (8 or 16) for instruction operands
   */
  private determineBitWidth(op1: Operand, op2?: Operand): 8 | 16 {
    if (op1.size === 'BYTE' || op2?.size === 'BYTE') return 8;
    if (op1.size === 'WORD' || op2?.size === 'WORD') return 16;
    if (op1.type === 'register') {
      return this.registers.is8Bit(op1.value as RegisterName) ? 8 : 16;
    }
    if (op2 && op2.type === 'register') {
      return this.registers.is8Bit(op2.value as RegisterName) ? 8 : 16;
    }
    return 16;
  }

  /**
   * PUSH 16-bit word onto stack (SS:SP)
   * 8086 Rule: SP = SP - 2; SS:[SP] = value (Little-endian)
   */
  public push(value16: number, memoryChanges: MemoryChange[]): void {
    const sp = (this.registers.get('SP') - 2) & 0xFFFF;
    this.registers.set('SP', sp);
    const ss = this.registers.get('SS');
    const physical = Memory.toPhysicalAddress(ss, sp);

    const oldLow = this.memory.readByte(physical);
    const oldHigh = this.memory.readByte((physical + 1) & 0xFFFFF);
    this.memory.writeWordSeg(ss, sp, value16);

    memoryChanges.push({ address: physical, oldValue: oldLow, newValue: value16 & 0xFF });
    memoryChanges.push({ address: (physical + 1) & 0xFFFFF, oldValue: oldHigh, newValue: (value16 >> 8) & 0xFF });
  }

  /**
   * POP 16-bit word from stack (SS:SP)
   * 8086 Rule: value = SS:[SP]; SP = SP + 2
   */
  public pop(): number {
    const sp = this.registers.get('SP');
    const ss = this.registers.get('SS');
    const val = this.memory.readWordSeg(ss, sp);
    this.registers.set('SP', (sp + 2) & 0xFFFF);
    return val;
  }

  /**
   * Step: Executes exactly ONE instruction, records delta & explanations
   */
  public step(): HistoryStep | null {
    if (this.currentInstructionIndex < 0 || this.currentInstructionIndex >= this.instructions.length) {
      this.status = 'halted';
      return null;
    }

    const inst = this.instructions[this.currentInstructionIndex];
    const initialRegSnapshot = this.registers.getRawValues();
    const initialFlagsSnapshot = this.flags.getState();
    const prevScreenOutput = this.screenOutput;
    const prevInputQueue = [...this.inputQueue];
    const prevIoBusSnapshot = this.captureDeviceSnapshots ? this.ioBus.getSnapshot() : undefined;
    const memoryChanges: MemoryChange[] = [];

    this.registers.snapshotPrevious();
    this.memory.clearRecentlyModified();

    let explanation = '';
    let jumpTargetIndex: number | null = null;
    let nextIP = (inst.byteOffset + inst.byteLength) & 0xFFFF;
    let portEvent: PortIOEvent | undefined;
    let blockedForInput = false;

    try {
      const op = inst.opcode.toUpperCase();
      const ops = inst.operands;

      switch (op) {
        // --- DATA TRANSFER ---
        case 'MOV': {
          if (ops.length !== 2) throw new Error('MOV requiere exactamente 2 operandos (destino, origen)');
          const bits = this.determineBitWidth(ops[0], ops[1]);
          const srcVal = this.evaluateOperand(ops[1], bits);
          this.writeDestination(ops[0], srcVal, bits, memoryChanges);
          explanation = `Copia el valor ${toHex(srcVal, bits === 8 ? 2 : 4)} desde ${this.formatOpName(ops[1])} hacia ${this.formatOpName(ops[0])}`;
          break;
        }

        case 'XCHG': {
          if (ops.length !== 2) throw new Error('XCHG requiere 2 operandos');
          const bits = this.determineBitWidth(ops[0], ops[1]);
          const val1 = this.evaluateOperand(ops[0], bits);
          const val2 = this.evaluateOperand(ops[1], bits);
          this.writeDestination(ops[0], val2, bits, memoryChanges);
          this.writeDestination(ops[1], val1, bits, memoryChanges);
          explanation = `Intercambia los valores entre ${this.formatOpName(ops[0])} (${toHex(val1, bits === 8 ? 2 : 4)}) y ${this.formatOpName(ops[1])} (${toHex(val2, bits === 8 ? 2 : 4)})`;
          break;
        }

        case 'LEA': {
          if (ops.length !== 2 || ops[0].type !== 'register') throw new Error('LEA requiere un registro de 16 bits de destino y una dirección en memoria');
          if (ops[1].type !== 'memory') throw new Error('El segundo operando de LEA debe ser una referencia de memoria [ ... ]');
          const memOp = ops[1].value as MemoryOperand;
          if (memOp.labelRef && this.labelByteOffsets.has(memOp.labelRef.toUpperCase())) {
            memOp.displacement = this.labelByteOffsets.get(memOp.labelRef.toUpperCase())!;
          }
          const offset = AddressResolver.resolveOffsetOnly(memOp, this.registers);
          this.registers.set(ops[0].value as RegisterName, offset);
          explanation = `Carga el desplazamiento efectivo (offset) ${toHex(offset, 4)} en el registro ${ops[0].value}`;
          break;
        }

        // --- ARITHMETIC ---
        case 'ADD': {
          if (ops.length !== 2) throw new Error('ADD requiere 2 operandos');
          const bits = this.determineBitWidth(ops[0], ops[1]);
          const destVal = this.evaluateOperand(ops[0], bits);
          const srcVal = this.evaluateOperand(ops[1], bits);
          const res = ALU.add(destVal, srcVal, bits, this.flags);
          this.writeDestination(ops[0], res.value, bits, memoryChanges);
          explanation = `Suma ${toHex(destVal, bits === 8 ? 2 : 4)} + ${toHex(srcVal, bits === 8 ? 2 : 4)} = ${toHex(res.value, bits === 8 ? 2 : 4)} en ${this.formatOpName(ops[0])}`;
          break;
        }

        case 'ADC': {
          if (ops.length !== 2) throw new Error('ADC requiere 2 operandos');
          const bits = this.determineBitWidth(ops[0], ops[1]);
          const destVal = this.evaluateOperand(ops[0], bits);
          const srcVal = this.evaluateOperand(ops[1], bits);
          const res = ALU.adc(destVal, srcVal, bits, this.flags);
          this.writeDestination(ops[0], res.value, bits, memoryChanges);
          explanation = `Suma con acarreo ${toHex(destVal, bits === 8 ? 2 : 4)} + ${toHex(srcVal, bits === 8 ? 2 : 4)} + CF = ${toHex(res.value, bits === 8 ? 2 : 4)}`;
          break;
        }

        case 'SUB': {
          if (ops.length !== 2) throw new Error('SUB requiere 2 operandos');
          const bits = this.determineBitWidth(ops[0], ops[1]);
          const destVal = this.evaluateOperand(ops[0], bits);
          const srcVal = this.evaluateOperand(ops[1], bits);
          const res = ALU.sub(destVal, srcVal, bits, this.flags);
          this.writeDestination(ops[0], res.value, bits, memoryChanges);
          explanation = `Resta ${toHex(destVal, bits === 8 ? 2 : 4)} - ${toHex(srcVal, bits === 8 ? 2 : 4)} = ${toHex(res.value, bits === 8 ? 2 : 4)} en ${this.formatOpName(ops[0])}`;
          break;
        }

        case 'SBB': {
          if (ops.length !== 2) throw new Error('SBB requiere 2 operandos');
          const bits = this.determineBitWidth(ops[0], ops[1]);
          const destVal = this.evaluateOperand(ops[0], bits);
          const srcVal = this.evaluateOperand(ops[1], bits);
          const res = ALU.sbb(destVal, srcVal, bits, this.flags);
          this.writeDestination(ops[0], res.value, bits, memoryChanges);
          explanation = `Resta con préstamo ${toHex(destVal, bits === 8 ? 2 : 4)} - (${toHex(srcVal, bits === 8 ? 2 : 4)} + CF) = ${toHex(res.value, bits === 8 ? 2 : 4)}`;
          break;
        }

        case 'INC': {
          if (ops.length !== 1) throw new Error('INC requiere 1 operando');
          const bits = this.determineBitWidth(ops[0]);
          const val = this.evaluateOperand(ops[0], bits);
          const res = ALU.inc(val, bits, this.flags);
          this.writeDestination(ops[0], res.value, bits, memoryChanges);
          explanation = `Incrementa ${this.formatOpName(ops[0])} de ${toHex(val, bits === 8 ? 2 : 4)} a ${toHex(res.value, bits === 8 ? 2 : 4)} (CF inalterado)`;
          break;
        }

        case 'DEC': {
          if (ops.length !== 1) throw new Error('DEC requiere 1 operando');
          const bits = this.determineBitWidth(ops[0]);
          const val = this.evaluateOperand(ops[0], bits);
          const res = ALU.dec(val, bits, this.flags);
          this.writeDestination(ops[0], res.value, bits, memoryChanges);
          explanation = `Decrementa ${this.formatOpName(ops[0])} de ${toHex(val, bits === 8 ? 2 : 4)} a ${toHex(res.value, bits === 8 ? 2 : 4)} (CF inalterado)`;
          break;
        }

        case 'NEG': {
          if (ops.length !== 1) throw new Error('NEG requiere 1 operando');
          const bits = this.determineBitWidth(ops[0]);
          const val = this.evaluateOperand(ops[0], bits);
          const res = ALU.neg(val, bits, this.flags);
          this.writeDestination(ops[0], res.value, bits, memoryChanges);
          explanation = `Calcula el complemento a dos (-${this.formatOpName(ops[0])}) = ${toHex(res.value, bits === 8 ? 2 : 4)}`;
          break;
        }

        case 'MUL': {
          if (ops.length !== 1) throw new Error('MUL requiere 1 operando fuente');
          const bits = this.determineBitWidth(ops[0]);
          const srcVal = this.evaluateOperand(ops[0], bits);
          if (bits === 8) {
            const al = this.registers.get('AL');
            const res = ALU.mul(al, srcVal, 8, this.flags);
            this.registers.set('AX', res.value);
            explanation = `Multiplica sin signo AL (${toHex(al, 2)}) * ${toHex(srcVal, 2)} = AX (${toHex(res.value, 4)})`;
          } else {
            const ax = this.registers.get('AX');
            const res = ALU.mul(ax, srcVal, 16, this.flags);
            this.registers.set('AX', res.value);
            this.registers.set('DX', res.highValue || 0);
            explanation = `Multiplica sin signo AX (${toHex(ax, 4)}) * ${toHex(srcVal, 4)} = DX:AX (${toHex(res.highValue || 0, 4)}:${toHex(res.value, 4)})`;
          }
          break;
        }

        case 'IMUL': {
          if (ops.length !== 1) throw new Error('IMUL requiere 1 operando');
          const bits = this.determineBitWidth(ops[0]);
          const srcVal = this.evaluateOperand(ops[0], bits);
          if (bits === 8) {
            const al = this.registers.get('AL');
            const res = ALU.imul(al, srcVal, 8, this.flags);
            this.registers.set('AX', res.value);
            explanation = `Multiplica con signo AL (${toHex(al, 2)}) * ${toHex(srcVal, 2)} = AX (${toHex(res.value, 4)})`;
          } else {
            const ax = this.registers.get('AX');
            const res = ALU.imul(ax, srcVal, 16, this.flags);
            this.registers.set('AX', res.value);
            this.registers.set('DX', res.highValue || 0);
            explanation = `Multiplica con signo AX (${toHex(ax, 4)}) * ${toHex(srcVal, 4)} = DX:AX (${toHex(res.highValue || 0, 4)}:${toHex(res.value, 4)})`;
          }
          break;
        }

        case 'DIV': {
          if (ops.length !== 1) throw new Error('DIV requiere 1 operando divisor');
          const bits = this.determineBitWidth(ops[0]);
          const srcVal = this.evaluateOperand(ops[0], bits);
          if (bits === 8) {
            const ax = this.registers.get('AX');
            const res = ALU.div(ax, srcVal, 8);
            if (res.isError) throw new Error(res.errorMessage);
            this.registers.set('AL', res.value);
            this.registers.set('AH', res.highValue || 0);
            explanation = `Divide sin signo AX (${toHex(ax, 4)}) / ${toHex(srcVal, 2)} -> Cociente AL=${toHex(res.value, 2)}, Residuo AH=${toHex(res.highValue || 0, 2)}`;
          } else {
            const ax = this.registers.get('AX');
            const dx = this.registers.get('DX');
            const res = ALU.div(ax, srcVal, 16, dx);
            if (res.isError) throw new Error(res.errorMessage);
            this.registers.set('AX', res.value);
            this.registers.set('DX', res.highValue || 0);
            explanation = `Divide sin signo DX:AX / ${toHex(srcVal, 4)} -> Cociente AX=${toHex(res.value, 4)}, Residuo DX=${toHex(res.highValue || 0, 4)}`;
          }
          break;
        }

        case 'IDIV': {
          if (ops.length !== 1) throw new Error('IDIV requiere 1 operando');
          const bits = this.determineBitWidth(ops[0]);
          const srcVal = this.evaluateOperand(ops[0], bits);
          if (bits === 8) {
            const ax = this.registers.get('AX');
            const res = ALU.idiv(ax, srcVal, 8);
            if (res.isError) throw new Error(res.errorMessage);
            this.registers.set('AL', res.value);
            this.registers.set('AH', res.highValue || 0);
            explanation = `Divide con signo AX / ${toHex(srcVal, 2)} -> Cociente AL=${toHex(res.value, 2)}, Residuo AH=${toHex(res.highValue || 0, 2)}`;
          } else {
            const ax = this.registers.get('AX');
            const dx = this.registers.get('DX');
            const res = ALU.idiv(ax, srcVal, 16, dx);
            if (res.isError) throw new Error(res.errorMessage);
            this.registers.set('AX', res.value);
            this.registers.set('DX', res.highValue || 0);
            explanation = `Divide con signo DX:AX / ${toHex(srcVal, 4)} -> Cociente AX=${toHex(res.value, 4)}, Residuo DX=${toHex(res.highValue || 0, 4)}`;
          }
          break;
        }

        // --- LOGICAL ---
        case 'AND': {
          if (ops.length !== 2) throw new Error('AND requiere 2 operandos');
          const bits = this.determineBitWidth(ops[0], ops[1]);
          const destVal = this.evaluateOperand(ops[0], bits);
          const srcVal = this.evaluateOperand(ops[1], bits);
          const res = ALU.and(destVal, srcVal, bits, this.flags);
          this.writeDestination(ops[0], res.value, bits, memoryChanges);
          explanation = `Operación lógica AND bit a bit entre ${this.formatOpName(ops[0])} y ${toHex(srcVal, bits === 8 ? 2 : 4)}`;
          break;
        }

        case 'OR': {
          if (ops.length !== 2) throw new Error('OR requiere 2 operandos');
          const bits = this.determineBitWidth(ops[0], ops[1]);
          const destVal = this.evaluateOperand(ops[0], bits);
          const srcVal = this.evaluateOperand(ops[1], bits);
          const res = ALU.or(destVal, srcVal, bits, this.flags);
          this.writeDestination(ops[0], res.value, bits, memoryChanges);
          explanation = `Operación lógica OR bit a bit entre ${this.formatOpName(ops[0])} y ${toHex(srcVal, bits === 8 ? 2 : 4)}`;
          break;
        }

        case 'XOR': {
          if (ops.length !== 2) throw new Error('XOR requiere 2 operandos');
          const bits = this.determineBitWidth(ops[0], ops[1]);
          const destVal = this.evaluateOperand(ops[0], bits);
          const srcVal = this.evaluateOperand(ops[1], bits);
          const res = ALU.xor(destVal, srcVal, bits, this.flags);
          this.writeDestination(ops[0], res.value, bits, memoryChanges);
          explanation = `Operación lógica XOR (OR exclusivo) entre ${this.formatOpName(ops[0])} y ${toHex(srcVal, bits === 8 ? 2 : 4)}`;
          break;
        }

        case 'NOT': {
          if (ops.length !== 1) throw new Error('NOT requiere 1 operando');
          const bits = this.determineBitWidth(ops[0]);
          const val = this.evaluateOperand(ops[0], bits);
          const res = ALU.not(val, bits);
          this.writeDestination(ops[0], res.value, bits, memoryChanges);
          explanation = `Invierte los bits de ${this.formatOpName(ops[0])} (NOT lógico, banderas sin cambios)`;
          break;
        }

        case 'TEST': {
          if (ops.length !== 2) throw new Error('TEST requiere 2 operandos');
          const bits = this.determineBitWidth(ops[0], ops[1]);
          const destVal = this.evaluateOperand(ops[0], bits);
          const srcVal = this.evaluateOperand(ops[1], bits);
          ALU.test(destVal, srcVal, bits, this.flags);
          explanation = `Comprueba bits con AND lógico entre ${this.formatOpName(ops[0])} y ${toHex(srcVal, bits === 8 ? 2 : 4)} actualizando FLAGS`;
          break;
        }

        // --- COMPARISON ---
        case 'CMP': {
          if (ops.length !== 2) throw new Error('CMP requiere 2 operandos');
          const bits = this.determineBitWidth(ops[0], ops[1]);
          const destVal = this.evaluateOperand(ops[0], bits);
          const srcVal = this.evaluateOperand(ops[1], bits);
          ALU.cmp(destVal, srcVal, bits, this.flags);
          explanation = `Compara ${this.formatOpName(ops[0])} (${toHex(destVal, bits === 8 ? 2 : 4)}) con ${toHex(srcVal, bits === 8 ? 2 : 4)} actualizando FLAGS`;
          break;
        }

        // --- SHIFTS & ROTATIONS ---
        case 'SHL':
        case 'SAL': {
          if (ops.length < 1 || ops.length > 2) throw new Error('SHL requiere 1 o 2 operandos');
          const bits = this.determineBitWidth(ops[0]);
          const count = ops.length === 2 ? this.evaluateOperand(ops[1], 8) : 1;
          const val = this.evaluateOperand(ops[0], bits);
          const res = ALU.shl(val, count, bits, this.flags);
          this.writeDestination(ops[0], res.value, bits, memoryChanges);
          explanation = `Desplaza a la izquierda ${ops[0].value} por ${count} bits`;
          break;
        }

        case 'SHR': {
          if (ops.length < 1 || ops.length > 2) throw new Error('SHR requiere 1 o 2 operandos');
          const bits = this.determineBitWidth(ops[0]);
          const count = ops.length === 2 ? this.evaluateOperand(ops[1], 8) : 1;
          const val = this.evaluateOperand(ops[0], bits);
          const res = ALU.shr(val, count, bits, this.flags);
          this.writeDestination(ops[0], res.value, bits, memoryChanges);
          explanation = `Desplaza a la derecha (lógico) ${ops[0].value} por ${count} bits`;
          break;
        }

        case 'SAR': {
          if (ops.length < 1 || ops.length > 2) throw new Error('SAR requiere 1 o 2 operandos');
          const bits = this.determineBitWidth(ops[0]);
          const count = ops.length === 2 ? this.evaluateOperand(ops[1], 8) : 1;
          const val = this.evaluateOperand(ops[0], bits);
          const res = ALU.sar(val, count, bits, this.flags);
          this.writeDestination(ops[0], res.value, bits, memoryChanges);
          explanation = `Desplaza a la derecha con signo (aritmético) ${ops[0].value} por ${count} bits`;
          break;
        }

        case 'ROL': {
          if (ops.length < 1 || ops.length > 2) throw new Error('ROL requiere 1 o 2 operandos');
          const bits = this.determineBitWidth(ops[0]);
          const count = ops.length === 2 ? this.evaluateOperand(ops[1], 8) : 1;
          const val = this.evaluateOperand(ops[0], bits);
          const res = ALU.rol(val, count, bits, this.flags);
          this.writeDestination(ops[0], res.value, bits, memoryChanges);
          explanation = `Rota a la izquierda ${ops[0].value} por ${count} bits`;
          break;
        }

        case 'ROR': {
          if (ops.length < 1 || ops.length > 2) throw new Error('ROR requiere 1 o 2 operandos');
          const bits = this.determineBitWidth(ops[0]);
          const count = ops.length === 2 ? this.evaluateOperand(ops[1], 8) : 1;
          const val = this.evaluateOperand(ops[0], bits);
          const res = ALU.ror(val, count, bits, this.flags);
          this.writeDestination(ops[0], res.value, bits, memoryChanges);
          explanation = `Rota a la derecha ${this.formatOpName(ops[0])} por ${count} bits`;
          break;
        }

        case 'RCL': {
          if (ops.length < 1 || ops.length > 2) throw new Error('RCL requiere 1 o 2 operandos');
          const bits = this.determineBitWidth(ops[0]);
          const count = ops.length === 2 ? this.evaluateOperand(ops[1], 8) : 1;
          const val = this.evaluateOperand(ops[0], bits);
          const res = ALU.rcl(val, count, bits, this.flags);
          this.writeDestination(ops[0], res.value, bits, memoryChanges);
          explanation = `Rota a la izquierda a través del acarreo (CF) ${this.formatOpName(ops[0])} por ${count} bits`;
          break;
        }

        case 'RCR': {
          if (ops.length < 1 || ops.length > 2) throw new Error('RCR requiere 1 o 2 operandos');
          const bits = this.determineBitWidth(ops[0]);
          const count = ops.length === 2 ? this.evaluateOperand(ops[1], 8) : 1;
          const val = this.evaluateOperand(ops[0], bits);
          const res = ALU.rcr(val, count, bits, this.flags);
          this.writeDestination(ops[0], res.value, bits, memoryChanges);
          explanation = `Rota a la derecha a través del acarreo (CF) ${this.formatOpName(ops[0])} por ${count} bits`;
          break;
        }

        // --- STACK & PROCEDURES ---
        case 'PUSH': {
          if (ops.length !== 1) throw new Error('PUSH requiere 1 operando');
          const val = this.evaluateOperand(ops[0], 16);
          this.push(val, memoryChanges);
          explanation = `Apila ${toHex(val, 4)} en la pila (SS:SP = ${toHex(this.registers.get('SS'), 4)}:${toHex(this.registers.get('SP'), 4)})`;
          break;
        }

        case 'POP': {
          if (ops.length !== 1) throw new Error('POP requiere 1 operando destino');
          const val = this.pop();
          this.writeDestination(ops[0], val, 16, memoryChanges);
          explanation = `Desapila ${toHex(val, 4)} de la pila hacia ${this.formatOpName(ops[0])}`;
          break;
        }

        case 'CALL': {
          if (ops.length !== 1) throw new Error('CALL requiere 1 operando etiqueta');
          const targetLabel = (ops[0].value as string).toUpperCase();
          if (!this.labels.has(targetLabel)) throw new Error(`Etiqueta de destino no encontrada en CALL: ${ops[0].value}`);
          // Push return address (next IP) onto stack
          const returnIP = nextIP;
          this.push(returnIP, memoryChanges);
          this.callDepth++;
          jumpTargetIndex = this.labels.get(targetLabel)!;
          nextIP = this.instructions[jumpTargetIndex].byteOffset;
          explanation = `Llamada a procedimiento en ${targetLabel} (guarda retorno ${toHex(returnIP, 4)} en la pila)`;
          break;
        }

        case 'RET': {
          const retIP = this.pop();
          nextIP = retIP;
          if (this.callDepth > 0) {
            this.callDepth--;
            if (this.instructionIndexByOffset.has(retIP)) {
              jumpTargetIndex = this.instructionIndexByOffset.get(retIP)!;
            } else {
              jumpTargetIndex = this.instructions.length;
            }
            explanation = `Retorno de procedimiento: recupera IP = ${toHex(retIP, 4)} desde la pila`;
          } else {
            // Top-level RET (standard .COM / emu8086 program termination)
            jumpTargetIndex = this.instructions.length;
            this.status = 'halted';
            explanation = `Retorno al sistema (fin de programa .COM): desapila IP = ${toHex(retIP, 4)} y detiene la ejecución`;
          }
          break;
        }

        // --- JUMPS & LOOPS ---
        case 'JMP': {
          if (ops.length !== 1) throw new Error('JMP requiere 1 destino');
          const lbl = (ops[0].value as string).toUpperCase();
          if (!this.labels.has(lbl)) throw new Error(`Etiqueta no encontrada: ${ops[0].value}`);
          jumpTargetIndex = this.labels.get(lbl)!;
          nextIP = this.instructions[jumpTargetIndex].byteOffset;
          explanation = `Salto incondicional a etiqueta ${ops[0].value}`;
          break;
        }

        case 'JE':
        case 'JZ': {
          const take = this.flags.get('ZF');
          const lbl = (ops[0].value as string).toUpperCase();
          if (take) {
            if (!this.labels.has(lbl)) throw new Error(`Etiqueta no encontrada: ${ops[0].value}`);
            jumpTargetIndex = this.labels.get(lbl)!;
            nextIP = this.instructions[jumpTargetIndex].byteOffset;
            explanation = `Salto tomado a ${ops[0].value} (ZF=1: valores iguales o resultado cero)`;
          } else {
            explanation = `Salto no tomado a ${ops[0].value} (ZF=0)`;
          }
          break;
        }

        case 'JNE':
        case 'JNZ': {
          const take = !this.flags.get('ZF');
          const lbl = (ops[0].value as string).toUpperCase();
          if (take) {
            if (!this.labels.has(lbl)) throw new Error(`Etiqueta no encontrada: ${ops[0].value}`);
            jumpTargetIndex = this.labels.get(lbl)!;
            nextIP = this.instructions[jumpTargetIndex].byteOffset;
            explanation = `Salto tomado a ${ops[0].value} (ZF=0: no cero / no iguales)`;
          } else {
            explanation = `Salto no tomado a ${ops[0].value} (ZF=1)`;
          }
          break;
        }

        case 'JC':
        case 'JB': {
          const take = this.flags.get('CF');
          const lbl = (ops[0].value as string).toUpperCase();
          if (take) {
            if (!this.labels.has(lbl)) throw new Error(`Etiqueta no encontrada: ${ops[0].value}`);
            jumpTargetIndex = this.labels.get(lbl)!;
            nextIP = this.instructions[jumpTargetIndex].byteOffset;
            explanation = `Salto tomado a ${ops[0].value} (CF=1: acarreo / menor sin signo)`;
          } else {
            explanation = `Salto no tomado a ${ops[0].value} (CF=0)`;
          }
          break;
        }

        case 'JNC':
        case 'JAE': {
          const take = !this.flags.get('CF');
          const lbl = (ops[0].value as string).toUpperCase();
          if (take) {
            if (!this.labels.has(lbl)) throw new Error(`Etiqueta no encontrada: ${ops[0].value}`);
            jumpTargetIndex = this.labels.get(lbl)!;
            nextIP = this.instructions[jumpTargetIndex].byteOffset;
            explanation = `Salto tomado a ${ops[0].value} (CF=0: sin acarreo / mayor o igual sin signo)`;
          } else {
            explanation = `Salto no tomado a ${ops[0].value} (CF=1)`;
          }
          break;
        }

        case 'JA': {
          const take = !this.flags.get('CF') && !this.flags.get('ZF');
          const lbl = (ops[0].value as string).toUpperCase();
          if (take) {
            if (!this.labels.has(lbl)) throw new Error(`Etiqueta no encontrada: ${ops[0].value}`);
            jumpTargetIndex = this.labels.get(lbl)!;
            nextIP = this.instructions[jumpTargetIndex].byteOffset;
            explanation = `Salto tomado a ${ops[0].value} (Mayor sin signo: CF=0 y ZF=0)`;
          } else {
            explanation = `Salto no tomado a ${ops[0].value}`;
          }
          break;
        }

        case 'JBE': {
          const take = this.flags.get('CF') || this.flags.get('ZF');
          const lbl = (ops[0].value as string).toUpperCase();
          if (take) {
            if (!this.labels.has(lbl)) throw new Error(`Etiqueta no encontrada: ${ops[0].value}`);
            jumpTargetIndex = this.labels.get(lbl)!;
            nextIP = this.instructions[jumpTargetIndex].byteOffset;
            explanation = `Salto tomado a ${ops[0].value} (Menor o igual sin signo: CF=1 o ZF=1)`;
          } else {
            explanation = `Salto no tomado a ${ops[0].value}`;
          }
          break;
        }

        case 'JG': {
          const take = !this.flags.get('ZF') && (this.flags.get('SF') === this.flags.get('OF'));
          const lbl = (ops[0].value as string).toUpperCase();
          if (take) {
            if (!this.labels.has(lbl)) throw new Error(`Etiqueta no encontrada: ${ops[0].value}`);
            jumpTargetIndex = this.labels.get(lbl)!;
            nextIP = this.instructions[jumpTargetIndex].byteOffset;
            explanation = `Salto tomado a ${ops[0].value} (Mayor con signo: ZF=0 y SF==OF)`;
          } else {
            explanation = `Salto no tomado a ${ops[0].value}`;
          }
          break;
        }

        case 'JL': {
          const take = this.flags.get('SF') !== this.flags.get('OF');
          const lbl = (ops[0].value as string).toUpperCase();
          if (take) {
            if (!this.labels.has(lbl)) throw new Error(`Etiqueta no encontrada: ${ops[0].value}`);
            jumpTargetIndex = this.labels.get(lbl)!;
            nextIP = this.instructions[jumpTargetIndex].byteOffset;
            explanation = `Salto tomado a ${ops[0].value} (Menor con signo: SF!=OF)`;
          } else {
            explanation = `Salto no tomado a ${ops[0].value}`;
          }
          break;
        }

        case 'JGE': {
          const take = this.flags.get('SF') === this.flags.get('OF');
          const lbl = (ops[0].value as string).toUpperCase();
          if (take) {
            if (!this.labels.has(lbl)) throw new Error(`Etiqueta no encontrada: ${ops[0].value}`);
            jumpTargetIndex = this.labels.get(lbl)!;
            nextIP = this.instructions[jumpTargetIndex].byteOffset;
            explanation = `Salto tomado a ${ops[0].value} (Mayor o igual con signo: SF==OF)`;
          } else {
            explanation = `Salto no tomado a ${ops[0].value}`;
          }
          break;
        }

        case 'JLE': {
          const take = this.flags.get('ZF') || (this.flags.get('SF') !== this.flags.get('OF'));
          const lbl = (ops[0].value as string).toUpperCase();
          if (take) {
            if (!this.labels.has(lbl)) throw new Error(`Etiqueta no encontrada: ${ops[0].value}`);
            jumpTargetIndex = this.labels.get(lbl)!;
            nextIP = this.instructions[jumpTargetIndex].byteOffset;
            explanation = `Salto tomado a ${ops[0].value} (Menor o igual con signo)`;
          } else {
            explanation = `Salto no tomado a ${ops[0].value}`;
          }
          break;
        }

        case 'LOOP': {
          const cx = (this.registers.get('CX') - 1) & 0xFFFF;
          this.registers.set('CX', cx);
          const lbl = (ops[0].value as string).toUpperCase();
          if (cx !== 0) {
            if (!this.labels.has(lbl)) throw new Error(`Etiqueta de bucle no encontrada: ${ops[0].value}`);
            jumpTargetIndex = this.labels.get(lbl)!;
            nextIP = this.instructions[jumpTargetIndex].byteOffset;
            explanation = `Bucle LOOP: decrementa CX a ${toHex(cx, 4)}, salta a ${ops[0].value}`;
          } else {
            explanation = `Bucle LOOP finalizado: CX llegó a 0`;
          }
          break;
        }

        case 'LOOPE':
        case 'LOOPZ': {
          const cx = (this.registers.get('CX') - 1) & 0xFFFF;
          this.registers.set('CX', cx);
          const lbl = (ops[0].value as string).toUpperCase();
          if (cx !== 0 && this.flags.get('ZF')) {
            if (!this.labels.has(lbl)) throw new Error(`Etiqueta no encontrada: ${ops[0].value}`);
            jumpTargetIndex = this.labels.get(lbl)!;
            nextIP = this.instructions[jumpTargetIndex].byteOffset;
            explanation = `Bucle LOOPE: decrementa CX a ${toHex(cx, 4)} y ZF=1, continúa bucle en ${ops[0].value}`;
          } else {
            explanation = `Bucle LOOPE terminado (CX=${cx}, ZF=${this.flags.get('ZF') ? 1 : 0})`;
          }
          break;
        }

        case 'LOOPNE':
        case 'LOOPNZ': {
          const cx = (this.registers.get('CX') - 1) & 0xFFFF;
          this.registers.set('CX', cx);
          const lbl = (ops[0].value as string).toUpperCase();
          if (cx !== 0 && !this.flags.get('ZF')) {
            if (!this.labels.has(lbl)) throw new Error(`Etiqueta no encontrada: ${ops[0].value}`);
            jumpTargetIndex = this.labels.get(lbl)!;
            nextIP = this.instructions[jumpTargetIndex].byteOffset;
            explanation = `Bucle LOOPNE: decrementa CX a ${toHex(cx, 4)} y ZF=0, continúa bucle en ${ops[0].value}`;
          } else {
            explanation = `Bucle LOOPNE terminado (CX=${cx}, ZF=${this.flags.get('ZF') ? 1 : 0})`;
          }
          break;
        }

        // --- PORT I/O (Intel 8086: does NOT modify FLAGS) ---
        case 'IN': {
          if (ops.length !== 2) throw new Error('IN requiere 2 operandos (AL/AX, puerto/DX)');
          const dstReg = ops[0].value as RegisterName;
          if (dstReg !== 'AL' && dstReg !== 'AX') {
            throw new Error(`El destino de IN debe ser AL o AX, no ${dstReg}`);
          }
          const is16 = dstReg === 'AX';
          let port: number;
          if (ops[1].type === 'register' && ops[1].value === 'DX') {
            port = this.registers.get('DX') & 0xFFFF;
          } else if (ops[1].type === 'immediate') {
            port = Number(ops[1].value) & 0xFF;
          } else {
            throw new Error('El segundo operando de IN debe ser un puerto inmediato (00h..FFh) o DX');
          }
          const meta = { stepNumber: this.stepCount + 1, instructionText: inst.rawText };
          const res = is16 ? this.ioBus.read16(port, meta) : this.ioBus.read8(port, meta);
          this.registers.set(dstReg, res.value);
          portEvent = res.event;
          explanation = `IN ${dstReg}, ${toHex(port, 2)} → ${toHex(res.value, is16 ? 4 : 2)} (${res.event.description})`;
          break;
        }

        case 'OUT': {
          if (ops.length !== 2) throw new Error('OUT requiere 2 operandos (puerto/DX, AL/AX)');
          const srcReg = ops[1].value as RegisterName;
          if (srcReg !== 'AL' && srcReg !== 'AX') {
            throw new Error(`El origen de OUT debe ser AL o AX, no ${srcReg}`);
          }
          const is16 = srcReg === 'AX';
          let port: number;
          if (ops[0].type === 'register' && ops[0].value === 'DX') {
            port = this.registers.get('DX') & 0xFFFF;
          } else if (ops[0].type === 'immediate') {
            port = Number(ops[0].value) & 0xFF;
          } else {
            throw new Error('El primer operando de OUT debe ser un puerto inmediato (00h..FFh) o DX');
          }
          const val = this.registers.get(srcReg);
          const meta = { stepNumber: this.stepCount + 1, instructionText: inst.rawText };
          const ev = is16 ? this.ioBus.write16(port, val, meta) : this.ioBus.write8(port, val, meta);
          portEvent = ev;
          explanation = `OUT ${toHex(port, 2)}, ${srcReg} (${toHex(val, is16 ? 4 : 2)}) → ${ev.description}`;
          break;
        }

        // --- CONTROL ---
        case 'NOP': {
          explanation = 'Sin operación (NOP)';
          break;
        }

        case 'HLT': {
          this.status = 'halted';
          explanation = 'Detención del procesador (HLT)';
          break;
        }

        case 'INT': {
          if (ops.length !== 1) throw new Error('INT requiere 1 operando (número de interrupción)');
          const vector = this.evaluateOperand(ops[0], 8);
          if (vector === 0x20) {
            this.status = 'halted';
            explanation = 'Interrupción DOS INT 20H: finaliza programa .COM';
          } else if (vector === 0x21) {
            const ah = this.registers.get('AH');
            if (ah === 0x01) {
              // Blocking ASCII character input with echo
              if (this.inputQueue.length === 0) {
                this.waitingForInput = true;
                blockedForInput = true;
                explanation = 'INT 21H (AH=01H): esperando carácter ASCII desde la Consola ASCII...';
              } else {
                const code = this.inputQueue.shift()! & 0xFF;
                this.waitingForInput = false;
                this.registers.set('AL', code);
                const ch = code === 13 ? '\n' : String.fromCharCode(code);
                this.screenOutput = (this.screenOutput + ch).slice(-8000);
                explanation = `INT 21H (AH=01H): lee carácter ASCII '${code >= 32 && code <= 126 ? ch : toHex(code, 2)}' en AL=${toHex(code, 2)} con eco`;
              }
            } else if (ah === 0x02) {
              const dl = this.registers.get('DL') & 0xFF;
              const ch = dl === 13 ? '' : String.fromCharCode(dl);
              this.screenOutput = (this.screenOutput + ch).slice(-8000);
              this.registers.set('AL', dl);
              explanation = `INT 21H (AH=02H): imprime carácter '${dl >= 32 && dl <= 126 ? ch : toHex(dl, 2)}' en la consola ASCII`;
            } else if (ah === 0x06) {
              // Direct console I/O (non-blocking when DL = 0FFH)
              const dl = this.registers.get('DL') & 0xFF;
              if (dl === 0xFF) {
                if (this.inputQueue.length > 0) {
                  const code = this.inputQueue.shift()! & 0xFF;
                  this.registers.set('AL', code);
                  this.flags.set('ZF', false);
                  explanation = `INT 21H (AH=06H no bloqueante): carácter disponible '${code >= 32 && code <= 126 ? String.fromCharCode(code) : toHex(code, 2)}' → AL=${toHex(code, 2)}, ZF=0`;
                } else {
                  this.registers.set('AL', 0);
                  this.flags.set('ZF', true);
                  explanation = 'INT 21H (AH=06H no bloqueante): sin tecla pendiente (ZF=1)';
                }
              } else {
                const ch = dl === 13 ? '' : String.fromCharCode(dl);
                this.screenOutput = (this.screenOutput + ch).slice(-8000);
                this.registers.set('AL', dl);
                explanation = `INT 21H (AH=06H): imprime carácter directo '${dl >= 32 && dl <= 126 ? ch : toHex(dl, 2)}'`;
              }
            } else if (ah === 0x09) {
              const ds = this.registers.get('DS');
              let dx = this.registers.get('DX');
              let printed = '';
              for (let guard = 0; guard < 512; guard++) {
                const byte = this.memory.readByteSeg(ds, dx);
                if (byte === 0x24 || byte === 0x00) break; // '$' or NUL terminator
                if (byte !== 13) printed += String.fromCharCode(byte);
                dx = (dx + 1) & 0xFFFF;
              }
              this.screenOutput = (this.screenOutput + printed).slice(-8000);
              explanation = `INT 21H (AH=09H): imprime cadena "${printed.replace(/\n/g, '\\n')}" desde DS:DX en la consola`;
            } else if (ah === 0x0B) {
              // Non-blocking stdin status check
              const ready = this.inputQueue.length > 0 ? 0xFF : 0x00;
              this.registers.set('AL', ready);
              explanation = `INT 21H (AH=0BH): estado del teclado = ${ready === 0xFF ? 'FFh (tecla lista)' : '00h (vacío)'}`;
            } else if (ah === 0x4C) {
              this.status = 'halted';
              explanation = `INT 21H (AH=4CH): termina ejecución con código de salida ${toHex(this.registers.get('AL'), 2)}`;
            } else {
              explanation = `INT 21H (función AH=${toHex(ah, 2)} simulada sin salida adicional)`;
            }
          } else if (vector === 0x16) {
            // BIOS Keyboard services (AH=00h blocking read, AH=01h non-blocking check)
            const ah = this.registers.get('AH');
            if (ah === 0x00) {
              if (this.inputQueue.length === 0) {
                this.waitingForInput = true;
                blockedForInput = true;
                explanation = 'INT 16H (AH=00H BIOS): esperando tecla desde la Consola ASCII...';
              } else {
                const code = this.inputQueue.shift()! & 0xFF;
                this.waitingForInput = false;
                this.registers.set('AL', code);
                this.registers.set('AH', 0x00);
                explanation = `INT 16H (AH=00H BIOS): tecla leída AL=${toHex(code, 2)}`;
              }
            } else if (ah === 0x01) {
              if (this.inputQueue.length > 0) {
                const code = this.inputQueue[0] & 0xFF;
                this.registers.set('AL', code);
                this.flags.set('ZF', false);
                explanation = `INT 16H (AH=01H BIOS no bloqueante): tecla en búfer AL=${toHex(code, 2)}, ZF=0`;
              } else {
                this.flags.set('ZF', true);
                explanation = 'INT 16H (AH=01H BIOS no bloqueante): búfer vacío (ZF=1)';
              }
            } else {
              explanation = `INT 16H (servicio de teclado BIOS AH=${toHex(ah, 2)})`;
            }
          } else if (vector === 0x10) {
            const ah = this.registers.get('AH');
            if (ah === 0x0E) {
              const al = this.registers.get('AL') & 0xFF;
              const ch = al === 13 ? '' : String.fromCharCode(al);
              this.screenOutput = (this.screenOutput + ch).slice(-8000);
              explanation = `INT 10H (AH=0EH BIOS teletype): imprime carácter '${al >= 32 && al <= 126 ? ch : toHex(al, 2)}' en pantalla`;
            } else {
              explanation = `INT 10H (servicio de video BIOS AH=${toHex(ah, 2)})`;
            }
          } else {
            explanation = `Interrupción de software INT ${toHex(vector, 2)}`;
          }
          break;
        }

        case 'CLC': {
          this.flags.set('CF', false);
          explanation = 'Limpia bandera de acarreo (CF = 0)';
          break;
        }

        case 'STC': {
          this.flags.set('CF', true);
          explanation = 'Establece bandera de acarreo (CF = 1)';
          break;
        }

        case 'CLI': {
          this.flags.set('IF', false);
          explanation = 'Deshabilita interrupciones enmascarables (IF = 0)';
          break;
        }

        case 'STI': {
          this.flags.set('IF', true);
          explanation = 'Habilita interrupciones (IF = 1)';
          break;
        }

        case 'CLD': {
          this.flags.set('DF', false);
          explanation = 'Dirección ascendente para instrucciones de cadena (DF = 0)';
          break;
        }

        case 'STD': {
          this.flags.set('DF', true);
          explanation = 'Dirección descendente para instrucciones de cadena (DF = 1)';
          break;
        }

        default:
          throw new Error(`Instrucción 8086 no soportada o desconocida: ${op}`);
      }

      if (blockedForInput) {
        // Keep IP on INT 21h/16h so it completes cleanly once a key arrives in inputQueue
        return null;
      }

      // Compute register deltas
      const finalRegSnapshot = this.registers.getRawValues();
      const affectedRegisters: RegisterDelta[] = [];
      for (const key of Object.keys(finalRegSnapshot) as (keyof typeof finalRegSnapshot)[]) {
        if (finalRegSnapshot[key] !== initialRegSnapshot[key]) {
          affectedRegisters.push({
            register: key as RegisterName,
            oldValue: initialRegSnapshot[key],
            newValue: finalRegSnapshot[key],
          });
        }
      }

      // Compute flags deltas
      const finalFlagsSnapshot = this.flags.getState();
      const affectedFlags: FlagDelta[] = [];
      for (const f of Object.keys(finalFlagsSnapshot) as (keyof typeof finalFlagsSnapshot)[]) {
        if (finalFlagsSnapshot[f] !== initialFlagsSnapshot[f]) {
          affectedFlags.push({
            flag: f,
            oldValue: initialFlagsSnapshot[f],
            newValue: finalFlagsSnapshot[f],
          });
        }
      }

      // Advance instruction pointer (IP) and instruction index
      this.registers.set('IP', nextIP);

      if (jumpTargetIndex !== null) {
        this.currentInstructionIndex = jumpTargetIndex;
      } else {
        this.currentInstructionIndex++;
      }

      if (this.currentInstructionIndex >= this.instructions.length && this.status !== 'error') {
        this.status = 'halted';
      }

      this.stepCount++;

      const stepRecord: HistoryStep = {
        stepNumber: this.stepCount,
        line: inst.line,
        ip: inst.byteOffset,
        instructionText: inst.rawText,
        opcode: inst.opcode,
        explanation,
        affectedRegisters,
        affectedFlags,
        memoryChanges,
        portEvent,
        snapshot: {
          registers: initialRegSnapshot,
          flags: initialFlagsSnapshot,
          memoryDiff: memoryChanges.map(m => ({ address: m.address, oldValue: m.oldValue, newValue: m.newValue })),
          ip: inst.byteOffset,
          inputQueue: prevInputQueue,
          ioBusSnapshot: prevIoBusSnapshot,
        },
      };

      this.history.push(stepRecord);
      this.screenHistory.push(prevScreenOutput);
      if (this.history.length > this.maxHistorySize) {
        this.history.shift();
        this.screenHistory.shift();
      }
      return stepRecord;
    } catch (err: unknown) {
      this.status = 'error';
      const msg = err instanceof Error ? err.message : String(err);
      this.errorMessage = `Error en línea ${inst.line}: ${msg}`;
      return null;
    }
  }

  /**
   * Step Backward (Undo): Reverts exactly one step (including I/O port bus & virtual device state)
   */
  public stepBackward(): boolean {
    if (this.history.length === 0) return false;

    const lastStep = this.history.pop()!;
    this.screenOutput = this.screenHistory.pop() ?? '';
    this.waitingForInput = false;
    if (lastStep.snapshot.inputQueue) {
      this.inputQueue = [...lastStep.snapshot.inputQueue];
    }
    if (lastStep.snapshot.ioBusSnapshot) {
      this.ioBus.restoreSnapshot(lastStep.snapshot.ioBusSnapshot);
    }

    this.stepCount = Math.max(0, this.stepCount - 1);
    this.callDepth = this.history.reduce((depth, s) => {
      if (s.opcode === 'CALL') return depth + 1;
      if (s.opcode === 'RET') return Math.max(0, depth - 1);
      return depth;
    }, 0);

    // Restore registers
    this.registers.setRawValues(lastStep.snapshot.registers as any);

    // Restore flags
    this.flags.setState(lastStep.snapshot.flags as any);

    // Revert memory changes in reverse
    for (const change of lastStep.snapshot.memoryDiff) {
      this.memory.writeByte(change.address, change.oldValue);
    }
    this.memory.clearRecentlyModified();

    // Restore execution position
    if (this.instructionIndexByOffset.has(lastStep.snapshot.ip)) {
      this.currentInstructionIndex = this.instructionIndexByOffset.get(lastStep.snapshot.ip)!;
    } else {
      // Find by line or index
      const foundIdx = this.instructions.findIndex(i => i.line === lastStep.line);
      this.currentInstructionIndex = foundIdx !== -1 ? foundIdx : 0;
    }

    this.registers.set('IP', lastStep.snapshot.ip);
    this.status = 'ready';
    this.errorMessage = undefined;

    return true;
  }

  public editMemoryByte(physicalAddress: number, value: number): MemoryChange {
    return this.memory.editByte(physicalAddress, value);
  }

  public getSnapshot(): CPUStateSnapshot {
    const curInst = this.getCurrentInstruction();
    const lastExecuted = this.history.length > 0 ? this.history[this.history.length - 1] : null;
    return {
      registers: this.registers.getRawValues(),
      flags: this.flags.getState(),
      ip: this.registers.get('IP'),
      executedLine: lastExecuted ? lastExecuted.line : null,
      currentLine: lastExecuted ? lastExecuted.line : (curInst ? curInst.line : null),
      nextLine: curInst && this.status !== 'halted' ? curInst.line : null,
      executedInstructionText: lastExecuted ? lastExecuted.instructionText : undefined,
      nextInstructionText: curInst && this.status !== 'halted' ? curInst.rawText : undefined,
      status: this.status,
      waitingForInput: this.waitingForInput,
      stepCount: this.stepCount,
      errorMessage: this.errorMessage,
      memoryVersion: this.memory.getVersion(),
    };
  }
}
