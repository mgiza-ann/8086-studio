/**
 * 8086 Studio - Intel 8086 Simulator
 * Component: StateComparisonModal - Compares Initial vs Current / Final State of the Processor
 */

import React from 'react';
import { Registers, RegisterName } from '../../models/Registers';
import { Flags, FlagName, FLAG_NAMES } from '../../models/Flags';
import { Memory } from '../../models/Memory';
import { toHex } from '../../utils/Formatters';
import { X, GitCompare, ArrowRight } from 'lucide-react';

interface StateComparisonModalProps {
  isOpen: boolean;
  onClose: () => void;
  registers: Registers;
  flags: Flags;
  memory: Memory;
  stepCount: number;
}

export const StateComparisonModal: React.FC<StateComparisonModalProps> = ({
  isOpen,
  onClose,
  registers,
  flags,
  memory,
  stepCount,
}) => {
  if (!isOpen) return null;

  const compareRegs: RegisterName[] = ['AX', 'BX', 'CX', 'DX', 'SP', 'BP', 'SI', 'DI', 'IP', 'CS', 'DS', 'SS', 'ES'];
  const modifiedAddrs = memory.getModifiedAddresses();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-3xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden font-sans">
        {/* Modal Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
              <GitCompare className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Comparación de Estado Inicial vs Estado Actual
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Resumen de transformaciones tras {stepCount} paso{stepCount !== 1 ? 's' : ''} de ejecución
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 overflow-y-auto flex flex-col gap-5 text-xs font-mono">
          {/* 1. Registers Comparison */}
          <div>
            <h3 className="font-sans font-bold text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
              Registros Intel 8086
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {compareRegs.map(reg => {
                const initial = registers.getInitial(reg);
                const current = registers.get(reg);
                const changed = initial !== current;

                return (
                  <div
                    key={reg}
                    className={`p-2 rounded-lg border flex items-center justify-between ${
                      changed
                        ? 'border-emerald-500/60 bg-emerald-50/50 dark:bg-emerald-950/30'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40'
                    }`}
                  >
                    <span className="font-bold text-cyan-600 dark:text-cyan-400">{reg}:</span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-400">{toHex(initial, 4)}</span>
                      <ArrowRight className="w-3 h-3 text-slate-400" />
                      <span className={`font-bold ${changed ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-700 dark:text-slate-300'}`}>
                        {toHex(current, 4)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 2. Flags Comparison */}
          <div>
            <h3 className="font-sans font-bold text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
              Banderas (FLAGS)
            </h3>
            <div className="grid grid-cols-3 sm:grid-cols-9 gap-1.5">
              {FLAG_NAMES.map(flag => {
                const current = flags.get(flag);
                return (
                  <div
                    key={flag}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 flex flex-col items-center justify-center text-center"
                  >
                    <span className="font-bold text-[11px] text-slate-700 dark:text-slate-300">{flag}</span>
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded mt-1 ${
                        current ? 'bg-cyan-500 text-black' : 'bg-slate-200 dark:bg-slate-800 text-slate-400'
                      }`}
                    >
                      {current ? '1' : '0'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3. Memory Changes */}
          <div>
            <h3 className="font-sans font-bold text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
              Posiciones de Memoria Modificadas ({modifiedAddrs.length})
            </h3>
            {modifiedAddrs.length === 0 ? (
              <p className="text-slate-400 dark:text-slate-500 italic font-sans text-xs">
                No se han modificado posiciones en la memoria durante la ejecución.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-40 overflow-y-auto">
                {modifiedAddrs.map(addr => {
                  const val = memory.readByte(addr);
                  return (
                    <div
                      key={addr}
                      className="p-1.5 rounded border border-purple-400/50 bg-purple-50 dark:bg-purple-950/30 flex items-center justify-between text-[11px]"
                    >
                      <span className="text-slate-500 dark:text-slate-400">0x{addr.toString(16).toUpperCase().padStart(5, '0')}</span>
                      <span className="font-bold text-purple-600 dark:text-purple-400">{toHex(val, 2)}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold text-xs transition-colors"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
