// Garment3DStudio — Dedicated Workspace Orchestrator for Part 2 (3D Garment Studio)

import { GarmentViewer } from './GarmentViewer.js';
import { GarmentSelector } from './GarmentSelector.js';
import { MockupExporter } from '../shared/MockupExporter.js';
import { extractPureEmbroideryCanvas, loadImageAsync } from '../shared/EmbroideryProcessor.js';

export const GARMENT_3D_COLORS = [
  { name: 'Black', hex: '#16181f' },
  { name: 'White', hex: '#f3f4f6' },
  { name: 'Navy', hex: '#192540' },
  { name: 'Red', hex: '#991b1b' },
  { name: 'Royal Blue', hex: '#1d4ed8' },
  { name: 'Grey', hex: '#6b7280' },
  { name: 'Beige', hex: '#d6c7ae' },
  { name: 'Green', hex: '#1b4332' },
  { name: 'Maroon', hex: '#5c1a28' },
];

export class Garment3DStudio {
  constructor(rootEl, { onSyncToConverter, onLog } = {}) {
    this.root = rootEl;
    this.onSyncToConverter = onSyncToConverter;
    this.onLog = onLog || (() => {});

    this.manifest = [];
    this.activeGarment = null;
    this.activePlacement = null;
    this.currentJob = null;
    this.viewer = null;
    this.initialized = false;
  }

  async init(manifestItems) {
    this.manifest = manifestItems || [];
    if (!this.initialized) {
      this.initialized = true;
      this._mountControls();
    }
    this.selector.render(this.manifest, this.activeGarment?.id);

    const firstReady = this.manifest.find((g) => g.available) || this.manifest[0];
    if (firstReady && !this.activeGarment) {
      await this.selectGarment(firstReady);
    }
  }

