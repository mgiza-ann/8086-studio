/**
 * 8086 Studio - SmartLift 8086
 * Hook & Pure Reducer: Modular 8-Panel Workspace State, Built-in & Custom Presets, Reordering & Space Reclamation
 */

import { useReducer, useCallback, useMemo, useState } from 'react';
import {
  ALL_PANEL_IDS,
  BuiltInPresetId,
  ColumnZone,
  CustomLayoutPreset,
  KeyboardShortcutsConfig,
  PanelId,
  PanelState,
  PresetId,
  WorkspaceDimensions,
  WorkspaceLayoutState,
  WorkspacePreservedUIState,
  WorkspaceSettings,
} from '../types/workspace';
import {
  BUILT_IN_PRESETS,
  clampSafeNumber,
  cloneSnapshot,
  createDefaultWorkspaceState,
  PANEL_META,
} from '../config/workspacePresets';
import {
  loadPreservedUIState,
  loadWorkspaceLayout,
  useLayoutPersistence,
} from './useLayoutPersistence';

export type WorkspaceAction =
  | { type: 'APPLY_PRESET'; presetId: PresetId }
  | { type: 'RESET_LAYOUT' }
  | { type: 'TOGGLE_VISIBLE'; panelId: PanelId }
  | { type: 'SET_VISIBLE'; panelId: PanelId; visible: boolean }
  | { type: 'SHOW_ALL_PANELS' }
  | { type: 'TOGGLE_MINIMIZE'; panelId: PanelId }
  | { type: 'TOGGLE_MAXIMIZE'; panelId: PanelId }
  | { type: 'EXIT_MAXIMIZE' }
  | { type: 'SET_PANEL_SCALE'; panelId: PanelId; scale: number }
  | { type: 'RESET_PANEL_SIZE'; panelId: PanelId }
  | { type: 'SET_DIMENSIONS'; patch: Partial<WorkspaceDimensions> }
  | { type: 'RESET_SPLITTER'; splitter: 'left-center' | 'center-right' | 'bottom' | 'left-split' | 'right-split' | 'bottom-split' }
  | { type: 'REORDER_PANEL'; sourceId: PanelId; targetId: PanelId }
  | { type: 'MOVE_PANEL_TO_ZONE'; panelId: PanelId; zone: ColumnZone }
  | { type: 'SAVE_CUSTOM_PRESET'; name: string }
  | { type: 'RENAME_CUSTOM_PRESET'; id: string; name: string }
  | { type: 'DUPLICATE_CUSTOM_PRESET'; id: string }
  | { type: 'DELETE_CUSTOM_PRESET'; id: string }
  | { type: 'UPDATE_SETTINGS'; patch: Partial<WorkspaceSettings> }
  | { type: 'UPDATE_SHORTCUTS'; patch: Partial<KeyboardShortcutsConfig> }
  | { type: 'TOGGLE_LOCK_LAYOUT' };

function getPresetDimensions(state: WorkspaceLayoutState): WorkspaceDimensions {
  if (state.activePreset in BUILT_IN_PRESETS) {
    return { ...BUILT_IN_PRESETS[state.activePreset as BuiltInPresetId].snapshot.dimensions };
  }
  const custom = state.customPresets.find(p => p.id === state.activePreset);
  if (custom) {
    return { ...custom.snapshot.dimensions };
  }
  return { ...BUILT_IN_PRESETS.general.snapshot.dimensions };
}

function getZonePanelsSorted(panels: Record<PanelId, PanelState>, zone: ColumnZone): PanelId[] {
  return ALL_PANEL_IDS.filter(id => panels[id].zone === zone).sort(
    (a, b) => panels[a].order - panels[b].order
  );
}

function normalizeZoneOrders(panels: Record<PanelId, PanelState>): Record<PanelId, PanelState> {
  const next = { ...panels };
  const zones: ColumnZone[] = ['left', 'center', 'right', 'bottom'];
  for (const zone of zones) {
    const ids = getZonePanelsSorted(next, zone);
    ids.forEach((id, idx) => {
      next[id] = { ...next[id], order: idx };
    });
  }
  return next;
}

