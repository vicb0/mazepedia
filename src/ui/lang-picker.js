import { getLang, setLang, t } from '../services/i18n.js';

/**
 * Language picker for the menu: a flag button (top left) that opens a
 * small dropdown of the available languages. Picking one switches the
 * interface language immediately (the menu re-renders via i18n's
 * change listeners) and persists the choice.
 */

/** Tiny inline flags (stylised, no assets). */
const FLAGS = {
  // United States: stripes, canton and a staggered dot grid for stars.
  en: `<svg viewBox="0 0 60 40" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="English">
    <rect width="60" height="40" fill="#fff"/>
    <g fill="#b22234">
      <rect y="0" width="60" height="3.08"/><rect y="6.15" width="60" height="3.08"/>
      <rect y="12.31" width="60" height="3.08"/><rect y="18.46" width="60" height="3.08"/>
      <rect y="24.62" width="60" height="3.08"/><rect y="30.77" width="60" height="3.08"/>
      <rect y="36.92" width="60" height="3.08"/>
    </g>
    <rect width="24" height="21.54" fill="#3c3b6e"/>
    <g fill="#fff">
      <circle cx="3" cy="2.7" r="1.05"/><circle cx="7.8" cy="2.7" r="1.05"/><circle cx="12.6" cy="2.7" r="1.05"/><circle cx="17.4" cy="2.7" r="1.05"/><circle cx="22.2" cy="2.7" r="1.05"/>
      <circle cx="5.4" cy="7" r="1.05"/><circle cx="10.2" cy="7" r="1.05"/><circle cx="15" cy="7" r="1.05"/><circle cx="19.8" cy="7" r="1.05"/>
      <circle cx="3" cy="11.3" r="1.05"/><circle cx="7.8" cy="11.3" r="1.05"/><circle cx="12.6" cy="11.3" r="1.05"/><circle cx="17.4" cy="11.3" r="1.05"/><circle cx="22.2" cy="11.3" r="1.05"/>
      <circle cx="5.4" cy="15.6" r="1.05"/><circle cx="10.2" cy="15.6" r="1.05"/><circle cx="15" cy="15.6" r="1.05"/><circle cx="19.8" cy="15.6" r="1.05"/>
      <circle cx="3" cy="19.9" r="1.05"/><circle cx="7.8" cy="19.9" r="1.05"/><circle cx="12.6" cy="19.9" r="1.05"/><circle cx="17.4" cy="19.9" r="1.05"/><circle cx="22.2" cy="19.9" r="1.05"/>
    </g>
  </svg>`,
  // Brazil: green field, yellow rhombus, blue globe.
  pt: `<svg viewBox="0 0 60 40" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Português">
    <rect width="60" height="40" fill="#009c3b"/>
    <polygon points="30,3 57,20 30,37 3,20" fill="#ffdf00"/>
    <circle cx="30" cy="20" r="8.5" fill="#002776"/>
    <path d="M22.4 18.6q7.6-2.4 15.2 2.6l-.5 1.4q-7-4.7-14.4-2.6z" fill="#fff"/>
  </svg>`,
  // Spain: red-yellow-red, yellow band twice as tall.
  es: `<svg viewBox="0 0 60 40" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Español">
    <rect width="60" height="40" fill="#aa151b"/>
    <rect y="10" width="60" height="20" fill="#f1bf00"/>
  </svg>`,
};

/** Names shown in their own language, as is customary. */
const LABELS = { en: 'English', pt: 'Português', es: 'Español' };

/** Optional secondary line under the name (Brazil's keeps its shout). */
const SUBLABELS = { pt: 'VAI BRASIL!' };

/** Offered languages, in dropdown order. */
const LANG_OPTIONS = Object.keys(LABELS);

/**
 * @returns {HTMLElement} The picker (button + dropdown), positioned by CSS.
 */
export function createLangPicker() {
  const wrap = document.createElement('div');
  wrap.className = 'lang-picker';

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'lang-btn';
  btn.setAttribute('aria-haspopup', 'true');
  btn.setAttribute('aria-expanded', 'false');
  btn.setAttribute('aria-label', t('language'));

  const menu = document.createElement('div');
  menu.className = 'lang-menu';
  menu.hidden = true;

  let current = getLang();

  const paint = () => {
    btn.innerHTML = FLAGS[current];
    for (const opt of menu.children) {
      const active = opt.dataset.lang === current;
      opt.classList.toggle('is-active', active);
      opt.setAttribute('aria-selected', String(active));
    }
  };

  for (const lang of LANG_OPTIONS) {
    const opt = document.createElement('button');
    opt.type = 'button';
    opt.className = 'lang-option';
    opt.dataset.lang = lang;
    opt.setAttribute('role', 'option');
    opt.innerHTML =
      `${FLAGS[lang]}<span class="lang-name">${LABELS[lang]}` +
      (SUBLABELS[lang] ? `<small class="lang-sub">${SUBLABELS[lang]}</small>` : '') +
      '</span>';
    opt.addEventListener('click', () => {
      current = lang;
      setLang(lang); // persists + notifies (the menu re-renders)
      paint();
      close();
    });
    menu.append(opt);
  }

  const open = () => {
    menu.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    // Close on the next click anywhere outside the picker.
    document.addEventListener('click', onDocClick);
  };
  const close = () => {
    menu.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
    document.removeEventListener('click', onDocClick);
  };
  const onDocClick = (e) => {
    if (!wrap.contains(e.target)) close();
  };
  const onKey = (e) => {
    if (e.key === 'Escape') close();
  };
  document.addEventListener('keydown', onKey);

  btn.addEventListener('click', (e) => {
    e.stopPropagation(); // don't let the doc-click handler insta-close
    if (menu.hidden) open();
    else close();
  });

  wrap.append(btn, menu);
  paint();
  return wrap;
}
