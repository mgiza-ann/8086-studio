/**
 * 8086 Studio - Intel 8086 Simulator
 * View: Emu8086Layout - Classic EMU8086 Side-by-Side Classroom Layout
 *
 * Left Window  ("emulator"): Compact Registers [H|L] + Live Memory Byte Stream (07100: A0 160) + Disassembled Instructions + Bottom Tool Strip
 * Right Window (stacked):    Top = Original Source Code (Editor) | Bottom = Compact EMU8086 Variables Window (DATOA, DATOB)
 * Bottom Drawer:             FLAGS (HEX/BIN/Interactive) + Full 1 MiB Memory / Stack / History / Console
 */

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Registers, RegisterName } from '../models/Registers';
import { Flags } from '../models/Flags';
import { Memory } from '../models/Memory';
import { ExecutionStatus } from '../models/CPUState';
import { HistoryStep } from '../models/HistoryStep';
import { Instruction } from '../models/Instruction';
import { VariableSymbol } from '../core/SymbolTable';
import { ProgramMemoryRegions } from '../core/CPU';
import { Disassembler } from '../core/Disassembler';
import { ParseError } from '../core/Parser';
import { ConsoleLogEntry } from '../controllers/SimulatorController';
import { AsmEditor } from '../components/editor/AsmEditor';
import { FlagsPanel } from '../components/flags/FlagsPanel';
import { MemoryPanel, MemoryJumpTarget } from '../components/memory/MemoryPanel';
import { HistoryPanel } from '../components/history/HistoryPanel';
import { ControlToolbar } from '../components/controls/ControlToolbar';
import { toHex, toDec, toBin, formatAddress, formatPhysicalAddress } from '../utils/Formatters';
import {
  Cpu,
  Flag,
  Variable,
  Layers,
  Database,
  History as HistoryIcon,
  Terminal,
  Edit3,
  Check,
  MapPin,
  Minus,
  Maximize2,
  Play,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  ExternalLink,
} from 'lucide-react';

interface Emu8086LayoutProps {
  code: string;
  registers: Registers;
  flags: Flags;
  memory: Memory;
  memoryVersion: number;
  status: ExecutionStatus;
  executedLine: number | null;
  nextLine: number | null;
  selectedLine: number | null;
  nextInstructionText?: string;
  speedMs: number;
  radix: 'HEX' | 'DEC' | 'BIN';
  history: HistoryStep[];
  instructions: Instruction[];
  variables: VariableSymbol[];
  programRegions: ProgramMemoryRegions;
  consoleLogs: ConsoleLogEntry[];
  validationErrors: ParseError[];
  lastStep: HistoryStep | null;
  theme: 'dark' | 'light';
  errorMessage?: string;
  externalMemoryJump: MemoryJumpTarget | null;
  onCodeChange: (newCode: string) => void;
  onSelectLine: (line: number) => void;
  onAssemble: () => void;
  onRun: () => void;
  onPause: () => void;
  onStepForward: () => void;
  onStepBackward: () => void;
  onStop: () => void;
  onReset: () => void;
  onClearCode: () => void;
  onValidate: () => void;
  onEditMemoryByte: (physicalAddress: number, value: number) => void;
  onLocateInMemory: (segment: number, offset: number) => void;
  onToggleVariablesWindow: () => void;
  onClearConsole: () => void;
  onSpeedChange: (speed: number) => void;
  onRadixChange: (radix: 'HEX' | 'DEC' | 'BIN') => void;
  onOpenExamples: () => void;
  onOpenComparison: () => void;
}

type DrawerTab = 'flags' | 'memory' | 'stack' | 'history' | 'console';

