/**
 * 8086 Studio - SmartLift 8086
 * Component: ModularPanelDock — Compact top panel management bar for all 8 panels
 * Shows distinct states (visible / minimized / hidden / maximized) and empty-workspace recovery UI.
 */

import React from 'react';
import {
  Code2,
  Cpu,
  Layers,
  Building2,
  Eye,
  SlidersHorizontal,
  Terminal,
  ArrowLeftRight,
  RotateCcw,
  LayoutGrid,
} from 'lucide-react';
import { ALL_PANEL_IDS, PanelId, PanelState } from '../../types/workspace';
import { PANEL_META } from '../../config/workspacePresets';

export const PanelIcon: React.FC<{ panelId: PanelId; className?: string }> = ({
  panelId,
  className = 'w-4 h-4',
}) => {
  switch (panelId) {
    case 'editor':
      return <Code2 className={className} />;
    case 'registers':
      return <Cpu className={className} />;
    case 'tech':
      return <Layers className={className} />;
    case 'building':
      return <Building2 className={className} />;
    case 'perspective':
      return <Eye className={className} />;
    case 'hardware':
      return <SlidersHorizontal className={className} />;
    case 'console':
      return <Terminal className={className} />;
    case 'ports':
      return <ArrowLeftRight className={className} />;
  }
};

interface ModularPanelDockProps {
  panels: Record<PanelId, PanelState>;
  maximizedPanel: PanelId | null;
  waitingForInput: boolean;
  onToggleVisible: (panelId: PanelId) => void;
  onToggleMinimize: (panelId: PanelId) => void;
  onShowAll: () => void;
}

export const ModularPanelDock: React.FC<ModularPanelDockProps> = React.memo(
  ({
    panels,
    maximizedPanel,
    waitingForInput,
    onToggleVisible,
    onToggleMinimize,
    onShowAll,
  }) => {
    const hiddenCount = ALL_PANEL_IDS.filter(id => !panels[id].visible).length;

    return (
      <div
        role="toolbar"
        aria-label="Administrador de paneles modulares"
        className="flex items-center gap-1.5 px-2 py-1 bg-slate-100/90 dark:bg-[#0a1324] border-b border-slate-200 dark:border-cyan-500/20 overflow-x-auto shrink-0"
      >
        <span className="text-[12px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider shrink-0 flex items-center gap-1 pr-1">
          <LayoutGrid className="w-4 h-4 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
          <span className="hidden md:inline">Paneles:</span>
        </span>

        <div className="flex items-center gap-1 flex-nowrap">
          {ALL_PANEL_IDS.map(id => {
            const st = panels[id];
            const meta = PANEL_META[id];
            const isMax = maximizedPanel === id;
            const isWaitingConsole = id === 'console' && waitingForInput && (!st.visible || st.minimized);

            const statusLabel = !st.visible
              ? 'Oculto'
              : isMax
                ? 'Maximizado'
                : st.minimized
                  ? 'Minimizado'
                  : 'Visible';

            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  if (!st.visible) {
                    onToggleVisible(id);
                  } else if (st.minimized) {
                    onToggleMinimize(id);
                  } else {
                    onToggleVisible(id);
                  }
                }}
                aria-label={`${meta.shortLabel} (${statusLabel}) — Clic para ${
                  !st.visible ? 'mostrar' : st.minimized ? 'restaurar' : 'ocultar'
                }`}
                aria-pressed={st.visible && !st.minimized}
                title={`${meta.title} — Estado: ${statusLabel}`}
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[12px] font-semibold border transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                  isWaitingConsole
                    ? 'bg-amber-500/20 border-amber-500 text-amber-700 dark:text-amber-300 animate-pulse'
                    : isMax
                      ? 'bg-cyan-600 text-white border-cyan-400 shadow-sm'
                      : !st.visible
                        ? 'bg-transparent border-dashed border-slate-300 dark:border-slate-700 text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:border-slate-400'
                        : st.minimized
                          ? 'bg-amber-500/10 border-amber-500/40 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20'
                          : 'bg-white dark:bg-[#111f36] border-cyan-500/35 text-slate-800 dark:text-slate-100 hover:border-cyan-400'
                }`}
              >
                <span aria-hidden="true">
                  <PanelIcon panelId={id} />
                </span>
                <span>{meta.shortLabel}</span>
                <span
                  aria-hidden="true"
                  className={`w-1.5 h-1.5 rounded-full ${
                    !st.visible
                      ? 'bg-slate-400 dark:bg-slate-600'
                      : isMax
                        ? 'bg-white'
                        : st.minimized
                          ? 'bg-amber-400'
                          : 'bg-emerald-500'
                  }`}
                />
              </button>
            );
          })}
        </div>

        {hiddenCount > 0 && (
          <button
            type="button"
            onClick={onShowAll}
            className="ml-auto inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-700 dark:text-cyan-300 text-[12px] font-bold shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            title="Mostrar todos los paneles ocultos o minimizados"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Mostrar todos ({hiddenCount})</span>
          </button>
        )}
      </div>
    );
  }
);

ModularPanelDock.displayName = 'ModularPanelDock';

interface AllHiddenRecoveryProps {
  onRestoreAll: () => void;
  onResetDefault: () => void;
}

export const AllHiddenRecovery: React.FC<AllHiddenRecoveryProps> = ({
  onRestoreAll,
  onResetDefault,
}) => (
  <div className="flex-1 flex items-center justify-center p-6">
    <div className="max-w-md w-full rounded-2xl border border-slate-300 dark:border-cyan-500/30 bg-white dark:bg-[#0c1628] p-6 text-center shadow-lg">
      <LayoutGrid className="w-10 h-10 mx-auto mb-3 text-cyan-500" aria-hidden="true" />
      <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-1">
        Todos los paneles están ocultos
      </h2>
      <p className="text-xs text-slate-600 dark:text-slate-400 mb-4">
        La simulación del Intel 8086 y el ascensor SmartLift siguen conservando su estado actual.
        Restaura los paneles para continuar trabajando.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={onRestoreAll}
          className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          Restaurar espacio de trabajo
        </button>
        <button
          type="button"
          onClick={onResetDefault}
          className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          Distribución General
        </button>
      </div>
    </div>
  </div>
);
