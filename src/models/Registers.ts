/**
 * 8086 Studio - Intel 8086 Simulator
 * Model: Registers representation and 16-bit / 8-bit synchronization
 */

export type General16BitReg = 'AX' | 'BX' | 'CX' | 'DX';
export type High8BitReg = 'AH' | 'BH' | 'CH' | 'DH';
export type Low8BitReg = 'AL' | 'BL' | 'CL' | 'DL';
export type General8BitReg = High8BitReg | Low8BitReg;
export type SegmentReg = 'CS' | 'DS' | 'SS' | 'ES';
export type PointerIndexReg = 'SP' | 'BP' | 'SI' | 'DI' | 'IP';

export type RegisterName = General16BitReg | General8BitReg | SegmentReg | PointerIndexReg;

export interface RegisterMetadata {
  name: RegisterName;
  bits: 8 | 16;
  category: 'general' | 'segment' | 'pointer' | 'index' | 'instruction';
  description: string;
}

export const REGISTER_METADATA: Record<RegisterName, RegisterMetadata> = {
  // General 16-bit
  AX: { name: 'AX', bits: 16, category: 'general', description: 'Acumulador (operaciones aritméticas, E/S, multiplicación/división)' },
  BX: { name: 'BX', bits: 16, category: 'general', description: 'Base (puntero base para direccionamiento de memoria)' },
  CX: { name: 'CX', bits: 16, category: 'general', description: 'Contador (bucles LOOP, desplazamientos de bits, cadenas)' },
  DX: { name: 'DX', bits: 16, category: 'general', description: 'Datos (parte alta en mul/div de 32 bits, puertos de E/S)' },
  // General 8-bit
  AH: { name: 'AH', bits: 8, category: 'general', description: 'Byte alto de AX (bits 15-8)' },
  AL: { name: 'AL', bits: 8, category: 'general', description: 'Byte bajo de AX (bits 7-0)' },
  BH: { name: 'BH', bits: 8, category: 'general', description: 'Byte alto de BX (bits 15-8)' },
  BL: { name: 'BL', bits: 8, category: 'general', description: 'Byte bajo de BX (bits 7-0)' },
  CH: { name: 'CH', bits: 8, category: 'general', description: 'Byte alto de CX (bits 15-8)' },
  CL: { name: 'CL', bits: 8, category: 'general', description: 'Byte bajo de CX (bits 7-0)' },
  DH: { name: 'DH', bits: 8, category: 'general', description: 'Byte alto de DX (bits 15-8)' },
  DL: { name: 'DL', bits: 8, category: 'general', description: 'Byte bajo de DX (bits 7-0)' },
  // Segment
  CS: { name: 'CS', bits: 16, category: 'segment', description: 'Code Segment (segmento de código actual)' },
  DS: { name: 'DS', bits: 16, category: 'segment', description: 'Data Segment (segmento predeterminado de datos)' },
  SS: { name: 'SS', bits: 16, category: 'segment', description: 'Stack Segment (segmento donde reside la pila)' },
  ES: { name: 'ES', bits: 16, category: 'segment', description: 'Extra Segment (segmento extra, usado como destino en cadenas)' },
  // Pointer & Index
  SP: { name: 'SP', bits: 16, category: 'pointer', description: 'Stack Pointer (puntero al tope de la pila)' },
  BP: { name: 'BP', bits: 16, category: 'pointer', description: 'Base Pointer (puntero base a marcos de pila)' },
  SI: { name: 'SI', bits: 16, category: 'index', description: 'Source Index (índice fuente para direccionamiento y cadenas)' },
  DI: { name: 'DI', bits: 16, category: 'index', description: 'Destination Index (índice destino para direccionamiento y cadenas)' },
  IP: { name: 'IP', bits: 16, category: 'instruction', description: 'Instruction Pointer (desplazamiento de la próxima instrucción)' },
};

export interface RawRegistersState {
  AX: number;
  BX: number;
  CX: number;
  DX: number;
  CS: number;
  DS: number;
  SS: number;
  ES: number;
  SP: number;
  BP: number;
  SI: number;
  DI: number;
  IP: number;
}

export const DEFAULT_REGISTERS_STATE: RawRegistersState = {
  AX: 0x0000,
  BX: 0x0000,
  CX: 0x0000,
  DX: 0x0000,
  CS: 0x0700,
  DS: 0x0710,
  SS: 0x0720,
  ES: 0x0730,
  SP: 0x0100, // Top of stack default
  BP: 0x0000,
  SI: 0x0000,
  DI: 0x0000,
  IP: 0x0000, // Offset in Code Segment
};

