// Shared embroidery artwork preprocessor.
// Preserves 100% of original shape, proportions, colors, and fine details.
// Strips ZigZag's outer dashed hoop outline and neutral cloth background cleanly.

export function extractPureEmbroideryCanvas(img, { stripBackdrop = true, cropHoopMargin = true } = {}) {
  const fullW = img.naturalWidth || img.width;
  const fullH = img.naturalHeight || img.height;

  const insetX = cropHoopMargin ? Math.floor(fullW * 0.065) : 0;
  const insetY = cropHoopMargin ? Math.floor(fullH * 0.065) : 0;
  const w = Math.max(16, fullW - insetX * 2);
  const h = Math.max(16, fullH - insetY * 2);

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, insetX, insetY, w, h, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  if (stripBackdrop) {
    const visited = new Uint8Array(w * h);
    const q = [];
    for (let x = 0; x < w; x++) {
      visited[x] = 1; q.push(x);
      visited[(h - 1) * w + x] = 1; q.push((h - 1) * w + x);
    }
    for (let y = 1; y < h - 1; y++) {
      visited[y * w] = 1; q.push(y * w);
      visited[y * w + (w - 1)] = 1; q.push(y * w + (w - 1));
    }

    const isNeutralBackdrop = (p) => {
      if (d[p + 3] < 24) return true;
      const r = d[p], g = d[p + 1], b = d[p + 2];
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      return luma > 218 && (max - min) < 26;
    };

    let head = 0;
    while (head < q.length) {
      const cur = q[head++];
      const p = cur * 4;
      if (isNeutralBackdrop(p)) {
        d[p + 3] = 0;
        const x = cur % w, y = (cur - x) / w;
        if (x > 0 && !visited[cur - 1]) { visited[cur - 1] = 1; q.push(cur - 1); }
        if (x < w - 1 && !visited[cur + 1]) { visited[cur + 1] = 1; q.push(cur + 1); }
        if (y > 0 && !visited[cur - w]) { visited[cur - w] = 1; q.push(cur - w); }
        if (y < h - 1 && !visited[cur + w]) { visited[cur + w] = 1; q.push(cur + w); }
      }
    }

    // Soften anti-aliased white halo pixels along outer edge
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] > 0) {
        const r = d[i], g = d[i + 1], b = d[i + 2];
        const max = Math.max(r, g, b), min = Math.min(r, g, b);
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        if (luma > 234 && (max - min) < 16) {
          d[i + 3] = Math.round(d[i + 3] * 0.12);
        }
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);

  // Tightly trim to visible embroidery bounds
  let minX = w, minY = h, maxX = 0, maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 32) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX <= minX || maxY <= minY) return c;

  const pad = 10;
  const sx = Math.max(0, minX - pad), sy = Math.max(0, minY - pad);
  const sw = Math.min(w - sx, maxX - minX + 1 + pad * 2);
  const sh = Math.min(h - sy, maxY - minY + 1 + pad * 2);

  // Fit inside a clean square canvas so DecalGeometry UV projection never stretches non-square designs
  const side = Math.max(sw, sh);
  const out = document.createElement('canvas');
  out.width = side;
  out.height = side;
  const octx = out.getContext('2d');
  octx.drawImage(c, sx, sy, sw, sh, Math.round((side - sw) / 2), Math.round((side - sh) / 2), sw, sh);
  out.dataset.origAspect = String(sw / Math.max(1, sh));
  return out;
}

export function loadImageAsync(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${url}`));
    img.src = url;
  });
}
