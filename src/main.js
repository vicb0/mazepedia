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
import { effectiveDark, onThemeChange } from './ui/theme.js';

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
// classes; mirror the EFFECTIVE theme (stored preference, else the OS
// preference) so they work inside our app.
function syncSkinClasses() {
  const dark = effectiveDark();
  document.documentElement.classList.toggle(
    'skin-theme-clientpref-night',
    dark,
  );
  document.documentElement.classList.toggle(
    'skin-theme-clientpref-os',
    dark,
  );
}
syncSkinClasses();
onThemeChange(syncSkinClasses);

router.go('menu');
