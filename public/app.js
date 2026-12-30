/**
 * app.js — Photo Studio client.
 *
 * Decodes the uploaded image in the browser (canvas handles PNG/JPG/GIF/
 * WebP/BMP/SVG), downsamples it, then asks the local server to digitise it
 * into stitches. The server answers with a .dst (base64), an SVG preview and
 * stats; this file renders them and offers the download.
 */

const $ = (id) => document.getElementById(id);

const MAX_DIM = 560; // downsample ceiling — embroidery resolution is far lower

const QUALITY = {
  economy: { pitchMm: 1.0, stepMm: 5, hint: 'Row spacing 1.0 mm · stitch length ≤ 5 mm' },
  standard: { pitchMm: 0.6, stepMm: 3, hint: 'Row spacing 0.6 mm · stitch length ≤ 3 mm' },
  detailed: { pitchMm: 0.4, stepMm: 2, hint: 'Row spacing 0.4 mm · stitch length ≤ 2 mm' },
};

const state = {
  name: 'photo',
  width: 0,
  height: 0,
  rgba: null, // Uint8ClampedArray, opaque, downsampled
  lastDst: null, // Uint8Array of the latest .dst
  lastSvg: null, // stitch SVG (bg + legend stripped) for the 3D Mockup handoff
  busy: false,
};

/* ---------- image loading ---------- */

function loadFile(file) {
  if (!file || !file.type.startsWith('image/')) {
    setStatus('That does not look like an image — try a PNG or JPG.', true);
    return;
  }
  state.name = file.name.replace(/\.[^.]+$/, '') || 'photo';
  setStatus(`Loading ${file.name}…`);
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    URL.revokeObjectURL(url);
    const scale = Math.min(1, MAX_DIM / Math.max(img.width, img.height));
    state.width = Math.max(1, Math.round(img.width * scale));
    state.height = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = state.width;
    canvas.height = state.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
    // Neutralise the RGB of clearly-transparent pixels to white so smoothing
    // cannot bleed dark fringes into the subject; the alpha channel still
    // tells the server which pixels to drop ("Remove — transparent pixels").
    let transparent = 0;
    for (let i = 0; i < data.data.length; i += 4) {
      if (data.data[i + 3] < 128) {
        data.data[i] = 255;
        data.data[i + 1] = 255;
        data.data[i + 2] = 255;
        transparent += 1;
      }
    }
    state.rgba = data.data;
    if (transparent > (data.data.length / 4) * 0.02) {
      $('bgMode').value = 'alpha';
      syncBgUi();
    }

    // Show the downsampled source as the thumbnail.
    const thumb = $('thumb');
    thumb.width = state.width;
    thumb.height = state.height;
    thumb.getContext('2d').putImageData(data, 0, 0);
    thumb.hidden = false;
    $('dropHint').hidden = true;
    $('dropzone').classList.add('has-image');
    $('go').disabled = false;
    updateSizeOut();
    digitize();
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
    setStatus('Could not decode that image.', true);
  };
  img.src = url;
}

/* ---------- options ---------- */

function currentOptions() {
  const mode = document.querySelector('input[name="mode"]:checked').value;
  const q = QUALITY[$('quality').value];
  const widthMm = Number($('widthMm').value) || 80;
  return {
    mode,
    widthMm,
    heightMm: Math.max(5, Math.round((widthMm * state.height) / state.width)),
    pitchMm: q.pitchMm,
    stepMm: q.stepMm,
    colors: Number($('colors').value),
    brightness: Number($('brightness').value),
    contrast: Number($('contrast').value),
    threshold: Number($('threshold').value),
    smooth: Number($('smooth').value),
    despeckleMm2: Number($('despeckle').value) || 0,
    background: $('bgMode').value,
    bgColor: hexToRgb($('bgColor').value),
    bgTolerance: Number($('bgTol').value),
  };
}

const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function syncBgUi() {
  $('bgColorRow').hidden = $('bgMode').value !== 'color';
}

