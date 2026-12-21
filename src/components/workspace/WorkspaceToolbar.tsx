/**
 * 8086 Studio - SmartLift 8086
 * Component: WorkspaceToolbar — Presets, Custom Presets CRUD, Lock, Low-Power, Animations, Font Sizes,
 * Shortcuts Config, Live IPS, Fullscreen & Waiting-for-Console-Input Alert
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
  Type,
  Activity,
  Terminal,
  Plus,
  X,
} from 'lucide-react';
import {
  CustomLayoutPreset,
  KeyboardShortcutsConfig,
  PresetId,
  WorkspaceSettings,
} from '../../types/workspace';
import {
  BUILT_IN_PRESETS,
  BUILT_IN_PRESET_ORDER,
  DEFAULT_SHORTCUTS,
} from '../../config/workspacePresets';

interface WorkspaceToolbarProps {
  activePreset: PresetId;
  customPresets: CustomLayoutPreset[];
  settings: WorkspaceSettings;
  ips: number;
  isFullscreen: boolean;
  waitingForInput: boolean;
  isConsoleHidden: boolean;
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

export const WorkspaceToolbar: React.FC<WorkspaceToolbarProps> = React.memo(
  ({
    activePreset,
    customPresets,
    settings,
    ips,
    isFullscreen,
    waitingForInput,
    isConsoleHidden,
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
    const [openPopover, setOpenPopover] = useState<'presets' | 'typography' | 'shortcuts' | null>(null);
    const [newPresetName, setNewPresetName] = useState('');
    const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
    const [editingPresetName, setEditingPresetName] = useState('');

    const togglePopover = (key: 'presets' | 'typography' | 'shortcuts') => {
      setOpenPopover(prev => (prev === key ? null : key));
    };

    const handleCreatePreset = (e: React.FormEvent) => {
      e.preventDefault();
      if (!newPresetName.trim()) return;
      onSaveCustomPreset(newPresetName.trim());
      setNewPresetName('');
    };

    return (
      <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 px-2.5 py-1 bg-white dark:bg-[#08101f] border-b border-slate-200 dark:border-cyan-500/20 shrink-0 text-[12px]">
        {/* Left: Built-in Presets + Custom Presets Manager */}
        <div className="flex items-center gap-1 flex-wrap">
          <span className="text-[12px] font-bold text-slate-500 dark:text-slate-400 mr-0.5 hidden sm:inline">
            Vista:
          </span>
          {BUILT_IN_PRESET_ORDER.map(id => {
            const preset = BUILT_IN_PRESETS[id];
            const isActive = activePreset === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onApplyPreset(id)}
                title={preset.description}
                aria-pressed={isActive}
                className={`px-2 py-0.5 rounded-md font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                  isActive
                    ? 'bg-cyan-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-[#111f35] text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[#182b48]'
                }`}
              >
                {preset.name}
              </button>
            );
          })}

          {/* Custom Presets Popover Trigger */}
          <button
            type="button"
            onClick={() => togglePopover('presets')}
            aria-expanded={openPopover === 'presets'}
            aria-label="Administrar distribuciones personalizadas"
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-bold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
              openPopover === 'presets' || customPresets.some(p => p.id === activePreset)
                ? 'bg-indigo-600 text-white border-indigo-400'
                : 'bg-slate-100 dark:bg-[#111f35] border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-cyan-400'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Personalizada</span>
            {customPresets.length > 0 && (
              <span className="px-1 rounded bg-black/20 text-[11px]">{customPresets.length}</span>
            )}
          </button>
        </div>

        {/* Center/Right: Console Input Alert, Live IPS, Quick Controls */}
        <div className="flex items-center gap-1.5 flex-wrap ml-auto">
          {/* Visible alert whenever CPU waits for INT 21h/16h console input */}
          {waitingForInput && (
            <button
              type="button"
              onClick={onRevealConsole}
              role="status"
              aria-live="polite"
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-500 text-amber-800 dark:text-amber-200 font-bold text-[12px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              title="La CPU 8086 está esperando un carácter por teclado en la Consola ASCII"
            >
              <Terminal className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>CPU espera entrada ASCII{isConsoleHidden ? ' — Mostrar Consola' : ''}</span>
            </button>
          )}

          {/* Live IPS Meter */}
          <div
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-[#0f1b30] border border-slate-300 dark:border-cyan-500/25 font-mono text-[12px] text-slate-700 dark:text-cyan-300"
            title="Instrucciones del Intel 8086 ejecutadas por segundo"
          >
            <Activity className="w-4 h-4 text-emerald-500" aria-hidden="true" />
            <span>{ips.toLocaleString('es-ES')} ins/s</span>
          </div>

          {/* Font Size Controls */}
          <button
            type="button"
            onClick={() => togglePopover('typography')}
            aria-expanded={openPopover === 'typography'}
            aria-label="Tamaño de letra del editor y la interfaz"
            title="Ajustar tamaño de letra (Editor ASM e Interfaz)"
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[12px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
              openPopover === 'typography'
                ? 'bg-cyan-600 text-white border-cyan-400'
                : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Type className="w-4 h-4" aria-hidden="true" />
            <span className="hidden xl:inline">{settings.editorFontSize}px</span>
          </button>

          {/* Toggle Animations */}
          <button
            type="button"
            onClick={() => onUpdateSettings({ animationsEnabled: !settings.animationsEnabled })}
            aria-pressed={settings.animationsEnabled}
            aria-label={settings.animationsEnabled ? 'Desactivar animaciones' : 'Activar animaciones'}
            title={settings.animationsEnabled ? 'Animaciones activas (clic para desactivar)' : 'Animaciones desactivadas'}
            className={`p-1 rounded-md border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
              settings.animationsEnabled
                ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300'
                : 'border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400'
            }`}
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
          </button>

          {/* Low-power mode */}
          <button
            type="button"
            onClick={() => onUpdateSettings({ lowPowerMode: !settings.lowPowerMode })}
            aria-pressed={settings.lowPowerMode}
            aria-label={settings.lowPowerMode ? 'Desactivar modo de bajo consumo' : 'Activar modo de bajo consumo'}
            title={
              settings.lowPowerMode
                ? 'Modo de bajo consumo ACTIVO (menos redibujos y animaciones pausadas)'
                : 'Activar modo de bajo consumo'
            }
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[12px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
              settings.lowPowerMode
                ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <BatteryCharging className="w-4 h-4" aria-hidden="true" />
            <span className="hidden 2xl:inline">Eco</span>
          </button>

          {/* Lock layout */}
          <button
            type="button"
            onClick={onToggleLock}
            aria-pressed={settings.layoutLocked}
            aria-label={settings.layoutLocked ? 'Desbloquear distribución de paneles' : 'Bloquear distribución de paneles'}
            title={
              settings.layoutLocked
                ? 'Distribución bloqueada (clic para desbloquear arrastre y separadores)'
                : 'Bloquear distribución para evitar cambios accidentales'
            }
            className={`p-1 rounded-md border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
              settings.layoutLocked
                ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {settings.layoutLocked ? (
              <Lock className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Unlock className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          {/* Keyboard Shortcuts */}
          <button
            type="button"
            onClick={() => togglePopover('shortcuts')}
            aria-expanded={openPopover === 'shortcuts'}
            aria-label="Configurar atajos de teclado"
            title="Atajos de teclado configurables"
            className={`p-1 rounded-md border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
              openPopover === 'shortcuts'
                ? 'bg-cyan-600 text-white border-cyan-400'
                : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Keyboard className="w-4 h-4" aria-hidden="true" />
          </button>

          {/* Restore default layout */}
          <button
            type="button"
            onClick={onResetLayout}
            aria-label="Recuperar distribución original"
            title={`Recuperar distribución original (${settings.shortcuts.restoreLayout})`}
            className="p-1 rounded-md border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
          </button>

          {/* Fullscreen toggle */}
          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-pressed={isFullscreen}
            aria-label={isFullscreen ? 'Salir de pantalla completa' : 'Entrar en pantalla completa'}
            title={`${isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'} (${settings.shortcuts.fullscreen})`}
            className="p-1 rounded-md border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            {isFullscreen ? (
              <Minimize className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Maximize className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* POPOVER: Custom Presets CRUD */}
        {openPopover === 'presets' && (
          <div
            role="dialog"
            aria-label="Distribuciones personalizadas"
            className="absolute left-2 top-full mt-1 w-80 max-w-[92vw] rounded-xl border border-slate-300 dark:border-cyan-500/35 bg-white dark:bg-[#0d182b] shadow-2xl p-3 z-40"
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
                        title="Renombrar"
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicateCustomPreset(preset.id)}
                        aria-label={`Duplicar distribución ${preset.name}`}
                        title="Duplicar"
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCustomPreset(preset.id)}
                        aria-label={`Eliminar distribución ${preset.name}`}
                        title="Eliminar"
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

        {/* POPOVER: Typography Controls */}
        {openPopover === 'typography' && (
          <div
            role="dialog"
            aria-label="Configuración de tipografía"
            className="absolute right-2 top-full mt-1 w-72 max-w-[92vw] rounded-xl border border-slate-300 dark:border-cyan-500/35 bg-white dark:bg-[#0d182b] shadow-2xl p-3 z-40 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-bold text-slate-900 dark:text-slate-100">
                Tamaño de letra
              </h3>
              <button
                type="button"
                onClick={() => setOpenPopover(null)}
                aria-label="Cerrar panel de tipografía"
                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <div className="flex justify-between text-[12px] font-semibold mb-1">
                <span>Editor ASM (12–20 px)</span>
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
                <span>Interfaz general (12–16 px)</span>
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
                aria-label="Tamaño de letra general de la interfaz"
                className="w-full accent-cyan-500"
              />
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
              Usa combinaciones con <code className="font-mono">Alt+</code> para evitar conflictos con Monaco y el navegador. <code className="font-mono">Esc</code> restaura un panel maximizado.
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
