import { logoSvgString } from './logo.js';
import { tList } from '../services/i18n.js';

/**
 * Full-screen loading indicator with rotating random text, shown while
 * a resumed game's article is fetched. Stays up for at least `minMs`
 * (fast fetches shouldn't flash by) and fades out on hide.
 *
 * @param {{ minMs?: number, fadeMs?: number }} [options]
 * @returns {{ overlay: HTMLElement, show: () => void, hide: (immediate?: boolean) => void }}
 */
export function createLoadingScreen({ minMs = 1500, fadeMs = 280 } = {}) {
  const overlay = document.createElement('div');
  overlay.className = 'loading-overlay';
  overlay.hidden = true;

  // Link-navigation loader: the spinning logo, centered in the column.
  // (The resume flight lands its own clone in the ring's slot instead.)
  const logo = document.createElement('div');
  logo.className = 'loading-logo is-static is-spinning';
  logo.innerHTML = logoSvgString();
  logo.hidden = true;

  const spinner = document.createElement('div');
  spinner.className = 'loading-spinner';

  const text = document.createElement('p');
  text.className = 'loading-text';

  overlay.append(logo, spinner, text);

  let shownAt = 0;
  let hideTimer = null;
  let textTimer = null;

  /**
   * @param {{ blur?: boolean, logo?: boolean }} [opts] `blur` keeps the
   *   overlay translucent with a backdrop blur, so the page being left
   *   stays slightly visible (link navigation). Default: opaque. `logo`
   *   shows the spinning logo in place of the ring; default follows
   *   `blur` (link navigation).
   */
  function show({ blur = false, logo: showLogo = blur } = {}) {
    overlay.classList.toggle('is-blur', blur);
    // The spinning logo replaces the ring on demand; the opaque resume
    // loader starts with the ring visible (a previous resume flight may
    // have hidden it for its landed clone).
    logo.hidden = !showLogo;
    spinner.style.display = showLogo ? 'none' : '';

    // Landed resume-flight clones survive hide() (and show() can be
    // called while the overlay is still up — early return below); drop
    // them on every show so the column never stacks a second spinning
    // logo. A clone still in flight keeps its transition: left alone.
    overlay
      .querySelectorAll('.loading-logo:not(.is-static)')
      .forEach((el) => {
        if (!el.style.transition) el.remove();
      });

    if (!overlay.hidden) return;

    clearTimeout(hideTimer);
    clearTimeout(textTimer);
    overlay.classList.remove('is-leaving');
    overlay.hidden = false;
    shownAt = Date.now();

    const next = () => {
      // Phrases are read per rotation: the language may have changed.
      const phrases = tList('loadingPhrases');
      text.textContent = phrases[Math.floor(Math.random() * phrases.length)];
      textTimer = setTimeout(next, 900);
    };
    next();
  }

  /**
   * Fade out — but only after the screen has been visible for `minMs`.
   * `hide(true)` skips the minimum (e.g. a new game taking over).
   */
  function hide(immediate = false) {
    clearTimeout(hideTimer);
    const rest = immediate
      ? 0
      : Math.max(0, shownAt + minMs - Date.now());

    hideTimer = setTimeout(() => {
      overlay.classList.add('is-leaving');
      hideTimer = setTimeout(() => {
        overlay.hidden = true;
        overlay.classList.remove('is-leaving', 'is-blur');
        clearTimeout(textTimer);
      }, fadeMs);
    }, rest);
  }

  return { overlay, show, hide };
}
