import { logoSvgString } from './logo.js';

/**
 * FLIP-style flight: clone the logo at `from` (a viewport rect, e.g. the
 * menu hero's position), animate it to the point `to` while scaling to
 * `targetSize`, then leave it spinning in place.
 *
 * The element is appended to `parent` (the loading overlay), so it fades
 * and disappears together with the overlay.
 *
 * With `slot`, the landed logo takes over that element's place in the
 * overlay's flex column instead of staying at fixed viewport coordinates
 * — layout keeps it centered, so a window resize can't strand it.
 *
 * @param {{
 *   from: { x: number, y: number, w: number, h: number },
 *   to: { x: number, y: number },
 *   targetSize?: number,
 *   duration?: number,
 *   parent: HTMLElement,
 *   slot?: HTMLElement,
 * }} options
 * @returns {Promise<HTMLElement>} Resolves with the landed element.
 */
export function flyLogo({ from, to, targetSize = 54, duration = 650, parent, slot }) {
  return new Promise((resolve) => {
    // Screens are cached instances: never let a previous flight's logo
    // linger (it would stack on the new one and duplicate SVG ids).
    // The loader's own static logo is not a flight leftover: keep it.
    document
      .querySelectorAll('.loading-logo:not(.is-static)')
      .forEach((el) => el.remove());

    const el = document.createElement('div');
    el.className = 'loading-logo';
    el.innerHTML = logoSvgString();

    // Final geometry: centered on `to`.
    el.style.width = el.style.height = `${targetSize}px`;
    el.style.left = `${to.x - targetSize / 2}px`;
    el.style.top = `${to.y - targetSize / 2}px`;
    parent.append(el);

    // Initial (inverse) transform: visually back at `from`.
    const dx = from.x + from.w / 2 - to.x;
    const dy = from.y + from.h / 2 - to.y;
    const s = from.w / targetSize;
    el.style.transform = `translate(${dx}px, ${dy}px) scale(${s})`;
    el.getBoundingClientRect(); // force layout so the transition runs

    el.style.transition = `transform ${duration}ms cubic-bezier(0.3, 0.7, 0.3, 1)`;
    el.style.transform = 'translate(0, 0) scale(1)';

    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      el.style.transition = '';
      el.style.transform = '';
      if (slot) {
        // Land in the overlay's flex flow: layout centers it, so a
        // resize afterwards can't leave it at stale fixed coordinates.
        // The slot itself is hidden (not removed) for the next flight.
        el.style.position = 'static';
        el.style.left = el.style.top = '';
        // In a block flow (the slot panel) a fixed-width box hugs the
        // left edge — text-align only centers inline content, so give
        // it auto side margins to sit in the middle.
        el.style.marginInline = 'auto';
        slot.style.display = 'none';
        slot.before(el);
      }
      el.classList.add('is-spinning');
      resolve(el);
    };
    el.addEventListener('transitionend', finish, { once: true });
    setTimeout(finish, duration + 150); // safety net (reduced motion, etc.)
  });
}
