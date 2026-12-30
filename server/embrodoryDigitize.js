/**
 * server/embrodoryDigitize — the Embrodory Photo Studio's digitiser route,
 * shared by the local zero-dependency server (server.js) and the production
 * server (server.mjs) so POST /api/digitize behaves identically in both.
 *
 * Takes a downsampled RGBA image + options and returns a machine-ready DST
 * (base64), an SVG preview and stitch stats.
 */

import { buildDst } from '../src/dstWriter.js';
import { composeSegments } from '../src/designs.js';
import { digitizePhoto } from '../src/rasterDigitizer.js';
import { segmentsToSvg } from '../src/svgPreview.js';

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

export async function handleDigitize(req, res) {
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