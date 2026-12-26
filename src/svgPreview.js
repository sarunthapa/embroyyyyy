/**
 * svgPreview — render multi-colour stitch segments as an SVG preview.
 *
 * Each segment carries a thread colour; its stitch records are walked into
 * absolute subpaths and stroked with the thread colour. Travel jumps are
 * skipped (they are not part of the visible design). DST Y grows up, so the
 * SVG Y axis is flipped.
 */

/**
 * segments: [{ name, color, records: [{dx, dy, command?}] }, ...]
 * Returns an SVG document string.
 */
export function segmentsToSvg(segments, { bg = '#b8bec6', sw = 1.8 } = {}) {
  const runs = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  // One machine cursor across all segments: colour-change records are
  // zero-delta, so each segment's first jump chains off the previous end.
  let x = 0;
  let y = 0;
  for (const seg of segments) {
    let run = null;
    for (const r of seg.records) {
      // Position before this record: for the first stitch of a row run this
      // is the jump target (the row's left edge), which the stitch
      // endpoints alone would not include.
      const px = x;
      const py = y;
      x += r.dx;
      y += r.dy;
      if (r.command === 'stitch') {
        if (!run) run = { color: seg.color, pts: [[px, py]] };
        run.pts.push([x, y]);
      } else if (run) {
        runs.push(run);
        run = null;
      }
    }
    if (run) runs.push(run);
  }
  for (const run of runs) {
    for (const [x, y] of run.pts) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  }
  const pad = 20; // 0.1 mm margin
  const w = maxX - minX + pad * 2;
  const h = maxY - minY + pad * 2;
  const sx = (x) => x - minX + pad;
  const sy = (y) => maxY - y + pad;

  const paths = runs
    .map(
      (run) =>
        `  <path d="M ${run.pts.map(([x, y]) => `${sx(x).toFixed(1)} ${sy(y).toFixed(1)}`).join(' L ')}" ` +
        `fill="none" stroke="${run.color}" stroke-width="${sw}" stroke-linecap="round"/>`,
    )
    .join('\n');

  const legend = segments
    .map((s, i) => `${i + 1}.${s.name}`)
    .join(' ');
  const sizeText = `${((maxX - minX) / 10).toFixed(1)} × ${((maxY - minY) / 10).toFixed(1)} mm`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w.toFixed(0)} ${h.toFixed(0)}" width="${(w * 2).toFixed(0)}" height="${(h * 2).toFixed(0)}">
  <rect width="100%" height="100%" fill="${bg}"/>
${paths}
  <text x="8" y="16" font-family="monospace" font-size="11" fill="#222">threads: ${legend} · ${sizeText}</text>
</svg>
`;
}