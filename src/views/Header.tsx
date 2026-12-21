/**
 * 8086 Studio - Intel 8086 Simulator | SmartLift 8086
 * View: Unified Top Navigation Bar (Branding, Mode Switcher, SmartLift Controls, Ejemplos, Referencia, Dark/Light Theme)
 */

import React from 'react';
import { ExecutionStatus } from '../models/CPUState';
import { SmartLiftSpeedPreset } from '../controllers/SimulatorController';
import {
  Cpu,
  Sun,
  Moon,
  BookOpen,
  Sparkles,
  AlertTriangle,
  StopCircle,
  LayoutGrid,
  Building2,
  Wrench,
  Play,
  Pause,
  Square,
  StepForward,
  StepBack,
  RotateCcw,
  RefreshCw,
} from 'lucide-react';

export type AppLayoutMode = 'smartlift' | 'emu8086' | 'studio';

interface HeaderProps {
  theme: 'dark' | 'light';
  layoutMode: AppLayoutMode;
  status: ExecutionStatus;
  errorMessage?: string;
  smartLiftSpeed: SmartLiftSpeedPreset;
  onToggleTheme: () => void;
  onLayoutModeChange: (mode: AppLayoutMode) => void;
  onOpenExamples: () => void;
  onOpenReference: () => void;
  onAssemble: () => void;
  onRun: () => void;
  onPause: () => void;
  onStop: () => void;
  onStepForward: () => void;
  onStepBackward: () => void;
  onReset: () => void;
  onResetFullScenario: () => void;
  onSmartLiftSpeedChange: (preset: SmartLiftSpeedPreset) => void;
  onLoadSmartLiftProgram: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  theme,
  layoutMode,
  status,
  errorMessage,
  smartLiftSpeed,
  onToggleTheme,
  onLayoutModeChange,
  onOpenExamples,
  onOpenReference,
  onAssemble,
  onRun,
  onPause,
  onStop,
  onStepForward,
  onStepBackward,
  onReset,
  onResetFullScenario,
  onSmartLiftSpeedChange,
  onLoadSmartLiftProgram,
}) => {
  const isSmartLift = layoutMode === 'smartlift';
  const isRunning = status === 'running';

  return (
    <header className="bg-white/95 dark:bg-[#091220]/95 backdrop-blur-md border-b border-slate-200 dark:border-cyan-500/25 relative z-30 font-sans shadow-sm shrink-0">
      <div className={`${isSmartLift ? 'w-full' : 'max-w-[1680px] mx-auto'} px-2 sm:px-3 py-1.5 flex flex-wrap xl:flex-nowrap items-center justify-between gap-1.5`}>
        {/* Brand Logo, Name & Mode Switcher */}
        <div className="flex items-center gap-2 min-w-0">
          <div className="p-1.5 rounded-lg bg-gradient-to-tr from-cyan-500 to-blue-600 text-slate-950 shadow-md shadow-cyan-500/20 shrink-0">
            <Cpu className="w-4 h-4" />
          </div>

          <div className="flex items-center gap-1.5 flex-wrap xl:flex-nowrap">
            <h1 className="text-sm font-black tracking-tight text-slate-900 dark:text-slate-100 font-mono whitespace-nowrap">
              8086 <span className="text-cyan-600 dark:text-cyan-400">STUDIO</span>
              <span className="mx-1 text-slate-400 dark:text-slate-600 font-normal">|</span>
              <span className="text-sky-600 dark:text-sky-300">SmartLift</span>
            </h1>

            {/* Mode Switcher: Emulador | Extendida | SmartLift */}
            <div className="flex items-center bg-slate-100 dark:bg-[#0d182b] p-0.5 rounded-lg border border-slate-300 dark:border-cyan-500/30 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => onLayoutModeChange('emu8086')}
                className={`flex items-center gap-1 px-1.5 py-0.5 rounded-md transition-colors ${
                  layoutMode === 'emu8086'
                    ? 'bg-cyan-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
                title="Emulador original Intel 8086"
              >
                <LayoutGrid className="w-3 h-3" />
                <span>Emulador</span>
              </button>
              <button
                type="button"
                onClick={() => onLayoutModeChange('studio')}
                className={`hidden 2xl:flex items-center gap-1 px-1.5 py-0.5 rounded-md transition-colors ${
                  layoutMode === 'studio'
                    ? 'bg-cyan-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
                title="Vista Studio extendida"
              >
                <span>Extendida</span>
              </button>
              <button
                type="button"
                onClick={() => onLayoutModeChange('smartlift')}
                className={`flex items-center gap-1 px-2 py-0.5 rounded-md transition-colors ${
                  isSmartLift
                    ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 font-black shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
                title="Simulador electromecánico SmartLift 8086 controlado por IN/OUT"
              >
                <Building2 className="w-3 h-3" />
                <span>SmartLift</span>
              </button>
            </div>

            {/* Live Status Pill */}
            {status === 'running' && (
              <span className="hidden 2xl:inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                Ejecutando
              </span>
            )}
            {status === 'paused' && (
              <span className="hidden 2xl:inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                Pausado
              </span>
            )}
            {status === 'halted' && (
              <span className="hidden 2xl:inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                <StopCircle className="w-3 h-3" />
                Detenido
              </span>
            )}
            {status === 'error' && (
              <span
                title={errorMessage}
                className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30"
              >
                <AlertTriangle className="w-3 h-3" />
                Error
              </span>
            )}
          </div>
        </div>

        {/* CENTER EXECUTION TOOLBAR (Single row matching reference image) */}
        {isSmartLift && (
          <div className="flex items-center gap-1 flex-wrap xl:flex-nowrap">
            <button
              type="button"
              onClick={onAssemble}
              className="flex items-center gap-1 px-2 py-1 rounded-md bg-slate-200 dark:bg-[#132238] hover:bg-slate-300 dark:hover:bg-[#1a2f4d] border border-slate-300 dark:border-cyan-500/25 text-slate-800 dark:text-slate-100 text-[11px] font-bold"
              title="Ensamblar código ASM en código máquina 8086"
            >
              <Wrench className="w-3 h-3 text-cyan-600 dark:text-cyan-400" />
              <span>Ensamblar</span>
            </button>

            <button
              type="button"
              onClick={onRun}
              disabled={isRunning}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-[11px] font-bold shadow-sm shadow-emerald-600/25"
              title="Ejecutar CPU 8086 y simulación física sincronizada"
            >
              <Play className="w-3 h-3 fill-current" />
              <span>Ejecutar</span>
            </button>

            <button
              type="button"
              onClick={onPause}
              disabled={!isRunning}
              className="flex items-center gap-1 px-2 py-1 rounded-md bg-slate-200 dark:bg-[#132238] hover:bg-amber-500/20 disabled:opacity-45 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-[11px] font-bold"
              title="Pausar CPU y congelar reloj físico"
            >
              <Pause className="w-3 h-3 text-amber-500" />
              <span>Pausa</span>
            </button>

            <button
              type="button"
              onClick={onStop}
              aria-label="Detener ejecución (HLT)"
              className="p-1.5 rounded-md bg-slate-200 dark:bg-[#132238] hover:bg-rose-500/20 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              title="Detener ejecución (HLT)"
            >
              <Square className="w-4 h-4 text-rose-500 fill-current" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onStepForward}
              disabled={isRunning}
              className="flex items-center gap-1 px-2 py-1 rounded-md bg-slate-200 dark:bg-[#132238] hover:bg-blue-500/20 disabled:opacity-45 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-[11px] font-bold"
              title="Ejecutar 1 instrucción paso a paso"
            >
              <StepForward className="w-3 h-3 text-blue-500 dark:text-cyan-400" />
              <span>Paso</span>
            </button>

            <button
              type="button"
              onClick={onStepBackward}
              disabled={isRunning}
              className="flex items-center gap-1 px-2 py-1 rounded-md bg-slate-200 dark:bg-[#132238] hover:bg-purple-500/20 disabled:opacity-45 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-[11px] font-bold"
              title="Retroceder 1 instrucción (restaura CPU y puertos)"
            >
              <StepBack className="w-3 h-3 text-purple-500 dark:text-purple-400" />
              <span>Retroceder</span>
            </button>

            <button
              type="button"
              onClick={onReset}
              className="flex items-center gap-1 px-2 py-1 rounded-md bg-slate-200 dark:bg-[#132238] hover:bg-slate-300 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-[11px] font-bold"
              title="Reiniciar CPU (registros, FLAGS y memoria) sin teletransportar la cabina"
            >
              <RotateCcw className="w-3 h-3 text-cyan-600 dark:text-cyan-400" />
              <span>Reiniciar</span>
            </button>

            <button
              type="button"
              onClick={onResetFullScenario}
              aria-label="Reiniciar escenario completo SmartLift"
              className="p-1.5 rounded-md bg-slate-200 dark:bg-[#132238] hover:bg-rose-500/15 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              title="Reiniciar escenario completo (edificio, cabina a Piso 2, pasajeros, fallas y CPU)"
            >
              <RefreshCw className="w-4 h-4 text-rose-500" aria-hidden="true" />
            </button>

            {/* Speed preset selector */}
            <select
              value={smartLiftSpeed}
              aria-label="Velocidad de reloj de la CPU en modo SmartLift"
              onChange={e => onSmartLiftSpeedChange(e.target.value as SmartLiftSpeedPreset)}
              className="text-[12px] font-mono font-bold px-1.5 py-1 rounded-md bg-slate-100 dark:bg-[#0d182b] border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-cyan-300 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              title="Velocidad de reloj de la CPU en modo SmartLift"
            >
              <option value="realtime">Tiempo real</option>
              <option value="normal">Normal</option>
              <option value="slow">Didáctico</option>
            </select>
          </div>
        )}

        {/* RIGHT UTILITY BUTTONS: ascensor.asm quick reload, Ejemplos, Referencia, Theme Toggle (Light/Dark preserved!) */}
        <div className="flex items-center gap-1 shrink-0">
          {isSmartLift && (
            <button
              type="button"
              onClick={onLoadSmartLiftProgram}
              className="hidden 2xl:flex items-center gap-1 px-2 py-1 rounded-md border border-cyan-500/35 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 text-[11px] font-bold"
              title="Cargar el programa original ascensor.asm"
            >
              <span>ascensor.asm</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenExamples}
            className="flex items-center gap-1 px-2 py-1 rounded-md bg-cyan-500 hover:bg-cyan-600 text-slate-950 text-[11px] font-bold shadow-sm"
            title="Abrir biblioteca de ejemplos ejecutables"
          >
            <Sparkles className="w-3 h-3" />
            <span className="hidden sm:inline">Ejemplos</span>
          </button>

          <button
            type="button"
            onClick={onOpenReference}
            className="flex items-center gap-1 px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-semibold"
            title="Abrir referencia de instrucciones 8086 (incluye IN/OUT y mapa de puertos)"
          >
            <BookOpen className="w-3.5 h-3.5 text-blue-500" />
            <span className="hidden 2xl:inline">Referencia</span>
          </button>

          {/* Dark / Light Mode Toggle (explicitly preserved!) */}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            className="p-1.5 rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            title={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4 text-slate-700" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
