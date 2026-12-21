/**
 * 8086 Studio - SmartLift 8086
 * Test Suite: Modular Workspace Persistence, Corruption Recovery, Zero-Value Handling,
 * Presets, Panel Window Controls, Resize Limits, Preserved UI State & CPU Breakpoints
 */

import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  ALL_PANEL_IDS,
  WORKSPACE_SCHEMA_VERSION,
  WorkspaceLayoutState,
} from '../types/workspace';
import {
  BUILT_IN_PRESETS,
  clampSafeNumber,
  createDefaultPreservedUIState,
  createDefaultWorkspaceState,
  validateDimensions,
  validateWorkspaceState,
} from '../config/workspacePresets';
import {
  loadPreservedUIState,
  loadWorkspaceLayout,
  savePreservedUIState,
  saveWorkspaceLayout,
  StorageLike,
  WORKSPACE_LAYOUT_STORAGE_KEY,
  WORKSPACE_UI_STORAGE_KEY,
} from '../hooks/useLayoutPersistence';
import {
  computeEffectiveZoneShares,
  workspaceLayoutReducer,
} from '../hooks/useWorkspaceLayout';
import { computeAdaptiveDensity } from '../hooks/useAdaptiveScale';
import { SimulatorController } from '../controllers/SimulatorController';

function createMemoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
    removeItem: (key: string) => {
      data.delete(key);
    },
  };
}

describe('Workspace Persistence & Validation', () => {
  it('saves and reloads a versioned workspace layout cleanly', () => {
    const store = createMemoryStorage();
    let state = createDefaultWorkspaceState();
    state = workspaceLayoutReducer(state, { type: 'APPLY_PRESET', presetId: 'simulation' });
    state = workspaceLayoutReducer(state, { type: 'SAVE_CUSTOM_PRESET', name: 'Mi Lab 8086' });
    state = workspaceLayoutReducer(state, { type: 'UPDATE_SETTINGS', patch: { editorFontSize: 16, lowPowerMode: true } });

    expect(saveWorkspaceLayout(state, store)).toBe(true);
    const loaded = loadWorkspaceLayout(store);

    expect(loaded.version).toBe(WORKSPACE_SCHEMA_VERSION);
    expect(loaded.customPresets).toHaveLength(1);
    expect(loaded.customPresets[0].name).toBe('Mi Lab 8086');
    expect(loaded.activePreset).toBe(loaded.customPresets[0].id);
    expect(loaded.settings.editorFontSize).toBe(16);
    expect(loaded.settings.lowPowerMode).toBe(true);
    // Zero values in simulation preset must be preserved verbatim!
    expect(loaded.dimensions.leftPct).toBe(0);
    expect(loaded.dimensions.bottomLeftSplitPct).toBe(0);
  });

  it('recovers safely to defaults when localStorage contains corrupted JSON or wrong schema version', () => {
    const store = createMemoryStorage();
    store.setItem(WORKSPACE_LAYOUT_STORAGE_KEY, '{corrupt json!!!');
    const fromCorrupt = loadWorkspaceLayout(store);
    expect(fromCorrupt.version).toBe(WORKSPACE_SCHEMA_VERSION);
    expect(fromCorrupt.activePreset).toBe('general');

    // Wrong schema version
    store.setItem(WORKSPACE_LAYOUT_STORAGE_KEY, JSON.stringify({ version: 999, activePreset: 'simulation' }));
    const fromWrongVer = loadWorkspaceLayout(store);
    expect(fromWrongVer.activePreset).toBe('general');

    // Incompatible state: maximizedPanel points to a hidden panel or invalid ID
    const broken = {
      version: WORKSPACE_SCHEMA_VERSION,
      activePreset: 'non_existent_preset',
      maximizedPanel: 'editor',
      panels: {
        editor: { visible: false, minimized: false, scale: 99, zone: 'invalid_zone', order: -5 },
      },
      dimensions: {
        leftPct: 0,
        centerPct: 0,
        rightPct: 0,
        bottomPct: NaN,
      },
    };
    const validated = validateWorkspaceState(broken);
    expect(validated.activePreset).toBe('general');
    expect(validated.maximizedPanel).toBeNull();
    expect(validated.panels.editor.scale).toBe(1.25);
    expect(validated.panels.editor.zone).toBe('left');
    // All 3 horizontal columns 0 simultaneously recovers safely to fallback
    expect(validated.dimensions.leftPct + validated.dimensions.centerPct + validated.dimensions.rightPct).toBeGreaterThan(0);
  });

  it('treats 0 as a valid numeric value for hidden columns and splits (never falls back via ||)', () => {
    expect(clampSafeNumber(0, 35, 0, 80)).toBe(0);
    expect(clampSafeNumber(NaN, 35, 0, 80)).toBe(35);

    const dims = validateDimensions(
      {
        leftPct: 0,
        centerPct: 50,
        rightPct: 50,
        bottomPct: 0,
        leftTopSplitPct: 54,
        rightTopSplitPct: 58,
        bottomLeftSplitPct: 0,
      },
      BUILT_IN_PRESETS.general.snapshot.dimensions
    );

    expect(dims.leftPct).toBe(0);
    expect(dims.bottomPct).toBe(0);
    expect(dims.bottomLeftSplitPct).toBe(0);
  });
});

