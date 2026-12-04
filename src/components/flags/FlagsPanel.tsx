/**
 * 8086 Studio - Intel 8086 Simulator
 * Component: FlagsPanel - Enhanced Intel 8086 FLAGS Register (HEX + BIN + Explanations + Bit 1 Reserved)
 */

import React, { useState } from 'react';
import { Flags, FlagName, FLAG_NAMES, FLAG_DESCRIPTIONS } from '../../models/Flags';
import { FlagDelta } from '../../models/HistoryStep';
import { toHex } from '../../utils/Formatters';
import { Flag, Sparkles, Info, ArrowRight } from 'lucide-react';

interface FlagsPanelProps {
  flags: Flags;
  recentFlagDeltas?: FlagDelta[];
}

const BIT_LAYOUT_16: { bit: number; label: string; flag?: FlagName; reserved?: boolean }[] = [
  { bit: 15, label: '0', reserved: true },
  { bit: 14, label: '0', reserved: true },
  { bit: 13, label: '0', reserved: true },
  { bit: 12, label: '0', reserved: true },
  { bit: 11, label: 'OF', flag: 'OF' },
  { bit: 10, label: 'DF', flag: 'DF' },
  { bit: 9, label: 'IF', flag: 'IF' },
  { bit: 8, label: 'TF', flag: 'TF' },
  { bit: 7, label: 'SF', flag: 'SF' },
  { bit: 6, label: 'ZF', flag: 'ZF' },
  { bit: 5, label: '0', reserved: true },
  { bit: 4, label: 'AF', flag: 'AF' },
  { bit: 3, label: '0', reserved: true },
  { bit: 2, label: 'PF', flag: 'PF' },
  { bit: 1, label: '1*', reserved: true },
  { bit: 0, label: 'CF', flag: 'CF' },
];

