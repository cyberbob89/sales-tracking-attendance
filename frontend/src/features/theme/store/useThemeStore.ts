import { create } from 'zustand';
import { THEMES, ThemeDefinition } from '../themeConfig';

interface ThemeState {
  currentThemeId: string;
  isOsDefault: boolean;
  currentTheme: ThemeDefinition;
  setTheme: (themeId: string) => void;
  setOsDefault: () => void;
  initTheme: () => void;
}

const STORAGE_KEY = 'sales_app_theme';
const OS_DEFAULT_KEY = 'sales_app_theme_os_default';

function applyThemeVariables(theme: ThemeDefinition) {
  const root = document.documentElement;
  root.setAttribute('data-theme', theme.id);

  // Apply CSS custom properties
  root.style.setProperty('--theme-bg', theme.colors.bg);
  root.style.setProperty('--theme-surface', theme.colors.surface);
  root.style.setProperty('--theme-text', theme.colors.text);
  root.style.setProperty('--theme-text-muted', theme.colors.textMuted);
  root.style.setProperty('--theme-border', theme.colors.border);
  root.style.setProperty('--theme-primary', theme.colors.primary);
  root.style.setProperty('--theme-secondary', theme.colors.secondary);
  root.style.setProperty('--theme-accent', theme.colors.accent);
  root.style.setProperty('--theme-neutral', theme.colors.neutral);

  if (theme.type === 'dark') {
    root.classList.add('dark');
    root.classList.remove('light');
  } else {
    root.classList.add('light');
    root.classList.remove('dark');
  }
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  currentThemeId: localStorage.getItem(STORAGE_KEY) || 'dark',
  isOsDefault: localStorage.getItem(OS_DEFAULT_KEY) === 'true',
  currentTheme: THEMES.find(t => t.id === (localStorage.getItem(STORAGE_KEY) || 'dark')) || THEMES[1],

  setTheme: (themeId: string) => {
    const found = THEMES.find(t => t.id === themeId) || THEMES[1];
    localStorage.setItem(STORAGE_KEY, found.id);
    localStorage.setItem(OS_DEFAULT_KEY, 'false');

    applyThemeVariables(found);

    set({
      currentThemeId: found.id,
      isOsDefault: false,
      currentTheme: found,
    });
  },

  setOsDefault: () => {
    localStorage.setItem(OS_DEFAULT_KEY, 'true');
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const targetThemeId = prefersDark ? 'dark' : 'light';
    const found = THEMES.find(t => t.id === targetThemeId) || THEMES[0];

    localStorage.setItem(STORAGE_KEY, found.id);
    applyThemeVariables(found);

    set({
      currentThemeId: found.id,
      isOsDefault: true,
      currentTheme: found,
    });
  },

  initTheme: () => {
    const isOs = localStorage.getItem(OS_DEFAULT_KEY) === 'true';
    if (isOs) {
      get().setOsDefault();

      // Listen to OS preference changes
      if (window.matchMedia) {
        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
          if (get().isOsDefault) {
            get().setOsDefault();
          }
        });
      }
    } else {
      const savedThemeId = localStorage.getItem(STORAGE_KEY) || 'dark';
      const found = THEMES.find(t => t.id === savedThemeId) || THEMES[1];
      applyThemeVariables(found);
      set({
        currentThemeId: found.id,
        isOsDefault: false,
        currentTheme: found,
      });
    }
  },
}));

