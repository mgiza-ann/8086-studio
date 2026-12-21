/**
 * 8086 Studio - SmartLift 8086
 * Component: PanelWindowControls — Sleek Accessible Scale, Minimize, Maximize/Restore & Hide controls
 */

import React from 'react';
import { Minus, Maximize2, Minimize2, X, ZoomIn, ZoomOut } from 'lucide-react';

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
          <div className="hidden 2xl:flex items-center gap-0.5 mr-0.5 opacity-75 hover:opacity-100 focus-within:opacity-100 transition-opacity">
            <button
              type="button"
              onClick={() => onScaleChange(Math.max(0.85, Number((scale - 0.05).toFixed(2))))}
              disabled={scale <= 0.85}
              aria-label={`Reducir escala de ${panelTitle}`}
              title="Reducir escala del panel"
              className="p-0.5 rounded text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            {scale !== 1 && (
              <button
                type="button"
                onClick={onResetSize}
                aria-label={`Restablecer tamaño y escala de ${panelTitle}`}
                title="Restablecer escala al 100%"
                className="px-1 text-[10px] font-mono font-bold text-cyan-600 dark:text-cyan-300 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded"
              >
                {pct}%
              </button>
            )}
            <button
              type="button"
              onClick={() => onScaleChange(Math.min(1.25, Number((scale + 0.05).toFixed(2))))}
              disabled={scale >= 1.25}
              aria-label={`Aumentar escala de ${panelTitle}`}
              title="Aumentar escala del panel"
              className="p-0.5 rounded text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={onToggleMinimize}
          aria-label={minimized ? `Restaurar panel ${panelTitle}` : `Minimizar panel ${panelTitle}`}
          aria-pressed={minimized}
          title={minimized ? 'Expandir panel' : 'Minimizar panel'}
          className="p-0.5 rounded text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          <Minus className="w-3.5 h-3.5" />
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
          className={`p-0.5 rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
            maximized
              ? 'bg-cyan-500/20 text-cyan-600 dark:text-cyan-300'
              : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          {maximized ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>

        <button
          type="button"
          onClick={onHide}
          aria-label={`Ocultar panel ${panelTitle}`}
          title="Ocultar panel (recuperable en la barra superior)"
          className="p-0.5 rounded text-slate-500 dark:text-slate-400 hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }
);

PanelWindowControls.displayName = 'PanelWindowControls';
