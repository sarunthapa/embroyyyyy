// Real Interactive 3D WebGL Garment Studio (Three.js PBR + OrbitControls + Normal-Mapped Raised Embroidery)
// Runs 100% in the browser via jsDelivr ESM (zero local downloads, works on Render Free Tier)

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export const TOP10_3D_GARMENTS = [
  {
    id: 'hoodie', name: 'Heavyweight Hoodie', icon: '🧥', fabric: 'knit', hat: false,
    defaultColor: '#171923', accentColor: '#252a3a',
    placements: [
      { id: 'chest', label: 'Left Chest (95×95 mm)', hoop: '100x100', pos: [0.34, 0.36, 0.56], rot: [0, 0.16, 0], size: 0.44, curveR: 0 },
      { id: 'center', label: 'Center Front (180×180 mm)', hoop: '180x180', pos: [0, 0.24, 0.59], rot: [0, 0, 0], size: 0.86, curveR: 0 },
      { id: 'back', label: 'Oversized Back (260×260 mm)', hoop: '260x260', pos: [0, 0.20, -0.59], rot: [0, Math.PI, 0], size: 1.05, curveR: 0, camBack: true },
    ],
  },
  {
    id: 'jacket', name: 'Bomber / Denim Jacket', icon: '🧥', fabric: 'standard', hat: false,
    defaultColor: '#1f2d3d', accentColor: '#11161f',
    placements: [
      { id: 'back', label: 'Full Jacket Back (280×280 mm)', hoop: '280x280', pos: [0, 0.22, -0.56], rot: [0, Math.PI, 0], size: 1.05, curveR: 0, camBack: true },
      { id: 'chest', label: 'Left Chest (100×100 mm)', hoop: '100x100', pos: [0.36, 0.38, 0.54], rot: [0, 0.18, 0], size: 0.44, curveR: 0 },
    ],
  },
  {
    id: 'cap', name: 'Baseball Cap', icon: '🧢', fabric: 'structured-cap', hat: true,
    defaultColor: '#152238', accentColor: '#0e1726',
    placements: [
      { id: 'crown', label: '3D Puff Front Crown (120×58 mm)', hoop: '120x60', pos: [0, 0.28, 0.99], rot: [-0.22, 0, 0], size: 0.62, curveR: 1.02 },
      { id: 'side', label: 'Side Panel (60×45 mm)', hoop: '70x50', pos: [0.97, 0.24, 0.12], rot: [0, Math.PI / 2 - 0.1, 0], size: 0.38, curveR: 1.02 },
    ],
  },
  {
    id: 'varsity', name: 'Varsity Jacket', icon: '🏈', fabric: 'standard', hat: false,
    defaultColor: '#4c1424', accentColor: '#e5dcc8',
    placements: [
      { id: 'chest', label: 'Left Chest Emblem (110×110 mm)', hoop: '110x110', pos: [0.36, 0.38, 0.55], rot: [0, 0.16, 0], size: 0.48, curveR: 0 },
      { id: 'back', label: 'Full Back Crest (280×280 mm)', hoop: '280x280', pos: [0, 0.22, -0.56], rot: [0, Math.PI, 0], size: 1.08, curveR: 0, camBack: true },
    ],
  },
  {
    id: 'tshirt', name: 'Streetwear T-Shirt', icon: '👕', fabric: 'light-woven', hat: false,
    defaultColor: '#f1f3f7', accentColor: '#dde2ea',
    placements: [
      { id: 'chest', label: 'Left Chest (90×90 mm)', hoop: '100x100', pos: [0.34, 0.38, 0.47], rot: [0, 0.14, 0], size: 0.42, curveR: 0 },
      { id: 'center', label: 'Center Front (170×170 mm)', hoop: '180x180', pos: [0, 0.24, 0.49], rot: [0, 0, 0], size: 0.84, curveR: 0 },
      { id: 'back', label: 'Full Back (240×240 mm)', hoop: '240x240', pos: [0, 0.24, -0.49], rot: [0, Math.PI, 0], size: 0.96, curveR: 0, camBack: true },
    ],
  },
  {
    id: 'polo', name: 'Pique Polo Shirt', icon: '👔', fabric: 'performance-knit', hat: false,
    defaultColor: '#142b23', accentColor: '#0e1f19',
    placements: [
      { id: 'chest', label: 'Left Chest (90×90 mm)', hoop: '100x100', pos: [0.34, 0.38, 0.47], rot: [0, 0.14, 0], size: 0.40, curveR: 0 },
    ],
  },
  {
    id: 'shoes', name: 'Sneakers / Shoes', icon: '👟', fabric: 'standard', hat: false,
    defaultColor: '#e9ecef', accentColor: '#1b1f29',
    placements: [
      { id: 'quarter', label: 'Side Quarter Panel (65×45 mm)', hoop: '70x50', pos: [0.02, 0.10, 0.47], rot: [0, 0, 0], size: 0.44, curveR: 0 },
      { id: 'heel', label: 'Heel Counter (45×45 mm)', hoop: '50x50', pos: [-0.92, 0.14, 0], rot: [0, -Math.PI / 2, 0], size: 0.34, curveR: 0.55 },
    ],
  },
  {
    id: 'beanie', name: 'Ribbed Knit Beanie', icon: '🧶', fabric: 'knit', hat: true,
    defaultColor: '#261a2e', accentColor: '#1d1324',
    placements: [
      { id: 'cuff', label: 'Front Folded Cuff (95×48 mm)', hoop: '100x50', pos: [0, -0.34, 0.96], rot: [0, 0, 0], size: 0.54, curveR: 0.96 },
    ],
  },
  {
    id: 'tote', name: 'Canvas Tote Bag', icon: '👜', fabric: 'standard', hat: false,
    defaultColor: '#e7dec8', accentColor: '#d4c6a8',
    placements: [
      { id: 'front', label: 'Center Front Panel (180×180 mm)', hoop: '180x180', pos: [0, -0.08, 0.32], rot: [0, 0, 0], size: 0.92, curveR: 0 },
    ],
  },
  {
    id: 'patch', name: '3D Merrowed Patch', icon: '🛡', fabric: 'standard', hat: false,
    defaultColor: '#141724', accentColor: '#d4af37',
    placements: [
      { id: 'center', label: 'Embroidered Patch (100×100 mm)', hoop: '100x100', pos: [0, 0, 0.075], rot: [0, 0, 0], size: 1.55, curveR: 0 },
    ],
  },
];

