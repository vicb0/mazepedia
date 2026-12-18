/**
 * Wikipedia API client.
 *
 * Two endpoints are used:
 *  - the action API (w/api.php) with `origin=*` for CORS-enabled random page picks;
 *  - the REST HTML API (api/rest_v1/page/html/{title}) which returns
 *    Parsoid-rendered article HTML with `access-control-allow-origin: *`.
 *
 * All calls are read-only; the game has no backend.
 *
 * Requests go to the language edition set by `setWikiLang` (en/pt/es),
 * so articles, links and titles all come from one Wikipedia language.
 */

import { t } from './i18n.js';

let wikiLang = 'en';

/** Point every request at a language edition (e.g. 'pt'). */
export function setWikiLang(lang) {
  wikiLang = lang;
}

/** Origin of the current edition, e.g. for absolute map links. */
export function wikiHost() {
  return `https://${wikiLang}.wikipedia.org`;
}

const actionApi = () => `${wikiHost()}/w/api.php`;
const restApi = () => `${wikiHost()}/api/rest_v1`;

/**
 * Turn a non-ok fetch response into a user-facing error. 429 (Wikipedia's
 * rate limit) gets an explicit "try again later" explanation instead of
 * a bare status code; the error carries `kind` so callers can detect it
 * regardless of the message's language.
 */
function httpError(res, subject = 'Wikipedia') {
  if (res.status === 429) {
    const err = new Error(t('rateLimited'));
    err.kind = 'rate-limit';
    return err;
  }
  return new Error(t('apiStatus', { status: res.status, subject }));
}

/**
 * Fetch one random article title (main namespace only).
 * @returns {Promise<string>}
 */
export async function getRandomArticleTitle() {
  const url =
    `${actionApi()}?action=query&list=random&rnnamespace=0&rnlimit=1` +
    '&format=json&formatversion=2&origin=*';

  const res = await fetch(url);
  if (!res.ok) throw httpError(res);

  const data = await res.json();
  const title = data?.query?.random?.[0]?.title;
  if (!title) throw new Error(t('noRandomPage'));
  return title;
}

/**
 * Portal pages per start theme, per edition: editor-curated theme pools.
 * (Top-level theme *categories* are too shallow to sample from — en/es
 * hold almost no direct article members — portals do the curation.)
 */
export const THEME_PORTALS = {
  music: { en: 'Portal:Music', pt: 'Portal:Música', es: 'Portal:Música' },
  games: {
    en: 'Portal:Video games',
    pt: 'Portal:Jogos eletrônicos',
    es: 'Portal:Videojuegos',
  },
  science: { en: 'Portal:Science', pt: 'Portal:Ciência', es: 'Portal:Ciencia' },
  history: {
    en: 'Portal:History',
    pt: 'Portal:História',
    es: 'Portal:Historia',
  },
  soccer: {
    en: 'Portal:Association football',
    pt: 'Portal:Futebol',
    es: 'Portal:Fútbol',
  },
  cinema: { en: 'Portal:Film', pt: 'Portal:Cinema', es: 'Portal:Cine' },
  politics: {
    en: 'Portal:Politics',
    pt: 'Portal:Política',
    es: 'Portal:Política',
  },
  religion: {
    en: 'Portal:Religion',
    pt: 'Portal:Religião',
    es: 'Portal:Religión',
  },
};

/**
 * Curated link pool of the current edition's portal for a start theme.
 * @param {keyof typeof THEME_PORTALS} theme
 * @returns {Promise<string[]>} main-namespace link titles (page order).
 */
export async function getThemePortalTitles(theme) {
  const portal = THEME_PORTALS[theme]?.[wikiLang];
  if (!portal) return [];
  const url =
    `${actionApi()}?action=query&titles=${encodeURIComponent(portal)}` +
    '&prop=links&plnamespace=0&pllimit=500' +
    '&format=json&formatversion=2&origin=*';

  const res = await fetch(url);
  if (!res.ok) throw httpError(res);

  const data = await res.json();
  return data?.query?.pages?.[0]?.links?.map((l) => l.title) ?? [];
}

/**
 * Fetch page metadata (existence + wikitext length) for a list of titles,
 * in batches of 50, resolving redirects to canonical titles.
 *
 * @param {string[]} titles
 * @returns {Promise<{
 *   redirects: Map<string, string>,
 *   pages: Map<string, { length: number | null }>
 * }>} `redirects` maps an input title to its canonical target; `pages` is
 *   keyed by canonical title (`length` is null for missing pages).
 */
export async function getPageMeta(titles) {
  const redirects = new Map();
  const pages = new Map();

  for (let i = 0; i < titles.length; i += 50) {
    const chunk = titles.slice(i, i + 50);
    const url =
      `${actionApi()}?action=query&titles=${encodeURIComponent(chunk.join('|'))}` +
      '&prop=info&redirects=1&format=json&formatversion=2&origin=*';

    const res = await fetch(url);
    if (!res.ok) throw httpError(res);

    const data = await res.json();
    for (const r of data?.query?.redirects ?? []) redirects.set(r.from, r.to);
    for (const p of data?.query?.pages ?? []) {
      pages.set(p.title, { length: p.missing ? null : (p.length ?? null) });
    }
  }

  return { redirects, pages };
}

/**
 * Fetch the rendered HTML of an article.
 * `redirect=true` makes Wikipedia resolve redirects server-side,
 * so we always receive the canonical article.
 *
 * @param {string} title Article title.
 * @returns {Promise<string>} Article HTML (Parsoid format).
 */
export async function getArticleHtml(title) {
  const url = `${restApi()}/page/html/${encodeURIComponent(title)}?redirect=true`;

  const res = await fetch(url);
  if (res.status === 404) throw new Error(t('articleNotFound', { title }));
  if (!res.ok) throw httpError(res, 'Wikipedia');

  return res.text();
}

/**
 * Fetch a short plain-text summary of an article (REST summary API).
 * Used for previews (menu resume card).
 *
 * @param {string} title
 * @returns {Promise<{ extract?: string }>}
 */
export async function getSummary(title) {
  const url = `${restApi()}/page/summary/${encodeURIComponent(title)}`;

  const res = await fetch(url);
  if (!res.ok) throw httpError(res, 'Wikipedia');

  return res.json();
}

/**
 * Resolve a title to its canonical article, detecting redirects.
 *
 * @param {string} title Title as it appears in a link.
 * @returns {Promise<{ canonical: string | null, redirectedFrom: string | null }>}
 *   `canonical` is null when the page does not exist.
 */
export async function resolveTitle(title) {
  const url =
    `${actionApi()}?action=query&titles=${encodeURIComponent(title)}` +
    '&redirects=1&format=json&formatversion=2&origin=*';

  const res = await fetch(url);
  if (!res.ok) throw httpError(res);

  const data = await res.json();
  const page = data?.query?.pages?.[0];
  if (!page || page.missing) return { canonical: null, redirectedFrom: null };

  const redirect = data?.query?.redirects?.[0];
  return {
    canonical: page.title,
    redirectedFrom: redirect ? title : null,
  };
}
