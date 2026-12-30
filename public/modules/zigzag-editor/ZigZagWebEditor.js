// ZigZagWebEditor — Full In-App ZigZag Studio Editor powered by official zigzag-embroidery@0.1.28/editor WASM
// Runs 100% inside the browser (localhost & Render) with zero desktop app dependency:
//   - Direct canvas selection, drag-move, corner resize, rotation, node/path editing, pen/rect/ellipse/line/lettering tools
//   - Real ZigZag stitch planner, Shapes | Thread | Stitch Lines views, stitch-by-stitch playback scrubber
//   - Layers & Sequence inspector with per-shape Eye visibility toggle, Stitch Type switcher (Fill/Satin/Run/Contour/Meander/Blanket/Applique/Skip)
//   - Per-shape spacing, angle, length, pull comp, underlay, trim, stop, Transform, Pathfinder, Align, Auto-Fix Issues, Undo/Redo
//   - Madeira/Brother Recolor schemes + direct PES/JEF/VP3/SVG export + Commercial DST Optimizer sync to 3D & Merch Mockups

const ZIGZAG_CDN_BASE = 'https://cdn.jsdelivr.net/npm/zigzag-embroidery@0.1.28/editor';
const ZIGZAG_FONT_BASE = 'https://cdn.jsdelivr.net/gh/simpsoka/zigzag@v0.1.28/fonts';

const STITCH_KINDS = [
  { id: 'fill', label: 'Fill (Tatami)', icon: 'stitch_fill', short: 'Fill' },
  { id: 'satin', label: 'Satin', icon: 'stitch_satin', short: 'Satin' },
  { id: 'run', label: 'Run', icon: 'stitch_run', short: 'Run' },
  { id: 'contour', label: 'Contour', icon: 'stitch_contour', short: 'Contour' },
  { id: 'meander', label: 'Meander', icon: 'stitch_meander', short: 'Meander' },
  { id: 'blanket', label: 'Blanket', icon: 'stitch_blanket', short: 'Blanket' },
  { id: 'ripple', label: 'Ripple', icon: 'stitch_ripple', short: 'Ripple' },
  { id: 'applique', label: 'Appliqué', icon: 'stitch_applique', short: 'Appliqué' },
  { id: 'skip', label: 'Skip / Open (No Thread)', icon: 'eye_off', short: 'Skip' },
];

const DRAW_TOOLS = [
  { id: 'select', key: 'V', label: 'Select / Move / Scale (V)', icon: 'select', fallback: '↖' },
  { id: 'node', key: 'A', label: 'Direct Select / Edit Nodes (A)', icon: 'direct_select', fallback: '⬡' },
  { id: 'pen', key: 'P', label: 'Pen / Draw Stitch Path (P)', icon: 'pen', fallback: '✒' },
  { id: 'rect', key: 'R', label: 'Rectangle (R)', icon: 'rect', fallback: '▭' },
  { id: 'ellipse', key: 'E', label: 'Ellipse / Circle (E)', icon: 'ellipse', fallback: '◯' },
  { id: 'line', key: 'L', label: 'Line / Running Stitch (L)', icon: 'line', fallback: '╱' },
  { id: 'text', key: 'T', label: 'Embroidery Lettering (T)', icon: 'text', fallback: 'T' },
  { id: 'hand', key: 'H', label: 'Pan Canvas (H / Space)', icon: 'hand', fallback: '✋' },
];

const CLOTH_SWATCHES = ['#f4f1ea', '#ffffff', '#181a22', '#1e293b', '#7f1d1d', '#14532d', '#3b0764'];
const HOOP_PRESETS = ['100x100', '130x180', '180x180', '200x200', '200x300', '280x280', '300x400'];

