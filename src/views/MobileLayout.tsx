/**
 * 8086 Studio - Intel 8086 Simulator
 * View: MobileLayout - Responsive EMU8086 + 8086 Studio Tabbed Layout for Smartphones & Tablets
 */

import React, { useState } from 'react';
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
import { Code2, Binary, Cpu, Database, Terminal } from 'lucide-react';

interface MobileLayoutProps {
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

export const MobileLayout: React.FC<MobileLayoutProps> = ({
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
  const [mobileTab, setMobileTab] = useState<'editor' | 'machine' | 'processor' | 'memory' | 'results'>('editor');
  const errorCount = validationErrors.length + (errorMessage ? 1 : 0);

  return (
    <div className="flex flex-col gap-3 p-2.5 pb-20 font-sans max-w-full overflow-x-hidden">
      {/* SECTION 1: Sticky Barra de herramientas */}
      <div className="sticky top-14 z-20 shadow-md">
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
      </div>

      {/* Active Section Content */}
      <div className="w-full flex flex-col gap-3">
        {mobileTab === 'editor' && (
          <div className="h-[440px]">
            <AsmEditor
              code={code}
              executedLine={executedLine}
              nextLine={nextLine}
              nextInstructionText={nextInstructionText}
              lastStep={lastStep}
              validationErrors={validationErrors}
              theme={theme}
              isMobile={true}
              onCodeChange={onCodeChange}
              onOpenExamples={onOpenExamples}
              onClear={onClearCode}
            />
          </div>
        )}

        {mobileTab === 'machine' && (
          <div className="min-h-[420px]">
            <MachineCodeListingPanel
              instructions={instructions}
              csSegment={registers.get('CS')}
              executedLine={executedLine}
              nextLine={nextLine}
              validationErrors={validationErrors}
            />
          </div>
        )}

        {mobileTab === 'processor' && (
          <>
            <RegisterPanel
              registers={registers}
              radix={radix}
              onRadixChange={onRadixChange}
            />
            <FlagsPanel
              flags={flags}
              recentFlagDeltas={lastStep?.affectedFlags}
            />
          </>
        )}

        {mobileTab === 'memory' && (
          <MemoryPanel
            memory={memory}
            registers={registers}
            memoryVersion={memoryVersion}
            onEditByte={onEditMemoryByte}
          />
        )}

        {mobileTab === 'results' && (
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
        )}
      </div>

      {/* Fixed Bottom Navigation Bar for Mobile */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 p-1.5 flex items-center justify-around text-[10px] font-medium shadow-lg">
        <button
          onClick={() => setMobileTab('editor')}
          className={`flex flex-col items-center gap-0.5 p-1.5 rounded-lg transition-colors ${
            mobileTab === 'editor' ? 'text-cyan-500 font-bold' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Code2 className="w-4 h-4" />
          <span>Editor</span>
        </button>

        <button
          onClick={() => setMobileTab('machine')}
          className={`flex flex-col items-center gap-0.5 p-1.5 rounded-lg transition-colors ${
            mobileTab === 'machine' ? 'text-amber-500 font-bold' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Binary className="w-4 h-4" />
          <span>Cód. Máq</span>
        </button>

        <button
          onClick={() => setMobileTab('processor')}
          className={`flex flex-col items-center gap-0.5 p-1.5 rounded-lg transition-colors ${
            mobileTab === 'processor' ? 'text-cyan-500 font-bold' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Cpu className="w-4 h-4" />
          <span>CPU</span>
        </button>

        <button
          onClick={() => setMobileTab('memory')}
          className={`flex flex-col items-center gap-0.5 p-1.5 rounded-lg transition-colors ${
            mobileTab === 'memory' ? 'text-purple-500 font-bold' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Database className="w-4 h-4" />
          <span>Memoria</span>
        </button>

        <button
          onClick={() => setMobileTab('results')}
          className={`relative flex flex-col items-center gap-0.5 p-1.5 rounded-lg transition-colors ${
            mobileTab === 'results' ? 'text-emerald-500 font-bold' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Terminal className="w-4 h-4" />
          <span>Consola</span>
          {errorCount > 0 && (
            <span className="absolute top-0.5 right-0.5 w-3.5 h-3.5 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center">
              {errorCount}
            </span>
          )}
        </button>
      </nav>
    </div>
  );
};
