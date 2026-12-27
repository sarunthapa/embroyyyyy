// LandingApp — Little Lines Studio Engine Frontpage Orchestrator
// Coordinates: 3D Hero Hoodie + Purple Thread, Macro Embroidery Stitch Reveal,
// 3D Garment Studio Card (live 4-variant switcher), 50+ Merch Studio Cluster & Interactive Gallery,
// Quick Product Preview Modal, GSAP ScrollTrigger timelines, and responsive navigation.

import { createLittleLinesLogoCanvas } from './LogoEmbroideryArt.js';
import { Hero3DHoodie } from './Hero3DHoodie.js';
import { StitchMacroCanvas } from './StitchMacroCanvas.js';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Reusable raised-stitch brand logos (light lettering for dark fabrics, dark lettering for white/cream fabrics)
const lightLogoCanvas = createLittleLinesLogoCanvas({ size: 512, darkText: false, includeText: true, stitchTexture: true });
const darkLogoCanvas = createLittleLinesLogoCanvas({ size: 512, darkText: true, includeText: true, stitchTexture: true });

// ==================== 2D STUDIO PRODUCT COMPOSITOR (SURFACE-AWARE TINTING + EMBROIDERY SHADING) ====================
const imageCache = new Map();

function loadImgCached(rawUrl) {
  const url = /^https?:\/\//i.test(rawUrl)
    ? `/api/proxy-asset?url=${encodeURIComponent(rawUrl)}`
    : rawUrl;
  if (imageCache.has(url)) return imageCache.get(url);
  const p = new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
  imageCache.set(url, p);
  return p;
}

function hexToRgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

