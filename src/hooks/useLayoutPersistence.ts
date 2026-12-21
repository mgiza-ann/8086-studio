/**
 * 8086 Studio - SmartLift 8086
 * Hook & Persistence Layer: Versioned, validated localStorage persistence with debounce + immediate flush
 */

import { useEffect, useRef, useCallback } from 'react';
import {
  WorkspaceLayoutState,
  WorkspacePreservedUIState,
  WORKSPACE_SCHEMA_VERSION,
} from '../types/workspace';
import {
  createDefaultPreservedUIState,
  createDefaultWorkspaceState,
  validateWorkspaceState,
} from '../config/workspacePresets';

export const WORKSPACE_LAYOUT_STORAGE_KEY = '8086_studio_smartlift_workspace_v2';
export const WORKSPACE_UI_STORAGE_KEY = '8086_studio_smartlift_ui_v2';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadWorkspaceLayout(storage?: StorageLike | null): WorkspaceLayoutState {
  const store = storage === undefined ? getDefaultStorage() : storage;
  if (!store) return createDefaultWorkspaceState();
  try {
    const raw = store.getItem(WORKSPACE_LAYOUT_STORAGE_KEY);
    if (!raw) return createDefaultWorkspaceState();
    const parsed: unknown = JSON.parse(raw);
    return validateWorkspaceState(parsed);
  } catch {
    return createDefaultWorkspaceState();
  }
}

export function saveWorkspaceLayout(
  state: WorkspaceLayoutState,
  storage?: StorageLike | null
): boolean {
  const store = storage === undefined ? getDefaultStorage() : storage;
  if (!store) return false;
  try {
    const payload: WorkspaceLayoutState = {
      ...state,
      version: WORKSPACE_SCHEMA_VERSION,
    };
    store.setItem(WORKSPACE_LAYOUT_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function loadPreservedUIState(storage?: StorageLike | null): WorkspacePreservedUIState {
  const defaults = createDefaultPreservedUIState();
  const store = storage === undefined ? getDefaultStorage() : storage;
  if (!store) return defaults;
  try {
    const raw = store.getItem(WORKSPACE_UI_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return defaults;
    const obj = parsed as Record<string, unknown>;
    const validTabs = new Set(['memory', 'stack', 'variables', 'machinecode', 'history', 'passengers']);
    const validFilters = new Set(['changes', 'all', 'in', 'out']);
    const validHistFilters = new Set(['all', 'io', 'jumps', 'memory']);
    const validFaults = new Set([
      'none',
      'floor_sensor',
      'door_closed_sensor',
      'door_open_sensor',
      'obstacle',
      'overload',
      'motor_fault',
      'power_cut',
      'emergency_stop',
    ]);

    const rawDraft =
      obj.passengerDraft && typeof obj.passengerDraft === 'object'
        ? (obj.passengerDraft as Record<string, unknown>)
        : {};
    const validFloor = (v: unknown, fb: 0 | 1 | 2 | 3 | 4): 0 | 1 | 2 | 3 | 4 =>
      typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 4 ? (v as 0 | 1 | 2 | 3 | 4) : fb;

    return {
      techActiveTab:
        typeof obj.techActiveTab === 'string' && validTabs.has(obj.techActiveTab)
          ? (obj.techActiveTab as WorkspacePreservedUIState['techActiveTab'])
          : defaults.techActiveTab,
      fullMemoryView: typeof obj.fullMemoryView === 'boolean' ? obj.fullMemoryView : defaults.fullMemoryView,
      portFilter:
        typeof obj.portFilter === 'string' && validFilters.has(obj.portFilter)
          ? (obj.portFilter as WorkspacePreservedUIState['portFilter'])
          : defaults.portFilter,
      consoleTab: obj.consoleTab === 'ascii' || obj.consoleTab === 'events' ? obj.consoleTab : defaults.consoleTab,
      consoleInputDraft: typeof obj.consoleInputDraft === 'string' ? obj.consoleInputDraft : defaults.consoleInputDraft,
      passengerDraft: {
        name: typeof rawDraft.name === 'string' ? rawDraft.name : defaults.passengerDraft.name,
        weight:
          typeof rawDraft.weight === 'number' && Number.isFinite(rawDraft.weight)
            ? Math.max(20, Math.min(250, rawDraft.weight))
            : defaults.passengerDraft.weight,
        origin: validFloor(rawDraft.origin, defaults.passengerDraft.origin),
        dest: validFloor(rawDraft.dest, defaults.passengerDraft.dest),
      },
      historySearch: typeof obj.historySearch === 'string' ? obj.historySearch : defaults.historySearch,
      historyFilter:
        typeof obj.historyFilter === 'string' && validHistFilters.has(obj.historyFilter)
          ? (obj.historyFilter as WorkspacePreservedUIState['historyFilter'])
          : defaults.historyFilter,
      hardwareSelectedFault:
        typeof obj.hardwareSelectedFault === 'string' && validFaults.has(obj.hardwareSelectedFault)
          ? (obj.hardwareSelectedFault as WorkspacePreservedUIState['hardwareSelectedFault'])
          : defaults.hardwareSelectedFault,
      hardwareSelectedFloor: validFloor(obj.hardwareSelectedFloor, defaults.hardwareSelectedFloor),
    };
  } catch {
    return defaults;
  }
}

export function savePreservedUIState(
  state: WorkspacePreservedUIState,
  storage?: StorageLike | null
): boolean {
  const store = storage === undefined ? getDefaultStorage() : storage;
  if (!store) return false;
  try {
    store.setItem(WORKSPACE_UI_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function useLayoutPersistence(
  layoutState: WorkspaceLayoutState,
  uiState: WorkspacePreservedUIState,
  debounceMs: number = 300,
  suspendWrites: boolean = false
) {
  const layoutRef = useRef(layoutState);
  const uiRef = useRef(uiState);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isFirstRenderRef = useRef(true);

  useEffect(() => {
    layoutRef.current = layoutState;
    uiRef.current = uiState;
  }, [layoutState, uiState]);

  const flushNow = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    saveWorkspaceLayout(layoutRef.current);
    savePreservedUIState(uiRef.current);
  }, []);

  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }
    if (suspendWrites) return;

    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
    }
    timerRef.current = setTimeout(() => {
      saveWorkspaceLayout(layoutRef.current);
      savePreservedUIState(uiRef.current);
      timerRef.current = null;
    }, debounceMs);

    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [layoutState, uiState, debounceMs, suspendWrites]);

  // Flush cleanly on page unload so latest changes are never lost
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onBeforeUnload = () => {
      saveWorkspaceLayout(layoutRef.current);
      savePreservedUIState(uiRef.current);
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, []);

  return { flushNow };
}
