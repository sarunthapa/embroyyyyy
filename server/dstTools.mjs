// Commercial Tajima DST Optimizer, Binary Stitch Geometry Engine, Multi-Brand Thread Matcher,
// Basting/Knockdown/Step-and-Repeat Generators, Quality Analyzer, and Shop Production Spec Engine.
// Pure zero-dependency Node.js ES module.

import zlib from 'node:zlib';

const MAX_DST_STEP = 121; // 12.1 mm per 3-byte Tajima record (units = 0.1 mm)

// Curated multi-brand commercial embroidery thread catalog (6 major industrial thread brands)
const THREAD_CATALOG = [
  { hex: '#ffffff', name: 'Snow White',       madeira: '1801', rayon: '1001', isacord: '0015', ra: '2297', brother: '001', gutermann: '1001' },
  { hex: '#f4f1ea', name: 'Natural Cream',    madeira: '1802', rayon: '1071', isacord: '0108', ra: '2342', brother: '002', gutermann: '1002' },
  { hex: '#141414', name: 'Jet Black',        madeira: '1800', rayon: '1000', isacord: '0020', ra: '2296', brother: '900', gutermann: '1000' },
  { hex: '#232925', name: 'Charcoal Black',   madeira: '1800', rayon: '1000', isacord: '0020', ra: '2296', brother: '900', gutermann: '1000' },
  { hex: '#525866', name: 'Slate Grey',       madeira: '1841', rayon: '1041', isacord: '0142', ra: '2407', brother: '707', gutermann: '1097' },
  { hex: '#9ca3af', name: 'Silver Grey',      madeira: '1811', rayon: '1011', isacord: '0131', ra: '2592', brother: '005', gutermann: '1095' },
  { hex: '#d1052a', name: 'Crimson Red',      madeira: '1838', rayon: '1147', isacord: '1902', ra: '2263', brother: '800', gutermann: '1156' },
  { hex: '#ef4444', name: 'Bright Red',       madeira: '1839', rayon: '1037', isacord: '1701', ra: '2249', brother: '800', gutermann: '1155' },
  { hex: '#991b1b', name: 'Deep Maroon',      madeira: '1981', rayon: '1181', isacord: '2222', ra: '2256', brother: '817', gutermann: '1263' },
  { hex: '#f55502', name: 'Tangerine Orange', madeira: '1965', rayon: '1065', isacord: '1304', ra: '2422', brother: '208', gutermann: '1125' },
  { hex: '#f97316', name: 'Bright Orange',    madeira: '1878', rayon: '1078', isacord: '1106', ra: '2330', brother: '209', gutermann: '1122' },
  { hex: '#f9e137', name: 'Sunflower Yellow', madeira: '1824', rayon: '1024', isacord: '0600', ra: '2218', brother: '205', gutermann: '1062' },
  { hex: '#eab308', name: 'Golden Yellow',    madeira: '1972', rayon: '1070', isacord: '0704', ra: '2220', brother: '206', gutermann: '1068' },
  { hex: '#a16207', name: 'Ochre Gold',       madeira: '1825', rayon: '1025', isacord: '0832', ra: '2473', brother: '323', gutermann: '1116' },
  { hex: '#78350f', name: 'Chestnut Brown',   madeira: '1858', rayon: '1058', isacord: '1355', ra: '2268', brother: '307', gutermann: '1142' },
  { hex: '#d6b48c', name: 'Warm Tan',         madeira: '1873', rayon: '1073', isacord: '1061', ra: '2344', brother: '339', gutermann: '1084' },
  { hex: '#22c55e', name: 'Kelly Green',      madeira: '1851', rayon: '1051', isacord: '5510', ra: '2274', brother: '513', gutermann: '1214' },
  { hex: '#15803d', name: 'Forest Green',     madeira: '1989', rayon: '1169', isacord: '5633', ra: '2242', brother: '509', gutermann: '1220' },
  { hex: '#84cc16', name: 'Lime Green',       madeira: '1849', rayon: '1049', isacord: '5822', ra: '2310', brother: '534', gutermann: '1205' },
  { hex: '#0d9488', name: 'Teal Green',       madeira: '1993', rayon: '1093', isacord: '4625', ra: '2281', brother: '502', gutermann: '1234' },
  { hex: '#05a7d8', name: 'Cyan Sky Blue',    madeira: '1876', rayon: '1076', isacord: '3902', ra: '2302', brother: '406', gutermann: '1251' },
  { hex: '#38bdf8', name: 'Baby Blue',        madeira: '1829', rayon: '1029', isacord: '3820', ra: '2203', brother: '415', gutermann: '1245' },
  { hex: '#2563eb', name: 'Royal Blue',       madeira: '1934', rayon: '1042', isacord: '3522', ra: '2232', brother: '405', gutermann: '1266' },
  { hex: '#1e3a8a', name: 'Midnight Navy',    madeira: '1967', rayon: '1043', isacord: '3544', ra: '2224', brother: '420', gutermann: '1272' },
  { hex: '#6366f1', name: 'Indigo Blue',      madeira: '1832', rayon: '1032', isacord: '3114', ra: '2376', brother: '612', gutermann: '1278' },
  { hex: '#8b5cf6', name: 'Electric Violet',  madeira: '1833', rayon: '1033', isacord: '2910', ra: '2264', brother: '613', gutermann: '1285' },
  { hex: '#7e22ce', name: 'Royal Purple',     madeira: '1932', rayon: '1122', isacord: '2810', ra: '2236', brother: '607', gutermann: '1288' },
  { hex: '#ec4899', name: 'Hot Pink',         madeira: '1921', rayon: '1109', isacord: '2320', ra: '2223', brother: '086', gutermann: '1175' },
  { hex: '#f9a8d4', name: 'Blush Pink',       madeira: '1815', rayon: '1015', isacord: '2560', ra: '2219', brother: '085', gutermann: '1168' },
];

export const THREAD_BRAND_LABELS = {
  'madeira-polyneon': { label: 'Madeira Polyneon', field: 'madeira', prefix: 'Madeira #' },
  'madeira-rayon':    { label: 'Madeira Classic Rayon', field: 'rayon', prefix: 'Rayon #' },
  'isacord':          { label: 'Isacord 40', field: 'isacord', prefix: 'Isacord #' },
  'robison-anton':    { label: 'Robison-Anton', field: 'ra', prefix: 'R-A #' },
  'brother':          { label: 'Brother Embroidery', field: 'brother', prefix: 'Brother #' },
  'gutermann':        { label: 'Gutermann Sulky', field: 'gutermann', prefix: 'Sulky #' },
};

