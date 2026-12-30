import { Garment3DStudio } from './modules/garment3d/Garment3DStudio.js';
import { MerchMockupStudio } from './modules/merch/MerchMockupStudio.js';
import { RegionSegmenter } from './modules/shared/RegionSegmenter.js';
import { ZigZagWebEditor } from './modules/zigzag-editor/ZigZagWebEditor.js';
import { ProModeStudio, applyProPixelPipeline, renderProductionSpecCard, countTotalProControls } from './modules/pro-digitizer/ProModeStudio.js';

const $ = (id) => document.getElementById(id);

const RASTER_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp']);

const state = {
  files: [],
  fileMeta: new Map(), // file -> { thumbUrl, width, height }
  capabilities: { machines: [], fabrics: [], version: '0.1.28' },
  currentJob: null,
  previewMode: 'embroidery', // 'original' | 'embroidery' | 'parts'
  zoom: 1,
  previewImgObj: null,
  studioAvailable: false,
  segmenter: new RegionSegmenter(),
  segmentedSourceKey: null,
  partsDirty: false,
  hoveredRegionId: -1,
  selectedRegionId: -1,
};

const BUILTIN_PRESETS = [
  { name: 'Left Chest Logo (Commercial DST)', desc: '100×100 mm · Commercial DST · Standard Twill · Tatami', opts: { machine: 'commercial-dst', hoop: '100x100', fabric: 'standard', fillStyle: 'tatami', hat: false, overSewn: false } },
  { name: 'Structured Cap Front (3D / Buckram)', desc: '130×60 mm · Cap Order · Structured Cap · Fewer Trims', opts: { machine: 'commercial-dst', hoop: '130x60', fabric: 'structured-cap', fillStyle: 'tatami', hat: true, overSewn: true } },
  { name: 'Unstructured Dad Hat', desc: '110×55 mm · Cap Order · Thin Cap · Pull Comp 0.25', opts: { machine: 'commercial-dst', hoop: '110x55', fabric: 'thin-cap', fillStyle: 'tatami', hat: true, pullComp: '0.25' } },
  { name: 'Jacket Back Large (Tajima)', desc: '280×280 mm · Tajima TMEZ-SC · Standard Twill', opts: { machine: 'tajima-tmez-sc', hoop: '280x280', fabric: 'standard', fillStyle: 'tatami', hat: false } },
  { name: 'Polo / Athletic Knit', desc: '100×100 mm · Performance Knit · Strong Underlay', opts: { machine: 'commercial-dst', hoop: '100x100', fabric: 'performance-knit', fillStyle: 'tatami', fillUnderlay: 'walk+rows' } },
  { name: 'Photo Thread Painting (8 Colors)', desc: '150×150 mm · Thread Painting Fill · 8 Colors Simplify', opts: { machine: 'commercial-dst', hoop: '150x150', fabric: 'standard', fillStyle: 'thread-painting', maxColors: 8 } },
  { name: 'Towel / Terry High Pile', desc: '130×180 mm · High Pile · Strong Underlay', opts: { machine: 'commercial-dst', hoop: '130x180', fabric: 'pile', fillStyle: 'tatami' } },
  { name: 'Leather / Vinyl Patch', desc: '100×100 mm · Leather Preset · Open Density', opts: { machine: 'commercial-dst', hoop: '100x100', fabric: 'leather', fillStyle: 'tatami' } },
];

function getExt(name) {
  const i = name.lastIndexOf('.');
  return i >= 0 ? name.slice(i).toLowerCase() : '';
}

function formatBytes(n) {
  if (!n) return '0 B';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function addLog(msg, level = 'info') {
  const list = $('logList');
  const row = document.createElement('div');
  row.className = `log-row ${level}`;
  const ts = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  row.innerHTML = `<span class="log-dot">●</span><span>[${ts}] ${msg}</span>`;
  list.prepend(row);
}

// ------------------------------------------------ Navigation
function switchView(viewId) {
  document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
  const target = $(`view-${viewId}`);
  if (target) target.classList.add('active');

  document.querySelectorAll('.nav-pill, .side-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === viewId);
  });

  if (viewId === 'history') loadHistory();
  if (viewId === 'presets') renderPresets();
  if (viewId === 'batch') renderBatchView();
  if (viewId === 'zigzageditor') openZigZagEditor();
  if (viewId === 'dashboard') updateMockupDashboard(state.currentJob);
  if (viewId === 'garment3d') openGarment3DStudio();
  if (viewId === 'merch') openMerchStudio();
  if (viewId === 'runway') syncEmbroideryToRunway(state.currentJob, true);
}

document.querySelectorAll('[data-view]').forEach((btn) => {
  btn.addEventListener('click', () => switchView(btn.dataset.view));
});

// ------------------------------------------------ Engine Health & Capabilities
async function initEngine() {
  const pill = $('engineStatus');
  try {
    const [hRes, cRes] = await Promise.all([fetch('/api/health'), fetch('/api/capabilities')]);
    const health = await hRes.json();
    const caps = await cRes.json();
    state.capabilities = caps;
    state.studioAvailable = Boolean(health.studioExists);

    if (health.cliExists) {
      pill.className = 'status-pill ok';
      pill.innerHTML = `<span class="dot"></span><span>Engine Ready ${caps.version || 'v0.1.28'}</span>`;
    } else {
      pill.className = 'status-pill err';
      pill.innerHTML = `<span class="dot"></span><span>ZigZag CLI Missing</span>`;
    }

    // In-app ZigZag Web Editor works everywhere (both localhost & Render), so keep button visible!
    if ((health.llmConfigured || health.qwenConfigured) && $('qwenKeyBadge')) {
      $('qwenKeyBadge').textContent = 'Server Key Active';
    }
    if (health.defaultLlmBaseUrl && $('llmBaseUrl') && !$('llmBaseUrl').value) {
      $('llmBaseUrl').value = health.defaultLlmBaseUrl;
    }

    populateMachinesAndFabrics();
    addLog(`Loaded ${caps.machines.length} machines and ${caps.fabrics.length} fabric presets from ZigZag.`, 'ok');

    // Deep-link support from LittleLine homepage (/studio?tab=...&preset=...)
    const q = new URLSearchParams(window.location.search);
    const reqPreset = q.get('preset');
    if (reqPreset === 'cap') {
      const capPreset = BUILTIN_PRESETS.find((p) => /Structured Cap/i.test(p.name));
      if (capPreset) applyPreset(capPreset);
    }
    const reqTab = q.get('tab');
    if (reqTab && ['converter', 'zigzageditor', 'dashboard', 'garment3d', 'merch', 'runway', 'batch', 'settings', 'history', 'presets'].includes(reqTab)) {
      switchView(reqTab);
    }
  } catch (err) {
    pill.className = 'status-pill err';
    pill.innerHTML = `<span class="dot"></span><span>Server Offline</span>`;
    addLog(`Failed to connect to engine: ${err.message}`, 'err');
  }
}

function populateMachinesAndFabrics() {
  const mSel = $('machine');
  const fSel = $('fabric');
  mSel.innerHTML = '';
  fSel.innerHTML = '';

  const machines = state.capabilities.machines || [];
  // Put commercial DST machines first for convenience
  const sorted = [...machines].sort((a, b) => {
    if (a.id === 'commercial-dst') return -1;
    if (b.id === 'commercial-dst') return 1;
    if (a.format === 'dst' && b.format !== 'dst') return -1;
    if (b.format === 'dst' && a.format !== 'dst') return 1;
    return a.name.localeCompare(b.name);
  });

  for (const m of sorted) {
    const opt = document.createElement('option');
    opt.value = m.id;
    opt.textContent = `${m.name} (.${m.format.toUpperCase()})`;
    if (m.id === 'commercial-dst') opt.selected = true;
    mSel.appendChild(opt);
  }
  $('machineCountTag').textContent = `${sorted.length} machines`;

  for (const f of state.capabilities.fabrics || []) {
    const opt = document.createElement('option');
    opt.value = f.id;
    opt.textContent = f.name;
    if (f.id === 'standard') opt.selected = true;
    fSel.appendChild(opt);
  }

  updateHoopsForMachine();
}

