/**
 * generate-hattori — writes samples/hattori.dst + samples/hattori.svg.
 *
 * Multi-colour character: six thread blocks stitched in stacking order,
 * separated by DST colour-change stops.
 *
 * Run: npm run generate:hattori
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDst } from '../src/dstWriter.js';
import { composeSegments, hattoriDesign } from '../src/designs.js';
import { segmentsToSvg } from '../src/svgPreview.js';

/** Thread colours for the preview (DST stores stitch data only). */
export const HATTORI_COLORS = {
  BLUE: '#2b5bb7',
  SKIN: '#f2b48e',
  YELLOW: '#e9c46a',
  WHITE: '#ffffff',
  RED: '#d62828',
  BLACK: '#1a1a1a',
};

/** What each thread covers, for the header note (keep short — 387 bytes max). */
export const HATTORI_DETAIL = {
  BLUE: 'hood scarf jacket pants',
  YELLOW: 'collar forearms sword hilt',
  SKIN: 'face hand feet',
  WHITE: 'eyes cuffs bows sandals',
  RED: 'sash bow cheek swirls',
  BLACK: 'lids frown nose saber',
};

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
mkdirSync(join(root, 'samples'), { recursive: true });

const segments = hattoriDesign().map((seg) => ({
  ...seg,
  color: HATTORI_COLORS[seg.name],
}));
const records = composeSegments(segments);

// Self-describing header note (bytes 125..511 of the DST header — padding
// machines ignore). Never use "KEY:" patterns here; the reader scans the
// first 124 bytes for fields but this keeps foreign parsers happy too.
let hx = 0;
let hy = 0;
let hMinX = 0;
let hMaxX = 0;
let hMinY = 0;
let hMaxY = 0;
for (const r of records) {
  hx += r.dx;
  hy += r.dy;
  hMinX = Math.min(hMinX, hx);
  hMaxX = Math.max(hMaxX, hx);
  hMinY = Math.min(hMinY, hy);
  hMaxY = Math.max(hMaxY, hy);
}
const isStitch = (r) => r.command !== 'jump' && r.command !== 'colorChange';
const stitchTotal = records.filter(isStitch).length;
const notesParts = [
  'HATTORI-KUN NINJA',
  `${((hMaxX - hMinX) / 10).toFixed(1)} x ${((hMaxY - hMinY) / 10).toFixed(1)} MM`,
  `${stitchTotal} STITCHES, ${segments.length} THREADS, ${segments.length - 1} COLOUR STOPS`,
  ...segments.map(
    (seg, i) =>
      `${i + 1} ${seg.name} ${HATTORI_DETAIL[seg.name]} (${seg.records.filter(isStitch).length} st)`,
  ),
];
const notes = notesParts.join(' | ');
if (notes.length > 387) throw new Error(`header note too long: ${notes.length} > 387`);

const dst = buildDst('HATTORI', records, notes);

const dstPath = join(root, 'samples', 'hattori.dst');
const svgPath = join(root, 'samples', 'hattori.svg');
writeFileSync(dstPath, dst);
writeFileSync(svgPath, segmentsToSvg(segments));

console.log(`wrote ${dstPath}`);
console.log(`  records: ${records.length} (+1 end record)`);
console.log(`  size:    ${dst.length} bytes (512 header + 3 × ${records.length + 1})`);
console.log(`wrote ${svgPath}`);
console.log('thread order (machine stops at each colour change):');
segments.forEach((seg, i) => {
  const stitches = seg.records.filter((r) => r.command !== 'jump').length;
  console.log(`  ${i + 1}. ${seg.name.padEnd(6)} ~${stitches} stitch records`);
});
console.log('header note (embedded in bytes 125..511):');
console.log(`  ${notes}`);