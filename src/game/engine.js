import {
  getArticleHtml,
  resolveTitle,
  setWikiLang,
  getThemePortalTitles,
} from '../services/wikipedia.js';
import { parseArticleTitle, scanArticle } from './links.js';
import { pickBalancedPair, DIFFICULTY_DEPTH } from './pair-picker.js';
import { t } from '../services/i18n.js';
import {
  saveGame,
  loadGame,
  clearGame,
  recordGameStarted,
  recordWin,
  addGameRecord,
  getGameRecord,
  removeGameRecord,
  updateGameRecord,
  loadLang,
  loadDifficulty,
  loadStartTheme,
} from '../services/storage.js';

/**
 * Game engine: owns the game state and all navigation rules.
 *
 * The engine is UI-agnostic: screens subscribe via `onChange` and render
 * whatever state they receive. It handles:
 *  - starting a new game (random start/goal, first article);
 *  - visiting links (parse → validate → resolve redirect → fetch → win check);
 *  - going back through the visit history;
 *  - a small in-memory article cache (cleared on every new game).
 *
 * @typedef {object} GameNotice
 * @property {'info' | 'error'} kind
 * @property {string} text
 *
 * @typedef {object} GameState
 * @property {'idle' | 'loading' | 'playing' | 'won' | 'error'} status
 * @property {string} start        Title of the start article.
 * @property {string} goal         Title of the goal article.
 * @property {string[]} history    Visited titles, oldest first.
 * @property {string[] | null} path Route proved at game start (Konami aid).
 * @property {string | null} recId  History record linking this game.
 * @property {string} lang         Wikipedia edition language ('en'|'pt'|'es').
 * @property {string} html         Raw HTML of the currently shown article.
 * @property {GameNotice | null} notice Transient message (redirect, error, ...).
 *
 * @param {{ onChange: (state: GameState) => void }} options
 */
