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
    if (health.qwenConfigured && $('qwenKeyBadge')) {
      $('qwenKeyBadge').textContent = 'Server Key Active';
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

// ------------------------------------------------ Top 10 3D AI Garment Mockup Studio (Qwen API)
const TOP10_GARMENTS = [
  { id: 'hoodie', name: 'Heavyweight Hoodie', icon: '🧥', fabric: 'knit', hat: false, placements: [{ label: 'Left Chest (95×95 mm)', hoop: '100x100' }, { label: 'Center Front (180×180 mm)', hoop: '180x180' }, { label: 'Oversized Back (260×260 mm)', hoop: '260x260' }] },
  { id: 'jacket', name: 'Denim / Bomber Jacket', icon: '🧥', fabric: 'standard', hat: false, placements: [{ label: 'Full Jacket Back (280×280 mm)', hoop: '280x280' }, { label: 'Left Chest (100×100 mm)', hoop: '100x100' }] },
  { id: 'cap', name: 'Baseball Cap', icon: '🧢', fabric: 'structured-cap', hat: true, placements: [{ label: '3D Puff Front Crown (120×58 mm)', hoop: '120x60' }, { label: 'Side Panel (60×45 mm)', hoop: '70x50' }] },
  { id: 'varsity', name: 'Varsity Jacket', icon: '🏈', fabric: 'standard', hat: false, placements: [{ label: 'Left Chest Emblem (110×110 mm)', hoop: '110x110' }, { label: 'Full Back Crest (280×280 mm)', hoop: '280x280' }] },
  { id: 'tshirt', name: 'Streetwear T-Shirt', icon: '👕', fabric: 'light-woven', hat: false, placements: [{ label: 'Left Chest (90×90 mm)', hoop: '100x100' }, { label: 'Center Chest (170×170 mm)', hoop: '180x180' }] },
  { id: 'polo', name: 'Pique Polo Shirt', icon: '👔', fabric: 'performance-knit', hat: false, placements: [{ label: 'Left Chest (90×90 mm)', hoop: '100x100' }, { label: 'Sleeve Cuff (65×40 mm)', hoop: '70x50' }] },
  { id: 'shoes', name: 'Sneakers / Shoes', icon: '👟', fabric: 'standard', hat: false, placements: [{ label: 'Side Quarter Panel (65×45 mm)', hoop: '70x50' }, { label: 'Heel Counter (45×45 mm)', hoop: '50x50' }] },
  { id: 'beanie', name: 'Ribbed Knit Beanie', icon: '🧶', fabric: 'knit', hat: true, placements: [{ label: 'Front Folded Cuff (95×48 mm)', hoop: '100x50' }] },
  { id: 'tote', name: 'Heavy Canvas Tote Bag', icon: '👜', fabric: 'standard', hat: false, placements: [{ label: 'Center Front Panel (180×180 mm)', hoop: '180x180' }] },
  { id: 'backpack', name: 'Backpack / Patch', icon: '🎒', fabric: 'standard', hat: false, placements: [{ label: 'Front Pocket (120×120 mm)', hoop: '120x120' }, { label: 'Merrowed Patch (90×90 mm)', hoop: '100x100' }] },
];

const mk3dState = {
  garmentIdx: 0,
  placementIdx: 0,
  gallery: [],
};

function init3DMockupStudio() {
  // Restore saved Qwen settings
  try {
    const saved = JSON.parse(localStorage.getItem('zigzag_qwen_cfg') || '{}');
    if (saved.provider) $('qwenProvider').value = saved.provider;
    if (saved.model) $('qwenModel').value = saved.model;
    if (saved.apiKey) { $('qwenApiKey').value = saved.apiKey; $('qwenKeyBadge').textContent = 'Key Saved'; }
    if (saved.endpoint) $('qwenEndpoint').value = saved.endpoint;
  } catch {}

  const saveQwenCfg = () => {
    const cfg = {
      provider: $('qwenProvider').value,
      model: $('qwenModel').value.trim(),
      apiKey: $('qwenApiKey').value.trim(),
      endpoint: $('qwenEndpoint').value.trim(),
    };
    localStorage.setItem('zigzag_qwen_cfg', JSON.stringify(cfg));
    $('qwenKeyBadge').textContent = cfg.apiKey ? 'Key Saved' : 'Key needed';
  };
  for (const id of ['qwenProvider', 'qwenModel', 'qwenApiKey', 'qwenEndpoint']) {
    $(id).addEventListener('change', saveQwenCfg);
    $(id).addEventListener('input', saveQwenCfg);
  }

  const renderGarments = () => {
    const box = $('garmentPills');
    box.innerHTML = '';
    TOP10_GARMENTS.forEach((g, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `garment-btn ${mk3dState.garmentIdx === idx ? 'active' : ''}`;
      btn.innerHTML = `<span>${g.icon}</span><span>${g.name}</span>`;
      btn.addEventListener('click', () => {
        mk3dState.garmentIdx = idx;
        mk3dState.placementIdx = 0;
        renderGarments();
        renderPlacements();
      });
      box.appendChild(btn);
    });
  };

  const renderPlacements = () => {
    const box = $('placementList');
    box.innerHTML = '';
    const g = TOP10_GARMENTS[mk3dState.garmentIdx];
    g.placements.forEach((p, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `place-btn ${mk3dState.placementIdx === idx ? 'active' : ''}`;
      btn.textContent = p.label;
      btn.addEventListener('click', () => {
        mk3dState.placementIdx = idx;
        renderPlacements();
      });
      box.appendChild(btn);
    });
  };

  const renderGallery = () => {
    const box = $('mk3dGallery');
    if (mk3dState.gallery.length === 0) {
      box.innerHTML = '<p class="muted">Generated 3D mockups for this session appear here.</p>';
      return;
    }
    box.innerHTML = '';
    for (const item of mk3dState.gallery) {
      const card = document.createElement('div');
      card.className = 'hist-card';
      card.innerHTML = `
        <img class="hist-img" src="${item.url}" alt="" />
        <div class="preset-name">${item.garment}</div>
        <div class="preset-desc">${item.color} · ${item.placement} (${item.durationSec}s)</div>
      `;
      card.addEventListener('click', () => {
        $('mk3dEmpty').classList.add('hidden');
        $('mk3dResultImg').src = item.url;
        $('mk3dResultImg').classList.remove('hidden');
        $('download3dMockupBtn').href = `${item.url}?download=1`;
        $('download3dMockupBtn').download = item.filename;
        $('download3dMockupBtn').classList.remove('disabled');
      });
      box.appendChild(card);
    }
  };

  $('syncGarmentBtn').addEventListener('click', () => {
    const g = TOP10_GARMENTS[mk3dState.garmentIdx];
    const p = g.placements[mk3dState.placementIdx] || g.placements[0];
    $('fabric').value = g.fabric;
    $('hatMode').checked = Boolean(g.hat);
    updateHoopsForMachine(p.hoop);
    addLog(`Synced optimal DST settings for ${g.name} — ${p.label} (${g.fabric}, ${p.hoop} mm).`, 'ok');
    switchView('converter');
  });

  $('generate3dBtn').addEventListener('click', async () => {
    $('mk3dError').textContent = '';
    if (!state.currentJob) {
      $('mk3dError').textContent = 'First upload and convert an image in the Converter tab so we have your real embroidery stitches.';
      return;
    }
    const g = TOP10_GARMENTS[mk3dState.garmentIdx];
    const p = g.placements[mk3dState.placementIdx] || g.placements[0];
    $('mk3dLoading').classList.remove('hidden');
    $('generate3dBtn').disabled = true;
    $('mk3dLoadingText').textContent = `Qwen AI is rendering your 3D ${$('mk3dColor').value} ${g.name}…`;

    try {
      const res = await fetch('/api/mockup-3d', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jobId: state.currentJob.jobId,
          garment: g.name,
          placement: p.label,
          color: $('mk3dColor').value,
          style: $('mk3dStyle').value,
          customNote: $('mk3dNote').value.trim(),
          provider: $('qwenProvider').value,
          model: $('qwenModel').value.trim(),
          apiKey: $('qwenApiKey').value.trim(),
          endpoint: $('qwenEndpoint').value.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        $('mk3dError').textContent = data.error || '3D Mockup generation failed';
        addLog(`3D Mockup failed: ${data.error}`, 'err');
      } else {
        const m = data.mockup;
        $('mk3dEmpty').classList.add('hidden');
        $('mk3dResultImg').src = `${m.url}?t=${Date.now()}`;
        $('mk3dResultImg').classList.remove('hidden');
        $('download3dMockupBtn').href = `${m.url}?download=1`;
        $('download3dMockupBtn').download = m.filename;
        $('download3dMockupBtn').classList.remove('disabled');
        mk3dState.gallery.unshift(m);
        renderGallery();
        addLog(`Generated 3D ${m.color} ${m.garment} mockup via ${m.model} in ${m.durationSec}s.`, 'ok');
      }
    } catch (err) {
      $('mk3dError').textContent = err.message;
      addLog(`3D Mockup error: ${err.message}`, 'err');
    } finally {
      $('mk3dLoading').classList.add('hidden');
      $('generate3dBtn').disabled = false;
    }
  });

  $('tryOnGarmentBtn').addEventListener('click', () => switchView('mockup'));
  renderGarments();
  renderPlacements();
}

init3DMockupStudio();
