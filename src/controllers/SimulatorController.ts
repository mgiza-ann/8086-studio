/**
 * 8086 Studio - Intel 8086 Simulator
 * Controller: Execution loop orchestrator, stepping, timers & protection
 */

import { CPU } from '../core/CPU';
import { CPUStateSnapshot, ExecutionStatus } from '../models/CPUState';
import { HistoryStep } from '../models/HistoryStep';
import { ParseError, Parser } from '../core/Parser';

export type SimulatorListener = (snapshot: CPUStateSnapshot, lastStep: HistoryStep | null) => void;

export class SimulatorController {
  private cpu: CPU;
  private timerId: number | null = null;
  private executionSpeedMs: number = 400;
  private maxExecutionSteps: number = 10000; // Protection against infinite loops
  private listeners: Set<SimulatorListener> = new Set();
  private lastExecutedStep: HistoryStep | null = null;
  private currentCode: string = '';

  constructor(cpu?: CPU) {
    this.cpu = cpu || new CPU();
  }

  public getCPU(): CPU {
    return this.cpu;
  }

  public subscribe(listener: SimulatorListener): () => void {
    this.listeners.add(listener);
    // Send immediate initial state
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

  public validateCode(code: string): { valid: boolean; errors: ParseError[] } {
    const res = Parser.parse(code);
    return {
      valid: res.errors.length === 0,
      errors: res.errors,
    };
  }

  public loadCode(code: string): { success: boolean; errors: ParseError[] } {
    this.pause();
    this.currentCode = code;
    this.lastExecutedStep = null;
    const res = this.cpu.loadProgram(code);
    this.notify();
    return res;
  }

  public stepForward(): HistoryStep | null {
    if (this.cpu.getStatus() === 'idle') {
      this.loadCode(this.currentCode);
    }

    if (this.cpu.getStatus() === 'halted' || this.cpu.getStatus() === 'error') {
      return null;
    }

    this.cpu.setStatus('running');
    const stepRecord = this.cpu.step();
    this.lastExecutedStep = stepRecord;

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
    this.notify();
    return success;
  }

  public run(): void {
    if (this.timerId !== null) return; // Already running

    if (this.cpu.getStatus() === 'idle' || this.cpu.getStatus() === 'halted') {
      this.loadCode(this.currentCode);
    }

    if (this.cpu.getStatus() === 'error') {
      return;
    }

    this.cpu.setStatus('running');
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
        alert(`Límite de seguridad alcanzado (${this.maxExecutionSteps} pasos). Posible bucle infinito detectado.`);
        this.notify();
        return;
      }

      const stepRecord = this.cpu.step();
      this.lastExecutedStep = stepRecord;

      if (this.cpu.getStatus() === 'halted' || this.cpu.getStatus() === 'error' || !stepRecord) {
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
      this.notify();
    }
  }

  public stop(): void {
    this.pause();
    this.cpu.setStatus('halted');
    this.notify();
  }

  public reset(): void {
    this.pause();
    this.lastExecutedStep = null;
    this.cpu.resetRegistersOnly();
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
