// Photorealistic Studio Garment Mockup Compositor (Placeit / Printful-grade)
// Composites ZigZag's pure embroidery stitches onto real studio-photographed blank garments
// with dashed-border auto-trim, luminance-preserving garment recoloring, cylindrical 3D curvature warp,
// real fabric fold/wrinkle lighting modulation, and raised thread relief shadow.

export const TOP10_3D_GARMENTS = [
  {
    id: 'hoodie', name: 'Heavyweight Hoodie', icon: '🧥', img: './garments/hoodie.jpg',
    fabric: 'knit', hat: false, defaultColor: '#e4e5e7', tintStrength: 0.92,
    placements: [
      { id: 'chest', label: 'Left Chest (95×95 mm)', hoop: '100x100', x: 0.595, y: 0.435, scale: 0.145, rot: 0, skewY: 0, curve: 0.04 },
      { id: 'center', label: 'Center Front (180×180 mm)', hoop: '180x180', x: 0.50, y: 0.455, scale: 0.255, rot: 0, skewY: 0, curve: 0.05 },
    ],
  },
  {
    id: 'cap', name: 'Baseball Cap', icon: '🧢', img: './garments/cap.jpg',
    fabric: 'structured-cap', hat: true, defaultColor: '#1b263b', tintStrength: 0.92,
    placements: [
      { id: 'crown', label: '3D Puff Front Crown (120×58 mm)', hoop: '120x60', x: 0.525, y: 0.435, scale: 0.225, rot: -5, skewY: 0.09, curve: 0.16 },
      { id: 'side', label: 'Side Panel (60×45 mm)', hoop: '70x50', x: 0.765, y: 0.475, scale: 0.115, rot: 4, skewY: -0.06, curve: 0.12 },
    ],
  },
  {
    id: 'sneaker', name: 'Leather Sneaker', icon: '👟', img: './garments/sneaker.jpg',
    fabric: 'leather', hat: false, defaultColor: '#f2f3f5', tintStrength: 0.85,
    placements: [
      { id: 'quarter', label: 'Side Quarter Panel (65×45 mm)', hoop: '70x50', x: 0.435, y: 0.555, scale: 0.145, rot: -5, skewY: -0.04, curve: 0.04 },
      { id: 'heel', label: 'Heel Counter (45×45 mm)', hoop: '50x50', x: 0.18, y: 0.555, scale: 0.09, rot: 2, skewY: 0.03, curve: 0.08 },
    ],
  },
  {
    id: 'jacket', name: 'Bomber Jacket', icon: '🧥', img: './garments/jacket.jpg',
    fabric: 'standard', hat: false, defaultColor: '#1e293b', tintStrength: 0.90,
    placements: [
      { id: 'chest', label: 'Left Chest (100×100 mm)', hoop: '100x100', x: 0.618, y: 0.39, scale: 0.135, rot: 0, skewY: 0, curve: 0.04 },
      { id: 'rchest', label: 'Right Chest (100×100 mm)', hoop: '100x100', x: 0.382, y: 0.39, scale: 0.135, rot: 0, skewY: 0, curve: 0.04 },
    ],
  },
  {
    id: 'varsity', name: 'Varsity Jacket', icon: '🏈', img: './garments/varsity.jpg',
    fabric: 'standard', hat: false, defaultColor: '#e8e4da', tintStrength: 0.88,
    placements: [
      { id: 'chest', label: 'Left Chest Emblem (110×110 mm)', hoop: '110x110', x: 0.615, y: 0.39, scale: 0.14, rot: 0, skewY: 0, curve: 0.04 },
      { id: 'rchest', label: 'Right Chest Emblem (110×110 mm)', hoop: '110x110', x: 0.385, y: 0.39, scale: 0.14, rot: 0, skewY: 0, curve: 0.04 },
    ],
  },
  {
    id: 'tshirt', name: 'Heavyweight T-Shirt', icon: '👕', img: './garments/tshirt.jpg',
    fabric: 'light-woven', hat: false, defaultColor: '#171923', tintStrength: 0.93,
    placements: [
      { id: 'chest', label: 'Left Chest (90×90 mm)', hoop: '100x100', x: 0.59, y: 0.38, scale: 0.13, rot: 0, skewY: 0, curve: 0.03 },
      { id: 'center', label: 'Center Front (175×175 mm)', hoop: '180x180', x: 0.50, y: 0.435, scale: 0.27, rot: 0, skewY: 0, curve: 0.05 },
    ],
  },
  {
    id: 'polo', name: 'Pique Polo Shirt', icon: '👔', img: './garments/polo.jpg',
    fabric: 'performance-knit', hat: false, defaultColor: '#132a22', tintStrength: 0.92,
    placements: [
      { id: 'chest', label: 'Left Chest (90×90 mm)', hoop: '100x100', x: 0.595, y: 0.395, scale: 0.125, rot: 0, skewY: 0, curve: 0.03 },
    ],
  },
  {
    id: 'beanie', name: 'Ribbed Knit Beanie', icon: '🧶', img: './garments/beanie.jpg',
    fabric: 'knit', hat: true, defaultColor: '#251a2e', tintStrength: 0.92,
    placements: [
      { id: 'cuff', label: 'Front Folded Cuff (95×48 mm)', hoop: '100x50', x: 0.50, y: 0.695, scale: 0.20, rot: 0, skewY: 0, curve: 0.10 },
    ],
  },
  {
    id: 'tote', name: 'Canvas Tote Bag', icon: '👜', img: './garments/tote.jpg',
    fabric: 'standard', hat: false, defaultColor: '#e7dec8', tintStrength: 0.88,
    placements: [
      { id: 'front', label: 'Center Front Panel (180×180 mm)', hoop: '180x180', x: 0.50, y: 0.62, scale: 0.28, rot: 0, skewY: 0, curve: 0.03 },
    ],
  },
  {
    id: 'backpack', name: 'Streetwear Backpack', icon: '🎒', img: './garments/backpack.jpg',
    fabric: 'standard', hat: false, defaultColor: '#1f2430', tintStrength: 0.90,
    placements: [
      { id: 'upper', label: 'Upper Front Panel (130×130 mm)', hoop: '130x130', x: 0.50, y: 0.405, scale: 0.21, rot: 0, skewY: 0, curve: 0.05 },
      { id: 'pocket', label: 'Front Zip Pocket (110×90 mm)', hoop: '120x100', x: 0.50, y: 0.715, scale: 0.17, rot: 0, skewY: 0, curve: 0.04 },
    ],
  },
];

