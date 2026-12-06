/**
 * 8086 Studio - Intel 8086 Simulator
 * View: Emu8086Layout - Authentic EMU8086 Emulator Window Layout
 *
 * Top Bar:        Load | reload | step back | single step | run | step delay ms (+ Ensamblar / Validar / Detener / Limpiar)
 * Left Emulator:  Registers [H|L] | Live Multi-Byte Memory Stream (07100: A0 160 NULL) | Disassembled Instructions
 * Bottom 8 Bar:   screen | source | reset | aux | vars | debug | stack | flags
 * Right Column:   Original Source Code (Editor) + Collapsible EMU8086 Variables Window (toggled by `vars`)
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
import { AsmFileService } from '../services/AsmFileService';
import { AsmEditor } from '../components/editor/AsmEditor';
import { FlagsPanel } from '../components/flags/FlagsPanel';
import { MemoryPanel, MemoryJumpTarget } from '../components/memory/MemoryPanel';
import { HistoryPanel } from '../components/history/HistoryPanel';
import { toHex, toDec, toBin, formatAddress, formatPhysicalAddress } from '../utils/Formatters';
import {
  Cpu,
  FolderOpen,
  RotateCw,
  StepBack,
  StepForward,
  FastForward,
  Pause,
  Square,
  CheckCircle,
  Trash2,
  Variable,
  Edit3,
  Check,
  MapPin,
  Minus,
  Maximize2,
  AlertTriangle,
  ExternalLink,
  Monitor,
  Terminal,
  Calculator,
} from 'lucide-react';

interface Emu8086LayoutProps {
  code: string;
  registers: Registers;
  flags: Flags;
  memory: Memory;
  memoryVersion: number;
  screenOutput: string;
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

type EmulatorBottomPanel = 'flags' | 'screen' | 'aux' | 'debug' | 'stack';

function formatEmuAscii(byteVal: number): string {
  switch (byteVal) {
    case 0x00: return 'NULL';
    case 0x07: return 'BEEP';
    case 0x08: return 'BS';
    case 0x09: return 'TAB';
    case 0x0A: return 'LF';
    case 0x0D: return 'CR';
    case 0x1B: return 'ESC';
    case 0x20: return 'SPC';
    default:
      if (byteVal >= 0x21 && byteVal <= 0x7E) return String.fromCharCode(byteVal);
      return '·';
  }
}

export const Emu8086Layout: React.FC<Emu8086LayoutProps> = ({
  code,
  registers,
  flags,
  memory,
  memoryVersion,
  screenOutput,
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
  const [bottomPanel, setBottomPanel] = useState<EmulatorBottomPanel>('flags');
  const [showSourceWindow, setShowSourceWindow] = useState<boolean>(true);
  const [showVarsPanel, setShowVarsPanel] = useState<boolean>(true);
  const [varsMinimized, setVarsMinimized] = useState<boolean>(false);
  const [varFormat, setVarFormat] = useState<'HEX' | 'DEC' | 'BIN'>('HEX');
  const [selectedVarName, setSelectedVarName] = useState<string | null>(null);
  const [editingVar, setEditingVar] = useState<string | null>(null);
  const [editVarInput, setEditVarInput] = useState('');
  const [highlightedMemPhys, setHighlightedMemPhys] = useState<number | null>(null);

  // Aux quick converter state
  const [auxConvInput, setAuxConvInput] = useState('15');
  const [auxConvBase, setAuxConvBase] = useState<'DEC' | 'HEX' | 'BIN'>('DEC');

  const activeInstRef = useRef<HTMLDivElement | null>(null);
  const activeByteRef = useRef<HTMLDivElement | null>(null);

  const isRunning = status === 'running';
  const csVal = registers.get('CS');
  const ipVal = registers.get('IP');
  const currentIpPhysical = Memory.toPhysicalAddress(csVal, ipVal);

  // Auto-switch bottom panel when errors or screen output appear
  useEffect(() => {
    if (validationErrors.length > 0 || errorMessage) {
      setBottomPanel('debug');
    }
  }, [validationErrors.length, errorMessage]);

  useEffect(() => {
    if (screenOutput.length > 0) {
      setBottomPanel('screen');
    }
  }, [screenOutput]);

  useEffect(() => {
    if (externalMemoryJump) {
      setBottomPanel('aux');
    }
  }, [externalMemoryJump]);

  // Determine the byte length of the active instruction at IP so ALL its bytes highlight blue (like EMU8086!)
  const activeInstruction = useMemo(() => {
    return instructions.find(i => i.line === nextLine) || null;
  }, [instructions, nextLine]);

  const activeIpByteLength = activeInstruction ? activeInstruction.machineCode.length : 1;

  // Base start offset for live memory byte stream
  const streamStartOffset = instructions.length > 0 ? instructions[0].byteOffset : 0x0100;
  const streamByteCount = Math.max(20, programRegions.codeByteCount + programRegions.dataByteCount + 8);

  // Live byte stream matching EMU8086's `07120: B8 184 ©` column
  const memoryStreamRows = useMemo(() => {
    const rows: {
      offset: number;
      physical: number;
      val: number;
      ascii: string;
      isInActiveInst: boolean;
      isIpStart: boolean;
      isRecent: boolean;
      isEverMod: boolean;
      isVar: boolean;
    }[] = [];

    for (let i = 0; i < streamByteCount; i++) {
      const off = (streamStartOffset + i) & 0xFFFF;
      const phys = Memory.toPhysicalAddress(csVal, off);
      const val = memory.readByte(phys);
      const distFromIp = (phys - currentIpPhysical + 0x100000) & 0xFFFFF;
      const isInActiveInst = status !== 'halted' && distFromIp < activeIpByteLength;

      rows.push({
        offset: off,
        physical: phys,
        val,
        ascii: formatEmuAscii(val),
        isInActiveInst,
        isIpStart: phys === currentIpPhysical,
        isRecent: memory.isRecentlyModified(phys),
        isEverMod: memory.isEverModified(phys),
        isVar: programRegions.dataAddresses.has(phys),
      });
    }
    return rows;
  }, [
    memory,
    memoryVersion,
    csVal,
    streamStartOffset,
    streamByteCount,
    currentIpPhysical,
    activeIpByteLength,
    status,
    programRegions,
  ]);

  // Disassembled instructions column
  const disasmRows = useMemo(() => {
    return instructions.map(inst => ({
      inst,
      disasm: Disassembler.disassembleOne(inst.machineCode, inst.byteOffset),
      physical: Memory.toPhysicalAddress(csVal, inst.byteOffset),
    }));
  }, [instructions, csVal]);

  useEffect(() => {
    activeInstRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    activeByteRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [nextLine, ipVal]);

  const errorCount = validationErrors.length + (errorMessage ? 1 : 0);

  const handleLoadAsmFile = async () => {
    try {
      const fileData = await AsmFileService.importFile();
      if (fileData) {
        onCodeChange(fileData.content);
      }
    } catch {
      // ignore
    }
  };

  const handleSaveVarEdit = (v: VariableSymbol) => {
    const segVal = registers.get(v.segment);
    const phys = Memory.toPhysicalAddress(segVal, v.offset);
    const clean = editVarInput.trim().replace(/^0x/i, '').replace(/h$/i, '');
    const parsed =
      varFormat === 'HEX'
        ? parseInt(clean, 16)
        : varFormat === 'BIN'
        ? parseInt(clean, 2)
        : parseInt(clean, 10);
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

  const parsedAuxVal = (() => {
    const clean = auxConvInput.trim().replace(/^0x/i, '').replace(/h$/i, '').replace(/b$/i, '');
    if (!clean) return 0;
    const base = auxConvBase === 'HEX' ? 16 : auxConvBase === 'BIN' ? 2 : 10;
    const n = parseInt(clean, base);
    return isNaN(n) ? 0 : n & 0xFFFF;
  })();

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
              ? 'border-blue-500/60 bg-blue-500/10 text-blue-700 dark:text-blue-300'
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
      {/* MAIN EMU8086 WORKSPACE: Left = Classic Emulator Window | Right = Source Code + Variables */}
      <div className="grid grid-cols-12 gap-3 items-stretch">
        {/* ================= LEFT WINDOW: CLASSIC EMU8086 EMULATOR ================= */}
        <div
          className={`col-span-12 ${
            showSourceWindow ? 'lg:col-span-7' : 'lg:col-span-12'
          } bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl shadow-md overflow-hidden flex flex-col`}
        >
          {/* Classic Blue Window Title Bar (emulator: 8086_program.com) */}
          <div className="bg-gradient-to-r from-blue-700 via-blue-600 to-cyan-600 text-white px-3 py-1.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold">
              <Cpu className="w-4 h-4 text-amber-300" />
              <span className="font-mono tracking-tight">emulator: 8086_studio.com</span>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-black/25">
                {formatAddress(csVal, ipVal)}
              </span>
            </div>

            <div className="flex items-center gap-1.5 text-[10px]">
              <button
                type="button"
                onClick={onAssemble}
                disabled={isRunning}
                className="px-2 py-0.5 rounded bg-amber-400 hover:bg-amber-300 text-black font-bold transition-colors disabled:opacity-50"
                title="Ensamblar código fuente a código máquina Intel 8086"
              >
                Ensamblar
              </button>
              <button
                type="button"
                onClick={onValidate}
                className="flex items-center gap-1 px-2 py-0.5 rounded bg-white/15 hover:bg-white/25 text-white font-semibold transition-colors"
                title="Validar sintaxis sin ejecutar"
              >
                <CheckCircle className="w-3 h-3" />
                <span>Validar</span>
              </button>
              <button
                type="button"
                onClick={onStop}
                className="flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500/80 hover:bg-rose-500 text-white font-semibold transition-colors"
                title="Detener ejecución"
              >
                <Square className="w-2.5 h-2.5 fill-current" />
                <span>Detener</span>
              </button>
              <button
                type="button"
                onClick={onClearCode}
                className="p-1 rounded bg-white/10 hover:bg-rose-500 text-white transition-colors"
                title="Limpiar código del editor"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Classic EMU8086 Top Action Strip: Load | reload | step back | single step | run | step delay ms */}
          <div className="bg-slate-100 dark:bg-slate-950 px-2.5 py-2 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={handleLoadAsmFile}
                className="flex flex-col items-center justify-center min-w-[58px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-[11px] font-semibold shadow-sm transition-all active:scale-95"
                title="Cargar archivo .asm desde tu equipo"
              >
                <FolderOpen className="w-4 h-4 text-amber-500 mb-0.5" />
                <span>Load</span>
              </button>

              <button
                type="button"
                onClick={onReset}
                className="flex flex-col items-center justify-center min-w-[58px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-[11px] font-semibold shadow-sm transition-all active:scale-95"
                title="Recargar y reiniciar el programa al inicio"
              >
                <RotateCw className="w-4 h-4 text-blue-500 mb-0.5" />
                <span>reload</span>
              </button>

              <button
                type="button"
                onClick={onStepBackward}
                disabled={isRunning || history.length === 0}
                className="flex flex-col items-center justify-center min-w-[66px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-45 text-slate-800 dark:text-slate-200 text-[11px] font-semibold shadow-sm transition-all active:scale-95"
                title="Retroceder exactamente una instrucción (restaura registros, FLAGS, memoria e IP)"
              >
                <StepBack className="w-4 h-4 text-slate-600 dark:text-slate-300 mb-0.5" />
                <span>step back</span>
              </button>

              <button
                type="button"
                onClick={onStepForward}
                disabled={isRunning}
                className="flex flex-col items-center justify-center min-w-[74px] px-2.5 py-1.5 rounded-lg border border-emerald-500/60 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 disabled:opacity-45 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold shadow-sm transition-all active:scale-95"
                title="Ejecutar una sola instrucción (Paso a paso)"
              >
                <StepForward className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mb-0.5" />
                <span>single step</span>
              </button>

              {!isRunning ? (
                <button
                  type="button"
                  onClick={onRun}
                  className="flex flex-col items-center justify-center min-w-[58px] px-2.5 py-1.5 rounded-lg border border-blue-500/60 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-blue-800 dark:text-blue-300 text-[11px] font-bold shadow-sm transition-all active:scale-95"
                  title="Ejecutar programa automáticamente"
                >
                  <FastForward className="w-4 h-4 text-blue-600 dark:text-blue-400 mb-0.5" />
                  <span>run</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onPause}
                  className="flex flex-col items-center justify-center min-w-[58px] px-2.5 py-1.5 rounded-lg border border-amber-500 bg-amber-400 hover:bg-amber-500 text-black text-[11px] font-bold shadow-sm transition-all active:scale-95"
                  title="Pausar ejecución"
                >
                  <Pause className="w-4 h-4 fill-current mb-0.5" />
                  <span>pause</span>
                </button>
              )}
            </div>

            {/* Step delay ms slider (exact EMU8086 control!) */}
            <div className="flex flex-col gap-0.5 min-w-[130px] px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <input
                type="range"
                min={50}
                max={1500}
                step={50}
                value={speedMs}
                onChange={e => onSpeedChange(Number(e.target.value))}
                className="w-full accent-blue-600 cursor-pointer h-1.5"
              />
              <span className="text-[10px] font-mono text-center text-slate-600 dark:text-slate-400">
                step delay ms: <strong className="text-blue-600 dark:text-blue-400">{speedMs}</strong>
              </span>
            </div>
          </div>

          {/* 3-Column Classic EMU8086 Interior: Registers | Memory Byte Stream | Disassembly */}
          <div className="flex-1 grid grid-cols-12 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800 overflow-hidden">
            {/* COL 1: Compact Registers (H | L) */}
            <div className="col-span-12 sm:col-span-4 xl:col-span-3 p-2 bg-slate-50/80 dark:bg-slate-950/50 flex flex-col gap-1 overflow-y-auto">
              <div className="flex items-center justify-between text-[10px] font-mono font-bold text-slate-500 dark:text-slate-400 pb-1 border-b border-slate-200 dark:border-slate-800">
                <span>registers</span>
                <div className="flex items-center gap-0.5">
                  {(['HEX', 'DEC'] as const).map(mode => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onRadixChange(mode)}
                      className={`px-1 py-0.2 rounded text-[9px] ${
                        radix === mode
                          ? 'bg-blue-600 text-white font-bold'
                          : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between text-[10px] font-mono font-bold text-slate-400 px-1">
                <span className="w-6"></span>
                <div className="flex-1 grid grid-cols-2 text-center">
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

            {/* COL 2: Live Memory Byte Stream (07100: A0 160 NULL) with Multi-Byte Blue Highlight */}
            <div className="col-span-6 sm:col-span-4 xl:col-span-4 flex flex-col overflow-hidden bg-white dark:bg-slate-900">
              {/* Address Box above Memory Stream (matches screenshot `0712 : 0000`) */}
              <div className="p-1.5 bg-slate-100/90 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-center">
                <div className="px-2.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-[11px] font-bold text-slate-800 dark:text-slate-100 tracking-wider">
                  {toHex(csVal, 4, false)} : {toHex(ipVal, 4, false)}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto max-h-[385px] font-mono text-[11px] divide-y divide-slate-100 dark:divide-slate-800/50">
                {memoryStreamRows.map(row => {
                  const isHighlighted = highlightedMemPhys === row.physical;
                  return (
                    <div
                      key={row.physical}
                      ref={row.isIpStart ? activeByteRef : undefined}
                      onClick={() => {
                        setHighlightedMemPhys(row.physical);
                        onLocateInMemory(csVal, row.offset);
                      }}
                      title={`Lógica: ${formatAddress(csVal, row.offset)} | Física: ${formatPhysicalAddress(row.physical)} | HEX: ${toHex(row.val, 2)} | DEC: ${row.val} (clic para inspeccionar en Memoria)`}
                      className={`px-2 py-0.5 flex items-center justify-between cursor-pointer transition-colors ${
                        row.isInActiveInst
                          ? 'bg-blue-600 text-white font-bold'
                          : row.isRecent
                          ? 'bg-amber-400 text-black font-bold'
                          : isHighlighted
                          ? 'bg-cyan-500/25 text-cyan-900 dark:text-cyan-200 font-bold ring-1 ring-inset ring-cyan-500'
                          : row.isEverMod
                          ? 'bg-purple-500/20 text-purple-700 dark:text-purple-300 font-bold'
                          : row.isVar
                          ? 'bg-teal-500/10 text-teal-800 dark:text-teal-300 font-semibold'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <span className={row.isInActiveInst ? 'text-white' : 'text-slate-500 dark:text-slate-400'}>
                        {row.physical.toString(16).toUpperCase().padStart(5, '0')}:
                      </span>
                      <span className="flex items-center gap-2">
                        <span
                          className={`w-5 text-right font-bold ${
                            row.isInActiveInst
                              ? 'text-white'
                              : row.isRecent
                              ? 'text-black'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {toHex(row.val, 2, false)}
                        </span>
                        <span
                          className={`w-6 text-right ${
                            row.isInActiveInst
                              ? 'text-blue-100'
                              : row.isRecent
                              ? 'text-black/80'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {row.val.toString(10).padStart(3, '0')}
                        </span>
                        <span
                          className={`w-9 text-left text-[10px] font-bold truncate ${
                            row.isInActiveInst
                              ? 'text-white'
                              : row.isRecent
                              ? 'text-black'
                              : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {row.ascii}
                        </span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* COL 3: Disassembled Instructions Column (Blue Active Bar matching screenshot!) */}
            <div className="col-span-6 sm:col-span-4 xl:col-span-5 flex flex-col overflow-hidden bg-white dark:bg-slate-900">
              {/* Address Box above Disassembly (`0700 : 0100`) */}
              <div className="p-1.5 bg-slate-100/90 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-center">
                <div className="px-2.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-[11px] font-bold text-slate-800 dark:text-slate-100 tracking-wider">
                  {toHex(csVal, 4, false)} : {toHex(ipVal, 4, false)}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto max-h-[385px] font-mono text-[12px] divide-y divide-slate-100 dark:divide-slate-800/50">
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
                          title={`Línea ${row.inst.line} | ${formatAddress(csVal, row.inst.byteOffset)} | HEX: ${row.inst.machineCodeHex} | BIN: ${row.inst.machineCodeBin}`}
                          className={`px-2.5 py-1 cursor-pointer transition-colors flex items-center justify-between gap-2 ${
                            isNext
                              ? 'bg-blue-600 text-white font-bold shadow-sm'
                              : isExec
                              ? 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 font-semibold border-l-2 border-l-emerald-500'
                              : isSel
                              ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300 font-semibold border-l-2 border-l-amber-500'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/40 text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          <span className="truncate font-bold">{row.disasm.mnemonic}</span>
                          <span
                            className={`text-[10px] shrink-0 ${
                              isNext ? 'text-blue-100' : 'text-slate-400'
                            }`}
                          >
                            {row.inst.machineCodeHex}
                          </span>
                        </div>
                      );
                    })}

                    {/* Data variables listed cleanly right after instructions */}
                    {variables.map(v => {
                      const segVal = registers.get(v.segment);
                      const phys = Memory.toPhysicalAddress(segVal, v.offset);
                      const val = v.type === 'DW' ? memory.readWord(phys) : memory.readByte(phys);
                      return (
                        <div
                          key={v.name}
                          onClick={() => {
                            setShowVarsPanel(true);
                            setVarsMinimized(false);
                            setSelectedVarName(v.name);
                            setHighlightedMemPhys(phys);
                          }}
                          className="px-2.5 py-0.5 text-[11px] text-teal-700 dark:text-teal-400 bg-teal-500/5 hover:bg-teal-500/15 cursor-pointer flex items-center justify-between"
                        >
                          <span className="truncate font-bold">
                            {v.originalName} {v.type}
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

          {/* EXACT 8 EMU8086 BOTTOM BUTTONS: screen | source | reset | aux | vars | debug | stack | flags */}
          <div className="bg-slate-100 dark:bg-slate-950 p-2 border-t border-slate-300 dark:border-slate-700 grid grid-cols-4 sm:grid-cols-8 gap-1.5 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setBottomPanel('screen')}
              className={`py-1.5 px-2 rounded-md border text-center transition-all active:scale-95 ${
                bottomPanel === 'screen'
                  ? 'border-blue-600 bg-blue-600 text-white font-bold shadow-sm'
                  : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
              }`}
              title="Abrir pantalla del emulador (salida de INT 21H / INT 10H)"
            >
              screen{screenOutput.length > 0 ? ' •' : ''}
            </button>

            <button
              type="button"
              onClick={() => setShowSourceWindow(prev => !prev)}
              className={`py-1.5 px-2 rounded-md border text-center transition-all active:scale-95 ${
                showSourceWindow
                  ? 'border-cyan-500 bg-cyan-500/15 text-cyan-800 dark:text-cyan-300 font-bold'
                  : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
              }`}
              title="Mostrar u ocultar la ventana de código fuente (original source code)"
            >
              source
            </button>

            <button
              type="button"
              onClick={onReset}
              className="py-1.5 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:border-rose-400 text-slate-800 dark:text-slate-200 text-center transition-all active:scale-95"
              title="Reiniciar CPU, registros, banderas, memoria y pantalla"
            >
              reset
            </button>

            <button
              type="button"
              onClick={() => setBottomPanel('aux')}
              className={`py-1.5 px-2 rounded-md border text-center transition-all active:scale-95 ${
                bottomPanel === 'aux'
                  ? 'border-purple-600 bg-purple-600 text-white font-bold shadow-sm'
                  : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
              }`}
              title="Herramientas auxiliares: Memoria completa 1 MiB y conversor HEX/DEC/BIN"
            >
              aux
            </button>

            <button
              type="button"
              onClick={() => {
                if (!showSourceWindow) {
                  onToggleVariablesWindow();
                } else if (!showVarsPanel) {
                  setShowVarsPanel(true);
                  setVarsMinimized(false);
                } else {
                  setShowVarsPanel(false);
                }
              }}
              className={`py-1.5 px-2 rounded-md border text-center transition-all active:scale-95 ${
                showVarsPanel
                  ? 'border-teal-600 bg-teal-600 text-white font-bold shadow-sm'
                  : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
              }`}
              title="Desplegar u ocultar la ventana de Variables (DB / DW)"
            >
              vars{variables.length > 0 ? ` (${variables.length})` : ''}
            </button>

            <button
              type="button"
              onClick={() => setBottomPanel('debug')}
              className={`py-1.5 px-2 rounded-md border text-center transition-all active:scale-95 ${
                bottomPanel === 'debug'
                  ? errorCount > 0
                    ? 'border-rose-600 bg-rose-600 text-white font-bold shadow-sm'
                    : 'border-emerald-600 bg-emerald-600 text-white font-bold shadow-sm'
                  : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
              }`}
              title="Depuración: Consola de resultados, errores e Historial paso a paso"
            >
              debug{errorCount > 0 ? ` (${errorCount})` : ''}
            </button>

            <button
              type="button"
              onClick={() => setBottomPanel('stack')}
              className={`py-1.5 px-2 rounded-md border text-center transition-all active:scale-95 ${
                bottomPanel === 'stack'
                  ? 'border-indigo-600 bg-indigo-600 text-white font-bold shadow-sm'
                  : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
              }`}
              title="Abrir visor de pila (SS:SP LIFO)"
            >
              stack
            </button>

            <button
              type="button"
              onClick={() => setBottomPanel('flags')}
              className={`py-1.5 px-2 rounded-md border text-center transition-all active:scale-95 ${
                bottomPanel === 'flags'
                  ? 'border-amber-500 bg-amber-500 text-black font-bold shadow-sm'
                  : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
              }`}
              title="Abrir registro FLAGS (16 bits HEX/BIN y 9 banderas interactivas)"
            >
              flags
            </button>
          </div>
        </div>

        {/* ================= RIGHT COLUMN: ORIGINAL SOURCE CODE + VARIABLES WINDOW ================= */}
        {showSourceWindow && (
          <div className="col-span-12 lg:col-span-5 flex flex-col gap-3">
            {/* Top-Right Window: Original Source Code */}
            <div className={showVarsPanel && !varsMinimized ? 'h-[355px]' : 'h-[520px]'}>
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

            {/* Bottom-Right Window: EMU8086 Variables Window (toggled by `vars` button!) */}
            {showVarsPanel && (
              <div className="bg-white dark:bg-slate-900 border-2 border-teal-500/50 rounded-xl shadow-sm overflow-hidden flex flex-col flex-1">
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
                      title="Abrir como ventana flotante redimensionable"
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

                {!varsMinimized && (
                  <div className="p-2 overflow-y-auto max-h-[165px] flex-1">
                    {variables.length === 0 ? (
                      <div className="text-center py-4 text-[11px] text-slate-400 dark:text-slate-500 italic">
                        Sin variables declaradas. Ejemplo:{' '}
                        <code className="font-mono not-italic text-teal-600 dark:text-teal-400">datoA db 5</code>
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
                                  ? 'bg-blue-600 text-white font-bold shadow-sm'
                                  : isSelected
                                  ? 'bg-teal-500/15 text-slate-900 dark:text-slate-100 font-bold'
                                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-bold uppercase tracking-wide">{v.originalName}</span>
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

                              <div className="flex items-center gap-1.5 shrink-0">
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
                                      title="Guardar"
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
                                      title="Editar valor"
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
                                      title="Localizar en Memoria 1 MiB (aux)"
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
            )}
          </div>
        )}
      </div>

      {/* ================= BOTTOM DRAWER (CONTROLLED BY screen | aux | debug | stack | flags) ================= */}
      <div>
        {/* SCREEN: Retro 80x25 Emulator Screen (INT 21H / INT 10H) */}
        {bottomPanel === 'screen' && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm flex flex-col gap-2.5">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
                  <Monitor className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Emulator Screen (Consola 80×25 — INT 21H / INT 10H)
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Salida de texto generada por interrupciones DOS/BIOS (AH=09H cadena &apos;$&apos;, AH=02H carácter, INT 10H AH=0EH)
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-black text-emerald-400 font-mono text-sm p-4 rounded-lg border-2 border-slate-800 min-h-[140px] whitespace-pre-wrap shadow-inner">
              {screenOutput ? (
                <>
                  {screenOutput}
                  <span className="inline-block w-2 h-4 bg-emerald-400 ml-0.5 align-middle animate-pulse" />
                </>
              ) : (
                <div className="text-slate-500 text-xs">
                  C:\8086&gt; Pantalla lista. Usa <span className="text-emerald-400">INT 21H</span> (AH=09H o AH=02H) o carga el ejemplo &quot;Hola Mundo (INT 21H)&quot; para imprimir aquí.
                  <span className="inline-block w-2 h-3.5 bg-emerald-400 ml-1 align-middle animate-pulse" />
                </div>
              )}
            </div>
          </div>
        )}

        {/* FLAGS: Full 16-bit HEX/BIN + Interactive 9 Flags */}
        {bottomPanel === 'flags' && (
          <FlagsPanel flags={flags} recentFlagDeltas={lastStep?.affectedFlags} />
        )}

        {/* STACK: LIFO Stack Viewer */}
        {bottomPanel === 'stack' && (
          <MemoryPanel
            memory={memory}
            registers={registers}
            memoryVersion={memoryVersion}
            programRegions={programRegions}
            forcedTab="stack"
            onEditByte={onEditMemoryByte}
          />
        )}

        {/* AUX: Full 1 MiB Memory Viewer + Quick Base Converter */}
        {bottomPanel === 'aux' && (
          <div className="flex flex-col gap-3">
            {/* Quick Auxiliary Base Converter Bar */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 shadow-sm flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
              <div className="flex items-center gap-2 font-sans font-bold text-slate-800 dark:text-slate-200">
                <Calculator className="w-4 h-4 text-purple-500" />
                <span>Aux — Conversor rápido (16b):</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={auxConvBase}
                  onChange={e => setAuxConvBase(e.target.value as 'DEC' | 'HEX' | 'BIN')}
                  className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-bold"
                >
                  <option value="DEC">DEC</option>
                  <option value="HEX">HEX</option>
                  <option value="BIN">BIN</option>
                </select>
                <input
                  type="text"
                  value={auxConvInput}
                  onChange={e => setAuxConvInput(e.target.value)}
                  className="w-24 px-2 py-1 rounded border border-purple-400 dark:border-purple-600 bg-white dark:bg-slate-950 font-bold text-center"
                />
                <span className="px-2 py-1 rounded bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 font-bold">
                  HEX: {toHex(parsedAuxVal, 4)}
                </span>
                <span className="px-2 py-1 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-bold">
                  DEC: {toDec(parsedAuxVal, 16, false)}
                </span>
                <span className="px-2 py-1 rounded bg-amber-500/10 text-amber-700 dark:text-amber-300 font-bold">
                  BIN: {toBin(parsedAuxVal, 16, true)}
                </span>
              </div>
            </div>

            <MemoryPanel
              memory={memory}
              registers={registers}
              memoryVersion={memoryVersion}
              programRegions={programRegions}
              forcedTab="grid"
              jumpTarget={externalMemoryJump}
              onEditByte={onEditMemoryByte}
            />
          </div>
        )}

        {/* DEBUG: Console + Errors + Step-by-Step History */}
        {bottomPanel === 'debug' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm flex flex-col gap-2.5">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
                <div className="flex items-center gap-2 text-xs font-bold">
                  <Terminal className="w-4 h-4 text-blue-500" />
                  <span>Consola y Errores ({consoleLogs.length})</span>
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

              <div className="bg-[#090d16] text-slate-200 rounded-lg border border-slate-800 p-2.5 max-h-60 overflow-y-auto font-mono text-[11px] flex flex-col gap-1">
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

            <div className="lg:col-span-6">
              <HistoryPanel history={history} onOpenComparison={onOpenComparison} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