export class Registers {
  private values: RawRegistersState;
  private prevValues: RawRegistersState;
  private initialValues: RawRegistersState;
  private modifiedFlags: Set<RegisterName> = new Set();

  constructor(initial?: Partial<RawRegistersState>) {
    this.values = { ...DEFAULT_REGISTERS_STATE, ...initial };
    this.prevValues = { ...this.values };
    this.initialValues = { ...this.values };
  }

  public get(reg: RegisterName): number {
    const upper = reg.toUpperCase() as RegisterName;
    switch (upper) {
      case 'AX': return this.values.AX;
      case 'BX': return this.values.BX;
      case 'CX': return this.values.CX;
      case 'DX': return this.values.DX;
      case 'AH': return (this.values.AX >> 8) & 0xFF;
      case 'AL': return this.values.AX & 0xFF;
      case 'BH': return (this.values.BX >> 8) & 0xFF;
      case 'BL': return this.values.BX & 0xFF;
      case 'CH': return (this.values.CX >> 8) & 0xFF;
      case 'CL': return this.values.CX & 0xFF;
      case 'DH': return (this.values.DX >> 8) & 0xFF;
      case 'DL': return this.values.DX & 0xFF;
      case 'CS': return this.values.CS;
      case 'DS': return this.values.DS;
      case 'SS': return this.values.SS;
      case 'ES': return this.values.ES;
      case 'SP': return this.values.SP;
      case 'BP': return this.values.BP;
      case 'SI': return this.values.SI;
      case 'DI': return this.values.DI;
      case 'IP': return this.values.IP;
      default:
        throw new Error(`Registro desconocido: ${reg}`);
    }
  }

  public getPrevious(reg: RegisterName): number {
    const upper = reg.toUpperCase() as RegisterName;
    switch (upper) {
      case 'AX': return this.prevValues.AX;
      case 'BX': return this.prevValues.BX;
      case 'CX': return this.prevValues.CX;
      case 'DX': return this.prevValues.DX;
      case 'AH': return (this.prevValues.AX >> 8) & 0xFF;
      case 'AL': return this.prevValues.AX & 0xFF;
      case 'BH': return (this.prevValues.BX >> 8) & 0xFF;
      case 'BL': return this.prevValues.BX & 0xFF;
      case 'CH': return (this.prevValues.CX >> 8) & 0xFF;
      case 'CL': return this.prevValues.CX & 0xFF;
      case 'DH': return (this.prevValues.DX >> 8) & 0xFF;
      case 'DL': return this.prevValues.DX & 0xFF;
      case 'CS': return this.prevValues.CS;
      case 'DS': return this.prevValues.DS;
      case 'SS': return this.prevValues.SS;
      case 'ES': return this.prevValues.ES;
      case 'SP': return this.prevValues.SP;
      case 'BP': return this.prevValues.BP;
      case 'SI': return this.prevValues.SI;
      case 'DI': return this.prevValues.DI;
      case 'IP': return this.prevValues.IP;
      default:
        return 0;
    }
  }

  public getInitial(reg: RegisterName): number {
    const upper = reg.toUpperCase() as RegisterName;
    switch (upper) {
      case 'AX': return this.initialValues.AX;
      case 'BX': return this.initialValues.BX;
      case 'CX': return this.initialValues.CX;
      case 'DX': return this.initialValues.DX;
      case 'AH': return (this.initialValues.AX >> 8) & 0xFF;
      case 'AL': return this.initialValues.AX & 0xFF;
      case 'BH': return (this.initialValues.BX >> 8) & 0xFF;
      case 'BL': return this.initialValues.BX & 0xFF;
      case 'CH': return (this.initialValues.CX >> 8) & 0xFF;
      case 'CL': return this.initialValues.CX & 0xFF;
      case 'DH': return (this.initialValues.DX >> 8) & 0xFF;
      case 'DL': return this.initialValues.DX & 0xFF;
      case 'CS': return this.initialValues.CS;
      case 'DS': return this.initialValues.DS;
      case 'SS': return this.initialValues.SS;
      case 'ES': return this.initialValues.ES;
      case 'SP': return this.initialValues.SP;
      case 'BP': return this.initialValues.BP;
      case 'SI': return this.initialValues.SI;
      case 'DI': return this.initialValues.DI;
      case 'IP': return this.initialValues.IP;
      default:
        return 0;
    }
  }