export function hexToRgb(hex) {
  const clean = String(hex || '#1e1e1e').replace(/^#/, '').trim();
  if (/^[0-9a-f]{6}$/i.test(clean)) {
    const n = parseInt(clean, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  return [30, 30, 30];
}

export function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}

export function matchCommercialThread(hex, brandId = 'madeira-polyneon') {
  const [r, g, b] = hexToRgb(hex);
  let best = THREAD_CATALOG[0];
  let bestD = Infinity;
  for (const t of THREAD_CATALOG) {
    const [tr, tg, tb] = hexToRgb(t.hex);
    const rMean = (r + tr) * 0.5;
    const dr = r - tr, dg = g - tg, db = b - tb;
    const d = (2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db;
    if (d < bestD) {
      bestD = d;
      best = t;
    }
  }
  const brandMeta = THREAD_BRAND_LABELS[brandId] || THREAD_BRAND_LABELS['madeira-polyneon'];
  const brandCode = `${brandMeta.prefix}${best[brandMeta.field] || best.madeira}`;
  return {
    hex: rgbToHex(r, g, b),
    name: best.name,
    brandId: brandId || 'madeira-polyneon',
    brandLabel: brandMeta.label,
    brandCode,
    madeira: `Madeira #${best.madeira}`,
    brother: `Brother #${best.brother}`,
    isacord: `Isacord #${best.isacord}`,
    ra: `R-A #${best.ra}`,
  };
}

// ==================== TAJIMA DST BINARY DECODER & ENCODER ====================
function encodeBalancedTernary(dx, dy, op) {
  let x = dx;
  let y = -dy; // Tajima DST stores +Y upward
  let b0 = 0, b1 = 0, b2 = 0;

  if (x > 40) { b2 |= 0x04; x -= 81; }
  if (x < -40) { b2 |= 0x08; x += 81; }
  if (x > 13) { b1 |= 0x04; x -= 27; }
  if (x < -13) { b1 |= 0x08; x += 27; }
  if (x > 4) { b0 |= 0x04; x -= 9; }
  if (x < -4) { b0 |= 0x08; x += 9; }
  if (x > 1) { b1 |= 0x01; x -= 3; }
  if (x < -1) { b1 |= 0x02; x += 3; }
  if (x > 0) { b0 |= 0x01; x -= 1; }
  if (x < 0) { b0 |= 0x02; x += 1; }

  if (y > 40) { b2 |= 0x20; y -= 81; }
  if (y < -40) { b2 |= 0x10; y += 81; }
  if (y > 13) { b1 |= 0x20; y -= 27; }
  if (y < -13) { b1 |= 0x10; y += 27; }
  if (y > 4) { b0 |= 0x20; y -= 9; }
  if (y < -4) { b0 |= 0x10; y += 9; }
  if (y > 1) { b1 |= 0x80; y -= 3; }
  if (y < -1) { b1 |= 0x40; y += 3; }
  if (y > 0) { b0 |= 0x80; y -= 1; }
  if (y < 0) { b0 |= 0x40; y += 1; }

  if (op === 'END') return [0x00, 0x00, 0xf3];
  if (op === 'COLOR') return [0x00, 0x00, 0xc3];
  if (op === 'JUMP') return [b0, b1, b2 | 0x83];
  return [b0, b1, b2 | 0x03];
}

export function decodeDst(buf) {
  if (!buf || buf.length < 512) {
    throw new Error('Invalid DST buffer (under 512 bytes)');
  }
  const headerStr = buf.subarray(0, 512).toString('ascii');
  const cmds = [];
  let x = 0;
  let y = 0;

  for (let i = 512; i + 2 < buf.length; i += 3) {
    const b0 = buf[i];
    const b1 = buf[i + 1];
    const b2 = buf[i + 2];

    if (b0 === 0x00 && b1 === 0x00 && b2 === 0xf3) {
      cmds.push({ op: 'END', dx: 0, dy: 0, x, y });
      break;
    }

    let dx = 0;
    let dyUp = 0;
    if (b0 & 0x01) dx += 1;
    if (b0 & 0x02) dx -= 1;
    if (b0 & 0x04) dx += 9;
    if (b0 & 0x08) dx -= 9;
    if (b0 & 0x80) dyUp += 1;
    if (b0 & 0x40) dyUp -= 1;
    if (b0 & 0x20) dyUp += 9;
    if (b0 & 0x10) dyUp -= 9;

    if (b1 & 0x01) dx += 3;
    if (b1 & 0x02) dx -= 3;
    if (b1 & 0x04) dx += 27;
    if (b1 & 0x08) dx -= 27;
    if (b1 & 0x80) dyUp += 3;
    if (b1 & 0x40) dyUp -= 3;
    if (b1 & 0x20) dyUp += 27;
    if (b1 & 0x10) dyUp -= 27;

    if (b2 & 0x04) dx += 81;
    if (b2 & 0x08) dx -= 81;
    if (b2 & 0x20) dyUp += 81;
    if (b2 & 0x10) dyUp -= 81;

    const dy = -dyUp;
    let op = 'STITCH';
    if ((b2 & 0xc3) === 0xc3) op = 'COLOR';
    else if ((b2 & 0x83) === 0x83) op = 'JUMP';

    x += dx;
    y += dy;
    cmds.push({ op, dx, dy, x, y });
  }

  return { headerStr, cmds };
}

function splitLongMove(dx, dy, op, maxStep = MAX_DST_STEP) {
  const cap = Math.max(10, Math.min(MAX_DST_STEP, Math.round(maxStep)));
  const out = [];
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / cap));
  let remX = dx;
  let remY = dy;
  for (let s = steps; s >= 1; s--) {
    const sx = Math.round(remX / s);
    const sy = Math.round(remY / s);
    remX -= sx;
    remY -= sy;
    out.push({ op, dx: sx, dy: sy });
  }
  return out;
}

export function encodeDst({
  name = 'DESIGN',
  cmds = [],
  colors = [],
  threadBrand = 'madeira-polyneon',
  embedTcHeader = true,
  maxJumpStepMm = 12.1,
  maxDstStitchSplitMm = 12.1,
}) {
  const maxJumpUnits = Math.max(30, Math.min(MAX_DST_STEP, Math.round((Number(maxJumpStepMm) || 12.1) * 10)));
  const maxStitchUnits = Math.max(40, Math.min(MAX_DST_STEP, Math.round((Number(maxDstStitchSplitMm) || 12.1) * 10)));

  const records = [];
  let x = 0, y = 0;
  let minX = 0, maxX = 0, minY = 0, maxY = 0;
  let colorChanges = 0;

  for (const c of cmds) {
    if (c.op === 'END') {
      records.push({ op: 'END', dx: 0, dy: 0 });
      continue;
    }
    if (c.op === 'COLOR') {
      colorChanges++;
      records.push({ op: 'COLOR', dx: 0, dy: 0 });
      continue;
    }
    const stepCap = c.op === 'JUMP' ? maxJumpUnits : maxStitchUnits;
    const parts = splitLongMove(Math.round(c.dx), Math.round(c.dy), c.op, stepCap);
    for (const p of parts) {
      x += p.dx;
      y += p.dy;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      records.push(p);
    }
  }

  if (records.length === 0 || records[records.length - 1].op !== 'END') {
    records.push({ op: 'END', dx: 0, dy: 0 });
  }

  const safeLabel = String(name || 'DESIGN')
    .replace(/[^a-zA-Z0-9 _-]+/g, '')
    .trim()
    .slice(0, 16) || 'DESIGN';

  const padNum = (n, w) => String(Math.min(Math.pow(10, w) - 1, Math.max(0, Math.round(n)))).padStart(w, ' ');
  const ax = x;
  const ay = -y;

  let header = '';
  header += `LA:${safeLabel.padEnd(16, ' ')}\r`;
  header += `ST:${padNum(records.length, 7)}\r`;
  header += `CO:${padNum(colorChanges, 3)}\r`;
  header += `+X:${padNum(Math.abs(maxX), 5)}\r`;
  header += `-X:${padNum(Math.abs(minX), 5)}\r`;
  header += `+Y:${padNum(Math.abs(maxY), 5)}\r`;
  header += `-Y:${padNum(Math.abs(minY), 5)}\r`;
  header += `AX:${ax >= 0 ? '+' : '-'}${padNum(Math.abs(ax), 5)}\r`;
  header += `AY:${ay >= 0 ? '+' : '-'}${padNum(Math.abs(ay), 5)}\r`;
  header += `MX:+    0\r`;
  header += `MY:+    0\r`;
  header += `PD:******\r`;

  if (embedTcHeader !== false && colors.length > 0) {
    const compactTc = colors.length > 10;
    const ultraTc = colors.length > 14;
    for (const c of colors) {
      const hex = (typeof c === 'string' ? c : c.hex || '#1e1e1e').toLowerCase();
      const matched = matchCommercialThread(hex, threadBrand);
      const code = matched.brandCode.replace(/^[^#]*#/, '');
      const cleanName = matched.name.replace(/[^\x20-\x7e]/g, '').replace(/,/g, '').slice(0, ultraTc ? 5 : (compactTc ? 8 : 18));
      const tcLine = `TC:${matched.hex},${cleanName},${code}\r`;
      const ultraCompact = `TC:${matched.hex},,${code}\r`;
      if (header.length + tcLine.length + 1 <= 512) {
        header += tcLine;
      } else if (header.length + ultraCompact.length + 1 <= 512) {
        header += ultraCompact;
      } else {
        break;
      }
    }
  }

  const out = Buffer.alloc(512 + records.length * 3, 0x20);
  out.write(header, 0, 'ascii');
  if (header.length < 512) {
    out[header.length] = 0x1a;
  }

  let off = 512;
  for (const r of records) {
    const [b0, b1, b2] = encodeBalancedTernary(r.dx, r.dy, r.op);
    out[off++] = b0;
    out[off++] = b1;
    out[off++] = b2;
  }
  return out;
}

// ==================== PRO BINARY STITCH GEOMETRY HELPERS ====================
function cmdsToAbsolutePoints(cmds) {
  const out = [];
  let x = 0, y = 0;
  for (const c of cmds) {
    if (c.op === 'END') break;
    if (c.op === 'COLOR') {
      out.push({ op: 'COLOR', x, y });
    } else {
      x += c.dx;
      y += c.dy;
      out.push({ op: c.op, x, y });
    }
  }
  return out;
}

function absolutePointsToCmds(pts, {
  autoTrimThresholdMm = 0,
  forceTrimBeforeColor = false,
  returnToOrigin = false,
} = {}) {
  const cmds = [];
  let curX = 0, curY = 0;
  const trimThreshUnits = autoTrimThresholdMm > 0 ? Math.round(autoTrimThresholdMm * 10) : 0;

  // Group consecutive JUMP events so we can cleanly apply autoTrimThresholdMm
  let i = 0;
  while (i < pts.length) {
    const p = pts[i];
    if (p.op === 'COLOR') {
      if (forceTrimBeforeColor && cmds.length > 0 && cmds[cmds.length - 1].op !== 'COLOR') {
        cmds.push({ op: 'JUMP', dx: 0, dy: 0 }, { op: 'JUMP', dx: 0, dy: 0 }, { op: 'JUMP', dx: 0, dy: 0 });
      }
      cmds.push({ op: 'COLOR', dx: 0, dy: 0 });
      i++;
      continue;
    }

    if (p.op === 'JUMP') {
      let j = i;
      let targetX = p.x, targetY = p.y;
      let rawJumpCount = 0;
      while (j < pts.length && pts[j].op === 'JUMP') {
        targetX = pts[j].x;
        targetY = pts[j].y;
        rawJumpCount++;
        j++;
      }
      const dx = Math.round(targetX) - curX;
      const dy = Math.round(targetY) - curY;
      const dist = Math.hypot(dx, dy);

      if (trimThreshUnits > 0) {
        if (dist >= trimThreshUnits) {
          // Ensure at least 3 consecutive JUMP records (Tajima hardware trim trigger)
          const parts = splitLongMove(dx, dy, 'JUMP', 121);
          while (parts.length < 3) parts.unshift({ op: 'JUMP', dx: 0, dy: 0 });
          for (const seg of parts) cmds.push(seg);
        } else {
          // Below trim threshold: emit <= 2 jumps (or single jump) so machine does NOT waste time trimming
          if (dx !== 0 || dy !== 0) {
            cmds.push({ op: 'JUMP', dx, dy });
          }
        }
      } else {
        // Preserve original trim intent
        if (rawJumpCount >= 3) {
          const parts = splitLongMove(dx, dy, 'JUMP', 121);
          while (parts.length < 3) parts.unshift({ op: 'JUMP', dx: 0, dy: 0 });
          for (const seg of parts) cmds.push(seg);
        } else if (dx !== 0 || dy !== 0) {
          cmds.push({ op: 'JUMP', dx, dy });
        }
      }
      curX = Math.round(targetX);
      curY = Math.round(targetY);
      i = j;
      continue;
    }

    const tx = Math.round(p.x);
    const ty = Math.round(p.y);
    const dx = tx - curX;
    const dy = ty - curY;
    cmds.push({ op: 'STITCH', dx, dy });
    curX = tx;
    curY = ty;
    i++;
  }

  if (returnToOrigin && (curX !== 0 || curY !== 0)) {
    const back = splitLongMove(-curX, -curY, 'JUMP', 121);
    for (const seg of back) cmds.push(seg);
  }
  cmds.push({ op: 'END', dx: 0, dy: 0 });
  return cmds;
}

function computeStitchBounds(pts) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of pts) {
    if (p.op === 'STITCH') {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
  }
  if (!Number.isFinite(minX)) return { minX: 0, maxX: 0, minY: 0, maxY: 0, w: 0, h: 0, cx: 0, cy: 0 };
  return { minX, maxX, minY, maxY, w: maxX - minX, h: maxY - minY, cx: (minX + maxX) * 0.5, cy: (minY + maxY) * 0.5 };
}

function generateBastingBoxPts(bounds, marginMm = 8, stitchLenMm = 6) {
  const m = Math.max(2, Math.min(30, Number(marginMm) || 8)) * 10;
  const step = Math.max(3, Math.min(11, Number(stitchLenMm) || 6)) * 10;
  const x0 = Math.round(bounds.minX - m);
  const x1 = Math.round(bounds.maxX + m);
  const y0 = Math.round(bounds.minY - m);
  const y1 = Math.round(bounds.maxY + m);

  const corners = [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
  const out = [{ op: 'JUMP', x: x0, y: y0 }, { op: 'STITCH', x: x0, y: y0 }];
  for (let e = 0; e < 4; e++) {
    const [ax, ay] = corners[e];
    const [bx, by] = corners[e + 1];
    const dist = Math.hypot(bx - ax, by - ay);
    const n = Math.max(1, Math.round(dist / step));
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      out.push({ op: 'STITCH', x: Math.round(ax + (bx - ax) * t), y: Math.round(ay + (by - ay) * t) });
    }
  }
  return out;
}

function generateKnockdownPts(bounds, spacingMm = 2.5, marginMm = 2.5) {
  const sp = Math.max(1.2, Math.min(6, Number(spacingMm) || 2.5)) * 10;
  const m = Math.max(0, Math.min(12, Number(marginMm) || 2.5)) * 10;
  const step = 38; // 3.8 mm running stitch length for soft flat knockdown mesh
  const x0 = Math.round(bounds.minX - m);
  const x1 = Math.round(bounds.maxX + m);
  const y0 = Math.round(bounds.minY - m);
  const y1 = Math.round(bounds.maxY + m);
  const out = [];

  // Pass 1: Horizontal open lattice rows
  let rowIdx = 0;
  for (let y = y0; y <= y1; y += sp) {
    const yy = Math.round(y);
    const leftToRight = rowIdx % 2 === 0;
    const sx = leftToRight ? x0 : x1;
    const ex = leftToRight ? x1 : x0;
    if (out.length === 0) out.push({ op: 'JUMP', x: sx, y: yy }, { op: 'STITCH', x: sx, y: yy });
    else out.push({ op: 'STITCH', x: sx, y: yy });
    const n = Math.max(1, Math.round(Math.abs(ex - sx) / step));
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      out.push({ op: 'STITCH', x: Math.round(sx + (ex - sx) * t), y: yy });
    }
    rowIdx++;
  }

  // Pass 2: Perpendicular vertical open lattice rows (locks down towel/sherpa loops completely)
  let colIdx = 0;
  for (let x = x0; x <= x1; x += sp * 1.35) {
    const xx = Math.round(x);
    const topToBot = colIdx % 2 === 0;
    const sy = topToBot ? y0 : y1;
    const ey = topToBot ? y1 : y0;
    out.push({ op: 'STITCH', x: xx, y: sy });
    const n = Math.max(1, Math.round(Math.abs(ey - sy) / step));
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      out.push({ op: 'STITCH', x: xx, y: Math.round(sy + (ey - sy) * t) });
    }
    colIdx++;
  }
  return out;
}

