import { t } from '../services/i18n.js';
import {
  loadStartTheme,
  saveStartTheme,
  START_THEMES,
} from '../services/storage.js';
import { playThemePick } from '../services/audio.js';

/**
 * Start-theme carousel: one emoji card per topic in a snap-scrolling row —
 * click to pick (the active card wears the accent), swipe on touch, and
 * arrows appear when the row overflows (narrow screens). 'random'
 * (default) keeps the plain random start; the theme list grows over time
 * (see START_THEMES / THEME_PORTALS). Labels follow the `theme<Name>` i18n
 * key convention; emojis are language-independent.
 */

const EMOJI = {
  random: '🎲',
  music: '🎵',
  games: '🎮',
  science: '🔬',
  history: '📜',
  soccer: '⚽',
  cinema: '🎬',
  politics: '🏛️',
  religion: '🕊️',
};

/** @returns {HTMLElement} */
export function createStartThemeSelect() {
  const wrap = document.createElement('div');
  wrap.className = 'start-theme';

  const label = document.createElement('span');
  label.className = 'start-theme-label';
  label.textContent = t('theme');

  const track = document.createElement('div');
  track.className = 'carousel-track';

  const cards = START_THEMES.map((theme) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'theme-card';
    card.dataset.theme = theme;
    const emoji = document.createElement('span');
    emoji.className = 'theme-emoji';
    emoji.textContent = EMOJI[theme] ?? '❔';
    const name = document.createElement('span');
    name.className = 'theme-name';
    name.textContent = t('theme' + theme[0].toUpperCase() + theme.slice(1));
    card.append(emoji, name);
    track.append(card);
    return card;
  });

  let selected = loadStartTheme();
  const applyActive = () => {
    for (const card of cards) {
      card.classList.toggle('is-active', card.dataset.theme === selected);
    }
  };
  applyActive();

  // Loud amber callout: a picked theme only curates the start page.
  const disclaimer = document.createElement('p');
  disclaimer.className = 'theme-disclaimer';
  disclaimer.textContent = t('themeDisclaimer');
  disclaimer.hidden = selected === 'random';

  const select = (theme) => {
    if (theme === selected) return;
    selected = theme;
    applyActive();
    disclaimer.hidden = theme === 'random';
    playThemePick(theme);
    saveStartTheme(theme);
  };
  for (const card of cards) {
    card.addEventListener('click', () => select(card.dataset.theme));
  }

  // --- Browse controls: arrows page the track, dots mirror the index ---
  const stepSize = () => {
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    return (cards[0]?.offsetWidth ?? 0) + gap;
  };
  const maxScroll = () => track.scrollWidth - track.clientWidth;
  const currentIndex = () =>
    Math.round(track.scrollLeft / (stepSize() || 1));
  const scrollToIndex = (i) => {
    track.scrollTo({
      left: Math.min(Math.max(i, 0) * stepSize(), maxScroll()),
      behavior: 'smooth',
    });
  };

  const makeArrow = (cls, glyph, labelKey, onGo) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `carousel-arrow ${cls}`;
    btn.textContent = glyph;
    btn.setAttribute('aria-label', t(labelKey));
    btn.addEventListener('click', onGo);
    return btn;
  };
  const prev = makeArrow('carousel-prev', '‹', 'carouselPrev', () =>
    scrollToIndex(currentIndex() - 1),
  );
  const next = makeArrow('carousel-next', '›', 'carouselNext', () =>
    scrollToIndex(currentIndex() + 1),
  );

  const sync = () => {
    prev.disabled = track.scrollLeft <= 4;
    next.disabled = track.scrollLeft >= maxScroll() - 4;
    // Arrows only earn their space when the row actually overflows.
    const overflow = maxScroll() > 4;
    prev.hidden = !overflow;
    next.hidden = !overflow;
  };
  track.addEventListener('scroll', sync);
  window.addEventListener('resize', sync);

  const row = document.createElement('div');
  row.className = 'carousel';
  row.append(prev, track, next);
  wrap.append(label, row, disclaimer);

  // Align the saved pick to the track's start edge on first paint, so
  // the selected card is fully visible (never centred / clipped).
  // offsetLeft includes the track's left padding — subtract it, or the
  // padding scrolls away and the card sits flush under the arrow.
  queueMicrotask(() => {
    const i = START_THEMES.indexOf(selected);
    const card = cards[i];
    if (card && maxScroll() > 4) {
      const padLeft = parseFloat(getComputedStyle(track).paddingLeft) || 0;
      track.scrollLeft = card.offsetLeft - padLeft;
    }
    sync();
  });

  return wrap;
}