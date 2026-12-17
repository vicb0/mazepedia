/**
 * The Mazepedia logo: a puzzle-piece globe (a nod to the Wikipedia globe)
 * with a real maze carved across it and the signature missing piece on top.
 * Shared by the menu and the favicon.
 *
 * Path data is static; regenerate via scripts/gen-logo.mjs if tweaked.
 */

const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" role="img" aria-label="Mazepedia logo">
  <defs>
    <radialGradient id="mp-sphere" cx="38%" cy="32%" r="75%">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset="0.55" stop-color="#e9edf3"/>
      <stop offset="0.85" stop-color="#bfc9d6"/>
      <stop offset="1" stop-color="#93a1b5"/>
    </radialGradient>
    <clipPath id="mp-globe"><circle cx="64" cy="64" r="60"/></clipPath>
  </defs>
  <circle cx="64" cy="64" r="60" fill="url(#mp-sphere)"/>
  <g clip-path="url(#mp-globe)">
    <path d="M 4 4 H 16 M 4 4 V 16 M 16 4 H 28 M 28 4 H 40 M 40 4 H 52 M 40 4 V 16 M 52 4 H 64 M 64 4 H 76 M 76 4 H 88 M 76 4 V 16 M 88 4 H 100 M 100 4 H 112 M 112 4 H 124 M 112 4 V 16 M 124 4 V 16 M 4 16 H 16 M 4 16 V 28 M 16 16 H 28 M 28 16 V 28 M 52 16 H 64 M 52 16 V 28 M 64 16 V 28 M 76 16 H 88 M 88 16 V 28 M 100 16 V 28 M 124 16 V 28 M 4 28 V 40 M 16 28 H 28 M 16 28 V 40 M 28 28 H 40 M 40 28 H 52 M 64 28 H 76 M 76 28 V 40 M 88 28 V 40 M 100 28 H 112 M 100 28 V 40 M 124 28 V 40 M 4 40 V 52 M 28 40 H 40 M 40 40 V 52 M 52 40 H 64 M 64 40 H 76 M 76 40 V 52 M 100 40 V 52 M 112 40 H 124 M 112 40 V 52 M 124 40 V 52 M 4 52 H 16 M 4 52 V 64 M 16 52 H 28 M 28 52 H 40 M 40 52 V 64 M 52 52 H 64 M 64 52 V 64 M 76 52 H 88 M 76 52 V 64 M 88 52 H 100 M 100 52 V 64 M 112 52 V 64 M 124 52 V 64 M 4 64 V 76 M 16 64 H 28 M 28 64 V 76 M 40 64 V 76 M 52 64 H 64 M 52 64 V 76 M 76 64 V 76 M 88 64 V 76 M 112 64 V 76 M 124 64 V 76 M 4 76 H 16 M 4 76 V 88 M 28 76 V 88 M 40 76 H 52 M 64 76 V 88 M 76 76 V 88 M 88 76 H 100 M 88 76 V 88 M 100 76 H 112 M 124 76 V 88 M 4 88 V 100 M 16 88 H 28 M 16 88 V 100 M 40 88 H 52 M 40 88 V 100 M 52 88 H 64 M 64 88 H 76 M 88 88 V 100 M 100 88 H 112 M 100 88 V 100 M 124 88 V 100 M 4 100 V 112 M 16 100 H 28 M 28 100 H 40 M 28 100 V 112 M 52 100 H 64 M 52 100 V 112 M 64 100 H 76 M 76 100 H 88 M 88 100 H 100 M 112 100 V 112 M 124 100 V 112 M 4 112 V 124 M 4 124 H 16 M 16 112 V 124 M 16 124 H 28 M 28 124 H 40 M 40 112 H 52 M 40 124 H 52 M 52 124 H 64 M 64 112 H 76 M 64 112 V 124 M 64 124 H 76 M 76 112 H 88 M 76 124 H 88 M 88 112 H 100 M 88 124 H 100 M 100 112 H 112 M 100 124 H 112 M 124 112 V 124 M 112 124 H 124" fill="none" stroke="#1f2937" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <g fill="none" stroke="#ccd5e0" stroke-width="1.4">
      <path d="M 28 -6 L 28 5 a 6 6 0 0 1 0 12 L 28 39 a 6 6 0 0 0 0 12 L 28 73 a 6 6 0 0 1 0 12 L 28 107 a 6 6 0 0 0 0 12 L 28 134"/>
      <path d="M 62 -6 L 62 5 a 6 6 0 0 0 0 12 L 62 39 a 6 6 0 0 1 0 12 L 62 73 a 6 6 0 0 0 0 12 L 62 107 a 6 6 0 0 1 0 12 L 62 134"/>
      <path d="M 98 -6 L 98 5 a 6 6 0 0 1 0 12 L 98 39 a 6 6 0 0 1 0 12 L 98 73 a 6 6 0 0 0 0 12 L 98 107 a 6 6 0 0 0 0 12 L 98 134"/>
      <path d="M -6 28 L 5 28 a 6 6 0 0 1 12 0 L 39 28 a 6 6 0 0 1 12 0 L 73 28 a 6 6 0 0 0 12 0 L 107 28 a 6 6 0 0 1 12 0 L 134 28"/>
      <path d="M -6 62 L 5 62 a 6 6 0 0 0 12 0 L 39 62 a 6 6 0 0 1 12 0 L 73 62 a 6 6 0 0 0 12 0 L 107 62 a 6 6 0 0 0 12 0 L 134 62"/>
      <path d="M -6 98 L 5 98 a 6 6 0 0 1 12 0 L 39 98 a 6 6 0 0 0 12 0 L 73 98 a 6 6 0 0 1 12 0 L 107 98 a 6 6 0 0 0 12 0 L 134 98"/>
    </g>
    <path d="M 28 -6 L 28 5 a 6 6 0 0 1 0 12 L 28 28 L 39 28 a 6 6 0 0 1 12 0 L 62 28 L 62 17 a 6 6 0 0 1 0 -12 L 62 -6 Z" fill="#475569"/>
  </g>
  <circle cx="64" cy="64" r="59.2" fill="none" stroke="#7c8aa0" stroke-width="1.6"/>
