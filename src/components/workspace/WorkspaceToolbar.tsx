/**
 * 8086 Studio - SmartLift 8086
 * Component: WorkspaceToolbar — Unified Single-Row Compact Dock + Presets + Settings Bar
 * Maximizes vertical viewport space so all 8 panels fit cleanly on screen without wasted chrome.
 */

import React, { useState } from 'react';
import {
  Bookmark,
  Copy,
  Edit3,
  Trash2,
  Lock,
  Unlock,
  Sparkles,
  BatteryCharging,
  RotateCcw,
  Maximize,
  Minimize,
  Keyboard,
  Sliders,
  Activity,
  Terminal,
  Plus,
  X,
  LayoutGrid,
} from 'lucide-react';
import {
  ALL_PANEL_IDS,
  CustomLayoutPreset,
  KeyboardShortcutsConfig,
  PanelId,
  PanelState,
  PresetId,
  WorkspaceSettings,
} from '../../types/workspace';
import {
  BUILT_IN_PRESETS,
  BUILT_IN_PRESET_ORDER,
  DEFAULT_SHORTCUTS,
  PANEL_META,
} from '../../config/workspacePresets';
import { PanelIcon } from './ModularPanelDock';

interface WorkspaceToolbarProps {
  panels: Record<PanelId, PanelState>;
  maximizedPanel: PanelId | null;
  activePreset: PresetId;
  customPresets: CustomLayoutPreset[];
  settings: WorkspaceSettings;
  ips: number;
  isFullscreen: boolean;
  waitingForInput: boolean;
  isConsoleHidden: boolean;
  onToggleVisible: (panelId: PanelId) => void;
  onToggleMinimize: (panelId: PanelId) => void;
  onShowAllPanels: () => void;
  onApplyPreset: (presetId: PresetId) => void;
  onSaveCustomPreset: (name: string) => void;
  onRenameCustomPreset: (id: string, name: string) => void;
  onDuplicateCustomPreset: (id: string) => void;
  onDeleteCustomPreset: (id: string) => void;
  onResetLayout: () => void;
  onToggleLock: () => void;
  onUpdateSettings: (patch: Partial<WorkspaceSettings>) => void;
  onUpdateShortcuts: (patch: Partial<KeyboardShortcutsConfig>) => void;
  onToggleFullscreen: () => void;
  onRevealConsole: () => void;
}

const SHORTCUT_LABELS: Record<keyof KeyboardShortcutsConfig, string> = {
  run: 'Ejecutar CPU',
  pause: 'Pausar',
  step: 'Paso adelante',
  stepBack: 'Retroceder paso',
  reset: 'Reiniciar CPU',
  fullscreen: 'Pantalla completa',
  restoreLayout: 'Restaurar distribución',
};

const COMPACT_DOCK_LABELS: Record<PanelId, string> = {
  editor: 'Editor',
  registers: 'Registros',
  tech: 'Técnicas',
  building: 'Edificio',
  perspective: 'Pasajero',
  hardware: 'Hardware',
  console: 'Consola',
  ports: 'IN/OUT',
};

const COMPACT_PRESET_LABELS: Record<string, string> = {
  general: 'Todo',
  programming: 'Código',
  simulation: '3D',
  debugging: 'CPU+I/O',
  presentation: 'Exposición',
};

