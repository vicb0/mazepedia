/**
 * localStorage persistence.
 *
 * Two namespaced, versioned records:
 *  - the in-progress game (start, goal, visit history) for resuming;
 *  - lifetime stats (games started, wins, best steps).
 *
 * All access is defensive: localStorage can be unavailable (private mode,
 * quota exceeded) and stored data can be corrupted, so every failure
 * degrades to "no data" instead of throwing.
 */

import { seal, unseal, MARK } from './crypt.js';

const SAVE_KEY = 'mazepedia:save:v1';
const STATS_KEY = 'mazepedia:stats:v1';
const VOLUME_KEY = 'mazepedia:volume:v1';
const LANG_KEY = 'mazepedia:lang:v1';
const HISTORY_KEY = 'mazepedia:history:v1';
const THEME_KEY = 'mazepedia:theme:v1';
const DIFFICULTY_KEY = 'mazepedia:difficulty:v1';
const START_THEME_KEY = 'mazepedia:start-theme:v1';
const SAVE_VERSION = 1;

/** How many finished/in-progress games the menu keeps. */
const HISTORY_CAP = 30;

/** @returns {any | null} Parsed JSON, or null when absent/corrupted. */
function readJson(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    // Sealed envelope (current) or legacy plaintext JSON (pre-seal).
    const text = raw.startsWith(MARK) ? unseal(raw) : raw;
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, seal(JSON.stringify(value)));
  } catch {
    // Storage unavailable or full: persistence is best-effort.
  }
}

function remove(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore: nothing we can do.
  }
}

/**
 * Validate a saved game record.
 * @param {unknown} data
 * @returns {boolean}
 */
function isValidSave(data) {
  if (!data || data.v !== SAVE_VERSION) return false;
  const { start, goal, history } = data;
  return (
    typeof start === 'string' && start.length > 0 &&
    typeof goal === 'string' && goal.length > 0 &&
    Array.isArray(history) && history.length > 0 &&
    history.every((t) => typeof t === 'string' && t.length > 0)
  );
}

/**
 * Persist an in-progress game (titles only; articles are re-fetched on
 * resume). `path` is the route proved at game start, kept for the
 * Konami debug overlay; `recId` links the save to its history record;
 * `lang` is the Wikipedia edition the game's titles belong to, so a
 * language switch never breaks a resume. Both optional and
 * best-effort.
 */
export function saveGame({ start, goal, history, path, recId, lang, difficulty, theme }) {
  const validPath =
    Array.isArray(path) && path.length > 0 &&
    path.every((t) => typeof t === 'string' && t.length > 0)
      ? path
      : null;
  writeJson(SAVE_KEY, {
    v: SAVE_VERSION,
    start,
    goal,
    history,
    path: validPath,
    recId: recId ?? null,
    lang: LANGUAGES.includes(lang) ? lang : 'en',
    difficulty: DIFFICULTIES.includes(difficulty) ? difficulty : null,
    theme: START_THEMES.includes(theme) ? theme : null,
  });
}

/**
 * @returns {{ start: string, goal: string, history: string[],
 *   path: string[] | null, recId: string | null, lang: string } | null}
 */
export function loadGame() {
  const data = readJson(SAVE_KEY);
  if (!isValidSave(data)) return null;
  return {
    start: data.start,
    goal: data.goal,
    history: data.history,
    path: data.path ?? null,
    recId: data.recId ?? null,
    lang: LANGUAGES.includes(data.lang) ? data.lang : 'en',
    difficulty: DIFFICULTIES.includes(data.difficulty) ? data.difficulty : null,
    theme: START_THEMES.includes(data.theme) ? data.theme : null,
  };
}

/** Discard the saved game (win, or starting a new game). */
export function clearGame() {
  remove(SAVE_KEY);
}

const DEFAULT_STATS = { gamesStarted: 0, wins: 0, bestSteps: null };

/** @returns {{ gamesStarted: number, wins: number, bestSteps: number | null }} */
export function loadStats() {
  const data = readJson(STATS_KEY);
  return { ...DEFAULT_STATS, ...(typeof data === 'object' && data ? data : {}) };
}

export function recordGameStarted() {
  const stats = loadStats();
  stats.gamesStarted += 1;
  writeJson(STATS_KEY, stats);
}

/** @param {number} steps Moves taken to reach the goal. */
export function recordWin(steps) {
  const stats = loadStats();
  stats.wins += 1;
  if (stats.bestSteps == null || steps < stats.bestSteps) {
    stats.bestSteps = steps;
  }
  writeJson(STATS_KEY, stats);
}