async function compositeProductToCanvas(canvas, product, tintHex = null) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  try {
    const img = await loadImgCached(product.image);
    const work = document.createElement('canvas');
    work.width = W; work.height = H;
    const wctx = work.getContext('2d', { willReadFrequently: true });

    // Preserve aspect ratio with slight studio breathing room when rendering inside cards
    const isTransparentCard = Boolean(product.transparentBg ?? product.cutout);
    const pad = isTransparentCard ? 0 : Math.round(W * 0.04);
    const availW = W - pad * 2;
    const availH = H - pad * 2;
    const scale = Math.min(availW / img.width, availH / img.height);
    const drawImgW = Math.round(img.width * scale);
    const drawImgH = Math.round(img.height * scale);
    const ox = Math.round((W - drawImgW) * 0.5);
    const oy = Math.round((H - drawImgH) * 0.5);
    wctx.drawImage(img, ox, oy, drawImgW, drawImgH);

    const imgData = wctx.getImageData(0, 0, W, H);
    const d = imgData.data;

    // Sample actual background color from top-left pixel inside drawn image
    const sampleIdx = (oy * W + ox) * 4;
    const bgR = d[sampleIdx], bgG = d[sampleIdx + 1], bgB = d[sampleIdx + 2];
    const bgLuma = 0.299 * bgR + 0.587 * bgG + 0.114 * bgB;

    // Smart edge-aware flood-fill background removal (both cluster cutouts AND unified dark gallery cards)
    const shouldCutout = product.removeBg !== false;
    if (shouldCutout) {
      const thresh = product.cutoutThresh || (bgLuma > 180 ? 26 : 48);
      const visited = new Uint8Array(W * H);
      const bgMask = new Uint8Array(W * H);
      const q = [];
      const enqueue = (idx) => {
        if (idx >= 0 && idx < W * H && !visited[idx]) {
          visited[idx] = 1;
          q.push(idx);
        }
      };

      // Seed all 4 border edges + any product-specific interior hole seeds (e.g. tote handles)
      for (let x = 0; x < W; x += 2) { enqueue(x); enqueue((H - 1) * W + x); }
      for (let y = 0; y < H; y += 2) { enqueue(y * W); enqueue(y * W + W - 1); }
      if (Array.isArray(product.holeSeeds)) {
        for (const [hx, hy] of product.holeSeeds) {
          const sx = Math.max(0, Math.min(W - 1, Math.round(ox + drawImgW * hx)));
          const sy = Math.max(0, Math.min(H - 1, Math.round(oy + drawImgH * hy)));
          enqueue(sy * W + sx);
        }
      }

      let head = 0;
      while (head < q.length) {
        const cur = q[head++];
        const p = cur * 4;
        const a = d[p + 3];
        const dist = a < 16 ? 0 : Math.hypot(d[p] - bgR, d[p + 1] - bgG, d[p + 2] - bgB);
        if (dist < thresh) {
          bgMask[cur] = 1;
          d[p + 3] = 0;
          const x = cur % W, y = (cur - x) / W;
          if (x > 0 && !visited[cur - 1]) { visited[cur - 1] = 1; q.push(cur - 1); }
          if (x < W - 1 && !visited[cur + 1]) { visited[cur + 1] = 1; q.push(cur + 1); }
          if (y > 0 && !visited[cur - W]) { visited[cur - W] = 1; q.push(cur - W); }
          if (y < H - 1 && !visited[cur + W]) { visited[cur + W] = 1; q.push(cur + W); }
        }
      }

      // Soft 1-px anti-aliased edge feathering to remove dark/light halo fringe
      for (let y = 1; y < H - 1; y++) {
        for (let x = 1; x < W - 1; x++) {
          const idx = y * W + x;
          if (bgMask[idx]) continue;
          const touchesBg = bgMask[idx - 1] || bgMask[idx + 1] || bgMask[idx - W] || bgMask[idx + W];
          if (touchesBg) {
            const p = idx * 4;
            const dist = Math.hypot(d[p] - bgR, d[p + 1] - bgG, d[p + 2] - bgB);
            const fade = Math.max(0.15, Math.min(1, (dist - thresh * 0.72) / (thresh * 0.65)));
            d[p + 3] = Math.round(d[p + 3] * fade);
          }
        }
      }
    }

    const activeTint = tintHex || product.tint;
    if (activeTint && activeTint !== 'original') {
      const [tr, tg, tb] = hexToRgb(activeTint);
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 20) continue;
        const r = d[i], g = d[i + 1], b = d[i + 2];
        const distBg = Math.hypot(r - bgR, g - bgG, b - bgB);
        const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        if (bgLuma < 80 && (distBg < 34 || luma < 0.22)) continue;
        const mask = bgLuma < 80 ? Math.min(1, (distBg - 34) / 38) * 0.93 : 0.90;
        const fold = Math.min(1.24, luma / 0.76);
        const lift = Math.pow(Math.max(0, luma - 0.62), 2) * 58;
        d[i] = Math.round(r * (1 - mask) + Math.min(255, tr * fold + lift) * mask);
        d[i + 1] = Math.round(g * (1 - mask) + Math.min(255, tg * fold + lift) * mask);
        d[i + 2] = Math.round(b * (1 - mask) + Math.min(255, tb * fold + lift) * mask);
      }
    }
    wctx.putImageData(imgData, 0, 0);

    if (!isTransparentCard) {
      // Uniform dark-violet studio product vignette + soft ground contact shadow
      const bg = ctx.createRadialGradient(W * 0.5, H * 0.42, W * 0.08, W * 0.5, H * 0.52, W * 0.68);
      bg.addColorStop(0, '#261f3f');
      bg.addColorStop(0.62, '#151126');
      bg.addColorStop(1, '#0d0a18');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const floor = ctx.createRadialGradient(W * 0.5, H * 0.88, W * 0.04, W * 0.5, H * 0.88, W * 0.38);
      floor.addColorStop(0, 'rgba(0, 0, 0, 0.56)');
      floor.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = floor;
      ctx.fillRect(0, H * 0.72, W, H * 0.28);
    }
    ctx.drawImage(work, 0, 0);

    // Composite curved/perspective-aware embroidered LL logo onto exact product region
    const isLightSurface = activeTint && activeTint !== 'original'
      ? ((hexToRgb(activeTint)[0] * 0.299 + hexToRgb(activeTint)[1] * 0.587 + hexToRgb(activeTint)[2] * 0.114) > 145)
      : Boolean(product.lightSurface);
    const logo = isLightSurface ? darkLogoCanvas : lightLogoCanvas;
    const lp = product.placement;
    const drawW = drawImgW * lp.w;
    const drawH = drawW;

    const layer = document.createElement('canvas');
    layer.width = W; layer.height = H;
    const lctx = layer.getContext('2d');
    lctx.save();
    lctx.translate(ox + drawImgW * lp.x, oy + drawImgH * lp.y);
    lctx.rotate(((lp.rot || 0) * Math.PI) / 180);
    lctx.shadowColor = isLightSurface ? 'rgba(15, 10, 28, 0.34)' : 'rgba(0, 0, 0, 0.55)';
    lctx.shadowBlur = 3.2;
    lctx.shadowOffsetX = 1.0;
    lctx.shadowOffsetY = 1.8;

    const slices = (lp.curve || 0) > 0.01 ? 20 : 1;
    for (let i = 0; i < slices; i++) {
      const t0 = i / slices;
      const t1 = (i + 1) / slices;
      const tm = (t0 + t1) * 0.5;
      const nx = (tm - 0.5) * 2;
      const sx = t0 * logo.width;
      const sw = (t1 - t0) * logo.width;
      const dx = (t0 - 0.5) * drawW;
      const dw = (t1 - t0) * drawW + 0.6;
      const yCurve = -Math.cos(nx * Math.PI * 0.5) * drawH * (lp.curve || 0) + drawH * (lp.curve || 0) * 0.5;
      lctx.drawImage(logo, sx, 0, sw, logo.height, dx, -drawH * 0.5 + yCurve, dw, drawH);
    }
    lctx.restore();

    ctx.drawImage(layer, 0, 0);

    // Natural cloth-fold shading interaction over logo
    const shade = document.createElement('canvas');
    shade.width = W; shade.height = H;
    const sctx = shade.getContext('2d');
    sctx.drawImage(layer, 0, 0);
    sctx.globalCompositeOperation = 'source-in';
    sctx.filter = 'grayscale(100%) contrast(135%) brightness(118%)';
    sctx.drawImage(work, 0, 0);
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = isLightSurface ? 0.28 : 0.32;
    ctx.drawImage(shade, 0, 0);
    ctx.restore();
  } catch {
    ctx.fillStyle = '#18132b';
    ctx.fillRect(0, 0, W, H);
  }
}

