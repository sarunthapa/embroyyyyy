// MerchMockupViewer — Product-Specific 2D Studio Compositor
// Handles embroidery-fabric fold shading, cylindrical drinkware wrap, curved headwear,
// perspective projection, luminance-preserving product tinting, background switching, and drag/zoom.

function hexToRgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function buildTintedProductCanvas(img, targetHex) {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);

  if (!targetHex || targetHex === 'original') return c;
  const [tr, tg, tb] = hexToRgb(targetHex);
  const targetLuma = (0.299 * tr + 0.587 * tg + 0.114 * tb) / 255;
  if (targetLuma > 0.92 && Math.max(tr, tg, tb) - Math.min(tr, tg, tb) < 14) return c;

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const bgR = d[0], bgG = d[1], bgB = d[2];

  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const origLuma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    const distBg = Math.hypot(r - bgR, g - bgG, b - bgB);
    if (distBg < 42 || origLuma < 0.30) continue;

    const mask = Math.min(1, (distBg - 42) / 48, (origLuma - 0.30) / 0.18) * 0.90;
    const fold = Math.min(1.22, origLuma / 0.80);
    const lift = Math.pow(Math.max(0, origLuma - 0.65), 2) * 56;
    d[i] = Math.round(r * (1 - mask) + Math.min(255, tr * fold + lift) * mask);
    d[i + 1] = Math.round(g * (1 - mask) + Math.min(255, tg * fold + lift) * mask);
    d[i + 2] = Math.round(b * (1 - mask) + Math.min(255, tb * fold + lift) * mask);
  }
  ctx.putImageData(imgData, 0, 0);
  return c;
}

export class MerchMockupViewer {
  constructor(canvas, { onPlacementDragged } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onPlacementDragged = onPlacementDragged;

    this.product = null;
    this.viewSide = 'front';
    this.productImg = null;
    this.imgCache = new Map();
    this.tintedCache = null;
    this.tintedKey = '';

    this.designCanvas = null;
    this.state = {
      x: 0.5,
      y: 0.5,
      width: 0.22,
      rotation: 0,
      curve: 0.04,
      skewY: 0,
      finish: 'embroidery', // 'embroidery' | 'print'
      productColor: 'original',
      bgMode: 'studio', // 'studio' | 'white' | 'grey' | 'dark'
      zoom: 1,
    };

    this.dragging = false;
    this.dragOffset = { x: 0, y: 0 };
    this._bindDrag();
  }

