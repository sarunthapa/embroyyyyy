/**
 * e2e-studio — POST a synthetic "sunset" photo to a running studio server and
 * save the returned .dst + SVG preview. Proves the whole pipeline outside the
 * browser. Run with the server up: node scripts/e2e-studio.mjs [port]
 */

import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.argv[2] ?? 4700);

const W = 240;
const H = 180;
const px = new Uint8ClampedArray(W * H * 4);
for (let y = 0; y < H; y += 1) {
  for (let x = 0; x < W; x += 1) {
    const i = (y * W + x) * 4;
    let r;
    let g;
    let b;
    const sunD = Math.hypot(x - 170, y - 50);
    const hillY = 120 + 18 * Math.sin(x / 28) + 8 * Math.sin(x / 9);
    if (sunD < 22) {
      [r, g, b] = [255, 214, 64]; // sun
    } else if (y > hillY) {
      [r, g, b] = [46, 84, 46]; // hill
    } else {
      const t = y / hillY; // sky gradient: deep blue → orange
      r = 40 + 215 * t * t;
      g = 70 + 120 * t;
      b = 160 - 110 * t;
    }
    px[i] = r;
    px[i + 1] = g;
    px[i + 2] = b;
    px[i + 3] = 255;
  }
}

const res = await fetch(`http://localhost:${port}/api/digitize`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({
    name: 'sunset demo',
    width: W,
    height: H,
    pixels: Buffer.from(px).toString('base64'),
    options: {
      mode: 'photo',
      widthMm: 80,
      heightMm: 60,
      pitchMm: 0.6,
      stepMm: 3,
      colors: 5,
      brightness: 0,
      contrast: 10,
      threshold: 128,
      smooth: 1,
      despeckleMm2: 1,
    },
  }),
});
const out = await res.json();
if (!res.ok) {
  console.error('server said:', out.error);
  process.exit(1);
}
writeFileSync(join(root, 'samples', 'photo-demo.dst'), Buffer.from(out.dst, 'base64'));
writeFileSync(join(root, 'samples', 'photo-demo.svg'), out.svg);
console.log('stitches:', out.stats.stitches);
console.log('layers:', out.stats.layers.map((l) => `${l.color}(${l.stitches})`).join(' '));
console.log('size mm:', out.stats.widthMm, 'x', out.stats.heightMm, '| file KB:', (out.stats.bytes / 1024).toFixed(1));
console.log('warnings:', out.warnings.length ? out.warnings : 'none');
console.log('wrote samples/photo-demo.dst + photo-demo.svg');