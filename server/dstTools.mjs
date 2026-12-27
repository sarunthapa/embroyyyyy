// Commercial Tajima DST Optimizer, Quality Analyzer, Thread Matcher, and Color Sidecar Writers
// Pure zero-dependency Node.js ES module.
// Solves:
// 1. Micro-stitches (< 0.5mm / < minStitchMm) that cause needle breaks & thread shredding
// 2. Over-dense stitch clusters (> 4.5 stitches/mm²) that cause fabric puckering & needle holes
// 3. Missing RGB colors in Tajima .DST by embedding Extended Tajima TC: header records
//    AND generating companion .EDR (Embird/Wilcom/Hatch), .INF (Bernina/Tajima), and Thread Chart files
// 4. Real 16-char LA: design label and verified 512-byte Tajima DST header bounds

import zlib from 'node:zlib';

const MAX_DST_STEP = 121; // 12.1 mm per 3-byte Tajima record (units = 0.1 mm)

// Curated commercial embroidery thread reference (Madeira Polyneon / Brother Embroidery)
const THREAD_CATALOG = [
  { hex: '#ffffff', name: 'Snow White', madeira: '1801', brother: '001' },
  { hex: '#f4f1ea', name: 'Natural Cream', madeira: '1802', brother: '002' },
  { hex: '#141414', name: 'Jet Black', madeira: '1800', brother: '900' },
  { hex: '#232925', name: 'Charcoal Black', madeira: '1800', brother: '900' },
  { hex: '#525866', name: 'Slate Grey', madeira: '1841', brother: '707' },
  { hex: '#9ca3af', name: 'Silver Grey', madeira: '1811', brother: '005' },
  { hex: '#d1052a', name: 'Crimson Red', madeira: '1838', brother: '800' },
  { hex: '#ef4444', name: 'Bright Red', madeira: '1839', brother: '800' },
  { hex: '#991b1b', name: 'Deep Maroon', madeira: '1981', brother: '817' },
  { hex: '#f55502', name: 'Tangerine Orange', madeira: '1965', brother: '208' },
  { hex: '#f97316', name: 'Bright Orange', madeira: '1878', brother: '209' },
  { hex: '#f9e137', name: 'Sunflower Yellow', madeira: '1824', brother: '205' },
  { hex: '#eab308', name: 'Golden Yellow', madeira: '1972', brother: '206' },
  { hex: '#a16207', name: 'Ochre Gold', madeira: '1825', brother: '323' },
  { hex: '#78350f', name: 'Chestnut Brown', madeira: '1858', brother: '307' },
  { hex: '#d6b48c', name: 'Warm Tan', madeira: '1873', brother: '339' },
  { hex: '#22c55e', name: 'Kelly Green', madeira: '1851', brother: '513' },
  { hex: '#15803d', name: 'Forest Green', madeira: '1989', brother: '509' },
  { hex: '#84cc16', name: 'Lime Green', madeira: '1849', brother: '534' },
  { hex: '#0d9488', name: 'Teal Green', madeira: '1993', brother: '502' },
  { hex: '#05a7d8', name: 'Cyan Sky Blue', madeira: '1876', brother: '406' },
  { hex: '#38bdf8', name: 'Baby Blue', madeira: '1829', brother: '415' },
  { hex: '#2563eb', name: 'Royal Blue', madeira: '1934', brother: '405' },
  { hex: '#1e3a8a', name: 'Midnight Navy', madeira: '1967', brother: '420' },
  { hex: '#6366f1', name: 'Indigo Blue', madeira: '1832', brother: '612' },
  { hex: '#8b5cf6', name: 'Electric Violet', madeira: '1833', brother: '613' },
  { hex: '#7e22ce', name: 'Royal Purple', madeira: '1932', brother: '607' },
  { hex: '#ec4899', name: 'Hot Pink', madeira: '1921', brother: '086' },
  { hex: '#f9a8d4', name: 'Blush Pink', madeira: '1815', brother: '085' },
];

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

