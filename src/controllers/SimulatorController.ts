/**
 * 8086 Studio - Intel 8086 Simulator
 * Controller: Execution loop orchestrator, stepping, timers, virtual I/O device sync & console logging
 */

import { CPU } from '../core/CPU';
import { PortIOEvent } from '../core/IOPortBus';
import { SmartLiftDevice, SmartLiftState } from '../devices/SmartLiftDevice';
import { CPUStateSnapshot, ExecutionStatus } from '../models/CPUState';
import { HistoryStep } from '../models/HistoryStep';
import { ParseError, Parser } from '../core/Parser';
import { SoundService } from '../services/SoundService';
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

export type SmartLiftSpeedPreset = 'slow' | 'normal' | 'realtime';

export class SimulatorController {
  private cpu: CPU;
  private smartLift: SmartLiftDevice;
  private timerId: ReturnType<typeof setInterval> | null = null;
  private executionSpeedMs: number = 400;
  private maxExecutionSteps: number = 10000; // Protection against infinite loops in classic mode
  private continuousDeviceMode: boolean = false;
  private smartLiftSpeed: SmartLiftSpeedPreset = 'realtime';
  private lowPowerMode: boolean = false;
  private breakpoints: Set<number> = new Set();
  private skipBreakpointOnceLine: number | null = null;
  private ipsWindowStartMs: number = Date.now();
  private ipsWindowCount: number = 0;
  private instructionsPerSecond: number = 0;
  private listeners: Set<SimulatorListener> = new Set();
  private lastExecutedStep: HistoryStep | null = null;
  private currentCode: string = '';
  private validationErrors: ParseError[] = [];
  private consoleLogs: ConsoleLogEntry[] = [];
  private logIdCounter: number = 1;

  constructor(cpu?: CPU) {
    this.cpu = cpu || new CPU();
    this.smartLift = new SmartLiftDevice();
    this.cpu.ioBus.registerDevice(this.smartLift);

    // Connect synthesized electromechanical audio to real device events
    this.smartLift.subscribe((st, ev) => {
      if (this.cpu.getStatus() === 'running') {
        SoundService.updateMotorHum(Math.abs(st.velocity));
        if (st.alarmActive) SoundService.playAlarmPulse();
        if (st.doorStatusLabel === 'Abriendo' || st.doorStatusLabel === 'Cerrando') {
          SoundService.playDoorSound();
        }
      } else {
        SoundService.stopMotorHum();
      }
      if (ev?.type === 'door_opened') {
        SoundService.playArrivalChime();
      }
    });
  }

  public getCPU(): CPU {
    return this.cpu;
  }

  public getSmartLift(): SmartLiftDevice {
    return this.smartLift;
  }

  public getSmartLiftState(): SmartLiftState {
    return this.smartLift.getState();
  }

  public getPortEvents(onlyChanges: boolean = false): PortIOEvent[] {
    return this.cpu.ioBus.getEventLog(onlyChanges);
  }

  public clearPortLog(): void {
    this.cpu.ioBus.clearLog();
    this.notify();
  }

  public setContinuousDeviceMode(enabled: boolean): void {
    if (this.continuousDeviceMode === enabled) return;
    const wasRunning = this.timerId !== null;
    if (wasRunning) this.pause();
    this.continuousDeviceMode = enabled;
    // During high-frequency continuous loops, disable heavy device snapshots per instruction;
    // single-stepping always re-enables snapshot capture so Undo restores device state!
    this.cpu.setCaptureDeviceSnapshots(!enabled);
    if (wasRunning) this.run();
    this.notify();
  }

  public isContinuousDeviceMode(): boolean {
    return this.continuousDeviceMode;
  }

  public setSmartLiftSpeed(preset: SmartLiftSpeedPreset): void {
    this.smartLiftSpeed = preset;
    if (this.timerId !== null && this.continuousDeviceMode) {
      this.pause();
      this.run();
    }
    this.notify();
  }

  public getSmartLiftSpeed(): SmartLiftSpeedPreset {
    return this.smartLiftSpeed;
  }

  public setLowPowerMode(enabled: boolean): void {
    if (this.lowPowerMode === enabled) return;
    this.lowPowerMode = enabled;
    if (this.timerId !== null && this.continuousDeviceMode) {
      this.pause();
      this.run();
    }
  }

  public isLowPowerMode(): boolean {
    return this.lowPowerMode;
  }

  public toggleBreakpoint(line: number): number[] {
    if (!Number.isInteger(line) || line <= 0) return this.getBreakpoints();
    if (this.breakpoints.has(line)) {
      this.breakpoints.delete(line);
      if (this.skipBreakpointOnceLine === line) this.skipBreakpointOnceLine = null;
    } else {
      this.breakpoints.add(line);
    }
    this.notify();
    return this.getBreakpoints();
  }

