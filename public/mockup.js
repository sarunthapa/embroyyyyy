/**
 * mockup.js — Embrodory Mockup Studio client.
 *
 * Loads the bundled CC0 garment GLBs (public/mockup/models) into a three.js
 * scene and projects a design onto the chest as a decal that follows the
 * fabric's folds and lighting. Designs come from an uploaded image — option-
 * ally run through the studio digitiser so the mockup shows real stitches —
 * or from the Photo Studio handoff (sessionStorage), which is already a
 * stitch preview. Orbit, tint the garment and export a 2048×2048 PNG.
 *
 * three.js is vendored under public/vendor/three (see mockup.html's
 * import map) so the project stays dependency-free.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const $ = (id) => document.getElementById(id);

/** sessionStorage key the Photo Studio writes its stitch SVG into. */
const HANDOFF_KEY = 'embrodory.mockup.design';

/** Every bundled garment is normalised to this height (metres). */
const GARMENT_H = 1.9;

const GARMENTS = [
  // `front` is the outward direction of the print side, measured once with
  // ?detect=1; the raycast heuristic only guesses for models added later.
  { id: 'hoodie-black', label: 'Hoodie · black', file: 'mockup/models/hoodie-black.glb', front: [0, 1] },
  { id: 'hoodie-white', label: 'Hoodie · white', file: 'mockup/models/hoodie-white.glb', front: [0, 1] },
  { id: 'hoodie-zip', label: 'Zip hoodie', file: 'mockup/models/hoodie-zip.glb', front: [0, 1] },
  { id: 'jacket-casual', label: 'Casual jacket', file: 'mockup/models/jacket-casual.glb', front: [0, 1] },
  { id: 'jacket-denim', label: 'Denim jacket', file: 'mockup/models/jacket-denim.glb', front: [0, 1] },
  { id: 'jacket-leather', label: 'Leather biker', file: 'mockup/models/jacket-leather.glb', front: [0, 1] },
];

const state = {
  garment: null,
  designTexture: null,
  designAspect: 1,
  decal: null,
  /** Outward horizontal ray direction the chest projector faces. */
  side: [0, 1],
  /** { kind:'image', img } | { kind:'svg', svg, name } — latest design source. */
  pending: null,
  busy: false,
};

let renderer, scene, camera, controls, ground, garmentRoot;
let garmentMeshes = [];
let garmentMaterials = [];
const raycaster = new THREE.Raycaster();
const loader = new GLTFLoader();

/* ---------- three.js scene ---------- */

function initScene() {
  renderer = new THREE.WebGLRenderer({
    canvas: $('scene'),
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true, // needed for exportPNG()
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xeef1f4);

  // Soft studio reflections for the PBR garments.
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const key = new THREE.DirectionalLight(0xffffff, 1.7);
  key.position.set(3, 5, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 15;
  key.shadow.camera.left = -2.5;
  key.shadow.camera.right = 2.5;
  key.shadow.camera.top = 3;
  key.shadow.camera.bottom = -1;
  key.shadow.bias = -0.0004;
  scene.add(key);

  ground = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 30),
    new THREE.ShadowMaterial({ opacity: 0.22 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(1.5, 1.35, 2.9);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0.95, 0);
  controls.enableDamping = true;
  controls.update();
  controls.saveState();

  const fit = () => {
    const box = $('viewport').getBoundingClientRect();
    const w = Math.max(1, Math.floor(box.width));
    const h = Math.max(1, Math.floor(box.height));
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };
  new ResizeObserver(fit).observe($('viewport'));
  fit();

  renderer.setAnimationLoop(() => {
    controls.update();
    renderer.render(scene, camera);
  });
}

/* ---------- garment loading ---------- */

function disposeDeep(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m) continue;
      for (const v of Object.values(m)) if (v && v.isTexture) v.dispose();
      m.dispose();
    }
  });
}

