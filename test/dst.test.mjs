/**
 * Unit tests for the DST writer/reader (node:test, zero dependencies).
 *
 * Run: npm test
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

import {
  CMD,
  MAX_DELTA,
  buildDst,
  buildHeader,
  encodeRecord,
  endRecord,
  ternaryDigits,
} from '../src/dstWriter.js';
import { decodeRecord, isEndRecord, parseDst } from '../src/dstReader.js';
import { heartDesign } from '../src/designs.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('ternary digits decompose every legal delta', () => {
  for (let v = -MAX_DELTA; v <= MAX_DELTA; v += 1) {
    const digits = ternaryDigits(v);
    const weights = [1, 3, 9, 27, 81];
    let sum = 0;
    digits.forEach((d, i) => {
      sum += d * weights[i];
    });
    assert.equal(sum, v, `delta ${v}`);
  }
  assert.throws(() => ternaryDigits(122), RangeError);
  assert.throws(() => ternaryDigits(-122), RangeError);
  assert.throws(() => ternaryDigits(1.5), RangeError);
});

test('record encoding matches the published bit table', () => {
  const b = (dx, dy, cmd = CMD.STITCH) => Array.from(encodeRecord(dx, dy, cmd));
  // x +1 / −1 live in byte0 bits 0/1.
  assert.deepEqual(b(1, 0), [0x01, 0x00, 0x03]);
  assert.deepEqual(b(-1, 0), [0x02, 0x00, 0x03]);
  // y +1 / −1 live in byte0 bits 7/6.
  assert.deepEqual(b(0, 1), [0x80, 0x00, 0x03]);
  assert.deepEqual(b(0, -1), [0x40, 0x00, 0x03]);
  // x +9 / −9 in byte0 bits 2/3; x +27 / −27 in byte1 bits 2/3; x +81 in byte2 bit 2.
  assert.deepEqual(b(9, 0), [0x04, 0x00, 0x03]);
  assert.deepEqual(b(-9, 0), [0x08, 0x00, 0x03]);
  assert.deepEqual(b(27, 0), [0x00, 0x04, 0x03]);
  assert.deepEqual(b(81, 0), [0x00, 0x00, 0x07]);
  // y +9 / +27 / +81 in the y halves of the same bytes.
  assert.deepEqual(b(0, 9), [0x20, 0x00, 0x03]);
  assert.deepEqual(b(0, 27), [0x00, 0x20, 0x03]);
  assert.deepEqual(b(0, 81), [0x00, 0x00, 0x23]);
  // Commands: jump 0x83, colour change 0xC3, end 0x0000F3.
  assert.equal(encodeRecord(0, 0, CMD.JUMP)[2], 0x83);
  assert.equal(encodeRecord(0, 0, CMD.COLOR_CHANGE)[2], 0xc3);
  assert.deepEqual(Array.from(endRecord()), [0x00, 0x00, 0xf3]);
  assert.throws(() => encodeRecord(122, 0), RangeError);
});

test('reader decodes what the writer encodes', () => {
  const cases = [
    [1, 0, CMD.STITCH],
    [-1, 0, CMD.STITCH],
    [0, -1, CMD.STITCH],
    [121, -121, CMD.STITCH],
    [-121, 121, CMD.JUMP],
    [3, 27, CMD.COLOR_CHANGE],
  ];
  for (const [dx, dy, cmd] of cases) {
    const rec = decodeRecord(encodeRecord(dx, dy, cmd));
    assert.equal(rec.dx, dx);
    assert.equal(rec.dy, dy);
    assert.equal(rec.command, cmd);
  }
  assert.equal(isEndRecord(Buffer.from([0x00, 0x00, 0xf3])), true);
  assert.equal(isEndRecord(encodeRecord(0, 0)), false);
});

test('header lays fields at the spec offsets', () => {
  const stats = {
    recordCount: 1234,
    colorChanges: 2,
    extentXPos: 450,
    extentXNeg: 450,
    extentYPos: 300,
    extentYNeg: 300,
    endX: 0,
    endY: 0,
  };
  const header = buildHeader('STAR', stats);
  assert.equal(header.length, 512);
  assert.equal(header.subarray(0, 3).toString('latin1'), 'LA:');
  assert.equal(header.subarray(3, 19).toString('latin1'), 'STAR'.padEnd(16));
  // Every field ends with CR at the documented offsets.
  const crOffsets = [19, 30, 37, 46, 55, 64, 73, 83, 93, 103, 113, 123];
  for (const off of crOffsets) {
    assert.equal(header[off], 0x0d, `CR at ${off}`);
  }
  assert.equal(header[124], 0x1a);
  assert.equal(header[511], 0x20);
  assert.equal(header.subarray(20, 30).toString('latin1'), 'ST:   1234');
  assert.equal(header.subarray(31, 37).toString('latin1'), 'CO:  2');
  assert.equal(header.subarray(38, 46).toString('latin1'), '+X:  450');
  assert.equal(header.subarray(74, 83).toString('latin1'), 'AX:+    0');
  assert.equal(header.subarray(114, 123).toString('latin1'), 'PD:******');
});

test('buildDst assembles header + records + end record', () => {
  const records = [
    { dx: 10, dy: 0, command: CMD.JUMP },
    { dx: 5, dy: 5 },
    { dx: -5, dy: 0 },
  ];
  const dst = buildDst('T', records);
  assert.equal(dst.length, 512 + 3 * (records.length + 1));
  assert.deepEqual(Array.from(dst.subarray(dst.length - 3)), [0x00, 0x00, 0xf3]);
  // ST counts records including the end record.
  assert.equal(dst.subarray(23, 30).toString('latin1').trim(), '4');
});

test('heart design round-trips through the reader', () => {
  const dst = buildDst('HEART', heartDesign());
  const parsed = parseDst(dst);
  assert.equal(parsed.label, 'HEART');
  assert.equal(parsed.endSeen, true);
  assert.equal(parsed.records.length + 1, parsed.stats.recordCount);
  // Extents in the header agree with the decoded positions.
  let minX = 0;
  let maxX = 0;
  let minY = 0;
  let maxY = 0;
  for (const p of parsed.positions) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }
  assert.equal(parsed.stats.extentXPos, maxX);
  assert.equal(parsed.stats.extentXNeg, -minX);
  assert.equal(parsed.stats.extentYPos, maxY);
  assert.equal(parsed.stats.extentYNeg, -minY);
  // The design closes back on its own start (the jump target).
  const start = parsed.positions[0];
  const last = parsed.positions[parsed.positions.length - 1];
  assert.ok(
    Math.abs(last.x - start.x) <= 2 && Math.abs(last.y - start.y) <= 2,
    `closed at ${last.x},${last.y}, start ${start.x},${start.y}`,
  );
  assert.equal(parsed.stats.endX, last.x);
  assert.equal(parsed.stats.endY, last.y);
});

test('the generated sample file parses and stays in spec', () => {
  const dst = readFileSync(join(root, 'samples', 'heart.dst'));
  assert.equal(dst.length % 3, 512 % 3); // 512 + 3n ≡ 2 (mod 3)
  const parsed = parseDst(dst);
  assert.equal(parsed.label, 'HEART');
  assert.equal(parsed.endSeen, true);
  assert.ok(parsed.records.length > 100);
  for (const rec of parsed.records) {
    assert.ok(Math.abs(rec.dx) <= MAX_DELTA && Math.abs(rec.dy) <= MAX_DELTA);
  }
});