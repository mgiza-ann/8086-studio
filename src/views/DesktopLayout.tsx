/**
 * 8086 Studio - Intel 8086 Simulator
 * View: DesktopLayout - Multi-panel layout for Desktop and Laptops
 */

import React, { useState } from 'react';
import { Registers } from '../models/Registers';
import { Flags } from '../models/Flags';
import { Memory } from '../models/Memory';
import { ExecutionStatus } from '../models/CPUState';
import { HistoryStep } from '../models/HistoryStep';
import { AsmEditor } from '../components/editor/AsmEditor';
import { RegisterPanel } from '../components/registers/RegisterPanel';
import { FlagsPanel } from '../components/flags/FlagsPanel';
import { MemoryPanel } from '../components/memory/MemoryPanel';
import { HistoryPanel } from '../components/history/HistoryPanel';
import { ControlToolbar } from '../components/controls/ControlToolbar';
import { Database, History as HistoryIcon } from 'lucide-react';

interface DesktopLayoutProps {
  code: string;
  registers: Registers;
  flags: Flags;
  memory: Memory;
  status: ExecutionStatus;
  currentLine: number | null;
  nextLine: number | null;
  speedMs: number;
  radix: 'HEX' | 'DEC' | 'BIN';
  history: HistoryStep[];
  lastStep: HistoryStep | null;
  theme: 'dark' | 'light';
  errorMessage?: string;
  onCodeChange: (newCode: string) => void;
  onRun: () => void;
  onPause: () => void;
  onStepForward: () => void;
  onStepBackward: () => void;
  onStop: () => void;
  onReset: () => void;
  onClearCode: () => void;
  onValidate: () => void;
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
  status,
  currentLine,
  nextLine,
  speedMs,
  radix,
  history,
  lastStep,
  theme,
  errorMessage,
  onCodeChange,
  onRun,
  onPause,
  onStepForward,
  onStepBackward,
  onStop,
  onReset,
  onClearCode,
  onValidate,
  onSpeedChange,
  onRadixChange,
  onOpenExamples,
  onOpenComparison,
}) => {
  const [bottomTab, setBottomTab] = useState<'memory' | 'history'>('memory');

  return (
    <div className="max-w-7xl mx-auto p-3 sm:p-4 flex flex-col gap-3.5">
      {/* Execution Controls Toolbar */}
      <ControlToolbar
        status={status}
        speedMs={speedMs}
        errorMessage={errorMessage}
        onRun={onRun}
        onPause={onPause}
        onStepForward={onStepForward}
        onStepBackward={onStepBackward}
        onStop={onStop}
        onReset={onReset}
        onClearCode={onClearCode}
        onValidate={onValidate}
        onSpeedChange={onSpeedChange}
      />

      {/* Main Workspace Split Grid */}
      <div className="grid grid-cols-12 gap-3.5">
        {/* Left Column (7 cols): Asm Editor + Bottom Tabs (Memory / History) */}
        <div className="col-span-12 lg:col-span-7 flex flex-col gap-3.5">
          {/* Assembler Editor */}
          <div className="h-[460px]">
            <AsmEditor
              code={code}
              currentLine={currentLine}
              nextLine={nextLine}
              theme={theme}
              isMobile={false}
              onCodeChange={onCodeChange}
              onOpenExamples={onOpenExamples}
              onClear={onClearCode}
              onValidate={onValidate}
            />
          </div>

          {/* Bottom Tabs: Memory & History */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-1 border-b border-slate-200 dark:border-slate-800 pb-1 text-xs">
              <button
                onClick={() => setBottomTab('memory')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors font-semibold ${
                  bottomTab === 'memory'
                    ? 'bg-purple-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Database className="w-3.5 h-3.5" />
                <span>Memoria (1 MiB)</span>
              </button>

              <button
                onClick={() => setBottomTab('history')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors font-semibold ${
                  bottomTab === 'history'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <HistoryIcon className="w-3.5 h-3.5" />
                <span>Historial de Ejecución ({history.length})</span>
              </button>
            </div>

            {bottomTab === 'memory' ? (
              <MemoryPanel memory={memory} registers={registers} />
            ) : (
              <HistoryPanel history={history} onOpenComparison={onOpenComparison} />
            )}
          </div>
        </div>

        {/* Right Column (5 cols): Registers + Flags */}
        <div className="col-span-12 lg:col-span-5 flex flex-col gap-3.5">
          {/* Registers Panel */}
          <RegisterPanel
            registers={registers}
            radix={radix}
            onRadixChange={onRadixChange}
          />

          {/* Flags Panel */}
          <FlagsPanel
            flags={flags}
            recentFlagDeltas={lastStep?.affectedFlags}
          />
        </div>
      </div>
    </div>
  );
};
