/**
 * generate-ninja — writes samples/ninja.dst (Hattori-style ninja character).
 *
 * Run: node scripts/generate-ninja.mjs
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDst } from '../src/dstWriter.js';
import { ninjaDesign } from '../src/designs.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
mkdirSync(join(root, 'samples'), { recursive: true });
const out = join(root, 'samples', 'ninja.dst');
const records = ninjaDesign();
const dst = buildDst('HATTORI', records);
writeFileSync(out, dst);
console.log(`wrote ${out}`);
console.log(`  records: ${records.length} (+1 end record)`);
console.log(`  size:    ${dst.length} bytes (512 header + 3 × ${records.length + 1})`);