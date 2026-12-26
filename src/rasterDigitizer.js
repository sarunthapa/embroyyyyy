/**
 * rasterDigitizer — turn a raster image (RGBA pixel buffer) into embroidery
 * stitch segments, the photo-to-DST half of the studio.
 *
 * Pipeline: optional box smoothing -> tone (brightness/contrast) -> median-cut
 * colour quantisation (or luminance threshold for line-art mode) -> one binary
 * mask per colour with speck removal -> serpentine row fill in machine
 * coordinates (0.1 mm units, Y up, like every other module here).
 *
 * Layers come back sorted largest-area-first so background colours stitch
 * before the details that sit on top of them.
 */

import { CMD, MAX_DELTA } from './dstWriter.js';

/** Clamp to the 0..255 byte range. */
const clamp255 = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);

/**
 * Box-blur an RGBA buffer `passes` times with the given radius (3x3, 5x5...).
 * Returns a new buffer; the input is untouched.
 */
export function boxBlur(rgba, w, h, radius = 1, passes = 1) {
  let src = rgba;
  for (let p = 0; p < passes; p += 1) {
    const out = new Uint8ClampedArray(src.length);
    const win = radius * 2 + 1;
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        let r = 0;
        let g = 0;
        let b = 0;
        let n = 0;
        for (let dy = -radius; dy <= radius; dy += 1) {
          const yy = y + dy;
          if (yy < 0 || yy >= h) continue;
          for (let dx = -radius; dx <= radius; dx += 1) {
            const xx = x + dx;
            if (xx < 0 || xx >= w) continue;
            const i = (yy * w + xx) * 4;
            r += src[i];
            g += src[i + 1];
            b += src[i + 2];
            n += 1;
          }
        }
        const o = (y * w + x) * 4;
        out[o] = r / n;
        out[o + 1] = g / n;
        out[o + 2] = b / n;
        out[o + 3] = src[o + 3]; // keep alpha: background removal reads it
      }
    }
    src = out;
  }
  return src;
}

/**
 * Brightness/contrast tone curve on RGB (alpha forced opaque).
 * brightness -100..100, contrast -100..100 (0 = unchanged).
 */
export function applyTone(rgba, { brightness = 0, contrast = 0 } = {}) {
  const C = contrast * 2.55; // slider -100..100 → -255..255
  const c = (259 * (C + 255)) / (255 * (259 - C)); // 1.0 when contrast = 0
  const out = new Uint8ClampedArray(rgba.length);
  for (let i = 0; i < rgba.length; i += 4) {
    out[i] = clamp255(c * (rgba[i] - 128) + 128 + brightness);
    out[i + 1] = clamp255(c * (rgba[i + 1] - 128) + 128 + brightness);
    out[i + 2] = clamp255(c * (rgba[i + 2] - 128) + 128 + brightness);
    out[i + 3] = rgba[i + 3]; // keep alpha: background removal reads it
  }
  return out;
}

/**
 * Median-cut quantisation: split the colour space into <= k boxes by longest
 * channel range until k boxes remain, then average each box. Returns a
 * palette of [r, g, b] tuples (possibly fewer than k when colours repeat).
 */
export function medianCutPalette(rgba, k, maxSamples = 16384, skip = null) {
  const n = rgba.length / 4;
  const stride = Math.max(1, Math.floor(n / maxSamples));
  const samples = [];
  for (let i = 0; i < n; i += stride) {
    if (skip && skip[i]) continue; // background must not steer the palette
    samples.push([rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]]);
  }
  if (!samples.length) {
    for (let i = 0; i < n; i += stride) {
      samples.push([rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]]);
    }
  }
  if (!samples.length) return [];
  const rangeOf = (box, ch) => {
    let mn = 255;
    let mx = 0;
    for (const s of box) {
      if (s[ch] < mn) mn = s[ch];
      if (s[ch] > mx) mx = s[ch];
    }
    return mx - mn;
  };
  let boxes = [samples];
  while (boxes.length < k) {
    let best = -1;
    let bestRange = 0;
    let bestCh = 0;
    boxes.forEach((box, i) => {
      if (box.length < 2) return;
      for (let ch = 0; ch < 3; ch += 1) {
        const r = rangeOf(box, ch);
        if (r > bestRange) {
          bestRange = r;
          best = i;
          bestCh = ch;
        }
      }
    });
    if (best < 0) break; // nothing left that can split
    const box = boxes[best].slice().sort((a, b) => a[bestCh] - b[bestCh]);
    const mid = box.length >> 1;
    boxes.splice(best, 1, box.slice(0, mid), box.slice(mid));
  }
  return boxes.map((box) => {
    let r = 0;
    let g = 0;
    let b = 0;
    for (const s of box) {
      r += s[0];
      g += s[1];
      b += s[2];
    }
    return [Math.round(r / box.length), Math.round(g / box.length), Math.round(b / box.length)];
  });
}

