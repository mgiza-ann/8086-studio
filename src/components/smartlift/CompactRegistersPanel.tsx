/**
 * 8086 Studio - SmartLift 8086
 * Sleek Horizontal Laboratory 8086 Registers & FLAGS Panel
 * Displays AX..DX (with H/L), CS/DS/SS/ES, IP/SP/BP/SI/DI, and FLAGS with 1/0 indicators,
 * contextual hover help, temporary delta highlight, and 1-click Copy buttons.
 */

import React, { useState, useCallback } from 'react';
import { Registers, RegisterName } from '../../models/Registers';
import { Flags, FlagName } from '../../models/Flags';
import { HistoryStep } from '../../models/HistoryStep';
import { toHex, toDec, toBin } from '../../utils/Formatters';
import { copyTextToClipboard } from '../../utils/ExportUtils';
import { Cpu, Copy, Check } from 'lucide-react';

interface CompactRegistersPanelProps {
  registers: Registers;
  flags: Flags;
  radix: 'HEX' | 'DEC' | 'BIN';
  lastStep?: HistoryStep | null;
  hideTitleBar?: boolean;
  onRadixChange: (r: 'HEX' | 'DEC' | 'BIN') => void;
}

const FLAG_ORDER: FlagName[] = ['CF', 'PF', 'AF', 'ZF', 'SF', 'TF', 'IF', 'DF', 'OF'];

const REGISTER_HELP: Partial<Record<RegisterName, string>> = {
  AX: 'Acumulador principal (AH alto, AL bajo). Usado en IN/OUT y aritmética.',
  BX: 'Registro base (BH/BL) para direccionamiento indirecto [BX].',
  CX: 'Contador (CH/CL) para bucles LOOP y desplazamientos.',
  DX: 'Registro de datos (DH/DL) y dirección de puerto indirecto en IN/OUT.',
  IP: 'Instruction Pointer — desplazamiento de la próxima instrucción en CS:IP.',
  SP: 'Stack Pointer — tope actual de la pila en SS:SP.',
  CS: 'Code Segment — segmento del código ensamblador en memoria.',
  DS: 'Data Segment — segmento principal de variables y datos.',
  SS: 'Stack Segment — segmento de la pila LIFO.',
  ES: 'Extra Segment — segmento auxiliar de datos.',
  BP: 'Base Pointer — puntero base para marcos de pila.',
  SI: 'Source Index — índice de origen para operaciones de memoria.',
  DI: 'Destination Index — índice de destino para operaciones de memoria.',
};

const FLAG_HELP: Record<FlagName, string> = {
  CF: 'Carry Flag — acarreo o préstamo sin signo',
  PF: 'Parity Flag — paridad par en los 8 bits bajos',
  AF: 'Auxiliary Flag — acarreo en nibble bajo (BCD)',
  ZF: 'Zero Flag — 1 cuando el resultado es cero (ej. CMP iguales o TEST=0)',
  SF: 'Sign Flag — bit de signo del resultado (negativo en complemento a 2)',
  TF: 'Trap Flag — habilita interrupción paso a paso',
  IF: 'Interrupt Flag — habilita interrupciones enmascarables',
  DF: 'Direction Flag — dirección de operaciones con cadenas',
  OF: 'Overflow Flag — desbordamiento aritmético con signo',
};

