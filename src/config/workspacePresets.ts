/**
 * 8086 Studio - SmartLift 8086
 * Config: Panel Metadata, Built-In Presets, Strict Schema Validation & Default States
 */

import {
  ALL_PANEL_IDS,
  BuiltInPresetId,
  ColumnZone,
  CustomLayoutPreset,
  KeyboardShortcutsConfig,
  PanelId,
  PanelMetadata,
  PanelState,
  WorkspaceDimensions,
  WorkspaceLayoutSnapshot,
  WorkspaceLayoutState,
  WorkspacePreservedUIState,
  WorkspaceSettings,
  WORKSPACE_SCHEMA_VERSION,
} from '../types/workspace';

export const PANEL_META: Record<PanelId, PanelMetadata> = {
  editor: {
    id: 'editor',
    title: 'Editor ASM (Intel 8086)',
    shortLabel: 'Editor ASM',
    description: 'Código fuente ensamblador Intel 8086 con puntos de interrupción y resaltado en vivo.',
    defaultZone: 'left',
    minWidthPx: 260,
    minHeightPx: 180,
    allowScale: true,
  },
  registers: {
    id: 'registers',
    title: 'Registros y Banderas (8086)',
    shortLabel: 'Registros',
    description: 'Registros AX..DX (16/8 bits), segmentos, punteros y banderas FLAGS.',
    defaultZone: 'left',
    minWidthPx: 250,
    minHeightPx: 140,
    allowScale: true,
  },
  tech: {
    id: 'tech',
    title: 'Herramientas técnicas',
    shortLabel: 'Herramientas',
    description: 'Memoria 1 MiB, desensamblado, pila, variables, código máquina, historial y pasajeros.',
    defaultZone: 'left',
    minWidthPx: 260,
    minHeightPx: 150,
    allowScale: true,
  },
  building: {
    id: 'building',
    title: 'Edificio y ascensor 3D',
    shortLabel: 'Edificio 3D',
    description: 'Corte arquitectónico de 5 niveles con motor, poleas, cables, contrapeso y cabina.',
    defaultZone: 'center',
    minWidthPx: 260,
    minHeightPx: 320,
    allowScale: true,
  },
  perspective: {
    id: 'perspective',
    title: 'Perspectiva del pasajero',
    shortLabel: 'Perspectiva',
    description: 'Vista sincronizada 3D del Pasillo exterior y el interior de la Cabina.',
    defaultZone: 'right',
    minWidthPx: 260,
    minHeightPx: 240,
    allowScale: true,
  },
  hardware: {
    id: 'hardware',
    title: 'Hardware y fallos (IN / OUT)',
    shortLabel: 'Hardware',
    description: 'Sensores de posición, carga, puertas, motor, simulador de fallos, STOP y RESET.',
    defaultZone: 'right',
    minWidthPx: 260,
    minHeightPx: 180,
    allowScale: true,
  },
  console: {
    id: 'console',
    title: 'Consola ASCII (INT 21h)',
    shortLabel: 'Consola',
    description: 'Entrada y salida de texto ASCII interactiva y registro de eventos de CPU.',
    defaultZone: 'bottom',
    minWidthPx: 240,
    minHeightPx: 110,
    allowScale: true,
  },
  ports: {
    id: 'ports',
    title: 'Monitor IN/OUT',
    shortLabel: 'Puertos IN/OUT',
    description: 'Trazabilidad en tiempo real de las instrucciones IN y OUT con SmartLift.',
    defaultZone: 'bottom',
    minWidthPx: 280,
    minHeightPx: 110,
    allowScale: true,
  },
};

export const DEFAULT_SHORTCUTS: KeyboardShortcutsConfig = {
  run: 'Alt+R',
  pause: 'Alt+P',
  step: 'Alt+S',
  stepBack: 'Alt+B',
  reset: 'Alt+X',
  fullscreen: 'Alt+F',
  restoreLayout: 'Alt+0',
};

