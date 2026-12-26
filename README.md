# embrodory

Zero-dependency Node tooling for **Tajima DST** embroidery files (`.dst`) —
the format nearly every commercial embroidery machine reads.

## What's here

| Path | Purpose |
| --- | --- |
| `src/dstWriter.js` | Header + ternary stitch-record encoder → complete DST buffers |
| `src/dstReader.js` | Inverse decoder (used by tests, handy for sanity checks) |
| `src/designs.js` | Parametric stitch programs (heart outline, square block) |
| `scripts/generate-sample.mjs` | Writes `samples/heart.dst` |
| `scripts/generate-uzumaki.mjs` | Writes `samples/uzumaki.dst` (Uzumaki spiral crest) |
| `scripts/generate-ninja.mjs` | Writes `samples/ninja.dst` (single-colour ninja character) |
| `scripts/generate-hattori.mjs` | Writes `samples/hattori.dst` (6-colour Hattori character, with a self-describing note embedded in the header padding) |
| `scripts/preview-sample.mjs` | Renders any `.dst` to an SVG stitch preview |
| `test/dst.test.mjs` | `node --test` suite: bit table, header offsets, round-trips |

## Format notes (why this is machine-valid)

- **Header**: 512 bytes of ASCII `KEY:value` fields, each CR-terminated, values
  right-aligned in fixed widths (`LA` 16, `ST` 7, `CO` 3, extents 5, `AX/AY/MX/MY` 6,
  `PD` 6); `0x1A` terminator at offset 124; spaces pad to 512.
- **Records**: 3 bytes each. X/Y deltas are ternary bit weights — ±1, ±3, ±9, ±27,
  ±81 per axis — so one record moves at most ±121 units (±12.1 mm). Byte 2's top
  bits mark jump / colour-change; every file ends with `00 00 F3`.
- **Units**: 0.1 mm, Y grows **up** (machine coordinates).

## Use

```sh
npm run generate   # writes samples/heart.dst
npm test           # node --test test/
```

Load `samples/heart.dst` in any embroidery software (or an emulator) to preview
the stitches; it is a single-colour run-stitch outline.