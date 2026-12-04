/**
 * 8086 Studio - Intel 8086 Simulator
 * Component: HistoryPanel - Step-by-Step Execution Log with Explanations & Comparison Trigger
 */

import React from 'react';
import { HistoryStep } from '../../models/HistoryStep';
import { toHex } from '../../utils/Formatters';
import { History, GitCompare, ArrowRight, CornerDownRight, CheckCircle2 } from 'lucide-react';

interface HistoryPanelProps {
  history: HistoryStep[];
  onOpenComparison: () => void;
  embedded?: boolean;
}

export const HistoryPanel: React.FC<HistoryPanelProps> = ({ history, onOpenComparison, embedded = false }) => {
  return (
    <div
      className={
        embedded
          ? 'flex flex-col gap-2.5 font-sans'
          : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm flex flex-col gap-3 font-sans h-full'
      }
    >
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
        {!embedded ? (
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <History className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Historial de Ejecución ({history.length} pasos)
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Trazabilidad paso a paso, registros y memoria
              </p>
            </div>
          </div>
        ) : (
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Registro cronológico de instrucciones ejecutadas ({history.length} paso{history.length !== 1 ? 's' : ''})
          </span>
        )}

        {/* State Comparison Button */}
        <button
          onClick={onOpenComparison}
          disabled={history.length === 0}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-500 hover:bg-cyan-600 disabled:opacity-50 text-black font-semibold text-xs shadow-sm transition-colors"
          title="Comparar estado inicial vs actual de la máquina"
        >
          <GitCompare className="w-3.5 h-3.5" />
          <span>Comparar Estados</span>
        </button>
      </div>

      {/* History Items List */}
      <div className="overflow-y-auto max-h-80 flex flex-col gap-2 pr-1">
        {history.length === 0 ? (
          <div className="text-center py-8 text-slate-400 dark:text-slate-500 text-xs italic">
            El procesador está listo. Presiona "Ejecutar" o "Paso a paso" para comenzar la simulación.
          </div>
        ) : (
          history.map((step, idx) => (
            <div
              key={step.stepNumber}
              className={`p-2.5 rounded-lg border text-xs transition-colors font-mono ${
                idx === history.length - 1
                  ? 'border-emerald-500/50 bg-emerald-50/40 dark:bg-emerald-950/20'
                  : 'border-slate-200 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-950/40'
              }`}
            >
              {/* Step info row */}
              <div className="flex items-center justify-between mb-1 font-sans">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-emerald-600 dark:text-emerald-400 text-xs">
                    Paso #{step.stepNumber}
                  </span>
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">
                    Línea {step.line} (IP: {toHex(step.ip, 4)})
                  </span>
                </div>

                <span className="font-bold font-mono text-cyan-600 dark:text-cyan-400 bg-cyan-100 dark:bg-cyan-950 px-2 py-0.5 rounded text-[11px]">
                  {step.instructionText}
                </span>
              </div>

              {/* Natural language explanation */}
              <div className="text-[11px] font-sans text-slate-700 dark:text-slate-300 mb-2 flex items-start gap-1">
                <CornerDownRight className="w-3 h-3 text-slate-400 mt-0.5 shrink-0" />
                <span>{step.explanation}</span>
              </div>

              {/* Detailed Deltas: Registers */}
              {step.affectedRegisters.length > 0 && (
                <div className="flex items-center gap-2 flex-wrap mb-1 text-[11px]">
                  <span className="font-sans text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                    Registros:
                  </span>
                  {step.affectedRegisters.map(delta => (
                    <span
                      key={delta.register}
                      className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 flex items-center gap-1 border border-emerald-300 dark:border-emerald-800"
                    >
                      <span className="font-bold">{delta.register}:</span>
                      <span className="line-through text-slate-400 dark:text-slate-500">
                        {toHex(delta.oldValue, 4)}
                      </span>
                      <ArrowRight className="w-2.5 h-2.5" />
                      <span className="font-bold">{toHex(delta.newValue, 4)}</span>
                    </span>
                  ))}
                </div>
              )}

              {/* Detailed Deltas: Flags */}
              {step.affectedFlags.length > 0 && (
                <div className="flex items-center gap-2 flex-wrap mb-1 text-[11px]">
                  <span className="font-sans text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                    Banderas:
                  </span>
                  {step.affectedFlags.map(delta => (
                    <span
                      key={delta.flag}
                      className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 flex items-center gap-1 border border-amber-300 dark:border-amber-800"
                    >
                      <span className="font-bold">{delta.flag}:</span>
                      <span>{delta.oldValue ? '1' : '0'}</span>
                      <ArrowRight className="w-2.5 h-2.5" />
                      <span className="font-bold">{delta.newValue ? '1' : '0'}</span>
                    </span>
                  ))}
                </div>
              )}

              {/* Detailed Deltas: Memory */}
              {step.memoryChanges.length > 0 && (
                <div className="flex items-center gap-2 flex-wrap text-[11px]">
                  <span className="font-sans text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                    Memoria:
                  </span>
                  {step.memoryChanges.map(change => (
                    <span
                      key={change.address}
                      className="px-1.5 py-0.5 rounded bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 flex items-center gap-1 border border-purple-300 dark:border-purple-800"
                    >
                      <span>0x{change.address.toString(16).toUpperCase().padStart(5, '0')}:</span>
                      <span className="line-through text-slate-400">{toHex(change.oldValue, 2)}</span>
                      <ArrowRight className="w-2.5 h-2.5" />
                      <span className="font-bold">{toHex(change.newValue, 2)}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
