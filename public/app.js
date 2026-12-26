const $ = (id) => document.getElementById(id);

const state = {
  files: [],
  currentJob: null,
  zoom: 1,
  previewImgObj: null,
};

const RASTER_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp']);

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

// ------------------------------------------------ Health Check
async function checkHealth() {
  const pill = $('engineStatus');
  try {
    const r = await fetch('/api/health');
    const d = await r.json();
    if (d.cliExists) {
      pill.textContent = 'ZigZag Engine Ready (v0.1.28)';
      pill.className = 'status-pill ok';
    } else {
      pill.textContent = 'ZigZag CLI Missing';
      pill.className = 'status-pill err';
    }
    if (!d.studioExists) {
      $('openStudioBtn').classList.add('hidden');
    }
  } catch {
    pill.textContent = 'Server Offline';
    pill.className = 'status-pill err';
  }
}

// ------------------------------------------------ File Upload & Queue
function addFiles(fileList) {
  for (const f of fileList) {
    state.files.push(f);
  }
  renderQueue();
  loadFirstRasterPreview();
}

function renderQueue() {
  const box = $('queueBox');
  const list = $('queueList');
  $('queueCount').textContent = state.files.length;
  $('convertBtn').disabled = state.files.length === 0;
  if (state.files.length === 0) {
    box.classList.add('hidden');
    $('preprocessPreviewRow').classList.add('hidden');
    state.previewImgObj = null;
    return;
  }
  box.classList.remove('hidden');
  list.innerHTML = '';
  state.files.forEach((f, idx) => {
    const div = document.createElement('div');
    div.className = 'queue-item';
    div.innerHTML = `<span>${f.name}</span><span class="tag">${formatBytes(f.size)} <button type="button" class="btn-link" data-idx="${idx}">✕</button></span>`;
    list.appendChild(div);
  });
  list.querySelectorAll('button[data-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.files.splice(Number(btn.dataset.idx), 1);
      renderQueue();
      loadFirstRasterPreview();
    });
  });
}

// ------------------------------------------------ In-Browser Image Pre-Processing
function loadFirstRasterPreview() {
  const firstRaster = state.files.find((f) => RASTER_EXT.has(getExt(f.name)));
  if (!firstRaster) {
    $('preprocessPreviewRow').classList.add('hidden');
    state.previewImgObj = null;
    return;
  }
  const url = URL.createObjectURL(firstRaster);
  const img = new Image();
  img.onload = () => {
    URL.revokeObjectURL(url);
    state.previewImgObj = img;
    $('preprocessPreviewRow').classList.remove('hidden');
    updatePreprocessPreview();
  };
  img.src = url;
}

