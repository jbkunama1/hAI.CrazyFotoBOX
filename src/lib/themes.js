/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const THEMES = [
  {
    id: 'studio-dark',
    name: 'Studio Dark',
    description: 'Graphit & Kamerarot',
    mode: 'dark',
    themeColor: '#0c0c0e',
    swatches: ['#0c0c0e', '#17171b', '#e11d48'],
  },
  {
    id: 'daylight',
    name: 'Daylight',
    description: 'Helles Galerieweiß',
    mode: 'light',
    themeColor: '#f7f7f5',
    swatches: ['#f7f7f5', '#ffffff', '#2563eb'],
  },
  {
    id: 'analog-warm',
    name: 'Analog Warm',
    description: 'Warmes Fotopapier',
    mode: 'light',
    themeColor: '#f5f0e6',
    swatches: ['#f5f0e6', '#fcfaf5', '#c2410c'],
  },
  {
    id: 'midnight-film',
    name: 'Midnight Film',
    description: 'Tiefblau & Cyan',
    mode: 'dark',
    themeColor: '#0b1120',
    swatches: ['#0b1120', '#131d33', '#06b6d4'],
  },
  {
    id: 'matcha',
    name: 'Matcha Studio',
    description: 'Sanftes Salbeigrün',
    mode: 'light',
    themeColor: '#f2f5f2',
    swatches: ['#f2f5f2', '#ffffff', '#15803d'],
  },
];

export const DEFAULT_THEME_ID = 'studio-dark';
const STORAGE_KEY = 'fotobox-theme';

export function getSavedTheme() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && THEMES.some((t) => t.id === saved)) {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_THEME_ID;
}

export function applyTheme(themeId) {
  const theme = THEMES.find((t) => t.id === themeId) || THEMES[0];
  const root = document.documentElement;
  root.dataset.theme = theme.id;
  if (theme.mode === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', theme.themeColor);
  }

  try {
    localStorage.setItem(STORAGE_KEY, theme.id);
  } catch {
    // ignore storage errors
  }

  return theme.id;
}
