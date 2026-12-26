// Tier 1 Interactive Garment Mockup Studio (100% browser Canvas, zero GPU)
// Renders Hoodie, Jacket, Cap, Polo/Tee, Sneakers, and Beanie with realistic
// fabric grain, directional shading, thread background knockout, and drag/scale/rotate.

export const GARMENTS = {
  hoodie: {
    name: 'Hoodie',
    icon: '🧥',
    fabric: 'knit',
    hat: false,
    defaultColor: '#1b1f2a',
    placements: [
      { id: 'chest', label: 'Left Chest (95×95 mm)', hoop: '100x100', x: 0.60, y: 0.44, scale: 0.22 },
      { id: 'center', label: 'Center Front (180×180 mm)', hoop: '180x180', x: 0.50, y: 0.48, scale: 0.38 },
      { id: 'pocket', label: 'Above Pocket (140×80 mm)', hoop: '140x80', x: 0.50, y: 0.56, scale: 0.30 },
    ],
  },
  jacket: {
    name: 'Jacket',
    icon: '🧥',
    fabric: 'standard',
    hat: false,
    defaultColor: '#22303c',
    placements: [
      { id: 'back', label: 'Jacket Back (260×260 mm)', hoop: '260x260', x: 0.50, y: 0.46, scale: 0.46 },
      { id: 'chest', label: 'Left Chest (100×100 mm)', hoop: '100x100', x: 0.61, y: 0.39, scale: 0.22 },
    ],
  },
  cap: {
    name: 'Baseball Cap',
    icon: '🧢',
    fabric: 'structured-cap',
    hat: true,
    defaultColor: '#182438',
    placements: [
      { id: 'crown', label: 'Front Crown (120×58 mm)', hoop: '120x60', x: 0.50, y: 0.44, scale: 0.30 },
      { id: 'side', label: 'Side Panel (60×45 mm)', hoop: '70x50', x: 0.68, y: 0.46, scale: 0.19 },
    ],
  },
  polo: {
    name: 'Polo / T-Shirt',
    icon: '👕',
    fabric: 'performance-knit',
    hat: false,
    defaultColor: '#f3f4f6',
    placements: [
      { id: 'chest', label: 'Left Chest (90×90 mm)', hoop: '100x100', x: 0.60, y: 0.41, scale: 0.21 },
      { id: 'center', label: 'Center Chest (160×160 mm)', hoop: '160x160', x: 0.50, y: 0.46, scale: 0.36 },
    ],
  },
  shoes: {
    name: 'Sneakers / Shoes',
    icon: '👟',
    fabric: 'standard',
    hat: false,
    defaultColor: '#e5e7eb',
    placements: [
      { id: 'quarter', label: 'Side Quarter (65×45 mm)', hoop: '70x50', x: 0.44, y: 0.55, scale: 0.20 },
      { id: 'heel', label: 'Heel Counter (45×45 mm)', hoop: '50x50', x: 0.25, y: 0.54, scale: 0.15 },
    ],
  },
  beanie: {
    name: 'Knit Beanie',
    icon: '🧶',
    fabric: 'knit',
    hat: true,
    defaultColor: '#2d1e2f',
    placements: [
      { id: 'cuff', label: 'Front Cuff (95×48 mm)', hoop: '100x50', x: 0.50, y: 0.69, scale: 0.26 },
    ],
  },
};

export const GARMENT_COLORS = [
  { name: 'Jet Black', hex: '#16181f' },
  { name: 'Navy', hex: '#182642' },
  { name: 'Crisp White', hex: '#f4f5f7' },
  { name: 'Heather Grey', hex: '#9ca3af' },
  { name: 'Sand / Cream', hex: '#e7dec8' },
  { name: 'Forest Green', hex: '#1b3b2b' },
  { name: 'Burgundy', hex: '#5c1a28' },
  { name: 'Royal Blue', hex: '#1d4ed8' },
  { name: 'Caramel', hex: '#8b5a2b' },
];

