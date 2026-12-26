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
function fillRows(shapes, pitch, from = [0, 0]) {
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
      if (cur === null) cur = pushJump(records, from, [sx, ry]);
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

/** Ellipse polygon points (n segments), centred at (cx, cy). */
function ell(cx, cy, rx, ry, n = 16) {
  const pts = [];
  for (let k = 0; k < n; k += 1) {
    const a = (k / n) * Math.PI * 2;
    pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
  }
  return pts;
}

/** Sample a quadratic bezier (p0, ctrl, p1) into n+1 points. */
function quad(p0, c, p1, n = 14) {
  const pts = [];
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const u = 1 - t;
    pts.push([
      u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0],
      u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1],
    ]);
  }
  return pts;
}

/** Top arc of an ellipse (sleepy-lid centreline), 160° down to 20°. */
function arcTop(cx, cy, rx, ry, n = 10) {
  const pts = [];
  for (let i = 0; i <= n; i += 1) {
    const a = ((160 - (140 * i) / n) * Math.PI) / 180;
    pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
  }
  return pts;
}

/** Resample a polyline to uniform arc-length `pitch` steps. */
function resample(centerline, pitch) {
  const line = [centerline[0]];
  let carry = 0;
  for (let i = 1; i < centerline.length; i += 1) {
    let ax = line[line.length - 1][0];
    let ay = line[line.length - 1][1];
    const [bx, by] = centerline[i];
    let seg = Math.hypot(bx - ax, by - ay);
    while (carry + seg >= pitch && seg > 0) {
      const f = (pitch - carry) / seg;
      ax += (bx - ax) * f;
      ay += (by - ay) * f;
      line.push([ax, ay]);
      carry = 0;
      seg = Math.hypot(bx - ax, by - ay);
    }
    carry += seg;
  }
  return line;
}

/**
 * Satin (zigzag) column along a centreline: alternating tips across `band`,
 * one stitch per `pitch` step. First record jumps in from `from`.
 */
function satinPath(centerline, { band, pitch, from = [0, 0] }) {
  const line = resample(centerline, pitch);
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
    const tipX = Math.round(x - dy * half * side);
    const tipY = Math.round(y + dx * half * side);
    if (prev === null) {
      prev = pushJump(records, from, [tipX, tipY]);
    } else {
      records.push({ dx: tipX - prev[0], dy: tipY - prev[1], command: CMD.STITCH });
      prev = [tipX, tipY];
    }
  }
  return records;
}

/** Archimedean spiral centreline (cheek swirls). */
function spiralPts(cx, cy, r0, r1, turns, n = 60) {
  const pts = [];
  const tMax = turns * Math.PI * 2;
  for (let i = 0; i <= n; i += 1) {
    const t = (i / n) * tMax;
    const r = r0 + ((r1 - r0) * i) / n;
    pts.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]);
  }
  return pts;
}

/** Absolute machine position after walking a record list from `start`. */
function walkEnd(records, start = [0, 0]) {
  let [x, y] = start;
  for (const r of records) {
    x += r.dx;
    y += r.dy;
  }
  return [x, y];
}

/**
 * Compose colour segments into one record list: each segment after the
 * first begins with a DST colour-change stop (machine pauses for the next
 * thread), then its own stitches.
 */
export function composeSegments(segments) {
  const records = [];
  segments.forEach((seg, i) => {
    if (i > 0) records.push({ dx: 0, dy: 0, command: CMD.COLOR_CHANGE });
    records.push(...seg.records);
  });
  return records;
}

/**
 * Hattori-style ninja boy, multi-colour: blue hood + scarf + outfit, skin
 * face/hands/feet, yellow lattice undershirt (collar + crossed forearms)
 * and sword hilt, white eyes/cuffs/bows/sandals, red sash bow + cheek
 * swirls, black lids/frown/nose/details. Stitched in stacking order so
 * later threads sit on earlier ones. ~90 mm tall, 6 thread blocks.
 */
