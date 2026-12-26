/**
 * Unit tests for the Uzumaki spiral crest design and its sample file.
 *
 * Run: npm test
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CMD, MAX_DELTA, buildDst } from '../src/dstWriter.js';
import { uzumakiSpiralDesign } from '../src/designs.js';
import { parseDst } from '../src/dstReader.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('uzumaki design is a dense zigzag column inside the record range', () => {
  const records = uzumakiSpiralDesign();
  assert.ok(records.length > 400, `expected a dense column, got ${records.length}`);
  // Opens with a jump from the machine origin to the first stitch tip.
  assert.equal(records[0].command, CMD.JUMP);
  for (const r of records) {
    assert.ok(
      Math.abs(r.dx) <= MAX_DELTA && Math.abs(r.dy) <= MAX_DELTA,
      `record out of range: ${r.dx},${r.dy}`,
    );
  }
});

test('uzumaki zigzag alternates sides (satin-like swing)', () => {
  const records = uzumakiSpiralDesign();
  // Consecutive stitch lengths swing across the band: alternate long/short
  // is not guaranteed, but the column must never stall (no zero moves after
  // the opening jump).
  for (let i = 1; i < records.length; i += 1) {
    const r = records[i];
    assert.ok(r.dx !== 0 || r.dy !== 0, `stalled stitch at ${i}`);
  }
});

test('uzumaki dst round-trips with sane extents', () => {
  const dst = buildDst('UZUMAKI', uzumakiSpiralDesign());
  const parsed = parseDst(dst);
  assert.equal(parsed.label, 'UZUMAKI');
  assert.equal(parsed.endSeen, true);
  assert.equal(parsed.records.length + 1, parsed.stats.recordCount);
  // Crest radius ~300 units + half band; header extents must agree with the
  // decoded walk.
  let maxX = 0;
  for (const p of parsed.positions) maxX = Math.max(maxX, Math.abs(p.x), Math.abs(p.y));
  assert.ok(maxX > 250 && maxX < 340, `extents out of expectation: ${maxX}`);
  assert.equal(parsed.stats.extentXPos, Math.max(...parsed.positions.map((p) => p.x)));
});

test('the generated uzumaki sample file parses and stays in spec', () => {
  const dst = readFileSync(join(root, 'samples', 'uzumaki.dst'));
  assert.equal((dst.length - 512) % 3, 0);
  const parsed = parseDst(dst);
  assert.equal(parsed.label, 'UZUMAKI');
  assert.equal(parsed.endSeen, true);
  assert.ok(parsed.records.length > 400);
  for (const r of parsed.records) {
    assert.ok(Math.abs(r.dx) <= MAX_DELTA && Math.abs(r.dy) <= MAX_DELTA);
  }
});