export function createDefaultSettings(): WorkspaceSettings {
  const prefersReduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  return {
    editorFontSize: 13,
    uiFontSize: 13,
    animationsEnabled: !prefersReduced,
    lowPowerMode: false,
    layoutLocked: false,
    consoleAutoScroll: true,
    shortcuts: { ...DEFAULT_SHORTCUTS },
  };
}

export function createDefaultPreservedUIState(): WorkspacePreservedUIState {
  return {
    techActiveTab: 'memory',
    fullMemoryView: false,
    portFilter: 'changes',
    consoleTab: 'ascii',
    consoleInputDraft: '',
    passengerDraft: {
      name: 'Elena',
      weight: 68,
      origin: 0,
      dest: 4,
    },
    historySearch: '',
    historyFilter: 'all',
    hardwareSelectedFault: 'none',
    hardwareSelectedFloor: 3,
  };
}

function makePanels(
  overrides: Partial<Record<PanelId, Partial<PanelState>>>
): Record<PanelId, PanelState> {
  const base: Record<PanelId, PanelState> = {
    editor: { visible: true, minimized: false, scale: 1, zone: 'left', order: 0 },
    registers: { visible: true, minimized: false, scale: 1, zone: 'left', order: 1 },
    tech: { visible: true, minimized: true, scale: 1, zone: 'left', order: 2 },
    building: { visible: true, minimized: false, scale: 1, zone: 'center', order: 0 },
    perspective: { visible: true, minimized: false, scale: 1, zone: 'right', order: 0 },
    hardware: { visible: true, minimized: false, scale: 1, zone: 'right', order: 1 },
    console: { visible: true, minimized: false, scale: 1, zone: 'bottom', order: 0 },
    ports: { visible: true, minimized: false, scale: 1, zone: 'bottom', order: 1 },
  };

  for (const id of ALL_PANEL_IDS) {
    if (overrides[id]) {
      base[id] = { ...base[id], ...overrides[id] };
    }
  }
  return base;
}

export interface BuiltInPresetDefinition {
  id: BuiltInPresetId;
  name: string;
  description: string;
  snapshot: WorkspaceLayoutSnapshot;
}

