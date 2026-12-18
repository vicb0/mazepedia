import { t } from '../services/i18n.js';
import { loadStartTheme, saveStartTheme, START_THEMES } from '../services/storage.js';
import { playThemePick } from '../services/audio.js';

/**
 * Start-theme dropdown: picks which portal's curated links the start page
 * is drawn from. 'random' (default) keeps the plain random start; the
 * theme list grows over time (see START_THEMES / THEME_PORTALS). Option
 * labels follow the `theme<Name>` i18n key convention.
 */

/** @returns {HTMLElement} */
export function createStartThemeSelect() {
  const wrap = document.createElement('div');
  wrap.className = 'start-theme';

  const label = document.createElement('span');
  label.className = 'start-theme-label';
  label.textContent = t('theme');

  const field = document.createElement('div');
  field.className = 'start-theme-field';
  const select = document.createElement('select');
  select.className = 'start-theme-select';
  for (const theme of START_THEMES) {
    const option = document.createElement('option');
    option.value = theme;
    option.textContent = t(
      'theme' + theme[0].toUpperCase() + theme.slice(1),
    );
    select.append(option);
  }
  select.value = loadStartTheme();
  select.addEventListener('change', () => {
    playThemePick(select.value);
    saveStartTheme(select.value);
  });
  field.append(select);

  wrap.append(label, field);
  return wrap;
}