function updateHoopsForMachine(preferredHoop) {
  const mId = $('machine').value;
  const machine = (state.capabilities.machines || []).find((m) => m.id === mId);
  const hSel = $('hoopPreset');
  const prev = preferredHoop || hSel.value;
  hSel.innerHTML = '';

  const hoops = machine && machine.hoops.length > 0
    ? machine.hoops
    : ['100x100', '130x180', '200x200', '200x300', '300x400'];

  for (const h of hoops) {
    const opt = document.createElement('option');
    opt.value = h;
    opt.textContent = `${h.replace('x', ' × ')} mm`;
    hSel.appendChild(opt);
  }
  const customOpt = document.createElement('option');
  customOpt.value = 'custom';
  customOpt.textContent = 'Custom W×H mm…';
  hSel.appendChild(customOpt);

  if (prev && hoops.includes(prev)) {
    hSel.value = prev;
    $('customHoopField').classList.add('hidden');
  } else if (preferredHoop && preferredHoop !== 'custom') {
    hSel.value = 'custom';
    $('customHoop').value = preferredHoop;
    $('customHoopField').classList.remove('hidden');
  } else if (hoops.includes('100x100')) {
    hSel.value = '100x100';
    $('customHoopField').classList.add('hidden');
  }
}

$('machine').addEventListener('change', () => updateHoopsForMachine());
$('hoopPreset').addEventListener('change', () => {
  $('customHoopField').classList.toggle('hidden', $('hoopPreset').value !== 'custom');
});

// ------------------------------------------------ File Upload & Preview
function addFiles(fileList) {
  for (const f of fileList) {
    state.files.push(f);
    if (RASTER_EXT.has(getExt(f.name))) {
      const url = URL.createObjectURL(f);
      const img = new Image();
      img.onload = () => {
        state.fileMeta.set(f, { thumbUrl: url, width: img.naturalWidth, height: img.naturalHeight, img });
        if (state.files[0] === f) {
          state.previewImgObj = img;
          state.segmentedSourceKey = null;
          state.partsDirty = false;
          ensureRegionsSegmented(img, `${f.name}:${f.size}`);
          updateOriginalPreview();
          $('editPartsQuickBtn').disabled = false;
        }
        renderQueue();
      };
      img.src = url;
    } else {
      state.fileMeta.set(f, { thumbUrl: null, width: null, height: null, img: null });
    }
  }
  addLog(`Loaded ${fileList.length} file(s): ${[...fileList].map((f) => f.name).join(', ')}`, 'ok');
  renderQueue();
}

function renderQueue() {
  const list = $('queueList');
  $('queueCount').textContent = state.files.length;
  $('convertBtn').disabled = state.files.length === 0;

  if (state.files.length === 0) {
    $('selectedEmpty').classList.remove('hidden');
    list.classList.add('hidden');
    state.previewImgObj = null;
    return;
  }
  $('selectedEmpty').classList.add('hidden');
  list.classList.remove('hidden');
  list.innerHTML = '';

  state.files.forEach((f, idx) => {
    const meta = state.fileMeta.get(f) || {};
    const dims = meta.width ? ` · ${meta.width} × ${meta.height} px` : '';
    const row = document.createElement('div');
    row.className = 'sel-row';
    row.innerHTML = `
      <div class="sel-left">
        ${meta.thumbUrl ? `<img class="sel-thumb" src="${meta.thumbUrl}" alt="" />` : '<div class="sel-thumb" style="display:grid;place-items:center;">🧵</div>'}
        <div style="min-width:0;">
          <div class="sel-name">${f.name}</div>
          <div class="sel-meta">${formatBytes(f.size)}${dims}</div>
        </div>
      </div>
      <button type="button" class="btn-danger-link" data-rm="${idx}">✕</button>
    `;
    row.querySelector('[data-rm]').addEventListener('click', () => {
      state.files.splice(idx, 1);
      renderQueue();
    });
    list.appendChild(row);
  });
}

function renderBatchView() {
  const box = $('batchList');
  if (state.files.length === 0) {
    box.innerHTML = '<p class="muted">No files in queue. Drop multiple files in the Converter tab first.</p>';
    return;
  }
  box.innerHTML = '';
  state.files.forEach((f) => {
    const row = document.createElement('div');
    row.className = 'sel-row';
    row.innerHTML = `<span>${f.name}</span><span class="muted">${formatBytes(f.size)}</span>`;
    box.appendChild(row);
  });
}