  public set(reg: RegisterName, value: number): void {
    const upper = reg.toUpperCase() as RegisterName;
    const oldVal = this.get(upper);
    const maskedVal = (this.is8Bit(upper) ? value & 0xFF : value & 0xFFFF);

    if (oldVal !== maskedVal) {
      this.modifiedFlags.add(upper);
    }

    switch (upper) {
      case 'AX':
        this.values.AX = maskedVal;
        this.modifiedFlags.add('AH');
        this.modifiedFlags.add('AL');
        break;
      case 'BX':
        this.values.BX = maskedVal;
        this.modifiedFlags.add('BH');
        this.modifiedFlags.add('BL');
        break;
      case 'CX':
        this.values.CX = maskedVal;
        this.modifiedFlags.add('CH');
        this.modifiedFlags.add('CL');
        break;
      case 'DX':
        this.values.DX = maskedVal;
        this.modifiedFlags.add('DH');
        this.modifiedFlags.add('DL');
        break;
      case 'AH':
        this.values.AX = (this.values.AX & 0x00FF) | (maskedVal << 8);
        this.modifiedFlags.add('AX');
        break;
      case 'AL':
        this.values.AX = (this.values.AX & 0xFF00) | maskedVal;
        this.modifiedFlags.add('AX');
        break;
      case 'BH':
        this.values.BX = (this.values.BX & 0x00FF) | (maskedVal << 8);
        this.modifiedFlags.add('BX');
        break;
      case 'BL':
        this.values.BX = (this.values.BX & 0xFF00) | maskedVal;
        this.modifiedFlags.add('BX');
        break;
      case 'CH':
        this.values.CX = (this.values.CX & 0x00FF) | (maskedVal << 8);
        this.modifiedFlags.add('CX');
        break;
      case 'CL':
        this.values.CX = (this.values.CX & 0xFF00) | maskedVal;
        this.modifiedFlags.add('CX');
        break;
      case 'DH':
        this.values.DX = (this.values.DX & 0x00FF) | (maskedVal << 8);
        this.modifiedFlags.add('DX');
        break;
      case 'DL':
        this.values.DX = (this.values.DX & 0xFF00) | maskedVal;
        this.modifiedFlags.add('DX');
        break;
      case 'CS': this.values.CS = maskedVal; break;
      case 'DS': this.values.DS = maskedVal; break;
      case 'SS': this.values.SS = maskedVal; break;
      case 'ES': this.values.ES = maskedVal; break;
      case 'SP': this.values.SP = maskedVal; break;
      case 'BP': this.values.BP = maskedVal; break;
      case 'SI': this.values.SI = maskedVal; break;
      case 'DI': this.values.DI = maskedVal; break;
      case 'IP': this.values.IP = maskedVal; break;
      default:
        throw new Error(`Registro desconocido: ${reg}`);
    }
  }

  public is8Bit(reg: RegisterName): boolean {
    const upper = reg.toUpperCase();
    return ['AH', 'AL', 'BH', 'BL', 'CH', 'CL', 'DH', 'DL'].includes(upper);
  }

  public isModified(reg: RegisterName): boolean {
    return this.modifiedFlags.has(reg.toUpperCase() as RegisterName);
  }

  public clearModifiedFlags(): void {
    this.modifiedFlags.clear();
    this.prevValues = { ...this.values };
  }

  public snapshotPrevious(): void {
    this.prevValues = { ...this.values };
    this.modifiedFlags.clear();
  }

  public getRawValues(): RawRegistersState {
    return { ...this.values };
  }

  public setRawValues(values: RawRegistersState): void {
    this.values = { ...values };
  }

  public getModifiedSet(): Set<RegisterName> {
    return new Set(this.modifiedFlags);
  }

  public reset(keepInitial = false): void {
    if (!keepInitial) {
      this.values = { ...DEFAULT_REGISTERS_STATE };
      this.initialValues = { ...DEFAULT_REGISTERS_STATE };
    } else {
      this.values = { ...this.initialValues };
    }
    this.prevValues = { ...this.values };
    this.modifiedFlags.clear();
  }

  public clone(): Registers {
    const copy = new Registers(this.values);
    copy.prevValues = { ...this.prevValues };
    copy.initialValues = { ...this.initialValues };
    copy.modifiedFlags = new Set(this.modifiedFlags);
    return copy;
  }
}
