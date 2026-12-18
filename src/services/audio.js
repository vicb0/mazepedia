import { loadVolume } from './storage.js';

/**
 * Tiny WebAudio sound effects — no asset files, everything synthesized.
 * The context is created lazily on first use (game start is a user
 * gesture, so autoplay policies are satisfied). All sounds respect the
 * stored volume preference; volume 0 means silence.
 */

let ctx = null;

function context() {
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function volume() {
  return (loadVolume() ?? 70) / 100;
}

/** Short click, played on every step of a spinning slot reel. */
export function playTick() {
  const v = volume();
  if (!v) return;

  const ac = context();
  const t = ac.currentTime;

  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = 'square';
  osc.frequency.value = 900 + Math.random() * 300;
  gain.gain.setValueAtTime(0.045 * v, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(t);
  osc.stop(t + 0.05);
}

/** One synthesized plucked note. */
function note(freq, start, { type = 'triangle', peak = 0.14, decay = 0.25 } = {}) {
  const ac = context();
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + decay);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(start);
  osc.stop(start + decay + 0.02);
}

/**
 * "Start playing": bright, energetic ascending run (C5-E5-G5) —
 * a fresh launch.
 */
export function playStart() {
  const v = volume();
  if (!v) return;
  const t = context().currentTime;
  [523.25, 659.25, 783.99].forEach((f, i) => {
    note(f, t + i * 0.07, { peak: 0.13 * v, decay: 0.22 });
  });
}

/**
 * "Resume game": warm, mellow descending pair (E5-C5, sine) —
 * a soft "welcome back", deliberately unlike playStart's bright run.
 */
export function playResume() {
  const v = volume();
  if (!v) return;
  const t = context().currentTime;
  note(659.25, t, { type: 'sine', peak: 0.16 * v, decay: 0.35 });
  note(523.25, t + 0.12, { type: 'sine', peak: 0.16 * v, decay: 0.45 });
}

/**
 * Victory fanfare: a bright ascending run (C5-E5-G5-C6) with a high
 * sparkle on top — bigger and longer than playStart's launch chirp.
 */
export function playWin() {
  const v = volume();
  if (!v) return;
  const t = context().currentTime;
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
    note(f, t + i * 0.11, { peak: 0.15 * v, decay: 0.4 });
  });
  note(1318.5, t + 0.5, { type: 'sine', peak: 0.07 * v, decay: 0.55 });
}

/**
 * A little bell: single bright sine ping with a quick octave sparkle,
 * played when the menu's logo is clicked. Pitch, decay and level wobble
 * slightly on every click so repeated taps don't grate.
 */
export function playBell() {
  const v = volume();
  if (!v) return;
  const t = context().currentTime;
  // ±8% pitch, ±0.1s decay, ±30% level jitter.
  const jitter = (base, spread) => base * (1 + (Math.random() * 2 - 1) * spread);
  note(jitter(1318.5, 0.08), t, {
    type: 'sine',
    peak: jitter(0.1, 0.3) * v,
    decay: jitter(0.5, 0.2),
  });
  note(jitter(2637, 0.08), t + 0.01, {
    type: 'sine',
    peak: jitter(0.04, 0.3) * v,
    decay: jitter(0.25, 0.2),
  });
}

/**
 * Hyperlink travel: a soft low "page turn" blip with a small pitch
 * wobble, so rapid consecutive clicks never grate.
 */
export function playStep() {
  const v = volume();
  if (!v) return;
  const t = context().currentTime;
  note(430 * (1 + (Math.random() * 2 - 1) * 0.07), t, {
    type: 'triangle',
    peak: 0.09 * v,
    decay: 0.14,
  });
}

/**
 * Difficulty blip: one short note per option, the harder the difficulty
 * the lower the pitch (easy a bright high ping, hard a low heavy thunk),
 * so each button has its own recognizable sound.
 */
const DIFFICULTY_TONES = {
  easy: { freq: 880, type: 'sine', peak: 0.1, decay: 0.12 },
  medium: { freq: 659.25, type: 'triangle', peak: 0.11, decay: 0.16 },
  hard: { freq: 440, type: 'square', peak: 0.05, decay: 0.22 },
};

/** @param {'easy' | 'medium' | 'hard'} level */
export function playDifficulty(level) {
  const v = volume();
  if (!v) return;
  const tone = DIFFICULTY_TONES[level] ?? DIFFICULTY_TONES.medium;
  note(tone.freq, context().currentTime, {
    type: tone.type,
    peak: tone.peak * v,
    decay: tone.decay,
  });
}

