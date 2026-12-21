/**
 * 8086 Studio - SmartLift 8086
 * Types: Modular Workspace Panels, Presets, Dimensions, Accessibility Settings & Preserved UI State
 */

import { FaultType, FloorNumber } from '../devices/SmartLiftDevice';

export const WORKSPACE_SCHEMA_VERSION = 2;

export type PanelId =
  | 'editor'
  | 'registers'
  | 'tech'
  | 'building'
  | 'perspective'
  | 'hardware'
  | 'console'
  | 'ports';

export const ALL_PANEL_IDS: readonly PanelId[] = [
  'editor',
  'registers',
  'tech',
  'building',
  'perspective',
  'hardware',
  'console',
  'ports',
] as const;

export type ColumnZone = 'left' | 'center' | 'right' | 'bottom';

export type BuiltInPresetId =
  | 'general'
  | 'programming'
  | 'simulation'
  | 'debugging'
  | 'presentation';

export type PresetId = BuiltInPresetId | string;

export interface PanelMetadata {
  id: PanelId;
  title: string;
  shortLabel: string;
  description: string;
  defaultZone: ColumnZone;
  minWidthPx: number;
  minHeightPx: number;
  allowScale: boolean;
}

export interface PanelState {
  visible: boolean;
  minimized: boolean;
  scale: number; // 0.85 .. 1.25
  zone: ColumnZone;
  order: number;
}

export interface WorkspaceDimensions {
  leftPct: number;        // 0..70 (0 is valid when column hidden)
  centerPct: number;      // 0..70
  rightPct: number;       // 0..70
  bottomPct: number;      // 0..45 (0 is valid when bottom hidden)
  leftTopSplitPct: number;    // 25..78
  rightTopSplitPct: number;   // 35..78
  bottomLeftSplitPct: number; // 25..75
}

export interface KeyboardShortcutsConfig {
  run: string;
  pause: string;
  step: string;
  stepBack: string;
  reset: string;
  fullscreen: string;
  restoreLayout: string;
}

export interface WorkspaceSettings {
  editorFontSize: number;      // 12..20
  uiFontSize: number;          // 12..16
  animationsEnabled: boolean;
  lowPowerMode: boolean;
  layoutLocked: boolean;
  consoleAutoScroll: boolean;
  shortcuts: KeyboardShortcutsConfig;
}

export interface WorkspaceLayoutSnapshot {
  panels: Record<PanelId, PanelState>;
  dimensions: WorkspaceDimensions;
}

export interface CustomLayoutPreset {
  id: string;
  name: string;
  createdAt: string;
  snapshot: WorkspaceLayoutSnapshot;
}

export interface WorkspaceLayoutState {
  version: number;
  activePreset: PresetId;
  maximizedPanel: PanelId | null;
  panels: Record<PanelId, PanelState>;
  dimensions: WorkspaceDimensions;
  settings: WorkspaceSettings;
  customPresets: CustomLayoutPreset[];
}

export type TechPanelTab =
  | 'memory'
  | 'stack'
  | 'variables'
  | 'machinecode'
  | 'history'
  | 'passengers';

export type PortMonitorFilter = 'changes' | 'all' | 'in' | 'out';
export type HistoryFilterCategory = 'all' | 'io' | 'jumps' | 'memory';

export interface PassengerDraft {
  name: string;
  weight: number;
  origin: FloorNumber;
  dest: FloorNumber;
}

/**
 * UI state preserved even when panels are hidden, minimized, maximized or reordered.
 */
export interface WorkspacePreservedUIState {
  techActiveTab: TechPanelTab;
  fullMemoryView: boolean;
  portFilter: PortMonitorFilter;
  consoleTab: 'ascii' | 'events';
  consoleInputDraft: string;
  passengerDraft: PassengerDraft;
  historySearch: string;
  historyFilter: HistoryFilterCategory;
  hardwareSelectedFault: FaultType;
  hardwareSelectedFloor: FloorNumber;
}

export type AdaptiveDensity = 'compact' | 'normal' | 'spacious';
