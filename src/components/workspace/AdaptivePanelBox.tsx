/**
 * 8086 Studio - SmartLift 8086
 * Component: AdaptivePanelBox — Container-query & ResizeObserver-driven responsive panel body
 * Prioritizes density reorganization before scaling and pauses CSS animations when hidden/disabled.
 */

import React, { useRef } from 'react';
import { useAdaptiveScale } from '../../hooks/useAdaptiveScale';
import { AdaptiveDensity } from '../../types/workspace';

interface AdaptivePanelBoxProps {
  scale: number;
  uiFontSize: number;
  animationsEnabled: boolean;
  lowPowerMode: boolean;
  isHiddenOrMinimized?: boolean;
  className?: string;
  children: React.ReactNode | ((info: { density: AdaptiveDensity; width: number; height: number }) => React.ReactNode);
}

export const AdaptivePanelBox: React.FC<AdaptivePanelBoxProps> = React.memo(
  ({
    scale,
    uiFontSize,
    animationsEnabled,
    lowPowerMode,
    isHiddenOrMinimized = false,
    className = '',
    children,
  }) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const { width, height, density, effectiveScale } = useAdaptiveScale(
      containerRef,
      scale,
      !isHiddenOrMinimized
    );

    const pauseAnimations = !animationsEnabled || lowPowerMode || isHiddenOrMinimized;
    // Enforce >= 12px legible baseline regardless of scale
    const computedFontPx = Math.max(12, Math.round(uiFontSize * effectiveScale * 10) / 10);

    return (
      <div
        ref={containerRef}
        data-density={density}
        data-animations-paused={pauseAnimations ? 'true' : 'false'}
        style={
          {
            containerType: 'inline-size',
            fontSize: `${computedFontPx}px`,
            '--panel-scale': String(effectiveScale),
          } as React.CSSProperties
        }
        className={`flex-1 min-h-0 min-w-0 overflow-hidden smartlift-adaptive-box ${className}`}
      >
        {typeof children === 'function' ? children({ density, width, height }) : children}
      </div>
    );
  }
);

AdaptivePanelBox.displayName = 'AdaptivePanelBox';
