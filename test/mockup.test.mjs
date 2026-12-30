/**
 * Tests for the 3D Mockup Studio: bundled garment GLBs, the vendored
 * three.js tree, and the studio server's new routes.
 *
 * Run: npm test
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createStudioServer } from '../server.js';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const modelsDir = join(root, 'public', 'mockup', 'models');
const vendorDir = join(root, 'public', 'vendor', 'three');

/** Parse just enough of a GLB to verify it is a real, textured glTF 2.0. */
function parseGlb(buf, name) {
  assert.equal(buf.toString('ascii', 0, 4), 'glTF', `${name}: not a GLB (bad magic)`);
  assert.equal(buf.readUInt32LE(4), 2, `${name}: not glTF 2.0`);
  const chunkLen = buf.readUInt32LE(12);
  assert.equal(buf.toString('ascii', 16, 20), 'JSON', `${name}: first chunk is not JSON`);
  return JSON.parse(buf.toString('utf8', 20, 20 + chunkLen));
}

test('every bundled garment is a valid, textured glTF 2.0 model', async () => {
  const files = (await readdir(modelsDir)).filter((f) => f.endsWith('.glb'));
  assert.ok(files.length >= 6, `expected the bundled garment set, found ${files.length}`);
  for (const f of files) {
    const gltf = parseGlb(await readFile(join(modelsDir, f)), f);
    assert.ok(gltf.meshes?.length >= 1, `${f}: no meshes`);
    assert.ok(gltf.materials?.length >= 1, `${f}: no materials`);
    assert.ok(gltf.images?.length >= 1, `${f}: no embedded textures`);
  }
});

test('the vendored three.js tree is complete and its relative imports resolve', async () => {
  const files = [
    'three.module.min.js',
    'three.core.js',
    'three.custom.min.js',
    'loaders/GLTFLoader.js',
    'controls/OrbitControls.js',
    'geometries/DecalGeometry.js',
    'environments/RoomEnvironment.js',
    'utils/BufferGeometryUtils.js',
    'utils/SkeletonUtils.js',
  ];
  for (const rel of files) {
    const path = join(vendorDir, rel);
    const buf = await readFile(path); // throws if the vendor tree is incomplete
    assert.ok(buf.length > 1000, `${rel} looks truncated`);
    assert.ok(buf.toString('utf8').includes('export'), `${rel} is not an ES module`);
    // Every relative import inside a vendored addon must exist on disk.
    const src = buf.toString('utf8');
    for (const m of src.matchAll(/from\s*['"](\.[^'"]+)['"]/g)) {
      const target = join(vendorDir, dirname(rel), m[1]);
      await stat(target); // throws if missing
    }
  }
});

test('studio server serves the mockup page, garments and vendored three.js', async (t) => {
  const server = createStudioServer();
  await new Promise((resolve) => server.listen(0, resolve));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;

  const page = await fetch(`${base}/mockup.html`);
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-type'), /text\/html/);
  assert.ok((await page.text()).includes('importmap'));

  const glb = await fetch(`${base}/mockup/models/hoodie-black.glb`);
  assert.equal(glb.status, 200);
  assert.equal(glb.headers.get('content-type'), 'model/gltf-binary');
  assert.equal(Buffer.from(await glb.arrayBuffer()).toString('ascii', 0, 4), 'glTF');

  const three = await fetch(`${base}/vendor/three/three.module.min.js`);
  assert.equal(three.status, 200);
  assert.match(three.headers.get('content-type'), /text\/javascript/);

  const addon = await fetch(`${base}/vendor/three/loaders/GLTFLoader.js`);
  assert.equal(addon.status, 200);
});