// Generate procedural fabric weave bump texture for realistic PBR cloth shading
function createFabricBumpTexture(kind = 'twill') {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);

  if (kind === 'knit') {
    for (let x = 0; x < 128; x += 6) {
      ctx.fillStyle = '#a8a8a8';
      ctx.fillRect(x, 0, 3, 128);
      ctx.fillStyle = '#555555';
      ctx.fillRect(x + 3, 0, 3, 128);
    }
  } else if (kind === 'denim') {
    ctx.strokeStyle = '#a0a0a0';
    ctx.lineWidth = 2;
    for (let i = -128; i < 256; i += 5) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 128, 128); ctx.stroke();
    }
  } else {
    for (let y = 0; y < 128; y += 4) {
      for (let x = 0; x < 128; x += 4) {
        const v = ((x + y) % 8 === 0) ? 165 : 95;
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  return tex;
}

// Strip preview.png backdrop and build BOTH color texture + Sobel 3D Normal Map for raised threads
function buildEmbroideryTextures(img, knockout = true) {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  if (knockout) {
    const corners = [0, w - 1, (h - 1) * w, h * w - 1];
    let br = 0, bg = 0, bb = 0, cnt = 0;
    for (const idx of corners) {
      const p = idx * 4;
      if (d[p + 3] > 20) { br += d[p]; bg += d[p + 1]; bb += d[p + 2]; cnt++; }
    }
    if (cnt > 0) {
      br /= cnt; bg /= cnt; bb /= cnt;
      const tolSq = 68 * 68;
      const visited = new Uint8Array(w * h);
      const q = [];
      for (let x = 0; x < w; x++) { visited[x] = 1; q.push(x); visited[(h - 1) * w + x] = 1; q.push((h - 1) * w + x); }
      for (let y = 1; y < h - 1; y++) { visited[y * w] = 1; q.push(y * w); visited[y * w + w - 1] = 1; q.push(y * w + w - 1); }
      let head = 0;
      while (head < q.length) {
        const cur = q[head++];
        const p = cur * 4;
        const dr = d[p] - br, dg = d[p + 1] - bg, db = d[p + 2] - bb;
        if (dr * dr + dg * dg + db * db <= tolSq || d[p + 3] < 20) {
          d[p + 3] = 0;
          const x = cur % w, y = (cur - x) / w;
          if (x > 0 && !visited[cur - 1]) { visited[cur - 1] = 1; q.push(cur - 1); }
          if (x < w - 1 && !visited[cur + 1]) { visited[cur + 1] = 1; q.push(cur + 1); }
          if (y > 0 && !visited[cur - w]) { visited[cur - w] = 1; q.push(cur - w); }
          if (y < h - 1 && !visited[cur + w]) { visited[cur + w] = 1; q.push(cur + w); }
        }
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);

  // Trim tightly to visible thread bounds
  let minX = w, minY = h, maxX = 0, maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 25) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  const pad = 8;
  const sx = maxX > minX ? Math.max(0, minX - pad) : 0;
  const sy = maxY > minY ? Math.max(0, minY - pad) : 0;
  const sw = maxX > minX ? Math.min(w - sx, maxX - minX + 1 + pad * 2) : w;
  const sh = maxY > minY ? Math.min(h - sy, maxY - minY + 1 + pad * 2) : h;

  const trimmed = document.createElement('canvas');
  trimmed.width = sw; trimmed.height = sh;
  const tctx = trimmed.getContext('2d', { willReadFrequently: true });
  tctx.drawImage(c, sx, sy, sw, sh, 0, 0, sw, sh);

  // Build Sobel 3D Normal Map for raised thread lighting
  const td = tctx.getImageData(0, 0, sw, sh).data;
  const normCanvas = document.createElement('canvas');
  normCanvas.width = sw; normCanvas.height = sh;
  const nctx = normCanvas.getContext('2d');
  const nd = nctx.createImageData(sw, sh);
  const luma = (x, y) => {
    const cx = Math.max(0, Math.min(sw - 1, x));
    const cy = Math.max(0, Math.min(sh - 1, y));
    const p = (cy * sw + cx) * 4;
    if (td[p + 3] < 20) return 0;
    return 0.55 + ((0.299 * td[p] + 0.587 * td[p + 1] + 0.114 * td[p + 2]) / 255) * 0.45;
  };
  const strength = 4.2;
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const dx = (luma(x + 1, y) - luma(x - 1, y)) * strength;
      const dy = (luma(x, y + 1) - luma(x, y - 1)) * strength;
      const dz = 1.0;
      const len = Math.hypot(dx, dy, dz);
      const p = (y * sw + x) * 4;
      nd.data[p] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      nd.data[p + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      nd.data[p + 2] = Math.round(((dz / len) * 0.5 + 0.5) * 255);
      nd.data[p + 3] = 255;
    }
  }
  nctx.putImageData(nd, 0, 0);

  const colorTex = new THREE.CanvasTexture(trimmed);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.anisotropy = 8;

  const normalTex = new THREE.CanvasTexture(normCanvas);
  normalTex.anisotropy = 8;

  return { colorTex, normalTex, aspect: sw / Math.max(1, sh) };
}

// Curved 3D geometry for embroidery decal (wraps cleanly around caps, beanies, heels, or sits flat with subtle loft)
function createEmbroideryMeshGeometry(width, height, curveRadius = 0) {
  const segs = 24;
  const geo = new THREE.PlaneGeometry(width, height, segs, segs);
  if (curveRadius > 0.05) {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const theta = x / curveRadius;
      const nx = Math.sin(theta) * curveRadius;
      const nz = Math.cos(theta) * curveRadius - curveRadius;
      // Gentle vertical dome curve too for caps
      const phi = (y / (curveRadius * 1.45));
      const nz2 = nz + (Math.cos(phi) - 1) * curveRadius * 0.55;
      pos.setXYZ(i, nx, y, nz2);
    }
    geo.computeVertexNormals();
  }
  return geo;
}

// Sculpted 3D torso helper (smooth tapered organic cross-section, not a harsh box)
function createSculptedTorso(wTop, wBot, h, depth) {
  const geo = new THREE.CylinderGeometry(1, 1, h, 36, 16);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = (y + h / 2) / h; // 0 bottom .. 1 top
    const w = THREE.MathUtils.lerp(wBot, wTop, t) + Math.sin(t * Math.PI) * 0.06;
    const d = depth * (0.86 + Math.sin(t * Math.PI) * 0.18);
    // Flatten front & back slightly for natural chest/back embroidery plane
    const flatZ = Math.sign(z) * Math.pow(Math.abs(z), 0.78) * d;
    const flatX = Math.sign(x) * Math.pow(Math.abs(x), 0.88) * w;
    pos.setXYZ(i, flatX, y, flatZ);
  }
  geo.computeVertexNormals();
  return geo;
}