export const WorkspaceToolbar: React.FC<WorkspaceToolbarProps> = React.memo(
  ({
    panels,
    maximizedPanel,
    activePreset,
    customPresets,
    settings,
    ips,
    isFullscreen,
    waitingForInput,
    isConsoleHidden,
    onToggleVisible,
    onToggleMinimize,
    onShowAllPanels,
    onApplyPreset,
    onSaveCustomPreset,
    onRenameCustomPreset,
    onDuplicateCustomPreset,
    onDeleteCustomPreset,
    onResetLayout,
    onToggleLock,
    onUpdateSettings,
    onUpdateShortcuts,
    onToggleFullscreen,
    onRevealConsole,
  }) => {
    const [openPopover, setOpenPopover] = useState<'presets' | 'settings' | 'shortcuts' | null>(null);
    const [newPresetName, setNewPresetName] = useState('');
    const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
    const [editingPresetName, setEditingPresetName] = useState('');

    const togglePopover = (key: 'presets' | 'settings' | 'shortcuts') => {
      setOpenPopover(prev => (prev === key ? null : key));
    };

    const handleCreatePreset = (e: React.FormEvent) => {
      e.preventDefault();
      if (!newPresetName.trim()) return;
      onSaveCustomPreset(newPresetName.trim());
      setNewPresetName('');
    };

    const hiddenCount = ALL_PANEL_IDS.filter(id => !panels[id].visible).length;

    return (
      <div
        role="toolbar"
        aria-label="Administrador de paneles modulares y distribuciones"
        className="relative z-20 flex flex-wrap xl:flex-nowrap items-center justify-between gap-1.5 px-2 py-1 bg-slate-100/95 dark:bg-[#08101f] border-b border-slate-200 dark:border-cyan-500/20 shrink-0 text-[11.5px]"
      >
        {/* LEFT: Compact 8-Panel Modular Dock (matches reference bar!) */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar min-w-0">
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider shrink-0 flex items-center gap-1 pr-0.5">
            <LayoutGrid className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
            <span className="hidden 2xl:inline">Paneles</span>
          </span>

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
                  if (!st.visible) onToggleVisible(id);
                  else if (st.minimized) onToggleMinimize(id);
                  else onToggleVisible(id);
                }}
                aria-label={`${meta.shortLabel} (${statusLabel})`}
                aria-pressed={st.visible && !st.minimized}
                title={`${meta.title} — ${statusLabel}`}
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md font-semibold border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                  isWaitingConsole
                    ? 'bg-amber-500/20 border-amber-500 text-amber-700 dark:text-amber-300 animate-pulse'
                    : isMax
                      ? 'bg-cyan-600 text-white border-cyan-400 shadow-sm'
                      : !st.visible
                        ? 'bg-transparent border-dashed border-slate-300 dark:border-slate-700 text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                        : st.minimized
                          ? 'bg-amber-500/15 border-amber-500/45 text-amber-800 dark:text-amber-300 hover:bg-amber-500/25'
                          : 'bg-white dark:bg-[#0e1b30] border-cyan-500/35 text-slate-800 dark:text-cyan-100 hover:border-cyan-400'
                }`}
              >
                <span aria-hidden="true">
                  <PanelIcon panelId={id} className="w-3.5 h-3.5" />
                </span>
                <span>{COMPACT_DOCK_LABELS[id]}</span>
                {st.minimized && st.visible && (
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400" aria-hidden="true" />
                )}
              </button>
            );
          })}

          {hiddenCount > 0 && (
            <button
              type="button"
              onClick={onShowAllPanels}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-700 dark:text-cyan-300 font-bold shrink-0 whitespace-nowrap"
              title="Mostrar todos los paneles ocultos"
            >
              <span>+{hiddenCount}</span>
            </button>
          )}
        </div>

        {/* RIGHT: Alert (if waiting ASCII) + Presets + Custom + IPS + Compact Settings + Restore */}
        <div className="flex items-center gap-1 shrink-0 ml-auto flex-wrap">
          {waitingForInput && (
            <button
              type="button"
              onClick={onRevealConsole}
              role="status"
              aria-live="polite"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-500 text-amber-800 dark:text-amber-200 font-bold whitespace-nowrap"
              title="La CPU 8086 espera un carácter en la Consola ASCII"
            >
              <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Espera ASCII{isConsoleHidden ? ' (Abrir)' : ''}</span>
            </button>
          )}

          {/* Built-in Presets (compact labels with full names in tooltip) */}
          <div className="flex items-center bg-slate-200/70 dark:bg-[#0d182b] p-0.5 rounded-md border border-slate-300 dark:border-slate-700/80">
            {BUILT_IN_PRESET_ORDER.map(id => {
              const preset = BUILT_IN_PRESETS[id];
              const isActive = activePreset === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onApplyPreset(id)}
                  title={`${preset.name}: ${preset.description}`}
                  aria-label={`Distribución ${preset.name}`}
                  aria-pressed={isActive}
                  className={`px-1.5 py-0.5 rounded font-bold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                    isActive
                      ? 'bg-cyan-600 text-white shadow-sm'
                      : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {COMPACT_PRESET_LABELS[id] || preset.name}
                </button>
              );
            })}
          </div>

          {/* Custom Presets Popover */}
          <button
            type="button"
            onClick={() => togglePopover('presets')}
            aria-expanded={openPopover === 'presets'}
            aria-label="Distribuciones personalizadas"
            title="Guardar, renombrar, duplicar o cargar distribuciones personalizadas"
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md font-bold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
              openPopover === 'presets' || customPresets.some(p => p.id === activePreset)
                ? 'bg-indigo-600 text-white border-indigo-400'
                : 'bg-white dark:bg-[#0e1b30] border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-cyan-400'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
            {customPresets.length > 0 && <span className="text-[10px]">{customPresets.length}</span>}
          </button>

          {/* Compact Live IPS */}
          <div
            className="hidden 2xl:inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white dark:bg-[#0e1b30] border border-slate-300 dark:border-cyan-500/25 font-mono text-[11px] text-slate-700 dark:text-cyan-300"
            title="Instrucciones del Intel 8086 ejecutadas por segundo"
          >
            <Activity className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
            <span>{ips.toLocaleString('es-ES')} ins/s</span>
          </div>

          {/* Unified Workspace Settings Popover (Font Sizes, Animations, Eco, Lock) */}
          <button
            type="button"
            onClick={() => togglePopover('settings')}
            aria-expanded={openPopover === 'settings'}
            aria-label="Ajustes visuales, tipografía, modo Eco y bloqueo"
            title="Tipografía, animaciones, modo de bajo consumo (Eco) y bloqueo de distribución"
            className={`p-1 rounded-md border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
              openPopover === 'settings' || settings.lowPowerMode || settings.layoutLocked
                ? 'bg-cyan-600/20 border-cyan-500 text-cyan-700 dark:text-cyan-300'
                : 'bg-white dark:bg-[#0e1b30] border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-cyan-400'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          {/* Keyboard Shortcuts */}
          <button
            type="button"
            onClick={() => togglePopover('shortcuts')}
            aria-expanded={openPopover === 'shortcuts'}
            aria-label="Atajos de teclado"
            title="Atajos de teclado configurables"
            className={`p-1 rounded-md border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
              openPopover === 'shortcuts'
                ? 'bg-cyan-600 text-white border-cyan-400'
                : 'bg-white dark:bg-[#0e1b30] border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-cyan-400'
            }`}
          >
            <Keyboard className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          {/* Fullscreen */}
          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-pressed={isFullscreen}
            aria-label={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
            title={`Pantalla completa (${settings.shortcuts.fullscreen})`}
            className="p-1 rounded-md border bg-white dark:bg-[#0e1b30] border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-cyan-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            {isFullscreen ? (
              <Minimize className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Maximize className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>

          {/* Restore Layout */}
          <button
            type="button"
            onClick={onResetLayout}
            aria-label="Restablecer distribución original"
            title={`Restablecer distribución original (${settings.shortcuts.restoreLayout})`}
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border bg-white dark:bg-[#0e1b30] border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-cyan-400 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden xl:inline">Restablecer</span>
          </button>
        </div>

        {/* POPOVER: Custom Presets CRUD */}
        {openPopover === 'presets' && (
          <div
            role="dialog"
            aria-label="Distribuciones personalizadas"
            className="absolute right-2 top-full mt-1 w-80 max-w-[92vw] rounded-xl border border-slate-300 dark:border-cyan-500/35 bg-white dark:bg-[#0d182b] shadow-2xl p-3 z-40"
          >
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-[14px] font-bold text-slate-900 dark:text-slate-100">
                Distribuciones personalizadas
              </h3>
              <button
                type="button"
                onClick={() => setOpenPopover(null)}
                aria-label="Cerrar panel de distribuciones"
                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreatePreset} className="flex gap-1.5 mb-3">
              <input
                type="text"
                value={newPresetName}
                onChange={e => setNewPresetName(e.target.value)}
                placeholder="Nombre de nueva distribución..."
                maxLength={40}
                className="flex-1 px-2 py-1 rounded-md text-[12px] bg-slate-100 dark:bg-[#08101f] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-400"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-[12px]"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Guardar</span>
              </button>
            </form>

            {customPresets.length === 0 ? (
              <p className="text-[12px] text-slate-500 dark:text-slate-400 py-2 text-center">
                Aún no hay distribuciones guardadas. Ajusta los paneles y guarda tu configuración actual.
              </p>
            ) : (
              <ul className="space-y-1.5 max-h-56 overflow-auto">
                {customPresets.map(preset => (
                  <li
                    key={preset.id}
                    className={`flex items-center justify-between gap-1.5 p-1.5 rounded-lg border ${
                      activePreset === preset.id
                        ? 'border-cyan-500 bg-cyan-500/10'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#091221]'
                    }`}
                  >
                    {editingPresetId === preset.id ? (
                      <form
                        onSubmit={e => {
                          e.preventDefault();
                          if (editingPresetName.trim()) {
                            onRenameCustomPreset(preset.id, editingPresetName.trim());
                          }
                          setEditingPresetId(null);
                        }}
                        className="flex-1 flex gap-1"
                      >
                        <input
                          type="text"
                          value={editingPresetName}
                          onChange={e => setEditingPresetName(e.target.value)}
                          autoFocus
                          maxLength={40}
                          className="flex-1 px-1.5 py-0.5 text-[12px] rounded bg-white dark:bg-[#060c17] border border-cyan-500"
                        />
                        <button
                          type="submit"
                          className="px-2 py-0.5 rounded bg-cyan-600 text-white text-[11px] font-bold"
                        >
                          OK
                        </button>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          onApplyPreset(preset.id);
                          setOpenPopover(null);
                        }}
                        className="flex-1 text-left font-semibold text-[12px] text-slate-800 dark:text-slate-100 truncate hover:text-cyan-600 dark:hover:text-cyan-300"
                      >
                        {preset.name}
                      </button>
                    )}

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPresetId(preset.id);
                          setEditingPresetName(preset.name);
                        }}
                        aria-label={`Renombrar distribución ${preset.name}`}
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicateCustomPreset(preset.id)}
                        aria-label={`Duplicar distribución ${preset.name}`}
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCustomPreset(preset.id)}
                        aria-label={`Eliminar distribución ${preset.name}`}
                        className="p-1 rounded hover:bg-rose-500/15 text-rose-600 dark:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* POPOVER: Unified Settings (Typography, Animations, Eco Mode, Lock, IPS) */}
        {openPopover === 'settings' && (
          <div
            role="dialog"
            aria-label="Ajustes del espacio de trabajo"
            className="absolute right-2 top-full mt-1 w-72 max-w-[92vw] rounded-xl border border-slate-300 dark:border-cyan-500/35 bg-white dark:bg-[#0d182b] shadow-2xl p-3 z-40 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-bold text-slate-900 dark:text-slate-100">
                Ajustes de laboratorio
              </h3>
              <button
                type="button"
                onClick={() => setOpenPopover(null)}
                aria-label="Cerrar ajustes"
                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between px-2 py-1 rounded bg-slate-100 dark:bg-[#08101f] font-mono text-[12px]">
              <span className="text-slate-600 dark:text-slate-400">Rendimiento CPU</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                {ips.toLocaleString('es-ES')} ins/s
              </span>
            </div>

            <div>
              <div className="flex justify-between text-[12px] font-semibold mb-1">
                <span>Letra Editor ASM</span>
                <span className="font-mono text-cyan-600 dark:text-cyan-300">
                  {settings.editorFontSize} px
                </span>
              </div>
              <input
                type="range"
                min={12}
                max={20}
                step={1}
                value={settings.editorFontSize}
                onChange={e => onUpdateSettings({ editorFontSize: Number(e.target.value) })}
                aria-label="Tamaño de letra del editor ASM"
                className="w-full accent-cyan-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-[12px] font-semibold mb-1">
                <span>Letra Interfaz</span>
                <span className="font-mono text-cyan-600 dark:text-cyan-300">
                  {settings.uiFontSize} px
                </span>
              </div>
              <input
                type="range"
                min={12}
                max={16}
                step={1}
                value={settings.uiFontSize}
                onChange={e => onUpdateSettings({ uiFontSize: Number(e.target.value) })}
                aria-label="Tamaño de letra de la interfaz"
                className="w-full accent-cyan-500"
              />
            </div>

            <div className="space-y-1.5 pt-1 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => onUpdateSettings({ animationsEnabled: !settings.animationsEnabled })}
                aria-pressed={settings.animationsEnabled}
                className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800/60 text-[12px] font-semibold"
              >
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-cyan-500" aria-hidden="true" />
                  Animaciones
                </span>
                <span className={settings.animationsEnabled ? 'text-emerald-500 font-bold' : 'text-slate-400'}>
                  {settings.animationsEnabled ? 'Activas' : 'Pausadas'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onUpdateSettings({ lowPowerMode: !settings.lowPowerMode })}
                aria-pressed={settings.lowPowerMode}
                className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800/60 text-[12px] font-semibold"
              >
                <span className="flex items-center gap-1.5">
                  <BatteryCharging className="w-4 h-4 text-emerald-500" aria-hidden="true" />
                  Modo bajo consumo (Eco)
                </span>
                <span className={settings.lowPowerMode ? 'text-emerald-500 font-bold' : 'text-slate-400'}>
                  {settings.lowPowerMode ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={onToggleLock}
                aria-pressed={settings.layoutLocked}
                className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800/60 text-[12px] font-semibold"
              >
                <span className="flex items-center gap-1.5">
                  {settings.layoutLocked ? (
                    <Lock className="w-4 h-4 text-amber-500" aria-hidden="true" />
                  ) : (
                    <Unlock className="w-4 h-4 text-slate-400" aria-hidden="true" />
                  )}
                  Bloquear distribución
                </span>
                <span className={settings.layoutLocked ? 'text-amber-500 font-bold' : 'text-slate-400'}>
                  {settings.layoutLocked ? 'Bloqueada' : 'Libre'}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* POPOVER: Keyboard Shortcuts */}
        {openPopover === 'shortcuts' && (
          <div
            role="dialog"
            aria-label="Atajos de teclado"
            className="absolute right-2 top-full mt-1 w-80 max-w-[92vw] rounded-xl border border-slate-300 dark:border-cyan-500/35 bg-white dark:bg-[#0d182b] shadow-2xl p-3 z-40"
          >
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-[14px] font-bold text-slate-900 dark:text-slate-100">
                Atajos de teclado
              </h3>
              <button
                type="button"
                onClick={() => setOpenPopover(null)}
                aria-label="Cerrar atajos de teclado"
                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[12px] text-slate-500 dark:text-slate-400 mb-2">
              Usa <code className="font-mono">Alt+</code> para evitar conflictos con Monaco.{' '}
              <code className="font-mono">Esc</code> restaura paneles maximizados.
            </p>
            <div className="space-y-1.5">
              {(Object.keys(SHORTCUT_LABELS) as Array<keyof KeyboardShortcutsConfig>).map(key => (
                <label key={key} className="flex items-center justify-between gap-2 text-[12px]">
                  <span className="text-slate-700 dark:text-slate-300 font-medium">
                    {SHORTCUT_LABELS[key]}
                  </span>
                  <input
                    type="text"
                    value={settings.shortcuts[key]}
                    onChange={e => onUpdateShortcuts({ [key]: e.target.value })}
                    className="w-24 px-2 py-0.5 text-center font-mono font-bold rounded bg-slate-100 dark:bg-[#08101f] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-cyan-300"
                  />
                </label>
              ))}
            </div>
            <button
              type="button"
              onClick={() => onUpdateShortcuts({ ...DEFAULT_SHORTCUTS })}
              className="mt-2.5 w-full py-1 rounded-md border border-slate-300 dark:border-slate-700 text-[12px] font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Restaurar atajos por defecto
            </button>
          </div>
        )}
      </div>
    );
  }
);

WorkspaceToolbar.displayName = 'WorkspaceToolbar';