/** Assign every pixel to its nearest palette colour: Uint8Array of indices. */
export function assignNearest(rgba, palette) {
  const n = rgba.length / 4;
  const idx = new Uint8Array(n);
  for (let i = 0; i < n; i += 1) {
    const r = rgba[i * 4];
    const g = rgba[i * 4 + 1];
    const b = rgba[i * 4 + 2];
    let best = 0;
    let bestD = Infinity;
    for (let p = 0; p < palette.length; p += 1) {
      const [pr, pg, pb] = palette[p];
      const d = (r - pr) ** 2 + (g - pg) ** 2 + (b - pb) ** 2;
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    idx[i] = best;
  }
  return idx;
}

/**
 * Remove connected components smaller than `minArea` pixels from a binary
 * mask (in place on a copy). 4-connected flood fill, iterative stack.
 */
export function despeckleMask(mask, w, h, minArea) {
  if (minArea <= 1) return mask.slice();
  const out = mask.slice();
  const seen = new Uint8Array(w * h);
  const stack = [];
  for (let start = 0; start < w * h; start += 1) {
    if (!mask[start] || seen[start]) continue;
    stack.length = 0;
    stack.push(start);
    seen[start] = 1;
    const comp = [];
    while (stack.length) {
      const i = stack.pop();
      comp.push(i);
      const x = i % w;
      const y = (i / w) | 0;
      if (x > 0 && mask[i - 1] && !seen[i - 1]) (seen[i - 1] = 1), stack.push(i - 1);
      if (x < w - 1 && mask[i + 1] && !seen[i + 1]) (seen[i + 1] = 1), stack.push(i + 1);
      if (y > 0 && mask[i - w] && !seen[i - w]) (seen[i - w] = 1), stack.push(i - w);
      if (y < h - 1 && mask[i + w] && !seen[i + w]) (seen[i + w] = 1), stack.push(i + w);
    }
    if (comp.length < minArea) {
      for (const i of comp) out[i] = 0;
    }
  }
  return out;
}

/** Split a travel move into jump records, each inside the ±121 limit. */
function pushJump(records, from, to) {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 120));
  let cx = from[0];
  let cy = from[1];
  for (let s = 0; s < steps; s += 1) {
    const nx = Math.round(from[0] + (dx * (s + 1)) / steps);
    const ny = Math.round(from[1] + (dy * (s + 1)) / steps);
    records.push({ dx: nx - cx, dy: ny - cy, command: CMD.JUMP });
    cx = nx;
    cy = ny;
  }
  return [cx, cy];
}

/**
 * Serpentine row-fill one binary mask.
 *
 * `mmPerPx01` is 0.1 mm per pixel (may be fractional), `pitch01` the row
 * spacing and `step01` the max stitch length, both in 0.1 mm. Rows walk top
 * to bottom of the image (machine Y grows up) and alternate direction so the
 * needle keeps travelling short distances. Returns { records, end }.
 */
export function rasterFill(mask, w, h, { mmPerPx01, pitch01, step01, from = [0, 0] }) {
  const records = [];
  let cur = [from[0], from[1]];
  const rowStepPx = Math.max(1, Math.round(pitch01 / mmPerPx01));
  let lastY = null;
  let rowIdx = 0;
  for (let py = 0; py < h; py += rowStepPx, rowIdx += 1) {
    const y = Math.round((h / 2 - py - 0.5) * mmPerPx01);
    if (y === lastY) continue; // sub-pixel pitch: avoid double-stitching a row
    const base = py * w;
    const runs = [];
    let start = -1;
    for (let px = 0; px <= w; px += 1) {
      const on = px < w && mask[base + px] === 1;
      if (on && start < 0) start = px;
      else if (!on && start >= 0) {
        runs.push([start, px - 1]);
        start = -1;
      }
    }
    if (!runs.length) continue;
    lastY = y;
    const flip = rowIdx % 2 === 1;
    if (flip) runs.reverse();
    for (const [p0, p1] of runs) {
      const xa = Math.round((p0 - w / 2 + 0.5) * mmPerPx01);
      const xb = Math.round((p1 - w / 2 + 0.5) * mmPerPx01);
      const fromX = flip ? xb : xa;
      const toX = flip ? xa : xb;
      cur = pushJump(records, cur, [fromX, y]);
      const len = toX - fromX;
      const steps = Math.max(1, Math.ceil(Math.abs(len) / step01));
      let cx = fromX;
      for (let s = 0; s < steps; s += 1) {
        const nx = Math.round(fromX + (len * (s + 1)) / steps);
        records.push({ dx: nx - cx, dy: 0, command: CMD.STITCH });
        cx = nx;
      }
      cur = [cx, y];
    }
  }
  return { records, end: cur };
}

