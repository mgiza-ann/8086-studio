/**
 * 8086 Studio - Intel 8086 Simulator
 * Component: MemoryPanel - 1 MiB Memory Viewer (Exact Seg*16+Off, HEX/DEC/ASCII, Inline Edit, Modified Diff & Stack)
 */

import React, { useState, useMemo, useEffect } from 'react';
import { Memory, TOTAL_MEMORY_SIZE } from '../../models/Memory';
import { Registers } from '../../models/Registers';
import { ProgramMemoryRegions } from '../../core/CPU';
import { toHex, toDec, toBin, formatAddress, formatPhysicalAddress } from '../../utils/Formatters';
import {
  Database,
  Search,
  Layers,
  ChevronLeft,
  ChevronRight,
  CornerDownRight,
  Edit3,
  Check,
  Calculator,
} from 'lucide-react';

export interface MemoryJumpTarget {
  segment: number;
  offset: number;
  nonce: number;
}

interface MemoryPanelProps {
  memory: Memory;
  registers: Registers;
  memoryVersion: number;
  programRegions?: ProgramMemoryRegions;
  forcedTab?: 'grid' | 'stack';
  embedded?: boolean;
  jumpTarget?: MemoryJumpTarget | null;
  onEditByte: (physicalAddress: number, value: number) => void;
}

const BYTES_PER_ROW = 16;
const ROWS_PER_PAGE = 12; // 192 bytes per page for snappy rendering