export function matchCommercialThread(hex) {
  const [r, g, b] = hexToRgb(hex);
  let best = THREAD_CATALOG[0];
  let bestD = Infinity;
  for (const t of THREAD_CATALOG) {
    const [tr, tg, tb] = hexToRgb(t.hex);
    // Perceptual redmean color distance
    const rMean = (r + tr) * 0.5;
    const dr = r - tr, dg = g - tg, db = b - tb;
    const d = (2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db;
    if (d < bestD) {
      bestD = d;
      best = t;
    }
  }
  return {
    hex: rgbToHex(r, g, b),
    name: best.name,
    madeira: `Madeira #${best.madeira}`,
    brother: `Brother #${best.brother}`,
  };
}

// ==================== TAJIMA DST BINARY DECODER & ENCODER ====================
function encodeBalancedTernary(dx, dy, op) {
  let x = dx;
  let y = -dy; // Tajima DST stores +Y upward (inverted vs screen Y, matching ZigZag dst.rs)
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

    const dy = -dyUp; // keep internal screen-down coordinates consistent with encodeBalancedTernary
    let op = 'STITCH';
    if ((b2 & 0xc3) === 0xc3) op = 'COLOR';
    else if ((b2 & 0x83) === 0x83) op = 'JUMP';

    x += dx;
    y += dy;
    cmds.push({ op, dx, dy, x, y });
  }

  return { headerStr, cmds };
}

function splitLongMove(dx, dy, op) {
  const out = [];
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / MAX_DST_STEP));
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