function updateSizeOut() {
  if (!state.width) {
    $('sizeOut').textContent = '—';
    return;
  }
  const o = currentOptions();
  $('sizeOut').textContent = `≈ ${o.widthMm} × ${o.heightMm} mm`;
}

function syncModeUi() {
  const lineart = document.querySelector('input[name="mode"]:checked').value === 'lineart';
  $('thresholdRow').hidden = !lineart;
  $('photoOnly').style.opacity = lineart ? 0.4 : 1;
  $('colors').disabled = lineart;
}

/* ---------- server round-trip ---------- */

function toBase64(bytes) {
  let s = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    s += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
  }
  return btoa(s);
}

let debounceTimer = null;
function scheduleDigitize() {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(digitize, 450);
}

async function digitize() {
  if (!state.rgba || state.busy) return;
  state.busy = true;
  $('go').disabled = true;
  setStatus('Digitising…', false, true);
  try {
    const res = await fetch('/api/digitize', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: state.name,
        width: state.width,
        height: state.height,
        pixels: toBase64(state.rgba),
        options: currentOptions(),
      }),
    });
    const out = await res.json();
    if (!res.ok) throw new Error(out.error ?? `server error ${res.status}`);
    render(out);
    setStatus(`Ready — ${out.stats.stitches.toLocaleString('en-US')} stitches, ${out.stats.layers.length} colour${out.stats.layers.length === 1 ? '' : 's'}.`);
  } catch (err) {
    setStatus(err.message, true);
  } finally {
    state.busy = false;
    $('go').disabled = !state.rgba;
  }
}

