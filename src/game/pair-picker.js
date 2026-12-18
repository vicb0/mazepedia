import {
  getRandomArticleTitle,
  getArticleHtml,
  getPageMeta,
} from '../services/wikipedia.js';
import { scanArticle } from './links.js';
import { t } from '../services/i18n.js';

/**
 * Balanced start/goal pair picking.
 *
 * The old picker chose two fully random articles: sometimes a near-empty
 * stub, sometimes a pair with no sane path between them. This picker fixes
 * both failure modes:
 *
 *  - the start must pass a substance bar (prose length + link count,
 *    main-body only: scanArticle strips reference-style sections and
 *    citation lists before counting, so citation walls don't qualify);
 *  - the goal is *generated* by a single random walk: from the start's
 *    scanned links, keep picking a random link and travelling to its page
 *    until the walk depth (2/3/4 clicks, chosen by difficulty) is reached.
 *    At the final hop the
 *    landing must pass the goal's substance bar; when it doesn't, the walk
 *    backtracks and tries another link on the page it came from. Only
 *    clickable links (chrome stripped) are followed, so reachability is
 *    guaranteed by construction;
 *  - the goal is resolved to a canonical page (so the win check matches,
 *    even through redirects) and must not be a stub itself.
 */

/** Start pages quality bar (scanned prose chars / clickable links). */
const START_MIN_CHARS = 1200;
const START_MIN_LINKS = 8;
const START_TRIES = 4;
/** Portal-pool draws tried per themed start before falling back. */
const POOL_TRIES = 8;

/** Goal quality bar: the landing article must have at least this much
 *  prose and clickable links. */
const GOAL_MIN_CHARS = 3600;
const GOAL_MIN_LINKS = 20;

/** Walk depth in clicks per difficulty, and the page-fetch budget for the
 *  whole walk including backtracking. */
export const DIFFICULTY_DEPTH = { easy: 2, medium: 3, hard: 4 };
const DEFAULT_DEPTH = DIFFICULTY_DEPTH.medium;
const WALK_MAX_PAGES = 40;

/**
 * Pick a balanced pair.
 * @param {{ onStarted?: (title: string) => void, depth?: number,
 *   themeTitles?: string[] | null }} [opts] `onStarted` fires as soon as
 *   the start page is chosen, before the goal walk — callers can show
 *   progress (the slot intro) meanwhile. `depth` is the walk length in
 *   clicks (see DIFFICULTY_DEPTH), default medium. `themeTitles` is the
 *   portal pool for a chosen start theme; when given, starts are drawn
 *   from it before falling back to plain random rolls.
 * @returns {Promise<{ start: string, goal: string, startHtml: string }>}
 *   `startHtml` is the already-fetched start article (the engine seeds its
 *   cache with it, so the game doesn't fetch the page twice).
 */
export async function pickBalancedPair({
  onStarted,
  depth = DEFAULT_DEPTH,
  themeTitles = null,
} = {}) {
  const start = await pickStart(themeTitles);
  onStarted?.(start.title);

  // One random walk out of the start's links; backtracks on failures.
  const walked = await walkGoal(start, depth);
  if (walked) return walked;

  // Degraded fallback: a plain random goal (reachability not guaranteed).
  for (let i = 0; i < 5; i++) {
    const goal = await getRandomArticleTitle();
    if (goal !== start.title) {
      return {
        start: start.title,
        goal,
        startHtml: start.html,
        proofPath: null,
      };
    }
  }
  throw new Error(t('couldNotPickGoal'));
}

/**
 * Random-walk the link graph to a goal at the given depth. Each frame is
 * a page's shuffled clickable links plus a cursor: a failing candidate
 * (stub, already-tried, dead fetch) simply advances the cursor — trying
 * another link on the same page — and an exhausted frame pops back up a
 * level, where a different link gets its turn.
 *
 * @returns {Promise<{ start, goal, startHtml, proofPath } | null>} null
 *   when the walk (and its backtracking) runs out of budget.
 */
