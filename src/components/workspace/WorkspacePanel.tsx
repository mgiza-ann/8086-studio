/**
 * 8086 Studio - SmartLift 8086
 * Component: WorkspacePanel — Unified Modular Panel Frame with Drag-and-Drop Reorder, Window Controls & Adaptive Body
 */

import React, { useState } from 'react';
import { GripVertical } from 'lucide-react';
import { PanelId } from '../../types/workspace';
import { PANEL_META } from '../../config/workspacePresets';
import { PanelWindowControls } from './PanelWindowControls';
import { AdaptivePanelBox } from './AdaptivePanelBox';

interface WorkspacePanelProps {
  panelId: PanelId;
  icon: React.ReactNode;
  badge?: React.ReactNode;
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
    badge,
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
        {/* Modular Header Bar */}
        <div
          draggable={!layoutLocked && !maximized}
          onDragStart={handleDragStart}
          onDoubleClick={onToggleMaximize}
          className={`flex items-center justify-between gap-2 px-2.5 py-1.5 border-b bg-slate-100/95 dark:bg-[#0f1a2d] select-none shrink-0 ${
            minimized
              ? 'border-transparent'
              : 'border-slate-200 dark:border-cyan-500/20'
          } ${!layoutLocked && !maximized ? 'cursor-grab active:cursor-grabbing' : ''}`}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            {!layoutLocked && !maximized && (
              <GripVertical
                className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0"
                aria-hidden="true"
              />
            )}
            <span className="text-cyan-600 dark:text-cyan-400 shrink-0" aria-hidden="true">
              {icon}
            </span>
            <h2
              className="text-[14px] font-bold tracking-tight text-slate-800 dark:text-slate-100 truncate"
              title={meta.description}
            >
              {meta.title}
            </h2>
            {badge && <div className="shrink-0">{badge}</div>}
          </div>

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

        {/* Keep children mounted inside a visually hidden shell ONLY for Editor? No — Editor uses persistent Monaco model,
            and all other panels use lifted WorkspacePreservedUIState! So hiding/minimizing skips rendering heavy animations & layout work. */}
        {!minimized && (
          <AdaptivePanelBox
            scale={scale}
            uiFontSize={uiFontSize}
            animationsEnabled={animationsEnabled}
            lowPowerMode={lowPowerMode}
            isHiddenOrMinimized={minimized}
          >
            {children}
          </AdaptivePanelBox>
        )}
      </section>
    );
  }
);

WorkspacePanel.displayName = 'WorkspacePanel';