function bytesToBase64(u8) {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < u8.length; i += chunk) {
    bin += String.fromCharCode(...u8.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function downloadBytes(u8, filename, mime = 'application/octet-stream') {
  const blob = new Blob([u8], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

function shadeHex(hex, amt) {
  const c = String(hex || '#888888').replace('#', '');
  const n = parseInt(c.length === 6 ? c : '888888', 16);
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}

export class ZigZagWebEditor {
  constructor(rootEl, { onLog = null, onSavedToStudio = null } = {}) {
    this.root = rootEl;
    this.onLog = onLog || (() => {});
    this.onSavedToStudio = onSavedToStudio || (() => {});

    this.initialized = false;
    this.loading = false;
    this.mod = null;
    this.studio = null;
    this.icons = {};
    this.fabrics = [];
    this.fontsLoaded = false;

    // Editor state
    this.tool = 'select';
    this.viewMode = 'thread'; // 'shapes' | 'thread' | 'lines'
    this.layerTab = 'layers'; // 'layers' | 'sequence'
    this.selected = [];
    this.drawColor = '#8b5cf6';

    // Cached plan & geometry buffers from WASM
    this.shapes = [];
    this.plan = null;
    this.settings = { name: 'Untitled', fabric: 'standard', hoop: [100, 100], hoop_shape: 'rect', cloth: '#f4f1ea', remove_overlaps: true, group_colors: true };
    this.outlines = new Float32Array(0);
    this.outlineIndex = new Uint32Array(0);
    this.stitchPoints = new Float32Array(0);
    this.stitchRuns = new Uint32Array(0);
    this.activePathData = null; // for direct node editing

    // Viewport camera
    this.panX = 0;
    this.panY = 0;
    this.pxPerMm = 4.5;

    // Playback simulator
    this.playing = false;
    this.playhead = 0;
    this.playSpeed = 12; // stitches per frame
    this.playRaf = null;

    // Pointer interaction
    this.dragState = null;
    this.penPoints = [];
    this.spaceDown = false;
    this.showIssuesPop = false;
    this.autoRemoveBg = true;
    this.autoCommercialDensity = true;
    this.lastLoadedJobId = null;
    this.lastSavedJob = null;
  }

  _iconSvg(name, fallback = '•', size = 16) {
    const body = this.icons?.[name];
    if (!body) return `<span style="font-size:${size - 2}px;line-height:1;">${fallback}</span>`;
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  async init() {
    if (this.initialized || this.loading) return;
    this.loading = true;
    this._renderSkeleton();
    this._setOverlay(true, 'Loading ZigZag v0.1.28 WebAssembly Studio Engine…');

    try {
      const [mod, iconsRes] = await Promise.all([
        import(`${ZIGZAG_CDN_BASE}/zigzag_editor.js`),
        fetch(`${ZIGZAG_CDN_BASE}/icons.json`).then((r) => (r.ok ? r.json() : {})).catch(() => ({})),
      ]);
      await mod.default(`${ZIGZAG_CDN_BASE}/zigzag_editor_bg.wasm`);

      this.mod = mod;
      this.icons = iconsRes || {};
      this.fabrics = JSON.parse(mod.fabrics() || '[]');
      this.studio = new mod.Studio();
      this.studio.set_settings(JSON.stringify({
        name: 'Untitled',
        fabric: 'standard',
        hoop: [100, 100],
        cloth: '#f4f1ea',
        remove_overlaps: true,
        group_colors: true,
      }));

      this._buildUI();
      this._bindCanvasEvents();
      this._bindKeyboard();
      this._syncFromWasm(true);
      this.fitToHoop();
      this.initialized = true;
      this._setOverlay(false);
      this.onLog('ZigZag v0.1.28 WebAssembly Studio Editor ready inside browser.', 'ok');

      // Load embroidery lettering fonts in the background (non-blocking)
      this._loadBundledFonts();
    } catch (err) {
      this._setOverlay(true, `Could not load ZigZag WebAssembly Engine: ${err.message}`);
      this.onLog(`ZigZag WASM load failed: ${err.message}`, 'err');
    } finally {
      this.loading = false;
    }
  }

  async _loadBundledFonts() {
    if (this.fontsLoaded || !this.mod) return;
    const fontFiles = ['bebas-neue.ttf', 'fredoka.ttf', 'oswald.ttf', 'hershey-sans.ttf', 'dancing-script.ttf'];
    await Promise.all(fontFiles.map(async (fn) => {
      try {
        const r = await fetch(`${ZIGZAG_FONT_BASE}/${fn}`);
        if (r.ok) {
          const buf = new Uint8Array(await r.arrayBuffer());
          this.mod.add_font(buf);
        }
      } catch {}
    }));
    this.studio?.reload_fonts();
    this.fontsLoaded = true;
    this._renderInspector();
  }

  _renderSkeleton() {
    this.root.innerHTML = `
      <div class="zz-shell" id="zzShell">
        <div class="zz-topbar" id="zzTopbar"></div>
        <div class="zz-body">
          <div class="zz-toolrail" id="zzToolrail"></div>
          <div class="zz-center">
            <div class="zz-canvas-wrap" id="zzCanvasWrap">
              <canvas id="zzCanvas"></canvas>
              <div class="zz-canvas-hud" id="zzCanvasHud"></div>
              <div class="zz-issues-pop hidden" id="zzIssuesPop"></div>
              <div class="zz-export-modal hidden" id="zzExportModal"></div>
              <div class="converting-overlay" id="zzOverlay">
                <div class="glow-spinner"></div>
                <div id="zzOverlayMsg">Initializing ZigZag Studio…</div>
              </div>
            </div>
            <div class="zz-bottombar" id="zzBottombar"></div>
          </div>
          <aside class="zz-inspector" id="zzInspector"></aside>
        </div>
        <input type="file" id="zzFileInput" accept=".png,.jpg,.jpeg,.webp,.gif,.bmp,.svg,.pes,.dst,.exp,.jef,.vp3" hidden />
      </div>
    `;
  }

  _setOverlay(show, msg = '') {
    const el = this.root.querySelector('#zzOverlay');
    const txt = this.root.querySelector('#zzOverlayMsg');
    if (txt && msg) txt.textContent = msg;
    if (el) el.classList.toggle('hidden', !show);
  }

  _buildUI() {
    // 1. Topbar
    const topbar = this.root.querySelector('#zzTopbar');
    topbar.innerHTML = `
      <div class="zz-tb-group">
        <button type="button" class="zz-btn zz-btn-accent" id="zzOpenFileBtn" title="Open PNG, JPG, SVG, PES, DST, JEF, VP3">📂 Open File</button>
        <label class="zz-toggle-pill" title="Automatically strip solid white/paper background when opening PNG/JPG/WebP images">
          <input type="checkbox" id="zzAutoBgChk"${this.autoRemoveBg ? ' checked' : ''} />
          <span>Remove BG</span>
        </label>
        <button type="button" class="zz-btn" id="zzNewBtn" title="New blank hoop">＋ New</button>
        <span class="zz-sep"></span>
        <button type="button" class="zz-btn" id="zzUndoBtn" title="Undo (Ctrl+Z)">↶</button>
        <button type="button" class="zz-btn" id="zzRedoBtn" title="Redo (Ctrl+Shift+Z)">↷</button>
        <span class="zz-sep"></span>
        <button type="button" class="zz-btn" id="zzDupBtn" title="Duplicate selected (Ctrl+D)">⧉ Dup</button>
        <button type="button" class="zz-btn" id="zzCopyStyleBtn" title="Copy Stitch Style">🎨 Copy</button>
        <button type="button" class="zz-btn" id="zzPasteStyleBtn" title="Paste Stitch Style">🖌 Paste</button>
        <button type="button" class="zz-btn zz-btn-danger" id="zzDelBtn" title="Delete selected (Del)">🗑</button>
        <span class="zz-sep"></span>
        <button type="button" class="zz-btn" id="zzUniteBtn" title="Pathfinder Unite (2+ shapes)">⊕ Unite</button>
        <button type="button" class="zz-btn" id="zzSubBtn" title="Pathfinder Subtract Front (2+ shapes)">⊖ Cut</button>
        <button type="button" class="zz-btn" id="zzGroupBtn" title="Group Selected">▦ Group</button>
        <button type="button" class="zz-btn" id="zzCenterBtn" title="Center selected in hoop">◎ Center</button>
        <button type="button" class="zz-btn zz-btn-warn" id="zzAutoFixBtn" title="Run Commercial 0.42mm Density & ZigZag Auto-Fix">✨ Commercial Fix</button>
      </div>
      <div class="zz-tb-group">
        <button type="button" class="zz-btn" id="zzExpSvgBtn" title="Download Editable ZigZag SVG">SVG</button>
        <button type="button" class="zz-btn zz-btn-accent" id="zzExpPesBtn" title="Download Brother .PES (True RGB Colors Embedded)">PES</button>
        <button type="button" class="zz-btn" id="zzExpJefBtn" title="Download Janome .JEF (True Colors)">JEF</button>
        <button type="button" class="zz-btn zz-btn-primary" id="zzSaveSyncBtn" title="Optimize commercial DST (9+/10 + TC/EDR/INF/PES Color Pack) & sync to 3D + Merch Mockups">⚡ Export Clean DST &amp; Sync Mockups</button>
      </div>
    `;

    // 2. Left Tool Rail
    const rail = this.root.querySelector('#zzToolrail');
    rail.innerHTML = DRAW_TOOLS.map((t) => `
      <button type="button" class="zz-tool-btn${t.id === this.tool ? ' active' : ''}" data-zz-tool="${t.id}" title="${t.label}">
        ${this._iconSvg(t.icon, t.fallback, 18)}
      </button>
    `).join('') + `
      <div class="zz-rail-spacer"></div>
      <label class="zz-draw-color-wrap" title="Active Draw Color for Pen/Rect/Ellipse/Line/Text">
        <input type="color" id="zzDrawColor" value="${this.drawColor}" />
      </label>
      <button type="button" class="zz-tool-btn" id="zzFitBtn" title="Zoom to Fit Hoop">⛶</button>
    `;

    // 3. Bottom Status & Playback Bar
    const bottom = this.root.querySelector('#zzBottombar');
    bottom.innerHTML = `
      <div class="zz-play-group">
        <button type="button" class="zz-play-btn" id="zzPlayBtn" title="Play / Pause stitch simulation">▶</button>
        <input type="range" id="zzPlaySlider" min="0" max="0" value="0" />
        <span class="zz-mono" id="zzPlayCount">0 / 0</span>
        <select id="zzPlaySpeed" class="zz-mini-sel" title="Playback Speed">
          <option value="2">1×</option>
          <option value="12" selected>4×</option>
          <option value="45">15×</option>
          <option value="140">50×</option>
        </select>
      </div>

      <div class="seg-toggle" id="zzViewModes">
        <button type="button" class="seg-btn" data-zz-mode="shapes">Shapes</button>
        <button type="button" class="seg-btn active" data-zz-mode="thread">Thread</button>
        <button type="button" class="seg-btn" data-zz-mode="lines">Stitch Lines</button>
      </div>

      <div class="zz-stat-group">
        <span class="zz-mono" id="zzDocStats">0 × 0 mm · 0 colors · 0 trims</span>
        <button type="button" class="zz-btn" id="zzZoomOutBtn">−</button>
        <span class="zz-mono" id="zzZoomVal">100%</span>
        <button type="button" class="zz-btn" id="zzZoomInBtn">+</button>
        <button type="button" class="zz-issue-pill ok" id="zzIssuesBtn" title="Click to view & fix embroidery warnings">✓ 0</button>
      </div>
    `;

    // Wire toolbar events
    const fileInput = this.root.querySelector('#zzFileInput');
    this.root.querySelector('#zzOpenFileBtn').addEventListener('click', () => fileInput.click());
    this.root.querySelector('#zzAutoBgChk').addEventListener('change', (e) => {
      this.autoRemoveBg = e.target.checked;
    });
    fileInput.addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const bytes = new Uint8Array(await f.arrayBuffer());
      this.openBytes(bytes, f.name);
      e.target.value = '';
    });

    this.root.querySelector('#zzNewBtn').addEventListener('click', () => {
      this.studio.clear();
      this.selected = [];
      this.penPoints = [];
      this._syncFromWasm(true);
      this.fitToHoop();
    });

    this.root.querySelector('#zzUndoBtn').addEventListener('click', () => { if (this.studio.undo()) this._syncFromWasm(); });
    this.root.querySelector('#zzRedoBtn').addEventListener('click', () => { if (this.studio.redo()) this._syncFromWasm(); });
    this.root.querySelector('#zzDupBtn').addEventListener('click', () => this._duplicateSelected());
    this.root.querySelector('#zzDelBtn').addEventListener('click', () => this._deleteSelected());
    this.root.querySelector('#zzCopyStyleBtn').addEventListener('click', () => {
      if (this.selected.length) {
        this.studio.copy_style(this.selected[0]);
        this.onLog('Copied stitch style from selected shape.', 'info');
      }
    });
    this.root.querySelector('#zzPasteStyleBtn').addEventListener('click', () => {
      if (this.selected.length && this.studio.has_style()) {
        this.studio.paste_style(new Uint32Array(this.selected));
        this._syncFromWasm();
      }
    });

    this.root.querySelector('#zzUniteBtn').addEventListener('click', () => this._runPathfinder('unite'));
    this.root.querySelector('#zzSubBtn').addEventListener('click', () => this._runPathfinder('minus_front'));
    this.root.querySelector('#zzGroupBtn').addEventListener('click', () => {
      if (this.selected.length < 2) return;
      this._callTool('group_objects', { objects: this.selected, name: 'Group' });
    });
    this.root.querySelector('#zzCenterBtn').addEventListener('click', () => {
      const objs = this.selected.length ? this.selected : 'all';
      this._callTool('align_objects', { objects: objs, align: 'center', to: 'hoop' });
      this._callTool('align_objects', { objects: objs, align: 'middle', to: 'hoop' });
    });
    this.root.querySelector('#zzAutoFixBtn').addEventListener('click', () => {
      const adjusted = this._applyCommercialDensity(0.46);
      const res = JSON.parse(this.studio.auto_fix_issues());
      this._syncFromWasm();
      this.onLog(`Commercial Fix: spaced ${adjusted} dense fill(s) to 0.46 mm & applied ${res.made} ZigZag fix(es) (${res.left} warning(s) left).`, 'ok');
    });

    // Exports
    this.root.querySelector('#zzExpSvgBtn').addEventListener('click', () => {
      const svg = this.studio.to_svg();
      downloadBytes(new TextEncoder().encode(svg), `${this.settings.name || 'design'}.svg`, 'image/svg+xml');
    });
    this.root.querySelector('#zzExpPesBtn').addEventListener('click', () => this._exportDirect('pes'));
    this.root.querySelector('#zzExpJefBtn').addEventListener('click', () => this._exportDirect('jef'));
    this.root.querySelector('#zzSaveSyncBtn').addEventListener('click', () => this.saveAndSyncToStudio());

    // Tool rail
    rail.querySelectorAll('[data-zz-tool]').forEach((btn) => {
      btn.addEventListener('click', () => this.setTool(btn.dataset.zzTool));
    });
    rail.querySelector('#zzDrawColor').addEventListener('input', (e) => { this.drawColor = e.target.value; });
    rail.querySelector('#zzFitBtn').addEventListener('click', () => this.fitToHoop());

    // View modes
    bottom.querySelectorAll('[data-zz-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.viewMode = btn.dataset.zzMode;
        bottom.querySelectorAll('[data-zz-mode]').forEach((b) => b.classList.toggle('active', b === btn));
        this.draw();
      });
    });

    // Playback controls
    bottom.querySelector('#zzPlayBtn').addEventListener('click', () => this.togglePlay());
    bottom.querySelector('#zzPlaySlider').addEventListener('input', (e) => {
      this.stopPlay();
      this.playhead = Number(e.target.value);
      this._updatePlayUi();
      this.draw();
    });
    bottom.querySelector('#zzPlaySpeed').addEventListener('change', (e) => {
      this.playSpeed = Number(e.target.value) || 12;
    });
    bottom.querySelector('#zzZoomInBtn').addEventListener('click', () => { this.pxPerMm = Math.min(28, this.pxPerMm * 1.25); this._updateZoomUi(); this.draw(); });
    bottom.querySelector('#zzZoomOutBtn').addEventListener('click', () => { this.pxPerMm = Math.max(0.8, this.pxPerMm / 1.25); this._updateZoomUi(); this.draw(); });
    bottom.querySelector('#zzIssuesBtn').addEventListener('click', () => {
      this.showIssuesPop = !this.showIssuesPop;
      this._renderIssuesPopup();
    });
  }

  setTool(toolId) {
    this.tool = toolId;
    this.penPoints = [];
    this.root.querySelectorAll('[data-zz-tool]').forEach((b) => b.classList.toggle('active', b.dataset.zzTool === toolId));
    const canvas = this.root.querySelector('#zzCanvas');
    if (canvas) {
      canvas.style.cursor = toolId === 'hand' ? 'grab' : (toolId === 'select' ? 'default' : 'crosshair');
    }
    this._refreshActivePath();
    this.draw();
  }

  async _stripSolidBackgroundFromImage(bytes, fileName) {
    const ext = (fileName.match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase();
    if (!['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif'].includes(ext)) {
      return { bytes, fileName, stripped: false };
    }
    try {
      const mime = ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;
      const blob = new Blob([bytes], { type: mime });
      const bmp = await createImageBitmap(blob);
      const maxDim = 960;
      const scale = Math.min(1, maxDim / Math.max(bmp.width, bmp.height));
      const w = Math.max(1, Math.round(bmp.width * scale));
      const h = Math.max(1, Math.round(bmp.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(bmp, 0, 0, w, h);
      bmp.close?.();

      const img = ctx.getImageData(0, 0, w, h);
      const d = img.data;

      // Check border pixels: if already transparent (>= 8%), leave untouched!
      const borderIdx = [];
      for (let x = 0; x < w; x++) {
        borderIdx.push(x, (h - 1) * w + x);
      }
      for (let y = 1; y < h - 1; y++) {
        borderIdx.push(y * w, y * w + (w - 1));
      }
      let transparentBorder = 0;
      const br = [], bg = [], bb = [];
      for (const p of borderIdx) {
        const o = p * 4;
        if (d[o + 3] < 24) {
          transparentBorder++;
        } else {
          br.push(d[o]);
          bg.push(d[o + 1]);
          bb.push(d[o + 2]);
        }
      }
      if (transparentBorder / borderIdx.length >= 0.08 || br.length === 0) {
        return { bytes, fileName, stripped: false };
      }

      br.sort((a, b) => a - b);
      bg.sort((a, b) => a - b);
      bb.sort((a, b) => a - b);
      const mid = Math.floor(br.length / 2);
      const refR = br[mid], refG = bg[mid], refB = bb[mid];

      // Confirm solid outer paper/canvas background (>= 55% of border near median color)
      let uniform = 0;
      for (let i = 0; i < br.length; i++) {
        const dist = Math.hypot(br[i] - refR, bg[i] - refG, bb[i] - refB);
        if (dist <= 44) uniform++;
      }
      if (uniform / br.length < 0.55) {
        return { bytes, fileName, stripped: false };
      }

      // BFS flood-fill from all matching border pixels
      const tol = 40;
      const visited = new Uint8Array(w * h);
      const removed = new Uint8Array(w * h);
      const q = new Int32Array(w * h);
      let qh = 0, qt = 0;

      for (const p of borderIdx) {
        if (visited[p]) continue;
        const o = p * 4;
        if (Math.hypot(d[o] - refR, d[o + 1] - refG, d[o + 2] - refB) <= tol) {
          visited[p] = 1;
          q[qt++] = p;
        }
      }

      let removedCount = 0;
      while (qh < qt) {
        const p = q[qh++];
        removed[p] = 1;
        d[p * 4 + 3] = 0;
        removedCount++;
        const x = p % w;
        const y = (p - x) / w;
        const nbs = [];
        if (x > 0) nbs.push(p - 1);
        if (x < w - 1) nbs.push(p + 1);
        if (y > 0) nbs.push(p - w);
        if (y < h - 1) nbs.push(p + w);
        for (const np of nbs) {
          if (visited[np]) continue;
          visited[np] = 1;
          const o = np * 4;
          if (Math.hypot(d[o] - refR, d[o + 1] - refG, d[o + 2] - refB) <= tol) {
            q[qt++] = np;
          }
        }
      }

      if (removedCount < w * h * 0.02) {
        return { bytes, fileName, stripped: false };
      }

      // 1px soft halo cleanup around removed background edges so white fringe isn't traced
      const haloTol = 70;
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const p = y * w + x;
          if (removed[p]) continue;
          if (removed[p - 1] || removed[p + 1] || removed[p - w] || removed[p + w]) {
            const o = p * 4;
            if (Math.hypot(d[o] - refR, d[o + 1] - refG, d[o + 2] - refB) <= haloTol) {
              d[o + 3] = 0;
            }
          }
        }
      }

      ctx.putImageData(img, 0, 0);
      const outBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      const outBytes = new Uint8Array(await outBlob.arrayBuffer());
      const cleanName = fileName.replace(/\.[a-z0-9]+$/i, '') + '.png';
      return { bytes: outBytes, fileName: cleanName, stripped: true };
    } catch {
      return { bytes, fileName, stripped: false };
    }
  }

  _applyCommercialDensity(targetSpacing = 0.46) {
    if (!this.studio) return 0;
    const shapes = JSON.parse(this.studio.shapes() || '[]');
    const denseFillIds = [];
    for (const s of shapes) {
      if (s.hidden) continue;
      if (s.kind === 'fill' && Number(s.spacing || 0) < targetSpacing - 0.01) {
        denseFillIds.push(s.i);
      }
    }
    if (denseFillIds.length) {
      this.studio.set_params(new Uint32Array(denseFillIds), JSON.stringify({ spacing: targetSpacing }));
    }
    try {
      this.studio.set_settings(JSON.stringify({ remove_overlaps: true, group_colors: true }));
    } catch {}
    return denseFillIds.length;
  }

  _stripBackgroundShapes() {
    if (!this.studio || !this.shapes.length) return 0;
    const b = this.plan?.bounds;
    if (!b) return 0;
    const totalW = Math.max(1, b[2] - b[0]);
    const totalH = Math.max(1, b[3] - b[1]);
    const bgIds = [];
    for (const s of this.shapes) {
      if (s.hidden || s.kind === 'skip') continue;
      const sb = this._shapeBounds(s.i);
      if (!sb) continue;
      const sw = sb[2] - sb[0];
      const sh = sb[3] - sb[1];
      const hex = String(s.color || '').replace('#', '');
      const n = parseInt(hex.length === 6 ? hex : '000000', 16);
      const lum = ((n >> 16) & 255) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114;
      if (lum > 225 && sw >= totalW * 0.72 && sh >= totalH * 0.72) {
        bgIds.push(s.i);
      }
    }
    if (bgIds.length) {
      this.studio.set_params(new Uint32Array(bgIds), JSON.stringify({ hidden: true }));
      this._syncFromWasm();
      this.onLog(`Hid ${bgIds.length} full-canvas background shape(s) — open fabric restored.`, 'ok');
    } else {
      this.onLog('No full-canvas white background layers detected. Click any shape eye icon 👁 in Layers to hide manually.', 'info');
    }
    return bgIds.length;
  }

  async openBytes(bytes, fileName) {
    if (!this.initialized) await this.init();
    if (!this.studio) return;
    const isRaster = /\.(png|jpe?g|webp|bmp|gif)$/i.test(fileName);
    this._setOverlay(true, isRaster && this.autoRemoveBg
      ? `Removing solid paper background & tracing ${fileName}…`
      : `Opening ${fileName} in ZigZag Studio…`);
    await new Promise((r) => setTimeout(r, 20));
    try {
      let loadBytes = bytes;
      let loadName = fileName;
      let strippedBg = false;
      if (isRaster && this.autoRemoveBg) {
        const res = await this._stripSolidBackgroundFromImage(bytes, fileName);
        loadBytes = res.bytes;
        loadName = res.fileName;
        strippedBg = res.stripped;
      }

      this.studio.open(loadBytes, loadName);
      // Preserve real file base name in document settings
      const cleanTitle = fileName.replace(/\.[a-z0-9]+$/i, '');
      try { this.studio.set_settings(JSON.stringify({ name: cleanTitle, remove_overlaps: true, group_colors: true })); } catch {}

      let spacedCount = 0;
      if (isRaster && this.autoCommercialDensity) {
        spacedCount = this._applyCommercialDensity(0.46);
      }

      this.selected = [];
      this.penPoints = [];
      this._syncFromWasm(true);
      this.fitToHoop();
      this.onLog(
        `Opened ${fileName} (${this.shapes.length} shapes, ${(this.plan?.stitches || 0).toLocaleString()} stitches${strippedBg ? ', solid BG removed' : ''}${spacedCount ? `, ${spacedCount} fills tuned to 0.46 mm commercial spacing` : ''}).`,
        'ok'
      );
    } catch (err) {
      this.onLog(`ZigZag could not open ${fileName}: ${err.message}`, 'err');
    } finally {
      this._setOverlay(false);
    }
  }

  async loadFromConverterJob(job, force = false) {
    if (!this.initialized) await this.init();
    if (!this.studio || !job) return;
    if (!force && this.lastLoadedJobId === job.jobId && this.shapes.length > 0) return;

    // IMPORTANT: Always prefer the clean masked raster/SVG input (`job.files.input`) rather than the
    // stitch-preview `.svg` (which contains a hoop background rect & dashed jump lines!).
    const targetUrl = job.files?.input || job.files?.pes || job.files?.dst;
    if (!targetUrl) return;
    const ext = (targetUrl.match(/\.([a-z0-9]+)$/i)?.[1] || 'png').toLowerCase();
    const loadName = `${job.baseName || 'design'}.${ext}`;

    this._setOverlay(true, `Loading ${loadName} into ZigZag Editor…`);
    try {
      const r = await fetch(targetUrl);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      let bytes = new Uint8Array(await r.arrayBuffer());
      let cleanName = loadName;
      if (['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif'].includes(ext) && this.autoRemoveBg) {
        const res = await this._stripSolidBackgroundFromImage(bytes, loadName);
        bytes = res.bytes;
        cleanName = res.fileName;
      }
      this.studio.open(bytes, cleanName);
      if (job.options?.hoop) {
        const m = String(job.options.hoop).match(/(\d+)\s*[x×]\s*(\d+)/i);
        if (m) {
          this.studio.set_settings(JSON.stringify({ hoop: [Number(m[1]), Number(m[2])] }));
        }
      }
      if (job.options?.fabric) {
        try { this.studio.set_settings(JSON.stringify({ fabric: job.options.fabric })); } catch {}
      }
      try { this.studio.set_settings(JSON.stringify({ name: job.baseName || 'design', remove_overlaps: true, group_colors: true })); } catch {}
      if (['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif'].includes(ext) && this.autoCommercialDensity) {
        this._applyCommercialDensity(0.46);
      }
      this.lastLoadedJobId = job.jobId;
      this.selected = [];
      this._syncFromWasm(true);
      this.fitToHoop();
      this.onLog(`Loaded ${cleanName} into ZigZag Editor (${this.shapes.length} editable shapes).`, 'ok');
    } catch (err) {
      this.onLog(`Could not load job into ZigZag Editor: ${err.message}`, 'err');
    } finally {
      this._setOverlay(false);
    }
  }

  _callTool(name, args) {
    try {
      const r = JSON.parse(this.studio.run_tool(name, JSON.stringify(args)));
      if (r.error) {
        this.onLog(`ZigZag ${name}: ${r.text}`, 'warn');
        return null;
      }
      this._syncFromWasm();
      return r.text;
    } catch (err) {
      this.onLog(`ZigZag ${name} error: ${err.message}`, 'err');
      return null;
    }
  }

  _runPathfinder(op) {
    if (this.selected.length < 2) {
      this.onLog('Select at least 2 shapes (Shift+Click) to use Pathfinder.', 'warn');
      return;
    }
    this._callTool('combine_shapes', { objects: this.selected, op });
    this.selected = [];
    this._renderInspector();
    this.draw();
  }

  _duplicateSelected() {
    if (!this.selected.length) return;
    try {
      const added = Array.from(this.studio.duplicate(new Uint32Array(this.selected), 4, 4));
      this.selected = added;
      this._syncFromWasm();
    } catch {}
  }

  _deleteSelected() {
    if (!this.selected.length) return;
    try {
      this.studio.delete(new Uint32Array(this.selected));
      this.selected = [];
      this._syncFromWasm();
    } catch {}
  }

  _exportDirect(ext) {
    try {
      const bytes = this.studio.export(ext);
      downloadBytes(bytes, `${this.settings.name || 'design'}.${ext}`);
      this.onLog(`Exported ${this.settings.name || 'design'}.${ext} directly from ZigZag WASM.`, 'ok');
    } catch (err) {
      this.onLog(`Export .${ext} failed: ${err.message}`, 'err');
    }
  }

  async saveAndSyncToStudio() {
    if (!this.studio || !this.plan || !this.plan.stitches) {
      this.onLog('Add or open a design with stitches before exporting.', 'warn');
      return;
    }
    this._setOverlay(true, 'Optimizing commercial DST, generating color files & syncing mockups…');
    try {
      const dst = this.studio.export('dst');
      let pes = null, jef = null, vp3 = null;
      try { pes = this.studio.export('pes'); } catch {}
      try { jef = this.studio.export('jef'); } catch {}
      try { vp3 = this.studio.export('vp3'); } catch {}
      const svgText = this.studio.to_svg();

      // Render crisp transparent stitch preview PNG for 3D Garment Studio, Merch Studio & Runway!
      const previewDataUrl = this._renderTransparentPreviewPng(1024);

      const colors = (this.plan.blocks || []).map((b) => ({ hex: b.color, stitches: b.stitches }));
      const hoopStr = `${Math.round(this.settings.hoop[0])}x${Math.round(this.settings.hoop[1])}`;

      const resp = await fetch('/api/save-editor-design', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: this.settings.name || 'zigzag_design',
          dstBase64: bytesToBase64(dst),
          pesBase64: pes ? bytesToBase64(pes) : '',
          jefBase64: jef ? bytesToBase64(jef) : '',
          vp3Base64: vp3 ? bytesToBase64(vp3) : '',
          svgText,
          previewDataUrl,
          colors,
          hoop: hoopStr,
          fabric: this.settings.fabric || 'standard',
          minStitch: 0.6,
          commercialOptimize: true,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) throw new Error(data.error || 'Save failed');

      const job = data.result;
      this.lastLoadedJobId = job.jobId;
      this.lastSavedJob = job;
      this.onSavedToStudio(job);
      this.onLog(
        `Saved & optimized ${job.files.dstName} (${job.stats.stitches.toLocaleString()} stitches, DST Quality ${job.dstQuality?.score}/10) — synced to 3D Studio, Merch & Runway!`,
        'ok'
      );

      // Show built-in True-Color DST Verification & Download Modal with exact color stops + format chooser
      this._renderExportModal(job);
    } catch (err) {
      this.onLog(`Save/Optimize error: ${err.message}`, 'err');
    } finally {
      this._setOverlay(false);
    }
  }

  _renderExportModal(job) {
    const modal = this.root.querySelector('#zzExportModal');
    if (!modal || !job) return;
    const q = job.dstQuality || {};
    const cols = job.stats?.colors || [];
    const scoreClass = q.score >= 8.5 ? 'ok' : (q.score >= 7.0 ? 'warn' : 'err');
    modal.classList.remove('hidden');
    modal.innerHTML = `
      <div class="zz-exp-card">
        <div class="zz-pop-head">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <strong>✓ Export Ready &amp; Synced to Mockups</strong>
            <span class="zz-issue-pill ${scoreClass}">DST Quality ${q.score ?? '—'} / 10 · ${q.grade || 'Verified'}</span>
          </div>
          <button type="button" class="zz-btn" id="zzCloseExpModal">✕ Close</button>
        </div>

        <div class="zz-exp-grid">
          <div class="zz-exp-preview">
            <img src="${job.files.preview}" alt="True-color embroidery stitch preview" />
            <div class="zz-exp-kpis">
              <span><b>${(q.stitchCount || job.stats?.stitches || 0).toLocaleString()}</b> stitches</span>
              <span><b>${q.widthMm || 0}×${q.heightMm || 0}</b> mm</span>
              <span><b>${q.under05Pct ?? 0}%</b> micro (&lt;0.5mm)</span>
              <span><b>${q.denseCellsPct ?? 0}%</b> dense (peak ${q.peakDensityPerMm2 ?? 0} st/mm²)</span>
              <span><b>${cols.length}</b> stops · ~${job.stats?.estMinutes || 1} min</span>
            </div>
          </div>

          <div class="zz-exp-right">
            <div class="zz-color-explainer">
              <strong>ℹ Why do online DST checkers (like EmbroidAI) show random colors?</strong>
              <p>Standard Tajima <code>.DST</code> files store <b>stitch moves &amp; stop breaks only</b> (no native RGB palette), so DST-only web viewers paint Stop 1 green, Stop 2 red, Stop 3 blue, etc. Your <b>exact colors are preserved</b> in <code>.PES</code> / <code>.JEF</code> / <code>.VP3</code>, in the <code>.EDR</code> + <code>.INF</code> + Thread Chart inside the <b>DST Color Pack ZIP</b>, and as Extended <code>TC:</code> headers inside <code>.DST</code>.</p>
            </div>

            <div class="zz-exp-stops">
              ${cols.map((c) => `
                <div class="zz-exp-stop-row">
                  <span class="zz-mono">#${String(c.index).padStart(2, '0')}</span>
                  <span class="zz-dot" style="background:${c.hex};"></span>
                  <span class="zz-layer-name">${c.name}</span>
                  <span class="muted">${c.madeira}</span>
                  <span class="zz-mono">${(c.stitches || 0).toLocaleString()} st</span>
                </div>
              `).join('')}
            </div>

            <div class="zz-exp-actions">
              ${job.files.colorPackZip ? `<a class="zz-btn zz-btn-primary" href="${job.files.colorPackZip}?download=1" download="${job.files.colorPackZipName}">🎨 Download DST + Color Pack (.ZIP)</a>` : ''}
              ${job.files.pes ? `<a class="zz-btn zz-btn-accent" href="${job.files.pes}?download=1" download="${job.files.pesName}">🧵 True-Color .PES</a>` : ''}
              <a class="zz-btn" href="${job.files.dst}?download=1" download="${job.files.dstName}">⬇ Machine .DST</a>
              ${job.files.jef ? `<a class="zz-btn" href="${job.files.jef}?download=1" download="${job.files.jefName}">⬇ .JEF</a>` : ''}
              ${job.files.vp3 ? `<a class="zz-btn" href="${job.files.vp3}?download=1" download="${job.files.vp3Name}">⬇ .VP3</a>` : ''}
              ${job.files.chart ? `<a class="zz-btn" href="${job.files.chart}?download=1" download="${job.files.chartName}">📄 Thread Chart</a>` : ''}
            </div>
          </div>
        </div>
      </div>
    `;
    modal.querySelector('#zzCloseExpModal')?.addEventListener('click', () => {
      modal.classList.add('hidden');
    });
  }

  _renderTransparentPreviewPng(size = 1024) {
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    const b = this.plan?.bounds;
    if (!b) return c.toDataURL('image/png');
    const [x0, y0, x1, y1] = b;
    const w = Math.max(1, x1 - x0);
    const h = Math.max(1, y1 - y0);
    const margin = size * 0.08;
    const scale = (size - margin * 2) / Math.max(w, h);
    const ox = size * 0.5 - ((x0 + x1) * 0.5) * scale;
    const oy = size * 0.5 - ((y0 + y1) * 0.5) * scale;

    const blocks = this.plan?.blocks || [];
    const pts = this.stitchPoints;
    const runs = this.stitchRuns;
    const lw = Math.max(1.2, 0.38 * scale);

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let r = 0; r < runs.length; r += 4) {
      const bi = runs[r];
      const first = runs[r + 1];
      const count = runs[r + 2];
      if (count < 2) continue;
      const col = blocks[bi]?.color || '#ffffff';
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath();
      for (let k = 0; k < count; k++) {
        const px = ox + pts[(first + k) * 2] * scale;
        const py = oy + pts[(first + k) * 2 + 1] * scale;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    return c.toDataURL('image/png');
  }

  _syncFromWasm(resetPlayhead = false) {
    if (!this.studio) return;
    this.shapes = JSON.parse(this.studio.shapes() || '[]');
    this.selected = this.selected.filter((i) => i >= 0 && i < this.shapes.length);
    this.studio.select(new Uint32Array(this.selected));
    this.settings = JSON.parse(this.studio.settings() || '{}');
    this.plan = JSON.parse(this.studio.plan() || '{}');
    this.outlines = this.studio.outlines();
    this.outlineIndex = this.studio.outline_index();
    this.stitchPoints = this.studio.stitch_points();
    this.stitchRuns = this.studio.stitch_runs();

    const total = this.plan?.stitches || 0;
    if (resetPlayhead || !this.playing) {
      this.playhead = total;
    } else {
      this.playhead = Math.min(this.playhead, total);
    }

    this._refreshActivePath();
    this._updateTopbarButtons();
    this._updateBottomStats();
    this._renderInspector();
    if (this.showIssuesPop) this._renderIssuesPopup();
    this.draw();
  }

  _refreshActivePath() {
    this.activePathData = null;
    if (this.tool === 'node' && this.selected.length === 1) {
      try {
        const r = JSON.parse(this.studio.run_tool('get_path', JSON.stringify({ object: this.selected[0] })));
        if (!r.error && r.text) {
          this.activePathData = JSON.parse(r.text);
        }
      } catch {}
    }
  }

  _updateTopbarButtons() {
    const u = this.root.querySelector('#zzUndoBtn');
    const r = this.root.querySelector('#zzRedoBtn');
    if (u) u.disabled = !this.studio.can_undo();
    if (r) r.disabled = !this.studio.can_redo();
    const hasSel = this.selected.length > 0;
    for (const id of ['#zzDupBtn', '#zzDelBtn', '#zzCopyStyleBtn', '#zzPasteStyleBtn']) {
      const b = this.root.querySelector(id);
      if (b) b.disabled = !hasSel;
    }
  }

  _updateBottomStats() {
    const total = this.plan?.stitches || 0;
    const slider = this.root.querySelector('#zzPlaySlider');
    if (slider) {
      slider.max = String(total);
      slider.value = String(this.playhead);
    }
    this._updatePlayUi();

    const b = this.plan?.bounds;
    const wMm = b ? (b[2] - b[0]).toFixed(1) : '0.0';
    const hMm = b ? (b[3] - b[1]).toFixed(1) : '0.0';
    const colors = (this.plan?.blocks || []).length;
    const trims = this.plan?.trims || 0;
    const mins = Math.max(1, Math.round((total / 800) + trims * 0.04));
    const statsEl = this.root.querySelector('#zzDocStats');
    if (statsEl) {
      statsEl.textContent = `${wMm} × ${hMm} mm · ${colors} colors · ${trims} trims · ~${mins} min`;
    }

    const iss = this.plan?.issues || [];
    const issBtn = this.root.querySelector('#zzIssuesBtn');
    if (issBtn) {
      issBtn.className = `zz-issue-pill ${iss.length === 0 ? 'ok' : (iss.some((x) => x.level === 'error') ? 'err' : 'warn')}`;
      issBtn.textContent = iss.length === 0 ? '✓ 0' : `⚠ ${iss.length}`;
    }
  }

  _updatePlayUi() {
    const total = this.plan?.stitches || 0;
    const cnt = this.root.querySelector('#zzPlayCount');
    const slider = this.root.querySelector('#zzPlaySlider');
    const btn = this.root.querySelector('#zzPlayBtn');
    if (cnt) cnt.textContent = `${Math.round(this.playhead).toLocaleString()} / ${total.toLocaleString()}`;
    if (slider) slider.value = String(Math.round(this.playhead));
    if (btn) btn.textContent = this.playing ? '⏸' : '▶';
  }

  _updateZoomUi() {
    const el = this.root.querySelector('#zzZoomVal');
    if (el) el.textContent = `${Math.round((this.pxPerMm / 4.5) * 100)}%`;
  }

  togglePlay() {
    const total = this.plan?.stitches || 0;
    if (!total) return;
    if (this.playing) {
      this.stopPlay();
      return;
    }
    if (this.playhead >= total) this.playhead = 0;
    this.playing = true;
    this._updatePlayUi();
    const step = () => {
      if (!this.playing) return;
      this.playhead = Math.min(total, this.playhead + this.playSpeed);
      this._updatePlayUi();
      this.draw();
      if (this.playhead >= total) {
        this.stopPlay();
      } else {
        this.playRaf = requestAnimationFrame(step);
      }
    };
    this.playRaf = requestAnimationFrame(step);
  }

  stopPlay() {
    this.playing = false;
    if (this.playRaf) cancelAnimationFrame(this.playRaf);
    this.playRaf = null;
    this._updatePlayUi();
  }

  _renderIssuesPopup() {
    const pop = this.root.querySelector('#zzIssuesPop');
    if (!pop) return;
    if (!this.showIssuesPop) {
      pop.classList.add('hidden');
      return;
    }
    const issues = this.plan?.issues || [];
    let fixes = [];
    try { fixes = JSON.parse(this.studio.issue_fixes() || '[]'); } catch {}
    pop.classList.remove('hidden');
    if (issues.length === 0) {
      pop.innerHTML = `<div class="zz-pop-head"><strong>✓ All Embroidery Checks Passed</strong><button type="button" class="zz-btn" id="zzCloseIss">✕</button></div><p class="muted">Zero stitch warnings detected in this document.</p>`;
    } else {
      pop.innerHTML = `
        <div class="zz-pop-head">
          <strong>⚠ Embroidery Checks (${issues.length})</strong>
          <div style="display:flex; gap:6px;">
            <button type="button" class="zz-btn zz-btn-warn" id="zzPopAutoFix">✨ Auto-Fix All</button>
            <button type="button" class="zz-btn" id="zzCloseIss">✕</button>
          </div>
        </div>
        <div class="zz-pop-list">
          ${issues.map((iss, idx) => `
            <div class="zz-iss-row ${iss.level}">
              <div style="min-width:0;">
                <div class="zz-iss-title">${iss.brief || iss.message}</div>
                ${fixes[idx] ? `<div class="muted">${fixes[idx]}</div>` : ''}
              </div>
              ${fixes[idx] ? `<button type="button" class="zz-btn" data-fix-idx="${idx}">Fix</button>` : ''}
            </div>
          `).join('')}
        </div>
      `;
      pop.querySelector('#zzPopAutoFix')?.addEventListener('click', () => {
        this.studio.auto_fix_issues();
        this._syncFromWasm();
      });
      pop.querySelectorAll('[data-fix-idx]').forEach((b) => {
        b.addEventListener('click', () => {
          this.studio.fix_issue(Number(b.dataset.fixIdx));
          this._syncFromWasm();
        });
      });
    }
    pop.querySelector('#zzCloseIss')?.addEventListener('click', () => {
      this.showIssuesPop = false;
      pop.classList.add('hidden');
    });
  }

  // ==================== RIGHT INSPECTOR PANEL ====================
  _renderInspector() {
    const panel = this.root.querySelector('#zzInspector');
    if (!panel || !this.studio) return;

    const selShapes = this.selected.map((i) => this.shapes[i]).filter(Boolean);
    const first = selShapes[0] || null;
    const totalBlocks = (this.plan?.blocks || []).length;
    const trims = this.plan?.trims || 0;

    // Order layers either in document order (top-down) or sewing sequence
    let ordered = this.shapes.map((s) => s);
    if (this.layerTab === 'sequence' && Array.isArray(this.plan?.sew_order) && this.plan.sew_order.length) {
      const seen = new Set();
      ordered = [];
      for (const idx of this.plan.sew_order) {
        if (this.shapes[idx] && !seen.has(idx)) { seen.add(idx); ordered.push(this.shapes[idx]); }
      }
      for (const s of this.shapes) {
        if (!seen.has(s.i)) ordered.push(s);
      }
    } else {
      ordered = [...this.shapes].reverse();
    }

    // Aggregate threads by color
    const threadMap = new Map();
    for (const b of (this.plan?.blocks || [])) {
      const key = b.color.toLowerCase();
      if (!threadMap.has(key)) threadMap.set(key, { hex: key, count: 0, stitches: 0 });
      const t = threadMap.get(key);
      t.count++;
      t.stitches += b.stitches;
    }
    const threads = [...threadMap.values()];

    let schemes = [];
    try {
      const sc = JSON.parse(this.studio.color_schemes('madeira-polyneon') || '{}');
      schemes = sc.schemes || [];
      this._lastSchemeThreads = sc.threads || [];
    } catch {}

    let fonts = [];
    try { fonts = JSON.parse(this.mod.font_families() || '[]'); } catch {}

    const bounds = this._selectedBounds();
    const selW = bounds ? (bounds[2] - bounds[0]).toFixed(1) : '—';
    const selH = bounds ? (bounds[3] - bounds[1]).toFixed(1) : '—';
    const selCx = bounds ? ((bounds[0] + bounds[2]) * 0.5).toFixed(1) : '—';
    const selCy = bounds ? ((bounds[1] + bounds[3]) * 0.5).toFixed(1) : '—';

    panel.innerHTML = `
      <!-- 1. LAYERS / SEQUENCE -->
      <div class="zz-sec">
        <div class="zz-sec-head">
          <div class="zz-tabs">
            <button type="button" class="zz-tab${this.layerTab === 'layers' ? ' active' : ''}" data-ltab="layers">Layers (${this.shapes.length})</button>
            <button type="button" class="zz-tab${this.layerTab === 'sequence' ? ' active' : ''}" data-ltab="sequence">Sequence</button>
          </div>
          <span class="muted" style="font-size:10.5px;">${totalBlocks} stops · ${trims} trims</span>
        </div>
        <div class="zz-layer-list" id="zzLayerList">
          ${ordered.length === 0
            ? `<div class="muted" style="padding:12px;text-align:center;">Empty hoop — click <b>Open File</b> or draw with left tools</div>`
            : ordered.map((s) => {
                const isSel = this.selected.includes(s.i);
                const isOff = s.hidden || s.kind === 'skip';
                return `
                  <div class="zz-layer-row${isSel ? ' selected' : ''}${isOff ? ' is-off' : ''}" data-shape-i="${s.i}">
                    <button type="button" class="zz-eye-btn" data-eye="${s.i}" title="${s.hidden ? 'Show / Enable Thread' : 'Hide / Open Fabric'}">${s.hidden ? '◌' : '👁'}</button>
                    <span class="zz-dot" style="background:${s.color};"></span>
                    <span class="zz-layer-name" title="${s.name || `Shape ${s.i + 1}`}">${s.name || `Shape ${s.i + 1}`}</span>
                    <span class="zz-kind-tag">${s.kind}</span>
                    <button type="button" class="zz-mini-ic" data-move-up="${s.i}" title="Move earlier/up">▲</button>
                    <button type="button" class="zz-mini-ic" data-move-dn="${s.i}" title="Move later/down">▼</button>
                  </div>
                `;
              }).join('')}
        </div>
      </div>

      <!-- 2. STITCH INSPECTOR -->
      <div class="zz-sec">
        <div class="zz-sec-head">
          <span class="zz-sec-title">Stitch ${selShapes.length ? `(${selShapes.length} selected)` : ''}</span>
          ${first ? `<input type="color" id="zzShapeColor" class="part-color-input" value="${first.color}" title="Thread color" />` : ''}
        </div>
        ${!first
          ? `<div class="muted" style="font-size:11.5px;">Click any shape on canvas or in Layers to edit stitch type, density, angle &amp; thread.</div>`
          : `
            <div class="zz-kind-grid">
              ${STITCH_KINDS.map((k) => `
                <button type="button" class="zz-kind-btn${first.kind === k.id ? ' active' : ''}" data-set-kind="${k.id}" title="${k.label}">
                  ${this._iconSvg(k.icon, k.short[0], 15)}
                  <span>${k.short}</span>
                </button>
              `).join('')}
            </div>

            ${first.text ? `
              <div class="zz-form-grid" style="margin-top:8px;">
                <label class="field" style="grid-column:1 / -1;">
                  <span>Lettering Text</span>
                  <input type="text" id="zzTextVal" value="${first.text.text.replace(/"/g, '&quot;')}" />
                </label>
                <label class="field">
                  <span>Font</span>
                  <select id="zzTextFont">
                    ${(fonts.length ? fonts : [first.text.font || 'Bebas Neue']).map((f) => `<option value="${f}"${f === first.text.font ? ' selected' : ''}>${f}</option>`).join('')}
                  </select>
                </label>
                <label class="field">
                  <span>Height (mm)</span>
                  <input type="number" id="zzTextSize" step="1" min="4" max="150" value="${Math.round(first.text.size)}" />
                </label>
              </div>
            ` : ''}

            <div class="zz-form-grid" style="margin-top:8px;">
              <label class="field">
                <span>Spacing (mm)</span>
                <input type="number" id="zzParamSpacing" step="0.02" min="0.15" max="6" value="${Number(first.spacing || 0.42).toFixed(2)}" />
              </label>
              <label class="field">
                <span>Fill Angle (°)</span>
                <input type="number" id="zzParamAngle" step="5" min="-180" max="360" value="${Math.round(first.angle || 0)}" />
              </label>
              <label class="field">
                <span>Stitch Len (mm)</span>
                <input type="number" id="zzParamLen" step="0.2" min="0.6" max="10" value="${Number(first.len || 3.5).toFixed(1)}" />
              </label>
              <label class="field">
                <span>Pull Comp (mm)</span>
                <input type="number" id="zzParamPull" step="0.05" min="0" max="1.5" value="${Number(first.pull || 0.2).toFixed(2)}" />
              </label>
            </div>

            <div class="zz-check-inline">
              <label class="check-item"><input type="checkbox" id="zzParamUnderlay"${first.underlay ? ' checked' : ''} /><span>Underlay</span></label>
              <label class="check-item"><input type="checkbox" id="zzParamTrim"${first.trim ? ' checked' : ''} /><span>Trim After</span></label>
              <label class="check-item"><input type="checkbox" id="zzParamStop"${first.stop ? ' checked' : ''} /><span>Stop After</span></label>
            </div>
          `}
      </div>

      <!-- 3. TRANSFORM -->
      <div class="zz-sec">
        <div class="zz-sec-head"><span class="zz-sec-title">Transform</span></div>
        ${!first
          ? `<div class="muted" style="font-size:11.5px;">Nothing selected.</div>`
          : `
            <div class="zz-form-grid">
              <label class="field"><span>Width (mm)</span><input type="number" id="zzTrW" step="1" value="${selW}" /></label>
              <label class="field"><span>Height (mm)</span><input type="number" id="zzTrH" step="1" value="${selH}" /></label>
              <label class="field"><span>Center X</span><input type="number" id="zzTrX" step="1" value="${selCx}" /></label>
              <label class="field"><span>Center Y</span><input type="number" id="zzTrY" step="1" value="${selCy}" /></label>
            </div>
            <div class="zz-btn-row" style="margin-top:8px;">
              <button type="button" class="zz-btn" id="zzRot90Btn">↻ 90°</button>
              <button type="button" class="zz-btn" id="zzFlipHBtn">⇄ Flip H</button>
              <button type="button" class="zz-btn" id="zzFlipVBtn">⇅ Flip V</button>
              <button type="button" class="zz-btn" id="zzFitSelCenterBtn">◎ Center</button>
            </div>
          `}
      </div>

      <!-- 4. THREADS & RECOLOR -->
      <div class="zz-sec">
        <div class="zz-sec-head"><span class="zz-sec-title">Threads (${threads.length})</span></div>
        <div class="zz-thread-list">
          ${threads.length === 0
            ? `<div class="muted" style="font-size:11.5px;">No stitched threads yet.</div>`
            : threads.map((t) => `
                <div class="zz-thread-row">
                  <input type="color" class="part-color-input" data-recolor-from="${t.hex}" value="${t.hex}" title="Swap this thread across entire design" />
                  <span class="zz-mono">${t.hex.toUpperCase()}</span>
                  <span class="muted" style="margin-left:auto;">${t.count}× · ${t.stitches.toLocaleString()} st</span>
                </div>
              `).join('')}
        </div>
        ${schemes.length ? `
          <div class="zz-schemes-row">
            ${schemes.slice(0, 5).map((sc, idx) => `
              <button type="button" class="zz-scheme-chip" data-scheme-idx="${idx}" title="Apply ${sc.name} Madeira colorway">
                <span>${sc.name}</span>
              </button>
            `).join('')}
          </div>
        ` : ''}
      </div>

      <!-- 5. DOCUMENT -->
      <div class="zz-sec">
        <div class="zz-sec-head"><span class="zz-sec-title">Document</span></div>
        <div class="zz-form-grid">
          <label class="field">
            <span>Fabric</span>
            <select id="zzDocFabric">
              ${this.fabrics.map((f) => `<option value="${f.id}"${f.id === this.settings.fabric ? ' selected' : ''}>${f.name}</option>`).join('')}
            </select>
          </label>
          <label class="field">
            <span>Hoop (mm)</span>
            <select id="zzDocHoop">
              ${(() => {
                const cur = `${Math.round(this.settings.hoop[0])}x${Math.round(this.settings.hoop[1])}`;
                const list = HOOP_PRESETS.includes(cur) ? HOOP_PRESETS : [cur, ...HOOP_PRESETS];
                return list.map((h) => `<option value="${h}"${h === cur ? ' selected' : ''}>${h.replace('x', ' × ')} mm</option>`).join('');
              })()}
            </select>
          </label>
        </div>
        <div class="zz-cloth-row">
          <span class="muted" style="font-size:11px;">Cloth:</span>
          ${CLOTH_SWATCHES.map((hex) => `
            <button type="button" class="zz-cloth-dot${hex.toLowerCase() === String(this.settings.cloth || '').toLowerCase() ? ' active' : ''}" data-cloth="${hex}" style="background:${hex};"></button>
          `).join('')}
        </div>
        <div class="zz-check-inline" style="margin-top:8px;">
          <label class="check-item"><input type="checkbox" id="zzDocOverlaps"${this.settings.remove_overlaps ? ' checked' : ''} /><span>Remove Overlaps</span></label>
          <label class="check-item"><input type="checkbox" id="zzDocGroupColors"${this.settings.group_colors ? ' checked' : ''} /><span>Group Colors</span></label>
        </div>
        <div class="zz-btn-row" style="margin-top:8px;">
          <button type="button" class="zz-btn" id="zzStripBgShapesBtn" title="Hide any full-canvas white background layer">🧹 Strip White BG</button>
          <button type="button" class="zz-btn" id="zzCommDensityBtn" title="Set all dense fills to commercial 0.46 mm spacing">⚙ 0.46mm Density</button>
        </div>
      </div>
    `;

    this._wireInspectorEvents(panel, schemes);
  }

  _wireInspectorEvents(panel, schemes) {
    panel.querySelectorAll('[data-ltab]').forEach((b) => {
      b.addEventListener('click', () => { this.layerTab = b.dataset.ltab; this._renderInspector(); });
    });

    panel.querySelectorAll('.zz-layer-row').forEach((row) => {
      row.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        const i = Number(row.dataset.shapeI);
        if (e.shiftKey) {
          this.selected = this.selected.includes(i) ? this.selected.filter((x) => x !== i) : [...this.selected, i];
        } else {
          this.selected = [i];
        }
        this.studio.select(new Uint32Array(this.selected));
        this._refreshActivePath();
        this._updateTopbarButtons();
        this._renderInspector();
        this.draw();
      });
    });

    panel.querySelectorAll('[data-eye]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const i = Number(btn.dataset.eye);
        const s = this.shapes[i];
        if (!s) return;
        this.studio.set_params(new Uint32Array([i]), JSON.stringify({ hidden: !s.hidden }));
        this._syncFromWasm();
      });
    });

    panel.querySelectorAll('[data-move-up]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const i = Number(btn.dataset.moveUp);
        const target = this.layerTab === 'sequence' ? Math.max(0, i - 1) : Math.min(this.shapes.length - 1, i + 1);
        if (target !== i) this._callTool('move_object', { object: i, to: target });
      });
    });
    panel.querySelectorAll('[data-move-dn]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const i = Number(btn.dataset.moveDn);
        const target = this.layerTab === 'sequence' ? Math.min(this.shapes.length - 1, i + 1) : Math.max(0, i - 1);
        if (target !== i) this._callTool('move_object', { object: i, to: target });
      });
    });

    // Stitch params
    const applyParams = (patch) => {
      if (!this.selected.length) return;
      this.studio.set_params(new Uint32Array(this.selected), JSON.stringify(patch));
      this._syncFromWasm();
    };
    panel.querySelector('#zzShapeColor')?.addEventListener('change', (e) => applyParams({ color: e.target.value }));
    panel.querySelectorAll('[data-set-kind]').forEach((b) => {
      b.addEventListener('click', () => applyParams({ kind: b.dataset.setKind }));
    });
    panel.querySelector('#zzParamSpacing')?.addEventListener('change', (e) => applyParams({ spacing: Number(e.target.value) }));
    panel.querySelector('#zzParamAngle')?.addEventListener('change', (e) => applyParams({ angle: Number(e.target.value) }));
    panel.querySelector('#zzParamLen')?.addEventListener('change', (e) => applyParams({ len: Number(e.target.value) }));
    panel.querySelector('#zzParamPull')?.addEventListener('change', (e) => applyParams({ pull: Number(e.target.value) }));
    panel.querySelector('#zzParamUnderlay')?.addEventListener('change', (e) => applyParams({ underlay: e.target.checked }));
    panel.querySelector('#zzParamTrim')?.addEventListener('change', (e) => applyParams({ trim: e.target.checked }));
    panel.querySelector('#zzParamStop')?.addEventListener('change', (e) => applyParams({ stop: e.target.checked }));

    // Lettering text updates
    const updateText = () => {
      if (this.selected.length !== 1) return;
      try {
        this.studio.set_text(this.selected[0], JSON.stringify({
          text: panel.querySelector('#zzTextVal')?.value,
          font: panel.querySelector('#zzTextFont')?.value,
          size: Number(panel.querySelector('#zzTextSize')?.value || 14),
        }));
        this._syncFromWasm();
      } catch {}
    };
    panel.querySelector('#zzTextVal')?.addEventListener('change', updateText);
    panel.querySelector('#zzTextFont')?.addEventListener('change', updateText);
    panel.querySelector('#zzTextSize')?.addEventListener('change', updateText);

    // Transform controls
    panel.querySelector('#zzTrW')?.addEventListener('change', (e) => this._callTool('transform_objects', { objects: this.selected, width_mm: Number(e.target.value) }));
    panel.querySelector('#zzTrH')?.addEventListener('change', (e) => this._callTool('transform_objects', { objects: this.selected, height_mm: Number(e.target.value) }));
    const moveToCenter = () => {
      const x = Number(panel.querySelector('#zzTrX')?.value);
      const y = Number(panel.querySelector('#zzTrY')?.value);
      if (!Number.isNaN(x) && !Number.isNaN(y)) {
        this._callTool('transform_objects', { objects: this.selected, move_to_mm: [x, y] });
      }
    };
    panel.querySelector('#zzTrX')?.addEventListener('change', moveToCenter);
    panel.querySelector('#zzTrY')?.addEventListener('change', moveToCenter);
    panel.querySelector('#zzRot90Btn')?.addEventListener('click', () => this._callTool('transform_objects', { objects: this.selected, rotate_deg: 90 }));
    panel.querySelector('#zzFlipHBtn')?.addEventListener('click', () => this._callTool('transform_objects', { objects: this.selected, mirror: 'horizontal' }));
    panel.querySelector('#zzFlipVBtn')?.addEventListener('click', () => this._callTool('transform_objects', { objects: this.selected, mirror: 'vertical' }));
    panel.querySelector('#zzFitSelCenterBtn')?.addEventListener('click', () => {
      this._callTool('align_objects', { objects: this.selected, align: 'center', to: 'hoop' });
      this._callTool('align_objects', { objects: this.selected, align: 'middle', to: 'hoop' });
    });

    // Global thread recolor & color schemes
    panel.querySelectorAll('[data-recolor-from]').forEach((inp) => {
      inp.addEventListener('change', (e) => {
        try {
          this.studio.recolor(JSON.stringify([inp.dataset.recolorFrom]), JSON.stringify([e.target.value]));
          this._syncFromWasm();
        } catch {}
      });
    });
    panel.querySelectorAll('[data-scheme-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sc = schemes[Number(btn.dataset.schemeIdx)];
        if (sc && this._lastSchemeThreads?.length === sc.threads.length) {
          this.studio.recolor(JSON.stringify(this._lastSchemeThreads), JSON.stringify(sc.threads));
          this._syncFromWasm();
        }
      });
    });

    // Document settings
    const setDoc = (patch) => {
      try {
        this.studio.set_settings(JSON.stringify(patch));
        this._syncFromWasm();
      } catch {}
    };
    panel.querySelector('#zzDocFabric')?.addEventListener('change', (e) => setDoc({ fabric: e.target.value }));
    panel.querySelector('#zzDocHoop')?.addEventListener('change', (e) => {
      const [w, h] = e.target.value.split('x').map(Number);
      setDoc({ hoop: [w, h] });
      this.fitToHoop();
    });
    panel.querySelectorAll('[data-cloth]').forEach((b) => {
      b.addEventListener('click', () => setDoc({ cloth: b.dataset.cloth }));
    });
    panel.querySelector('#zzDocOverlaps')?.addEventListener('change', (e) => setDoc({ remove_overlaps: e.target.checked }));
    panel.querySelector('#zzDocGroupColors')?.addEventListener('change', (e) => setDoc({ group_colors: e.target.checked }));
    panel.querySelector('#zzStripBgShapesBtn')?.addEventListener('click', () => this._stripBackgroundShapes());
    panel.querySelector('#zzCommDensityBtn')?.addEventListener('click', () => {
      const n = this._applyCommercialDensity(0.46);
      this._syncFromWasm();
      this.onLog(n ? `Tuned ${n} fill shape(s) to commercial 0.46 mm spacing.` : 'All fill shapes already have >= 0.46 mm spacing.', 'ok');
    });
  }

  // ==================== CANVAS COORDINATES & DIRECT MANIPULATION ====================
  fitToHoop() {
    const wrap = this.root.querySelector('#zzCanvasWrap');
    if (!wrap) return;
    const w = wrap.clientWidth || 760;
    const h = wrap.clientHeight || 560;
    const [hw, hh] = this.settings.hoop || [100, 100];
    this.pxPerMm = Math.min((w - 72) / hw, (h - 72) / hh);
    this.panX = 0;
    this.panY = 0;
    this._updateZoomUi();
    this.draw();
  }

  resize() {
    if (!this.initialized) return;
    this.draw();
  }

  _screenToMm(sx, sy) {
    const canvas = this.root.querySelector('#zzCanvas');
    const cx = canvas.clientWidth * 0.5 + this.panX;
    const cy = canvas.clientHeight * 0.5 + this.panY;
    return [(sx - cx) / this.pxPerMm, (sy - cy) / this.pxPerMm];
  }

  _mmToScreen(mx, my) {
    const canvas = this.root.querySelector('#zzCanvas');
    const cx = canvas.clientWidth * 0.5 + this.panX;
    const cy = canvas.clientHeight * 0.5 + this.panY;
    return [cx + mx * this.pxPerMm, cy + my * this.pxPerMm];
  }

  _shapeBounds(i) {
    return this.shapes[i]?.bounds || null;
  }

  _selectedBounds() {
    if (!this.selected.length) return null;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const i of this.selected) {
      const s = this.shapes[i];
      if (!s?.bounds) continue;
      x0 = Math.min(x0, s.bounds[0]);
      y0 = Math.min(y0, s.bounds[1]);
      x1 = Math.max(x1, s.bounds[2]);
      y1 = Math.max(y1, s.bounds[3]);
    }
    return x0 < x1 ? [x0, y0, x1, y1] : null;
  }

  _hitHandle(sx, sy) {
    const b = this._selectedBounds();
    if (!b) return null;
    const [x0, y0, x1, y1] = b;
    const corners = [
      { id: 'tl', pt: this._mmToScreen(x0, y0), anchor: [x1, y1] },
      { id: 'tr', pt: this._mmToScreen(x1, y0), anchor: [x0, y1] },
      { id: 'bl', pt: this._mmToScreen(x0, y1), anchor: [x1, y0] },
      { id: 'br', pt: this._mmToScreen(x1, y1), anchor: [x0, y0] },
    ];
    for (const c of corners) {
      if (Math.hypot(sx - c.pt[0], sy - c.pt[1]) <= 9) return c;
    }
    const rotPt = this._mmToScreen((x0 + x1) * 0.5, y0);
    if (Math.hypot(sx - rotPt[0], sy - (rotPt[1] - 22)) <= 9) {
      return { id: 'rot', center: [(x0 + x1) * 0.5, (y0 + y1) * 0.5] };
    }
    return null;
  }

  _bindCanvasEvents() {
    const canvas = this.root.querySelector('#zzCanvas');
    const getPos = (e) => {
      const r = canvas.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const [sx, sy] = getPos(e);
      const [mx, my] = this._screenToMm(sx, sy);
      const factor = e.deltaY < 0 ? 1.14 : 1 / 1.14;
      this.pxPerMm = Math.max(0.8, Math.min(30, this.pxPerMm * factor));
      const cx = canvas.clientWidth * 0.5;
      const cy = canvas.clientHeight * 0.5;
      this.panX = sx - cx - mx * this.pxPerMm;
      this.panY = sy - cy - my * this.pxPerMm;
      this._updateZoomUi();
      this.draw();
    }, { passive: false });

    canvas.addEventListener('pointerdown', (e) => {
      const [sx, sy] = getPos(e);
      const [mx, my] = this._screenToMm(sx, sy);

      // Middle click or Hand tool or Spacebar -> Pan
      if (e.button === 1 || this.tool === 'hand' || this.spaceDown) {
        this.dragState = { type: 'pan', startX: sx, startY: sy, origPanX: this.panX, origPanY: this.panY };
        canvas.setPointerCapture(e.pointerId);
        return;
      }
      if (e.button !== 0) return;

      // Text tool: click to place embroidery lettering
      if (this.tool === 'text') {
        const txt = prompt('Enter embroidery lettering text:', 'Little Lines');
        if (txt && txt.trim()) {
          let font = '';
          try { font = JSON.parse(this.mod.font_families() || '[]')[0] || ''; } catch {}
          try {
            const idx = this.studio.add_text(txt.trim(), font, 14, 'satin', this.drawColor, mx, my);
            this.selected = [idx];
            this.setTool('select');
            this._syncFromWasm();
          } catch (err) {
            this.onLog(`Lettering error: ${err.message}`, 'warn');
          }
        }
        return;
      }

      // Pen tool: click points to draw polygon / stitch path
      if (this.tool === 'pen') {
        if (this.penPoints.length >= 3) {
          const [fx, fy] = this._mmToScreen(this.penPoints[0][0], this.penPoints[0][1]);
          if (Math.hypot(sx - fx, sy - fy) < 10) {
            this._commitPenPath(true);
            return;
          }
        }
        this.penPoints.push([mx, my]);
        this.draw();
        return;
      }

      // Draw shape tools (rect / ellipse / line)
      if (this.tool === 'rect' || this.tool === 'ellipse' || this.tool === 'line') {
        this.dragState = { type: 'draw', shape: this.tool, x0: mx, y0: my, x1: mx, y1: my };
        canvas.setPointerCapture(e.pointerId);
        return;
      }

      // Direct Select / Node edit tool
      if (this.tool === 'node') {
        if (this.activePathData && this.selected.length === 1) {
          for (let si = 0; si < (this.activePathData.subpaths || []).length; si++) {
            const pts = this.activePathData.subpaths[si].points || [];
            for (let pi = 0; pi < pts.length; pi++) {
              const [px, py] = this._mmToScreen(pts[pi].at_mm[0], pts[pi].at_mm[1]);
              if (Math.hypot(sx - px, sy - py) <= 9) {
                this.dragState = { type: 'node', subpath: si + 1, point: pi + 1, curMm: [mx, my] };
                canvas.setPointerCapture(e.pointerId);
                return;
              }
            }
          }
        }
        // Otherwise pick shape to edit its nodes
        const hit = this.studio.hit(mx, my, 4 / this.pxPerMm);
        this.selected = hit >= 0 ? [hit] : [];
        this.studio.select(new Uint32Array(this.selected));
        this._refreshActivePath();
        this._renderInspector();
        this.draw();
        return;
      }

      // Select tool: check transform handles first
      const handle = this._hitHandle(sx, sy);
      if (handle) {
        if (handle.id === 'rot') {
          const startAng = Math.atan2(my - handle.center[1], mx - handle.center[0]);
          this.dragState = { type: 'rotate', center: handle.center, startAng, curDeg: 0 };
        } else {
          this.dragState = { type: 'scale', anchor: handle.anchor, startMm: [mx, my], curMm: [mx, my] };
        }
        canvas.setPointerCapture(e.pointerId);
        return;
      }

      // Hit-test shape directly inside WASM
      const hit = this.studio.hit(mx, my, 5 / this.pxPerMm);
      if (hit >= 0) {
        if (e.shiftKey) {
          this.selected = this.selected.includes(hit) ? this.selected.filter((x) => x !== hit) : [...this.selected, hit];
        } else if (!this.selected.includes(hit)) {
          this.selected = [hit];
        }
        this.studio.select(new Uint32Array(this.selected));
        this._updateTopbarButtons();
        this._renderInspector();
        this.dragState = { type: 'move', startMm: [mx, my], dx: 0, dy: 0 };
        canvas.setPointerCapture(e.pointerId);
        this.draw();
      } else {
        this.selected = [];
        this.studio.select(new Uint32Array([]));
        this._updateTopbarButtons();
        this._renderInspector();
        this.draw();
      }
    });

    canvas.addEventListener('dblclick', () => {
      if (this.tool === 'pen' && this.penPoints.length >= 2) {
        this._commitPenPath(false);
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      const [sx, sy] = getPos(e);
      const [mx, my] = this._screenToMm(sx, sy);
      const hud = this.root.querySelector('#zzCanvasHud');
      if (hud) hud.textContent = `${mx.toFixed(1)}, ${my.toFixed(1)} mm`;

      if (!this.dragState) return;
      if (this.dragState.type === 'pan') {
        this.panX = this.dragState.origPanX + (sx - this.dragState.startX);
        this.panY = this.dragState.origPanY + (sy - this.dragState.startY);
        this.draw();
      } else if (this.dragState.type === 'move') {
        this.dragState.dx = mx - this.dragState.startMm[0];
        this.dragState.dy = my - this.dragState.startMm[1];
        this.draw();
      } else if (this.dragState.type === 'scale') {
        this.dragState.curMm = [mx, my];
        this.draw();
      } else if (this.dragState.type === 'rotate') {
        const ang = Math.atan2(my - this.dragState.center[1], mx - this.dragState.center[0]);
        this.dragState.curDeg = ((ang - this.dragState.startAng) * 180) / Math.PI;
        this.draw();
      } else if (this.dragState.type === 'draw') {
        this.dragState.x1 = mx;
        this.dragState.y1 = my;
        this.draw();
      } else if (this.dragState.type === 'node') {
        this.dragState.curMm = [mx, my];
        this.draw();
      }
    });

    const endDrag = (e) => {
      if (!this.dragState) return;
      const ds = this.dragState;
      this.dragState = null;
      try { canvas.releasePointerCapture(e.pointerId); } catch {}

      if (ds.type === 'move' && (Math.abs(ds.dx) > 0.2 || Math.abs(ds.dy) > 0.2)) {
        this.studio.transform(new Uint32Array(this.selected), 1, 0, 0, 1, ds.dx, ds.dy);
        this._syncFromWasm();
      } else if (ds.type === 'scale') {
        const [ax, ay] = ds.anchor;
        const d0x = ds.startMm[0] - ax, d0y = ds.startMm[1] - ay;
        const d1x = ds.curMm[0] - ax, d1y = ds.curMm[1] - ay;
        if (Math.abs(d0x) > 0.5 && Math.abs(d0y) > 0.5) {
          const sx = Math.max(0.15, Math.min(6, d1x / d0x));
          const sy = Math.max(0.15, Math.min(6, d1y / d0y));
          this.studio.transform(new Uint32Array(this.selected), sx, 0, 0, sy, ax * (1 - sx), ay * (1 - sy));
          this._syncFromWasm();
        }
      } else if (ds.type === 'rotate' && Math.abs(ds.curDeg) > 1) {
        this._callTool('transform_objects', { objects: this.selected, rotate_deg: ds.curDeg });
      } else if (ds.type === 'draw') {
        this._commitDrawnShape(ds);
      } else if (ds.type === 'node' && this.selected.length === 1) {
        this._callTool('edit_path', {
          object: this.selected[0],
          edits: [{ op: 'move', subpath: ds.subpath, point: ds.point, at_mm: ds.curMm }],
        });
      }
      this.draw();
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    window.addEventListener('resize', () => {
      if (this.initialized) this.draw();
    });
  }

  _commitDrawnShape(ds) {
    const w = Math.abs(ds.x1 - ds.x0);
    const h = Math.abs(ds.y1 - ds.y0);
    if (w < 1.5 && h < 1.5) return;
    const cx = (ds.x0 + ds.x1) * 0.5;
    const cy = (ds.y0 + ds.y1) * 0.5;
    let svg = '';
    if (ds.shape === 'rect') {
      svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w.toFixed(2)} ${h.toFixed(2)}"><rect x="0" y="0" width="${w.toFixed(2)}" height="${h.toFixed(2)}" fill="${this.drawColor}"/></svg>`;
    } else if (ds.shape === 'ellipse') {
      svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w.toFixed(2)} ${h.toFixed(2)}"><ellipse cx="${(w / 2).toFixed(2)}" cy="${(h / 2).toFixed(2)}" rx="${(w / 2).toFixed(2)}" ry="${(h / 2).toFixed(2)}" fill="${this.drawColor}"/></svg>`;
    } else if (ds.shape === 'line') {
      const minX = Math.min(ds.x0, ds.x1), minY = Math.min(ds.y0, ds.y1);
      const vw = Math.max(1, w), vh = Math.max(1, h);
      svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw.toFixed(2)} ${vh.toFixed(2)}"><line x1="${(ds.x0 - minX).toFixed(2)}" y1="${(ds.y0 - minY).toFixed(2)}" x2="${(ds.x1 - minX).toFixed(2)}" y2="${(ds.y1 - minY).toFixed(2)}" stroke="${this.drawColor}" stroke-width="2.2" fill="none"/></svg>`;
    }
    if (svg) {
      try {
        const added = Array.from(this.studio.add_svg(svg, cx, cy, Math.max(1, w)));
        this.selected = added;
        this.setTool('select');
        this._syncFromWasm();
      } catch (err) {
        this.onLog(`Draw shape error: ${err.message}`, 'warn');
      }
    }
  }

  _commitPenPath(closed) {
    const pts = this.penPoints;
    this.penPoints = [];
    if (pts.length < 2) return;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of pts) {
      x0 = Math.min(x0, x); y0 = Math.min(y0, y);
      x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
    const w = Math.max(2, x1 - x0);
    const h = Math.max(2, y1 - y0);
    const d = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${(x - x0).toFixed(2)} ${(y - y0).toFixed(2)}`).join(' ') + (closed ? ' Z' : '');
    const style = closed ? `fill="${this.drawColor}"` : `fill="none" stroke="${this.drawColor}" stroke-width="2.0"`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w.toFixed(2)} ${h.toFixed(2)}"><path d="${d}" ${style}/></svg>`;
    try {
      const added = Array.from(this.studio.add_svg(svg, (x0 + x1) * 0.5, (y0 + y1) * 0.5, w));
      this.selected = added;
      this.setTool('select');
      this._syncFromWasm();
    } catch (err) {
      this.onLog(`Pen path error: ${err.message}`, 'warn');
    }
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      if (!this.root.closest('.view.active')) return;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;

      if (e.code === 'Space') { this.spaceDown = true; return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) { if (this.studio.redo()) this._syncFromWasm(); }
        else { if (this.studio.undo()) this._syncFromWasm(); }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        if (this.studio.redo()) this._syncFromWasm();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        this._duplicateSelected();
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (this.selected.length) { e.preventDefault(); this._deleteSelected(); }
        return;
      }
      if (e.key === 'Enter' && this.tool === 'pen' && this.penPoints.length >= 2) {
        this._commitPenPath(false);
        return;
      }
      if (e.key === 'Escape') {
        this.penPoints = [];
        this.setTool('select');
        return;
      }
      const keyMap = { v: 'select', a: 'node', p: 'pen', r: 'rect', e: 'ellipse', l: 'line', t: 'text', h: 'hand' };
      const t = keyMap[e.key.toLowerCase()];
      if (t && !e.ctrlKey && !e.metaKey) this.setTool(t);
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') this.spaceDown = false;
    });
  }

  // ==================== 60 FPS CANVAS RENDERER ====================
  draw() {
    const canvas = this.root.querySelector('#zzCanvas');
    const wrap = this.root.querySelector('#zzCanvasWrap');
    if (!canvas || !wrap) return;
    const w = wrap.clientWidth || 760;
    const h = wrap.clientHeight || 540;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    }

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Dark studio workspace backdrop
    ctx.fillStyle = '#141620';
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.5 + this.panX;
    const cy = h * 0.5 + this.panY;
    const s = this.pxPerMm;
    const [hw, hh] = this.settings.hoop || [100, 100];

    // 1. Embroidery Hoop & Cloth Surface
    ctx.save();
    ctx.translate(cx, cy);
    const hx = -(hw * 0.5) * s;
    const hy = -(hh * 0.5) * s;
    const hpw = hw * s;
    const hph = hh * s;

    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 24;
    ctx.fillStyle = this.settings.cloth || '#f4f1ea';
    ctx.beginPath();
    if (this.settings.hoop_shape === 'round' || this.settings.hoop_shape === 'oval') {
      ctx.ellipse(0, 0, hpw * 0.5, hph * 0.5, 0, 0, Math.PI * 2);
    } else {
      ctx.roundRect(hx, hy, hpw, hph, 12);
    }
    ctx.fill();
    ctx.shadowBlur = 0;

    // Subtle 10mm grid inside hoop
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(120, 120, 140, 0.14)';
    ctx.lineWidth = 1;
    const stepMm = 10;
    for (let gx = -Math.floor(hw / 20) * 10; gx <= hw / 2; gx += stepMm) {
      ctx.beginPath(); ctx.moveTo(gx * s, hy); ctx.lineTo(gx * s, hy + hph); ctx.stroke();
    }
    for (let gy = -Math.floor(hh / 20) * 10; gy <= hh / 2; gy += stepMm) {
      ctx.beginPath(); ctx.moveTo(hx, gy * s); ctx.lineTo(hx + hpw, gy * s); ctx.stroke();
    }
    // Hoop center crosshair
    ctx.strokeStyle = 'rgba(139, 92, 246, 0.22)';
    ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(6, 0); ctx.moveTo(0, -6); ctx.lineTo(0, 6); ctx.stroke();
    ctx.restore();

    // Inner stitchable hoop frame border
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    // 2. Render Design in Active View Mode (Shapes | Thread | Stitch Lines)
    if (this.viewMode === 'shapes') {
      this._drawShapes(ctx, s);
    } else {
      this._drawStitches(ctx, s, this.viewMode === 'lines');
    }

    // 3. Selection Bounding Box & Interactive Transform Handles
    const selB = this._selectedBounds();
    if (selB && this.tool === 'select') {
      let [x0, y0, x1, y1] = selB;
      if (this.dragState?.type === 'move') {
        x0 += this.dragState.dx; x1 += this.dragState.dx;
        y0 += this.dragState.dy; y1 += this.dragState.dy;
      }
      ctx.strokeStyle = '#a855f7';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x0 * s, y0 * s, (x1 - x0) * s, (y1 - y0) * s);

      // 4 corner resize handles + top rotate knob
      const pts = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]];
      ctx.fillStyle = '#ffffff';
      for (const [px, py] of pts) {
        ctx.fillRect(px * s - 4, py * s - 4, 8, 8);
        ctx.strokeRect(px * s - 4, py * s - 4, 8, 8);
      }
      const rx = ((x0 + x1) * 0.5) * s;
      const ry = y0 * s - 22;
      ctx.beginPath(); ctx.moveTo(rx, y0 * s); ctx.lineTo(rx, ry); ctx.stroke();
      ctx.beginPath(); ctx.arc(rx, ry, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }

    // 4. Direct Node Editing Overlay
    if (this.tool === 'node' && this.activePathData) {
      for (let si = 0; si < (this.activePathData.subpaths || []).length; si++) {
        const sub = this.activePathData.subpaths[si];
        const pts = sub.points || [];
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        pts.forEach((p, pi) => {
          const isDragged = this.dragState?.type === 'node' && this.dragState.subpath === si + 1 && this.dragState.point === pi + 1;
          const [px, py] = isDragged ? this.dragState.curMm : p.at_mm;
          if (pi === 0) ctx.moveTo(px * s, py * s);
          else ctx.lineTo(px * s, py * s);
        });
        if (sub.closed) ctx.closePath();
        ctx.stroke();

        pts.forEach((p, pi) => {
          const isDragged = this.dragState?.type === 'node' && this.dragState.subpath === si + 1 && this.dragState.point === pi + 1;
          const [px, py] = isDragged ? this.dragState.curMm : p.at_mm;
          ctx.fillStyle = isDragged ? '#a855f7' : '#ffffff';
          ctx.strokeStyle = '#0284c7';
          ctx.lineWidth = 1.5;
          ctx.fillRect(px * s - 4, py * s - 4, 8, 8);
          ctx.strokeRect(px * s - 4, py * s - 4, 8, 8);
        });
      }
    }

    // 5. Active Draw Preview (Rect / Ellipse / Line / Pen)
    if (this.dragState?.type === 'draw') {
      const ds = this.dragState;
      ctx.strokeStyle = this.drawColor;
      ctx.fillStyle = `${this.drawColor}44`;
      ctx.lineWidth = 2;
      if (ds.shape === 'rect') {
        ctx.fillRect(Math.min(ds.x0, ds.x1) * s, Math.min(ds.y0, ds.y1) * s, Math.abs(ds.x1 - ds.x0) * s, Math.abs(ds.y1 - ds.y0) * s);
        ctx.strokeRect(Math.min(ds.x0, ds.x1) * s, Math.min(ds.y0, ds.y1) * s, Math.abs(ds.x1 - ds.x0) * s, Math.abs(ds.y1 - ds.y0) * s);
      } else if (ds.shape === 'ellipse') {
        ctx.beginPath();
        ctx.ellipse(((ds.x0 + ds.x1) * 0.5) * s, ((ds.y0 + ds.y1) * 0.5) * s, Math.abs(ds.x1 - ds.x0) * 0.5 * s, Math.abs(ds.y1 - ds.y0) * 0.5 * s, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
      } else {
        ctx.beginPath(); ctx.moveTo(ds.x0 * s, ds.y0 * s); ctx.lineTo(ds.x1 * s, ds.y1 * s); ctx.stroke();
      }
    }
    if (this.penPoints.length) {
      ctx.strokeStyle = this.drawColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      this.penPoints.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x * s, y * s) : ctx.lineTo(x * s, y * s)));
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      for (const [x, y] of this.penPoints) {
        ctx.beginPath(); ctx.arc(x * s, y * s, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    }

    ctx.restore();
  }

  _drawShapes(ctx, s) {
    const out = this.outlines;
    const idx = this.outlineIndex;
    const byObj = new Map();
    for (let k = 0; k < idx.length; k += 4) {
      const oi = idx[k], first = idx[k + 1], count = idx[k + 2], closed = idx[k + 3];
      if (!byObj.has(oi)) byObj.set(oi, []);
      byObj.get(oi).push({ first, count, closed });
    }
    for (const sh of this.shapes) {
      if (sh.hidden) continue;
      const rings = byObj.get(sh.i) || [];
      if (!rings.length) continue;
      ctx.save();
      ctx.beginPath();
      for (const r of rings) {
        for (let p = 0; p < r.count; p++) {
          const x = out[(r.first + p) * 2] * s;
          const y = out[(r.first + p) * 2 + 1] * s;
          if (p === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        if (r.closed) ctx.closePath();
      }
      if (sh.geom === 'fill' && sh.kind !== 'skip') {
        ctx.fillStyle = sh.color;
        ctx.globalAlpha = 0.86;
        ctx.fill(sh.evenodd ? 'evenodd' : 'nonzero');
      }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = this.selected.includes(sh.i) ? '#a855f7' : (sh.geom === 'stroke' ? sh.color : 'rgba(15,23,42,0.45)');
      ctx.lineWidth = sh.geom === 'stroke' ? Math.max(1.5, (sh.width || 1.5) * s) : (this.selected.includes(sh.i) ? 2 : 0.9);
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawStitches(ctx, s, lineMode) {
    const blocks = this.plan?.blocks || [];
    const pts = this.stitchPoints;
    const runs = this.stitchRuns;
    const limit = Math.max(0, Math.round(this.playhead));
    let drawn = 0;
    let lastX = null, lastY = null;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const threadW = lineMode ? Math.max(0.9, 0.16 * s) : Math.max(1.2, 0.36 * s);

    for (let r = 0; r < runs.length; r += 4) {
      if (drawn >= limit) break;
      const bi = runs[r];
      const first = runs[r + 1];
      const count = runs[r + 2];
      const col = blocks[bi]?.color || '#222222';
      const take = Math.min(count, limit - drawn);

      if (take > 0) {
        const sx0 = pts[first * 2] * s;
        const sy0 = pts[first * 2 + 1] * s;
        // Show dashed jump/trim travel lines in Stitch Lines mode
        if (lineMode && lastX !== null) {
          ctx.save();
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
          ctx.lineWidth = 0.8;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(lastX, lastY);
          ctx.lineTo(sx0, sy0);
          ctx.stroke();
          ctx.restore();
        }

        if (take >= 2) {
          // Soft 3D thread depth shadow in Thread mode
          if (!lineMode) {
            ctx.strokeStyle = 'rgba(0,0,0,0.22)';
            ctx.lineWidth = threadW + 0.7;
            ctx.beginPath();
            for (let k = 0; k < take; k++) {
              const px = pts[(first + k) * 2] * s + 0.5;
              const py = pts[(first + k) * 2 + 1] * s + 0.7;
              if (k === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.stroke();
          }

          // Primary thread stroke
          ctx.strokeStyle = col;
          ctx.lineWidth = threadW;
          ctx.beginPath();
          for (let k = 0; k < take; k++) {
            const px = pts[(first + k) * 2] * s;
            const py = pts[(first + k) * 2 + 1] * s;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();

          // Specular silk highlight ridge in Thread mode
          if (!lineMode && s >= 3) {
            ctx.strokeStyle = shadeHex(col, 42);
            ctx.lineWidth = Math.max(0.5, threadW * 0.28);
            ctx.globalAlpha = 0.45;
            ctx.stroke();
            ctx.globalAlpha = 1;
          }

          // Needle entry points in Stitch Lines mode when zoomed in
          if (lineMode && s >= 4.5) {
            ctx.fillStyle = '#0f172a';
            for (let k = 0; k < take; k++) {
              ctx.fillRect(pts[(first + k) * 2] * s - 1, pts[(first + k) * 2 + 1] * s - 1, 2, 2);
            }
          }
        }

        lastX = pts[(first + take - 1) * 2] * s;
        lastY = pts[(first + take - 1) * 2 + 1] * s;
        drawn += take;
      }
    }

    // Virtual live needle indicator during playback scrubbing
    if (limit < (this.plan?.stitches || 0) && lastX !== null) {
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(lastX, lastY, 6, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}
