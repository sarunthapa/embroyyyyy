/**
 * generate-uzumaki — writes samples/uzumaki.dst (Uzumaki spiral crest).
 *
 * Run: node scripts/generate-uzumaki.mjs
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDst } from '../src/dstWriter.js';
import { uzumakiSpiralDesign } from '../src/designs.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
mkdirSync(join(root, 'samples'), { recursive: true });
const out = join(root, 'samples', 'uzumaki.dst');
const records = uzumakiSpiralDesign();
const dst = buildDst('UZUMAKI', records);
writeFileSync(out, dst);
console.log(`wrote ${out}`);
console.log(`  records: ${records.length} (+1 end record)`);
console.log(`  size:    ${dst.length} bytes (512 header + 3 × ${records.length + 1})`);