// ------------------------------------------------ In-Browser Image Pre-Processing
function processImageToCanvas(img, maxDim = 1200) {
  let w = img.naturalWidth || img.width;
  let h = img.naturalHeight || img.height;
  if (w > maxDim || h > maxDim) {
    const scale = maxDim / Math.max(w, h);
    w = Math.max(1, Math.round(w * scale));
    h = Math.max(1, Math.round(h * scale));
  }
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  // Contrast
  const contrastPct = Number($('contrast').value);
  if (contrastPct !== 0) {
    const factor = (259 * (contrastPct * 2.55 + 255)) / (255 * (259 - contrastPct * 2.55));
    for (let i = 0; i < data.length; i += 4) {
      data[i] = Math.max(0, Math.min(255, factor * (data[i] - 128) + 128));
      data[i + 1] = Math.max(0, Math.min(255, factor * (data[i + 1] - 128) + 128));
      data[i + 2] = Math.max(0, Math.min(255, factor * (data[i + 2] - 128) + 128));
    }
  }

  // Auto Remove Solid Background (corner flood-fill)
  if ($('removeBg').checked) {
    const tol = Number($('bgTol').value) * 2.2;
    const tolSq = tol * tol;
    const visited = new Uint8Array(w * h);
    const corners = [0, w - 1, (h - 1) * w, h * w - 1];
    let br = 0, bg = 0, bb = 0, cnt = 0;
    for (const idx of corners) {
      const p = idx * 4;
      if (data[p + 3] > 20) { br += data[p]; bg += data[p + 1]; bb += data[p + 2]; cnt++; }
    }
    if (cnt > 0) {
      br /= cnt; bg /= cnt; bb /= cnt;
      const queue = [];
      for (const idx of corners) { visited[idx] = 1; queue.push(idx); }
      let head = 0;
      while (head < queue.length) {
        const cur = queue[head++];
        const p = cur * 4;
        const dr = data[p] - br, dg = data[p + 1] - bg, db = data[p + 2] - bb;
        if (dr * dr + dg * dg + db * db <= tolSq || data[p + 3] < 20) {
          data[p + 3] = 0;
          const x = cur % w, y = (cur - x) / w;
          if (x > 0 && !visited[cur - 1]) { visited[cur - 1] = 1; queue.push(cur - 1); }
          if (x < w - 1 && !visited[cur + 1]) { visited[cur + 1] = 1; queue.push(cur + 1); }
          if (y > 0 && !visited[cur - w]) { visited[cur - w] = 1; queue.push(cur - w); }
          if (y < h - 1 && !visited[cur + w]) { visited[cur + w] = 1; queue.push(cur + w); }
        }
      }
    }
  }

  // Color simplification (k-means thread reduction)
  const maxColors = Number($('maxColors').value);
  if (maxColors >= 2) {
    const samples = [];
    const step = Math.max(1, Math.floor((w * h) / 4000));
    for (let i = 0; i < w * h; i += step) {
      const p = i * 4;
      if (data[p + 3] > 128) samples.push([data[p], data[p + 1], data[p + 2]]);
    }
    if (samples.length > maxColors) {
      const centers = [];
      for (let k = 0; k < maxColors; k++) centers.push([...samples[Math.floor((k * samples.length) / maxColors)]]);
      for (let iter = 0; iter < 6; iter++) {
        const sums = Array.from({ length: maxColors }, () => [0, 0, 0, 0]);
        for (const s of samples) {
          let best = 0, bestD = Infinity;
          for (let k = 0; k < maxColors; k++) {
            const d = (s[0] - centers[k][0]) ** 2 + (s[1] - centers[k][1]) ** 2 + (s[2] - centers[k][2]) ** 2;
            if (d < bestD) { bestD = d; best = k; }
          }
          sums[best][0] += s[0]; sums[best][1] += s[1]; sums[best][2] += s[2]; sums[best][3]++;
        }
        for (let k = 0; k < maxColors; k++) {
          if (sums[k][3] > 0) {
            centers[k][0] = sums[k][0] / sums[k][3];
            centers[k][1] = sums[k][1] / sums[k][3];
            centers[k][2] = sums[k][2] / sums[k][3];
          }
        }
      }
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 128) { data[i + 3] = 0; continue; }
        let best = 0, bestD = Infinity;
        for (let k = 0; k < maxColors; k++) {
          const d = (data[i] - centers[k][0]) ** 2 + (data[i + 1] - centers[k][1]) ** 2 + (data[i + 2] - centers[k][2]) ** 2;
          if (d < bestD) { bestD = d; best = k; }
        }
        data[i] = Math.round(centers[best][0]);
        data[i + 1] = Math.round(centers[best][1]);
        data[i + 2] = Math.round(centers[best][2]);
        data[i + 3] = 255;
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return c;
}

function updateOriginalPreview() {
  if (!state.previewImgObj) return;
  if (state.previewMode === 'original' || !state.currentJob) {
    $('stageEmpty').classList.add('hidden');
    $('stageFrame').classList.remove('hidden');
    $('previewImg').classList.add('hidden');
    const c = $('preparedCanvas');
    c.classList.remove('hidden');
    const useProc = $('enablePreprocess').checked &&
      ($('removeBg').checked || Number($('maxColors').value) >= 2 || Number($('contrast').value) !== 0);
    const out = proStudio.mode === 'pro'
      ? applyProPixelPipeline(state.previewImgObj, proStudio.getProOptions())
      : (useProc ? processImageToCanvas(state.previewImgObj, 640) : (() => {
          const tmp = document.createElement('canvas');
          tmp.width = state.previewImgObj.naturalWidth;
          tmp.height = state.previewImgObj.naturalHeight;
          tmp.getContext('2d').drawImage(state.previewImgObj, 0, 0);
          return tmp;
        })());
    c.width = out.width; c.height = out.height;
    c.getContext('2d').drawImage(out, 0, 0);
    c.style.transform = `scale(${state.zoom})`;
  }
}

function ensureRegionsSegmented(imgObj, sourceKey, force = false) {
  if (!imgObj) return [];
  const mode = $('internalWhiteMode')?.value || 'stitch';
  const bgTol = Number($('bgTol')?.value || 28);
  const maxCols = Number($('maxColors')?.value || 0);
  const removeOuter = $('removeBg')?.checked !== false;
  const key = `${sourceKey}|${bgTol}|${maxCols}|${removeOuter}`;
  if (!force && state.segmentedSourceKey === key && state.segmenter.regions.length > 0) {
    return state.segmenter.getSortedRegions();
  }
  state.segmentedSourceKey = key;
  state.partsDirty = false;
  state.hoveredRegionId = -1;
  state.selectedRegionId = -1;
  const regions = state.segmenter.analyze(imgObj, {
    maxDim: 440,
    bgTolerance: bgTol,
    maxColors: maxCols,
    internalWhiteMode: mode === 'open' ? 'open' : 'stitch',
    removeOuterBg: removeOuter,
  });
  renderPartsEditorLists();
  return regions;
}

function renderPartsCanvas() {
  const pc = $('partsCanvas');
  if (!pc || !state.segmenter.regions.length) return;
  state.segmenter.renderInteractiveCanvas(pc, {
    hoveredId: state.hoveredRegionId,
    selectedId: state.selectedRegionId,
  });
  pc.style.transform = `scale(${state.zoom})`;
}

function renderPartsEditorLists() {
  const colorBox = $('partsColorGroups');
  const regBox = $('partsRegionList');
  const summary = $('partsCountSummary');
  if (!colorBox || !regBox) return;

  const regions = state.segmenter.getSortedRegions();
  const stitchedCount = regions.filter((r) => r.stitched).length;
  const internalCount = regions.filter((r) => r.kind === 'internal-white').length;
  if (summary) {
    summary.textContent = `${stitchedCount}/${regions.length} stitched · ${internalCount} internal`;
  }

  // 1. Thread Color Groups
  colorBox.innerHTML = '';
  const groups = state.segmenter.getColorGroups();
  for (const g of groups) {
    const allStitched = g.stitchedCount === g.regionIds.length;
    const anyStitched = g.stitchedCount > 0;
    const row = document.createElement('div');
    row.className = `part-row${!anyStitched ? ' is-open' : ''}${g.hasInternalWhite ? ' is-internal' : ''}`;
    row.innerHTML = `
      <div class="part-left">
        <input type="color" class="part-color-input" value="${g.hex}" title="Change thread color for this group" />
        <div style="min-width:0;">
          <div class="part-name">${g.hex.toUpperCase()}${g.hasInternalWhite ? ' · Internal' : ''}</div>
          <div class="part-meta">${g.regionIds.length} part(s) · ${g.stitchedCount} stitched</div>
        </div>
      </div>
      <button type="button" class="part-toggle-pill ${anyStitched ? 'stitched' : 'open'}">
        ${allStitched ? '🧵 Thread' : (anyStitched ? '◐ Mixed' : '✂ Open')}
      </button>
    `;
    row.querySelector('.part-color-input').addEventListener('input', (e) => {
      state.segmenter.recolorGroup(g.hex, e.target.value);
      state.partsDirty = true;
      renderPartsCanvas();
      renderPartsEditorLists();
    });
    row.querySelector('.part-toggle-pill').addEventListener('click', () => {
      state.segmenter.setColorGroupStitched(g.hex, !anyStitched);
      state.partsDirty = true;
      renderPartsCanvas();
      renderPartsEditorLists();
    });
    colorBox.appendChild(row);
  }

  // 2. Individual Clickable Regions (Internal white parts listed right at the top!)
  regBox.innerHTML = '';
  for (const r of regions) {
    const activeHex = (r.overrideHex || r.hex).toLowerCase();
    const row = document.createElement('div');
    row.className = `part-row${!r.stitched ? ' is-open' : ''}${r.kind === 'internal-white' ? ' is-internal' : ''}`;
    row.innerHTML = `
      <div class="part-left">
        <input type="color" class="part-color-input" value="${activeHex}" title="Override thread color for ${r.label}" />
        <div style="min-width:0;">
          <div class="part-name">${r.label}</div>
          <div class="part-meta">${r.areaPct}% area · ${activeHex.toUpperCase()}</div>
        </div>
      </div>
      <button type="button" class="part-toggle-pill ${r.stitched ? 'stitched' : 'open'}">
        ${r.stitched ? '🧵 Thread' : '✂ Open'}
      </button>
    `;
    row.addEventListener('mouseenter', () => {
      state.hoveredRegionId = r.id;
      renderPartsCanvas();
    });
    row.addEventListener('mouseleave', () => {
      if (state.hoveredRegionId === r.id) {
        state.hoveredRegionId = -1;
        renderPartsCanvas();
      }
    });
    row.querySelector('.part-color-input').addEventListener('input', (e) => {
      state.segmenter.setRegionColor(r.id, e.target.value);
      state.partsDirty = true;
      renderPartsCanvas();
      renderPartsEditorLists();
    });
    row.querySelector('.part-toggle-pill').addEventListener('click', () => {
      state.segmenter.toggleRegion(r.id);
      state.partsDirty = true;
      renderPartsCanvas();
      renderPartsEditorLists();
    });
    regBox.appendChild(row);
  }
}

async function openPartsEditorMode() {
  // Support editing either currently loaded file OR a previously generated job loaded from History
  if (!state.previewImgObj && state.currentJob?.files?.input && /\.(png|jpe?g|webp|gif|bmp)$/i.test(state.currentJob.files.input)) {
    await new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        state.previewImgObj = img;
        ensureRegionsSegmented(img, state.currentJob.jobId, true);
        resolve();
      };
      img.onerror = resolve;
      img.src = state.currentJob.files.input;
    });
  }
  if (!state.previewImgObj) {
    addLog('Upload a PNG/JPG/WebP image first to edit internal parts and thread colors.', 'warn');
    return;
  }
  if (!state.segmenter.regions.length) {
    ensureRegionsSegmented(state.previewImgObj, state.currentJob?.jobId || 'active', true);
  }
  setPreviewMode('parts');
}