async function loadGarment(g) {
  state.garment = g;
  for (const b of $('garmentList').querySelectorAll('button')) {
    b.classList.toggle('on', b.dataset.id === g.id);
  }
  setStatus(`Loading ${g.label}…`, true);
  try {
    const gltf = await loader.loadAsync(g.file);
    if (garmentRoot) {
      scene.remove(garmentRoot);
      disposeDeep(garmentRoot);
    }
    garmentRoot = gltf.scene;
    scene.add(garmentRoot);

    // Normalise: 1.9 m tall, centred on X/Z, standing on the ground plane.
    // (The matrix must be current before Box3/raycast reads it.)
    scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(garmentRoot);
    const size = box.getSize(new THREE.Vector3());
    garmentRoot.scale.setScalar(GARMENT_H / Math.max(size.y, 1e-6));
    scene.updateMatrixWorld(true);
    const box2 = new THREE.Box3().setFromObject(garmentRoot);
    const centre = box2.getCenter(new THREE.Vector3());
    garmentRoot.position.set(-centre.x, -box2.min.y, -centre.z);
    scene.updateMatrixWorld(true);

    garmentMeshes = [];
    garmentMaterials = [];
    garmentRoot.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;
      garmentMeshes.push(o);
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (m && !garmentMaterials.includes(m)) garmentMaterials.push(m);
      }
    });

    // Face the print side at the garment, then re-apply tint and design.
    // Bundled garments ship with their verified print side; the raycast
    // heuristic only guesses for models added later.
    state.side = g.front ?? detectFrontSide();
    // Frame the camera on the detected print side so the default view faces
    // the chest, three-quarter on.
    const [sx, sz] = state.side;
    const vx = sx + 0.55;
    const vz = sz + 0.55;
    const vl = Math.hypot(vx, vz) || 1;
    camera.position.set((vx / vl) * 3.4, 1.4, (vz / vl) * 3.4);
    controls.target.set(0, 0.95, 0);
    controls.update();
    applyTint();
    if (state.designTexture) placeDesign();
    setStatus(`${g.label} loaded — drag to orbit, scroll to zoom.`);
  } catch (err) {
    setStatus(`Could not load ${g.label}: ${err.message ?? err}`, true);
  }
}

/* ---------- design textures ---------- */

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('could not decode that image'));
    img.src = url;
  });
}

/**
 * The digitiser/Photo-Studio SVG carries a background rect and a threads
 * legend; strip both so the decal texture is transparent stitch artwork.
 */
function cleanStitchSvg(svg) {
  return svg.replace(/<rect[^>]*\/>/g, '').replace(/<text[\s\S]*?<\/text>/g, '');
}

/**
 * Rasterise a stitch SVG synchronously. The digitiser output is only stroked
 * paths, so Path2D reproduces it exactly — no <img> decode step, which keeps
 * the pipeline deterministic (and headless-testable).
 */
function stitchSvgToCanvas(svg) {
  const doc = new DOMParser().parseFromString(cleanStitchSvg(svg), 'image/svg+xml');
  if (doc.querySelector('parsererror')) throw new Error('malformed stitch SVG');
  const root = doc.documentElement;
  const vb = (root.getAttribute('viewBox') ?? '').trim().split(/[\s,]+/).map(Number);
  if (vb.length !== 4 || !vb.every(Number.isFinite)) throw new Error('stitch SVG has no viewBox');
  const [vx, vy, vw, vh] = vb;
  if (!(vw > 0) || !(vh > 0)) throw new Error('empty stitch design');
  const scale = 1400 / Math.max(vw, vh);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(vw * scale));
  canvas.height = Math.max(1, Math.round(vh * scale));
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  ctx.translate(-vx, -vy);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const p of doc.querySelectorAll('path')) {
    ctx.strokeStyle = p.getAttribute('stroke') ?? '#000000';
    ctx.lineWidth = Number(p.getAttribute('stroke-width') ?? 1);
    ctx.stroke(new Path2D(p.getAttribute('d') ?? ''));
  }
  return canvas;
}

