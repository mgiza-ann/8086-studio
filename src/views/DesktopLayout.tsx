/**
 * 8086 Studio - Intel 8086 Simulator
 * View: DesktopLayout - EMU8086 + 8086 Studio Hybrid Layout
 * 1. Barra de herramientas | 2. Código Máquina + Editor Assembly (2 columnas sincronizadas)
 * 3. Procesador (Registros + FLAGS) | 4. Memoria y Pila | 5. Consola de Resultados y Seguimiento
 */

import React from 'react';
import { Registers } from '../models/Registers';
import { Flags } from '../models/Flags';
import { Memory } from '../models/Memory';
import { ExecutionStatus } from '../models/CPUState';
import { HistoryStep } from '../models/HistoryStep';
import { Instruction } from '../models/Instruction';
import { ParseError } from '../core/Parser';
import { ConsoleLogEntry } from '../controllers/SimulatorController';
import { AsmEditor } from '../components/editor/AsmEditor';
import { MachineCodeListingPanel } from '../components/machinecode/MachineCodeListingPanel';
import { RegisterPanel } from '../components/registers/RegisterPanel';
import { FlagsPanel } from '../components/flags/FlagsPanel';
import { MemoryPanel } from '../components/memory/MemoryPanel';
import { ResultsDebugPanel } from '../components/results/ResultsDebugPanel';
import { ControlToolbar } from '../components/controls/ControlToolbar';

interface DesktopLayoutProps {
  code: string;
  registers: Registers;
  flags: Flags;
  memory: Memory;
  memoryVersion: number;
  status: ExecutionStatus;
  executedLine: number | null;
  nextLine: number | null;
  nextInstructionText?: string;
  speedMs: number;
  radix: 'HEX' | 'DEC' | 'BIN';
  history: HistoryStep[];
  instructions: Instruction[];
  consoleLogs: ConsoleLogEntry[];
  validationErrors: ParseError[];
  lastStep: HistoryStep | null;
  theme: 'dark' | 'light';
  errorMessage?: string;
  onCodeChange: (newCode: string) => void;
  onAssemble: () => void;
  onRun: () => void;
  onPause: () => void;
  onStepForward: () => void;
  onStepBackward: () => void;
  onStop: () => void;
  onReset: () => void;
  onClearCode: () => void;
  onValidate: () => void;
  onEditMemoryByte: (physicalAddress: number, value: number) => void;
  onClearConsole: () => void;
  onSpeedChange: (speed: number) => void;
  onRadixChange: (radix: 'HEX' | 'DEC' | 'BIN') => void;
  onOpenExamples: () => void;
  onOpenComparison: () => void;
}

export const DesktopLayout: React.FC<DesktopLayoutProps> = ({
  code,
  registers,
  flags,
  memory,
  memoryVersion,
  status,
  executedLine,
  nextLine,
  nextInstructionText,
  speedMs,
  radix,
  history,
  instructions,
  consoleLogs,
  validationErrors,
  lastStep,
  theme,
  errorMessage,
  onCodeChange,
  onAssemble,
  onRun,
  onPause,
  onStepForward,
  onStepBackward,
  onStop,
  onReset,
  onClearCode,
  onValidate,
  onEditMemoryByte,
  onClearConsole,
  onSpeedChange,
  onRadixChange,
  onOpenExamples,
  onOpenComparison,
}) => {
  return (
    <div className="max-w-7xl mx-auto p-3 sm:p-4 flex flex-col gap-3.5">
      {/* SECTION 1: Barra superior de herramientas */}
      <ControlToolbar
        status={status}
        speedMs={speedMs}
        errorMessage={errorMessage}
        onAssemble={onAssemble}
        onRun={onRun}
        onPause={onPause}
        onStepForward={onStepForward}
        onStepBackward={onStepBackward}
        onStop={onStop}
        onReset={onReset}
        onValidate={onValidate}
        onSpeedChange={onSpeedChange}
      />

      {/* SECTION 2: Ventana Dual estilo EMU8086 (Izquierda: Código Máquina + Desensamblador | Derecha: Editor Assembly) */}
      <div className="grid grid-cols-12 gap-3.5 items-stretch">
        {/* Left Window (5 cols): Machine Code Listing & Disassembler (EMU8086 style) */}
        <div className="col-span-12 lg:col-span-5 h-[460px]">
          <MachineCodeListingPanel
            instructions={instructions}
            csSegment={registers.get('CS')}
            executedLine={executedLine}
            nextLine={nextLine}
            validationErrors={validationErrors}
          />
        </div>

        {/* Right Window (7 cols): Assembly Editor with Synchronized Line Highlighting */}
        <div className="col-span-12 lg:col-span-7 h-[460px]">
          <AsmEditor
            code={code}
            executedLine={executedLine}
            nextLine={nextLine}
            nextInstructionText={nextInstructionText}
            lastStep={lastStep}
            validationErrors={validationErrors}
            theme={theme}
            isMobile={false}
            onCodeChange={onCodeChange}
            onOpenExamples={onOpenExamples}
            onClear={onClearCode}
          />
        </div>
      </div>

      {/* SECTION 3: Procesador (Registros + FLAGS) */}
      <div className="grid grid-cols-12 gap-3.5 items-start">
        <div className="col-span-12 xl:col-span-7">
          <RegisterPanel
            registers={registers}
            radix={radix}
            onRadixChange={onRadixChange}
          />
        </div>
        <div className="col-span-12 xl:col-span-5 flex flex-col gap-3.5">
          <FlagsPanel
            flags={flags}
            recentFlagDeltas={lastStep?.affectedFlags}
          />
          {/* SECTION 5: Consola de Resultados y Seguimiento */}
          <ResultsDebugPanel
            instructions={instructions}
            csSegment={registers.get('CS')}
            executedLine={executedLine}
            nextLine={nextLine}
            lastStep={lastStep}
            history={history}
            consoleLogs={consoleLogs}
            validationErrors={validationErrors}
            runtimeError={errorMessage}
            onClearConsole={onClearConsole}
            onOpenComparison={onOpenComparison}
          />
        </div>
      </div>

      {/* SECTION 4: Memoria y Pila (Full width for crisp HEX/DEC/ASCII table visibility) */}
      <MemoryPanel
        memory={memory}
        registers={registers}
        memoryVersion={memoryVersion}
        onEditByte={onEditMemoryByte}
      />
    </div>
  );
};
