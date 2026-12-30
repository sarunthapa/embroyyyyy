// Hero3DHoodie — Realistic 3D Black Hoodie + Continuous 3D Purple Embroidery Thread (Three.js GLB PBR)
// Strips internal Avatar_Mannequin from hoodie.glb so ONLY the full-scale ghost-mannequin 3D hoodie
// (hood, sleeves, cuffs, hem rib, kangaroo pocket, drawstrings) renders cleanly under studio 4-point lighting,
// with PBR velvet fleece sheen, surface-conforming DecalGeometry chest embroidery, and a graceful
// non-intersecting braided purple TubeGeometry embroidery thread wrapping around the hoodie.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EmbroideryMapper } from '../garment3d/EmbroideryMapper.js';
import { EmbroideryMaterial } from '../garment3d/EmbroideryMaterial.js';

const HOODIE_GLB_REMOTE = 'https://cdn.jsdelivr.net/gh/stealthcrsh/ai-3d-studio@main/examples/glb-static/hoodie.glb';
const TSHIRT_GLB_LOCAL = '/assets/garments/tshirt.glb';

// Shared in-memory binary GLB cache so Hero + 3D Studio Card download hoodie.glb only ONCE
const glbBufferCache = new Map();
async function fetchGlbBuffer(urls) {
  const cacheKey = urls[0];
  if (glbBufferCache.has(cacheKey)) return glbBufferCache.get(cacheKey);
  const p = (async () => {
    let lastErr = null;
    for (const u of urls) {
      try {
        const res = await fetch(u, { mode: 'cors' });
        if (res.ok) return await res.arrayBuffer();
      } catch (e) {
        lastErr = e;
      }
    }
    throw lastErr || new Error('Failed to load GLB asset');
  })();
  glbBufferCache.set(cacheKey, p);
  return p;
}

