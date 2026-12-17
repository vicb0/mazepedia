# Mazepedia code rules & known traps

Rules below were each learned from a real bug or decision in this project.
Follow them before touching the area they cover.

## i18n (`src/services/i18n.js`)

- Every user-visible string goes through `t('key')` — no hardcoded UI text
  in screens. Dictionaries: `en`, `pt`, `es`; English is the fallback.
- `{var}` placeholders. **Function values (plurals) receive the vars
  object**: `stepsN: (vars) => stepsWord.pt(vars.n)` — never a bare number.
- `onLangChange(cb)` re-renders the menu in place. Language is a preference
  **and** a Wikipedia edition switch (`mazepedia:lang:v1`).
- Error-kind checks must be language-proof: `err.kind === 'rate-limit'`,
  never message regexes.
- Language picker: flags top-left of the menu; dropdown opens only on flag
  click. Brazilian label is literally "VAI BRASIL!".

## Wikipedia editions & API (`src/services/wikipedia.js`, engine)

- Games are **edition-pinned**: saves and history records store `lang`;
  resume/replay restore the game's own edition; new games use the current
  interface language. `setWikiLang(lang)` / `wikiHost()` switch every
  API/REST call to `{lang}.wikipedia.org`.
- An in-progress game is NOT translated on language change — show a toast
  (`showToast(t('notTranslatedBody'))`), leave the save alone.
- All API calls use `origin=*` (works from any origin, incl. Pages).
  429s are expected under repeated testing; surface them explicitly via
  `httpError()` (with `kind`).
- Goal picker: single random walk, depth 3–5, `GOAL_MIN_CHARS` 3600,
  `GOAL_MIN_LINKS` 20, `WALK_MAX_PAGES` 40. Proof-path tail stays the
  discovered (clickable) link title; the win check canonicalizes against
  the HUD goal.

## Article rendering (`src/ui/article-view.js`, `src/utils/*`)

- `removeArticleChrome` (chrome.js) is the single source of truth for both
  the picker's scan and the renderer; navbox/sidebar containers are only
  stripped in article-end sections. HTML is sanitized (sanitize.js).
- Contrast pass (`applyThemeContrastPass`):
  - light-bg flip keeps its own-background guard;
  - dark-on-dark fix judges by **WCAG contrast ratio** (< 3) against the
    effective background — never a fixed luminance threshold. The blue
    link accent `#6aa2ff` has luminance ≈ 0.36 and was once repainted
    grey by a luminance check;
  - brightening uses the always-light `--on-dark: #e7eaf0` token
    (`var(--text)` is dark in light mode).
- Forbidden links (namespaces, external, same-page anchors) are styled as
  plain text via `parseArticleTitle` + `markDeadLinks`.

## CSS traps

- **Author `display` beats the UA `[hidden]` rule.** Any element toggled
  with `.hidden` that has an author-specified `display` (flex, grid, …)
  needs an explicit `[hidden] { display: none }` override. This bit
  `.lang-menu` and `.erase-overlay` — audit before adding new overlays.
- Dark theme tokens in `base.css`; blue accent `#6aa2ff`.
- Menu tagline is exactly: "Find your way across Wikipedia's articles!"
- Title is "MazepediA" (final capital A), Wikipedia-wordmark style.
- Menu footer (bottom-left): "Vibecoded with Qwen4 · MIT License ·
  V<semver>" (version compiled in by the build; omitted in dev).
  Erase-all-data: red text button bottom-right + shared `.dialog-*`
  confirmation card; wipes every `mazepedia:*` key and reloads.

## Audio (`src/services/audio.js`)

- Everything synthesized WebAudio except the duck: `playTick`, `playLand`,
  `playStart`, `playResume`, `playWin`, `playBell` (jittered), `playStep`
  (hyperlink travel), `playToMenu` (logo/Menu exits), volume preview bell
  on slider `change` (not `input`).
- Duck easter egg: real MP3 `src/assets/duck-quack.mp3` (myinstants
  "duck-sound-meme"), fresh `Audio` element per tap, 1% roll on in-circle
  globe clicks. Do NOT base64-inline it (obfuscator splitStrings inflate
  the bundle massively); the build copies it to `dist/assets/`.

## Logo, hitboxes, Konami

- One SVG lockup (maze globe + wordmark); globe-only slow float; DFS maze
  regeneration via `scripts/bake-logo.mjs`.
- Click hitboxes map the root SVG's **layout box** into the 320×190
  viewBox; globe circle center (160, 54), r ≈ 52. Never `getScreenCTM`
  (nested-svg CTMs are engine-quirky).
- Konami (↑↑↓↓←→←→BA) gates dev aids per session. Konami overlay (game +
  win) shows the proof path + steps; the win screen always has an
  "Efficient path" reveal toggle with two separate hidden texts.
- Dev-open/test actions move an in-progress game to "Previous games"
  (given up) — never silently overwrite.

## Roulette (`src/ui/slot-intro.js`, `slot-reel.js`)

- Reels spin up (gaps shrink to a 90ms cadence) — never start at full
  speed. Start lands as soon as the picker decides it; the goal reel only
  starts spinning after the start lands and runs until its title arrives.
- Deceleration steps are generated geometrically from the spin cadence —
  keep them at-or-above cadence or the handoff hitch reappears.
- The landed flight logo becomes a static sibling (the slot is hidden on
  landing) — spacing comes from `.slot-panel .loading-logo` margin.

## Storage keys

`mazepedia:save:v1`, `mazepedia:stats:v1`, `mazepedia:volume:v1`,
`mazepedia:history:v1` (cap 30), `mazepedia:lang:v1`. Persisting the
picker's path in localStorage is acceptable (anti-cheat decided against
removing it). History cap 30; dev-opened games become "gave up" records.

## Browser verification (code mode)

- Drive the UI on 8081 via `dispatchEvent(new MouseEvent(...))`;
  `tools.browser.wait({ delayMs })` for delays (no top-level setTimeout in
  code mode). Tab IDs die with their tabs — reuse only current IDs.
- Spy WebAudio by patching `AudioContext.prototype.createOscillator`;
  spy the duck by wrapping `window.Audio`. Force easter-egg rolls by
  stubbing `Math.random` temporarily.
- Clean up test `localStorage` keys afterwards.
- Obfuscated dist strings are not greppable — verify via computed styles
  or screenshots.

## Environment

- Windows; project at `C:\Dev\Mazepedia` (git repo, branch `main`).
- Sandbox cannot force-kill processes by PID — ask the user to run
  `taskkill /PID <pid> /F` if needed.
- Temp files: `C:\Users\victo\AppData\Local\Temp\opencode`.

## Before shipping

Delete the dev-only aids: the Konami-gated dev field (open any title/URL),
the dormant `testClosePair` branch + its `console.warn` in `engine.js`,
and the `test: true` routing in `game.js`.
