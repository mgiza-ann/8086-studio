/**
 * 8086 Studio - Intel 8086 Simulator
 * Component: BottomWorkspacePanel - Unified 5-Tab Bottom Panel (Memoria | Variables | Pila | Historial | Consola)
 */

import React, { useState, useEffect } from 'react';
import { Memory } from '../../models/Memory';
import { Registers } from '../../models/Registers';
import { Instruction } from '../../models/Instruction';
import { HistoryStep } from '../../models/HistoryStep';
import { VariableSymbol } from '../../core/SymbolTable';
import { ProgramMemoryRegions } from '../../core/CPU';
import { ParseError } from '../../core/Parser';
import { ConsoleLogEntry } from '../../controllers/SimulatorController';
import { MemoryPanel, MemoryJumpTarget } from '../memory/MemoryPanel';
import { VariablesPanel } from '../variables/VariablesPanel';
import { HistoryPanel } from '../history/HistoryPanel';
import {
  Database,
  Variable,
  Layers,
  History as HistoryIcon,
  Terminal,
  AlertTriangle,
  CheckCircle2,
  Trash2,
  Info,
  ArrowRight,
  GitCompare,
  ExternalLink,
} from 'lucide-react';
import { toHex } from '../../utils/Formatters';

export type BottomTabId = 'memory' | 'variables' | 'stack' | 'history' | 'console';

interface BottomWorkspacePanelProps {
  memory: Memory;
  registers: Registers;
  memoryVersion: number;
  instructions: Instruction[];
  variables: VariableSymbol[];
  programRegions: ProgramMemoryRegions;
  history: HistoryStep[];
  lastStep: HistoryStep | null;
  consoleLogs: ConsoleLogEntry[];
  validationErrors: ParseError[];
  runtimeError?: string;
  isVariablesWindowOpen: boolean;
  externalMemoryJump?: MemoryJumpTarget | null;
  onEditMemoryByte: (physicalAddress: number, value: number) => void;
  onLocateInMemory: (segment: number, offset: number) => void;
  onToggleVariablesWindow: () => void;
  onClearConsole: () => void;
  onOpenComparison: () => void;
}