// ==================== COMMERCIAL DST OPTIMIZER & PRO GEOMETRY PROCESSOR ====================
export function optimizeDst(buf, {
  name = 'DESIGN',
  colors = [],
  threadBrand = 'madeira-polyneon',
  minStitchMm = 0.6,
  cleanMicroStitches = true,
  guardDensity = true,
  needleHammerGuard = 'standard', // 'off' | 'standard' (<=4) | 'strict' (<=3)
  // Pro Binary Geometry & Production Options:
  rotateDeg = 0,
  mirrorH = false,
  mirrorV = false,
  scalePct = 100,
  pullCompXScale = 100,
  pullCompYScale = 100,
  originMode = 'center', // 'center' | 'bottom-center' | 'top-center' | 'top-left' | 'bottom-left'
  offsetXMm = 0,
  offsetYMm = 0,
  returnToOrigin = false,
  bastingBox = false,
  bastingMarginMm = 8,
  bastingStitchLenMm = 6,
  knockdownEnabled = false,
  knockdownSpacingMm = 2.5,
  knockdownMarginMm = 2.5,
  knockdownColorHex = '#1e293b',
  repeatCols = 1,
  repeatRows = 1,
  repeatGapMm = 12,
  autoTrimThresholdMm = 0,
  maxJumpStepMm = 12.1,
  forceTrimBeforeColor = false,
  maxDstStitchSplitMm = 12.1,
  embedTcHeader = true,
  pauseAfterStop = 0,
  stripMicroColorStops = 0,
} = {}) {
  const { cmds } = decodeDst(buf);
  const minUnits = Math.max(4, Math.round((Number(minStitchMm) || 0.6) * 10));
  const hammerLimit = needleHammerGuard === 'off' ? 999 : (needleHammerGuard === 'strict' ? 3 : 4);
  const useHammer = guardDensity && needleHammerGuard !== 'off';

  let workingCmds = cmds;
  let removedMicro = 0;
  let removedDense = 0;

  if (cleanMicroStitches || useHammer) {
    const cleaned = [];
    let curX = 0, curY = 0;
    let outX = 0, outY = 0;
    let justJumpedOrChanged = true;
    let cellHits = new Map();

    const recordCellHit = (px, py) => {
      const k = `${Math.floor(px / 6)},${Math.floor(py / 6)}`;
      cellHits.set(k, (cellHits.get(k) || 0) + 1);
    };

    const flushPendingAsStitch = (targetX, targetY) => {
      const dx = targetX - outX;
      const dy = targetY - outY;
      if (dx === 0 && dy === 0 && !justJumpedOrChanged) return;
      cleaned.push({ op: 'STITCH', dx, dy });
      recordCellHit(targetX, targetY);
      outX = targetX;
      outY = targetY;
      justJumpedOrChanged = false;
    };

    for (let i = 0; i < cmds.length; i++) {
      const c = cmds[i];
      curX += c.dx;
      curY += c.dy;

      if (c.op === 'END') {
        cleaned.push({ op: 'END', dx: 0, dy: 0 });
        break;
      }

      if (c.op === 'COLOR') {
        if (outX !== curX || outY !== curY) flushPendingAsStitch(curX, curY);
        cleaned.push({ op: 'COLOR', dx: 0, dy: 0 });
        justJumpedOrChanged = true;
        cellHits = new Map();
        continue;
      }

      if (c.op === 'JUMP') {
        const prevX = curX - c.dx;
        const prevY = curY - c.dy;
        if (outX !== prevX || outY !== prevY) {
          const tailDist = Math.hypot(prevX - outX, prevY - outY);
          if (tailDist >= minUnits) flushPendingAsStitch(prevX, prevY);
        }
        cleaned.push({ op: 'JUMP', dx: curX - outX, dy: curY - outY });
        outX = curX;
        outY = curY;
        justJumpedOrChanged = true;
        continue;
      }

      const dx = curX - outX;
      const dy = curY - outY;
      const dist = Math.hypot(dx, dy);

      if (dist === 0) {
        if (justJumpedOrChanged) {
          const next = cmds[i + 1];
          if (next && next.op === 'STITCH' && Math.hypot(next.dx, next.dy) >= minUnits) {
            removedMicro++;
            justJumpedOrChanged = false;
            continue;
          }
          cleaned.push({ op: 'STITCH', dx: 0, dy: 0 });
          recordCellHit(outX, outY);
          justJumpedOrChanged = false;
        } else {
          removedMicro++;
        }
        continue;
      }

      const next = cmds[i + 1];
      const isLastBeforeBreak = !next || next.op !== 'STITCH';

      if (cleanMicroStitches && dist < minUnits) {
        if (!isLastBeforeBreak || dist < 4.5) {
          removedMicro++;
          continue;
        }
      }

      if (useHammer && !isLastBeforeBreak && dist < 18) {
        const k = `${Math.floor(curX / 6)},${Math.floor(curY / 6)}`;
        const hits = cellHits.get(k) || 0;
        if (hits >= hammerLimit) {
          const nextX = curX + next.dx;
          const nextY = curY + next.dy;
          if (Math.hypot(nextX - outX, nextY - outY) <= 45) {
            removedDense++;
            continue;
          }
        }
      }

      cleaned.push({ op: 'STITCH', dx, dy });
      recordCellHit(curX, curY);
      outX = curX;
      outY = curY;
      justJumpedOrChanged = false;
    }
    workingCmds = cleaned;
  }

  // Check if any Pro Binary Geometry / Matrix / Basting / Knockdown / Trim / Origin transform is requested
  const colsCopy = Array.isArray(colors) ? colors.map((c) => (typeof c === 'string' ? { hex: c } : { ...c })) : [];
  const rot = Number(rotateDeg) || 0;
  const scUniform = Math.max(0.25, Math.min(3.0, (Number(scalePct) || 100) / 100));
  const sx = scUniform * Math.max(0.85, Math.min(1.2, (Number(pullCompXScale) || 100) / 100)) * (mirrorH ? -1 : 1);
  const sy = scUniform * Math.max(0.85, Math.min(1.2, (Number(pullCompYScale) || 100) / 100)) * (mirrorV ? -1 : 1);
  const rCols = Math.max(1, Math.min(6, Math.round(Number(repeatCols) || 1)));
  const rRows = Math.max(1, Math.min(6, Math.round(Number(repeatRows) || 1)));
  const rGap = Math.max(2, Math.min(50, Number(repeatGapMm) || 12)) * 10;
  const offX = (Number(offsetXMm) || 0) * 10;
  const offY = (Number(offsetYMm) || 0) * 10;
  const stripMicro = Math.max(0, Math.round(Number(stripMicroColorStops) || 0));
  const pauseStop = Math.max(0, Math.round(Number(pauseAfterStop) || 0));

  const needsGeometryStage = (
    rot !== 0 || mirrorH || mirrorV || sx !== 1 || sy !== 1 ||
    originMode !== 'center' || offX !== 0 || offY !== 0 || returnToOrigin ||
    bastingBox || knockdownEnabled || rCols > 1 || rRows > 1 ||
    Number(autoTrimThresholdMm) > 0 || forceTrimBeforeColor ||
    stripMicro > 0 || pauseStop > 0
  );

  let finalColors = colsCopy;
  let proMeta = {
    bastingStitches: 0,
    knockdownStitches: 0,
    matrixCount: rCols * rRows,
    strippedMicroStops: 0,
  };

  if (needsGeometryStage) {
    let absPts = cmdsToAbsolutePoints(workingCmds);

    // 1. Optional micro-color stop stripping (drops < N stitch noise stops)
    if (stripMicro > 0) {
      const blocks = [];
      let cur = [];
      for (const p of absPts) {
        if (p.op === 'COLOR') {
          blocks.push(cur);
          cur = [];
        } else {
          cur.push(p);
        }
      }
      blocks.push(cur);

      const keptBlocks = [];
      const keptCols = [];
      blocks.forEach((blk, idx) => {
        const stCnt = blk.filter((p) => p.op === 'STITCH').length;
        if (stCnt >= stripMicro || blocks.length === 1) {
          keptBlocks.push(blk);
          if (finalColors[idx]) keptCols.push(finalColors[idx]);
        } else {
          proMeta.strippedMicroStops++;
        }
      });
      if (keptBlocks.length > 0) {
        absPts = [];
        keptBlocks.forEach((blk, idx) => {
          if (idx > 0) absPts.push({ op: 'COLOR', x: 0, y: 0 });
          for (const p of blk) absPts.push(p);
        });
        if (keptCols.length > 0) finalColors = keptCols;
      }
    }

    // 2. Apply scale, anisotropic pull comp scale, mirror & rotation around design center
    const b0 = computeStitchBounds(absPts);
    const rad = (rot * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    absPts = absPts.map((p) => {
      if (p.op === 'COLOR') return p;
      const lx = (p.x - b0.cx) * sx;
      const ly = (p.y - b0.cy) * sy;
      return {
        op: p.op,
        x: lx * cos - ly * sin,
        y: lx * sin + ly * cos,
      };
    });

    // 3. Optional Step-and-Repeat Multi-Patch Matrix (e.g. 2x2 or 3x2 commercial badge sheet!)
    if (rCols > 1 || rRows > 1) {
      const sb = computeStitchBounds(absPts);
      const pitchX = sb.w + rGap;
      const pitchY = sb.h + rGap;
      const totalW = pitchX * (rCols - 1);
      const totalH = pitchY * (rRows - 1);

      // Split base design into color blocks so matrix sews color-by-color (zero extra thread changes!)
      const blocks = [];
      let cur = [];
      for (const p of absPts) {
        if (p.op === 'COLOR') { blocks.push(cur); cur = []; }
        else cur.push(p);
      }
      blocks.push(cur);

      const matrixPts = [];
      blocks.forEach((blk, bIdx) => {
        if (bIdx > 0) matrixPts.push({ op: 'COLOR', x: 0, y: 0 });
        for (let r = 0; r < rRows; r++) {
          for (let c = 0; c < rCols; c++) {
            const ox = c * pitchX - totalW * 0.5;
            const oy = r * pitchY - totalH * 0.5;
            let started = false;
            for (const p of blk) {
              if (!started && p.op === 'STITCH') {
                // Trim jump cleanly between patches
                matrixPts.push({ op: 'JUMP', x: p.x + ox, y: p.y + oy });
                matrixPts.push({ op: 'JUMP', x: p.x + ox, y: p.y + oy });
                matrixPts.push({ op: 'JUMP', x: p.x + ox, y: p.y + oy });
                started = true;
              }
              matrixPts.push({ op: p.op, x: p.x + ox, y: p.y + oy });
            }
          }
        }
      });
      absPts = matrixPts;
      // Update stitch counts in color list for multi-patch sheet
      finalColors = finalColors.map((c) => ({ ...c, stitches: (c.stitches || 0) * rCols * rRows }));
    }

    // 4. Optional Knockdown / Nap-Flattening Mesh & Basting Frame Box prepended before main design
    const designBounds = computeStitchBounds(absPts);
    const prefixPts = [];
    const prefixColors = [];

    if (bastingBox) {
      const bastPts = generateBastingBoxPts(designBounds, bastingMarginMm, bastingStitchLenMm);
      proMeta.bastingStitches = bastPts.filter((p) => p.op === 'STITCH').length;
      prefixPts.push(...bastPts, { op: 'COLOR', x: 0, y: 0 });
      prefixColors.push({
        hex: '#9ca3af',
        stitches: proMeta.bastingStitches,
        role: 'Basting Frame Box (Tear-Out)',
      });
    }

    if (knockdownEnabled) {
      const kdPts = generateKnockdownPts(designBounds, knockdownSpacingMm, knockdownMarginMm);
      proMeta.knockdownStitches = kdPts.filter((p) => p.op === 'STITCH').length;
      prefixPts.push(...kdPts, { op: 'COLOR', x: 0, y: 0 });
      prefixColors.push({
        hex: knockdownColorHex || '#1e293b',
        stitches: proMeta.knockdownStitches,
        role: 'Knockdown Nap Mesh',
      });
    }

    if (prefixPts.length > 0) {
      absPts = [...prefixPts, ...absPts];
      finalColors = [...prefixColors, ...finalColors];
    }

    // 5. Optional Machine Pause / Appliqué / Puff Stop Marker after specific stop #
    if (pauseStop > 0) {
      let stopCounter = 1;
      const withPause = [];
      let inserted = false;
      for (const p of absPts) {
        withPause.push(p);
        if (p.op === 'COLOR') {
          if (stopCounter === pauseStop && !inserted) {
            withPause.push({ op: 'COLOR', x: 0, y: 0 });
            finalColors.splice(pauseStop, 0, {
              hex: '#f59e0b',
              stitches: 0,
              role: 'Machine Pause / Foam-Appliqué Stop',
            });
            inserted = true;
          }
          stopCounter++;
        }
      }
      absPts = withPause;
    }

    // 6. Anchor Origin Mode + Custom X/Y Offset
    const fb = computeStitchBounds(absPts);
    let anchorX = fb.cx;
    let anchorY = fb.cy;
    if (originMode === 'bottom-center') { anchorX = fb.cx; anchorY = fb.maxY; }
    else if (originMode === 'top-center') { anchorX = fb.cx; anchorY = fb.minY; }
    else if (originMode === 'top-left') { anchorX = fb.minX; anchorY = fb.minY; }
    else if (originMode === 'bottom-left') { anchorX = fb.minX; anchorY = fb.maxY; }

    absPts = absPts.map((p) => (p.op === 'COLOR'
      ? p
      : { op: p.op, x: p.x - anchorX + offX, y: p.y - anchorY + offY }));

    workingCmds = absolutePointsToCmds(absPts, {
      autoTrimThresholdMm: Number(autoTrimThresholdMm) || 0,
      forceTrimBeforeColor: Boolean(forceTrimBeforeColor),
      returnToOrigin: Boolean(returnToOrigin),
    });
  }

  // Re-index final colors with selected commercial thread brand
  const brandedColors = finalColors.map((c, idx) => {
    const matched = matchCommercialThread(c.hex || '#1e1e1e', threadBrand);
    return {
      index: idx + 1,
      hex: matched.hex,
      stitches: Number(c.stitches || 0),
      name: c.role ? `${matched.name} (${c.role})` : matched.name,
      brandLabel: matched.brandLabel,
      brandCode: matched.brandCode,
      madeira: matched.madeira,
      brother: matched.brother,
      isacord: matched.isacord,
      ra: matched.ra,
    };
  });

  const buffer = encodeDst({
    name,
    cmds: workingCmds,
    colors: brandedColors,
    threadBrand,
    embedTcHeader,
    maxJumpStepMm,
    maxDstStitchSplitMm,
  });

  return {
    buffer,
    removedMicro,
    removedDense,
    colors: brandedColors,
    proMeta,
  };
}

// ==================== EMBROIDAI-GRADE BUILT-IN DST QUALITY ANALYZER ====================
export function analyzeDstQuality(buf, colors = [], hoopStr = '100x100') {
  const { cmds } = decodeDst(buf);
  const stitches = [];
  let jumps = 0;
  let colorChanges = 0;
  let trims = 0;
  let jumpRun = 0;
  let totalThreadMm = 0;

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const c of cmds) {
    if (c.op === 'COLOR') {
      colorChanges++;
      jumpRun = 0;
    } else if (c.op === 'JUMP') {
      jumps++;
      jumpRun++;
      if (jumpRun === 3) trims++;
    } else if (c.op === 'STITCH') {
      jumpRun = 0;
      const lenMm = Math.hypot(c.dx, c.dy) / 10;
      totalThreadMm += lenMm;
      stitches.push({ x: c.x, y: c.y, lenMm });
      if (c.x < minX) minX = c.x;
      if (c.x > maxX) maxX = c.x;
      if (c.y < minY) minY = c.y;
      if (c.y > maxY) maxY = c.y;
    }
  }

  const count = stitches.length;
  const widthMm = count ? Number(((maxX - minX) / 10).toFixed(1)) : 0;
  const heightMm = count ? Number(((maxY - minY) / 10).toFixed(1)) : 0;
  const under05 = stitches.filter((s) => s.lenMm < 0.5).length;
  const under07 = stitches.filter((s) => s.lenMm < 0.7).length;
  const over10 = stitches.filter((s) => s.lenMm > 10.0).length;

  const under05Pct = count ? Number(((under05 / count) * 100).toFixed(1)) : 0;
  const under07Pct = count ? Number(((under07 / count) * 100).toFixed(1)) : 0;

  const cells2 = new Map();
  for (const s of stitches) {
    const k = `${Math.floor(s.x / 20)},${Math.floor(s.y / 20)}`;
    cells2.set(k, (cells2.get(k) || 0) + 1);
  }
  let peakDensityPerMm2 = 0;
  let denseCount = 0;
  for (const n of cells2.values()) {
    const d = n / 4;
    if (d > peakDensityPerMm2) peakDensityPerMm2 = d;
    if (d >= 3.5) denseCount++;
  }
  peakDensityPerMm2 = Number(peakDensityPerMm2.toFixed(2));
  const denseCellsPct = cells2.size ? Number(((denseCount / cells2.size) * 100).toFixed(1)) : 0;

  let fitsHoop = true;
  const hm = String(hoopStr || '').match(/(\d+)\s*[x×]\s*(\d+)/i);
  if (hm) {
    const hw = Number(hm[1]), hh = Number(hm[2]);
    fitsHoop = (widthMm <= hw + 0.5 && heightMm <= hh + 0.5) || (widthMm <= hh + 0.5 && heightMm <= hw + 0.5);
  }

  let score = 10.0;
  const issues = [];

  if (under05Pct > 8) {
    score -= 2.8;
    issues.push({ severity: 'critical', title: 'Too many micro-stitches', detail: `${under05Pct}% (${under05}) under 0.5 mm` });
  } else if (under05Pct > 3) {
    score -= 1.0;
    issues.push({ severity: 'warn', title: 'Moderate micro-stitches', detail: `${under05Pct}% (${under05}) under 0.5 mm` });
  } else {
    issues.push({ severity: 'ok', title: 'Clean stitch lengths', detail: `Only ${under05Pct}% (${under05}) under 0.5 mm` });
  }

  if (peakDensityPerMm2 > 6.5 || denseCellsPct > 40) {
    score -= 2.2;
    issues.push({ severity: 'critical', title: 'Dense regions risk puckering', detail: `${denseCellsPct}% dense cells; peak ${peakDensityPerMm2} st/mm²` });
  } else if (peakDensityPerMm2 > 4.8 || denseCellsPct > 22) {
    score -= 0.7;
    issues.push({ severity: 'warn', title: 'Slightly dense zones', detail: `${denseCellsPct}% dense cells; peak ${peakDensityPerMm2} st/mm²` });
  } else {
    issues.push({ severity: 'ok', title: 'Safe commercial density', detail: `${denseCellsPct}% dense cells; peak ${peakDensityPerMm2} st/mm²` });
  }

  if (over10 > 0) {
    score -= 0.6;
    issues.push({ severity: 'warn', title: 'Long stitches detected', detail: `${over10} stitches over 10 mm` });
  }
  if (!fitsHoop) {
    score -= 1.5;
    issues.push({ severity: 'critical', title: 'Exceeds selected hoop', detail: `${widthMm}×${heightMm} mm vs ${hoopStr} mm` });
  }

  score = Number(Math.max(1, Math.min(10, score)).toFixed(1));
  const grade = score >= 8.5 ? 'Production Ready' : (score >= 7.0 ? 'Good' : 'Needs Tuning');

  return {
    score,
    grade,
    stitchCount: count,
    jumpCount: jumps,
    trimCount: trims,
    colorCount: Math.max(colors.length, colorChanges + 1),
    widthMm,
    heightMm,
    fitsHoop,
    threadLengthM: Number(((totalThreadMm * 1.18) / 1000).toFixed(2)),
    under05,
    under05Pct,
    under07,
    under07Pct,
    over10,
    denseCellsPct,
    peakDensityPerMm2,
    hasEmbeddedTcColors: colors.length > 0,
    issues,
  };
}

