/**
 * 8086 Studio - Intel 8086 Simulator
 * Controller: Execution loop orchestrator, stepping, timers, console logging & protection
 */

import { CPU } from '../core/CPU';
import { CPUStateSnapshot, ExecutionStatus } from '../models/CPUState';
import { HistoryStep } from '../models/HistoryStep';
import { ParseError, Parser } from '../core/Parser';
import { formatPhysicalAddress, toHex } from '../utils/Formatters';

export type ConsoleLogType = 'info' | 'success' | 'warning' | 'error' | 'step';

export interface ConsoleLogEntry {
  id: number;
  timestamp: string;
  type: ConsoleLogType;
  message: string;
  detail?: string;
  line?: number;
}

export type SimulatorListener = (
  snapshot: CPUStateSnapshot,
  lastStep: HistoryStep | null
) => void;

export class SimulatorController {
  private cpu: CPU;
  private timerId: number | null = null;
  private executionSpeedMs: number = 400;
  private maxExecutionSteps: number = 10000; // Protection against infinite loops
  private listeners: Set<SimulatorListener> = new Set();
  private lastExecutedStep: HistoryStep | null = null;
  private currentCode: string = '';
  private validationErrors: ParseError[] = [];
  private consoleLogs: ConsoleLogEntry[] = [];
  private logIdCounter: number = 1;

  constructor(cpu?: CPU) {
    this.cpu = cpu || new CPU();
  }

  public getCPU(): CPU {
    return this.cpu;
  }

  public getValidationErrors(): ParseError[] {
    return [...this.validationErrors];
  }

  public getConsoleLogs(): ConsoleLogEntry[] {
    return [...this.consoleLogs];
  }

  public clearConsole(): void {
    this.consoleLogs = [];
    this.notify();
  }

  private pushLog(type: ConsoleLogType, message: string, detail?: string, line?: number): void {
    const now = new Date();
    const timestamp = now.toTimeString().slice(0, 8);
    this.consoleLogs = [
      ...this.consoleLogs.slice(-199),
      {
        id: this.logIdCounter++,
        timestamp,
        type,
        message,
        detail,
        line,
      },
    ];
  }

  public subscribe(listener: SimulatorListener): () => void {
    this.listeners.add(listener);
    listener(this.cpu.getSnapshot(), this.lastExecutedStep);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    const snapshot = this.cpu.getSnapshot();
    for (const listener of this.listeners) {
      listener(snapshot, this.lastExecutedStep);
    }
  }

  public validateCode(code: string): { valid: boolean; errors: ParseError[]; instructionCount: number } {
    const res = Parser.parse(code);
    this.validationErrors = res.errors;

    if (res.errors.length === 0) {
      this.pushLog(
        'success',
        `Validación exitosa: ${res.instructions.length} instrucción(es) ensamblada(s) sin errores.`,
        res.dataDirectives.length > 0
          ? `Directivas de datos detectadas: ${res.dataDirectives.length}`
          : 'Código listo para ejecutar.'
      );
    } else {
      for (const err of res.errors) {
        this.pushLog('error', `Error de compilación (Línea ${err.line}): ${err.message}`, undefined, err.line);
      }
    }

    this.notify();
    return {
      valid: res.errors.length === 0,
      errors: res.errors,
      instructionCount: res.instructions.length,
    };
  }

  /**
   * Explicitly assembles source code into Intel 8086 machine code, loads bytes into CS:IP,
   * resets IP to start of program, and logs assembly metrics in the console.
   */
  public assembleCode(code: string): { success: boolean; errors: ParseError[] } {
    this.pause();
    this.currentCode = code;
    this.lastExecutedStep = null;
    const res = this.cpu.loadProgram(code);
    this.validationErrors = res.errors;

    if (res.success) {
      const instructions = this.cpu.getInstructions();
      const totalBytes = instructions.reduce((sum, i) => sum + i.machineCode.length, 0);
      const startIP = instructions.length > 0 ? instructions[0].byteOffset : 0;
      const cs = this.cpu.registers.get('CS');
      const startPhys = ((cs << 4) + startIP) & 0xFFFFF;
      this.pushLog(
        'success',
        `Ensamblado completado: ${instructions.length} instrucción(es), ${totalBytes} bytes generados.`,
        `Código máquina cargado en ${toHex(cs, 4, false)}:${toHex(startIP, 4, false)} (Física ${formatPhysicalAddress(startPhys)}).`
      );
    } else {
      for (const err of res.errors) {
        this.pushLog('error', `Error de ensamblado (Línea ${err.line}): ${err.message}`, undefined, err.line);
      }
    }

    this.notify();
    return res;
  }

  public loadCode(code: string, silent: boolean = true): { success: boolean; errors: ParseError[] } {
    this.pause();
    this.currentCode = code;
    this.lastExecutedStep = null;
    const res = this.cpu.loadProgram(code);
    this.validationErrors = res.errors;

    if (!silent) {
      if (res.success) {
        const count = this.cpu.getInstructions().length;
        this.pushLog('info', `Programa cargado y ensamblado (${count} instrucciones).`);
      } else {
        for (const err of res.errors) {
          this.pushLog('error', `Error de sintaxis (Línea ${err.line}): ${err.message}`, undefined, err.line);
        }
      }
    }

    this.notify();
    return res;
  }

