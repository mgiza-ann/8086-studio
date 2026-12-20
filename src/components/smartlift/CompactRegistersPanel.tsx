/**
 * 8086 Studio - SmartLift 8086
 * Sleek Horizontal Laboratory 8086 Registers & FLAGS Panel
 * Displays AX..DX (with H/L), CS/DS/SS/ES, IP/SP/BP/SI/DI, and glowing FLAGS LEDs cleanly.
 */

import React from 'react';
import { Registers, RegisterName } from '../../models/Registers';
import { Flags, FlagName } from '../../models/Flags';
import { toHex, toDec, toBin } from '../../utils/Formatters';
import { Cpu } from 'lucide-react';

interface CompactRegistersPanelProps {
  registers: Registers;
  flags: Flags;
  radix: 'HEX' | 'DEC' | 'BIN';
  onRadixChange: (r: 'HEX' | 'DEC' | 'BIN') => void;
}

const FLAG_ORDER: FlagName[] = ['CF', 'PF', 'AF', 'ZF', 'SF', 'TF', 'IF', 'DF', 'OF'];

export const CompactRegistersPanel: React.FC<CompactRegistersPanelProps> = ({
  registers,
  flags,
  radix,
  onRadixChange,
}) => {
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

    return (
      <div
        key={full}
        title={`${full}: ${toHex(fv, 4)} (${hi}=${toHex(hv, 2)}, ${lo}=${toHex(lv, 2)}) | DEC: ${toDec(fv, 16, false)} | BIN: ${toBin(fv, 16, true)}`}
        className={`px-2 py-1 rounded-md border font-mono text-[11px] flex items-center justify-between gap-1 transition-colors ${
          mod
            ? 'bg-emerald-500/15 border-emerald-500/50'
            : 'bg-slate-50 dark:bg-[#080f1d] border-slate-200 dark:border-slate-800/90'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="font-black text-cyan-600 dark:text-cyan-400">{full}</span>
          <span className={`font-bold truncate ${mod ? 'text-emerald-600 dark:text-emerald-300' : 'text-slate-900 dark:text-slate-100'}`}>
            {fmt16(fv)}
          </span>
        </div>
        {radix !== 'BIN' && (
          <span className="text-[9.5px] text-slate-500 dark:text-slate-400 shrink-0">
            {fmt8(hv)}<span className="opacity-40 mx-0.5">|</span>{fmt8(lv)}
          </span>
        )}
      </div>
    );
  };

  const renderSmallReg = (reg: RegisterName, accent: string) => {
    const v = registers.get(reg);
    const mod = registers.isModified(reg);
    return (
      <div
        key={reg}
        title={`${reg}: ${toHex(v, 4)} | DEC: ${toDec(v, 16, false)} | BIN: ${toBin(v, 16, true)}`}
        className={`px-1.5 py-0.5 rounded border font-mono text-[10px] flex items-center justify-between gap-1 ${
          mod
            ? 'bg-emerald-500/15 border-emerald-500/40'
            : 'bg-slate-50 dark:bg-[#080f1d] border-slate-200 dark:border-slate-800/80'
        }`}
      >
        <span className={`font-bold ${accent}`}>{reg}</span>
        <span className={`font-bold ${mod ? 'text-emerald-600 dark:text-emerald-300' : 'text-slate-800 dark:text-slate-200'}`}>
          {radix === 'DEC' ? v : `${v.toString(16).toUpperCase().padStart(4, '0')}h`}
        </span>
      </div>
    );
  };

  return (
    <div className="bg-white dark:bg-[#0b1322] border border-slate-300 dark:border-cyan-500/30 rounded-xl shadow-sm overflow-hidden flex flex-col">
      {/* Header */}
      <div className="px-2.5 py-1 bg-slate-100 dark:bg-[#0e1a2e] border-b border-slate-200 dark:border-cyan-500/20 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Cpu className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
          <span className="text-[11px] font-bold text-slate-900 dark:text-slate-100">
            Registros y Banderas (8086)
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
            FLAGS <strong className="text-cyan-600 dark:text-cyan-400">{toHex(flags.toWord(), 4)}</strong>
          </span>
          <div className="flex items-center bg-slate-200 dark:bg-slate-950 p-0.5 rounded border border-slate-300 dark:border-slate-700 text-[9px] font-mono font-bold">
            {(['HEX', 'DEC', 'BIN'] as const).map(r => (
              <button
                key={r}
                type="button"
                onClick={() => onRadixChange(r)}
                className={`px-1.5 py-0.2 rounded transition-colors ${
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

      {/* Compact Structured Body */}
      <div className="p-2 flex flex-col gap-1.5">
        {/* Row 1: AX, BX, CX, DX (2x2 grid showing full 16-bit + H|L) */}
        <div className="grid grid-cols-2 gap-1.5">
          {renderGP('AX', 'AH', 'AL')}
          {renderGP('BX', 'BH', 'BL')}
          {renderGP('CX', 'CH', 'CL')}
          {renderGP('DX', 'DH', 'DL')}
        </div>

        {/* Row 2: Key Pointers & Segments (IP, SP, CS, DS, SS, ES, BP, SI, DI) */}
        <div className="grid grid-cols-3 gap-1">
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

        {/* Row 3: 9 Glowing FLAGS LEDs */}
        <div className="pt-1 border-t border-slate-200 dark:border-slate-800/80 grid grid-cols-9 gap-1 text-center">
          {FLAG_ORDER.map(flag => {
            const active = flags.get(flag);
            return (
              <div
                key={flag}
                title={`${flag} = ${active ? 1 : 0}`}
                className="flex flex-col items-center gap-0.5"
              >
                <span className="text-[9px] font-mono font-bold text-slate-600 dark:text-slate-400">
                  {flag}
                </span>
                <span
                  className={`w-2.5 h-2.5 rounded-full border transition-all ${
                    active
                      ? 'bg-emerald-400 border-emerald-200 shadow-[0_0_8px_rgba(52,211,153,0.95)]'
                      : 'bg-slate-300 dark:bg-slate-700 border-slate-400 dark:border-slate-600'
                  }`}
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
