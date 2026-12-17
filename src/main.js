/**
 * Application entry point.
 *
 * Builds the router, registers every screen and shows the initial screen.
 */
import { createRouter } from './core/router.js';
import { createMenuScreen } from './screens/menu.js';
import { createGameScreen } from './screens/game.js';
import { createWinScreen } from './screens/win.js';
import { logoSvgString } from './ui/logo.js';

const container = document.querySelector('#app');
if (!container) throw new Error('Missing #app container in index.html');

// Favicon: the same maze tile as the menu logo.
const favicon = document.createElement('link');
favicon.rel = 'icon';
favicon.href = `data:image/svg+xml;utf8,${encodeURIComponent(logoSvgString())}`;
document.head.append(favicon);

const router = createRouter({ container });

router.register(createMenuScreen(router));
router.register(createGameScreen(router));
router.register(createWinScreen(router));

// Wikipedia TemplateStyles dark-mode rules are gated on these skin
// classes; mirror the OS preference so they work inside our app.
const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
function syncSkinClasses() {
  document.documentElement.classList.toggle(
    'skin-theme-clientpref-night',
    darkQuery.matches,
  );
  document.documentElement.classList.toggle(
    'skin-theme-clientpref-os',
    darkQuery.matches,
  );
}
syncSkinClasses();
darkQuery.addEventListener('change', syncSkinClasses);

router.go('menu');