function imageToCanvas(img) {
  const maxDim = 1400;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
  canvas.height = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function applyCanvas(canvas) {
  if (state.designTexture) state.designTexture.dispose();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  state.designTexture = tex;
  state.designAspect = canvas.width / canvas.height;
}

/** Round-trip an uploaded image through /api/digitize; returns its SVG. */
async function digitizeImage(img) {
  const MAX_DIM = 560; // same ceiling the Photo Studio uses
  const scale = Math.min(1, MAX_DIM / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h);
  let bin = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < data.data.length; i += CHUNK) {
    bin += String.fromCharCode.apply(null, data.data.subarray(i, i + CHUNK));
  }
  const res = await fetch('/api/digitize', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      name: 'mockup',
      width: w,
      height: h,
      pixels: btoa(bin),
      options: {
        widthMm: 90,
        heightMm: Math.max(5, Math.round((90 * h) / w)),
        pitchMm: 0.6,
        stepMm: 3,
        colors: 5,
        mode: 'photo',
        brightness: 0,
        contrast: 0,
        threshold: 128,
        smooth: 1,
        despeckleMm2: 1,
        background: $('bgPick').value,
      },
    }),
  });
  const out = await res.json();
  if (!res.ok) throw new Error(out.error ?? `server error ${res.status}`);
  return out.svg;
}

async function applyDesign() {
  if (!state.pending || state.busy) return;
  state.busy = true;
  try {
    if (state.pending.kind === 'svg') {
      // Already a stitch preview from the Photo Studio.
      applyCanvas(stitchSvgToCanvas(state.pending.svg));
      setDesignStatus(`Stitch design loaded — “${state.pending.name}”.`);
    } else if ($('stitchMode').checked) {
      setDesignStatus('Digitising…');
      applyCanvas(stitchSvgToCanvas(await digitizeImage(state.pending.img)));
      setDesignStatus('Digitised — the mockup shows real stitches.');
    } else {
      applyCanvas(imageToCanvas(state.pending.img));
      setDesignStatus('Design loaded as a flat print (stitch mode off).');
    }
    placeDesign();
  } catch (err) {
    setDesignStatus(`Design failed (${err.message}) — using the flat image.`, true);
    if (state.pending.kind === 'image') {
      try {
        applyCanvas(imageToCanvas(state.pending.img));
        placeDesign();
      } catch {
        /* nothing left to show */
      }
    }
  } finally {
    state.busy = false;
  }
}

/* ---------- decal placement ---------- */

/**
 * Raycast horizontally at chest height from outside the garment towards the
 * centre; returns the first surface hit, or null. `side` is the outward
 * horizontal direction the ray starts from.
 */
function chestHit(chestY, side) {
  const [dx, dz] = side;
  raycaster.set(
    new THREE.Vector3(dx * 6, chestY, dz * 6),
    new THREE.Vector3(-dx, 0, -dz).normalize(),
  );
  raycaster.far = 12;
  const hits = raycaster.intersectObjects(garmentMeshes, false);
  return hits[0] ?? null;
}

/**
 * The bundled ghost-mannequin garments are near-symmetric front-to-back, but
 * the front is the print surface (pocket, zip, placket), so it carries more
 * depth relief than the flat back. Cast a small grid of rays at chest height
 * from each side and keep the side whose hits spread the most.
 */
function detectFrontSide() {
  const chestY = GARMENT_H * 0.6;
  let best = [0, 1];
  let bestSpread = -1;
  for (const side of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    const [dx, dz] = side;
    const px = -dz; // horizontal axis perpendicular to the ray fan
    const pz = dx;
    const depths = [];
    for (const oy of [-0.15, 0, 0.15]) {
      for (const ox of [-0.22, 0, 0.22]) {
        raycaster.set(
          new THREE.Vector3(dx * 6 + px * ox, chestY + oy, dz * 6 + pz * ox),
          new THREE.Vector3(-dx, 0, -dz),
        );
        raycaster.far = 12;
        const hits = raycaster.intersectObjects(garmentMeshes, false);
        const hit = hits[0];
        if (!hit) continue;
        // Ignore sleeves and edge wraps: only the torso's central column
        // counts, so a round sleeve tube can't out-relief the chest.
        const perp = hit.point.x * px + hit.point.z * pz;
        if (Math.abs(perp) > 0.4) continue;
        depths.push(hit.point.x * dx + hit.point.z * dz);
      }
    }
    if (depths.length < 4) continue;
    const mean = depths.reduce((a, b) => a + b, 0) / depths.length;
    const spread = Math.sqrt(depths.reduce((a, b) => a + (b - mean) ** 2, 0) / depths.length);
    if (spread > bestSpread) {
      bestSpread = spread;
      best = side;
    }
  }
  return best;
}