function setPreviewMode(mode) {
  state.previewMode = mode;
  $('modeOriginalBtn').classList.toggle('active', mode === 'original');
  $('modeEmbroideryBtn').classList.toggle('active', mode === 'embroidery');
  $('modePartsBtn')?.classList.toggle('active', mode === 'parts');
  $('partsEditorPanel')?.classList.toggle('hidden', mode !== 'parts');
  if (mode !== 'parts') $('partsHoverTip')?.classList.add('hidden');

  if (mode === 'parts') {
    if (state.previewImgObj) {
      $('stageEmpty').classList.add('hidden');
      $('stageFrame').classList.remove('hidden');
      $('previewImg').classList.add('hidden');
      $('preparedCanvas').classList.add('hidden');
      $('partsCanvas').classList.remove('hidden');
      renderPartsCanvas();
      renderPartsEditorLists();
    }
    return;
  }

  $('partsCanvas')?.classList.add('hidden');

  if (mode === 'original') {
    if (state.previewImgObj) {
      updateOriginalPreview();
    } else if (state.currentJob?.files?.input) {
      $('preparedCanvas').classList.add('hidden');
      $('previewImg').classList.remove('hidden');
      $('previewImg').src = state.currentJob.files.input;
    }
  } else if (state.currentJob?.files?.preview) {
    $('stageEmpty').classList.add('hidden');
    $('stageFrame').classList.remove('hidden');
    $('preparedCanvas').classList.add('hidden');
    $('previewImg').classList.remove('hidden');
    $('previewImg').src = `${state.currentJob.files.preview}?t=${Date.now()}`;
    $('previewImg').style.transform = `scale(${state.zoom})`;
  }
}

const proStudio = new ProModeStudio($('proModeMount'), {
  onModeChange: (mode) => {
    const isPro = mode === 'pro';
    $('convModeStdBtn')?.classList.toggle('active', !isPro);
    $('convModeProBtn')?.classList.toggle('active', isPro);
    $('standardPreprocessCard')?.classList.toggle('hidden', isPro);
    $('standardCheckGrid')?.classList.toggle('hidden', isPro);
    $('standardQuickDetails')?.classList.toggle('hidden', isPro);
    if ($('convModeBadge')) $('convModeBadge').textContent = isPro ? `Pro · ${countTotalProControls()} Controls` : 'Standard';
    if ($('convModeDesc')) {
      $('convModeDesc').textContent = isPro
        ? 'Full commercial digitizer: 120+ stitch, machine, geometry, basting, knockdown & costing controls'
        : 'Fast 1-click commercial conversion with smart defaults';
    }
    if ($('convertBtn')) {
      $('convertBtn').textContent = isPro ? '🎛 Start Pro Conversion (120+ Engine) →' : '▶ Start Conversion →';
    }
    updateOriginalPreview();
  },
  onParamChange: () => {
    if (proStudio?.mode === 'pro') updateOriginalPreview();
  },
  onApplyBaseFields: ({ machine, hoop, fabric }) => {
    if (machine && $('machine')) { $('machine').value = machine; updateHoopsForMachine(hoop); }
    if (fabric && $('fabric')) $('fabric').value = fabric;
  },
  onLog: addLog,
});

if ($('proCtrlCountLbl')) $('proCtrlCountLbl').textContent = `${countTotalProControls()} Controls`;
$('convModeStdBtn')?.addEventListener('click', () => proStudio.setMode('standard'));
$('convModeProBtn')?.addEventListener('click', () => proStudio.setMode('pro'));

function fileToDataUrl(file) {
  const isRaster = RASTER_EXT.has(getExt(file.name));
  const internalMode = $('internalWhiteMode')?.value || 'stitch';

  // 0. Pro Commercial Mode 14-Stage Artwork Pixel Pipeline
  if (isRaster && proStudio.mode === 'pro') {
    const proOpts = proStudio.getProOptions();
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        const conditioned = applyProPixelPipeline(img, proOpts);
        const base = file.name.replace(/\.[^.]+$/, '');
        if (proOpts.proInternalWhiteMode !== 'raw' && (state.partsDirty || proOpts.proInternalWhiteMode === 'open')) {
          const seg = (state.files[0] === file && state.segmenter.regions.length > 0 && state.partsDirty)
            ? state.segmenter
            : new RegionSegmenter();
          if (seg !== state.segmenter || !seg.regions.length) {
            seg.analyze(conditioned, {
              maxDim: 440,
              bgTolerance: Number(proOpts.bgTolerance) || 28,
              maxColors: Number(proOpts.maxPaletteColors) || 0,
              internalWhiteMode: proOpts.proInternalWhiteMode === 'open' ? 'open' : 'stitch',
              removeOuterBg: proOpts.proAutoRemoveBg !== false,
            });
          }
          const maskedUrl = seg.exportMaskedPngDataUrl(Number(proOpts.maxTraceResolution) || 1024);
          resolve({ filename: `${base}.png`, dataUrl: maskedUrl || conditioned.toDataURL('image/png') });
          return;
        }
        resolve({ filename: `${base}.png`, dataUrl: conditioned.toDataURL('image/png') });
      };
      img.onerror = reject;
      img.src = url;
    });
  }

  // 1. If user manually selected internal parts / colors in the Parts Editor for the active file, export exact masked PNG!
  if (isRaster && state.files[0] === file && state.partsDirty && state.segmenter.regions.length > 0) {
    const maskedUrl = state.segmenter.exportMaskedPngDataUrl(1000);
    if (maskedUrl) {
      const base = file.name.replace(/\.[^.]+$/, '');
      return Promise.resolve({ filename: `${base}.png`, dataUrl: maskedUrl });
    }
  }

  // 2. Smart Region Masking when user chose "Stitch Internal White as Thread" or "Leave Internal White Open"
  if (isRaster && $('enablePreprocess').checked && internalMode !== 'raw') {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        const seg = (state.files[0] === file && state.segmenter.regions.length > 0)
          ? state.segmenter
          : new RegionSegmenter();
        if (seg !== state.segmenter || !seg.regions.length) {
          seg.analyze(img, {
            maxDim: 440,
            bgTolerance: Number($('bgTol').value),
            maxColors: Number($('maxColors').value),
            internalWhiteMode: internalMode === 'open' ? 'open' : 'stitch',
            removeOuterBg: $('removeBg').checked,
          });
        } else if (!state.partsDirty) {
          seg.setAllInternalWhite(internalMode !== 'open');
        }
        const maskedUrl = seg.exportMaskedPngDataUrl(1000);
        const base = file.name.replace(/\.[^.]+$/, '');
        resolve({ filename: `${base}.png`, dataUrl: maskedUrl || processImageToCanvas(img, 1200).toDataURL('image/png') });
      };
      img.onerror = reject;
      img.src = url;
    });
  }

  const useProc = isRaster && $('enablePreprocess').checked &&
    ($('removeBg').checked || Number($('maxColors').value) >= 2 || Number($('contrast').value) !== 0);

  if (!useProc) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve({ filename: file.name, dataUrl: reader.result });
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const canvas = processImageToCanvas(img, 1200);
      const base = file.name.replace(/\.[^.]+$/, '');
      resolve({ filename: `${base}.png`, dataUrl: canvas.toDataURL('image/png') });
    };
    img.onerror = reject;
    img.src = url;
  });
}