describe('Modular Panel Operations (Maximize, Minimize, Hide All, Resize Limits, Reorder)', () => {
  it('maximizes and restores a panel cleanly, and clears maximize if panel is hidden', () => {
    let state = createDefaultWorkspaceState();
    state = workspaceLayoutReducer(state, { type: 'TOGGLE_MAXIMIZE', panelId: 'building' });
    expect(state.maximizedPanel).toBe('building');
    expect(state.panels.building.visible).toBe(true);
    expect(state.panels.building.minimized).toBe(false);

    state = workspaceLayoutReducer(state, { type: 'EXIT_MAXIMIZE' });
    expect(state.maximizedPanel).toBeNull();

    state = workspaceLayoutReducer(state, { type: 'TOGGLE_MAXIMIZE', panelId: 'editor' });
    state = workspaceLayoutReducer(state, { type: 'SET_VISIBLE', panelId: 'editor', visible: false });
    expect(state.panels.editor.visible).toBe(false);
    expect(state.maximizedPanel).toBeNull();
  });

  it('minimizes panels and reclaims bottom row space when all bottom panels are minimized', () => {
    let state = createDefaultWorkspaceState();
    const initialZones = computeEffectiveZoneShares(state);
    expect(initialZones.bottomPct).toBe(22);

    state = workspaceLayoutReducer(state, { type: 'TOGGLE_MINIMIZE', panelId: 'console' });
    state = workspaceLayoutReducer(state, { type: 'TOGGLE_MINIMIZE', panelId: 'ports' });
    expect(state.panels.console.minimized).toBe(true);
    expect(state.panels.ports.minimized).toBe(true);

    const compactZones = computeEffectiveZoneShares(state);
    expect(compactZones.bottomPct).toBe(6);

    // Restoring minimized panel
    state = workspaceLayoutReducer(state, { type: 'TOGGLE_MINIMIZE', panelId: 'console' });
    expect(state.panels.console.minimized).toBe(false);
    expect(computeEffectiveZoneShares(state).bottomPct).toBe(22);
  });

  it('handles hiding all 8 panels and restoring the full workspace cleanly', () => {
    let state = createDefaultWorkspaceState();
    for (const id of ALL_PANEL_IDS) {
      state = workspaceLayoutReducer(state, { type: 'SET_VISIBLE', panelId: id, visible: false });
    }
    const hiddenZones = computeEffectiveZoneShares(state);
    expect(hiddenZones.visiblePanelCount).toBe(0);
    expect(hiddenZones.hasLeft).toBe(false);
    expect(hiddenZones.hasCenter).toBe(false);
    expect(hiddenZones.hasRight).toBe(false);
    expect(hiddenZones.hasBottom).toBe(false);

    state = workspaceLayoutReducer(state, { type: 'SHOW_ALL_PANELS' });
    const restoredZones = computeEffectiveZoneShares(state);
    expect(restoredZones.visiblePanelCount).toBe(8);
    expect(Math.round(restoredZones.left + restoredZones.center + restoredZones.right)).toBe(100);
  });

  it('enforces resize bounds, double-click splitter reset, and layout lock', () => {
    let state = createDefaultWorkspaceState();
    state = workspaceLayoutReducer(state, {
      type: 'SET_DIMENSIONS',
      patch: { leftPct: 999, bottomPct: -50, leftTopSplitPct: 5 },
    });
    expect(state.dimensions.leftPct).toBe(80);
    expect(state.dimensions.bottomPct).toBe(0);
    expect(state.dimensions.leftTopSplitPct).toBe(20);

    // Double-click splitter reset
    state = workspaceLayoutReducer(state, { type: 'RESET_SPLITTER', splitter: 'bottom' });
    expect(state.dimensions.bottomPct).toBe(22);

    // Layout lock prevents dimension & reorder changes
    state = workspaceLayoutReducer(state, { type: 'TOGGLE_LOCK_LAYOUT' });
    expect(state.settings.layoutLocked).toBe(true);
    const beforeLocked: WorkspaceLayoutState = state;
    state = workspaceLayoutReducer(state, { type: 'SET_DIMENSIONS', patch: { bottomPct: 40 } });
    expect(state.dimensions.bottomPct).toBe(beforeLocked.dimensions.bottomPct);
    state = workspaceLayoutReducer(state, {
      type: 'REORDER_PANEL',
      sourceId: 'editor',
      targetId: 'building',
    });
    expect(state.panels.editor.zone).toBe('left');
  });

  it('reorders panels across zones and reclaims horizontal space automatically', () => {
    let state = createDefaultWorkspaceState();
    // Move building into left column -> center column becomes empty and left+right reclaim 100%
    state = workspaceLayoutReducer(state, {
      type: 'REORDER_PANEL',
      sourceId: 'building',
      targetId: 'editor',
    });
    expect(state.panels.building.zone).toBe('left');
    const zones = computeEffectiveZoneShares(state);
    expect(zones.hasCenter).toBe(false);
    expect(zones.center).toBe(0);
    expect(Math.round(zones.left + zones.right)).toBe(100);
  });
});

