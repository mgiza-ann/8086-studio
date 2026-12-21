/**
 * 8086 Studio - SmartLift 8086
 * Component: Accessible ResizeSplitter (Pointer RAF drag, Arrow-key resize, Double-click reset)
 */

import React from 'react';
import { usePanelResize } from '../../hooks/usePanelResize';

interface ResizeSplitterProps {
  orientation: 'vertical' | 'horizontal';
  label: string;
  valueNow?: number;
  valueMin?: number;
  valueMax?: number;
  disabled?: boolean;
  onDragStart?: () => void;
  onDeltaPx: (deltaPx: number) => void;
  onDragEnd?: () => void;
  onKeyboardStep: (deltaPct: number) => void;
  onReset: () => void;
}

export const ResizeSplitter: React.FC<ResizeSplitterProps> = React.memo(
  ({
    orientation,
    label,
    valueNow = 50,
    valueMin = 10,
    valueMax = 80,
    disabled = false,
    onDragStart,
    onDeltaPx,
    onDragEnd,
    onKeyboardStep,
    onReset,
  }) => {
    const pointerHandlers = usePanelResize({
      orientation,
      disabled,
      onDragStart,
      onDeltaPx,
      onDragEnd,
    });

    const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (disabled) return;
      const step = e.shiftKey ? 5 : 2;
      if (orientation === 'vertical') {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          onKeyboardStep(-step);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          onKeyboardStep(step);
        }
      } else {
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          onKeyboardStep(-step);
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          onKeyboardStep(step);
        }
      }
      if (e.key === 'Home' || e.key === 'Enter') {
        e.preventDefault();
        onReset();
      }
    };

    const isVertical = orientation === 'vertical';

    return (
      <div
        role="separator"
        tabIndex={disabled ? -1 : 0}
        aria-label={label}
        aria-orientation={orientation}
        aria-valuenow={Math.round(valueNow)}
        aria-valuemin={valueMin}
        aria-valuemax={valueMax}
        aria-disabled={disabled}
        title={
          disabled
            ? 'Distribución bloqueada'
            : `${label} — Arrastra o usa flechas para ajustar; doble clic o Enter para restablecer`
        }
        onKeyDown={handleKeyDown}
        onDoubleClick={() => {
          if (!disabled) onReset();
        }}
        {...pointerHandlers}
        className={`group relative shrink-0 select-none flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
          isVertical ? 'w-2 cursor-col-resize my-0.5' : 'h-2 cursor-row-resize mx-0.5'
        } ${disabled ? 'opacity-35 cursor-not-allowed' : ''}`}
      >
        <div
          className={`rounded-full transition-colors ${
            isVertical ? 'w-1 h-10' : 'h-1 w-10'
          } bg-slate-300 dark:bg-slate-700/80 group-hover:bg-cyan-500 group-focus-visible:bg-cyan-400`}
        />
      </div>
    );
  }
);

ResizeSplitter.displayName = 'ResizeSplitter';
