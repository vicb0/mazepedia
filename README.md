# Mazepedia

> **▶ Play it now:** [vicb0.github.io/mazepedia](https://vicb0.github.io/mazepedia/)
> — no install needed, it runs entirely in your browser.

> **Disclaimer:** this project was vibecoded with Qwen4 — generated
> collaboratively with an AI assistant, then reviewed and playedtested by a
> human. Expect AI-flavored code.

A serverless "wiki race" game: you start on a random Wikipedia article and
try to reach a random goal article by following links. No backend, no
accounts — all state lives in the player's `localStorage`.

## Play

The built game ships as a single obfuscated bundle served from `dist/`.
It runs from any static host (including GitHub Pages) and talks to the
Wikipedia API directly from the browser.

- Default language: English (US flag, top-left). Brazilian Portuguese and
  Spanish editions are available from the same picker.
- Press the Konami code (↑↑↓↓←→←→BA) on the menu for dev aids.

## Develop

```sh
npm install
node scripts/build.mjs          # bundles src/ into dist/ (esbuild + obfuscator)
python scripts/serve.py 8081    # serves dist/ with no-store headers
python scripts/serve.py 8081 --dev   # serves the readable src/ tree
```

## Deploy

Pushes to `main` build `dist/` and deploy it to GitHub Pages via the
workflow in `.github/workflows/deploy.yml`.

## License

MIT — see [LICENSE](LICENSE).