const toHex = ([r, g, b]) =>
  `#${[r, g, b].map((v) => clamp255(Math.round(v)).toString(16).padStart(2, '0')).join('')}`;

/**
 * Pixels that count as background (never stitched): everything within
 * `bgTolerance` (0..100 → RGB distance 0..250) of a reference colour — the
 * four-corner average in 'auto' mode, an explicit colour otherwise.
 * Returns a Uint8Array mask, or null when nothing should be removed.
 */
export function backgroundMask(
  width,
  height,
  rgba,
  { background = 'none', bgColor = null, bgTolerance = 12 } = {},
) {
  if (background === 'none') return null;
  let ref;
  if (background === 'alpha') {
    // Transparent PNGs: the alpha channel is the background decision.
    const mask = new Uint8Array(width * height);
    for (let i = 0; i < width * height; i += 1) {
      mask[i] = rgba[i * 4 + 3] < 128 ? 1 : 0;
    }
    return mask;
  }
  if (background === 'auto') {
    const corners = [0, width - 1, (height - 1) * width, height * width - 1];
    let r = 0;
    let g = 0;
    let b = 0;
    for (const i of corners) {
      r += rgba[i * 4];
      g += rgba[i * 4 + 1];
      b += rgba[i * 4 + 2];
    }
    ref = [r / 4, g / 4, b / 4];
  } else {
    if (!Array.isArray(bgColor) || bgColor.length !== 3) return null;
    ref = bgColor;
  }
  const tol = bgTolerance * 2.5;
  const tol2 = tol * tol;
  const mask = new Uint8Array(width * height);
  for (let i = 0; i < width * height; i += 1) {
    const dr = rgba[i * 4] - ref[0];
    const dg = rgba[i * 4 + 1] - ref[1];
    const db = rgba[i * 4 + 2] - ref[2];
    mask[i] = dr * dr + dg * dg + db * db <= tol2 ? 1 : 0;
  }
  return mask;
}

/** Hard stop so a runaway design cannot produce an unusable file. */
const STITCH_HARD_CAP = 250_000;
/** Soft warning threshold (home machines choke well before the hard cap). */
const STITCH_WARN = 90_000;

/**
 * Digitise one image into coloured stitch segments.
 *
 * options: {
 *   widthMm, heightMm,        target size (mm)
 *   pitchMm, stepMm,          row spacing / max stitch length (mm)
 *   colors,                   palette size for photo mode (1..8)
 *   mode,                     'photo' | 'lineart'
 *   brightness, contrast,     tone (-100..100)
 *   threshold,                line-art luminance cut (0..255)
 *   smooth,                   box-blur passes (0..2)
 *   despeckleMm2,             drop colour blobs smaller than this (0 = off)
 *   background,               'none' | 'auto' | 'color' — backdrop to skip
 *   bgColor,                  [r,g,b] reference for 'color' mode
 *   bgTolerance,              0..100 how close a pixel must be to the
 *                            reference colour to count as background
 * }
 * Returns { segments: [{ name, color, records, areaPx }], stats, warnings }.
 */
