import { sanitizeHtml } from '../utils/sanitize.js';
import { removeArticleChrome } from '../utils/chrome.js';
import { onThemeChange } from './theme.js';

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

  // Wide tables (standings, brackets, vcard infoboxes), multi-image
  // galleries and div-based infoboxes (pt-wiki) overflow phone screens:
  // give each its own horizontal scroll box. The float-right placement
  // of infoboxes on wide screens moves to the wrapper via the :has rule
  // in base.css (a wrapper div would break the float context).
  for (const table of body.querySelectorAll('table, .multiimageinner, div.infobox')) {
    const wrap = document.createElement('div');
    wrap.className = 'table-scroll';
    table.replaceWith(wrap);
    wrap.append(table);
  }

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
 * True when a computed background paints nothing. getComputedStyle
 * spells transparency `rgba(0, 0, 0, 0)`, never the literal `transparent`
 * — checking only the string stops the ancestor walk at the first
 * see-through element and judges text against black.
 */
function isTransparentBg(color) {
  return !color || color === 'transparent' || /^rgba\(0, 0, 0, 0\)$/.test(color);
}

/**
 * Inline overrides the readability pass has set, per root — so a re-run
 * (theme flip) can clear stale decisions before judging again. A root's
 * overrides never outlive the root itself: WeakMap.
 */
const passOverrides = new WeakMap();

/** Roots that re-run the pass on theme changes (toggled or system). */
const watchedRoots = new Set();
let watching = false;

/**
 * Readability pass, run on an ATTACHED article root (computed styles need
 * layout). Two leaks are fixed:
 *  - a light background (bracket tables, standings boxes) with our light
 *    text on top — unreadable: move such cells onto the theme background;
 *  - dark text on a dark background (infobox palettes that set black text
 *    but rely on the skin for it): brighten the text to the theme's.
 * Light-bg cells with dark text stay as-is; readable pairs are untouched.
 *
 * Re-runnable: clears its own inline overrides first, and re-runs itself
 * on every theme change while the root is connected — Wikipedia's
 * class-based palettes don't follow our theme, so the same markup needs
 * different fixes per theme.
 *
 * @param {ParentNode} root Attached article root.
 */
export function applyThemeContrastPass(root) {
  // Drop overrides from a previous run; record this run's as we go.
  const prev = passOverrides.get(root);
  if (prev) for (const [el, prop] of prev) el.style.removeProperty(prop);
  const overrides = [];
  passOverrides.set(root, overrides);
  const set = (el, prop, value) => {
    el.style.setProperty(prop, value);
    overrides.push([el, prop]);
  };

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
      if (!isTransparentBg(b)) {
        bg = b;
        break;
      }
      node = node.parentElement;
    }
    for (const n of chain) bgCache.set(n, bg);
    return bg;
  };

  for (const el of root.querySelectorAll('*')) {
    // Infobox chrome keeps Wikipedia's inline palette (sanitize.js
    // preserves it): never repaint a legend swatch / caption, and never
    // flip an infobox header's background — only make sure its text
    // contrasts with whatever background it carries.
    if (el.classList?.contains('legend-color')) continue;
    if (el.classList?.contains('infobox-header')) {
      const bg = effectiveBg(el);
      if (bg) {
        // Dark text on a light header (#b0c4de sits at luminance ~0.55,
        // so decide by contrast, not a threshold); light text otherwise.
        set(
          el,
          'color',
          contrastRatio(luminance(bg), 0.014) >= 3
            ? '#202122'
            : 'var(--on-dark)',
        );
      }
      continue;
    }
    const cs = getComputedStyle(el);
    const ownBg = cs.backgroundColor;

    // Light-background leak: only elements that paint their own bright
    // background (table cells, standings boxes) get moved onto the card.
    if (!isTransparentBg(ownBg) && luminance(ownBg) >= 0.55) {
      if (luminance(cs.color) < 0.55) continue; // light bg + dark text: readable
      set(el, 'background-color', 'var(--card)');
      // A flip changes descendants' effective backgrounds: re-walk.
      bgCache.clear();
      // Same light-palette leak via shadows: standings captions frame
      // themselves with white inset bars — drop bright ones.
      const shadowColors = cs.boxShadow.match(/rgba?\([^)]*\)/g) ?? [];
      if (shadowColors.some((c) => luminance(c) >= 0.55)) {
        set(el, 'box-shadow', 'none');
      }
      // And via borders (bright outlines): normalize them to the theme's.
      const brightBorder = ['Top', 'Right', 'Bottom', 'Left'].some(
        (side) => luminance(cs[`border${side}Color`]) >= 0.55,
      );
      if (brightBorder) set(el, 'border-color', 'var(--border)');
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
      set(el, 'color', 'var(--on-dark)');
    }
  }

  // Subscribe once: re-judge every watched root whenever the theme flips.
  if (!watchedRoots.has(root)) {
    watchedRoots.add(root);
    if (!watching) {
      watching = true;
      onThemeChange(() => {
        for (const r of watchedRoots) {
          if (r.isConnected) applyThemeContrastPass(r);
        }
      });
    }
  }
}