function placeDesign() {
  if (!state.designTexture || !garmentMeshes.length) return;
  const chestY = GARMENT_H * (Number($('dHeight').value) / 100);
  const hit = chestHit(chestY, state.side);
  if (!hit) {
    setDesignStatus('No surface found at that height — try a different height or side.', true);
    return;
  }

  // Projector basis: local Z along the surface normal (DecalGeometry
  // projects along it), local Y as upright as possible, X completing the
  // right-handed frame — this keeps the design unmirrored on every side.
  const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize();
  const xAxis = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), normal);
  if (xAxis.lengthSq() < 1e-8) xAxis.set(1, 0, 0); // normal straight up/down
  xAxis.normalize();
  const yAxis = new THREE.Vector3().crossVectors(normal, xAxis).normalize();
  const orientation = new THREE.Euler().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(xAxis, yAxis, normal),
  );

  const position = hit.point.clone().addScaledVector(normal, 0.002);
  const w = Number($('dSize').value) / 100; // metres
  const size = new THREE.Vector3(w, w / state.designAspect, 0.25);

  if (state.decal) {
    scene.remove(state.decal);
    state.decal.geometry.dispose();
    state.decal.material.dispose();
    state.decal = null;
  }
  const material = new THREE.MeshStandardMaterial({
    map: state.designTexture,
    transparent: true,
    roughness: 0.92,
    metalness:0,
    polygonOffset: true,
    polygonOffsetFactor: -4, // keep the decal in front of the fabric
    polygonOffsetUnits: -4,
    depthWrite: false,
  });
  state.decal = new THREE.Mesh(new DecalGeometry(hit.object, position, orientation, size), material);
  state.decal.renderOrder = 2;
  state.decal.receiveShadow = true;
  scene.add(state.decal);
}

/* ---------- garment tint ---------- */

function applyTint() {
  const c = new THREE.Color($('tint').value);
  for (const m of garmentMaterials) m.color.copy(c);
}

/* ---------- export ---------- */

function exportPNG(transparent) {
  const w = 2048;
  const h = 2048;
  const prevBg = scene.background;
  const prevGround = ground.visible;
  const prevSize = new THREE.Vector2();
  renderer.getSize(prevSize);
  const prevPR = renderer.getPixelRatio();

  renderer.setPixelRatio(1);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (transparent) {
    scene.background = null;
    ground.visible = false;
  }
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/png');

  // Restore the live view.
  scene.background = prevBg;
  ground.visible = prevGround;
  renderer.setPixelRatio(prevPR);
  renderer.setSize(prevSize.x, prevSize.y, false);
  camera.aspect = prevSize.x / prevSize.y;
  camera.updateProjectionMatrix();

  const a = document.createElement('a');
  a.href = url;
  a.download = `embrodory-mockup-${state.garment?.id ?? 'garment'}.png`;
  a.click();
}

/* ---------- UI ---------- */

function setStatus(text, busy = false) {
  const el = $('status');
  el.textContent = text;
  el.classList.toggle('busy', busy);
}

function setDesignStatus(text, isError = false) {
  const el = $('designStatus');
  el.textContent = text;
  el.style.color = isError ? '#c0392b' : '';
}

function buildGarmentList() {
  const list = $('garmentList');
  for (const g of GARMENTS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.id = g.id;
    b.textContent = g.label;
    b.addEventListener('click', () => loadGarment(g));
    list.appendChild(b);
  }
}

let placeTimer = null;
function schedulePlace() {
  clearTimeout(placeTimer);
  placeTimer = setTimeout(placeDesign, 60);
}

