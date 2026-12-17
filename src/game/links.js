/**
 * Wikipedia link parsing / validation.
 *
 * The game only follows links that lead to main-namespace articles.
 * Everything else — anchors, external sites, namespace pages like
 * Category:/Special:/File:/Talk:, template styles — is ignored.
 *
 * Article markup uses relative hrefs ("./Some_Page"), so parsing needs the
 * title of the page the link was clicked on as a resolution base.
 */

import { removeArticleChrome } from '../utils/chrome.js';

/** Base used to resolve relative hrefs found in article markup. */
const WIKI_BASE = 'https://en.wikipedia.org';

/**
 * Reserved namespace prefixes (lower-cased). A title whose first segment
 * matches one of these is not a main-namespace article. Kept as a modest
 * blocklist so titles with an interior colon ("Rock: A Documentary")
 * still count as articles.
 */
const NAMESPACE_PREFIXES = new Set([
  'special', 'media', 'help', 'talk', 'user', 'wikipedia', 'file',
  'template', 'category', 'portal', 'news', 'draft', 'school',
  'timedtext', 'gadget', 'module', 'appendix', 'collection', 'compose',
  'event', 'experience', 'learn', 'museum', 'organization', 'partner',
  'poll', 'review', 'service', 'ticket', 'translator', 'widget',
  'campaign', 'firm', 'geo', 'hash', 'law', 'book', 'source', 'guide',
  'course', 'info', 'topic', 'index', 'glossary', 'outline', 'summary',
  'list', 'job', 'compare', 'activity', 'study', 'wisdom', 'education',
]);

/**
 * Whether a title refers to a main-namespace article.
 * Titles with a reserved namespace prefix ("Category:Foo", "Special:Search")
 * are not articles.
 *
 * @param {string} title
 * @returns {boolean}
 */
export function isArticleTitle(title) {
  if (!title) return false;
  const colon = title.indexOf(':');
  if (colon > 0) {
    const prefix = title.slice(0, colon).toLowerCase();
    if (NAMESPACE_PREFIXES.has(prefix)) return false;
  }
  return true;
}

/** Wikipedia encodes spaces as underscores in URLs; canonical titles use spaces. */
function toCanonicalTitle(raw) {
  return decodeURIComponent(raw).replace(/_/g, ' ');
}

/**
 * Parse an href from article markup into a navigable article title.
 *
 * @param {string | null} href Raw href attribute of the clicked link.
 * @param {string} baseTitle Title of the page the link appears on
 *   (used to resolve relative hrefs like "./Some_Page").
 * @returns {string | null} Article title, or null if not navigable.
 */
export function parseArticleTitle(href, baseTitle = '') {
  if (!href) return null;

  let url;
  try {
    url = new URL(href, `${WIKI_BASE}/wiki/${encodeURIComponent(baseTitle)}`);
  } catch {
    return null;
  }

  // Only Wikipedia itself is navigable; external links are ignored.
  if (url.host !== new URL(WIKI_BASE).host) return null;

  let title = null;
  if (url.pathname.startsWith('/wiki/')) {
    title = toCanonicalTitle(url.pathname.slice('/wiki/'.length));
  } else if (url.pathname === '/w/index.php') {
    title = toCanonicalTitle(url.searchParams.get('title') ?? '');
  }

  return isArticleTitle(title) ? title : null;
}

/**
 * Scan rendered article HTML the way the game shows it: chrome stripped,
 * and every link counted is one the player can actually click (main
 * namespace, different page, not removed by the sanitizer).
 *
 * @param {string} html Parsoid article HTML.
 * @param {string} baseTitle Title of the page (resolves relative hrefs).
 * @returns {{ links: string[], textLength: number }} Unique clickable link
 *   titles (first-seen order) and the stripped prose length in chars.
 */
export function scanArticle(html, baseTitle) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const root = doc.querySelector('.mw-parser-output') ?? doc.body;

  // Same stripping the renderer applies: one source of truth, so every
  // counted link is one the player can see.
  removeArticleChrome(root);

  const seen = new Set();
  const links = [];
  for (const a of root.querySelectorAll('a[href]')) {
    const title = parseArticleTitle(a.getAttribute('href'), baseTitle);
    if (!title || title === baseTitle || seen.has(title)) continue;
    seen.add(title);
    links.push(title);
  }

  const text = (root.textContent ?? '').replace(/\s+/g, ' ').trim();
  return { links, textLength: text.length };
}
