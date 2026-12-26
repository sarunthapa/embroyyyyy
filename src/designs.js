/**
 * designs — stitch programs for the sample DST files (pure data, 0.1 mm).
 *
 * A design is an array of { dx, dy, command? } records; coordinates are
 * relative to the previous position, Y grows up (machine convention).
 */

import { CMD } from './dstWriter.js';

/**
 * Sample a parametric curve into stitch records, splitting any step longer
 * than the per-record comfort limit (≤100 units ≈ 10 mm per stitch).
 */
function sampleCurve(points, { close = false } = {}) {
  const records = [];
  const pts = close ? [...points, points[0]] : points;
  let prev = pts[0];
  for (let i = 1; i < pts.length; i += 1) {
    const p = pts[i];
    const dx = p[0] - prev[0];
    const dy = p[1] - prev[1];
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 100));
    for (let s = 0; s < steps; s += 1) {
      const sx = Math.round(dx / steps);
      const sy = Math.round(dy / steps);
      records.push({ dx: sx, dy: sy, command: CMD.STITCH });
      prev = [prev[0] + sx, prev[1] + sy];
    }
    prev = [p[0], p[1]];
  }
  return records;
}

/**
 * Heart outline: the classic parametric heart, ~50 mm wide. Opens with a
 * jump from the machine origin to the curve start (no stitch on the move).
 */
export function heartDesign() {
  const scale = 1.6; // curve units → 0.1 mm
  const N = 140;
  const points = [];
  for (let i = 0; i < N; i += 1) {
    const t = (i / N) * Math.PI * 2;
    const x = 16 * Math.sin(t) ** 3;
    const y =
      13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    points.push([Math.round(x * scale), Math.round(y * scale)]);
  }
  const [startX, startY] = points[0];
  return [
    { dx: startX, dy: startY, command: CMD.JUMP },
    ...sampleCurve(points, { close: true }),
  ];
}

/** A simple square block — proves multi-run stitches and a colour change. */
export function squareDesign(size = 300) {
  return sampleCurve(
    [
      [0, 0],
      [size, 0],
      [size, size],
      [0, size],
      [0, 0],
    ],
    { close: true },
  );
}

/**
 * Uzumaki spiral crest: an Archimedean spiral with a gently hooked tail,
 * stitched as a dense zigzag (satin-like) column that follows the curve.
 *
 * The centreline (spiral + tail) is resampled to a uniform arc-length
 * `pitch`; every sample emits one stitch tip on alternating sides of the
 * curve normal — the classic zigzag column. Units are 0.1 mm; the defaults
 * give a ~63 mm crest with a 3 mm wide line.
 */
export function uzumakiSpiralDesign({
  turns = 2.6,
  innerR = 25,
  outerR = 300,
  band = 30,
  pitch = 5,
  tailLen = 70,
} = {}) {
  // 1. Spiral centreline (densely sampled; resampled below).
  const thetaMax = turns * Math.PI * 2;
  const spiral = [];
  const dTheta = 0.01;
  for (let t = 0; t < thetaMax; t += dTheta) {
    const r = innerR + ((outerR - innerR) * t) / thetaMax;
    spiral.push([r * Math.cos(t), r * Math.sin(t)]);
  }

  // 2. Tangential tail with a slight hook so the crest reads as a swirl.
  const n = spiral.length;
  const [ex, ey] = spiral[n - 1];
  const [px, py] = spiral[n - 2];
  let tx = ex - px;
  let ty = ey - py;
  const tl = Math.hypot(tx, ty) || 1;
  tx /= tl;
  ty /= tl;
  const centerline = spiral.slice();
  for (let s = pitch; s <= tailLen; s += pitch) {
    const hook = 0.004 * s * s; // perpendicular curl, ~2 mm at the tip
    centerline.push([ex + tx * s - ty * hook, ey + ty * s + tx * hook]);
  }

  // 3. Resample the centreline to uniform `pitch` arc length.
  const line = [centerline[0]];
  let carry = 0;
  for (let i = 1; i < centerline.length; i += 1) {
    let ax = line[line.length - 1][0];
    let ay = line[line.length - 1][1];
    const [bx, by] = centerline[i];
    let seg = Math.hypot(bx - ax, by - ay);
    while (carry + seg >= pitch) {
      const need = pitch - carry;
      const f = need / seg;
      ax += (bx - ax) * f;
      ay += (by - ay) * f;
      line.push([ax, ay]);
      carry = 0;
      seg = Math.hypot(bx - ax, by - ay);
    }
    carry += seg;
  }

  // 4. Zigzag column: alternate tips across the band along the normal.
  const half = band / 2;
  const records = [];
  let prev = null;
  for (let i = 0; i < line.length; i += 1) {
    const [x, y] = line[i];
    const [ox, oy] = line[Math.max(i - 1, 0)];
    const [qx, qy] = line[Math.min(i + 1, line.length - 1)];
    let dx = qx - ox;
    let dy = qy - oy;
    const l = Math.hypot(dx, dy) || 1;
    dx /= l;
    dy /= l;
    const side = i % 2 === 0 ? 1 : -1;
    // Tips land on whole 0.1 mm units so record deltas stay integral.
    const tipX = Math.round(x - dy * half * side);
    const tipY = Math.round(y + dx * half * side);
    if (prev === null) {
      records.push({ dx: tipX, dy: tipY, command: CMD.JUMP });
    } else {
      records.push({ dx: tipX - prev[0], dy: tipY - prev[1], command: CMD.STITCH });
    }
    prev = [tipX, tipY];
  }
  return records;
}