  public clearBreakpoints(): void {
    this.breakpoints.clear();
    this.skipBreakpointOnceLine = null;
    this.notify();
  }

  public getBreakpoints(): number[] {
    return Array.from(this.breakpoints).sort((a, b) => a - b);
  }

  public getInstructionsPerSecond(): number {
    if (this.timerId === null) return 0;
    const now = Date.now();
    if (now - this.ipsWindowStartMs > 2000) return 0;
    return this.instructionsPerSecond;
  }

  private recordExecutedInstructions(count: number): void {
    if (count <= 0) return;
    this.ipsWindowCount += count;
    const now = Date.now();
    const elapsed = now - this.ipsWindowStartMs;
    if (elapsed >= 500) {
      this.instructionsPerSecond = Math.round((this.ipsWindowCount * 1000) / elapsed);
      this.ipsWindowStartMs = now;
      this.ipsWindowCount = 0;
    }
  }

  private checkBreakpointBeforeStep(): number | null {
    if (this.breakpoints.size === 0) return null;
    const nextLine = this.cpu.getSnapshot().nextLine;
    if (nextLine === null) return null;
    if (this.skipBreakpointOnceLine === nextLine) {
      this.skipBreakpointOnceLine = null;
      return null;
    }
    if (this.breakpoints.has(nextLine)) {
      this.skipBreakpointOnceLine = nextLine;
      return nextLine;
    }
    return null;
  }

  public getValidationErrors(): ParseError[] {
    return [...this.validationErrors];
  }

  public getConsoleLogs(): ConsoleLogEntry[] {
    return [...this.consoleLogs];
  }

  public clearConsole(): void {
    this.consoleLogs = [];
    this.cpu.clearScreen();
    this.notify();
  }

