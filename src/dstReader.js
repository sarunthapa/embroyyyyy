/**
 * dstReader — minimal Tajima (.dst) decoder, used by the tests to round-trip
 * what dstWriter produces (and useful as a sanity tool for other files).
 *
 * Inverse of dstWriter: same bit-weight table, same header field widths.
 */

const WEIGHT_BYTES = [0, 1, 0, 1, 2];
const X_PLUS = [0x01, 0x01, 0x04, 0x04, 0x04];
const X_MINUS = [0x02, 0x02, 0x08, 0x08, 0x08];
const Y_PLUS = [0x80, 0x80, 0x20, 0x20, 0x20];
const Y_MINUS = [0x40, 0x40, 0x10, 0x10, 0x10];

/** Decode one 3-byte record into { dx, dy, command }. */
export function decodeRecord(bytes) {
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < 5; i += 1) {
    const b = WEIGHT_BYTES[i];
    if (bytes[b] & X_PLUS[i]) dx += [1, 3, 9, 27, 81][i];
    if (bytes[b] & X_MINUS[i]) dx -= [1, 3, 9, 27, 81][i];
    if (bytes[b] & Y_PLUS[i]) dy += [1, 3, 9, 27, 81][i];
    if (bytes[b] & Y_MINUS[i]) dy -= [1, 3, 9, 27, 81][i];
  }
  const cmdBits = bytes[2] & 0xc3;
  let command = 'stitch';
  if (cmdBits === 0x83) command = 'jump';
  else if (cmdBits === 0xc3) command = 'colorChange';
  else if (cmdBits === 0x43) command = 'sequin';
  return { dx, dy, command };
}

/** True for the end-of-design record (byte2 & 0xF3 === 0xF3). */
export function isEndRecord(bytes) {
  return (bytes[2] & 0xf3) === 0xf3;
}

/**
 * Embedded metadata comment: bytes 125..511 are header padding that machines
 * ignore; our writer stores a self-describing note there. Only treat it as
 * text when every byte is printable ASCII (foreign files may leave garbage).
 */
function readNotes(buffer) {
  const pad = buffer.subarray(125, 512);
  for (const b of pad) {
    if (b !== 0x20 && (b < 0x21 || b > 0x7e)) return '';
  }
  return pad.toString('latin1').trim();
}

/** Parse a DST buffer: { label, notes, stats, records, positions }. */
export function parseDst(buffer) {
  if (buffer.length < 512 + 3) throw new Error('file too short for a DST');
  const header = buffer.subarray(0, 512).toString('latin1');
  const label = header.slice(3, 19).trimEnd();
  const notes = readNotes(buffer);
  const fields = header.slice(0, 124); // bytes 125+ are free padding, not fields
  const fieldText = (key) => {
    const start = fields.indexOf(`${key}:`);
    if (start < 0) return null;
    const cr = fields.indexOf('\r', start);
    // Values are sign-then-padded-magnitude ('+    1'); strip interior spaces
    // before Number() — it rejects whitespace between sign and digits.
    return fields.slice(start + key.length + 1, cr).replace(/\s/g, '');
  };

  const records = [];
  const positions = [];
  let x = 0;
  let y = 0;
  let endSeen = false;
  for (let off = 512; off + 3 <= buffer.length && !endSeen; off += 3) {
    const bytes = buffer.subarray(off, off + 3);
    if (isEndRecord(bytes)) {
      endSeen = true;
      break;
    }
    const rec = decodeRecord(bytes);
    records.push(rec);
    x += rec.dx;
    y += rec.dy;
    positions.push({ x, y, command: rec.command });
  }
  return {
    label,
    notes,
    stats: {
      recordCount: Number(fieldText('ST')),
      colorChanges: Number(fieldText('CO')),
      extentXPos: Number(fieldText('+X')),
      extentXNeg: Number(fieldText('-X')),
      extentYPos: Number(fieldText('+Y')),
      extentYNeg: Number(fieldText('-Y')),
      endX: Number(fieldText('AX')),
      endY: Number(fieldText('AY')),
    },
    records,
    positions,
    endSeen,
  };
}