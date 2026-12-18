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
 * Reference-style trailing sections: their links are citations and
 * signposts, not main-article hyperlinks, so the pair picker never walks
 * them and the substance bars don't count them. Headings for the editions
 * the game speaks (en/pt/es); citation lists are stripped structurally
 * wherever they sit. Mid-article content (prose, captions, infoboxes)
 * keeps its links, wherever it sits.
 */
const REFERENCE_HEADINGS = new Set([
  // en
  'references', 'notes', 'notes and references', 'citations',
  'see also', 'further reading', 'external links', 'bibliography',
  'sources', 'works cited',
  // pt
  'referências', 'notas', 'citações', 'ver também',
  'leituras complementares', 'leitura adicional', 'ligações externas',
  'bibliografia', 'fontes',
  // es
  'referencias', 'notas', 'citas', 'véase también',
  'lecturas adicionales', 'lectura adicional', 'enlaces externos',
  'bibliografía', 'fuentes',
]);

/** Citation containers, stripped wherever they sit (never prose). */
const CITATION_SELECTORS = ['ol.references', '.reflist'];

function normalizeHeading(text) {
  return (text ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Drop reference-style sections and citation lists from a parsed article
 * body so only main-body links remain eligible. Operates on the scanner's
 * throwaway document; the rendered article keeps showing everything.
 *
 * @param {Element} root `.mw-parser-output` (or body).
 */
export function stripReferenceChrome(root) {
  for (const selector of CITATION_SELECTORS) {
    for (const el of root.querySelectorAll(selector)) el.remove();
  }
  for (const heading of root.querySelectorAll('h2, h3')) {
    if (!REFERENCE_HEADINGS.has(normalizeHeading(heading.textContent))) continue;
    heading.closest('section')?.remove();
  }
}

/**
 * Scan rendered article HTML the way the game shows it: chrome stripped,
 * reference-style sections dropped, and every link counted is one the
 * player can actually click in the main body (main namespace, different
 * page, not removed by the sanitizer).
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
  // Plus reference-style sections: the picker's eligible links live in
  // the main body only.
  stripReferenceChrome(root);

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
