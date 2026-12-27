// Hero3DHoodie — Realistic 3D Black Hoodie + Animated Purple Embroidery Thread (Three.js GLB PBR)
// Uses verified hoodie.glb (with bundled tshirt.glb fallback), DecalGeometry + EmbroideryMaterial PBR stitch shading,
// non-intersecting braided TubeGeometry purple embroidery thread loop, studio + purple rim lighting,
// gentle float, drag rotation, mouse parallax, and off-screen pause for smooth 60 FPS performance.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EmbroideryMapper } from '../garment3d/EmbroideryMapper.js';
import { EmbroideryMaterial } from '../garment3d/EmbroideryMaterial.js';

const HOODIE_GLB_REMOTE = 'https://cdn.jsdelivr.net/gh/stealthcrsh/ai-3d-studio@main/examples/glb-static/hoodie.glb';
const TSHIRT_GLB_LOCAL = '/assets/garments/tshirt.glb';

function createFleeceBumpTexture() {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s; c.height = s;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(s, s);
  const d = img.data;
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const i = (y * s + x) * 4;
      const knit = Math.sin(x * 0.9) * 0.4 + Math.sin(y * 1.4) * 0.35;
      const grain = (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
      const v = Math.max(0, Math.min(255, Math.round((0.5 + knit * 0.25 + (grain - 0.5) * 0.28) * 255)));
      d[i] = d[i + 1] = d[i + 2] = v;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

function createThreadTwistTexture() {
  const w = 256, h = 32;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const twist = 0.5 + 0.5 * Math.sin(x * 0.35 + y * 0.85);
      const val = Math.round(twist * 255);
      d[i] = d[i + 1] = d[i + 2] = val;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 1);
  return tex;
}

export class Hero3DHoodie {
  constructor(container, {
    mode = 'hero', // 'hero' | 'card'
    logoCanvas = null,
    defaultColor = '#161622',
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

    // Interactive orbit & scroll-driven camera offset
    this.dragYaw = mode === 'hero' ? -0.18 : -0.06;
    this.dragPitch = 0.04;
    this.targetYaw = this.dragYaw;
    this.targetPitch = this.dragPitch;
    this.mouseX = 0;
    this.mouseY = 0;
    this.scrollZoom = 0; // driven cleanly by GSAP ScrollTrigger (0..1)
    this.scrollYawOffset = 0;
    this.dragging = false;
    this.lastPtr = { x: 0, y: 0 };

    this.garmentGroup = new THREE.Group();
    this.threadGroup = new THREE.Group();
    this.garmentRoot = null;
    this.garmentMeshes = [];
    this.embMatHandle = null;
    this.threadTubes = [];
    this.fleeceBump = createFleeceBumpTexture();
    this.threadBump = createThreadTwistTexture();

    if (!this._initScene()) return;
    this._initLoaders();
    this._buildPurpleThreads();
    this._bindEvents();
    this._observeVisibility();
    this._startLoop();
  }

  _initScene() {
    const w = this.container.clientWidth || (this.mode === 'hero' ? 620 : 320);
    const h = this.container.clientHeight || (this.mode === 'hero' ? 500 : 310);

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isMobile,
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
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = !this.isMobile;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();

    const fov = this.mode === 'hero' ? 32 : 34;
    this.camera = new THREE.PerspectiveCamera(fov, w / h, 0.05, 40);
    this.baseCamZ = this.mode === 'hero' ? 2.55 : 2.50;
    this.camera.position.set(0, 0.06, this.baseCamZ);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();

    // Soft studio key + signature violet rim + subtle cool fill
    const keyLight = new THREE.DirectionalLight(0xf8f6ff, 1.95);
    keyLight.position.set(2.2, 3.4, 3.2);
    if (!this.isMobile) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0005;
    }

    const purpleRim = new THREE.DirectionalLight(0xa855f7, 2.35);
    purpleRim.position.set(-2.6, 2.1, -2.4);

    const rightVioletRim = new THREE.PointLight(0x9333ea, 2.6, 8);
    rightVioletRim.position.set(2.1, -0.4, -1.6);

    const fillLight = new THREE.DirectionalLight(0xcbd5e1, 0.65);
    fillLight.position.set(-2.4, 0.8, 2.4);

    const ambient = new THREE.AmbientLight(0x1e1633, 0.55);

    this.scene.add(keyLight, purpleRim, rightVioletRim, fillLight, ambient);
    this.scene.add(this.garmentGroup);
    this.scene.add(this.threadGroup);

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

  // Prompt 4: Elegant double-looped 3D purple embroidery thread orbiting smoothly around the hoodie without intersecting
  _buildPurpleThreads() {
    const createRibbon = (pts, radius, colorHex, emissiveHex, emissiveInt, opacity = 1) => {
      const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal', 0.5);
      const tubularSegs = this.isMobile ? 96 : 168;
      const geo = new THREE.TubeGeometry(curve, tubularSegs, radius, 8, true);
      const mat = new THREE.MeshPhysicalMaterial({
        color: colorHex,
        emissive: emissiveHex,
        emissiveIntensity: emissiveInt,
        bumpMap: this.threadBump,
        bumpScale: 0.015,
        roughness: 0.28,
        metalness: 0.08,
        sheen: 0.95,
        sheenRoughness: 0.24,
        sheenColor: new THREE.Color(0xf3e8ff),
        transparent: opacity < 1,
        opacity,
      });
      const mesh = new THREE.Mesh(geo, mat);
      this.threadGroup.add(mesh);
      return { mesh, geo, mat, totalIndices: geo.index ? geo.index.count : 0 };
    };

    if (this.mode === 'hero') {
      // Lower sweeping violet embroidery loop passing cleanly in front of lower torso and curving behind shoulders
      const lowerPts = [
        new THREE.Vector3(-0.98, -0.30,  0.46),
        new THREE.Vector3(-0.42, -0.52,  0.76),
        new THREE.Vector3( 0.42, -0.26,  0.78),
        new THREE.Vector3( 0.98,  0.14,  0.34),
        new THREE.Vector3( 0.88,  0.44, -0.58),
        new THREE.Vector3( 0.10,  0.54, -0.82),
        new THREE.Vector3(-0.78,  0.34, -0.56),
        new THREE.Vector3(-1.02, -0.02, -0.06),
      ];
      // Upper graceful back halo thread loop matching reference composition
      const upperPts = [
        new THREE.Vector3(-0.88,  0.48,  0.22),
        new THREE.Vector3(-0.34,  0.26,  0.58),
        new THREE.Vector3( 0.48,  0.46,  0.44),
        new THREE.Vector3( 0.86,  0.66, -0.22),
        new THREE.Vector3( 0.22,  0.74, -0.76),
        new THREE.Vector3(-0.62,  0.64, -0.52),
      ];

      this.threadTubes.push(
        createRibbon(lowerPts, 0.014, 0xa855f7, 0x7c3aed, 0.48, 1.0),
        createRibbon(lowerPts.map((v) => v.clone().add(new THREE.Vector3(0, 0.019, 0.01))), 0.0065, 0xe9d5ff, 0xc084fc, 0.35, 0.85),
        createRibbon(upperPts, 0.011, 0x9333ea, 0x6d28d9, 0.42, 0.92),
      );
    } else {
      // Single restrained orbital thread ring for the 3D Garment Studio feature card
      const cardPts = [
        new THREE.Vector3(-0.92, -0.24,  0.42),
        new THREE.Vector3(-0.18, -0.44,  0.72),
        new THREE.Vector3( 0.72, -0.10,  0.54),
        new THREE.Vector3( 0.88,  0.24, -0.34),
        new THREE.Vector3( 0.08,  0.34, -0.74),
        new THREE.Vector3(-0.82,  0.10, -0.46),
      ];
      this.threadTubes.push(
        createRibbon(cardPts, 0.012, 0xa855f7, 0x7c3aed, 0.45, 0.95),
      );
    }

    // Start progressive reveal at 0 -> smoothly draws in on load!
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

    const primaryUrl = key === 'tshirt'
      ? TSHIRT_GLB_LOCAL
      : `/api/proxy-asset?url=${encodeURIComponent(HOODIE_GLB_REMOTE)}`;

    let gltf = null;
    try {
      gltf = await new Promise((resolve, reject) => {
        this.gltfLoader.load(primaryUrl, resolve, undefined, reject);
      });
    } catch {
      // Fallback to direct jsDelivr CORS or local bundled tshirt.glb
      try {
        gltf = await new Promise((resolve, reject) => {
          this.gltfLoader.load(key === 'hoodie' ? HOODIE_GLB_REMOTE : TSHIRT_GLB_LOCAL, resolve, undefined, reject);
        });
      } catch {
        gltf = await new Promise((resolve, reject) => {
          this.gltfLoader.load(TSHIRT_GLB_LOCAL, resolve, undefined, reject);
        });
      }
    }

    if (this.disposed) return;

    this._disposeGarment();
    const root = gltf.scene;
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const targetH = this.mode === 'hero' ? 1.68 : 1.56;
    root.scale.setScalar(targetH / maxDim);
    root.updateMatrixWorld(true);

    const sBox = new THREE.Box3().setFromObject(root);
    const center = sBox.getCenter(new THREE.Vector3());
    root.position.sub(center);
    root.position.y += 0.03;
    root.updateMatrixWorld(true);

    const meshes = [];
    root.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = !this.isMobile;
        obj.receiveShadow = !this.isMobile;
        meshes.push(obj);
      }
    });

    this.garmentRoot = root;
    this.garmentMeshes = meshes;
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
    const col = new THREE.Color(hex);
    this.garmentMeshes.forEach((m) => {
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      mats.forEach((mat) => {
        if (!mat || !mat.color) return;
        mat.color.copy(col);
        if ('roughness' in mat) mat.roughness = 0.88;
        if ('metalness' in mat) mat.metalness = 0.02;
        if ('bumpMap' in mat && !mat.bumpMap) {
          mat.bumpMap = this.fleeceBump;
          mat.bumpScale = 0.012;
        }
        mat.needsUpdate = true;
      });
    });
  }

  setLogoCanvas(canvas) {
    this.logoCanvas = canvas;
    if (this.garmentMeshes.length) {
      this._projectEmbroidery(this.loadedModelKey || 'hoodie');
    }
  }

  _projectEmbroidery(modelKey) {
    if (!this.logoCanvas || !this.garmentMeshes.length) return;
    if (this.embMatHandle) {
      this.embMatHandle.dispose();
      this.embMatHandle = null;
    }
    this.embMatHandle = EmbroideryMaterial.createFromCanvas(this.logoCanvas, {
      intensity: 1.9,
      preserveColors: true,
    });

    // Reset parent transform briefly so DecalGeometry projects cleanly in garment-local space
    const savedPos = this.garmentGroup.position.clone();
    const savedRot = this.garmentGroup.rotation.clone();
    this.garmentGroup.position.set(0, 0, 0);
    this.garmentGroup.rotation.set(0, 0, 0);
    this.garmentGroup.updateMatrixWorld(true);

    this.mapper.project(this.garmentMeshes, this.embMatHandle.material, {
      dir: [0, 0, 1],
      offset: modelKey === 'tshirt' ? [0.16, 0.14] : [0.15, 0.14],
      size: 0.28,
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
  }

  _bindEvents() {
    const dom = this.renderer.domElement;

    dom.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      this.dragging = true;
      this.lastPtr = { x: e.clientX, y: e.clientY };
      try { dom.setPointerCapture(e.pointerId); } catch {}
    });

    dom.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastPtr.x;
      const dy = e.clientY - this.lastPtr.y;
      this.lastPtr = { x: e.clientX, y: e.clientY };
      this.targetYaw += dx * 0.0085;
      this.targetPitch = Math.max(-0.28, Math.min(0.32, this.targetPitch + dy * 0.005));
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
      const h = this.container.clientHeight || (this.mode === 'hero' ? 500 : 310);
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

      // Gentle slow rotation & floating (stops fighting when user drags)
      if (!this.reduced) {
        if (!this.dragging) {
          this.targetYaw += (this.mode === 'hero' ? 0.14 : 0.34) * dt;
        }
        this.garmentGroup.position.y = Math.sin(t * 1.15) * (this.mode === 'hero' ? 0.045 : 0.028);
      }

      const damp = 1 - Math.exp(-dt * 6.5);
      this.dragYaw += (this.targetYaw - this.dragYaw) * damp;
      this.dragPitch += (this.targetPitch - this.dragPitch) * damp;

      this.garmentGroup.rotation.y = this.dragYaw + this.scrollYawOffset;
      this.garmentGroup.rotation.x = this.dragPitch;

      // Independent purple embroidery thread loop reveal + silky orbital shimmer
      if (this.revealProgress < 1) {
        this.revealProgress = Math.min(1, this.revealProgress + dt * 0.55);
      }
      this.threadTubes.forEach((tb, idx) => {
        if (tb.totalIndices > 0) {
          const eased = 1 - Math.pow(1 - this.revealProgress, 3);
          const count = Math.floor(tb.totalIndices * eased);
          tb.geo.setDrawRange(0, count - (count % 3));
        }
        if (!this.reduced) {
          tb.mat.emissiveIntensity = (idx === 0 ? 0.46 : 0.38) + Math.sin(t * 2.1 + idx * 1.4) * 0.10;
        }
      });

      if (!this.reduced) {
        this.threadGroup.rotation.y = -t * 0.22;
        this.threadGroup.rotation.z = Math.sin(t * 0.65) * 0.04;
        this.threadGroup.position.y = Math.sin(t * 1.15 - 0.6) * 0.03;
      }

      // Subtle mouse parallax + GSAP ScrollTrigger macro focus response
      const targetCamX = this.mouseX * 0.14 + this.scrollZoom * 0.12;
      const targetCamY = 0.06 - this.mouseY * 0.09 + this.scrollZoom * 0.16;
      const targetCamZ = this.baseCamZ - this.scrollZoom * 0.58;
      this.camera.position.x += (targetCamX - this.camera.position.x) * damp;
      this.camera.position.y += (targetCamY - this.camera.position.y) * damp;
      this.camera.position.z += (targetCamZ - this.camera.position.z) * damp;
      this.camera.lookAt(this.scrollZoom * 0.11, this.scrollZoom * 0.10, 0);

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
    this.threadBump.dispose();
    if (this.envRT) this.envRT.dispose();
    if (this.dracoLoader) this.dracoLoader.dispose();
    if (this.renderer) this.renderer.dispose();
  }
}
