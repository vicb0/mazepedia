/**
 * Konami code watcher: a small global keydown state machine that fires
 * once per session when the classic code is typed:
 *
 *   ↑ ↑ ↓ ↓ ← → ← → B A
 *
 * The listener attaches when this module is first imported (app
 * bootstrap), so the code can be entered on any screen.
 */

const CODE = [
  'ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown',
  'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight',
  'b', 'a',
];

const listeners = new Set();
const inputListeners = new Set();
let unlocked = false;
let idx = 0;

document.addEventListener('keydown', (event) => {
  // Ignore OS-level chords (Ctrl+Arrow = window snap, etc.).
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;

  if (key === CODE[idx]) {
    idx++;
    if (idx === CODE.length) {
      idx = 0;
      for (const listener of inputListeners) listener();
      if (!unlocked) {
        unlocked = true;
        for (const listener of listeners) listener(unlocked);
      }
    }
  } else {
    idx = key === CODE[0] ? 1 : 0; // a fresh ↑ can restart the sequence
  }
});

/** True once the code has been entered during this session. */
export function isKonamiUnlocked() {
  return unlocked;
}

/**
 * Subscribe to the unlock; the callback also runs immediately with the
 * current state, so callers can initialise from it.
 */
export function onKonamiUnlock(cb) {
  listeners.add(cb);
  cb(unlocked);
}

/** Subscribe to every code completion (fires each time, not just once). */
export function onKonamiInput(cb) {
  inputListeners.add(cb);
}