function processImageToCanvas(img, maxDim = 1024) {
  let w = img.naturalWidth || img.width;
  let h = img.naturalHeight || img.height;
  if (w > maxDim || h > maxDim) {
    const scale = maxDim / Math.max(w, h);
    w = Math.max(1, Math.round(w * scale));
    h = Math.max(1, Math.round(h * scale));
  }
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  // 1. Contrast
  const contrastPct = Number($('contrast').value);
  if (contrastPct !== 0) {
    const factor = (259 * (contrastPct * 2.55 + 255)) / (255 * (259 - contrastPct * 2.55));
    for (let i = 0; i < data.length; i += 4) {
      data[i] = Math.max(0, Math.min(255, factor * (data[i] - 128) + 128));
      data[i + 1] = Math.max(0, Math.min(255, factor * (data[i + 1] - 128) + 128));
      data[i + 2] = Math.max(0, Math.min(255, factor * (data[i + 2] - 128) + 128));
    }
  }

  // 2. Auto Background Removal (border flood-fill from 4 corners)
  if ($('removeBg').checked) {
    const tol = Number($('bgTol').value) * 2.2;
    const tolSq = tol * tol;
    const visited = new Uint8Array(w * h);
    const corners = [0, w - 1, (h - 1) * w, h * w - 1];

    // Average corner color as background reference
    let br = 0, bg = 0, bb = 0, cnt = 0;
    for (const idx of corners) {
      const p = idx * 4;
      if (data[p + 3] > 20) {
        br += data[p]; bg += data[p + 1]; bb += data[p + 2]; cnt++;
      }
    }
    if (cnt > 0) {
      br /= cnt; bg /= cnt; bb /= cnt;
      const queue = [];
      for (const idx of corners) {
        visited[idx] = 1;
        queue.push(idx);
      }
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

  // 3. Color Simplification (uniform posterize / k-means lite for clean thread count)
  const maxColors = Number($('maxColors').value);
  if (maxColors >= 2) {
    // Simple fast k-means on sampled opaque pixels
    const samples = [];
    const step = Math.max(1, Math.floor((w * h) / 4000));
    for (let i = 0; i < w * h; i += step) {
      const p = i * 4;
      if (data[p + 3] > 128) samples.push([data[p], data[p + 1], data[p + 2]]);
    }
    if (samples.length > maxColors) {
      const centers = [];
      for (let k = 0; k < maxColors; k++) {
        centers.push([...samples[Math.floor((k * samples.length) / maxColors)]]);
      }
      for (let iter = 0; iter < 6; iter++) {
        const sums = Array.from({ length: maxColors }, () => [0, 0, 0, 0]);
        for (const s of samples) {
          let best = 0, bestD = Infinity;
          for (let k = 0; k < maxColors; k++) {
            const dr = s[0] - centers[k][0], dg = s[1] - centers[k][1], db = s[2] - centers[k][2];
            const d = dr * dr + dg * dg + db * db;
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
          const dr = data[i] - centers[k][0], dg = data[i + 1] - centers[k][1], db = data[i + 2] - centers[k][2];
          const d = dr * dr + dg * dg + db * db;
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

function updatePreprocessPreview() {
  if (!state.previewImgObj) return;
  const img = state.previewImgObj;
  const origC = $('origCanvas');
  const scale = Math.min(1, 220 / Math.max(img.width, img.height));
  origC.width = Math.max(1, Math.round(img.width * scale));
  origC.height = Math.max(1, Math.round(img.height * scale));
  origC.getContext('2d').drawImage(img, 0, 0, origC.width, origC.height);

  const procC = $('procCanvas');
  if ($('enablePreprocess').checked && ($('removeBg').checked || Number($('maxColors').value) >= 2 || Number($('contrast').value) !== 0)) {
    const out = processImageToCanvas(img, 220);
    procC.width = out.width;
    procC.height = out.height;
    procC.getContext('2d').drawImage(out, 0, 0);
  } else {
    procC.width = origC.width;
    procC.height = origC.height;
    procC.getContext('2d').drawImage(origC, 0, 0);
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
    hat: $('hatMode').checked,
    overSewn: $('overSewn').checked,
    keepOverlaps: $('keepOverlaps').checked,
    generateAllZip: $('generateAllZip').checked,
    pullComp: $('pullComp').value,
    spacing: $('spacing').value,
    maxStitch: $('maxStitch').value,
    fillAngle: $('fillAngle').value,
    minStitch: $('minStitch').value,
    lock: $('lockStyle').value,
    underlay: $('underlay').checked,
    multiSizes: $('multiSizes').value.trim(),
  };
}

// ------------------------------------------------ Convert Action
async function runConversion() {
  if (state.files.length === 0) return;
  $('errorBox').classList.add('hidden');
  $('progressBar').classList.remove('hidden');
  $('convertBtn').disabled = true;

  const opts = collectOptions();
  let lastResult = null;
  const errors = [];

  for (let i = 0; i < state.files.length; i++) {
    const f = state.files[i];
    $('progressText').textContent = `Digitizing ${i + 1}/${state.files.length}: ${f.name}…`;
    try {
      const prepared = await fileToDataUrl(f);
      const res = await fetch('/api/convert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: prepared.filename,
          dataUrl: prepared.dataUrl,
          options: opts,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        errors.push(`${f.name}: ${data.details || data.error || 'Failed'}`);
      } else {
        lastResult = data.result;
        showResult(lastResult);
      }
    } catch (err) {
      errors.push(`${f.name}: ${err.message}`);
    }
  }

  $('progressBar').classList.add('hidden');
  $('convertBtn').disabled = state.files.length === 0;

  if (errors.length > 0) {
    $('errorBox').textContent = errors.join('\n');
    $('errorBox').classList.remove('hidden');
  }
  await loadHistory();
}

// ------------------------------------------------ Display Result
function showResult(job) {
  state.currentJob = job;
  state.zoom = 1;
  $('resultEmpty').classList.add('hidden');
  $('resultView').classList.remove('hidden');

  $('resTitle').textContent = job.files.dstName;
  $('resSub').textContent = `${job.originalName} · ${formatBytes(job.dstSizeBytes)} · Hoop ${job.options?.hoop || 'default'} · ${job.options?.fabric || 'standard'}`;

  const img = $('stitchPreviewImg');
  img.src = `${job.files.preview}?t=${Date.now()}`;
  img.style.transform = 'scale(1)';

  $('dlDst').href = `${job.files.dst}?download=1`;
  $('dlDst').download = job.files.dstName;

  if (job.files.allZip) {
    $('dlAllZip').href = `${job.files.allZip}?download=1`;
    $('dlAllZip').download = job.files.allZipName;
    $('dlAllZip').classList.remove('hidden');
  } else {
    $('dlAllZip').classList.add('hidden');
  }

  if (job.files.sizesZip) {
    $('dlSizesZip').href = `${job.files.sizesZip}?download=1`;
    $('dlSizesZip').download = job.files.sizesZipName;
    $('dlSizesZip').classList.remove('hidden');
  } else {
    $('dlSizesZip').classList.add('hidden');
  }

  if (job.files.svg) {
    $('dlSvg').href = `${job.files.svg}?download=1`;
    $('dlSvg').download = job.files.svgName;
    $('dlSvg').classList.remove('hidden');
  } else {
    $('dlSvg').classList.add('hidden');
  }

  $('openWorksheet').href = job.files.worksheet;
  $('resInfo').textContent = job.infoText || job.convertLog || 'No stitch diagnostics returned.';
}

// ------------------------------------------------ History
async function loadHistory() {
  const list = $('historyList');
  try {
    const res = await fetch('/api/history');
    const data = await res.json();
    if (!data.items || data.items.length === 0) {
      list.innerHTML = '<p class="muted">No conversions yet.</p>';
      return;
    }
    list.innerHTML = '';
    for (const item of data.items) {
      const row = document.createElement('div');
      row.className = 'history-item';
      const when = new Date(item.createdAt).toLocaleString();
      row.innerHTML = `
        <div class="history-left">
          <img class="history-thumb" src="${item.files.preview}" alt="" />
          <div class="history-meta">
            <div class="history-name">${item.files.dstName}</div>
            <div class="history-sub">${when} · ${formatBytes(item.dstSizeBytes)}</div>
          </div>
        </div>
        <div class="history-actions">
          <a class="btn btn-small" href="${item.files.dst}?download=1" download="${item.files.dstName}">.DST</a>
          <button type="button" class="btn btn-small del-btn">🗑</button>
        </div>
      `;
      row.addEventListener('click', (e) => {
        if (e.target.closest('a') || e.target.closest('.del-btn')) return;
        showResult(item);
      });
      row.querySelector('.del-btn').addEventListener('click', async () => {
        await fetch(`/api/history/${item.jobId}`, { method: 'DELETE' });
        loadHistory();
      });
      list.appendChild(row);
    }
  } catch {
    list.innerHTML = '<p class="muted">Could not load history.</p>';
  }
}

// ------------------------------------------------ Wire UI Events
const dz = $('dropzone');
$('browseBtn').addEventListener('click', (e) => { e.stopPropagation(); $('fileInput').click(); });
dz.addEventListener('click', () => $('fileInput').click());
dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('dragover'); });
dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
dz.addEventListener('drop', (e) => {
  e.preventDefault();
  dz.classList.remove('dragover');
  if (e.dataTransfer?.files?.length) addFiles(e.dataTransfer.files);
});
$('fileInput').addEventListener('change', (e) => {
  if (e.target.files?.length) addFiles(e.target.files);
  e.target.value = '';
});
$('clearQueueBtn').addEventListener('click', () => { state.files = []; renderQueue(); });

$('hoopPreset').addEventListener('change', () => {
  $('customHoopField').classList.toggle('hidden', $('hoopPreset').value !== 'custom');
});

for (const id of ['enablePreprocess', 'removeBg', 'bgTol', 'maxColors', 'contrast']) {
  $(id).addEventListener('input', () => {
    $('bgTolVal').textContent = $('bgTol').value;
    const mc = Number($('maxColors').value);
    $('colorsVal').textContent = mc < 2 ? 'Off' : `${mc} threads`;
    $('contrastVal').textContent = $('contrast').value;
    updatePreprocessPreview();
  });
}

$('convertBtn').addEventListener('click', runConversion);
$('refreshHistoryBtn').addEventListener('click', loadHistory);

$('zoomInBtn').addEventListener('click', () => {
  state.zoom = Math.min(4, state.zoom + 0.25);
  $('stitchPreviewImg').style.transform = `scale(${state.zoom})`;
});
$('zoomOutBtn').addEventListener('click', () => {
  state.zoom = Math.max(0.5, state.zoom - 0.25);
  $('stitchPreviewImg').style.transform = `scale(${state.zoom})`;
});
$('zoomResetBtn').addEventListener('click', () => {
  state.zoom = 1;
  $('stitchPreviewImg').style.transform = 'scale(1)';
});

$('openStudioBtn').addEventListener('click', async () => {
  if (!state.currentJob) return;
  const file = state.currentJob.files.svg ? state.currentJob.files.svgName : state.currentJob.files.dstName;
  await fetch('/api/open-studio', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jobId: state.currentJob.jobId, file }),
  });
});

checkHealth();
loadHistory();