function build3DGarmentGroup(id, mainMat, accentMat, trimMat) {
  const g = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xd4d8e2, metalness: 0.85, roughness: 0.25 });

  if (id === 'hoodie' || id === 'jacket' || id === 'varsity' || id === 'tshirt' || id === 'polo') {
    const isTee = id === 'tshirt' || id === 'polo';
    const torsoDepth = isTee ? 0.48 : 0.58;
    const torso = new THREE.Mesh(createSculptedTorso(0.95, 0.84, 2.05, torsoDepth), mainMat);
    torso.castShadow = true; torso.receiveShadow = true;
    g.add(torso);

    // Sleeves
    const sleeveMat = id === 'varsity' ? accentMat : mainMat;
    const sleeveLen = isTee ? 0.82 : 1.78;
    const sleeveRTop = isTee ? 0.31 : 0.34;
    const sleeveRBot = isTee ? 0.25 : 0.20;
    for (const side of [-1, 1]) {
      const sl = new THREE.Mesh(new THREE.CylinderGeometry(sleeveRTop, sleeveRBot, sleeveLen, 24), sleeveMat);
      sl.position.set(side * (isTee ? 1.02 : 1.15), isTee ? 0.52 : 0.14, -0.02);
      sl.rotation.z = side * (isTee ? 0.42 : 0.24);
      sl.castShadow = true; sl.receiveShadow = true;
      g.add(sl);

      // Shoulder cap rounding
      const cap = new THREE.Mesh(new THREE.SphereGeometry(sleeveRTop * 1.02, 20, 16), sleeveMat);
      cap.position.set(side * 0.86, 0.78, -0.02);
      g.add(cap);

      if (!isTee) {
        const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.19, 0.18, 20), trimMat);
        cuff.position.set(side * 1.37, -0.76, -0.02);
        cuff.rotation.z = side * 0.24;
        g.add(cuff);
      }
    }

    // Bottom ribbed hem
    if (!isTee) {
      const hem = new THREE.Mesh(createSculptedTorso(0.84, 0.80, 0.22, torsoDepth * 0.96), trimMat);
      hem.position.y = -1.06;
      g.add(hem);
    }

    // Neckline / Collar / Hood
    if (id === 'hoodie') {
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.56, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.78), mainMat);
      hood.scale.set(1.05, 1.05, 1.15);
      hood.position.set(0, 1.24, -0.18);
      hood.rotation.x = -0.35;
      hood.castShadow = true;
      g.add(hood);

      const hoodRim = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.09, 14, 32), accentMat);
      hoodRim.position.set(0, 1.05, 0.04);
      hoodRim.rotation.x = Math.PI / 2 - 0.25;
      g.add(hoodRim);

      // Drawstrings + metal aglets
      const stringMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.8 });
      for (const side of [-1, 1]) {
        const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.56, 10), stringMat);
        cord.position.set(side * 0.14, 0.74, 0.56);
        cord.rotation.z = side * 0.04;
        g.add(cord);
        const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.07, 10), metalMat);
        tip.position.set(side * 0.15, 0.45, 0.56);
        g.add(tip);
      }

      // Kangaroo pocket
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.56, 0.14), accentMat);
      pocket.position.set(0, -0.52, 0.52);
      g.add(pocket);
    } else if (id === 'jacket' || id === 'varsity') {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.11, 14, 32), trimMat);
      collar.position.set(0, 1.05, 0);
      collar.rotation.x = Math.PI / 2;
      g.add(collar);

      // Center metallic zipper / snap buttons
      if (id === 'jacket') {
        const zip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.98, 0.04), metalMat);
        zip.position.set(0, -0.02, 0.56);
        g.add(zip);
      } else {
        for (let b = 0; b < 6; b++) {
          const snap = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.03, 16), metalMat);
          snap.rotation.x = Math.PI / 2;
          snap.position.set(0, 0.75 - b * 0.31, 0.57);
          g.add(snap);
        }
      }
    } else if (id === 'polo') {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.10, 14, 32), accentMat);
      collar.position.set(0, 1.04, 0);
      collar.rotation.x = Math.PI / 2;
      g.add(collar);
      const placket = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.54, 0.05), accentMat);
      placket.position.set(0, 0.76, 0.47);
      g.add(placket);
      for (let b = 0; b < 3; b++) {
        const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.03, 12), metalMat);
        btn.rotation.x = Math.PI / 2;
        btn.position.set(0, 0.90 - b * 0.14, 0.50);
        g.add(btn);
      }
    } else {
      const crew = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.065, 14, 32), accentMat);
      crew.position.set(0, 1.03, 0);
      crew.rotation.x = Math.PI / 2;
      g.add(crew);
    }
  } else if (id === 'cap') {
    // Structured 6-panel 3D crown
    const crown = new THREE.Mesh(new THREE.SphereGeometry(1.0, 40, 28, 0, Math.PI * 2, 0, Math.PI * 0.54), mainMat);
    crown.scale.set(0.98, 0.95, 1.04);
    crown.position.y = -0.15;
    crown.castShadow = true; crown.receiveShadow = true;
    g.add(crown);

    // Top squatchee button
    const topBtn = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 12), accentMat);
    topBtn.scale.set(1, 0.5, 1);
    topBtn.position.set(0, 0.81, 0);
    g.add(topBtn);

    // Arched curved 3D visor/brim
    const brimGeo = new THREE.CylinderGeometry(1.05, 1.15, 0.055, 36, 1, false, -Math.PI * 0.36, Math.PI * 0.72);
    const bPos = brimGeo.attributes.position;
    for (let i = 0; i < bPos.count; i++) {
      const x = bPos.getX(i), y = bPos.getY(i), z = bPos.getZ(i);
      const ext = z > 0 ? z * 1.62 : z;
      const arch = -Math.pow(x, 2) * 0.16;
      bPos.setXYZ(i, x * 0.98, y + arch, ext);
    }
    brimGeo.computeVertexNormals();
    const brim = new THREE.Mesh(brimGeo, accentMat);
    brim.position.set(0, -0.18, 0.14);
    brim.rotation.x = 0.08;
    brim.castShadow = true; brim.receiveShadow = true;
    g.add(brim);

    // Sweatband interior base
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 0.96, 0.08, 36), accentMat);
    base.position.y = -0.22;
    g.add(base);
  } else if (id === 'shoes') {
    const soleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.75 });
    // Rubber midsole
    const sole = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.32, 0.92), soleMat);
    sole.position.set(0.05, -0.45, 0);
    sole.castShadow = true; sole.receiveShadow = true;
    g.add(sole);

    // Sculpted upper
    const upper = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.72, 0.84), mainMat);
    upper.position.set(-0.18, 0.02, 0);
    upper.castShadow = true; upper.receiveShadow = true;
    g.add(upper);

    // Rounded toe box
    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.45, 24, 18), soleMat);
    toe.scale.set(1.45, 0.78, 0.94);
    toe.position.set(0.75, -0.12, 0);
    g.add(toe);

    // Ankle collar & tongue
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.44, 24), accentMat);
    collar.position.set(-0.56, 0.44, 0);
    collar.rotation.z = 0.18;
    g.add(collar);

    // 3D laces
    const laceMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
    for (let i = 0; i < 4; i++) {
      const lace = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.56, 10), laceMat);
      lace.rotation.x = Math.PI / 2;
      lace.position.set(0.05 + i * 0.18, 0.42 - i * 0.06, 0);
      g.add(lace);
    }
  } else if (id === 'beanie') {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.92, 40, 28, 0, Math.PI * 2, 0, Math.PI * 0.62), mainMat);
    dome.scale.set(1, 1.18, 1);
    dome.position.y = -0.12;
    dome.castShadow = true;
    g.add(dome);

    // Thick folded knit cuff
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.96, 0.58, 40), accentMat);
    cuff.position.y = -0.34;
    cuff.castShadow = true; cuff.receiveShadow = true;
    g.add(cuff);
  } else if (id === 'tote') {
    const bag = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.95, 0.58), mainMat);
    bag.position.y = -0.15;
    bag.castShadow = true; bag.receiveShadow = true;
    g.add(bag);

    // Twin arched fabric handles
    for (const z of [-0.22, 0.22]) {
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.055, 12, 32, Math.PI), accentMat);
      strap.position.set(0, 0.82, z);
      strap.castShadow = true;
      g.add(strap);
    }
  } else if (id === 'patch') {
    // High-craft 3D merrowed-edge embroidered patch
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.12, 0.12, 64), mainMat);
    disc.rotation.x = Math.PI / 2;
    disc.castShadow = true; disc.receiveShadow = true;
    g.add(disc);

    const merrow = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.075, 18, 72), accentMat);
    merrow.castShadow = true;
    g.add(merrow);
  }

  return g;
}