export const BUILT_IN_PRESETS: Record<BuiltInPresetId, BuiltInPresetDefinition> = {
  general: {
    id: 'general',
    name: 'General',
    description: 'Distribución equilibrada para estudio y defensa (35 % / 30 % / 35 %, fila inferior 22 %).',
    snapshot: {
      panels: makePanels({}),
      dimensions: {
        leftPct: 35,
        centerPct: 30,
        rightPct: 35,
        bottomPct: 22,
        leftTopSplitPct: 48,
        rightTopSplitPct: 57,
        bottomLeftSplitPct: 36,
      },
    },
  },
  programming: {
    id: 'programming',
    name: 'Programación',
    description: 'Prioridad al editor ASM, registros, herramientas técnicas y consola con vista del edificio.',
    snapshot: {
      panels: makePanels({
        editor: { visible: true, minimized: false, order: 0 },
        registers: { visible: true, minimized: false, order: 1 },
        tech: { visible: true, minimized: false, order: 2 },
        building: { visible: true, minimized: false, order: 0 },
        perspective: { visible: false, minimized: false, order: 0 },
        hardware: { visible: false, minimized: false, order: 1 },
        console: { visible: true, minimized: false, order: 0 },
        ports: { visible: true, minimized: false, order: 1 },
      }),
      dimensions: {
        leftPct: 68,
        centerPct: 32,
        rightPct: 0,
        bottomPct: 21,
        leftTopSplitPct: 52,
        rightTopSplitPct: 58,
        bottomLeftSplitPct: 45,
      },
    },
  },
  simulation: {
    id: 'simulation',
    name: 'Simulación',
    description: 'Prioridad al edificio 3D, perspectiva del pasajero y hardware; editor oculto.',
    snapshot: {
      panels: makePanels({
        editor: { visible: false },
        registers: { visible: false },
        tech: { visible: false },
        building: { visible: true, minimized: false },
        perspective: { visible: true, minimized: false },
        hardware: { visible: true, minimized: false },
        console: { visible: false },
        ports: { visible: true, minimized: false },
      }),
      dimensions: {
        leftPct: 0,
        centerPct: 48,
        rightPct: 52,
        bottomPct: 19,
        leftTopSplitPct: 54,
        rightTopSplitPct: 62,
        bottomLeftSplitPct: 0,
      },
    },
  },
  debugging: {
    id: 'debugging',
    name: 'Depuración',
    description: 'Editor ASM, registros, banderas, memoria/pila/variables/historial y monitor IN/OUT.',
    snapshot: {
      panels: makePanels({
        editor: { visible: true, minimized: false, zone: 'left', order: 0 },
        registers: { visible: true, minimized: false, zone: 'center', order: 0 },
        tech: { visible: true, minimized: false, zone: 'center', order: 1 },
        building: { visible: false, zone: 'right', order: 0 },
        perspective: { visible: false, zone: 'right', order: 1 },
        hardware: { visible: false, zone: 'right', order: 2 },
        console: { visible: true, minimized: false, zone: 'bottom', order: 0 },
        ports: { visible: true, minimized: false, zone: 'bottom', order: 1 },
      }),
      dimensions: {
        leftPct: 48,
        centerPct: 52,
        rightPct: 0,
        bottomPct: 22,
        leftTopSplitPct: 60,
        rightTopSplitPct: 58,
        bottomLeftSplitPct: 40,
      },
    },
  },
  presentation: {
    id: 'presentation',
    name: 'Exposición',
    description: 'Vista de defensa universitaria: telemetría grande, edificio 3D, cabina/pasillo, hardware, registros 8086 y monitor IN/OUT.',
    snapshot: {
      panels: makePanels({
        editor: { visible: false },
        registers: { visible: true, minimized: false, zone: 'bottom', order: 0 },
        tech: { visible: false },
        building: { visible: true, minimized: false, zone: 'center', order: 0 },
        perspective: { visible: true, minimized: false, zone: 'right', order: 0 },
        hardware: { visible: true, minimized: false, zone: 'right', order: 1 },
        console: { visible: false },
        ports: { visible: true, minimized: false, zone: 'bottom', order: 1 },
      }),
      dimensions: {
        leftPct: 0,
        centerPct: 44,
        rightPct: 56,
        bottomPct: 25,
        leftTopSplitPct: 50,
        rightTopSplitPct: 59,
        bottomLeftSplitPct: 40,
      },
    },
  },
};

export const BUILT_IN_PRESET_ORDER: readonly BuiltInPresetId[] = [
  'general',
  'programming',
  'simulation',
  'debugging',
  'presentation',
] as const;

export function cloneSnapshot(snap: WorkspaceLayoutSnapshot): WorkspaceLayoutSnapshot {
  const panels = {} as Record<PanelId, PanelState>;
  for (const id of ALL_PANEL_IDS) {
    panels[id] = { ...snap.panels[id] };
  }
  return {
    panels,
    dimensions: { ...snap.dimensions },
  };
}

export function createDefaultWorkspaceState(): WorkspaceLayoutState {
  const general = cloneSnapshot(BUILT_IN_PRESETS.general.snapshot);
  return {
    version: WORKSPACE_SCHEMA_VERSION,
    activePreset: 'general',
    maximizedPanel: null,
    panels: general.panels,
    dimensions: general.dimensions,
    settings: createDefaultSettings(),
    customPresets: [],
  };
}

/**
 * Safely validates a finite number without treating 0 as falsy!
 */
export function clampSafeNumber(
  raw: unknown,
  fallback: number,
  min: number,
  max: number
): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return fallback;
  }
  if (raw < min) return min;
  if (raw > max) return max;
  return raw;
}

