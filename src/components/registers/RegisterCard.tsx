/**
 * 8086 Studio - Intel 8086 Simulator
 * Component: RegisterCard - Displays a single 8086 register with full representations
 */

import React from 'react';
import { RegisterName, REGISTER_METADATA } from '../../models/Registers';
import { toHex, toDec, toBin } from '../../utils/Formatters';
import { THEME_COLORS } from '../../utils/Colors';
import { Activity } from 'lucide-react';

interface RegisterCardProps {
  name: RegisterName;
  currentValue: number;
  previousValue: number;
  initialValue: number;
  isModified: boolean;
  radix: 'HEX' | 'DEC' | 'BIN';
  subParts?: {
    highName: RegisterName;
    highVal: number;
    highModified: boolean;
    lowName: RegisterName;
    lowVal: number;
    lowModified: boolean;
  };
}

export const RegisterCard: React.FC<RegisterCardProps> = ({
  name,
  currentValue,
  previousValue,
  initialValue,
  isModified,
  radix,
  subParts,
}) => {
  const meta = REGISTER_METADATA[name];
  const is16Bit = meta.bits === 16;
  const styleToken = isModified ? THEME_COLORS.changedRegister : THEME_COLORS.unchanged;

  return (
    <div
      className={`relative rounded-lg border p-2.5 transition-all duration-300 font-mono text-xs ${styleToken.border} ${styleToken.bg} ${
        isModified ? 'shadow-sm shadow-emerald-500/20' : ''
      }`}
      title={`${meta.name}: ${meta.description}`}
    >
      {/* Header: Register Name, Category & Modified Badge */}
      <div className="flex items-center justify-between mb-1.5 font-sans">
        <div className="flex items-center gap-1.5">
          <span className="font-bold font-mono text-sm tracking-wide text-cyan-600 dark:text-cyan-400">
            {name}
          </span>
          <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
            {meta.bits}b
          </span>
        </div>

        {isModified && (
          <span className="flex items-center gap-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-950/80 px-1.5 py-0.5 rounded animate-pulse">
            <Activity className="w-2.5 h-2.5" />
            <span>Modificado</span>
          </span>
        )}
      </div>

      {/* Main Value Display */}
      <div className="flex items-baseline justify-between mb-2">
        <div className="text-base font-bold text-slate-900 dark:text-slate-100 font-mono tracking-wider">
          {radix === 'HEX' && toHex(currentValue, is16Bit ? 4 : 2)}
          {radix === 'DEC' && `${toDec(currentValue, is16Bit ? 16 : 8, false)} (±${toDec(currentValue, is16Bit ? 16 : 8, true)})`}
          {radix === 'BIN' && toBin(currentValue, is16Bit ? 16 : 8, true)}
        </div>

        {/* Previous Value indication */}
        {previousValue !== currentValue && (
          <div className="text-[10px] text-slate-400 dark:text-slate-500 line-through">
            {toHex(previousValue, is16Bit ? 4 : 2)}
          </div>
        )}
      </div>

      {/* Synchronized 8-bit subdivisions if general 16-bit register (AX, BX, CX, DX) */}
      {subParts && (
        <div className="pt-1.5 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 gap-1.5">
          {/* High byte (AH/BH/CH/DH) */}
          <div
            className={`px-1.5 py-1 rounded text-[11px] flex items-center justify-between border ${
              subParts.highModified
                ? 'border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400'
            }`}
          >
            <span className="font-semibold">{subParts.highName}:</span>
            <span className="font-mono">{toHex(subParts.highVal, 2)}</span>
          </div>

          {/* Low byte (AL/BL/CL/DL) */}
          <div
            className={`px-1.5 py-1 rounded text-[11px] flex items-center justify-between border ${
              subParts.lowModified
                ? 'border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400'
            }`}
          >
            <span className="font-semibold">{subParts.lowName}:</span>
            <span className="font-mono">{toHex(subParts.lowVal, 2)}</span>
          </div>
        </div>
      )}

      {/* Compact Secondary Radix Info (when not in that radix mode) */}
      <div className="mt-1.5 text-[10px] text-slate-500 dark:text-slate-400 flex items-center justify-between border-t border-slate-100 dark:border-slate-800/60 pt-1">
        <span>Ini: {toHex(initialValue, is16Bit ? 4 : 2)}</span>
        <span>Dec: {toDec(currentValue, is16Bit ? 16 : 8, false)}</span>
      </div>
    </div>
  );
};