// Knockout the light fabric background of ZigZag's preview.png so pure stitches sit on any garment
function makeTransparentStitchCanvas(img, knockoutEnabled, tolerance = 34) {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth || img.width;
  c.height = img.naturalHeight || img.height;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  if (!knockoutEnabled) return c;

  const w = c.width, h = c.height;
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  // Sample border corners to find preview backdrop color
  const corners = [0, w - 1, (h - 1) * w, h * w - 1];
  let br = 0, bg = 0, bb = 0, cnt = 0;
  for (const idx of corners) {
    const p = idx * 4;
    if (d[p + 3] > 20) { br += d[p]; bg += d[p + 1]; bb += d[p + 2]; cnt++; }
  }
  if (cnt === 0) return c;
  br /= cnt; bg /= cnt; bb /= cnt;

  const tolSq = (tolerance * 2.1) ** 2;
  const visited = new Uint8Array(w * h);
  const queue = [];
  for (let x = 0; x < w; x++) {
    const t = x, b = (h - 1) * w + x;
    visited[t] = 1; queue.push(t);
    visited[b] = 1; queue.push(b);
  }
  for (let y = 1; y < h - 1; y++) {
    const l = y * w, r = y * w + (w - 1);
    visited[l] = 1; queue.push(l);
    visited[r] = 1; queue.push(r);
  }

  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const p = cur * 4;
    const dr = d[p] - br, dg = d[p + 1] - bg, db = d[p + 2] - bb;
    if (dr * dr + dg * dg + db * db <= tolSq || d[p + 3] < 20) {
      d[p + 3] = 0;
      const x = cur % w, y = (cur - x) / w;
      if (x > 0 && !visited[cur - 1]) { visited[cur - 1] = 1; queue.push(cur - 1); }
      if (x < w - 1 && !visited[cur + 1]) { visited[cur + 1] = 1; queue.push(cur + 1); }
      if (y > 0 && !visited[cur - w]) { visited[cur - w] = 1; queue.push(cur - w); }
      if (y < h - 1 && !visited[cur + w]) { visited[cur + w] = 1; queue.push(cur + w); }
    }
  }

  // Trim bounding box to actual stitch pixels for crisp scaling & dragging
  let minX = w, minY = h, maxX = 0, maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);
  if (maxX <= minX || maxY <= minY) return c;

  const pad = 6;
  const sx = Math.max(0, minX - pad), sy = Math.max(0, minY - pad);
  const sw = Math.min(w - sx, maxX - minX + 1 + pad * 2);
  const sh = Math.min(h - sy, maxY - minY + 1 + pad * 2);
  const trimmed = document.createElement('canvas');
  trimmed.width = sw; trimmed.height = sh;
  trimmed.getContext('2d').drawImage(c, sx, sy, sw, sh, 0, 0, sw, sh);
  return trimmed;
}

// Procedural subtle fabric weave pattern
function makeFabricPattern(ctx, isKnit = false) {
  const p = document.createElement('canvas');
  p.width = isKnit ? 8 : 6;
  p.height = isKnit ? 10 : 6;
  const c = p.getContext('2d');
  c.fillStyle = 'rgba(255,255,255,0.035)';
  if (isKnit) {
    c.fillRect(0, 0, 3, 10);
    c.fillStyle = 'rgba(0,0,0,0.05)';
    c.fillRect(4, 0, 3, 10);
  } else {
    c.fillRect(0, 0, 3, 3);
    c.fillRect(3, 3, 3, 3);
    c.fillStyle = 'rgba(0,0,0,0.04)';
    c.fillRect(3, 0, 3, 3);
    c.fillRect(0, 3, 3, 3);
  }
  return ctx.createPattern(p, 'repeat');
}

function shadeColor(hex, amt) {
  const num = parseInt(hex.replace('#', ''), 16);
  const r = Math.max(0, Math.min(255, ((num >> 16) & 255) + amt));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (num & 255) + amt));
  return `rgb(${r},${g},${b})`;
}

