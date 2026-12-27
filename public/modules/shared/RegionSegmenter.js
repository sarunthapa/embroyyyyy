// RegionSegmenter — Interactive Embroidery Part & Internal-Region Selector
// Segments any uploaded PNG/JPG/WebP into clickable connected regions:
//   - Outer background (automatically excluded / alpha=0)
//   - Internal white/light parts (e.g., eyes, faces, bellies, hands, letter holes)
//     that the user can toggle individually between STITCHED THREAD vs OPEN FABRIC (no thread)
//   - Colored/outline parts that can be individually toggled ON/OFF or recolored
// Exports a crisp transparent-bordered PNG so ZigZag CLI stitches ONLY enabled parts
// (including pure #ffffff white thread without stripping interior white!).

function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}

function hexToRgb(hex) {
  const clean = String(hex || '#1e1e1e').replace(/^#/, '').trim();
  if (/^[0-9a-f]{6}$/i.test(clean)) {
    const n = parseInt(clean, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  return [30, 30, 30];
}

function colorDistSq(r1, g1, b1, r2, g2, b2) {
  const rm = (r1 + r2) * 0.5;
  const dr = r1 - r2, dg = g1 - g2, db = b1 - b2;
  return (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db;
}

function describePosition(cx, cy, w, h) {
  const vx = cx < w * 0.35 ? 'Left' : (cx > w * 0.65 ? 'Right' : 'Center');
  const vy = cy < h * 0.35 ? 'Top' : (cy > h * 0.65 ? 'Bottom' : 'Mid');
  if (vx === 'Center' && vy === 'Mid') return 'Center';
  if (vx === 'Center') return vy;
  if (vy === 'Mid') return vx;
  return `${vy}-${vx}`;
}

function roughColorName(r, g, b) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const sat = max === 0 ? 0 : (max - min) / max;
  const luma = 0.299 * r + 0.587 * g + 0.114 * b;
  if (luma >= 232 && sat < 0.14) return 'White';
  if (luma <= 52 && sat < 0.35) return 'Black';
  if (sat < 0.14) return luma > 150 ? 'Light Grey' : 'Dark Grey';
  // Hue angle
  let h = 0;
  const d = max - min;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  h = ((h * 60) + 360) % 360;
  if (h < 18 || h >= 342) return 'Red';
  if (h < 42) return 'Orange';
  if (h < 68) return 'Yellow';
  if (h < 155) return 'Green';
  if (h < 205) return 'Cyan Blue';
  if (h < 258) return 'Blue';
  if (h < 305) return 'Purple';
  return 'Pink';
}

export class RegionSegmenter {
  constructor() {
    this.width = 0;
    this.height = 0;
    this.sourceImg = null;
    this.origPixels = null; // Uint8ClampedArray at working resolution
    this.regionMap = null;  // Int32Array (width * height) -> region id (-1 = transparent/outer-bg)
    this.regions = [];      // Array of region descriptors
    this.outerBgColor = null;
    this.hasBgRemoved = false;
  }

  analyze(imgOrCanvas, {
    maxDim = 440,
    bgTolerance = 32,
    maxColors = 0,
    internalWhiteMode = 'stitch', // 'stitch' | 'open'
    removeOuterBg = true,
  } = {}) {
    const srcW = imgOrCanvas.naturalWidth || imgOrCanvas.width;
    const srcH = imgOrCanvas.naturalHeight || imgOrCanvas.height;
    if (!srcW || !srcH) return [];
    this.sourceImg = imgOrCanvas;

    const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
    const W = Math.max(16, Math.round(srcW * scale));
    const H = Math.max(16, Math.round(srcH * scale));
    this.width = W;
    this.height = H;

    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(imgOrCanvas, 0, 0, W, H);
    const imgData = ctx.getImageData(0, 0, W, H);
    const d = imgData.data;
    this.origPixels = new Uint8ClampedArray(d);

    const N = W * H;
    const isOuterBg = new Uint8Array(N);

    // 1. Sample outer border pixels to detect opaque solid backdrop vs already-transparent PNG
    let borderAlphaCount = 0;
    let borderTotal = 0;
    let brSum = 0, bgSum = 0, bbSum = 0;
    const borderSamples = [];
    for (let x = 0; x < W; x++) {
      borderSamples.push(x, (H - 1) * W + x);
    }
    for (let y = 1; y < H - 1; y++) {
      borderSamples.push(y * W, y * W + (W - 1));
    }
    for (const idx of borderSamples) {
      borderTotal++;
      const p = idx * 4;
      if (d[p + 3] >= 128) {
        borderAlphaCount++;
        brSum += d[p]; bgSum += d[p + 1]; bbSum += d[p + 2];
      }
    }

    const hasOpaqueBorder = borderAlphaCount > borderTotal * 0.45;
    let bgR = 255, bgG = 255, bgB = 255;
    if (hasOpaqueBorder) {
      bgR = Math.round(brSum / borderAlphaCount);
      bgG = Math.round(bgSum / borderAlphaCount);
      bgB = Math.round(bbSum / borderAlphaCount);
      this.outerBgColor = [bgR, bgG, bgB];
    } else {
      this.outerBgColor = null;
    }

    // Flood-fill outer background ONLY from edges (never leaps across dark outlines into internal eyes/faces!)
    const visited = new Uint8Array(N);
    const q = new Int32Array(N);
    let head = 0, tail = 0;
    const tolSq = Math.pow(Math.max(12, bgTolerance) * 2.1, 2);

    for (const idx of borderSamples) {
      const p = idx * 4;
      const transparent = d[p + 3] < 40;
      const matchesBg = removeOuterBg && hasOpaqueBorder &&
        ((d[p] - bgR) ** 2 + (d[p + 1] - bgG) ** 2 + (d[p + 2] - bgB) ** 2 <= tolSq);
      if ((transparent || matchesBg) && !visited[idx]) {
        visited[idx] = 1;
        isOuterBg[idx] = 1;
        q[tail++] = idx;
      }
    }

    while (head < tail) {
      const cur = q[head++];
      const x = cur % W;
      const y = (cur - x) / W;
      const tryPush = (nb) => {
        if (visited[nb]) return;
        const p = nb * 4;
        const transparent = d[p + 3] < 40;
        const matchesBg = removeOuterBg && hasOpaqueBorder &&
          ((d[p] - bgR) ** 2 + (d[p + 1] - bgG) ** 2 + (d[p + 2] - bgB) ** 2 <= tolSq);
        if (transparent || matchesBg) {
          visited[nb] = 1;
          isOuterBg[nb] = 1;
          q[tail++] = nb;
        }
      };
      if (x > 0) tryPush(cur - 1);
      if (x < W - 1) tryPush(cur + 1);
      if (y > 0) tryPush(cur - W);
      if (y < H - 1) tryPush(cur + W);
    }

    // Also mark any remaining fully transparent interior pixels as open
    for (let i = 0; i < N; i++) {
      if (d[i * 4 + 3] < 40) isOuterBg[i] = 1;
    }
    this.hasBgRemoved = tail > 0;

    // 2. Quantize foreground pixels into crisp flat color buckets (explicitly reserving White & Black anchors!)
    const fgIndices = [];
    let hasNearWhite = false, hasNearBlack = false;
    const sampleStep = Math.max(1, Math.floor(N / 5500));
    const samples = [];

    for (let i = 0; i < N; i++) {
      if (isOuterBg[i]) continue;
      fgIndices.push(i);
      const p = i * 4;
      const r = d[p], g = d[p + 1], b = d[p + 2];
      if (r >= 232 && g >= 232 && b >= 232) hasNearWhite = true;
      if (r <= 64 && g <= 64 && b <= 64) hasNearBlack = true;
      // Exclude 1px anti-aliased transition edges from K-means seeding so only pure flat interior colors form clusters!
      if (i % sampleStep === 0) {
        const x = i % W, y = (i - x) / W;
        if (x > 1 && x < W - 2 && y > 1 && y < H - 2) {
          const pL = (i - 1) * 4, pR = (i + 1) * 4;
          const grad = Math.abs(d[pL] - d[pR]) + Math.abs(d[pL + 1] - d[pR + 1]) + Math.abs(d[pL + 2] - d[pR + 2]);
          if (grad < 45) samples.push([r, g, b]);
        }
      }
    }
    if (samples.length < 30) {
      for (let i = 0; i < fgIndices.length; i += Math.max(1, Math.floor(fgIndices.length / 800))) {
        const p = fgIndices[i] * 4;
        samples.push([d[p], d[p + 1], d[p + 2]]);
      }
    }

    if (fgIndices.length === 0) {
      this.regionMap = new Int32Array(N).fill(-1);
      this.regions = [];
      return [];
    }

    const targetK = maxColors >= 2 ? Math.min(14, maxColors) : 7;
    const centers = [];
    if (hasNearWhite) centers.push([253, 253, 253]);
    if (hasNearBlack) centers.push([22, 24, 26]);

    // Farthest-point seeding for vibrant chromatic colors (only well-separated pure colors form new clusters!)
    while (centers.length < targetK && samples.length > 0) {
      let bestSample = null;
      let bestMinD = -1;
      for (const s of samples) {
        let minD = Infinity;
        for (const ctr of centers) {
          const dist = colorDistSq(s[0], s[1], s[2], ctr[0], ctr[1], ctr[2]);
          if (dist < minD) minD = dist;
        }
        if (minD > bestMinD) {
          bestMinD = minD;
          bestSample = s;
        }
      }
      if (!bestSample || (maxColors < 2 && bestMinD < 14000)) break;
      centers.push([...bestSample]);
    }

    // Refine K-means (6 passes, pinning pure White & Black anchors so outlines and faces stay crisp)
    const K = centers.length;
    const pinWhite = hasNearWhite ? 0 : -1;
    const pinBlack = hasNearBlack ? (hasNearWhite ? 1 : 0) : -1;
    for (let iter = 0; iter < 6; iter++) {
      const sums = Array.from({ length: K }, () => [0, 0, 0, 0]);
      for (const s of samples) {
        let best = 0, bestD = Infinity;
        for (let k = 0; k < K; k++) {
          const dist = colorDistSq(s[0], s[1], s[2], centers[k][0], centers[k][1], centers[k][2]);
          if (dist < bestD) { bestD = dist; best = k; }
        }
        sums[best][0] += s[0]; sums[best][1] += s[1]; sums[best][2] += s[2]; sums[best][3]++;
      }
      for (let k = 0; k < K; k++) {
        if (sums[k][3] === 0) continue;
        if (k === pinWhite) {
          centers[k] = [255, 255, 255];
        } else if (k === pinBlack) {
          centers[k] = [24, 26, 28];
        } else {
          centers[k] = [
            sums[k][0] / sums[k][3],
            sums[k][1] / sums[k][3],
            sums[k][2] / sums[k][3],
          ];
        }
      }
    }

    // Assign every foreground pixel to its closest cluster label (protecting thin dark outlines!)
    const colorLabel = new Int16Array(N).fill(-1);
    for (const idx of fgIndices) {
      const p = idx * 4;
      const r = d[p], g = d[p + 1], b = d[p + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      if (pinBlack >= 0 && luma < 92 && Math.max(r, g, b) - Math.min(r, g, b) < 42) {
        colorLabel[idx] = pinBlack;
        continue;
      }
      let best = 0, bestD = Infinity;
      for (let k = 0; k < K; k++) {
        const dist = colorDistSq(r, g, b, centers[k][0], centers[k][1], centers[k][2]);
        if (dist < bestD) { bestD = dist; best = k; }
      }
      colorLabel[idx] = best;
    }

    // Gentle majority pass ONLY on non-black pixels so 1–2px black outlines and whiskers NEVER get erased!
    const smoothed = new Int16Array(colorLabel);
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        const idx = y * W + x;
        const cur = colorLabel[idx];
        if (cur < 0 || cur === pinBlack) continue;
        const l = colorLabel[idx - 1], r = colorLabel[idx + 1];
        const u = colorLabel[idx - W], dn = colorLabel[idx + W];
        if (l >= 0 && l === r && l === u && l !== cur) smoothed[idx] = l;
        else if (u >= 0 && u === dn && u === l && u !== cur) smoothed[idx] = u;
      }
    }

    // 3. Connected-Component Labeling (4-neighbor BFS) on smoothed labels
    const compMap = new Int32Array(N).fill(-1);
    const rawComps = [];
    for (let i = 0; i < N; i++) {
      const lbl = smoothed[i];
      if (lbl < 0 || compMap[i] >= 0) continue;
      const compId = rawComps.length;
      head = 0; tail = 0;
      q[tail++] = i;
      compMap[i] = compId;

      let count = 0;
      let sumX = 0, sumY = 0;
      let x0 = W, y0 = H, x1 = 0, y1 = 0;
      let sumR = 0, sumG = 0, sumB = 0;
      let touchesEdge = false;

      while (head < tail) {
        const cur = q[head++];
        const x = cur % W;
        const y = (cur - x) / W;
        count++;
        sumX += x; sumY += y;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
        if (x === 0 || x === W - 1 || y === 0 || y === H - 1) touchesEdge = true;
        const p = cur * 4;
        sumR += d[p]; sumG += d[p + 1]; sumB += d[p + 2];

        const tryNb = (nb) => {
          if (compMap[nb] < 0 && smoothed[nb] === lbl) {
            compMap[nb] = compId;
            q[tail++] = nb;
          }
        };
        if (x > 0) tryNb(cur - 1);
        if (x < W - 1) tryNb(cur + 1);
        if (y > 0) tryNb(cur - W);
        if (y < H - 1) tryNb(cur + W);
      }

      rawComps.push({
        id: compId,
        label: lbl,
        count,
        sumX, sumY,
        x0, y0, x1, y1,
        r: Math.round(sumR / count),
        g: Math.round(sumG / count),
        b: Math.round(sumB / count),
        touchesEdge,
      });
    }

    // 4. Absorb tiny anti-aliased speckles (< 0.08% of foreground or < 24 px) into largest touching neighbor
    const minAreaPx = Math.max(20, Math.round(fgIndices.length * 0.0008));
    const remap = new Int32Array(rawComps.length);
    for (let i = 0; i < rawComps.length; i++) remap[i] = i;

    for (const comp of rawComps) {
      if (comp.count >= minAreaPx) continue;
      const nbCounts = new Map();
      for (let y = Math.max(0, comp.y0 - 1); y <= Math.min(H - 1, comp.y1 + 1); y++) {
        for (let x = Math.max(0, comp.x0 - 1); x <= Math.min(W - 1, comp.x1 + 1); x++) {
          const idx = y * W + x;
          if (compMap[idx] !== comp.id) continue;
          const check = (nb) => {
            const nid = compMap[nb];
            if (nid >= 0 && nid !== comp.id && rawComps[nid].count >= minAreaPx) {
              nbCounts.set(nid, (nbCounts.get(nid) || 0) + 1);
            }
          };
          if (x > 0) check(idx - 1);
          if (x < W - 1) check(idx + 1);
          if (y > 0) check(idx - W);
          if (y < H - 1) check(idx + W);
        }
      }
      let bestNb = -1, bestC = 0;
      for (const [nid, cnt] of nbCounts.entries()) {
        if (cnt > bestC) { bestC = cnt; bestNb = nid; }
      }
      remap[comp.id] = bestNb; // -1 drops tiny isolated dust specks
    }

    // Rebuild final compact regionMap and region descriptors
    const keptMap = new Map();
    const regionMap = new Int32Array(N).fill(-1);
    const accum = [];

    for (let i = 0; i < N; i++) {
      const cid = compMap[i];
      if (cid < 0) continue;
      const target = remap[cid];
      if (target < 0) continue;
      let rid = keptMap.get(target);
      if (rid === undefined) {
        rid = accum.length;
        keptMap.set(target, rid);
        const src = rawComps[target];
        accum.push({
          id: rid,
          cluster: src.label,
          count: 0,
          sumX: 0, sumY: 0,
          x0: W, y0: H, x1: 0, y1: 0,
          sumR: 0, sumG: 0, sumB: 0,
          touchesEdge: src.touchesEdge,
        });
      }
      regionMap[i] = rid;
      const a = accum[rid];
      const x = i % W;
      const y = (i - x) / W;
      a.count++;
      a.sumX += x; a.sumY += y;
      if (x < a.x0) a.x0 = x;
      if (x > a.x1) a.x1 = x;
      if (y < a.y0) a.y0 = y;
      if (y > a.y1) a.y1 = y;
      const p = i * 4;
      a.sumR += d[p]; a.sumG += d[p + 1]; a.sumB += d[p + 2];
    }

    const totalFg = accum.reduce((s, r) => s + r.count, 0) || 1;
    const regions = accum.map((a) => {
      // Use the clean K-means cluster center color so regions of the same ink share ONE exact color group!
      const ctr = centers[a.cluster] || [a.sumR / a.count, a.sumG / a.count, a.sumB / a.count];
      const r = Math.round(ctr[0]);
      const g = Math.round(ctr[1]);
      const b = Math.round(ctr[2]);
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const sat = max === 0 ? 0 : (max - min) / max;
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const matchesBg = this.outerBgColor
        ? colorDistSq(r, g, b, this.outerBgColor[0], this.outerBgColor[1], this.outerBgColor[2]) < 3600
        : false;
      const isInternalWhite = !a.touchesEdge && ((luma >= 224 && sat < 0.16) || matchesBg);
      const cx = a.sumX / a.count;
      const cy = a.sumY / a.count;
      const hex = isInternalWhite && luma >= 232 ? '#ffffff' : rgbToHex(r, g, b);
      const colName = roughColorName(r, g, b);
      const posName = describePosition(cx, cy, W, H);

      return {
        id: a.id,
        kind: isInternalWhite ? 'internal-white' : 'color-part',
        label: isInternalWhite ? `Internal ${colName} (${posName})` : `${colName} (${posName})`,
        hex,
        overrideHex: null,
        stitched: isInternalWhite ? (internalWhiteMode === 'stitch') : true,
        pixelCount: a.count,
        areaPct: Number(((a.count / totalFg) * 100).toFixed(1)),
        cx,
        cy,
        bbox: { x0: a.x0, y0: a.y0, x1: a.x1, y1: a.y1 },
      };
    });

    // Keep stable IDs in regionMap while exposing sorted list helper
    this.regionMap = regionMap;
    this.regions = regions;
    return this.getSortedRegions();
  }

  getSortedRegions() {
    // Internal white parts first (highest user interest!), then colored parts by area descending
    return [...this.regions].sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === 'internal-white' ? -1 : 1;
      return b.pixelCount - a.pixelCount;
    });
  }

  getRegionAt(normX, normY) {
    if (!this.regionMap || !this.width || !this.height) return null;
    const x = Math.max(0, Math.min(this.width - 1, Math.floor(normX * this.width)));
    const y = Math.max(0, Math.min(this.height - 1, Math.floor(normY * this.height)));
    const rid = this.regionMap[y * this.width + x];
    return rid >= 0 ? this.regions[rid] : null;
  }

  toggleRegion(id) {
    const r = this.regions[id];
    if (!r) return null;
    r.stitched = !r.stitched;
    return r;
  }

  setRegionColor(id, hex) {
    const r = this.regions[id];
    if (!r) return;
    r.overrideHex = hex;
  }

  setAllInternalWhite(stitched) {
    for (const r of this.regions) {
      if (r.kind === 'internal-white') r.stitched = stitched;
    }
  }

  setColorGroupStitched(hex, stitched) {
    const target = hex.toLowerCase();
    for (const r of this.regions) {
      if ((r.overrideHex || r.hex).toLowerCase() === target) {
        r.stitched = stitched;
      }
    }
  }

  recolorGroup(oldHex, newHex) {
    const target = oldHex.toLowerCase();
    for (const r of this.regions) {
      if ((r.overrideHex || r.hex).toLowerCase() === target) {
        r.overrideHex = newHex;
      }
    }
  }

  resetAll(internalWhiteMode = 'stitch') {
    for (const r of this.regions) {
      r.overrideHex = null;
      r.stitched = r.kind === 'internal-white' ? (internalWhiteMode === 'stitch') : true;
    }
  }

  getColorGroups() {
    const map = new Map();
    for (const r of this.regions) {
      const hex = (r.overrideHex || r.hex).toLowerCase();
      if (!map.has(hex)) {
        map.set(hex, {
          hex,
          regionIds: [],
          totalPixels: 0,
          stitchedCount: 0,
          hasInternalWhite: false,
        });
      }
      const g = map.get(hex);
      g.regionIds.push(r.id);
      g.totalPixels += r.pixelCount;
      if (r.stitched) g.stitchedCount++;
      if (r.kind === 'internal-white') g.hasInternalWhite = true;
    }
    return [...map.values()].sort((a, b) => b.totalPixels - a.totalPixels);
  }

  // Interactive visual renderer showing Stitched Thread vs Open Fabric (cutout hatch) + hover highlight
  renderInteractiveCanvas(canvas, { hoveredId = -1, selectedId = -1 } = {}) {
    if (!this.regionMap || !this.width || !this.height) return;
    const W = this.width;
    const H = this.height;
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }
    const ctx = canvas.getContext('2d');
    const out = ctx.createImageData(W, H);
    const od = out.data;

    // Precompute RGB per region
    const regRgb = this.regions.map((r) => hexToRgb(r.overrideHex || r.hex));

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const idx = y * W + x;
        const p = idx * 4;
        const rid = this.regionMap[idx];

        // Subtle dark fabric checkerboard for outer open canvas
        const chk = (((x >> 3) + (y >> 3)) & 1) ? 26 : 34;

        if (rid < 0) {
          od[p] = chk; od[p + 1] = chk - 2; od[p + 2] = chk + 10; od[p + 3] = 255;
          continue;
        }

        const reg = this.regions[rid];
        const [rr, rg, rb] = regRgb[rid];

        if (reg.stitched) {
          // Subtle diagonal stitch texture so stitched thread reads immediately
          const stitchShade = ((x + y) % 4 === 0) ? 12 : (((x + y) % 4 === 2) ? -10 : 0);
          od[p] = Math.max(0, Math.min(255, rr + stitchShade));
          od[p + 1] = Math.max(0, Math.min(255, rg + stitchShade));
          od[p + 2] = Math.max(0, Math.min(255, rb + stitchShade));
          od[p + 3] = 255;
        } else {
          // Disabled / Open Fabric cutout: red-violet diagonal hatch over translucent fabric check
          const stripe = ((x - y + 1000) % 8) < 2;
          if (stripe) {
            od[p] = 168; od[p + 1] = 85; od[p + 2] = 247; od[p + 3] = 255;
          } else {
            od[p] = Math.round(chk * 0.65 + rr * 0.35);
            od[p + 1] = Math.round((chk - 2) * 0.65 + rg * 0.35);
            od[p + 2] = Math.round((chk + 10) * 0.65 + rb * 0.35);
            od[p + 3] = 255;
          }
        }

        // Crisp glowing highlight on hovered or selected region boundary
        if (rid === hoveredId || rid === selectedId) {
          const isBorder =
            x === 0 || x === W - 1 || y === 0 || y === H - 1 ||
            this.regionMap[idx - 1] !== rid || this.regionMap[idx + 1] !== rid ||
            this.regionMap[idx - W] !== rid || this.regionMap[idx + W] !== rid;
          if (isBorder) {
            od[p] = 56; od[p + 1] = 242; od[p + 2] = 255; od[p + 3] = 255;
          } else {
            // Subtle brightness lift inside hovered region
            od[p] = Math.min(255, od[p] + 22);
            od[p + 1] = Math.min(255, od[p + 1] + 18);
            od[p + 2] = Math.min(255, od[p + 2] + 32);
          }
        }
      }
    }

    ctx.putImageData(out, 0, 0);
  }

  // Exports a razor-sharp high-res PNG with 8px transparent padding around edges so ZigZag CLI NEVER
  // mistakes internal white parts for a white background — preserving original sharp source edges & black outlines
  // on unmodified stitched regions while punching alpha=0 cleanly on outer-bg & disabled/open regions!
  exportMaskedPngDataUrl(targetMaxDim = 1000) {
    if (!this.regionMap || !this.width || !this.height) return null;
    const W = this.width;
    const H = this.height;
    const pad = 8;

    const src = this.sourceImg;
    const srcW = src ? (src.naturalWidth || src.width || W) : W;
    const srcH = src ? (src.naturalHeight || src.height || H) : H;
    const scale = Math.min(1, targetMaxDim / Math.max(srcW, srcH));
    const outW = Math.max(W, Math.round(srcW * scale));
    const outH = Math.max(H, Math.round(srcH * scale));

    const finalC = document.createElement('canvas');
    finalC.width = outW + pad * 2;
    finalC.height = outH + pad * 2;
    const fctx = finalC.getContext('2d', { willReadFrequently: true });

    if (src) {
      fctx.drawImage(src, pad, pad, outW, outH);
    } else {
      const fallback = new ImageData(new Uint8ClampedArray(this.origPixels), W, H);
      const tmp = document.createElement('canvas');
      tmp.width = W; tmp.height = H;
      tmp.getContext('2d').putImageData(fallback, 0, 0);
      fctx.drawImage(tmp, pad, pad, outW, outH);
    }

    const imgData = fctx.getImageData(pad, pad, outW, outH);
    const od = imgData.data;
    const overrideRgb = this.regions.map((r) => (r.overrideHex ? hexToRgb(r.overrideHex) : null));

    for (let y = 0; y < outH; y++) {
      const sy = Math.min(H - 1, Math.floor((y * H) / outH));
      const rowOff = sy * W;
      for (let x = 0; x < outW; x++) {
        const sx = Math.min(W - 1, Math.floor((x * W) / outW));
        const rid = this.regionMap[rowOff + sx];
        const p = (y * outW + x) * 4;
        if (rid < 0 || !this.regions[rid].stitched) {
          od[p] = 0; od[p + 1] = 0; od[p + 2] = 0; od[p + 3] = 0;
        } else {
          const ov = overrideRgb[rid];
          if (ov) {
            od[p] = ov[0]; od[p + 1] = ov[1]; od[p + 2] = ov[2]; od[p + 3] = 255;
          } else {
            od[p + 3] = 255;
          }
        }
      }
    }

    fctx.putImageData(imgData, pad, pad);
    return finalC.toDataURL('image/png');
  }
}
