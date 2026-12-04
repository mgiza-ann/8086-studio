/**
 * 8086 Studio - Intel 8086 Simulator
 * Component: ResultsDebugPanel - Section 5: Machine Code (HEX/BIN), Console & Errors, Execution Trace
 */

import React, { useState, useEffect } from 'react';
import { Instruction } from '../../models/Instruction';
import { HistoryStep } from '../../models/HistoryStep';
import { ParseError } from '../../core/Parser';
import { ConsoleLogEntry } from '../../controllers/SimulatorController';
import { Memory } from '../../models/Memory';
import { formatAddress, formatPhysicalAddress, toHex } from '../../utils/Formatters';
import { HistoryPanel } from '../history/HistoryPanel';
import {
  Terminal,
  Binary,
  History as HistoryIcon,
  AlertTriangle,
  CheckCircle2,
  Play,
  Trash2,
  Info,
  ArrowRight,
  GitCompare,
} from 'lucide-react';

interface ResultsDebugPanelProps {
  instructions: Instruction[];
  csSegment: number;
  executedLine: number | null;
  nextLine: number | null;
  lastStep: HistoryStep | null;
  history: HistoryStep[];
  consoleLogs: ConsoleLogEntry[];
  validationErrors: ParseError[];
  runtimeError?: string;
  onClearConsole: () => void;
  onOpenComparison: () => void;
}