const VALID_ZONES = new Set<ColumnZone>(['left', 'center', 'right', 'bottom']);
const VALID_PANEL_SET = new Set<string>(ALL_PANEL_IDS);

export function isValidPanelId(value: unknown): value is PanelId {
  return typeof value === 'string' && VALID_PANEL_SET.has(value);
}

export function validateDimensions(raw: unknown, fallback: WorkspaceDimensions): WorkspaceDimensions {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  const obj = raw as Record<string, unknown>;
  const leftPct = clampSafeNumber(obj.leftPct, fallback.leftPct, 0, 80);
  const centerPct = clampSafeNumber(obj.centerPct, fallback.centerPct, 0, 80);
  const rightPct = clampSafeNumber(obj.rightPct, fallback.rightPct, 0, 80);
  const bottomPct = clampSafeNumber(obj.bottomPct, fallback.bottomPct, 0, 48);
  const leftTopSplitPct = clampSafeNumber(obj.leftTopSplitPct, fallback.leftTopSplitPct, 20, 82);
  const rightTopSplitPct = clampSafeNumber(obj.rightTopSplitPct, fallback.rightTopSplitPct, 25, 82);
  const bottomLeftSplitPct = clampSafeNumber(obj.bottomLeftSplitPct, fallback.bottomLeftSplitPct, 0, 85);

  // If all three horizontal columns are 0 simultaneously, recover safely
  if (leftPct + centerPct + rightPct <= 0) {
    return { ...fallback };
  }

  return {
    leftPct,
    centerPct,
    rightPct,
    bottomPct,
    leftTopSplitPct,
    rightTopSplitPct,
    bottomLeftSplitPct,
  };
}

export function validatePanels(
  raw: unknown,
  fallback: Record<PanelId, PanelState>
): Record<PanelId, PanelState> {
  const result = {} as Record<PanelId, PanelState>;
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};

  for (const id of ALL_PANEL_IDS) {
    const fb = fallback[id];
    const entry = obj[id];
    if (!entry || typeof entry !== 'object') {
      result[id] = { ...fb };
      continue;
    }
    const p = entry as Record<string, unknown>;
    const zone =
      typeof p.zone === 'string' && VALID_ZONES.has(p.zone as ColumnZone)
        ? (p.zone as ColumnZone)
        : fb.zone;
    result[id] = {
      visible: typeof p.visible === 'boolean' ? p.visible : fb.visible,
      minimized: typeof p.minimized === 'boolean' ? p.minimized : fb.minimized,
      scale: clampSafeNumber(p.scale, fb.scale, 0.85, 1.25),
      zone,
      order: clampSafeNumber(p.order, fb.order, 0, 20),
    };
  }
  return result;
}

