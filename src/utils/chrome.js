/**
 * Removes Wikipedia "chrome" from article markup: maintenance banners,
 * stub boxes, metadata bars and the v/t/e navigation boxes / template
 * sidebars that Wikipedia puts at the article end. Both the link scanner
 * (game/links.js) and the renderer (ui/article-view.js) strip these the
 * same way, so every counted link is a link the player can see.
 */

export const CHROME_SELECTORS = [
  '[class*="ambox"]', // article maintenance banners (also matches mbox)
  '[class*="mbox"]',
  '[class*="stub"]', // stub templates: icon-only "links" readers can't see
  '.metadata', // metadata/plainlinks bars (stub rows, authority control)
];

/**
 * Navbox / sidebar containers are stripped only where they are chrome:
 * Wikipedia's navigation boxes and template sidebars sit at the article
 * end (or after the last content section). Content tables that borrow
 * navbox/sidebar class names mid-article — topic maps, index lists — are
 * information, not chrome (e.g. the Dimension lead sidebar) and must
 * survive.
 */
const NAVBOXISH = '[class*="navbox"], [class*="sidebar"]';

/** Top-most navbox/sidebar containers that are article-end chrome. */
function chromeNavboxes(root) {
  const sections = Array.from(root.children).filter(
    (c) => c.tagName === 'SECTION',
  );
  const lastContentIdx = sections.length - 2; // last two sections: chrome
  const out = [];
  for (const el of root.querySelectorAll(NAVBOXISH)) {
    if (el.parentElement?.closest(NAVBOXISH)) continue; // not top-most
    let node = el.parentElement;
    let section = null;
    while (node && node !== root) {
      if (node.parentElement === root && node.tagName === 'SECTION') {
        section = node;
        break;
      }
      node = node.parentElement;
    }
    if (!section || sections.indexOf(section) >= lastContentIdx) {
      out.push(el);
    }
  }
  return out;
}

/**
 * @param {ParentNode} root Sanitized article body.
 */
export function removeArticleChrome(root) {
  for (const selector of CHROME_SELECTORS) {
    for (const el of root.querySelectorAll(selector)) el.remove();
  }
  for (const el of chromeNavboxes(root)) el.remove();
}
