/**
 * 8086 Studio - SmartLift 8086
 * Modular Technical Tools Panel: Memoria (+ Listado/Desensamblado) | Pila | Variables | Código máquina | Historial | Pasajeros
 * Controlled by WorkspacePreservedUIState so hiding/minimizing/reordering never loses tab selection or form drafts!
 */

import React, { useMemo, useRef, useEffect, useState } from 'react';
import { Registers } from '../../models/Registers';
import { Memory } from '../../models/Memory';
import { Instruction } from '../../models/Instruction';
import { HistoryStep } from '../../models/HistoryStep';
import { VariableSymbol } from '../../core/SymbolTable';
import { ProgramMemoryRegions } from '../../core/CPU';
import { Disassembler } from '../../core/Disassembler';
import { ParseError } from '../../core/Parser';
import {
  SmartLiftState,
  FloorNumber,
  PassengerState,
  formatFloorName,
  SMARTLIFT_MAX_CAPACITY_KG,
} from '../../devices/SmartLiftDevice';
import {
  HistoryFilterCategory,
  PassengerDraft,
  TechPanelTab,
} from '../../types/workspace';
import { VariablesPanel } from '../variables/VariablesPanel';
import { MachineCodeListingPanel } from '../machinecode/MachineCodeListingPanel';
import { HistoryPanel } from '../history/HistoryPanel';
import { MemoryPanel, MemoryJumpTarget } from '../memory/MemoryPanel';
import { toHex } from '../../utils/Formatters';
import { copyTextToClipboard } from '../../utils/ExportUtils';
import {
  HardDrive,
  Layers,
  Braces,
  Binary,
  History,
  Users,
  UserPlus,
  Trash2,
  Sparkles,
  Maximize2,
  Copy,
  Check,
} from 'lucide-react';

interface SmartLiftTechTabsProps {
  registers: Registers;
  memory: Memory;
  memoryVersion: number;
  instructions: Instruction[];
  variables: VariableSymbol[];
  programRegions: ProgramMemoryRegions;
  history: HistoryStep[];
  validationErrors: ParseError[];
  executedLine: number | null;
  nextLine: number | null;
  selectedLine: number | null;
  externalMemoryJump: MemoryJumpTarget | null;
  smartLiftState: SmartLiftState;
  activeTab: TechPanelTab;
  fullMemoryView: boolean;
  passengerDraft: PassengerDraft;
  historySearch: string;
  historyFilter: HistoryFilterCategory;
  hideTabBar?: boolean;
  onActiveTabChange: (tab: TechPanelTab) => void;
  onFullMemoryViewChange: (full: boolean) => void;
  onPassengerDraftChange: (draft: PassengerDraft) => void;
  onHistorySearchChange: (q: string) => void;
  onHistoryFilterChange: (cat: HistoryFilterCategory) => void;
  onSelectLine: (line: number) => void;
  onEditMemoryByte: (physicalAddress: number, value: number) => void;
  onLocateInMemory: (segment: number, offset: number) => void;
  onOpenComparison: () => void;
  onAddPassenger: (name: string, weight: number, origin: FloorNumber, dest: FloorNumber) => void;
  onRemovePassenger: (id: number) => void;
  onLoadScenario: (scenario: 'normal' | 'rush' | 'overload') => void;
  onSelectFollowedPassenger: (id: number) => void;
  onUnloadOnePassenger: () => void;
}

