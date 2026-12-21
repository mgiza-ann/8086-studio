/**
 * 8086 Studio - SmartLift 8086
 * Hook: Loop-safe ResizeObserver Adaptive Density & Legible Scaling
 * Prioritizes reorganizing layout density ('compact' | 'normal' | 'spacious') before scaling,
 * and enforces readable typography minimums instead of relying solely on CSS zoom.
 */

import { useState, useEffect, useRef, RefObject } from 'react';
import { AdaptiveDensity } from '../types/workspace';

export interface AdaptiveScaleResult {
  width: number;
  height: number;
  density: AdaptiveDensity;
  effectiveScale: number;
}

export function computeAdaptiveDensity(width: number, height: number): AdaptiveDensity {
  if (width === 0 && height === 0) return 'normal';
  if (width < 340 || height < 230) return 'compact';
  if (width >= 560 && height >= 420) return 'spacious';
  return 'normal';
}

export function useAdaptiveScale(
  containerRef: RefObject<HTMLElement | null>,
  userScale: number = 1,
  enabled: boolean = true
): AdaptiveScaleResult {
  const [size, setSize] = useState<{ width: number; height: number }>({ width: 0, height: 0 });
  const rafRef = useRef<number | null>(null);
  const lastMeasuredRef = useRef<{ width: number; height: number }>({ width: 0, height: 0 });

  useEffect(() => {
    if (!enabled) return;
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver(entries => {
      const entry = entries[0];
      if (!entry) return;
      const nextW = Math.round(entry.contentRect.width);
      const nextH = Math.round(entry.contentRect.height);

      // Threshold guard (4px) prevents ResizeObserver feedback loops
      if (
        Math.abs(nextW - lastMeasuredRef.current.width) < 4 &&
        Math.abs(nextH - lastMeasuredRef.current.height) < 4
      ) {
        return;
      }

      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        lastMeasuredRef.current = { width: nextW, height: nextH };
        setSize({ width: nextW, height: nextH });
      });
    });

    observer.observe(el);
    return () => {
      observer.disconnect();
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [containerRef, enabled]);

  const density = computeAdaptiveDensity(size.width, size.height);
  const clampedUserScale = Math.max(0.85, Math.min(1.25, userScale));

  return {
    width: size.width,
    height: size.height,
    density,
    effectiveScale: clampedUserScale,
  };
}
