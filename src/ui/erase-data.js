import { t } from '../services/i18n.js';

/**
 * "Erase all data" control for the menu's top-left corner: a red text
 * button that opens a confirmation dialog; confirming wipes every
 * `mazepedia:*` localStorage record (save, history, stats, volume,
 * language) and reloads.
 */

/**
 * @returns {HTMLElement} Button + (hidden) confirmation dialog.
 */
export function createEraseDataButton() {
  const wrap = document.createElement('div');
  wrap.className = 'erase-wrap';

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn btn-sm erase-btn';
  btn.textContent = t('eraseData');

  const overlay = document.createElement('div');
  overlay.className = 'dialog-overlay';
  overlay.hidden = true;

  const card = document.createElement('div');
  card.className = 'dialog-card';
  card.setAttribute('role', 'alertdialog');
  card.setAttribute('aria-modal', 'true');

  const title = document.createElement('h2');
  title.className = 'dialog-title';
  title.textContent = t('eraseTitle');

  const body = document.createElement('p');
  body.className = 'dialog-body';
  body.textContent = t('eraseBody');

  const actions = document.createElement('div');
  actions.className = 'dialog-actions';

  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'btn';
  cancel.textContent = t('cancel');
  cancel.addEventListener('click', close);

  const erase = document.createElement('button');
  erase.type = 'button';
  erase.className = 'btn btn-danger';
  erase.textContent = t('erase');
  erase.addEventListener('click', () => {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('mazepedia:')) localStorage.removeItem(key);
    }
    location.reload();
  });

  actions.append(cancel, erase);
  card.append(title, body, actions);
  overlay.append(card);

  // Clicking the dimmed area cancels, like the other overlays.
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) close();
  });

  function open() {
    overlay.hidden = false;
    cancel.focus();
    document.addEventListener('keydown', onKeydown);
  }

  function close() {
    overlay.hidden = true;
    document.removeEventListener('keydown', onKeydown);
  }

  function onKeydown(event) {
    if (event.key === 'Escape') close();
  }

  btn.addEventListener('click', open);

  wrap.append(btn, overlay);
  return wrap;
}
