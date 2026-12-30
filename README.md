# Photo & PNG → DST Embroidery Studio

All-in-One Photo, PNG, SVG, and Embroidery file converter powered by [ZigZag](https://github.com/simpsoka/zigzag).

## Features
- Upload PNG, JPG, WebP, GIF, BMP, TIFF, SVG, PES, DST, EXP, JEF, VP3 (batch supported)
- Built-in image pre-processing: auto background removal, thread color simplification, contrast
- Commercial `.dst` digitizing with machine profiles, hoop sizes, 8 fabric presets, cap/hat order, pull compensation, spacing, underlay, lock stitches, and multi-size packs
- Live stitch preview PNG, stitch diagnostics, production HTML worksheet, traced `.svg`, and all-formats ZIP

## Deploy (Docker / Render / Railway / Fly.io)
This repo includes a `Dockerfile` and `render.yaml`. Connect this repo on Render.com (Docker runtime) to deploy 24/7.

---

# Embrodory — zero-dependency DST tooling + 3D Mockup Studio

The repository also carries the **embrodory** project: a dependency-free Node
toolchain for Tajima DST files and two web apps served from `public/`.

## Embrodory Photo Studio & Mockup Studio (`server.js`)

```sh
npm run studio   # http://localhost:4700 — Photo Studio, plus /mockup.html
```

- **Photo Studio** (`/embrodory.html`) — upload a photo and get a machine-ready
  `.dst` (base64), an SVG stitch preview and stats via `POST /api/digitize`
  (`src/rasterDigitizer.js` — background removal, colour quantisation, satin/tatami fills).
- **3D Mockup Studio** (`/mockup.html`) — six bundled CC0 garments (hoodies and
  jackets, `public/mockup/models/`, see `CREDITS.md`) in a vendored three.js
  r188 scene (`public/vendor/three/`, MIT). A digitised design (or any uploaded
  image) is projected onto the chest as a decal that follows the fabric folds.
  Placement sliders, garment tint, 2048² PNG export; `?demo=1` loads a demo
  design, `?detect=1` re-measures each garment's print side. The Photo Studio
  hands its stitch design over via the **Mockup in 3D** button.

The same `/api/digitize` route is mounted by the production `server.mjs`
(shared handler in `server/embrodoryDigitize.js`), so the Mockup Studio's
stitch mode works on Render too.

## Tests

```sh
npm test   # DST encoder/decoder round-trips, digitiser, mockup assets + routes
```