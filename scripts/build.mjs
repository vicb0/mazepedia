/**
 * Production build: bundles the ES modules into a single file and
 * obfuscates it, so the shipped code isn't readable in the browser
 * debugger. Dev keeps serving src/ directly — run this only when a
 * packed build is wanted:
 *
 *   node scripts/build.mjs        -> writes dist/ (index.html + bundle.js + base.css)
 *   python scripts/serve.py 8083 --dist   -> serves the packed build
 */

import { build } from 'esbuild';
import JavaScriptObfuscator from 'javascript-obfuscator';
import { fileURLToPath } from 'node:url';
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';

const OUT = new URL('../dist/', import.meta.url);

// Versions: the UI shows the semver from package.json (compiled in as
// __MAZEPEDIA_VERSION__); the cache-busting query stays a per-build
// timestamp, so repeated deploys of the same version still fetch fresh
// assets.
const pkg = JSON.parse(
  await readFile(new URL('../package.json', import.meta.url), 'utf8'),
);
const v = String(Date.now());

// 1. Bundle: one IIFE, minified, ES2020.
const { outputFiles } = await build({
  entryPoints: [fileURLToPath(new URL('../src/main.js', import.meta.url))],
  bundle: true,
  format: 'iife',
  target: 'es2020',
  minify: true,
  write: false,
  legalComments: 'none',
  define: { __MAZEPEDIA_VERSION__: JSON.stringify(pkg.version) },
});
const bundled = outputFiles[0].text.toString();

// 2. Obfuscate: hex identifiers + encoded strings. Control-flow
//    flattening stays off (it measurably slows the intro/loader rAF
//    loops for little gain), and debug protection is off (it breaks
//    devtools permanently and hurts the win-screen animations).
const obfuscated = JavaScriptObfuscator.obfuscate(bundled, {
  compact: true,
  identifierNamesGenerator: 'hexadecimal',
  renameGlobals: true,
  stringArray: true,
  stringArrayThreshold: 0.75,
  stringArrayRotate: true,
  stringArrayShuffle: true,
  splitStrings: true,
  splitStringsChunkLength: 8,
  controlFlowFlattening: false,
  deadCodeInjection: false,
  debugProtection: false,
  disableConsoleOutput: false,
  selfDefending: false,
}).getObfuscatedCode();

// 3. Emit dist/: the bundle, the stylesheet (copied as-is) and an html
//    shell identical to the dev one minus cache-busting query strings.
await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
await writeFile(new URL('bundle.js', OUT), obfuscated);
await writeFile(
  new URL('base.css', OUT),
  await readFile(new URL('../src/styles/base.css', import.meta.url)),
);
// Sound assets are copied next to the bundle (the duck quack).
await mkdir(new URL('assets/', OUT), { recursive: true });
await writeFile(
  new URL('assets/duck-quack.mp3', OUT),
  await readFile(new URL('../src/assets/duck-quack.mp3', import.meta.url)),
);

// Cache-bust the asset URLs: GitHub Pages caches static files for ~10
// minutes and the URLs never change, so a redeploy can stay invisible
// until the edge cache expires. A per-build version query makes every
// deploy fetch fresh assets the moment its (new) index.html lands.
const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light dark" />
  <meta name="description" content="Mazepedia — race across Wikipedia from a random start page to a random goal page." />
  <title>Mazepedia</title>
  <!-- Empty data-URI icon: stop browsers probing /favicon.ico (404 spam). -->
  <link rel="icon" href="data:," />
  <link rel="stylesheet" href="./base.css?v=${v}" />
  <!-- Apply the stored theme before first paint (no flash). -->
  <script>
    try {
      const t = JSON.parse(localStorage.getItem('mazepedia:theme:v1'));
      if (t === 'light' || t === 'dark')
        document.documentElement.dataset.theme = t;
    } catch {}
  </script>
</head>
<body>
  <!-- Application root: the router renders the active screen here. -->
  <div id="app"></div>
  <script src="./bundle.js?v=${v}"></script>
</body>
</html>
`;
await writeFile(new URL('index.html', OUT), html);

console.log(
  `dist/ written — bundle ${(obfuscated.length / 1024).toFixed(1)} KB (obfuscated).`,
);
