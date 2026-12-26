/**
 * dstWriter — Tajima (.dst) embroidery file writer, zero dependencies.
 *
 * Format (cross-checked against the published DST spec and real-file samples):
 *  - 512-byte ASCII header: `KEY:value` fields, each CR-terminated, values
 *    right-aligned in fixed widths; 0x1A terminator at offset 124, spaces to 512.
 *  - Stitch records: 3 bytes each. X/Y deltas are ternary bit weights
 *    (±1, ±3, ±9, ±27, ±81 per axis → max ±121 = ±12.1 mm per record).
 *  - The file ends with the end record `00 00 F3`.
 *
 * Units are 0.1 mm, Y grows UP (machine coordinates).
 */

/** Bit positions of the +weight / −weight flags per axis, by weight index. */
// weight index 0..4 = 1, 3, 9, 27, 81
const X_PLUS_BITS = [0x01, 0x01, 0x04, 0x04, 0x04]; // byte0, byte0, byte0, byte1, byte2
const X_MINUS_BITS = [0x02, 0x02, 0x08, 0x08, 0x08];
const Y_PLUS_BITS = [0x80, 0x80, 0x20, 0x20, 0x20];
const Y_MINUS_BITS = [0x40, 0x40, 0x10, 0x10, 0x10];
const WEIGHT_BYTES = [0, 1, 0, 1, 2]; // which byte holds weight 1,3,9,27,81

/** Maximum absolute axis delta per record (1+3+9+27+81). */
export const MAX_DELTA = 121;

export const CMD = Object.freeze({
  STITCH: 'stitch',
  JUMP: 'jump',
  COLOR_CHANGE: 'colorChange',
});

/**
 * Balanced-ternary digits of `value` over weights [1, 3, 9, 27, 81].
 * Returns an array of −1 | 0 | +1 per weight, or throws when the value does
 * not fit a single record (|value| > 121).
 */
export function ternaryDigits(value) {
  if (!Number.isInteger(value) || Math.abs(value) > MAX_DELTA) {
    throw new RangeError(`delta ${value} outside ±${MAX_DELTA} (split the move into jumps)`);
  }
  const digits = [];
  let m = value;
  for (let i = 0; i < 5; i += 1) {
    const r = ((m % 3) + 3) % 3;
    const digit = r === 1 ? 1 : r === 2 ? -1 : 0;
    digits.push(digit);
    m = (m - digit) / 3;
  }
  if (m !== 0) throw new RangeError(`delta ${value} does not decompose`);
  return digits;
}

/** Encode one 3-byte record for a relative move + command. */
export function encodeRecord(dx, dy, command = CMD.STITCH) {
  const bytes = [0, 0, 0b00000011]; // sync bits always set
  const xDigits = ternaryDigits(dx);
  const yDigits = ternaryDigits(dy);
  for (let i = 0; i < 5; i += 1) {
    const b = WEIGHT_BYTES[i];
    if (xDigits[i] === 1) bytes[b] |= X_PLUS_BITS[i];
    if (xDigits[i] === -1) bytes[b] |= X_MINUS_BITS[i];
    if (yDigits[i] === 1) bytes[b] |= Y_PLUS_BITS[i];
    if (yDigits[i] === -1) bytes[b] |= Y_MINUS_BITS[i];
  }
  if (command === CMD.JUMP) bytes[2] |= 0x80;
  if (command === CMD.COLOR_CHANGE) bytes[2] |= 0xc0;
  if (command !== CMD.STITCH && command !== CMD.JUMP && command !== CMD.COLOR_CHANGE) {
    throw new RangeError(`unknown command ${command}`);
  }
  return Buffer.from(bytes);
}

/** The end-of-design record every DST ends with. */
export function endRecord() {
  return Buffer.from([0x00, 0x00, 0xf3]);
}

/** One ASCII header field: `KEY:` + right-aligned value + CR. */
function field(key, valueText, width) {
  return `${key}:${valueText.padStart(width)}\r`;
}

/** Signed header field: sign character first, then space-padded magnitude. */
function signedField(key, value, width) {
  const sign = value < 0 ? '-' : '+';
  return `${key}:${sign}${Math.abs(value).toString().padStart(width - 1)}\r`;
}

/**
 * 512-byte header. `stats` carries the record count, colour-change count,
 * extents (0.1 mm, Y up) and the final position relative to the start.
 */
export function buildHeader(label, stats, notes = '') {
  const parts = [
    `LA:${label.slice(0, 16).padEnd(16)}\r`,
    field('ST', String(stats.recordCount), 7),
    field('CO', String(stats.colorChanges), 3),
    field('+X', String(stats.extentXPos), 5),
    field('-X', String(stats.extentXNeg), 5),
    field('+Y', String(stats.extentYPos), 5),
    field('-Y', String(stats.extentYNeg), 5),
    signedField('AX', stats.endX, 6),
    signedField('AY', stats.endY, 6),
    signedField('MX', 0, 6),
    signedField('MY', 0, 6),
    `PD:${'******'.padEnd(6)}\r`,
  ];
  const header = Buffer.from(parts.join(''), 'latin1');
  if (header.length !== 124) {
    throw new Error(`header fields occupy ${header.length} bytes, expected 124`);
  }
  const full = Buffer.alloc(512, 0x20);
  header.copy(full, 0);
  full[124] = 0x1a;
  // Bytes 125..511 are padding: machines ignore it, so it is free space for
  // a self-describing metadata comment (never use "KEY:" field patterns).
  if (notes) full.write(notes.slice(0, 512 - 125), 125, 'latin1');
  return full;
}

/**
 * Assemble a complete DST: header + records + end record.
 * `records` is an array of { dx, dy, command? }.
 */
export function buildDst(label, records, notes = '') {
  const chunks = [];
  let x = 0;
  let y = 0;
  let minX = 0;
  let maxX = 0;
  let minY = 0;
  let maxY = 0;
  let colorChanges = 0;
  for (const rec of records) {
    const command = rec.command ?? CMD.STITCH;
    if (command === CMD.COLOR_CHANGE) colorChanges += 1;
    chunks.push(encodeRecord(rec.dx, rec.dy, command));
    x += rec.dx;
    y += rec.dy;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  const recordCount = records.length + 1; // including the end record
  const stats = {
    recordCount,
    colorChanges,
    extentXPos: maxX,
    extentXNeg: -minX,
    extentYPos: maxY,
    extentYNeg: -minY,
    endX: x,
    endY: y,
  };
  return Buffer.concat([buildHeader(label, stats, notes), ...chunks, endRecord()]);
}