describe('Built-in & Custom Presets', () => {
  it('applies all 5 built-in presets with expected visibility rules', () => {
    let state = createDefaultWorkspaceState();

    state = workspaceLayoutReducer(state, { type: 'APPLY_PRESET', presetId: 'general' });
    expect(state.dimensions.leftPct).toBe(35);
    expect(state.dimensions.centerPct).toBe(30);
    expect(state.dimensions.rightPct).toBe(35);
    expect(state.dimensions.bottomPct).toBe(22);

    state = workspaceLayoutReducer(state, { type: 'APPLY_PRESET', presetId: 'programming' });
    expect(state.panels.editor.visible).toBe(true);
    expect(state.panels.building.visible).toBe(true);
    expect(state.panels.perspective.visible).toBe(false);

    state = workspaceLayoutReducer(state, { type: 'APPLY_PRESET', presetId: 'simulation' });
    expect(state.panels.editor.visible).toBe(false);
    expect(state.panels.building.visible).toBe(true);
    expect(state.panels.ports.visible).toBe(true);

    state = workspaceLayoutReducer(state, { type: 'APPLY_PRESET', presetId: 'debugging' });
    expect(state.panels.editor.visible).toBe(true);
    expect(state.panels.registers.visible).toBe(true);
    expect(state.panels.tech.visible).toBe(true);
    expect(state.panels.ports.visible).toBe(true);

    state = workspaceLayoutReducer(state, { type: 'APPLY_PRESET', presetId: 'presentation' });
    expect(state.activePreset).toBe('presentation');
    expect(state.panels.building.visible).toBe(true);
    expect(state.panels.perspective.visible).toBe(true);
    expect(state.panels.registers.visible).toBe(true);
    expect(state.panels.ports.visible).toBe(true);
  });

  it('supports saving, renaming, duplicating, restoring, and deleting custom presets', () => {
    let state = createDefaultWorkspaceState();
    state = workspaceLayoutReducer(state, { type: 'SET_VISIBLE', panelId: 'hardware', visible: false });
    state = workspaceLayoutReducer(state, { type: 'SAVE_CUSTOM_PRESET', name: 'Clase P2' });
    expect(state.customPresets).toHaveLength(1);
    const id = state.customPresets[0].id;

    state = workspaceLayoutReducer(state, { type: 'RENAME_CUSTOM_PRESET', id, name: 'Defensa Final' });
    expect(state.customPresets[0].name).toBe('Defensa Final');

    state = workspaceLayoutReducer(state, { type: 'DUPLICATE_CUSTOM_PRESET', id });
    expect(state.customPresets).toHaveLength(2);
    expect(state.customPresets[0].name).toContain('(copia)');

    // Switch away then restore custom preset
    state = workspaceLayoutReducer(state, { type: 'APPLY_PRESET', presetId: 'general' });
    expect(state.panels.hardware.visible).toBe(true);
    state = workspaceLayoutReducer(state, { type: 'APPLY_PRESET', presetId: id });
    expect(state.panels.hardware.visible).toBe(false);

    // Delete active custom preset falls back safely to 'general'
    state = workspaceLayoutReducer(state, { type: 'DELETE_CUSTOM_PRESET', id });
    expect(state.activePreset).toBe('general');
    expect(state.customPresets).toHaveLength(1);
  });
});