function collectOptions() {
  const hoopPreset = $('hoopPreset').value;
  const base = {
    conversionMode: proStudio.mode,
    machine: $('machine').value,
    hoop: hoopPreset === 'custom' ? $('customHoop').value.trim() : hoopPreset,
    fabric: $('fabric').value,
    fillStyle: $('fillStyle').value,
    commercialOptimize: $('commercialOptimize') ? $('commercialOptimize').checked : true,
    hat: $('hatMode').checked,
    overSewn: $('overSewn').checked,
    keepOverlaps: $('keepOverlaps').checked,
    generateAllZip: $('generateAllZip').checked,
    pullComp: $('pullComp').value,
    spacing: $('spacing').value,
    maxStitch: $('maxStitch').value,
    fillAngle: $('fillAngle').value,
    fillUnderlay: $('fillUnderlay').value,
    satinUnderlay: $('satinUnderlay').value,
    minStitch: $('minStitch').value,
    lock: $('lockStyle').value,
    stagger: $('stagger').value,
    satinSplit: $('satinSplit').value,
    spm: $('machineSpm').value,
    multiSizes: $('multiSizes').value.trim(),
  };
  if (proStudio.mode === 'pro') {
    const pro = proStudio.getProOptions();
    return {
      ...base,
      ...pro,
      conversionMode: 'pro',
      fillStyle: pro.proFillStyle || base.fillStyle,
      lock: '',
      generateAllZip: true,
    };
  }
  return base;
}

function collectShopLimits() {
  if (proStudio.mode === 'pro') {
    return proStudio.getShopLimitsOverride();
  }
  return {
    enabled: $('enableShopLimits').checked,
    name: $('limName').value,
    narrowestSatin: $('limNarrowSatin').value,
    widestSatin: $('limWideSatin').value,
    smallestFill: $('limSmallFill').value,
    longestJump: $('limLongJump').value,
    thickestThread: $('limThickThread').value,
    hoopRoom: $('limHoopRoom').value,
  };
}

// ------------------------------------------------ Conversion Execution
async function runConversion() {
  if (state.files.length === 0) return;
  $('convertingOverlay').classList.remove('hidden');
  $('convertBtn').disabled = true;

  const opts = collectOptions();
  const shopLimits = collectShopLimits();

  for (let i = 0; i < state.files.length; i++) {
    const f = state.files[i];
    $('convertingText').textContent = `Digitizing ${i + 1}/${state.files.length}: ${f.name}…`;
    addLog(`Starting digitizing for ${f.name} (${opts.machine}, ${opts.hoop} mm, ${opts.fabric})…`, 'info');
    try {
      const prepared = await fileToDataUrl(f);
      const res = await fetch('/api/convert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: prepared.filename,
          dataUrl: prepared.dataUrl,
          options: opts,
          shopLimits,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        addLog(`Error on ${f.name}: ${data.details || data.error}`, 'err');
      } else {
        const job = data.result;
        showResult(job);
        addLog(`Completed ${job.files.dstName} in ${job.durationSec}s — ${job.stats.stitches.toLocaleString()} stitches, ${job.stats.colorCount} colors.`, 'ok');
        if (!job.checkPassed && job.checkText) {
          addLog(`Quality check notes: ${job.checkText.split('\n')[0]}`, 'warn');
        }
      }
    } catch (err) {
      addLog(`Network/conversion error on ${f.name}: ${err.message}`, 'err');
    }
  }

  $('convertingOverlay').classList.add('hidden');
  $('convertBtn').disabled = state.files.length === 0;
}

// Rebuild directly from the interactive Parts Editor (works both for uploaded files AND history jobs!)
async function rebuildFromPartsEditor() {
  if (!state.segmenter.regions.length) return;
  const maskedUrl = state.segmenter.exportMaskedPngDataUrl(1000);
  if (!maskedUrl) return;

  const baseName = state.files[0]
    ? state.files[0].name.replace(/\.[^.]+$/, '')
    : (state.currentJob?.baseName || 'design');
  const opts = collectOptions();
  const shopLimits = collectShopLimits();

  $('convertingOverlay').classList.remove('hidden');
  $('convertingText').textContent = `Re-digitizing selected thread parts for ${baseName}…`;
  $('convertBtn').disabled = true;
  if ($('partsRebuildBtn')) $('partsRebuildBtn').disabled = true;

  try {
    const res = await fetch('/api/convert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        filename: `${baseName}.png`,
        dataUrl: maskedUrl,
        options: opts,
        shopLimits,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      addLog(`Rebuild error: ${data.details || data.error}`, 'err');
    } else {
      const job = data.result;
      showResult(job);
      const q = job.dstQuality;
      addLog(
        `Rebuilt ${job.files.dstName} from selected parts in ${job.durationSec}s — ${job.stats.stitches.toLocaleString()} stitches, ${job.stats.colorCount} colors${q ? `, DST Quality ${q.score}/10 (${q.grade})` : ''}.`,
        'ok'
      );
    }
  } catch (err) {
    addLog(`Network error rebuilding from parts: ${err.message}`, 'err');
  } finally {
    $('convertingOverlay').classList.add('hidden');
    $('convertBtn').disabled = state.files.length === 0;
    if ($('partsRebuildBtn')) $('partsRebuildBtn').disabled = false;
  }
}