export function createGameEngine({ onChange }) {
  /** title -> Promise<html>, per game session. */
  const cache = new Map();

  /** Monotonic token to discard stale async responses. */
  let navId = 0;

  /** History record id of the game in progress (null for test games). */
  let recId = null;

  /** @type {GameState} */
  let state = {
    status: 'idle',
    start: '',
    goal: '',
    history: [],
    path: null,
    recId: null,
    html: '',
    notice: null,
  };

  function emit() {
    onChange(state);
  }

  /** Fetch with per-session caching; failed fetches are not cached. */
  async function fetchCached(title) {
    if (!cache.has(title)) {
      const promise = getArticleHtml(title).catch((err) => {
        cache.delete(title);
        throw err;
      });
      cache.set(title, promise);
    }
    return cache.get(title);
  }

  /** Pick a balanced start/goal pair (see pair-picker.js) and load the
   *  start article. `opts.testClosePair` replaces the goal with a random
   *  link from the start article, i.e. a page exactly one click away
   *  (temporary dev helper for testing the win condition). */
  async function newGame(opts = {}) {
    const nav = ++navId;
    // Fresh games live in the interface language's Wikipedia edition.
    setWikiLang(loadLang());
    closeOpenRecord(); // the game being replaced ends as "given up"
    cache.clear();
    clearGame(); // an explicit new game discards any saved session
    // Fully fresh state: stale start/goal/history must not linger.
    const theme = loadStartTheme();
    const difficulty = loadDifficulty();
    state = {
      status: 'loading',
      start: null,
      goal: null,
      history: [],
      path: null,
      recId: null,
      lang: loadLang(),
      difficulty,
      theme,
      html: '',
      notice: null,
    };
    emit();

    try {
      // A chosen start theme narrows the start pool to its portal's
      // curated links; a failed portal fetch degrades to plain random.
      const themeTitles =
        theme === 'random'
          ? null
          : await getThemePortalTitles(theme).catch(() => null);
      const picked = await pickBalancedPair({
        onStarted: (title) => {
          if (nav !== navId) return;
          // The intro reels can spin the start page while the goal walk
          // runs; the goal arrives with the next emit.
          state = { ...state, start: title };
          emit();
        },
        // The menu's difficulty selector sets the walk length.
        depth: DIFFICULTY_DEPTH[difficulty],
        themeTitles,
      });
      let { start, goal } = picked;
      if (nav !== navId) return;

      // The picker already fetched the start article — serve it from cache
      // (test mode's pickCloseGoal reads it from here too).
      cache.set(start, Promise.resolve(picked.startHtml));

      let path = picked.proofPath ?? null;
      if (opts.testClosePair) {
        try {
          goal = (await pickCloseGoal(start)) ?? goal;
        } catch (err) {
          // TEMPORARY debug: the test button is dev-only anyway.
          console.warn('[mazepedia] testClosePair failed:', err);
        }
        if (nav !== navId) return;
        if (goal) path = [start, goal]; // test pair is one click away
      }

      // Emit once the pages are known (before the article loads) so the
      // slot-machine intro can land the reels while fetching continues.
      state = { ...state, status: 'loading', start, goal };
      emit();

      const html = await fetchCached(start);
      if (nav !== navId) return;

      beginPlaying(nav, start, goal, html, path, !opts.testClosePair);
    } catch (err) {
      if (nav !== navId) return;
      state = {
        ...state,
        status: 'error',
        notice: { kind: 'error', text: err.message },
      };
      emit();
    }
  }

  /** Put a freshly fetched start article into play. */
  function beginPlaying(nav, start, goal, html, path, record = true) {
    recId = record
      ? addGameRecord({
          start,
          goal,
          path: path ?? null,
          lang: state.lang,
          difficulty: state.difficulty,
          theme: state.theme,
        })
      : null;
    state = {
      status: 'playing',
      start,
      goal,
      history: [start],
      path: path ?? null,
      recId,
      lang: state.lang,
      difficulty: state.difficulty,
      theme: state.theme,
      html,
      notice: null,
    };
    recordGameStarted();
    saveGame(state);
    emit();
  }

  /**
   * Replay a previous pair (menu history): same start/goal, fresh game.
   * Counts as a new game for stats and history. The original record's
   * proved route (if any) is carried over, so the Konami aid keeps
   * working for the replayed pair.
   */
  async function replayPair(start, goal, recIdSource = null, lang = 'en') {
    const nav = ++navId;
    // The record's titles belong to its own edition.
    setWikiLang(lang);
    closeOpenRecord();
    cache.clear();
    clearGame();
    const src = recIdSource ? getGameRecord(recIdSource) : null;
    const path = src?.path ?? null;
    // The replayed pair is now tracked by this fresh game's record;
    // drop the old one so it doesn't linger in "Previous games".
    if (recIdSource) removeGameRecord(recIdSource);
    state = {
      status: 'loading',
      start,
      goal,
      history: [],
      path: null,
      recId: null,
      lang,
      // A replay is a fresh game: the menu's current settings apply.
      difficulty: loadDifficulty(),
      theme: loadStartTheme(),
      html: '',
      notice: null,
    };
    emit();

    try {
      const html = await fetchCached(start);
      if (nav !== navId) return;
      beginPlaying(nav, start, goal, html, path);
    } catch (err) {
      if (nav !== navId) return;
      state = {
        ...state,
        status: 'error',
        notice: { kind: 'error', text: err.message },
      };
      emit();
    }
  }

  /** Close the in-progress history record as "given up", if any. */
  function closeOpenRecord() {
    let steps = Math.max(state.history.length - 1, 0);
    if (!recId) {
      // The engine lost track of the running game (e.g. the page was
      // reloaded since it started): fall back to the saved session's own
      // record id and step count, so it still lands in "Previous games".
      const saved = loadGame();
      recId = saved?.recId ?? null;
      if (saved) steps = Math.max((saved.history?.length ?? 1) - 1, 0);
    }
    if (!recId) return;
    const rec = getGameRecord(recId);
    recId = null;
    if (rec && rec.won === null) {
      updateGameRecord(rec.id, { won: false, steps });
    }
  }

  /**
   * Test helper: choose a random link inside `start`'s article as the
   * goal. Returns the link's canonical title (so clicking that link —
   * even through a redirect — matches the goal).
   */
  async function pickCloseGoal(start) {
    const html = await fetchCached(start);
    const titles = scanArticle(html, start).links;

    // Shuffle, then take the first candidate that resolves to a page.
    for (let i = titles.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [titles[i], titles[j]] = [titles[j], titles[i]];
    }
    for (const t of titles.slice(0, 5)) {
      try {
        const { canonical } = await resolveTitle(t);
        if (canonical) return canonical;
      } catch {
        /* try the next candidate */
      }
    }
    return titles[0] ?? null;
  }

  /**
   * Resume the saved game; falls back to a new game when there is none
   * (or the save is corrupted).
   */
  async function resume() {
    const saved = loadGame();
    if (!saved) return newGame();

    const nav = ++navId;
    // Resume in the edition the saved titles come from.
    setWikiLang(saved.lang);
    cache.clear();
    recId = saved.recId ?? null;
    state = { ...state, status: 'loading', html: '', notice: null };
    emit();

    try {
      const html = await fetchCached(saved.history.at(-1));
      if (nav !== navId) return;

      state = {
        ...state,
        status: 'playing',
        start: saved.start,
        goal: saved.goal,
        history: saved.history,
        path: saved.path ?? null,
        recId,
        lang: saved.lang,
        difficulty: saved.difficulty,
        theme: saved.theme,
        html,
        notice: null,
      };
      emit();
    } catch (err) {
      if (nav !== navId) return;
      state = {
        ...state,
        status: 'error',
        notice: { kind: 'error', text: t('couldNotResume', { msg: err.message }) },
      };
      emit();
    }
  }

  /**
   * Follow a link found inside the current article.
   * @param {string | null} href Raw href of the clicked link.
   */
  async function visit(href) {
    if (state.status !== 'playing') return;

    const current = state.history.at(-1);
    const title = parseArticleTitle(href, current);
    if (!title || title === current) return;

    const nav = ++navId;
    state = { ...state, status: 'loading', notice: null };
    emit();

    try {
      const { canonical, redirectedFrom } = await resolveTitle(title);
      if (nav !== navId) return;

      if (!canonical) {
        state = {
          ...state,
          status: 'playing',
          notice: { kind: 'info', text: t('missingPage', { title }) },
        };
        emit();
        return;
      }

      const html = await fetchCached(canonical);
      if (nav !== navId) return;

      const history = [...state.history, canonical];
      const won = canonical === state.goal;

      state = {
        ...state,
        status: won ? 'won' : 'playing',
        history,
        html,
        notice: redirectedFrom
          ? { kind: 'info', text: t('redirected', { title: redirectedFrom }) }
          : null,
      };
      emit();

      if (won) {
        recordWin(history.length - 1);
        if (recId) updateGameRecord(recId, { won: true, steps: history.length - 1 });
        clearGame();
      } else {
        saveGame(state);
      }
    } catch (err) {
      if (nav !== navId) return;
      state = {
        ...state,
        status: 'playing',
        notice: { kind: 'error', text: err.message },
      };
      emit();
    }
  }

  /** Return to the previously visited page. */
  async function back() {
    if (state.status !== 'playing' || state.history.length <= 1) return;

    const nav = ++navId;
    const history = state.history.slice(0, -1);

    try {
      const html = await fetchCached(history.at(-1));
      if (nav !== navId) return;

      state = {
        ...state,
        history,
        html,
        notice: { kind: 'info', text: t('wentBack') },
      };
      emit();
      saveGame(state);
    } catch (err) {
      if (nav !== navId) return;
      state = {
        ...state,
        status: 'playing',
        notice: { kind: 'error', text: err.message },
      };
      emit();
    }
  }

  /**
   * DEV AID (Konami-gated in the menu): open any article to inspect its
   * rendering. No goal, no game record, no save, no stats — purely a
   * rendering check. Delete with the test button before shipping.
   */
  async function inspectTitle(title) {
    const nav = ++navId;
    setWikiLang(loadLang());
    closeOpenRecord(); // an in-progress game ends as "given up"
    cache.clear();
    clearGame();
    state = {
      status: 'loading',
      start: title,
      goal: null,
      history: [],
      path: null,
      recId: null,
      lang: loadLang(),
      html: '',
      notice: null,
    };
    emit();

    try {
      const html = await fetchCached(title);
      if (nav !== navId) return;
      state = { ...state, status: 'playing', history: [title], html };
      emit();
    } catch (err) {
      if (nav !== navId) return;
      state = {
        ...state,
        status: 'error',
        notice: { kind: 'error', text: err.message },
      };
      emit();
    }
  }

  return {
    newGame,
    resume,
    replayPair,
    visit,
    back,
    inspectTitle,
    fetchArticle: fetchCached,
    getState: () => state,
  };
}
