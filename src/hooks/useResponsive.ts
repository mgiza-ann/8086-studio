/**
 * 8086 Studio - Intel 8086 Simulator
 * Hook: Viewport Responsive Breakpoint & Height Detector (handles all laptop/desktop/projector/DPI sizes)
 */

import { useState, useEffect } from 'react';

export function useResponsive() {
  const [size, setSize] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1366,
    height: typeof window !== 'undefined' ? window.innerHeight : 768,
  }));

  useEffect(() => {
    const handleResize = () => {
      setSize({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const windowWidth = size.width;
  const windowHeight = size.height;
  const isMobile = windowWidth < 768;
  const isTablet = windowWidth >= 768 && windowWidth < 1024;
  const isDesktop = windowWidth >= 1024;
  // Extra-short viewport (e.g. 1280x600 at 150% DPI scaling or split-screen): allow clean vertical scroll
  const isShortViewport = windowHeight < 610;

  return { windowWidth, windowHeight, isMobile, isTablet, isDesktop, isShortViewport };
}
