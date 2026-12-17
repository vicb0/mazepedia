import { sanitizeHtml } from '../utils/sanitize.js';
import { removeArticleChrome } from '../utils/chrome.js';

/**
 * Turn raw Wikipedia article HTML into a renderable fragment:
 * sanitized, stripped of chrome, and scoped under `.mw-parser-output`
 * (the scoping contract TemplateStyles CSS requires).
 *
 * @param {string} html Raw Parsoid HTML.
 * @returns {HTMLElement} Scoped wrapper div, ready to be inserted.
 */
export function articleFragment(html) {
  const body = sanitizeHtml(html);
  removeArticleChrome(body);

  const scope = document.createElement('div');
  scope.className = 'mw-parser-output';
  scope.append(document.importNode(body, true));
  return scope;
}

/** Relative luminance of a computed `rgb()`/`rgba()` color string. */
function luminance(color) {
  const m = color.match(/[\d.]+/g);
  if (!m) return 1;
  const f = (c) => {
    c /= 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(Number(m[0])) + 0.7152 * f(Number(m[1])) + 0.0722 * f(Number(m[2]));
}

/** WCAG contrast ratio of two luminances (1-21). */
function contrastRatio(l1, l2) {
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Readability pass, run on an ATTACHED article root (computed styles need
 * layout). Two leaks are fixed:
 *  - a light background (bracket tables, standings boxes) with our light
 *    text on top — unreadable: move such cells onto the theme background;
 *  - dark text on a dark background (infobox palettes that set black text
 *    but rely on the skin for it): brighten the text to the theme's.
 * Light-bg cells with dark text stay as-is; readable pairs are untouched.
 *
 * @param {ParentNode} root Attached article root.
 */
export function applyThemeContrastPass(root) {
  // Effective background = nearest non-transparent ancestor's, memoised:
  // articles are thousands of elements and most share their table's bg.
  const bgCache = new Map();
  const effectiveBg = (el) => {
    let node = el;
    const chain = [];
    let bg = null;
    while (node) {
      if (bgCache.has(node)) {
        bg = bgCache.get(node);
        break;
      }
      const b = getComputedStyle(node).backgroundColor;
      chain.push(node);
      if (b && b !== 'transparent') {
        bg = b;
        break;
      }
      node = node.parentElement;
    }
    for (const n of chain) bgCache.set(n, bg);
    return bg;
  };

  for (const el of root.querySelectorAll('*')) {
    const cs = getComputedStyle(el);
    const ownBg = cs.backgroundColor;

    // Light-background leak: only elements that paint their own bright
    // background (table cells, standings boxes) get moved onto the card.
    if (ownBg && ownBg !== 'transparent' && luminance(ownBg) >= 0.55) {
      if (luminance(cs.color) < 0.55) continue; // light bg + dark text: readable
      el.style.setProperty('background-color', 'var(--card)');
      // A flip changes descendants' effective backgrounds: re-walk.
      bgCache.clear();
      // Same light-palette leak via shadows: standings captions frame
      // themselves with white inset bars — drop bright ones.
      const shadowColors = cs.boxShadow.match(/rgba?\([^)]*\)/g) ?? [];
      if (shadowColors.some((c) => luminance(c) >= 0.55)) {
        el.style.boxShadow = 'none';
      }
      // And via borders (bright outlines): normalize them to the theme's.
      const brightBorder = ['Top', 'Right', 'Bottom', 'Left'].some(
        (side) => luminance(cs[`border${side}Color`]) >= 0.55,
      );
      if (brightBorder) el.style.setProperty('border-color', 'var(--border)');
      continue;
    }

    // Dark background: brighten text only when it is genuinely hard to
    // read there (contrast < 3). A fixed luminance threshold would catch
    // the blue link accent (#6aa2ff ≈ 0.36) and repaint it grey.
    const bg = effectiveBg(el);
    if (!bg) continue; // nothing painted anywhere: page default
    if (
      luminance(bg) < 0.55 &&
      contrastRatio(luminance(bg), luminance(cs.color)) < 3
    ) {
      el.style.setProperty('color', 'var(--on-dark)');
    }
  }
}
