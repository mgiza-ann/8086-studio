/**
 * 8086 Studio - Intel 8086 Simulator
 * Component: HistoryPanel - Step-by-Step Execution Log with Search, Category Filters, CSV Export & Comparison Trigger
 */

import React, { useMemo, useState } from 'react';
import { HistoryStep } from '../../models/HistoryStep';
import { HistoryFilterCategory } from '../../types/workspace';
import { toHex } from '../../utils/Formatters';
import { exportHistoryToCsv } from '../../utils/ExportUtils';
import {
  History,
  GitCompare,
  ArrowRight,
  CornerDownRight,
  Search,
  Download,
} from 'lucide-react';

interface HistoryPanelProps {
  history: HistoryStep[];
  onOpenComparison: () => void;
  embedded?: boolean;
  searchQuery?: string;
  filterCategory?: HistoryFilterCategory;
  onSearchChange?: (q: string) => void;
  onFilterChange?: (cat: HistoryFilterCategory) => void;
}

const JUMP_RE = /^(JMP|JE|JZ|JNE|JNZ|JC|JB|JNC|JAE|JA|JBE|JG|JL|JGE|JLE|LOOP|CALL|RET|INT)\b/i;
const IO_RE = /^(IN|OUT)\b/i;

export const HistoryPanel: React.FC<HistoryPanelProps> = React.memo(
  ({
    history,
    onOpenComparison,
    embedded = false,
    searchQuery,
    filterCategory,
    onSearchChange,
    onFilterChange,
  }) => {
    const [localSearch, setLocalSearch] = useState('');
    const [localFilter, setLocalFilter] = useState<HistoryFilterCategory>('all');

    const activeSearch = searchQuery !== undefined ? searchQuery : localSearch;
    const activeFilter = filterCategory !== undefined ? filterCategory : localFilter;

    const handleSearch = (val: string) => {
      if (onSearchChange) onSearchChange(val);
      else setLocalSearch(val);
    };

    const handleFilter = (cat: HistoryFilterCategory) => {
      if (onFilterChange) onFilterChange(cat);
      else setLocalFilter(cat);
    };

    const filteredHistory = useMemo(() => {
      const q = activeSearch.trim().toLowerCase();
      return history.filter(step => {
        if (activeFilter === 'io' && !IO_RE.test(step.instructionText.trim())) {
          return false;
        }
        if (activeFilter === 'jumps' && !JUMP_RE.test(step.instructionText.trim())) {
          return false;
        }
        if (activeFilter === 'memory' && step.memoryChanges.length === 0) {
          return false;
        }
        if (!q) return true;
        return (
          step.instructionText.toLowerCase().includes(q) ||
          step.explanation.toLowerCase().includes(q) ||
          String(step.line).includes(q) ||
          String(step.stepNumber).includes(q) ||
          step.affectedRegisters.some(r => r.register.toLowerCase().includes(q))
        );
      });
    }, [history, activeSearch, activeFilter]);

    return (
      <div
        className={
          embedded
            ? 'flex flex-col gap-2 font-sans h-full min-h-0'
            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm flex flex-col gap-3 font-sans h-full'
        }
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
          {!embedded ? (
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <History className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Historial de Ejecución ({filteredHistory.length}/{history.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Trazabilidad paso a paso, registros y memoria
                </p>
              </div>
            </div>
          ) : (
            <span className="text-[12px] text-slate-600 dark:text-slate-300 font-medium">
              {filteredHistory.length} de {history.length} paso{history.length !== 1 ? 's' : ''}
            </span>
          )}

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => exportHistoryToCsv(filteredHistory)}
              disabled={filteredHistory.length === 0}
              aria-label="Exportar historial de ejecución a CSV"
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 disabled:opacity-45 text-slate-800 dark:text-slate-200 font-semibold text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              title="Descargar historial en formato CSV"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>CSV</span>
            </button>

            <button
              type="button"
              onClick={onOpenComparison}
              disabled={history.length === 0}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500 hover:bg-cyan-600 disabled:opacity-50 text-black font-semibold text-xs shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              title="Comparar estado inicial vs actual de la máquina"
            >
              <GitCompare className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Comparar</span>
            </button>
          </div>
        </div>

        {/* Search & Filter Row */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <div className="relative flex-1 min-w-[140px]">
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={activeSearch}
              onChange={e => handleSearch(e.target.value)}
              placeholder="Buscar instrucción, registro o línea..."
              aria-label="Buscar en el historial de ejecución"
              className="w-full pl-7 pr-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070d19] text-[12px] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-400"
            />
          </div>

          <div
            role="group"
            aria-label="Filtrar historial por categoría"
            className="flex items-center bg-slate-200 dark:bg-slate-950 p-0.5 rounded-md border border-slate-300 dark:border-slate-700 text-[11px] font-bold"
          >
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: 'io', label: 'IN/OUT' },
                { id: 'jumps', label: 'Saltos' },
                { id: 'memory', label: 'Memoria' },
              ] as const
            ).map(cat => (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleFilter(cat.id)}
                aria-pressed={activeFilter === cat.id}
                className={`px-2 py-0.5 rounded transition-colors ${
                  activeFilter === cat.id
                    ? 'bg-cyan-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* History Items List */}
        <div className="overflow-y-auto flex-1 min-h-0 flex flex-col gap-2 pr-1">
          {filteredHistory.length === 0 ? (
            <div className="text-center py-6 text-slate-400 dark:text-slate-500 text-xs italic">
              {history.length === 0
                ? 'El procesador está listo. Presiona "Ejecutar" o "Paso a paso" para comenzar la simulación.'
                : 'No hay pasos que coincidan con el filtro actual.'}
            </div>
          ) : (
            filteredHistory
              .slice(-120)
              .reverse()
              .map((step, idx) => (
                <div
                  key={step.stepNumber}
                  className={`p-2 rounded-lg border text-xs transition-colors font-mono ${
                    idx === 0
                      ? 'border-emerald-500/50 bg-emerald-50/40 dark:bg-emerald-950/20'
                      : 'border-slate-200 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-950/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1 font-sans">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-emerald-600 dark:text-emerald-400 text-xs">
                        Paso #{step.stepNumber}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                        L{step.line} (IP: {toHex(step.ip, 4)})
                      </span>
                    </div>

                    <span className="font-bold font-mono text-cyan-700 dark:text-cyan-300 bg-cyan-100 dark:bg-cyan-950 px-2 py-0.5 rounded text-[12px]">
                      {step.instructionText}
                    </span>
                  </div>

                  <div className="text-[12px] font-sans text-slate-700 dark:text-slate-300 mb-1.5 flex items-start gap-1">
                    <CornerDownRight className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" aria-hidden="true" />
                    <span>{step.explanation}</span>
                  </div>

                  {step.affectedRegisters.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap mb-1 text-[11px]">
                      <span className="font-sans font-semibold text-slate-500 dark:text-slate-400">
                        Reg:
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
                          <ArrowRight className="w-3 h-3" aria-hidden="true" />
                          <span className="font-bold">{toHex(delta.newValue, 4)}</span>
                        </span>
                      ))}
                    </div>
                  )}

                  {step.affectedFlags.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap mb-1 text-[11px]">
                      <span className="font-sans font-semibold text-slate-500 dark:text-slate-400">
                        Flags:
                      </span>
                      {step.affectedFlags.map(delta => (
                        <span
                          key={delta.flag}
                          className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 flex items-center gap-1 border border-amber-300 dark:border-amber-800"
                        >
                          <span className="font-bold">{delta.flag}:</span>
                          <span>{delta.oldValue ? '1' : '0'}</span>
                          <ArrowRight className="w-3 h-3" aria-hidden="true" />
                          <span className="font-bold">{delta.newValue ? '1' : '0'}</span>
                        </span>
                      ))}
                    </div>
                  )}

                  {step.memoryChanges.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                      <span className="font-sans font-semibold text-slate-500 dark:text-slate-400">
                        Mem:
                      </span>
                      {step.memoryChanges.map(change => (
                        <span
                          key={change.address}
                          className="px-1.5 py-0.5 rounded bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 flex items-center gap-1 border border-purple-300 dark:border-purple-800"
                        >
                          <span>0x{change.address.toString(16).toUpperCase().padStart(5, '0')}:</span>
                          <span className="line-through text-slate-400">{toHex(change.oldValue, 2)}</span>
                          <ArrowRight className="w-3 h-3" aria-hidden="true" />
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
  }
);

HistoryPanel.displayName = 'HistoryPanel';
