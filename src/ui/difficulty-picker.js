import { t } from '../services/i18n.js';
import { loadDifficulty, saveDifficulty } from '../services/storage.js';
import { playDifficulty } from '../services/audio.js';

/**
 * Difficulty selector: a three-option segmented control (Easy 2 steps,
 * Medium 3, Hard 4) sitting above the menu's start button. The choice is
 * persisted and read by the engine when a new game's goal walk runs.
 */

const OPTIONS = [
  ['easy', 'diffEasy'],
  ['medium', 'diffMedium'],
  ['hard', 'diffHard'],
];

/** @returns {HTMLElement} */
export function createDifficultyPicker() {
  const wrap = document.createElement('div');
  wrap.className = 'difficulty';

  const label = document.createElement('span');
  label.className = 'difficulty-label';
  label.textContent = t('difficulty');

  const row = document.createElement('div');
  row.className = 'difficulty-options';
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', t('difficulty'));

  const current = loadDifficulty();
  const buttons = new Map();
  for (const [value, key] of OPTIONS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'difficulty-btn';
    btn.textContent = t(key);
    btn.setAttribute('aria-pressed', String(value === current));
    btn.addEventListener('click', () => {
      playDifficulty(value);
      saveDifficulty(value);
      for (const [v, b] of buttons) {
        b.setAttribute('aria-pressed', String(v === value));
        b.classList.toggle('is-active', v === value);
      }
    });
    if (value === current) btn.classList.add('is-active');
    buttons.set(value, btn);
    row.append(btn);
  }

  wrap.append(label, row);
  return wrap;
}
