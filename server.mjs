import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');
const OUTPUTS_DIR = process.env.OUTPUTS_DIR || path.join(__dirname, 'outputs');
const ZIGZAG_DIR = process.env.ZIGZAG_DIR || path.resolve(__dirname, '..', 'app', 'ZigZag-0.1.28-x86_64-windows');
const ZIGZAG_CLI = process.env.ZIGZAG_CLI || (
  process.platform === 'win32'
    ? path.join(ZIGZAG_DIR, 'zigzag-cli.exe')
    : (fs.existsSync(path.join(ZIGZAG_DIR, 'zigzag')) ? path.join(ZIGZAG_DIR, 'zigzag') : path.join(ZIGZAG_DIR, 'zigzag-cli'))
);
const ZIGZAG_STUDIO = process.platform === 'win32' ? path.join(ZIGZAG_DIR, 'ZigZag.exe') : '';

fs.mkdirSync(OUTPUTS_DIR, { recursive: true });

const PORT = Number(process.env.PORT || 4000);
const HOST = process.env.HOST || '0.0.0.0';
const MAX_HISTORY = 50;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.zip': 'application/zip',
  '.dst': 'application/octet-stream',
  '.pes': 'application/octet-stream',
  '.jef': 'application/octet-stream',
  '.exp': 'application/octet-stream',
  '.vp3': 'application/octet-stream',
};

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function readBody(req, maxBytes = 60 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Upload too large (max 60 MB)'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function sanitizeBaseName(name) {
  const stem = path.basename(name || 'design', path.extname(name || ''));
  const clean = stem.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
  return clean || 'design';
}

async function runZigZag(args, cwd) {
  try {
    const { stdout, stderr } = await execFileAsync(ZIGZAG_CLI, args, {
      cwd,
      timeout: 120000,
      maxBuffer: 20 * 1024 * 1024,
      windowsHide: true,
    });
    return { ok: true, code: 0, stdout, stderr };
  } catch (err) {
    return {
      ok: false,
      code: typeof err.code === 'number' ? err.code : 1,
      stdout: err.stdout || '',
      stderr: err.stderr || err.message || 'Command failed',
    };
  }
}

// ------------------------------------------------ Capabilities Cache (Machines & Fabrics)
let capabilitiesCache = null;

function parseMachinesOutput(text) {
  const machines = [];
  const lines = text.split(/\r?\n/);
  let current = null;
  for (const raw of lines) {
    if (!raw.trim()) continue;
    if (!/^\s/.test(raw)) {
      const m = raw.match(/^([a-z0-9-]+)\s+(.+)$/i);
      if (m) {
        current = { id: m[1], name: m[2].trim(), hoops: [], format: 'dst', minStitch: null, details: '' };
        machines.push(current);
      }
    } else if (current) {
      const detail = raw.trim();
      current.details = current.details ? `${current.details} ${detail}` : detail;
      const hoopsMatch = detail.match(/hoops?\s+([^;]+)/i);
      if (hoopsMatch) {
        const found = hoopsMatch[1].match(/\d+x\d+/gi);
        if (found) current.hoops = found;
      }
      const fmtMatch = detail.match(/reads\s+\.([a-z0-9]+)/i);
      if (fmtMatch) current.format = fmtMatch[1].toLowerCase();
      const minMatch = detail.match(/min stitch\s+([\d.]+)\s*mm/i);
      if (minMatch) current.minStitch = Number(minMatch[1]);
    }
  }
  return machines;
}

function parseFabricsOutput(text) {
  const fabrics = [];
  const lines = text.split(/\r?\n/);
  let current = null;
  for (const raw of lines) {
    if (!raw.trim()) continue;
    if (!/^\s/.test(raw)) {
      const m = raw.match(/^([a-z0-9-]+)\s+(.+)$/i);
      if (m) {
        current = { id: m[1], name: m[2].trim(), description: '' };
        fabrics.push(current);
      }
    } else if (current) {
      current.description = current.description
        ? `${current.description} ${raw.trim()}`
        : raw.trim();
    }
  }
  return fabrics;
}

async function getCapabilities() {
  if (capabilitiesCache) return capabilitiesCache;
  if (!fs.existsSync(ZIGZAG_CLI)) {
    return { version: 'unknown', machines: [], fabrics: [] };
  }
  const [verRes, machRes, fabRes] = await Promise.all([
    runZigZag(['--version'], __dirname),
    runZigZag(['machines'], __dirname),
    runZigZag(['fabrics'], __dirname),
  ]);
  capabilitiesCache = {
    version: (verRes.stdout || '0.1.28').trim(),
    machines: parseMachinesOutput(machRes.stdout || ''),
    fabrics: parseFabricsOutput(fabRes.stdout || ''),
  };
  return capabilitiesCache;
}