function createFleeceFabricTextures() {
  const s = 512;
  const bumpC = document.createElement('canvas');
  bumpC.width = s; bumpC.height = s;
  const ctx = bumpC.getContext('2d');
  const img = ctx.createImageData(s, s);
  const d = img.data;

  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const i = (y * s + x) * 4;
      // Subtle jersey/fleece vertical wale + soft cotton grain
      const wale = Math.sin(x * 1.15) * 0.36 + Math.sin(y * 0.85) * 0.24;
      const twill = Math.sin((x + y) * 0.55) * 0.18;
      const grain = (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
      const v = Math.max(0, Math.min(255, Math.round((0.5 + wale * 0.24 + twill * 0.16 + (grain - 0.5) * 0.26) * 255)));
      d[i] = d[i + 1] = d[i + 2] = v;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const bump = new THREE.CanvasTexture(bumpC);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(6, 6);
  bump.anisotropy = 8;
  return bump;
}

function createThreadTwistTextures() {
  const w = 512, h = 64;
  const colC = document.createElement('canvas');
  colC.width = w; colC.height = h;
  const cCtx = colC.getContext('2d');
  const cImg = cCtx.createImageData(w, h);

  const bumpC = document.createElement('canvas');
  bumpC.width = w; bumpC.height = h;
  const bCtx = bumpC.getContext('2d');
  const bImg = bCtx.createImageData(w, h);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      // 3-ply twisted rayon silk embroidery thread ridge pattern
      const twist = 0.5 + 0.5 * Math.sin(x * 0.28 + y * 0.45);
      const sheen = Math.pow(twist, 1.8);
      // Rich studio-lit violet embroidery yarn (not flat neon)
      cImg.data[i]     = Math.min(255, Math.round(138 + sheen * 86));
      cImg.data[i + 1] = Math.min(255, Math.round(52 + sheen * 116));
      cImg.data[i + 2] = Math.min(255, Math.round(230 + sheen * 25));
      cImg.data[i + 3] = 255;

      const bv = Math.round(twist * 255);
      bImg.data[i] = bImg.data[i + 1] = bImg.data[i + 2] = bv;
      bImg.data[i + 3] = 255;
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const map = new THREE.CanvasTexture(colC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(14, 1);

  const bump = new THREE.CanvasTexture(bumpC);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(14, 1);

  return { map, bump };
}

export class Hero3DHoodie {
  constructor(container, {
    mode = 'hero', // 'hero' | 'card'
    logoCanvas = null,
    defaultColor = '#14141d',
    onStatus = null,
    onError = null,
  } = {}) {
    this.container = container;
    this.mode = mode;
    this.logoCanvas = logoCanvas;
    this.garmentColor = defaultColor;
    this.onStatus = onStatus;
    this.onError = onError;

    this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.isMobile = window.innerWidth <= 760;
    this.disposed = false;
    this.visible = true;
    this.loadedModelKey = null;

    // Three-quarter front studio framing in hero, subtle turntable in card
    this.baseYaw = mode === 'hero' ? -0.22 : -0.14;
    this.dragYaw = this.baseYaw;
    this.dragPitch = 0.03;
    this.targetYaw = this.dragYaw;
    this.targetPitch = this.dragPitch;
    this.userHasDragged = false;
    this.mouseX = 0;
    this.mouseY = 0;
    this.scrollZoom = 0;
    this.scrollYawOffset = 0;
    this.dragging = false;
    this.lastPtr = { x: 0, y: 0 };

    this.garmentGroup = new THREE.Group();
    this.threadGroup = new THREE.Group();
    this.garmentRoot = null;
    this.garmentMeshes = [];
    this.chestMeshes = [];
    this.embMatHandle = null;
    this.threadTubes = [];
    this.fleeceBump = createFleeceFabricTextures();
    this.threadTex = createThreadTwistTextures();

    if (!this._initScene()) return;
    this._initLoaders();
    this._buildPurpleThreads();
    this._bindEvents();
    this._observeVisibility();
    this._startLoop();
  }

  _initScene() {
    const w = this.container.clientWidth || (this.mode === 'hero' ? 660 : 340);
    const h = this.container.clientHeight || (this.mode === 'hero' ? 560 : 340);

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch (err) {
      if (this.onError) this.onError(err);
      return false;
    }

    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.5 : 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isMobile;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();

    const fov = this.mode === 'hero' ? 30 : 32;
    this.camera = new THREE.PerspectiveCamera(fov, w / h, 0.05, 40);
    // Calibrated studio framing so full hood, sleeves, waist hem & sweeping purple threads stay 100% inside viewport
    this.baseCamZ = this.mode === 'hero' ? 3.22 : 3.38;
    this.baseCamY = this.mode === 'hero' ? 0.14 : 0.12;
    this.camera.position.set(0, this.baseCamY, this.baseCamZ);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();

    // Sculpted dark-studio 4-point product lighting: jet-black cotton stays deep & velvety while folds & violet rim pop
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.05);
    keyLight.position.set(2.2, 3.4, 3.6);
    if (!this.isMobile) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0005;
    }

    // Restrained front-left fill preserving rich obsidian shadow depth across fleece folds
    const fillLight = new THREE.DirectionalLight(0xd9ceff, 0.68);
    fillLight.position.set(-2.5, 0.9, 3.2);

    // Signature sculpted purple back-rim carving hood, shoulders & sleeves out of the dark backdrop
    const purpleRim = new THREE.DirectionalLight(0xb366ff, 4.4);
    purpleRim.position.set(-2.6, 2.2, -2.2);

    // Secondary right-side violet edge rim revealing right sleeve contour
    const rightRim = new THREE.DirectionalLight(0x9333ea, 2.8);
    rightRim.position.set(2.5, 0.6, -1.7);

    // Subtle dark-studio hemisphere ambient illumination
    const hemi = new THREE.HemisphereLight(0xbdb5dc, 0x160d29, 0.38);

    this.scene.add(keyLight, fillLight, purpleRim, rightRim, hemi);
    this.scene.add(this.garmentGroup);
    this.scene.add(this.threadGroup);

    if (this.mode === 'hero') {
      // Shift garment & thread subtly left of canvas center to balance the tilted embroidery swatch on the right
      this.garmentGroup.position.x = this.isMobile ? -0.06 : -0.07;
      this.threadGroup.position.x = this.garmentGroup.position.x;
    }

    this.mapper = new EmbroideryMapper(this.garmentGroup);

    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);
    return true;
  }

  _initLoaders() {
    this.gltfLoader = new GLTFLoader();
    const draco = new DRACOLoader();
    draco.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/');
    this.gltfLoader.setDRACOLoader(draco);
    this.dracoLoader = draco;
  }

  // Prompt 3: Continuous physical 3D purple embroidery thread wrapping cleanly around the hoodie with ZERO intersections
  _buildPurpleThreads() {
    const createThreadStrand = (pts, radius, emissiveInt, opacity = 1) => {
      const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal', 0.5);
      const tubularSegs = this.isMobile ? 110 : 196;
      const geo = new THREE.TubeGeometry(curve, tubularSegs, radius, 10, true);
      const mat = new THREE.MeshPhysicalMaterial({
        map: this.threadTex.map,
        bumpMap: this.threadTex.bump,
        bumpScale: 0.018,
        color: 0xd8b4fe,
        emissive: 0x7c3aed,
        emissiveIntensity: emissiveInt,
        roughness: 0.32,
        metalness: 0.06,
        sheen: 0.95,
        sheenRoughness: 0.25,
        sheenColor: new THREE.Color(0xf5e8ff),
        transparent: opacity < 1,
        opacity,
      });
      const mesh = new THREE.Mesh(geo, mat);
      this.threadGroup.add(mesh);
      return { mesh, geo, mat, totalIndices: geo.index ? geo.index.count : 0 };
    };

    if (this.mode === 'hero') {
      // Lower primary sweeping purple embroidery ribbon passing cleanly BELOW the chest logo (across lower pocket/waist)
      // and curving inside canvas bounds (x <= ±0.78) with ZERO edge clipping and ZERO garment intersections
      const mainLoop = [
        new THREE.Vector3(-0.76, -0.22,  0.28),
        new THREE.Vector3(-0.34, -0.40,  0.54),
        new THREE.Vector3( 0.28, -0.22,  0.56),
        new THREE.Vector3( 0.76,  0.04,  0.22),
        new THREE.Vector3( 0.72,  0.26, -0.34),
        new THREE.Vector3( 0.08,  0.34, -0.56),
        new THREE.Vector3(-0.58,  0.18, -0.40),
        new THREE.Vector3(-0.78, -0.02, -0.02),
      ];
      // Fine twisted rayon companion strand running delicately alongside the primary ribbon
      const fineLoop = mainLoop.map((v, i) => v.clone().add(new THREE.Vector3(
        Math.sin(i * 1.3) * 0.012,
        0.016,
        Math.cos(i * 1.3) * 0.012
      )));
      // Upper back shoulder halo looping gracefully BEHIND the hood/collar (never crossing in front of chest logo!)
      const upperHalo = [
        new THREE.Vector3(-0.62,  0.40, -0.10),
        new THREE.Vector3(-0.46,  0.50, -0.36),
        new THREE.Vector3( 0.02,  0.58, -0.52),
        new THREE.Vector3( 0.54,  0.54, -0.32),
        new THREE.Vector3( 0.66,  0.38, -0.06),
        new THREE.Vector3( 0.42,  0.34, -0.28),
        new THREE.Vector3(-0.18,  0.38, -0.44),
      ];

      this.threadTubes.push(
        createThreadStrand(mainLoop, 0.0095, 0.34, 1.0),
        createThreadStrand(fineLoop, 0.0042, 0.26, 0.85),
        createThreadStrand(upperHalo, 0.0072, 0.28, 0.88),
      );
    } else {
      // Single restrained studio waist thread orbiting cleanly BELOW the chest logo inside card bounds
      const cardLoop = [
        new THREE.Vector3(-0.60, -0.26,  0.26),
        new THREE.Vector3(-0.14, -0.40,  0.52),
        new THREE.Vector3( 0.48, -0.20,  0.42),
        new THREE.Vector3( 0.62, -0.02, -0.22),
        new THREE.Vector3( 0.06,  0.04, -0.50),
        new THREE.Vector3(-0.56, -0.10, -0.30),
      ];
      this.threadTubes.push(
        createThreadStrand(cardLoop, 0.0085, 0.32, 0.94),
      );
    }

    this.revealProgress = this.reduced ? 1 : 0;
  }

  async loadGarment(type = 'hoodie', colorHex = this.garmentColor) {
    this.garmentColor = colorHex;
    const key = type === 'tshirt' ? 'tshirt' : 'hoodie';
    if (this.loadedModelKey === key && this.garmentRoot) {
      this.setGarmentColor(colorHex);
      return;
    }

    if (this.onStatus) this.onStatus('Loading 3D garment…');

    const candidateUrls = key === 'tshirt'
      ? [TSHIRT_GLB_LOCAL]
      : [HOODIE_GLB_REMOTE, `/api/proxy-asset?url=${encodeURIComponent(HOODIE_GLB_REMOTE)}`, TSHIRT_GLB_LOCAL];

    let gltf = null;
    try {
      const buf = await fetchGlbBuffer(candidateUrls);
      gltf = await new Promise((resolve, reject) => {
        this.gltfLoader.parse(buf.slice(0), '', resolve, reject);
      });
    } catch {
      gltf = await new Promise((resolve, reject) => {
        this.gltfLoader.load(TSHIRT_GLB_LOCAL, resolve, undefined, reject);
      });
    }

    if (this.disposed) return;

    this._disposeGarment();
    const root = gltf.scene;

    // CRITICAL FIX: Remove internal Avatar_Mannequin / skeleton body meshes from hoodie.glb
    // so ONLY the full-size, recognizable 3D hoodie (hood, sleeves, cuffs, pocket, drawstrings) is framed & lit!
    const toRemove = [];
    root.traverse((obj) => {
      const nm = (obj.name || '').toLowerCase();
      if (nm.includes('avatar') || nm.includes('mannequin')) {
        toRemove.push(obj);
      }
    });
    toRemove.forEach((obj) => {
      if (obj.parent) obj.parent.remove(obj);
      if (obj.isMesh) {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m?.dispose());
      }
    });

    root.updateMatrixWorld(true);

    // Compute exact bounding box of ONLY the garment meshes
    const box = new THREE.Box3();
    const meshes = [];
    const chestMeshes = [];
    root.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = !this.isMobile;
        obj.receiveShadow = !this.isMobile;
        meshes.push(obj);
        box.expandByObject(obj);
        const nm = (obj.name || '').toLowerCase();
        if (nm.includes('body_front') || key === 'tshirt') {
          chestMeshes.push(obj);
        }
      }
    });

    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    // Scale prominently while keeping full hood, sleeves & hem cleanly framed inside studio viewport
    const targetSize = this.mode === 'hero' ? 1.44 : 1.38;
    root.scale.setScalar(targetSize / maxDim);
    root.updateMatrixWorld(true);

    const sBox = new THREE.Box3();
    meshes.forEach((m) => sBox.expandByObject(m));
    const center = sBox.getCenter(new THREE.Vector3());
    root.position.sub(center);
    root.position.y += this.mode === 'hero' ? -0.02 : 0.02;
    root.updateMatrixWorld(true);

    this.garmentRoot = root;
    this.garmentMeshes = meshes;
    this.chestMeshes = chestMeshes.length > 0 ? chestMeshes : meshes;
    this.loadedModelKey = key;
    this.garmentGroup.add(root);

    this.setGarmentColor(colorHex);
    this._projectEmbroidery(key);

    if (this.onStatus) {
      this.onStatus(this.mode === 'hero' ? 'Interactive 3D Hoodie · Drag to Rotate' : '360° Interactive');
    }
  }

  setGarmentColor(hex) {
    this.garmentColor = hex;
    if (!this.garmentRoot) return;

    const baseCol = new THREE.Color(hex);
    // Slightly differentiate cuffs/hem rib and drawstrings for realistic manufactured garment construction
    const ribCol = baseCol.clone().multiplyScalar(0.88);
    const cordCol = baseCol.clone().offsetHSL(0, 0, baseCol.getHSL({}).l < 0.35 ? 0.06 : -0.10);
    const isDark = baseCol.getHSL({}).l < 0.35;

    this.garmentMeshes.forEach((m) => {
      const nm = (m.name || '').toLowerCase();
      const isCord = nm.includes('drawcord');
      const isRib = nm.includes('rib') || nm.includes('cuff');

      // Calibrated matte heavyweight fleece PBR: low envMapIntensity keeps jet-black truly deep obsidian-black
      const oldMats = Array.isArray(m.material) ? m.material : [m.material];
      const existingNormal = oldMats[0]?.normalMap || null;
      const existingAo = oldMats[0]?.aoMap || null;

      const mat = new THREE.MeshPhysicalMaterial({
        color: isCord ? cordCol : (isRib ? ribCol : baseCol),
        normalMap: existingNormal,
        aoMap: existingAo,
        bumpMap: existingNormal ? null : this.fleeceBump,
        bumpScale: isRib ? 0.022 : (isCord ? 0.014 : 0.014),
        roughness: isCord ? 0.78 : (isRib ? 0.92 : 0.88),
        metalness: 0.02,
        envMapIntensity: isCord ? 0.16 : (isDark ? 0.26 : 0.45),
        // Subtle velvety cotton sheen catches directional light on creases without turning dark cotton grey
        sheen: isCord ? 0.08 : (isDark ? 0.36 : 0.20),
        sheenRoughness: 0.72,
        sheenColor: new THREE.Color(isCord ? 0x3b3847 : (isDark ? 0x6b589c : 0xffffff)),
        side: THREE.DoubleSide,
      });

      m.material = mat;
    });
  }

  setLogoCanvas(canvas) {
    this.logoCanvas = canvas;
    if (this.garmentMeshes.length) {
      this._projectEmbroidery(this.loadedModelKey || 'hoodie');
    }
  }

  _projectEmbroidery(modelKey) {
    if (!this.logoCanvas || !this.chestMeshes.length) return;
    if (this.embMatHandle) {
      this.embMatHandle.dispose();
      this.embMatHandle = null;
    }
    this.embMatHandle = EmbroideryMaterial.createFromCanvas(this.logoCanvas, {
      intensity: 1.95,
      preserveColors: true,
    });

    // Reset parent transform briefly so DecalGeometry projects cleanly in garment-local space onto Body_Front
    const savedPos = this.garmentGroup.position.clone();
    const savedRot = this.garmentGroup.rotation.clone();
    this.garmentGroup.position.set(0, 0, 0);
    this.garmentGroup.rotation.set(0, 0, 0);
    this.garmentGroup.updateMatrixWorld(true);

    this.mapper.project(this.chestMeshes, this.embMatHandle.material, {
      dir: [0, 0, 1],
      offset: modelKey === 'tshirt' ? [0.15, 0.12] : [0.14, 0.11],
      size: modelKey === 'tshirt' ? 0.23 : 0.21,
      rotationDeg: 0,
    });

    this.garmentGroup.position.copy(savedPos);
    this.garmentGroup.rotation.copy(savedRot);
    this.garmentGroup.updateMatrixWorld(true);
  }

  _disposeGarment() {
    this.mapper.clear();
    if (!this.garmentRoot) return;
    this.garmentGroup.remove(this.garmentRoot);
    this.garmentRoot.traverse((obj) => {
      if (obj.isMesh) {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m?.dispose());
      }
    });
    this.garmentRoot = null;
    this.garmentMeshes = [];
    this.chestMeshes = [];
  }

  _bindEvents() {
    const dom = this.renderer.domElement;

    dom.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      this.dragging = true;
      this.userHasDragged = true;
      this.lastPtr = { x: e.clientX, y: e.clientY };
      try { dom.setPointerCapture(e.pointerId); } catch {}
    });

    dom.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastPtr.x;
      const dy = e.clientY - this.lastPtr.y;
      this.lastPtr = { x: e.clientX, y: e.clientY };
      this.targetYaw += dx * 0.0085;
      this.targetPitch = Math.max(-0.26, Math.min(0.30, this.targetPitch + dy * 0.005));
    });

    const endDrag = (e) => {
      this.dragging = false;
      try { dom.releasePointerCapture(e.pointerId); } catch {}
    };
    dom.addEventListener('pointerup', endDrag);
    dom.addEventListener('pointercancel', endDrag);

    this._onWinMove = (e) => {
      if (this.isMobile) return;
      this.mouseX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      this.mouseY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    };
    window.addEventListener('pointermove', this._onWinMove, { passive: true });

    this._onResize = () => {
      if (this.disposed || !this.container.clientWidth) return;
      const w = this.container.clientWidth;
      const h = this.container.clientHeight || (this.mode === 'hero' ? 560 : 340);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };
    window.addEventListener('resize', this._onResize, { passive: true });
  }

  _observeVisibility() {
    this._io = new IntersectionObserver((entries) => {
      this.visible = entries.some((e) => e.isIntersecting);
    }, { threshold: 0.02 });
    this._io.observe(this.container);
  }

  _startLoop() {
    const clock = new THREE.Clock();
    const tick = () => {
      if (this.disposed) return;
      this._raf = requestAnimationFrame(tick);
      if (!this.visible || document.hidden) return;

      const dt = Math.min(0.05, clock.getDelta());
      const t = clock.elapsedTime;

      // Prompt 8: Restrained luxury hero presentation (subtle three-quarter oscillation & gentle float — not spinning wildly!)
      // Card mode gently turns 360° to showcase interactive studio turntable
      if (!this.reduced) {
        if (!this.dragging) {
          if (this.mode === 'hero') {
            if (!this.userHasDragged) {
              this.targetYaw = this.baseYaw + Math.sin(t * 0.42) * 0.14;
            }
          } else {
            this.targetYaw += 0.28 * dt;
          }
        }
        this.garmentGroup.position.y = Math.sin(t * 1.1) * (this.mode === 'hero' ? 0.036 : 0.022);
      }

      const damp = 1 - Math.exp(-dt * 6.0);
      this.dragYaw += (this.targetYaw - this.dragYaw) * damp;
      this.dragPitch += (this.targetPitch - this.dragPitch) * damp;

      this.garmentGroup.rotation.y = this.dragYaw + this.scrollYawOffset;
      this.garmentGroup.rotation.x = this.dragPitch;

      // Continuous flowing purple embroidery thread reveal + smooth UV texture travel along curve
      if (this.revealProgress < 1) {
        this.revealProgress = Math.min(1, this.revealProgress + dt * 0.65);
      }
      if (!this.reduced) {
        this.threadTex.map.offset.x = -(t * 0.22) % 1;
        this.threadTex.bump.offset.x = -(t * 0.22) % 1;
      }
      this.threadTubes.forEach((tb, idx) => {
        if (tb.totalIndices > 0) {
          const eased = 1 - Math.pow(1 - this.revealProgress, 3);
          const count = Math.floor(tb.totalIndices * eased);
          tb.geo.setDrawRange(0, count - (count % 3));
        }
        if (!this.reduced) {
          tb.mat.emissiveIntensity = (idx === 0 ? 0.34 : 0.26) + Math.sin(t * 1.8 + idx * 1.2) * 0.07;
        }
      });

      if (!this.reduced) {
        this.threadGroup.rotation.y = Math.sin(t * 0.35) * 0.12 - (this.mode === 'hero' ? 0.08 : t * 0.18);
        this.threadGroup.rotation.z = Math.sin(t * 0.55) * 0.025;
        this.threadGroup.position.y = Math.sin(t * 1.1 - 0.55) * 0.024;
      }

      // Subtle mouse parallax + smooth GSAP scroll focus
      const targetCamX = this.mouseX * 0.10 + this.scrollZoom * 0.08;
      const targetCamY = this.baseCamY - this.mouseY * 0.06 + this.scrollZoom * 0.10;
      const targetCamZ = this.baseCamZ - this.scrollZoom * 0.35;
      this.camera.position.x += (targetCamX - this.camera.position.x) * damp;
      this.camera.position.y += (targetCamY - this.camera.position.y) * damp;
      this.camera.position.z += (targetCamZ - this.camera.position.z) * damp;
      this.camera.lookAt(this.scrollZoom * 0.06, -0.02 + this.scrollZoom * 0.06, 0);

      this.renderer.render(this.scene, this.camera);
    };
    tick();
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this._raf);
    if (this._io) this._io.disconnect();
    window.removeEventListener('pointermove', this._onWinMove);
    window.removeEventListener('resize', this._onResize);
    this._disposeGarment();
    if (this.embMatHandle) this.embMatHandle.dispose();
    this.threadTubes.forEach((t) => { t.geo.dispose(); t.mat.dispose(); });
    this.fleeceBump.dispose();
    this.threadTex.map.dispose();
    this.threadTex.bump.dispose();
    if (this.envRT) this.envRT.dispose();
    if (this.dracoLoader) this.dracoLoader.dispose();
    if (this.renderer) this.renderer.dispose();
  }
}
