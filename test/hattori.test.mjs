/**
 * Unit tests for the multi-colour Hattori design + sample file.
 *
 * Run: npm test
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CMD, MAX_DELTA, buildDst } from '../src/dstWriter.js';
import { composeSegments, hattoriDesign } from '../src/designs.js';
import { parseDst } from '../src/dstReader.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('hattori has six colour blocks in stacking order', () => {
  const segments = hattoriDesign();
  assert.deepEqual(
    segments.map((s) => s.name),
    ['BLUE', 'YELLOW', 'SKIN', 'WHITE', 'RED', 'BLACK'],
  );
  for (const seg of segments) {
    assert.ok(seg.records.length > 20, `${seg.name} block suspiciously small`);
  }
});

test('composeSegments inserts exactly one colour change per extra block', () => {
  const segments = hattoriDesign();
  const records = composeSegments(segments);
  const changes = records.filter((r) => r.command === CMD.COLOR_CHANGE);
  assert.equal(changes.length, segments.length - 1);
  for (const c of changes) {
    assert.equal(c.dx, 0);
    assert.equal(c.dy, 0);
  }
});

test('hattori records stay inside the ±12.1 mm limit', () => {
  const records = composeSegments(hattoriDesign());
  for (const r of records) {
    assert.ok(
      Math.abs(r.dx) <= MAX_DELTA && Math.abs(r.dy) <= MAX_DELTA,
      `record out of range: ${r.dx},${r.dy}`,
    );
  }
});

test('hattori dst round-trips with five colour changes', () => {
  const parsed = parseDst(buildDst('HATTORI', composeSegments(hattoriDesign())));
  assert.equal(parsed.label, 'HATTORI');
  assert.equal(parsed.endSeen, true);
  assert.equal(parsed.stats.colorChanges, 5);
  assert.equal(
    parsed.records.filter((r) => r.command === 'colorChange').length,
    5,
  );
  // ~90 mm tall figure: header extents must agree with the decoded walk.
  assert.ok(parsed.stats.extentYPos > 850 && parsed.stats.extentYPos < 1000, `y+ ${parsed.stats.extentYPos}`);
  assert.ok(parsed.stats.extentXPos > 200 && parsed.stats.extentXPos < 300, `x+ ${parsed.stats.extentXPos}`);
});

test('the generated hattori sample file parses and stays in spec', () => {
  const dst = readFileSync(join(root, 'samples', 'hattori.dst'));
  assert.equal((dst.length - 512) % 3, 0);
  const parsed = parseDst(dst);
  assert.equal(parsed.label, 'HATTORI');
  assert.equal(parsed.endSeen, true);
  assert.equal(parsed.stats.colorChanges, 5);
  for (const r of parsed.records) {
    assert.ok(Math.abs(r.dx) <= MAX_DELTA && Math.abs(r.dy) <= MAX_DELTA);
  }
});