export const MemoryPanel: React.FC<MemoryPanelProps> = ({
  memory,
  registers,
  memoryVersion,
  programRegions,
  forcedTab,
  embedded = false,
  jumpTarget = null,
  onEditByte,
}) => {
  const [internalTab, setInternalTab] = useState<'grid' | 'stack'>('grid');
  const activeTab = forcedTab ?? internalTab;
  const [cellFormat, setCellFormat] = useState<'HEX' | 'DEC'>('HEX');

  // Exact logical view base: Segment + aligned 16-byte Offset
  const [viewSegment, setViewSegment] = useState<number>(() => registers.get('DS'));
  const [viewBaseOffset, setViewBaseOffset] = useState<number>(0x0000);

  // Search inputs (accepts Seg:Off OR Physical 20-bit hex)
  const [searchMode, setSearchMode] = useState<'logical' | 'physical'>('logical');
  const [segmentInput, setSegmentInput] = useState<string>(toHex(registers.get('DS'), 4, false));
  const [offsetInput, setOffsetInput] = useState<string>('0000');
  const [physicalInput, setPhysicalInput] = useState<string>('07100');

  // Selected byte for inspection & editing
  const [selectedByte, setSelectedByte] = useState<{
    segment: number;
    offset: number;
    physical: number;
  } | null>(null);
  const [editValueInput, setEditValueInput] = useState<string>('');
  const [editRadix, setEditRadix] = useState<'HEX' | 'DEC'>('HEX');

  const selectAddress = (segment: number, offset: number) => {
    const seg = segment & 0xFFFF;
    const off = offset & 0xFFFF;
    const physical = Memory.toPhysicalAddress(seg, off);
    const val = memory.readByte(physical);
    setSelectedByte({ segment: seg, offset: off, physical });
    setEditValueInput(editRadix === 'HEX' ? toHex(val, 2, false) : String(val));
  };

  const handleJumpLogical = (segStr: string, offStr: string) => {
    let seg = parseInt(segStr, 16);
    let off = parseInt(offStr, 16);
    if (isNaN(seg)) seg = 0;
    if (isNaN(off)) off = 0;
    seg = seg & 0xFFFF;
    off = off & 0xFFFF;

    setViewSegment(seg);
    setViewBaseOffset(off & 0xFFF0);
    setPhysicalInput(Memory.toPhysicalAddress(seg, off).toString(16).toUpperCase().padStart(5, '0'));
    selectAddress(seg, off);
  };

  // External jump triggered from VariablesPanel ("Ver en Memoria")
  useEffect(() => {
    if (!jumpTarget) return;
    const segHex = toHex(jumpTarget.segment, 4, false);
    const offHex = toHex(jumpTarget.offset, 4, false);
    setSegmentInput(segHex);
    setOffsetInput(offHex);
    handleJumpLogical(segHex, offHex);
  }, [jumpTarget]);

  const handleJumpPhysical = (physStr: string) => {
    const clean = physStr.replace(/^0x/i, '').replace(/h$/i, '').trim();
    let phys = parseInt(clean, 16);
    if (isNaN(phys)) phys = 0;
    phys = phys & 0xFFFFF;

    // Canonical logical decomposition: segment = phys >> 4, offset = phys & 0xF
    // Guarantees (segment * 16) + offset === phys
    const seg = (phys >> 4) & 0xFFFF;
    const off = phys & 0x000F;

    setViewSegment(seg);
    setViewBaseOffset(0x0000);
    setSegmentInput(toHex(seg, 4, false));
    setOffsetInput(toHex(off, 4, false));
    selectAddress(seg, off);
  };

  const handleQuickJump = (segmentName: 'CS' | 'DS' | 'SS' | 'ES', offsetReg?: 'IP' | 'SP') => {
    const segVal = registers.get(segmentName);
    const offVal = offsetReg ? registers.get(offsetReg) : 0;
    const segHex = toHex(segVal, 4, false);
    const offHex = toHex(offVal, 4, false);
    setSegmentInput(segHex);
    setOffsetInput(offHex);
    handleJumpLogical(segHex, offHex);
  };

  const handlePrevPage = () => {
    const step = BYTES_PER_ROW * ROWS_PER_PAGE;
    setViewBaseOffset(prev => Math.max(0, prev - step));
  };

  const handleNextPage = () => {
    const step = BYTES_PER_ROW * ROWS_PER_PAGE;
    setViewBaseOffset(prev => Math.min(0xFFFF - step + 1, prev + step));
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedByte) return;
    const parsed = editRadix === 'HEX' ? parseInt(editValueInput.trim(), 16) : parseInt(editValueInput.trim(), 10);
    if (isNaN(parsed) || parsed < 0 || parsed > 255) return;
    onEditByte(selectedByte.physical, parsed);
    setEditValueInput(editRadix === 'HEX' ? toHex(parsed, 2, false) : String(parsed));
  };

  // Compute rows using exact 8086 physical address formula
  const rows = useMemo(() => {
    const result: {
      rowOffset: number;
      rowPhysical: number;
      bytes: { offset: number; physical: number; value: number }[];
    }[] = [];

    for (let r = 0; r < ROWS_PER_PAGE; r++) {
      const rowOffset = (viewBaseOffset + r * BYTES_PER_ROW) & 0xFFFF;
      const rowPhysical = Memory.toPhysicalAddress(viewSegment, rowOffset);
      const bytes: { offset: number; physical: number; value: number }[] = [];
      for (let b = 0; b < BYTES_PER_ROW; b++) {
        const byteOffset = (rowOffset + b) & 0xFFFF;
        const bytePhysical = Memory.toPhysicalAddress(viewSegment, byteOffset);
        bytes.push({
          offset: byteOffset,
          physical: bytePhysical,
          value: memory.readByte(bytePhysical),
        });
      }
      result.push({ rowOffset, rowPhysical, bytes });
    }
    return result;
  }, [memory, viewSegment, viewBaseOffset, memoryVersion, registers]);

  // Stack data (handles 16-bit wrap-around e.g. SP = FFFEH in .COM mode)
  const stackData = useMemo(() => {
    const ss = registers.get('SS');
    const sp = registers.get('SP');
    const stackEntries: { offset: number; physical: number; word: number; low: number; high: number; isTop: boolean }[] = [];

    for (let delta = -6; delta <= 14; delta += 2) {
      const currentSp = (sp + delta) & 0xFFFF;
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
  }, [memory, registers, memoryVersion]);

  const selectedByteVal = selectedByte ? memory.readByte(selectedByte.physical) : 0;
  const selectedWordVal = selectedByte ? memory.readWord(selectedByte.physical) : 0;
  const modifiedCount = memory.getModifiedAddresses().length;

  return (
    <div
      className={
        embedded
          ? 'flex flex-col gap-3 font-sans'
          : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm flex flex-col gap-3 font-sans'
      }
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400">
            {activeTab === 'stack' ? <Layers className="w-4 h-4" /> : <Database className="w-4 h-4" />}
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex flex-wrap items-center gap-2">
              <span>{activeTab === 'stack' ? 'Visor de Pila (Stack LIFO)' : 'Memoria Intel 8086 (1 MiB)'}</span>
              {programRegions && activeTab === 'grid' && (
                <>
                  <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-blue-500/15 text-blue-700 dark:text-blue-300">
                    Código CS: {programRegions.codeByteCount} B
                  </span>
                  <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-teal-500/15 text-teal-700 dark:text-teal-300">
                    Variables DS: {programRegions.dataByteCount} B
                  </span>
                </>
              )}
              {modifiedCount > 0 && activeTab === 'grid' && (
                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-purple-500/15 text-purple-600 dark:text-purple-400">
                  {modifiedCount} byte{modifiedCount !== 1 ? 's' : ''} modif.
                </span>
              )}
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Dirección física = Segmento × 16 + Desplazamiento • Little-Endian
            </p>
          </div>
        </div>

        {/* View mode toggle: HEX/DEC + optional Memory/Stack switch when not forcedTab */}
        <div className="flex items-center gap-2">
          {activeTab === 'grid' && (
            <div className="flex items-center bg-slate-100 dark:bg-slate-950 p-0.5 rounded-lg border border-slate-200 dark:border-slate-800 text-[11px] font-mono">
              {(['HEX', 'DEC'] as const).map(fmt => (
                <button
                  key={fmt}
                  onClick={() => setCellFormat(fmt)}
                  className={`px-2 py-0.5 rounded transition-colors ${
                    cellFormat === fmt
                      ? 'bg-cyan-500 text-black font-bold'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
          )}

          {!forcedTab && (
            <div className="flex items-center bg-slate-100 dark:bg-slate-950 p-0.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs">
              <button
                onClick={() => setInternalTab('grid')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-md transition-colors ${
                  activeTab === 'grid'
                    ? 'bg-purple-600 text-white font-semibold shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Database className="w-3.5 h-3.5" />
                <span>Volcado</span>
              </button>
              <button
                onClick={() => setInternalTab('stack')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-md transition-colors ${
                  activeTab === 'stack'
                    ? 'bg-purple-600 text-white font-semibold shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Pila (Stack)</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {activeTab === 'grid' ? (
        <>
          {/* Address Search & Quick Segment Navigation Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-slate-950/60 p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-mono">
            <div className="flex items-center gap-1.5 flex-wrap">
              {/* Toggle Logical vs Physical Search */}
              <select
                value={searchMode}
                onChange={e => setSearchMode(e.target.value as 'logical' | 'physical')}
                className="px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-sans text-slate-700 dark:text-slate-300 focus:outline-none"
              >
                <option value="logical">Lógica (Seg:Off)</option>
                <option value="physical">Física (20b)</option>
              </select>

              {searchMode === 'logical' ? (
                <>
                  <input
                    type="text"
                    value={segmentInput}
                    onChange={e => setSegmentInput(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleJumpLogical(segmentInput, offsetInput)}
                    className="w-14 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-center font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-purple-500 uppercase"
                    placeholder="0710"
                    maxLength={4}
                    aria-label="Segmento hexadecimal"
                  />
                  <span className="text-slate-400 font-bold">:</span>
                  <input
                    type="text"
                    value={offsetInput}
                    onChange={e => setOffsetInput(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleJumpLogical(segmentInput, offsetInput)}
                    className="w-14 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-center font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-purple-500 uppercase"
                    placeholder="0000"
                    maxLength={4}
                    aria-label="Desplazamiento hexadecimal"
                  />
                  <button
                    onClick={() => handleJumpLogical(segmentInput, offsetInput)}
                    className="flex items-center gap-1 px-2 py-0.5 rounded bg-purple-600 hover:bg-purple-700 text-white font-sans text-[11px] font-medium transition-colors"
                  >
                    <Search className="w-3 h-3" />
                    <span>Buscar</span>
                  </button>
                </>
              ) : (
                <>
                  <span className="text-slate-400">0x</span>
                  <input
                    type="text"
                    value={physicalInput}
                    onChange={e => setPhysicalInput(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleJumpPhysical(physicalInput)}
                    className="w-16 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-center font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-purple-500 uppercase"
                    placeholder="07100"
                    maxLength={5}
                    aria-label="Dirección física hexadecimal"
                  />
                  <button
                    onClick={() => handleJumpPhysical(physicalInput)}
                    className="flex items-center gap-1 px-2 py-0.5 rounded bg-purple-600 hover:bg-purple-700 text-white font-sans text-[11px] font-medium transition-colors"
                  >
                    <Search className="w-3 h-3" />
                    <span>Buscar</span>
                  </button>
                </>
              )}
            </div>

            {/* Quick Segment Jump Buttons & Pagination */}
            <div className="flex items-center gap-1 flex-wrap">
              <button
                onClick={() => handleQuickJump('DS')}
                className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-[10px] font-sans font-medium"
                title="Ir al inicio del Data Segment (DS:0000)"
              >
                DS:0000
              </button>
              <button
                onClick={() => handleQuickJump('SS', 'SP')}
                className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-[10px] font-sans font-medium"
                title="Ir al tope de la Pila (SS:SP)"
              >
                SS:SP
              </button>
              <button
                onClick={() => handleQuickJump('CS', 'IP')}
                className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-[10px] font-sans font-medium"
                title="Ir al código máquina en memoria (CS:IP)"
              >
                CS:IP
              </button>

              <div className="flex items-center gap-0.5 ml-1 border-l border-slate-300 dark:border-slate-700 pl-1">
                <button
                  onClick={handlePrevPage}
                  disabled={viewBaseOffset <= 0}
                  className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-40"
                  title="Página anterior"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={handleNextPage}
                  disabled={Memory.toPhysicalAddress(viewSegment, viewBaseOffset) >= TOTAL_MEMORY_SIZE - 256}
                  className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-40"
                  title="Página siguiente"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Selected Byte Inspector & Inline Editor */}
          {selectedByte ? (
            <div className="p-2.5 rounded-lg border border-purple-500/40 bg-purple-50/50 dark:bg-purple-950/25 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-col gap-0.5">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                  <span className="font-bold text-purple-700 dark:text-purple-300">
                    Lógica: {formatAddress(selectedByte.segment, selectedByte.offset)}
                  </span>
                  <span className="text-slate-400">→</span>
                  <span className="font-bold text-cyan-600 dark:text-cyan-400">
                    Física: {formatPhysicalAddress(selectedByte.physical)}
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <Calculator className="w-3 h-3" />
                    ({toHex(selectedByte.segment, 4, false)}H × 16 + {toHex(selectedByte.offset, 4, false)}H)
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2.5 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                  <span>HEX: <strong>{toHex(selectedByteVal, 2)}</strong></span>
                  <span>DEC: <strong>{toDec(selectedByteVal, 8, false)}</strong> (s: {toDec(selectedByteVal, 8, true)})</span>
                  <span>BIN: <strong>{toBin(selectedByteVal, 8, true)}</strong></span>
                  <span>ASCII: <strong>{selectedByteVal >= 32 && selectedByteVal <= 126 ? `'${String.fromCharCode(selectedByteVal)}'` : '·'}</strong></span>
                  <span className="text-purple-600 dark:text-purple-400">Word LE: <strong>{toHex(selectedWordVal, 4)}</strong></span>
                </div>
              </div>

              {/* Inline Edit Form */}
              <form onSubmit={handleSaveEdit} className="flex items-center gap-1.5 font-mono">
                <Edit3 className="w-3.5 h-3.5 text-purple-500" />
                <select
                  value={editRadix}
                  onChange={e => {
                    const next = e.target.value as 'HEX' | 'DEC';
                    setEditRadix(next);
                    setEditValueInput(next === 'HEX' ? toHex(selectedByteVal, 2, false) : String(selectedByteVal));
                  }}
                  className="px-1 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[10px]"
                >
                  <option value="HEX">HEX</option>
                  <option value="DEC">DEC</option>
                </select>
                <input
                  type="text"
                  value={editValueInput}
                  onChange={e => setEditValueInput(e.target.value)}
                  maxLength={editRadix === 'HEX' ? 2 : 3}
                  className="w-12 px-1.5 py-0.5 rounded border border-purple-400 dark:border-purple-600 bg-white dark:bg-slate-900 text-center font-bold uppercase focus:outline-none focus:ring-1 focus:ring-purple-500"
                  placeholder={editRadix === 'HEX' ? 'FF' : '255'}
                />
                <button
                  type="submit"
                  className="flex items-center gap-1 px-2 py-0.5 rounded bg-purple-600 hover:bg-purple-700 text-white font-sans text-[11px] font-semibold transition-colors"
                  title="Guardar nuevo valor en esta posición de memoria"
                >
                  <Check className="w-3 h-3" />
                  <span>Editar</span>
                </button>
              </form>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 px-2 py-1 text-[10px] text-slate-500 dark:text-slate-400">
              <span>Haz clic en cualquier celda de memoria para inspeccionar (HEX/DEC/BIN/ASCII) o editar su valor.</span>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded bg-purple-600 inline-block"></span> Reciente
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded bg-purple-500/25 border border-purple-400 inline-block"></span> Modificado
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded bg-blue-500/20 border border-blue-500/50 inline-block"></span> Código (CS)
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded bg-teal-500/20 border border-teal-500/50 inline-block"></span> Variable (DS)
                </span>
              </div>
            </div>
          )}

          {/* Memory Hex/Dec/ASCII Table */}
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
            <table className="w-full text-left font-mono text-[11px] border-collapse">
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-950 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <th className="py-1.5 px-2 font-semibold">Física (20b)</th>
                  <th className="py-1.5 px-2 font-semibold">Lógica (Seg:Off)</th>
                  {Array.from({ length: BYTES_PER_ROW }).map((_, i) => (
                    <th key={i} className="py-1.5 px-0.5 text-center font-semibold text-[10px]">
                      +{i.toString(16).toUpperCase()}
                    </th>
                  ))}
                  <th className="py-1.5 px-2 font-semibold">ASCII</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(row => (
                  <tr
                    key={row.rowOffset}
                    className="border-b border-slate-100 dark:border-slate-800/60 hover:bg-slate-50/50 dark:hover:bg-slate-800/20"
                  >
                    {/* Exact 20-bit Physical Address */}
                    <td className="py-1 px-2 text-cyan-700 dark:text-cyan-400/90 text-[10px] font-semibold whitespace-nowrap">
                      {formatPhysicalAddress(row.rowPhysical)}
                    </td>

                    {/* Exact Logical Address (Segment:Offset) */}
                    <td className="py-1 px-2 font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {formatAddress(viewSegment, row.rowOffset)}
                    </td>

                    {/* 16 Interactive Byte Cells */}
                    {row.bytes.map(cell => {
                      const isRecent = memory.isRecentlyModified(cell.physical);
                      const isEverMod = memory.isEverModified(cell.physical);
                      const isSelected = selectedByte?.physical === cell.physical;
                      const isCodeByte = programRegions?.codeAddresses.has(cell.physical) ?? false;
                      const isDataVarByte = programRegions?.dataAddresses.has(cell.physical) ?? false;

                      return (
                        <td
                          key={cell.offset}
                          onClick={() => selectAddress(viewSegment, cell.offset)}
                          title={`Lógica: ${formatAddress(viewSegment, cell.offset)} | Física: ${formatPhysicalAddress(cell.physical)} | HEX: ${toHex(cell.value, 2)} | DEC: ${cell.value}${isCodeByte ? ' [Código CS]' : ''}${isDataVarByte ? ' [Variable DS]' : ''} (clic para editar)`}
                          className={`py-1 px-0.5 text-center cursor-pointer transition-all select-none rounded ${
                            isSelected
                              ? 'ring-2 ring-cyan-400 bg-cyan-500/20 text-slate-900 dark:text-white font-bold'
                              : isRecent
                              ? 'bg-purple-600 text-white font-bold shadow-sm'
                              : isEverMod
                              ? 'bg-purple-500/20 text-purple-700 dark:text-purple-300 font-bold'
                              : isDataVarByte
                              ? 'bg-teal-500/15 text-teal-700 dark:text-teal-300 font-bold hover:bg-teal-500/25'
                              : isCodeByte
                              ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300 font-semibold hover:bg-blue-500/25'
                              : cell.value !== 0
                              ? 'text-cyan-600 dark:text-cyan-400 font-semibold hover:bg-slate-200/70 dark:hover:bg-slate-800'
                              : 'text-slate-400 dark:text-slate-600 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                          }`}
                        >
                          {cellFormat === 'HEX'
                            ? toHex(cell.value, 2, false)
                            : cell.value.toString(10).padStart(3, '0')}
                        </td>
                      );
                    })}

                    {/* ASCII column */}
                    <td className="py-1 px-2 text-slate-500 dark:text-slate-400 tracking-wider whitespace-nowrap">
                      {row.bytes
                        .map(c => (c.value >= 32 && c.value <= 126 ? String.fromCharCode(c.value) : '.'))
                        .join('')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        /* Visual Stack View */
        <div className="flex flex-col gap-2">
          <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2">
            <span>
              Pila LIFO en Segmento SS ({toHex(registers.get('SS'), 4)}) • Física tope:{' '}
              <strong className="font-mono text-cyan-600 dark:text-cyan-400">
                {formatPhysicalAddress(Memory.toPhysicalAddress(registers.get('SS'), registers.get('SP')))}
              </strong>
            </span>
            <span className="font-mono text-purple-600 dark:text-purple-400 font-bold">
              Tope actual (SP): {toHex(registers.get('SP'), 4)}
            </span>
          </div>

          <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden font-mono text-xs">
            <div className="bg-slate-100 dark:bg-slate-950 p-2 text-slate-500 dark:text-slate-400 text-[11px] font-semibold grid grid-cols-4 border-b border-slate-200 dark:border-slate-800">
              <span>Lógica (SS:Off)</span>
              <span>Física (20b)</span>
              <span className="text-center">Palabra (LE)</span>
              <span className="text-right">Bytes [Bajo, Alto]</span>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {stackData.map(entry => (
                <div
                  key={entry.offset}
                  className={`p-2 grid grid-cols-4 items-center transition-colors ${
                    entry.isTop
                      ? 'bg-purple-100 dark:bg-purple-950/60 font-bold border-l-4 border-l-purple-500'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/30'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    {entry.isTop ? (
                      <span className="flex items-center gap-0.5 text-purple-600 dark:text-purple-400 font-bold text-[10px]">
                        <CornerDownRight className="w-3.5 h-3.5" />
                        <span>SP</span>
                      </span>
                    ) : (
                      <span className="w-6"></span>
                    )}
                    <span className="text-slate-700 dark:text-slate-300">
                      {formatAddress(registers.get('SS'), entry.offset)}
                    </span>
                  </div>

                  <div className="text-slate-500 dark:text-slate-400 text-[11px]">
                    {formatPhysicalAddress(entry.physical)}
                  </div>

                  <div className="text-center text-purple-600 dark:text-purple-400 font-bold">
                    {toHex(entry.word, 4)}
                  </div>

                  <div className="text-right text-slate-500 dark:text-slate-400 text-[11px]">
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
