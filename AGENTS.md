# Mazepedia — agent notes

## Release rules

- **Every push bumps the version**: before each `git push`, increment the
  version in `package.json` (semver `MAJOR.MINOR.PATCH`, patch for fixes,
  minor for features) and commit it together with the change. The menu
  footer shows it (`V<MAJOR>.<MINOR>.<PATCH>`), compiled in by
  `scripts/build.mjs`. Keep `package-lock.json`'s root version in sync.
- **Never push without being asked.** Commit freely; push only on
  explicit user request.

## Workflow

- Edit `src/` → `node scripts/build.mjs` → reload (the dev server on 8081
  serves `dist/` with no-store; GitHub Pages caches ~10 min, but the build
  stamps `?v=<timestamp>` on assets so redeploys land immediately).
- `python scripts/serve.py 8081` serves `dist/`; `--dev` serves `src/`.
- `main` deploys to GitHub Pages via `.github/workflows/deploy.yml`.