</svg>`;

/** @returns {string} Raw SVG markup (ours, safe to inline). */
export function logoSvgString() {
  return LOGO_SVG;
}

/**
 * The menu hero lockup: the puzzle globe with the "MazepediA" wordmark
 * set beneath it, in the Wikipedia wordmark's Libertine lettering (big
 * initial like the W in WIKIPEDIA). One SVG, like Wikipedia's logo.
 *
 * @param {{ width?: number }} [options]
 * @returns {HTMLElement}
 */
export function createWordmark({ width = 300 } = {}) {
  const el = document.createElement('div');
  el.className = 'logo logo-wordmark';
  // Embed the globe svg (with its own coordinates) above the wordmark.
  const globe = LOGO_SVG.replace('<svg ', '<svg x="106" y="0" width="108" height="108" ');
  el.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 190" role="img" aria-label="Mazepedia">
  ${globe}
  <text x="160" y="172" text-anchor="middle" fill="currentColor" font-family="'Libertinus Serif', 'Linux Libertine', LinLibertine_R, Georgia, 'Times New Roman', serif"><tspan font-size="56">M</tspan><tspan font-size="44">azepediA</tspan></text>
</svg>`;
  const svg = el.firstElementChild;
  svg.setAttribute('width', String(width));
  return el;
}

/**
 * @param {{ size?: number }} [options]
 * @returns {HTMLElement}
 */
export function createLogo({ size = 88 } = {}) {
  const el = document.createElement('div');
  el.className = 'logo';
  el.innerHTML = LOGO_SVG;
  const svg = el.firstElementChild;
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  return el;
}
