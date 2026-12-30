// MerchMockupStudio — Dedicated 50+ Product Merch Library & 3-Panel Editor Orchestrator

import { MerchCategoryGrid } from './MerchCategoryGrid.js';
import { MerchMockupViewer } from './MerchMockupViewer.js';
import { LogoPlacementEditor } from './LogoPlacementEditor.js';
import { MockupExporter } from '../shared/MockupExporter.js';
import { extractPureEmbroideryCanvas, loadImageAsync } from '../shared/EmbroideryProcessor.js';

export class MerchMockupStudio {
  constructor(rootEl, { onLog } = {}) {
    this.root = rootEl;
    this.onLog = onLog || (() => {});
    this.items = [];
    this.activeProduct = null;
    this.currentJob = null;
    this.zoom = 1;
    this.initialized = false;
  }

  init(manifestItems) {
    this.items = manifestItems || [];
    if (!this.initialized) {
      this.initialized = true;
      this._mount();
    }
    this.grid.setItems(this.items);
  }

  _mount() {
    const q = (s) => this.root.querySelector(s);
    this.libraryEl = q('#merchLibraryScreen');
    this.editorEl = q('#merchEditorScreen');
    this.canvasEl = q('#merchCanvas');

    this.grid = new MerchCategoryGrid(this.libraryEl, {
      onSelectProduct: (item) => this.openEditor(item),
    });

    this.viewer = new MerchMockupViewer(this.canvasEl, {
      onPlacementDragged: (st) => this.placementEditor.syncFromState(st, this.activeProduct),
    });

    this.placementEditor = new LogoPlacementEditor(this.editorEl, {
      onChange: (patch) => this.viewer.updateState(patch),
      onUploadPhoto: async (file) => {
        if (!this.activeProduct) return;
        const url = URL.createObjectURL(file);
        await this.viewer.loadProduct(this.activeProduct, 'front', url);
        this.onLog(`Loaded custom product photograph for ${this.activeProduct.name}.`, 'ok');
      },
      onReset: async () => {
        if (!this.activeProduct) return;
        await this.viewer.loadProduct(this.activeProduct, 'front');
        this.placementEditor.syncFromState(this.viewer.state, this.activeProduct);
      },
    });

    q('#merchBackToLibBtn').addEventListener('click', () => {
      this.editorEl.classList.add('hidden');
      this.libraryEl.classList.remove('hidden');
    });

    q('#meFrontBtn').addEventListener('click', () => this._switchSide('front'));
    q('#meBackBtn').addEventListener('click', () => this._switchSide('back'));

    const applyZoom = () => {
      q('#meZoomVal').textContent = `${Math.round(this.zoom * 100)}%`;
      this.canvasEl.style.transform = `scale(${this.zoom})`;
    };
    q('#meZoomIn').addEventListener('click', () => { this.zoom = Math.min(2.5, this.zoom + 0.25); applyZoom(); });
    q('#meZoomOut').addEventListener('click', () => { this.zoom = Math.max(0.6, this.zoom - 0.25); applyZoom(); });
    q('#meZoomReset').addEventListener('click', () => { this.zoom = 1; applyZoom(); });

    q('#meExportBtn').addEventListener('click', () => {
      const base = this.currentJob?.baseName || 'embroidery';
      const prod = this.activeProduct?.id || 'merch';
      MockupExporter.downloadCanvasPng(this.canvasEl, `${base}_${prod}_mockup.png`);
    });
  }

  async setJob(job) {
    this.currentJob = job;
    if (!job?.files?.preview || !this.viewer) return;
    try {
      const img = await loadImageAsync(`${job.files.preview}?t=${Date.now()}`);
      const pureCanvas = extractPureEmbroideryCanvas(img, { stripBackdrop: true, cropHoopMargin: true });
      this.viewer.setDesignCanvas(pureCanvas);
    } catch (err) {
      this.onLog(`Merch Studio could not load embroidery preview: ${err.message}`, 'err');
    }
  }

  async openEditor(item) {
    this.activeProduct = item;
    this.zoom = 1;
    this.canvasEl.style.transform = 'scale(1)';
    this.root.querySelector('#meZoomVal').textContent = '100%';
    this.libraryEl.classList.add('hidden');
    this.editorEl.classList.remove('hidden');

    this.root.querySelector('#meProductTitle').textContent = item.name;
    this.root.querySelector('#meProductCategory').textContent = `${item.category.toUpperCase()} · ${item.renderMode}`;

    // Front / Back controls
    this.root.querySelector('#meBackBtn').disabled = !item.backAvailable;
    this.root.querySelector('#meFrontBtn').classList.add('active');
    this.root.querySelector('#meBackBtn').classList.remove('active');

    // Left panel: sibling products in the same category
    const sibBox = this.root.querySelector('#meCategorySiblings');
    sibBox.innerHTML = '';
    const siblings = this.items.filter((x) => x.category === item.category);
    for (const s of siblings) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `g3d-item ${s.id === item.id ? 'active' : ''}`;
      const thumb = s.available
        ? `<img class="g3d-thumb" src="${s.image}" alt="" />`
        : '<div class="g3d-thumb g3d-thumb-ph">2D</div>';
      btn.innerHTML = `${thumb}<div class="g3d-meta"><div class="g3d-name">${s.name}</div><div class="g3d-sub"><span class="asset-badge ${s.available ? 'ok' : 'miss'}">${s.available ? 'Ready' : 'Missing'}</span></div></div>`;
      btn.addEventListener('click', () => this.openEditor(s));
      sibBox.appendChild(btn);
    }

    await this.viewer.loadProduct(item, 'front');
    this.placementEditor.syncFromState(this.viewer.state, item);
  }

  async _switchSide(side) {
    if (!this.activeProduct) return;
    this.root.querySelector('#meFrontBtn').classList.toggle('active', side === 'front');
    this.root.querySelector('#meBackBtn').classList.toggle('active', side === 'back');
    await this.viewer.loadProduct(this.activeProduct, side);
    this.placementEditor.syncFromState(this.viewer.state, this.activeProduct);
  }
}
