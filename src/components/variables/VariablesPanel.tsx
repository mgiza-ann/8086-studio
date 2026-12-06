/**
 * 8086 Studio - Intel 8086 Simulator
 * Component: VariablesPanel - Real-Time DB/DW Variables Inspector synced with 1 MiB Memory
 */

import React from 'react';
import { VariableSymbol } from '../../core/SymbolTable';
import { Memory } from '../../models/Memory';
import { Registers } from '../../models/Registers';
import { toHex, toDec, toBin, formatAddress, formatPhysicalAddress } from '../../utils/Formatters';
import { Variable, MapPin, ExternalLink, Sparkles } from 'lucide-react';

interface VariablesPanelProps {
  variables: VariableSymbol[];
  memory: Memory;
  registers: Registers;
  memoryVersion: number;
  compact?: boolean;
  onLocateInMemory: (segment: number, offset: number) => void;
  onOpenFloatingWindow?: () => void;
}

export const VariablesPanel: React.FC<VariablesPanelProps> = ({
  variables,
  memory,
  registers,
  memoryVersion: _memoryVersion,
  compact = false,
  onLocateInMemory,
  onOpenFloatingWindow,
}) => {
  const dsVal = registers.get('DS');

  return (
    <div className="flex flex-col gap-2.5 font-sans">
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-teal-500/10 text-teal-600 dark:text-teal-400">
              <Variable className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Visor de Variables ({variables.length})
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Lectura en tiempo real desde la memoria del segmento de datos (DS = {toHex(dsVal, 4)})
              </p>
            </div>
          </div>

          {onOpenFloatingWindow && (
            <button
              onClick={onOpenFloatingWindow}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs shadow-sm transition-colors"
              title="Abrir como ventana flotante compacta estilo EMU8086"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Ventana compacta EMU8086</span>
            </button>
          )}
        </div>
      )}

      {variables.length === 0 ? (
        <div className="text-center py-6 px-3 text-slate-400 dark:text-slate-500 text-xs italic border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
          No hay variables declaradas en este programa. Declara variables usando{' '}
          <code className="font-mono text-teal-600 dark:text-teal-400 not-italic">dataA DB 5</code> o{' '}
          <code className="font-mono text-teal-600 dark:text-teal-400 not-italic">numero DW 250</code>.
        </div>
      ) : (
        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
          <table className="w-full text-left font-mono text-[11px] border-collapse">
            <thead>
              <tr className="bg-slate-100 dark:bg-slate-950 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <th className="py-1.5 px-2 font-semibold">Nombre</th>
                <th className="py-1.5 px-2 font-semibold">Tipo</th>
                <th className="py-1.5 px-2 font-semibold">Dirección</th>
                <th className="py-1.5 px-2 font-semibold">HEX</th>
                <th className="py-1.5 px-2 font-semibold">DEC</th>
                <th className="py-1.5 px-2 font-semibold">BIN</th>
                <th className="py-1.5 px-2 font-semibold text-right">Memoria</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {variables.map(v => {
                const segVal = registers.get(v.segment);
                const physical = Memory.toPhysicalAddress(segVal, v.offset);
                const isWord = v.type === 'DW';
                const currentValue = isWord
                  ? memory.readWord(physical)
                  : memory.readByte(physical);

                const isRecent =
                  memory.isRecentlyModified(physical) ||
                  (isWord && memory.isRecentlyModified((physical + 1) & 0xFFFFF));
                const isEverMod =
                  memory.isEverModified(physical) ||
                  (isWord && memory.isEverModified((physical + 1) & 0xFFFFF));

                // Read extra elements if array (e.g., nums DB 10, 20, 30)
                const extraElements =
                  v.elementCount > 1
                    ? Array.from({ length: Math.min(v.elementCount, 6) }).map((_, idx) => {
                        const elemPhys = Memory.toPhysicalAddress(segVal, (v.offset + idx * v.elementSize) & 0xFFFF);
                        return isWord ? memory.readWord(elemPhys) : memory.readByte(elemPhys);
                      })
                    : null;

                return (
                  <tr
                    key={`${v.name}_${v.offset}`}
                    onClick={() => onLocateInMemory(segVal, v.offset)}
                    title={`Clic para localizar ${v.originalName} en Memoria (${formatAddress(segVal, v.offset)} -> ${formatPhysicalAddress(physical)})`}
                    className={`cursor-pointer transition-colors ${
                      isRecent
                        ? 'bg-purple-500/20 dark:bg-purple-950/60 border-l-4 border-l-purple-500'
                        : isEverMod
                        ? 'bg-teal-500/10 dark:bg-teal-950/30 border-l-4 border-l-teal-500'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    {/* Variable Name */}
                    <td className="py-1.5 px-2 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-slate-900 dark:text-slate-100">
                          {v.originalName}
                        </span>
                        {v.elementCount > 1 && (
                          <span className="text-[9px] px-1 rounded bg-slate-200 dark:bg-slate-800 text-slate-500">
                            [{v.elementCount}]
                          </span>
                        )}
                        {isRecent && (
                          <span className="inline-flex items-center gap-0.5 text-[9px] font-sans font-bold px-1 py-0.2 rounded bg-purple-600 text-white">
                            <Sparkles className="w-2.5 h-2.5" />
                            Modif.
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Type Badge (DB vs DW) */}
                    <td className="py-1.5 px-2 whitespace-nowrap">
                      <span
                        className={`px-1.5 py-0.5 rounded font-bold text-[10px] ${
                          isWord
                            ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30'
                            : 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border border-teal-500/30'
                        }`}
                      >
                        {v.type} ({isWord ? '16b' : '8b'})
                      </span>
                    </td>

                    {/* Logical & Physical Address */}
                    <td className="py-1.5 px-2 whitespace-nowrap">
                      <div className="font-bold text-slate-700 dark:text-slate-200">
                        {formatAddress(segVal, v.offset)}
                      </div>
                      <div className="text-[9px] text-slate-400">
                        {formatPhysicalAddress(physical)}
                      </div>
                    </td>

                    {/* HEX Value */}
                    <td className="py-1.5 px-2 font-bold text-cyan-600 dark:text-cyan-400 whitespace-nowrap">
                      {toHex(currentValue, isWord ? 4 : 2)}
                      {extraElements && (
                        <div className="text-[9px] text-slate-400 font-normal">
                          [{extraElements.map(x => toHex(x, isWord ? 4 : 2, false)).join(', ')}
                          {v.elementCount > 6 ? '…' : ''}]
                        </div>
                      )}
                    </td>

                    {/* DEC Value */}
                    <td className="py-1.5 px-2 text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      <span className="font-bold">{toDec(currentValue, isWord ? 16 : 8, false)}</span>
                      <span className="text-[10px] text-slate-400 ml-1">
                        (s:{toDec(currentValue, isWord ? 16 : 8, true)})
                      </span>
                    </td>

                    {/* BIN Value */}
                    <td className="py-1.5 px-2 text-amber-600 dark:text-amber-400 text-[10px] whitespace-nowrap">
                      {toBin(currentValue, isWord ? 16 : 8, true)}
                    </td>

                    {/* Locate in Memory Button */}
                    <td className="py-1.5 px-2 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          onLocateInMemory(segVal, v.offset);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-purple-500/15 hover:bg-purple-600 hover:text-white text-purple-700 dark:text-purple-300 font-sans text-[10px] font-semibold transition-colors"
                        title="Localizar dirección en el visor de Memoria"
                      >
                        <MapPin className="w-3 h-3" />
                        <span>Ver</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