export const BottomWorkspacePanel: React.FC<BottomWorkspacePanelProps> = ({
  memory,
  registers,
  memoryVersion,
  instructions,
  variables,
  programRegions,
  history,
  lastStep,
  consoleLogs,
  validationErrors,
  runtimeError,
  isVariablesWindowOpen,
  externalMemoryJump,
  onEditMemoryByte,
  onLocateInMemory,
  onToggleVariablesWindow,
  onClearConsole,
  onOpenComparison,
}) => {
  const [activeTab, setActiveTab] = useState<BottomTabId>('memory');

  // Switch to console automatically when errors arise
  useEffect(() => {
    if (validationErrors.length > 0 || runtimeError) {
      setActiveTab('console');
    }
  }, [validationErrors.length, runtimeError]);

  // Switch to Memory tab whenever user locates a variable in memory
  useEffect(() => {
    if (externalMemoryJump) {
      setActiveTab('memory');
    }
  }, [externalMemoryJump]);

  const errorCount = validationErrors.length + (runtimeError ? 1 : 0);
  const totalCodeBytes = instructions.reduce((sum, i) => sum + i.machineCode.length, 0);

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm flex flex-col font-sans">
      {/* Unified 5-Tab Header Bar */}
      <div className="bg-slate-50 dark:bg-slate-950 px-3 py-2 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 flex-wrap text-xs">
          {/* Tab 1: Memoria */}
          <button
            type="button"
            onClick={() => setActiveTab('memory')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-colors ${
              activeTab === 'memory'
                ? 'bg-purple-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            <span>Memoria</span>
          </button>

          {/* Tab 2: Variables */}
          <button
            type="button"
            onClick={() => {
              setActiveTab('variables');
              if (!isVariablesWindowOpen) {
                onToggleVariablesWindow();
              }
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-colors ${
              activeTab === 'variables'
                ? 'bg-teal-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <Variable className="w-3.5 h-3.5" />
            <span>Variables</span>
            <span
              className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full font-bold ${
                activeTab === 'variables'
                  ? 'bg-black/25 text-white'
                  : 'bg-teal-500/15 text-teal-700 dark:text-teal-300'
              }`}
            >
              {variables.length}
            </span>
          </button>

          {/* Tab 3: Visor de pila */}
          <button
            type="button"
            onClick={() => setActiveTab('stack')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-colors ${
              activeTab === 'stack'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Visor de pila</span>
          </button>

          {/* Tab 4: Historial de ejecución */}
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-colors ${
              activeTab === 'history'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <HistoryIcon className="w-3.5 h-3.5" />
            <span>Historial ({history.length})</span>
          </button>

          {/* Tab 5: Consola */}
          <button
            type="button"
            onClick={() => setActiveTab('console')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-colors ${
              activeTab === 'console'
                ? errorCount > 0
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>Consola</span>
            {errorCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px] font-bold">
                {errorCount}
              </span>
            )}
          </button>
        </div>

        {/* Quick toggle for EMU8086 Compact Variables Floating Window */}
        <button
          type="button"
          onClick={onToggleVariablesWindow}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors ${
            isVariablesWindowOpen
              ? 'border-teal-500 bg-teal-500/15 text-teal-700 dark:text-teal-300'
              : 'border-slate-200 dark:border-slate-800 hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
          }`}
          title="Abrir o cerrar la ventana compacta flotante de Variables estilo EMU8086"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>{isVariablesWindowOpen ? 'Ocultar ventana Variables' : 'Ventana Variables'}</span>
        </button>
      </div>

      {/* Tab Body */}
      <div className="p-3.5">
        {activeTab === 'memory' && (
          <MemoryPanel
            memory={memory}
            registers={registers}
            memoryVersion={memoryVersion}
            programRegions={programRegions}
            forcedTab="grid"
            embedded
            jumpTarget={externalMemoryJump}
            onEditByte={onEditMemoryByte}
          />
        )}

        {activeTab === 'variables' && (
          <VariablesPanel
            variables={variables}
            memory={memory}
            registers={registers}
            memoryVersion={memoryVersion}
            onLocateInMemory={onLocateInMemory}
            onOpenFloatingWindow={!isVariablesWindowOpen ? onToggleVariablesWindow : undefined}
          />
        )}

        {activeTab === 'stack' && (
          <MemoryPanel
            memory={memory}
            registers={registers}
            memoryVersion={memoryVersion}
            programRegions={programRegions}
            forcedTab="stack"
            embedded
            onEditByte={onEditMemoryByte}
          />
        )}

        {activeTab === 'history' && (
          <HistoryPanel
            history={history}
            onOpenComparison={onOpenComparison}
            embedded
          />
        )}

        {activeTab === 'console' && (
          <div className="flex flex-col gap-3">
            {/* Program Assembly Metrics Summary Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-xs font-mono">
              <div className="flex flex-wrap items-center gap-3">
                <span className="flex items-center gap-1.5 font-sans">
                  {errorCount === 0 ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      <strong className="text-emerald-700 dark:text-emerald-400">Ensamblado correctamente</strong>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-4 h-4 text-rose-500" />
                      <strong className="text-rose-600 dark:text-rose-400">{errorCount} error(es)</strong>
                    </>
                  )}
                </span>
                <span className="text-slate-600 dark:text-slate-300">
                  Instrucciones: <strong>{instructions.length}</strong>
                </span>
                <span className="text-slate-600 dark:text-slate-300">
                  Código: <strong>{totalCodeBytes} B</strong>
                </span>
                <span className="text-slate-600 dark:text-slate-300">
                  Variables: <strong>{variables.length}</strong> ({programRegions.dataByteCount} B)
                </span>
              </div>

              <button
                type="button"
                onClick={onClearConsole}
                disabled={consoleLogs.length === 0}
                className="flex items-center gap-1 px-2 py-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-40 font-sans text-[11px] text-slate-600 dark:text-slate-400 transition-colors"
              >
                <Trash2 className="w-3 h-3" />
                <span>Limpiar consola</span>
              </button>
            </div>

            {/* Compilation / Runtime Error Details */}
            {(validationErrors.length > 0 || runtimeError) && (
              <div className="rounded-lg border border-rose-500/60 bg-rose-50 dark:bg-rose-950/35 p-3 flex flex-col gap-1 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-rose-700 dark:text-rose-400">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Errores de ensamblado / ejecución</span>
                </div>
                {validationErrors.map((err, i) => (
                  <div key={i} className="font-mono text-[11px] text-rose-700 dark:text-rose-300 pl-5">
                    • <strong>Línea {err.line}:</strong> {err.message}
                  </div>
                ))}
                {runtimeError && (
                  <div className="font-mono text-[11px] text-rose-700 dark:text-rose-300 pl-5">
                    • <strong>Ejecución:</strong> {runtimeError}
                  </div>
                )}
              </div>
            )}

            {/* Latest Step Operation Summary */}
            {lastStep && (
              <div className="rounded-lg border border-emerald-500/40 bg-emerald-50/50 dark:bg-emerald-950/20 p-2.5 flex flex-col gap-1.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    <span className="font-bold text-emerald-700 dark:text-emerald-400">
                      Resultado Paso #{lastStep.stepNumber}:
                    </span>
                    <code className="font-mono font-bold bg-slate-200 dark:bg-slate-800 px-1.5 py-0.2 rounded text-[11px]">
                      {lastStep.instructionText}
                    </code>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenComparison}
                    className="flex items-center gap-1 px-2 py-0.5 rounded bg-cyan-500 hover:bg-cyan-600 text-black font-semibold text-[11px] transition-colors"
                  >
                    <GitCompare className="w-3 h-3" />
                    <span>Comparar Estado</span>
                  </button>
                </div>
                <p className="text-[11px] text-slate-700 dark:text-slate-300">{lastStep.explanation}</p>
                {(lastStep.affectedRegisters.length > 0 || lastStep.affectedFlags.length > 0) && (
                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                    {lastStep.affectedRegisters.map(r => (
                      <span
                        key={r.register}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30"
                      >
                        <strong>{r.register}:</strong> {toHex(r.oldValue, 4)}
                        <ArrowRight className="w-2.5 h-2.5" />
                        <strong>{toHex(r.newValue, 4)}</strong>
                      </span>
                    ))}
                    {lastStep.affectedFlags.map(f => (
                      <span
                        key={f.flag}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30"
                      >
                        <strong>{f.flag}:</strong> {f.oldValue ? '1' : '0'}
                        <ArrowRight className="w-2.5 h-2.5" />
                        <strong>{f.newValue ? '1' : '0'}</strong>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Console Output Log */}
            <div className="bg-[#090d16] text-slate-200 rounded-lg border border-slate-800 p-2.5 max-h-56 overflow-y-auto font-mono text-[11px] flex flex-col gap-1">
              {consoleLogs.length === 0 ? (
                <div className="text-slate-500 italic py-4 text-center">
                  Sin mensajes en consola. Presiona &quot;Ensamblar&quot;, &quot;Validar&quot; o &quot;Paso a paso&quot;.
                </div>
              ) : (
                [...consoleLogs].reverse().map(log => (
                  <div
                    key={log.id}
                    className={`flex items-start gap-2 py-1 border-b border-slate-800/60 last:border-0 ${
                      log.type === 'error'
                        ? 'text-rose-400'
                        : log.type === 'success'
                        ? 'text-emerald-400'
                        : log.type === 'warning'
                        ? 'text-amber-400'
                        : log.type === 'step'
                        ? 'text-cyan-300'
                        : 'text-slate-300'
                    }`}
                  >
                    <span className="text-slate-500 shrink-0">[{log.timestamp}]</span>
                    {log.type === 'error' && <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />}
                    {log.type === 'success' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />}
                    {log.type === 'info' && <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-blue-400" />}
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold">{log.message}</div>
                      {log.detail && <div className="text-slate-400 text-[10px] font-sans">{log.detail}</div>}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
