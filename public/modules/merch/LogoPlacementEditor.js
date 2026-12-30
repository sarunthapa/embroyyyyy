// LogoPlacementEditor — Right panel controls for the Merch Studio Mockup Editor

const PRODUCT_COLORS = [
  { name: 'Original', hex: 'original', swatch: 'linear-gradient(135deg,#e5e7eb,#9ca3af)' },
  { name: 'Black', hex: '#181b24' },
  { name: 'White', hex: '#f3f4f6' },
  { name: 'Navy', hex: '#1a2744' },
  { name: 'Red', hex: '#991b1b' },
  { name: 'Royal Blue', hex: '#1d4ed8' },
  { name: 'Grey', hex: '#6b7280' },
  { name: 'Beige', hex: '#d8cab0' },
  { name: 'Green', hex: '#1b4332' },
  { name: 'Maroon', hex: '#5c1a28' },
];

export class LogoPlacementEditor {
  constructor(rootEl, { onChange, onUploadPhoto, onReset }) {
    this.root = rootEl;
    this.onChange = onChange;
    this.onUploadPhoto = onUploadPhoto;
    this.onReset = onReset;
    this._bind();
  }

  _bind() {
    const q = (s) => this.root.querySelector(s);

    const emit = () => {
      const sizePct = Number(q('#meSize').value);
      const xPct = Number(q('#meX').value);
      const yPct = Number(q('#meY').value);
      const rot = Number(q('#meRot').value);
      const curvePct = Number(q('#meCurve').value);
      q('#meSizeVal').textContent = `${sizePct}%`;
      q('#meXVal').textContent = `${xPct}%`;
      q('#meYVal').textContent = `${yPct}%`;
      q('#meRotVal').textContent = `${rot}°`;
      q('#meCurveVal').textContent = `${curvePct}%`;
      this.onChange({
        width: sizePct / 100,
        x: xPct / 100,
        y: yPct / 100,
        rotation: rot,
        curve: curvePct / 100,
      });
    };

    for (const id of ['#meSize', '#meX', '#meY', '#meRot', '#meCurve']) {
      q(id).addEventListener('input', emit);
    }

    q('#meFinish').addEventListener('change', (e) => this.onChange({ finish: e.target.value }));
    q('#meBg').addEventListener('change', (e) => this.onChange({ bgMode: e.target.value }));
    q('#meCustomColor').addEventListener('input', (e) => this.onChange({ productColor: e.target.value }));
    q('#meResetBtn').addEventListener('click', () => this.onReset());

    const photoInput = q('#meUploadPhotoInput');
    q('#meUploadPhotoBtn').addEventListener('click', () => photoInput.click());
    photoInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) this.onUploadPhoto(file);
      e.target.value = '';
    });

    // Color swatches
    const swBox = q('#meColors');
    swBox.innerHTML = '';
    for (const col of PRODUCT_COLORS) {
      const dot = document.createElement('span');
      dot.className = 'swatch';
      dot.style.background = col.swatch || col.hex;
      dot.title = col.name;
      dot.addEventListener('click', () => this.onChange({ productColor: col.hex }));
      swBox.appendChild(dot);
    }
  }

  syncFromState(state, product) {
    const q = (s) => this.root.querySelector(s);
    const sz = Math.round(state.width * 100);
    const xp = Math.round(state.x * 100);
    const yp = Math.round(state.y * 100);
    const cv = Math.round(state.curve * 100);

    q('#meSize').value = sz; q('#meSizeVal').textContent = `${sz}%`;
    q('#meX').value = xp; q('#meXVal').textContent = `${xp}%`;
    q('#meY').value = yp; q('#meYVal').textContent = `${yp}%`;
    q('#meRot').value = Math.round(state.rotation); q('#meRotVal').textContent = `${Math.round(state.rotation)}°`;
    q('#meCurve').value = cv; q('#meCurveVal').textContent = `${cv}%`;
    q('#meFinish').value = state.finish;

    q('#meColorGroup').classList.toggle('hidden', product && !product.supportsColorChange);

    // Placement presets
    const pBox = q('#mePresets');
    pBox.innerHTML = '';
    const presets = product?.presets || [];
    if (presets.length > 0) {
      q('#mePresetsGroup').classList.remove('hidden');
      for (const p of presets) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'place-btn';
        btn.textContent = p.label;
        btn.addEventListener('click', () => {
          this.onChange({ x: p.x, y: p.y, width: p.width });
          this.syncFromState({ ...state, x: p.x, y: p.y, width: p.width }, product);
        });
        pBox.appendChild(btn);
      }
    } else {
      q('#mePresetsGroup').classList.add('hidden');
    }
  }
}
