/**
 * 8086 Studio - Intel 8086 Simulator
 * Component: MachineCodeListingPanel - Classic EMU8086 Side-by-Side Machine Code & Disassembler Panel
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Instruction } from '../../models/Instruction';
import { Memory } from '../../models/Memory';
import { Disassembler } from '../../core/Disassembler';
import { ParseError } from '../../core/Parser';
import { formatAddress, formatPhysicalAddress, toHex } from '../../utils/Formatters';
import { Binary, Play, CheckCircle2, Cpu, AlertTriangle, Layers } from 'lucide-react';

interface MachineCodeListingPanelProps {
  instructions: Instruction[];
  csSegment: number;
  executedLine: number | null;
  nextLine: number | null;
  selectedLine?: number | null;
  onSelectLine?: (line: number) => void;
  validationErrors: ParseError[];
}

export const MachineCodeListingPanel: React.FC<MachineCodeListingPanelProps> = ({
  instructions,
  csSegment,
  executedLine,
  nextLine,
  selectedLine = null,
  onSelectLine,
  validationErrors,
}) => {
  const [showBinary, setShowBinary] = useState<boolean>(false);
  const [localSelectedId, setLocalSelectedId] = useState<number | null>(null);
  const activeRowRef = useRef<HTMLTableRowElement | null>(null);

  // Disassemble every assembled instruction from its actual machine code bytes
  const disassembledRows = useMemo(() => {
    return instructions.map(inst => {
      const disasm = Disassembler.disassembleOne(inst.machineCode, inst.byteOffset);
      return {
        inst,
        disasm,
        physical: Memory.toPhysicalAddress(csSegment, inst.byteOffset),
      };
    });
  }, [instructions, csSegment]);

  // Auto-scroll to next instruction when stepping
  useEffect(() => {
    if (activeRowRef.current) {
      activeRowRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [nextLine, executedLine]);

  // Determine which instruction to inspect in the byte-level disassembler bar
  const inspectedRow = useMemo(() => {
    if (selectedLine !== null) {
      const byLine = disassembledRows.find(r => r.inst.line === selectedLine);
      if (byLine) return byLine;
    }
    if (localSelectedId !== null) {
      const found = disassembledRows.find(r => r.inst.id === localSelectedId);
      if (found) return found;
    }
    const nextMatch = disassembledRows.find(r => r.inst.line === nextLine);
    if (nextMatch) return nextMatch;
    const execMatch = disassembledRows.find(r => r.inst.line === executedLine);
    if (execMatch) return execMatch;
    return disassembledRows[0] || null;
  }, [disassembledRows, selectedLine, localSelectedId, nextLine, executedLine]);

  const totalBytes = instructions.reduce((sum, i) => sum + i.machineCode.length, 0);

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm flex flex-col h-full font-sans">
      {/* Header */}
      <div className="bg-slate-50 dark:bg-slate-950 p-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
            <Binary className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <span>Código Máquina y Desensamblador</span>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-700 dark:text-amber-400">
                EMU8086
              </span>
            </h2>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
              CS={toHex(csSegment, 4)} • {instructions.length} inst. • {totalBytes} B
            </p>
          </div>
        </div>

        {/* Toggle Binary Display */}
        <div className="flex items-center bg-slate-100 dark:bg-slate-900 p-0.5 rounded-lg border border-slate-200 dark:border-slate-800 text-[10px] font-mono">
          <button
            onClick={() => setShowBinary(false)}
            className={`px-2 py-0.5 rounded transition-colors ${
              !showBinary
                ? 'bg-amber-500 text-black font-bold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            HEX
          </button>
          <button
            onClick={() => setShowBinary(true)}
            className={`px-2 py-0.5 rounded transition-colors ${
              showBinary
                ? 'bg-amber-500 text-black font-bold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            HEX+BIN
          </button>
        </div>
      </div>

      {/* Machine Code Listing Table */}
      <div className="flex-1 overflow-auto min-h-[240px]">
        {validationErrors.length > 0 ? (
          <div className="p-4 flex flex-col items-center justify-center text-center h-full gap-2 text-xs text-rose-600 dark:text-rose-400">
            <AlertTriangle className="w-6 h-6" />
            <div className="font-bold">Error al ensamblar ({validationErrors.length})</div>
            <div className="font-mono text-[11px] text-slate-600 dark:text-slate-400 max-w-xs">
              Línea {validationErrors[0].line}: {validationErrors[0].message}
            </div>
          </div>
        ) : disassembledRows.length === 0 ? (
          <div className="p-6 text-center text-slate-400 dark:text-slate-500 text-xs italic flex flex-col items-center justify-center h-full gap-2">
            <Cpu className="w-6 h-6 opacity-40" />
            <span>Escribe instrucciones en el editor o pulsa &quot;Ensamblar&quot; para generar el código máquina.</span>
          </div>
        ) : (
          <table className="w-full text-left font-mono text-[11px] border-collapse">
            <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-slate-950 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-1.5 px-1.5 text-center w-6" title="Estado de ejecución">
                  Est
                </th>
                <th className="py-1.5 px-2">Dirección</th>
                <th className="py-1.5 px-2">Código HEX</th>
                <th className="py-1.5 px-2">Desensamblado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {disassembledRows.map(row => {
                const { inst, disasm, physical } = row;
                const isNext = inst.line === nextLine;
                const isExecuted = inst.line === executedLine && !isNext;
                const isSelected = inspectedRow?.inst.id === inst.id;

                return (
                  <tr
                    key={inst.id}
                    ref={isNext ? activeRowRef : undefined}
                    onClick={() => {
                      setLocalSelectedId(inst.id);
                      onSelectLine?.(inst.line);
                    }}
                    title={`Línea ${inst.line} | Lógica: ${formatAddress(csSegment, inst.byteOffset)} | Física: ${formatPhysicalAddress(physical)} | Fuente: ${inst.rawText}`}
                    className={`cursor-pointer transition-colors ${
                      isNext
                        ? 'bg-blue-500/20 dark:bg-blue-950/60 border-l-4 border-l-blue-500'
                        : isExecuted
                        ? 'bg-emerald-500/20 dark:bg-emerald-950/50 border-l-4 border-l-emerald-500'
                        : selectedLine === inst.line
                        ? 'bg-amber-500/20 dark:bg-amber-950/40 border-l-4 border-l-amber-500'
                        : isSelected
                        ? 'bg-amber-500/10 dark:bg-amber-950/25'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    {/* Execution Status Glyph */}
                    <td className="py-1.5 px-1.5 text-center">
                      {isNext ? (
                        <Play className="w-3 h-3 text-blue-500 fill-current inline" />
                      ) : isExecuted ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 inline" />
                      ) : (
                        <span className="text-[10px] text-slate-400">L{inst.line}</span>
                      )}
                    </td>

                    {/* Address (OffsetH + Physical) */}
                    <td className="py-1.5 px-2 whitespace-nowrap">
                      <span className="font-bold text-slate-700 dark:text-slate-200">
                        {toHex(inst.byteOffset, 4, true)}
                      </span>
                      <span className="text-[9px] text-slate-400 block leading-tight">
                        {formatPhysicalAddress(physical)}
                      </span>
                    </td>

                    {/* Machine Code Bytes */}
                    <td className="py-1.5 px-2">
                      <div className="flex flex-wrap gap-1">
                        {inst.machineCode.map((b, idx) => (
                          <span
                            key={idx}
                            className={`px-1 py-0.2 rounded font-bold text-[11px] ${
                              idx === 0
                                ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {(b & 0xFF).toString(16).toUpperCase().padStart(2, '0')}
                          </span>
                        ))}
                      </div>
                      {showBinary && (
                        <div className="text-[9px] text-slate-400 mt-0.5 leading-tight break-all">
                          {inst.machineCodeBin}
                        </div>
                      )}
                    </td>

                    {/* Disassembled Instruction */}
                    <td className="py-1.5 px-2 whitespace-nowrap">
                      {inst.label && (
                        <span className="text-fuchsia-600 dark:text-fuchsia-400 font-bold text-[10px] block leading-tight">
                          {inst.label}:
                        </span>
                      )}
                      <span className="font-bold text-cyan-700 dark:text-cyan-400">
                        {disasm.mnemonic}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Byte-by-Byte Disassembler Inspector Footer */}
      {inspectedRow && (
        <div className="bg-slate-50 dark:bg-slate-950/90 border-t border-slate-200 dark:border-slate-800 p-2.5 flex flex-col gap-1.5 text-xs">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-amber-500" />
              <span>Desglose de bytes:</span>
              <code className="font-mono text-cyan-600 dark:text-cyan-400">
                {inspectedRow.disasm.mnemonic}
              </code>
            </span>
            <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
              {formatAddress(csSegment, inspectedRow.inst.byteOffset)} ({inspectedRow.inst.machineCode.length} B)
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {inspectedRow.disasm.annotations.map((ann, i) => (
              <div
                key={i}
                className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col text-[10px] font-mono"
              >
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-amber-600 dark:text-amber-400">{ann.hex}</span>
                  <span className="px-1 py-0.2 rounded bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 font-sans font-semibold text-[9px]">
                    {ann.role}
                  </span>
                </div>
                <span className="text-[9px] text-slate-500 dark:text-slate-400 font-sans mt-0.5">
                  {ann.detail}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