export const STUDIO_COLOR_SWATCHES = [
  { name: 'Original Blank', hex: '#eceef2' },
  { name: 'Jet Black', hex: '#1c1f26' },
  { name: 'Deep Navy', hex: '#1a2744' },
  { name: 'Burgundy', hex: '#5a1b2a' },
  { name: 'Forest Green', hex: '#1a382b' },
  { name: 'Charcoal', hex: '#374151' },
  { name: 'Sand / Cream', hex: '#dfd4be' },
  { name: 'Royal Blue', hex: '#1e40af' },
  { name: 'Olive', hex: '#3f4a32' },
  { name: 'Rust Terracotta', hex: '#7c3424' },
];

function hexToRgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// Crop INSIDE ZigZag's outer dashed hoop border and flood-fill remove both cream & white backdrop
// so ONLY pure embroidery stitches remain (zero dashed hoop outline, zero white sticker square!)
function extractPureEmbroidery(img, removeBg = true) {
  const fullW = img.naturalWidth || img.width;
  const fullH = img.naturalHeight || img.height;

  // ZigZag preview.png places a dashed hoop frame ~2.5-6% from the outer border.
  // Cropping 6.5% inset from each side cleanly eliminates the dashed frame while keeping 100% of the stitches.
  const insetX = Math.floor(fullW * 0.065);
  const insetY = Math.floor(fullH * 0.065);
  const w = Math.max(16, fullW - insetX * 2);
  const h = Math.max(16, fullH - insetY * 2);

  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, insetX, insetY, w, h, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  if (removeBg) {
    // Flood-fill from all 4 borders removing light neutral cloth/backdrop pixels (cream/off-white/white)
    // AND near-neutral jump-wire grey background pixels touching the border
    const visited = new Uint8Array(w * h);
    const q = [];
    for (let x = 0; x < w; x++) {
      visited[x] = 1; q.push(x);
      visited[(h - 1) * w + x] = 1; q.push((h - 1) * w + x);
    }
    for (let y = 1; y < h - 1; y++) {
      visited[y * w] = 1; q.push(y * w);
      visited[y * w + (w - 1)] = 1; q.push(y * w + (w - 1));
    }

    const isBackdropPixel = (p) => {
      const a = d[p + 3];
      if (a < 25) return true;
      const r = d[p], g = d[p + 1], b = d[p + 2];
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      const sat = max - min;
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      // Neutral light cream/white cloth backdrop (#ece8e0 .. #ffffff)
      return luma > 218 && sat < 26;
    };

    let head = 0;
    while (head < q.length) {
      const cur = q[head++];
      const p = cur * 4;
      if (isBackdropPixel(p)) {
        d[p + 3] = 0;
        const x = cur % w, y = (cur - x) / w;
        if (x > 0 && !visited[cur - 1]) { visited[cur - 1] = 1; q.push(cur - 1); }
        if (x < w - 1 && !visited[cur + 1]) { visited[cur + 1] = 1; q.push(cur + 1); }
        if (y > 0 && !visited[cur - w]) { visited[cur - w] = 1; q.push(cur - w); }
        if (y < h - 1 && !visited[cur + w]) { visited[cur + w] = 1; q.push(cur + w); }
      }
    }

    // Soft feather 1px edge halo to eliminate white fringe on dark garments
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] > 0) {
        const r = d[i], g = d[i + 1], b = d[i + 2];
        const max = Math.max(r, g, b), min = Math.min(r, g, b);
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        if (luma > 232 && (max - min) < 16) {
          d[i + 3] = Math.round(d[i + 3] * 0.15);
        }
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);

  // Tightly crop to actual visible stitch pixels
  let minX = w, minY = h, maxX = 0, maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 35) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX <= minX || maxY <= minY) return c;

  const pad = 6;
  const sx = Math.max(0, minX - pad), sy = Math.max(0, minY - pad);
  const sw = Math.min(w - sx, maxX - minX + 1 + pad * 2);
  const sh = Math.min(h - sy, maxY - minY + 1 + pad * 2);
  const out = document.createElement('canvas');
  out.width = sw; out.height = sh;
  out.getContext('2d').drawImage(c, sx, sy, sw, sh, 0, 0, sw, sh);
  return out;
}

