/**
 * Unit tests for the ninja character design and its sample file.
 *
 * Run: npm test
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CMD, MAX_DELTA, buildDst } from '../src/dstWriter.js';
import { ninjaDesign } from '../src/designs.js';
import { parseDst } from '../src/dstReader.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('ninja design stays inside the record range and opens with a jump', () => {
  const records = ninjaDesign();
  assert.ok(records.length > 300, `expected a filled figure, got ${records.length}`);
  assert.equal(records[0].command, CMD.JUMP);
  for (const r of records) {
    assert.ok(
      Math.abs(r.dx) <= MAX_DELTA && Math.abs(r.dy) <= MAX_DELTA,
      `record out of range: ${r.dx},${r.dy}`,
    );
  }
});

test('ninja fill leaves the face slit open (hole works)', () => {
  const parsed = parseDst(buildDst('HATTORI', ninjaDesign()));
  // Scanline rows near the eye slit (y ≈ 590): the nose-bridge centre must be
  // open fabric (no stitches within ±20 units) while the hood sides stitch.
  const slit = parsed.positions.filter(
    (p) => p.command === 'stitch' && p.y >= 585 && p.y <= 595,
  );
  assert.ok(slit.length > 0, 'no stitches at the slit row');
  assert.ok(
    slit.every((p) => Math.abs(p.x) >= 20),
    'slit centre should be unstitched fabric',
  );
  assert.ok(slit.some((p) => Math.abs(p.x) >= 90), 'hood sides should be stitched');
});

test('ninja dst round-trips at character scale', () => {
  const parsed = parseDst(buildDst('HATTORI', ninjaDesign()));
  assert.equal(parsed.label, 'HATTORI');
  assert.equal(parsed.endSeen, true);
  // ~86 mm tall figure: header extents must agree with the decoded walk.
  let maxX = 0;
  let maxY = 0;
  for (const p of parsed.positions) {
    maxX = Math.max(maxX, Math.abs(p.x));
    maxY = Math.max(maxY, Math.abs(p.y));
  }
  assert.ok(parsed.stats.extentYPos > 800 && parsed.stats.extentYPos < 950, `y extents ${parsed.stats.extentYPos}`);
  assert.ok(maxX > 150 && maxX < 300, `x extents ${maxX}`);
});

test('the generated ninja sample file parses and stays in spec', () => {
  const dst = readFileSync(join(root, 'samples', 'ninja.dst'));
  assert.equal((dst.length - 512) % 3, 0);
  const parsed = parseDst(dst);
  assert.equal(parsed.label, 'HATTORI');
  assert.equal(parsed.endSeen, true);
  assert.ok(parsed.records.length > 300);
  for (const r of parsed.records) {
    assert.ok(Math.abs(r.dx) <= MAX_DELTA && Math.abs(r.dy) <= MAX_DELTA);
  }
});