export function digitizePhoto(width, height, rgba, options = {}) {
  const {
    widthMm = 80,
    heightMm = 80,
    pitchMm = 0.6,
    stepMm = 3,
    colors = 5,
    mode = 'photo',
    brightness = 0,
    contrast = 0,
    threshold = 128,
    smooth = 0,
    despeckleMm2 = 0,
    background = 'none',
    bgColor = null,
    bgTolerance = 12,
  } = options;

  let px = rgba;
  if (smooth > 0) px = boxBlur(px, width, height, smooth, 1);
  px = applyTone(px, { brightness, contrast });
  const bgMask = backgroundMask(width, height, px, { background, bgColor, bgTolerance });

  const mmPerPx01 = (widthMm * 10) / width; // 0.1 mm per pixel
  const mmPerPx = widthMm / width;
  const pitch01 = Math.max(2, Math.round(pitchMm * 10));
  const step01 = Math.min(50, Math.max(5, Math.round(stepMm * 10)));
  const minBlobPx = despeckleMm2 > 0 ? Math.max(2, Math.round(despeckleMm2 / (mmPerPx * mmPerPx))) : 0;

  const layers = []; // { color, mask, areaPx }
  if (mode === 'lineart') {
    const mask = new Uint8Array(width * height);
    for (let i = 0; i < width * height; i += 1) {
      const lum = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
      mask[i] = lum < threshold && !(bgMask && bgMask[i]) ? 1 : 0;
    }
    layers.push({ color: '#1a1a1a', mask: despeckleMask(mask, width, height, minBlobPx) });
  } else {
    const palette = medianCutPalette(px, Math.max(1, Math.min(8, colors)), 16384, bgMask);
    const idx = assignNearest(px, palette);
    for (let c = 0; c < palette.length; c += 1) {
      const mask = new Uint8Array(width * height);
      for (let i = 0; i < idx.length; i += 1) {
        if (idx[i] === c && !(bgMask && bgMask[i])) mask[i] = 1;
      }
      layers.push({ color: toHex(palette[c]), mask: despeckleMask(mask, width, height, minBlobPx) });
    }
  }

  // Area-sort so big background colours stitch first; drop dust layers.
  const areaOf = (l) => l.mask.reduce((s, v) => s + v, 0);
  layers.forEach((l) => (l.areaPx = areaOf(l)));
  const keep = layers
    .filter((l) => l.areaPx >= 24)
    .sort((a, b) => b.areaPx - a.areaPx);

  const warnings = [];
  if (bgMask) {
    const cov = bgMask.reduce((s, v) => s + v, 0) / (width * height);
    if (cov > 0.95) {
      warnings.push(
        `The chosen background covers ~${Math.round(cov * 100)}% of the image — almost nothing is left to stitch.`,
      );
    }
  }
  if (widthMm > 130) {
    warnings.push(`${widthMm} mm wide is beyond most home hoops — check your hoop capacity.`);
  }
  const rowStepPx = Math.max(1, Math.round(pitch01 / mmPerPx01));
  const effPitchMm = (rowStepPx * mmPerPx01) / 10;
  if (effPitchMm > pitchMm + 0.05) {
    warnings.push(
      `Image resolution limits detail: rows come out ~${effPitchMm.toFixed(2)} mm apart, not ${pitchMm} mm.`,
    );
  }

  const segments = [];
  let pos = [0, 0];
  let stitches = 0;
  for (const layer of keep) {
    const { records, end } = rasterFill(layer.mask, width, height, {
      mmPerPx01,
      pitch01,
      step01,
      from: pos,
    });
    pos = end;
    const stitchCount = records.filter((r) => r.command === CMD.STITCH).length;
    stitches += stitchCount;
    if (stitches > STITCH_HARD_CAP) {
      throw new Error(
        `design would need more than ${STITCH_HARD_CAP} stitches — reduce the size or pick a coarser quality`,
      );
    }
    segments.push({ name: layer.color, color: layer.color, records, areaPx: layer.areaPx });
  }
  if (stitches > STITCH_WARN) {
    warnings.push(
      `Large design (${stitches.toLocaleString('en-US')} stitches) — a coarser quality or smaller size will sew faster.`,
    );
  }
  if (!segments.length) {
    warnings.push('Nothing to stitch — try adjusting brightness, contrast or the threshold.');
  }

  return {
    segments,
    stats: {
      stitches,
      layers: segments.map((s) => ({ color: s.color, stitches: s.records.filter((r) => r.command === CMD.STITCH).length })),
      widthMm: Number(widthMm.toFixed(1)),
      heightMm: Number(heightMm.toFixed(1)),
    },
    warnings,
  };
}

/** Sanity check every emitted record fits one DST record. */
export function recordsInSpec(segments) {
  for (const seg of segments) {
    for (const r of seg.records) {
      if (Math.abs(r.dx) > MAX_DELTA || Math.abs(r.dy) > MAX_DELTA) return false;
    }
  }
  return true;
}