// ==================== MERCH GALLERY CATALOG (100% REAL DISTINCT VISUAL ASSETS) ====================
const GALLERY_PRODUCTS = [
  { id: 'classic-tshirt', name: 'Classic T-Shirt', category: 'Apparel', image: '/assets/merch/apparel/classic_tshirt_front.jpg', lightSurface: true, tint: '#f3f4f6', placement: { x: 0.50, y: 0.43, w: 0.28, curve: 0.03 }, colors: ['#f3f4f6', '#242636', '#1e293b', '#4c1d95'] },
  { id: 'backpack', name: 'Streetwear Backpack', category: 'Bags', image: '/assets/merch/bags/backpack_front.jpg', lightSurface: false, tint: '#232534', holeSeeds: [[0.50, 0.14]], placement: { x: 0.50, y: 0.40, w: 0.26, curve: 0.05 }, colors: ['#232534', '#312e81', '#1b4332', '#e5e0d8'] },
  { id: 'baseball-cap', name: 'Baseball Cap', category: 'Headwear', image: '/assets/merch/headwear/baseball_cap_front.jpg', lightSurface: false, tint: '#232534', placement: { x: 0.52, y: 0.44, w: 0.27, rot: -5, curve: 0.14 }, colors: ['#232534', '#1e3a5f', '#4c1d95', '#e5e0d8'] },
  { id: 'water-bottle', name: 'Insulated Bottle', category: 'Drinkware', image: 'https://cdn.jsdelivr.net/gh/themarkstudio/free-3d-mockup-templates@main/previews/water-bottle.webp', lightSurface: false, tint: '#1b1d28', cutoutThresh: 20, placement: { x: 0.50, y: 0.55, w: 0.21, curve: 0.18 }, colors: ['#1b1d28', 'original', '#581c87', '#f3f4f6'] },
  { id: 'canvas-tote-bag', name: 'Canvas Tote Bag', category: 'Bags', image: '/assets/merch/bags/tote_front.jpg', lightSurface: true, tint: 'original', holeSeeds: [[0.49, 0.28]], placement: { x: 0.50, y: 0.63, w: 0.34, curve: 0.03 }, colors: ['original', '#232534', '#3b0764', '#1b4332'] },
  { id: 'ceramic-mug', name: 'Ceramic Mug', category: 'Drinkware', image: 'https://cdn.jsdelivr.net/gh/themarkstudio/free-3d-mockup-templates@main/previews/mug.webp', lightSurface: true, tint: 'original', cutoutThresh: 18, placement: { x: 0.47, y: 0.53, w: 0.30, curve: 0.16 }, colors: ['original', '#232534', '#4c1d95'] },
  { id: 'hoodie', name: 'Heavyweight Hoodie', category: 'Apparel', image: '/assets/merch/apparel/hoodie_front.jpg', lightSurface: false, tint: '#252736', placement: { x: 0.58, y: 0.43, w: 0.19, curve: 0.04 }, colors: ['#252736', '#f3f4f6', '#3b0764', '#1b4332'] },
  { id: 'varsity-jacket', name: 'Varsity Jacket', category: 'Apparel', image: '/assets/merch/apparel/varsity_jacket_front.jpg', lightSurface: true, tint: 'original', placement: { x: 0.61, y: 0.39, w: 0.19, curve: 0.04 }, colors: ['original', '#252736', '#5c1a28'] },
  { id: 'beanie', name: 'Ribbed Beanie', category: 'Headwear', image: '/assets/merch/headwear/beanie_front.jpg', lightSurface: false, tint: '#35205e', placement: { x: 0.50, y: 0.69, w: 0.25, curve: 0.10 }, colors: ['#35205e', '#232534', '#e5e0d8'] },
  { id: 'polo-shirt', name: 'Pique Polo Shirt', category: 'Apparel', image: '/assets/merch/apparel/polo_front.jpg', lightSurface: true, tint: 'original', placement: { x: 0.59, y: 0.39, w: 0.18, curve: 0.03 }, colors: ['original', '#232534', '#1e3a5f', '#3b0764'] },
];