const PASSENGER_STATE_LABELS: Record<PassengerState, { text: string; cls: string }> = {
  walking: { text: 'Caminando', cls: 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300' },
  waiting: { text: 'Esperando', cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300' },
  entering: { text: 'Ingresando', cls: 'bg-cyan-500/20 text-cyan-700 dark:text-cyan-300' },
  inside: { text: 'En cabina', cls: 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300' },
  traveling: { text: 'Viajando', cls: 'bg-blue-500/20 text-blue-700 dark:text-blue-300' },
  exiting: { text: 'Saliendo', cls: 'bg-purple-500/20 text-purple-700 dark:text-purple-300' },
  arrived: { text: 'Destino OK', cls: 'bg-emerald-600/20 text-emerald-700 dark:text-emerald-400' },
};

export const SmartLiftTechTabs: React.FC<SmartLiftTechTabsProps> = React.memo(
  ({
    registers,
    memory,
    memoryVersion,
    instructions,
    variables,
    programRegions,
    history,
    validationErrors,
    executedLine,
    nextLine,
    selectedLine,
    externalMemoryJump,
    smartLiftState,
    activeTab,
    fullMemoryView,
    passengerDraft,
    historySearch,
    historyFilter,
    hideTabBar = false,
    onActiveTabChange,
    onFullMemoryViewChange,
    onPassengerDraftChange,
    onHistorySearchChange,
    onHistoryFilterChange,
    onSelectLine,
    onEditMemoryByte,
    onLocateInMemory,
    onOpenComparison,
    onAddPassenger,
    onRemovePassenger,
    onLoadScenario,
    onSelectFollowedPassenger,
    onUnloadOnePassenger,
  }) => {
    const activeDisasmRef = useRef<HTMLTableRowElement | null>(null);
    const [copiedAddr, setCopiedAddr] = useState<string | null>(null);

    const csVal = registers.get('CS');
    const ssVal = registers.get('SS');
    const spVal = registers.get('SP');
    const ipVal = registers.get('IP');

    const handleCopyAddr = async (addr: string) => {
      const ok = await copyTextToClipboard(addr);
      if (ok) {
        setCopiedAddr(addr);
        setTimeout(() => setCopiedAddr(prev => (prev === addr ? null : prev)), 1100);
      }
    };

    const disasmRows = useMemo(() => {
      return instructions.map(inst => ({
        inst,
        disasm: Disassembler.disassembleOne(inst.machineCode, inst.byteOffset),
      }));
    }, [instructions]);

    const activeInst = useMemo(
      () => instructions.find(i => i.line === nextLine) || null,
      [instructions, nextLine]
    );
    const ipStart = activeInst ? activeInst.byteOffset : ipVal;
    const ipEnd = activeInst ? activeInst.byteOffset + activeInst.byteLength : ipVal + 1;

    const baseMemOffset = useMemo(() => {
      const firstOff = instructions.length > 0 ? instructions[0].byteOffset : 0x0100;
      const alignedFirst = firstOff & 0xfff0;
      const alignedIp = ipVal & 0xfff0;
      if (alignedIp >= alignedFirst && alignedIp < alignedFirst + 0x70) {
        return alignedFirst;
      }
      return alignedIp;
    }, [instructions, ipVal]);

    const hexRows = useMemo(() => {
      void memoryVersion;
      const rows: {
        offset: number;
        bytes: { off: number; phys: number; val: number; isIp: boolean; isMod: boolean }[];
      }[] = [];
      for (let r = 0; r < 8; r++) {
        const rowOff = (baseMemOffset + r * 16) & 0xffff;
        const bytes = [];
        for (let c = 0; c < 16; c++) {
          const off = (rowOff + c) & 0xffff;
          const phys = Memory.toPhysicalAddress(csVal, off);
          const val = memory.readByte(phys);
          bytes.push({
            off,
            phys,
            val,
            isIp: off >= ipStart && off < ipEnd,
            isMod: memory.isRecentlyModified(phys),
          });
        }
        rows.push({ offset: rowOff, bytes });
      }
      return rows;
    }, [baseMemOffset, csVal, memory, memoryVersion, ipStart, ipEnd]);

    const stackWords = useMemo(() => {
      void memoryVersion;
      const items: { sp: number; val: number; isTop: boolean }[] = [];
      for (let i = 0; i < 12; i++) {
        const off = (spVal + i * 2) & 0xffff;
        const val = memory.readWordSeg(ssVal, off);
        items.push({ sp: off, val, isTop: i === 0 });
      }
      return items;
    }, [ssVal, spVal, memory, memoryVersion]);

    useEffect(() => {
      if (activeTab === 'memory') {
        activeDisasmRef.current?.scrollIntoView({ behavior: 'auto', block: 'nearest' });
      }
    }, [nextLine, activeTab]);

    const handleSubmitPassenger = (e: React.FormEvent) => {
      e.preventDefault();
      const safeDest: FloorNumber =
        passengerDraft.dest === passengerDraft.origin
          ? ((passengerDraft.origin === 4 ? 0 : passengerDraft.origin + 1) as FloorNumber)
          : passengerDraft.dest;
      onAddPassenger(passengerDraft.name, passengerDraft.weight, passengerDraft.origin, safeDest);
      const names = ['Elena', 'Marcos', 'Sofía', 'Diego', 'Camila', 'Andrés', 'Lucía', 'Tomás'];
      onPassengerDraftChange({
        ...passengerDraft,
        name: names[Math.floor(Math.random() * names.length)],
      });
    };

    const tabs: { id: TechPanelTab; label: string; icon: React.ReactNode; badge?: number }[] = [
      { id: 'memory', label: 'Memoria', icon: <HardDrive className="w-4 h-4" /> },
      { id: 'stack', label: 'Pila', icon: <Layers className="w-4 h-4" /> },
      { id: 'variables', label: 'Variables', icon: <Braces className="w-4 h-4" />, badge: variables.length || undefined },
      { id: 'machinecode', label: 'Cód. máq.', icon: <Binary className="w-4 h-4" /> },
      { id: 'history', label: 'Historial', icon: <History className="w-4 h-4" />, badge: history.length || undefined },
      {
        id: 'passengers',
        label: 'Pasajeros',
        icon: <Users className="w-4 h-4" />,
        badge: smartLiftState.passengers.filter(p => p.state !== 'arrived').length || undefined,
      },
    ];

    const csIpAddr = `${toHex(csVal, 4, false)}:${toHex(ipVal, 4, false)}`;

    return (
      <div className="bg-white dark:bg-[#0b1322] overflow-hidden flex flex-col h-full min-h-0">
        {/* Tab Bar (omitted when tabs live directly in WorkspacePanel header) */}
        {!hideTabBar && (
        <div
          role="tablist"
          aria-label="Pestañas de herramientas técnicas"
          className="px-2 py-1 bg-slate-100 dark:bg-[#0e1a2e] border-b border-slate-200 dark:border-cyan-500/20 flex items-center gap-1 flex-wrap shrink-0"
        >
          {tabs.map(t => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onActiveTabChange(t.id)}
                className={`flex items-center gap-1 px-2 py-0.5 rounded text-[12px] font-bold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                  active
                    ? 'bg-cyan-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800/70'
                }`}
              >
                <span aria-hidden="true">{t.icon}</span>
                <span>{t.label}</span>
                {t.badge !== undefined && (
                  <span
                    className={`px-1 py-0 rounded text-[10px] font-mono ${
                      active
                        ? 'bg-black/25 text-white'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        )}

        {/* Tab Body */}
        <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
          {/* TAB 1: MEMORIA (HEX) + LISTADO / DESENSAMBLADO */}
          {activeTab === 'memory' && !fullMemoryView && (
            <div className="flex-1 min-h-0 grid grid-cols-12 divide-y xl:divide-y-0 xl:divide-x divide-slate-200 dark:divide-cyan-500/20 overflow-hidden">
              <div className="col-span-12 xl:col-span-7 flex flex-col min-h-0 overflow-hidden">
                <div className="px-2 py-1 bg-slate-50 dark:bg-[#09101d] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-[12px] font-mono shrink-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-bold text-slate-700 dark:text-slate-300 truncate">
                      CS:IP {csIpAddr}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyAddr(csIpAddr)}
                      aria-label={`Copiar dirección ${csIpAddr}`}
                      title="Copiar dirección CS:IP"
                      className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500"
                    >
                      {copiedAddr === csIpAddr ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => onFullMemoryViewChange(true)}
                    className="inline-flex items-center gap-1 text-cyan-600 dark:text-cyan-400 hover:underline font-sans font-semibold shrink-0"
                    title="Abrir explorador completo de 1 MiB editable"
                  >
                    <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>1 MiB</span>
                  </button>
                </div>

                <div className="flex-1 overflow-auto p-1.5 font-mono text-[12px] bg-white dark:bg-[#080e1a]">
                  <div className="flex items-center gap-1 text-slate-400 pb-0.5 mb-0.5 border-b border-slate-200 dark:border-slate-800">
                    <span className="w-11 shrink-0 font-bold">Ofs</span>
                    <div className="grid grid-cols-[repeat(16,minmax(0,1fr))] gap-0.5 flex-1 text-center">
                      {Array.from({ length: 16 }, (_, i) => (
                        <span key={i}>{i.toString(16).toUpperCase().padStart(2, '0')}</span>
                      ))}
                    </div>
                  </div>

                  {hexRows.map(row => (
                    <div
                      key={row.offset}
                      className="flex items-center gap-1 py-0.5 hover:bg-slate-100/70 dark:hover:bg-slate-800/30"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyAddr(`${toHex(csVal, 4, false)}:${row.offset.toString(16).toUpperCase().padStart(4, '0')}`)
                        }
                        title="Clic para copiar dirección de fila"
                        className="w-11 shrink-0 text-left text-slate-500 dark:text-slate-400 font-bold hover:text-cyan-500"
                      >
                        {row.offset.toString(16).toUpperCase().padStart(4, '0')}:
                      </button>
                      <div className="grid grid-cols-[repeat(16,minmax(0,1fr))] gap-0.5 flex-1 text-center">
                        {row.bytes.map(b => (
                          <span
                            key={b.off}
                            className={`rounded-sm ${
                              b.isIp
                                ? 'bg-cyan-500 text-slate-950 font-black'
                                : b.isMod
                                  ? 'bg-amber-400 text-slate-950 font-bold'
                                  : b.val !== 0
                                    ? 'text-slate-800 dark:text-slate-200'
                                    : 'text-slate-400 dark:text-slate-600'
                            }`}
                          >
                            {b.val.toString(16).toUpperCase().padStart(2, '0')}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="col-span-12 xl:col-span-5 flex flex-col min-h-0 overflow-hidden">
                <div className="px-2 py-1 bg-slate-50 dark:bg-[#09101d] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-[12px] font-mono shrink-0">
                  <span className="font-bold text-slate-700 dark:text-slate-300">Desensamblado</span>
                  <span className="text-slate-400">{disasmRows.length} inst.</span>
                </div>

                <div className="flex-1 overflow-auto bg-white dark:bg-[#080e1a] font-mono text-[12px]">
                  <table className="w-full text-left border-collapse">
                    <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-[#0e1a2e] text-slate-600 dark:text-slate-300 text-[11px] shadow-sm">
                      <tr>
                        <th className="px-1.5 py-0.5">Dir</th>
                        <th className="px-1 py-0.5">Bytes</th>
                        <th className="px-1.5 py-0.5">Instrucción</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/50">
                      {disasmRows.map(row => {
                        const isNext = row.inst.line === nextLine;
                        const isExec = row.inst.line === executedLine && !isNext;
                        return (
                          <tr
                            key={row.inst.id}
                            ref={isNext ? activeDisasmRef : undefined}
                            onClick={() => onSelectLine(row.inst.line)}
                            className={`cursor-pointer transition-colors ${
                              isNext
                                ? 'bg-blue-600 text-white font-bold'
                                : isExec
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : 'text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/50'
                            }`}
                          >
                            <td className="px-1.5 py-0.5 whitespace-nowrap opacity-80">
                              {row.inst.byteOffset.toString(16).toUpperCase().padStart(4, '0')}
                            </td>
                            <td className="px-1 py-0.5 whitespace-nowrap opacity-90">
                              {row.inst.machineCodeHex}
                            </td>
                            <td className="px-1.5 py-0.5 whitespace-nowrap font-bold">
                              {row.disasm.mnemonic}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'memory' && fullMemoryView && (
            <div className="flex-1 min-h-0 overflow-auto p-2 flex flex-col gap-1">
              <div className="flex justify-end shrink-0">
                <button
                  type="button"
                  onClick={() => onFullMemoryViewChange(false)}
                  className="text-xs font-bold px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 hover:bg-cyan-500/25"
                >
                  Volver a vista compacta Memoria + Desensamblado
                </button>
              </div>
              <MemoryPanel
                memory={memory}
                registers={registers}
                memoryVersion={memoryVersion}
                programRegions={programRegions}
                jumpTarget={externalMemoryJump}
                onEditByte={onEditMemoryByte}
                embedded
              />
            </div>
          )}

          {activeTab === 'stack' && (
            <div className="flex-1 overflow-auto p-2.5 bg-white dark:bg-[#080e1a] font-mono text-xs">
              <div className="flex items-center justify-between mb-2 text-[12px] text-slate-600 dark:text-slate-400">
                <span>
                  Pila:{' '}
                  <strong className="text-cyan-600 dark:text-cyan-400">
                    {toHex(ssVal, 4)}:{toHex(spVal, 4)}
                  </strong>
                </span>
                <span>LIFO · 16 bits</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {stackWords.map(item => (
                  <div
                    key={item.sp}
                    className={`px-2 py-1 rounded border flex items-center justify-between text-[12px] ${
                      item.isTop
                        ? 'bg-indigo-600/20 border-indigo-500 text-indigo-700 dark:text-indigo-200 font-bold'
                        : 'bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span>
                      {toHex(item.sp, 4, false)} {item.isTop ? '◀ SP' : ''}
                    </span>
                    <span className="font-bold">{toHex(item.val, 4)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'variables' && (
            <div className="flex-1 overflow-auto p-2 bg-white dark:bg-[#080e1a]">
              <VariablesPanel
                variables={variables}
                memory={memory}
                registers={registers}
                memoryVersion={memoryVersion}
                compact
                onLocateInMemory={(seg, off) => {
                  onLocateInMemory(seg, off);
                  onActiveTabChange('memory');
                  onFullMemoryViewChange(true);
                }}
              />
            </div>
          )}

          {activeTab === 'machinecode' && (
            <div className="flex-1 overflow-auto bg-white dark:bg-[#080e1a]">
              <MachineCodeListingPanel
                instructions={instructions}
                csSegment={csVal}
                executedLine={executedLine}
                nextLine={nextLine}
                selectedLine={selectedLine}
                onSelectLine={onSelectLine}
                validationErrors={validationErrors}
              />
            </div>
          )}

          {activeTab === 'history' && (
            <div className="flex-1 min-h-0 overflow-hidden p-2 bg-white dark:bg-[#080e1a]">
              <HistoryPanel
                history={history}
                onOpenComparison={onOpenComparison}
                embedded
                searchQuery={historySearch}
                filterCategory={historyFilter}
                onSearchChange={onHistorySearchChange}
                onFilterChange={onHistoryFilterChange}
              />
            </div>
          )}

          {activeTab === 'passengers' && (
            <div className="flex-1 overflow-auto p-2 bg-white dark:bg-[#080e1a] flex flex-col gap-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2 font-mono text-[12px]">
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    Carga: {smartLiftState.totalWeightKg} / {SMARTLIFT_MAX_CAPACITY_KG} kg
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded font-bold ${
                      smartLiftState.overloadSensor
                        ? 'bg-rose-500/20 text-rose-600 dark:text-rose-400'
                        : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {smartLiftState.capacityPercent}%
                  </span>
                </div>

                <div className="flex items-center gap-1 flex-wrap">
                  <button
                    type="button"
                    onClick={() => onLoadScenario('normal')}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30 text-[12px] font-bold"
                  >
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    Viaje demo
                  </button>
                  <button
                    type="button"
                    onClick={() => onLoadScenario('rush')}
                    className="px-2 py-0.5 rounded bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30 text-[12px] font-bold"
                  >
                    Hora pico (4)
                  </button>
                  <button
                    type="button"
                    onClick={() => onLoadScenario('overload')}
                    className="px-2 py-0.5 rounded bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 border border-rose-500/30 text-[12px] font-bold"
                  >
                    Sobrecarga (7)
                  </button>
                  {smartLiftState.overloadSensor &&
                    smartLiftState.passengers.some(p => p.state === 'inside' || p.state === 'traveling') && (
                      <button
                        type="button"
                        onClick={onUnloadOnePassenger}
                        className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[12px] font-bold"
                      >
                        Bajar 1
                      </button>
                    )}
                </div>
              </div>

              <form onSubmit={handleSubmitPassenger} className="flex flex-wrap items-center gap-1.5 text-[12px]">
                <input
                  type="text"
                  value={passengerDraft.name}
                  onChange={e => onPassengerDraftChange({ ...passengerDraft, name: e.target.value })}
                  placeholder="Nombre"
                  aria-label="Nombre del pasajero"
                  className="w-24 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
                <input
                  type="number"
                  min={20}
                  max={250}
                  value={passengerDraft.weight}
                  onChange={e =>
                    onPassengerDraftChange({
                      ...passengerDraft,
                      weight: Number(e.target.value) || 68,
                    })
                  }
                  aria-label="Peso en kilogramos"
                  className="w-16 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono"
                />
                <span className="text-[12px] text-slate-500">kg</span>
                <select
                  value={passengerDraft.origin}
                  onChange={e =>
                    onPassengerDraftChange({
                      ...passengerDraft,
                      origin: Number(e.target.value) as FloorNumber,
                    })
                  }
                  aria-label="Piso de origen"
                  className="px-1 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono"
                >
                  {([0, 1, 2, 3, 4] as FloorNumber[]).map(f => (
                    <option key={f} value={f}>
                      Orig: {formatFloorName(f)}
                    </option>
                  ))}
                </select>
                <select
                  value={passengerDraft.dest}
                  onChange={e =>
                    onPassengerDraftChange({
                      ...passengerDraft,
                      dest: Number(e.target.value) as FloorNumber,
                    })
                  }
                  aria-label="Piso de destino"
                  className="px-1 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono"
                >
                  {([0, 1, 2, 3, 4] as FloorNumber[]).map(f => (
                    <option key={f} value={f}>
                      Dest: {formatFloorName(f)}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition-colors"
                >
                  <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Agregar</span>
                </button>
              </form>

              <div className="flex-1 overflow-auto border border-slate-200 dark:border-slate-800 rounded-md">
                <table className="w-full text-left font-mono text-[12px] border-collapse">
                  <thead className="sticky top-0 bg-slate-100 dark:bg-[#0e1a2e] text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="px-1.5 py-1">ID</th>
                      <th className="px-1.5 py-1">Nombre</th>
                      <th className="px-1.5 py-1">Peso</th>
                      <th className="px-1.5 py-1">Orig.</th>
                      <th className="px-1.5 py-1">Dest.</th>
                      <th className="px-1.5 py-1">Estado</th>
                      <th className="px-1 py-1 text-right"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {smartLiftState.passengers.map(p => {
                      const badge = PASSENGER_STATE_LABELS[p.state];
                      const isFollowed = smartLiftState.followedPassengerId === p.id;
                      return (
                        <tr
                          key={p.id}
                          onClick={() => onSelectFollowedPassenger(p.id)}
                          className={`cursor-pointer transition-colors ${
                            isFollowed
                              ? 'bg-cyan-500/10'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <td className="px-1.5 py-1 font-bold text-slate-500">#{p.id}</td>
                          <td className="px-1.5 py-1 font-sans font-semibold text-slate-900 dark:text-slate-100">
                            {p.name} {isFollowed ? '•' : ''}
                          </td>
                          <td className="px-1.5 py-1">{p.weight} kg</td>
                          <td className="px-1.5 py-1">{formatFloorName(p.originFloor)}</td>
                          <td className="px-1.5 py-1">{formatFloorName(p.destFloor)}</td>
                          <td className="px-1.5 py-1">
                            <span
                              className={`px-1.5 py-0.5 rounded font-sans font-bold text-[11px] ${badge.cls}`}
                            >
                              {badge.text}
                            </span>
                          </td>
                          <td className="px-1 py-1 text-right">
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                onRemovePassenger(p.id);
                              }}
                              aria-label={`Eliminar pasajero ${p.name}`}
                              className="p-0.5 text-slate-400 hover:text-rose-500"
                              title="Eliminar pasajero"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {smartLiftState.passengers.length === 0 && (
                      <tr>
                        <td colSpan={7} className="p-3 text-center text-slate-400 font-sans italic">
                          Sin pasajeros. Agrega uno o inicia un escenario automático.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }
);

SmartLiftTechTabs.displayName = 'SmartLiftTechTabs';