export function workspaceLayoutReducer(
  state: WorkspaceLayoutState,
  action: WorkspaceAction
): WorkspaceLayoutState {
  switch (action.type) {
    case 'APPLY_PRESET': {
      if (action.presetId in BUILT_IN_PRESETS) {
        const snap = cloneSnapshot(BUILT_IN_PRESETS[action.presetId as BuiltInPresetId].snapshot);
        return {
          ...state,
          activePreset: action.presetId,
          maximizedPanel: null,
          panels: snap.panels,
          dimensions: snap.dimensions,
        };
      }
      const custom = state.customPresets.find(p => p.id === action.presetId);
      if (!custom) return state;
      const snap = cloneSnapshot(custom.snapshot);
      return {
        ...state,
        activePreset: custom.id,
        maximizedPanel: null,
        panels: snap.panels,
        dimensions: snap.dimensions,
      };
    }

    case 'RESET_LAYOUT': {
      const defaults = createDefaultWorkspaceState();
      return {
        ...defaults,
        settings: state.settings,
        customPresets: state.customPresets,
      };
    }

    case 'TOGGLE_VISIBLE': {
      const current = state.panels[action.panelId];
      const nextVisible = !current.visible;
      return {
        ...state,
        maximizedPanel: !nextVisible && state.maximizedPanel === action.panelId ? null : state.maximizedPanel,
        panels: {
          ...state.panels,
          [action.panelId]: {
            ...current,
            visible: nextVisible,
            minimized: nextVisible ? false : current.minimized,
          },
        },
      };
    }

    case 'SET_VISIBLE': {
      const current = state.panels[action.panelId];
      if (current.visible === action.visible && (!action.visible || !current.minimized)) {
        return state;
      }
      return {
        ...state,
        maximizedPanel: !action.visible && state.maximizedPanel === action.panelId ? null : state.maximizedPanel,
        panels: {
          ...state.panels,
          [action.panelId]: {
            ...current,
            visible: action.visible,
            minimized: action.visible ? false : current.minimized,
          },
        },
      };
    }

    case 'SHOW_ALL_PANELS': {
      const nextPanels = { ...state.panels };
      for (const id of ALL_PANEL_IDS) {
        nextPanels[id] = {
          ...nextPanels[id],
          visible: true,
          minimized: false,
        };
      }
      const generalDims = BUILT_IN_PRESETS.general.snapshot.dimensions;
      return {
        ...state,
        maximizedPanel: null,
        panels: nextPanels,
        dimensions: {
          ...state.dimensions,
          leftPct: state.dimensions.leftPct > 0 ? state.dimensions.leftPct : generalDims.leftPct,
          centerPct: state.dimensions.centerPct > 0 ? state.dimensions.centerPct : generalDims.centerPct,
          rightPct: state.dimensions.rightPct > 0 ? state.dimensions.rightPct : generalDims.rightPct,
          bottomPct: state.dimensions.bottomPct > 0 ? state.dimensions.bottomPct : generalDims.bottomPct,
        },
      };
    }

    case 'TOGGLE_MINIMIZE': {
      const current = state.panels[action.panelId];
      if (!current.visible) {
        return {
          ...state,
          panels: {
            ...state.panels,
            [action.panelId]: { ...current, visible: true, minimized: false },
          },
        };
      }
      const nextMinimized = !current.minimized;
      return {
        ...state,
        maximizedPanel: nextMinimized && state.maximizedPanel === action.panelId ? null : state.maximizedPanel,
        panels: {
          ...state.panels,
          [action.panelId]: { ...current, minimized: nextMinimized },
        },
      };
    }

    case 'TOGGLE_MAXIMIZE': {
      const current = state.panels[action.panelId];
      const nextMax = state.maximizedPanel === action.panelId ? null : action.panelId;
      return {
        ...state,
        maximizedPanel: nextMax,
        panels: nextMax
          ? {
              ...state.panels,
              [action.panelId]: { ...current, visible: true, minimized: false },
            }
          : state.panels,
      };
    }

    case 'EXIT_MAXIMIZE': {
      if (state.maximizedPanel === null) return state;
      return {
        ...state,
        maximizedPanel: null,
      };
    }

    case 'SET_PANEL_SCALE': {
      const current = state.panels[action.panelId];
      const scale = Number(clampSafeNumber(action.scale, 1, 0.85, 1.25).toFixed(2));
      if (scale === current.scale) return state;
      return {
        ...state,
        panels: {
          ...state.panels,
          [action.panelId]: { ...current, scale },
        },
      };
    }

    case 'RESET_PANEL_SIZE': {
      const current = state.panels[action.panelId];
      const defaultZone = PANEL_META[action.panelId].defaultZone;
      const presetDims = getPresetDimensions(state);
      return {
        ...state,
        panels: {
          ...state.panels,
          [action.panelId]: {
            ...current,
            scale: 1,
            minimized: false,
            zone: current.zone,
          },
        },
        dimensions:
          defaultZone === 'bottom'
            ? { ...state.dimensions, bottomPct: presetDims.bottomPct, bottomLeftSplitPct: presetDims.bottomLeftSplitPct }
            : state.dimensions,
      };
    }

    case 'SET_DIMENSIONS': {
      if (state.settings.layoutLocked) return state;
      const d = state.dimensions;
      const next: WorkspaceDimensions = {
        leftPct: action.patch.leftPct !== undefined ? clampSafeNumber(action.patch.leftPct, d.leftPct, 0, 80) : d.leftPct,
        centerPct: action.patch.centerPct !== undefined ? clampSafeNumber(action.patch.centerPct, d.centerPct, 0, 80) : d.centerPct,
        rightPct: action.patch.rightPct !== undefined ? clampSafeNumber(action.patch.rightPct, d.rightPct, 0, 80) : d.rightPct,
        bottomPct: action.patch.bottomPct !== undefined ? clampSafeNumber(action.patch.bottomPct, d.bottomPct, 0, 48) : d.bottomPct,
        leftTopSplitPct:
          action.patch.leftTopSplitPct !== undefined
            ? clampSafeNumber(action.patch.leftTopSplitPct, d.leftTopSplitPct, 20, 82)
            : d.leftTopSplitPct,
        rightTopSplitPct:
          action.patch.rightTopSplitPct !== undefined
            ? clampSafeNumber(action.patch.rightTopSplitPct, d.rightTopSplitPct, 25, 82)
            : d.rightTopSplitPct,
        bottomLeftSplitPct:
          action.patch.bottomLeftSplitPct !== undefined
            ? clampSafeNumber(action.patch.bottomLeftSplitPct, d.bottomLeftSplitPct, 0, 85)
            : d.bottomLeftSplitPct,
      };
      return {
        ...state,
        dimensions: next,
      };
    }

    case 'RESET_SPLITTER': {
      if (state.settings.layoutLocked) return state;
      const presetDims = getPresetDimensions(state);
      const d = { ...state.dimensions };
      if (action.splitter === 'left-center' || action.splitter === 'center-right') {
        d.leftPct = presetDims.leftPct || 35;
        d.centerPct = presetDims.centerPct || 30;
        d.rightPct = presetDims.rightPct || 35;
      } else if (action.splitter === 'bottom') {
        d.bottomPct = presetDims.bottomPct || 19;
      } else if (action.splitter === 'left-split') {
        d.leftTopSplitPct = presetDims.leftTopSplitPct;
      } else if (action.splitter === 'right-split') {
        d.rightTopSplitPct = presetDims.rightTopSplitPct;
      } else if (action.splitter === 'bottom-split') {
        d.bottomLeftSplitPct = presetDims.bottomLeftSplitPct || 44;
      }
      return { ...state, dimensions: d };
    }

    case 'REORDER_PANEL': {
      if (state.settings.layoutLocked) return state;
      if (action.sourceId === action.targetId) return state;
      const src = state.panels[action.sourceId];
      const dst = state.panels[action.targetId];
      const nextPanels = { ...state.panels };

      if (src.zone === dst.zone) {
        const list = getZonePanelsSorted(nextPanels, src.zone).filter(id => id !== action.sourceId);
        const dstIdx = list.indexOf(action.targetId);
        list.splice(dstIdx >= 0 ? dstIdx : list.length, 0, action.sourceId);
        list.forEach((id, idx) => {
          nextPanels[id] = { ...nextPanels[id], order: idx };
        });
      } else {
        const dstList = getZonePanelsSorted(nextPanels, dst.zone);
        const dstIdx = dstList.indexOf(action.targetId);
        dstList.splice(dstIdx >= 0 ? dstIdx : dstList.length, 0, action.sourceId);
        nextPanels[action.sourceId] = { ...src, zone: dst.zone };
        dstList.forEach((id, idx) => {
          nextPanels[id] = { ...nextPanels[id], zone: dst.zone, order: idx };
        });
      }

      return {
        ...state,
        panels: normalizeZoneOrders(nextPanels),
      };
    }

    case 'MOVE_PANEL_TO_ZONE': {
      if (state.settings.layoutLocked) return state;
      const src = state.panels[action.panelId];
      if (src.zone === action.zone) return state;
      const zonePanels = getZonePanelsSorted(state.panels, action.zone);
      const nextPanels: Record<PanelId, PanelState> = {
        ...state.panels,
        [action.panelId]: {
          ...src,
          zone: action.zone,
          order: zonePanels.length,
        },
      };
      return {
        ...state,
        panels: normalizeZoneOrders(nextPanels),
      };
    }

    case 'SAVE_CUSTOM_PRESET': {
      const cleanName = action.name.trim().slice(0, 40);
      if (!cleanName) return state;
      const newPreset: CustomLayoutPreset = {
        id: `custom_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        name: cleanName,
        createdAt: new Date().toISOString(),
        snapshot: cloneSnapshot({
          panels: state.panels,
          dimensions: state.dimensions,
        }),
      };
      return {
        ...state,
        activePreset: newPreset.id,
        customPresets: [newPreset, ...state.customPresets].slice(0, 12),
      };
    }

    case 'RENAME_CUSTOM_PRESET': {
      const cleanName = action.name.trim().slice(0, 40);
      if (!cleanName) return state;
      return {
        ...state,
        customPresets: state.customPresets.map(p =>
          p.id === action.id ? { ...p, name: cleanName } : p
        ),
      };
    }

    case 'DUPLICATE_CUSTOM_PRESET': {
      const target = state.customPresets.find(p => p.id === action.id);
      if (!target) return state;
      const copy: CustomLayoutPreset = {
        id: `custom_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        name: `${target.name} (copia)`.slice(0, 40),
        createdAt: new Date().toISOString(),
        snapshot: cloneSnapshot(target.snapshot),
      };
      return {
        ...state,
        customPresets: [copy, ...state.customPresets].slice(0, 12),
      };
    }

    case 'DELETE_CUSTOM_PRESET': {
      const remaining = state.customPresets.filter(p => p.id !== action.id);
      return {
        ...state,
        activePreset: state.activePreset === action.id ? 'general' : state.activePreset,
        customPresets: remaining,
      };
    }

    case 'UPDATE_SETTINGS': {
      const s = state.settings;
      return {
        ...state,
        settings: {
          ...s,
          ...action.patch,
          editorFontSize:
            action.patch.editorFontSize !== undefined
              ? clampSafeNumber(action.patch.editorFontSize, s.editorFontSize, 12, 20)
              : s.editorFontSize,
          uiFontSize:
            action.patch.uiFontSize !== undefined
              ? clampSafeNumber(action.patch.uiFontSize, s.uiFontSize, 12, 16)
              : s.uiFontSize,
        },
      };
    }

    case 'UPDATE_SHORTCUTS': {
      return {
        ...state,
        settings: {
          ...state.settings,
          shortcuts: {
            ...state.settings.shortcuts,
            ...action.patch,
          },
        },
      };
    }

    case 'TOGGLE_LOCK_LAYOUT': {
      return {
        ...state,
        settings: {
          ...state.settings,
          layoutLocked: !state.settings.layoutLocked,
        },
      };
    }

    default:
      return state;
  }
}

