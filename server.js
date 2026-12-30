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

import { handleDigitize } from './server/embrodoryDigitize.js';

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