// ==================== COMMERCIAL SHOP PRODUCTION SPEC & COSTING ENGINE ====================
export function buildProductionSpec({
  name = 'design',
  fabric = 'standard',
  machine = 'commercial-dst',
  hoop = '100x100',
  colors = [],
  quality = {},
  options = {},
}) {
  const puff = Boolean(options.puffFoamMode);
  const hat = Boolean(options.hat);
  const weight = options.threadWeight || '40wt';
  const brandId = options.threadBrand || 'madeira-polyneon';
  const needleBars = Math.max(1, Math.min(15, Math.round(Number(options.needleBarCount) || 15)));
  const spmRaw = Math.max(300, Math.min(1500, Number(options.spm) || 800));
  const capLimit = Math.max(400, Math.min(1000, Number(options.capSpmLimit) || 650));
  const effSpm = hat ? Math.min(spmRaw, capLimit) : spmRaw;

  const stitches = quality.stitchCount || 0;
  const trims = quality.trimCount || 0;
  const stops = Math.max(1, colors.length);
  const runSeconds = Math.round((stitches / effSpm) * 60 + Math.max(0, stops - 1) * 7 + trims * 2.4);
  const runMinutes = Number((runSeconds / 60).toFixed(1));

  // Needle recommendation (exact commercial shop guidelines)
  let needleSpec = '75/11 Sharp (RG / Normal Point)';
  if (puff) needleSpec = '80/12 Sharp Titanium (perforates 3mm EVA puff foam cleanly)';
  else if (fabric === 'leather') needleSpec = '90/14 Wedge / Cutting Point Leather Needle';
  else if (weight === '60wt') needleSpec = '65/9 Micro Sharp (60wt fine detail lettering)';
  else if (weight === '30wt') needleSpec = '90/14 Topstitch / Large-Eye Needle';
  else if (weight === 'metallic') needleSpec = '80/12 Metallic Needle (large polished eye, reduce speed 20%)';
  else if (fabric === 'knit' || fabric === 'performance-knit') needleSpec = '75/11 Ballpoint (SES — prevents knit runs & holes)';
  else if (fabric === 'structured-cap') needleSpec = '80/12 Sharp Titanium (penetrates heavy buckram without deflection)';
  else if (fabric === 'pile') needleSpec = '75/11 Ballpoint or 80/12 Universal + Water-Soluble Topping';

  // Stabilizer / Backing Recipe
  let stabilizer = '1× Medium Tearaway (2.0 oz) or 1× Cutaway (2.5 oz)';
  let topping = 'None required';
  if (fabric === 'performance-knit') {
    stabilizer = '2× No-Show Polymesh Cutaway (1.5 oz crossed 45°)';
    topping = 'Optional light Solvy topping for crisp small text';
  } else if (fabric === 'knit') {
    stabilizer = '1× Heavy Cutaway (2.5–3.0 oz) + temporary spray adhesive';
    topping = 'Water-soluble film (Solvy) if fleece/sweatshirt loft is high';
  } else if (fabric === 'structured-cap') {
    stabilizer = '1× Heavy Cap Tearaway (3.0 oz)';
    topping = puff ? '3mm High-Density EVA Embroidery Puff Foam' : 'None required';
  } else if (fabric === 'thin-cap') {
    stabilizer = '1× Medium Cap Tearaway (2.5 oz) + light fusible backing';
    topping = 'None required';
  } else if (fabric === 'pile') {
    stabilizer = '1× Medium Tearaway (2.0 oz) or Wash-Away mesh';
    topping = 'REQUIRED: Heavy Water-Soluble Topping (Solvy 40µm) + Knockdown Mesh';
  } else if (fabric === 'leather') {
    stabilizer = '1× Medium Cutaway (hooped — float leather with tape/clips to avoid hoop burn)';
    topping = 'None required';
  } else if (fabric === 'light-woven') {
    stabilizer = '1× No-Show Fusible Polymesh Cutaway (prevents puckering)';
    topping = 'None required';
  }

  // Thread & Bobbin consumption
  const bobbinRatio = Math.max(0.2, Math.min(0.6, Number(options.bobbinRatio) || 0.35));
  const upperMetersPerPiece = quality.threadLengthM || Number(((stitches * 5.2) / 1000).toFixed(2));
  const bobbinMetersPerPiece = Number((upperMetersPerPiece * bobbinRatio).toFixed(2));

  // Cost & Batch Production Quote
  const qty = Math.max(1, Math.min(100000, Math.round(Number(options.batchQty) || 24)));
  const ratePer1k = Math.max(0, Number(options.costPer1k) || 1.15);
  const setupFee = Math.max(0, Number(options.setupFee) || 15);
  const unitStitchCost = Number(((stitches / 1000) * ratePer1k).toFixed(2));
  const unitTotal = Number((unitStitchCost + setupFee / qty).toFixed(2));
  const batchTotal = Number((unitStitchCost * qty + setupFee).toFixed(2));
  const batchHours = Number(((runSeconds * qty) / 3600).toFixed(2));
  const totalUpperMeters = Number((upperMetersPerPiece * qty).toFixed(1));
  const totalBobbinMeters = Number((bobbinMetersPerPiece * qty).toFixed(1));
  const conesNeeded = Math.max(1, Math.ceil(totalUpperMeters / 5000)); // 5,000m commercial cones
  const bobbinsNeeded = Math.max(1, Math.ceil(totalBobbinMeters / 120)); // ~120m L-style prewound bobbin

  // 15-Needle Bar Assignment Map (assigns unique colors to physical needles 1..N)
  const uniqueColorNeedle = new Map();
  let nextNeedle = 1;
  const needleMap = colors.map((c) => {
    const k = c.hex.toLowerCase();
    if (!uniqueColorNeedle.has(k)) {
      uniqueColorNeedle.set(k, nextNeedle);
      nextNeedle = nextNeedle < needleBars ? nextNeedle + 1 : 1;
    }
    return {
      stop: c.index,
      needle: uniqueColorNeedle.get(k),
      hex: c.hex,
      name: c.name,
      brandCode: c.brandCode || c.madeira,
      stitches: c.stitches || 0,
      estMeters: Number((((c.stitches || 0) * 5.2) / 1000).toFixed(2)),
    };
  });

  const tensionTarget = weight === 'metallic'
    ? 'Upper: 85–105 gf (light) | Bobbin: 22–25 gf (Towa)'
    : (puff
      ? 'Upper: 120–135 gf (firm for foam cut) | Bobbin: 25–28 gf'
      : 'Upper: 105–125 gf (1/3 bobbin show on back) | Bobbin: 22–26 gf');

  return {
    designName: name,
    machine,
    hoop,
    fabric,
    threadBrand: (THREAD_BRAND_LABELS[brandId] || THREAD_BRAND_LABELS['madeira-polyneon']).label,
    threadWeight: weight,
    effectiveSpm: effSpm,
    runMinutesPerPiece: runMinutes,
    needleSpec,
    stabilizer,
    topping,
    tensionTarget,
    upperMetersPerPiece,
    bobbinMetersPerPiece,
    needleBarCount: needleBars,
    needleMap,
    quote: {
      batchQty: qty,
      ratePer1k,
      setupFee,
      unitStitchCost,
      unitTotal,
      batchTotal,
      batchHours,
      totalUpperMeters,
      totalBobbinMeters,
      conesNeeded,
      bobbinsNeeded,
    },
  };
}

