import { createLogo } from '../ui/logo.js';
import { createThemeToggle } from '../ui/theme-toggle.js';
import { createGithubLink } from '../ui/github-link.js';
import { loadStats } from '../services/storage.js';
import { playStart, playWin } from '../services/audio.js';
import { onKonamiInput } from '../ui/konami.js';
import { t } from '../services/i18n.js';

/**
 * Win screen: shown when the player reaches the goal article. Flat and
 * borderless like the menu: hero (logo + title), route rows, actions.
 *
 * Receives `{ start, goal, steps, history, path }` through the router.
 * `path` is the route the picker walked at game start, revealed by the
 * Konami code (same testing aid as in-game).
 */

/**
 * @param {{ go: (name: string, params?: object) => void }} router
 */
// Konami overlay refs: module-level so showKonamiRoute (below) can reach
// them; the screen factory is instantiated once per app.
let konamiOverlay = null;
let konamiBody = null;

export function createWinScreen(router) {
  // Esc dismisses the Konami overlay (it has no focus trap of its own).
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && konamiOverlay) konamiOverlay.hidden = true;
  });

  // Konami testing aid: the picker's proved route, hidden by default.
  // Subscribed at factory scope: render() runs on every visit.
  let konamiParams = null;
  onKonamiInput(() => {
    if (konamiOverlay && konamiParams) showKonamiRoute(konamiParams);
  });

  return {
    name: 'win',

    /** @param {{ start: string, goal: string, steps: number }} params */
    render(params = {}) {
      playWin(); // fanfare the moment the screen appears

      const el = document.createElement('main');
      el.className = 'screen screen-win';

      // Hero: logo + title + tagline (same shape as the menu's).
      const hero = document.createElement('header');
      hero.className = 'menu-hero';

      const title = document.createElement('h1');
      title.className = 'win-title';
      title.textContent = t('youWin');

      hero.append(createLogo(), title);
      el.append(hero);

      // The whole path taken, start → goal, as a flat numbered list.
      const path = params.history?.length ? params.history : [params.start, params.goal];
      const pathTitle = document.createElement('h2');
      pathTitle.className = 'win-path-title';
      pathTitle.textContent = t('yourRoute');

      const list = document.createElement('ol');
      list.className = 'win-path';
      for (const [i, step] of path.entries()) {
        const li = document.createElement('li');
        li.textContent = step;
        if (i === path.length - 1) li.classList.add('is-goal');
        list.append(li);
      }

      const pathWrap = document.createElement('section');
      pathWrap.className = 'win-path-wrap';
      pathWrap.append(pathTitle, list);
      el.append(pathWrap);

      const actions = document.createElement('div');
      actions.className = 'win-actions';

      const playAgain = document.createElement('button');
      playAgain.className = 'btn btn-primary';
      playAgain.textContent = t('playAgain');
      playAgain.addEventListener('click', () => {
        playStart();
        router.go('game');
      });

      const menu = document.createElement('button');
      menu.className = 'btn';
      menu.textContent = t('backToMenuBtn');
      menu.addEventListener('click', () => router.go('menu'));

      actions.append(playAgain, menu);
      el.append(actions);

      // GitHub mark + theme toggle pinned top-right, like the menu's.
      const themeCorner = document.createElement('div');
      themeCorner.className = 'theme-corner';
      themeCorner.append(createGithubLink(), createThemeToggle());
      el.append(themeCorner);

      // Always-present hidden info (click-to-reveal): the picker's
      // chosen path and the step count, as two separate texts for
      // players who want to look after beating the game.
      const hiddenWrap = document.createElement('div');
      hiddenWrap.className = 'win-hidden';
      const hiddenBtn = document.createElement('button');
      hiddenBtn.className = 'btn btn-sm';
      hiddenBtn.textContent = t('efficientPath');
      const hiddenTexts = document.createElement('div');
      hiddenTexts.className = 'win-hidden-texts';
      hiddenTexts.hidden = true;
      const pathText = document.createElement('p');
      pathText.textContent = params.path?.length
        ? params.path.join(' → ')
        : t('noRoute');
      const stepsText = document.createElement('p');
      stepsText.textContent = t('stepsTaken', { n: params.steps ?? t('dash') });
      hiddenTexts.append(pathText, stepsText);
      hiddenBtn.addEventListener('click', () => {
        hiddenTexts.hidden = !hiddenTexts.hidden;
        hiddenBtn.textContent = hiddenTexts.hidden
          ? t('efficientPath')
          : t('hideEfficientPath');
      });
      hiddenWrap.append(hiddenBtn, hiddenTexts);
      el.append(hiddenWrap);

      // Konami testing aid overlay (hidden until the code is typed).
      konamiParams = params;
      const konami = document.createElement('div');
      konami.className = 'konami-overlay';
      konami.hidden = true;
      const konamiCard = document.createElement('div');
      konamiCard.className = 'konami-card';
      const konamiTitle = document.createElement('h2');
      konamiTitle.className = 'konami-title';
      konamiTitle.textContent = t('konamiTitle');
      konamiBody = document.createElement('div');
      konamiBody.className = 'konami-body';
      const konamiClose = document.createElement('button');
      konamiClose.className = 'btn btn-sm';
      konamiClose.textContent = t('close');
      konamiClose.addEventListener('click', () => {
        konami.hidden = true;
      });
      konamiCard.append(konamiTitle, konamiBody, konamiClose);
      konami.append(konamiCard);
      konamiOverlay = konami;
      el.append(konami);

      // Lifetime stats footer, same as the menu's.
      const stats = loadStats();
      if (stats.gamesStarted > 0) {
        const footer = document.createElement('p');
        footer.className = 'menu-stats';
        const best =
          stats.bestSteps == null
            ? t('dash')
            : t('bestStepsN', { n: stats.bestSteps });
        footer.textContent = t('statLine', {
          games: stats.gamesStarted,
          wins: stats.wins,
          best,
        });
        el.append(footer);
      }

      return el;
    },
  };
}

/**
 * Konami testing aid: show the route the pair picker proved at game
 * start. No scanning: the chain is already in the screen's params.
 */
function showKonamiRoute(params) {
  // Hidden text #2: the step count of the finished game.
  const steps = document.createElement('p');
  steps.className = 'konami-note';
  steps.textContent = t('stepsTaken', { n: params.steps ?? t('dash') });

  const path = params.path;
  if (!path || path.length < 2) {
    const missing = document.createElement('p');
    missing.className = 'konami-note';
    missing.textContent = t('noRoute');
    konamiBody.replaceChildren(missing, steps);
    konamiOverlay.hidden = false;
    return;
  }
  const list = document.createElement('ol');
  path.forEach((step, i) => {
    const li = document.createElement('li');
    li.textContent = step;
    if (i === path.length - 1) li.classList.add('is-goal');
    list.append(li);
  });
  const clicks = path.length - 1;
  const note = document.createElement('p');
  note.className = 'konami-note';
  note.textContent = t('konamiNote', { clicks });
  konamiBody.replaceChildren(list, note, steps);
  konamiOverlay.hidden = false;
}