export class Studio3DViewer {
  constructor(container) {
    this.container = container;
    this.garmentId = 'hoodie';
    this.placementIdx = 0;
    this.mainColor = '#171923';
    this.accentColor = '#252a3a';
    this.fabricKind = 'twill';
    this.lightingPreset = 'luxury';
    this.autoSpin = false;
    this.relief = 1.6;
    this.offsetX = 0;
    this.offsetY = 0;
    this.scaleMult = 1.0;

    this.stitchTextures = null;
    this.garmentGroup = null;
    this.embMesh = null;

    this._initScene();
    this.setGarment('hoodie');
    this._animate();
  }

  _initScene() {
    const w = this.container.clientWidth || 720;
    const h = this.container.clientHeight || 480;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 100);
    this.camera.position.set(0, 0.35, 4.4);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 1.5;
    this.controls.maxDistance = 8.5;

    // Studio floor shadow catcher
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(4.5, 48),
      new THREE.ShadowMaterial({ opacity: 0.32 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.45;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Lights
    this.ambient = new THREE.AmbientLight(0xdbe4ff, 0.65);
    this.keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    this.keyLight.position.set(2.8, 4.2, 4.2);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);

    this.rimLight = new THREE.DirectionalLight(0xa855f7, 1.35);
    this.rimLight.position.set(-3.5, 2.0, -3.0);

    this.fillLight = new THREE.DirectionalLight(0x38bdf8, 0.85);
    this.fillLight.position.set(-2.5, -0.5, 2.8);

    this.scene.add(this.ambient, this.keyLight, this.rimLight, this.fillLight);

    this.rootGroup = new THREE.Group();
    this.scene.add(this.rootGroup);

    this._onResize = () => {
      if (!this.container.clientWidth) return;
      const cw = this.container.clientWidth;
      const ch = this.container.clientHeight || 480;
      this.camera.aspect = cw / ch;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(cw, ch);
    };
    window.addEventListener('resize', this._onResize);
  }