export function buildProductionCsvBom(spec) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [
    ['Section', 'Item', 'Specification', 'Quantity / Value', 'Notes'].map(esc).join(','),
    ['Design', 'Name', spec.designName, `${spec.hoop} mm`, `Machine: ${spec.machine}`].map(esc).join(','),
    ['Setup', 'Needle Spec', spec.needleSpec, `Thread: ${spec.threadWeight}`, spec.tensionTarget].map(esc).join(','),
    ['Setup', 'Stabilizer / Backing', spec.stabilizer, `Fabric: ${spec.fabric}`, `Topping: ${spec.topping}`].map(esc).join(','),
    ['Production', 'Batch Run', `${spec.quote.batchQty} pcs @ ${spec.effectiveSpm} SPM`, `${spec.quote.batchHours} hrs`, `${spec.runMinutesPerPiece} min/pc`].map(esc).join(','),
    ['Materials', 'Upper Thread Total', spec.threadBrand, `${spec.quote.totalUpperMeters} m`, `${spec.quote.conesNeeded} × 5000m cone(s)`].map(esc).join(','),
    ['Materials', 'Bobbin Thread Total', '60wt Prewound L-Style', `${spec.quote.totalBobbinMeters} m`, `${spec.quote.bobbinsNeeded} bobbin(s)`].map(esc).join(','),
    ['Quote', 'Unit / Total Price', `$${spec.quote.ratePer1k}/1k + $${spec.quote.setupFee} setup`, `$${spec.quote.unitTotal}/pc`, `Batch Total: $${spec.quote.batchTotal}`].map(esc).join(','),
    '',
    ['Stop #', 'Needle #', 'Thread Code', 'Thread Name', 'Hex', 'Stitches', 'Est. Thread (m)'].map(esc).join(','),
    ...spec.needleMap.map((n) => [n.stop, `Needle ${n.needle}`, n.brandCode, n.name, n.hex.toUpperCase(), n.stitches, n.estMeters].map(esc).join(',')),
  ];
  return lines.join('\r\n') + '\r\n';
}