// ==================== BOOT ALL INTERACTIVE SECTIONS ====================
let hero3d = null;
let card3d = null;

function initHero3D() {
  const container = document.getElementById('hero3dContainer');
  const fallback = document.getElementById('hero3dFallback');
  const statusEl = document.getElementById('hero3dStatus');
  if (!container) return;

  hero3d = new Hero3DHoodie(container, {
    mode: 'hero',
    logoCanvas: lightLogoCanvas,
    defaultColor: '#13131b',
    onStatus: (msg) => { if (statusEl) statusEl.textContent = msg; },
    onError: () => {
      if (fallback) fallback.hidden = false;
      container.hidden = true;
    },
  });
  hero3d.loadGarment('hoodie', '#13131b');
}

function initMacroCanvases() {
  const heroMacroEl = document.getElementById('heroStitchMacro');
  const footerMacroEl = document.getElementById('footerStitchMacro');
  const heroMacro = heroMacroEl ? new StitchMacroCanvas(heroMacroEl, { includeText: true, zoom: 0.98, autoPlay: true }) : null;
  const footerMacro = footerMacroEl ? new StitchMacroCanvas(footerMacroEl, { includeText: false, zoom: 1.48, autoPlay: false }) : null;

  document.getElementById('replayMacroBtn')?.addEventListener('click', () => {
    heroMacro?.play(2000);
  });

  if (footerMacroEl && footerMacro) {
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        footerMacro.play(1900);
        io.disconnect();
      }
    }, { threshold: 0.25 });
    io.observe(footerMacroEl);
  }
  return { heroMacro, footerMacro };
}

function init3DGarmentStudioCard() {
  const container = document.getElementById('card3dContainer');
  const thumbBtns = [...document.querySelectorAll('#card3dVariants .ll-g3d-thumb')];
  if (!container) return;

  const variants = [
    { type: 'hoodie', color: '#13131b', img: '/assets/merch/apparel/hoodie_front.jpg', tint: '#1d1e2a', light: false },
    { type: 'tshirt', color: '#edeef2', img: '/assets/merch/apparel/classic_tshirt_front.jpg', tint: '#f3f4f6', light: true },
    { type: 'hoodie', color: '#162244', img: '/assets/merch/apparel/hoodie_front.jpg', tint: '#1b2b52', light: false },
    { type: 'hoodie', color: '#142e25', img: '/assets/merch/apparel/hoodie_front.jpg', tint: '#19392e', light: false },
  ];

  // Render crisp mini thumbnails
  thumbBtns.forEach((btn, idx) => {
    const v = variants[idx];
    const c = btn.querySelector('canvas');
    if (c && v) {
      compositeProductToCanvas(c, {
        image: v.img,
        tint: v.tint,
        lightSurface: v.light,
        cutout: true,
        placement: { x: 0.58, y: 0.43, w: 0.24, curve: 0.03 },
      });
    }
    btn.addEventListener('click', () => {
      thumbBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      if (card3d) {
        card3d.setLogoCanvas(v.light ? darkLogoCanvas : lightLogoCanvas);
        card3d.loadGarment(v.type, v.color);
      }
    });
  });

  // Lazy-load below-the-fold 3D card for optimal startup performance (Prompt 10)
  const io = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect();
    card3d = new Hero3DHoodie(container, {
      mode: 'card',
      logoCanvas: lightLogoCanvas,
      defaultColor: '#13131b',
    });
    card3d.loadGarment('hoodie', '#13131b');
  }, { rootMargin: '180px' });
  io.observe(container);
}

