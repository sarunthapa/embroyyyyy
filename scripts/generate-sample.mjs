/**
 * generate-sample — writes samples/heart.dst (a machine-ready Tajima file).
 *
 * Run: node scripts/generate-sample.mjs
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDst } from '../src/dstWriter.js';
import { heartDesign } from '../src/designs.js';

const here = dirname(fileURLToPath(import.meta.url));
const outPath = join(here, '..', 'samples', 'heart.dst');

const records = heartDesign();
const dst = buildDst('HEART', records);

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, dst);

console.log(`wrote ${outPath}`);
console.log(`  records: ${records.length} (+1 end record)`);
console.log(`  size:    ${dst.length} bytes (512 header + 3 × ${records.length + 1})`);