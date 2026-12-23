import { loadGame, loadStats, loadHistory } from '../services/storage.js';
import { getSummary, setWikiLang } from '../services/wikipedia.js';
import { t, onLangChange, settingsText } from '../services/i18n.js';
import { playStart, playResume, playBell, playDuck } from '../services/audio.js';
import { createWordmark, logoSvgString } from '../ui/logo.js';
import { createVolumeControl } from '../ui/volume-control.js';
import { createLangPicker } from '../ui/lang-picker.js';
import { createThemeToggle } from '../ui/theme-toggle.js';
import { createGithubLink } from '../ui/github-link.js';
import { createDifficultyPicker } from '../ui/difficulty-picker.js';
import { createStartThemeSelect } from '../ui/start-theme-select.js';
import { createEraseDataButton } from '../ui/erase-data.js';
import { showToast } from '../ui/toast.js';
import { onKonamiUnlock, isKonamiUnlocked } from '../ui/konami.js';

/**
 * Main menu: logo, tagline, resume card (when a game is in progress),
 * start/resume actions, lifetime stats and the volume control.
 *
 * @param {{ go: (name: string, params?: object) => void }} router
 */
export function createMenuScreen(router) {
  // Dev aids only appear once the Konami code is entered (per session).
  // Subscribed at factory scope: render() runs on every visit.
  let devEls = [];
  onKonamiUnlock((unlocked) => {
    for (const el of devEls) el.hidden = !unlocked;
  });

  // Language changes re-render the menu in place (the picker lives here).
  // An in-progress game is NOT translated: say so in a passing toast.
  onLangChange(() => {
    if (loadGame())
      showToast(t('notTranslatedBody'), 4000, { warning: true });
    router.go('menu');
  });

  return {
    name: 'menu',

    render() {
      const el = document.createElement('main');
      el.className = 'screen screen-menu';

      const logo = createWordmark({ width: 300 });
      // A little easter-egg chime when the globe is tapped. The wordmark
      // is one wide SVG, so map the click into the root viewBox (320×190)
      // via the SVG's layout box and test the globe's circle — center
      // (160, 54), r ≈ 50.6 in those units. No getScreenCTM: nested-svg
      // CTMs are engine-quirky; the layout box is rock solid. The float
      // bob (≤6px) is ignored on purpose.
      logo.addEventListener('click', (e) => {
        const svg = logo.querySelector('svg');
        if (!svg) return;
        const r = svg.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const lx = ((e.clientX - r.left) / r.width) * 320;
        const ly = ((e.clientY - r.top) / r.height) * 190;
        if (Math.hypot(lx - 160, ly - 54) <= 52) {
          // 1% of bell clicks come out as a duck. 🦆
          if (Math.random() < 0.01) playDuck();
          else playBell();
        }
      });
      // Top-left corner: language picker; erase control sits bottom-right;
      // GitHub mark + theme toggle + volume share the top-right corner.
      const corner = document.createElement('div');
      corner.className = 'menu-corner';
      corner.append(createLangPicker());
      const volume = createVolumeControl();
      const topRight = document.createElement('div');
      topRight.className = 'menu-topright';
      topRight.append(createGithubLink(), createThemeToggle(), volume.element);

      // Bottom-left corner: the vibecoded signature + MIT license.
      const footer = document.createElement('div');
      footer.className = 'menu-footer';
      const cred = document.createElement('span');
      cred.textContent = t('vibecoded');
      const lic = document.createElement('a');
      lic.className = 'menu-footer-link';
      lic.href = 'https://opensource.org/licenses/MIT';
      lic.target = '_blank';
      lic.rel = 'noopener';
      lic.textContent = t('mitLicense');
      footer.append(cred, document.createTextNode(' · '), lic);

      // Semver from package.json, compiled in by scripts/build.mjs
      // (absent in dev).
      const version =
        typeof __MAZEPEDIA_VERSION__ !== 'undefined'
          ? __MAZEPEDIA_VERSION__
          : null;
      if (version) {
        const ver = document.createElement('span');
        ver.className = 'menu-footer-version';
        ver.textContent = ` · V${version}`;
        footer.append(ver);
      }

      el.append(corner, topRight, hero(logo), createEraseDataButton(), footer);

      const saved = loadGame();

      const split = document.createElement('div');
      split.className = 'menu-split';

      // Left column: new game.
      const colNew = document.createElement('section');
      colNew.className = 'menu-col menu-col-new';

      const newTitle = document.createElement('h2');
      newTitle.className = 'menu-col-title';
      newTitle.textContent = t('newGame');

      const newDesc = document.createElement('p');
      newDesc.className = 'menu-col-desc';
      newDesc.textContent = t('newGameDesc');

      const startButton = makeButton(t('startPlaying'), 'btn btn-primary', () => {
        playStart();
        const r = logo.getBoundingClientRect();
        router.go('game', {
          logoFrom: { x: r.x, y: r.y, w: r.width, h: r.height },
        });
      });

      colNew.append(
        newTitle,
        newDesc,
        createDifficultyPicker(),
        createStartThemeSelect(),
        startButton,
      );

      // DEV AID: open any Wikipedia page (title or full URL) to check it
      // loads and renders properly. Same Konami gate; delete before
      // shipping.
      const debugRow = document.createElement('div');
      debugRow.className = 'dev-debug-row';
      const debugInput = document.createElement('input');
      debugInput.className = 'dev-debug-input';
      debugInput.type = 'text';
      debugInput.placeholder = 'Wikipedia title or URL';
      const debugOpen = makeButton('Open page', 'btn btn-sm', () => {
        const title = parseWikiInput(debugInput.value);
        if (!title) return;
        playStart();
        router.go('game', { debugTitle: title });
      });
      debugInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') debugOpen.click();
      });
      debugRow.append(debugInput, debugOpen);
      debugRow.hidden = !isKonamiUnlocked();
      colNew.append(debugRow);
      devEls = [debugRow];

      // Right column: resume, with the in-progress preview when present.
      const colResume = document.createElement('section');
      colResume.className = 'menu-col menu-col-resume';

      const resumeTitle = document.createElement('h2');
      resumeTitle.className = 'menu-col-title';
      resumeTitle.textContent = t('resume');

      if (saved) {
        const { card, stepsChip } = buildResumeCard(saved);

        const head = document.createElement('div');
        head.className = 'menu-col-head';
        head.append(resumeTitle, stepsChip);
        const savedSettings = settingsText(saved.difficulty, saved.theme);
        if (savedSettings) {
          const chip = document.createElement('span');
          chip.className = 'chip';
          chip.textContent = savedSettings;
          head.append(chip);
        }

        colResume.append(
          head,
          card,
          makeButton(t('resumeGame'), 'btn', () => {
            playResume();
            const r = logo.getBoundingClientRect();
            router.go('game', {
              resume: true,
              logoFrom: { x: r.x, y: r.y, w: r.width, h: r.height },
            });
          }),
        );
      } else {
        colResume.append(resumeTitle);
        const none = document.createElement('p');
        none.className = 'menu-col-desc';
        none.textContent = t('noGame');
        colResume.append(none);
      }

      split.append(colNew, colResume);
      el.append(split);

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

      // Bottom of the menu: previous games, newest first, each replayable.
      // The in-progress game is omitted — the Resume card above already
      // shows it; it only joins history once won or given up.
      const history = loadHistory().filter((rec) => rec.won !== null);
      if (history.length > 0) {
        const histSec = document.createElement('section');
        histSec.className = 'menu-history';

        const histTitle = document.createElement('h2');
        histTitle.className = 'menu-col-title';
        histTitle.textContent = t('previousGames');
        histSec.append(histTitle);

        const list = document.createElement('ul');
        list.className = 'history-list';
        for (const rec of history) {
          const li = document.createElement('li');
          li.className = 'history-row';

          const info = document.createElement('div');
          info.className = 'history-info';

          const pair = document.createElement('p');
          pair.className = 'history-pair';
          pair.textContent = `${rec.start} → ${rec.goal}`;

          const meta = document.createElement('span');
          meta.className = 'history-meta';
          const outcome =
            rec.won === true
              ? t('won')
              : rec.won === false
                ? t('gaveUp')
                : t('inProgress');
          meta.textContent =
            `${rec.steps} ${t('stepsN', { n: rec.steps })} · ${outcome}` +
            (settingsText(rec.difficulty, rec.theme)
              ? ` · ${settingsText(rec.difficulty, rec.theme)}`
              : '');

          info.append(pair, meta);
          li.append(
            info,
            makeButton(t('replay'), 'btn btn-sm', () => {
              playStart();
              router.go('game', {
                replay: {
                  start: rec.start,
                  goal: rec.goal,
                  recId: rec.id,
                  lang: rec.lang ?? 'en',
                },
              });
            }),
          );
          list.append(li);
        }
        histSec.append(list);
        el.append(histSec);
      }

      return el;
    },
  };
}

