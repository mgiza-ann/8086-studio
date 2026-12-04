/**
 * 8086 Studio - Intel 8086 Simulator
 * Model: FLAGS Register representation
 *
 * Intel 8086 FLAGS Layout (16 bits):
 * Bit 15..12: Reservados (0 en inicialización educativa; sin prefijo F000H)
 * Bit 11: OF (Overflow Flag)
 * Bit 10: DF (Direction Flag)
 * Bit  9: IF (Interrupt Flag)
 * Bit  8: TF (Trap Flag)
 * Bit  7: SF (Sign Flag)
 * Bit  6: ZF (Zero Flag)
 * Bit  5: Reservado (0)
 * Bit  4: AF (Auxiliary Carry Flag)
 * Bit  3: Reservado (0)
 * Bit  2: PF (Parity Flag)
 * Bit  1: Reservado (siempre 1 en Intel 8086 -> estado inicial 0002H)
 * Bit  0: CF (Carry Flag)
 */

export interface FlagsState {
  CF: boolean; // Carry Flag (bit 0)
  PF: boolean; // Parity Flag (bit 2)
  AF: boolean; // Auxiliary Carry Flag (bit 4)
  ZF: boolean; // Zero Flag (bit 6)
  SF: boolean; // Sign Flag (bit 7)
  TF: boolean; // Trap Flag (bit 8)
  IF: boolean; // Interrupt Flag (bit 9)
  DF: boolean; // Direction Flag (bit 10)
  OF: boolean; // Overflow Flag (bit 11)
}

export type FlagName = keyof FlagsState;

export const FLAG_NAMES: FlagName[] = ['CF', 'PF', 'AF', 'ZF', 'SF', 'TF', 'IF', 'DF', 'OF'];

export interface FlagMetadata {
  name: string;
  shortLabel: string;
  description: string;
  whenSet: string;
  category: 'estado' | 'control';
  bit: number;
}

export const FLAG_DESCRIPTIONS: Record<FlagName, FlagMetadata> = {
  CF: {
    name: 'Carry Flag',
    shortLabel: 'Acarreo',
    description: 'Indica acarreo o préstamo fuera del bit más significativo (operaciones sin signo).',
    whenSet: '1 cuando una suma supera el límite o una resta requiere préstamo',
    category: 'estado',
    bit: 0,
  },
  PF: {
    name: 'Parity Flag',
    shortLabel: 'Paridad',
    description: 'Se activa si los 8 bits menos significativos del resultado tienen un número par de bits en 1.',
    whenSet: '1 si el byte inferior contiene cantidad par de unos',
    category: 'estado',
    bit: 2,
  },
  AF: {
    name: 'Auxiliary Carry',
    shortLabel: 'Auxiliar',
    description: 'Acarreo o préstamo entre el bit 3 y el bit 4 (nibble bajo a alto, usado en aritmética BCD).',
    whenSet: '1 si hay acarreo/préstamo entre bit 3 y bit 4',
    category: 'estado',
    bit: 4,
  },
  ZF: {
    name: 'Zero Flag',
    shortLabel: 'Cero',
    description: 'Se activa cuando el resultado de una operación aritmética o lógica es exactamente cero.',
    whenSet: '1 cuando el resultado es igual a 0',
    category: 'estado',
    bit: 6,
  },
  SF: {
    name: 'Sign Flag',
    shortLabel: 'Signo',
    description: 'Copia del bit más significativo del resultado (indica signo en complemento a dos).',
    whenSet: '1 si el resultado es negativo (MSB = 1)',
    category: 'estado',
    bit: 7,
  },
  TF: {
    name: 'Trap Flag',
    shortLabel: 'Trampa',
    description: 'Habilita el modo de depuración paso a paso generando interrupción tras cada instrucción.',
    whenSet: '1 para modo traza/paso a paso por hardware',
    category: 'control',
    bit: 8,
  },
  IF: {
    name: 'Interrupt Flag',
    shortLabel: 'Interrup.',
    description: 'Habilita (STI -> 1) o deshabilita (CLI -> 0) la atención de interrupciones enmascarables.',
    whenSet: '1 permite interrupciones externas (INTR)',
    category: 'control',
    bit: 9,
  },
  DF: {
    name: 'Direction Flag',
    shortLabel: 'Dirección',
    description: 'Controla el sentido de avance de SI/DI en instrucciones de cadenas (CLD -> 0, STD -> 1).',
    whenSet: '0 autoincremento, 1 autodecremento',
    category: 'control',
    bit: 10,
  },
  OF: {
    name: 'Overflow Flag',
    shortLabel: 'Desbord.',
    description: 'Indica desbordamiento aritmético con signo cuando el resultado excede el rango representable.',
    whenSet: '1 si el signo del resultado es incorrecto para operandos con signo',
    category: 'estado',
    bit: 11,
  },
};

export class Flags {
  private state: FlagsState;

  constructor(initialState?: Partial<FlagsState>) {
    this.state = {
      CF: false,
      PF: false,
      AF: false,
      ZF: false,
      SF: false,
      TF: false,
      IF: false, // Intel 8086 reset state: IF = 0, bit 1 reserved = 1 -> 0002H
      DF: false,
      OF: false,
      ...initialState,
    };
  }

  public get(flag: FlagName): boolean {
    return this.state[flag];
  }

  public set(flag: FlagName, value: boolean): void {
    this.state[flag] = value;
  }

  public getState(): FlagsState {
    return { ...this.state };
  }

  public setState(newState: FlagsState): void {
    this.state = { ...newState };
  }

  /**
   * Returns the 16-bit FLAGS register word.
   * Bit 1 is always reserved as 1 in the Intel 8086 (initial reset value = 0002H).
   */
  public toWord(): number {
    let word = 0x0002; // Bit 1 reserved = 1
    if (this.state.CF) word |= (1 << 0);
    if (this.state.PF) word |= (1 << 2);
    if (this.state.AF) word |= (1 << 4);
    if (this.state.ZF) word |= (1 << 6);
    if (this.state.SF) word |= (1 << 7);
    if (this.state.TF) word |= (1 << 8);
    if (this.state.IF) word |= (1 << 9);
    if (this.state.DF) word |= (1 << 10);
    if (this.state.OF) word |= (1 << 11);
    return word & 0xFFFF;
  }

  /**
   * Returns 16-bit binary representation grouped in nibbles (e.g. "0000 0000 0000 0010")
   */
  public toBinaryString(spaced: boolean = true): string {
    const bin = this.toWord().toString(2).padStart(16, '0');
    if (!spaced) return bin;
    return `${bin.slice(0, 4)} ${bin.slice(4, 8)} ${bin.slice(8, 12)} ${bin.slice(12, 16)}`;
  }

  public fromWord(word: number): void {
    this.state.CF = (word & (1 << 0)) !== 0;
    this.state.PF = (word & (1 << 2)) !== 0;
    this.state.AF = (word & (1 << 4)) !== 0;
    this.state.ZF = (word & (1 << 6)) !== 0;
    this.state.SF = (word & (1 << 7)) !== 0;
    this.state.TF = (word & (1 << 8)) !== 0;
    this.state.IF = (word & (1 << 9)) !== 0;
    this.state.DF = (word & (1 << 10)) !== 0;
    this.state.OF = (word & (1 << 11)) !== 0;
  }

  public clone(): Flags {
    return new Flags(this.state);
  }

  public reset(): void {
    this.state = {
      CF: false,
      PF: false,
      AF: false,
      ZF: false,
      SF: false,
      TF: false,
      IF: false,
      DF: false,
      OF: false,
    };
  }
}