// Recolor ONLY the light garment fabric while preserving 100% of the dark studio backdrop,
// real wrinkles, shadows, seams, ribbed texture, zippers, and highlights.
function buildTintedGarmentCanvas(img, targetHex, strength = 0.9) {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);

  const [tr, tg, tb] = hexToRgb(targetHex);
  const targetLuma = (0.299 * tr + 0.587 * tg + 0.114 * tb) / 255;

  // If near original off-white blank, skip tinting for crispest native studio look
  if (targetLuma > 0.90 && Math.max(tr, tg, tb) - Math.min(tr, tg, tb) < 15) {
    return c;
  }

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  // Sample corner studio backdrop RGB so we leave the backdrop 100% untouched
  const bgR = d[0], bgG = d[1], bgB = d[2];

  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const origLuma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    const distBg = Math.hypot(r - bgR, g - bgG, b - bgB);
    // Keep dark studio backdrop and floor shadows untouched
    if (distBg < 42 || origLuma < 0.30) continue;

    // Smooth mask transition at garment edge
    const edgeMask = Math.min(1, (distBg - 42) / 48, (origLuma - 0.30) / 0.18) * strength;
    // Normalize relative to blank fabric brightness (~0.82) so folds/creases stay crisp even on dark Jet Black!
    const foldFactor = Math.min(1.22, origLuma / 0.80);

    // Subtle highlight lift on very dark targets so seams & folds remain realistically visible
    const highlightLift = Math.pow(Math.max(0, origLuma - 0.65), 2) * 58;

    const nr = Math.min(255, tr * foldFactor + highlightLift);
    const ng = Math.min(255, tg * foldFactor + highlightLift);
    const nb = Math.min(255, tb * foldFactor + highlightLift);

    d[i] = Math.round(r * (1 - edgeMask) + nr * edgeMask);
    d[i + 1] = Math.round(g * (1 - edgeMask) + ng * edgeMask);
    d[i + 2] = Math.round(b * (1 - edgeMask) + nb * edgeMask);
  }
  ctx.putImageData(imgData, 0, 0);
  return c;
}

