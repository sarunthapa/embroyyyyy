// LogoEmbroideryArt — Deterministic Raised-Stitch Renderer for Little Lines Studio Engine
// Preserves exact brand monogram proportions, colors, and fine detail (zero generative distortion).
// Reused by the 3D Hero Hoodie Decal, 3D Garment Studio Card, Hero Macro Swatch, Merch Cards, and Footer Macro.

export function createLittleLinesLogoCanvas({
  size = 512,
  darkText = false,
  includeText = true,
  stitchTexture = true,
} = {}) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.clearRect(0, 0, size, size);

  const s = size / 512;

  // Helper: draw a physical raised satin-stitched bar segment from (x0,y0) to (x1,y1)
  function drawSatinBar(x0, y0, x1, y1, thickness, baseHex, highlightHex, darkHex) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy;
    const ny = ux;
    const half = thickness * 0.5;

    if (!stitchTexture) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = baseHex;
      ctx.lineWidth = thickness;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      ctx.restore();
      return;
    }

    const pitch = Math.max(2.2, 4.2 * s);
    const steps = Math.max(8, Math.ceil(len / pitch));

    // Soft cast shadow under raised satin column
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.lineWidth = thickness + 4 * s;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 7 * s;
    ctx.shadowOffsetX = 2.5 * s;
    ctx.shadowOffsetY = 4 * s;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.restore();

    // Individual parallel satin thread stitches perpendicular to bar!
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const cx = x0 + dx * t;
      const cy = y0 + dy * t;

      // Taper slightly at ends for realistic rounded satin cap
      const endTaper = Math.sin(Math.min(1, Math.min(t * 7, (1 - t) * 7)) * Math.PI * 0.5);
      const w = half * (0.68 + 0.32 * endTaper);

      // Slight deterministic twist jitter
      const jit = (Math.sin(i * 12.7) * 0.6) * s;
      const ax = cx - nx * w + ux * jit;
      const ay = cy - ny * w + uy * jit;
      const bx = cx + nx * w - ux * jit;
      const by = cy + ny * w - uy * jit;

      // Shadow groove between threads
      ctx.strokeStyle = darkHex;
      ctx.lineWidth = Math.max(1.5, pitch * 0.85);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ax + 1.1 * s, ay + 1.5 * s);
      ctx.lineTo(bx + 1.1 * s, by + 1.5 * s);
      ctx.stroke();

      // Main rayon thread body
      const grad = ctx.createLinearGradient(ax, ay, bx, by);
      grad.addColorStop(0, darkHex);
      grad.addColorStop(0.28, baseHex);
      grad.addColorStop(0.55, highlightHex);
      grad.addColorStop(0.82, baseHex);
      grad.addColorStop(1, darkHex);

      ctx.strokeStyle = grad;
      ctx.lineWidth = Math.max(1.4, pitch * 0.78);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    }
  }

  // Exact slanted twin-L monogram geometry matching the Little Lines Studio Engine brand reference
  const shiftY = includeText ? -38 * s : 12 * s;
  const thick = 34 * s;

  // Back-left violet L (diagonal downstroke + horizontal foot)
  drawSatinBar(214 * s, 98 * s + shiftY, 134 * s, 268 * s + shiftY, thick, '#9333ea', '#d8b4fe', '#4c1d95');
  drawSatinBar(134 * s, 268 * s + shiftY, 262 * s, 268 * s + shiftY, thick * 0.92, '#9333ea', '#d8b4fe', '#4c1d95');

  // Middle vibrant purple horizontal crossbar
  drawSatinBar(276 * s, 212 * s + shiftY, 378 * s, 212 * s + shiftY, thick * 0.84, '#a855f7', '#e9d5ff', '#581c87');

  // Front crisp white-silver satin L (diagonal downstroke + lower foot in violet gradient)
  drawSatinBar(284 * s, 128 * s + shiftY, 206 * s, 304 * s + shiftY, thick, '#ede9fe', '#ffffff', '#7c6f9c');
  drawSatinBar(206 * s, 304 * s + shiftY, 366 * s, 304 * s + shiftY, thick * 0.92, '#a855f7', '#f3e8ff', '#581c87');

  if (includeText) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const mainCol = darkText ? '#120d22' : '#f8f6ff';
    const subCol = darkText ? '#3b2c5c' : '#d8d0ee';

    ctx.shadowColor = darkText ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 4 * s;
    ctx.shadowOffsetY = 2 * s;

    ctx.fillStyle = mainCol;
    ctx.font = `800 ${Math.round(54 * s)}px "Plus Jakarta Sans", Inter, system-ui, sans-serif`;
    ctx.fillText('Little Lines', 256 * s, 344 * s);

    ctx.fillStyle = subCol;
    ctx.font = `600 ${Math.round(36 * s)}px "Plus Jakarta Sans", Inter, system-ui, sans-serif`;
    ctx.fillText('Studio Engine', 256 * s, 396 * s);
    ctx.restore();
  }

  return c;
}

// Builds a procedural dark charcoal fleece / diagonal twill swatch texture for macro close-up cards
export function createDarkTextileCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  const d = img.data;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const diag = Math.sin((x + y) * 0.62);
      const cross = Math.sin((x - y) * 0.35) * 0.4;
      const grain = (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
      const v = 0.5 + 0.25 * diag + 0.14 * cross + (grain - 0.5) * 0.22;

      // Subtle purple-charcoal ambient studio sheen across dark black fleece
      const fx = x / w;
      const fy = y / h;
      const rim = Math.max(0, 1 - Math.hypot(fx - 0.2, fy - 0.15) * 1.45) * 28;

      d[i] = Math.max(0, Math.min(255, Math.round(14 + v * 20 + rim * 0.75)));
      d[i + 1] = Math.max(0, Math.min(255, Math.round(12 + v * 18 + rim * 0.40)));
      d[i + 2] = Math.max(0, Math.min(255, Math.round(22 + v * 26 + rim * 1.15)));
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}
