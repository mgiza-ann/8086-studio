/**
 * 8086 Studio - SmartLift 8086
 * Hook: Configurable Keyboard Shortcuts & Escape Priority (Modals & Monaco widgets first, then Maximized Panel)
 */

import { useEffect } from 'react';
import { KeyboardShortcutsConfig } from '../types/workspace';

export interface ShortcutHandlers {
  shortcuts: KeyboardShortcutsConfig;
  isRunning: boolean;
  hasMaximizedPanel: boolean;
  onRun: () => void;
  onPause: () => void;
  onStep: () => void;
  onStepBack: () => void;
  onReset: () => void;
  onToggleFullscreen: () => void;
  onRestoreLayout: () => void;
  onExitMaximize: () => void;
}

export function normalizeShortcutString(e: KeyboardEvent): string {
  const parts: string[] = [];
  if (e.ctrlKey) parts.push('Ctrl');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');
  const key = e.key.length === 1 ? e.key.toUpperCase() : e.key;
  if (!['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) {
    parts.push(key);
  }
  return parts.join('+');
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable) {
    return true;
  }
  return Boolean(target.closest('.monaco-editor'));
}

function hasOpenModalOrMonacoOverlay(): boolean {
  if (typeof document === 'undefined') return false;
  // Respect any open dialog/modal first
  if (document.querySelector('[role="dialog"], [data-modal-open="true"]')) {
    return true;
  }
  // Respect Monaco find widget / suggest widget / hover popup
  if (
    document.querySelector(
      '.monaco-editor .find-widget.visible, .monaco-editor .suggest-widget.visible, .monaco-editor .monaco-hover'
    )
  ) {
    return true;
  }
  return false;
}

export function useKeyboardShortcuts({
  shortcuts,
  isRunning,
  hasMaximizedPanel,
  onRun,
  onPause,
  onStep,
  onStepBack,
  onReset,
  onToggleFullscreen,
  onRestoreLayout,
  onExitMaximize,
}: ShortcutHandlers) {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const onKeyDown = (e: KeyboardEvent) => {
      // Escape exits maximized panel ONLY if no modal or Monaco popup is active
      if (e.key === 'Escape') {
        if (hasMaximizedPanel && !hasOpenModalOrMonacoOverlay()) {
          e.preventDefault();
          onExitMaximize();
        }
        return;
      }

      // Skip shortcuts without Alt/Ctrl/F-keys when user is typing in an input or Monaco editor
      const combo = normalizeShortcutString(e);
      const isModifierCombo = e.altKey || e.ctrlKey || /^F\d+$/.test(e.key);
      if (isEditableElement(e.target) && !e.altKey) {
        return;
      }
      if (!isModifierCombo) return;

      const match = (binding: string) =>
        binding.trim().toLowerCase() === combo.toLowerCase();

      if (match(shortcuts.run)) {
        e.preventDefault();
        if (!isRunning) onRun();
      } else if (match(shortcuts.pause)) {
        e.preventDefault();
        if (isRunning) onPause();
      } else if (match(shortcuts.step)) {
        e.preventDefault();
        if (!isRunning) onStep();
      } else if (match(shortcuts.stepBack)) {
        e.preventDefault();
        if (!isRunning) onStepBack();
      } else if (match(shortcuts.reset)) {
        e.preventDefault();
        onReset();
      } else if (match(shortcuts.fullscreen)) {
        e.preventDefault();
        onToggleFullscreen();
      } else if (match(shortcuts.restoreLayout)) {
        e.preventDefault();
        onRestoreLayout();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    shortcuts,
    isRunning,
    hasMaximizedPanel,
    onRun,
    onPause,
    onStep,
    onStepBack,
    onReset,
    onToggleFullscreen,
    onRestoreLayout,
    onExitMaximize,
  ]);
}