  setLighting(preset) {
    this.lightingPreset = preset;
    if (preset === 'showroom') {
      this.ambient.color.setHex(0xffffff); this.ambient.intensity = 1.05;
      this.keyLight.color.setHex(0xffffff); this.keyLight.intensity = 2.0;
      this.rimLight.color.setHex(0xe2e8f0); this.rimLight.intensity = 0.8;
      this.fillLight.color.setHex(0xf1f5f9); this.fillLight.intensity = 0.9;
    } else if (preset === 'neon') {
      this.ambient.color.setHex(0x6366f1); this.ambient.intensity = 0.55;
      this.keyLight.color.setHex(0xf5f3ff); this.keyLight.intensity = 1.9;
      this.rimLight.color.setHex(0xc026d3); this.rimLight.intensity = 2.4;
      this.fillLight.color.setHex(0x06b6d4); this.fillLight.intensity = 1.8;
    } else if (preset === 'golden') {
      this.ambient.color.setHex(0xffedd5); this.ambient.intensity = 0.7;
      this.keyLight.color.setHex(0xfff1d0); this.keyLight.intensity = 2.4;
      this.rimLight.color.setHex(0xf59e0b); this.rimLight.intensity = 1.5;
      this.fillLight.color.setHex(0xfde68a); this.fillLight.intensity = 0.7;
    } else {
      // Dark luxury studio
      this.ambient.color.setHex(0xdbe4ff); this.ambient.intensity = 0.65;
      this.keyLight.color.setHex(0xffffff); this.keyLight.intensity = 2.25;
      this.rimLight.color.setHex(0xa855f7); this.rimLight.intensity = 1.4;
      this.fillLight.color.setHex(0x38bdf8); this.fillLight.intensity = 0.85;
    }
  }

