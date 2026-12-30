// GarmentViewer — Professional Three.js GLB/GLTF Studio Renderer
// Studio HDRI environment (RoomEnvironment + PMREM), soft studio shadows, PBR fabric shading,
// lazy GLB loading, proper GPU disposal, and click-to-place surface raycasting.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CameraControls } from './CameraControls.js';
import { EmbroideryMapper } from './EmbroideryMapper.js';
import { EmbroideryMaterial } from './EmbroideryMaterial.js';

export class GarmentViewer {
  constructor(container, { onSurfaceClick } = {}) {
    this.container = container;
    this.onSurfaceClick = onSurfaceClick;

    this.garmentRoot = null;
    this.garmentMeshes = [];
    this.embMatHandle = null;
    this.stitchCanvas = null;
    this.currentGarmentColor = '#1c2029';
    this.placementState = { dir: [0, 0, 1], offset: [0.17, 0.14], size: 0.22, rotationDeg: 0 };
    this.stitchIntensity = 1.6;
    this.preserveColors = true;
    this.clickToPlace = false;
    this.disposed = false;

    this._initRenderer();
    this._initLoaders();
    this._bindEvents();
    this._loop();
  }

  _initRenderer() {
    const w = this.container.clientWidth || 720;
    const h = this.container.clientHeight || 540;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0d101c);

    this.camera = new THREE.PerspectiveCamera(35, w / h, 0.05, 50);
    this.camera.position.set(0, 0.12, 2.75);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // Neutral studio HDRI environment reflections for photorealistic PBR cloth & rayon thread sheen
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();

