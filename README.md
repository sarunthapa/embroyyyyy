# embrodory

Zero-dependency Node tooling for **Tajima DST** embroidery files (`.dst`) —
the format nearly every commercial embroidery machine reads.

## What's here

| Path | Purpose |
| --- | --- |
| `src/dstWriter.js` | Header + ternary stitch-record encoder → complete DST buffers |
| `src/dstReader.js` | Inverse decoder (used by tests, handy for sanity checks) |
| `src/designs.js` | Parametric stitch programs (heart, ninja, Hattori character) |
| `src/rasterDigitizer.js` | Photo → stitches: tone, median-cut colours, speck removal, serpentine row fill |
| `src/svgPreview.js` | Renders stitch segments to an SVG preview |
| `server.js` | **Photo Studio** — local web server (`npm run studio`) |
| `public/` | Photo Studio UI (upload, size/quality options, live preview, download) |
| `public/mockup.html` + `mockup.js` | **3D Mockup Studio** — garments + decal-projected designs |
| `public/mockup/models/` | Six CC0 garment GLBs (hoodies, jackets) + credits |
| `public/vendor/three/` | Vendored three.js r188 (MIT), so the project stays dependency-free |
| `scripts/generate-sample.mjs` | Writes `samples/heart.dst` |
| `scripts/generate-uzumaki.mjs` | Writes `samples/uzumaki.dst` (Uzumaki spiral crest) |
| `scripts/generate-ninja.mjs` | Writes `samples/ninja.dst` (single-colour ninja character) |
| `scripts/generate-hattori.mjs` | Writes `samples/hattori.dst` (6-colour Hattori character, with a self-describing note embedded in the header padding) |
| `scripts/preview-sample.mjs` | Renders any `.dst` to an SVG stitch preview |
| `test/dst.test.mjs` | `node --test` suite: bit table, header offsets, round-trips |
| `test/digitizer.test.mjs` | Photo digitiser + studio server tests |
| `test/hattori.test.mjs` | Multi-colour Hattori design + sample-file tests |

## Photo Studio — photo in, `.dst` out

```sh
npm run studio   # opens http://localhost:4700
```

Drop in any image (PNG, JPG, GIF, WebP, BMP, SVG…). The browser decodes and
downsamples it, the local server turns it into stitches, and you get a live
preview plus a downloadable `.dst`. Everything stays on your PC — no uploads.

- **Style** — *Photo* quantises the image into 2–8 thread colours (median-cut,
  stitched largest-area-first so backgrounds go down before details); *Line
  art* thresholds to a single black thread.
- **Size** — target width in mm (height follows the aspect ratio). Presets
  40–130 mm; you get a warning beyond most home hoops.
- **Stitch quality** — Economy (1.0 mm rows), Standard (0.6 mm, recommended)
  or Detailed (0.4 mm). The stitch count updates live as you tweak.
- **Tone** — brightness/contrast, line-art threshold, smoothing and a
  speck-removal size so dust doesn't become thousands of tiny stitches.
- **Background** — keep everything, remove the detected corner colour, remove
  transparent pixels (PNG logos — auto-detected on load), or remove a picked
  colour with a tolerance slider. Click the thumbnail to sample a colour.

The generated `.dst` carries a self-describing header note (source name, size,
stitch count, thread order) like the hand-made samples do.

## 3D Mockup Studio — your design on a real garment

```sh
npm run studio   # then open http://localhost:4700/mockup.html
```

…or digitise a photo in Photo Studio and press **Mockup in 3D** — the stitch
design is handed over to the new tab.

Six bundled CC0 garments (black/white/zip hoodies, casual/denim/leather
jackets — see `public/mockup/models/CREDITS.md`) load into a three.js scene
and your design is projected onto the chest as a decal that follows the
fabric's folds and lighting:

- **Design** — the Photo Studio handoff, or upload any image. Tick *Run
  through the digitiser* to turn an upload into real stitches first.
- **Placement** — size/height sliders, *Flip side*, *Place from current
  view*. The print side is auto-detected per garment (the verified fronts are
  baked into the `GARMENTS` table; `?detect=1` re-measures them).
- **Garment colour** — a tint that multiplies the fabric texture.
- **Export** — a 2048 × 2048 PNG of the current view, with or without the
  studio backdrop.
- `?demo=1` loads a synthetic stitch design if you just want to see it work.

## Format notes (why this is machine-valid)

- **Header**: 512 bytes of ASCII `KEY:value` fields, each CR-terminated, values
  right-aligned in fixed widths (`LA` 16, `ST` 7, `CO` 3, extents 5, `AX/AY/MX/MY` 6,
  `PD` 6); `0x1A` terminator at offset 124; bytes 125–511 are ignored padding —
  we use it for a self-describing metadata note.
- **Records**: 3 bytes each. X/Y deltas are ternary bit weights — ±1, ±3, ±9, ±27,
  ±81 per axis — so one record moves at most ±121 units (±12.1 mm). Byte 2's top
  bits mark jump / colour-change; every file ends with `00 00 F3`.
- **Units**: 0.1 mm, Y grows **up** (machine coordinates).

## Use

```sh
npm run studio         # Photo Studio web UI
npm test               # node --test test/
npm run generate:hattori   # regenerate the sample designs
```

Load any `samples/*.dst` in your embroidery software (or an emulator) to sew
it; open the matching `.svg` in a browser for a quick stitch preview.