  public editMemoryByte(physicalAddress: number, value: number): void {
    const change = this.cpu.editMemoryByte(physicalAddress, value);
    this.pushLog(
      'info',
      `Memoria editada manualmente en ${formatPhysicalAddress(change.address)}: ${toHex(change.oldValue, 2)} → ${toHex(change.newValue, 2)}`
    );
    this.notify();
  }

  public stepForward(): HistoryStep | null {
    if (this.cpu.getStatus() === 'idle') {
      this.loadCode(this.currentCode, true);
    }

    if (this.cpu.getStatus() === 'halted') {
      this.pushLog('warning', 'El procesador está detenido (HLT). Presiona "Reiniciar" para volver a ejecutar.');
      this.notify();
      return null;
    }

    if (this.cpu.getStatus() === 'error') {
      this.pushLog('error', this.cpu.getErrorMessage() || 'Error de compilación o ejecución.');
      this.notify();
      return null;
    }

    this.cpu.setStatus('running');
    const stepRecord = this.cpu.step();
    this.lastExecutedStep = stepRecord;

    if (stepRecord) {
      this.pushLog(
        'step',
        `Paso #${stepRecord.stepNumber} [Línea ${stepRecord.line}]: ${stepRecord.instructionText}`,
        stepRecord.explanation,
        stepRecord.line
      );
      if (this.cpu.getStatus() === 'halted') {
        this.pushLog('success', `Ejecución finalizada correctamente tras ${stepRecord.stepNumber} paso(s).`);
      }
    } else if (this.cpu.getStatus() === 'error') {
      this.pushLog('error', this.cpu.getErrorMessage() || 'Error en tiempo de ejecución.');
    }

    if (this.cpu.getStatus() === 'running') {
      this.cpu.setStatus('ready');
    }

    this.notify();
    return stepRecord;
  }

  public stepBackward(): boolean {
    this.pause();
    const success = this.cpu.stepBackward();
    const history = this.cpu.getHistory();
    this.lastExecutedStep = history.length > 0 ? history[history.length - 1] : null;
    if (success) {
      this.pushLog('info', `Retroceso realizado. Estado restaurado al paso #${history.length}.`);
    }
    this.notify();
    return success;
  }

  public run(): void {
    if (this.timerId !== null) return; // Already running

    if (this.cpu.getStatus() === 'idle' || this.cpu.getStatus() === 'halted') {
      const loaded = this.loadCode(this.currentCode, false);
      if (!loaded.success) return;
    }

    if (this.cpu.getStatus() === 'error') {
      this.pushLog('error', this.cpu.getErrorMessage() || 'Corrige los errores antes de ejecutar.');
      this.notify();
      return;
    }

    this.cpu.setStatus('running');
    this.pushLog('info', `Ejecución automática iniciada (${this.executionSpeedMs} ms/instrucción).`);
    this.notify();

    let stepCounter = 0;

    this.timerId = window.setInterval(() => {
      if (this.cpu.getStatus() !== 'running') {
        this.pause();
        return;
      }

      stepCounter++;
      if (stepCounter >= this.maxExecutionSteps) {
        this.pause();
        this.cpu.setStatus('error');
        this.pushLog(
          'error',
          `Límite de seguridad alcanzado (${this.maxExecutionSteps} pasos). Posible bucle infinito detectado.`
        );
        this.notify();
        return;
      }

      const stepRecord = this.cpu.step();
      this.lastExecutedStep = stepRecord;

      if (stepRecord) {
        this.pushLog(
          'step',
          `Paso #${stepRecord.stepNumber} [Línea ${stepRecord.line}]: ${stepRecord.instructionText}`,
          stepRecord.explanation,
          stepRecord.line
        );
      }

      if (this.cpu.getStatus() === 'halted') {
        this.pushLog('success', `Programa finalizado en ${this.cpu.getStepCount()} paso(s).`);
        this.pause();
      } else if (this.cpu.getStatus() === 'error' || !stepRecord) {
        if (this.cpu.getErrorMessage()) {
          this.pushLog('error', this.cpu.getErrorMessage()!);
        }
        this.pause();
      }

      this.notify();
    }, this.executionSpeedMs);
  }

  public pause(): void {
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.cpu.getStatus() === 'running') {
      this.cpu.setStatus('paused');
      this.pushLog('warning', 'Ejecución pausada por el usuario.');
      this.notify();
    }
  }

  public stop(): void {
    this.pause();
    this.cpu.setStatus('halted');
    this.pushLog('warning', 'Ejecución detenida manualmente.');
    this.notify();
  }

  public reset(): void {
    this.pause();
    this.lastExecutedStep = null;
    this.cpu.loadProgram(this.currentCode);
    this.pushLog('info', 'Procesador, banderas (FLAGS = 0002H) y memoria reiniciados al estado inicial.');
    this.notify();
  }

  public setExecutionSpeed(speedMs: number): void {
    this.executionSpeedMs = Math.max(30, Math.min(2000, speedMs));
    if (this.timerId !== null) {
      this.pause();
      this.run();
    }
  }

  public getExecutionSpeed(): number {
    return this.executionSpeedMs;
  }

  public getStatus(): ExecutionStatus {
    return this.cpu.getStatus();
  }

  public getCurrentCode(): string {
    return this.currentCode;
  }
}
