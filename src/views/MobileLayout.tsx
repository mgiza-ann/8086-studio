/**
 * 8086 Studio - Intel 8086 Simulator
 * View: MobileLayout - Fully responsive tabbed layout for Smartphones and Tablets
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
import { Code2, Cpu, Database, History as HistoryIcon, Flag } from 'lucide-react';

interface MobileLayoutProps {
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

export const MobileLayout: React.FC<MobileLayoutProps> = ({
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
  const [mobileTab, setMobileTab] = useState<'editor' | 'registers' | 'flags' | 'memory' | 'history'>('editor');

  return (
    <div className="flex flex-col gap-3 p-2.5 pb-20 font-sans max-w-full overflow-x-hidden">
      {/* Sticky Execution Controls Toolbar */}
      <div className="sticky top-14 z-20 shadow-md">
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
      </div>

      {/* Tab Content */}
      <div className="w-full">
        {mobileTab === 'editor' && (
          <div className="h-[420px]">
            <AsmEditor
              code={code}
              currentLine={currentLine}
              nextLine={nextLine}
              theme={theme}
              isMobile={true}
              onCodeChange={onCodeChange}
              onOpenExamples={onOpenExamples}
              onClear={onClearCode}
              onValidate={onValidate}
            />
          </div>
        )}

        {mobileTab === 'registers' && (
          <RegisterPanel
            registers={registers}
            radix={radix}
            onRadixChange={onRadixChange}
          />
        )}

        {mobileTab === 'flags' && (
          <FlagsPanel
            flags={flags}
            recentFlagDeltas={lastStep?.affectedFlags}
          />
        )}

        {mobileTab === 'memory' && (
          <MemoryPanel memory={memory} registers={registers} />
        )}

        {mobileTab === 'history' && (
          <HistoryPanel history={history} onOpenComparison={onOpenComparison} />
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
          onClick={() => setMobileTab('registers')}
          className={`flex flex-col items-center gap-0.5 p-1.5 rounded-lg transition-colors ${
            mobileTab === 'registers' ? 'text-cyan-500 font-bold' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Cpu className="w-4 h-4" />
          <span>Registros</span>
        </button>

        <button
          onClick={() => setMobileTab('flags')}
          className={`flex flex-col items-center gap-0.5 p-1.5 rounded-lg transition-colors ${
            mobileTab === 'flags' ? 'text-amber-500 font-bold' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Flag className="w-4 h-4" />
          <span>FLAGS</span>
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
          onClick={() => setMobileTab('history')}
          className={`flex flex-col items-center gap-0.5 p-1.5 rounded-lg transition-colors ${
            mobileTab === 'history' ? 'text-emerald-500 font-bold' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <HistoryIcon className="w-4 h-4" />
          <span>Historial</span>
        </button>
      </nav>
    </div>
  );
};
