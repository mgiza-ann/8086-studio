/**
 * 8086 Studio - Intel 8086 Simulator
 * View: DesktopLayout - Complete EMU8086 + 8086 Studio Architecture
 * 1. Barra de ejecución | 2. Código Máquina + Editor Assembly (2 columnas sincronizadas)
 * 3. Procesador (Registros + FLAGS) | 4. Panel Inferior Unificado (Memoria | Variables | Pila | Historial | Consola)
 */

import React from 'react';
import { Registers } from '../models/Registers';
import { Flags } from '../models/Flags';
import { Memory } from '../models/Memory';
import { ExecutionStatus } from '../models/CPUState';
import { HistoryStep } from '../models/HistoryStep';
import { Instruction } from '../models/Instruction';
import { VariableSymbol } from '../core/SymbolTable';
import { ProgramMemoryRegions } from '../core/CPU';
import { ParseError } from '../core/Parser';
import { ConsoleLogEntry } from '../controllers/SimulatorController';
import { AsmEditor } from '../components/editor/AsmEditor';
import { MachineCodeListingPanel } from '../components/machinecode/MachineCodeListingPanel';
import { RegisterPanel } from '../components/registers/RegisterPanel';
import { FlagsPanel } from '../components/flags/FlagsPanel';
import { BottomWorkspacePanel } from '../components/workspace/BottomWorkspacePanel';
import { MemoryJumpTarget } from '../components/memory/MemoryPanel';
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
  selectedLine: number | null;
  nextInstructionText?: string;
  speedMs: number;
  radix: 'HEX' | 'DEC' | 'BIN';
  history: HistoryStep[];
  instructions: Instruction[];
  variables: VariableSymbol[];
  programRegions: ProgramMemoryRegions;
  consoleLogs: ConsoleLogEntry[];
  validationErrors: ParseError[];
  lastStep: HistoryStep | null;
  theme: 'dark' | 'light';
  errorMessage?: string;
  isVariablesWindowOpen: boolean;
  externalMemoryJump: MemoryJumpTarget | null;
  onCodeChange: (newCode: string) => void;
  onSelectLine: (line: number) => void;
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
  onLocateInMemory: (segment: number, offset: number) => void;
  onToggleVariablesWindow: () => void;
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
  selectedLine,
  nextInstructionText,
  speedMs,
  radix,
  history,
  instructions,
  variables,
  programRegions,
  consoleLogs,
  validationErrors,
  lastStep,
  theme,
  errorMessage,
  isVariablesWindowOpen,
  externalMemoryJump,
  onCodeChange,
  onSelectLine,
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
  onLocateInMemory,
  onToggleVariablesWindow,
  onClearConsole,
  onSpeedChange,
  onRadixChange,
  onOpenExamples,
  onOpenComparison,
}) => {
  return (
    <div className="max-w-7xl mx-auto p-3 sm:p-4 flex flex-col gap-3.5">
      {/* Barra de ejecución */}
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
        onClearCode={onClearCode}
        onSpeedChange={onSpeedChange}
      />

      {/* Área principal en 2 columnas sincronizadas (estilo EMU8086) */}
      <div className="grid grid-cols-12 gap-3.5 items-stretch">
        {/* Columna izquierda: Listado de Código Máquina y Desensamblador */}
        <div className="col-span-12 lg:col-span-5 h-[460px]">
          <MachineCodeListingPanel
            instructions={instructions}
            csSegment={registers.get('CS')}
            executedLine={executedLine}
            nextLine={nextLine}
            selectedLine={selectedLine}
            onSelectLine={onSelectLine}
            validationErrors={validationErrors}
          />
        </div>

        {/* Columna derecha: Editor Assembly */}
        <div className="col-span-12 lg:col-span-7 h-[460px]">
          <AsmEditor
            code={code}
            executedLine={executedLine}
            nextLine={nextLine}
            selectedLine={selectedLine}
            nextInstructionText={nextInstructionText}
            lastStep={lastStep}
            validationErrors={validationErrors}
            theme={theme}
            isMobile={false}
            onCodeChange={onCodeChange}
            onSelectLine={onSelectLine}
            onOpenExamples={onOpenExamples}
            onClear={onClearCode}
          />
        </div>
      </div>

      {/* Procesador: Registros + FLAGS */}
      <div className="grid grid-cols-12 gap-3.5 items-start">
        <div className="col-span-12 xl:col-span-7">
          <RegisterPanel
            registers={registers}
            radix={radix}
            onRadixChange={onRadixChange}
          />
        </div>
        <div className="col-span-12 xl:col-span-5">
          <FlagsPanel
            flags={flags}
            recentFlagDeltas={lastStep?.affectedFlags}
          />
        </div>
      </div>

      {/* Panel Inferior Unificado: Memoria | Variables | Visor de pila | Historial | Consola */}
      <BottomWorkspacePanel
        memory={memory}
        registers={registers}
        memoryVersion={memoryVersion}
        instructions={instructions}
        variables={variables}
        programRegions={programRegions}
        history={history}
        lastStep={lastStep}
        consoleLogs={consoleLogs}
        validationErrors={validationErrors}
        runtimeError={errorMessage}
        isVariablesWindowOpen={isVariablesWindowOpen}
        externalMemoryJump={externalMemoryJump}
        onEditMemoryByte={onEditMemoryByte}
        onLocateInMemory={onLocateInMemory}
        onToggleVariablesWindow={onToggleVariablesWindow}
        onClearConsole={onClearConsole}
        onOpenComparison={onOpenComparison}
      />
    </div>
  );
};