describe('Preserved UI Forms, Filters & Adaptive Density', () => {
  it('persists and restores passenger form drafts, console draft, tabs, and filters', () => {
    const store = createMemoryStorage();
    const ui = {
      ...createDefaultPreservedUIState(),
      techActiveTab: 'history' as const,
      portFilter: 'out' as const,
      consoleInputDraft: '3',
      passengerDraft: { name: 'Mateo', weight: 82, origin: 1 as const, dest: 4 as const },
      historySearch: 'OUT 20h',
      historyFilter: 'io' as const,
      hardwareSelectedFault: 'motor_fault' as const,
      hardwareSelectedFloor: 2 as const,
    };
    savePreservedUIState(ui, store);
    const loaded = loadPreservedUIState(store);
    expect(loaded).toEqual(ui);

    // Corrupted UI payload recovers cleanly
    store.setItem(WORKSPACE_UI_STORAGE_KEY, 'not-json');
    expect(loadPreservedUIState(store)).toEqual(createDefaultPreservedUIState());
  });

  it('computes adaptive density breakpoints before scaling', () => {
    expect(computeAdaptiveDensity(300, 400)).toBe('compact');
    expect(computeAdaptiveDensity(450, 350)).toBe('normal');
    expect(computeAdaptiveDensity(640, 480)).toBe('spacious');
  });
});

describe('SimulatorController Breakpoints & Mode Compatibility', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('pauses automatic execution when hitting a breakpoint and resumes past it on next run()', () => {
    vi.useFakeTimers();
    const controller = new SimulatorController();
    const program = [
      'ORG 100h',
      'MOV AX, 1',
      'MOV BX, 2',
      'ADD AX, BX',
      'HLT',
    ].join('\n');

    const loaded = controller.loadCode(program, true);
    expect(loaded.success).toBe(true);

    // Set breakpoint on line 4 ("ADD AX, BX")
    expect(controller.toggleBreakpoint(4)).toEqual([4]);
    controller.setExecutionSpeed(30);
    controller.run();

    // Advance enough ticks to execute lines 2 & 3 and hit breakpoint at line 4
    vi.advanceTimersByTime(200);
    expect(controller.getStatus()).toBe('paused');
    expect(controller.getCPU().registers.get('AX')).toBe(1);
    expect(controller.getCPU().registers.get('BX')).toBe(2);
    expect(controller.getCPU().getSnapshot().nextLine).toBe(4);

    // Resuming run() steps past the paused breakpoint and finishes cleanly at HLT
    controller.run();
    vi.advanceTimersByTime(200);
    expect(controller.getStatus()).toBe('halted');
    expect(controller.getCPU().registers.get('AX')).toBe(3);

    controller.clearBreakpoints();
    expect(controller.getBreakpoints()).toEqual([]);
  });

  it('supports switching between classic mode and SmartLift continuous mode without corrupting state', () => {
    const controller = new SimulatorController();
    controller.loadCode('ORG 100h\nIN AL, 13h\nOUT 20h, AL\nHLT', true);

    controller.setContinuousDeviceMode(true);
    expect(controller.isContinuousDeviceMode()).toBe(true);
    const step1 = controller.stepForward();
    expect(step1).not.toBeNull();
    expect(controller.getPortEvents(false).length).toBeGreaterThan(0);

    controller.setContinuousDeviceMode(false);
    expect(controller.isContinuousDeviceMode()).toBe(false);
    expect(controller.stepBackward()).toBe(true);
  });
});
