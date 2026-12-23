/**
 * HTML sanitization for untrusted article markup fetched from Wikipedia.
 *
 * The fetched Parsoid HTML is inserted into our own DOM, so we strip
 * everything that could execute or misbehave inside the game:
 *  - executable / embedding elements (script, iframe, form, ...);
 *  - inline event handlers (onclick=...);
 *  - javascript: URLs in href/src attributes.
 *
 * Content styling (Wikipedia's own CSS) is intentionally NOT carried over;
 * the game applies its own minimal article styles instead. That includes
 * inline `color` / `background*` declarations: templates bake Wikipedia's
 * light palette into them (e.g. bracket tables with `background:#eee` and
 * `color:inherit`), which turns unreadable on the dark theme. Layout and
 * border declarations are kept.
 */

/** Inline declarations that force Wikipedia's light palette onto us. */
const PALETTE_DECL = /(^|;)\s*(background-color|background|color)\s*:(?![^;]*url\()[^;]*/gi;

/** Strip palette declarations from an inline style attribute value. */
function stripPaletteDeclarations(style) {
  return style
    .replace(PALETTE_DECL, '')
    .replace(/(^|;)\s*;/g, '$1')
    .replace(/^;+|;+$/g, '')
    .trim();
}

/** Elements that must never be rendered from fetched markup. */
const BLOCKED_ELEMENTS =
  'script, link, meta, noscript, iframe, object, embed, base, form';

/** Attributes whose values are URLs and must be scheme-checked. */
const URL_ATTRIBUTES = ['href', 'src', 'srcset', 'action', 'formaction'];

/**
 * Parse raw HTML and return a sanitized <body> node belonging to the
 * parser document. Use `document.importNode(body, true)` to insert it
 * into the live document.
 *
 * @param {string} html Raw HTML markup.
 * @returns {HTMLBodyElement}
 */
export function sanitizeHtml(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');

  for (const node of doc.querySelectorAll(BLOCKED_ELEMENTS)) {
    node.remove();
  }

  // Keep TemplateStyles <style> blocks (their CSS is scoped under
  // .mw-parser-output, which the caller wraps the article in); drop any
  // other style element.
  for (const style of [...doc.querySelectorAll('style')]) {
    if (!style.getAttribute('data-mw-deduplicate')?.startsWith('TemplateStyles')) {
      style.remove();
    }
  }

  for (const el of doc.body.querySelectorAll('*')) {
    for (const attr of [...el.attributes]) {
      const name = attr.name.toLowerCase();

      if (name.startsWith('on')) {
        el.removeAttribute(attr.name);
        continue;
      }
      if (name === 'style') {
        // Infobox chrome (caption, headers, colour swatches) carries its
        // identity in inline palette declarations — e.g. the orange
        // caption and filled legend swatches. Keep those exactly as
        // Wikipedia defines them; the contrast pass in article-view.js
        // guards their text readability instead.
        if (
          el.classList?.contains('legend-color') ||
          el.classList?.contains('infobox-header')
        ) {
          continue;
        }
        const cleaned = stripPaletteDeclarations(attr.value);
        if (cleaned) el.setAttribute('style', cleaned);
        else el.removeAttribute('style');
        continue;
      }
      if (URL_ATTRIBUTES.includes(name) && /^\s*javascript:/i.test(attr.value)) {
        el.removeAttribute(attr.name);
      }
    }
  }

  return doc.body;
}
