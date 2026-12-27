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
  '.avif': 'image/avif',
  '.svg': 'image/svg+xml',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream',
  '.hdr': 'application/octet-stream',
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

function build3DMockupPrompt({ garment, placement, color, style, customNote, stats }) {
  const colorList = (stats?.colors || []).slice(0, 8).map((c) => c.hex).join(', ');
  const sizeNote = stats?.widthMm ? `${stats.widthMm}x${stats.heightMm} mm` : 'proportional embroidery size';
  const styleDesc = {
    studio3d: 'ultra-clean 3D commercial e-commerce product render on a sleek dark gradient studio cyclorama, sculpted volumetric garment folds, soft key light and subtle rim lighting, 8k photorealistic',
    macro: 'extreme macro product photography close-up showing realistic 3D raised satin and tatami embroidery thread stitches, glossy rayon thread sheen, individual thread fibers and needle texture on real fabric weave, shallow depth of field',
    angled3d: 'dramatic 3/4 angled 3D floating studio showcase render, high-contrast luxury streetwear product photography, crisp volumetric lighting and realistic shadows',
    editorial: 'high-fashion streetwear lookbook studio photo of a model wearing the garment, natural studio lighting, sharp focus on the embroidered artwork',
  }[style] || 'ultra-clean 3D commercial product photography render, realistic studio lighting';

  return [
    `Place the exact embroidery design from the reference image onto a ${color} ${garment}, positioned cleanly at the ${placement} (${sizeNote}).`,
    `Render the artwork as authentic physical 3D machine embroidery stitched directly into the fabric — with raised thread relief, visible satin/tatami stitch direction, subtle fabric puckering around the needle edges, and realistic thread sheen.`,
    `Keep every shape, letter, proportion, and thread color of the reference embroidery design completely faithful and unchanged${colorList ? ` (thread palette: ${colorList})` : ''}.`,
    `Style: ${styleDesc}.`,
    customNote ? `Additional direction: ${customNote}.` : '',
  ].filter(Boolean).join(' ');
}

async function callQwenImageEdit({ apiKey, endpoint, model, imageDataUrl, prompt }) {
  const url = endpoint || 'https://dashscope-intl.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation';
  const body = {
    model: model || 'qwen-image-edit-plus',
    input: {
      messages: [
        {
          role: 'user',
          content: [
            { image: imageDataUrl },
            { text: prompt },
          ],
        },
      ],
    },
    parameters: {
      n: 1,
      size: '1024*1024',
      prompt_extend: true,
      watermark: false,
      negative_prompt: 'flat sticker, printed decal, blurry embroidery, distorted logo, warped text, low resolution, watermark, extra logos',
    },
  };

  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data.message || data.error?.message || `Qwen API HTTP ${resp.status}: ${JSON.stringify(data).slice(0, 300)}`);
  }

  // Extract generated image URL or base64 from DashScope response
  const choices = data?.output?.choices || [];
  for (const ch of choices) {
    const content = ch?.message?.content || [];
    for (const part of content) {
      if (part.image) return part.image;
    }
  }
  if (data?.output?.results?.[0]?.url) return data.output.results[0].url;
  throw new Error(`No image returned by Qwen API: ${JSON.stringify(data).slice(0, 300)}`);
}

async function callOpenAICompatibleImage({ apiKey, endpoint, model, imageDataUrl, prompt }) {
  const url = endpoint || 'https://openrouter.ai/api/v1/chat/completions';
  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: model || 'qwen/qwen-image-edit',
      modalities: ['image', 'text'],
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            { type: 'image_url', image_url: { url: imageDataUrl } },
          ],
        },
      ],
    }),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data.error?.message || data.message || `API HTTP ${resp.status}`);
  }
  const msg = data?.choices?.[0]?.message;
  const imgUrl = msg?.images?.[0]?.image_url?.url || msg?.images?.[0]?.url;
  if (imgUrl) return imgUrl;
  if (Array.isArray(msg?.content)) {
    for (const part of msg.content) {
      if (part?.image_url?.url) return part.image_url.url;
    }
  }
  throw new Error(`No image returned by endpoint: ${JSON.stringify(data).slice(0, 300)}`);
}

