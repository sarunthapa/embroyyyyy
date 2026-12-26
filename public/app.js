import { TOP10_3D_GARMENTS, STUDIO_COLOR_SWATCHES, Studio3DViewer } from './studio3d.js';

const $ = (id) => document.getElementById(id);

const RASTER_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp']);

const state = {
  files: [],
  fileMeta: new Map(), // file -> { thumbUrl, width, height }
  capabilities: { machines: [], fabrics: [], version: '0.1.28' },
  currentJob: null,
  previewMode: 'embroidery', // 'original' | 'embroidery'
  zoom: 1,
  previewImgObj: null,
  studioAvailable: false,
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
  if (viewId === 'mockup') ensureStudio3D();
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

    if (!state.studioAvailable) {
      $('openStudioBtn').classList.add('hidden');
    }
    if ((health.llmConfigured || health.qwenConfigured) && $('qwenKeyBadge')) {
      $('qwenKeyBadge').textContent = 'Server Key Active';
    }
    if (health.defaultLlmBaseUrl && $('llmBaseUrl') && !$('llmBaseUrl').value) {
      $('llmBaseUrl').value = health.defaultLlmBaseUrl;
    }

    populateMachinesAndFabrics();
    addLog(`Loaded ${caps.machines.length} machines and ${caps.fabrics.length} fabric presets from ZigZag.`, 'ok');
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
          updateOriginalPreview();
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
    const out = useProc ? processImageToCanvas(state.previewImgObj, 640) : (() => {
      const tmp = document.createElement('canvas');
      tmp.width = state.previewImgObj.naturalWidth;
      tmp.height = state.previewImgObj.naturalHeight;
      tmp.getContext('2d').drawImage(state.previewImgObj, 0, 0);
      return tmp;
    })();
    c.width = out.width; c.height = out.height;
    c.getContext('2d').drawImage(out, 0, 0);
    c.style.transform = `scale(${state.zoom})`;
  }
}