export const FlagsPanel: React.FC<FlagsPanelProps> = ({ flags, recentFlagDeltas = [] }) => {
  const [selectedFlag, setSelectedFlag] = useState<FlagName | null>(null);
  const deltaMap = new Map<FlagName, FlagDelta>();
  for (const d of recentFlagDeltas) {
    deltaMap.set(d.flag, d);
  }

  const word = flags.toWord();
  const hexVal = toHex(word, 4, true);
  const binVal = flags.toBinaryString(true);

  const activeInfoFlag: FlagName =
    selectedFlag || (recentFlagDeltas.length > 0 ? recentFlagDeltas[0].flag : 'CF');
  const activeMeta = FLAG_DESCRIPTIONS[activeInfoFlag];

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm flex flex-col gap-3 font-sans">
      {/* Header with HEX and BIN representation */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
            <Flag className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Registro FLAGS (16 bits)
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Bit 1 reservado siempre en 1 (inicio: 0002H)
            </p>
          </div>
        </div>

        {/* HEX & BIN Readout */}
        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
          <div className="px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <span className="text-slate-500 dark:text-slate-400 mr-1">HEX:</span>
            <span className="font-bold text-cyan-600 dark:text-cyan-400">{hexVal}</span>
          </div>
          <div className="px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <span className="text-slate-500 dark:text-slate-400 mr-1">BIN:</span>
            <span className="font-bold text-amber-600 dark:text-amber-400">{binVal}</span>
          </div>
        </div>
      </div>

      {/* 16-bit Visual Bit-Map Strip */}
      <div className="overflow-x-auto">
        <div className="grid grid-cols-16 min-w-[420px] gap-0.5 text-center font-mono text-[9px]" style={{ gridTemplateColumns: 'repeat(16, minmax(0, 1fr))' }}>
          {BIT_LAYOUT_16.map(item => {
            const bitVal = (word >> item.bit) & 1;
            const isChanged = item.flag ? deltaMap.has(item.flag) : false;
            return (
              <div
                key={item.bit}
                title={
                  item.flag
                    ? `Bit ${item.bit} — ${item.flag} (${FLAG_DESCRIPTIONS[item.flag].name})`
                    : item.bit === 1
                    ? 'Bit 1 — Reservado por hardware (siempre 1 en Intel 8086)'
                    : `Bit ${item.bit} — Reservado (0)`
                }
                onClick={() => item.flag && setSelectedFlag(item.flag)}
                className={`rounded py-1 border transition-colors ${
                  item.flag ? 'cursor-pointer' : ''
                } ${
                  isChanged
                    ? 'border-amber-500 bg-amber-500/20 text-amber-700 dark:text-amber-300 font-bold'
                    : item.bit === 1
                    ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 font-bold'
                    : item.reserved
                    ? 'border-slate-200/70 dark:border-slate-800/60 bg-slate-50 dark:bg-slate-950/40 text-slate-400 dark:text-slate-600'
                    : bitVal === 1
                    ? 'border-cyan-500/40 bg-cyan-50 dark:bg-cyan-950/40 text-cyan-700 dark:text-cyan-300 font-bold'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400'
                }`}
              >
                <div className="text-[8px] opacity-60">{item.bit}</div>
                <div className="font-bold text-[9px]">{item.label}</div>
                <div className="text-[10px] font-bold">{bitVal}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Interactive Flag Cards Grid */}
      <div className="grid grid-cols-3 sm:grid-cols-9 gap-1.5">
        {FLAG_NAMES.map(flagName => {
          const isActive = flags.get(flagName);
          const delta = deltaMap.get(flagName);
          const isRecentlyModified = !!delta;
          const isSelected = activeInfoFlag === flagName;
          const meta = FLAG_DESCRIPTIONS[flagName];

          return (
            <button
              type="button"
              key={flagName}
              onClick={() => setSelectedFlag(flagName)}
              title={`${flagName} (${meta.name}): ${meta.description}`}
              className={`relative flex flex-col items-center justify-center p-2 rounded-lg border transition-all duration-300 font-mono text-xs text-center ${
                isRecentlyModified
                  ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 shadow-sm shadow-amber-500/20 ring-1 ring-amber-400/50'
                  : isSelected
                  ? 'border-cyan-500 bg-cyan-50/70 dark:bg-cyan-950/30'
                  : isActive
                  ? 'border-cyan-500/40 bg-cyan-50/40 dark:bg-cyan-950/20'
                  : 'border-slate-200 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-950/50 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              {isRecentlyModified && (
                <span className="absolute -top-1.5 -right-1 flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-amber-500"></span>
                </span>
              )}

              {/* Flag Code */}
              <span className="font-bold text-xs tracking-wider text-slate-900 dark:text-slate-100">
                {flagName}
              </span>

              {/* Short Spanish meaning */}
              <span className="font-sans text-[9px] text-slate-500 dark:text-slate-400 truncate max-w-full mb-1">
                {meta.shortLabel}
              </span>

              {/* Status Value Badge (with transition if changed) */}
              {delta ? (
                <span className="flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500 text-black shadow-sm">
                  <span>{delta.oldValue ? '1' : '0'}</span>
                  <ArrowRight className="w-2.5 h-2.5" />
                  <span>{delta.newValue ? '1' : '0'}</span>
                </span>
              ) : (
                <span
                  className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                    isActive
                      ? 'bg-cyan-500 text-black shadow-sm'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {isActive ? '1' : '0'}
                </span>
              )}

              {/* Modified indicator */}
              {isRecentlyModified && (
                <div className="flex items-center gap-0.5 text-[8px] text-amber-600 dark:text-amber-400 font-sans font-semibold mt-1">
                  <Sparkles className="w-2.5 h-2.5" />
                  <span>Cambió</span>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Interactive Explanation Card for Selected / Modified Flag */}
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-2.5 flex items-start gap-2 text-xs">
        <Info className="w-4 h-4 text-cyan-500 shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
            <span className="font-mono font-bold text-cyan-600 dark:text-cyan-400">
              {activeInfoFlag} — {activeMeta.name}
            </span>
            <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-mono">
              Bit {activeMeta.bit}
            </span>
            <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 capitalize">
              Bandera de {activeMeta.category}
            </span>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
            {activeMeta.description} <span className="text-slate-500 dark:text-slate-400">({activeMeta.whenSet}).</span>
          </p>
        </div>
      </div>
    </div>
  );
};
