/**
 * 8086 Studio - SmartLift 8086
 * Compact Laboratory 8086 Registers & FLAGS Panel matching the visual reference
 * Supports HEX, DEC, BIN formats and Dark / Light themes.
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
    if (radix === 'DEC') return String(val).padStart(5, ' ');
    if (radix === 'BIN') return val.toString(2).padStart(16, '0');
    return `${val.toString(16).toUpperCase().padStart(4, '0')}h`;
  };

  const fmt8 = (val: number) => {
    if (radix === 'DEC') return String(val).padStart(3, ' ');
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
        title={`${full}: ${toHex(fv, 4)} | DEC: ${toDec(fv, 16, false)} | BIN: ${toBin(fv, 16, true)}`}
        className={`flex items-center justify-between gap-1 px-1.5 py-0.5 rounded font-mono text-[11px] transition-colors ${
          mod ? 'bg-emerald-500/15 ring-1 ring-emerald-500/40' : 'hover:bg-slate-100 dark:hover:bg-slate-800/40'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="font-bold text-cyan-600 dark:text-cyan-400 w-5">{full}</span>
          <span className={`font-bold truncate ${mod ? 'text-emerald-600 dark:text-emerald-300' : 'text-slate-900 dark:text-slate-100'}`}>
            {fmt16(fv)}
          </span>
        </div>
        {radix !== 'BIN' && (
          <div className="flex items-center gap-1.5 text-[10px] shrink-0">
            <span className="text-slate-400 dark:text-slate-500">
              {hi} <strong className={registers.isModified(hi) ? 'text-emerald-500' : 'text-slate-700 dark:text-slate-300'}>{fmt8(hv)}</strong>
            </span>
            <span className="text-slate-400 dark:text-slate-500">
              {lo} <strong className={registers.isModified(lo) ? 'text-emerald-500' : 'text-slate-700 dark:text-slate-300'}>{fmt8(lv)}</strong>
            </span>
          </div>
        )}
      </div>
    );
  };

  const renderReg16 = (reg: RegisterName, accent?: string) => {
    const v = registers.get(reg);
    const mod = registers.isModified(reg);
    return (
      <div
        key={reg}
        title={`${reg}: ${toHex(v, 4)} | DEC: ${toDec(v, 16, false)} | BIN: ${toBin(v, 16, true)}`}
        className={`flex items-center justify-between gap-1 px-1.5 py-0.5 rounded font-mono text-[11px] ${
          mod ? 'bg-emerald-500/15' : ''
        }`}
      >
        <span className={`font-bold ${accent || 'text-slate-500 dark:text-slate-400'}`}>{reg}</span>
        <span
          className={`font-bold truncate ${
            mod
              ? 'text-emerald-600 dark:text-emerald-300'
              : reg === 'IP'
              ? 'text-blue-600 dark:text-cyan-300'
              : 'text-slate-900 dark:text-slate-100'
          }`}
        >
          {radix === 'BIN' ? toHex(v, 4, false) + 'h' : fmt16(v)}
        </span>
      </div>
    );
  };

  return (
    <div className="bg-white dark:bg-[#0b1322] border border-slate-300 dark:border-cyan-500/30 rounded-xl shadow-sm overflow-hidden flex flex-col h-full">
      {/* Header */}
      <div className="px-2.5 py-1.5 bg-slate-100 dark:bg-[#0e1a2e] border-b border-slate-200 dark:border-cyan-500/20 flex items-center justify-between gap-1">
        <div className="flex items-center gap-1.5 min-w-0">
          <Cpu className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
          <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
            Registros (8086)
          </span>
        </div>

        {/* HEX / DEC / BIN toggle */}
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

      {/* Body */}
      <div className="p-2 flex-1 flex flex-col justify-between gap-1.5 overflow-y-auto">
        {/* General Purpose AX..DX with AH/AL..DH/DL */}
        <div className="flex flex-col gap-0.5 pb-1.5 border-b border-slate-200 dark:border-slate-800/80">
          {renderGP('AX', 'AH', 'AL')}
          {renderGP('BX', 'BH', 'BL')}
          {renderGP('CX', 'CH', 'CL')}
          {renderGP('DX', 'DH', 'DL')}
        </div>

        {/* Segment Registers: CS, DS, SS, ES */}
        <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 pb-1.5 border-b border-slate-200 dark:border-slate-800/80">
          {renderReg16('CS', 'text-purple-600 dark:text-purple-400')}
          {renderReg16('DS', 'text-purple-600 dark:text-purple-400')}
          {renderReg16('SS', 'text-purple-600 dark:text-purple-400')}
          {renderReg16('ES', 'text-purple-600 dark:text-purple-400')}
        </div>

        {/* Pointers & Index: IP, SP, BP, SI, DI */}
        <div className="flex flex-col gap-0.5 pb-1.5 border-b border-slate-200 dark:border-slate-800/80">
          <div className="grid grid-cols-2 gap-x-2">
            {renderReg16('IP', 'text-blue-600 dark:text-cyan-400')}
            {renderReg16('SP', 'text-indigo-600 dark:text-indigo-400')}
          </div>
          <div className="grid grid-cols-3 gap-x-1">
            {renderReg16('BP', 'text-amber-600 dark:text-amber-400')}
            {renderReg16('SI', 'text-amber-600 dark:text-amber-400')}
            {renderReg16('DI', 'text-amber-600 dark:text-amber-400')}
          </div>
        </div>

        {/* FLAGS LEDs matching reference image */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between text-[10px] font-mono">
            <span className="font-bold text-slate-600 dark:text-slate-400">FLAGS</span>
            <span className="text-cyan-600 dark:text-cyan-400 font-bold">
              {toHex(flags.toWord(), 4)}
            </span>
          </div>
          <div className="grid grid-cols-9 gap-0.5 text-center">
            {FLAG_ORDER.map(flag => {
              const active = flags.get(flag);
              return (
                <div
                  key={flag}
                  title={`${flag} = ${active ? 1 : 0}`}
                  className="flex flex-col items-center gap-1"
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
    </div>
  );
};