function showResult(job) {
  state.currentJob = job;
  state.zoom = 1;
  $('zoomLabel').textContent = '100%';
  setPreviewMode('embroidery');

  // Downloads
  const enableLink = (el, href, dlName) => {
    if (!el) return;
    if (href) {
      el.href = `${href}${dlName ? '?download=1' : ''}`;
      if (dlName) el.download = dlName;
      el.classList.remove('disabled', 'hidden');
    } else {
      el.classList.add('disabled');
    }
  };
  enableLink($('dlDst'), job.files.dst, job.files.dstName);
  enableLink($('dlPes'), job.files.pes, job.files.pesName);
  enableLink($('dlColorPack'), job.files.colorPackZip, job.files.colorPackZipName);
  enableLink($('dlAllZip'), job.files.allZip, job.files.allZipName);
  enableLink($('dlSvg'), job.files.svg, job.files.svgName);
  enableLink($('openWorksheet'), job.files.worksheet, null);

  if (job.files.sizesZip) {
    enableLink($('dlSizesZip'), job.files.sizesZip, job.files.sizesZipName);
  } else {
    $('dlSizesZip').classList.add('hidden');
  }
  $('openStudioBtn').disabled = false;
  $('tryOnGarmentBtn').disabled = !job.files.preview;
  if ($('editPartsQuickBtn')) {
    $('editPartsQuickBtn').disabled = !(state.previewImgObj || (job.files.input && /\.(png|jpe?g|webp|gif|bmp)$/i.test(job.files.input)));
  }
  updateMockupDashboard(job);
  renderProductionSpecCard($('productionSpecCard'), job);
  if (garment3dStudio && garment3dStudio.initialized) {
    garment3dStudio.setJob(job);
  }
  if (merchStudio && merchStudio.initialized) {
    merchStudio.setJob(job);
  }
  syncEmbroideryToRunway(job);

  // Radial gauge + Stitch Statistics
  const st = job.stats || {};
  const stitches = st.stitches || 0;
  $('statStitches').textContent = stitches.toLocaleString();
  const pct = Math.min(1, stitches / 25000);
  $('gaugeArc').style.strokeDashoffset = String(Math.round(314 * (1 - Math.max(0.08, pct))));

  const qb = $('qualityBadge');
  qb.classList.remove('hidden', 'ok', 'warn');
  qb.classList.add(job.checkPassed ? 'ok' : 'warn');
  qb.textContent = job.checkPassed ? '✓' : '!';
  qb.title = job.checkPassed ? 'All stitch checks passed' : (job.checkText || 'Check warnings in Logs tab');

  $('statFabric').textContent = st.fabric || job.options?.fabric || 'Standard';
  $('statDensity').textContent = job.options?.spacing ? `${job.options.spacing} mm` : (job.options?.commercialOptimize !== false ? '0.42 mm (Safe)' : 'Auto');
  $('statColors').textContent = st.colorCount ?? '—';
  $('statSize').textContent = st.widthMm ? `${st.widthMm} × ${st.heightMm} mm` : '—';
  $('statTrims').textContent = st.trims ?? '—';
  $('statTime').textContent = st.estMinutes ? `~ ${st.estMinutes} min` : '—';

  // Built-in Commercial DST Quality Report Strip
  const dqBar = $('dstQualityBar');
  const dq = job.dstQuality;
  if (dqBar && dq) {
    dqBar.classList.remove('hidden');
    const scoreBadge = $('dqScoreBadge');
    scoreBadge.className = `dq-score ${dq.score >= 8.5 ? 'ok' : (dq.score >= 7.0 ? 'warn' : 'critical')}`;
    scoreBadge.textContent = `DST Quality ${dq.score} / 10 · ${dq.grade}`;

    const microCls = dq.under05Pct <= 3 ? 'ok' : (dq.under05Pct <= 8 ? 'warn' : 'critical');
    const densCls = dq.peakDensityPerMm2 <= 4.8 ? 'ok' : (dq.peakDensityPerMm2 <= 6.5 ? 'warn' : 'critical');
    $('dqMetricsRow').innerHTML = `
      <span class="dq-chip ${microCls}">Micro &lt;0.5mm: ${dq.under05Pct}% (${dq.under05})</span>
      <span class="dq-chip ${densCls}">Peak Density: ${dq.peakDensityPerMm2} st/mm² (${dq.denseCellsPct}% dense)</span>
      <span class="dq-chip">Thread: ${dq.threadLengthM} m</span>
      <span class="dq-chip ok">Colors: TC: + .EDR + .INF + .PES</span>
    `;
  } else if (dqBar) {
    dqBar.classList.add('hidden');
  }

  // True Color Palette swatches (with Madeira / Brother thread codes!)
  const swBox = $('colorSwatches');
  swBox.innerHTML = '';
  if (st.colors && st.colors.length > 0) {
    for (const c of st.colors) {
      const dot = document.createElement('span');
      dot.className = 'swatch';
      dot.style.background = c.hex;
      const share = stitches ? Math.round((c.stitches / stitches) * 100) : 0;
      const threadMeta = c.name ? ` · ${c.name} (${c.madeira} / ${c.brother})` : '';
      dot.title = `Stop ${c.index}: ${c.hex.toUpperCase()}${threadMeta} — ${c.stitches.toLocaleString()} stitches (${share}%)`;
      swBox.appendChild(dot);
    }
  } else {
    swBox.innerHTML = '<span class="muted">No color breakdown</span>';
  }

  if (job.files.input && /\.(png|jpe?g|webp|gif|bmp|svg)$/i.test(job.files.input)) {
    $('miniThumb').src = job.files.input;
    $('miniThumb').classList.remove('hidden');
  } else {
    $('miniThumb').classList.add('hidden');
  }

  const optNote = job.dstOptimization
    ? `Cleaned micro-stitches: ${job.dstOptimization.removedMicro}, density-smoothed: ${job.dstOptimization.removedDense}`
    : '';
  $('fullDiagOutput').textContent =
    `=== FILE: ${job.files.dstName} (${formatBytes(job.dstSizeBytes)}) ===\n` +
    (dq ? `=== COMMERCIAL DST QUALITY: ${dq.score}/10 (${dq.grade}) | <0.5mm: ${dq.under05Pct}% | Peak: ${dq.peakDensityPerMm2} st/mm² | ${optNote} ===\n\n` : '\n') +
    `--- ZIGZAG INFO (WITH EMBEDDED TC: COLORS) ---\n${job.infoText || '(none)'}\n\n` +
    `--- ZIGZAG QUALITY CHECK (${job.checkPassed ? 'PASSED' : 'WARNINGS'}) ---\n${job.checkText || 'No issues detected.'}`;
}

// ------------------------------------------------ History & Presets
async function loadHistory() {
  const grid = $('historyGrid');
  grid.innerHTML = '<p class="muted">Loading history…</p>';
  try {
    const res = await fetch('/api/history');
    const data = await res.json();
    if (!data.items || data.items.length === 0) {
      grid.innerHTML = '<p class="muted">No conversions yet.</p>';
      return;
    }
    grid.innerHTML = '';
    for (const item of data.items) {
      const card = document.createElement('div');
      card.className = 'hist-card';
      const st = item.stats || {};
      card.innerHTML = `
        <img class="hist-img" src="${item.files.preview}" alt="" />
        <div class="preset-name">${item.files.dstName}</div>
        <div class="preset-desc">${(st.stitches || 0).toLocaleString()} stitches · ${st.colorCount || '?'} colors · ${formatBytes(item.dstSizeBytes)}</div>
        <div style="margin-top:8px; display:flex; gap:8px;">
          <a class="act-btn act-primary" style="padding:5px 12px; font-size:11px;" href="${item.files.dst}?download=1" download="${item.files.dstName}">⬇ DST</a>
          <button type="button" class="act-btn del-btn" style="padding:5px 10px; font-size:11px;">🗑</button>
        </div>
      `;
      card.addEventListener('click', (e) => {
        if (e.target.closest('a') || e.target.closest('.del-btn')) return;
        state.previewImgObj = null;
        state.segmentedSourceKey = null;
        state.partsDirty = false;
        state.segmenter.regions = [];
        showResult(item);
        switchView('converter');
      });
      card.querySelector('.del-btn').addEventListener('click', async () => {
        await fetch(`/api/history/${item.jobId}`, { method: 'DELETE' });
        loadHistory();
      });
      grid.appendChild(card);
    }
  } catch {
    grid.innerHTML = '<p class="muted">Failed to load history.</p>';
  }
}

function getSavedPresets() {
  try { return JSON.parse(localStorage.getItem('zigzag_custom_presets') || '[]'); } catch { return []; }
}

function applyPreset(p) {
  const o = p.opts || {};
  if (o.machine) { $('machine').value = o.machine; updateHoopsForMachine(o.hoop); }
  if (o.fabric) $('fabric').value = o.fabric;
  if (o.fillStyle) $('fillStyle').value = o.fillStyle;
  $('hatMode').checked = Boolean(o.hat);
  $('overSewn').checked = Boolean(o.overSewn);
  if (o.pullComp !== undefined) $('pullComp').value = o.pullComp;
  if (o.fillUnderlay !== undefined) $('fillUnderlay').value = o.fillUnderlay;
  if (o.maxColors !== undefined) {
    $('maxColors').value = o.maxColors;
    $('colorsLabel').textContent = o.maxColors < 2 ? 'Off' : `${o.maxColors} colors`;
    $('colorsBadge').textContent = o.maxColors;
  }
  addLog(`Applied preset: ${p.name}`, 'ok');
  switchView('converter');
}

