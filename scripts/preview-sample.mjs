/**
 * preview-sample — render a .dst as an SVG stitch preview (no dependencies).
 *
 * Run: node scripts/preview-sample.mjs [path\to\file.dst]
 * Default: samples/heart.dst → samples/heart.svg
 *
 * Stitches draw solid; jumps draw dashed. Screen Y is flipped (DST Y grows up).
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseDst } from '../src/dstReader.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dstPath = resolve(process.argv[2] ?? join(root, 'samples', 'heart.dst'));
const { label, positions } = parseDst(readFileSync(dstPath));

// Split into subpaths at jumps: stitches solid, jumps dashed.
const subpaths = [];
let current = null;
let prev = null;
for (const p of positions) {
  if (p.command === 'jump') {
    if (prev) subpaths.push({ dashed: true, pts: [[prev.x, prev.y], [p.x, p.y]] });
    current = null;
  } else if (!current) {
    current = { dashed: false, pts: [[p.x, p.y]] };
    subpaths.push(current);
  } else {
    current.pts.push([p.x, p.y]);
  }
  prev = p;
}

let minX = Infinity;
let maxX = -Infinity;
let minY = Infinity;
let maxY = -Infinity;
for (const s of subpaths) {
  for (const [x, y] of s.pts) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
}
const pad = 20; // DST units (0.1 mm) margin
const w = maxX - minX + pad * 2;
const h = maxY - minY + pad * 2;
const sx = (x) => x - minX + pad;
const sy = (y) => maxY - y + pad; // flip: DST Y up → SVG Y down

const paths = subpaths
  .map(
    (s) =>
      `  <path d="M ${s.pts.map(([x, y]) => `${sx(x).toFixed(1)} ${sy(y).toFixed(1)}`).join(' L ')}" ` +
      `fill="none" stroke="${s.dashed ? '#e07b39' : '#c2185b'}" stroke-width="1.6"` +
      (s.dashed ? ' stroke-dasharray="4 3"' : '') +
      '/>',
  )
  .join('\n');

const sizeText = `${((maxX - minX) / 10).toFixed(1)} × ${((maxY - minY) / 10).toFixed(1)} mm`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w.toFixed(0)} ${h.toFixed(0)}" width="${(w * 4).toFixed(0)}" height="${(h * 4).toFixed(0)}">
  <rect width="100%" height="100%" fill="#fdf6ec"/>
${paths}
  <text x="8" y="16" font-family="monospace" font-size="11" fill="#666">${label} · ${positions.length} stitches · ${sizeText} · solid = stitch, dashed = jump</text>
</svg>
`;

const out = dstPath.replace(/\.dst$/i, '') + '.svg';
writeFileSync(out, svg);
console.log(`wrote ${out}`);