async function walkGoal(start, depth) {
  const frames = [{ links: shuffled(start.scan.links), idx: 0 }];
  const path = [start.title];
  const tried = new Set([start.title]);
  let budget = WALK_MAX_PAGES;

  while (path.length <= depth && budget-- > 0) {
    const frame = frames[frames.length - 1];
    if (frame.idx >= frame.links.length) {
      if (frames.length === 1) return null; // start had nothing to walk
      frames.pop();
      path.pop();
      continue;
    }
    const t = frame.links[frame.idx++];
    if (tried.has(t)) continue;
    tried.add(t);

    // Dead fetch (rate limit blip, vanished page): try the next link.
    const html = await getArticleHtml(t).catch(() => null);
    if (!html) continue;
    const scan = scanArticle(html, t);

    if (path.length === depth) {
      // Final hop: the landing must be a substantial article, not the
      // start, and not a page already on the walk.
      if (
        scan.textLength < GOAL_MIN_CHARS ||
        scan.links.length < GOAL_MIN_LINKS
      ) {
        continue;
      }
      const { redirects } = await getPageMeta([t]).catch(() => ({
        redirects: new Map(),
      }));
      const canonical = redirects.get(t) ?? t;
      if (canonical === start.title || path.includes(canonical)) continue;

      // The chain ends at the *discovered* link title: the concrete hop
      // the player clicks on the previous page. That title may redirect
      // (the win check uses the canonical goal shown in the HUD), so the
      // tail is deliberately NOT renamed to it.
      path.push(t);
      return {
        start: start.title,
        goal: canonical,
        startHtml: start.html,
        // The concrete clickable chain that proves reachability — the
        // Konami debug overlay displays it during play.
        proofPath: path,
      };
    }

    // Intermediate hop: go deeper.
    path.push(t);
    frames.push({ links: shuffled(scan.links), idx: 0 });
  }
  return null;
}

/** Random start pages until one passes the substance bar (best effort).
 *  Attempts run in parallel: a slow roll can't stack retry latency on top
 *  of retry latency while the intro sits idle. With a theme pool, up to
 *  POOL_TRIES shuffled pool links are tried first, sequentially. */
async function pickStart(themeTitles) {
  if (themeTitles?.length) {
    for (const title of shuffled(themeTitles).slice(0, POOL_TRIES)) {
      try {
        const html = await getArticleHtml(title);
        const scan = scanArticle(html, title);
        if (
          scan.textLength >= START_MIN_CHARS &&
          scan.links.length >= START_MIN_LINKS
        ) {
          return { title, html, scan };
        }
      } catch {
        // Dead fetch (rate limit blip, vanished page): next pool link.
      }
    }
  }

  /** Errors from failed attempts, for the all-fail message below. */
  const errors = [];
  const tries = Array.from({ length: START_TRIES }, async () => {
    try {
      const title = await getRandomArticleTitle();
      const html = await getArticleHtml(title);
      const scan = scanArticle(html, title);
      return {
        title,
        html,
        scan,
        score: scan.textLength + scan.links.length * 100,
        ok:
          scan.textLength >= START_MIN_CHARS &&
          scan.links.length >= START_MIN_LINKS,
      };
    } catch (err) {
      errors.push(err); // network hiccup or vanished page: retry-worthy
      return null;
    }
  });

  const results = (await Promise.all(tries)).filter(Boolean);
  const pick =
    results.find((r) => r.ok) ??
    results.sort((a, b) => b.score - a.score)[0];
  if (!pick) {
    // Every attempt failed: say why, explicitly. Wikipedia's rate limit
    // (429) is by far the most common cause during heavy use. The kind
    // flag survives message translation.
    if (errors.some((e) => e.kind === 'rate-limit')) {
      throw new Error(t('rateLimited'));
    }
    throw new Error(t('connectionFail'));
  }
  return pick; // least-bad candidate beats failing the game
}

function shuffled(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}