/**
 * 8086 Studio - Intel 8086 Simulator
 * Component: ControlToolbar - Section 1: Execution Controls, Validation & Auto-Run Speed
 */

import React from 'react';
import { ExecutionStatus } from '../../models/CPUState';
import {
  Play,
  Pause,
  SkipForward,
  RotateCcw,
  Square,
  RefreshCw,
  CheckCircle,
  Gauge,
  AlertTriangle,
  StopCircle,
  Cpu,
  Trash2,
} from 'lucide-react';

interface ControlToolbarProps {
  status: ExecutionStatus;
  speedMs: number;
  errorMessage?: string;
  onAssemble: () => void;
  onRun: () => void;
  onPause: () => void;
  onStepForward: () => void;
  onStepBackward: () => void;
  onStop: () => void;
  onReset: () => void;
  onValidate: () => void;
  onClearCode: () => void;
  onSpeedChange: (speed: number) => void;
}

export const ControlToolbar: React.FC<ControlToolbarProps> = ({
  status,
  speedMs,
  errorMessage,
  onAssemble,
  onRun,
  onPause,
  onStepForward,
  onStepBackward,
  onStop,
  onReset,
  onValidate,
  onClearCode,
  onSpeedChange,
}) => {
  const isRunning = status === 'running';

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-2.5 shadow-sm flex flex-wrap items-center justify-between gap-2.5 font-sans">
      {/* Primary Execution Buttons */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <button
          onClick={onAssemble}
          disabled={isRunning}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-black font-bold text-xs shadow-sm transition-colors active:scale-95"
          title="Ensamblar código Assembly a código máquina Intel 8086 y cargar en CS:IP"
        >
          <Cpu className="w-3.5 h-3.5" />
          <span>Ensamblar</span>
        </button>
        {!isRunning ? (
          <button
            onClick={onRun}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-sm transition-colors active:scale-95"
            title="Ejecutar programa automáticamente"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Ejecutar</span>
          </button>
        ) : (
          <button
            onClick={onPause}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-black font-semibold text-xs shadow-sm transition-colors active:scale-95"
            title="Pausar la ejecución"
          >
            <Pause className="w-3.5 h-3.5 fill-current" />
            <span>Pausar</span>
          </button>
        )}

        <button
          onClick={onStepForward}
          disabled={isRunning}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold text-xs shadow-sm transition-colors active:scale-95"
          title="Ejecutar exactamente una instrucción"
        >
          <SkipForward className="w-3.5 h-3.5" />
          <span>Paso a paso</span>
        </button>

        <button
          onClick={onStepBackward}
          disabled={isRunning}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 disabled:opacity-50 text-slate-800 dark:text-slate-200 font-semibold text-xs shadow-sm transition-colors active:scale-95"
          title="Retroceder una instrucción (deshacer paso)"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Retroceder</span>
        </button>

        <button
          onClick={onStop}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-rose-600 hover:text-white dark:hover:bg-rose-600 text-slate-700 dark:text-slate-300 font-semibold text-xs transition-colors active:scale-95"
          title="Detener ejecución"
        >
          <Square className="w-3 h-3 fill-current" />
          <span>Detener</span>
        </button>

        <button
          onClick={onReset}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-xs transition-colors active:scale-95"
          title="Reiniciar registros, banderas y memoria al estado inicial"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Reiniciar</span>
        </button>

        {/* Validate Code (separate from Run) */}
        <button
          onClick={onValidate}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 text-xs font-semibold transition-colors active:scale-95"
          title="Validar sintaxis, operandos y etiquetas sin ejecutar"
        >
          <CheckCircle className="w-3.5 h-3.5 text-cyan-500" />
          <span>Validar</span>
        </button>

        {/* Clear Code */}
        <button
          onClick={onClearCode}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-400 text-slate-600 dark:text-slate-300 text-xs font-semibold transition-colors active:scale-95"
          title="Limpiar código del editor"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Limpiar</span>
        </button>
      </div>

      {/* Speed Control (for Auto-Run) & Execution Status */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-800 text-xs">
          <Gauge className="w-3.5 h-3.5 text-slate-500" />
          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Velocidad:</span>
          <input
            type="range"
            min={50}
            max={1500}
            step={50}
            value={speedMs}
            onChange={e => onSpeedChange(Number(e.target.value))}
            className="w-20 sm:w-28 accent-cyan-500 cursor-pointer h-1.5 bg-slate-300 dark:bg-slate-700 rounded-lg"
          />
          <span className="font-mono text-[11px] font-bold text-cyan-600 dark:text-cyan-400 min-w-12 text-right">
            {speedMs}ms
          </span>
        </div>

        {/* Status Indicator */}
        <div className="flex items-center gap-1.5 pl-2 border-l border-slate-200 dark:border-slate-800">
          {status === 'running' && (
            <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
              Ejecutando
            </span>
          )}
          {status === 'paused' && (
            <span className="flex items-center gap-1 text-[11px] font-semibold text-amber-500">
              <span className="w-2 h-2 rounded-full bg-amber-500"></span>
              Pausado
            </span>
          )}
          {status === 'halted' && (
            <span className="flex items-center gap-1 text-[11px] font-semibold text-slate-500">
              <StopCircle className="w-3 h-3 text-slate-400" />
              Detenido (HLT)
            </span>
          )}
          {status === 'ready' && (
            <span className="flex items-center gap-1 text-[11px] font-semibold text-blue-500">
              <span className="w-2 h-2 rounded-full bg-blue-500"></span>
              Listo
            </span>
          )}
          {status === 'error' && (
            <span
              className="flex items-center gap-1 text-[11px] font-semibold text-rose-500"
              title={errorMessage}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              Error
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
