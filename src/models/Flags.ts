/**
 * 8086 Studio - Intel 8086 Simulator
 * Model: FLAGS Register representation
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

export const FLAG_DESCRIPTIONS: Record<FlagName, { name: string; description: string; bit: number }> = {
  CF: { name: 'Carry Flag', description: 'Indica acarreo o préstamo en el bit más significativo (operaciones sin signo)', bit: 0 },
  PF: { name: 'Parity Flag', description: 'Se activa si los 8 bits menos significativos contienen un número par de 1s', bit: 2 },
  AF: { name: 'Auxiliary Carry', description: 'Acarreo o préstamo auxiliar entre el bit 3 y 4 (para aritmética BCD)', bit: 4 },
  ZF: { name: 'Zero Flag', description: 'Se activa si el resultado de la operación es exactamente cero', bit: 6 },
  SF: { name: 'Sign Flag', description: 'Refleja el bit más significativo del resultado (1 = negativo en complemento a 2)', bit: 7 },
  TF: { name: 'Trap Flag', description: 'Permite la ejecución paso a paso para depuración por interrupción', bit: 8 },
  IF: { name: 'Interrupt Flag', description: 'Habilita (1) o deshabilita (0) la respuesta a interrupciones enmascarables', bit: 9 },
  DF: { name: 'Direction Flag', description: 'Controla la dirección en instrucciones de cadena (0 = incremento, 1 = decremento)', bit: 10 },
  OF: { name: 'Overflow Flag', description: 'Indica desbordamiento aritmético con signo (resultado fuera de rango representable)', bit: 11 },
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
      IF: true, // Typically enabled on startup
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

  public toWord(): number {
    let word = 0;
    if (this.state.CF) word |= (1 << 0);
    // bit 1 is always 1 in 8086
    word |= (1 << 1);
    if (this.state.PF) word |= (1 << 2);
    if (this.state.AF) word |= (1 << 4);
    if (this.state.ZF) word |= (1 << 6);
    if (this.state.SF) word |= (1 << 7);
    if (this.state.TF) word |= (1 << 8);
    if (this.state.IF) word |= (1 << 9);
    if (this.state.DF) word |= (1 << 10);
    if (this.state.OF) word |= (1 << 11);
    // bits 12-15 are 1 on 8086/8088
    word |= 0xF000;
    return word;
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
      IF: true,
      DF: false,
      OF: false,
    };
  }
}