function initMerchClusterAndGallery() {
  // 1. Staged Merch Studio Cluster inside Right Card
  const clusterMap = {
    'classic-tshirt': { ...GALLERY_PRODUCTS[0], cutout: true },
    'canvas-tote-bag': { ...GALLERY_PRODUCTS[4], cutout: true },
    'baseball-cap': { ...GALLERY_PRODUCTS[2], cutout: true },
    'ceramic-mug': { ...GALLERY_PRODUCTS[5], cutout: true },
  };
  document.querySelectorAll('#merchCluster canvas[data-cluster-id]').forEach((c) => {
    const prod = clusterMap[c.dataset.clusterId];
    if (!prod) return;
    compositeProductToCanvas(c, prod);
    c.addEventListener('click', () => openProductModal(prod));
  });

  // 2. Scrollable Merch Gallery Bar
  const rail = document.getElementById('merchGalleryRail');
  if (!rail) return;
  rail.innerHTML = '';

  GALLERY_PRODUCTS.forEach((prod) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'll-merch-card';
    card.setAttribute('role', 'listitem');
    card.innerHTML = `<canvas width="212" height="212"></canvas><span class="ll-merch-card-name">${prod.name}</span>`;
    rail.appendChild(card);

    const c = card.querySelector('canvas');
    compositeProductToCanvas(c, { ...prod, cutout: false });
    card.addEventListener('click', () => openProductModal(prod));
  });

  document.getElementById('galPrevBtn')?.addEventListener('click', () => {
    rail.scrollBy({ left: -280, behavior: reducedMotion ? 'auto' : 'smooth' });
  });
  document.getElementById('galNextBtn')?.addEventListener('click', () => {
    rail.scrollBy({ left: 280, behavior: reducedMotion ? 'auto' : 'smooth' });
  });
}

// Quick Interactive Product Preview Modal (Prompt 7)
const modal = document.getElementById('productModal');
const modalCanvas = document.getElementById('modalPreviewCanvas');
const modalTitle = document.getElementById('modalTitle');
const modalCat = document.getElementById('modalCatBadge');
const modalColors = document.getElementById('modalColorRow');

function openProductModal(prod) {
  if (!modal || !modalCanvas) return;
  modalTitle.textContent = prod.name;
  modalCat.textContent = `${prod.category} · MERCH STUDIO`;
  modalColors.innerHTML = '';

  let selectedColor = prod.tint || 'original';
  const renderModal = () => compositeProductToCanvas(modalCanvas, { ...prod, cutout: false }, selectedColor);

  (prod.colors || ['original']).forEach((hex, idx) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = `ll-color-dot${idx === 0 ? ' active' : ''}`;
    dot.style.background = hex === 'original' ? 'linear-gradient(135deg,#e5e0d8,#a19c94)' : hex;
    dot.title = hex === 'original' ? 'Original Studio Color' : hex;
    dot.addEventListener('click', () => {
      modalColors.querySelectorAll('.ll-color-dot').forEach((d) => d.classList.remove('active'));
      dot.classList.add('active');
      selectedColor = hex;
      renderModal();
    });
    modalColors.appendChild(dot);
  });

  renderModal();
  modal.showModal();
}

document.getElementById('modalCloseBtn')?.addEventListener('click', () => modal?.close());
modal?.addEventListener('click', (e) => {
  const r = modal.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) modal.close();
});

