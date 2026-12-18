import { loadTheme, saveTheme } from '../services/storage.js';

/**
 * Theme state: the stored preference wins; with no preference the
 * system preference (prefers-color-scheme) decides, live. The effective
 * theme lands on <html> as data-theme, which overrides `color-scheme` —
 * and every light-dark() token in base.css follows it.
 */

const root = document.documentElement;
const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');

/** @returns {'light' | 'dark'} Stored preference, else the system's. */
export function effectiveTheme() {
  return loadTheme() ?? (darkQuery.matches ? 'dark' : 'light');
}

/** @returns {boolean} True while the effective theme is dark. */
export function effectiveDark() {
  return effectiveTheme() === 'dark';
}

/** Apply the effective theme to <html>. */
export function applyTheme() {
  root.dataset.theme = effectiveTheme();
}

const listeners = new Set();

/** Subscribe to theme changes (user toggle or live system change). */
export function onThemeChange(cb) {
  listeners.add(cb);
}

function notify() {
  applyTheme();
  for (const cb of listeners) cb();
}

/** Flip between light and dark, persisting the choice. */
export function toggleTheme() {
  saveTheme(effectiveTheme() === 'dark' ? 'light' : 'dark');
  notify();
}

// While no explicit preference is stored, follow live system changes.
darkQuery.addEventListener('change', () => {
  if (!loadTheme()) notify();
});

applyTheme();