export const CompactRegistersPanel: React.FC<CompactRegistersPanelProps> = React.memo(
  ({ registers, flags, radix, lastStep = null, hideTitleBar = false, onRadixChange }) => {
    const [copiedKey, setCopiedKey] = useState<string | null>(null);

    const handleCopy = useCallback(async (key: string, text: string) => {
      const ok = await copyTextToClipboard(text);
      if (ok) {
        setCopiedKey(key);
        setTimeout(() => {
          setCopiedKey(prev => (prev === key ? null : prev));
        }, 1100);
      }
    }, []);

    const changedFlagsSet = new Set<FlagName>(
      lastStep ? lastStep.affectedFlags.map(f => f.flag) : []
    );

    const fmt16 = (val: number) => {
      if (radix === 'DEC') return String(val);
      if (radix === 'BIN') return val.toString(2).padStart(16, '0');
      return `${val.toString(16).toUpperCase().padStart(4, '0')}h`;
    };

    const fmt8 = (val: number) => {
      if (radix === 'DEC') return String(val);
      if (radix === 'BIN') return val.toString(2).padStart(8, '0');
      return `${val.toString(16).toUpperCase().padStart(2, '0')}h`;
    };

    const renderGP = (full: 'AX' | 'BX' | 'CX' | 'DX', hi: RegisterName, lo: RegisterName) => {
      const fv = registers.get(full);
      const hv = registers.get(hi);
      const lv = registers.get(lo);
      const mod = registers.isModified(full) || registers.isModified(hi) || registers.isModified(lo);
      const formatted = fmt16(fv);
      const isCopied = copiedKey === full;

      return (
        <div
          key={full}
          title={`${full}: ${toHex(fv, 4)} (${hi}=${toHex(hv, 2)}, ${lo}=${toHex(lv, 2)}) | DEC: ${toDec(fv, 16, false)} | BIN: ${toBin(fv, 16, true)} — ${REGISTER_HELP[full] || ''}`}
          className={`px-2 py-1 rounded-md border font-mono text-[13px] flex items-center justify-between gap-1 transition-all ${
            mod
              ? 'bg-emerald-500/15 border-emerald-500/60 ring-1 ring-emerald-400/40'
              : 'bg-slate-50 dark:bg-[#080f1d] border-slate-200 dark:border-slate-800/90'
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-black text-cyan-700 dark:text-cyan-400">{full}</span>
            <span
              className={`font-bold truncate ${
                mod ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {formatted}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {radix !== 'BIN' && (
              <span className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:inline">
                {fmt8(hv)}
                <span className="opacity-40 mx-0.5">|</span>
                {fmt8(lv)}
              </span>
            )}
            <button
              type="button"
              onClick={() => handleCopy(full, formatted)}
              aria-label={`Copiar valor de ${full} (${formatted})`}
              title={`Copiar ${full} = ${formatted}`}
              className="p-0.5 rounded text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              {isCopied ? (
                <Check className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      );
    };

    const renderSmallReg = (reg: RegisterName, accent: string) => {
      const v = registers.get(reg);
      const mod = registers.isModified(reg);
      const valStr = radix === 'DEC' ? String(v) : `${v.toString(16).toUpperCase().padStart(4, '0')}h`;
      const isCopied = copiedKey === reg;

      return (
        <div
          key={reg}
          title={`${reg}: ${toHex(v, 4)} | DEC: ${toDec(v, 16, false)} | BIN: ${toBin(v, 16, true)} — ${REGISTER_HELP[reg] || ''}`}
          className={`px-1.5 py-0.5 rounded border font-mono text-[13px] flex items-center justify-between gap-1 transition-all ${
            mod
              ? 'bg-emerald-500/15 border-emerald-500/50 ring-1 ring-emerald-400/40'
              : 'bg-slate-50 dark:bg-[#080f1d] border-slate-200 dark:border-slate-800/80'
          }`}
        >
          <span className={`font-bold ${accent}`}>{reg}</span>
          <div className="flex items-center gap-0.5 min-w-0">
            <span
              className={`font-bold truncate ${
                mod ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-800 dark:text-slate-200'
              }`}
            >
              {valStr}
            </span>
            <button
              type="button"
              onClick={() => handleCopy(reg, valStr)}
              aria-label={`Copiar valor de ${reg}`}
              title={`Copiar ${reg} = ${valStr}`}
              className="p-0.5 rounded text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              {isCopied ? (
                <Check className="w-3 h-3 text-emerald-500" aria-hidden="true" />
              ) : (
                <Copy className="w-3 h-3" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      );
    };

    const flagsWordHex = toHex(flags.toWord(), 4);

    return (
      <div className="bg-white dark:bg-[#0b1322] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden flex flex-col h-full">
        {/* Toolbar */}
        <div className="px-2.5 py-1 bg-slate-100 dark:bg-[#0e1a2e] border-b border-slate-200 dark:border-cyan-500/20 flex items-center justify-between gap-2 shrink-0">
          {!hideTitleBar ? (
            <div className="flex items-center gap-1.5">
              <Cpu className="w-4 h-4 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
              <span className="text-[14px] font-bold text-slate-900 dark:text-slate-100">
                Registros y Banderas (8086)
              </span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => handleCopy('FLAGS', flagsWordHex)}
              title={`Copiar palabra de banderas FLAGS = ${flagsWordHex}`}
              className="inline-flex items-center gap-1 text-[12px] font-mono text-slate-600 dark:text-slate-300 hover:text-cyan-600 dark:hover:text-cyan-300"
            >
              <span>FLAGS</span>
              <strong className="text-cyan-700 dark:text-cyan-400">{flagsWordHex}</strong>
              {copiedKey === 'FLAGS' ? (
                <Check className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5 opacity-60" aria-hidden="true" />
              )}
            </button>
          )}

          <div className="flex items-center gap-2">
            {!hideTitleBar && (
              <span className="text-[12px] font-mono text-slate-500 dark:text-slate-400">
                FLAGS <strong className="text-cyan-600 dark:text-cyan-400">{flagsWordHex}</strong>
              </span>
            )}
            <div
              role="group"
              aria-label="Formato numérico de registros"
              className="flex items-center bg-slate-200 dark:bg-slate-950 p-0.5 rounded border border-slate-300 dark:border-slate-700 text-[11px] font-mono font-bold"
            >
              {(['HEX', 'DEC', 'BIN'] as const).map(r => (
                <button
                  key={r}
                  type="button"
                  onClick={() => onRadixChange(r)}
                  aria-pressed={radix === r}
                  className={`px-1.5 py-0.5 rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                    radix === r
                      ? 'bg-cyan-500 text-slate-950'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Structured Body */}
        <div className="p-2 flex flex-col gap-1.5 overflow-auto flex-1">
          {/* Row 1: AX, BX, CX, DX */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {renderGP('AX', 'AH', 'AL')}
            {renderGP('BX', 'BH', 'BL')}
            {renderGP('CX', 'CH', 'CL')}
            {renderGP('DX', 'DH', 'DL')}
          </div>

          {/* Row 2: Pointers & Segments */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1">
            {renderSmallReg('IP', 'text-blue-600 dark:text-cyan-400')}
            {renderSmallReg('SP', 'text-indigo-600 dark:text-indigo-400')}
            {renderSmallReg('CS', 'text-purple-600 dark:text-purple-400')}
            {renderSmallReg('DS', 'text-purple-600 dark:text-purple-400')}
            {renderSmallReg('SS', 'text-purple-600 dark:text-purple-400')}
            {renderSmallReg('ES', 'text-purple-600 dark:text-purple-400')}
            {renderSmallReg('BP', 'text-amber-600 dark:text-amber-400')}
            {renderSmallReg('SI', 'text-amber-600 dark:text-amber-400')}
            {renderSmallReg('DI', 'text-amber-600 dark:text-amber-400')}
          </div>

          {/* Row 3: 9 FLAGS with accessible numeric 0/1 indicator + delta highlight */}
          <div className="pt-1.5 border-t border-slate-200 dark:border-slate-800/80 grid grid-cols-9 gap-1 text-center">
            {FLAG_ORDER.map(flag => {
              const active = flags.get(flag);
              const changed = changedFlagsSet.has(flag);
              return (
                <div
                  key={flag}
                  title={`${flag} = ${active ? 1 : 0} — ${FLAG_HELP[flag]}`}
                  className={`flex flex-col items-center gap-0.5 py-0.5 rounded ${
                    changed ? 'bg-amber-500/20 ring-1 ring-amber-400/60' : ''
                  }`}
                >
                  <span className="text-[11px] font-mono font-bold text-slate-700 dark:text-slate-300">
                    {flag}
                  </span>
                  <span
                    className={`inline-flex items-center justify-center w-5 h-5 rounded-full border font-mono text-[11px] font-black transition-all ${
                      active
                        ? 'bg-emerald-500 border-emerald-200 text-slate-950 shadow-[0_0_8px_rgba(52,211,153,0.75)]'
                        : 'bg-slate-200 dark:bg-slate-800 border-slate-400 dark:border-slate-600 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {active ? '1' : '0'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }
);

CompactRegistersPanel.displayName = 'CompactRegistersPanel';
