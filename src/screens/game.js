import { createGameEngine } from '../game/engine.js';
import { parseArticleTitle } from '../game/links.js';
import { wikiHost } from '../services/wikipedia.js';
import { t, settingsText } from '../services/i18n.js';
import { playStep, playToMenu } from '../services/audio.js';
import { onKonamiInput } from '../ui/konami.js';
import { articleFragment, applyThemeContrastPass } from '../ui/article-view.js';
import { createGoalPreview } from '../ui/goal-preview.js';
import { createSlotIntro } from '../ui/slot-intro.js';
import { createLoadingScreen } from '../ui/loading-screen.js';
import { flyLogo } from '../ui/logo-flight.js';
import { createLogo } from '../ui/logo.js';
import { createThemeToggle } from '../ui/theme-toggle.js';
import { createGithubLink } from '../ui/github-link.js';

/**
 * Game screen.
 *
 * Thin view layer on top of the game engine: renders the state it receives
 * (HUD, notices, article) and forwards user actions (link clicks, back,
 * new game) to the engine.
 *
 * @param {{ go: (name: string, params?: object) => void }} router
 */
export function createGameScreen(router) {
  /** Screen elements referenced by the render flow. */
  let hudStart, hudGoal, hudSteps, hudSettings, hudSettingsChip, statusEl, articleEl, articleTitle;
  let backButton;

  /** Last rendered page title, used to scroll back to the top on page change. */
  let lastTitle = null;

  /** True while a fresh game's slot-machine intro is pending. */
  let introArmed = false;

  /** True once the intro has been given the game's goal title. */
  let goalSent = false;

  /** Menu hero logo rect for the new game's intro flight (if any). */
  let pendingLogoFrom = null;

  /** True while a resumed game is loading its saved page. */
  let resumeLoading = false;

  /** True once the resume loader's hide sequence has been queued. */
  let resumeDone = false;

  /** True while a link-navigation loader (blurred page) is up. */
  let navLoading = false;

  /** True while the dev page-inspection loader (spinning logo) is up. */
  let devLoading = false;

  /** Konami debug overlay (route found at game start), assigned in render(). */
  let konamiOverlay = null;

  /** Image lightbox, assigned in render(). */
  let lightboxEl = null;

  // Esc dismisses the overlays that have no focus trap of their own
  // (the goal preview and erase dialogs register their own handlers).
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (lightboxEl) lightboxEl.hidden = true;
    if (konamiOverlay) konamiOverlay.hidden = true;
  });

  // Testing aid: the Konami code reveals the route found at game start.
  onKonamiInput(() => {
    if (konamiOverlay) showKonamiRoute();
  });

  const engine = createGameEngine({ onChange: render });

  const preview = createGoalPreview({
    fetchArticle: (title) => engine.fetchArticle(title),
  });

  const intro = createSlotIntro({
    // While the intro overlay is up the screen is fully hidden; render it
    // fresh once the reels land (the heavy article insert used to run mid-
    // spin and stall the reel timers, cutting the slowdown short).
    onDone: () => render(engine.getState()),
    // Cancel abandons the intro and returns to the main menu (the pick
    // may still finish in the background, leaving a resumable game).
    onCancel: () => {
      playToMenu();
      router.go('menu');
    },
  });
  const loading = createLoadingScreen();

  const screen = {
    name: 'game',

    render() {
      const el = document.createElement('main');
      el.className = 'screen screen-game';

      // --- Sticky HUD: race info + controls ---
      const hud = document.createElement('header');
      hud.className = 'game-hud';

      const race = document.createElement('div');
      race.className = 'hud-race';

      const startChip = document.createElement('span');
      startChip.className = 'chip';
      hudStart = document.createElement('strong');
      startChip.append(t('startChip'), hudStart);

      const arrow = document.createElement('span');
      arrow.className = 'hud-arrow';
      arrow.textContent = '→';

      const goalChip = document.createElement('button');
      goalChip.type = 'button';
      goalChip.className = 'chip chip-goal';
      goalChip.title = t('previewGoal');
      hudGoal = document.createElement('strong');
      const previewHint = document.createElement('span');
      previewHint.className = 'preview-hint';
      previewHint.textContent = t('previewShort');
      goalChip.append(t('goalChip'), hudGoal, previewHint);
      goalChip.addEventListener('click', () =>
        preview.open(engine.getState().goal),
      );

      race.append(startChip, arrow, goalChip);

      const stepsChip = document.createElement('span');
      stepsChip.className = 'chip';
      hudSteps = document.createElement('strong');
      hudSteps.textContent = '0';
      stepsChip.append(t('stepsLabel'), hudSteps);

      // Difficulty · theme of this game (hidden for old saves / dev opens).
      const settingsChip = document.createElement('span');
      settingsChip.className = 'chip';
      hudSettingsChip = settingsChip;
      hudSettings = document.createElement('strong');
      settingsChip.append(hudSettings);
      settingsChip.hidden = true;

      // "Back to the menu" — shared by the HUD logo and the Menu button.
      const goMenu = () => {
        playToMenu();
        router.go('menu');
      };

      const actions = document.createElement('div');
      actions.className = 'hud-actions';
      backButton = makeButton(t('back'), () => engine.back());
      backButton.disabled = true;
      actions.append(
        backButton,
        makeButton(t('menuBtn'), goMenu),
        createGithubLink(),
        createThemeToggle(),
      );

      const hudInner = document.createElement('div');
      hudInner.className = 'hud-inner';
      const hudLogo = createLogo({ size: 42 });
      hudLogo.classList.add('hud-logo');
      hudLogo.title = t('backToMenu');
      hudLogo.setAttribute('role', 'button');
      hudLogo.tabIndex = 0;
      hudLogo.setAttribute('aria-label', t('backToMenu'));
      hudLogo.addEventListener('click', goMenu);
      hudLogo.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          goMenu();
        }
      });
      hudInner.append(hudLogo, race, stepsChip, settingsChip, actions);
      hud.append(hudInner);

      // --- Transient status line (loading / notices / errors) ---
      statusEl = document.createElement('p');
      statusEl.className = 'game-status';
      statusEl.hidden = true;

      // --- Article container ---
      articleEl = document.createElement('div');
      articleEl.className = 'article';

      // Wikipedia's article HTML has no <h1> (the title lives in the skin),
      // so we render it ourselves from the current page title.
      articleTitle = document.createElement('h1');
      articleTitle.className = 'article-title';

      // Click routing inside the article: links in figure captions
      // navigate; clicking an image (even inside a thumbnail link)
      // expands it in the lightbox; every other link navigates.
      articleEl.addEventListener('click', (event) => {
        const captionLink = event.target.closest('figcaption a, .thumb-caption a');
        if (captionLink) {
          if (captionLink.target === '_blank') return; // e.g. map fallback
          event.preventDefault();
          const href = captionLink.getAttribute('href');
          if (parseArticleTitle(href, lastTitle)) playStep();
          engine.visit(href);
          return;
        }
        const fig = event.target.closest('figure');
        const img =
          event.target.closest('img') ??
          (fig && !event.target.closest('a') ? fig.querySelector('img') : null);
        if (img) {
          event.preventDefault();
          lightboxImg.src = img.currentSrc || img.src;
          lightboxImg.alt = img.alt ?? '';
          lightbox.hidden = false;
          return;
        }
        const link = event.target.closest('a');
        if (!link) return;
        if (link.target === '_blank') return; // e.g. map fallback: open a tab
        event.preventDefault();
        const href = link.getAttribute('href');
        if (parseArticleTitle(href, lastTitle)) playStep();
        engine.visit(href);
      });

      // Kartographer maps are hotlink-protected on some origins; if the
      // static map image fails, offer a link to Wikipedia's map page.
      articleEl.addEventListener('error', onArticleImageError, true);

      const body = document.createElement('div');
      body.className = 'game-body';
      body.append(statusEl, articleEl);

      // --- Konami debug overlay: shortest route, hidden by default ---
      const konami = document.createElement('div');
      konami.className = 'konami-overlay';
      konami.hidden = true;
      const konamiCard = document.createElement('div');
      konamiCard.className = 'konami-card';
      const konamiTitle = document.createElement('h2');
      konamiTitle.className = 'konami-title';
      konamiTitle.textContent = t('konamiTitle');
      const konamiBody = document.createElement('div');
      konamiBody.className = 'konami-body';
      const konamiClose = makeButton(t('close'), () => {
        konami.hidden = true;
      });
      konamiCard.append(konamiTitle, konamiBody, konamiClose);
      konami.append(konamiCard);
      konamiOverlay = konami;

      // --- Image lightbox: click any article image to expand it ---
      const lightbox = document.createElement('div');
      lightbox.className = 'lightbox';
      lightbox.hidden = true;
      lightboxEl = lightbox;
      lightbox.title = 'Click to close';
      const lightboxImg = document.createElement('img');
      lightbox.append(lightboxImg);
      lightbox.addEventListener('click', () => {
        lightbox.hidden = true;
      });

      el.append(
        hud,
        body,
        intro.overlay,
        loading.overlay,
        preview.overlay,
        konami,
        lightbox,
      );
      return el;
    },

    mount(params) {
      if (params?.replay) {
        // Previous pair from the menu history: no intro, no resume
        // loader — the blurred link-navigation loader covers the fetch.
        introArmed = false;
        resumeLoading = false;
        engine.replayPair(
          params.replay.start,
          params.replay.goal,
          params.replay.recId,
          params.replay.lang ?? 'en',
        );
      } else if (params?.resume) {
        resumeLoading = true;
        resumeDone = false;
        engine.resume(); // synchronously emits 'loading' (overlay is up)
        startLogoFlight(params.logoFrom);
      } else if (params?.debugTitle) {
        // DEV AID: inspect an arbitrary page — plain loading screen, no
        // intro, no logo flight. Delete with the menu's dev row.
        introArmed = false;
        resumeLoading = true;
        resumeDone = false;
        devLoading = true;
        engine.inspectTitle(params.debugTitle);
      } else {
        introArmed = true;
        pendingLogoFrom = params?.logoFrom ?? null;
        intro.reset();
        engine.newGame({ testClosePair: !!params?.test });
      }
    },
  };

  /**
   * Fly the menu's hero logo to the loading spinner's spot and start it
   * spinning there (the ring itself is hidden the moment the flight
   * begins). Skipped when the source rect is missing.
   */
  function startLogoFlight(from) {
    if (!from) return;
    const spinner = document.querySelector('.loading-spinner');
    if (!spinner) return;

    const r = spinner.getBoundingClientRect();
    spinner.style.display = '';
    spinner.style.visibility = 'hidden';
    flyLogo({
      from,
      to: { x: r.x + r.width / 2, y: r.y + r.height / 2 },
      targetSize: 42, // the ring's size, so the column keeps its shape
      parent: loading.overlay,
      slot: spinner,
    });
  }

  function makeButton(label, onClick) {
    const button = document.createElement('button');
    button.className = 'btn btn-sm';
    button.textContent = label;
    button.addEventListener('click', onClick);
    return button;
  }

  /** Viewport rect of the HUD logo: intro-flight source on the game screen. */
  function hudLogoFrom() {
    const el = document.querySelector('.hud-logo');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  }

  /**
   * Konami testing aid: show the route the pair picker proved at game
   * start — the concrete chain of clickable links the goal was chosen
   * from. No scanning: the chain is already in the game state.
   */
  function showKonamiRoute() {
    const { path } = engine.getState();
    const body = konamiOverlay.querySelector('.konami-body');

    konamiOverlay.hidden = false;
    if (!path || path.length < 2) {
      body.textContent = t('noRoute');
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
    body.replaceChildren(list, note);
  }

  /**
   * Style links the game rules forbid (namespace pages, external sites,
   * same-page anchors) as plain text, so nothing looks clickable that
   * isn't.
   */
  function markDeadLinks(root, baseTitle) {
    for (const a of root.querySelectorAll('a[href]')) {
      if (a.target === '_blank') continue; // e.g. map fallback opens a tab
      const title = parseArticleTitle(a.getAttribute('href'), baseTitle);
      if (!title || title === baseTitle) a.classList.add('link-dead');
    }
  }

  /** Replace a failed kartographer map image with a link to Wikipedia. */
  function onArticleImageError(event) {
    const img = event.target;
    if (img.tagName !== 'IMG') return;
    const anchor = img.closest('a.mw-kartographer-map');
    if (!anchor) return;

    const box = document.createElement('div');
    box.className = 'map-fallback';
    const link = document.createElement('a');
    link.href = `${wikiHost()}${anchor.getAttribute('href') ?? ''}`;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = t('viewMap');
    box.append(link);
    img.replaceWith(box);
  }

  /**
   * Render an engine state snapshot.
   * @param {import('../game/engine.js').GameState} state
   */
  function render(state) {
    // Slot-machine intro: armed on a fresh game; the logo flies to the
    // top of the panel and the reels only begin once it has landed.
    if (introArmed) {
      resumeLoading = false;
      loading.hide(true);
      if (state.status === 'error') {
        introArmed = false;
        intro.cancel();
      } else if (state.start) {
        introArmed = false;
        goalSent = !!state.goal;
        intro.show({ from: pendingLogoFrom ?? hudLogoFrom() });
        intro.begin(state.start, state.goal);
      } else {
        goalSent = false;
        intro.show({ from: pendingLogoFrom ?? hudLogoFrom() });
        intro.prespin(); // reels turn on generated words while we pick
      }
    } else if (intro.isActive()) {
      // Intro is up: feed it the goal once the picker finds it, and bail
      // out if the game errored out from under the reels.
      if (!goalSent && state.goal) {
        goalSent = true;
        intro.setGoal(state.goal);
      }
      if (state.status === 'error') {
        introArmed = false;
        intro.cancel();
      }
    } else if (resumeLoading && !resumeDone) {
      // Dedicated loading screen while the resumed page is fetched.
      // Dedicated loading screen while the resumed page is fetched;
      // the dev inspection loader shows the spinning logo, not the ring.
      if (state.status === 'loading') {
        loading.show(devLoading ? { logo: true } : undefined);
      } else {
        resumeDone = true;
        loading.hide();
      }
    } else if (state.status === 'loading') {
      // Link navigation: the current page blurs behind a spinning logo
      // that flies in from the HUD logo's spot.
      if (!navLoading) {
        navLoading = true;
        // The loader's centered spinning logo covers the fetch; no
        // flight needed (it would land too late on short navigations).
        loading.show({ blur: true });
      }
    } else if (navLoading) {
      navLoading = false;
      loading.hide();
    }

    // The opaque intro overlay hides everything: skip all screen work so
    // the main thread stays free for the reels; onDone re-renders after.
    if (intro.isActive()) return;

    hudStart.textContent = state.start || '…';
    hudGoal.textContent = state.goal || '…';
    hudSteps.textContent = String(Math.max(state.history.length - 1, 0));
    const settings = settingsText(state.difficulty, state.theme);
    hudSettingsChip.hidden = !settings;
    if (settings) hudSettings.textContent = settings;

    backButton.disabled = state.history.length <= 1 || state.status !== 'playing';

    // Status line: loading indicator, or the latest notice.
    const message =
      state.status === 'loading'
        ? { kind: 'info', text: t('loading') }
        : state.notice;
    statusEl.hidden = !message;
    statusEl.textContent = message?.text ?? '';
    statusEl.classList.toggle('is-loading', state.status === 'loading');
    statusEl.classList.toggle('status-error', message?.kind === 'error');

    // Article body (only re-rendered when fresh HTML arrives).
    const current = state.history.at(-1) ?? null;
    articleTitle.textContent = current ?? '';
    articleTitle.hidden = !current;
    document.title = current ? `${current} — Mazepedia` : 'Mazepedia';

    if (state.html) {
      const frag = articleFragment(state.html);
      markDeadLinks(frag, current);
      articleEl.replaceChildren(articleTitle, frag);
      applyThemeContrastPass(articleEl); // after attach: computed styles
    } else if (state.status !== 'loading') {
      articleEl.replaceChildren(articleTitle);
    }

    // When the visited page changes, bring the reader back to the top.
    // Scroll the title itself (not the container) so its scroll-margin
    // parks it below the sticky HUD instead of under it.
    if (current && current !== lastTitle) {
      lastTitle = current;
      articleTitle.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    if (state.status === 'won') {
      router.go('win', {
        start: state.start,
        goal: state.goal,
        steps: state.history.length - 1,
        history: [...state.history],
        path: state.path ?? null,
      });
    }
  }

  return screen;
}