export function validateWorkspaceState(raw: unknown): WorkspaceLayoutState {
  const defaults = createDefaultWorkspaceState();
  if (!raw || typeof raw !== 'object') return defaults;
  const obj = raw as Record<string, unknown>;

  if (obj.version !== WORKSPACE_SCHEMA_VERSION) {
    return defaults;
  }

  const panels = validatePanels(obj.panels, defaults.panels);
  const dimensions = validateDimensions(obj.dimensions, defaults.dimensions);

  // Validate custom presets array
  const customPresets: CustomLayoutPreset[] = [];
  if (Array.isArray(obj.customPresets)) {
    for (const item of obj.customPresets) {
      if (!item || typeof item !== 'object') continue;
      const c = item as Record<string, unknown>;
      if (typeof c.id !== 'string' || !c.id.trim() || typeof c.name !== 'string' || !c.name.trim()) {
        continue;
      }
      const snapObj = c.snapshot && typeof c.snapshot === 'object' ? (c.snapshot as Record<string, unknown>) : null;
      if (!snapObj) continue;
      customPresets.push({
        id: c.id.trim(),
        name: c.name.trim().slice(0, 40),
        createdAt: typeof c.createdAt === 'string' ? c.createdAt : new Date().toISOString(),
        snapshot: {
          panels: validatePanels(snapObj.panels, defaults.panels),
          dimensions: validateDimensions(snapObj.dimensions, defaults.dimensions),
        },
      });
    }
  }

  // Validate active preset
  const activePresetRaw = typeof obj.activePreset === 'string' ? obj.activePreset : 'general';
  const isKnownPreset =
    activePresetRaw in BUILT_IN_PRESETS || customPresets.some(p => p.id === activePresetRaw);
  const activePreset = isKnownPreset ? activePresetRaw : 'general';

  // Validate maximized panel (cannot maximize a hidden panel)
  let maximizedPanel: PanelId | null = null;
  if (isValidPanelId(obj.maximizedPanel) && panels[obj.maximizedPanel].visible) {
    maximizedPanel = obj.maximizedPanel;
  }

  // Validate settings
  const rawSettings = obj.settings && typeof obj.settings === 'object' ? (obj.settings as Record<string, unknown>) : {};
  const rawShortcuts =
    rawSettings.shortcuts && typeof rawSettings.shortcuts === 'object'
      ? (rawSettings.shortcuts as Record<string, unknown>)
      : {};
  const fbSettings = defaults.settings;

  const settings: WorkspaceSettings = {
    editorFontSize: clampSafeNumber(rawSettings.editorFontSize, fbSettings.editorFontSize, 12, 20),
    uiFontSize: clampSafeNumber(rawSettings.uiFontSize, fbSettings.uiFontSize, 12, 16),
    animationsEnabled:
      typeof rawSettings.animationsEnabled === 'boolean'
        ? rawSettings.animationsEnabled
        : fbSettings.animationsEnabled,
    lowPowerMode:
      typeof rawSettings.lowPowerMode === 'boolean' ? rawSettings.lowPowerMode : fbSettings.lowPowerMode,
    layoutLocked:
      typeof rawSettings.layoutLocked === 'boolean' ? rawSettings.layoutLocked : fbSettings.layoutLocked,
    consoleAutoScroll:
      typeof rawSettings.consoleAutoScroll === 'boolean'
        ? rawSettings.consoleAutoScroll
        : fbSettings.consoleAutoScroll,
    shortcuts: {
      run: typeof rawShortcuts.run === 'string' && rawShortcuts.run.trim() ? rawShortcuts.run : DEFAULT_SHORTCUTS.run,
      pause:
        typeof rawShortcuts.pause === 'string' && rawShortcuts.pause.trim()
          ? rawShortcuts.pause
          : DEFAULT_SHORTCUTS.pause,
      step:
        typeof rawShortcuts.step === 'string' && rawShortcuts.step.trim() ? rawShortcuts.step : DEFAULT_SHORTCUTS.step,
      stepBack:
        typeof rawShortcuts.stepBack === 'string' && rawShortcuts.stepBack.trim()
          ? rawShortcuts.stepBack
          : DEFAULT_SHORTCUTS.stepBack,
      reset:
        typeof rawShortcuts.reset === 'string' && rawShortcuts.reset.trim()
          ? rawShortcuts.reset
          : DEFAULT_SHORTCUTS.reset,
      fullscreen:
        typeof rawShortcuts.fullscreen === 'string' && rawShortcuts.fullscreen.trim()
          ? rawShortcuts.fullscreen
          : DEFAULT_SHORTCUTS.fullscreen,
      restoreLayout:
        typeof rawShortcuts.restoreLayout === 'string' && rawShortcuts.restoreLayout.trim()
          ? rawShortcuts.restoreLayout
          : DEFAULT_SHORTCUTS.restoreLayout,
    },
  };

  return {
    version: WORKSPACE_SCHEMA_VERSION,
    activePreset,
    maximizedPanel,
    panels,
    dimensions,
    settings,
    customPresets,
  };
}
