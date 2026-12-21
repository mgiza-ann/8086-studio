/**
 * 8086 Studio - SmartLift 8086
 * Component: PanelWindowControls — Accessible Scale, Minimize, Maximize/Restore, Reset & Hide controls
 */

import React from 'react';
import {
  Minus,
  Maximize2,
  Minimize2,
  EyeOff,
  ZoomIn,
  ZoomOut,
  RotateCcw,
} from 'lucide-react';

interface PanelWindowControlsProps {
  panelTitle: string;
  scale: number;
  minimized: boolean;
  maximized: boolean;
  allowScale?: boolean;
  onScaleChange: (nextScale: number) => void;
  onResetSize: () => void;
  onToggleMinimize: () => void;
  onToggleMaximize: () => void;
  onHide: () => void;
}

export const PanelWindowControls: React.FC<PanelWindowControlsProps> = React.memo(
  ({
    panelTitle,
    scale,
    minimized,
    maximized,
    allowScale = true,
    onScaleChange,
    onResetSize,
    onToggleMinimize,
    onToggleMaximize,
    onHide,
  }) => {
    const pct = Math.round(scale * 100);

    return (
      <div className="flex items-center gap-0.5 shrink-0">
        {allowScale && !minimized && (
          <div className="hidden sm:flex items-center gap-0.5 mr-0.5 bg-slate-200/70 dark:bg-[#0d192b] rounded px-0.5 py-0.5 border border-slate-300/70 dark:border-slate-700/80">
            <button
              type="button"
              onClick={() => onScaleChange(Math.max(0.85, Number((scale - 0.05).toFixed(2))))}
              disabled={scale <= 0.85}
              aria-label={`Reducir escala de ${panelTitle}`}
              title="Reducir escala del panel"
              className="p-0.5 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-300/70 dark:hover:bg-slate-700 disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onResetSize}
              aria-label={`Restablecer tamaño y escala de ${panelTitle}`}
              title="Restablecer escala al 100%"
              className="px-1 text-[11px] font-mono font-bold text-slate-700 dark:text-slate-200 hover:text-cyan-600 dark:hover:text-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded"
            >
              {pct}%
            </button>
            <button
              type="button"
              onClick={() => onScaleChange(Math.min(1.25, Number((scale + 0.05).toFixed(2))))}
              disabled={scale >= 1.25}
              aria-label={`Aumentar escala de ${panelTitle}`}
              title="Aumentar escala del panel"
              className="p-0.5 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-300/70 dark:hover:bg-slate-700 disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>
        )}

        {scale !== 1 && !minimized && (
          <button
            type="button"
            onClick={onResetSize}
            aria-label={`Recuperar tamaño original de ${panelTitle}`}
            title="Recuperar tamaño original"
            className="sm:hidden p-1 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        )}

        <button
          type="button"
          onClick={onToggleMinimize}
          aria-label={minimized ? `Restaurar panel ${panelTitle}` : `Minimizar panel ${panelTitle}`}
          aria-pressed={minimized}
          title={minimized ? 'Restaurar panel' : 'Minimizar panel'}
          className="p-1 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          <Minus className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onToggleMaximize}
          aria-label={
            maximized
              ? `Restaurar tamaño normal de ${panelTitle}`
              : `Maximizar panel ${panelTitle}`
          }
          aria-pressed={maximized}
          title={maximized ? 'Restaurar (Esc)' : 'Maximizar panel'}
          className={`p-1 rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
            maximized
              ? 'bg-cyan-500/20 text-cyan-600 dark:text-cyan-300'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          {maximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onHide}
          aria-label={`Ocultar panel ${panelTitle}`}
          title="Ocultar panel (se puede recuperar desde la barra de paneles)"
          className="p-1 rounded text-slate-500 dark:text-slate-400 hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          <EyeOff className="w-4 h-4" />
        </button>
      </div>
    );
  }
);

PanelWindowControls.displayName = 'PanelWindowControls';
