// MerchCategoryGrid — Filterable, searchable 56-product Merch Studio library
// Strictly honors authentic assets: NEVER duplicates one image across multiple products.

export const MERCH_CATEGORIES = [
  { id: 'all', label: 'All Products' },
  { id: 'apparel', label: 'Apparel' },
  { id: 'bags', label: 'Bags' },
  { id: 'drinkware', label: 'Drinkware' },
  { id: 'headwear', label: 'Headwear' },
  { id: 'office', label: 'Office & Stationery' },
  { id: 'accessories', label: 'Accessories' },
  { id: 'home', label: 'Home & Lifestyle' },
];

export class MerchCategoryGrid {
  constructor(rootEl, { onSelectProduct }) {
    this.root = rootEl;
    this.onSelectProduct = onSelectProduct;
    this.items = [];
    this.category = 'all';
    this.search = '';
    this.onlyAvailable = false;

    this._bindControls();
  }

  _bindControls() {
    const tabsEl = this.root.querySelector('#merchCategoryTabs');
    tabsEl.innerHTML = '';
    for (const cat of MERCH_CATEGORIES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `merch-cat-pill ${cat.id === 'all' ? 'active' : ''}`;
      btn.dataset.cat = cat.id;
      btn.textContent = cat.label;
      btn.addEventListener('click', () => {
        this.category = cat.id;
        tabsEl.querySelectorAll('.merch-cat-pill').forEach((b) => b.classList.toggle('active', b.dataset.cat === cat.id));
        this.renderGrid();
      });
      tabsEl.appendChild(btn);
    }

    this.root.querySelector('#merchSearchInput').addEventListener('input', (e) => {
      this.search = e.target.value.trim().toLowerCase();
      this.renderGrid();
    });
    this.root.querySelector('#merchOnlyReadyToggle').addEventListener('change', (e) => {
      this.onlyAvailable = e.target.checked;
      this.renderGrid();
    });
  }

  setItems(items) {
    this.items = items || [];
    const ready = this.items.filter((x) => x.available).length;
    const summaryEl = this.root.querySelector('#merchManifestSummary');
    if (summaryEl) {
      summaryEl.textContent = `${ready} of ${this.items.length} products have verified photography ready · ${this.items.length - ready} await photos in /public/assets/merch/`;
    }
    this.renderGrid();
  }

  renderGrid() {
    const grid = this.root.querySelector('#merchProductGrid');
    grid.innerHTML = '';

    const filtered = this.items.filter((item) => {
      if (this.category !== 'all' && item.category !== this.category) return false;
      if (this.onlyAvailable && !item.available) return false;
      if (this.search && !item.name.toLowerCase().includes(this.search) && !item.category.includes(this.search)) return false;
      return true;
    });

    // Sort verified available assets first so the user sees real photography immediately
    filtered.sort((a, b) => Number(b.available) - Number(a.available));

    if (filtered.length === 0) {
      grid.innerHTML = '<p class="muted" style="grid-column:1/-1; padding:24px; text-align:center;">No matching products found.</p>';
      return;
    }

    for (const item of filtered) {
      const card = document.createElement('div');
      card.className = `merch-card ${item.available ? 'ready' : 'missing'}`;
      const visual = item.available
        ? `<img class="merch-thumb" loading="lazy" src="${item.image}" alt="${item.name}" />`
        : `<div class="merch-thumb merch-thumb-missing">
             <div class="mtm-badge">Asset Needed</div>
             <div class="mtm-path">${item.image}</div>
           </div>`;

      card.innerHTML = `
        ${visual}
        <div class="merch-card-body">
          <div class="merch-card-title">${item.name}</div>
          <div class="merch-card-sub">
            <span>${item.category}</span>
            <span class="asset-badge ${item.available ? 'ok' : 'miss'}">${item.available ? 'Photo Ready' : 'Upload / Drop'}</span>
          </div>
        </div>
      `;
      card.addEventListener('click', () => this.onSelectProduct(item));
      grid.appendChild(card);
    }
  }
}
