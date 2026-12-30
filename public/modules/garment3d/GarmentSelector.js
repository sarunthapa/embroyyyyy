// GarmentSelector — Lists all GLB garments with honest availability badges + custom .GLB loader

export class GarmentSelector {
  constructor(container, { onSelect, onUploadGlb }) {
    this.container = container;
    this.onSelect = onSelect;
    this.onUploadGlb = onUploadGlb;
    this.items = [];
    this.activeId = null;
  }

  render(items, activeId) {
    this.items = items;
    this.activeId = activeId;
    this.container.innerHTML = '';

    for (const item of items) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `g3d-item ${item.id === activeId ? 'active' : ''} ${item.available ? 'ready' : 'missing'}`;
      const badge = item.available
        ? '<span class="asset-badge ok">GLB Ready</span>'
        : '<span class="asset-badge miss">GLB Missing</span>';
      const thumb = item.thumbnail && item.thumbnailAvailable
        ? `<img class="g3d-thumb" src="${item.thumbnail}" alt="" />`
        : '<div class="g3d-thumb g3d-thumb-ph">3D</div>';
      btn.innerHTML = `
        ${thumb}
        <div class="g3d-meta">
          <div class="g3d-name">${item.name}</div>
          <div class="g3d-sub">${item.category} · ${badge}</div>
        </div>
      `;
      btn.addEventListener('click', () => this.onSelect(item));
      this.container.appendChild(btn);
    }
  }
}