function render(out) {
  $('preview').innerHTML = out.svg;
  const s = out.stats;
  $('stats').hidden = false;
  $('statsList').innerHTML = [
    `<li><strong>${s.stitches.toLocaleString('en-US')}</strong> stitches</li>`,
    `<li><strong>${s.layers.length}</strong> thread colour${s.layers.length === 1 ? '' : 's'} (${Math.max(0, s.layers.length - 1)} machine stop${s.layers.length - 1 === 1 ? '' : 's'})</li>`,
    `<li>Size <strong>${s.widthMm} × ${s.heightMm} mm</strong></li>`,
    `<li>File size <strong>${(s.bytes / 1024).toFixed(1)} KB</strong></li>`,
  ].join('');
  $('warnings').innerHTML = (out.warnings ?? [])
    .map((w) => `<div class="warn">⚠ ${w}</div>`)
    .join('');
  $('legend').innerHTML = s.layers
    .map(
      (l, i) =>
        `<span class="chip"><span class="swatch" style="background:${l.color}"></span>` +
        `${i + 1}. ${l.stitches.toLocaleString('en-US')} st</span>`,
    )
    .join('');

  // Keep the .dst for download.
  const bin = atob(out.dst);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  state.lastDst = bytes;
  // Keep a transparent stitch SVG for the Mockup Studio handoff: strip the
  // background rect and the threads legend so the decal comes out clean.
  state.lastSvg = out.svg.replace(/<rect[^>]*\/>/g, '').replace(/<text[\s\S]*?<\/text>/g, '');
  $('mockup3d').hidden = false;
  const dl = $('download');
  dl.hidden = false;
  dl.onclick = () => {
    const blob = new Blob([bytes], { type: 'application/octet-stream' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${state.name}-embroidery.dst`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
}

function setStatus(text, isError = false, busy = false) {
  const el = $('status');
  el.textContent = text;
  el.classList.toggle('busy', busy);
  el.style.color = isError ? '#c0392b' : '';
}

/* ---------- wiring ---------- */

const dz = $('dropzone');
dz.addEventListener('click', () => $('file').click());
dz.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') $('file').click();
});
$('file').addEventListener('change', (e) => loadFile(e.target.files[0]));
for (const ev of ['dragenter', 'dragover']) {
  dz.addEventListener(ev, (e) => {
    e.preventDefault();
    dz.classList.add('drag');
  });
}
for (const ev of ['dragleave', 'drop']) {
  dz.addEventListener(ev, (e) => {
    e.preventDefault();
    dz.classList.remove('drag');
  });
}
dz.addEventListener('drop', (e) => loadFile(e.dataTransfer.files[0]));

$('widthMm').addEventListener('input', () => {
  updateSizeOut();
  scheduleDigitize();
});
$('sizePresets').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-mm]');
  if (!btn) return;
  $('widthMm').value = btn.dataset.mm;
  for (const b of $('sizePresets').querySelectorAll('button')) b.classList.toggle('on', b === btn);
  updateSizeOut();
  scheduleDigitize();
});
$('quality').addEventListener('change', () => {
  $('qualityHint').textContent = QUALITY[$('quality').value].hint;
  scheduleDigitize();
});
for (const id of ['colors', 'brightness', 'contrast', 'threshold', 'smooth', 'despeckle']) {
  $(id).addEventListener('input', () => {
    const out = $(`${id}Out`);
    if (out) out.textContent = $(id).value;
    scheduleDigitize();
  });
}
for (const radio of document.querySelectorAll('input[name="mode"]')) {
  radio.addEventListener('change', () => {
    syncModeUi();
    scheduleDigitize();
  });
}
$('bgMode').addEventListener('change', () => {
  syncBgUi();
  scheduleDigitize();
});
$('bgColor').addEventListener('input', scheduleDigitize);
$('bgTol').addEventListener('input', () => {
  $('bgTolOut').textContent = $('bgTol').value;
  scheduleDigitize();
});

// Click the thumbnail to sample a colour as the background reference.
$('thumb').addEventListener('click', (e) => {
  if (!state.rgba) return;
  const rect = e.target.getBoundingClientRect();
  const x = Math.min(
    state.width - 1,
    Math.max(0, Math.floor(((e.clientX - rect.left) / rect.width) * state.width)),
  );
  const y = Math.min(
    state.height - 1,
    Math.max(0, Math.floor(((e.clientY - rect.top) / rect.height) * state.height)),
  );
  const i = (y * state.width + x) * 4;
  $('bgColor').value = `#${[state.rgba[i], state.rgba[i + 1], state.rgba[i + 2]]
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')}`;
  $('bgMode').value = 'color';
  syncBgUi();
  scheduleDigitize();
});
$('go').addEventListener('click', digitize);

// Hand the current stitch design to the 3D Mockup Studio (new tab).
$('mockup3d').addEventListener('click', () => {
  if (!state.lastSvg) return;
  sessionStorage.setItem(
    'embrodory.mockup.design',
    JSON.stringify({ svg: state.lastSvg, name: state.name }),
  );
  window.open('/mockup.html', '_blank');
});

syncModeUi();
syncBgUi();
updateSizeOut();

/**
 * Self-test mode (?selftest=1): build a synthetic image in-page and run the
 * full client → server → DST pipeline, so the whole flow can be verified
 * headlessly (npm run studio, then open /?selftest=1). Ends with the status
 * line "SELFTEST OK …" or the error.
 */
if (new URLSearchParams(location.search).has('selftest')) {
  const W = 240;
  const H = 180;
  const rgba = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const i = (y * W + x) * 4;
      const hillY = 120 + 18 * Math.sin(x / 28) + 8 * Math.sin(x / 9);
      const sun = Math.hypot(x - 170, y - 50) < 22;
      let r;
      let g;
      let b;
      if (sun) {
        [r, g, b] = [255, 214, 64];
      } else if (y > hillY) {
        [r, g, b] = [46, 84, 46];
      } else {
        const t = y / hillY;
        r = 40 + 215 * t * t;
        g = 60 + 130 * t;
        b = 170 - 120 * t;
      }
      rgba[i] = r;
      rgba[i + 1] = g;
      rgba[i + 2] = b;
      rgba[i + 3] = 255;
    }
  }
  state.name = 'selftest';
  state.width = W;
  state.height = H;
  state.rgba = rgba;
  $('go').disabled = false;
  digitize().then(() => {
    const ok = !$('download').hidden;
    setStatus(`${ok ? 'SELFTEST OK' : 'SELFTEST FAIL'} — ${$('status').textContent}`);
  });
}