export class Studio3DViewer {
  constructor(container) {
    this.container = container;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1024;
    this.canvas.height = 1024;
    this.canvas.style.width = '100%';
    this.canvas.style.maxWidth = '560px';
    this.canvas.style.height = 'auto';
    this.canvas.style.borderRadius = '12px';
    this.canvas.style.cursor = 'grab';
    this.canvas.style.touchAction = 'none';
    this.canvas.style.boxShadow = '0 18px 45px rgba(0,0,0,0.55)';
    this.container.innerHTML = '';
    this.container.style.display = 'flex';
    this.container.style.alignItems = 'center';
    this.container.style.justifyContent = 'center';
    this.container.style.padding = '12px';
    this.container.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d');

    this.garmentId = 'hoodie';
    this.placementIdx = 0;
    this.mainColor = '#eceef2';
    this.x = 0.595;
    this.y = 0.435;
    this.scale = 0.145;
    this.rot = 0;
    this.skewY = 0;
    this.curve = 0.04;
    this.relief = 1.6;
    this.foldBlend = 0.42;
    this.removeWhiteBg = true;
    this.zoomMacro = false;

    this.garmentImgCache = new Map();
    this.tintedCache = null;
    this.tintedKey = '';
    this.rawStitchImg = null;
    this.pureStitchCanvas = null;

    this.dragging = false;
    this.dragOffset = { x: 0, y: 0 };

    this._bindDrag();
    this.setGarment('hoodie');
  }

  getGarment() {
    return TOP10_3D_GARMENTS.find((g) => g.id === this.garmentId) || TOP10_3D_GARMENTS[0];
  }

