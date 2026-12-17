import { loadVolume, saveVolume } from '../services/storage.js';
import { playBell } from '../services/audio.js';
import { t } from '../services/i18n.js';

const SPEAKER_SVG =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
  'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M11 5 6 9H3v6h3l5 4z"/>' +
  '<path d="M15.5 8.5a5 5 0 0 1 0 7"/>' +
  '<path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>';

/**
 * Volume button + popover slider. The value is persisted; sounds are not
 * implemented yet, this only stores the preference.
 *
 * @returns {{ element: HTMLElement }}
 */
export function createVolumeControl() {
  const el = document.createElement('div');
  el.className = 'volume-control';

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn btn-icon';
  button.title = t('volume');
  button.setAttribute('aria-label', t('adjustVolume'));
  button.innerHTML = SPEAKER_SVG;

  const pop = document.createElement('div');
  pop.className = 'volume-pop';
  pop.hidden = true;

  const slider = document.createElement('input');
  slider.type = 'range';
  slider.min = '0';
  slider.max = '100';
  slider.step = '5';
  slider.value = String(loadVolume() ?? 70);
  slider.setAttribute('aria-label', t('volume'));

  const readout = document.createElement('span');
  readout.className = 'volume-readout';
  readout.textContent = `${slider.value}%`;

  slider.addEventListener('input', () => {
    readout.textContent = `${slider.value}%`;
    saveVolume(Number(slider.value));
  });

  // Preview the new level with a bell when the user settles on one
  // (drag release / keyboard step) — not on every input tick.
  slider.addEventListener('change', () => playBell());

  pop.append(slider, readout);

  function onKeydown(event) {
    if (event.key === 'Escape') {
      pop.hidden = true;
      document.removeEventListener('keydown', onKeydown);
    }
  }

  button.addEventListener('click', () => {
    pop.hidden = !pop.hidden;
    if (pop.hidden) document.removeEventListener('keydown', onKeydown);
    else document.addEventListener('keydown', onKeydown);
  });

  el.append(button, pop);
  return { element: el };
}