// ==================== COLOR SIDECAR WRITERS (.EDR, .INF, CHART, ZIP) ====================
export function writeEdr(colors = []) {
  const buf = Buffer.alloc(colors.length * 4);
  colors.forEach((c, idx) => {
    const [r, g, b] = hexToRgb(typeof c === 'string' ? c : c.hex);
    buf[idx * 4] = r;
    buf[idx * 4 + 1] = g;
    buf[idx * 4 + 2] = b;
    buf[idx * 4 + 3] = 0x00;
  });
  return buf;
}

export function writeInf(colors = [], threadBrand = 'madeira-polyneon') {
  const chunks = [];
  const countBuf = Buffer.alloc(4);
  countBuf.writeUInt32BE(colors.length, 0);
  chunks.push(countBuf);
  const brandMeta = THREAD_BRAND_LABELS[threadBrand] || THREAD_BRAND_LABELS['madeira-polyneon'];

  colors.forEach((c, idx) => {
    const hex = typeof c === 'string' ? c : c.hex;
    const [r, g, b] = hexToRgb(hex);
    const matched = matchCommercialThread(hex, threadBrand);
    const brand = Buffer.from(brandMeta.label.split(' ')[0], 'ascii');
    const desc = Buffer.from(`${c.name || matched.name} (${c.brandCode || matched.brandCode})`, 'ascii');
    const recLen = 11 + brand.length + desc.length;
    const rec = Buffer.alloc(recLen);
    let p = 0;
    rec.writeUInt16BE(recLen, p); p += 2;
    rec.writeUInt16BE(idx, p); p += 2;
    rec[p++] = r;
    rec[p++] = g;
    rec[p++] = b;
    rec.writeUInt16BE(idx + 1, p); p += 2;
    brand.copy(rec, p); p += brand.length;
    rec[p++] = 0;
    desc.copy(rec, p); p += desc.length;
    rec[p++] = 0;
    chunks.push(rec);
  });

  const body = Buffer.concat(chunks);
  const head = Buffer.alloc(12);
  head.writeUInt32BE(1, 0);
  head.writeUInt32BE(8, 4);
  head.writeUInt32BE(body.length, 8);
  return Buffer.concat([head, body]);
}

