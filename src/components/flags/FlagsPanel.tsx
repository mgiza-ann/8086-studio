/**
 * 8086 Studio - Intel 8086 Simulator
 * Component: FlagsPanel - Intel 8086 FLAGS Register Status
 */

import React from 'react';
import { Flags, FlagName, FLAG_NAMES, FLAG_DESCRIPTIONS } from '../../models/Flags';
import { FlagDelta } from '../../models/HistoryStep';
import { Flag, Sparkles } from 'lucide-react';

interface FlagsPanelProps {
  flags: Flags;
  recentFlagDeltas?: FlagDelta[];
}

export const FlagsPanel: React.FC<FlagsPanelProps> = ({ flags, recentFlagDeltas = [] }) => {
  const modifiedSet = new Set(recentFlagDeltas.map(d => d.flag));

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 mb-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
            <Flag className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 font-sans">
              Registro FLAGS (Banderas)
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Estado lógico y de control del procesador
            </p>
          </div>
        </div>

        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
          Palabra: <span className="font-bold text-cyan-600 dark:text-cyan-400">0x{flags.toWord().toString(16).toUpperCase().padStart(4, '0')}</span>
        </div>
      </div>

      {/* Grid of flags */}
      <div className="grid grid-cols-3 sm:grid-cols-9 gap-2">
        {FLAG_NAMES.map(flagName => {
          const isActive = flags.get(flagName);
          const isRecentlyModified = modifiedSet.has(flagName);
          const meta = FLAG_DESCRIPTIONS[flagName];

          return (
            <div
              key={flagName}
              title={`${flagName} (${meta.name}): ${meta.description}`}
              className={`relative flex flex-col items-center justify-center p-2 rounded-lg border transition-all duration-300 font-mono text-xs ${
                isRecentlyModified
                  ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 shadow-sm shadow-amber-500/20'
                  : isActive
                  ? 'border-cyan-500/40 bg-cyan-50/50 dark:bg-cyan-950/20'
                  : 'border-slate-200 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-950/50 opacity-75'
              }`}
            >
              {isRecentlyModified && (
                <span className="absolute -top-1.5 -right-1 flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-amber-500"></span>
                </span>
              )}

              {/* Flag Code */}
              <span className="font-bold text-xs tracking-wider text-slate-900 dark:text-slate-100 mb-1">
                {flagName}
              </span>

              {/* Status Value Badge */}
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                  isActive
                    ? 'bg-cyan-500 text-black shadow-sm'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                {isActive ? '1' : '0'}
              </span>

              {/* Bit position */}
              <span className="text-[9px] text-slate-400 dark:text-slate-500 mt-1">
                bit {meta.bit}
              </span>

              {/* Modified indicator label */}
              {isRecentlyModified && (
                <div className="flex items-center gap-0.5 text-[8px] text-amber-600 dark:text-amber-400 font-sans font-semibold mt-1">
                  <Sparkles className="w-2.5 h-2.5" />
                  <span>Modif.</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
