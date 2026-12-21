/**
 * 8086 Studio - SmartLift 8086
 * Component: WorkspaceGrid — Responsive Modular Layout Engine (Desktop 3-Column + Bottom Row with ResizeSplitters; Mobile stacked)
 * Automatically reclaims space when panels or columns are hidden/minimized with zero empty voids.
 */

import React, { useRef, useCallback } from 'react';
import {
  ColumnZone,
  PanelId,
  WorkspaceDimensions,
  WorkspaceLayoutState,
} from '../../types/workspace';
import { EffectiveZoneShares, WorkspaceAction } from '../../hooks/useWorkspaceLayout';
import { ResizeSplitter } from './ResizeSplitter';
import { AllHiddenRecovery } from './ModularPanelDock';

interface WorkspaceGridProps {
  state: WorkspaceLayoutState;
  effectiveZones: EffectiveZoneShares;
  panelsByZone: Record<ColumnZone, PanelId[]>;
  isMobile: boolean;
  dispatch: React.Dispatch<WorkspaceAction>;
  onDragStart: () => void;
  onDragEnd: () => void;
  renderPanel: (panelId: PanelId) => React.ReactNode;
}

export const WorkspaceGrid: React.FC<WorkspaceGridProps> = React.memo(
  ({
    state,
    effectiveZones,
    panelsByZone,
    isMobile,
    dispatch,
    onDragStart,
    onDragEnd,
    renderPanel,
  }) => {
    const outerRef = useRef<HTMLDivElement | null>(null);
    const topRowRef = useRef<HTMLDivElement | null>(null);
    const bottomRowRef = useRef<HTMLDivElement | null>(null);

    const locked = state.settings.layoutLocked;

    const visibleInZone = useCallback(
      (zone: ColumnZone) => panelsByZone[zone].filter(id => state.panels[id].visible),
      [panelsByZone, state.panels]
    );

    const setDims = useCallback(
      (patch: Partial<WorkspaceDimensions>) => {
        dispatch({ type: 'SET_DIMENSIONS', patch });
      },
      [dispatch]
    );

    // 1. All panels hidden recovery
    if (effectiveZones.visiblePanelCount === 0) {
      return (
        <AllHiddenRecovery
          onRestoreAll={() => dispatch({ type: 'SHOW_ALL_PANELS' })}
          onResetDefault={() => dispatch({ type: 'APPLY_PRESET', presetId: 'general' })}
        />
      );
    }

    // 2. Single maximized panel fills entire workspace area
    if (state.maximizedPanel && state.panels[state.maximizedPanel].visible) {
      return (
        <div className="flex-1 min-h-0 p-2 flex flex-col">
          {renderPanel(state.maximizedPanel)}
        </div>
      );
    }

    // 3. Mobile / tablet narrow flow: vertical scrollable stack with zero duplicated component code
    if (isMobile) {
      const mobileOrder: ColumnZone[] = ['center', 'right', 'left', 'bottom'];
      const visibleIds = mobileOrder.flatMap(z => visibleInZone(z));
      return (
        <div className="flex flex-col gap-2.5 p-2 pb-6">
          {visibleIds.map(id => (
            <div key={id} className="min-h-[260px] flex flex-col">
              {renderPanel(id)}
            </div>
          ))}
        </div>
      );
    }

    // 4. Desktop full-viewport modular workspace
    const leftPanels = visibleInZone('left');
    const centerPanels = visibleInZone('center');
    const rightPanels = visibleInZone('right');
    const bottomPanels = visibleInZone('bottom');

    const activeTopCols: Array<{ zone: 'left' | 'center' | 'right'; pct: number; panels: PanelId[] }> = [];
    if (leftPanels.length > 0) {
      activeTopCols.push({ zone: 'left', pct: effectiveZones.left, panels: leftPanels });
    }
    if (centerPanels.length > 0) {
      activeTopCols.push({ zone: 'center', pct: effectiveZones.center, panels: centerPanels });
    }
    if (rightPanels.length > 0) {
      activeTopCols.push({ zone: 'right', pct: effectiveZones.right, panels: rightPanels });
    }

    const hasTop = activeTopCols.length > 0;
    const hasBottom = bottomPanels.length > 0;

    const handleHorizontalColResize = (
      leftZone: 'left' | 'center' | 'right',
      rightZone: 'left' | 'center' | 'right',
      deltaPx: number
    ) => {
      const width = topRowRef.current?.clientWidth || 1200;
      const deltaPct = (deltaPx / width) * 100;
      const keyMap = { left: 'leftPct', center: 'centerPct', right: 'rightPct' } as const;
      const kA = keyMap[leftZone];
      const kB = keyMap[rightZone];
      const curA = state.dimensions[kA] || effectiveZones[leftZone];
      const curB = state.dimensions[kB] || effectiveZones[rightZone];
      const nextA = Math.max(18, Math.min(72, curA + deltaPct));
      const applied = nextA - curA;
      const nextB = Math.max(18, Math.min(72, curB - applied));
      if (Math.abs(nextB - curB) > 0.01) {
        setDims({ [kA]: Number(nextA.toFixed(2)), [kB]: Number(nextB.toFixed(2)) });
      }
    };

    const handleBottomHeightResize = (deltaPx: number) => {
      const height = outerRef.current?.clientHeight || 720;
      const deltaPct = (-deltaPx / height) * 100;
      const next = Math.max(10, Math.min(46, (state.dimensions.bottomPct || 19) + deltaPct));
      setDims({ bottomPct: Number(next.toFixed(2)) });
    };

    const handleBottomSplitResize = (deltaPx: number) => {
      const width = bottomRowRef.current?.clientWidth || 1200;
      const deltaPct = (deltaPx / width) * 100;
      const next = Math.max(22, Math.min(78, (state.dimensions.bottomLeftSplitPct || 44) + deltaPct));
      setDims({ bottomLeftSplitPct: Number(next.toFixed(2)) });
    };

    const renderVerticalColumn = (zone: 'left' | 'center' | 'right', ids: PanelId[]) => {
      // Split first expanded panel vs rest using leftTopSplitPct / rightTopSplitPct when 2+ panels are expanded
      const expandedIds = ids.filter(id => !state.panels[id].minimized);
      const splitKey = zone === 'right' ? 'rightTopSplitPct' : 'leftTopSplitPct';
      const splitPct = state.dimensions[splitKey];

      return (
        <div className="flex flex-col min-h-0 min-w-0 h-full gap-1.5">
          {ids.map((id, idx) => {
            const isMin = state.panels[id].minimized;
            const useSplit = !isMin && expandedIds.length >= 2 && zone !== 'center';
            const expandedPos = expandedIds.indexOf(id);

            let flexStyle: React.CSSProperties | undefined;
            if (isMin) {
              flexStyle = { flex: '0 0 auto' };
            } else if (id === 'registers' && expandedIds.length === 2 && zone === 'left') {
              // Keep all 9 FLAGS + AX..DX + IP..DI 100% visible without clipping or empty void
              flexStyle = { flex: '0 0 auto', minHeight: 0 };
            } else if (id === 'hardware' && expandedIds.length === 2 && zone === 'right') {
              // Keep Sensors 13h, Load 14h, Faults, STOP & RESET 100% visible while Perspective fills top space
              flexStyle = { flex: '0 0 auto', minHeight: 0 };
            } else if (useSplit) {
              const weight =
                expandedPos === 0
                  ? splitPct
                  : (100 - splitPct) / Math.max(1, expandedIds.length - 1);
              flexStyle = { flex: `${weight} 1 0%`, minHeight: 0 };
            } else {
              flexStyle = { flex: '1 1 0%', minHeight: 0 };
            }

            const showInternalSplitter =
              useSplit &&
              expandedPos === 0 &&
              idx < ids.length - 1 &&
              expandedIds.length >= 2;

            return (
              <React.Fragment key={id}>
                <div style={flexStyle} className="flex flex-col min-h-0 min-w-0">
                  {renderPanel(id)}
                </div>
                {showInternalSplitter && (
                  <ResizeSplitter
                    orientation="horizontal"
                    label={`Ajustar altura en columna ${zone === 'left' ? 'izquierda' : 'derecha'}`}
                    valueNow={splitPct}
                    valueMin={20}
                    valueMax={82}
                    disabled={locked}
                    onDragStart={onDragStart}
                    onDragEnd={onDragEnd}
                    onDeltaPx={deltaPx => {
                      const colH = topRowRef.current?.clientHeight || 520;
                      const next = Math.max(22, Math.min(80, splitPct + (deltaPx / colH) * 100));
                      setDims({ [splitKey]: Number(next.toFixed(2)) });
                    }}
                    onKeyboardStep={step => {
                      const next = Math.max(22, Math.min(80, splitPct + step));
                      setDims({ [splitKey]: next });
                    }}
                    onReset={() =>
                      dispatch({
                        type: 'RESET_SPLITTER',
                        splitter: zone === 'right' ? 'right-split' : 'left-split',
                      })
                    }
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>
      );
    };

    const topHeightPct = hasBottom ? 100 - effectiveZones.bottomPct : 100;

    return (
      <div
        ref={outerRef}
        className="flex-1 min-h-0 flex flex-col p-1.5 gap-0 overflow-hidden"
      >
        {/* TOP 3-COLUMN REGION */}
        {hasTop && (
          <div
            ref={topRowRef}
            style={{
              flex: hasBottom ? `${topHeightPct} 1 0%` : '1 1 0%',
              minHeight: 0,
            }}
            className="flex items-stretch min-h-0 min-w-0"
          >
            {activeTopCols.map((col, idx) => (
              <React.Fragment key={col.zone}>
                <div
                  style={{ flex: `${col.pct} 1 0%`, minWidth: 0 }}
                  className="flex flex-col min-h-0 min-w-0"
                >
                  {renderVerticalColumn(col.zone, col.panels)}
                </div>

                {idx < activeTopCols.length - 1 && (
                  <ResizeSplitter
                    orientation="vertical"
                    label={`Redimensionar columnas ${col.zone} y ${activeTopCols[idx + 1].zone}`}
                    valueNow={col.pct}
                    valueMin={18}
                    valueMax={72}
                    disabled={locked}
                    onDragStart={onDragStart}
                    onDragEnd={onDragEnd}
                    onDeltaPx={deltaPx =>
                      handleHorizontalColResize(col.zone, activeTopCols[idx + 1].zone, deltaPx)
                    }
                    onKeyboardStep={step => {
                      const width = topRowRef.current?.clientWidth || 1200;
                      handleHorizontalColResize(
                        col.zone,
                        activeTopCols[idx + 1].zone,
                        (step / 100) * width
                      );
                    }}
                    onReset={() =>
                      dispatch({
                        type: 'RESET_SPLITTER',
                        splitter: idx === 0 ? 'left-center' : 'center-right',
                      })
                    }
                  />
                )}
              </React.Fragment>
            ))}
          </div>
        )}

        {/* HORIZONTAL SPLITTER BETWEEN TOP AND BOTTOM ROW */}
        {hasTop && hasBottom && (
          <ResizeSplitter
            orientation="horizontal"
            label="Ajustar altura de la fila inferior (Consola y Monitor IN/OUT)"
            valueNow={effectiveZones.bottomPct}
            valueMin={10}
            valueMax={46}
            disabled={locked}
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
            onDeltaPx={handleBottomHeightResize}
            onKeyboardStep={step => {
              const next = Math.max(10, Math.min(46, effectiveZones.bottomPct - step));
              setDims({ bottomPct: next });
            }}
            onReset={() => dispatch({ type: 'RESET_SPLITTER', splitter: 'bottom' })}
          />
        )}

        {/* BOTTOM ROW REGION (Console + Ports or any dragged panel) */}
        {hasBottom && (
          <div
            ref={bottomRowRef}
            style={{
              flex: hasTop ? `${effectiveZones.bottomPct} 1 0%` : '1 1 0%',
              minHeight: 0,
            }}
            className="flex items-stretch min-h-0 min-w-0"
          >
            {bottomPanels.map((id, idx) => {
              const splitPct =
                bottomPanels.length === 2
                  ? idx === 0
                    ? state.dimensions.bottomLeftSplitPct || 44
                    : 100 - (state.dimensions.bottomLeftSplitPct || 44)
                  : 100 / bottomPanels.length;

              return (
                <React.Fragment key={id}>
                  <div
                    style={{ flex: `${splitPct} 1 0%`, minWidth: 0 }}
                    className="flex flex-col min-h-0 min-w-0"
                  >
                    {renderPanel(id)}
                  </div>
                  {idx === 0 && bottomPanels.length === 2 && (
                    <ResizeSplitter
                      orientation="vertical"
                      label="Ajustar proporción entre Consola ASCII y Monitor IN/OUT"
                      valueNow={state.dimensions.bottomLeftSplitPct || 44}
                      valueMin={22}
                      valueMax={78}
                      disabled={locked}
                      onDragStart={onDragStart}
                      onDragEnd={onDragEnd}
                      onDeltaPx={handleBottomSplitResize}
                      onKeyboardStep={step => {
                        const next = Math.max(
                          22,
                          Math.min(78, (state.dimensions.bottomLeftSplitPct || 44) + step)
                        );
                        setDims({ bottomLeftSplitPct: next });
                      }}
                      onReset={() => dispatch({ type: 'RESET_SPLITTER', splitter: 'bottom-split' })}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        )}
      </div>
    );
  }
);

WorkspaceGrid.displayName = 'WorkspaceGrid';
