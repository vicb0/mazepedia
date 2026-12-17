---
name: Mazepedia Development
description: Use when working in the Mazepedia repo (serverless wiki-race game): build pipeline, semver/release rules, commit & push policy, GitHub Pages deployment, and code conventions.
---

# Mazepedia Development

Mazepedia is a serverless "wiki race" game: vanilla HTML/CSS/JS ES modules,
no framework, no backend — all state in `localStorage`. It builds to a
single obfuscated bundle in `dist/` and deploys to GitHub Pages.

## Release & push rules (hard rules)

1. **Never push without being asked.** Commit freely; `git push` only on
   explicit user request.
2. **Every push bumps the version**: increment `version` in `package.json`
   (semver — patch for fixes, minor for features) and keep the root
   `version`/`license` in `package-lock.json` in sync. Commit the bump with
   the change. The menu footer renders it as `V<MAJOR>.<MINOR>.<PATCH>`,
   compiled in by `scripts/build.mjs` (esbuild `define`).
3. Never restart the dev server on 8084 (user killed it deliberately).
   Port 8081 serves `dist/` and is the one in use — keep it running.

## Workflow

1. Edit `src/` → `node scripts/build.mjs` → reload the page.
2. Verify in the browser on `http://localhost:8081/` (server sends
   no-store). If it's down:
   `python scripts/serve.py 8081` (`--dev` serves the readable `src/` tree).
3. On approval: bump version, commit, push. `main` auto-deploys to
   GitHub Pages via `.github/workflows/deploy.yml` (repo `vicb0/mazepedia`,
   Pages source: GitHub Actions). Confirm the Actions run succeeded and
   check the live footer version.

## Build pipeline facts

- `scripts/build.mjs`: esbuild (IIFE, minified, es2020,
  `define: __MAZEPEDIA_VERSION__`) → javascript-obfuscator (hex
  identifiers, stringArray 0.75, splitStrings chunk 8;
  controlFlowFlattening and debugProtection stay OFF — they wreck rAF
  performance). Emits `dist/`: index.html, bundle.js, base.css,
  assets/duck-quack.mp3.
- The build stamps `?v=<timestamp>` on bundle/css URLs: GitHub Pages edge
  caches ~10 min with immutable URLs, so redeploys are otherwise invisible.
- Obfuscated bundle strings are encoded — grepping `dist/` for source
  strings fails by design; verify visually or via computed styles.

## Code conventions

Read `references/code-rules.md` before touching i18n, styling, audio, the
roulette, or anything Wikipedia-facing — it covers the traps that have
already been hit once (the `[hidden]`+`display:flex` bug, luminance vs
contrast-ratio in the theme pass, edition pinning, hitbox mapping).