export function hattoriDesign({ scale = 10, pitch = 6 } = {}) {
  const S = (pts) => pts.map(([x, y]) => [Math.round(x * scale), Math.round(y * scale)]);
  const fill = (shapes, from) =>
    fillRows(shapes.map(({ pts, hole }) => ({ pts: S(pts), hole })), pitch, from);
  const satin = (pts, band, pt, from) =>
    satinPath(S(pts), { band: band * scale, pitch: pt * scale, from });

  // 1 — BLUE: hood, scarf, torso, sleeves, baggy pants.
  let pos = [0, 0];
  const blue = fill([
    { pts: ell(0, 72, 14.5, 17.5, 20) },
    { pts: [[11, 74], [16, 80], [21, 80], [25, 74], [21, 73], [24, 67], [17, 66], [11, 70]] },
    { pts: [[-9.5, 57], [9.5, 57], [12.5, 36], [-12.5, 36]] },
    { pts: [[-10, 56], [-14, 49], [-11, 45], [-7, 52]] },
    { pts: [[10, 56], [14, 49], [11, 45], [7, 52]] },
    { pts: [[-12.5, 38], [-1.5, 38], [-2, 14], [-4, 10], [-9.5, 10], [-12.5, 15]] },
    { pts: [[12.5, 38], [1.5, 38], [2, 14], [4, 10], [9.5, 10], [12.5, 15]] },
  ]);
  pos = walkEnd(blue, pos);

  // 2 - YELLOW: lattice undershirt (collar + forearms), hilt, scabbard tip.
  // Stitched before the skin so the raised hand lands on top of the forearm.
  const yellow = fill(
    [
      { pts: [[-6.5, 60], [6.5, 60], [0, 51]] },
      { pts: [[-11, 44], [-11, 49.5], [2.5, 50.5], [2.5, 45]] },
      { pts: [[12, 43.5], [13.5, 47.5], [3, 52.5], [1.5, 48.5]] },
      { pts: [[-8.5, 63.5], [-5.5, 66.5], [-19.5, 79.5], [-22.5, 76.5]] },
      { pts: [[18.5, 29.5], [21.5, 32], [20, 34], [17, 31.5]] },
    ],
    pos,
  );
  pos = walkEnd(yellow, pos);

  // 3 - SKIN: face, raised-finger hand, feet (over the forearms so the
  // hand reads as in front of the crossed arms).
  const skin = fill(
    [
      { pts: ell(0, 70, 10.5, 13.5, 20) },
      { pts: [[-1, 46], [6, 46], [6.5, 55], [5.5, 59], [0, 59], [-1, 55]] },
      { pts: [[1.2, 57], [3.6, 57], [3.6, 66], [1.2, 66]] },
      { pts: ell(-6, 5.5, 4.6, 3.6) },
      { pts: ell(6.5, 5.5, 5, 3.6) },
    ],
    pos,
  );
  pos = walkEnd(skin, pos);

  // 4 - WHITE: eyes, cuffs, ankle bows, sandal soles + straps.
  const white = fill(
    [
      { pts: ell(-4.6, 76, 3.6, 5.2, 16) },
      { pts: ell(4.8, 76, 3.6, 5.2, 16) },
      { pts: ell(-11.5, 46.5, 3.2, 3.6) },
      { pts: ell(12, 45.5, 3.2, 3.6) },
      { pts: [[-5, 11], [-8.5, 13], [-8.5, 9]] },
      { pts: [[-5, 11], [-1.5, 13], [-1.5, 9]] },
      { pts: ell(-5, 11, 1.2, 1.2, 10) },
      { pts: [[6, 11], [2.5, 13], [2.5, 9]] },
      { pts: [[6, 11], [9.5, 13], [9.5, 9]] },
      { pts: ell(6, 11, 1.2, 1.2, 10) },
      { pts: ell(-6, 2.6, 6, 2.6, 14) },
      { pts: ell(6.5, 2.6, 6.5, 2.6, 14) },
      { pts: [[-9, 7], [-7.5, 8.5], [-2, 4.5], [-3.5, 3]] },
      { pts: [[4, 8.5], [5.5, 10], [11, 6], [9.5, 4.5]] },
    ],
    pos,
  );
  pos = walkEnd(white, pos);

  // 5 — RED: sash band + bow, cheek swirls.
  const sash = fill(
    [
      { pts: [[-12.5, 35.5], [12.5, 35.5], [13, 41], [-13, 41]] },
      { pts: [[-2.5, 38.5], [-8, 42], [-8, 35]] },
      { pts: [[-1.5, 38.5], [4, 42], [4, 35]] },
      { pts: ell(-2, 38.5, 1.6, 1.6, 10) },
      { pts: [[-2.5, 38], [-4.5, 31], [-2.5, 31]] },
      { pts: [[-0.5, 38], [1.5, 31], [3.5, 31]] },
    ],
    pos,
  );
  pos = walkEnd(sash, pos);
  const swirlL = satin(spiralPts(-7.6, 67.5, 0.4, 2.4, 1.8), 1.0, 0.5, pos);
  pos = walkEnd(swirlL, pos);
  const swirlR = satin(spiralPts(7.8, 67.5, 0.4, 2.4, 1.8), 1.0, 0.5, pos);
  pos = walkEnd(swirlR, pos);
  const red = [...sash, ...swirlL, ...swirlR];

  // 6 — BLACK: scabbard, hilt triangles, toes, lids, frown, nose.
  let b = pos;
  const sheath = fill(
    [
      { pts: [[9, 42], [12, 44.5], [21.5, 32], [18.5, 29.5]] },
      { pts: [[-13, 68], [-11, 70], [-14, 71]] },
      { pts: [[-16, 71], [-14, 73], [-17, 74]] },
      { pts: [[-19, 74], [-17, 76], [-20, 77]] },
      { pts: ell(-8, 4, 0.6, 0.6, 8) },
      { pts: ell(-6.2, 4.6, 0.6, 0.6, 8) },
      { pts: ell(-4.4, 4, 0.6, 0.6, 8) },
      { pts: ell(5, 4, 0.6, 0.6, 8) },
      { pts: ell(6.8, 4.6, 0.6, 0.6, 8) },
      { pts: ell(8.6, 4, 0.6, 0.6, 8) },
    ],
    b,
  );
  b = walkEnd(sheath, b);
  const lidL = satin(arcTop(-4.6, 75.2, 3.4, 4.6), 1.2, 0.4, b);
  b = walkEnd(lidL, b);
  const lidR = satin(arcTop(4.8, 75.2, 3.4, 4.6), 1.2, 0.4, b);
  b = walkEnd(lidR, b);
  const frown = satin(quad([-5.5, 65], [0, 61.8], [5.5, 65]), 1.0, 0.4, b);
  b = walkEnd(frown, b);
  const nose = satin(ell(0.5, 71.5, 1.7, 2, 12), 0.8, 0.4, b);
  const black = [...sheath, ...lidL, ...lidR, ...frown, ...nose];

  return [
    { name: 'BLUE', records: blue },
    { name: 'YELLOW', records: yellow },
    { name: 'SKIN', records: skin },
    { name: 'WHITE', records: white },
    { name: 'RED', records: red },
    { name: 'BLACK', records: black },
  ];
}