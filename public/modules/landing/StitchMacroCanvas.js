// StitchMacroCanvas — Progressive Close-Up Embroidery Stitch Reveal on Dark Charcoal Textile
// Used for the tilted "Real Embroidery Texture" card in the Hero and the dramatic Macro CTA Swatch.

import { createDarkTextileCanvas } from './LogoEmbroideryArt.js';

export class StitchMacroCanvas {
  constructor(canvas, { includeText = true, zoom = 1.0, autoPlay = true } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.includeText = includeText;
    this.zoom = zoom;
    this.w = canvas.width;
    this.h = canvas.height;
    this.progress = 1;
    this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.bgCanvas = createDarkTextileCanvas(this.w, this.h);
    this.stitches = this._buildStitchSteps();

    if (autoPlay && !this.reduced) {
      this.play();
    } else {
      this.render(1);
    }
  }

  _buildStitchSteps() {
    const steps = [];
    const s = (Math.min(this.w, this.h) / 360) * this.zoom;
    const cx = this.w * 0.5;
    const cy = this.includeText ? this.h * 0.40 : this.h * 0.52;

    const addSatinBar = (x0, y0, x1, y1, thickness, baseHex, hlHex, darkHex) => {
      const ax0 = cx + x0 * s, ay0 = cy + y0 * s;
      const ax1 = cx + x1 * s, ay1 = cy + y1 * s;
      const dx = ax1 - ax0, dy = ay1 - ay0;
      const len = Math.hypot(dx, dy);
      const ux = dx / len, uy = dy / len;
      const nx = -uy, ny = ux;
      const pitch = Math.max(2.2, 3.3 * s);
      const count = Math.max(10, Math.ceil(len / pitch));
      const half = thickness * s * 0.5;

      for (let i = 0; i <= count; i++) {
        const t = i / count;
        const px = ax0 + dx * t;
        const py = ay0 + dy * t;
        const cap = Math.sin(Math.min(1, Math.min(t * 7, (1 - t) * 7)) * Math.PI * 0.5);
        const w = half * (0.68 + 0.32 * cap);
        const jit = Math.sin(i * 11.3) * 0.5 * s;
        steps.push({
          x0: px - nx * w + ux * jit,
          y0: py - ny * w + uy * jit,
          x1: px + nx * w - ux * jit,
          y1: py + ny * w - uy * jit,
          lw: Math.max(1.6, pitch * 0.84),
          baseHex,
          hlHex,
          darkHex,
        });
      }
    };

    // Exact raised satin twin-L bars matching Little Lines brand monogram
    addSatinBar(-18, -78, -72, 34, 24, '#9333ea', '#d8b4fe', '#3b0764');
    addSatinBar(-72, 34, 14, 34, 22, '#9333ea', '#d8b4fe', '#3b0764');
    addSatinBar(14, -4, 80, -4, 20, '#a855f7', '#f3e8ff', '#4c1d95');
    addSatinBar(26, -58, -26, 56, 24, '#e9e4f8', '#ffffff', '#6d628a');
    addSatinBar(-26, 56, 76, 56, 22, '#a855f7', '#f3e8ff', '#4c1d95');

    return steps;
  }

  render(progress = 1) {
    this.progress = Math.max(0, Math.min(1, progress));
    const ctx = this.ctx;
    ctx.drawImage(this.bgCanvas, 0, 0);

    // Subtle fabric vignette & soft top-left studio glow
    const vig = ctx.createRadialGradient(this.w * 0.45, this.h * 0.35, this.w * 0.1, this.w * 0.5, this.h * 0.5, this.w * 0.72);
    vig.addColorStop(0, 'rgba(168, 85, 247, 0.12)');
    vig.addColorStop(1, 'rgba(0, 0, 0, 0.52)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, this.w, this.h);

    const logoProg = Math.min(1, this.progress / 0.82);
    const total = this.stitches.length;
    const drawCount = Math.floor(logoProg * total);

    ctx.lineCap = 'round';
    for (let i = 0; i < drawCount; i++) {
      const st = this.stitches[i];

      // Deep needle-hole fabric shadow under each stitch
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.58)';
      ctx.lineWidth = st.lw + 1.4;
      ctx.beginPath();
      ctx.moveTo(st.x0 + 1.4, st.y0 + 2.2);
      ctx.lineTo(st.x1 + 1.4, st.y1 + 2.2);
      ctx.stroke();

      // Glossy cylindrical satin thread gradient
      const g = ctx.createLinearGradient(st.x0, st.y0, st.x1, st.y1);
      g.addColorStop(0, st.darkHex);
      g.addColorStop(0.28, st.baseHex);
      g.addColorStop(0.54, st.hlHex);
      g.addColorStop(0.82, st.baseHex);
      g.addColorStop(1, st.darkHex);

      ctx.strokeStyle = g;
      ctx.lineWidth = st.lw;
      ctx.beginPath();
      ctx.moveTo(st.x0, st.y0);
      ctx.lineTo(st.x1, st.y1);
      ctx.stroke();
    }

    // Active sewing sparkle at leading stitch during animation
    if (logoProg > 0.02 && logoProg < 0.99 && drawCount < total) {
      const tip = this.stitches[drawCount];
      ctx.save();
      ctx.fillStyle = '#f3e8ff';
      ctx.shadowColor = '#c084fc';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc((tip.x0 + tip.x1) * 0.5, (tip.y0 + tip.y1) * 0.5, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Stitched brand lettering reveal below emblem
    if (this.includeText && this.progress > 0.72) {
      const textAlpha = Math.min(1, (this.progress - 0.72) / 0.25);
      ctx.save();
      ctx.globalAlpha = textAlpha;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = 2;
      ctx.fillStyle = '#f6f3ff';
      ctx.font = `800 ${Math.round(this.w * 0.105)}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillText('Little Lines', this.w * 0.5, this.h * 0.74);
      ctx.fillStyle = '#d8d0ee';
      ctx.font = `600 ${Math.round(this.w * 0.068)}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillText('Studio Engine', this.w * 0.5, this.h * 0.855);
      ctx.restore();
    }
  }

  play(durationMs = 2200) {
    cancelAnimationFrame(this._raf);
    if (this.reduced) {
      this.render(1);
      return;
    }
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 2.2);
      this.render(eased);
      if (t < 1) this._raf = requestAnimationFrame(step);
    };
    this._raf = requestAnimationFrame(step);
  }
}