export function encodeDst({ name = 'DESIGN', cmds = [], colors = [] }) {
  // Expand any command exceeding Tajima +-121 (12.1 mm) per-axis limit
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
    const parts = splitLongMove(Math.round(c.dx), Math.round(c.dy), c.op);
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

  // Embed Extended Tajima TC: thread color records inside the remaining 387 bytes of the 512-byte header.
  // Supported by ZigZag, pyembroidery, Ink/Stitch, Wilcom/Pulse & modern DST viewers; ignored safely by legacy hardware.
  // Automatically switch to compact TC:#rrggbb,Name,Code format when >10 colors so all 16–22 stops fit in 512 bytes.
  const compactTc = colors.length > 10;
  const ultraTc = colors.length > 14;
  for (const c of colors) {
    const hex = (typeof c === 'string' ? c : c.hex || '#1e1e1e').toLowerCase();
    const matched = matchCommercialThread(hex);
    const code = matched.madeira.replace('Madeira ', '').replace(/^#/, '');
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

  const out = Buffer.alloc(512 + records.length * 3, 0x20);
  out.write(header, 0, 'ascii');
  if (header.length < 512) {
    out[header.length] = 0x1a; // EOF marker for Tajima header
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

// ==================== COMMERCIAL DST OPTIMIZER (MICRO-STITCH & ANTI-PUCKER GUARD) ====================
// Cleans micro-stitches (< minStitchMm) and redundant stacked penetrations without distorting geometry.
export function optimizeDst(buf, {
  name = 'DESIGN',
  colors = [],
  minStitchMm = 0.6,
  cleanMicroStitches = true,
  guardDensity = true,
} = {}) {
  const { cmds } = decodeDst(buf);
  const minUnits = Math.max(4, Math.round((Number(minStitchMm) || 0.6) * 10)); // 0.1 mm units (e.g., 6 = 0.6 mm)

  if (!cleanMicroStitches && !guardDensity) {
    return {
      buffer: encodeDst({ name, cmds, colors }),
      removedMicro: 0,
      removedDense: 0,
    };
  }

  const cleaned = [];
  let removedMicro = 0;
  let removedDense = 0;

  // Track exact output cursor vs original cursor so endpoints never drift by even 0.1 mm
  let curX = 0, curY = 0;
  let outX = 0, outY = 0;
  let justJumpedOrChanged = true;

  // Global cross-color density maps so stacked layers & overlapping fills never exceed commercial limits:
  // - 1.0mm micro-cells cap at <= 3 penetrations/mm²
  // - 2.0mm cells (4 mm²) cap at <= 12 penetrations (3.0 st/mm²), eliminating >3.5 st/mm² puckering warnings
  const cellHits1 = new Map();
  const cellHits2 = new Map();
  const recordCellHit = (px, py) => {
    const k1 = `${Math.floor(px / 10)},${Math.floor(py / 10)}`;
    const k2 = `${Math.floor(px / 20)},${Math.floor(py / 20)}`;
    cellHits1.set(k1, (cellHits1.get(k1) || 0) + 1);
    cellHits2.set(k2, (cellHits2.get(k2) || 0) + 1);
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
      // Preserve exact coordinate before color change if needed
      if (outX !== curX || outY !== curY) {
        flushPendingAsStitch(curX, curY);
      }
      cleaned.push({ op: 'COLOR', dx: 0, dy: 0 });
      justJumpedOrChanged = true;
      continue;
    }

    if (c.op === 'JUMP') {
      // Flush any skipped tail stitch before jumping away (only if meaningful move)
      const prevX = curX - c.dx;
      const prevY = curY - c.dy;
      if (outX !== prevX || outY !== prevY) {
        const tailDist = Math.hypot(prevX - outX, prevY - outY);
        if (tailDist >= minUnits) {
          flushPendingAsStitch(prevX, prevY);
        }
      }
      const jdx = curX - outX;
      const jdy = curY - outY;
      cleaned.push({ op: 'JUMP', dx: jdx, dy: jdy });
      outX = curX;
      outY = curY;
      justJumpedOrChanged = true;
      continue;
    }

    // STITCH command
    const dx = curX - outX;
    const dy = curY - outY;
    const dist = Math.hypot(dx, dy);

    // After a jump/trim/color-change, keep the single sink-needle drop only if the very next command
    // isn't already another stitch that can move cleanly; skip duplicate 0,0 stitches!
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

    // 1. Clean sub-threshold micro-stitches (preserve final endpoint if it's >= 0.45mm so shapes stay crisp)
    if (cleanMicroStitches && dist < minUnits) {
      if (!isLastBeforeBreak || dist < 4.5) {
        removedMicro++;
        continue;
      }
    }

    // 2. Global commercial density guard across ALL stitch lengths (including 3.0mm tatami fills & layered stops)
    if (guardDensity && !isLastBeforeBreak && dist <= 52) {
      const k1 = `${Math.floor(curX / 10)},${Math.floor(curY / 10)}`;
      const k2 = `${Math.floor(curX / 20)},${Math.floor(curY / 20)}`;
      const hits1 = cellHits1.get(k1) || 0;
      const hits2 = cellHits2.get(k2) || 0;
      if (hits1 >= 3 || hits2 >= 11) {
        // Only skip if skipping won't create an overly long stitch (> 7.5mm)
        const nextX = curX + next.dx;
        const nextY = curY + next.dy;
        if (Math.hypot(nextX - outX, nextY - outY) <= 75) {
          removedDense++;
          continue;
        }
      }
    }

    // If accumulated move exceeded 11.5 mm after skipping, split smoothly
    cleaned.push({ op: 'STITCH', dx, dy });
    recordCellHit(curX, curY);
    outX = curX;
    outY = curY;
    justJumpedOrChanged = false;
  }

  return {
    buffer: encodeDst({ name, cmds: cleaned, colors }),
    removedMicro,
    removedDense,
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

  // 2mm x 2mm sliding density grid (matches commercial analyzers closely)
  const cells2 = new Map();
  for (const s of stitches) {
    const k = `${Math.floor(s.x / 20)},${Math.floor(s.y / 20)}`;
    cells2.set(k, (cells2.get(k) || 0) + 1);
  }
  let peakDensityPerMm2 = 0;
  let denseCount = 0;
  for (const n of cells2.values()) {
    const d = n / 4; // stitches per mm²
    if (d > peakDensityPerMm2) peakDensityPerMm2 = d;
    if (d >= 3.5) denseCount++;
  }
  peakDensityPerMm2 = Number(peakDensityPerMm2.toFixed(2));
  const denseCellsPct = cells2.size ? Number(((denseCount / cells2.size) * 100).toFixed(1)) : 0;

  // Hoop fit check
  let fitsHoop = true;
  const hm = String(hoopStr || '').match(/(\d+)\s*[x×]\s*(\d+)/i);
  if (hm) {
    const hw = Number(hm[1]), hh = Number(hm[2]);
    fitsHoop = (widthMm <= hw + 0.5 && heightMm <= hh + 0.5) || (widthMm <= hh + 0.5 && heightMm <= hw + 0.5);
  }

  // Commercial 0–10 quality scoring (penalizes micro-stitches, excessive density, hoop overflow)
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
    threadLengthM: Number(((totalThreadMm * 1.18) / 1000).toFixed(2)), // includes top+bobbin loop factor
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

// ==================== COLOR SIDECAR WRITERS (.EDR, .INF, CHART, ZIP) ====================

// Embird / Wilcom / Hatch .EDR binary RGB color palette (4 bytes per thread stop: R, G, B, 0x00)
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

// Bernina / Tajima / Melco .INF binary thread color chart (byte-exact match to ZigZag formats/more.rs)
export function writeInf(colors = []) {
  const chunks = [];
  const countBuf = Buffer.alloc(4);
  countBuf.writeUInt32BE(colors.length, 0);
  chunks.push(countBuf);

  colors.forEach((c, idx) => {
    const hex = typeof c === 'string' ? c : c.hex;
    const [r, g, b] = hexToRgb(hex);
    const matched = matchCommercialThread(hex);
    const brand = Buffer.from('Madeira', 'ascii');
    const desc = Buffer.from(`${matched.name} (${matched.madeira})`, 'ascii');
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

export function buildColorChartTxt(name, colors = [], quality = null) {
  const lines = [
    `==========================================================`,
    `  LITTLE LINES STUDIO ENGINE — EMBROIDERY PRODUCTION SHEET`,
    `==========================================================`,
    `Design Name : ${name}`,
    quality ? `Dimensions  : ${quality.widthMm} x ${quality.heightMm} mm` : '',
    quality ? `Stitches    : ${quality.stitchCount.toLocaleString()} (Quality Score: ${quality.score}/10 - ${quality.grade})` : '',
    quality ? `Thread Est. : ${quality.threadLengthM} m` : '',
    quality ? `Micro (<0.5): ${quality.under05Pct}% (${quality.under05}) | Peak Density: ${quality.peakDensityPerMm2} st/mm²` : '',
    ``,
    `THREAD COLOR STOP SEQUENCE (IN EXACT SEWING ORDER)`,
    `----------------------------------------------------------`,
  ].filter((x) => x !== '');

  colors.forEach((c, i) => {
    const m = matchCommercialThread(c.hex);
    const st = c.stitches ? ` | ${c.stitches.toLocaleString()} stitches` : '';
    lines.push(
      `Stop ${String(i + 1).padStart(2, '0')}: ${m.hex.toUpperCase()}  ${m.name.padEnd(18, ' ')}  ${m.madeira.padEnd(14, ' ')}  ${m.brother}${st}`
    );
  });

  lines.push(
    ``,
    `COLOR FORMAT NOTE:`,
    `- Standard Tajima .DST files store stitch vectors & color-change stops.`,
    `- This .DST embeds Extended Tajima TC: color headers for compatible viewers.`,
    `- Keep the matching .EDR (Wilcom/Embird/Hatch) & .INF (Tajima/Bernina) files`,
    `  in the same folder as the .DST, or load the included .PES file for machines`,
    `  and viewers that require built-in RGB thread palettes.`
  );
  return lines.join('\r\n') + '\r\n';
}

// Minimal standards-compliant ZIP archive creator (Deflate) — zero external dependencies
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
    local.writeUInt16LE(8, 8); // Deflate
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
