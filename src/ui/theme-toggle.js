import { t } from '../services/i18n.js';
import { effectiveDark, toggleTheme, onThemeChange } from './theme.js';

/**
 * Light/dark toggle button. Shows the icon of the theme you would switch
 * TO (moon while light, sun while dark). Lives on every screen: the menu
 * and win pin it top-right, the game puts it in the HUD actions.
 */

const MOON_SVG =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
  'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';

const SUN_SVG =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
  'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<circle cx="12" cy="12" r="4"/>' +
  '<path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2' +
  'M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';

/** @returns {HTMLButtonElement} */
export function createThemeToggle() {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn btn-icon theme-toggle';

  const render = () => {
    const dark = effectiveDark();
    btn.innerHTML = dark ? SUN_SVG : MOON_SVG;
    btn.title = t('themeToggle');
    btn.setAttribute('aria-label', t('themeToggle'));
    btn.setAttribute('aria-pressed', String(dark));
  };

  btn.addEventListener('click', () => {
    toggleTheme();
    render();
  });
  // Live system theme changes also update the icon (no stored preference).
  onThemeChange(render);

  render();
  return btn;
}