// ------------------------------------------------ Parse `zigzag info` into structured stats
function parseInfoText(text, spm = 800) {
  const stats = {
    fabric: '',
    minStitchMm: null,
    widthMm: null,
    heightMm: null,
    stitches: 0,
    colorCount: 0,
    trims: 0,
    estMinutes: 0,
    colors: [],
  };
  if (!text) return stats;

  const fabMatch = text.match(/fabric:\s*([^,\n]+?)(?:,\s*min stitch\s*([\d.]+)\s*mm)?(?:\r?\n|$)/i);
  if (fabMatch) {
    stats.fabric = fabMatch[1].trim();
    if (fabMatch[2]) stats.minStitchMm = Number(fabMatch[2]);
  }
  const summaryMatch = text.match(/([\d.]+)\s*[×x]\s*([\d.]+)\s*mm,\s*(\d+)\s*stitches?,\s*(\d+)\s*colors?(?:,\s*(\d+)\s*trims?)?/i);
  if (summaryMatch) {
    stats.widthMm = Number(summaryMatch[1]);
    stats.heightMm = Number(summaryMatch[2]);
    stats.stitches = Number(summaryMatch[3]);
    stats.colorCount = Number(summaryMatch[4]);
    stats.trims = summaryMatch[5] ? Number(summaryMatch[5]) : 0;
  }

  const colorRegex = /color\s+(\d+):\s*(#[0-9a-fA-F]{6})\s*,\s*(\d+)\s*stitches?/gi;
  let cm;
  while ((cm = colorRegex.exec(text)) !== null) {
    stats.colors.push({
      index: Number(cm[1]),
      hex: cm[2].toLowerCase(),
      stitches: Number(cm[3]),
    });
  }

  const speed = Math.max(300, Math.min(1500, Number(spm) || 800));
  const stitchSecs = (stats.stitches / speed) * 60;
  const changeSecs = Math.max(0, stats.colorCount - 1) * 8;
  const trimSecs = stats.trims * 2.5;
  stats.estMinutes = Math.max(1, Math.round((stitchSecs + changeSecs + trimSecs) / 60));

  return stats;
}

function buildConvertArgs(inputPath, opts, limitsPath) {
  const args = ['convert', inputPath];

  if (opts.hoop && /^\d+(x\d+)?$/i.test(String(opts.hoop).trim())) {
    args.push('--hoop', String(opts.hoop).trim());
  }
  if (opts.fabric && /^[a-z0-9-]+$/i.test(String(opts.fabric))) {
    args.push('--fabric', String(opts.fabric));
  }
  if (opts.machine && /^[a-z0-9-]+$/i.test(String(opts.machine))) {
    args.push('--machine', String(opts.machine));
  }
  if (opts.hat) args.push('--hat');
  if (opts.overSewn) args.push('--over-sewn');
  if (opts.keepOverlaps) args.push('--keep-overlaps');
  if (limitsPath) args.push('--limits', limitsPath);

  if (opts.minStitch !== '' && opts.minStitch != null) {
    const ms = Number(opts.minStitch);
    if (!Number.isNaN(ms) && ms >= 0.1 && ms <= 1.0) {
      args.push('--min-stitch', String(ms));
    }
  }
  if (opts.lock && /^(none|(back|triangle):\d+(\.\d+)?:\d+)$/i.test(String(opts.lock).trim())) {
    args.push('--lock', String(opts.lock).trim());
  }

  const setTokens = [];

  // Fill style presets from ZigZag docs/stitches.md
  if (opts.fillStyle === 'natural') {
    setTokens.push('random=30');
  } else if (opts.fillStyle === 'fur') {
    setTokens.push('random=75', 'feather=1.5', 'featherside=both');
  } else if (opts.fillStyle === 'thread-painting') {
    setTokens.push('random=50', 'feather=2.5', 'featherside=end');
  } else if (opts.fillStyle === 'contour') {
    setTokens.push('contour');
  } else if (opts.fillStyle === 'meander') {
    setTokens.push('meander');
  }

  if (opts.pullComp !== '' && opts.pullComp != null) {
    const v = Number(opts.pullComp);
    if (!Number.isNaN(v) && v >= 0 && v <= 1.5) setTokens.push(`pc=${v}`);
  }
  if (opts.spacing !== '' && opts.spacing != null) {
    const v = Number(opts.spacing);
    if (!Number.isNaN(v) && v >= 0.2 && v <= 1.5) setTokens.push(`s=${v}`);
  }
  if (opts.maxStitch !== '' && opts.maxStitch != null) {
    const v = Number(opts.maxStitch);
    if (!Number.isNaN(v) && v >= 1 && v <= 12) setTokens.push(`l=${v}`);
  }
  if (opts.fillAngle !== '' && opts.fillAngle != null) {
    const v = Number(opts.fillAngle);
    if (!Number.isNaN(v) && v >= 0 && v <= 360) setTokens.push(`a=${v}`);
  }
  if (opts.stagger !== '' && opts.stagger != null) {
    const v = Math.round(Number(opts.stagger));
    if (!Number.isNaN(v) && v >= 1 && v <= 8) setTokens.push(`stagger=${v}`);
  }
  if (opts.randomness !== '' && opts.randomness != null) {
    const v = Math.round(Number(opts.randomness));
    if (!Number.isNaN(v) && v >= 0 && v <= 100) setTokens.push(`random=${v}`);
  }
  if (opts.feather !== '' && opts.feather != null) {
    const v = Number(opts.feather);
    if (!Number.isNaN(v) && v > 0 && v <= 5) setTokens.push(`feather=${v}`);
  }
  if (opts.satinSplit !== '' && opts.satinSplit != null) {
    const v = Number(opts.satinSplit);
    if (!Number.isNaN(v) && v >= 0 && v <= 15) setTokens.push(`split=${v}`);
  }
  if (opts.fillUnderlay && /^(walk\+rows|walk|rows|none)$/.test(opts.fillUnderlay)) {
    setTokens.push(`fu=${opts.fillUnderlay}`);
  }
  if (opts.satinUnderlay && /^(center\+contour\+zigzag|center\+contour|center|contour|zigzag|none)$/.test(opts.satinUnderlay)) {
    setTokens.push(`ul=${opts.satinUnderlay}`);
  }
  if (opts.underlay === false) {
    setTokens.push('u=0');
  }

  if (setTokens.length > 0) {
    args.push('--set', setTokens.join(' '));
  }

  return args;
}

function writeLimitsFile(jobDir, shopLimits) {
  if (!shopLimits || !shopLimits.enabled) return null;
  const clamp = (v, lo, hi, fallback) => {
    const n = Number(v);
    if (Number.isNaN(n)) return fallback;
    return Math.max(lo, Math.min(hi, n));
  };
  const doc = {
    format: 'stitch-limits',
    version: 1,
    name: String(shopLimits.name || 'Custom Shop Limits').slice(0, 80),
    units: 'mm',
    limits: {
      narrowest_satin: clamp(shopLimits.narrowestSatin, 0, 3, 1),
      widest_satin: clamp(shopLimits.widestSatin, 3, 15, 7),
      smallest_fill: clamp(shopLimits.smallestFill, 0, 10, 1.5),
      longest_jump: clamp(shopLimits.longestJump, 1, 50, 12.1),
      thickest_thread: clamp(shopLimits.thickestThread, 5, 60, 20),
      hoop_room: clamp(shopLimits.hoopRoom, 0, 20, 3),
    },
  };
  const p = path.join(jobDir, 'shop-limits.json');
  fs.writeFileSync(p, JSON.stringify(doc, null, 2));
  return p;
}

function listHistory() {
  if (!fs.existsSync(OUTPUTS_DIR)) return [];
  const dirs = fs.readdirSync(OUTPUTS_DIR, { withFileTypes: true }).filter((d) => d.isDirectory());
  const items = [];
  for (const d of dirs) {
    const metaPath = path.join(OUTPUTS_DIR, d.name, 'meta.json');
    if (fs.existsSync(metaPath)) {
      try {
        items.push(JSON.parse(fs.readFileSync(metaPath, 'utf8')));
      } catch {
        // ignore corrupted meta
      }
    }
  }
  items.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  return items;
}

function pruneOldHistory() {
  const all = listHistory();
  if (all.length <= MAX_HISTORY) return;
  for (const old of all.slice(MAX_HISTORY)) {
    const dir = path.join(OUTPUTS_DIR, old.jobId);
    if (fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    const pathname = decodeURIComponent(url.pathname);

    if (req.method === 'GET' && pathname === '/api/health') {
      const caps = await getCapabilities();
      return sendJson(res, 200, {
        ok: true,
        version: caps.version,
        cliExists: fs.existsSync(ZIGZAG_CLI),
        studioExists: Boolean(ZIGZAG_STUDIO) && fs.existsSync(ZIGZAG_STUDIO),
        machineCount: caps.machines.length,
        fabricCount: caps.fabrics.length,
      });
    }

    if (req.method === 'GET' && pathname === '/api/capabilities') {
      const caps = await getCapabilities();
      return sendJson(res, 200, caps);
    }

    if (req.method === 'GET' && pathname === '/api/history') {
      return sendJson(res, 200, { items: listHistory().slice(0, MAX_HISTORY) });
    }

    if (req.method === 'DELETE' && pathname.startsWith('/api/history/')) {
      const jobId = path.basename(pathname.slice('/api/history/'.length));
      if (!/^[a-zA-Z0-9_-]+$/.test(jobId)) return sendJson(res, 400, { error: 'Invalid job ID' });
      const target = path.join(OUTPUTS_DIR, jobId);
      if (fs.existsSync(target)) {
        fs.rmSync(target, { recursive: true, force: true });
      }
      return sendJson(res, 200, { ok: true });
    }

    if (req.method === 'POST' && pathname === '/api/open-studio') {
      const raw = await readBody(req, 1024 * 1024);
      const { jobId, file } = JSON.parse(raw.toString('utf8'));
      if (!/^[a-zA-Z0-9_-]+$/.test(jobId || '')) return sendJson(res, 400, { error: 'Invalid job ID' });
      const safeFile = path.basename(file || '');
      const fullPath = path.join(OUTPUTS_DIR, jobId, safeFile);
      if (!fs.existsSync(fullPath)) return sendJson(res, 404, { error: 'File not found' });
      if (!ZIGZAG_STUDIO || !fs.existsSync(ZIGZAG_STUDIO)) {
        return sendJson(res, 500, { error: 'ZigZag Studio desktop app is only available on local Windows' });
      }
      const child = spawn(ZIGZAG_STUDIO, [fullPath], { detached: true, stdio: 'ignore' });
      child.unref();
      return sendJson(res, 200, { ok: true, launched: fullPath });
    }

    if (req.method === 'POST' && pathname === '/api/convert') {
      if (!fs.existsSync(ZIGZAG_CLI)) {
        return sendJson(res, 500, { error: `ZigZag CLI not found at ${ZIGZAG_CLI}` });
      }
      const t0 = Date.now();
      const raw = await readBody(req);
      const payload = JSON.parse(raw.toString('utf8'));
      const { filename, dataUrl, options = {}, shopLimits = null } = payload;

      if (!dataUrl || typeof dataUrl !== 'string') {
        return sendJson(res, 400, { error: 'Missing file data' });
      }

      const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (!match) {
        return sendJson(res, 400, { error: 'Invalid base64 data URL' });
      }
      const fileBuf = Buffer.from(match[2], 'base64');
      const ext = (path.extname(filename || '.png') || '.png').toLowerCase();
      const allowedExt = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.tif', '.tiff', '.svg', '.pes', '.dst', '.exp', '.jef', '.vp3']);
      const safeExt = allowedExt.has(ext) ? ext : '.png';

      const baseName = sanitizeBaseName(filename);
      const jobId = `${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
      const jobDir = path.join(OUTPUTS_DIR, jobId);
      fs.mkdirSync(jobDir, { recursive: true });

      const inputFile = `input${safeExt}`;
      const inputPath = path.join(jobDir, inputFile);
      fs.writeFileSync(inputPath, fileBuf);

      const limitsPath = writeLimitsFile(jobDir, shopLimits);

      const dstFile = `${baseName}.dst`;
      const previewFile = 'preview.png';
      const worksheetFile = 'worksheet.html';
      const svgFile = `${baseName}.svg`;
      const allZipFile = `${baseName}_all_formats.zip`;
      const sizesZipFile = `${baseName}_multi_sizes_dst.zip`;

      const baseArgs = buildConvertArgs(inputPath, options, limitsPath);

      // 1. Primary conversion: DST + Preview PNG + Worksheet HTML + Traced SVG
      const primaryArgs = [
        ...baseArgs,
        '-o', path.join(jobDir, dstFile),
        '-o', path.join(jobDir, previewFile),
        '-o', path.join(jobDir, worksheetFile),
        '-o', path.join(jobDir, svgFile),
      ];
      const primaryRes = await runZigZag(primaryArgs, jobDir);
      if (!primaryRes.ok) {
        return sendJson(res, 500, {
          error: 'ZigZag conversion failed',
          details: (primaryRes.stderr || primaryRes.stdout || '').trim(),
        });
      }

      // 2. All-formats ZIP + Multi-size DST ZIP + Info + Quality Check in parallel
      const tasks = [];

      if (options.generateAllZip !== false) {
        tasks.push(runZigZag([...baseArgs, '--all', '-o', path.join(jobDir, allZipFile)], jobDir));
      } else {
        tasks.push(Promise.resolve({ ok: false }));
      }

      const multiSizes = String(options.multiSizes || '').trim();
      if (multiSizes && /^[\dx,]+$/i.test(multiSizes)) {
        tasks.push(runZigZag([...baseArgs, '--sizes', multiSizes, '--size-format', 'dst', '-o', path.join(jobDir, sizesZipFile)], jobDir));
      } else {
        tasks.push(Promise.resolve({ ok: false }));
      }

      tasks.push(runZigZag(['info', path.join(jobDir, dstFile)], jobDir));

      const checkArgs = ['check'];
      if (limitsPath) checkArgs.push('--limits', limitsPath);
      checkArgs.push(path.join(jobDir, dstFile));
      tasks.push(runZigZag(checkArgs, jobDir));

      const [allRes, sizeRes, infoRes, checkRes] = await Promise.all(tasks);

      const hasAllZip = allRes.ok && fs.existsSync(path.join(jobDir, allZipFile));
      const hasSizesZip = sizeRes.ok && fs.existsSync(path.join(jobDir, sizesZipFile));
      const infoText = (infoRes.stdout || infoRes.stderr || '').trim();
      const checkText = (checkRes.stdout || checkRes.stderr || '').trim();
      const stats = parseInfoText(infoText, options.spm || 800);

      const dstSizeBytes = fs.existsSync(path.join(jobDir, dstFile))
        ? fs.statSync(path.join(jobDir, dstFile)).size
        : 0;

      const durationSec = Number(((Date.now() - t0) / 1000).toFixed(2));

      const meta = {
        jobId,
        createdAt: Date.now(),
        durationSec,
        originalName: filename || inputFile,
        baseName,
        options,
        dstSizeBytes,
        stats,
        infoText,
        checkPassed: checkRes.ok,
        checkText,
        convertLog: (primaryRes.stdout || primaryRes.stderr || '').trim(),
        files: {
          input: `/outputs/${jobId}/${inputFile}`,
          dst: `/outputs/${jobId}/${dstFile}`,
          dstName: dstFile,
          preview: `/outputs/${jobId}/${previewFile}`,
          worksheet: `/outputs/${jobId}/${worksheetFile}`,
          svg: fs.existsSync(path.join(jobDir, svgFile)) ? `/outputs/${jobId}/${svgFile}` : null,
          svgName: svgFile,
          allZip: hasAllZip ? `/outputs/${jobId}/${allZipFile}` : null,
          allZipName: allZipFile,
          sizesZip: hasSizesZip ? `/outputs/${jobId}/${sizesZipFile}` : null,
          sizesZipName: sizesZipFile,
        },
      };

      fs.writeFileSync(path.join(jobDir, 'meta.json'), JSON.stringify(meta, null, 2));
      pruneOldHistory();
      return sendJson(res, 200, { ok: true, result: meta });
    }

    // Serve generated output files
    if (req.method === 'GET' && pathname.startsWith('/outputs/')) {
      const rel = pathname.slice('/outputs/'.length);
      const resolved = path.resolve(OUTPUTS_DIR, rel);
      if (!resolved.startsWith(OUTPUTS_DIR) || !fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
        res.writeHead(404);
        return res.end('Not found');
      }
      const ext = path.extname(resolved).toLowerCase();
      const headers = { 'Content-Type': MIME[ext] || 'application/octet-stream' };
      if (url.searchParams.get('download') === '1') {
        headers['Content-Disposition'] = `attachment; filename="${path.basename(resolved)}"`;
      }
      res.writeHead(200, headers);
      return fs.createReadStream(resolved).pipe(res);
    }

    // Serve static frontend files
    const targetRel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const filePath = path.resolve(PUBLIC_DIR, targetRel);
    if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404);
      return res.end('Not found');
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    console.error(err);
    sendJson(res, 500, { error: err.message || 'Internal server error' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`ZigZag Engine Studio running at http://${HOST}:${PORT}`);
  console.log(`Using ZigZag CLI: ${ZIGZAG_CLI}`);
});