function setPreviewMode(mode) {
  state.previewMode = mode;
  $('modeOriginalBtn').classList.toggle('active', mode === 'original');
  $('modeEmbroideryBtn').classList.toggle('active', mode === 'embroidery');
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

function fileToDataUrl(file) {
  const isRaster = RASTER_EXT.has(getExt(file.name));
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
  return {
    machine: $('machine').value,
    hoop: hoopPreset === 'custom' ? $('customHoop').value.trim() : hoopPreset,
    fabric: $('fabric').value,
    fillStyle: $('fillStyle').value,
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
}

function collectShopLimits() {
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

function showResult(job) {
  state.currentJob = job;
  state.zoom = 1;
  $('zoomLabel').textContent = '100%';
  setPreviewMode('embroidery');

  // Downloads
  const enableLink = (el, href, dlName) => {
    if (href) {
      el.href = `${href}${dlName ? '?download=1' : ''}`;
      if (dlName) el.download = dlName;
      el.classList.remove('disabled', 'hidden');
    } else {
      el.classList.add('disabled');
    }
  };
  enableLink($('dlDst'), job.files.dst, job.files.dstName);
  enableLink($('dlAllZip'), job.files.allZip, job.files.allZipName);
  enableLink($('dlSvg'), job.files.svg, job.files.svgName);
  enableLink($('openWorksheet'), job.files.worksheet, null);

  if (job.files.sizesZip) {
    enableLink($('dlSizesZip'), job.files.sizesZip, job.files.sizesZipName);
  } else {
    $('dlSizesZip').classList.add('hidden');
  }
  $('openStudioBtn').disabled = !state.studioAvailable;
  $('tryOnGarmentBtn').disabled = !job.files.preview;
  if (studio3d && job.files.preview) {
    studio3d.setStitchPreviewUrl(`${job.files.preview}?t=${Date.now()}`);
  }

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
  $('statDensity').textContent = job.options?.spacing ? `${job.options.spacing} mm` : 'Auto';
  $('statColors').textContent = st.colorCount ?? '—';
  $('statSize').textContent = st.widthMm ? `${st.widthMm} × ${st.heightMm} mm` : '—';
  $('statTrims').textContent = st.trims ?? '—';
  $('statTime').textContent = st.estMinutes ? `~ ${st.estMinutes} min` : '—';

  // Color Palette swatches
  const swBox = $('colorSwatches');
  swBox.innerHTML = '';
  if (st.colors && st.colors.length > 0) {
    for (const c of st.colors) {
      const dot = document.createElement('span');
      dot.className = 'swatch';
      dot.style.background = c.hex;
      const share = stitches ? Math.round((c.stitches / stitches) * 100) : 0;
      dot.title = `Color ${c.index}: ${c.hex} (${c.stitches.toLocaleString()} stitches, ${share}%)`;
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

  $('fullDiagOutput').textContent =
    `=== FILE: ${job.files.dstName} (${formatBytes(job.dstSizeBytes)}) ===\n\n` +
    `--- ZIGZAG INFO ---\n${job.infoText || '(none)'}\n\n` +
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

for (const id of ['enablePreprocess', 'removeBg', 'maxColors', 'contrast', 'bgTol']) {
  $(id).addEventListener('input', () => {
    const mc = Number($('maxColors').value);
    $('colorsLabel').textContent = mc < 2 ? 'Off' : `${mc} colors`;
    $('colorsBadge').textContent = mc;
    $('contrastLabel').textContent = `${$('contrast').value}%`;
    $('contrastBadge').textContent = `${$('contrast').value}%`;
    $('bgTolLabel').textContent = $('bgTol').value;
    $('bgTolBadge').textContent = $('bgTol').value;
    updateOriginalPreview();
  });
}

$('modeOriginalBtn').addEventListener('click', () => setPreviewMode('original'));
$('modeEmbroideryBtn').addEventListener('click', () => setPreviewMode('embroidery'));

const applyZoom = () => {
  $('zoomLabel').textContent = `${Math.round(state.zoom * 100)}%`;
  $('previewImg').style.transform = `scale(${state.zoom})`;
  $('preparedCanvas').style.transform = `scale(${state.zoom})`;
};
$('zoomInBtn').addEventListener('click', () => { state.zoom = Math.min(4, state.zoom + 0.25); applyZoom(); });
$('zoomOutBtn').addEventListener('click', () => { state.zoom = Math.max(0.5, state.zoom - 0.25); applyZoom(); });
$('zoomResetBtn').addEventListener('click', () => { state.zoom = 1; applyZoom(); });

$('convertBtn').addEventListener('click', runConversion);
$('batchConvertBtn').addEventListener('click', () => { switchView('converter'); runConversion(); });
$('refreshHistoryBtn').addEventListener('click', loadHistory);

$('openStudioBtn').addEventListener('click', async () => {
  if (!state.currentJob) return;
  const file = state.currentJob.files.svg ? state.currentJob.files.svgName : state.currentJob.files.dstName;
  await fetch('/api/open-studio', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jobId: state.currentJob.jobId, file }),
  });
  addLog(`Opened ${file} in ZigZag Studio.`, 'ok');
});

loadShopLimits();
initEngine();

// ------------------------------------------------ Interactive 3D WebGL Studio + Qwen 3.8 AI Director
let studio3d = null;
let activeGarmentIdx = 0;
let activePlacementIdx = 0;

function ensureStudio3D() {
  if (!studio3d) {
    const container = $('stage3dContainer');
    if (!container) return;
    studio3d = new Studio3DViewer(container);
    if (state.currentJob?.files?.preview) {
      studio3d.setStitchPreviewUrl(`${state.currentJob.files.preview}?t=${Date.now()}`);
    }
  } else {
    setTimeout(() => window.dispatchEvent(new Event('resize')), 50);
  }
}

function init3DMockupAndDirector() {
  try {
    const saved = JSON.parse(localStorage.getItem('zigzag_llm_cfg') || '{}');
    if (saved.baseUrl) $('llmBaseUrl').value = saved.baseUrl;
    if (saved.model) $('llmModel').value = saved.model;
    if (saved.apiKey) { $('llmApiKey').value = saved.apiKey; $('qwenKeyBadge').textContent = 'Key Saved'; }
  } catch {}

  const saveLlmCfg = () => {
    const cfg = {
      baseUrl: $('llmBaseUrl').value.trim(),
      model: $('llmModel').value,
      apiKey: $('llmApiKey').value.trim(),
    };
    localStorage.setItem('zigzag_llm_cfg', JSON.stringify(cfg));
    $('qwenKeyBadge').textContent = cfg.apiKey ? 'Key Saved' : 'Key needed';
  };
  for (const id of ['llmBaseUrl', 'llmModel', 'llmApiKey']) {
    $(id).addEventListener('change', saveLlmCfg);
    $(id).addEventListener('input', saveLlmCfg);
  }

  // Studio garment color swatches
  const swBox = $('studioColorSwatches');
  if (swBox) {
    swBox.innerHTML = '';
    for (const col of STUDIO_COLOR_SWATCHES) {
      const dot = document.createElement('span');
      dot.className = 'swatch';
      dot.style.background = col.hex;
      dot.title = col.name;
      dot.addEventListener('click', () => {
        ensureStudio3D();
        studio3d.setColors(col.hex);
        $('mk3dMainColor').value = col.hex;
      });
      swBox.appendChild(dot);
    }
  }

  const syncSliders = () => {
    if (!studio3d) return;
    const sc = Math.round(studio3d.scale * 100);
    $('mkScale').value = sc; $('mkScaleVal').textContent = `${sc}%`;
    $('mkRot').value = Math.round(studio3d.rot); $('mkRotVal').textContent = `${Math.round(studio3d.rot)}°`;
    const cv = Math.round(studio3d.curve * 100);
    $('mkCurve').value = cv; $('mkCurveVal').textContent = `${cv}%`;
  };

  const renderGarments = () => {
    const box = $('garmentPills');
    box.innerHTML = '';
    TOP10_3D_GARMENTS.forEach((g, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `garment-btn ${activeGarmentIdx === idx ? 'active' : ''}`;
      btn.innerHTML = `<span>${g.icon}</span><span>${g.name}</span>`;
      btn.addEventListener('click', async () => {
        activeGarmentIdx = idx;
        activePlacementIdx = 0;
        ensureStudio3D();
        await studio3d.setGarment(g.id);
        $('mk3dMainColor').value = g.defaultColor;
        syncSliders();
        renderGarments();
        renderPlacements();
      });
      box.appendChild(btn);
    });
  };

  const renderPlacements = () => {
    const box = $('placementList');
    box.innerHTML = '';
    const g = TOP10_3D_GARMENTS[activeGarmentIdx];
    g.placements.forEach((p, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `place-btn ${activePlacementIdx === idx ? 'active' : ''}`;
      btn.textContent = p.label;
      btn.addEventListener('click', () => {
        activePlacementIdx = idx;
        ensureStudio3D();
        studio3d.setPlacement(idx);
        syncSliders();
        renderPlacements();
      });
      box.appendChild(btn);
    });
  };

  $('mk3dMainColor').addEventListener('input', (e) => { ensureStudio3D(); studio3d.setColors(e.target.value); });

  $('mkScale').addEventListener('input', (e) => {
    ensureStudio3D();
    studio3d.scale = Number(e.target.value) / 100;
    $('mkScaleVal').textContent = `${e.target.value}%`;
    studio3d.render();
  });
  $('mkRot').addEventListener('input', (e) => {
    ensureStudio3D();
    studio3d.rot = Number(e.target.value);
    $('mkRotVal').textContent = `${e.target.value}°`;
    studio3d.render();
  });
  $('mkCurve').addEventListener('input', (e) => {
    ensureStudio3D();
    studio3d.curve = Number(e.target.value) / 100;
    $('mkCurveVal').textContent = `${e.target.value}%`;
    studio3d.render();
  });
  $('mkRelief').addEventListener('input', (e) => {
    ensureStudio3D();
    studio3d.relief = Number(e.target.value) / 10;
    $('mkReliefVal').textContent = studio3d.relief.toFixed(1);
    studio3d.render();
  });
  $('mkFold').addEventListener('input', (e) => {
    ensureStudio3D();
    studio3d.foldBlend = Number(e.target.value) / 100;
    $('mkFoldVal').textContent = `${e.target.value}%`;
    studio3d.render();
  });
  $('mkRemoveBg').addEventListener('change', (e) => {
    ensureStudio3D();
    studio3d.removeWhiteBg = e.target.checked;
    studio3d.rebuildStitchLayer();
  });

  $('viewFullBtn').addEventListener('click', () => {
    ensureStudio3D();
    studio3d.zoomMacro = false;
    $('viewFullBtn').classList.add('act-primary');
    $('viewMacroBtn').classList.remove('act-primary');
    studio3d.render();
  });
  $('viewMacroBtn').addEventListener('click', () => {
    ensureStudio3D();
    studio3d.zoomMacro = true;
    $('viewMacroBtn').classList.add('act-primary');
    $('viewFullBtn').classList.remove('act-primary');
    studio3d.render();
  });

  $('export3dPngBtn').addEventListener('click', () => {
    ensureStudio3D();
    const base = state.currentJob?.baseName || 'embroidery';
    studio3d.exportSnapshot(`${base}_${studio3d.garmentId}_mockup.png`);
  });
  $('export4AngleBtn').addEventListener('click', async () => {
    ensureStudio3D();
    const base = state.currentJob?.baseName || 'embroidery';
    await studio3d.export4GarmentPack(`${base}_4garment_lookbook.png`);
  });

  $('syncGarmentBtn').addEventListener('click', () => {
    const g = TOP10_3D_GARMENTS[activeGarmentIdx];
    const p = g.placements[activePlacementIdx] || g.placements[0];
    $('fabric').value = g.fabric;
    $('hatMode').checked = Boolean(g.hat);
    updateHoopsForMachine(p.hoop);
    addLog(`Synced optimal DST settings for ${g.name} — ${p.label} (${g.fabric}, ${p.hoop} mm).`, 'ok');
    switchView('converter');
  });

  // Qwen 3.8 AI Embroidery Director
  $('runAiDirectorBtn').addEventListener('click', async () => {
    if (!state.currentJob) {
      $('aiDirectorBody').innerHTML = '<span style="color:#fca5a5;">Convert an image in the Converter tab first so Qwen 3.8 can inspect your actual stitches.</span>';
      return;
    }
    const g = TOP10_3D_GARMENTS[activeGarmentIdx];
    const p = g.placements[activePlacementIdx] || g.placements[0];
    $('runAiDirectorBtn').disabled = true;
    $('aiScoreTag').textContent = 'Analyzing…';
    $('aiDirectorBody').innerHTML = '<div style="display:flex;align-items:center;gap:10px;"><div class="glow-spinner" style="width:20px;height:20px;"></div><span>Qwen 3.8 Vision is inspecting your embroidery stitches &amp; directing 3D colorways…</span></div>';

    try {
      const res = await fetch('/api/ai-director', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jobId: state.currentJob.jobId,
          garment: g.name,
          placement: p.label,
          baseUrl: $('llmBaseUrl').value.trim(),
          model: $('llmModel').value,
          apiKey: $('llmApiKey').value.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        $('aiScoreTag').textContent = 'Error';
        $('aiDirectorBody').innerHTML = `<span style="color:#fca5a5;">${data.error || 'AI Director failed'}</span>`;
        addLog(`AI Director error: ${data.error}`, 'err');
        return;
      }

      const r = data.report;
      $('aiScoreTag').textContent = `Score ${r.score ?? '—'}/100 · ${data.durationSec}s`;

      const tipsHtml = (r.critique || []).map((t) => `<li style="margin:4px 0;">${t}</li>`).join('');
      const cwHtml = (r.bestColorways || []).map((c, idx) => `
        <button type="button" class="ai-cw-btn" data-cw="${idx}">
          <div class="ai-cw-dots">
            <span class="ai-cw-dot" style="background:${c.hex};"></span>
            <span class="ai-cw-dot" style="background:${c.accentHex || c.hex};"></span>
          </div>
          <div style="font-size:12.5px; font-weight:700;">${c.name}</div>
          <div style="font-size:11px; color:var(--muted); margin-top:3px;">${c.reason || ''}</div>
        </button>
      `).join('');

      $('aiDirectorBody').innerHTML = `
        <div style="font-size:14px; font-weight:700; color:#fff; margin-bottom:6px;">${r.headline || 'Embroidery Audit Complete'}</div>
        <ul style="padding-left:18px; color:#d1d5db; font-size:12.5px; margin-bottom:10px;">${tipsHtml}</ul>
        <div style="font-size:12px; font-weight:600; color:#c4b5fd;">Click an AI-Directed Colorway to Recolor the 3D Garment Instantly:</div>
        <div class="ai-colorway-row">${cwHtml}</div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:8px;">
          <button type="button" class="btn-glow-purple" id="applyAiFixBtn">⚡ Apply AI DST Settings to Converter</button>
        </div>
        ${r.higgsfieldPrompt ? `<div class="ai-prompt-box"><strong>open-higgsfield-skills Studio Prompt:</strong><br/>${r.higgsfieldPrompt}</div>` : ''}
      `;

      document.querySelectorAll('[data-cw]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const cw = r.bestColorways[Number(btn.dataset.cw)];
          ensureStudio3D();
          studio3d.setColors(cw.hex);
          $('mk3dMainColor').value = cw.hex;
          addLog(`Applied AI colorway "${cw.name}" (${cw.hex}) to ${g.name}.`, 'ok');
        });
      });

      const fixBtn = $('applyAiFixBtn');
      if (fixBtn && r.recommendedSettings) {
        fixBtn.addEventListener('click', () => {
          const s = r.recommendedSettings;
          if (s.fabric) $('fabric').value = s.fabric;
          if (s.hoop) updateHoopsForMachine(s.hoop);
          if (typeof s.hat === 'boolean') $('hatMode').checked = s.hat;
          if (typeof s.overSewn === 'boolean') $('overSewn').checked = s.overSewn;
          if (s.fillStyle) $('fillStyle').value = s.fillStyle;
          if (s.pullComp) $('pullComp').value = s.pullComp;
          if (s.spacing) $('spacing').value = s.spacing;
          addLog(`Applied Qwen 3.8 recommended DST settings (${s.fabric}, ${s.hoop} mm).`, 'ok');
          switchView('converter');
        });
      }

      addLog(`Qwen 3.8 AI Director scored design ${r.score}/100 and suggested ${(r.bestColorways || []).length} 3D colorways.`, 'ok');
    } catch (err) {
      $('aiScoreTag').textContent = 'Error';
      $('aiDirectorBody').innerHTML = `<span style="color:#fca5a5;">${err.message}</span>`;
    } finally {
      $('runAiDirectorBtn').disabled = false;
    }
  });

  $('tryOnGarmentBtn').addEventListener('click', () => switchView('mockup'));
  renderGarments();
  renderPlacements();
}

init3DMockupAndDirector();
