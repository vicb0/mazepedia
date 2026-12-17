import { playTick, playLand } from '../services/audio.js';

/**
 * Pronounceable pseudo-words are generated on the fly (onset + vowel +
 * optional coda, sometimes two syllables) so no two spins ever show the
 * same sequence — nothing is drawn from a fixed list.
 */
const ONSETS = [
  'b', 'c', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'm', 'n', 'p', 'qu',
  'r', 's', 't', 'v', 'w', 'z',
  'bl', 'br', 'ch', 'cl', 'cr', 'dr', 'fl', 'fr', 'gl', 'gr', 'ph',
  'pl', 'pr', 'sc', 'sh', 'sk', 'sl', 'sm', 'sn', 'sp', 'st', 'sw',
  'th', 'tr', 'tw', 'wh', 'wr',
];
const NUCLEI = ['a', 'e', 'i', 'o', 'u', 'ae', 'ai', 'ea', 'ie', 'oa', 'ou', 'ee', 'oo', 'ar', 'ay'];
const CODAS = [
  '', 'b', 'ck', 'd', 'dge', 'k', 'l', 'll', 'm', 'mp', 'n', 'nd',
  'nk', 'nt', 'rk', 'rn', 'rt', 'rth', 's', 'se', 'sh', 'te', 'th',
  'z', 'ce', 'de', 'ne',
];

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

/** One fresh pseudo-word, occasionally two syllables long. */
function makeWord() {
  const syllable = () => pick(ONSETS) + pick(NUCLEI) + (Math.random() < 0.55 ? pick(CODAS) : '');
  const word = syllable() + (Math.random() < 0.35 ? syllable() : '');
  return word[0].toUpperCase() + word.slice(1);
}

/**
 * A single slot reel: cycles random words while spinning, then slows
 * down and settles on the final title with a tick/chime sound pair.
 *
 * Every phase (spin / decelerate / stop) runs under a generation token;
 * stale callbacks from a previous phase see their token is outdated and
 * die quietly. `land()` deliberately keeps the spin chain alive until
 * the minimum spin time has elapsed, so the text never freezes mid-air.
 *
 * @returns {{
 *   el: HTMLElement,
 *   spin: () => void,
 *   land: (title: string, minMs?: number) => Promise<void>,
 *   stop: () => void,
 * }}
 */
export function createSlotReel() {
  const el = document.createElement('span');
  el.className = 'slot-reel is-idle';
  el.textContent = '…';

  let gen = 0;
  let timer = null;
  let spinTimer = null;
  let spunAt = 0;
  /** Resolves a pending `land()` if the reel is stopped mid-wait. */
  let settle = null;

  function randomWord() {
    let word;
    do {
      word = makeWord();
    } while (word.toLowerCase() === el.textContent.toLowerCase());
    return word;
  }

  function setTimer(t) {
    timer = t;
  }

  /** Spin cadence milestones: the reel spins up from a lazy crawl to the
   *  full (readable, not frantic) cadence over ~0.9s. */
  const SPIN_RAMP = [240, 195, 160, 135, 115, 100, 90];

  /** Start spinning (runs until `land` decelerates or `stop`). */
  function spin() {
    const my = ++gen;
    clearTimeout(timer);
    clearTimeout(spinTimer);
    spunAt = Date.now();
    el.classList.remove('is-idle', 'is-landed');

    let i = 0;
    const step = () => {
      if (my !== gen) return;
      el.textContent = randomWord();
      playTick();
      const gap = SPIN_RAMP[Math.min(i++, SPIN_RAMP.length - 1)];
      spinTimer = timer = setTimeout(step, gap);
    };
    step();
  }

  /**
   * Settle on `title`. The reel keeps spinning for at least `minMs`
   * (counted from `spin()`), then decelerates and lands; resolves once
   * landed, or immediately if superseded/stopped. With the default, the
   * full speed-up → spin → speed-down cycle lasts well over 3 seconds.
   *
   * @param {string} title
   * @param {number} [minMs]
   */
  function land(title, minMs = 2500) {
    return new Promise((resolve) => {
      settle = resolve;

      const decelerate = () => {
        const my = ++gen; // retires the still-running spin chain
        clearTimeout(spinTimer); // …and kill its pending tick, not just retire it
        settle = null;

        // Smooth mechanical slowdown: the first gap sits just above the
        // 90ms spin cadence (no visible "jump" out of full speed), then
        // each gap grows ~13.5% over 14 ticks — ~3.6s ending in a long,
        // gradual crawl. Generated, so it always tracks SPIN_RAMP's
        // cadence instead of drifting out of sync with it.
        const steps = Array.from(
          { length: 14 },
          (_, i) => Math.round(95 * Math.pow(1.135, i)),
        );
        let i = 0;

        // Each tick fires *after* its gap: at the handoff the last spin
        // tick was up to 55ms ago, so ticking immediately could land two
        // clicks together — the "cut" this sequencing removes.
        const step = () => {
          if (my !== gen) return;
          if (i < steps.length) {
            setTimer(setTimeout(() => {
              if (my !== gen) return;
              el.textContent = randomWord();
              playTick();
              step();
            }, steps[i++]));
            return;
          }
          el.textContent = title;
          el.classList.add('is-landed');
          playLand();
          resolve();
        };
        step();
      };

      const remaining = Math.max(0, spunAt + minMs - Date.now());
      setTimer(setTimeout(decelerate, remaining));
    });
  }

  /** Stop immediately (used when the intro is cancelled). */
  function stop() {
    gen++;
    clearTimeout(timer);
    clearTimeout(spinTimer);
    const done = settle;
    settle = null;
    done?.();
    el.classList.add('is-idle');
  }

  /** Back to a clean, dimmed "…" (fresh overlay after a previous game). */
  function reset() {
    stop();
    el.classList.remove('is-landed');
    el.textContent = '…';
  }

  return { el, spin, land, stop, reset };
}
