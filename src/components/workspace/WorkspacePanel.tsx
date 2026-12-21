/**
 * 8086 Studio - SmartLift 8086
 * Component: WorkspacePanel — Unified Single-Header Modular Panel Frame
 * Supports inline header controls (zero double headers!), drag-and-drop reorder, and full-fit adaptive body.
 */

import React, { useState } from 'react';
import { PanelId } from '../../types/workspace';
import { PANEL_META } from '../../config/workspacePresets';
import { PanelWindowControls } from './PanelWindowControls';
import { AdaptivePanelBox } from './AdaptivePanelBox';

interface WorkspacePanelProps {
  panelId: PanelId;
  icon: React.ReactNode;
  customHeaderLeft?: React.ReactNode;
  headerExtra?: React.ReactNode;
  scale: number;
  uiFontSize: number;
  minimized: boolean;
  maximized: boolean;
  layoutLocked: boolean;
  animationsEnabled: boolean;
  lowPowerMode: boolean;
  onScaleChange: (scale: number) => void;
  onResetSize: () => void;
  onToggleMinimize: () => void;
  onToggleMaximize: () => void;
  onHide: () => void;
  onReorderDrop: (sourceId: PanelId, targetId: PanelId) => void;
  children: React.ReactNode;
}

export const WorkspacePanel: React.FC<WorkspacePanelProps> = React.memo(
  ({
    panelId,
    icon,
    customHeaderLeft,
    headerExtra,
    scale,
    uiFontSize,
    minimized,
    maximized,
    layoutLocked,
    animationsEnabled,
    lowPowerMode,
    onScaleChange,
    onResetSize,
    onToggleMinimize,
    onToggleMaximize,
    onHide,
    onReorderDrop,
    children,
  }) => {
    const meta = PANEL_META[panelId];
    const [isDragOver, setIsDragOver] = useState(false);

    const handleDragStart = (e: React.DragEvent<HTMLDivElement>) => {
      if (layoutLocked || maximized) {
        e.preventDefault();
        return;
      }
      e.dataTransfer.setData('application/x-smartlift-panel', panelId);
      e.dataTransfer.effectAllowed = 'move';
    };

    const handleDragOver = (e: React.DragEvent<HTMLElement>) => {
      if (layoutLocked || maximized) return;
      if (e.dataTransfer.types.includes('application/x-smartlift-panel')) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        if (!isDragOver) setIsDragOver(true);
      }
    };

    const handleDragLeave = () => {
      if (isDragOver) setIsDragOver(false);
    };

    const handleDrop = (e: React.DragEvent<HTMLElement>) => {
      e.preventDefault();
      setIsDragOver(false);
      if (layoutLocked || maximized) return;
      const source = e.dataTransfer.getData('application/x-smartlift-panel') as PanelId;
      if (source && source !== panelId) {
        onReorderDrop(source, panelId);
      }
    };

    return (
      <section
        aria-label={meta.title}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`flex flex-col min-h-0 min-w-0 rounded-xl border bg-white dark:bg-[#0b1322] shadow-sm transition-colors overflow-hidden ${
          isDragOver
            ? 'border-cyan-400 ring-2 ring-cyan-400/50'
            : maximized
              ? 'border-cyan-500/60 shadow-lg shadow-cyan-500/10'
              : 'border-slate-300 dark:border-cyan-500/25'
        } ${minimized ? 'shrink-0' : 'flex-1 h-full'}`}
      >
        {/* Unified Compact Single-Line Header Bar */}
        <div
          draggable={!layoutLocked && !maximized}
          onDragStart={handleDragStart}
          onDoubleClick={onToggleMaximize}
          className={`flex items-center justify-between gap-1.5 px-2 py-1 border-b bg-slate-100/95 dark:bg-[#0e1a2e] select-none shrink-0 ${
            minimized ? 'border-transparent' : 'border-slate-200 dark:border-cyan-500/20'
          } ${!layoutLocked && !maximized ? 'cursor-grab active:cursor-grabbing' : ''}`}
        >
          <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-hidden">
            {customHeaderLeft ? (
              customHeaderLeft
            ) : (
              <>
                <span className="text-cyan-600 dark:text-cyan-400 shrink-0" aria-hidden="true">
                  {icon}
                </span>
                <h2
                  className="text-[12.5px] font-bold tracking-tight text-slate-800 dark:text-slate-100 truncate"
                  title={meta.description}
                >
                  {meta.title}
                </h2>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0" onDoubleClick={e => e.stopPropagation()}>
            {headerExtra}
            <PanelWindowControls
              panelTitle={meta.shortLabel}
              scale={scale}
              minimized={minimized}
              maximized={maximized}
              allowScale={meta.allowScale}
              onScaleChange={onScaleChange}
              onResetSize={onResetSize}
              onToggleMinimize={onToggleMinimize}
              onToggleMaximize={onToggleMaximize}
              onHide={onHide}
            />
          </div>
        </div>

        {!minimized && (
          <AdaptivePanelBox
            scale={scale}
            uiFontSize={uiFontSize}
            animationsEnabled={animationsEnabled}
            lowPowerMode={lowPowerMode}
            isHiddenOrMinimized={minimized}
            className="flex flex-col"
          >
            {children}
          </AdaptivePanelBox>
        )}
      </section>
    );
  }
);

WorkspacePanel.displayName = 'WorkspacePanel';