  public sendConsoleInput(text: string): void {
    if (!text) return;
    this.cpu.enqueueInputString(text);
    this.pushLog('info', `Entrada ASCII enviada al búfer de teclado: "${text}"`);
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

    // Always capture device snapshots during manual single-stepping so Retroceder restores ports & lift state
    this.cpu.setCaptureDeviceSnapshots(true);
    this.cpu.setStatus('running');
    const stepRecord = this.cpu.step();
    this.lastExecutedStep = stepRecord;

    if (stepRecord) {
      // Advance a tiny deterministic physical slice during single-step in SmartLift mode
      // so actuators visually react without breaking undo
      if (this.continuousDeviceMode) {
        this.smartLift.advancePhysics(0.03);
      }

      this.pushLog(
        'step',
        `Paso #${stepRecord.stepNumber} [Línea ${stepRecord.line}]: ${stepRecord.instructionText}`,
        stepRecord.explanation,
        stepRecord.line
      );
      if (this.cpu.getStatus() === 'halted') {
        this.pushLog('success', `Ejecución finalizada correctamente tras ${stepRecord.stepNumber} paso(s).`);
      }
    } else if (this.cpu.isWaitingForInput()) {
      this.pushLog('warning', 'Esperando entrada de carácter en la Consola ASCII (INT 21H AH=01H / INT 16H).');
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
      this.pushLog('info', `Retroceso realizado. Estado restaurado al paso #${this.cpu.getStepCount()}.`);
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
    this.cpu.setCaptureDeviceSnapshots(!this.continuousDeviceMode);
    this.ipsWindowStartMs = Date.now();
    this.ipsWindowCount = 0;

    if (this.continuousDeviceMode) {
      // Real-time electromechanical device loop: decouples CPU batch speed from physical clock
      const baseFrameMs = this.smartLiftSpeed === 'slow' ? 180 : this.smartLiftSpeed === 'normal' ? 60 : 40;
      const frameMs = this.lowPowerMode ? Math.round(baseFrameMs * 1.8) : baseFrameMs;
      const baseBatch =
        this.smartLiftSpeed === 'slow' ? 3 : this.smartLiftSpeed === 'normal' ? 35 : 90;
      const batchInstructions = this.lowPowerMode ? Math.max(2, Math.round(baseBatch * 1.2)) : baseBatch;
      const physicsDt = this.smartLiftSpeed === 'slow' ? (this.lowPowerMode ? 0.05 : 0.03) : frameMs / 1000;

      this.pushLog(
        'info',
        `SmartLift 8086 en ejecución continua (${this.smartLiftSpeed === 'realtime' ? 'Tiempo real' : this.smartLiftSpeed === 'normal' ? 'Normal' : 'Didáctico lento'}${this.lowPowerMode ? ' · Eco' : ''}).`
      );
      this.notify();

      this.timerId = globalThis.setInterval(() => {
        if (this.cpu.getStatus() !== 'running') {
          this.pause();
          return;
        }

        let lastRec: HistoryStep | null = null;
        let executedInBatch = 0;
        let hitBreakpointLine: number | null = null;

        for (let i = 0; i < batchInstructions; i++) {
          const bpLine = this.checkBreakpointBeforeStep();
          if (bpLine !== null) {
            hitBreakpointLine = bpLine;
            break;
          }
          const rec = this.cpu.step();
          if (rec) {
            lastRec = rec;
            executedInBatch++;
          } else {
            // Either waiting for blocking console input, halted, or error
            if (this.cpu.isWaitingForInput()) {
              break;
            }
            if (this.cpu.getStatus() === 'halted' || this.cpu.getStatus() === 'error') {
              break;
            }
          }
        }

        if (executedInBatch > 0) {
          this.recordExecutedInstructions(executedInBatch);
        }

        if (lastRec) {
          this.lastExecutedStep = lastRec;
        }

        if (hitBreakpointLine !== null) {
          this.pushLog('warning', `Punto de interrupción alcanzado en Línea ${hitBreakpointLine}.`, undefined, hitBreakpointLine);
          this.pause();
          return;
        }

        // Advance physical elevator simulation strictly in lockstep with running CPU clock
        this.smartLift.advancePhysics(physicsDt);

        if (this.cpu.getStatus() === 'halted') {
          this.pushLog('success', `Programa finalizado en ${this.cpu.getStepCount()} paso(s).`);
          this.pause();
        } else if (this.cpu.getStatus() === 'error') {
          if (this.cpu.getErrorMessage()) {
            this.pushLog('error', this.cpu.getErrorMessage()!);
          }
          this.pause();
        }

        this.notify();
      }, frameMs);
      return;
    }

    // Classic Emulator Mode (keeps 10,000-step infinite-loop safety guard intact!)
    this.pushLog('info', `Ejecución automática iniciada (${this.executionSpeedMs} ms/instrucción).`);
    this.notify();

    let stepCounter = 0;

    this.timerId = globalThis.setInterval(() => {
      if (this.cpu.getStatus() !== 'running') {
        this.pause();
        return;
      }

      if (this.cpu.isWaitingForInput() && !this.cpu.hasPendingInput()) {
        // Wait smoothly for ASCII console input without tripping infinite-loop counter
        return;
      }

      const bpLine = this.checkBreakpointBeforeStep();
      if (bpLine !== null) {
        this.pushLog('warning', `Punto de interrupción alcanzado en Línea ${bpLine}.`, undefined, bpLine);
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
      if (stepRecord) {
        this.recordExecutedInstructions(1);
        this.lastExecutedStep = stepRecord;
        this.pushLog(
          'step',
          `Paso #${stepRecord.stepNumber} [Línea ${stepRecord.line}]: ${stepRecord.instructionText}`,
          stepRecord.explanation,
          stepRecord.line
        );
      } else if (this.cpu.isWaitingForInput()) {
        this.pushLog('warning', 'Esperando carácter en la Consola ASCII...');
        this.notify();
        return;
      }

      // Advance virtual clock ticks gently in classic mode too so countdown timer examples work!
      this.smartLift.advancePhysics(Math.min(0.1, this.executionSpeedMs / 1000));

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
      globalThis.clearInterval(this.timerId);
      this.timerId = null;
    }
    this.instructionsPerSecond = 0;
    this.ipsWindowCount = 0;
    SoundService.stopMotorHum();
    if (this.cpu.getStatus() === 'running') {
      this.cpu.setStatus('paused');
      this.pushLog('warning', 'Ejecución pausada (CPU y tiempo físico congelados).');
      this.notify();
    }
  }

  public stop(): void {
    this.pause();
    this.cpu.setStatus('halted');
    this.pushLog('warning', 'Ejecución detenida manualmente.');
    this.notify();
  }

  /**
   * Resets CPU (registers, flags, memory, IP) cleanly without teleporting the SmartLift cabin.
   */
  public reset(): void {
    this.pause();
    this.skipBreakpointOnceLine = null;
    this.lastExecutedStep = null;
    this.cpu.loadProgram(this.currentCode);
    this.pushLog('info', 'Procesador, banderas (FLAGS = 0002H) y memoria reiniciados al estado inicial.');
    this.notify();
  }

  /**
   * Resets the ENTIRE SmartLift scenario (building, cabin position, passengers, faults, port log & CPU).
   */
  public resetFullScenario(): void {
    this.pause();
    this.lastExecutedStep = null;
    this.smartLift.resetScenario();
    this.cpu.ioBus.clearLog();
    this.cpu.loadProgram(this.currentCode);
    this.pushLog('info', 'Escenario completo SmartLift 8086 y procesador reiniciados.');
    this.notify();
  }

  public setExecutionSpeed(speedMs: number): void {
    this.executionSpeedMs = Math.max(30, Math.min(2000, speedMs));
    if (this.timerId !== null && !this.continuousDeviceMode) {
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
