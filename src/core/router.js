/**
 * Minimal screen router.
 *
 * Screens are plain objects implementing the Screen interface. The router
 * swaps the visible screen inside a container element and manages the
 * mount / unmount lifecycle hooks.
 *
 * @typedef {object} Screen
 * @property {string} name                        Unique screen identifier.
 * @property {() => HTMLElement} render            Builds the screen's root element.
 * @property {(params?: object) => void} [mount]   Called after the element is inserted.
 * @property {() => void} [unmount]                Called before the element is removed.
 */

/**
 * @param {{ container: HTMLElement }} options
 */
export function createRouter({ container }) {
  /** @type {Map<string, Screen>} */
  const screens = new Map();

  /** @type {Screen | null} */
  let current = null;

  /** @param {Screen} screen */
  function register(screen) {
    screens.set(screen.name, screen);
  }

  /**
   * Navigate to a registered screen.
   * @param {string} name
   * @param {object} [params] Free-form data passed to the screen's mount hook.
   */
  function go(name, params) {
    const screen = screens.get(name);
    if (!screen) throw new Error(`Unknown screen: "${name}"`);

    current?.unmount?.();
    container.replaceChildren(screen.render(params));
    current = screen;
    screen.mount?.(params);
  }

  return { register, go };
}
