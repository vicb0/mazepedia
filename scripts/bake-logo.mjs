// Bake scripts/gen-logo.mjs output into src/ui/logo.js (LOGO_SVG).
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const svg = execFileSync('node', ['scripts/gen-logo.mjs'], {
  encoding: 'utf8',
}).trim();
const p = 'src/ui/logo.js';
const src = readFileSync(p, 'utf8');
const out = src.replace(
  /const LOGO_SVG = `[\s\S]*?`;/,
  'const LOGO_SVG = `' + svg + '`;',
);
if (out === src) throw new Error('LOGO_SVG template not found — bake failed');
writeFileSync(p, out);
console.log('baked', svg.length, 'chars');
