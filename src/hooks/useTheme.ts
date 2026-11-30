/**
 * 8086 Studio - Intel 8086 Simulator
 * Hook: Dark / Light Mode state management
 */

import { useState, useEffect } from 'react';
import { LocalStorageDAO } from '../dao/LocalStorageDAO';

export function useTheme() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const prefs = LocalStorageDAO.getPreferences();
    return prefs.theme || 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      root.classList.remove('light');
    } else {
      root.classList.remove('dark');
      root.classList.add('light');
    }
    LocalStorageDAO.savePreferences({ theme });
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => (prev === 'dark' ? 'light' : 'dark'));
  };

  return { theme, toggleTheme, setTheme };
}