function wireUi() {
  $('designFile').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file || !file.type.startsWith('image/')) return;
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImage(url);
      state.pending = { kind: 'image', img };
      $('bgRow').hidden = !$('stitchMode').checked;
      await applyDesign();
    } catch {
      setDesignStatus('Could not decode that image.', true);
    } finally {
      URL.revokeObjectURL(url);
    }
  });

  $('stitchMode').addEventListener('change', () => {
    $('bgRow').hidden = !$('stitchMode').checked;
    if (state.pending?.kind === 'image') applyDesign();
  });
  $('bgPick').addEventListener('change', () => {
    if (state.pending?.kind === 'image' && $('stitchMode').checked) applyDesign();
  });

  $('dSize').addEventListener('input', () => {
    $('dSizeOut').textContent = `${$('dSize').value} cm`;
    schedulePlace();
  });
  $('dHeight').addEventListener('input', () => {
    $('dHeightOut').textContent = `${$('dHeight').value}%`;
    schedulePlace();
  });

  $('flipSide').addEventListener('click', () => {
    state.side = [-state.side[0], -state.side[1]];
    placeDesign();
  });
  $('placeFromView').addEventListener('click', () => {
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    dir.y = 0;
    if (dir.lengthSq() < 1e-8) return;
    dir.normalize();
    // The surface facing the camera is the one we stamp on.
    state.side = [-dir.x, -dir.z];
    placeDesign();
  });

  $('tint').addEventListener('input', applyTint);
  $('exportPng').addEventListener('click', () => exportPNG(false));
  $('exportPngAlpha').addEventListener('click', () => exportPNG(true));
}

/* ---------- boot ---------- */

/** ?demo=1 — a synthetic stitch design (same SVG shape the digitiser emits)
 *  so the whole mockup pipeline can be exercised without an upload. */
const DEMO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 180" width="400" height="360">
  <rect width="100%" height="100%" fill="#b8bec6"/>
  <path d="M100 160 C 40 110, 20 70, 40 45 C 60 20, 90 30, 100 55 C 110 30, 140 20, 160 45 C 180 70, 160 110, 100 160 Z" fill="none" stroke="#c0392b" stroke-width="6" stroke-linecap="round"/>
  <path d="M100 140 C 55 100, 38 70, 52 52 C 66 34, 90 42, 100 62" fill="none" stroke="#e74c3c" stroke-width="4" stroke-linecap="round"/>
  <text x="8" y="16" font-family="monospace" font-size="11" fill="#222">threads: demo heart</text>
</svg>`;

function readHandoff() {
  try {
    const raw = sessionStorage.getItem(HANDOFF_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    return data && typeof data.svg === 'string' ? data : null;
  } catch {
    return null;
  }
}

// Surface unexpected failures in the status line rather than failing silently.
window.addEventListener('error', (e) => setStatus(`Script error: ${e.message}`, true));
window.addEventListener('unhandledrejection', (e) =>
  setStatus(`Script error: ${e.reason?.message ?? e.reason}`, true),
);

// Small debug surface for headless checks and console tinkering.
window.embrodory = {
  GARMENTS,
  state,
  loadGarment,
  placeDesign,
  detectFrontSide,
  get camera() { return camera; },
  get controls() { return controls; },
};

async function boot() {
  buildGarmentList();
  wireUi();
  initScene();

  // ?detect=1 — measure each bundled garment's print side once (headless
  // setup aid); the result is baked into the GARMENTS table as `front`.
  if (new URLSearchParams(location.search).has('detect')) {
    const report = [];
    for (const g of GARMENTS) {
      await loadGarment(g);
      report.push(`${g.id}: ${state.side.join(',')}`);
    }
    $('status').textContent = `FRONT SIDES → ${report.join(' · ')}`;
    return;
  }

  await loadGarment(GARMENTS[0]);

  const handoff = readHandoff();
  if (handoff) {
    state.pending = { kind: 'svg', svg: handoff.svg, name: handoff.name ?? 'photo' };
    await applyDesign();
  } else if (new URLSearchParams(location.search).has('demo')) {
    state.pending = { kind: 'svg', svg: DEMO_SVG, name: 'demo heart' };
    await applyDesign();
  }
}

boot();