export const ResultsDebugPanel: React.FC<ResultsDebugPanelProps> = ({
  instructions,
  csSegment,
  executedLine,
  nextLine,
  lastStep,
  history,
  consoleLogs,
  validationErrors,
  runtimeError,
  onClearConsole,
  onOpenComparison,
}) => {
  const [activeTab, setActiveTab] = useState<'machine-code' | 'console' | 'history'>('machine-code');

  // Auto-switch to Console tab when compilation or runtime errors occur
  useEffect(() => {
    if (validationErrors.length > 0 || runtimeError) {
      setActiveTab('console');
    }
  }, [validationErrors.length, runtimeError]);

  const totalBytes = instructions.reduce((sum, inst) => sum + inst.machineCode.length, 0);
  const errorCount = validationErrors.length + (runtimeError ? 1 : 0);

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm flex flex-col gap-3 font-sans">
      {/* Header & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <Terminal className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Resultados y Depuración
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Código máquina Intel 8086, consola de mensajes, errores y trazabilidad
            </p>
          </div>
        </div>

        {/* Sub-tabs */}
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-950 p-0.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs flex-wrap">
          <button
            onClick={() => setActiveTab('machine-code')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-colors font-semibold ${
              activeTab === 'machine-code'
                ? 'bg-cyan-500 text-black shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Binary className="w-3.5 h-3.5" />
            <span>Código Máquina ({instructions.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('console')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-colors font-semibold ${
              activeTab === 'console'
                ? errorCount > 0
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>Consola y Errores</span>
            {errorCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px] font-bold">
                {errorCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('history')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-colors font-semibold ${
              activeTab === 'history'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <HistoryIcon className="w-3.5 h-3.5" />
            <span>Seguimiento ({history.length})</span>
          </button>
        </div>
      </div>

      {/* TAB 1: Machine Code & Assembled Instructions */}
      {activeTab === 'machine-code' && (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <span>
              Traducción a código máquina Intel 8086 en segmento de código{' '}
              <strong className="font-mono text-cyan-600 dark:text-cyan-400">CS = {toHex(csSegment, 4)}</strong>
            </span>
            <span className="font-mono">
              Total: <strong>{instructions.length}</strong> inst. • <strong>{totalBytes}</strong> bytes
            </span>
          </div>

          {instructions.length === 0 ? (
            <div className="text-center py-8 text-slate-400 dark:text-slate-500 text-xs italic border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
              {validationErrors.length > 0
                ? 'Existen errores de compilación. Revisa la pestaña "Consola y Errores".'
                : 'Escribe instrucciones ensamblador en el editor para visualizar el código máquina generado.'}
            </div>
          ) : (
            <div className="overflow-x-auto max-h-72 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-lg">
              <table className="w-full text-left font-mono text-[11px] border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-slate-950 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-1.5 px-2 text-center w-8">Est.</th>
                    <th className="py-1.5 px-2">Lín</th>
                    <th className="py-1.5 px-2">CS:IP (Física)</th>
                    <th className="py-1.5 px-2">Instrucción Ensamblada</th>
                    <th className="py-1.5 px-2">Código Máquina (HEX)</th>
                    <th className="py-1.5 px-2">Código Máquina (BIN)</th>
                    <th className="py-1.5 px-2 text-right">Tam.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {instructions.map(inst => {
                    const isNext = inst.line === nextLine;
                    const isExecuted = inst.line === executedLine && !isNext;
                    const phys = Memory.toPhysicalAddress(csSegment, inst.byteOffset);

                    return (
                      <tr
                        key={inst.id}
                        className={`transition-colors ${
                          isNext
                            ? 'bg-blue-500/15 dark:bg-blue-950/50 border-l-4 border-l-blue-500'
                            : isExecuted
                            ? 'bg-emerald-500/15 dark:bg-emerald-950/40 border-l-4 border-l-emerald-500'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/30'
                        }`}
                      >
                        <td className="py-1.5 px-2 text-center">
                          {isNext ? (
                            <span title="Próxima instrucción a ejecutar">
                              <Play className="w-3 h-3 text-blue-500 fill-current inline" />
                            </span>
                          ) : isExecuted ? (
                            <span title="Última instrucción ejecutada">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 inline" />
                            </span>
                          ) : (
                            <span className="text-slate-300 dark:text-slate-700">·</span>
                          )}
                        </td>
                        <td className="py-1.5 px-2 text-slate-400">L{inst.line}</td>
                        <td className="py-1.5 px-2 whitespace-nowrap">
                          <span className="font-bold text-slate-700 dark:text-slate-200">
                            {formatAddress(csSegment, inst.byteOffset)}
                          </span>
                          <span className="text-[10px] text-slate-400 ml-1">
                            ({formatPhysicalAddress(phys)})
                          </span>
                        </td>
                        <td className="py-1.5 px-2 whitespace-nowrap">
                          {inst.label && (
                            <span className="text-fuchsia-600 dark:text-fuchsia-400 font-bold mr-1.5">
                              {inst.label}:
                            </span>
                          )}
                          <span className="font-bold text-cyan-700 dark:text-cyan-400">
                            {inst.rawText.split(';')[0].trim()}
                          </span>
                        </td>
                        <td className="py-1.5 px-2 font-bold text-amber-600 dark:text-amber-400 whitespace-nowrap">
                          {inst.machineCodeHex}
                        </td>
                        <td className="py-1.5 px-2 text-[10px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {inst.machineCodeBin}
                        </td>
                        <td className="py-1.5 px-2 text-right text-slate-400 whitespace-nowrap">
                          {inst.machineCode.length} B
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Console, Compilation Errors & Current Operation Result */}
      {activeTab === 'console' && (
        <div className="flex flex-col gap-3">
          {/* Compilation / Runtime Error Banner */}
          {(validationErrors.length > 0 || runtimeError) && (
            <div className="rounded-lg border border-rose-500/60 bg-rose-50 dark:bg-rose-950/35 p-3 flex flex-col gap-1.5 text-xs">
              <div className="flex items-center gap-1.5 font-bold text-rose-700 dark:text-rose-400">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Errores detectados ({errorCount})</span>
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

          {/* Last Operation Result Summary */}
          {lastStep && (
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-50/50 dark:bg-emerald-950/20 p-2.5 flex flex-col gap-1.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  <span className="font-bold text-emerald-700 dark:text-emerald-400">
                    Resultado del Paso #{lastStep.stepNumber}
                  </span>
                  <code className="font-mono font-bold bg-slate-200 dark:bg-slate-800 px-1.5 py-0.2 rounded text-[11px]">
                    {lastStep.instructionText}
                  </code>
                </div>
                <button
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

          {/* Console Log Stream */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>Mensajes de compilación y ejecución ({consoleLogs.length})</span>
              <button
                onClick={onClearConsole}
                disabled={consoleLogs.length === 0}
                className="flex items-center gap-1 px-2 py-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors"
              >
                <Trash2 className="w-3 h-3" />
                <span>Limpiar consola</span>
              </button>
            </div>

            <div className="bg-[#090d16] text-slate-200 rounded-lg border border-slate-800 p-2.5 max-h-56 overflow-y-auto font-mono text-[11px] flex flex-col gap-1">
              {consoleLogs.length === 0 ? (
                <div className="text-slate-500 italic py-4 text-center">
                  Sin mensajes en consola. Presiona "Validar", "Paso a paso" o "Ejecutar".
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
        </div>
      )}

      {/* TAB 3: Step-by-step Execution Trace / History */}
      {activeTab === 'history' && (
        <HistoryPanel history={history} onOpenComparison={onOpenComparison} embedded />
      )}
    </div>
  );
};