export const Emu8086Layout: React.FC<Emu8086LayoutProps> = ({
  code,
  registers,
  flags,
  memory,
  memoryVersion,
  status,
  executedLine,
  nextLine,
  selectedLine,
  nextInstructionText,
  speedMs,
  radix,
  history,
  instructions,
  variables,
  programRegions,
  consoleLogs,
  validationErrors,
  lastStep,
  theme,
  errorMessage,
  externalMemoryJump,
  onCodeChange,
  onSelectLine,
  onAssemble,
  onRun,
  onPause,
  onStepForward,
  onStepBackward,
  onStop,
  onReset,
  onClearCode,
  onValidate,
  onEditMemoryByte,
  onLocateInMemory,
  onToggleVariablesWindow,
  onClearConsole,
  onSpeedChange,
  onRadixChange,
  onOpenExamples,
  onOpenComparison,
}) => {
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('flags');
  const [varFormat, setVarFormat] = useState<'HEX' | 'DEC' | 'BIN'>('HEX');
  const [varsMinimized, setVarsMinimized] = useState(false);
  const [selectedVarName, setSelectedVarName] = useState<string | null>(null);
  const [editingVar, setEditingVar] = useState<string | null>(null);
  const [editVarInput, setEditVarInput] = useState('');
  const [highlightedMemPhys, setHighlightedMemPhys] = useState<number | null>(null);

  const activeInstRef = useRef<HTMLDivElement | null>(null);
  const activeByteRef = useRef<HTMLDivElement | null>(null);

  // Switch drawer to console on error
  useEffect(() => {
    if (validationErrors.length > 0 || errorMessage) {
      setDrawerTab('console');
    }
  }, [validationErrors.length, errorMessage]);

  // Switch drawer to memory on external locate
  useEffect(() => {
    if (externalMemoryJump) {
      setDrawerTab('memory');
    }
  }, [externalMemoryJump]);

  const csVal = registers.get('CS');
  const ipVal = registers.get('IP');
  const currentIpPhysical = Memory.toPhysicalAddress(csVal, ipVal);

  // Base start offset for the live EMU8086 memory stream column
  const streamStartOffset = instructions.length > 0 ? instructions[0].byteOffset : 0x0100;
  const streamByteCount = Math.max(
    22,
    programRegions.codeByteCount + programRegions.dataByteCount + 8
  );

  // Live byte stream (just like EMU8086's 07100: A0 160 column!)
  const memoryStreamRows = useMemo(() => {
    const rows: {
      offset: number;
      physical: number;
      val: number;
      ascii: string;
      isIP: boolean;
      isRecent: boolean;
      isEverMod: boolean;
      isVar: boolean;
      isCode: boolean;
    }[] = [];

    for (let i = 0; i < streamByteCount; i++) {
      const off = (streamStartOffset + i) & 0xFFFF;
      const phys = Memory.toPhysicalAddress(csVal, off);
      const val = memory.readByte(phys);
      rows.push({
        offset: off,
        physical: phys,
        val,
        ascii: val >= 32 && val <= 126 ? String.fromCharCode(val) : '·',
        isIP: phys === currentIpPhysical && status !== 'halted',
        isRecent: memory.isRecentlyModified(phys),
        isEverMod: memory.isEverModified(phys),
        isVar: programRegions.dataAddresses.has(phys),
        isCode: programRegions.codeAddresses.has(phys),
      });
    }
    return rows;
  }, [memory, memoryVersion, csVal, streamStartOffset, streamByteCount, currentIpPhysical, status, programRegions]);

  // Disassembled instructions column
  const disasmRows = useMemo(() => {
    return instructions.map(inst => ({
      inst,
      disasm: Disassembler.disassembleOne(inst.machineCode, inst.byteOffset),
      physical: Memory.toPhysicalAddress(csVal, inst.byteOffset),
    }));
  }, [instructions, csVal]);

  // Auto-scroll emulator columns on step
  useEffect(() => {
    activeInstRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    activeByteRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [nextLine, ipVal]);

  const errorCount = validationErrors.length + (errorMessage ? 1 : 0);

  // Save inline variable edit directly into RAM
  const handleSaveVarEdit = (v: VariableSymbol) => {
    const segVal = registers.get(v.segment);
    const phys = Memory.toPhysicalAddress(segVal, v.offset);
    const clean = editVarInput.trim().replace(/^0x/i, '').replace(/h$/i, '');
    const parsed = varFormat === 'HEX' ? parseInt(clean, 16) : varFormat === 'BIN' ? parseInt(clean, 2) : parseInt(clean, 10);
    if (!isNaN(parsed)) {
      if (v.type === 'DB') {
        onEditMemoryByte(phys, parsed & 0xFF);
      } else {
        onEditMemoryByte(phys, parsed & 0xFF);
        onEditMemoryByte((phys + 1) & 0xFFFFF, (parsed >> 8) & 0xFF);
      }
    }
    setEditingVar(null);
  };

  const renderCompactReg16 = (reg: RegisterName) => {
    const val = registers.get(reg);
    const isMod = registers.isModified(reg);
    return (
      <div
        key={reg}
        title={`${reg} = ${toHex(val, 4)} | DEC: ${toDec(val, 16, false)} | BIN: ${toBin(val, 16, true)}`}
        className="flex items-center justify-between gap-1 text-[11px] font-mono"
      >
        <span className="font-bold text-slate-600 dark:text-slate-400 w-6">{reg}</span>
        <div
          className={`flex-1 text-center px-1.5 py-0.5 rounded border font-bold tracking-wider transition-colors ${
            isMod
              ? 'border-emerald-500 bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
              : reg === 'IP'
              ? 'border-blue-500/50 bg-blue-500/10 text-blue-700 dark:text-blue-300'
              : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100'
          }`}
        >
          {radix === 'DEC' ? toDec(val, 16, false) : toHex(val, 4, false)}
        </div>
      </div>
    );
  };

  const renderCompactRegHL = (reg: 'AX' | 'BX' | 'CX' | 'DX', hi: RegisterName, lo: RegisterName) => {
    const hiVal = registers.get(hi);
    const loVal = registers.get(lo);
    const fullVal = registers.get(reg);
    const hiMod = registers.isModified(hi);
    const loMod = registers.isModified(lo);
    return (
      <div
        key={reg}
        title={`${reg} = ${toHex(fullVal, 4)} (${hi}=${toHex(hiVal, 2)}, ${lo}=${toHex(loVal, 2)}) | DEC: ${toDec(fullVal, 16, false)} | BIN: ${toBin(fullVal, 16, true)}`}
        className="flex items-center justify-between gap-1 text-[11px] font-mono"
      >
        <span className="font-bold text-cyan-600 dark:text-cyan-400 w-6">{reg}</span>
        <div className="flex-1 grid grid-cols-2 gap-0.5">
          <div
            className={`text-center py-0.5 rounded border font-bold transition-colors ${
              hiMod
                ? 'border-emerald-500 bg-emerald-500/25 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100'
            }`}
          >
            {radix === 'DEC' ? hiVal : toHex(hiVal, 2, false)}
          </div>
          <div
            className={`text-center py-0.5 rounded border font-bold transition-colors ${
              loMod
                ? 'border-emerald-500 bg-emerald-500/25 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100'
            }`}
          >
            {radix === 'DEC' ? loVal : toHex(loVal, 2, false)}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-[1440px] mx-auto p-2.5 sm:p-3.5 flex flex-col gap-3 font-sans">
      {/* TOP BAR: Execution Controls (load/reload/step back/single step/run/delay) */}
      <ControlToolbar
        status={status}
        speedMs={speedMs}
        errorMessage={errorMessage}
        onAssemble={onAssemble}
        onRun={onRun}
        onPause={onPause}
        onStepForward={onStepForward}
        onStepBackward={onStepBackward}
        onStop={onStop}
        onReset={onReset}
        onValidate={onValidate}
        onClearCode={onClearCode}
        onSpeedChange={onSpeedChange}
      />

      {/* MAIN EMU8086 WORKSPACE: Left = Emulator (Registers + Memory Stream + Disasm) | Right = Source Code + Variables */}
      <div className="grid grid-cols-12 gap-3 items-stretch">
        {/* ================= LEFT WINDOW: EMULATOR ================= */}
        <div className="col-span-12 lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden flex flex-col min-h-[510px]">
          {/* Emulator Window Title Bar */}
          <div className="bg-slate-100 dark:bg-slate-950 px-3 py-2 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-cyan-500" />
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Emulador 8086
              </span>
              <span className="font-mono text-[11px] px-1.5 py-0.2 rounded bg-blue-500/15 text-blue-700 dark:text-blue-300 font-bold">
                {formatAddress(csVal, ipVal)}
              </span>
              <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                (Física: {formatPhysicalAddress(currentIpPhysical)})
              </span>
            </div>

            {/* HEX / DEC Toggle for compact registers */}
            <div className="flex items-center bg-white dark:bg-slate-900 p-0.5 rounded-md border border-slate-200 dark:border-slate-800 text-[10px] font-mono">
              {(['HEX', 'DEC'] as const).map(mode => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onRadixChange(mode)}
                  className={`px-1.5 py-0.5 rounded transition-colors ${
                    radix === mode
                      ? 'bg-cyan-500 text-black font-bold'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {/* 3-Column Classic EMU8086 Interior: Registers | Memory Bytes | Disassembled Code */}
          <div className="flex-1 grid grid-cols-12 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800 overflow-hidden">
            {/* COL 1: Compact Registers Table (H | L) */}
            <div className="col-span-12 sm:col-span-4 xl:col-span-3 p-2 bg-slate-50/70 dark:bg-slate-950/40 flex flex-col gap-1 overflow-y-auto">
              <div className="flex items-center justify-between text-[10px] font-mono font-bold text-slate-400 uppercase px-1 pb-0.5 border-b border-slate-200 dark:border-slate-800">
                <span>Reg</span>
                <div className="flex-1 grid grid-cols-2 text-center ml-2">
                  <span>H</span>
                  <span>L</span>
                </div>
              </div>

              {renderCompactRegHL('AX', 'AH', 'AL')}
              {renderCompactRegHL('BX', 'BH', 'BL')}
              {renderCompactRegHL('CX', 'CH', 'CL')}
              {renderCompactRegHL('DX', 'DH', 'DL')}

              <div className="border-t border-slate-200 dark:border-slate-800 my-1" />

              {renderCompactReg16('CS')}
              {renderCompactReg16('IP')}
              {renderCompactReg16('SS')}
              {renderCompactReg16('SP')}
              {renderCompactReg16('BP')}
              {renderCompactReg16('SI')}
              {renderCompactReg16('DI')}
              {renderCompactReg16('DS')}
              {renderCompactReg16('ES')}
            </div>

            {/* COL 2: Live Memory Byte Stream (07100: A0 160 ·) */}
            <div className="col-span-6 sm:col-span-4 xl:col-span-4 flex flex-col overflow-hidden bg-white dark:bg-slate-900">
              <div className="px-2 py-1 bg-slate-100/80 dark:bg-slate-950/80 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between font-mono text-[10px] font-bold text-slate-500 dark:text-slate-400">
                <span>Física</span>
                <span>HEX DEC ASC</span>
              </div>
              <div className="flex-1 overflow-y-auto max-h-[410px] font-mono text-[11px] divide-y divide-slate-100 dark:divide-slate-800/50">
                {memoryStreamRows.map(row => {
                  const isHighlighted = highlightedMemPhys === row.physical;
                  return (
                    <div
                      key={row.physical}
                      ref={row.isIP ? activeByteRef : undefined}
                      onClick={() => {
                        setHighlightedMemPhys(row.physical);
                        onLocateInMemory(csVal, row.offset);
                      }}
                      title={`Lógica: ${formatAddress(csVal, row.offset)} | Física: ${formatPhysicalAddress(row.physical)} | HEX: ${toHex(row.val, 2)} | DEC: ${row.val} (clic para ver/editar en Memoria)`}
                      className={`px-2 py-0.5 flex items-center justify-between cursor-pointer transition-colors ${
                        row.isIP
                          ? 'bg-indigo-600 text-white font-bold'
                          : row.isRecent
                          ? 'bg-amber-400/90 text-black font-bold'
                          : isHighlighted
                          ? 'bg-cyan-500/25 text-cyan-800 dark:text-cyan-200 font-bold ring-1 ring-inset ring-cyan-500'
                          : row.isEverMod
                          ? 'bg-purple-500/20 text-purple-700 dark:text-purple-300 font-bold'
                          : row.isVar
                          ? 'bg-teal-500/15 text-teal-800 dark:text-teal-300 font-semibold'
                          : row.isCode
                          ? 'text-slate-800 dark:text-slate-200'
                          : 'text-slate-400 dark:text-slate-600'
                      }`}
                    >
                      <span className="opacity-80">
                        {row.physical.toString(16).toUpperCase().padStart(5, '0')}:
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="w-5 text-right font-bold">
                          {toHex(row.val, 2, false)}
                        </span>
                        <span className="w-6 text-right opacity-80">
                          {row.val.toString(10).padStart(3, '0')}
                        </span>
                        <span className="w-3 text-center opacity-75">{row.ascii}</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* COL 3: Disassembled Instructions List (with EMU8086 Yellow Active Bar) */}
            <div className="col-span-6 sm:col-span-4 xl:col-span-5 flex flex-col overflow-hidden bg-white dark:bg-slate-900">
              <div className="px-2 py-1 bg-slate-100/80 dark:bg-slate-950/80 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between font-mono text-[10px] font-bold text-slate-500 dark:text-slate-400">
                <span>Desensamblado</span>
                <span className="text-blue-600 dark:text-blue-400">{formatAddress(csVal, ipVal)}</span>
              </div>

              <div className="flex-1 overflow-y-auto max-h-[410px] font-mono text-[11px] divide-y divide-slate-100 dark:divide-slate-800/50">
                {validationErrors.length > 0 ? (
                  <div className="p-3 text-rose-600 dark:text-rose-400 font-sans text-xs flex flex-col gap-1">
                    <div className="font-bold flex items-center gap-1">
                      <AlertTriangle className="w-4 h-4" />
                      <span>Error de ensamblado</span>
                    </div>
                    <p className="font-mono text-[11px]">
                      L{validationErrors[0].line}: {validationErrors[0].message}
                    </p>
                  </div>
                ) : disasmRows.length === 0 ? (
                  <div className="p-4 text-center text-slate-400 italic font-sans text-xs">
                    Sin instrucciones ensambladas.
                  </div>
                ) : (
                  <>
                    {disasmRows.map(row => {
                      const isNext = row.inst.line === nextLine;
                      const isExec = row.inst.line === executedLine && !isNext;
                      const isSel = selectedLine === row.inst.line;
                      return (
                        <div
                          key={row.inst.id}
                          ref={isNext ? activeInstRef : undefined}
                          onClick={() => {
                            onSelectLine(row.inst.line);
                            setHighlightedMemPhys(row.physical);
                          }}
                          title={`Línea ${row.inst.line} | ${formatAddress(csVal, row.inst.byteOffset)} | Bytes: ${row.inst.machineCodeHex} | BIN: ${row.inst.machineCodeBin}`}
                          className={`px-2 py-1 cursor-pointer transition-colors flex flex-col ${
                            isNext
                              ? 'bg-amber-400 dark:bg-amber-400 text-black font-bold shadow-sm'
                              : isExec
                              ? 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 font-semibold border-l-2 border-l-emerald-500'
                              : isSel
                              ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300 font-semibold border-l-2 border-l-blue-500'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/40 text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="flex items-center gap-1 truncate">
                              {isNext ? (
                                <Play className="w-2.5 h-2.5 fill-current shrink-0" />
                              ) : isExec ? (
                                <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                              ) : null}
                              <span className="truncate">{row.disasm.mnemonic}</span>
                            </span>
                            <span
                              className={`text-[9px] shrink-0 ${
                                isNext ? 'text-black/75 font-bold' : 'text-slate-400'
                              }`}
                            >
                              {toHex(row.inst.byteOffset, 4, false)}
                            </span>
                          </div>
                          <div
                            className={`text-[9px] truncate ${
                              isNext ? 'text-black/80' : 'text-amber-600 dark:text-amber-400/90'
                            }`}
                          >
                            {row.inst.machineCodeHex}
                          </div>
                        </div>
                      );
                    })}

                    {/* Data variables summary rows right after code (just like EMU8086!) */}
                    {variables.map(v => {
                      const segVal = registers.get(v.segment);
                      const phys = Memory.toPhysicalAddress(segVal, v.offset);
                      const val = v.type === 'DW' ? memory.readWord(phys) : memory.readByte(phys);
                      return (
                        <div
                          key={v.name}
                          onClick={() => {
                            setSelectedVarName(v.name);
                            setHighlightedMemPhys(phys);
                          }}
                          className="px-2 py-0.5 text-[10px] text-teal-700 dark:text-teal-400 bg-teal-500/5 hover:bg-teal-500/15 cursor-pointer flex items-center justify-between"
                        >
                          <span className="truncate font-bold">
                            {v.originalName} ({v.type})
                          </span>
                          <span>{toHex(val, v.type === 'DW' ? 4 : 2)}</span>
                        </div>
                      );
                    })}
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Bottom EMU8086 Quick-Buttons Bar (flags | vars | stack | memory | history | console) */}
          <div className="bg-slate-100 dark:bg-slate-950 px-2 py-1.5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-1 text-[11px] font-semibold">
            <div className="flex items-center gap-1 flex-wrap">
              <button
                type="button"
                onClick={() => setDrawerTab('flags')}
                className={`flex items-center gap-1 px-2 py-1 rounded transition-colors ${
                  drawerTab === 'flags'
                    ? 'bg-amber-500 text-black font-bold shadow-sm'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                <Flag className="w-3 h-3" />
                <span>flags</span>
                <span className="font-mono text-[10px] opacity-80">
                  ({toHex(flags.toWord(), 4, false)})
                </span>
              </button>

              <button
                type="button"
                onClick={() => setVarsMinimized(false)}
                className="flex items-center gap-1 px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-teal-700 dark:text-teal-400 hover:bg-teal-500/10 transition-colors"
              >
                <Variable className="w-3 h-3" />
                <span>vars ({variables.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setDrawerTab('stack')}
                className={`flex items-center gap-1 px-2 py-1 rounded transition-colors ${
                  drawerTab === 'stack'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                <Layers className="w-3 h-3" />
                <span>stack</span>
              </button>

              <button
                type="button"
                onClick={() => setDrawerTab('memory')}
                className={`flex items-center gap-1 px-2 py-1 rounded transition-colors ${
                  drawerTab === 'memory'
                    ? 'bg-purple-600 text-white shadow-sm'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                <Database className="w-3 h-3" />
                <span>memory</span>
              </button>

              <button
                type="button"
                onClick={() => setDrawerTab('history')}
                className={`flex items-center gap-1 px-2 py-1 rounded transition-colors ${
                  drawerTab === 'history'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                <HistoryIcon className="w-3 h-3" />
                <span>debug ({history.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setDrawerTab('console')}
                className={`flex items-center gap-1 px-2 py-1 rounded transition-colors ${
                  drawerTab === 'console'
                    ? errorCount > 0
                      ? 'bg-rose-600 text-white shadow-sm'
                      : 'bg-blue-600 text-white shadow-sm'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                <Terminal className="w-3 h-3" />
                <span>consola</span>
                {errorCount > 0 && (
                  <span className="px-1 rounded-full bg-rose-500 text-white text-[9px]">
                    {errorCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* ================= RIGHT COLUMN: SOURCE CODE (TOP) + VARIABLES WINDOW (BOTTOM) ================= */}
        <div className="col-span-12 lg:col-span-6 flex flex-col gap-3">
          {/* Top-Right Window: Original Source Code */}
          <div className={varsMinimized ? 'h-[455px]' : 'h-[335px]'}>
            <AsmEditor
              code={code}
              executedLine={executedLine}
              nextLine={nextLine}
              selectedLine={selectedLine}
              nextInstructionText={nextInstructionText}
              lastStep={lastStep}
              validationErrors={validationErrors}
              theme={theme}
              isMobile={false}
              onCodeChange={onCodeChange}
              onSelectLine={onSelectLine}
              onOpenExamples={onOpenExamples}
              onClear={onClearCode}
            />
          </div>

          {/* Bottom-Right Window: Compact EMU8086 Variables Panel (like the classroom photo!) */}
          <div className="bg-white dark:bg-slate-900 border-2 border-teal-500/40 dark:border-teal-500/40 rounded-xl shadow-sm overflow-hidden flex flex-col flex-1">
            {/* Variables Window Header */}
            <div className="bg-slate-100 dark:bg-slate-950 px-3 py-1.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Variable className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  variables
                </span>
                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-teal-500/15 text-teal-700 dark:text-teal-300 font-bold">
                  {variables.length}
                </span>
              </div>

              {/* EMU8086 style controls: show as [hex/dec/bin] + float + minimize */}
              <div className="flex items-center gap-1.5 text-[10px] font-mono">
                <span className="text-slate-500 dark:text-slate-400 font-sans">show as:</span>
                <div className="flex items-center bg-white dark:bg-slate-900 p-0.5 rounded border border-slate-200 dark:border-slate-800">
                  {(['HEX', 'DEC', 'BIN'] as const).map(fmt => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setVarFormat(fmt)}
                      className={`px-1.5 py-0.2 rounded transition-colors ${
                        varFormat === fmt
                          ? 'bg-teal-600 text-white font-bold'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {fmt.toLowerCase()}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={onToggleVariablesWindow}
                  className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500"
                  title="Desacoplar en ventana flotante redimensionable"
                >
                  <ExternalLink className="w-3 h-3" />
                </button>

                <button
                  type="button"
                  onClick={() => setVarsMinimized(prev => !prev)}
                  className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500"
                  title={varsMinimized ? 'Expandir variables' : 'Minimizar variables'}
                >
                  {varsMinimized ? <Maximize2 className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
                </button>
              </div>
            </div>

            {/* Variables List Body */}
            {!varsMinimized && (
              <div className="p-2 overflow-y-auto max-h-[160px] flex-1">
                {variables.length === 0 ? (
                  <div className="text-center py-4 text-[11px] text-slate-400 dark:text-slate-500 italic">
                    Sin variables declaradas. Ejemplo: <code className="font-mono not-italic text-teal-600 dark:text-teal-400">datoA db 5</code>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-xs">
                    {variables.map(v => {
                      const segVal = registers.get(v.segment);
                      const phys = Memory.toPhysicalAddress(segVal, v.offset);
                      const isWord = v.type === 'DW';
                      const val = isWord ? memory.readWord(phys) : memory.readByte(phys);
                      const isRecent =
                        memory.isRecentlyModified(phys) ||
                        (isWord && memory.isRecentlyModified((phys + 1) & 0xFFFFF));
                      const isSelected = selectedVarName === v.name;
                      const isEditing = editingVar === v.name;

                      const formattedVal =
                        varFormat === 'HEX'
                          ? toHex(val, isWord ? 4 : 2)
                          : varFormat === 'DEC'
                          ? `${toDec(val, isWord ? 16 : 8, false)} (s:${toDec(val, isWord ? 16 : 8, true)})`
                          : toBin(val, isWord ? 16 : 8, true);

                      return (
                        <div
                          key={`${v.name}_${v.offset}`}
                          onClick={() => {
                            setSelectedVarName(v.name);
                            setHighlightedMemPhys(phys);
                          }}
                          className={`px-2 py-1.5 flex items-center justify-between gap-2 cursor-pointer rounded transition-colors ${
                            isRecent
                              ? 'bg-indigo-600 text-white font-bold shadow-sm'
                              : isSelected
                              ? 'bg-teal-500/15 text-slate-900 dark:text-slate-100 font-bold'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-bold uppercase tracking-wide">
                              {v.originalName}
                            </span>
                            <span
                              className={`text-[9px] px-1 py-0.2 rounded font-bold ${
                                isRecent
                                  ? 'bg-white/20 text-white'
                                  : isWord
                                  ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400'
                                  : 'bg-teal-500/15 text-teal-700 dark:text-teal-300'
                              }`}
                            >
                              {isWord ? 'word' : 'byte'}
                            </span>
                            <span
                              className={`text-[10px] hidden sm:inline ${
                                isRecent ? 'text-white/80' : 'text-slate-400'
                              }`}
                            >
                              {formatAddress(segVal, v.offset)}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {isEditing ? (
                              <form
                                onSubmit={e => {
                                  e.preventDefault();
                                  handleSaveVarEdit(v);
                                }}
                                onClick={e => e.stopPropagation()}
                                className="flex items-center gap-1"
                              >
                                <input
                                  type="text"
                                  value={editVarInput}
                                  onChange={e => setEditVarInput(e.target.value)}
                                  autoFocus
                                  className="w-16 px-1.5 py-0.5 rounded border border-teal-400 bg-white text-black font-bold text-xs text-center focus:outline-none"
                                />
                                <button
                                  type="submit"
                                  className="p-1 rounded bg-emerald-500 text-black hover:bg-emerald-600"
                                  title="Guardar valor"
                                >
                                  <Check className="w-3 h-3" />
                                </button>
                              </form>
                            ) : (
                              <>
                                <span
                                  className={`font-bold ${
                                    isRecent ? 'text-amber-300' : 'text-cyan-600 dark:text-cyan-400'
                                  }`}
                                >
                                  {formattedVal}
                                </span>

                                <button
                                  type="button"
                                  onClick={e => {
                                    e.stopPropagation();
                                    setEditingVar(v.name);
                                    setEditVarInput(
                                      varFormat === 'HEX'
                                        ? toHex(val, isWord ? 4 : 2, false)
                                        : String(val)
                                    );
                                  }}
                                  className={`p-1 rounded transition-colors ${
                                    isRecent
                                      ? 'hover:bg-white/20 text-white'
                                      : 'hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                                  }`}
                                  title="Editar valor de esta variable en memoria"
                                >
                                  <Edit3 className="w-3 h-3" />
                                </button>

                                <button
                                  type="button"
                                  onClick={e => {
                                    e.stopPropagation();
                                    setHighlightedMemPhys(phys);
                                    onLocateInMemory(segVal, v.offset);
                                  }}
                                  className={`p-1 rounded transition-colors ${
                                    isRecent
                                      ? 'hover:bg-white/20 text-white'
                                      : 'hover:bg-purple-500/20 text-purple-500'
                                  }`}
                                  title="Localizar en el visor de Memoria 1 MiB"
                                >
                                  <MapPin className="w-3 h-3" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* BOTTOM DRAWER: FLAGS | Memoria 1 MiB | Pila | Historial | Consola */}
      <div>
        {drawerTab === 'flags' && (
          <FlagsPanel flags={flags} recentFlagDeltas={lastStep?.affectedFlags} />
        )}

        {drawerTab === 'memory' && (
          <MemoryPanel
            memory={memory}
            registers={registers}
            memoryVersion={memoryVersion}
            programRegions={programRegions}
            forcedTab="grid"
            jumpTarget={externalMemoryJump}
            onEditByte={onEditMemoryByte}
          />
        )}

        {drawerTab === 'stack' && (
          <MemoryPanel
            memory={memory}
            registers={registers}
            memoryVersion={memoryVersion}
            programRegions={programRegions}
            forcedTab="stack"
            onEditByte={onEditMemoryByte}
          />
        )}

        {drawerTab === 'history' && (
          <HistoryPanel history={history} onOpenComparison={onOpenComparison} />
        )}

        {drawerTab === 'console' && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm flex flex-col gap-2.5">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
              <div className="flex items-center gap-2 text-xs font-bold">
                <Terminal className="w-4 h-4 text-blue-500" />
                <span>Consola de Resultados y Errores ({consoleLogs.length})</span>
              </div>
              <button
                type="button"
                onClick={onClearConsole}
                disabled={consoleLogs.length === 0}
                className="flex items-center gap-1 px-2 py-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 text-xs text-slate-500"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Limpiar</span>
              </button>
            </div>

            {(validationErrors.length > 0 || errorMessage) && (
              <div className="p-2.5 rounded-lg border border-rose-500/50 bg-rose-50 dark:bg-rose-950/30 text-xs font-mono text-rose-700 dark:text-rose-300">
                {validationErrors.map((e, i) => (
                  <div key={i}>• Línea {e.line}: {e.message}</div>
                ))}
                {errorMessage && <div>• {errorMessage}</div>}
              </div>
            )}

            <div className="bg-[#090d16] text-slate-200 rounded-lg border border-slate-800 p-2.5 max-h-48 overflow-y-auto font-mono text-[11px] flex flex-col gap-1">
              {consoleLogs.length === 0 ? (
                <div className="text-slate-500 italic text-center py-3">Sin mensajes en consola.</div>
              ) : (
                [...consoleLogs].reverse().map(log => (
                  <div
                    key={log.id}
                    className={`flex items-start gap-2 ${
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
                    <span>
                      <strong>{log.message}</strong>
                      {log.detail ? ` — ${log.detail}` : ''}
                    </span>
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