  _bindDrag() {
    const norm = (e) => {
      const r = this.canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
    };
    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.productImg) return;
      const p = norm(e);
      if (Math.hypot(p.x - this.state.x, p.y - this.state.y) < Math.max(0.14, this.state.width * 0.85)) {
        this.dragging = true;
        this.dragOffset = { x: p.x - this.state.x, y: p.y - this.state.y };
        this.canvas.setPointerCapture(e.pointerId);
      }
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const p = norm(e);
      this.state.x = Math.max(0.08, Math.min(0.92, p.x - this.dragOffset.x));
      this.state.y = Math.max(0.08, Math.min(0.92, p.y - this.dragOffset.y));
      this.render();
      if (this.onPlacementDragged) this.onPlacementDragged(this.state);
    });
    this.canvas.addEventListener('pointerup', () => { this.dragging = false; });
  }

  setDesignCanvas(canvas) {
    this.designCanvas = canvas;
    this.render();
  }

  updateState(patch) {
    if (patch.productColor !== undefined && patch.productColor !== this.state.productColor) {
      this.tintedCache = null;
    }
    this.state = { ...this.state, ...patch };
    this.render();
  }

  async loadProduct(product, side = 'front', overrideUrl = null) {
    this.product = product;
    this.viewSide = side;
    this.tintedCache = null;

    const lp = product.logoPlacement || { x: 0.5, y: 0.5, width: 0.24, rotation: 0, curve: 0.04 };
    this.state = {
      ...this.state,
      x: lp.x,
      y: lp.y,
      width: lp.width,
      rotation: lp.rotation || 0,
      curve: lp.curve || 0,
      skewY: lp.skewY || 0,
      finish: product.renderMode === 'print-flat' || product.renderMode === 'cylindrical-drinkware' ? 'print' : 'embroidery',
      productColor: 'original',
    };

    const rawUrl = overrideUrl || (side === 'back' && product.backAvailable ? product.backImage : product.image);
    if (!overrideUrl && !(side === 'back' ? product.backAvailable : product.available)) {
      this.productImg = null;
      this.render();
      return false;
    }
    const imgUrl = /^https?:\/\//i.test(rawUrl) && !rawUrl.startsWith('blob:')
      ? `/api/proxy-asset?url=${encodeURIComponent(rawUrl)}`
      : rawUrl;

    if (this.imgCache.has(imgUrl)) {
      this.productImg = this.imgCache.get(imgUrl);
      this.render();
      return true;
    }

    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        this.imgCache.set(imgUrl, img);
        this.productImg = img;
        this.render();
        resolve(true);
      };
      img.onerror = () => {
        this.productImg = null;
        this.render();
        resolve(false);
      };
      img.src = imgUrl;
    });
  }

  render() {
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;

    const bgColors = { studio: '#111422', white: '#ffffff', grey: '#e5e7eb', dark: '#090b12' };
    ctx.fillStyle = bgColors[this.state.bgMode] || '#111422';
    ctx.fillRect(0, 0, W, H);

    if (!this.productImg) {
      ctx.fillStyle = '#9aa3b8';
      ctx.font = '600 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.product ? `${this.product.name} — Photo Asset Missing` : 'Select a product', W / 2, H / 2 - 14);
      ctx.font = '400 15px system-ui, sans-serif';
      ctx.fillStyle = '#64748b';
      if (this.product) {
        ctx.fillText(`Place real studio photo at public${this.product.image}`, W / 2, H / 2 + 18);
        ctx.fillText('or click "Upload Product Photo" in the right panel to preview immediately.', W / 2, H / 2 + 44);
      }
      return;
    }

    const colorKey = `${this.product?.id}_${this.viewSide}_${this.state.productColor}`;
    if (!this.tintedCache || this.tintedKey !== colorKey) {
      const useColor = this.product?.supportsColorChange ? this.state.productColor : 'original';
      this.tintedCache = buildTintedProductCanvas(this.productImg, useColor);
      this.tintedKey = colorKey;
    }

    // Draw base product photo fitted cleanly
    ctx.drawImage(this.tintedCache, 0, 0, W, H);

    if (!this.designCanvas) return;

    const src = this.designCanvas;
    const drawW = W * this.state.width;
    const drawH = drawW; // designCanvas is square-normalized by EmbroideryProcessor

    const mode = this.product?.renderMode || 'embroidery-fabric';
    const isCylindrical = mode === 'cylindrical-drinkware';
    const isEmbroidery = this.state.finish === 'embroidery';

    // Render warped artwork onto offscreen layer
    const layer = document.createElement('canvas');
    layer.width = W; layer.height = H;
    const lctx = layer.getContext('2d');

    lctx.save();
    lctx.translate(W * this.state.x, H * this.state.y);
    lctx.rotate((this.state.rotation * Math.PI) / 180);
    if (this.state.skewY) lctx.transform(1, this.state.skewY, 0, 1, 0, 0);

    if (isEmbroidery) {
      lctx.shadowColor = 'rgba(0, 0, 0, 0.52)';
      lctx.shadowBlur = 4;
      lctx.shadowOffsetX = 1.6;
      lctx.shadowOffsetY = 2.2;
    }

    const slices = this.state.curve > 0.01 || isCylindrical ? 32 : 1;
    for (let i = 0; i < slices; i++) {
      const t0 = i / slices;
      const t1 = (i + 1) / slices;
      const tm = (t0 + t1) * 0.5;
      const nx = (tm - 0.5) * 2; // -1..1

      // Cylindrical horizontal foreshortening for mugs/bottles/caps
      const sx = t0 * src.width;
      const sw = (t1 - t0) * src.width;
      const xWarp0 = isCylindrical ? Math.sin((t0 - 0.5) * Math.PI * 0.85) / Math.sin(Math.PI * 0.425) * 0.5 : (t0 - 0.5);
      const xWarp1 = isCylindrical ? Math.sin((t1 - 0.5) * Math.PI * 0.85) / Math.sin(Math.PI * 0.425) * 0.5 : (t1 - 0.5);
      const dx = xWarp0 * drawW;
      const dw = (xWarp1 - xWarp0) * drawW + 0.7;

      const yCurve = isCylindrical
        ? Math.cos(nx * Math.PI * 0.5) * drawH * this.state.curve * 0.45
        : -Math.cos(nx * Math.PI * 0.5) * drawH * this.state.curve + drawH * this.state.curve * 0.5;

      lctx.drawImage(src, sx, 0, sw, src.height, dx, -drawH / 2 + yCurve, dw, drawH);
    }
    lctx.restore();

    // Composite onto product
    ctx.drawImage(layer, 0, 0);

    // Product surface shading & fabric/ceramic lighting interaction
    const shade = document.createElement('canvas');
    shade.width = W; shade.height = H;
    const sctx = shade.getContext('2d');
    sctx.drawImage(layer, 0, 0);
    sctx.globalCompositeOperation = 'source-in';
    sctx.filter = 'grayscale(100%) contrast(150%) brightness(115%)';
    sctx.drawImage(this.tintedCache, 0, 0, W, H);
    sctx.filter = 'none';

    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = isEmbroidery ? 0.42 : 0.34;
    ctx.drawImage(shade, 0, 0);
    ctx.restore();

    // Specular highlight for glossy ceramic/metal drinkware OR subtle rayon thread sheen
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = isCylindrical ? 0.14 : (isEmbroidery ? 0.08 : 0.03);
    ctx.drawImage(layer, -1, -1);
    ctx.restore();
  }
}