/** Signed area of a polygon (positive = counter-clockwise). */
function signedArea(pts) {
  let s = 0;
  for (let i = 0; i < pts.length; i += 1) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    s += x1 * y2 - x2 * y1;
  }
  return s / 2;
}

/** Push a travel move as jump records, split so each stays inside ±121. */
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
 * Row-fill a set of polygons with the nonzero winding rule: solids are
 * normalised to CCW and holes to CW, so overlapping solids union cleanly
 * and holes stay open. Each scanline row becomes run-stitch segments
 * (split to the per-record range), separated by travel jumps.
 */
function fillRows(shapes, pitch) {
  const polys = shapes.map(({ pts, hole = false }) => {
    const ccw = signedArea(pts) > 0;
    return ccw === !hole ? pts : pts.slice().reverse();
  });
  let minY = Infinity;
  let maxY = -Infinity;
  for (const pts of polys) {
    for (const [, y] of pts) {
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  }
  const records = [];
  let cur = null; // current machine position after the last record
  for (let y = minY + pitch / 2; y < maxY; y += pitch) {
    const crossings = [];
    for (const pts of polys) {
      for (let i = 0; i < pts.length; i += 1) {
        const [ax, ay] = pts[i];
        const [bx, by] = pts[(i + 1) % pts.length];
        if ((ay > y) !== (by > y)) {
          const t = (y - ay) / (by - ay);
          crossings.push({ x: ax + (bx - ax) * t, d: by > ay ? 1 : -1 });
        }
      }
    }
    crossings.sort((a, b) => a.x - b.x);
    let w = 0;
    let start = null;
    const segs = [];
    for (const c of crossings) {
      const prevW = w;
      w += c.d;
      if (prevW === 0 && w !== 0) start = c.x;
      else if (prevW !== 0 && w === 0 && start !== null) {
        segs.push([start, c.x]);
        start = null;
      }
    }
    const ry = Math.round(y);
    for (const [x0, x1] of segs) {
      const sx = Math.round(x0);
      if (cur === null) cur = pushJump(records, [0, 0], [sx, ry]);
      else cur = pushJump(records, cur, [sx, ry]);
      const len = x1 - x0;
      const steps = Math.max(1, Math.ceil(len / 120));
      let cx = sx;
      for (let s = 0; s < steps; s += 1) {
        const nx = Math.round(x0 + (len * (s + 1)) / steps);
        records.push({ dx: nx - cx, dy: 0, command: CMD.STITCH });
        cx = nx;
      }
      cur = [cx, ry];
    }
  }
  return records;
}

/**
 * Ninja character (Hattori-style shinobi): hooded head with an eye slit and
 * two eyes, headband tails, belted torso, planted legs and a raised sword.
 * Filled as one colour block with the face slit left open (fabric shows
 * through) — the classic embroidered ninja patch read. ~86 mm tall.
 */
export function ninjaDesign({ scale = 10, pitch = 6 } = {}) {
  const S = (pts) => pts.map(([x, y]) => [Math.round(x * scale), Math.round(y * scale)]);
  const head = [];
  for (let k = 0; k < 12; k += 1) {
    const a = (k / 12) * Math.PI * 2;
    head.push([12 * Math.cos(a), 58 + 12 * Math.sin(a)]);
  }
  const shapes = [
    { pts: S(head) },
    { pts: S([[-9, 56], [9, 56], [9, 62], [-9, 62]]), hole: true },
    { pts: S([[-6.5, 57.5], [-2.5, 57.5], [-2.5, 60.5], [-6.5, 60.5]]) },
    { pts: S([[2.5, 57.5], [6.5, 57.5], [6.5, 60.5], [2.5, 60.5]]) },
    { pts: S([[9, 59], [17, 58], [23, 53], [21, 51], [15, 55], [9, 56]]) },
    { pts: S([[9, 54], [16, 52], [21, 47], [19, 45], [13, 50], [9, 51]]) },
    { pts: S([[-9, 48], [9, 48], [11, 28], [-11, 28]]) },
    { pts: S([[-11.5, 30], [11.5, 30], [11.5, 26], [-11.5, 26]]) },
    { pts: S([[-10, 28], [-2, 28], [-3, 9], [-11, 9]]) },
    { pts: S([[-12, 9], [-1, 9], [-1, 4], [-13, 4]]) },
    { pts: S([[10, 28], [2, 28], [3, 9], [11, 9]]) },
    { pts: S([[12, 9], [1, 9], [1, 4], [13, 4]]) },
    { pts: S([[8, 46], [12, 45], [19, 57], [15, 59]]) },
    { pts: S([[-8, 46], [-12, 45], [-15, 30], [-11, 29]]) },
    { pts: S([[13, 56], [25, 55], [25, 53], [13, 54]]) },
    { pts: S([[16, 57], [20, 57], [23, 84], [20, 84]]) },
    { pts: S([[20, 84], [23, 84], [21.5, 90]]) },
  ];
  return fillRows(shapes, pitch);
}