// ==================== GSAP + SCROLLTRIGGER CINEMATIC CHOREOGRAPHY (Prompt 6 & 8) ====================
function initGsapAnimations({ heroMacro }) {
  if (reducedMotion || typeof window.gsap === 'undefined') return;
  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;
  if (ScrollTrigger) gsap.registerPlugin(ScrollTrigger);

  gsap.context(() => {
    // Scene 1: Staggered Hero entrance
    gsap.from('.hero-stagger', {
      y: 24,
      opacity: 0,
      duration: 0.85,
      stagger: 0.10,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
    });

    gsap.from('#heroMacroFloat', {
      y: 26,
      opacity: 0,
      duration: 0.95,
      delay: 0.35,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
    });

    if (!ScrollTrigger) return;

    // Scene 2: Smooth scroll-linked camera push & subtle yaw as user scrolls past hero
    if (hero3d) {
      const scrollProxy = { zoom: 0, yaw: 0 };
      gsap.to(scrollProxy, {
        zoom: 0.24,
        yaw: 0.18,
        ease: 'none',
        scrollTrigger: {
          trigger: '#hero',
          start: 'top top',
          end: 'bottom top',
          scrub: 0.85,
          onUpdate: () => {
            hero3d.scrollZoom = scrollProxy.zoom;
            hero3d.scrollYawOffset = scrollProxy.yaw;
          },
        },
      });
    }

    // Scene 3: Feature strip entrance
    gsap.from('.ll-strip-item', {
      y: 20,
      opacity: 0,
      duration: 0.65,
      stagger: 0.08,
      ease: 'power2.out',
      clearProps: 'transform,opacity',
      scrollTrigger: { trigger: '#features', start: 'top 86%', once: true },
    });

    // Scene 4: Two Studio feature cards
    gsap.from('.ll-studio-card', {
      y: 28,
      opacity: 0,
      duration: 0.78,
      stagger: 0.14,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
      scrollTrigger: { trigger: '#studios', start: 'top 84%', once: true },
    });

    // Scene 5: Merchandise gallery items stagger (snappy & aligned)
    gsap.from('.ll-merch-card', {
      y: 12,
      opacity: 0,
      duration: 0.42,
      stagger: 0.03,
      ease: 'power2.out',
      clearProps: 'transform,opacity',
      scrollTrigger: { trigger: '#merch-collection', start: 'top 90%', once: true },
    });

    // Scene 6: Final CTA + purple embroidery thread draw-in
    const threadPath = document.getElementById('footerThreadPath');
    if (threadPath) {
      const len = threadPath.getTotalLength();
      gsap.set(threadPath, { strokeDasharray: len, strokeDashoffset: len });
      gsap.to(threadPath, {
        strokeDashoffset: 0,
        duration: 1.5,
        ease: 'power2.out',
        scrollTrigger: { trigger: '#cta', start: 'top 85%', once: true },
      });
    }
  });
}

// ==================== NAVIGATION CONTROLS & THEME TOGGLE ====================
function initNavigation() {
  const mobileBtn = document.getElementById('mobileMenuBtn');
  const drawer = document.getElementById('mobileDrawer');
  mobileBtn?.addEventListener('click', () => {
    const open = drawer.classList.toggle('open');
    mobileBtn.setAttribute('aria-expanded', String(open));
  });
  drawer?.querySelectorAll('a').forEach((a) => {
    a.addEventListener('click', () => {
      drawer.classList.remove('open');
      mobileBtn?.setAttribute('aria-expanded', 'false');
    });
  });

  const dd = document.getElementById('mockupsDropdown');
  const ddBtn = dd?.querySelector('button');
  ddBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = dd.classList.toggle('open');
    ddBtn.setAttribute('aria-expanded', String(isOpen));
  });
  document.addEventListener('click', () => {
    dd?.classList.remove('open');
    ddBtn?.setAttribute('aria-expanded', 'false');
  });

  document.getElementById('themeToggleBtn')?.addEventListener('click', () => {
    document.body.classList.toggle('theme-ambient');
  });
}

// ==================== BOOT ====================
initNavigation();
initHero3D();
const macros = initMacroCanvases();
init3DGarmentStudioCard();
initMerchClusterAndGallery();

// Wait until deferred GSAP scripts finish loading before registering ScrollTrigger
window.addEventListener('load', () => initGsapAnimations(macros));

window.addEventListener('beforeunload', () => {
  hero3d?.dispose();
  card3d?.dispose();
});