export interface EffectiveZoneShares {
  left: number;
  center: number;
  right: number;
  bottomPct: number;
  hasLeft: boolean;
  hasCenter: boolean;
  hasRight: boolean;
  hasBottom: boolean;
  visiblePanelCount: number;
}

/**
 * Automatically reclaims horizontal & vertical space whenever columns or bottom panels are hidden or minimized.
 * Prevents empty voids and preserves exact 0 values when a column has no visible panels.
 */
export function computeEffectiveZoneShares(state: WorkspaceLayoutState): EffectiveZoneShares {
  const byZone = (z: ColumnZone) =>
    ALL_PANEL_IDS.filter(id => state.panels[id].zone === z && state.panels[id].visible);

  const leftPanels = byZone('left');
  const centerPanels = byZone('center');
  const rightPanels = byZone('right');
  const bottomPanels = byZone('bottom');

  const hasLeft = leftPanels.length > 0;
  const hasCenter = centerPanels.length > 0;
  const hasRight = rightPanels.length > 0;
  const hasBottom = bottomPanels.length > 0;

  const visiblePanelCount =
    leftPanels.length + centerPanels.length + rightPanels.length + bottomPanels.length;

  const rawLeft = hasLeft ? (state.dimensions.leftPct > 0 ? state.dimensions.leftPct : 35) : 0;
  const rawCenter = hasCenter ? (state.dimensions.centerPct > 0 ? state.dimensions.centerPct : 30) : 0;
  const rawRight = hasRight ? (state.dimensions.rightPct > 0 ? state.dimensions.rightPct : 35) : 0;
  const sum = rawLeft + rawCenter + rawRight;

  const left = sum > 0 ? (rawLeft / sum) * 100 : 0;
  const center = sum > 0 ? (rawCenter / sum) * 100 : 0;
  const right = sum > 0 ? (rawRight / sum) * 100 : 0;

  // If all bottom panels are minimized, keep a slim compact bar height (~5.5%) so top area expands
  const allBottomMinimized = hasBottom && bottomPanels.every(id => state.panels[id].minimized);
  const bottomPct = !hasBottom
    ? 0
    : allBottomMinimized
      ? 6
      : state.dimensions.bottomPct > 0
        ? state.dimensions.bottomPct
        : 19;

  return {
    left,
    center,
    right,
    bottomPct,
    hasLeft,
    hasCenter,
    hasRight,
    hasBottom,
    visiblePanelCount,
  };
}

