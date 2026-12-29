import { useEffect, useState } from 'react';

type Theme = 'light' | 'dark';
const KEY = 'vethha.theme';

function initialTheme(): Theme {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    /* storage unavailable: follow the device */
  }
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme;
}

/** Called before the first render so the page never flashes the wrong theme. */
export function applyInitialTheme() {
  apply(initialTheme());
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(initialTheme);
  useEffect(() => apply(theme), [theme]);
  return {
    theme,
    toggle: () => {
      const next = theme === 'dark' ? 'light' : 'dark';
      setTheme(next);
      try {
        localStorage.setItem(KEY, next);
      } catch {
        /* the choice just won't persist */
      }
    },
  };
}
