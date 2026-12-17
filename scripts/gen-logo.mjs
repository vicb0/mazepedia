// One-shot generator for the Mazepedia puzzle-globe logo SVG.
// Emits a static SVG string; the result gets baked into src/ui/logo.js.

const R = 6; // knob radius
const centers = [11, 45, 79, 113]; // cell centers along each axis

// Vertical seam at X; dirs[i] = +1 bulge right, -1 bulge left (row i).
function vSeam(X, dirs) {
  let d = `M ${X} -6`;
  for (let i = 0; i < 4; i++) {
    const c = centers[i];
    d += ` L ${X} ${c - R}`;
    // Going down: sweep 1 bulges +x, sweep 0 bulges -x.
    d += ` a ${R} ${R} 0 0 ${dirs[i] > 0 ? 1 : 0} 0 ${2 * R}`;
  }
  return d + ' L ' + X + ' 134';
}

// Horizontal seam at Y; dirs[i] = +1 bulge down, -1 bulge up (col i).
function hSeam(Y, dirs) {
  let d = `M -6 ${Y}`;
  for (let i = 0; i < 4; i++) {
    const c = centers[i];
    d += ` L ${c - R} ${Y}`;
    // Going right: sweep 1 bulges up (-y), sweep 0 bulges down (+y).
    d += ` a ${R} ${R} 0 0 ${dirs[i] > 0 ? 0 : 1} ${2 * R} 0`;
  }
  return d + ' L 134 ' + Y;
}

const seams = [
  vSeam(28, [1, -1, 1, -1]),
  vSeam(62, [-1, 1, -1, 1]),
  vSeam(98, [1, 1, -1, -1]),
  hSeam(28, [-1, -1, 1, -1]),
  hSeam(62, [1, -1, 1, 1]),
  hSeam(98, [-1, 1, -1, 1]),
];

// Missing piece: cell col 1 / row 0 (x 28..62, y -6..28), edges traced to
// match the seam knobs: left seam 28 row 0 bulges +x, bottom seam 28 col 1
// bulges up, right seam 62 row 0 bulges -x.
const hole = [
  'M 28 -6',
  'L 28 5 a 6 6 0 0 1 0 12 L 28 28',
  'L 39 28 a 6 6 0 0 1 12 0 L 62 28',
  'L 62 17 a 6 6 0 0 1 0 -12 L 62 -6 Z',
].join(' ');

// --- Maze ------------------------------------------------------------------
// A real maze (recursive backtracker) on a coarse grid, clipped to the
// globe; wall segments share endpoints so the lines read as continuous.

// Deterministic PRNG so the logo is stable across regenerations.
function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(20261217);

const N = 10; // grid cells per side
const X0 = 4; // grid origin (globe spans 4..124)
const CELL = 12;

// walls[r][c] = [top, right, bottom, left], all starting walled in.
const walls = Array.from({ length: N }, () =>
  Array.from({ length: N }, () => [true, true, true, true]),
);
const seen = Array.from({ length: N }, () => Array(N).fill(false));

// Randomized depth-first backtracker: carves one long winding corridor
// at a time, which reads as a genuine maze (Prim's short bushy branches
// look like random ticks at logo size). Still a spanning tree, so every
// cell stays reachable.
const DIRS = [
  [-1, 0, 0, 2], // up:    current top, neighbor bottom
  [0, 1, 1, 3], // right: current right, neighbor left
  [1, 0, 2, 0], // down:  current bottom, neighbor top
  [0, -1, 3, 1], // left:  current left, neighbor right
];
const inGrid = (r, c) => r >= 0 && r < N && c >= 0 && c < N;

const stack = [[0, 0]];
seen[0][0] = true;
while (stack.length) {
  const [r, c] = stack[stack.length - 1];
  const options = DIRS.filter(([dr, dc]) =>
    inGrid(r + dr, c + dc) && !seen[r + dr][c + dc],
  );
  if (!options.length) {
    stack.pop();
    continue;
  }
  const [dr, dc, wall, neighborWall] =
    options[Math.floor(rand() * options.length)];
  const nr = r + dr;
  const nc = c + dc;
  walls[r][c][wall] = false;
  walls[nr][nc][neighborWall] = false;
  seen[nr][nc] = true;
  stack.push([nr, nc]);
}

// Emit wall segments; top walls for every row plus the bottom of the last
// row, left walls for every column plus the right of the last column, so
// each wall is drawn exactly once.
const mazeParts = [];
for (let r = 0; r < N; r++) {
  for (let c = 0; c < N; c++) {
    const x = X0 + c * CELL;
    const y = X0 + r * CELL;
    const [top, right, bottom, left] = walls[r][c];
    if (top) mazeParts.push(`M ${x} ${y} H ${x + CELL}`);
    if (left) mazeParts.push(`M ${x} ${y} V ${y + CELL}`);
    if (c === N - 1 && right) {
      mazeParts.push(`M ${x + CELL} ${y} V ${y + CELL}`);
    }
    if (r === N - 1 && bottom) {
      mazeParts.push(`M ${x} ${y + CELL} H ${x + CELL}`);
    }
  }
}
const maze = mazeParts.join(' ');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" role="img" aria-label="Mazepedia logo">
  <defs>
    <radialGradient id="mp-sphere" cx="38%" cy="32%" r="75%">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset="0.55" stop-color="#e9edf3"/>
      <stop offset="0.85" stop-color="#bfc9d6"/>
      <stop offset="1" stop-color="#93a1b5"/>
    </radialGradient>
    <clipPath id="mp-globe"><circle cx="64" cy="64" r="60"/></clipPath>
  </defs>
  <circle cx="64" cy="64" r="60" fill="url(#mp-sphere)"/>
  <g clip-path="url(#mp-globe)">
    <path d="${maze}" fill="none" stroke="#1f2937" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <g fill="none" stroke="#ccd5e0" stroke-width="1.4">
      <path d="${seams[0]}"/>
      <path d="${seams[1]}"/>
      <path d="${seams[2]}"/>
      <path d="${seams[3]}"/>
      <path d="${seams[4]}"/>
      <path d="${seams[5]}"/>
    </g>
    <path d="${hole}" fill="#475569"/>
  </g>
  <circle cx="64" cy="64" r="59.2" fill="none" stroke="#7c8aa0" stroke-width="1.6"/>
</svg>`;

console.log(svg);