function renderPresets() {
  const grid = $('presetsGrid');
  grid.innerHTML = '';
  const all = [...BUILTIN_PRESETS, ...getSavedPresets()];
  for (const p of all) {
    const card = document.createElement('div');
    card.className = 'preset-card';
    card.innerHTML = `<div class="preset-name">☆ ${p.name}</div><div class="preset-desc">${p.desc}</div>`;
    card.addEventListener('click', () => applyPreset(p));
    grid.appendChild(card);
  }
}

$('savePresetBtn').addEventListener('click', () => {
  const name = prompt('Name your custom preset (e.g. "My Tajima Left Chest"):');
  if (!name) return;
  const opts = collectOptions();
  const list = getSavedPresets();
  list.push({ name, desc: `${opts.hoop} mm · ${opts.machine} · ${opts.fabric} · ${opts.fillStyle}`, opts });
  localStorage.setItem('zigzag_custom_presets', JSON.stringify(list));
  renderPresets();
  addLog(`Saved custom preset "${name}".`, 'ok');
});

// ------------------------------------------------ Shop Limits Persistence
function loadShopLimits() {
  try {
    const saved = JSON.parse(localStorage.getItem('zigzag_shop_limits') || 'null');
    if (!saved) return;
    $('enableShopLimits').checked = Boolean(saved.enabled);
    if (saved.name) $('limName').value = saved.name;
    if (saved.narrowestSatin) $('limNarrowSatin').value = saved.narrowestSatin;
    if (saved.widestSatin) $('limWideSatin').value = saved.widestSatin;
    if (saved.smallestFill) $('limSmallFill').value = saved.smallestFill;
    if (saved.longestJump) $('limLongJump').value = saved.longestJump;
    if (saved.thickestThread) $('limThickThread').value = saved.thickestThread;
    if (saved.hoopRoom) $('limHoopRoom').value = saved.hoopRoom;
  } catch {}
}

$('saveLimitsBtn').addEventListener('click', () => {
  localStorage.setItem('zigzag_shop_limits', JSON.stringify(collectShopLimits()));
  addLog('Saved Shop Stitch Limits.', 'ok');
});

$('exportLimitsBtn').addEventListener('click', () => {
  const lim = collectShopLimits();
  const doc = {
    format: 'stitch-limits', version: 1, name: lim.name, units: 'mm',
    limits: {
      narrowest_satin: Number(lim.narrowestSatin),
      widest_satin: Number(lim.widestSatin),
      smallest_fill: Number(lim.smallestFill),
      longest_jump: Number(lim.longestJump),
      thickest_thread: Number(lim.thickestThread),
      hoop_room: Number(lim.hoopRoom),
    },
  };
  const blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'stitch-limits.json';
  a.click();
});

// ------------------------------------------------ Wire Events
const dz = $('dropzone');
$('browseBtn').addEventListener('click', (e) => { e.stopPropagation(); $('fileInput').click(); });
dz.addEventListener('click', () => $('fileInput').click());
dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('dragover'); });
dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
dz.addEventListener('drop', (e) => {
  e.preventDefault(); dz.classList.remove('dragover');
  if (e.dataTransfer?.files?.length) addFiles(e.dataTransfer.files);
});
$('fileInput').addEventListener('change', (e) => {
  if (e.target.files?.length) addFiles(e.target.files);
  e.target.value = '';
});
$('clearQueueBtn').addEventListener('click', () => { state.files = []; renderQueue(); });
$('clearLogBtn').addEventListener('click', () => { $('logList').innerHTML = ''; });

for (const id of ['enablePreprocess', 'removeBg', 'maxColors', 'contrast', 'bgTol', 'internalWhiteMode']) {
  $(id)?.addEventListener('input', () => {
    const mc = Number($('maxColors').value);
    $('colorsLabel').textContent = mc < 2 ? 'Off' : `${mc} colors`;
    $('colorsBadge').textContent = mc;
    $('contrastLabel').textContent = `${$('contrast').value}%`;
    $('contrastBadge').textContent = `${$('contrast').value}%`;
    $('bgTolLabel').textContent = $('bgTol').value;
    $('bgTolBadge').textContent = $('bgTol').value;
    if (state.previewImgObj) {
      ensureRegionsSegmented(state.previewImgObj, state.files[0]?.name || state.currentJob?.jobId || 'active', id !== 'internalWhiteMode');
      if (id === 'internalWhiteMode') {
        state.segmenter.setAllInternalWhite($('internalWhiteMode').value !== 'open');
        renderPartsEditorLists();
      }
      if (state.previewMode === 'parts') renderPartsCanvas();
    }
    updateOriginalPreview();
  });
}

$('modeOriginalBtn').addEventListener('click', () => setPreviewMode('original'));
$('modeEmbroideryBtn').addEventListener('click', () => setPreviewMode('embroidery'));
$('modePartsBtn')?.addEventListener('click', () => openPartsEditorMode());
$('editPartsQuickBtn')?.addEventListener('click', () => openPartsEditorMode());

// Interactive hover & click directly on #partsCanvas to toggle Thread <-> Open Fabric
const partsCanvasEl = $('partsCanvas');
if (partsCanvasEl) {
  const getNormCoords = (e) => {
    const r = partsCanvasEl.getBoundingClientRect();
    return {
      nx: (e.clientX - r.left) / Math.max(1, r.width),
      ny: (e.clientY - r.top) / Math.max(1, r.height),
    };
  };
  partsCanvasEl.addEventListener('mousemove', (e) => {
    const { nx, ny } = getNormCoords(e);
    const reg = state.segmenter.getRegionAt(nx, ny);
    const tip = $('partsHoverTip');
    const newId = reg ? reg.id : -1;
    if (newId !== state.hoveredRegionId) {
      state.hoveredRegionId = newId;
      renderPartsCanvas();
    }
    if (tip) {
      if (reg) {
        tip.textContent = `${reg.label} · ${reg.areaPct}% · ${reg.stitched ? '🧵 Stitched Thread' : '✂ Open Fabric'} (Click to toggle)`;
        tip.classList.remove('hidden');
      } else {
        tip.textContent = 'Outer Background (Open Fabric / Removed)';
        tip.classList.remove('hidden');
      }
    }
  });
  partsCanvasEl.addEventListener('mouseleave', () => {
    state.hoveredRegionId = -1;
    renderPartsCanvas();
    $('partsHoverTip')?.classList.add('hidden');
  });
  partsCanvasEl.addEventListener('click', (e) => {
    const { nx, ny } = getNormCoords(e);
    const reg = state.segmenter.getRegionAt(nx, ny);
    if (!reg) return;
    state.segmenter.toggleRegion(reg.id);
    state.selectedRegionId = reg.id;
    state.partsDirty = true;
    renderPartsCanvas();
    renderPartsEditorLists();
    addLog(`${reg.label} set to ${reg.stitched ? '🧵 Stitched Thread' : '✂ Open Fabric (No Thread)'}. Click "Apply & Rebuild Clean DST" to regenerate.`, 'info');
  });
}