    // Three-point studio lighting
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.9);
    keyLight.position.set(2.4, 3.6, 3.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;

    const fillLight = new THREE.DirectionalLight(0xe2e8f0, 0.75);
    fillLight.position.set(-2.8, 1.4, 2.2);

    const rimLight = new THREE.DirectionalLight(0xc4b5fd, 0.85);
    rimLight.position.set(0, 2.5, -3.2);

    this.scene.add(keyLight, fillLight, rimLight);

    // Subtle studio floor shadow catcher
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(3.2, 48),
      new THREE.ShadowMaterial({ opacity: 0.36 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.92;
    floor.receiveShadow = true;
    this.scene.add(floor);

    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.cameraControls = new CameraControls(this.camera, this.renderer.domElement);
    this.mapper = new EmbroideryMapper(this.scene);
    this.raycaster = new THREE.Raycaster();
  }

  _initLoaders() {
    this.gltfLoader = new GLTFLoader();
    const draco = new DRACOLoader();
    draco.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/');
    this.gltfLoader.setDRACOLoader(draco);
    this.dracoLoader = draco;
  }

  _bindEvents() {
    this._onResize = () => {
      if (this.disposed || !this.container.clientWidth) return;
      const w = this.container.clientWidth;
      const h = this.container.clientHeight || 540;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };
    window.addEventListener('resize', this._onResize);

    // Optional direct click-on-garment embroidery placement via raycast
    this._pointerDown = null;
    this.renderer.domElement.addEventListener('pointerdown', (e) => {
      this._pointerDown = { x: e.clientX, y: e.clientY };
    });
    this.renderer.domElement.addEventListener('pointerup', (e) => {
      if (!this.clickToPlace || !this._pointerDown || this.garmentMeshes.length === 0) return;
      if (Math.hypot(e.clientX - this._pointerDown.x, e.clientY - this._pointerDown.y) > 6) return;
      const rect = this.renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      this.raycaster.setFromCamera(ndc, this.camera);
      const hits = this.raycaster.intersectObjects(this.garmentMeshes, false);
      if (hits.length > 0) {
        const hit = hits[0];
        const normal = hit.face
          ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize()
          : new THREE.Vector3(0, 0, 1);
        this.placementState = {
          ...this.placementState,
          worldHitPoint: hit.point.clone(),
          worldHitNormal: normal,
        };
        this._reprojectEmbroidery();
        if (this.onSurfaceClick) this.onSurfaceClick(hit.point, normal);
      }
    });
  }

  _disposeCurrentGarment() {
    this.mapper.clear();
    if (!this.garmentRoot) return;
    this.scene.remove(this.garmentRoot);
    this.garmentRoot.traverse((obj) => {
      if (obj.isMesh) {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (!m) return;
          ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'bumpMap'].forEach((k) => m[k]?.dispose());
          m.dispose();
        });
      }
    });
    this.garmentRoot = null;
    this.garmentMeshes = [];
  }

  async loadGlb(url, defaultColor = '#1c2029') {
    this._disposeCurrentGarment();
    this.currentGarmentColor = defaultColor;

    const gltf = await new Promise((resolve, reject) => {
      this.gltfLoader.load(url, resolve, undefined, reject);
    });

    const root = gltf.scene;

    // Remove embedded human mannequin/avatar helper meshes (e.g. Avatar_Mannequin in hoodie.glb)
    // so only the garment itself is normalized, shaded, and projected with embroidery
    const removeList = [];
    root.traverse((obj) => {
      const nm = (obj.name || '').toLowerCase();
      if (nm.includes('avatar') || nm.includes('mannequin')) {
        removeList.push(obj);
      }
    });
    removeList.forEach((obj) => {
      if (obj.parent) obj.parent.remove(obj);
      if (obj.isMesh) obj.geometry?.dispose();
    });

    // Normalize any Blender/Sketchfab GLB cleanly to 1.65 world units tall and centered at origin
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scale = 1.65 / maxDim;
    root.scale.setScalar(scale);
    root.updateMatrixWorld(true);

    const scaledBox = new THREE.Box3().setFromObject(root);
    const scaledCenter = scaledBox.getCenter(new THREE.Vector3());
    root.position.sub(scaledCenter);
    root.position.y += 0.02;
    root.updateMatrixWorld(true);

    const meshes = [];
    root.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        meshes.push(obj);
      }
    });

    this.garmentRoot = root;
    this.garmentMeshes = meshes;
    this.scene.add(root);

    // Apply initial color if the garment has a single unified cloth material (keep multi-material textures like Khronos shoe intact until user picks a color)
    if (meshes.length <= 2) {
      this.setGarmentColor(defaultColor);
    }

    this._reprojectEmbroidery();
    this.cameraControls.animateToPreset('front', 350);
    return { meshCount: meshes.length };
  }

  setGarmentColor(hex) {
    this.currentGarmentColor = hex;
    if (!this.garmentRoot) return;
    const col = new THREE.Color(hex);
    this.garmentMeshes.forEach((m) => {
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      mats.forEach((mat) => {
        if (mat && mat.color) {
          mat.color.copy(col);
          if ('roughness' in mat) mat.roughness = Math.max(0.72, mat.roughness || 0.85);
          mat.needsUpdate = true;
        }
      });
    });
  }

  setEmbroideryCanvas(stitchCanvas) {
    this.stitchCanvas = stitchCanvas;
    this._rebuildEmbroideryMaterial();
    this._reprojectEmbroidery();
  }

  setStitchOptions({ intensity, preserveColors }) {
    if (typeof intensity === 'number') this.stitchIntensity = intensity;
    if (typeof preserveColors === 'boolean') this.preserveColors = preserveColors;
    this._rebuildEmbroideryMaterial();
    this._reprojectEmbroidery();
  }

  setPlacement(opts) {
    this.placementState = { ...this.placementState, ...opts };
    // Clear manual surface hit if preset changed
    if (opts.dir || opts.offset) {
      delete this.placementState.worldHitPoint;
      delete this.placementState.worldHitNormal;
    }
    this._reprojectEmbroidery();
  }

  _rebuildEmbroideryMaterial() {
    if (this.embMatHandle) {
      this.embMatHandle.dispose();
      this.embMatHandle = null;
    }
    if (!this.stitchCanvas) return;
    this.embMatHandle = EmbroideryMaterial.createFromCanvas(this.stitchCanvas, {
      intensity: this.stitchIntensity,
      preserveColors: this.preserveColors,
    });
  }

  _reprojectEmbroidery() {
    if (!this.embMatHandle || this.garmentMeshes.length === 0) {
      this.mapper.clear();
      return;
    }
    this.mapper.project(this.garmentMeshes, this.embMatHandle.material, this.placementState);
  }

  renderOnce() {
    this.cameraControls.update();
    this.renderer.render(this.scene, this.camera);
  }

  _loop() {
    if (this.disposed) return;
    requestAnimationFrame(() => this._loop());
    this.renderOnce();
  }

  dispose() {
    this.disposed = true;
    window.removeEventListener('resize', this._onResize);
    this._disposeCurrentGarment();
    if (this.embMatHandle) this.embMatHandle.dispose();
    this.mapper.dispose();
    this.cameraControls.dispose();
    this.envRT?.dispose();
    this.dracoLoader?.dispose();
    this.renderer.dispose();
  }
}
