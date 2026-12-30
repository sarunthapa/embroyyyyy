/**
 * server — the Embrodory Photo Studio: a zero-dependency local web app.
 *
 *   npm run studio   →  http://localhost:4700
 *
 * Serves the upload UI from public/ and exposes POST /api/digitize, which
 * takes a downsampled RGBA image + options and returns a machine-ready DST
 * (base64), an SVG preview and stitch stats. Everything stays on this PC.
 */

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';

import { buildDst } from './src/dstWriter.js';
import { composeSegments } from './src/designs.js';
import { digitizePhoto } from './src/rasterDigitizer.js';
import { segmentsToSvg } from './src/svgPreview.js';

const root = dirname(fileURLToPath(import.meta.url));
const publicDir = join(root, 'public');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.glb': 'model/gltf-binary',
};

const clampNum = (v, lo, hi, dflt) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return dflt;
  return Math.min(hi, Math.max(lo, n));
};

/** Max accepted upload: 1024×1024 RGBA ≈ 4 MB raw / 5.6 MB base64. */
const MAX_BODY = 8 * 1024 * 1024;

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw new Error('payload too large (max 8 MB)');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/** Strip anything a DST header note or filename could choke on. */
const safeName = (s) =>
  String(s ?? '')
    .replace(/[^A-Za-z0-9 ._+-]/g, '')
    .trim()
    .slice(0, 24) || 'photo';

async function handleDigitize(req, res) {
  const body = JSON.parse((await readBody(req)).toString('utf8'));
  const width = Math.round(clampNum(body.width, 1, 1024, 0));
  const height = Math.round(clampNum(body.height, 1, 1024, 0));
  if (!width || !height) throw new Error('width and height are required');
  const raw = Buffer.from(String(body.pixels ?? ''), 'base64');
  if (raw.length !== width * height * 4) {
    throw new Error(`pixel data is ${raw.length} bytes, expected ${width * height * 4}`);
  }
  const o = body.options ?? {};
  const options = {
    widthMm: clampNum(o.widthMm, 5, 400, 80),
    heightMm: clampNum(o.heightMm, 5, 400, 80),
    pitchMm: clampNum(o.pitchMm, 0.2, 2, 0.6),
    stepMm: clampNum(o.stepMm, 0.5, 8, 3),
    colors: Math.round(clampNum(o.colors, 1, 8, 5)),
    mode: o.mode === 'lineart' ? 'lineart' : 'photo',
    brightness: clampNum(o.brightness, -100, 100, 0),
    contrast: clampNum(o.contrast, -100, 100, 0),
    threshold: Math.round(clampNum(o.threshold, 0, 255, 128)),
    smooth: Math.round(clampNum(o.smooth, 0, 2, 0)),
    despeckleMm2: clampNum(o.despeckleMm2, 0, 25, 0),
    background: ['none', 'auto', 'alpha', 'color'].includes(o.background)
      ? o.background
      : 'none',
    bgColor:
      Array.isArray(o.bgColor) && o.bgColor.length === 3
        ? o.bgColor.map((v) => Math.round(clampNum(v, 0, 255, 0)))
        : null,
    bgTolerance: clampNum(o.bgTolerance, 0, 100, 12),
  };

  const { segments, stats, warnings } = digitizePhoto(width, height, raw, options);
  if (!segments.length) {
    res.writeHead(422, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: warnings.join(' ') || 'nothing to stitch' }));
    return;
  }

  const records = composeSegments(segments);
  const name = safeName(body.name);
  const notes = [
    `PHOTO ${name}`,
    `${stats.widthMm} x ${stats.heightMm} MM`,
    `${stats.stitches} STITCHES`,
    `${segments.length} COLORS`,
    `PITCH ${options.pitchMm} MM`,
    ...segments.map((s, i) => `${i + 1} ${s.color} ${s.records.filter((r) => r.command === 'stitch').length}`),
  ].join(' | ');
  const dst = buildDst('PHOTO', records, notes.slice(0, 387));
  const svg = segmentsToSvg(segments, { bg: '#b8bec6' });

  res.writeHead(200, { 'content-type': 'application/json' });
  res.end(
    JSON.stringify({
      dst: dst.toString('base64'),
      svg,
      notes,
      stats: { ...stats, bytes: dst.length },
      warnings,
    }),
  );
}

/** The studio HTTP app (exported so tests can bind it to an ephemeral port). */
export function createStudioServer() {
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (req.method === 'POST' && url.pathname === '/api/digitize') {
        await handleDigitize(req, res);
        return;
      }
      if (req.method === 'GET' || req.method === 'HEAD') {
        const rel = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
        const file = normalize(join(publicDir, rel));
        if (!file.startsWith(publicDir + sep) && file !== join(publicDir, 'index.html')) {
          res.writeHead(403).end('forbidden');
          return;
        }
        try {
          const data = await readFile(file);
          res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
          res.end(data);
        } catch {
          res.writeHead(404, { 'content-type': 'text/plain' }).end('not found');
        }
        return;
      }
      res.writeHead(405).end('method not allowed');
    } catch (err) {
      res.writeHead(err.message?.includes('payload too large') ? 413 : 400, {
        'content-type': 'application/json',
      });
      res.end(JSON.stringify({ error: err.message ?? String(err) }));
    }
  });
}

// Only listen when run directly (npm run studio), not when imported by tests.
const invokedDirectly =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invokedDirectly) {
  const port = Number(process.env.PORT ?? 4700);
  const server = createStudioServer();
  server.listen(port, () => {
    const url = `http://localhost:${port}`;
    console.log(`Embrodory Photo Studio → ${url}`);
    console.log('Press Ctrl+C to stop.');
    if (!process.env.EMBRODRY_NO_OPEN) {
      try {
        spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
      } catch {
        /* opening a browser is a convenience, not a requirement */
      }
    }
  });
  for (const sig of ['SIGINT', 'SIGTERM']) {
    process.on(sig, () => server.close(() => process.exit(0)));
  }
}