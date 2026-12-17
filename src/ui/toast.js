/**
 * Transient info message pinned to the top of the screen, above every
 * other layer. Replaces itself on re-show and fades away on its own.
 */

let toastEl = null;
let hideTimer = null;
let fadeTimer = null;

/**
 * @param {string} text Message to show.
 * @param {number} [ms] How long it stays before fading (default 4s).
 */
export function showToast(text, ms = 4000) {
  clearTimeout(hideTimer);
  clearTimeout(fadeTimer);
  toastEl?.remove();

  const el = document.createElement('div');
  el.className = 'toast';
  el.setAttribute('role', 'status');
  el.textContent = text;
  document.body.append(el);
  toastEl = el;

  hideTimer = setTimeout(() => {
    el.classList.add('is-leaving');
    fadeTimer = setTimeout(() => el.remove(), 350);
  }, ms);
}