  setGarment(id) {
    const g = TOP10_3D_GARMENTS.find((x) => x.id === id) || TOP10_3D_GARMENTS[0];
    this.garmentId = g.id;
    this.mainColor = g.defaultColor;
    this.accentColor = g.accentColor;
    this.placementIdx = 0;
    this.offsetX = 0; this.offsetY = 0; this.scaleMult = 1.0;
    this._rebuildGarment();
    this.setCameraAngle(g.placements[0].camBack ? 'back' : 'hero');
  }

  setPlacement(idx) {
    const g = this.getGarment();
    this.placementIdx = Math.max(0, Math.min(g.placements.length - 1, idx));
    this.offsetX = 0; this.offsetY = 0; this.scaleMult = 1.0;
    this._rebuildEmbroideryMesh();
    const p = g.placements[this.placementIdx];
    this.setCameraAngle(p.camBack ? 'back' : 'front');
  }

  getGarment() {
    return TOP10_3D_GARMENTS.find((x) => x.id === this.garmentId) || TOP10_3D_GARMENTS[0];
  }

  setColors(mainHex, accentHex) {
    if (mainHex) this.mainColor = mainHex;
    if (accentHex) this.accentColor = accentHex;
    if (this.mainMat) this.mainMat.color.set(this.mainColor);
    if (this.accentMat) this.accentMat.color.set(this.accentColor);
  }