/** @returns {number | null} Stored volume percentage (0-100), if valid. */
export function loadVolume() {
  const value = readJson(VOLUME_KEY);
  return typeof value === 'number' && value >= 0 && value <= 100 ? value : null;
}

/** @param {number} value Percentage 0-100. */
export function saveVolume(value) {
  writeJson(VOLUME_KEY, value);
}

/** Interface languages the picker offers (translations pending). */
export const LANGUAGES = ['en', 'pt', 'es'];

/** Difficulty levels the selector offers. */
export const DIFFICULTIES = ['easy', 'medium', 'hard'];

/** @returns {string} Stored language code, defaulting to English. */
export function loadLang() {
  const value = readJson(LANG_KEY);
  return LANGUAGES.includes(value) ? value : 'en';
}

/** @param {string} value One of LANGUAGES. */
export function saveLang(value) {
  writeJson(LANG_KEY, value);
}

/**
 * @returns {'light' | 'dark' | null} Stored theme preference; null means
 *   "follow the system" (the default).
 */
export function loadTheme() {
  const value = readJson(THEME_KEY);
  return value === 'light' || value === 'dark' ? value : null;
}

/** @param {'light' | 'dark'} value */
export function saveTheme(value) {
  writeJson(THEME_KEY, value);
}

/** @returns {'easy' | 'medium' | 'hard'} Stored difficulty, default medium. */
export function loadDifficulty() {
  const value = readJson(DIFFICULTY_KEY);
  return value === 'easy' || value === 'hard' ? value : 'medium';
}

/** @param {'easy' | 'medium' | 'hard'} value */
export function saveDifficulty(value) {
  writeJson(DIFFICULTY_KEY, value);
}

/** Start themes the dropdown offers ('random' = plain random start). */
export const START_THEMES = [
  'random',
  'music',
  'games',
  'science',
  'history',
  'soccer',
  'cinema',
  'politics',
  'religion',
];

/** @returns {string} Stored start theme, defaulting to 'random'. */
export function loadStartTheme() {
  const value = readJson(START_THEME_KEY);
  return START_THEMES.includes(value) ? value : 'random';
}

/** @param {string} value One of START_THEMES. */
export function saveStartTheme(value) {
  writeJson(START_THEME_KEY, value);
}

/**
 * Game history for the menu: newest first, capped. Each record:
 * `{ id, start, goal, steps, won, at }` where `won` is `true` (win),
 * `false` (given up) or `null` (still in progress).
 */
export function loadHistory() {
  const data = readJson(HISTORY_KEY);
  if (!Array.isArray(data)) return [];
  return data.filter(
    (e) =>
      e && typeof e.id === 'string' &&
      typeof e.start === 'string' && typeof e.goal === 'string',
  );
}

/** Append a new in-progress record; returns its id. */
export function addGameRecord({ start, goal, path, lang, difficulty, theme }) {
  const at = Date.now();
  const validPath =
    Array.isArray(path) && path.length > 0 &&
    path.every((t) => typeof t === 'string' && t.length > 0)
      ? path
      : null;
  const rec = {
    id: `${at}-${Math.random().toString(36).slice(2, 8)}`,
    start,
    goal,
    steps: 0,
    won: null,
    at,
    path: validPath,
    lang: LANGUAGES.includes(lang) ? lang : 'en',
    difficulty: DIFFICULTIES.includes(difficulty) ? difficulty : null,
    theme: START_THEMES.includes(theme) ? theme : null,
  };
  const list = loadHistory();
  list.unshift(rec);
  writeJson(HISTORY_KEY, list.slice(0, HISTORY_CAP));
  return rec.id;
}

/** @returns {object | null} The record with this id, if present. */
export function getGameRecord(id) {
  return loadHistory().find((e) => e.id === id) ?? null;
}

/** Drop the record with this id from the history (e.g. once replayed). */
export function removeGameRecord(id) {
  const list = loadHistory();
  const next = list.filter((e) => e.id !== id);
  if (next.length !== list.length) writeJson(HISTORY_KEY, next);
}

/** Patch a history record (no-op when the id is gone). */
export function updateGameRecord(id, patch) {
  const list = loadHistory();
  const rec = list.find((e) => e.id === id);
  if (!rec) return;
  Object.assign(rec, patch);
  writeJson(HISTORY_KEY, list);
}
