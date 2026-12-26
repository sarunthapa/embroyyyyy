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

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
mkdirSync(join(root, 'samples'), { recursive: true });

const segments = hattoriDesign().map((seg) => ({
  ...seg,
  color: HATTORI_COLORS[seg.name],
}));
const records = composeSegments(segments);
const dst = buildDst('HATTORI', records);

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