export function useWorkspaceLayout() {
  const [state, dispatch] = useReducer(workspaceLayoutReducer, undefined, () => loadWorkspaceLayout());
  const [uiState, setUiState] = useState<WorkspacePreservedUIState>(() => loadPreservedUIState());
  const [isDraggingSplitter, setIsDraggingSplitter] = useState(false);

  const { flushNow } = useLayoutPersistence(state, uiState, 300, isDraggingSplitter);

  const updateUiState = useCallback((patch: Partial<WorkspacePreservedUIState>) => {
    setUiState(prev => ({ ...prev, ...patch }));
  }, []);

  const effectiveZones = useMemo(() => computeEffectiveZoneShares(state), [state]);

  const panelsByZone = useMemo(() => {
    const map: Record<ColumnZone, PanelId[]> = {
      left: [],
      center: [],
      right: [],
      bottom: [],
    };
    for (const id of ALL_PANEL_IDS) {
      map[state.panels[id].zone].push(id);
    }
    for (const z of ['left', 'center', 'right', 'bottom'] as ColumnZone[]) {
      map[z].sort((a, b) => state.panels[a].order - state.panels[b].order);
    }
    return map;
  }, [state.panels]);

  return {
    state,
    uiState,
    effectiveZones,
    panelsByZone,
    dispatch,
    updateUiState,
    isDraggingSplitter,
    setIsDraggingSplitter,
    flushPersistence: flushNow,
  };
}
