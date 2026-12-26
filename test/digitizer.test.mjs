/**
 * Unit tests for the photo → DST pipeline (rasterDigitizer + studio server).
 *
 * Run: npm test
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { buildDst } from '../src/dstWriter.js';
import { composeSegments } from '../src/designs.js';
import { parseDst } from '../src/dstReader.js';
import {
  despeckleMask,
  digitizePhoto,
  recordsInSpec,
  rasterFill,
} from '../src/rasterDigitizer.js';
import { createStudioServer } from '../server.js';

/** Build an RGBA buffer with paint(x, y) → [r, g, b]. */
function makeImage(w, h, paint) {
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const [r, g, b] = paint(x, y);
      const i = (y * w + x) * 4;
      px[i] = r;
      px[i + 1] = g;
      px[i + 2] = b;
      px[i + 3] = 255;
    }
  }
  return px;
}

const BASE = { widthMm: 40, heightMm: 40, pitchMm: 0.6, stepMm: 3, colors: 2 };

test('photo mode produces area-sorted colour layers inside the record spec', () => {
  // Red left 60%, blue right 40% — two obvious thread colours.
  const img = makeImage(60, 40, (x) => (x < 36 ? [200, 40, 40] : [40, 60, 200]));
  const { segments, stats } = digitizePhoto(60, 40, img, BASE);
  assert.equal(segments.length, 2);
  assert.equal(segments[0].color, '#c82828'); // bigger area stitches first
  assert.ok(recordsInSpec(segments));
  assert.ok(stats.stitches > 100);
  assert.match(segments[0].name, /^#[0-9a-f]{6}$/);
});

test('line-art mode stitches only the dark pixels, in one thread', () => {
  const img = makeImage(40, 40, (x, y) =>
    x > 10 && x < 30 && y > 10 && y < 30 ? [20, 20, 20] : [250, 250, 250],
  );
  const { segments } = digitizePhoto(40, 40, img, { ...BASE, mode: 'lineart', threshold: 128 });
  assert.equal(segments.length, 1);
  assert.equal(segments[0].color, '#1a1a1a');
  assert.ok(segments[0].records.some((r) => r.command === 'stitch'));
});

test('despeckle removes isolated pixels but keeps real blobs', () => {
  const w = 12;
  const h = 12;
  const mask = new Uint8Array(w * h);
  mask[0] = 1; // isolated speck
  for (let y = 5; y < 8; y += 1) {
    for (let x = 5; x < 8; x += 1) mask[y * w + x] = 1; // 3×3 blob
  }
  const out = despeckleMask(mask, w, h, 4);
  assert.equal(out[0], 0);
  assert.equal(out.reduce((s, v) => s + v, 0), 9);
});

test('rasterFill honours the stitch-length limit and fills the mask', () => {
  const w = 40;
  const h = 20;
  const mask = new Uint8Array(w * h).fill(1);
  const { records } = rasterFill(mask, w, h, { mmPerPx01: 10, pitch01: 6, step01: 25 });
  const stitches = records.filter((r) => r.command === 'stitch');
  assert.ok(stitches.length > 20);
  for (const r of stitches) {
    assert.ok(Math.abs(r.dx) <= 26, `stitch longer than the step: ${r.dx}`);
    assert.equal(r.dy, 0); // rows are horizontal
  }
});

test('digitised photo round-trips through DST with one colour change per layer', () => {
  const img = makeImage(48, 32, (x, y) => (y < 16 ? [230, 200, 40] : [40, 90, 160]));
  const { segments } = digitizePhoto(48, 32, img, BASE);
  assert.ok(segments.length >= 2);
  const records = composeSegments(segments);
  const dst = buildDst('PHOTO', records, 'TEST NOTE');
  const parsed = parseDst(dst);
  assert.equal(parsed.label, 'PHOTO');
  assert.equal(parsed.notes, 'TEST NOTE');
  assert.equal(parsed.endSeen, true);
  assert.equal(parsed.stats.colorChanges, segments.length - 1);
});

test('transparent-pixel background removal keeps only the subject', () => {
  const w = 40;
  const h = 30;
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = (y * w + x) * 4;
      if (Math.hypot(x - 20, y - 15) < 10) {
        px[i] = 30;
        px[i + 1] = 120;
        px[i + 2] = 200;
        px[i + 3] = 255;
      } else {
        px[i] = 255;
        px[i + 1] = 255;
        px[i + 2] = 255;
        px[i + 3] = 0;
      }
    }
  }
  const kept = digitizePhoto(w, h, px, { ...BASE, colors: 2, despeckleMm2: 0 });
  const removed = digitizePhoto(w, h, px, {
    ...BASE,
    colors: 2,
    background: 'alpha',
    despeckleMm2: 0,
  });
  assert.equal(kept.segments.length, 2); // subject + the whitened surround
  assert.equal(removed.segments.length, 1);
  assert.equal(removed.segments[0].color, '#1e78c8');
});

test('studio server digitises a posted image and rejects bad payloads', async (t) => {
  const server = createStudioServer();
  await new Promise((resolve) => server.listen(0, resolve));
  t.after(() => server.close());
  const port = server.address().port;

  const w = 24;
  const h = 24;
  const img = makeImage(w, h, (x) => (x < 12 ? [180, 40, 40] : [40, 40, 180]));
  const res = await fetch(`http://127.0.0.1:${port}/api/digitize`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      name: 'test photo',
      width: w,
      height: h,
      pixels: Buffer.from(img).toString('base64'),
      options: { ...BASE, widthMm: 24, heightMm: 24 },
    }),
  });
  assert.equal(res.status, 200);
  const out = await res.json();
  assert.ok(out.svg.includes('<svg'));
  const parsed = parseDst(Buffer.from(out.dst, 'base64'));
  assert.equal(parsed.label, 'PHOTO');
  assert.equal(parsed.endSeen, true);
  assert.match(parsed.notes, /PHOTO test photo/);
  assert.ok(out.stats.stitches > 0);

  const bad = await fetch(`http://127.0.0.1:${port}/api/digitize`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ width: 10, height: 10, pixels: 'AAAA' }),
  });
  assert.equal(bad.status, 400);
});
test('transparent-pixel background removal keeps only the subject', () => {
  const w = 40;
  const h = 30;
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = (y * w + x) * 4;
      if (Math.hypot(x - 20, y - 15) < 10) {
        px[i] = 30;
        px[i + 1] = 120;
        px[i + 2] = 200;
        px[i + 3] = 255;
      } else {
        px[i] = 255;
        px[i + 1] = 255;
        px[i + 2] = 255;
        px[i + 3] = 0;
      }
    }
  }
  const kept = digitizePhoto(w, h, px, { ...BASE, colors: 2, despeckleMm2: 0 });
  const removed = digitizePhoto(w, h, px, { ...BASE, colors: 2, background: 'alpha', despeckleMm2: 0 });
  assert.equal(kept.segments.length, 2); // subject + whitened surround
  assert.equal(removed.segments.length, 1);
  assert.equal(removed.segments[0].color, '#1e78c8');
});
