/* Try the Look. — Runway Custom Element + Styling Bag + Live Embroidery Engine */
(() => {
  'use strict';

  const ASSET_BASE = 'https://reel-ref-try-the-look.vercel.app/assets/';
  const SHOP_HOST = 'nike-makknzjs.myshopify.com';
  const BAG_KEY = 'runway-styling-bag-v3';
  const ACTIVE_EMB_KEY = 'zigzag_active_embroidery';

  // ==================== 6.3 INLINED CATALOG ====================
  const NATIVE_CATALOG = {
    source: 'https://nike-makknzjs.myshopify.com/pages/runway',
    looks: [
      { name: 'The City Edit', description: 'A charcoal knit and easy denim.', image: `${ASSET_BASE}original-look-1.webp`, products: ['tatum-5-orbit-copy', 'tshirt', 'sweatshirt'] },
      { name: 'Gallery Opening', description: 'A clean white tee and relaxed denim.', image: `${ASSET_BASE}original-look-5.webp`, products: ['tatum-5-orbit', 'hoodie-black', 'tshirt'] },
      { name: 'Gallery Opening', description: 'Olive knitwear. A grounded palette.', image: `${ASSET_BASE}original-look-4.webp`, products: ['sweatshirt-plus', 'tatum-5-orbit', 'tshirt'] },
      { name: 'Studio Day', description: 'Black, white and laid-back denim.', image: `${ASSET_BASE}original-look-6.webp`, products: ['hoodie-black', 'tatum-5-orbit-copy', 'tshirt'] },
      { name: 'Studio Day', description: 'Burgundy layers. A tailored perspective.', image: `${ASSET_BASE}original-look-3.webp`, products: ['sweatshirt', 'tatum-5-orbit', 'tshirt'] },
      { name: 'Studio Day', description: 'A grey crew and your favourite denim.', image: `${ASSET_BASE}original-look-2.webp`, products: ['hoodie', 'air-jordan-12-retro-copy', 'tshirt'] },
    ],
    items: [
      {
        id: 'tatum-5-orbit-copy',
        name: 'Air Jordan 12 Retro',
        type: 'From the original lookbook',
        price: 149,
        image: `${ASSET_BASE}source-tatum-5-orbit-copy.webp`,
        sizes: ['40', '41', '42', '43', '44', '45', '46'],
        variants: [
          { id: 57015167025457, a: true, o: ['40'] },
          { id: 57015167058225, a: true, o: ['41'] },
          { id: 57015167090993, a: true, o: ['42'] },
          { id: 57015167123761, a: true, o: ['43'] },
          { id: 57015167156529, a: true, o: ['44'] },
          { id: 57015167189297, a: true, o: ['45'] },
          { id: 57015167222065, a: true, o: ['46'] },
        ],
        url: 'https://nike-makknzjs.myshopify.com/products/tatum-5-orbit-copy',
      },
      {
        id: 'tshirt',
        name: 'Tshirt',
        type: 'From the original lookbook',
        price: 199,
        image: `${ASSET_BASE}source-tshirt.webp`,
        sizes: ['S', 'L', 'M', 'XL'],
        variants: [
          { id: 56835911582001, a: true, o: ['S'] },
          { id: 56835911614769, a: true, o: ['L'] },
          { id: 56835911647537, a: true, o: ['M'] },
          { id: 56835911680305, a: true, o: ['XL'] },
        ],
        url: 'https://nike-makknzjs.myshopify.com/products/tshirt',
      },
      {
        id: 'sweatshirt',
        name: 'Sweatshirt',
        type: 'From the original lookbook',
        price: 199,
        image: `${ASSET_BASE}source-sweatshirt.webp`,
        sizes: ['S', 'L', 'M', 'XL'],
        variants: [
          { id: 56835806396721, a: true, o: ['S'] },
          { id: 56835806429489, a: true, o: ['L'] },
          { id: 56835806462257, a: true, o: ['M'] },
          { id: 56835806495025, a: true, o: ['XL'] },
        ],
        url: 'https://nike-makknzjs.myshopify.com/products/sweatshirt',
      },
      {
        id: 'tatum-5-orbit',
        name: 'Tatum 5 Orbit',
        type: 'From the original lookbook',
        price: 149,
        image: `${ASSET_BASE}source-tatum-5-orbit.webp`,
        sizes: ['40', '41', '42', '43', '44', '45', '46'],
        variants: [
          { id: 57015166730545, a: true, o: ['40'] },
          { id: 57015166763313, a: true, o: ['41'] },
          { id: 57015166796081, a: true, o: ['42'] },
          { id: 57015166828849, a: true, o: ['43'] },
          { id: 57015166861617, a: true, o: ['44'] },
          { id: 57015166894385, a: true, o: ['45'] },
          { id: 57015166927153, a: true, o: ['46'] },
        ],
        url: 'https://nike-makknzjs.myshopify.com/products/tatum-5-orbit',
      },
      {
        id: 'hoodie-black',
        name: 'Hoodie Black',
        type: 'From the original lookbook',
        price: 199,
        image: `${ASSET_BASE}source-hoodie-black.webp`,
        sizes: ['S', 'L', 'M', 'XL'],
        variants: [
          { id: 56836251681073, a: true, o: ['S'] },
          { id: 56836251713841, a: true, o: ['L'] },
          { id: 56836251746609, a: true, o: ['M'] },
          { id: 56836251779377, a: true, o: ['XL'] },
        ],
        url: 'https://nike-makknzjs.myshopify.com/products/hoodie-black',
      },
      {
        id: 'sweatshirt-plus',
        name: 'Sweatshirt Plus',
        type: 'From the original lookbook',
        price: 199,
        image: `${ASSET_BASE}source-sweatshirt-plus.webp`,
        sizes: ['S', 'L', 'M', 'XL'],
        variants: [
          { id: 56836143743281, a: true, o: ['S'] },
          { id: 56836143776049, a: true, o: ['L'] },
          { id: 56836143808817, a: true, o: ['M'] },
          { id: 56836143841585, a: true, o: ['XL'] },
        ],
        url: 'https://nike-makknzjs.myshopify.com/products/sweatshirt-plus',
      },
      {
        id: 'hoodie',
        name: 'Hoodie',
        type: 'From the original lookbook',
        price: 199,
        image: `${ASSET_BASE}source-hoodie.webp`,
        sizes: ['S', 'L', 'M', 'XL'],
        variants: [
          { id: 56836002185521, a: true, o: ['S'] },
          { id: 56836002218289, a: true, o: ['L'] },
          { id: 56836002251057, a: true, o: ['M'] },
          { id: 56836002283825, a: true, o: ['XL'] },
        ],
        url: 'https://nike-makknzjs.myshopify.com/products/hoodie',
      },
      {
        id: 'air-jordan-12-retro-copy',
        name: 'Luka 5',
        type: 'From the original lookbook',
        price: 149,
        image: `${ASSET_BASE}source-air-jordan-12-retro-copy.webp`,
        sizes: ['40', '41', '42', '43', '44', '45', '46'],
        variants: [
          { id: 57015176364337, a: true, o: ['40'] },
          { id: 57015176397105, a: true, o: ['41'] },
          { id: 57015176429873, a: true, o: ['42'] },
          { id: 57015176462641, a: true, o: ['43'] },
          { id: 57015176495409, a: true, o: ['44'] },
          { id: 57015176528177, a: true, o: ['45'] },
          { id: 57015176560945, a: true, o: ['46'] },
        ],
        url: 'https://nike-makknzjs.myshopify.com/products/air-jordan-12-retro-copy',
      },
    ],
  };

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const mod = (n, m) => ((n % m) + m) % m;
  const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

  // ==================== 10.3 LOCAL STYLING BAG ====================
  const Bag = (() => {
    let variantMap = null;
    let toastTimer = null;

    function validateCatalog(cat) {
      if (!cat || !Array.isArray(cat.items)) {
        throw new Error('The product list could not load.');
      }
      const map = new Map();
      for (const item of cat.items) {
        if (!item || typeof item.id !== 'string' || typeof item.name !== 'string' || !Number.isFinite(item.price) || item.price < 0 || !Array.isArray(item.variants)) {
          throw new Error('The product list is unavailable.');
        }
        for (const v of item.variants) {
          if (!v || !Number.isSafeInteger(v.id) || typeof v.a !== 'boolean' || !Array.isArray(v.o) || !v.o.every((s) => typeof s === 'string')) {
            throw new Error('The product list is unavailable.');
          }
          map.set(v.id, { item, variant: v });
        }
      }
      return map;
    }

    function ensureCatalog() {
      if (!variantMap) {
        variantMap = validateCatalog(NATIVE_CATALOG);
      }
      return variantMap;
    }

    function loadEntries() {
      try {
        const raw = localStorage.getItem(BAG_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        const clean = [];
        for (const e of parsed) {
          if (clean.length >= 50) break;
          if (e && Number.isSafeInteger(e.id) && Number.isSafeInteger(e.quantity) && e.quantity >= 1 && e.quantity <= 20) {
            clean.push({ id: e.id, quantity: e.quantity });
          }
        }
        return clean;
      } catch {
        return [];
      }
    }

    function saveEntries(entries) {
      try {
        localStorage.setItem(BAG_KEY, JSON.stringify(entries.slice(0, 50)));
      } catch {}
    }

    function updateCounters(entries) {
      const total = entries.reduce((sum, e) => sum + e.quantity, 0);
      document.querySelectorAll('[data-cart-count]').forEach((el) => {
        el.textContent = String(total);
      });
    }

    function showToast(msg) {
      const el = document.getElementById('bag-status');
      if (!el) return;
      el.textContent = msg;
      el.classList.add('is-on');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        el.classList.remove('is-on');
      }, 2500);
    }

    function assertShopUrl(urlStr) {
      const u = new URL(urlStr);
      if (u.hostname !== SHOP_HOST) {
        throw new Error('Invalid product URL.');
      }
      return u.href;
    }

    function renderDialog() {
      const map = ensureCatalog();
      const entries = loadEntries();
      updateCounters(entries);

      const box = document.getElementById('bag-items');
      const totalEl = document.getElementById('bag-total');
      const exportBtn = document.getElementById('export-bag');
      if (!box || !totalEl || !exportBtn) return;

      box.innerHTML = '';
      let subtotal = 0;
      let count = 0;

      for (let idx = 0; idx < entries.length; idx++) {
        const entry = entries[idx];
        const hit = map.get(entry.id);
        if (!hit) continue;
        const { item, variant } = hit;
        const safeUrl = assertShopUrl(item.url);
        const linePrice = item.price * entry.quantity;
        subtotal += linePrice;
        count++;

        const row = document.createElement('div');
        row.className = 'bag-row';

        const img = document.createElement('img');
        img.src = item.image;
        img.alt = item.name;
        img.width = 60;
        img.height = 80;

        const details = document.createElement('div');
        const h3 = document.createElement('h3');
        h3.textContent = item.name;
        const p = document.createElement('p');
        p.textContent = `Size ${variant.o.join(' / ')} · Quantity ${entry.quantity} · ${usd.format(item.price)}`;
        const link = document.createElement('a');
        link.href = safeUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = 'View original piece ↗';
        details.append(h3, p, link);

        const rm = document.createElement('button');
        rm.type = 'button';
        rm.className = 'bag-remove';
        rm.setAttribute('aria-label', `Remove ${item.name}`);
        rm.textContent = '×';
        rm.addEventListener('click', () => {
          const cur = loadEntries();
          const pos = cur.findIndex((x) => x.id === entry.id);
          if (pos >= 0) cur.splice(pos, 1);
          saveEntries(cur);
          renderDialog();
        });

        row.append(img, details, rm);
        box.appendChild(row);
      }

      if (count === 0) {
        const empty = document.createElement('p');
        empty.className = 'bag-note';
        empty.textContent = 'Your styling bag is empty. Choose a size beside a piece to save it.';
        box.appendChild(empty);
        totalEl.textContent = '';
        exportBtn.disabled = true;
      } else {
        totalEl.textContent = `Reference subtotal ${usd.format(subtotal)}`;
        exportBtn.disabled = false;
      }
    }

    function add(items) {
      const map = ensureCatalog();
      if (!Array.isArray(items) || items.length === 0) {
        throw new Error('Please choose an available size.');
      }
      for (const req of items) {
        const id = Number(req.id);
        const hit = map.get(id);
        if (!hit || !hit.variant.a) {
          throw new Error('Please choose an available size.');
        }
      }
      const entries = loadEntries();
      for (const req of items) {
        const id = Number(req.id);
        const qty = Math.max(1, Number(req.quantity) || 1);
        const existing = entries.find((e) => e.id === id);
        if (existing) {
          existing.quantity = Math.min(20, existing.quantity + qty);
        } else if (entries.length < 50) {
          entries.push({ id, quantity: Math.min(20, qty) });
        }
      }
      saveEntries(entries);
      renderDialog();
      showToast(items.length === 1 ? 'Piece saved to your styling bag' : 'Look saved to your styling bag');
    }

    function exportShortlist() {
      const map = ensureCatalog();
      const entries = loadEntries();
      if (!entries.length) return;
      const parts = [
        'RUNWAY — STYLING SHORTLIST',
        'Reference prices; no order or payment has been placed.',
        '',
      ];
      for (const entry of entries) {
        const hit = map.get(entry.id);
        if (!hit) continue;
        parts.push(`${hit.item.name} · Size ${hit.variant.o.join(' / ')} · Quantity ${entry.quantity}\n${hit.item.url}`);
      }
      const text = parts.join('\n\n');
      const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'runway-outfit-shortlist.txt';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function init() {
      try {
        ensureCatalog();
        updateCounters(loadEntries());
      } catch {}

      const dialog = document.getElementById('bag-dialog');
      const openBtn = document.getElementById('open-bag');
      const closeBtn = document.getElementById('close-bag');
      const exportBtn = document.getElementById('export-bag');

      if (openBtn && dialog) {
        openBtn.addEventListener('click', () => {
          try { renderDialog(); } catch (err) { showToast(err.message); return; }
          dialog.showModal();
        });
      }
      if (closeBtn && dialog) {
        closeBtn.addEventListener('click', () => dialog.close());
      }
      if (dialog) {
        dialog.addEventListener('click', (e) => {
          const r = dialog.getBoundingClientRect();
          if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) {
            dialog.close();
          }
        });
      }
      if (exportBtn) {
        exportBtn.addEventListener('click', exportShortlist);
      }
    }

    return { init, add, renderDialog, showToast };
  })();

  // ==================== <runway-section> CUSTOM ELEMENT ====================
  class RunwaySection extends HTMLElement {
    connectedCallback() {
      if (this._init) return;
      this._init = true;

      this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.fineHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

      this.stage = this.querySelector('[data-rw-stage]');
      this.actorsEl = this.querySelector('[data-rw-actors]');
      this.heroes = [...this.querySelectorAll('[data-rw-hero]')];
      this.ticks = [...this.querySelectorAll('[data-rw-tick]')];
      this.panels = [...this.querySelectorAll('[data-rw-panel]')];
      this.panelEl = this.querySelector('.rw__panel');
      this.piecesEl = this.querySelector('[data-rw-pieces]');
      this.liveEl = this.querySelector('[data-rw-live]');
      this.autoBtn = this.querySelector('[data-rw-auto]');
      this.cursorEl = this.querySelector('[data-rw-cursor]');
      this.lbEl = this.querySelector('[data-rw-lb]');
      this.lbStage = this.querySelector('[data-rw-lb-stage]');
      this.lbKicker = this.querySelector('[data-rw-lb-kicker]');
      this.lbName = this.querySelector('[data-rw-lb-name]');
      this.lbClose = this.querySelector('[data-rw-zoom-close]');

      this.n = this.heroes.length; // 6
      const repeats = Math.ceil(8 / this.n); // 2 -> N = 12
      this.N = this.n * repeats;

      const origModels = [...this.actorsEl.querySelectorAll('[data-rw-model]')];
      for (let r = 1; r < repeats; r++) {
        for (const orig of origModels) {
          const clone = orig.cloneNode(true);
          clone.setAttribute('data-rw-clone', '');
          const img = clone.querySelector('img[data-model-image]');
          if (img) img.setAttribute('loading', 'lazy');
          this.actorsEl.appendChild(clone);
        }
      }

      this.bodies = [...this.actorsEl.querySelectorAll('[data-rw-model]')].map((el, a) => ({
        a,
        look: Number(el.dataset.index) || (a % this.n),
        el,
        hit: el.querySelector('.rw__hit'),
        w: 220,
        lastBlur: '',
        // classic mode state
        x: a,
        g: a,
        v: 0,
        goal: a,
        from: a,
        trip: false,
      }));

      // State
      this.K = 95;
      this.C = 2 * Math.sqrt(this.K);
      this.lag = 0.04;
      this.speed = Math.max(1000, Number(this.dataset.speed) || 5000);
      this.index = 0;
      this.target = 0;
      this.cur = this.reduced ? 0 : -1.15;
      this.vel = 0;
      this.still = false;
      this.visible = true;
      this.playing = false;
      this.engaged = false;
      this.panelHover = false;
      this.zoomed = false;
      this.dragging = false;
      this.dragSuppressUntil = 0;
      this.embDragMode = false;
      this.mobile = false;
      this.mode = 'ring';
      this.W = 800;
      this.H = 600;
      this.unit = 240;
      this.fs = 1.08;
      this.latchedVh = window.innerHeight;
      this.latchedW = window.innerWidth;
      this.rafId = 0;
      this.lastTs = 0;
      this.autoTimer = 0;
      this.lbTimer = 0;
      this.wheelAcc = 0;
      this.wheelLockUntil = 0;
      this.activeSheet = null;
      this.sheetHost = null;

      // Setup model image decode + feet probe
      this.setupModelDecode();
      this.probeFeet();

      // Setup variant pickers initial state
      this.initPickers();

      // Custom cursor (desktop hover fine only)
      if (this.fineHover && this.cursorEl) {
        this.classList.add('rw--cursor');
        this.initCursor();
      } else if (this.cursorEl) {
        this.cursorEl.remove();
        this.cursorEl = null;
      }

      // Intro reveal
      this.classList.add('rw--js');
      if (this.reduced) {
        this.classList.add('is-revealed');
      } else {
        this._revealIO = new IntersectionObserver((entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            this._revealIO.disconnect();
            requestAnimationFrame(() => {
              requestAnimationFrame(() => {
                this.classList.add('is-revealed');
              });
            });
          }
        }, { threshold: 0, rootMargin: '0px 0px -22% 0px' });
        this._revealIO.observe(this);
      }

      // Visibility observer for rAF loop
      this._visIO = new IntersectionObserver((entries) => {
        this.visible = entries.some((e) => e.isIntersecting);
        if (this.visible) this.kick();
      }, { threshold: 0 });
      this._visIO.observe(this);

      // Resize observer + debounced window resize
      this._ro = new ResizeObserver(() => this.measure());
      if (this.stage) this._ro.observe(this.stage);

      this._resizeTimer = 0;
      this._onWinResize = () => {
        clearTimeout(this._resizeTimer);
        this._resizeTimer = setTimeout(() => this.measure(), 120);
      };
      window.addEventListener('resize', this._onWinResize, { passive: true });

      this._onVisChange = () => {
        if (!document.hidden && this.visible) this.kick();
      };
      document.addEventListener('visibilitychange', this._onVisChange);

      // Events
      this.bindEvents();

      // Initial layout & index
      this.measure();
      if (!this.reduced) {
        // Initialize classic bodies slightly further back for walk-in
        for (const s of this.bodies) {
          s.x = s.a + 1.15;
          s.g = s.a;
        }
      }
      this.setIndex(0, true);
      this.kick();

      // Autoplay start
      const isShopifyEditor = Boolean(window.Shopify && window.Shopify.designMode);
      if (this.dataset.autoplay === 'true' && !this.reduced && !isShopifyEditor) {
        this.play(true);
      }

      // Notify embroidery studio
      this.dispatchEvent(new CustomEvent('runway:ready', { bubbles: true }));
    }

    disconnectedCallback() {
      cancelAnimationFrame(this.rafId);
      cancelAnimationFrame(this._curRaf);
      clearTimeout(this.autoTimer);
      clearTimeout(this.lbTimer);
      clearTimeout(this._resizeTimer);
      if (this._revealIO) this._revealIO.disconnect();
      if (this._visIO) this._visIO.disconnect();
      if (this._ro) this._ro.disconnect();
      window.removeEventListener('resize', this._onWinResize);
      document.removeEventListener('visibilitychange', this._onVisChange);
      document.removeEventListener('keydown', this._onDocKeyDown);
      this.closeSheet(false);
      if (this.sheetHost) {
        this.sheetHost.remove();
        this.sheetHost = null;
      }
    }

    setupModelDecode() {
      const imgs = this.querySelectorAll('img[data-model-image]');
      imgs.forEach((img) => {
        const mark = () => img.classList.add('is-decoded');
        if (img.complete && img.naturalWidth > 0) {
          mark();
        } else if (typeof img.decode === 'function') {
          img.decode().then(mark).catch(() => {
            if (img.naturalWidth > 0) mark();
            else img.addEventListener('load', mark, { once: true });
          });
        } else {
          img.addEventListener('load', mark, { once: true });
        }
      });
    }

    probeFeet() {
      this.heroes.forEach((hero, lookIdx) => {
        const src = hero.dataset.probe;
        if (!src) return;
        try {
          const probe = new Image();
          probe.crossOrigin = 'anonymous';
          probe.onload = () => {
            try {
              const cw = 48;
              const ch = Math.max(1, Math.round(cw * (probe.naturalHeight / Math.max(1, probe.naturalWidth))));
              const c = document.createElement('canvas');
              c.width = cw;
              c.height = ch;
              const ctx = c.getContext('2d', { willReadFrequently: true });
              ctx.drawImage(probe, 0, 0, cw, ch);
              const data = ctx.getImageData(0, 0, cw, ch).data;
              let lastRow = ch - 1;
              outer: for (let y = ch - 1; y >= 0; y--) {
                for (let x = 0; x < cw; x++) {
                  if (data[(y * cw + x) * 4 + 3] > 40) {
                    lastRow = y;
                    break outer;
                  }
                }
              }
              const foot = clamp((ch - 1 - lastRow) / ch, 0, 0.4);
              const val = foot.toFixed(4);
              hero.style.setProperty('--rw-foot', val);
              this.bodies.forEach((b) => {
                if (b.look === lookIdx) b.el.style.setProperty('--rw-foot', val);
              });
            } catch {}
          };
          probe.src = src;
        } catch {}
      });
    }

    measure() {
      const iw = window.innerWidth;
      const ih = window.innerHeight;
      const wasMobile = this.mobile;
      this.mobile = iw <= 749;
      this.mode = this.mobile ? (this.dataset.mstyle || 'classic') : (this.dataset.style || 'ring');

      if (!this.mobile && wasMobile) {
        this.closeSheet(false);
      }

      // Compute frame height
      let frameH;
      if (!this.mobile) {
        let headerH = 0;
        const headers = document.querySelectorAll('.shopify-section-group-header-group, #shopify-section-header, #shopify-section-announcement-bar');
        headers.forEach((h) => {
          if (!h.contains(this) && h.offsetHeight > 0) headerH += h.offsetHeight;
        });
        frameH = Math.max(380, ih - headerH);
      } else {
        if (iw !== this.latchedW || Math.abs(ih - this.latchedVh) >= 160) {
          this.latchedW = iw;
          this.latchedVh = ih;
        }
        const pct = clamp(Number(this.dataset.mheightVh) || 109, 50, 120);
        frameH = Math.round((this.latchedVh * pct) / 100);
      }
      this.style.setProperty('--rw-frame-h', `${frameH}px`);

      const rect = this.stage.getBoundingClientRect();
      this.W = Math.max(100, rect.width);
      this.H = Math.max(200, rect.height);

      this.fs = this.mode === 'ring' ? 1.08 : 1;
      this.style.setProperty('--rw-fs', String(this.fs));

      let modelH;
      let hx;
      let hy;
      if (this.mode === 'ring') {
        modelH = Math.max(200, Math.round((this.H - 34 - 18) / 1.08));
        hx = 0.5 * this.W;
        hy = 34;
        this.unit = Math.max(this.mobile ? 90 : 120, 0.3 * this.W);
      } else {
        modelH = Math.max(200, Math.round(this.H - (this.mobile ? 24 : 36) - 18));
        hx = (this.mobile ? 0.3 : 0.4) * this.W;
        hy = this.mobile ? 22 : 36;
        this.unit = Math.max(90, this.W * (this.mobile ? 0.32 : 0.125) * 1.6);
      }

      this.stage.style.setProperty('--rw-model-h', `${modelH}px`);
      this.stage.style.setProperty('--rw-hx', `${hx.toFixed(1)}px`);
      this.stage.style.setProperty('--rw-hy', `${hy}px`);
      this.style.setProperty('--rw-ax', `${((hx / this.W) * 100).toFixed(2)}%`);

      for (const s of this.bodies) {
        s.w = s.el.offsetWidth || Math.round(modelH * 0.5625);
      }

      if (this.mode !== (wasMobile ? (this.dataset.mstyle || 'classic') : (this.dataset.style || 'ring'))) {
        // Snap classic goals cleanly on breakpoint transition
        for (const s of this.bodies) {
          const goal = mod(s.a - Math.round(this.target), this.N);
          s.x = goal;
          s.g = goal;
          s.goal = goal;
          s.v = 0;
          s.trip = false;
        }
      }

      if (this.zoomed) this.sizeLightboxModel();
      this.renderAll();
      this.kick();
    }

    setStill(val) {
      if (this.still === val) return;
      this.still = val;
      this.classList.toggle('rw--still', val);
    }

    put(s, x, bottom, scale, opacity, blur, z) {
      const half = (s.w * scale) / 2;
      let op = opacity;
      if (x + half < -4 || x - half > this.W + 4) op = 0;
      const el = s.el;
      el.style.transform = `translate3d(${x.toFixed(2)}px, ${(-bottom).toFixed(2)}px, 0) translateX(-50%) scale(${scale.toFixed(4)})`;
      el.style.opacity = op.toFixed(3);
      el.style.zIndex = String(z);
      el.style.visibility = op < 0.01 ? 'hidden' : 'visible';
      el.style.pointerEvents = op < 0.5 ? 'none' : 'auto';

      const useBlur = this.dataset.blur === 'true';
      const bVal = useBlur && blur > 0.05 ? `blur(${(Math.round(blur * 10) / 10).toFixed(1)}px)` : '';
      if (s.lastBlur !== bVal) {
        s.lastBlur = bVal;
        el.style.filter = bVal;
      }
    }

    renderAll() {
      if (this.mode === 'ring') {
        this.renderRing();
      } else {
        this.renderClassic();
      }
    }

    renderRing() {
      const W = this.W;
      const H = this.H;
      const cx = 0.5 * W;
      const R = (this.mobile ? 0.72 : 0.62) * W;
      const P = (this.mobile ? 1.9 : 1.65) * W;
      const floor = H - 34;
      const horizon = 0.36 * H;
      const step = (2 * Math.PI) / this.N;

      for (const s of this.bodies) {
        let phi = mod((s.a - this.cur) * step, 2 * Math.PI);
        if (phi > Math.PI) phi -= 2 * Math.PI;
        const cosP = Math.cos(phi);
        const sinP = Math.sin(phi);
        const zDepth = R * (1 - cosP);
        const persp = P / (P + zDepth);
        const sl = Math.abs(phi) / step;
        const scale = persp * (1 + (this.fs - 1) * clamp(1 - sl, 0, 1));
        const x = cx + R * sinP * persp;
        const feet = horizon + (floor - horizon) * persp;
        const bottom = H - feet;
        const blur = sl <= 1 ? 1.8 * sl : Math.min(1.8 + (sl - 1) * 2, 6.5);
        let opacity = clamp((cosP + 0.55) / 0.3, 0, 1);
        if (this.still && sl < 0.02) opacity = 0;
        const z = Math.round(scale * 1000);
        this.put(s, x, bottom, scale, opacity, blur, z);
      }
    }

    renderClassic() {
      const W = this.W;
      const ax = this.mobile ? 0.3 : 0.4;
      const ay = this.mobile ? 22 : 36;
      const sx = this.mobile ? 0.32 : 0.125;
      const sy = this.mobile ? 22 : 58;
      const sr = 0.76;
      const ex = this.mobile ? 0.55 : 0.38;
      const d = this.mobile ? 4 : 5;

      for (const s of this.bodies) {
        let k = s.x;
        let e = -1;
        if (s.trip) {
          const span = Math.max(0.0001, Math.abs(s.goal - s.from));
          const u = clamp(Math.abs(s.x - s.from) / span, 0, 1);
          if (s.goal > s.from) {
            // Trip forward
            if (u < 0.5) e = 2 * u * 1.4;
            else k = s.goal + 2 * (1 - u);
          } else {
            // Trip backward
            if (u < 0.5) k = s.from + 2 * u;
            else e = 2 * (1 - u) * 1.4;
          }
        } else if (k < 0) {
          e = Math.min(-k, 1.4);
        }

        if (e >= 0) {
          const x = W * (ax - ex * e);
          const bottom = ay - 22 * e;
          const scale = 1 + 0.14 * e;
          const opacity = Math.max(0, 1 - 1.05 * e);
          const blur = 4 * Math.min(e, 1);
          this.put(s, x, bottom, scale, opacity, blur, 1100);
        } else {
          const x = W * (ax + sx * k);
          const bottom = ay + sy * k;
          const scale = Math.pow(sr, k);
          let opacity = k <= d - 1 ? 1 - 0.13 * k : Math.max(0, 0.61 * (d - k));
          if (this.still && Math.abs(k) < 0.02) opacity = 0;
          const blur = Math.min(0.9 * k, 3.2);
          const z = 1000 - Math.round(10 * k);
          this.put(s, x, bottom, scale, opacity, blur, z);
        }
      }
    }

    kick() {
      if (this.rafId || !this.visible || document.hidden) return;
      this.lastTs = 0;
      this.rafId = requestAnimationFrame((ts) => this.tick(ts));
    }

    tick(ts) {
      this.rafId = 0;
      if (!this.visible || document.hidden) return;

      const dt = this.lastTs ? Math.min(0.034, (ts - this.lastTs) / 1000) : 1 / 60;
      this.lastTs = ts;
      let settled = true;

      if (this.mode === 'ring') {
        if (this.reduced) {
          this.cur = this.target;
          this.vel = 0;
        } else {
          const h = dt / 3;
          for (let step = 0; step < 3; step++) {
            const acc = -this.K * (this.cur - this.target) - this.C * this.vel;
            this.vel += acc * h;
            this.cur += this.vel * h;
          }
          if (!this.dragging && Math.abs(this.cur - this.target) <= 0.0005 && Math.abs(this.vel) <= 0.0005) {
            this.cur = this.target;
            this.vel = 0;
          } else {
            settled = false;
          }
        }
      } else {
        // Classic per-body springs
        const h = dt / 3;
        for (const s of this.bodies) {
          const newGoal = mod(s.a - this.target, this.N);
          if (!this.reduced && Math.abs(newGoal - s.goal) > this.N / 2) {
            s.trip = true;
            s.from = s.x;
          }
          s.goal = newGoal;

          if (this.reduced) {
            s.x = s.goal;
            s.g = s.goal;
            s.v = 0;
            s.trip = false;
          } else {
            const tau = this.dragging ? 0.016 : (s.trip ? 0.1 : 0.03 + this.lag * Math.min(s.goal, 4));
            s.g += (s.goal - s.g) * (1 - Math.exp(-dt / tau));
            for (let step = 0; step < 3; step++) {
              const acc = -this.K * (s.x - s.g) - this.C * s.v;
              s.v += acc * h;
              s.x += s.v * h;
            }
            if (s.trip && Math.abs(s.x - s.goal) < 0.02) {
              s.trip = false;
            }
            if (!this.dragging && !s.trip && Math.abs(s.x - s.goal) <= 0.0006 && Math.abs(s.v) <= 0.0006) {
              s.x = s.goal;
              s.g = s.goal;
              s.v = 0;
            } else {
              settled = false;
            }
          }
        }
      }

      if (settled && !this.dragging) {
        this.setStill(true);
        this.renderAll();
      } else {
        this.setStill(false);
        this.renderAll();
        this.rafId = requestAnimationFrame((t) => this.tick(t));
      }
    }

    getBodyRank(s) {
      if (this.mode === 'ring') {
        let r = mod(s.a - Math.round(this.target), this.N);
        if (r > this.N / 2) r -= this.N;
        return r;
      }
      return mod(s.a - Math.round(this.target), this.N);
    }

    setIndex(rawIdx, silent = false) {
      const i = mod(rawIdx, this.n);
      const prev = this.index;
      const changed = i !== prev;
      this.index = i;

      // Update queue body accessibility
      for (const s of this.bodies) {
        const k = this.getBodyRank(s);
        const reachable = this.mode === 'ring' ? (k !== 0 && Math.abs(k) <= 2) : (k !== 0 && k <= 3);
        if (reachable) {
          s.el.removeAttribute('aria-hidden');
          if (s.hit) {
            s.hit.tabIndex = 0;
            s.hit.setAttribute('aria-hidden', 'false');
          }
        } else {
          s.el.setAttribute('aria-hidden', 'true');
          if (s.hit) {
            s.hit.tabIndex = -1;
            s.hit.setAttribute('aria-hidden', 'true');
          }
        }
      }

      this.style.setProperty('--rw-progress', ((i + 1) / this.n).toFixed(3));

      if (!silent && changed) {
        if (this.zoomed) this.closePopup();
        if (this.mobile) this.closeSheet(false);

        // Heroes
        this.heroes.forEach((h, idx) => {
          const isNew = idx === i;
          const isOld = idx === prev;
          h.classList.toggle('is-on', isNew);
          h.classList.toggle('was', isOld);
          h.setAttribute('aria-hidden', isNew ? 'false' : 'true');
          const zm = h.querySelector('[data-rw-zoom]');
          if (zm) zm.tabIndex = isNew ? 0 : -1;
        });

        // Light sweep
        if (!this.reduced && this.stage) {
          this.stage.classList.remove('is-sweep');
          void this.stage.offsetWidth;
          this.stage.classList.add('is-sweep');
        }

        // Live region
        if (this.liveEl && this.heroes[i]) {
          this.liveEl.textContent = this.heroes[i].dataset.label || '';
        }

        // Ticks
        this.ticks.forEach((tk, idx) => {
          tk.setAttribute('aria-current', idx === i ? 'true' : 'false');
          tk.classList.toggle('is-past', idx < i);
        });

        // Panels
        this.panels.forEach((p, idx) => {
          p.hidden = idx !== i;
          p.classList.remove('is-in');
        });
        const activePanel = this.panels[i];
        if (activePanel) {
          void activePanel.offsetWidth;
          activePanel.classList.add('is-in');
          const tpl = activePanel.querySelector('[data-rw-pieces-text]');
          if (tpl && this.piecesEl) {
            this.piecesEl.textContent = tpl.textContent.trim();
            this.piecesEl.classList.remove('is-swap');
            void this.piecesEl.offsetWidth;
            this.piecesEl.classList.add('is-swap');
          }
        }

        this.clearHot();
        this.restartAutoplay();
        this.dispatchEvent(new CustomEvent('runway:change', { detail: { index: i }, bubbles: true }));
      } else if (silent) {
        this.ticks.forEach((tk, idx) => {
          tk.setAttribute('aria-current', idx === i ? 'true' : 'false');
          tk.classList.toggle('is-past', idx < i);
        });
        const tpl = this.panels[i]?.querySelector('[data-rw-pieces-text]');
        if (tpl && this.piecesEl) this.piecesEl.textContent = tpl.textContent.trim();
      }

      this.kick();
    }

    moveTo(T) {
      this.target = T;
      this.setStill(false);
      this.setIndex(mod(Math.round(T), this.n));
    }

    next() {
      this.moveTo(Math.round(this.target) + 1);
    }

    prev() {
      this.moveTo(Math.round(this.target) - 1);
    }

    go(i) {
      let d = mod(i - this.index, this.n);
      if (d > this.n / 2) d -= this.n;
      this.moveTo(Math.round(this.target) + d);
    }

    // ==================== 8.5 AUTOPLAY ====================
    play(on) {
      this.playing = Boolean(on);
      this.classList.toggle('is-playing', this.playing);
      if (this.autoBtn) {
        this.autoBtn.classList.toggle('is-playing', this.playing);
        this.autoBtn.setAttribute('aria-pressed', String(this.playing));
      }
      if (this.playing) {
        this.restartAutoplay();
      } else {
        clearTimeout(this.autoTimer);
        this.ticks.forEach((t) => t.classList.remove('is-run'));
      }
    }

    restartAutoplay() {
      clearTimeout(this.autoTimer);
      this.ticks.forEach((t) => t.classList.remove('is-run'));
      if (!this.playing) return;
      const curTick = this.ticks[this.index];
      if (curTick) {
        void curTick.offsetWidth;
        curTick.classList.add('is-run');
      }
      this.autoTimer = setTimeout(() => {
        if (this.playing && this.visible && !this.dragging && !document.hidden && !this.panelHover && !this.zoomed && !this.engaged) {
          this.next();
        } else {
          this.restartAutoplay();
        }
      }, this.speed);
    }

    engage() {
      if (this.engaged) return;
      this.engaged = true;
      this.play(false);
    }

    // ==================== 9.3 CUSTOM CURSOR ====================
    initCursor() {
      let tx = 0, ty = 0, cx = 0, cy = 0, on = false;
      const lerp = this.reduced ? 1 : 0.18;

      const loop = () => {
        this._curRaf = 0;
        const dx = tx - cx;
        const dy = ty - cy;
        if (Math.hypot(dx, dy) < 0.2) {
          cx = tx;
          cy = ty;
        } else {
          cx += dx * lerp;
          cy += dy * lerp;
          this._curRaf = requestAnimationFrame(loop);
        }
        if (this.cursorEl) {
          this.cursorEl.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
        }
      };

      this.stage.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse' || !this.cursorEl) return;
        const r = this.stage.getBoundingClientRect();
        tx = e.clientX - r.left;
        ty = e.clientY - r.top;
        if (!on) {
          on = true;
          cx = tx;
          cy = ty;
          this.cursorEl.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
          this.cursorEl.classList.add('is-on');
        } else if (!this._curRaf) {
          this._curRaf = requestAnimationFrame(loop);
        }
        const overZoom = !this.dragging && Boolean(e.target.closest('[data-rw-zoom]'));
        const overLink = !this.dragging && Boolean(e.target.closest('.rw__pin, .rw__hit'));
        this.cursorEl.classList.toggle('is-view', overZoom);
        this.cursorEl.classList.toggle('is-link', overLink && !overZoom);
      });

      this.stage.addEventListener('pointerleave', () => {
        on = false;
        if (this.cursorEl) {
          this.cursorEl.classList.remove('is-on', 'is-link', 'is-view');
        }
      });
    }

    // ==================== 9.4 HOT LINKING ====================
    clearHot() {
      this.querySelectorAll('.is-hot').forEach((el) => el.classList.remove('is-hot'));
    }

    hot(n, scroll = false) {
      this.clearHot();
      const pinRoot = this.zoomed ? this.lbStage : this.heroes[this.index];
      const pin = pinRoot?.querySelector(`[data-rw-pin="${n}"]`);
      const panel = this.panels[this.index];
      const card = panel?.querySelector(`[data-rw-card="${n}"]`);
      if (pin) pin.classList.add('is-hot');
      if (card) {
        card.classList.add('is-hot');
        if (scroll) this.revealCard(card);
      }
    }

    revealCard(card) {
      const list = card.closest('.rw__items');
      const behavior = this.reduced ? 'auto' : 'smooth';
      if (list) {
        if (list.scrollWidth > list.clientWidth + 4) {
          const lr = list.getBoundingClientRect();
          const cr = card.getBoundingClientRect();
          list.scrollTo({ left: list.scrollLeft + (cr.left - lr.left) - 20, behavior });
          return;
        }
        if (list.scrollHeight > list.clientHeight + 4) {
          list.scrollTo({ top: card.offsetTop - list.offsetTop - 12, behavior });
          return;
        }
      }
      const cr = card.getBoundingClientRect();
      if (cr.top < 0 || cr.bottom > window.innerHeight - 140) {
        window.scrollBy({ top: cr.top - 0.3 * window.innerHeight, behavior });
      }
    }

    // ==================== 10.1–10.4 PICKERS, SHEET, BUNDLE ====================
    initPickers() {
      this.querySelectorAll('[data-rw-card]').forEach((card) => {
        const picker = card.querySelector('[data-rw-picker]');
        if (!picker) return;
        this.syncPicker(card, picker, false);
      });
    }

    getVariants(picker) {
      if (picker._variants) return picker._variants;
      const sc = picker.querySelector('[data-rw-variants]');
      try {
        picker._variants = sc ? JSON.parse(sc.textContent) : [];
      } catch {
        picker._variants = [];
      }
      return picker._variants;
    }

    syncPicker(card, picker, markTouched) {
      const variants = this.getVariants(picker);
      const checked = [...picker.querySelectorAll('input[data-rw-option]:checked')];
      const selectedOpts = [];
      checked.forEach((inp) => {
        selectedOpts[Number(inp.dataset.rwOption)] = inp.value;
      });

      const match = variants.find((v) => v.o.every((val, idx) => val === selectedOpts[idx]));
      const confirm = picker.querySelector('[data-rw-confirm]');
      const label = picker.querySelector('[data-rw-confirm-label]');

      // Update availability pills
      picker.querySelectorAll('input[data-rw-option]').forEach((inp) => {
        const optIdx = Number(inp.dataset.rwOption);
        const testOpts = [...selectedOpts];
        testOpts[optIdx] = inp.value;
        const avail = variants.some((v) => v.a && v.o.every((val, idx) => testOpts[idx] == null || val === testOpts[idx]));
        const pill = inp.closest('.rw__pill');
        if (pill) pill.classList.toggle('is-unavailable', !avail);
      });

      if (match && match.a) {
        card.dataset.selected = String(match.id);
        if (confirm) confirm.disabled = false;
        if (label) label.textContent = label.dataset.add || 'Add to bag';
      } else {
        delete card.dataset.selected;
        if (confirm) confirm.disabled = true;
        if (label) label.textContent = this.dataset.msgSoldout || 'Sold out';
      }
      if (markTouched) {
        card.dataset.touched = '1';
      }
    }

    ensureSheetHost() {
      if (this.sheetHost) return this.sheetHost;
      const host = document.createElement('div');
      host.className = 'rw-sheet-host';
      const scrim = document.createElement('button');
      scrim.type = 'button';
      scrim.className = 'rw__pick-scrim';
      scrim.setAttribute('data-rw-pick-close', '');
      scrim.tabIndex = -1;
      scrim.setAttribute('aria-hidden', 'true');
      host.appendChild(scrim);

      const cs = getComputedStyle(this);
      const vars = [
        '--rw-panel', '--rw-text', '--rw-muted', '--rw-line', '--rw-accent',
        '--rw-on-accent', '--rw-btn-bg', '--rw-btn-fg', '--rw-btn-radius',
        '--rw-pill-radius', '--rw-bar-r', '--rw-thumb-radius', '--rw-pt-size',
        '--rw-price', '--rw-opt', '--rw-ease', '--rw-ease-sheet', '--rw-ease-spring',
      ];
      for (const v of vars) {
        host.style.setProperty(v, cs.getPropertyValue(v));
      }
      host.style.fontFamily = cs.fontFamily;
      host.style.color = cs.color;

      host.addEventListener('click', (e) => this.handleClick(e));
      host.addEventListener('change', (e) => this.handlePickerChange(e));
      host.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          this.closeSheet(true);
        }
      });

      document.body.appendChild(host);
      this.sheetHost = host;
      return host;
    }

    openPicker(card) {
      if (card.classList.contains('is-added')) return;
      const picker = card._picker || card.querySelector('[data-rw-picker]');
      if (!picker) return;
      card._picker = picker;
      picker._card = card;

      const addBtn = card.querySelector('[data-rw-add]');
      if (this.mobile) {
        this.closeSheet(false);
        const host = this.ensureSheetHost();
        picker.hidden = false;
        host.appendChild(picker);
        void host.offsetWidth;
        host.classList.add('is-open');
        this.classList.add('rw--picking');
        this.activeSheet = { card, picker };
      } else {
        picker.hidden = false;
        this.revealCard(card);
      }

      card.classList.add('is-picking');
      if (addBtn) addBtn.setAttribute('aria-expanded', 'true');
      const checked = picker.querySelector('input:checked') || picker.querySelector('input');
      if (checked) {
        try { checked.focus({ preventScroll: true }); } catch {}
      }
    }

    closePicker(card, focusAdd = false) {
      const picker = card._picker || card.querySelector('[data-rw-picker]');
      if (!picker) return;
      if (this.activeSheet && this.activeSheet.picker === picker) {
        this.closeSheet(focusAdd);
        return;
      }
      picker.hidden = true;
      card.classList.remove('is-picking');
      const addBtn = card.querySelector('[data-rw-add]');
      if (addBtn && !card.classList.contains('is-added')) {
        addBtn.setAttribute('aria-expanded', 'false');
        if (focusAdd) addBtn.focus();
      }
    }

    closeSheet(focusAdd = false) {
      if (!this.activeSheet) return;
      const { card, picker } = this.activeSheet;
      this.activeSheet = null;
      picker.hidden = true;
      card.appendChild(picker);
      card.classList.remove('is-picking');
      this.classList.remove('rw--picking');
      if (this.sheetHost) this.sheetHost.classList.remove('is-open');
      const addBtn = card.querySelector('[data-rw-add]');
      if (addBtn && !card.classList.contains('is-added')) {
        addBtn.setAttribute('aria-expanded', 'false');
        if (focusAdd) addBtn.focus();
      }
    }

    handlePickerChange(e) {
      const inp = e.target.closest('input[data-rw-option]');
      if (!inp) return;
      this.engage();
      const picker = inp.closest('[data-rw-picker]');
      const card = picker?._card || inp.closest('[data-rw-card]');
      if (card && picker) {
        this.syncPicker(card, picker, true);
      }
    }

    async confirmSingle(card) {
      if (card.classList.contains('is-added') || card.classList.contains('is-loading')) return;
      const picker = card._picker || card.querySelector('[data-rw-picker]');
      if (picker) this.syncPicker(card, picker, true);
      const vid = Number(card.dataset.selected);
      const panel = card.closest('[data-rw-panel]');
      const msgEl = panel?.querySelector('[data-rw-msg]');
      if (msgEl) msgEl.textContent = '';

      card.classList.add('is-loading');
      try {
        await new Promise((r) => setTimeout(r, 220));
        Bag.add([{ id: vid, quantity: 1 }]);
        this.markCardAdded(card);
        this.checkPanelComplete(panel);
      } catch {
        card.classList.remove('is-loading');
        if (msgEl) msgEl.textContent = this.dataset.msgError || 'Couldn’t add to bag. Please try again.';
      }
    }

    markCardAdded(card) {
      card.classList.remove('is-loading', 'is-picking');
      card.classList.add('is-added');
      this.closePicker(card, false);
      const addBtn = card.querySelector('[data-rw-add]');
      if (addBtn) {
        addBtn.setAttribute('aria-label', addBtn.dataset.addedLabel || 'Added to bag');
        addBtn.removeAttribute('aria-expanded');
      }
      if (!this.reduced && this.mobile && typeof navigator.vibrate === 'function') {
        try { navigator.vibrate(12); } catch {}
      }
    }

    checkPanelComplete(panel) {
      if (!panel) return;
      const cards = [...panel.querySelectorAll('[data-rw-card]')];
      if (cards.length >= 2 && cards.every((c) => c.classList.contains('is-added'))) {
        panel.classList.add('is-complete');
        const msgEl = panel.querySelector('[data-rw-msg]');
        if (msgEl) msgEl.textContent = '';
      }
    }

    async addFullLook(btn) {
      const panel = btn.closest('[data-rw-panel]');
      if (!panel || panel.classList.contains('is-complete') || btn.classList.contains('is-loading')) return;
      const msgEl = panel.querySelector('[data-rw-msg]');
      if (msgEl) msgEl.textContent = '';

      const cards = [...panel.querySelectorAll('[data-rw-card]')].filter((c) => !c.classList.contains('is-added'));
      const ready = [];
      const pending = [];

      for (const c of cards) {
        if (c.dataset.variantId) {
          ready.push({ card: c, id: Number(c.dataset.variantId) });
        } else if (c.dataset.touched === '1' && c.dataset.selected) {
          ready.push({ card: c, id: Number(c.dataset.selected) });
        } else {
          pending.push(c);
        }
      }

      if (ready.length > 0) {
        btn.classList.add('is-loading');
        ready.forEach((r) => r.card.classList.add('is-loading'));
        try {
          await new Promise((r) => setTimeout(r, 260));
          Bag.add(ready.map((r) => ({ id: r.id, quantity: 1 })));
          ready.forEach((r) => this.markCardAdded(r.card));
        } catch {
          ready.forEach((r) => r.card.classList.remove('is-loading'));
          if (msgEl) msgEl.textContent = this.dataset.msgError || 'Couldn’t add to bag. Please try again.';
        } finally {
          btn.classList.remove('is-loading');
        }
      }

      if (pending.length > 0) {
        if (this.mobile) {
          this.openPicker(pending[0]);
        } else {
          pending.forEach((c) => this.openPicker(c));
          this.revealCard(pending[0]);
        }
        const names = pending.map((c) => c.dataset.title || '').filter(Boolean).join(', ');
        const tpl = this.dataset.msgChoose || 'Pick a size for: [items]';
        if (msgEl) msgEl.textContent = tpl.replace('[items]', names);
      }

      this.checkPanelComplete(panel);
    }

    // ==================== 11.1 FLIP LIGHTBOX POPUP ====================
    sizeLightboxModel() {
      const wrap = this.lbStage?.querySelector('.rw__lb-model');
      if (!wrap || !this.lbStage) return;
      const r = this.lbStage.getBoundingClientRect();
      const h = Math.max(160, Math.min(r.height, r.width / 0.5625));
      wrap.style.setProperty('--rw-model-h', `${Math.round(h)}px`);
      const img = wrap.querySelector('img[data-model-image]');
      if (img) img.setAttribute('sizes', `${Math.round(h * 0.5625)}px`);
    }

    openPopup() {
      if (this.zoomed || !this.lbEl || !this.lbStage) return;
      const hero = this.heroes[this.index];
      if (!hero) return;

      this.engage();
      this.clearHot();
      clearTimeout(this.lbTimer);

      const heroFig = hero.querySelector('.rw__figure');
      const aRect = heroFig.getBoundingClientRect();

      this.lbStage.innerHTML = '';
      const wrap = document.createElement('div');
      wrap.className = 'rw__lb-model';
      const footVal = hero.style.getPropertyValue('--rw-foot');
      if (footVal) wrap.style.setProperty('--rw-foot', footVal);

      const shadowClone = hero.querySelector('.rw__shadow')?.cloneNode(true);
      const figClone = heroFig.cloneNode(true);
      figClone.querySelector('[data-rw-zoom]')?.remove();
      figClone.querySelectorAll('[data-rw-pin]').forEach((p) => { p.tabIndex = 0; });
      const imgClone = figClone.querySelector('img[data-model-image]');
      if (imgClone) {
        imgClone.setAttribute('loading', 'eager');
        imgClone.classList.add('is-decoded');
      }

      if (shadowClone) wrap.appendChild(shadowClone);
      wrap.appendChild(figClone);
      this.lbStage.appendChild(wrap);
      this.sizeLightboxModel();

      const word = this.lbEl.dataset.word || 'Look';
      if (this.lbKicker) this.lbKicker.textContent = `${word} 0${this.index + 1}`;
      if (this.lbName) this.lbName.textContent = hero.dataset.name || '';

      this.zoomed = true;
      this.classList.add('rw--zoom');
      this.lbEl.setAttribute('aria-hidden', 'false');

      if (!this.reduced) {
        const bRect = figClone.getBoundingClientRect();
        if (bRect.height > 0) {
          const dx = aRect.left - bRect.left;
          const dy = aRect.bottom - bRect.bottom;
          const sc = aRect.height / bRect.height;
          wrap.style.transition = 'none';
          wrap.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${sc.toFixed(4)})`;
          void wrap.offsetWidth;
          wrap.style.transition = '';
          wrap.style.transform = '';
        }
      }

      if (this.lbClose) this.lbClose.focus();
      this.dispatchEvent(new CustomEvent('runway:popup', { detail: { open: true, index: this.index }, bubbles: true }));
    }

    closePopup() {
      if (!this.zoomed || !this.lbEl) return;
      this.zoomed = false;
      const hadFocus = this.lbEl.contains(document.activeElement);
      const wrap = this.lbStage?.querySelector('.rw__lb-model');
      const heroFig = this.heroes[this.index]?.querySelector('.rw__figure');

      if (!this.reduced && wrap && heroFig) {
        const aRect = heroFig.getBoundingClientRect();
        const figClone = wrap.querySelector('.rw__figure');
        const bRect = figClone ? figClone.getBoundingClientRect() : null;
        if (bRect && bRect.height > 0) {
          const dx = aRect.left - bRect.left;
          const dy = aRect.bottom - bRect.bottom;
          const sc = aRect.height / bRect.height;
          wrap.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${sc.toFixed(4)})`;
        }
      }

      this.classList.remove('rw--zoom');
      this.lbEl.setAttribute('aria-hidden', 'true');
      clearTimeout(this.lbTimer);
      this.lbTimer = setTimeout(() => {
        if (!this.zoomed && this.lbStage) this.lbStage.innerHTML = '';
      }, this.reduced ? 0 : 950);

      if (hadFocus && this.stage) this.stage.focus();
      this.dispatchEvent(new CustomEvent('runway:popup', { detail: { open: false, index: this.index }, bubbles: true }));
    }

    // ==================== 9.1–9.2 EVENTS ====================
    bindEvents() {
      // Suppress clicks briefly after drag
      this.addEventListener('click', (e) => {
        if (performance.now() < this.dragSuppressUntil) {
          e.preventDefault();
          e.stopPropagation();
        }
      }, true);

      // Delegated clicks
      this.addEventListener('click', (e) => this.handleClick(e));

      // Option changes inside panel
      this.addEventListener('change', (e) => this.handlePickerChange(e));

      // Panel hover & engagement
      if (this.panelEl) {
        this.panelEl.addEventListener('pointerenter', (e) => {
          if (e.pointerType === 'mouse') this.panelHover = true;
        });
        this.panelEl.addEventListener('pointerleave', (e) => {
          if (e.pointerType === 'mouse') {
            this.panelHover = false;
            this.restartAutoplay();
          }
        });
        this.panelEl.addEventListener('pointerover', (e) => {
          if (e.pointerType !== 'mouse') return;
          const card = e.target.closest('[data-rw-card]');
          if (card) this.hot(Number(card.dataset.rwCard), false);
        });
        this.panelEl.addEventListener('pointerout', (e) => {
          if (e.pointerType !== 'mouse') return;
          const card = e.target.closest('[data-rw-card]');
          if (card && !card.contains(e.relatedTarget)) this.clearHot();
        });
      }

      // Pointer drag / swipe on stage
      let drag = null;
      this.stage.addEventListener('pointerdown', (e) => {
        if (this.embDragMode) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        drag = {
          id: e.pointerId,
          sx: e.clientX,
          sy: e.clientY,
          t: this.target,
          active: false,
          abandoned: false,
          samples: [{ x: e.clientX, time: performance.now() }],
        };
      });

      this.stage.addEventListener('pointermove', (e) => {
        if (!drag || e.pointerId !== drag.id || drag.abandoned) return;
        if (e.pointerType === 'mouse' && (e.buttons & 1) === 0) {
          finishDrag(e);
          return;
        }
        const dx = e.clientX - drag.sx;
        const dy = e.clientY - drag.sy;
        if (!drag.active) {
          if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) {
            drag.abandoned = true;
            return;
          }
          if (Math.abs(dx) > 8 && Math.abs(dx) > 1.2 * Math.abs(dy)) {
            drag.active = true;
            this.dragging = true;
            this.classList.add('is-dragging');
            try { this.stage.setPointerCapture(e.pointerId); } catch {}
          } else {
            return;
          }
        }
        drag.samples.push({ x: e.clientX, time: performance.now() });
        if (drag.samples.length > 6) drag.samples.shift();
        this.target = drag.t - dx / this.unit;
        this.setStill(false);
        this.kick();
      });

      const finishDrag = (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const d = drag;
        drag = null;
        if (!d.active) return;

        this.dragging = false;
        this.classList.remove('is-dragging');
        this.dragSuppressUntil = performance.now() + 60;
        try { this.stage.releasePointerCapture(e.pointerId); } catch {}

        const dx = e.clientX - d.sx;
        const first = d.samples[0];
        const last = d.samples[d.samples.length - 1];
        const dt = Math.max(1, last.time - first.time);
        const vx = (last.x - first.x) / dt; // px/ms
        const sign = -1;
        const from = Math.round(d.t);

        if (this.mobile) {
          if (Math.abs(dx) > 30 || Math.abs(vx) > 0.3) {
            this.moveTo(from + sign * (dx > 0 ? 1 : -1));
          } else {
            this.moveTo(from);
          }
        } else {
          let i = Math.round(this.target + (sign * vx * 160) / this.unit);
          if (i === from && Math.abs(vx) > 0.3) {
            i = from + sign * (vx > 0 ? 1 : -1);
          }
          i = clamp(i, from - 2, from + 2);
          this.moveTo(i);
        }
      };

      this.stage.addEventListener('pointerup', finishDrag);
      this.stage.addEventListener('pointercancel', finishDrag);

      // Trackpad horizontal wheel
      this.stage.addEventListener('wheel', (e) => {
        if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
        e.preventDefault();
        const now = performance.now();
        if (now < this.wheelLockUntil) return;
        this.wheelAcc += e.deltaX;
        if (Math.abs(this.wheelAcc) > 45) {
          if (this.wheelAcc > 0) this.next();
          else this.prev();
          this.wheelAcc = 0;
          this.wheelLockUntil = now + 520;
        }
      }, { passive: false });

      // Keyboard on stage + Escape anywhere
      this.stage.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          this.next();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          this.prev();
        }
      });

      this._onDocKeyDown = (e) => {
        if (e.key === 'Escape') {
          if (this.activeSheet) {
            e.preventDefault();
            this.closeSheet(true);
          } else if (this.zoomed) {
            e.preventDefault();
            this.closePopup();
          }
        }
      };
      document.addEventListener('keydown', this._onDocKeyDown);
    }

    handleClick(e) {
      if (this.embDragMode && e.target.closest('.rw__stage, .rw__lb-stage')) return;

      // Engage if clicking interactive element inside panel
      if (this.panelEl && this.panelEl.contains(e.target) && e.target.closest('button, a, input, select, label')) {
        this.engage();
      }

      // Priority order from Section 9.2
      if (e.target.closest('[data-rw-pick-close]')) {
        this.closeSheet(true);
        return;
      }
      if (e.target.closest('[data-rw-zoom-close]')) {
        this.closePopup();
        return;
      }
      if (this.zoomed && (e.target === this.lbEl || e.target === this.lbStage)) {
        this.closePopup();
        return;
      }
      if (e.target.closest('[data-rw-zoom]')) {
        this.openPopup();
        return;
      }
      if (e.target.closest('[data-rw-next]')) {
        this.next();
        return;
      }
      if (e.target.closest('[data-rw-prev]')) {
        this.prev();
        return;
      }
      const tickBtn = e.target.closest('[data-rw-tick]');
      if (tickBtn) {
        this.go(Number(tickBtn.dataset.rwTick));
        return;
      }
      if (e.target.closest('[data-rw-auto]')) {
        if (!this.playing) this.engaged = false;
        this.play(!this.playing);
        return;
      }
      const pinBtn = e.target.closest('[data-rw-pin]');
      if (pinBtn) {
        this.engage();
        this.hot(Number(pinBtn.dataset.rwPin), true);
        return;
      }
      const goBtn = e.target.closest('[data-rw-go]');
      if (goBtn) {
        const modelEl = goBtn.closest('[data-rw-model]');
        const body = this.bodies.find((b) => b.el === modelEl);
        if (body) {
          const k = this.getBodyRank(body);
          if (k === 0) this.openPopup();
          else if (Math.abs(k) < this.n) this.moveTo(Math.round(this.target) + k);
        }
        return;
      }
      const confirmBtn = e.target.closest('[data-rw-confirm]');
      if (confirmBtn) {
        const picker = confirmBtn.closest('[data-rw-picker]');
        const card = picker?._card || confirmBtn.closest('[data-rw-card]');
        if (card) this.confirmSingle(card);
        return;
      }
      const addBtn = e.target.closest('[data-rw-add]');
      if (addBtn) {
        const card = addBtn.closest('[data-rw-card]');
        if (card && !card.classList.contains('is-added')) {
          if (card.classList.contains('is-picking')) this.closePicker(card, false);
          else this.openPicker(card);
        }
        return;
      }
      const allBtn = e.target.closest('[data-rw-all]');
      if (allBtn) {
        this.addFullLook(allBtn);
      }
    }
  }

  customElements.define('runway-section', RunwaySection);

  // ==================== LIVE PHOTOREALISTIC EMBROIDERY ENGINE & EDITOR ====================
  const EmbroideryStudio = (() => {
    const LOOK_NAMES = [
      '01 · The City Edit',
      '02 · Gallery Opening',
      '03 · Gallery Opening',
      '04 · Studio Day',
      '05 · Studio Day',
      '06 · Studio Day',
    ];

    const MODEL_640_URLS = [
      `${ASSET_BASE}model-1-640.webp`,
      `${ASSET_BASE}model-5-640.webp`,
      `${ASSET_BASE}model-4-640.webp`,
      `${ASSET_BASE}model-6-640.webp`,
      `${ASSET_BASE}model-3-640.webp`,
      `${ASSET_BASE}model-2-640.webp`,
    ];

    const DEFAULT_LOOK_CONFIGS = [
      { x: 54, y: 24.5, scale: 11.5, rot: -2, yaw: 6, opacity: 98, relief: 85, sheen: 75, density: 70, fold: 82, style: 'tatami' }, // Look 1: charcoal knit
      { x: 54, y: 27, scale: 12, rot: 0, yaw: 4, opacity: 98, relief: 82, sheen: 72, density: 70, fold: 85, style: 'tatami' },     // Look 2: white oversized tee
      { x: 53, y: 27, scale: 11.5, rot: 0, yaw: 2, opacity: 98, relief: 88, sheen: 70, density: 68, fold: 85, style: 'tatami' },   // Look 3: olive chunky knit
      { x: 54, y: 27.5, scale: 11.5, rot: 0, yaw: 5, opacity: 98, relief: 86, sheen: 78, density: 70, fold: 80, style: 'tatami' }, // Look 4: black tee
      { x: 53.5, y: 27, scale: 11.5, rot: 0, yaw: 3, opacity: 98, relief: 85, sheen: 75, density: 70, fold: 82, style: 'tatami' }, // Look 5: burgundy knit
      { x: 53.5, y: 27, scale: 12, rot: 0, yaw: 4, opacity: 98, relief: 84, sheen: 72, density: 70, fold: 85, style: 'tatami' },   // Look 6: light-grey sweatshirt
    ];

    const PRESETS = {
      'left-chest': { x: 55, y: 26.5, scale: 10.5, rot: 0, yaw: 5 },
      'center-chest': { x: 49.5, y: 28, scale: 17, rot: 0, yaw: 0 },
      'right-chest': { x: 43, y: 26.5, scale: 10.5, rot: 0, yaw: -5 },
      'big-front': { x: 49.5, y: 31, scale: 24, rot: 0, yaw: 0 },
      'pocket': { x: 55.5, y: 31, scale: 8, rot: 0, yaw: 6 },
    };

    const CFG_STORAGE_KEY = 'runway-emb-configs-v2';

    let runway = null;
    let rawSourceUrl = null;
    let rawImgObj = null;
    let cleanArtworkCanvas = null;
    let previewThumbUrl = null;
    let designName = '';
    let designMeta = '';
    let stripBg = true;
    let stripInner = true;
    let visible = true;
    let dragMode = false;
    let configs = loadConfigs();

    // Caches
    const modelBufferCache = new Array(6).fill(null); // { w, h, data }
    const stitchedCache = new Map(); // key -> canvas
    const lookBakedUrls = new Array(6).fill(null);
    const bakeTimers = new Array(6).fill(0);

    function loadConfigs() {
      try {
        const saved = JSON.parse(localStorage.getItem(CFG_STORAGE_KEY) || 'null');
        if (Array.isArray(saved) && saved.length === 6) {
          return saved.map((c, i) => ({ ...DEFAULT_LOOK_CONFIGS[i], ...c }));
        }
      } catch {}
      return DEFAULT_LOOK_CONFIGS.map((c) => ({ ...c }));
    }

    function saveConfigs() {
      try {
        localStorage.setItem(CFG_STORAGE_KEY, JSON.stringify(configs));
      } catch {}
    }

    // Deterministic fast 2D noise hash for twisted rayon thread fiber grain
    function hash2(x, y) {
      const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
      return n - Math.floor(n);
    }

    // Preload model WebPs (ACAO: *) into pixel buffers so embroidery inherits real shirt folds & silhouette clipping
    function preloadModelBuffers() {
      MODEL_640_URLS.forEach((url, idx) => {
        const im = new Image();
        im.crossOrigin = 'anonymous';
        im.onload = () => {
          try {
            const c = document.createElement('canvas');
            c.width = im.naturalWidth || 640;
            c.height = im.naturalHeight || 1138;
            const ctx = c.getContext('2d', { willReadFrequently: true });
            ctx.drawImage(im, 0, 0, c.width, c.height);
            const imgData = ctx.getImageData(0, 0, c.width, c.height);
            modelBufferCache[idx] = { w: c.width, h: c.height, data: imgData.data };
            if (cleanArtworkCanvas) {
              bakeAndApplyLook(idx);
            }
          } catch {}
        };
        im.src = url;
      });
    }

    // 1. Extract pure stitched motifs (strips ZigZag dashed hoop, neutral cloth box, faint jump lines, white fringe)
    function extractPureArtworkCanvas(img, doStripOuter, doStripInner) {
      const fullW = img.naturalWidth || img.width;
      const fullH = img.naturalHeight || img.height;
      const insetX = doStripOuter ? Math.floor(fullW * 0.065) : 0;
      const insetY = doStripOuter ? Math.floor(fullH * 0.065) : 0;
      const w = Math.max(16, fullW - insetX * 2);
      const h = Math.max(16, fullH - insetY * 2);

      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, insetX, insetY, w, h, 0, 0, w, h);

      const imgData = ctx.getImageData(0, 0, w, h);
      const d = imgData.data;

      if (doStripOuter) {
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

        const isOuterCloth = (p) => {
          if (d[p + 3] < 24) return true;
          const r = d[p], g = d[p + 1], b = d[p + 2];
          const max = Math.max(r, g, b), min = Math.min(r, g, b);
          const luma = 0.299 * r + 0.587 * g + 0.114 * b;
          return luma > 206 && (max - min) < 28;
        };

        let head = 0;
        while (head < q.length) {
          const cur = q[head++];
          const p = cur * 4;
          if (isOuterCloth(p)) {
            d[p + 3] = 0;
            const x = cur % w, y = (cur - x) / w;
            if (x > 0 && !visited[cur - 1]) { visited[cur - 1] = 1; q.push(cur - 1); }
            if (x < w - 1 && !visited[cur + 1]) { visited[cur + 1] = 1; q.push(cur + 1); }
            if (y > 0 && !visited[cur - w]) { visited[cur - w] = 1; q.push(cur - w); }
            if (y < h - 1 && !visited[cur + w]) { visited[cur + w] = 1; q.push(cur + w); }
          }
        }
      }

      if (doStripInner) {
        // Remove interior un-stitched white/off-white cloth square & faint grey ZigZag jump-thread dashes
        for (let i = 0; i < w * h; i++) {
          const p = i * 4;
          if (d[p + 3] < 24) continue;
          const r = d[p], g = d[p + 1], b = d[p + 2];
          const max = Math.max(r, g, b), min = Math.min(r, g, b);
          const chroma = max - min;
          const luma = 0.299 * r + 0.587 * g + 0.114 * b;
          if (luma > 226 && chroma < 18) {
            d[p + 3] = 0;
          }
        }
        // Clean thin 1px isolated pale grey jump-stitch lines left floating over stripped cloth
        const alphaCopy = new Uint8Array(w * h);
        for (let i = 0; i < w * h; i++) alphaCopy[i] = d[i * 4 + 3];
        for (let y = 1; y < h - 1; y++) {
          for (let x = 1; x < w - 1; x++) {
            const idx = y * w + x;
            const p = idx * 4;
            if (alphaCopy[idx] < 24) continue;
            const r = d[p], g = d[p + 1], b = d[p + 2];
            const chroma = Math.max(r, g, b) - Math.min(r, g, b);
            const luma = 0.299 * r + 0.587 * g + 0.114 * b;
            if (luma > 135 && chroma < 18) {
              let solidN = 0;
              if (alphaCopy[idx - 1] > 120) solidN++;
              if (alphaCopy[idx + 1] > 120) solidN++;
              if (alphaCopy[idx - w] > 120) solidN++;
              if (alphaCopy[idx + w] > 120) solidN++;
              if (solidN <= 2) d[p + 3] = 0;
            }
          }
        }
      }

      // Anti-fringe edge decontamination so dark sweaters never show pale white pixel halos
      if (doStripOuter || doStripInner) {
        const aSnap = new Uint8Array(w * h);
        for (let i = 0; i < w * h; i++) aSnap[i] = d[i * 4 + 3];
        for (let y = 1; y < h - 1; y++) {
          for (let x = 1; x < w - 1; x++) {
            const idx = y * w + x;
            const p = idx * 4;
            if (aSnap[idx] === 0) continue;
            const hasTrans = aSnap[idx - 1] < 24 || aSnap[idx + 1] < 24 || aSnap[idx - w] < 24 || aSnap[idx + w] < 24;
            if (!hasTrans) continue;
            const r = d[p], g = d[p + 1], b = d[p + 2];
            const chroma = Math.max(r, g, b) - Math.min(r, g, b);
            const luma = 0.299 * r + 0.587 * g + 0.114 * b;
            if (luma > 205 && chroma < 24) {
              d[p + 3] = 0;
            }
          }
        }
      }

      ctx.putImageData(imgData, 0, 0);

      // Trim tightly to visible stitched bounds
      let minX = w, minY = h, maxX = 0, maxY = 0;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (d[(y * w + x) * 4 + 3] > 32) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX <= minX || maxY <= minY) return c;

      const sw = maxX - minX + 1;
      const sh = maxY - minY + 1;

      // Normalize working synthesis resolution (~380px max side) so stitch pitch stays crisp & tactile on clothing
      const maxDim = 360;
      const scale = Math.min(1, maxDim / Math.max(sw, sh));
      const tw = Math.max(48, Math.round(sw * scale));
      const th = Math.max(48, Math.round(sh * scale));
      const pad = 16; // room for 3D cast shadow, pucker & merrowed patch border

      const out = document.createElement('canvas');
      out.width = tw + pad * 2;
      out.height = th + pad * 2;
      const octx = out.getContext('2d', { willReadFrequently: true });
      octx.imageSmoothingEnabled = true;
      octx.imageSmoothingQuality = 'high';
      octx.drawImage(c, minX, minY, sw, sh, pad, pad, tw, th);
      return out;
    }

    // 2. Physical 3D Machine-Embroidery Thread Synthesis Engine
    // Synthesizes directional tatami rows, perpendicular satin contour borders, needle-hole dimples,
    // 3D normal-mapped studio key lighting, glossy rayon thread sheen, and stitched yarn edge texture.
    function getSynthesizedEmbroideryCanvas(cfg) {
      if (!cleanArtworkCanvas) return null;
      const key = `${cfg.style}|${cfg.relief}|${cfg.sheen}|${cfg.density}`;
      if (stitchedCache.has(key)) return stitchedCache.get(key);

      const W = cleanArtworkCanvas.width;
      const H = cleanArtworkCanvas.height;
      const srcCtx = cleanArtworkCanvas.getContext('2d', { willReadFrequently: true });
      const rawData = srcCtx.getImageData(0, 0, W, H).data;

      const style = cfg.style || 'tatami';
      const reliefAmt = (cfg.relief ?? 85) / 100;
      const sheenAmt = (cfg.sheen ?? 75) / 100;
      const densityAmt = (cfg.density ?? 70) / 100;

      // Copy RGB+Alpha into working buffer (for patch style, build woven backing + merrowed border first)
      const rgb = new Uint8ClampedArray(rawData);
      const isBorder = new Uint8Array(W * H);

      // Compute signed distance to transparent boundary (2-pass Chamfer distance)
      const distEdge = new Float32Array(W * H);
      const INF = 9999;
      for (let i = 0; i < W * H; i++) {
        distEdge[i] = rgb[i * 4 + 3] > 40 ? INF : 0;
      }
      for (let y = 1; y < H - 1; y++) {
        for (let x = 1; x < W - 1; x++) {
          const i = y * W + x;
          if (distEdge[i] === 0) continue;
          let m = distEdge[i];
          const a = distEdge[i - 1] + 1;
          const b = distEdge[i - W] + 1;
          const c = distEdge[i - W - 1] + 1.414;
          const e = distEdge[i - W + 1] + 1.414;
          if (a < m) m = a;
          if (b < m) m = b;
          if (c < m) m = c;
          if (e < m) m = e;
          distEdge[i] = m;
        }
      }
      for (let y = H - 2; y >= 1; y--) {
        for (let x = W - 2; x >= 1; x--) {
          const i = y * W + x;
          if (distEdge[i] === 0) continue;
          let m = distEdge[i];
          const a = distEdge[i + 1] + 1;
          const b = distEdge[i + W] + 1;
          const c = distEdge[i + W + 1] + 1.414;
          const e = distEdge[i + W - 1] + 1.414;
          if (a < m) m = a;
          if (b < m) m = b;
          if (c < m) m = c;
          if (e < m) m = e;
          distEdge[i] = m;
        }
      }

      // If Merrowed Patch Badge style: expand silhouette by 11px for twill backing + thick stitched merrow border
      if (style === 'patch') {
        // Compute outside distance from motif
        const outDist = new Float32Array(W * H);
        for (let i = 0; i < W * H; i++) outDist[i] = rgb[i * 4 + 3] > 40 ? 0 : INF;
        for (let y = 1; y < H - 1; y++) {
          for (let x = 1; x < W - 1; x++) {
            const i = y * W + x;
            if (outDist[i] === 0) continue;
            let m = outDist[i];
            const a = outDist[i - 1] + 1;
            const b = outDist[i - W] + 1;
            const c = outDist[i - W - 1] + 1.414;
            const e = outDist[i - W + 1] + 1.414;
            if (a < m) m = a;
            if (b < m) m = b;
            if (c < m) m = c;
            if (e < m) m = e;
            outDist[i] = m;
          }
        }
        for (let y = H - 2; y >= 1; y--) {
          for (let x = W - 2; x >= 1; x--) {
            const i = y * W + x;
            if (outDist[i] === 0) continue;
            let m = outDist[i];
            const a = outDist[i + 1] + 1;
            const b = outDist[i + W] + 1;
            const c = outDist[i + W + 1] + 1.414;
            const e = outDist[i + W - 1] + 1.414;
            if (a < m) m = a;
            if (b < m) m = b;
            if (c < m) m = c;
            if (e < m) m = e;
            outDist[i] = m;
          }
        }
        for (let i = 0; i < W * H; i++) {
          const od = outDist[i];
          if (od > 0 && od <= 11.5) {
            const p = i * 4;
            if (od >= 5.5) {
              // Thick raised merrowed overlock border (warm off-white/charcoal thread)
              isBorder[i] = 1;
              rgb[p] = 28; rgb[p + 1] = 28; rgb[p + 2] = 32; rgb[p + 3] = 255;
              distEdge[i] = Math.max(0.5, 11.5 - od);
            } else {
              // Subtle woven twill patch cloth backing
              rgb[p] = 240; rgb[p + 1] = 237; rgb[p + 2] = 230; rgb[p + 3] = 255;
              distEdge[i] = 11.5 - od;
            }
          }
        }
      }

      // Compute smooth alpha gradient for perpendicular satin edge direction
      const gradX = new Float32Array(W * H);
      const gradY = new Float32Array(W * H);
      for (let y = 2; y < H - 2; y++) {
        for (let x = 2; x < W - 2; x++) {
          const i = y * W + x;
          if (rgb[i * 4 + 3] < 20) continue;
          const dx = (distEdge[i + 1] - distEdge[i - 1]) + 0.5 * (distEdge[i + 2] - distEdge[i - 2]);
          const dy = (distEdge[i + W] - distEdge[i - W]) + 0.5 * (distEdge[i + 2 * W] - distEdge[i - 2 * W]);
          gradX[i] = dx;
          gradY[i] = dy;
        }
      }

      // Detect internal color-to-color boundaries so adjacent thread colors have realistic raised separation
      const colorSeam = new Float32Array(W * H);
      for (let y = 1; y < H - 1; y++) {
        for (let x = 1; x < W - 1; x++) {
          const i = y * W + x;
          const p = i * 4;
          if (rgb[p + 3] < 40) continue;
          const r = rgb[p], g = rgb[p + 1], b = rgb[p + 2];
          let maxDiff = 0;
          const neighbors = [i - 1, i + 1, i - W, i + W];
          for (const ni of neighbors) {
            const np = ni * 4;
            if (rgb[np + 3] < 40) continue;
            const diff = Math.abs(r - rgb[np]) + Math.abs(g - rgb[np + 1]) + Math.abs(b - rgb[np + 2]);
            if (diff > maxDiff) maxDiff = diff;
          }
          colorSeam[i] = clamp((maxDiff - 55) / 140, 0, 1);
        }
      }

      // Physical stitch pitch calibrated to look unmistakably stitched at garment chest scale AND macro zoom
      const basePitch = style === 'vintage' ? 4.6 : (style === 'puff3d' ? 4.1 : 3.7);
      const rowPitch = basePitch * (1.28 - densityAmt * 0.48); // ~2.9px to ~4.8px per parallel thread ridge
      const runLength = rowPitch * (style === 'vintage' ? 2.4 : 4.2); // needle-to-needle stitch length
      const puffBoost = style === 'puff3d' ? 1.55 : (style === 'patch' ? 1.25 : (style === 'vintage' ? 0.92 : 1.15));

      const heightField = new Float32Array(W * H);
      const crownField = new Float32Array(W * H);
      const outAlpha = new Uint8ClampedArray(W * H);

      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const i = y * W + x;
          const p = i * 4;
          const a = rgb[p + 3] / 255;
          if (a < 0.08) continue;

          const r = rgb[p], g = rgb[p + 1], b = rgb[p + 2];
          const de = distEdge[i];

          // Deterministic color-bucket stitch direction (authentic multi-angle embroidery digitizing!)
          const bucket = ((Math.round(r / 34) * 7 + Math.round(g / 34) * 13 + Math.round(b / 34) * 23) % 6);
          let angle = (bucket * 30 + 22) * (Math.PI / 180);

          // Satin border contour direction near shape edge or merrow border (stitches sew perpendicular to edge!)
          const nearEdge = isBorder[i] ? 1.0 : clamp(1 - (de - 1.0) / 5.5, 0, 1);
          if (nearEdge > 0.05) {
            const gx = gradX[i], gy = gradY[i];
            if (gx * gx + gy * gy > 0.01) {
              const edgeAngle = Math.atan2(gy, gx) + Math.PI * 0.5;
              // Blend toward perpendicular contour satin stitches along outer edge
              if (nearEdge > 0.45 || isBorder[i]) angle = edgeAngle;
            }
          }

          const cosA = Math.cos(angle);
          const sinA = Math.sin(angle);
          const u = x * cosA + y * sinA;  // across parallel threads
          const v = -x * sinA + y * cosA; // along thread length

          // Slight organic meander along thread course so it feels sewn, not machine-sterile
          const wander = Math.sin(v * 0.14 + bucket * 1.7) * 0.35;
          const uPos = (u + wander) / rowPitch;
          const rowIdx = Math.floor(uPos);
          const fracU = uPos - rowIdx; // 0..1 across one cylindrical thread

          // Cylindrical yarn cross-section: rounded crown at 0.5, deep valley at 0 and 1
          const threadArch = Math.pow(Math.sin(fracU * Math.PI), style === 'puff3d' ? 0.55 : 0.72);

          // Tatami brick stagger needle-penetration dimples (every row shifts 1/4 stitch length)
          const staggerOffset = ((rowIdx % 4) + 4) % 4 * 0.25;
          const vPos = v / runLength + staggerOffset;
          const fracV = vPos - Math.floor(vPos);

          let needleProfile;
          if (style === 'vintage') {
            // Interlocking chain-stitch loop bump
            const loop = Math.sin(fracV * Math.PI);
            needleProfile = 0.55 + 0.45 * Math.pow(Math.max(0, loop), 0.7);
          } else if (nearEdge > 0.5 || isBorder[i]) {
            // Unbroken glossy satin stitch along border (no mid-span needle punctures!)
            needleProfile = 0.94 + 0.06 * Math.sin(fracV * Math.PI);
          } else {
            // Classic commercial tatami needle-entry dimple at stitch endpoints
            const dimple = Math.pow(Math.abs(Math.cos(fracV * Math.PI)), 7);
            needleProfile = 1.0 - 0.36 * dimple;
          }

          // Macro raised loft dome (bevels smoothly up from fabric at outer edge + dips at color seams)
          const edgeBevel = clamp(de / (style === 'puff3d' ? 7.5 : 4.8), 0, 1);
          const dome = Math.pow(edgeBevel, 0.58) * (1.0 - colorSeam[i] * 0.28);

          // Fine twisted 40wt rayon fiber micro-grain + subtle per-row yarn twist sheen variation
          const rowTwist = (hash2(rowIdx * 1.37, bucket + 3.1) - 0.5) * 0.12;
          const fiberNoise = (hash2(Math.floor(u * 2.1), Math.floor(v * 0.7)) - 0.5) * 0.13 + rowTwist;

          // Subtle organic yarn-end serration on outermost 1.8px silhouette (kills flat PNG vector-cutout look!)
          let edgeAlpha = a;
          if (de < 2.2 && !isBorder[i]) {
            const yarnTip = 0.72 + 0.36 * threadArch;
            edgeAlpha = clamp(a * yarnTip * clamp(de / 1.15, 0.35, 1), 0, 1);
          }

          const hVal = clamp((0.28 * dome + 0.58 * dome * threadArch * needleProfile + 0.14 * threadArch + fiberNoise) * puffBoost, 0, 1.65);
          heightField[i] = hVal;
          crownField[i] = clamp(threadArch * needleProfile * (0.45 + 0.55 * dome), 0, 1);
          outAlpha[i] = Math.round(edgeAlpha * 255);
        }
      }

      // 3. Render raised stitches with Sobel Normal-Mapped Studio Key-Light + Rayon Specular Sheen
      const stitchCanvas = document.createElement('canvas');
      stitchCanvas.width = W;
      stitchCanvas.height = H;
      const stCtx = stitchCanvas.getContext('2d', { willReadFrequently: true });
      const stImg = stCtx.createImageData(W, H);
      const sd = stImg.data;

      // Studio overhead-front-left lighting matching the Runway photography
      const Lx = -0.44, Ly = -0.60, Lz = 0.67;
      // Half-vector H = normalize(L + (0,0,1))
      const Hlen = Math.hypot(Lx, Ly, Lz + 1);
      const Hx = Lx / Hlen, Hy = Ly / Hlen, Hz = (Lz + 1) / Hlen;

      const normalGain = (3.4 + reliefAmt * 4.8) * (style === 'puff3d' ? 1.35 : 1.0);
      const specPower = style === 'puff3d' ? 11 : (style === 'vintage' ? 28 : 16);
      const specGain = sheenAmt * (style === 'vintage' ? 0.32 : (style === 'puff3d' ? 0.62 : 0.48));

      const sampleH = (x, y) => heightField[clamp(y, 0, H - 1) * W + clamp(x, 0, W - 1)];

      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const i = y * W + x;
          const aByte = outAlpha[i];
          if (aByte < 8) continue;

          const p = i * 4;
          const r0 = rgb[p], g0 = rgb[p + 1], b0 = rgb[p + 2];

          // Sobel normal
          const dhx = (sampleH(x + 1, y) - sampleH(x - 1, y)) * normalGain;
          const dhy = (sampleH(x, y + 1) - sampleH(x, y - 1)) * normalGain;
          const nLen = Math.hypot(dhx, dhy, 1.0);
          const nx = -dhx / nLen;
          const ny = -dhy / nLen;
          const nz = 1.0 / nLen;

          const ndotl = clamp(nx * Lx + ny * Ly + nz * Lz, 0, 1);
          const ndoth = clamp(nx * Hx + ny * Hy + nz * Hz, 0, 1);

          // Thread-groove ambient occlusion + directional light
          const crown = crownField[i];
          const valleyAO = 0.68 + 0.34 * crown;
          const edgeRim = clamp(0.72 + 0.28 * (distEdge[i] / 3.2), 0.72, 1.0);
          const shade = (0.56 + 0.64 * ndotl) * valleyAO * edgeRim;

          // Deepen saturation slightly inside thread grooves so shadows stay rich colored yarn
          const avgC = (r0 + g0 + b0) / 3;
          const satBoost = 1 + (1 - crown) * 0.18;
          let r = (avgC + (r0 - avgC) * satBoost) * shade;
          let g = (avgC + (g0 - avgC) * satBoost) * shade;
          let b = (avgC + (b0 - avgC) * satBoost) * shade;

          // Anisotropic silky rayon specular highlight on raised thread ridges
          const spec = Math.pow(ndoth, specPower) * specGain * (0.35 + 0.65 * crown);
          const hl = spec * 255;
          r += hl * 1.00;
          g += hl * 0.99;
          b += hl * 0.96;

          sd[p] = clamp(Math.round(r), 0, 255);
          sd[p + 1] = clamp(Math.round(g), 0, 255);
          sd[p + 2] = clamp(Math.round(b), 0, 255);
          sd[p + 3] = aByte;
        }
      }
      stCtx.putImageData(stImg, 0, 0);

      // 4. Composite physical needle-pull fabric pucker & directional cast shadow beneath the raised threads
      const finalCanvas = document.createElement('canvas');
      finalCanvas.width = W;
      finalCanvas.height = H;
      const fctx = finalCanvas.getContext('2d', { willReadFrequently: true });

      const shadowPower = reliefAmt * (style === 'puff3d' ? 1.35 : (style === 'patch' ? 1.25 : 1.0));
      if (shadowPower > 0.05) {
        // Subtle tight needle-hole indentation shadow around full perimeter
        fctx.save();
        fctx.shadowColor = `rgba(0, 0, 0, ${clamp(0.46 * shadowPower, 0, 0.72).toFixed(2)})`;
        fctx.shadowBlur = 2.6 * shadowPower;
        fctx.shadowOffsetX = 0;
        fctx.shadowOffsetY = 0.8 * shadowPower;
        fctx.drawImage(stitchCanvas, 0, 0);
        fctx.restore();

        // Directional overhead-left studio cast shadow on bottom-right of raised stitches
        fctx.save();
        fctx.shadowColor = `rgba(0, 0, 0, ${clamp(0.52 * shadowPower, 0, 0.78).toFixed(2)})`;
        fctx.shadowBlur = 4.2 * shadowPower;
        fctx.shadowOffsetX = 2.2 * shadowPower;
        fctx.shadowOffsetY = 3.2 * shadowPower;
        fctx.drawImage(stitchCanvas, 0, 0);
        fctx.restore();
      }
      // Crisp raised thread foreground
      fctx.drawImage(stitchCanvas, 0, 0);

      if (stitchedCache.size > 16) stitchedCache.clear();
      stitchedCache.set(key, finalCanvas);
      return finalCanvas;
    }

    // 3. Real Garment Fabric Integration (Wrinkle Displacement + Mean-Normalized Cloth Fold Lighting + Garment Clipping)
    function bakeEmbroideryOntoModelPatch(stitchedCanvas, lookIdx, cfg) {
      const mBuf = modelBufferCache[lookIdx];
      const foldStrength = (cfg.fold ?? 80) / 100;
      if (!mBuf || foldStrength <= 0.02) {
        return stitchedCanvas.toDataURL('image/png');
      }

      const W = stitchedCanvas.width;
      const H = stitchedCanvas.height;
      const mw = mBuf.w;
      const mh = mBuf.h;
      const md = mBuf.data;

      // Map embroidery box onto the 640x1138 model coordinate space
      const cxM = (cfg.x / 100) * mw;
      const cyM = (cfg.y / 100) * mh;
      const boxWm = (cfg.scale / 100) * mw;
      const boxHm = boxWm * (H / Math.max(1, W));
      const rotRad = (cfg.rot * Math.PI) / 180;
      const cosR = Math.cos(rotRad);
      const sinR = Math.sin(rotRad);
      const yawScale = Math.max(0.25, Math.cos((cfg.yaw * Math.PI) / 180));

      // Sample underlying garment luminance & garment alpha at every pixel of the stitched canvas
      const clothLuma = new Float32Array(W * H);
      const clothAlpha = new Float32Array(W * H);
      let lumaSum = 0;
      let lumaCount = 0;

      const sCtx = stitchedCanvas.getContext('2d', { willReadFrequently: true });
      const srcData = sCtx.getImageData(0, 0, W, H).data;

      for (let y = 0; y < H; y++) {
        const ny = (y / H - 0.5) * boxHm;
        for (let x = 0; x < W; x++) {
          const i = y * W + x;
          const nx = (x / W - 0.5) * boxWm * yawScale;
          const mx = Math.round(cxM + nx * cosR - ny * sinR);
          const my = Math.round(cyM + nx * sinR + ny * cosR);

          if (mx < 0 || mx >= mw || my < 0 || my >= mh) {
            clothLuma[i] = 0.5;
            clothAlpha[i] = 0;
            continue;
          }
          const mp = (my * mw + mx) * 4;
          const ca = md[mp + 3] / 255;
          const lum = (0.299 * md[mp] + 0.587 * md[mp + 1] + 0.114 * md[mp + 2]) / 255;
          clothLuma[i] = lum;
          clothAlpha[i] = ca;
          if (srcData[i * 4 + 3] > 60 && ca > 0.5) {
            lumaSum += lum;
            lumaCount++;
          }
        }
      }

      const meanClothLuma = lumaCount > 10 ? Math.max(0.055, lumaSum / lumaCount) : 0.5;

      // Render fold-displaced + mean-normalized cloth-shaded output
      const out = document.createElement('canvas');
      out.width = W;
      out.height = H;
      const octx = out.getContext('2d');
      const oImg = octx.createImageData(W, H);
      const od = oImg.data;

      const warpScale = foldStrength * 3.4;

      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const i = y * W + x;
          const ca = clothAlpha[i];
          if (ca < 0.04) continue; // automatically clips cleanly to the garment silhouette!

          // Cloth fold gradient for subtle physical fabric wrinkle warp
          const xL = Math.max(0, x - 3), xR = Math.min(W - 1, x + 3);
          const yU = Math.max(0, y - 3), yD = Math.min(H - 1, y + 3);
          const gx = (clothLuma[y * W + xR] - clothLuma[y * W + xL]) / Math.max(0.12, meanClothLuma);
          const gy = (clothLuma[yD * W + x] - clothLuma[yU * W + x]) / Math.max(0.12, meanClothLuma);

          const sx = clamp(Math.round(x - gx * warpScale), 0, W - 1);
          const sy = clamp(Math.round(y - gy * warpScale), 0, H - 1);
          const sp = (sy * W + sx) * 4;
          const sa = srcData[sp + 3];
          if (sa < 4) continue;

          // Mean-normalized garment fold lighting: preserves bright yellow/red/cyan thread colors on dark clothes
          // while faithfully transferring real shirt crease shadows, chest curvature & knit ribs across the stitches!
          const relFold = clamp(clothLuma[i] / meanClothLuma, 0.52, 1.38);
          const lightMod = 1 + (relFold - 1) * foldStrength * 0.90;

          const p = i * 4;
          od[p] = clamp(Math.round(srcData[sp] * lightMod), 0, 255);
          od[p + 1] = clamp(Math.round(srcData[sp + 1] * lightMod), 0, 255);
          od[p + 2] = clamp(Math.round(srcData[sp + 2] * lightMod), 0, 255);
          od[p + 3] = Math.round(sa * clamp(ca * 1.15, 0, 1));
        }
      }

      octx.putImageData(oImg, 0, 0);
      return out.toDataURL('image/png');
    }

    function applyTransformOnly(lookIdx) {
      if (!runway) return;
      const cfg = configs[lookIdx];
      const nodes = runway.querySelectorAll(`.rw__emb[data-emb-look="${lookIdx}"]`);
      const url = lookBakedUrls[lookIdx];

      nodes.forEach((el) => {
        el.style.left = `${cfg.x}%`;
        el.style.top = `${cfg.y}%`;
        el.style.width = `${cfg.scale}%`;
        el.style.transform = `translate(-50%, -50%) perspective(420px) rotateY(${cfg.yaw}deg) rotate(${cfg.rot}deg)`;
        el.style.setProperty('--emb-opacity', (cfg.opacity / 100).toFixed(2));
        el.style.mixBlendMode = 'normal';
        el.style.filter = 'none';
        el.classList.toggle('has-design', Boolean(url));
        const img = el.querySelector('.rw__emb-img');
        if (img && url && img.src !== url) {
          img.src = url;
        }
      });
    }

    function bakeAndApplyLook(lookIdx) {
      if (!cleanArtworkCanvas) return;
      const cfg = configs[lookIdx];
      const stitched = getSynthesizedEmbroideryCanvas(cfg);
      if (!stitched) return;
      lookBakedUrls[lookIdx] = bakeEmbroideryOntoModelPatch(stitched, lookIdx, cfg);
      applyTransformOnly(lookIdx);
      if (runway && lookIdx === runway.index) {
        previewThumbUrl = stitched.toDataURL('image/png');
        updateDesignUI();
      }
    }

    function scheduleBakeLook(lookIdx, delay = 85) {
      applyTransformOnly(lookIdx);
      clearTimeout(bakeTimers[lookIdx]);
      bakeTimers[lookIdx] = setTimeout(() => bakeAndApplyLook(lookIdx), delay);
    }

    function applyAllLooks(rebake = true) {
      if (runway) runway.classList.toggle('rw--emb-hidden', !visible);
      for (let i = 0; i < 6; i++) {
        if (rebake && cleanArtworkCanvas) bakeAndApplyLook(i);
        else applyTransformOnly(i);
      }
    }

    function rebuildFromRawImage() {
      if (!rawImgObj) return;
      stitchedCache.clear();
      try {
        cleanArtworkCanvas = extractPureArtworkCanvas(rawImgObj, stripBg, stripInner);
        const thumbCanvas = getSynthesizedEmbroideryCanvas(configs[runway ? runway.index : 0]);
        previewThumbUrl = (thumbCanvas || cleanArtworkCanvas).toDataURL('image/png');
      } catch {
        cleanArtworkCanvas = null;
        previewThumbUrl = rawSourceUrl;
      }
      updateDesignUI();
      applyAllLooks(true);
    }

    function loadEmbroideryUrl(url, name = 'Embroidery Design', meta = 'Physically stitched onto 6 Runway looks') {
      if (!url) return;
      rawSourceUrl = url;
      designName = name;
      designMeta = meta;

      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        rawImgObj = img;
        rebuildFromRawImage();
      };
      img.onerror = () => {
        rawImgObj = null;
        previewThumbUrl = url;
        for (let i = 0; i < 6; i++) lookBakedUrls[i] = url;
        updateDesignUI();
        applyAllLooks(false);
      };
      img.src = url;
    }

    function updateDesignUI() {
      const thumb = document.getElementById('embThumb');
      const nameEl = document.getElementById('embDesignName');
      const subEl = document.getElementById('embDesignSub');
      const dot = document.getElementById('embStatusDot');
      if (thumb && previewThumbUrl) thumb.src = previewThumbUrl;
      if (nameEl) nameEl.textContent = designName || 'Embroidery Ready';
      if (subEl) subEl.textContent = designMeta || 'Stitched onto all 6 models';
      if (dot) dot.classList.toggle('empty', !previewThumbUrl);
    }

    function syncControlsFromActiveLook() {
      const i = runway ? runway.index : 0;
      const cfg = configs[i];
      const set = (id, val) => { const el = document.getElementById(id); if (el) el.value = String(val); };
      const txt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };

      set('embX', cfg.x); txt('embXVal', `${cfg.x}%`);
      set('embY', cfg.y); txt('embYVal', `${cfg.y}%`);
      set('embScale', cfg.scale); txt('embScaleVal', `${cfg.scale}%`);
      set('embRot', cfg.rot); txt('embRotVal', `${cfg.rot}°`);
      set('embYaw', cfg.yaw); txt('embYawVal', `${cfg.yaw}°`);
      set('embOpacity', cfg.opacity); txt('embOpacityVal', `${cfg.opacity}%`);
      set('embRelief', cfg.relief); txt('embReliefVal', `${cfg.relief}%`);
      set('embSheen', cfg.sheen); txt('embSheenVal', `${cfg.sheen}%`);
      set('embDensity', cfg.density); txt('embDensityVal', `${cfg.density}%`);
      set('embFold', cfg.fold); txt('embFoldVal', `${cfg.fold}%`);
      set('embStyle', cfg.style || 'tatami');
      txt('embActiveLookName', LOOK_NAMES[i] || `Look 0${i + 1}`);

      document.querySelectorAll('#embLookPills [data-emb-go]').forEach((btn) => {
        btn.classList.toggle('active', Number(btn.dataset.embGo) === i);
      });
    }

    function setDragMode(on) {
      dragMode = Boolean(on);
      if (runway) {
        runway.embDragMode = dragMode;
        runway.classList.toggle('rw--emb-drag', dragMode);
        if (dragMode) runway.engage();
      }
      const btn = document.getElementById('embDragModeBtn');
      if (btn) {
        btn.classList.toggle('active', dragMode);
        btn.textContent = dragMode ? '✥ Drag Directly on Model: ON (Drag now)' : '✥ Drag Directly on Model: OFF';
      }
    }

    async function downloadCurrentLookPng() {
      if (!runway) return;
      const i = runway.index;
      const look = NATIVE_CATALOG.looks[i];
      const cfg = configs[i];
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1920;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const loadImg = (src) => new Promise((resolve, reject) => {
        const im = new Image();
        im.crossOrigin = 'anonymous';
        im.onload = () => resolve(im);
        im.onerror = reject;
        im.src = src;
      });

      try {
        const modelImg = await loadImg(look.image);
        ctx.drawImage(modelImg, 0, 0, canvas.width, canvas.height);

        const bakedUrl = lookBakedUrls[i];
        if (visible && bakedUrl) {
          const embImg = await loadImg(bakedUrl);
          const drawW = (cfg.scale / 100) * canvas.width;
          const drawH = drawW * (embImg.naturalHeight / Math.max(1, embImg.naturalWidth));
          const cx = (cfg.x / 100) * canvas.width;
          const cy = (cfg.y / 100) * canvas.height;
          const yawScale = Math.cos((cfg.yaw * Math.PI) / 180);

          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate((cfg.rot * Math.PI) / 180);
          ctx.scale(yawScale, 1);
          ctx.globalAlpha = cfg.opacity / 100;
          ctx.drawImage(embImg, -drawW / 2, -drawH / 2, drawW, drawH);
          ctx.restore();
        }

        const a = document.createElement('a');
        a.href = canvas.toDataURL('image/png');
        a.download = `runway-embroidered-look-0${i + 1}-${(designName || 'design').replace(/[^a-z0-9_-]+/gi, '_')}.png`;
        a.click();
        Bag.showToast(`Saved embroidered Look 0${i + 1} PNG`);
      } catch {
        Bag.showToast('Unable to export model image directly');
      }
    }

    function bindDirectDrag() {
      let draggingEmb = null;
      const onDown = (e) => {
        if (!dragMode || !runway) return;
        const fig = runway.zoomed
          ? runway.lbStage?.querySelector('.rw__figure')
          : runway.heroes[runway.index]?.querySelector('.rw__figure');
        if (!fig) return;
        const r = fig.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
        e.preventDefault();
        e.stopPropagation();
        draggingEmb = { rect: r, id: e.pointerId };
        updateFromPointer(e, r);
      };

      const updateFromPointer = (e, r) => {
        const i = runway.index;
        const x = clamp(((e.clientX - r.left) / r.width) * 100, 18, 82);
        const y = clamp(((e.clientY - r.top) / r.height) * 100, 10, 74);
        configs[i].x = Math.round(x * 2) / 2;
        configs[i].y = Math.round(y * 2) / 2;
        saveConfigs();
        scheduleBakeLook(i, 90);
        syncControlsFromActiveLook();
      };

      const onMove = (e) => {
        if (!draggingEmb || e.pointerId !== draggingEmb.id) return;
        e.preventDefault();
        updateFromPointer(e, draggingEmb.rect);
      };

      const onUp = (e) => {
        if (draggingEmb && e.pointerId === draggingEmb.id) {
          draggingEmb = null;
          if (runway) bakeAndApplyLook(runway.index);
        }
      };

      runway.addEventListener('pointerdown', onDown, true);
      window.addEventListener('pointermove', onMove, { passive: false });
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    }

    async function loadInitialDesign() {
      const params = new URLSearchParams(window.location.search);
      const qEmb = params.get('emb');
      if (qEmb) {
        loadEmbroideryUrl(qEmb, params.get('name') || 'Generated Embroidery', 'Stitched onto 6 looks');
        return;
      }

      try {
        const saved = JSON.parse(localStorage.getItem(ACTIVE_EMB_KEY) || 'null');
        if (saved && saved.preview) {
          const st = saved.stats || {};
          const meta = st.stitches ? `${st.stitches.toLocaleString()} stitches · ${st.colorCount || '?'} colors` : 'Stitched onto 6 looks';
          loadEmbroideryUrl(saved.preview, saved.dstName || saved.originalName || 'Generated Embroidery', meta);
          return;
        }
      } catch {}

      try {
        const res = await fetch('/api/history');
        if (res.ok) {
          const data = await res.json();
          const latest = data?.items?.[0];
          if (latest?.files?.preview) {
            const st = latest.stats || {};
            const meta = st.stitches ? `${st.stitches.toLocaleString()} stitches · ${st.colorCount || '?'} colors` : 'Latest converted design';
            loadEmbroideryUrl(latest.files.preview, latest.files.dstName || latest.originalName || 'Latest Embroidery', meta);
          }
        }
      } catch {}
    }

    function init(sec) {
      runway = sec;
      preloadModelBuffers();

      const toggleBtn = document.getElementById('embToggleDrawer');
      const drawer = document.getElementById('embDrawer');
      const closeBtn = document.getElementById('embCloseDrawer');

      const setDrawerOpen = (open) => {
        if (!drawer || !toggleBtn) return;
        drawer.hidden = !open;
        toggleBtn.setAttribute('aria-expanded', String(open));
        if (open) {
          runway.engage();
          syncControlsFromActiveLook();
        } else {
          setDragMode(false);
        }
      };

      toggleBtn?.addEventListener('click', () => setDrawerOpen(drawer.hidden));
      closeBtn?.addEventListener('click', () => setDrawerOpen(false));

      document.querySelectorAll('#embLookPills [data-emb-go]').forEach((btn) => {
        btn.addEventListener('click', () => {
          runway.engage();
          runway.go(Number(btn.dataset.embGo));
        });
      });

      document.querySelectorAll('[data-emb-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const p = PRESETS[btn.dataset.embPreset];
          if (!p) return;
          runway.engage();
          const i = runway.index;
          Object.assign(configs[i], p);
          saveConfigs();
          bakeAndApplyLook(i);
          syncControlsFromActiveLook();
        });
      });

      const bindRange = (id, key, suffix, immediateRebake = false) => {
        const el = document.getElementById(id);
        el?.addEventListener('input', () => {
          runway.engage();
          const i = runway.index;
          configs[i][key] = Number(el.value);
          const vEl = document.getElementById(`${id}Val`);
          if (vEl) vEl.textContent = `${el.value}${suffix}`;
          saveConfigs();
          scheduleBakeLook(i, immediateRebake ? 45 : 85);
        });
      };
      bindRange('embX', 'x', '%');
      bindRange('embY', 'y', '%');
      bindRange('embScale', 'scale', '%');
      bindRange('embRot', 'rot', '°');
      bindRange('embYaw', 'yaw', '°');
      bindRange('embOpacity', 'opacity', '%');
      bindRange('embRelief', 'relief', '%', true);
      bindRange('embSheen', 'sheen', '%', true);
      bindRange('embDensity', 'density', '%', true);
      bindRange('embFold', 'fold', '%', true);

      document.getElementById('embStyle')?.addEventListener('change', (e) => {
        runway.engage();
        const i = runway.index;
        configs[i].style = e.target.value;
        saveConfigs();
        bakeAndApplyLook(i);
      });

      document.getElementById('embVisible')?.addEventListener('change', (e) => {
        visible = e.target.checked;
        applyAllLooks(false);
      });

      document.getElementById('embStripBg')?.addEventListener('change', (e) => {
        stripBg = e.target.checked;
        rebuildFromRawImage();
      });

      document.getElementById('embStripInner')?.addEventListener('change', (e) => {
        stripInner = e.target.checked;
        rebuildFromRawImage();
      });

      document.getElementById('embDragModeBtn')?.addEventListener('click', () => setDragMode(!dragMode));

      document.getElementById('embApplyAllBtn')?.addEventListener('click', () => {
        const src = configs[runway.index];
        for (let i = 0; i < 6; i++) configs[i] = { ...src };
        saveConfigs();
        applyAllLooks(true);
        Bag.showToast('Applied stitch style & placement to all 6 looks');
      });

      document.getElementById('embResetBtn')?.addEventListener('click', () => {
        const i = runway.index;
        configs[i] = { ...DEFAULT_LOOK_CONFIGS[i] };
        saveConfigs();
        bakeAndApplyLook(i);
        syncControlsFromActiveLook();
      });

      document.getElementById('embDownloadLookBtn')?.addEventListener('click', downloadCurrentLookPng);

      const upBtn = document.getElementById('embUploadBtn');
      const upIn = document.getElementById('embUploadInput');
      upBtn?.addEventListener('click', () => upIn?.click());
      upIn?.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          loadEmbroideryUrl(reader.result, file.name, 'Synthesized real embroidery');
        };
        reader.readAsDataURL(file);
        e.target.value = '';
      });

      runway.addEventListener('runway:change', () => syncControlsFromActiveLook());
      runway.addEventListener('runway:popup', (e) => {
        if (e.detail?.open) applyTransformOnly(e.detail.index);
      });

      window.addEventListener('message', (e) => {
        if (e.origin !== window.location.origin) return;
        const msg = e.data;
        if (msg && msg.type === 'SET_EMBROIDERY' && msg.job?.files?.preview) {
          const st = msg.job.stats || {};
          const meta = st.stitches ? `${st.stitches.toLocaleString()} stitches · ${st.colorCount || '?'} colors` : 'Stitched onto 6 looks';
          loadEmbroideryUrl(
            `${msg.job.files.preview}?t=${Date.now()}`,
            msg.job.files.dstName || msg.job.originalName || 'Generated Embroidery',
            meta
          );
        }
      });

      window.addEventListener('storage', (e) => {
        if (e.key === ACTIVE_EMB_KEY && e.newValue) {
          try {
            const saved = JSON.parse(e.newValue);
            if (saved?.preview) {
              loadEmbroideryUrl(`${saved.preview}?t=${Date.now()}`, saved.dstName || 'Generated Embroidery', 'Stitched onto 6 looks');
            }
          } catch {}
        }
      });

      bindDirectDrag();
      syncControlsFromActiveLook();
      applyAllLooks(false);
      loadInitialDesign();
    }

    return { init };
  })();

  // ==================== BOOT ====================
  function boot() {
    Bag.init();
    const sec = document.querySelector('runway-section');
    if (sec) EmbroideryStudio.init(sec);

    // Prevent iframe-ception if clicking relative "./" links while embedded in ZigZag Studio
    if (window.self !== window.top) {
      document.querySelectorAll('.site-header a[href="./"]').forEach((a) => {
        a.addEventListener('click', (e) => {
          e.preventDefault();
          if (sec && typeof sec.go === 'function') sec.go(0);
        });
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
