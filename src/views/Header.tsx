/**
 * 8086 Studio - Intel 8086 Simulator
 * View: Header Navigation Bar (Section 2A: Logo, Simulator Status, Ejemplos, Referencia, Theme Toggle)
 */

import React from 'react';
import { ExecutionStatus } from '../models/CPUState';
import { Cpu, Sun, Moon, BookOpen, Sparkles, AlertTriangle, StopCircle, LayoutGrid } from 'lucide-react';

interface HeaderProps {
  theme: 'dark' | 'light';
  layoutMode: 'emu8086' | 'studio';
  status: ExecutionStatus;
  errorMessage?: string;
  onToggleTheme: () => void;
  onLayoutModeChange: (mode: 'emu8086' | 'studio') => void;
  onOpenExamples: () => void;
  onOpenReference: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  theme,
  layoutMode,
  status,
  errorMessage,
  onToggleTheme,
  onLayoutModeChange,
  onOpenExamples,
  onOpenReference,
}) => {
  return (
    <header className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 sticky top-0 z-30 font-sans">
      <div className="max-w-7xl mx-auto px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2">
        {/* Brand Logo, Name & Simulator Status Indicator */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-2 rounded-xl bg-gradient-to-tr from-cyan-500 to-blue-600 text-black shadow-md shadow-cyan-500/20 shrink-0">
            <Cpu className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-base sm:text-lg font-black tracking-tight text-slate-900 dark:text-slate-100 font-mono">
                8086 <span className="text-cyan-500">STUDIO</span>
              </h1>

              {/* Live Simulator Status Badge */}
              {status === 'running' && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                  Ejecutando
                </span>
              )}
              {status === 'paused' && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                  Pausado
                </span>
              )}
              {status === 'halted' && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                  <StopCircle className="w-3 h-3" />
                  Detenido
                </span>
              )}
              {(status === 'ready' || status === 'idle') && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20">
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-500" />
                  Listo
                </span>
              )}
              {status === 'error' && (
                <span
                  title={errorMessage}
                  className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30"
                >
                  <AlertTriangle className="w-3 h-3" />
                  Error
                </span>
              )}
            </div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 hidden md:block">
              Ensamblador Real Intel 8086 · Código Máquina · Registros · FLAGS · Memoria y Variables
            </p>
          </div>
        </div>

        {/* Action Buttons: Layout Switcher, Ejemplos, Referencia, Theme Toggle */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Classic Emulator vs Extended View Toggle */}
          <div className="hidden lg:flex items-center bg-slate-100 dark:bg-slate-950 p-0.5 rounded-lg border border-slate-200 dark:border-slate-800 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => onLayoutModeChange('emu8086')}
              className={`flex items-center gap-1 px-2 py-1 rounded-md transition-colors ${
                layoutMode === 'emu8086'
                  ? 'bg-cyan-500 text-black font-bold shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
              title="Vista compacta del Emulador 8086 (Registros + Memoria + Desensamblado + Código + Variables)"
            >
              <LayoutGrid className="w-3 h-3" />
              <span>Emulador</span>
            </button>
            <button
              type="button"
              onClick={() => onLayoutModeChange('studio')}
              className={`px-2 py-1 rounded-md transition-colors ${
                layoutMode === 'studio'
                  ? 'bg-cyan-500 text-black font-bold shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
              title="Vista extendida con paneles completos"
            >
              <span>Extendida</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenExamples}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-600 text-black text-xs font-bold shadow-sm transition-colors"
            title="Abrir biblioteca de ejemplos ejecutables"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Ejemplos</span>
          </button>

          <button
            type="button"
            onClick={onOpenReference}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold transition-colors"
            title="Abrir referencia de instrucciones, directivas y sistemas numéricos"
          >
            <BookOpen className="w-3.5 h-3.5 text-blue-500" />
            <span className="hidden sm:inline">Referencia</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors"
            title={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
          </button>
        </div>
      </div>
    </header>
  );
};
