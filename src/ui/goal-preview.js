import { articleFragment, applyThemeContrastPass } from './article-view.js';
import { logoSvgString } from './logo.js';
import { t } from '../services/i18n.js';

/**
 * Modal preview of an article (used for the goal page).
 *
 * Read-only: links inside the preview are inert, so it can never
 * interfere with the running game.
 *
 * @param {{ fetchArticle: (title: string) => Promise<string> }} options
 */
export function createGoalPreview({ fetchArticle }) {
  const overlay = document.createElement('div');
  overlay.className = 'preview-overlay';
  overlay.hidden = true;

  const panel = document.createElement('div');
  panel.className = 'preview-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');

  const header = document.createElement('header');
  header.className = 'preview-header';

  const titleEl = document.createElement('h2');

  const closeButton = document.createElement('button');
  closeButton.className = 'btn btn-sm';
  closeButton.textContent = t('close');
  closeButton.addEventListener('click', close);

  header.append(titleEl, closeButton);

  const body = document.createElement('div');
  body.className = 'article preview-body';

  panel.append(header, body);
  overlay.append(panel);

  // Clicking the dimmed area (outside the panel) closes the preview.
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) close();
  });

  /** Last opened title, to discard stale fetch results. */
  let openId = 0;

  /** True while the background page scroll is locked by this preview. */
  let scrollLocked = false;

  // Lock the page behind the modal so wheel/touch gestures over the
  // header or dimmed area can't scroll it (the body's own scroll is
  // kept by overscroll-behavior: contain in base.css).
  function lockBackground() {
    if (scrollLocked) return;
    scrollLocked = true;
    document.documentElement.style.overflow = 'hidden';
  }

  function unlockBackground() {
    if (!scrollLocked) return;
    scrollLocked = false;
    document.documentElement.style.overflow = '';
  }

  /** @param {string} title */
  async function open(title) {
    const id = ++openId;
    titleEl.textContent = title;
    overlay.hidden = false;
    lockBackground();
    document.addEventListener('keydown', onKeydown);
    closeButton.focus();

    const status = document.createElement('div');
    status.className = 'preview-loading';
    const logo = document.createElement('div');
    logo.className = 'loading-logo is-static is-spinning';
    logo.innerHTML = logoSvgString();
    const label = document.createElement('p');
    label.className = 'preview-status';
    label.textContent = t('loading');
    status.append(logo, label);
    body.replaceChildren(status);

    try {
      const html = await fetchArticle(title);
      if (id !== openId) return;
      body.replaceChildren(articleFragment(html));
      applyThemeContrastPass(body); // after attach: computed styles
    } catch (err) {
      if (id !== openId) return;
      body.replaceChildren();
      const error = document.createElement('p');
      error.className = 'preview-status preview-status-error';
      error.textContent = t('previewError', { msg: err.message });
      body.append(error);
    }
  }

  function close() {
    openId++; // invalidate any in-flight fetch
    overlay.hidden = true;
    unlockBackground();
    document.removeEventListener('keydown', onKeydown);
  }

  function onKeydown(event) {
    if (event.key === 'Escape') close();
  }

  return { overlay, open, close };
}