// Draw each garment template in normalized 1000×1000 space
function drawGarmentShape(ctx, type, color, W, H) {
  const S = W / 1000;
  ctx.save();
  ctx.scale(S, S);

  const dark = shadeColor(color, -28);
  const deeper = shadeColor(color, -52);
  const light = shadeColor(color, 26);

  const bodyGrad = ctx.createLinearGradient(220, 150, 780, 880);
  bodyGrad.addColorStop(0, light);
  bodyGrad.addColorStop(0.45, color);
  bodyGrad.addColorStop(1, dark);

  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 18;

  if (type === 'hoodie') {
    // Sleeves + Torso
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(355, 200);
    ctx.quadraticCurveTo(255, 225, 195, 315);
    ctx.lineTo(105, 675);
    ctx.lineTo(190, 705);
    ctx.lineTo(275, 435);
    ctx.lineTo(275, 845);
    ctx.quadraticCurveTo(500, 875, 725, 845);
    ctx.lineTo(725, 435);
    ctx.lineTo(810, 705);
    ctx.lineTo(895, 675);
    ctx.lineTo(805, 315);
    ctx.quadraticCurveTo(745, 225, 645, 200);
    ctx.closePath();
    ctx.fill();

    // Fabric texture overlay
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = makeFabricPattern(ctx, true);
    ctx.fill();

    // Hood
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(355, 205);
    ctx.quadraticCurveTo(370, 95, 500, 90);
    ctx.quadraticCurveTo(630, 95, 645, 205);
    ctx.quadraticCurveTo(500, 275, 355, 205);
    ctx.fill();

    ctx.fillStyle = deeper;
    ctx.beginPath();
    ctx.ellipse(500, 185, 88, 52, 0, 0, Math.PI * 2);
    ctx.fill();

    // Drawstrings
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(458, 225); ctx.quadraticCurveTo(450, 310, 456, 375); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(542, 225); ctx.quadraticCurveTo(550, 310, 544, 375); ctx.stroke();

    // Kangaroo pocket
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(370, 625); ctx.lineTo(630, 625); ctx.lineTo(675, 765); ctx.lineTo(325, 765); ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Ribbed hem
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(275, 805, 450, 42);
  } else if (type === 'jacket') {
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(365, 175);
    ctx.lineTo(220, 235);
    ctx.lineTo(115, 680);
    ctx.lineTo(205, 705);
    ctx.lineTo(285, 430);
    ctx.lineTo(285, 845);
    ctx.lineTo(715, 845);
    ctx.lineTo(715, 430);
    ctx.lineTo(795, 705);
    ctx.lineTo(885, 680);
    ctx.lineTo(780, 235);
    ctx.lineTo(635, 175);
    ctx.closePath();
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.fillStyle = makeFabricPattern(ctx, false);
    ctx.fill();

    // Ribbed bomber collar
    ctx.fillStyle = deeper;
    ctx.beginPath();
    ctx.moveTo(365, 175);
    ctx.quadraticCurveTo(500, 235, 635, 175);
    ctx.lineTo(615, 140);
    ctx.quadraticCurveTo(500, 185, 385, 140);
    ctx.closePath();
    ctx.fill();

    // Panel seam lines
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(285, 315); ctx.lineTo(715, 315); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(385, 315); ctx.lineTo(385, 800); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(615, 315); ctx.lineTo(615, 800); ctx.stroke();

    // Ribbed hem & cuffs
    ctx.fillStyle = deeper;
    ctx.fillRect(285, 800, 430, 45);
  } else if (type === 'cap') {
    // Crown
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(190, 610);
    ctx.bezierCurveTo(190, 260, 320, 175, 500, 175);
    ctx.bezierCurveTo(680, 175, 810, 260, 810, 610);
    ctx.quadraticCurveTo(500, 565, 190, 610);
    ctx.closePath();
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.fillStyle = makeFabricPattern(ctx, false);
    ctx.fill();

    // Crown panel seams
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(500, 175); ctx.lineTo(500, 588); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(500, 175); ctx.quadraticCurveTo(330, 330, 295, 595); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(500, 175); ctx.quadraticCurveTo(670, 330, 705, 595); ctx.stroke();

    // Top button
    ctx.fillStyle = deeper;
    ctx.beginPath(); ctx.ellipse(500, 172, 22, 11, 0, 0, Math.PI * 2); ctx.fill();

    // Curved Brim
    const brimGrad = ctx.createLinearGradient(150, 580, 850, 790);
    brimGrad.addColorStop(0, dark);
    brimGrad.addColorStop(0.5, color);
    brimGrad.addColorStop(1, deeper);
    ctx.fillStyle = brimGrad;
    ctx.beginPath();
    ctx.moveTo(185, 608);
    ctx.quadraticCurveTo(500, 552, 815, 608);
    ctx.quadraticCurveTo(885, 705, 800, 765);
    ctx.quadraticCurveTo(500, 690, 200, 765);
    ctx.quadraticCurveTo(115, 705, 185, 608);
    ctx.closePath();
    ctx.fill();

    // Brim stitching lines
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.lineWidth = 2;
    for (const off of [28, 52, 76]) {
      ctx.beginPath();
      ctx.moveTo(185, 608 + off * 0.7);
      ctx.quadraticCurveTo(500, 558 + off, 815, 608 + off * 0.7);
      ctx.stroke();
    }
  } else if (type === 'polo') {
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(375, 175);
    ctx.lineTo(235, 225);
    ctx.lineTo(120, 415);
    ctx.lineTo(235, 480);
    ctx.lineTo(285, 395);
    ctx.lineTo(285, 855);
    ctx.lineTo(715, 855);
    ctx.lineTo(715, 395);
    ctx.lineTo(765, 480);
    ctx.lineTo(880, 415);
    ctx.lineTo(765, 225);
    ctx.lineTo(625, 175);
    ctx.closePath();
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.fillStyle = makeFabricPattern(ctx, true);
    ctx.fill();

    // Polo Collar + Placket
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(375, 175); ctx.lineTo(500, 270); ctx.lineTo(420, 285); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(625, 175); ctx.lineTo(500, 270); ctx.lineTo(580, 285); ctx.closePath(); ctx.fill();

    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(482, 260, 36, 130);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.arc(500, 300, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(500, 345, 6, 0, Math.PI * 2); ctx.fill();
  } else if (type === 'shoes') {
    // Upper shoe silhouette (side profile)
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(145, 665);
    ctx.lineTo(165, 420);
    ctx.quadraticCurveTo(215, 365, 315, 395);
    ctx.quadraticCurveTo(405, 430, 495, 360);
    ctx.lineTo(640, 485);
    ctx.quadraticCurveTo(790, 515, 865, 610);
    ctx.lineTo(870, 665);
    ctx.closePath();
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.fillStyle = makeFabricPattern(ctx, false);
    ctx.fill();

    // Rubber midsole
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.roundRect(130, 655, 755, 78, 28);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(145, 688); ctx.lineTo(870, 688); ctx.stroke();

    // Toe cap + Laces
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.moveTo(745, 535); ctx.quadraticCurveTo(860, 565, 872, 658); ctx.lineTo(760, 658); ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const lx = 520 + i * 38, ly = 395 + i * 32;
      ctx.beginPath(); ctx.moveTo(lx - 14, ly + 12); ctx.lineTo(lx + 18, ly - 10); ctx.stroke();
    }
  } else if (type === 'beanie') {
    // Knit Dome
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(215, 620);
    ctx.bezierCurveTo(215, 220, 340, 145, 500, 145);
    ctx.bezierCurveTo(660, 145, 785, 220, 785, 620);
    ctx.closePath();
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.fillStyle = makeFabricPattern(ctx, true);
    ctx.fill();

    // Vertical knit ribs
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 5;
    for (let x = 260; x <= 740; x += 28) {
      ctx.beginPath(); ctx.moveTo(x, 600); ctx.quadraticCurveTo(500 + (x - 500) * 0.7, 250, 500, 148); ctx.stroke();
    }

    // Folded Cuff
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.roundRect(195, 575, 610, 235, 36);
    ctx.fill();
    ctx.fillStyle = makeFabricPattern(ctx, true);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  ctx.restore();
}

export class GarmentMockupStudio {
  constructor(canvas, onApplyToEngine) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onApplyToEngine = onApplyToEngine;

    this.garment = 'hoodie';
    this.placementIdx = 0;
    this.color = GARMENTS.hoodie.defaultColor;
    this.x = 0.60;
    this.y = 0.44;
    this.scale = 0.22;
    this.rotation = 0;
    this.shadowStrength = 0.45;
    this.knockoutBg = true;

    this.rawImg = null;
    this.stitchCanvas = null;
    this.dragging = false;
    this.dragOffset = { x: 0, y: 0 };

    this._bindPointer();
    this.render();
  }

  setStitchImageUrl(url) {
    if (!url) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      this.rawImg = img;
      this.rebuildStitchLayer();
      this.render();
    };
    img.src = url;
  }

  rebuildStitchLayer() {
    if (!this.rawImg) return;
    this.stitchCanvas = makeTransparentStitchCanvas(this.rawImg, this.knockoutBg);
  }

  setGarment(id) {
    if (!GARMENTS[id]) return;
    this.garment = id;
    this.color = GARMENTS[id].defaultColor;
    this.setPlacement(0);
  }

  setPlacement(idx) {
    const g = GARMENTS[this.garment];
    const p = g.placements[idx] || g.placements[0];
    this.placementIdx = idx;
    this.x = p.x;
    this.y = p.y;
    this.scale = p.scale;
    this.rotation = 0;
    this.render();
  }

  getActivePlacement() {
    const g = GARMENTS[this.garment];
    return g.placements[this.placementIdx] || g.placements[0];
  }

  applyOptimalSettings() {
    const g = GARMENTS[this.garment];
    const p = this.getActivePlacement();
    if (this.onApplyToEngine) {
      this.onApplyToEngine({
        garmentName: `${g.name} — ${p.label}`,
        fabric: g.fabric,
        hoop: p.hoop,
        hat: g.hat,
      });
    }
  }

  _bindPointer() {
    const getNorm = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: (e.clientX - rect.left) / rect.width,
        y: (e.clientY - rect.top) / rect.height,
      };
    };
    this.canvas.addEventListener('pointerdown', (e) => {
      const pos = getNorm(e);
      if (Math.hypot(pos.x - this.x, pos.y - this.y) < Math.max(0.14, this.scale * 0.7)) {
        this.dragging = true;
        this.dragOffset = { x: pos.x - this.x, y: pos.y - this.y };
        this.canvas.setPointerCapture(e.pointerId);
      }
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const pos = getNorm(e);
      this.x = Math.max(0.1, Math.min(0.9, pos.x - this.dragOffset.x));
      this.y = Math.max(0.1, Math.min(0.9, pos.y - this.dragOffset.y));
      this.render();
    });
    this.canvas.addEventListener('pointerup', () => { this.dragging = false; });
  }

  render() {
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;

    // Studio backdrop
    const bg = ctx.createRadialGradient(W * 0.5, H * 0.42, 40, W * 0.5, H * 0.5, W * 0.75);
    bg.addColorStop(0, '#232842');
    bg.addColorStop(1, '#0c0e1a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Garment
    drawGarmentShape(ctx, this.garment, this.color, W, H);

    // Embroidery Stitch Overlay
    if (this.stitchCanvas) {
      const sw = this.stitchCanvas.width;
      const sh = this.stitchCanvas.height;
      const aspect = sw / Math.max(1, sh);
      let drawW = W * this.scale;
      let drawH = drawW / aspect;
      if (drawH > H * this.scale) {
        drawH = H * this.scale;
        drawW = drawH * aspect;
      }

      ctx.save();
      ctx.translate(W * this.x, H * this.y);
      ctx.rotate((this.rotation * Math.PI) / 180);

      // Realistic sewn-on shadow & slight thread thickness feel
      ctx.shadowColor = `rgba(0, 0, 0, ${this.shadowStrength})`;
      ctx.shadowBlur = 8;
      ctx.shadowOffsetX = 1.5;
      ctx.shadowOffsetY = 2.5;
      ctx.drawImage(this.stitchCanvas, -drawW / 2, -drawH / 2, drawW, drawH);

      // Subtle top specular highlight pass
      ctx.shadowColor = 'transparent';
      ctx.globalAlpha = 0.08;
      ctx.globalCompositeOperation = 'screen';
      ctx.drawImage(this.stitchCanvas, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();
    } else {
      // Placement guide placeholder when no stitch file generated yet
      ctx.save();
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.75)';
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 2.5;
      const r = W * this.scale * 0.5;
      ctx.strokeRect(W * this.x - r, H * this.y - r, r * 2, r * 2);
      ctx.fillStyle = 'rgba(233, 213, 255, 0.85)';
      ctx.font = '600 18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Convert a design to preview here', W * this.x, H * this.y + 6);
      ctx.restore();
    }
  }

  exportPng(filename = 'garment_mockup.png') {
    const a = document.createElement('a');
    a.href = this.canvas.toDataURL('image/png');
    a.download = filename;
    a.click();
  }
}