function makeButton(label, className, onClick) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.textContent = label;
  button.addEventListener('click', onClick);
  return button;
}

/** Hero block: the wordmark logo (globe + MazepediA) and tagline. */
function hero(logoEl) {
  const el = document.createElement('header');
  el.className = 'menu-hero';

  const tagline = document.createElement('p');
  tagline.className = 'tagline';
  tagline.textContent = t('tagline');

  el.append(logoEl, tagline);
  return el;
}

/**
 * Normalize dev-input (article title or full Wikipedia URL) to an article
 * title, or null when it isn't a readable Wikipedia article URL.
 */
function parseWikiInput(raw) {
  const t = raw.trim();
  if (!t) return null;
  if (/^https?:\/\//i.test(t)) {
    try {
      const u = new URL(t);
      if (
        u.hostname.endsWith('wikipedia.org') &&
        u.pathname.startsWith('/wiki/')
      ) {
        return decodeURIComponent(u.pathname.slice('/wiki/'.length)).replace(
          /_/g,
          ' ',
        );
      }
    } catch {
      return null;
    }
    return null;
  }
  return t.replace(/_/g, ' ');
}

/**
 * Resume card: start, goal and current page rows, with short excerpts
 * fetched from Wikipedia's summary API. Also returns the steps chip,
 * which the column header places next to the "Resume" title.
 *
 * @param {{ start: string, goal: string, history: string[] }} saved
 * @returns {{ card: HTMLElement, stepsChip: HTMLElement }}
 */