$('partsStitchWhiteBtn')?.addEventListener('click', () => {
  state.segmenter.setAllInternalWhite(true);
  state.partsDirty = true;
  renderPartsCanvas();
  renderPartsEditorLists();
});
$('partsOpenWhiteBtn')?.addEventListener('click', () => {
  state.segmenter.setAllInternalWhite(false);
  state.partsDirty = true;
  renderPartsCanvas();
  renderPartsEditorLists();
});
$('partsResetBtn')?.addEventListener('click', () => {
  state.segmenter.resetAll($('internalWhiteMode')?.value === 'open' ? 'open' : 'stitch');
  state.partsDirty = false;
  renderPartsCanvas();
  renderPartsEditorLists();
});
$('partsRebuildBtn')?.addEventListener('click', () => rebuildFromPartsEditor());

const applyZoom = () => {
  $('zoomLabel').textContent = `${Math.round(state.zoom * 100)}%`;
  $('previewImg').style.transform = `scale(${state.zoom})`;
  $('preparedCanvas').style.transform = `scale(${state.zoom})`;
  if ($('partsCanvas')) $('partsCanvas').style.transform = `scale(${state.zoom})`;
};
$('zoomInBtn').addEventListener('click', () => { state.zoom = Math.min(4, state.zoom + 0.25); applyZoom(); });
$('zoomOutBtn').addEventListener('click', () => { state.zoom = Math.max(0.5, state.zoom - 0.25); applyZoom(); });
$('zoomResetBtn').addEventListener('click', () => { state.zoom = 1; applyZoom(); });

$('convertBtn').addEventListener('click', runConversion);
$('batchConvertBtn').addEventListener('click', () => { switchView('converter'); runConversion(); });
$('refreshHistoryBtn').addEventListener('click', loadHistory);

$('openStudioBtn').addEventListener('click', async () => {
  switchView('zigzageditor');
  if (state.currentJob) {
    await openZigZagEditor(true);
  }
});

loadShopLimits();
initEngine();

// ------------------------------------------------ Embedded ZigZag WASM Studio Editor + Post-Generation Dashboard + 3D/Merch Studios
let assetManifest = null;
let garment3dStudio = null;
let merchStudio = null;
let zigZagEditor = null;

async function openZigZagEditor(forceReloadJob = false) {
  if (!zigZagEditor) {
    zigZagEditor = new ZigZagWebEditor($('view-zigzageditor'), {
      onLog: (msg, lvl) => addLog(msg, lvl),
      onSavedToStudio: (job) => {
        showResult(job);
      },
    });
  }
  await zigZagEditor.init();
  if (state.currentJob) {
    await zigZagEditor.loadFromConverterJob(state.currentJob, forceReloadJob);
  } else if (state.files[0] && zigZagEditor.shapes.length === 0) {
    const f = state.files[0];
    const bytes = new Uint8Array(await f.arrayBuffer());
    await zigZagEditor.openBytes(bytes, f.name);
  }
  setTimeout(() => zigZagEditor.resize(), 60);
}

async function fetchAssetManifest() {
  if (assetManifest) return assetManifest;
  try {
    const r = await fetch('/api/assets-manifest');
    assetManifest = await r.json();
    const g = assetManifest.garments;
    const m = assetManifest.merch;
    if ($('dash3dCountTag') && g) {
      $('dash3dCountTag').textContent = `${g.availableCount}/${g.total} GLB models ready (+ Upload .GLB)`;
    }
    if ($('dashMerchCountTag') && m) {
      $('dashMerchCountTag').textContent = `${m.availableCount}/${m.total} photos ready · 7 categories`;
    }
  } catch (err) {
    addLog(`Could not fetch asset manifest: ${err.message}`, 'warn');
  }
  return assetManifest;
}

function updateMockupDashboard(job) {
  if (!job) return;
  const st = job.stats || {};
  $('dashDesignName').textContent = job.files.dstName || job.originalName || 'Generated Design';
  $('dashDesignMeta').textContent = `${st.widthMm ? `${st.widthMm} × ${st.heightMm} mm` : 'Auto size'} · ${(st.stitches || 0).toLocaleString()} stitches · ${st.colorCount || 0} colors · ${st.trims ?? 0} trims`;

  if (job.files.preview) {
    $('dashEmbPreview').src = `${job.files.preview}?t=${Date.now()}`;
    $('dashEmbPreview').classList.remove('hidden');
    $('dashEmbEmpty').classList.add('hidden');
  }

  const swBox = $('dashDesignColors');
  swBox.innerHTML = '';
  for (const c of st.colors || []) {
    const dot = document.createElement('span');
    dot.className = 'swatch';
    dot.style.background = c.hex;
    dot.title = `Color ${c.index}: ${c.hex} (${c.stitches.toLocaleString()} stitches)`;
    swBox.appendChild(dot);
  }

  if (job.files.dst) {
    $('dashDlDst').href = `${job.files.dst}?download=1`;
    $('dashDlDst').download = job.files.dstName;
    $('dashDlDst').classList.remove('disabled');
  }
  if (job.files.allZip) {
    $('dashDlZip').href = `${job.files.allZip}?download=1`;
    $('dashDlZip').download = job.files.allZipName;
    $('dashDlZip').classList.remove('disabled');
  }
  fetchAssetManifest();
}

async function openGarment3DStudio() {
  const manifest = await fetchAssetManifest();
  if (!garment3dStudio) {
    garment3dStudio = new Garment3DStudio($('view-garment3d'), {
      onLog: (msg, lvl) => addLog(msg, lvl),
      onSyncToConverter: ({ name, fabric, hoop, hat }) => {
        $('fabric').value = fabric;
        $('hatMode').checked = Boolean(hat);
        updateHoopsForMachine(hoop);
        addLog(`Synced optimal DST settings for ${name} (${fabric}, ${hoop} mm).`, 'ok');
        switchView('converter');
      },
    });
  }
  await garment3dStudio.init(manifest?.garments?.items || []);
  if (state.currentJob) {
    await garment3dStudio.setJob(state.currentJob);
  }
  setTimeout(() => garment3dStudio.resize(), 60);
}

async function openMerchStudio() {
  const manifest = await fetchAssetManifest();
  if (!merchStudio) {
    merchStudio = new MerchMockupStudio($('view-merch'), {
      onLog: (msg, lvl) => addLog(msg, lvl),
    });
  }
  merchStudio.init(manifest?.merch?.items || []);
  if (state.currentJob) {
    await merchStudio.setJob(state.currentJob);
  }
}

$('tryOnGarmentBtn').addEventListener('click', () => switchView('dashboard'));
fetchAssetManifest();

// ------------------------------------------------ Section C: Try the Look — Runway Sync
function syncEmbroideryToRunway(job, ensureLoaded = false) {
  if (job?.files?.preview) {
    try {
      localStorage.setItem('zigzag_active_embroidery', JSON.stringify({
        preview: job.files.preview,
        dstName: job.files.dstName,
        originalName: job.originalName,
        stats: job.stats || {},
        updatedAt: Date.now(),
      }));
    } catch {}
    if ($('runwaySyncStatus')) {
      $('runwaySyncStatus').textContent = `Attached: ${job.files.dstName || job.originalName || 'Embroidery'} · Click “Edit Embroidery” inside Runway to position, scale & blend`;
    }
  }
  const frame = $('runwayFrame');
  if (!frame) return;
  if (ensureLoaded && !frame.getAttribute('src') && frame.dataset.src) {
    frame.src = frame.dataset.src;
    return;
  }
  if (frame.getAttribute('src') && frame.contentWindow) {
    try {
      if (job?.files?.preview) {
        frame.contentWindow.postMessage({ type: 'SET_EMBROIDERY', job }, window.location.origin);
      }
      if (ensureLoaded) {
        frame.contentWindow.dispatchEvent(new Event('resize'));
      }
    } catch {}
  }
}

const runwayFrameEl = $('runwayFrame');
if (runwayFrameEl) {
  runwayFrameEl.addEventListener('load', () => {
    if (state.currentJob) syncEmbroideryToRunway(state.currentJob);
  });
}
