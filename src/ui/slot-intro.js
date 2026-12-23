import { createSlotReel } from './slot-reel.js';
import { flyLogo } from './logo-flight.js';
import { t } from '../services/i18n.js';

/**
 * Full-screen slot-machine intro for a new game: the menu logo (when a
 * `from` rect is given) flies to the top of the panel and starts spinning;
 * the reels only begin once it has landed. The start reel spins and
 * lands first, then the goal reel starts, spins and lands, and the
 * overlay fades away.
 *
 * @param {{ onDone?: () => void, onCancel?: () => void }} [options]
 *   `onDone` fires when the sequence finishes (or is cancelled), so
 *   callers can do deferred work. `onCancel` fires only when the player
 *   presses the Cancel button (not on error / programmatic cancel).
 * @returns {{
 *   overlay: HTMLElement,
 *   show: (opts?: { from?: { x: number, y: number, w: number, h: number } }) => void,
 *   begin: (start: string, goal: string | null) => void,
 *   setGoal: (goal: string) => void,
 *   prespin: () => void,
 *   cancel: () => void,
 *   reset: () => void,
 *   isActive: () => boolean,
 * }}
 */
export function createSlotIntro({ onDone, onCancel } = {}) {
  const overlay = document.createElement('div');
  overlay.className = 'slot-overlay';
  overlay.hidden = true;

  const panel = document.createElement('div');
  panel.className = 'slot-panel';

  // Reserved space at the very top of the panel where the flown-in
  // logo lands and spins (hidden until a flight is actually requested).
  const logoSlot = document.createElement('div');
  logoSlot.className = 'slot-logo-slot';

  const heading = document.createElement('p');
  heading.className = 'slot-heading';
  heading.textContent = t('choosingPages');

  // Shown only when a pick phase runs past 5s (slow Wikipedia).
  const slowHint = document.createElement('p');
  slowHint.className = 'slot-slow';
  slowHint.textContent = t('slowFetch');
  slowHint.hidden = true;

  // Stage line for the goal walk (the second, usually slower, phase).
  const stage = document.createElement('p');
  stage.className = 'slot-stage';
  stage.textContent = t('findingGoal');
  stage.hidden = true;

  const cancelButton = document.createElement('button');
  cancelButton.type = 'button';
  cancelButton.className = 'btn btn-sm slot-cancel';
  cancelButton.textContent = t('cancel');
  cancelButton.hidden = true;
  cancelButton.addEventListener('click', dismissIntro);

  const startRow = makeRow(t('startRow'));
  const goalRow = makeRow(t('goalRow'));

  panel.append(
    logoSlot,
    heading,
    slowHint,
    stage,
    startRow.wrap,
    goalRow.wrap,
    cancelButton,
  );
  overlay.append(panel);

  /** True once the player dismissed the intro (or it was cancelled). */
  let dismissed = false;

  function dismissIntro() {
    dismissed = true;
    cancel();
    onCancel?.();
  }

  /** Clear a previous dismissal so the next game shows the intro again. */
  function reset() {
    dismissed = false;
  }

  let slowTimer = null;
  function armSlow() {
    clearTimeout(slowTimer);
    slowHint.hidden = true;
    slowTimer = setTimeout(() => {
      slowHint.hidden = false;
    }, 5000);
  }
  function disarmSlow() {
    clearTimeout(slowTimer);
    slowHint.hidden = true;
  }

  /** Monotonic token to abandon a sequence (cancel / new game). */
  let runId = 0;

  /** Resolves once the logo has landed (and started spinning) — or
   *  immediately when no flight was requested. */
  let flightDone = Promise.resolve();

  /** Pending `setGoal()` waiter when begin() was called without a goal. */
  let goalWaiter = null;

  /** Goal delivered before begin() got around to waiting for it. */
  let pendingGoal = null;

  /** True once prespin() has the reels turning on generated words. */
  let prespun = false;

  function makeRow(label) {
    const wrap = document.createElement('div');
    wrap.className = 'slot-row';

    const labelEl = document.createElement('span');
    labelEl.className = 'slot-label';
    labelEl.textContent = label;

    const reel = createSlotReel();
    wrap.append(labelEl, reel.el);
    return { wrap, reel };
  }

  /**
   * Reveal the overlay with idle reels. When `from` is given, the logo
   * flies there first; the reels start only in `begin()`, after the
   * flight has landed.
   *
   * @param {{ from?: { x: number, y: number, w: number, h: number } }} [opts]
   */
  function show({ from } = {}) {
    if (dismissed) return;
    if (!overlay.hidden) return;
    overlay.hidden = false;
    cancelButton.hidden = false;
    heading.textContent = t('choosingPages');
    armSlow();

    // Fresh reels: never show a previous game's landed titles.
    startRow.reel.reset();
    goalRow.reel.reset();
    prespun = false;

    if (from) {
      logoSlot.style.display = '';
      logoSlot.classList.add('is-active');
      const r = logoSlot.getBoundingClientRect();
      flightDone = flyLogo({
        from,
        to: { x: r.x + r.width / 2, y: r.y + r.height / 2 },
        // The slot reserves a 54px-tall square; match it (width is the
        // panel's full width, not the logo size).
        targetSize: r.height || 54,
        parent: overlay,
        slot: logoSlot,
      });
    }
  }

  /**
   * Turn the start reel on generated words as soon as the overlay is up,
   * so the machine reads as live while the picker works. It spins up
   * (speeds into its cadence) rather than starting at full speed. The
   * goal reel stays idle: begin() starts it only once the start has
   * landed.
   */
  function prespin() {
    if (dismissed) return;
    prespun = true;
    const id = runId;
    (async () => {
      await flightDone; // never spin before the logo lands
      // The sequence may have been cancelled while the logo flew (e.g.
      // the picker errored): spinning now would restart the reels — and
      // their sound loop — after cancel() already stopped them.
      if (id !== runId) return;
      startRow.reel.spin();
    })();
  }

  /**
   * Run the landing sequence: the start reel decelerates and lands as
   * soon as its title is known (no extra pause), the goal reel then
   * starts spinning and keeps running on generated words until its title
   * arrives (via the `goal` argument or a later `setGoal()`), then lands
   * the same way. The overlay fades away once both have landed.
   * Fire-and-forget.
   *
   * @param {string} start
   * @param {string | null} goal
   */
  async function begin(start, goal) {
    const id = ++runId;
    if (dismissed) {
      overlay.hidden = true;
      onDone?.();
      return;
    }
    show();
    disarmSlow(); // the start is known: the pick phase ended

    await flightDone; // the reels never start before the logo lands
    if (id !== runId) return;
    const preSpun = prespun;
    prespun = false;
    if (!preSpun) startRow.reel.spin();

    // The start lands the moment it is known.
    await startRow.reel.land(start);
    if (id !== runId) return;
    heading.textContent = t('andYourGoal');

    // Only now does the goal reel start turning — until its title lands.
    goalRow.reel.spin();

    let g = goal ?? pendingGoal;
    pendingGoal = null;
    if (!g) {
      // The goal walk is the second slow phase: show the stage at once,
      // and the slow hint after 5s.
      stage.hidden = false;
      armSlow();
      g = await new Promise((resolve) => {
        goalWaiter = resolve;
      });
      stage.hidden = true;
      disarmSlow();
      goalWaiter = null;
    }
    if (id !== runId || !g) return;
    await goalRow.reel.land(g);
    if (id !== runId) return;

    await wait(700);
    if (id !== runId) return;
    overlay.hidden = true;
    onDone?.();
  }

  /** Deliver the goal title late (begin() was called without one). */
  function setGoal(goal) {
    if (goalWaiter) goalWaiter(goal);
    else pendingGoal = goal;
  }

  /** Hide the overlay and stop any running reels. */
  function cancel() {
    dismissed = true;
    runId++;
    prespun = false;
    disarmSlow();
    stage.hidden = true;
    cancelButton.hidden = true;
    startRow.reel.stop();
    goalRow.reel.stop();
    if (goalWaiter) goalWaiter(null);
    goalWaiter = null;
    pendingGoal = null;
    overlay.hidden = true;
    onDone?.();
  }

  /** True while the intro overlay is up. */
  function isActive() {
    return !overlay.hidden;
  }

  return {
    overlay,
    show,
    begin,
    setGoal,
    prespin,
    cancel,
    reset,
    isActive,
  };
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