  setFabricKind(kind) {
    this.fabricKind = kind;
    this._rebuildGarment();
  }

  setStitchPreviewUrl(url) {
    if (!url) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      this.stitchTextures = buildEmbroideryTextures(img, true);
      this._rebuildEmbroideryMesh();
    };
    img.src = url;
  }

  _rebuildGarment() {
    if (this.garmentGroup) {
      this.rootGroup.remove(this.garmentGroup);
    }
    const bump = createFabricBumpTexture(this.fabricKind);
    const rough = this.fabricKind === 'leather' ? 0.35 : 0.88;
    const bumpAmt = this.fabricKind === 'knit' ? 0.045 : 0.022;

    this.mainMat = new THREE.MeshStandardMaterial({
      color: this.mainColor, roughness: rough, metalness: 0.04,
      bumpMap: bump, bumpScale: bumpAmt,
    });
    this.accentMat = new THREE.MeshStandardMaterial({
      color: this.accentColor, roughness: rough, metalness: 0.06,
      bumpMap: bump, bumpScale: bumpAmt,
    });
    this.trimMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(this.accentColor).multiplyScalar(0.85),
      roughness: 0.92, bumpMap: createFabricBumpTexture('knit'), bumpScale: 0.04,
    });

    this.garmentGroup = build3DGarmentGroup(this.garmentId, this.mainMat, this.accentMat, this.trimMat);
    this.rootGroup.add(this.garmentGroup);
    this._rebuildEmbroideryMesh();
  }

  _rebuildEmbroideryMesh() {
    if (this.embMesh && this.garmentGroup) {
      this.garmentGroup.remove(this.embMesh);
      this.embMesh.geometry.dispose();
      this.embMesh.material.dispose();
      this.embMesh = null;
    }
    if (!this.garmentGroup || !this.stitchTextures) return;

    const g = this.getGarment();
    const p = g.placements[this.placementIdx] || g.placements[0];
    const baseSize = p.size * this.scaleMult;
    const aspect = this.stitchTextures.aspect || 1;
    const w = aspect >= 1 ? baseSize : baseSize * aspect;
    const h = aspect >= 1 ? baseSize / aspect : baseSize;

    const geo = createEmbroideryMeshGeometry(w, h, p.curveR || 0);
    const mat = new THREE.MeshStandardMaterial({
      map: this.stitchTextures.colorTex,
      normalMap: this.stitchTextures.normalTex,
      normalScale: new THREE.Vector2(this.relief, this.relief),
      transparent: true,
      alphaTest: 0.08,
      roughness: 0.38, // subtle glossy rayon embroidery thread sheen
      metalness: 0.12,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });

    this.embMesh = new THREE.Mesh(geo, mat);
    this.embMesh.position.set(p.pos[0] + this.offsetX, p.pos[1] + this.offsetY, p.pos[2]);
    this.embMesh.rotation.set(p.rot[0], p.rot[1], p.rot[2]);
    this.garmentGroup.add(this.embMesh);
  }

  setCameraAngle(angle) {
    this.rootGroup.rotation.y = 0;
    const targets = {
      front: [0, 0.2, 4.2],
      hero: [2.1, 0.65, 3.7],
      side: [4.0, 0.25, 0.6],
      back: [0, 0.2, -4.2],
      macro: [0.35, 0.3, 2.05],
    };
    const pos = targets[angle] || targets.hero;
    this.camera.position.set(pos[0], pos[1], pos[2]);
    this.controls.target.set(0, 0.1, 0);
    this.controls.update();
  }

  exportSnapshot(filename = '3d_embroidery_mockup.png') {
    this.renderer.render(this.scene, this.camera);
    const a = document.createElement('a');
    a.href = this.renderer.domElement.toDataURL('image/png');
    a.download = filename;
    a.click();
  }

  export4AngleSheet(filename = '3d_4angle_showcase.png') {
    const savedPos = this.camera.position.clone();
    const savedRot = this.rootGroup.rotation.y;
    const angles = [
      { label: 'FRONT', pos: [0, 0.2, 4.2] },
      { label: '3/4 LEFT', pos: [-2.3, 0.55, 3.5] },
      { label: '3/4 RIGHT', pos: [2.3, 0.55, 3.5] },
      { label: 'MACRO STITCH', pos: [0.2, 0.28, 2.0] },
    ];
    const sheet = document.createElement('canvas');
    sheet.width = 1400; sheet.height = 1400;
    const sctx = sheet.getContext('2d');
    sctx.fillStyle = '#0b0e19';
    sctx.fillRect(0, 0, 1400, 1400);

    angles.forEach((a, idx) => {
      this.rootGroup.rotation.y = 0;
      this.camera.position.set(a.pos[0], a.pos[1], a.pos[2]);
      this.controls.target.set(0, 0.1, 0);
      this.controls.update();
      this.renderer.render(this.scene, this.camera);

      const col = idx % 2, row = Math.floor(idx / 2);
      const x = col * 700, y = row * 700;
      sctx.drawImage(this.renderer.domElement, x + 20, y + 20, 660, 660);
      sctx.fillStyle = 'rgba(255,255,255,0.75)';
      sctx.font = '700 20px system-ui, sans-serif';
      sctx.fillText(a.label, x + 36, y + 54);
    });

    this.camera.position.copy(savedPos);
    this.rootGroup.rotation.y = savedRot;
    this.controls.update();

    const link = document.createElement('a');
    link.href = sheet.toDataURL('image/png');
    link.download = filename;
    link.click();
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    if (this.autoSpin && this.rootGroup) {
      this.rootGroup.rotation.y += 0.008;
    }
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