export function buildColorChartTxt(name, colors = [], quality = null, spec = null) {
  const lines = [
    `====================================================================`,
    `  LITTLE LINES STUDIO ENGINE — COMMERCIAL PRODUCTION & THREAD SHEET`,
    `====================================================================`,
    `Design Name : ${name}`,
    quality ? `Dimensions  : ${quality.widthMm} x ${quality.heightMm} mm` : '',
    quality ? `Stitches    : ${quality.stitchCount.toLocaleString()} (Quality: ${quality.score}/10 - ${quality.grade})` : '',
    quality ? `Thread Est. : ${quality.threadLengthM} m upper | Micro (<0.5mm): ${quality.under05Pct}% | Peak: ${quality.peakDensityPerMm2} st/mm²` : '',
    spec ? `Needle Spec : ${spec.needleSpec}` : '',
    spec ? `Stabilizer  : ${spec.stabilizer}` : '',
    spec ? `Topping     : ${spec.topping}` : '',
    spec ? `Tension     : ${spec.tensionTarget}` : '',
    spec ? `Run Quote   : ${spec.quote.batchQty} pcs @ ${spec.effectiveSpm} SPM (~${spec.quote.batchHours} hrs) = $${spec.quote.unitTotal}/pc (Total $${spec.quote.batchTotal})` : '',
    ``,
    `THREAD COLOR STOP & NEEDLE-BAR SEQUENCE (EXACT SEWING ORDER)`,
    `--------------------------------------------------------------------`,
  ].filter((x) => x !== '');

  colors.forEach((c, i) => {
    const m = matchCommercialThread(c.hex, c.brandId || 'madeira-polyneon');
    const needle = spec?.needleMap?.[i]?.needle ? `N#${String(spec.needleMap[i].needle).padStart(2, '0')}` : `N#${String((i % 15) + 1).padStart(2, '0')}`;
    const st = c.stitches ? ` | ${c.stitches.toLocaleString()} st` : '';
    const code = c.brandCode || m.brandCode;
    lines.push(
      `Stop ${String(i + 1).padStart(2, '0')} [${needle}]: ${m.hex.toUpperCase()}  ${String(c.name || m.name).slice(0, 24).padEnd(24, ' ')}  ${code.padEnd(16, ' ')}  ${m.brother}${st}`
    );
  });

  lines.push(
    ``,
    `COLOR FORMAT NOTE:`,
    `- Standard Tajima .DST files store stitch moves & color-change stops only.`,
    `- Keep .EDR (Wilcom/Embird/Hatch) & .INF (Tajima/Bernina) beside .DST,`,
    `  or load the included .PES/.JEF/.VP3 for embedded RGB color palettes.`
  );
  return lines.join('\r\n') + '\r\n';
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export function createZipBuffer(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const { name, data } of entries) {
    const raw = Buffer.isBuffer(data) ? data : Buffer.from(data);
    const compressed = zlib.deflateRawSync(raw, { level: 6 });
    const nameBuf = Buffer.from(name, 'utf8');
    const crc = crc32(raw);

    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    nameBuf.copy(local, 30);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);

    localParts.push(local, compressed);
    centralParts.push(central);
    offset += local.length + compressed.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuf, eocd]);
}