async function callAiEmbroideryDirector({ apiKey, baseUrl, model, imageDataUrl, garment, placement, stats }) {
  const endpoint = `${(baseUrl || 'https://ai-gw.f1arl.com/v1').replace(/\/+$/, '')}/chat/completions`;
  const paletteStr = (stats?.colors || []).slice(0, 12).map((c) => `${c.hex} (${c.stitches} st)`).join(', ');
  const systemPrompt = [
    'You are a Master Commercial Embroidery Digitizer & 3D Creative Director trained on ZigZag embroidery engineering and open-higgsfield-skills studio photography.',
    'Analyze the provided stitched embroidery preview image and stitch metrics, then respond with ONLY valid raw JSON (no markdown fences, no commentary outside JSON) matching this exact schema:',
    '{',
    '  "score": 0-100,',
    '  "headline": "short 6-10 word studio verdict",',
    '  "critique": ["concise actionable embroidery tip 1", "tip 2", "tip 3"],',
    '  "recommendedSettings": {',
    '    "fabric": "standard|light-woven|thin-cap|structured-cap|knit|performance-knit|pile|leather",',
    '    "hoop": "e.g. 100x100 or 120x60 or 260x260",',
    '    "hat": true or false,',
    '    "overSewn": true or false,',
    '    "fillStyle": "tatami|natural|fur|thread-painting",',
    '    "pullComp": "0.20",',
    '    "spacing": "0.40"',
    '  },',
    '  "bestColorways": [',
    '    { "name": "Colorway Name", "hex": "#16181f", "accentHex": "#262b38", "reason": "why threads pop on this fabric" },',
    '    { "name": "Colorway 2", "hex": "#...", "accentHex": "#...", "reason": "..." },',
    '    { "name": "Colorway 3", "hex": "#...", "accentHex": "#...", "reason": "..." }',
    '  ],',
    '  "higgsfieldPrompt": "a studio-grade open-higgsfield-skills 3D product photography prompt preserving every thread color and shape"',
    '}',
  ].join('\n');

  const userText = [
    `Target Garment: ${garment} (${placement})`,
    `Measured Size: ${stats?.widthMm || '?'} x ${stats?.heightMm || '?'} mm`,
    `Total Stitches: ${stats?.stitches || '?'} | Colors: ${stats?.colorCount || '?'} | Trims: ${stats?.trims ?? '?'}`,
    `Current Fabric: ${stats?.fabric || 'standard'}`,
    paletteStr ? `Thread Palette: ${paletteStr}` : '',
    'Inspect the embroidery preview carefully and return ONLY the JSON object.',
  ].filter(Boolean).join('\n');

  const content = imageDataUrl
    ? [{ type: 'text', text: userText }, { type: 'image_url', image_url: { url: imageDataUrl } }]
    : userText;

  const resp = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: model || 'qwen3.8-27B',
      max_tokens: 1800,
      temperature: 0.3,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content },
      ],
    }),
  });

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data.error?.message || data.message || `LLM Gateway HTTP ${resp.status}`);
  }
  const msg = data?.choices?.[0]?.message || {};
  const rawText = (msg.content || '').trim();
  const jsonMatch = rawText.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error(`LLM did not return valid JSON. Raw: ${rawText.slice(0, 240)}`);
  }
  return JSON.parse(jsonMatch[0]);
}