/**
 * Start-theme pick: a signature blip per topic — music gets a little
 * interval chime, games an arcade square arpeggio, science a sine ping
 * with an octave sparkle, random a neutral pluck.
 */
export function playThemePick(theme) {
  const v = volume();
  if (!v) return;
  const t = context().currentTime;
  if (theme === 'music') {
    note(659.25, t, { type: 'sine', peak: 0.12 * v, decay: 0.18 });
    note(987.77, t + 0.09, { type: 'sine', peak: 0.12 * v, decay: 0.26 });
  } else if (theme === 'games') {
    [523.25, 783.99, 1046.5].forEach((f, i) => {
      note(f, t + i * 0.06, { type: 'square', peak: 0.055 * v, decay: 0.09 });
    });
  } else if (theme === 'science') {
    note(440, t, { type: 'sine', peak: 0.12 * v, decay: 0.12 });
    note(880, t + 0.02, { type: 'sine', peak: 0.06 * v, decay: 0.32 });
  } else if (theme === 'history') {
    // warm low bell pair
    note(392, t, { type: 'sine', peak: 0.12 * v, decay: 0.3 });
    note(523.25, t + 0.12, { type: 'sine', peak: 0.1 * v, decay: 0.4 });
  } else if (theme === 'soccer') {
    // staccato square hops, like a whistle-and-echo
    note(660, t, { type: 'square', peak: 0.06 * v, decay: 0.07 });
    note(880, t + 0.12, { type: 'square', peak: 0.06 * v, decay: 0.12 });
  } else if (theme === 'cinema') {
    // triangle major third, projector-warm
    note(466.16, t, { type: 'triangle', peak: 0.11 * v, decay: 0.22 });
    note(622.25, t + 0.1, { type: 'triangle', peak: 0.09 * v, decay: 0.3 });
  } else if (theme === 'politics') {
    // gavel knocks
    note(196, t, { type: 'square', peak: 0.08 * v, decay: 0.06 });
    note(196, t + 0.16, { type: 'square', peak: 0.07 * v, decay: 0.09 });
  } else if (theme === 'religion') {
    // soft open triad
    note(523.25, t, { type: 'sine', peak: 0.08 * v, decay: 0.5 });
    note(659.25, t + 0.03, { type: 'sine', peak: 0.07 * v, decay: 0.5 });
    note(783.99, t + 0.06, { type: 'sine', peak: 0.06 * v, decay: 0.6 });
  } else {
    note(587.33, t, { type: 'triangle', peak: 0.1 * v, decay: 0.14 });
  }
}

/**
 * "Back to the menu": a calm, quiet descending pair (D5-A4, sine) —
 * softer and shorter than playResume's welcome-back chime.
 */
export function playToMenu() {
  const v = volume();
  if (!v) return;
  const t = context().currentTime;
  note(587.33, t, { type: 'sine', peak: 0.11 * v, decay: 0.3 });
  note(440, t + 0.1, { type: 'sine', peak: 0.11 * v, decay: 0.4 });
}

/**
 * A real duck quack: plays src/assets/duck-quack.mp3 via a throwaway
 * Audio element (the build copies it next to bundle.js). A fresh
 * element per call lets rapid taps overlap instead of restarting one
 * clip. The logo easter egg.
 */
export function playDuck() {
  const v = volume();
  if (!v) return;
  const duck = new Audio('assets/duck-quack.mp3');
  duck.volume = v;
  duck.play().catch(() => {});
}

/** Two-note chime over a soft thud, played when a reel lands. */
export function playLand() {
  const v = volume();
  if (!v) return;

  const ac = context();
  const t = ac.currentTime;

  // Low thud.
  const thud = ac.createOscillator();
  const thudGain = ac.createGain();
  thud.type = 'sine';
  thud.frequency.setValueAtTime(160, t);
  thud.frequency.exponentialRampToValueAtTime(60, t + 0.12);
  thudGain.gain.setValueAtTime(0.22 * v, t);
  thudGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
  thud.connect(thudGain);
  thudGain.connect(ac.destination);
  thud.start(t);
  thud.stop(t + 0.16);

  // Ascending chime.
  [660, 990].forEach((freq, i) => {
    const start = t + 0.05 + i * 0.09;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.16 * v, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.3);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(start);
    osc.stop(start + 0.32);
  });
}