  _mountControls() {
    const q = (sel) => this.root.querySelector(sel);
    this.stageEl = q('#g3dStage');
    this.missingEl = q('#g3dMissingBanner');
    this.loadingEl = q('#g3dLoadingOverlay');
    this.placementListEl = q('#g3dPlacements');
    this.colorBoxEl = q('#g3dColors');

    this.viewer = new GarmentViewer(this.stageEl, {
      onSurfaceClick: () => {
        this.onLog('Placed 3D embroidery directly onto garment surface via raycast.', 'ok');
      },
    });

    this.selector = new GarmentSelector(q('#g3dSelectorList'), {
      onSelect: (item) => this.selectGarment(item),
    });

    // Color swatches
    this.colorBoxEl.innerHTML = '';
    for (const c of GARMENT_3D_COLORS) {
      const sw = document.createElement('span');
      sw.className = 'swatch';
      sw.style.background = c.hex;
      sw.title = c.name;
      sw.addEventListener('click', () => {
        this.viewer.setGarmentColor(c.hex);
        q('#g3dCustomColor').value = c.hex;
      });
      this.colorBoxEl.appendChild(sw);
    }
    q('#g3dCustomColor').addEventListener('input', (e) => this.viewer.setGarmentColor(e.target.value));

    // Embroidery transform controls
    const updateTransform = () => {
      if (!this.activePlacement) return;
      const scaleMult = Number(q('#g3dScale').value) / 100;
      const dx = Number(q('#g3dPosX').value) / 100;
      const dy = Number(q('#g3dPosY').value) / 100;
      const rot = Number(q('#g3dRot').value);
      q('#g3dScaleVal').textContent = `${q('#g3dScale').value}%`;
      q('#g3dPosXVal').textContent = q('#g3dPosX').value;
      q('#g3dPosYVal').textContent = q('#g3dPosY').value;
      q('#g3dRotVal').textContent = `${rot}°`;
      this.viewer.setPlacement({
        dir: this.activePlacement.dir,
        offset: [this.activePlacement.offset[0] + dx, this.activePlacement.offset[1] + dy],
        size: this.activePlacement.size * scaleMult,
        rotationDeg: rot,
      });
    };
    for (const id of ['#g3dScale', '#g3dPosX', '#g3dPosY', '#g3dRot']) {
      q(id).addEventListener('input', updateTransform);
    }

    q('#g3dStitchIntensity').addEventListener('input', (e) => {
      const val = Number(e.target.value) / 10;
      q('#g3dIntensityVal').textContent = val.toFixed(1);
      this.viewer.setStitchOptions({ intensity: val });
    });
    q('#g3dPreserveColors').addEventListener('change', (e) => {
      this.viewer.setStitchOptions({ preserveColors: e.target.checked });
    });
    q('#g3dClickPlaceToggle').addEventListener('change', (e) => {
      this.viewer.clickToPlace = e.target.checked;
      this.stageEl.style.cursor = e.target.checked ? 'crosshair' : 'grab';
    });

    // Camera controls
    this.root.querySelectorAll('[data-g3d-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.viewer.cameraControls.animateToPreset(btn.dataset.g3dCam);
      });
    });
    q('#g3dZoomIn').addEventListener('click', () => this.viewer.cameraControls.zoom(0.82));
    q('#g3dZoomOut').addEventListener('click', () => this.viewer.cameraControls.zoom(1.22));
    q('#g3dAutoRotate').addEventListener('click', (e) => {
      const next = !this.viewer.cameraControls.controls.autoRotate;
      this.viewer.cameraControls.setAutoRotate(next);
      e.currentTarget.classList.toggle('act-primary', next);
    });
    const ttSlider = q('#g3dTurntableAngle');
    if (ttSlider) {
      ttSlider.addEventListener('input', (e) => {
        const deg = Number(e.target.value);
        q('#g3dTurntableVal').textContent = `${deg}°`;
        this.viewer.cameraControls.setAutoRotate(false);
        q('#g3dAutoRotate').classList.remove('act-primary');
        this.viewer.cameraControls.setHorizontalAngleDeg(deg);
      });
    }

    // Custom GLB upload (lets user test ANY Blender/Sketchfab GLB garment right in the browser!)
    const glbInput = q('#g3dGlbUpload');
    q('#g3dUploadGlbBtn').addEventListener('click', () => glbInput.click());
    glbInput.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const url = URL.createObjectURL(file);
      const customItem = {
        id: `custom-${Date.now()}`,
        name: file.name.replace(/\.(glb|gltf)$/i, ''),
        category: 'Custom GLB',
        glbUrl: url,
        available: true,
        defaultColor: '#1c2029',
        placements: [
          { id: 'left-chest', label: 'Left Chest', dir: [0, 0, 1], offset: [0.17, 0.14], size: 0.22, cam: 'front' },
          { id: 'center-chest', label: 'Center Chest', dir: [0, 0, 1], offset: [0, 0.08], size: 0.42, cam: 'front' },
          { id: 'full-back', label: 'Full Back', dir: [0, 0, -1], offset: [0, 0.06], size: 0.50, cam: 'back' },
          { id: 'left-sleeve', label: 'Left Sleeve', dir: [1, 0, 0], offset: [0, 0.14], size: 0.18, cam: 'left' },
          { id: 'right-sleeve', label: 'Right Sleeve', dir: [-1, 0, 0], offset: [0, 0.14], size: 0.18, cam: 'right' },
        ],
      };
      this.manifest.unshift(customItem);
      await this.selectGarment(customItem);
      e.target.value = '';
    });

    // Exports
    const base = () => `${this.currentJob?.baseName || 'embroidery'}_${this.activeGarment?.id || 'garment'}`;
    q('#g3dExportCurrent').addEventListener('click', () => MockupExporter.export3DView(this.viewer, 'current', `${base()}_3d_current.png`));
    q('#g3dExportFront').addEventListener('click', () => MockupExporter.export3DView(this.viewer, 'front', `${base()}_3d_front.png`));
    q('#g3dExportBack').addEventListener('click', () => MockupExporter.export3DView(this.viewer, 'back', `${base()}_3d_back.png`));

    q('#g3dSyncDstBtn').addEventListener('click', () => {
      if (!this.activeGarment || !this.onSyncToConverter) return;
      this.onSyncToConverter({
        name: this.activeGarment.name,
        fabric: this.activeGarment.fabricPreset || 'standard',
        hoop: this.activeGarment.hoop || '100x100',
        hat: Boolean(this.activeGarment.hat),
      });
    });
  }

  async setJob(job) {
    this.currentJob = job;
    if (!job?.files?.preview || !this.viewer) return;
    try {
      const img = await loadImageAsync(`${job.files.preview}?t=${Date.now()}`);
      const pureCanvas = extractPureEmbroideryCanvas(img, { stripBackdrop: true, cropHoopMargin: true });
      this.viewer.setEmbroideryCanvas(pureCanvas);
    } catch (err) {
      this.onLog(`3D Studio could not load embroidery preview: ${err.message}`, 'err');
    }
  }

  async selectGarment(item) {
    this.activeGarment = item;
    this.selector.render(this.manifest, item.id);
    this._renderPlacements(item.placements || []);

    if (!item.available) {
      this.viewer._disposeCurrentGarment();
      this.missingEl.classList.remove('hidden');
      this.missingEl.innerHTML = `
        <div class="miss-title">3D GLB Asset Not Yet Bundled: <strong>${item.name}</strong></div>
        <p class="muted">Expected professionally modeled GLB at <code>${item.glbUrl}</code>.</p>
        <p class="muted">Add the GLB file to <code>public${item.glbUrl}</code> (auto-detected on refresh) OR click <strong>+ Load Local .GLB</strong> on the left to inspect your own Blender/Sketchfab model right now.</p>
      `;
      return;
    }

    this.missingEl.classList.add('hidden');
    this.loadingEl.classList.remove('hidden');
    try {
      const info = await this.viewer.loadGlb(item.glbUrl, item.defaultColor || '#1c2029');
      this.root.querySelector('#g3dCustomColor').value = item.defaultColor || '#1c2029';
      if (item.placements?.[0]) {
        this.selectPlacement(item.placements[0]);
      }
      this.onLog(`Loaded 3D GLB "${item.name}" (${info.meshCount} mesh(es)) with DecalGeometry embroidery mapping.`, 'ok');
    } catch (err) {
      this.missingEl.classList.remove('hidden');
      this.missingEl.innerHTML = `<div class="miss-title">Failed to load GLB: ${err.message}</div>`;
    } finally {
      this.loadingEl.classList.add('hidden');
    }
  }

  _renderPlacements(placements) {
    this.placementListEl.innerHTML = '';
    placements.forEach((p, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `place-btn ${idx === 0 ? 'active' : ''}`;
      btn.textContent = p.label;
      btn.addEventListener('click', () => {
        this.placementListEl.querySelectorAll('.place-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.selectPlacement(p);
      });
      this.placementListEl.appendChild(btn);
    });
  }

  selectPlacement(p) {
    this.activePlacement = p;
    const q = (sel) => this.root.querySelector(sel);
    q('#g3dScale').value = 100; q('#g3dScaleVal').textContent = '100%';
    q('#g3dPosX').value = 0; q('#g3dPosXVal').textContent = '0';
    q('#g3dPosY').value = 0; q('#g3dPosYVal').textContent = '0';
    q('#g3dRot').value = 0; q('#g3dRotVal').textContent = '0°';
    this.viewer.setPlacement({ dir: p.dir, offset: p.offset, size: p.size, rotationDeg: 0 });
    if (p.cam) this.viewer.cameraControls.animateToPreset(p.cam, 450);
  }

  resize() {
    window.dispatchEvent(new Event('resize'));
  }
}
