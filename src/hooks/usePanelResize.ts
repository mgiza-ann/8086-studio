/**
 * 8086 Studio - SmartLift 8086
 * Hook: Pointer-Capture + requestAnimationFrame Panel Resizing with Clean Teardown
 */

import { useRef, useEffect, useCallback } from 'react';

export interface ResizeSessionOptions {
  orientation: 'horizontal' | 'vertical';
  disabled?: boolean;
  onDragStart?: () => void;
  onDeltaPx: (deltaPx: number) => void;
  onDragEnd?: () => void;
}

export function usePanelResize({
  orientation,
  disabled = false,
  onDragStart,
  onDeltaPx,
  onDragEnd,
}: ResizeSessionOptions) {
  const draggingRef = useRef(false);
  const startCoordRef = useRef(0);
  const pendingDeltaRef = useRef(0);
  const rafIdRef = useRef<number | null>(null);
  const activeElementRef = useRef<HTMLElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const prevCursorRef = useRef<string>('');
  const prevUserSelectRef = useRef<string>('');

  const onDeltaRef = useRef(onDeltaPx);
  const onStartRef = useRef(onDragStart);
  const onEndRef = useRef(onDragEnd);

  useEffect(() => {
    onDeltaRef.current = onDeltaPx;
    onStartRef.current = onDragStart;
    onEndRef.current = onDragEnd;
  }, [onDeltaPx, onDragStart, onDragEnd]);

  const cleanupGlobal = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    if (typeof document !== 'undefined') {
      document.body.style.cursor = prevCursorRef.current;
      document.body.style.userSelect = prevUserSelectRef.current;
    }
    if (activeElementRef.current && activePointerIdRef.current !== null) {
      try {
        if (activeElementRef.current.hasPointerCapture(activePointerIdRef.current)) {
          activeElementRef.current.releasePointerCapture(activePointerIdRef.current);
        }
      } catch {
        // Ignore if element already unmounted
      }
    }
    activeElementRef.current = null;
    activePointerIdRef.current = null;
    draggingRef.current = false;
    pendingDeltaRef.current = 0;
  }, []);

  useEffect(() => {
    return () => {
      cleanupGlobal();
    };
  }, [cleanupGlobal]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (disabled || e.button !== 0) return;
      e.preventDefault();
      draggingRef.current = true;
      startCoordRef.current = orientation === 'vertical' ? e.clientX : e.clientY;
      pendingDeltaRef.current = 0;

      const el = e.currentTarget;
      activeElementRef.current = el;
      activePointerIdRef.current = e.pointerId;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // Fallback when pointer capture unavailable
      }

      if (typeof document !== 'undefined') {
        prevCursorRef.current = document.body.style.cursor;
        prevUserSelectRef.current = document.body.style.userSelect;
        document.body.style.cursor = orientation === 'vertical' ? 'col-resize' : 'row-resize';
        document.body.style.userSelect = 'none';
      }

      onStartRef.current?.();
    },
    [disabled, orientation]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (!draggingRef.current) return;
      const current = orientation === 'vertical' ? e.clientX : e.clientY;
      const delta = current - startCoordRef.current;
      startCoordRef.current = current;
      pendingDeltaRef.current += delta;

      if (rafIdRef.current === null) {
        rafIdRef.current = requestAnimationFrame(() => {
          rafIdRef.current = null;
          const totalDelta = pendingDeltaRef.current;
          pendingDeltaRef.current = 0;
          if (totalDelta !== 0) {
            onDeltaRef.current(totalDelta);
          }
        });
      }
    },
    [orientation]
  );

  const handlePointerUpOrCancel = useCallback(() => {
    if (!draggingRef.current) return;
    const leftover = pendingDeltaRef.current;
    cleanupGlobal();
    if (leftover !== 0) {
      onDeltaRef.current(leftover);
    }
    onEndRef.current?.();
  }, [cleanupGlobal]);

  return {
    onPointerDown: handlePointerDown,
    onPointerMove: handlePointerMove,
    onPointerUp: handlePointerUpOrCancel,
    onPointerCancel: handlePointerUpOrCancel,
  };
}