function buildResumeCard(saved) {
  const current = saved.history.at(-1);
  const steps = saved.history.length - 1;
  // Excerpts come from the edition the saved titles belong to.
  setWikiLang(saved.lang ?? 'en');

  const card = document.createElement('section');
  card.className = 'resume-card';

  const stepsChip = document.createElement('span');
  stepsChip.className = 'chip';
  const stepsValue = document.createElement('strong');
  stepsValue.textContent = String(steps);
  stepsChip.append(t('stepsLabel'), stepsValue);

  // Dev-inspection sessions have no goal; don't render a "null" row.
  // Still on the start article (0 steps): START already says it, so
  // skip the duplicate "You are here" row.
  const rows = [[t('startRow'), saved.start]];
  if (saved.goal) rows.push([t('goalRow'), saved.goal]);
  if (current !== saved.start) rows.push([t('youAreHere'), current]);

  for (const [label, title] of rows) {
    const row = document.createElement('div');
    row.className = 'resume-row';

    const titleRow = document.createElement('div');
    const labelEl = document.createElement('span');
    labelEl.className = 'resume-label';
    labelEl.textContent = label;
    const titleEl = document.createElement('strong');
    titleEl.textContent = title;
    titleRow.append(labelEl, titleEl);

    // While the excerpt loads, show a small spinning logo instead of "…".
    const desc = document.createElement('p');
    desc.className = 'resume-desc resume-desc-loading';
    desc.innerHTML = logoSvgString();
    fillExcerpt(desc, title);

    row.append(titleRow, desc);
    card.append(row);
  }

  return { card, stepsChip };
}

/** Fill a description element with the article excerpt; silent on failure. */
async function fillExcerpt(descEl, title) {
  try {
    const { extract } = await getSummary(title);
    // Drop the loading styles first: their display:flex would disable
    // the .resume-desc 2-line clamp and let the full excerpt show.
    descEl.classList.remove('resume-desc-loading');
    descEl.textContent = extract || t('noSummary');
  } catch {
    descEl.remove();
  }
}