  _loadGarmentImage(garment) {
    if (this.garmentImgCache.has(garment.id)) {
      return Promise.resolve(this.garmentImgCache.get(garment.id));
    }
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => { this.garmentImgCache.set(garment.id, img); resolve(img); };
      img.onerror = reject;
      img.src = garment.img;
    });
  }

  async setGarment(id) {
    const g = TOP10_3D_GARMENTS.find((x) => x.id === id) || TOP10_3D_GARMENTS[0];
    this.garmentId = g.id;
    this.mainColor = g.defaultColor;
    this.tintedCache = null;
    this.setPlacement(0);
    try {
      await this._loadGarmentImage(g);
    } catch {}
    this.render();
  }

  setPlacement(idx) {
    const g = this.getGarment();
    const p = g.placements[idx] || g.placements[0];
    this.placementIdx = idx;
    this.x = p.x;
    this.y = p.y;
    this.scale = p.scale;
    this.rot = p.rot || 0;
    this.skewY = p.skewY || 0;
    this.curve = p.curve || 0;
    this.render();
  }

  setColors(mainHex) {
    if (mainHex) {
      this.mainColor = mainHex;
      this.tintedCache = null;
      this.render();
    }
  }

  setStitchPreviewUrl(url) {
    if (!url) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      this.rawStitchImg = img;
      this.pureStitchCanvas = extractPureEmbroidery(img, this.removeWhiteBg);
      this.render();
    };
    img.src = url;
  }

  rebuildStitchLayer() {
    if (!this.rawStitchImg) return;
    this.pureStitchCanvas = extractPureEmbroidery(this.rawStitchImg, this.removeWhiteBg);
    this.render();
  }

  _bindDrag() {
    const getNorm = (e) => {
      const r = this.canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
    };
    this.canvas.addEventListener('pointerdown', (e) => {
      const pos = getNorm(e);
      if (Math.hypot(pos.x - this.x, pos.y - this.y) < Math.max(0.14, this.scale * 0.9)) {
        this.dragging = true;
        this.dragOffset = { x: pos.x - this.x, y: pos.y - this.y };
        this.canvas.setPointerCapture(e.pointerId);
      }
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const pos = getNorm(e);
      this.x = Math.max(0.08, Math.min(0.92, pos.x - this.dragOffset.x));
      this.y = Math.max(0.08, Math.min(0.92, pos.y - this.dragOffset.y));
      this.render();
    });
    this.canvas.addEventListener('pointerup', () => { this.dragging = false; });
  }

  // Render stitch artwork with cylindrical curvature + real fabric fold/shadow modulation
  _drawRealisticEmbroidery(ctx, baseCanvas, W, H) {
    if (!this.pureStitchCanvas) {
      // Subtle placement target outline before conversion
      ctx.save();
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.8)';
      ctx.setLineDash([10, 8]);
      ctx.lineWidth = 3;
      const r = W * this.scale * 0.5;
      ctx.strokeRect(W * this.x - r, H * this.y - r, r * 2, r * 2);
      ctx.restore();
      return;
    }

    const src = this.pureStitchCanvas;
    const aspect = src.width / Math.max(1, src.height);
    let drawW = W * this.scale;
    let drawH = drawW / aspect;
    if (drawH > H * this.scale * 1.15) {
      drawH = H * this.scale * 1.15;
      drawW = drawH * aspect;
    }

    // Create warped stitch layer on offscreen canvas so we can apply real fabric fold shading to it cleanly
    const layer = document.createElement('canvas');
    layer.width = W; layer.height = H;
    const lctx = layer.getContext('2d');

    lctx.save();
    lctx.translate(W * this.x, H * this.y);
    lctx.rotate((this.rot * Math.PI) / 180);
    if (this.skewY) lctx.transform(1, this.skewY, 0, 1, 0, 0);

    // Physical 3D raised stitch drop shadow
    lctx.shadowColor = `rgba(0, 0, 0, ${Math.min(0.75, 0.25 + this.relief * 0.16)})`;
    lctx.shadowBlur = 2.5 + this.relief * 1.4;
    lctx.shadowOffsetX = 1.0 + this.relief * 0.5;
    lctx.shadowOffsetY = 1.6 + this.relief * 0.7;

    // Cylindrical 3D surface warp (slicing vertically so it wraps naturally around curved caps, beanies, chests)
    const slices = this.curve > 0.01 ? 28 : 1;
    for (let i = 0; i < slices; i++) {
      const t0 = i / slices;
      const t1 = (i + 1) / slices;
      const tm = (t0 + t1) * 0.5;
      const normX = (tm - 0.5) * 2; // -1 .. +1
      const yCurve = -Math.cos(normX * Math.PI * 0.5) * drawH * this.curve + drawH * this.curve * 0.5;
      // Slight horizontal foreshortening at curved edges
      const sx = t0 * src.width;
      const sw = (t1 - t0) * src.width;
      const dx = -drawW / 2 + t0 * drawW;
      const dw = (t1 - t0) * drawW + 0.6;
      lctx.drawImage(src, sx, 0, sw, src.height, dx, -drawH / 2 + yCurve, dw, drawH);
    }
    lctx.restore();

    // Draw main embroidered layer onto garment
    ctx.drawImage(layer, 0, 0);

    // Modulate embroidery with REAL fabric wrinkles & studio lighting from the underlying garment photo!
    if (this.foldBlend > 0.02 && baseCanvas) {
      const shadeLayer = document.createElement('canvas');
      shadeLayer.width = W; shadeLayer.height = H;
      const sctx = shadeLayer.getContext('2d');
      sctx.drawImage(layer, 0, 0);
      // Clip to exact embroidery silhouette
      sctx.globalCompositeOperation = 'source-in';
      sctx.filter = 'grayscale(100%) contrast(155%) brightness(115%)';
      sctx.drawImage(baseCanvas, 0, 0, W, H);
      sctx.filter = 'none';

      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = this.foldBlend;
      ctx.drawImage(shadeLayer, 0, 0);
      ctx.restore();

      // Subtle glossy rayon thread specular sheen pass
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.07 + this.relief * 0.02;
      ctx.drawImage(layer, -1, -1);
      ctx.restore();
    }
  }

  render() {
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    const g = this.getGarment();
    const img = this.garmentImgCache.get(g.id);

    ctx.fillStyle = '#111422';
    ctx.fillRect(0, 0, W, H);

    if (!img) {
      ctx.fillStyle = '#9aa3b8';
      ctx.font = '600 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`Loading studio ${g.name}…`, W / 2, H / 2);
      return;
    }

    const cacheKey = `${g.id}_${this.mainColor}`;
    if (!this.tintedCache || this.tintedKey !== cacheKey) {
      this.tintedCache = buildTintedGarmentCanvas(img, this.mainColor, g.tintStrength ?? 0.9);
      this.tintedKey = cacheKey;
    }

    // Composite full scene onto temp canvas so Macro Zoom can zoom cleanly into the stitches
    const comp = document.createElement('canvas');
    comp.width = W; comp.height = H;
    const cctx = comp.getContext('2d');
    cctx.drawImage(this.tintedCache, 0, 0, W, H);
    this._drawRealisticEmbroidery(cctx, this.tintedCache, W, H);

    if (this.zoomMacro) {
      const zoom = 2.35;
      const cropW = W / zoom;
      const cropH = H / zoom;
      const cx = Math.max(0, Math.min(W - cropW, W * this.x - cropW / 2));
      const cy = Math.max(0, Math.min(H - cropH, H * this.y - cropH / 2));
      ctx.drawImage(comp, cx, cy, cropW, cropH, 0, 0, W, H);
    } else {
      ctx.drawImage(comp, 0, 0);
    }
  }

  exportSnapshot(filename = 'studio_embroidery_mockup.png') {
    this.render();
    const a = document.createElement('a');
    a.href = this.canvas.toDataURL('image/png');
    a.download = filename;
    a.click();
  }

  async export4GarmentPack(filename = 'client_4garment_lookbook.png') {
    const savedId = this.garmentId;
    const savedColor = this.mainColor;
    const savedMacro = this.zoomMacro;
    this.zoomMacro = false;

    const picks = [
      { id: 'hoodie', color: '#1c1f26', label: 'HEAVYWEIGHT HOODIE' },
      { id: 'cap', color: '#1a2744', label: 'BASEBALL CAP' },
      { id: 'sneaker', color: '#f2f3f5', label: 'LEATHER SNEAKER' },
      { id: 'jacket', color: '#1e293b', label: 'BOMBER JACKET' },
    ];

    const sheet = document.createElement('canvas');
    sheet.width = 1440; sheet.height = 1440;
    const sctx = sheet.getContext('2d');
    sctx.fillStyle = '#0b0e19';
    sctx.fillRect(0, 0, 1440, 1440);

    for (let i = 0; i < picks.length; i++) {
      const p = picks[i];
      await this.setGarment(p.id);
      this.setColors(p.color);
      this.render();
      const col = i % 2, row = Math.floor(i / 2);
      const x = col * 720, y = row * 720;
      sctx.drawImage(this.canvas, x + 16, y + 16, 688, 688);
      sctx.fillStyle = 'rgba(255,255,255,0.85)';
      sctx.font = '700 20px system-ui, sans-serif';
      sctx.fillText(p.label, x + 36, y + 52);
    }

    await this.setGarment(savedId);
    this.setColors(savedColor);
    this.zoomMacro = savedMacro;
    this.render();

    const link = document.createElement('a');
    link.href = sheet.toDataURL('image/png');
    link.download = filename;
    link.click();
  }
}