async function saveGeneratedImage(imageRef, destPath) {
  if (imageRef.startsWith('data:')) {
    const m = imageRef.match(/^data:[^;]+;base64,(.+)$/);
    if (!m) throw new Error('Invalid base64 image from API');
    fs.writeFileSync(destPath, Buffer.from(m[1], 'base64'));
    return;
  }
  const r = await fetch(imageRef);
  if (!r.ok) throw new Error(`Failed to download generated mockup (${r.status})`);
  const buf = Buffer.from(await r.arrayBuffer());
  fs.writeFileSync(destPath, buf);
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
        qwenConfigured: Boolean(process.env.QWEN_API_KEY || process.env.DASHSCOPE_API_KEY),
        llmConfigured: Boolean(process.env.LLM_API_KEY || process.env.QWEN_API_KEY),
        defaultLlmBaseUrl: process.env.LLM_BASE_URL || 'https://ai-gw.f1arl.com/v1',
        defaultLlmModel: process.env.LLM_MODEL || 'qwen3.8-27B',
      });
    }

    if (req.method === 'POST' && pathname === '/api/ai-director') {
      const raw = await readBody(req, 20 * 1024 * 1024);
      const payload = JSON.parse(raw.toString('utf8'));
      const {
        jobId,
        garment = 'Heavyweight Hoodie',
        placement = 'Left Chest',
        apiKey: clientKey = '',
        baseUrl: clientBaseUrl = '',
        model: clientModel = '',
      } = payload;

      if (!/^[a-zA-Z0-9_-]+$/.test(jobId || '')) {
        return sendJson(res, 400, { error: 'Convert an embroidery design first before running AI Director.' });
      }
      const apiKey = (clientKey || process.env.LLM_API_KEY || process.env.QWEN_API_KEY || '').trim();
      if (!apiKey) {
        return sendJson(res, 400, { error: 'Missing LLM API key. Enter your Qwen API key (or set LLM_API_KEY on Render).' });
      }

      const jobDir = path.join(OUTPUTS_DIR, jobId);
      const previewPath = path.join(jobDir, 'preview.png');
      const metaPath = path.join(jobDir, 'meta.json');
      let meta = {};
      try { meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')); } catch {}

      let imageDataUrl = null;
      if (fs.existsSync(previewPath)) {
        imageDataUrl = `data:image/png;base64,${fs.readFileSync(previewPath).toString('base64')}`;
      }

      const t0 = Date.now();
      const baseUrl = (clientBaseUrl || process.env.LLM_BASE_URL || 'https://ai-gw.f1arl.com/v1').trim();
      const model = (clientModel || process.env.LLM_MODEL || 'qwen3.8-27B').trim();
      const report = await callAiEmbroideryDirector({
        apiKey,
        baseUrl,
        model,
        imageDataUrl,
        garment,
        placement,
        stats: meta.stats,
      });

      return sendJson(res, 200, {
        ok: true,
        model,
        durationSec: Number(((Date.now() - t0) / 1000).toFixed(2)),
        report,
      });
    }

    if (req.method === 'POST' && pathname === '/api/mockup-3d') {
      const raw = await readBody(req, 30 * 1024 * 1024);
      const payload = JSON.parse(raw.toString('utf8'));
      const {
        jobId,
        garment = 'Heavyweight Hoodie',
        placement = 'Left Chest',
        color = 'Jet Black',
        style = 'studio3d',
        customNote = '',
        provider = 'dashscope-intl',
        apiKey: clientKey = '',
        endpoint: clientEndpoint = '',
        model: clientModel = '',
      } = payload;

      if (!/^[a-zA-Z0-9_-]+$/.test(jobId || '')) {
        return sendJson(res, 400, { error: 'Convert an embroidery design first before generating a 3D mockup.' });
      }
      const jobDir = path.join(OUTPUTS_DIR, jobId);
      const previewPath = path.join(jobDir, 'preview.png');
      const metaPath = path.join(jobDir, 'meta.json');
      if (!fs.existsSync(previewPath)) {
        return sendJson(res, 404, { error: 'Stitch preview not found for this job.' });
      }

      const apiKey = (clientKey || process.env.QWEN_API_KEY || process.env.DASHSCOPE_API_KEY || '').trim();
      if (!apiKey) {
        return sendJson(res, 400, {
          error: 'Missing Qwen API Key. Paste your Qwen / DashScope API key in the AI 3D Engine box (or set QWEN_API_KEY on Render).',
        });
      }

      let meta = {};
      try { meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')); } catch {}

      const prompt = build3DMockupPrompt({
        garment,
        placement,
        color,
        style,
        customNote,
        stats: meta.stats,
      });

      const b64 = fs.readFileSync(previewPath).toString('base64');
      const imageDataUrl = `data:image/png;base64,${b64}`;

      let endpoint = clientEndpoint.trim() || process.env.QWEN_ENDPOINT || '';
      if (!endpoint) {
        if (provider === 'dashscope-cn') {
          endpoint = 'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation';
        } else if (provider === 'openrouter') {
          endpoint = 'https://openrouter.ai/api/v1/chat/completions';
        } else {
          endpoint = 'https://dashscope-intl.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation';
        }
      }
      const model = (clientModel || process.env.QWEN_MODEL || (provider === 'openrouter' ? 'qwen/qwen-image-edit' : 'qwen-image-edit-plus')).trim();

      const t0 = Date.now();
      const imageRef = provider === 'openrouter' || provider === 'openai-compat'
        ? await callOpenAICompatibleImage({ apiKey, endpoint, model, imageDataUrl, prompt })
        : await callQwenImageEdit({ apiKey, endpoint, model, imageDataUrl, prompt });

      const mockupsDir = path.join(jobDir, 'mockups');
      fs.mkdirSync(mockupsDir, { recursive: true });
      const slug = sanitizeBaseName(`${garment}_${placement}_${color}`);
      const outName = `3d_${slug}_${Date.now()}.png`;
      const outPath = path.join(mockupsDir, outName);
      await saveGeneratedImage(imageRef, outPath);

      const durationSec = Number(((Date.now() - t0) / 1000).toFixed(2));
      return sendJson(res, 200, {
        ok: true,
        mockup: {
          url: `/outputs/${jobId}/mockups/${outName}`,
          filename: outName,
          garment,
          placement,
          color,
          style,
          model,
          durationSec,
          prompt,
        },
      });
    }

    if (req.method === 'GET' && pathname === '/api/capabilities') {
      const caps = await getCapabilities();
      return sendJson(res, 200, caps);
    }

    if (req.method === 'GET' && pathname === '/api/assets-manifest') {
      const checkAsset = (relUrl) => {
        if (!relUrl) return false;
        if (/^https?:\/\//i.test(relUrl)) return true;
        const clean = relUrl.replace(/^\/+/, '');
        const full = path.resolve(PUBLIC_DIR, clean);
        return full.startsWith(PUBLIC_DIR) && fs.existsSync(full);
      };

      const garmentsCatPath = path.join(PUBLIC_DIR, 'assets', 'garments', 'catalog.json');
      const merchCatPath = path.join(PUBLIC_DIR, 'assets', 'merch', 'catalog.json');

      const garments = fs.existsSync(garmentsCatPath)
        ? JSON.parse(fs.readFileSync(garmentsCatPath, 'utf8')).map((g) => ({
            ...g,
            available: checkAsset(g.glbUrl),
            thumbnailAvailable: checkAsset(g.thumbnail),
          }))
        : [];

      const merch = fs.existsSync(merchCatPath)
        ? JSON.parse(fs.readFileSync(merchCatPath, 'utf8')).map((m) => ({
            ...m,
            available: checkAsset(m.image),
            backAvailable: checkAsset(m.backImage),
          }))
        : [];

      return sendJson(res, 200, {
        ok: true,
        garments: {
          total: garments.length,
          availableCount: garments.filter((g) => g.available).length,
          missingCount: garments.filter((g) => !g.available).length,
          items: garments,
        },
        merch: {
          total: merch.length,
          availableCount: merch.filter((m) => m.available).length,
          missingCount: merch.filter((m) => !m.available).length,
          items: merch,
        },
      });
    }

    // Strict allowlisted remote asset proxy (only URLs declared in catalog.json) for CORS-safe Canvas export
    if (req.method === 'GET' && pathname === '/api/proxy-asset') {
      const targetUrl = url.searchParams.get('url') || '';
      if (!/^https:\/\//i.test(targetUrl)) {
        res.writeHead(400);
        return res.end('Invalid URL');
      }
      const merchCatPath = path.join(PUBLIC_DIR, 'assets', 'merch', 'catalog.json');
      const garmentsCatPath = path.join(PUBLIC_DIR, 'assets', 'garments', 'catalog.json');
      const allowed = new Set();
      for (const p of [merchCatPath, garmentsCatPath]) {
        if (fs.existsSync(p)) {
          for (const row of JSON.parse(fs.readFileSync(p, 'utf8'))) {
            if (row.image) allowed.add(row.image);
            if (row.backImage) allowed.add(row.backImage);
            if (row.thumbnail) allowed.add(row.thumbnail);
            if (row.glbUrl) allowed.add(row.glbUrl);
          }
        }
      }
      if (!allowed.has(targetUrl)) {
        res.writeHead(403);
        return res.end('Asset URL not in catalog allowlist');
      }
      const upstream = await fetch(targetUrl, {
        headers: { 'User-Agent': 'AntigravityStudio/1.0' },
        signal: AbortSignal.timeout(15000),
      });
      if (!upstream.ok) {
        res.writeHead(upstream.status);
        return res.end('Upstream asset error');
      }
      const ct = upstream.headers.get('content-type') || 'application/octet-stream';
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.writeHead(200, {
        'Content-Type': ct,
        'Cache-Control': 'public, max-age=86400',
        'Access-Control-Allow-Origin': '*',
      });
      return res.end(buf);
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

    // Serve static frontend files (LittleLine main site on / and /littleline; ZigZag Studio on /studio)
    let targetRel;
    if (pathname === '/' || pathname === '/littleline' || pathname === '/littleline/') {
      targetRel = 'littleline.html';
    } else if (pathname === '/studio' || pathname === '/studio/' || pathname === '/studio.html') {
      targetRel = 'index.html';
    } else {
      targetRel = pathname.replace(/^\/+/, '');
    }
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
