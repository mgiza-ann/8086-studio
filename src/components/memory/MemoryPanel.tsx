/**
 * 8086 Studio - Intel 8086 Simulator
 * Component: MemoryPanel - 1 MiB Addressable Memory with Segment:Offset Navigation & Stack Visualizer
 */

import React, { useState, useMemo } from 'react';
import { Memory, TOTAL_MEMORY_SIZE } from '../../models/Memory';
import { Registers } from '../../models/Registers';
import { toHex, formatAddress, formatPhysicalAddress } from '../../utils/Formatters';
import { Database, Search, Layers, ChevronLeft, ChevronRight, CornerDownRight } from 'lucide-react';

interface MemoryPanelProps {
  memory: Memory;
  registers: Registers;
}

const BYTES_PER_ROW = 16;
const ROWS_PER_PAGE = 16; // 256 bytes per page for super fast DOM rendering

export const MemoryPanel: React.FC<MemoryPanelProps> = ({ memory, registers }) => {
  const [activeTab, setActiveTab] = useState<'grid' | 'stack'>('grid');

  // Navigation state: current start offset in segment
  const [segmentInput, setSegmentInput] = useState<string>(toHex(registers.get('DS'), 4, false));
  const [offsetInput, setOffsetInput] = useState<string>('0000');
  const [currentBasePhysical, setCurrentBasePhysical] = useState<number>(() => {
    return Memory.toPhysicalAddress(registers.get('DS'), 0x0000);
  });

  // Handle address jump
  const handleJump = (segStr: string, offStr: string) => {
    let seg = parseInt(segStr, 16);
    let off = parseInt(offStr, 16);
    if (isNaN(seg)) seg = 0;
    if (isNaN(off)) off = 0;
    seg = seg & 0xFFFF;
    off = off & 0xFFFF;

    const physical = Memory.toPhysicalAddress(seg, off);
    // Align to 16-byte boundary
    setCurrentBasePhysical(physical & ~0xF);
  };

  const handleQuickJump = (segmentName: 'CS' | 'DS' | 'SS', offsetReg?: 'IP' | 'SP') => {
    const segVal = registers.get(segmentName);
    const offVal = offsetReg ? registers.get(offsetReg) : 0;
    setSegmentInput(toHex(segVal, 4, false));
    setOffsetInput(toHex(offVal, 4, false));
    handleJump(toHex(segVal, 4, false), toHex(offVal, 4, false));
  };

  const handlePrevPage = () => {
    setCurrentBasePhysical(prev => Math.max(0, prev - (BYTES_PER_ROW * ROWS_PER_PAGE)));
  };

  const handleNextPage = () => {
    setCurrentBasePhysical(prev => Math.min(TOTAL_MEMORY_SIZE - (BYTES_PER_ROW * ROWS_PER_PAGE), prev + (BYTES_PER_ROW * ROWS_PER_PAGE)));
  };

  // Slice memory data for the current page
  const pageData = useMemo(() => {
    return memory.getRange(currentBasePhysical, BYTES_PER_ROW * ROWS_PER_PAGE);
  }, [memory, currentBasePhysical, registers]);

  // Stack data
  const stackData = useMemo(() => {
    const ss = registers.get('SS');
    const sp = registers.get('SP');
    const stackEntries: { offset: number; physical: number; word: number; low: number; high: number; isTop: boolean }[] = [];

    // Show from SP - 4 to SP + 20
    const startSp = Math.max(0, sp - 4);
    for (let currentSp = startSp; currentSp <= startSp + 24; currentSp += 2) {
      const physical = Memory.toPhysicalAddress(ss, currentSp);
      const low = memory.readByte(physical);
      const high = memory.readByte((physical + 1) & 0xFFFFF);
      const word = (high << 8) | low;
      stackEntries.push({
        offset: currentSp,
        physical,
        word,
        low,
        high,
        isTop: currentSp === sp,
      });
    }

    return stackEntries;
  }, [memory, registers]);

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm flex flex-col gap-3 font-sans">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400">
            <Database className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Memoria 8086 (1 MiB direccionable)
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Little-endian • Segmento:Desplazamiento • Pila
            </p>
          </div>
        </div>

        {/* View mode toggle: Grid vs Stack */}
        <div className="flex items-center bg-slate-100 dark:bg-slate-950 p-0.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs">
          <button
            onClick={() => setActiveTab('grid')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-md transition-colors ${
              activeTab === 'grid'
                ? 'bg-purple-600 text-white font-semibold shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            <span>Volcado Hex</span>
          </button>
          <button
            onClick={() => setActiveTab('stack')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-md transition-colors ${
              activeTab === 'stack'
                ? 'bg-purple-600 text-white font-semibold shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Visor de Pila (Stack)</span>
          </button>
        </div>
      </div>

      {/* Navigation Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-slate-950/60 p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-mono">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-slate-500 dark:text-slate-400 font-sans font-medium text-[11px]">Ir a:</span>
          <input
            type="text"
            value={segmentInput}
            onChange={e => setSegmentInput(e.target.value)}
            className="w-14 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-center font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-purple-500 uppercase"
            placeholder="0710"
            maxLength={4}
          />
          <span className="text-slate-400 font-bold">:</span>
          <input
            type="text"
            value={offsetInput}
            onChange={e => setOffsetInput(e.target.value)}
            className="w-14 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-center font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-purple-500 uppercase"
            placeholder="0000"
            maxLength={4}
          />
          <button
            onClick={() => handleJump(segmentInput, offsetInput)}
            className="flex items-center gap-1 px-2 py-0.5 rounded bg-purple-600 hover:bg-purple-700 text-white font-sans text-[11px] font-medium transition-colors"
          >
            <Search className="w-3 h-3" />
            <span>Navegar</span>
          </button>
        </div>

        {/* Quick Segment Jump Buttons */}
        <div className="flex items-center gap-1 flex-wrap">
          <button
            onClick={() => handleQuickJump('DS')}
            className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-[10px] font-sans"
            title="Ir al inicio del Data Segment (DS:0000)"
          >
            DS:0000
          </button>
          <button
            onClick={() => handleQuickJump('SS', 'SP')}
            className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-[10px] font-sans"
            title="Ir al tope de la Pila (SS:SP)"
          >
            SS:SP
          </button>
          <button
            onClick={() => handleQuickJump('CS', 'IP')}
            className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-[10px] font-sans"
            title="Ir a la instrucción actual (CS:IP)"
          >
            CS:IP
          </button>

          {/* Pagination */}
          <div className="flex items-center gap-0.5 ml-1 border-l border-slate-300 dark:border-slate-700 pl-1">
            <button
              onClick={handlePrevPage}
              disabled={currentBasePhysical <= 0}
              className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-40"
              title="Página anterior"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handleNextPage}
              disabled={currentBasePhysical >= TOTAL_MEMORY_SIZE - 256}
              className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-40"
              title="Página siguiente"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Tab Content */}
      {activeTab === 'grid' ? (
        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
          <table className="w-full text-left font-mono text-[11px] border-collapse">
            <thead>
              <tr className="bg-slate-100 dark:bg-slate-950 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <th className="py-1 px-2 font-semibold">Física</th>
                <th className="py-1 px-2 font-semibold">Seg:Offset</th>
                <th className="py-1 px-2 font-semibold text-center" colSpan={16}>
                  Bytes Hexadecimales (00 - 0F)
                </th>
                <th className="py-1 px-2 font-semibold">ASCII</th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: ROWS_PER_PAGE }).map((_, rowIndex) => {
                const rowPhysical = currentBasePhysical + rowIndex * BYTES_PER_ROW;
                const rowOffset = rowPhysical & 0xFFFF;
                const rowSegment = (rowPhysical >> 4) & 0xFFFF;

                return (
                  <tr
                    key={rowPhysical}
                    className="border-b border-slate-100 dark:border-slate-800/60 hover:bg-slate-50/50 dark:hover:bg-slate-800/20"
                  >
                    {/* Physical Address */}
                    <td className="py-1 px-2 text-slate-400 dark:text-slate-500 text-[10px]">
                      {formatPhysicalAddress(rowPhysical)}
                    </td>

                    {/* Segment:Offset Address */}
                    <td className="py-1 px-2 font-bold text-slate-700 dark:text-slate-300">
                      {formatAddress(rowSegment, rowOffset)}
                    </td>

                    {/* 16 Hex Bytes */}
                    {Array.from({ length: BYTES_PER_ROW }).map((__, byteIndex) => {
                      const bytePhysical = rowPhysical + byteIndex;
                      const byteVal = pageData[rowIndex * BYTES_PER_ROW + byteIndex] ?? 0;
                      const isModified = memory.isRecentlyModified(bytePhysical);

                      return (
                        <td
                          key={byteIndex}
                          title={`Dir: ${formatPhysicalAddress(bytePhysical)} | Valor: ${toHex(byteVal, 2)}`}
                          className={`py-1 px-1 text-center transition-colors ${
                            isModified
                              ? 'bg-purple-500 text-white font-bold rounded shadow-sm'
                              : byteVal !== 0
                              ? 'text-cyan-600 dark:text-cyan-400 font-bold'
                              : 'text-slate-400 dark:text-slate-600'
                          }`}
                        >
                          {toHex(byteVal, 2, false)}
                        </td>
                      );
                    })}

                    {/* ASCII column */}
                    <td className="py-1 px-2 text-slate-500 dark:text-slate-400 tracking-wider">
                      {Array.from({ length: BYTES_PER_ROW })
                        .map((___, byteIndex) => {
                          const byteVal = pageData[rowIndex * BYTES_PER_ROW + byteIndex] ?? 0;
                          return byteVal >= 32 && byteVal <= 126 ? String.fromCharCode(byteVal) : '.';
                        })
                        .join('')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        /* Visual Stack View */
        <div className="flex flex-col gap-2">
          <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>Pila LIFO en Segmento SS ({toHex(registers.get('SS'), 4)})</span>
            <span className="font-mono text-purple-600 dark:text-purple-400 font-bold">
              Tope actual (SP): {toHex(registers.get('SP'), 4)}
            </span>
          </div>

          <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden font-mono text-xs">
            <div className="bg-slate-100 dark:bg-slate-950 p-2 text-slate-500 dark:text-slate-400 text-[11px] font-semibold flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <span>Posición (SS:Offset)</span>
              <span>Palabra (Little-Endian)</span>
              <span>Bytes [Bajo, Alto]</span>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {stackData.map(entry => (
                <div
                  key={entry.offset}
                  className={`p-2 flex items-center justify-between transition-colors ${
                    entry.isTop
                      ? 'bg-purple-100 dark:bg-purple-950/60 font-bold border-l-4 border-l-purple-500'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/30'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {entry.isTop ? (
                      <span className="flex items-center gap-1 text-purple-600 dark:text-purple-400 font-bold text-[11px]">
                        <CornerDownRight className="w-3.5 h-3.5" />
                        <span>SP →</span>
                      </span>
                    ) : (
                      <span className="w-8"></span>
                    )}
                    <span className="text-slate-700 dark:text-slate-300">
                      {formatAddress(registers.get('SS'), entry.offset)}
                    </span>
                  </div>

                  <div className="text-purple-600 dark:text-purple-400 font-bold">
                    {toHex(entry.word, 4)}
                  </div>

                  <div className="text-slate-500 dark:text-slate-400 text-[11px]">
                    [{toHex(entry.low, 2)}, {toHex(entry.high, 2)}]
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
