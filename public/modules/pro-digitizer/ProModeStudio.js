// ProModeStudio — Dual-Mode Conversion Engine: Standard Quick Mode vs Pro Commercial Digitizer (120+ Real Technical Controls)
// Every single control executes in:
//   1. Client-side Pre-Digitizing Canvas Pixel Pipeline (applyProPixelPipeline)
//   2. Native ZigZag CLI Engine (--set, --fabric, --machine, --hoop, --lock, --min-stitch, --limits, --objects, --sizes)
//   3. Server-side Binary DST Stitch Geometry, Basting Box, Knockdown Mesh, Step-and-Repeat Matrix & Trim Engine
//   4. Commercial Thread Brand Matcher (6 industrial brands) & Shop Production Spec / Costing Engine

export const PRO_CATEGORIES = [
  {
    id: 'artwork',
    icon: '🎨',
    title: '1. Artwork & Pre-Digitizing Conditioning',
    desc: 'Pixel-level preparation before vector tracing & stitch planning',
    controls: [
      { key: 'proAutoRemoveBg', label: 'Remove Solid Outer Background', type: 'checkbox', default: true, tip: 'Flood-fill outer background pixels before tracing' },
      { key: 'bgContiguous', label: 'Exterior Flood-Fill Only (Keep Inner)', type: 'checkbox', default: true, tip: 'ON = protect interior white eyes/fills; OFF = knock out matching color globally' },
      { key: 'bgTolerance', label: 'Background RGB Tolerance', type: 'range', min: 5, max: 90, step: 1, default: 28 },
      { key: 'bgDefringePx', label: 'Edge Halo / Defringe Cleanup (px)', type: 'number', min: 0, max: 3, step: 1, default: 1 },
      { key: 'proInternalWhiteMode', label: 'Internal White / Enclosed Parts', type: 'select', default: 'stitch', options: [['stitch', 'Stitch as Thread'], ['open', 'Open Fabric (Skip)'], ['raw', 'Engine Auto']] },
      { key: 'maxPaletteColors', label: 'Max Thread Color Quantization (0=Auto)', type: 'range', min: 0, max: 20, step: 1, default: 0 },
      { key: 'proContrast', label: 'Contrast Adjustment (%)', type: 'range', min: -40, max: 80, step: 2, default: 0 },
      { key: 'brightness', label: 'Brightness / Exposure (%)', type: 'range', min: -40, max: 40, step: 2, default: 0 },
      { key: 'saturation', label: 'Color Vibrancy / Saturation (%)', type: 'range', min: -50, max: 80, step: 5, default: 0 },
      { key: 'gamma', label: 'Midtone Gamma Curve', type: 'number', min: 0.5, max: 2.0, step: 0.05, default: 1.0 },
      { key: 'sharpen', label: 'Edge Unsharp Mask (%)', type: 'range', min: 0, max: 100, step: 5, default: 0 },
      { key: 'despeckleRadius', label: 'Despeckle / Noise Smooth (px)', type: 'number', min: 0, max: 3, step: 1, default: 0 },
      { key: 'outlineThickenPx', label: 'Thin Outline Weight Boost (px)', type: 'number', min: 0, max: 3, step: 1, default: 0, tip: 'Dark morphological thickening so hairline art stitches cleanly' },
      { key: 'maxTraceResolution', label: 'Trace Working Resolution (px)', type: 'select', default: '1024', options: [['512', '512 px (Fast / Bold)'], ['768', '768 px (Balanced)'], ['1024', '1024 px (Standard Pro)'], ['1536', '1536 px (Ultra Fine)']] },
    ],
  },
  {
    id: 'fill',
    icon: '🪡',
    title: '2. Primary Stitch Architecture & Tatami Physics',
    desc: 'Native ZigZag fill geometry, stagger, feathering, texture & gradient stops',
    controls: [
      { key: 'stitchTypeOverride', label: 'Global Stitch Type Override', type: 'select', default: '', options: [['', 'Auto (Engine Decides)'], ['fill', 'Force Tatami Fill'], ['satin', 'Force Satin Column'], ['run', 'Force Running Stitch'], ['contour', 'Force Contour Fill'], ['meander', 'Force Meander Quilting'], ['blanket', 'Force Blanket / E-Stitch'], ['couching', 'Force Yarn Couching'], ['applique', 'Force Appliqué'], ['cross', 'Force Cross-Stitch'], ['tartan', 'Force Woven Tartan']] },
      { key: 'proFillStyle', label: 'Fill Texture Preset', type: 'select', default: 'tatami', options: [['tatami', 'Tatami (Classic Commercial)'], ['natural', 'Natural (30% Organic)'], ['fur', 'Fur / Plush (75% + Feather)'], ['thread-painting', 'Thread Painting (50% + Soft Edge)'], ['contour', 'Contour'], ['meander', 'Meander / Stipple'], ['cross', 'Cross-Stitch Grid'], ['tartan', 'Tartan Stripes']] },
      { key: 'spacing', label: 'Row Spacing / Density (mm)', type: 'number', min: 0.18, max: 2.5, step: 0.02, default: '', placeholder: '0.46 (commercial)' },
      { key: 'maxStitch', label: 'Max Tatami Stitch Length (mm)', type: 'number', min: 1.0, max: 12.0, step: 0.2, default: '', placeholder: '3.8' },
      { key: 'fillAngle', label: 'Primary Fill Angle (0–360°)', type: 'number', min: 0, max: 360, step: 5, default: '', placeholder: 'Auto (45°)' },
      { key: 'stagger', label: 'Tatami Row Stagger Fraction (1–8)', type: 'number', min: 1, max: 8, step: 1, default: '', placeholder: '4' },
      { key: 'randomness', label: 'Needle Drop Randomness (%)', type: 'range', min: 0, max: 100, step: 5, default: 0 },
      { key: 'feather', label: 'Edge Feathering Depth (mm)', type: 'number', min: 0, max: 5.0, step: 0.25, default: 0 },
      { key: 'featherSide', label: 'Feather Edge Side', type: 'select', default: 'both', options: [['both', 'Both Sides'], ['start', 'Start Edge Only'], ['end', 'End Edge Only']] },
      { key: 'featherPosition', label: 'Feather Tip Position', type: 'select', default: 'inside', options: [['inside', 'Inside Outline (Default)'], ['outside', 'Extend Outside Outline']] },
      { key: 'needlesMode', label: 'Patterned Fill Needle Points', type: 'select', default: 'all', options: [['all', 'All Needle Points'], ['pattern', 'Pattern Lines Only']] },
      { key: 'borderOnly', label: 'Convert Fills to Satin Borders Only', type: 'checkbox', default: false },
      { key: 'gradientFade', label: 'Fill Density Gradient / Fade', type: 'select', default: '', options: [['', 'Solid 100% Fill'], ['fade-out', 'Fade to Bare Fabric (100%→0%)'], ['fade-soft', 'Soft Shadow Gradient (100%→15%)']] },
      { key: 'strokeOverride', label: 'Separate Stroke Stitch Override', type: 'select', default: '', options: [['', 'Auto'], ['stroke.run', 'Force Strokes to Run'], ['stroke.satin', 'Force Strokes to Satin']] },
    ],
  },
  {
    id: 'satin',
    icon: '〰',
    title: '3. Satin Columns, Corners, Edges & Bean Running',
    desc: 'Precision satin width, auto-split anti-moiré, mitred/capped corners & bean passes',
    controls: [
      { key: 'satinWidth', label: 'Default Satin Column Width (mm)', type: 'number', min: 0.5, max: 15.0, step: 0.2, default: '', placeholder: 'Auto' },
      { key: 'satinStrokeWidth', label: 'Stroke Satin Override Width (mm)', type: 'number', min: 0.4, max: 10.0, step: 0.2, default: '', placeholder: 'Auto' },
      { key: 'satinAutoSplit', label: 'Wide Satin Auto-Split Threshold (mm)', type: 'number', min: 0, max: 15.0, step: 0.5, default: '', placeholder: '7.0 (0=Off)' },
      { key: 'satinSplitRandom', label: 'Auto-Split Anti-Moiré Variation (%)', type: 'range', min: 0, max: 100, step: 5, default: 0 },
      { key: 'satinEvenZigzag', label: 'Even Shared Satin Zigzag', type: 'checkbox', default: true, tip: 'OFF = one straight stitch across + one stepping return' },
      { key: 'satinLean', label: 'Satin Slant / Lean Angle (°)', type: 'number', min: -35, max: 35, step: 1, default: 0 },
      { key: 'satinCornerStyle', label: 'Satin Corner Geometry', type: 'select', default: 'auto', options: [['auto', 'Auto Fanning'], ['hand', 'Hand-Sewn Butt Join'], ['mitre', 'Mitred 45° Diagonal'], ['cap', 'Capped Corner Turn']] },
      { key: 'satinBranchCut', label: 'Branching Letter Column Cut', type: 'checkbox', default: true, tip: 'Cut branching shapes like T/P into crisp separate satin columns' },
      { key: 'satinShortStitches', label: 'Short Stitches on Tight Inner Curves', type: 'checkbox', default: true, tip: 'Prevents thread buildup on inner curves of C/O/S' },
      { key: 'satinEdgeVaryA', label: 'Satin Organic Rough Edge A (%)', type: 'range', min: 0, max: 40, step: 2, default: 0 },
      { key: 'satinEdgeVaryB', label: 'Satin Organic Rough Edge B (%)', type: 'range', min: 0, max: 40, step: 2, default: 0 },
      { key: 'runPasses', label: 'Running Stitch Passes (Bean/Triple)', type: 'select', default: '1', options: [['1', '1× Single Run'], ['2', '2× Double Out-and-Back'], ['3', '3× Triple Bean Stitch'], ['5', '5× Heavy Redwork Bean']] },
    ],
  },
  {
    id: 'specialty',
    icon: '🌀',
    title: '4. Specialty Stitches & 3D Puff Foam Mode',
    desc: '3D EVA Puff Foam caps, spiral contour, ripple waves & yarn couching',
    controls: [
      { key: 'puffFoamMode', label: '3D Puff Foam Commercial Mode (EVA 3mm)', type: 'checkbox', default: false, tip: 'Forces tight 0.24mm foam-perforating density, +0.40mm pull comp & zero underlay' },
      { key: 'contourFollow', label: 'Contour Geometry Follow', type: 'select', default: 'shape', options: [['shape', 'Follow Shape Outline'], ['circle', 'Concentric Circles']] },
      { key: 'contourSpiral', label: 'Contour Continuous Spiral Winding', type: 'checkbox', default: false },
      { key: 'contourRows', label: 'Contour Row Spacing Mode', type: 'select', default: 'even', options: [['even', 'Even Fixed Spacing'], ['flexible', 'Flexible Scaled Copies']] },
      { key: 'contourRings', label: 'Contour Ring Transition', type: 'select', default: '', options: [['', 'Auto'], ['sewn', 'Sewn Continuously'], ['cut', 'Tie-Off & Cut Each Ring']] },
      { key: 'contourBends', label: 'Contour Inner Corner Bends', type: 'select', default: '', options: [['', 'Auto'], ['round', 'Rounded Corners'], ['sharp', 'Sharp Corners']] },
      { key: 'contourOpen', label: 'Open Contour (Preserve Fill Beneath)', type: 'checkbox', default: false },
      { key: 'contourJoinAt', label: 'Contour Seam Join Position (0–1)', type: 'number', min: 0, max: 1, step: 0.05, default: '', placeholder: 'Auto' },
      { key: 'rippleRows', label: 'Ripple Between Lines Count (2–100)', type: 'number', min: 2, max: 100, step: 1, default: '', placeholder: 'Auto' },
      { key: 'rippleReverse', label: 'Reverse Ripple Stitch Direction', type: 'checkbox', default: false },
      { key: 'couchingSeq', label: 'Couching Yarn Lay Sequence', type: 'select', default: 'spiral', options: [['spiral', 'Spiral'], ['zigzag', 'Zigzag Rows']] },
      { key: 'couchingFrom', label: 'Couching / Spiral Start Origin', type: 'select', default: '', options: [['', 'Auto'], ['center', 'Center Out'], ['edge', 'Edge In'], ['tl', 'Top-Left'], ['tr', 'Top-Right'], ['bl', 'Bottom-Left'], ['br', 'Bottom-Right']] },
      { key: 'couchingEnds', label: 'Couching Yarn Finish Point', type: 'select', default: 'opposite', options: [['opposite', 'Opposite Corner'], ['start', 'Return to Start']] },
    ],
  },
  {
    id: 'underlay',
    icon: '🧱',
    title: '5. Underlay & Fabric Stretch Compensation',
    desc: 'Fill/satin foundation passes, underlay angle/length & anisotropic X/Y stretch comp',
    controls: [
      { key: 'underlayMaster', label: 'Master Underlay Mode', type: 'select', default: 'auto', options: [['auto', 'Auto / Enabled'], ['off', 'Force ALL Underlay OFF (u=0)']] },
      { key: 'fillUnderlay', label: 'Fill Foundation Underlay', type: 'select', default: '', options: [['', 'Fabric Default (Walk)'], ['walk+rows', 'Edge Walk + Tatami Rows (Heavy)'], ['walk', 'Edge Walk Perimeter Only'], ['rows', 'Perpendicular Rows Only'], ['none', 'None']] },
      { key: 'satinUnderlay', label: 'Satin Foundation Underlay', type: 'select', default: '', options: [['', 'Fabric Default (Center)'], ['center+contour+zigzag', 'Center + Contour + Zigzag (Max Loft)'], ['center+contour', 'Center + Contour'], ['center', 'Center Run Only'], ['contour', 'Double Edge Contour'], ['zigzag', 'Zigzag Underlay'], ['none', 'None']] },
      { key: 'underlayLength', label: 'Underlay Stitch Length (1–7 mm)', type: 'number', min: 1.0, max: 7.0, step: 0.25, default: '', placeholder: 'Auto (2–3mm)' },
      { key: 'underlayAngle', label: 'Fill Underlay Relative Angle (−90°..+90°)', type: 'number', min: -90, max: 90, step: 15, default: '', placeholder: '90° (Cross)' },
      { key: 'pullComp', label: 'Absolute Pull Compensation (mm/side)', type: 'number', min: 0, max: 1.5, step: 0.05, default: '', placeholder: '0.20' },
      { key: 'pullCompXScale', label: 'Anisotropic X-Axis Stretch Comp (%)', type: 'number', min: 90, max: 112, step: 0.5, default: 100, tip: 'Compensates horizontal weft stretch on knit/pique garments' },
      { key: 'pullCompYScale', label: 'Anisotropic Y-Axis Stretch Comp (%)', type: 'number', min: 90, max: 112, step: 0.5, default: 100, tip: 'Compensates vertical warp stretch on hats/knits' },
      { key: 'overSewn', label: 'Over-Sew Travel (Fewer Trims)', type: 'checkbox', default: false },
      { key: 'keepOverlaps', label: 'Keep Underlying Overlapped Fills', type: 'checkbox', default: false },
    ],
  },
  {
    id: 'locks',
    icon: '🔒',
    title: '6. Lock Stitches, Trims, Jumps & Sequencing',
    desc: 'Tie-in/tie-out knots, Tajima hardware trim thresholds & long-stitch safety splits',
    controls: [
      { key: 'lockStyle', label: 'Tie-In / Tie-Out Lock Style', type: 'select', default: 'triangle', options: [['triangle', 'Triangle Knot (Commercial)'], ['back', 'Back-Tack Lock'], ['none', 'No Lock Stitches'], ['', 'Machine Default']] },
      { key: 'lockLengthMm', label: 'Lock Stitch Step Length (mm)', type: 'number', min: 0.2, max: 1.5, step: 0.1, default: 0.6 },
      { key: 'lockCount', label: 'Lock Stitch Repeat Count', type: 'number', min: 1, max: 6, step: 1, default: 3 },
      { key: 'minStitch', label: 'Minimum Stitch Length Filter (mm)', type: 'number', min: 0.1, max: 1.0, step: 0.05, default: 0.6 },
      { key: 'hat', label: 'Cap / Hat Center-Out Bottom-Up Order', type: 'checkbox', default: false },
      { key: 'autoTrimThresholdMm', label: 'DST Jump-to-Trim Threshold (mm, 0=Auto)', type: 'number', min: 0, max: 25, step: 0.5, default: 0, tip: 'Jumps >= this distance emit Tajima 3-jump hardware trim codes' },
      { key: 'maxJumpStepMm', label: 'Max Single DST Jump Record (mm)', type: 'number', min: 3.0, max: 12.1, step: 0.5, default: 12.1 },
      { key: 'forceTrimBeforeColor', label: 'Force Hardware Trim Before Color Change', type: 'checkbox', default: false },
      { key: 'maxDstStitchSplitMm', label: 'Binary Max Stitch Auto-Split (mm)', type: 'number', min: 6.0, max: 12.1, step: 0.5, default: 12.1, tip: 'Safely subdivides any stitch exceeding machine physical pantograph limit' },
      { key: 'needleHammerGuard', label: 'Needle-Hammer Pileup Guard', type: 'select', default: 'standard', options: [['standard', 'Standard (≤4 hits / 0.6mm)'], ['strict', 'Strict (≤3 hits / 0.6mm)'], ['off', 'Off (Raw Engine Output)']] },
    ],
  },
  {
    id: 'geometry',
    icon: '📐',
    title: '7. Machine Hardware & Binary DST Geometry',
    desc: 'Exact DST rotation, mirror, scale, hoop origin anchor, pantograph return & header LA:',
    controls: [
      { key: 'designLabel', label: 'Tajima DST LA: Header Label (16 char)', type: 'text', default: '', placeholder: 'Auto from filename' },
      { key: 'rotateDeg', label: 'Exact Stitch Rotation (°)', type: 'number', min: -180, max: 180, step: 15, default: 0 },
      { key: 'mirrorH', label: 'Mirror Horizontal (Flip X)', type: 'checkbox', default: false },
      { key: 'mirrorV', label: 'Mirror Vertical (Flip Y)', type: 'checkbox', default: false },
      { key: 'scalePct', label: 'Final Binary Scale (%)', type: 'number', min: 50, max: 200, step: 5, default: 100 },
      { key: 'originMode', label: 'Machine Start / Origin Anchor', type: 'select', default: 'center', options: [['center', 'Center (Standard Commercial)'], ['bottom-center', 'Bottom-Center (Cap / Hat Driver)'], ['top-center', 'Top-Center (Pocket / Collar)'], ['top-left', 'Top-Left'], ['bottom-left', 'Bottom-Left']] },
      { key: 'offsetXMm', label: 'Hoop Center Offset X (mm)', type: 'number', min: -100, max: 100, step: 1, default: 0 },
      { key: 'offsetYMm', label: 'Hoop Center Offset Y (mm)', type: 'number', min: -100, max: 100, step: 1, default: 0 },
      { key: 'returnToOrigin', label: 'Return Pantograph to (0,0) at End', type: 'checkbox', default: true, tip: 'Writes AX:+0 AY:+0 return move so multi-head machines re-center automatically' },
      { key: 'commercialOptimize', label: 'Commercial DST Optimizer (Clean <0.5mm)', type: 'checkbox', default: true },
    ],
  },
  {
    id: 'productionprep',
    icon: '🧰',
    title: '8. Basting Box, Knockdown Mesh & Patch Matrix',
    desc: 'Real binary stitch generators for garment tack-down, terry knockdown & multi-patch hoops',
    controls: [
      { key: 'bastingBox', label: 'Generate Basting Frame Box (Stop #1)', type: 'checkbox', default: false, tip: 'Stitches tear-out running rectangle around logo to lock fabric to stabilizer' },
      { key: 'bastingMarginMm', label: 'Basting Box Clearance Margin (mm)', type: 'number', min: 3, max: 25, step: 1, default: 8 },
      { key: 'bastingStitchLenMm', label: 'Basting Running Stitch Length (mm)', type: 'number', min: 4, max: 10, step: 0.5, default: 6 },
      { key: 'knockdownEnabled', label: 'Generate Knockdown Nap Mesh (Towel/Fleece)', type: 'checkbox', default: false, tip: 'Cross-hatch open mesh under design flattens terry loops & sherpa pile' },
      { key: 'knockdownSpacingMm', label: 'Knockdown Grid Spacing (mm)', type: 'number', min: 1.5, max: 5.0, step: 0.25, default: 2.5 },
      { key: 'knockdownMarginMm', label: 'Knockdown Perimeter Bleed (mm)', type: 'number', min: 0, max: 8, step: 0.5, default: 2.5 },
      { key: 'knockdownColorHex', label: 'Knockdown Garment-Match Thread Color', type: 'color', default: '#1e293b' },
      { key: 'repeatCols', label: 'Step-and-Repeat Matrix Columns (1–6)', type: 'number', min: 1, max: 6, step: 1, default: 1, tip: 'Auto-tiles color-sorted patches across a large production hoop' },
      { key: 'repeatRows', label: 'Step-and-Repeat Matrix Rows (1–6)', type: 'number', min: 1, max: 6, step: 1, default: 1 },
      { key: 'repeatGapMm', label: 'Matrix Gap Between Patches (mm)', type: 'number', min: 4, max: 40, step: 1, default: 12 },
    ],
  },
  {
    id: 'threads',
    icon: '🧵',
    title: '9. Thread Brands, 15-Needle Bar & Color Files',
    desc: 'Industrial thread catalog mapping, needle bar count, sidecars & stop markers',
    controls: [
      { key: 'threadBrand', label: 'Commercial Thread Brand Chart', type: 'select', default: 'madeira-polyneon', options: [['madeira-polyneon', 'Madeira Polyneon (40wt Poly)'], ['madeira-rayon', 'Madeira Classic Rayon'], ['isacord', 'Isacord 40 Polyester'], ['robison-anton', 'Robison-Anton Super Brite'], ['brother', 'Brother Embroidery'], ['gutermann', 'Gutermann Sulky']] },
      { key: 'threadWeight', label: 'Thread Weight / Type', type: 'select', default: '40wt', options: [['40wt', '40wt Standard Embroidery'], ['60wt', '60wt Micro Detail / Fine Text'], ['30wt', '30wt Heavy Topstitch'], ['12wt', '12wt Wool / Burmilana'], ['metallic', 'Metallic Specialty Thread']] },
      { key: 'needleBarCount', label: 'Machine Physical Needles (1–15)', type: 'select', default: '15', options: [['1', '1-Needle Home/Single'], ['4', '4-Needle Compact'], ['6', '6-Needle Commercial (PR680W)'], ['10', '10-Needle (PR1055X)'], ['12', '12-Needle Industrial'], ['15', '15-Needle Multi-Head (Tajima/Ricoma)']] },
      { key: 'embedTcHeader', label: 'Embed Extended Tajima TC: RGB Headers', type: 'checkbox', default: true },
      { key: 'generateEdr', label: 'Generate .EDR Color Palette (Wilcom/Hatch)', type: 'checkbox', default: true },
      { key: 'generateInf', label: 'Generate .INF Color Chart (Tajima/Bernina)', type: 'checkbox', default: true },
      { key: 'pauseAfterStop', label: 'Insert Foam/Appliqué Pause After Stop #', type: 'number', min: 0, max: 30, step: 1, default: 0 },
      { key: 'stripMicroColorStops', label: 'Strip Tiny Noise Stops Under N Stitches', type: 'number', min: 0, max: 20, step: 1, default: 0 },
    ],
  },
  {
    id: 'limits',
    icon: '🛡',
    title: '10. Shop QA Stitch Limits (--limits JSON)',
    desc: 'All 10 official ZigZag stitch-limits v1 preflight shop verification rules',
    controls: [
      { key: 'enableLimitsPro', label: 'Enable Shop Preflight QA Limits Check', type: 'checkbox', default: true },
      { key: 'limNarrowSatin', label: 'Narrowest Allowed Satin (mm)', type: 'number', min: 0, max: 3, step: 0.1, default: 1.0 },
      { key: 'limWideSatin', label: 'Widest Unsplit Satin (mm)', type: 'number', min: 3, max: 15, step: 0.5, default: 7.0 },
      { key: 'limSmallFill', label: 'Smallest Fill Across (mm)', type: 'number', min: 0, max: 10, step: 0.25, default: 1.5 },
      { key: 'limNarrowFill', label: 'Narrowest Fill Warning (mm)', type: 'number', min: 0, max: 10, step: 0.25, default: 2.5 },
      { key: 'limSmallLetters', label: 'Smallest Readable Letters (mm)', type: 'number', min: 0, max: 15, step: 0.5, default: 4.0 },
      { key: 'limNarrowGap', label: 'Narrowest Open Gap (mm)', type: 'number', min: 0, max: 5, step: 0.2, default: 1.0 },
      { key: 'limLongJump', label: 'Longest Uncut Jump (mm)', type: 'number', min: 1, max: 50, step: 0.5, default: 12.1 },
      { key: 'limShortPiece', label: 'Shortest Trimmable Thread Piece (mm)', type: 'number', min: 0, max: 20, step: 0.5, default: 2.0 },
      { key: 'limThickThread', label: 'Max Thread Pileup Density (mm/mm²)', type: 'number', min: 5, max: 60, step: 1, default: 20 },
      { key: 'limHoopRoom', label: 'Presser-Foot Hoop Clearance (mm)', type: 'number', min: 0, max: 20, step: 1, default: 3 },
    ],
  },
  {
    id: 'costing',
    icon: '🏭',
    title: '11. Production Costing, Speed & Shop Exports',
    desc: 'Machine runtime, thread/bobbin BOM calculation, batch quoting & multi-size grading',
    controls: [
      { key: 'spm', label: 'Flat Machine Run Speed (SPM)', type: 'number', min: 300, max: 1500, step: 50, default: 800 },
      { key: 'capSpmLimit', label: 'Cap Driver Speed Limit (SPM)', type: 'number', min: 400, max: 1000, step: 50, default: 650 },
      { key: 'batchQty', label: 'Production Run Quantity (pcs)', type: 'number', min: 1, max: 100000, step: 1, default: 24 },
      { key: 'costPer1k', label: 'Shop Rate ($ per 1,000 stitches)', type: 'number', min: 0, max: 50, step: 0.05, default: 1.15 },
      { key: 'setupFee', label: 'Digitizing / Hoop Setup Fee ($)', type: 'number', min: 0, max: 500, step: 1, default: 15 },
      { key: 'bobbinRatio', label: 'Bobbin-to-Upper Thread Ratio', type: 'number', min: 0.2, max: 0.6, step: 0.05, default: 0.35 },
      { key: 'multiSizes', label: 'Multi-Size Auto-Grader Hoops (CSV)', type: 'text', default: '', placeholder: '100x100,130x180,200x200' },
      { key: 'exportObjectsMap', label: 'Export .objects.json Stitch Telemetry (--objects)', type: 'checkbox', default: false },
    ],
  },
];

export const PRO_RECIPES = [
  {
    id: 'left-chest',
    name: 'Commercial Left Chest',
    badge: 'Twill / Hoodie',
    machine: 'commercial-dst', hoop: '100x100', fabric: 'standard',
    values: { spacing: 0.46, maxStitch: 3.8, pullComp: 0.2, fillUnderlay: 'walk', satinUnderlay: 'center', lockStyle: 'triangle', minStitch: 0.6, returnToOrigin: true, originMode: 'center' },
  },
  {
    id: 'puff-cap',
    name: '3D Puff Foam Cap',
    badge: '3mm EVA',
    machine: 'commercial-dst', hoop: '130x60', fabric: 'structured-cap',
    values: { puffFoamMode: true, hat: true, spacing: 0.24, pullComp: 0.4, underlayMaster: 'off', satinCornerStyle: 'cap', originMode: 'bottom-center', capSpmLimit: 600, threadBrand: 'madeira-polyneon' },
  },
  {
    id: 'towel-knockdown',
    name: 'Terry Towel / Sherpa',
    badge: 'Knockdown',
    machine: 'commercial-dst', hoop: '130x180', fabric: 'pile',
    values: { knockdownEnabled: true, knockdownSpacingMm: 2.4, knockdownMarginMm: 3, fillUnderlay: 'walk+rows', satinUnderlay: 'center+contour+zigzag', pullComp: 0.35, spacing: 0.44, maxStitch: 4.5 },
  },
  {
    id: 'dri-fit',
    name: 'Performance Dri-Fit Polo',
    badge: 'Anti-Pucker',
    machine: 'commercial-dst', hoop: '100x100', fabric: 'performance-knit',
    values: { spacing: 0.50, maxStitch: 3.6, pullComp: 0.32, pullCompXScale: 102, fillUnderlay: 'walk', satinUnderlay: 'center', bastingBox: true, bastingMarginMm: 6, needleHammerGuard: 'strict' },
  },
  {
    id: 'leather-vinyl',
    name: 'Leather / Vinyl Jacket',
    badge: 'Anti-Cut',
    machine: 'tajima-tmez-sc', hoop: '200x200', fabric: 'leather',
    values: { spacing: 0.55, maxStitch: 5.0, minStitch: 0.8, pullComp: 0.12, fillUnderlay: 'none', satinUnderlay: 'center', lockStyle: 'back', lockCount: 2, needleHammerGuard: 'strict' },
  },
  {
    id: 'merrowed-patch',
    name: 'Patch + Basting Box',
    badge: 'Badge',
    machine: 'commercial-dst', hoop: '100x100', fabric: 'standard',
    values: { bastingBox: true, bastingMarginMm: 8, bastingStitchLenMm: 6.5, spacing: 0.42, fillUnderlay: 'walk+rows', satinUnderlay: 'center+contour', pullComp: 0.25, forceTrimBeforeColor: true },
  },
  {
    id: 'micro-60wt',
    name: 'Fine 60wt Micro-Logo',
    badge: '65/9 Micro',
    machine: 'commercial-dst', hoop: '100x100', fabric: 'light-woven',
    values: { threadWeight: '60wt', spacing: 0.36, maxStitch: 3.0, minStitch: 0.4, pullComp: 0.15, limNarrowSatin: 0.6, limSmallLetters: 3.0, maxTraceResolution: '1536', outlineThickenPx: 1 },
  },
  {
    id: 'matrix-2x2',
    name: '2×2 Patch Production Sheet',
    badge: '4× Matrix',
    machine: 'tajima-tmez-sc', hoop: '300x400', fabric: 'standard',
    values: { repeatCols: 2, repeatRows: 2, repeatGapMm: 15, bastingBox: true, bastingMarginMm: 10, returnToOrigin: true, batchQty: 100, exportObjectsMap: true },
  },
];

export function countTotalProControls() {
  return PRO_CATEGORIES.reduce((sum, c) => sum + c.controls.length, 0);
}

export class ProModeStudio {
  constructor(mountEl, { onModeChange = null, onParamChange = null, onApplyBaseFields = null, onLog = null } = {}) {
    this.mountEl = mountEl;
    this.onModeChange = onModeChange || (() => {});
    this.onParamChange = onParamChange || (() => {});
    this.onApplyBaseFields = onApplyBaseFields || (() => {});
    this.onLog = onLog || (() => {});

    this.mode = 'standard'; // 'standard' | 'pro'
    this.defaults = {};
    this.values = {};
    this.searchQuery = '';
    this.openGroups = new Set(['artwork', 'fill', 'productionprep']);

    for (const cat of PRO_CATEGORIES) {
      for (const ctrl of cat.controls) {
        this.defaults[ctrl.key] = ctrl.default;
        this.values[ctrl.key] = ctrl.default;
      }
    }

    this.render();
  }

  setMode(mode) {
    this.mode = mode === 'pro' ? 'pro' : 'standard';
    this.render();
    this.onModeChange(this.mode);
  }

  getModifiedCount() {
    let n = 0;
    for (const k of Object.keys(this.defaults)) {
      if (String(this.values[k]) !== String(this.defaults[k])) n++;
    }
    return n;
  }

  resetAll() {
    for (const k of Object.keys(this.defaults)) {
      this.values[k] = this.defaults[k];
    }
    this.render();
    this.onParamChange(this.values);
    this.onLog('Reset all Pro Commercial Mode parameters to factory defaults.', 'info');
  }

  applyRecipe(recipeId) {
    const rec = PRO_RECIPES.find((r) => r.id === recipeId);
    if (!rec) return;
    // Reset first so recipes stay clean & predictable
    for (const k of Object.keys(this.defaults)) this.values[k] = this.defaults[k];
    Object.assign(this.values, rec.values);
    this.onApplyBaseFields({ machine: rec.machine, hoop: rec.hoop, fabric: rec.fabric });
    this.render();
    this.onParamChange(this.values);
    this.onLog(`Applied Pro Recipe: "${rec.name}" (${Object.keys(rec.values).length} technical overrides).`, 'ok');
  }

  getProOptions() {
    return { ...this.values };
  }

  getShopLimitsOverride() {
    return {
      enabled: Boolean(this.values.enableLimitsPro),
      name: 'Pro Commercial Shop Limits',
      narrowestSatin: this.values.limNarrowSatin,
      widestSatin: this.values.limWideSatin,
      smallestFill: this.values.limSmallFill,
      narrowestFill: this.values.limNarrowFill,
      smallestLetters: this.values.limSmallLetters,
      narrowestGap: this.values.limNarrowGap,
      longestJump: this.values.limLongJump,
      shortestPiece: this.values.limShortPiece,
      thickestThread: this.values.limThickThread,
      hoopRoom: this.values.limHoopRoom,
    };
  }

  render() {
    if (!this.mountEl) return;
    const totalControls = countTotalProControls();
    const modCount = this.getModifiedCount();
    const q = this.searchQuery.trim().toLowerCase();

    if (this.mode !== 'pro') {
      this.mountEl.innerHTML = '';
      this.mountEl.classList.add('hidden');
      return;
    }

    this.mountEl.classList.remove('hidden');
    this.mountEl.innerHTML = `
      <div class="pro-studio-shell">
        <div class="pro-studio-head">
          <div>
            <div class="pro-studio-title">🎛 Pro Commercial Digitizer Engine</div>
            <div class="muted" style="font-size:11px;">${totalControls} real technical embroidery, binary DST &amp; machine parameters · <b>${modCount} modified</b></div>
          </div>
          <div class="pro-head-btns">
            <button type="button" class="zz-btn" id="proExportJsonBtn" title="Save your Pro Recipe as JSON">⬇ Recipe</button>
            <button type="button" class="zz-btn" id="proImportJsonBtn" title="Load a saved Pro Recipe JSON">📂 Load</button>
            <button type="button" class="zz-btn zz-btn-danger" id="proResetAllBtn" title="Reset all ${totalControls} controls">↺ Reset</button>
            <input type="file" id="proRecipeFile" accept=".json" hidden />
          </div>
        </div>

        <div class="pro-presets-strip">
          ${PRO_RECIPES.map((r) => `
            <button type="button" class="pro-recipe-chip" data-recipe="${r.id}" title="Apply ${r.name} commercial profile">
              <span>${r.name}</span>
              <em>${r.badge}</em>
            </button>
          `).join('')}
        </div>

        <div class="pro-search-row">
          <input type="search" id="proSearchInput" value="${this.searchQuery.replace(/"/g, '&quot;')}" placeholder="🔍 Search ${totalControls} parameters (e.g. puff, basting, knockdown, stagger, underlay, matrix, mirror, isacord)…" />
          <button type="button" class="zz-btn" id="proExpandAllBtn">⊞ All</button>
          <button type="button" class="zz-btn" id="proCollapseAllBtn">⊟ Collapse</button>
        </div>

        <div class="pro-cats-list" id="proCatsList">
          ${PRO_CATEGORIES.map((cat) => {
            const matchedCtrls = q
              ? cat.controls.filter((c) =>
                  c.label.toLowerCase().includes(q) ||
                  c.key.toLowerCase().includes(q) ||
                  (c.tip && c.tip.toLowerCase().includes(q)) ||
                  cat.title.toLowerCase().includes(q)
                )
              : cat.controls;
            if (q && matchedCtrls.length === 0) return '';
            const catMod = matchedCtrls.filter((c) => String(this.values[c.key]) !== String(this.defaults[c.key])).length;
            const isOpen = q ? true : this.openGroups.has(cat.id);
            return `
              <div class="pro-cat${isOpen ? ' open' : ''}" data-cat-id="${cat.id}">
                <button type="button" class="pro-cat-head" data-toggle-cat="${cat.id}">
                  <span class="pro-cat-left">
                    <span>${cat.icon}</span>
                    <strong>${cat.title}</strong>
                  </span>
                  <span class="pro-cat-right">
                    ${catMod > 0 ? `<span class="pro-mod-pill">${catMod} active</span>` : ''}
                    <span class="pro-cnt-pill">${matchedCtrls.length}</span>
                    <span class="pro-chev">${isOpen ? '▾' : '▸'}</span>
                  </span>
                </button>
                ${isOpen ? `
                  <div class="pro-cat-body">
                    <div class="muted" style="font-size:10.5px;margin-bottom:8px;">${cat.desc}</div>
                    <div class="pro-ctrl-grid">
                      ${matchedCtrls.map((c) => this._renderControl(c)).join('')}
                    </div>
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;

    this._bindEvents();
  }

  _renderControl(c) {
    const val = this.values[c.key];
    const modified = String(val) !== String(this.defaults[c.key]);
    const tipAttr = c.tip ? ` title="${c.tip.replace(/"/g, '&quot;')}"` : '';

    if (c.type === 'checkbox') {
      return `
        <label class="pro-ctrl pro-ctrl-check${modified ? ' is-mod' : ''}"${tipAttr}>
          <input type="checkbox" data-pro-key="${c.key}"${val ? ' checked' : ''} />
          <span>${c.label}</span>
        </label>
      `;
    }
    if (c.type === 'select') {
      return `
        <label class="pro-ctrl${modified ? ' is-mod' : ''}"${tipAttr}>
          <span>${c.label}</span>
          <select data-pro-key="${c.key}">
            ${c.options.map(([ov, ol]) => `<option value="${ov}"${String(val) === String(ov) ? ' selected' : ''}>${ol}</option>`).join('')}
          </select>
        </label>
      `;
    }
    if (c.type === 'range') {
      return `
        <label class="pro-ctrl${modified ? ' is-mod' : ''}"${tipAttr}>
          <span class="pro-ctrl-top"><span>${c.label}</span><b class="pro-val-tag" data-pro-val="${c.key}">${val}</b></span>
          <input type="range" data-pro-key="${c.key}" min="${c.min}" max="${c.max}" step="${c.step || 1}" value="${val}" />
        </label>
      `;
    }
    if (c.type === 'color') {
      return `
        <label class="pro-ctrl pro-ctrl-color${modified ? ' is-mod' : ''}"${tipAttr}>
          <span>${c.label}</span>
          <input type="color" data-pro-key="${c.key}" value="${val || '#1e293b'}" />
        </label>
      `;
    }
    return `
      <label class="pro-ctrl${modified ? ' is-mod' : ''}"${tipAttr}>
        <span>${c.label}</span>
        <input type="${c.type}" data-pro-key="${c.key}" value="${val ?? ''}"
          ${c.min != null ? `min="${c.min}"` : ''}
          ${c.max != null ? `max="${c.max}"` : ''}
          ${c.step != null ? `step="${c.step}"` : ''}
          ${c.placeholder ? `placeholder="${c.placeholder}"` : ''} />
      </label>
    `;
  }

  _bindEvents() {
    this.mountEl.querySelectorAll('[data-recipe]').forEach((b) => {
      b.addEventListener('click', () => this.applyRecipe(b.dataset.recipe));
    });

    const sInp = this.mountEl.querySelector('#proSearchInput');
    sInp?.addEventListener('input', (e) => {
      this.searchQuery = e.target.value;
      const caret = e.target.selectionStart;
      this.render();
      const next = this.mountEl.querySelector('#proSearchInput');
      if (next) { next.focus(); next.setSelectionRange(caret, caret); }
    });

    this.mountEl.querySelector('#proExpandAllBtn')?.addEventListener('click', () => {
      PRO_CATEGORIES.forEach((c) => this.openGroups.add(c.id));
      this.render();
    });
    this.mountEl.querySelector('#proCollapseAllBtn')?.addEventListener('click', () => {
      this.openGroups.clear();
      this.render();
    });
    this.mountEl.querySelector('#proResetAllBtn')?.addEventListener('click', () => this.resetAll());

    this.mountEl.querySelector('#proExportJsonBtn')?.addEventListener('click', () => {
      const blob = new Blob([JSON.stringify({ format: 'littleline-pro-recipe', version: 1, values: this.values }, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'littleline-pro-recipe.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    });
    const recInp = this.mountEl.querySelector('#proRecipeFile');
    this.mountEl.querySelector('#proImportJsonBtn')?.addEventListener('click', () => recInp?.click());
    recInp?.addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const parsed = JSON.parse(await f.text());
        const vals = parsed.values || parsed;
        for (const k of Object.keys(this.defaults)) {
          if (k in vals) this.values[k] = vals[k];
        }
        this.render();
        this.onParamChange(this.values);
        this.onLog(`Loaded Pro Recipe from ${f.name}.`, 'ok');
      } catch (err) {
        this.onLog(`Invalid recipe JSON: ${err.message}`, 'err');
      }
      e.target.value = '';
    });

    this.mountEl.querySelectorAll('[data-toggle-cat]').forEach((b) => {
      b.addEventListener('click', () => {
        const id = b.dataset.toggleCat;
        if (this.openGroups.has(id)) this.openGroups.delete(id);
        else this.openGroups.add(id);
        this.render();
      });
    });

    this.mountEl.querySelectorAll('[data-pro-key]').forEach((el) => {
      const key = el.dataset.proKey;
      const evName = (el.type === 'range' || el.type === 'color') ? 'input' : 'change';
      el.addEventListener(evName, () => {
        if (el.type === 'checkbox') this.values[key] = el.checked;
        else if (el.type === 'number' || el.type === 'range') this.values[key] = el.value === '' ? '' : Number(el.value);
        else this.values[key] = el.value;

        const tag = this.mountEl.querySelector(`[data-pro-val="${key}"]`);
        if (tag) tag.textContent = String(this.values[key]);
        el.closest('.pro-ctrl')?.classList.toggle('is-mod', String(this.values[key]) !== String(this.defaults[key]));

        // Update modified count header subtly without stealing focus
        const sub = this.mountEl.querySelector('.pro-studio-head b');
        if (sub) sub.textContent = `${this.getModifiedCount()} modified`;
        this.onParamChange(this.values);
      });
    });
  }
}

// ==================== ADVANCED PRO PRE-DIGITIZING PIXEL PIPELINE ====================
export function applyProPixelPipeline(img, proOpts = {}) {
  const maxDim = Math.max(320, Math.min(1600, Number(proOpts.maxTraceResolution) || 1024));
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
  const w = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
  const h = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));

  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  // 1. Brightness, Contrast, Gamma & Saturation
  const contrast = Number(proOpts.proContrast) || 0;
  const brightness = Number(proOpts.brightness) || 0;
  const saturation = Number(proOpts.saturation) || 0;
  const gamma = Math.max(0.4, Math.min(2.5, Number(proOpts.gamma) || 1.0));
  if (contrast !== 0 || brightness !== 0 || saturation !== 0 || gamma !== 1.0) {
    const cFactor = (259 * (contrast * 2.55 + 255)) / (255 * (259 - contrast * 2.55));
    const bOff = brightness * 2.55;
    const sFactor = 1 + saturation / 100;
    const invGamma = 1 / gamma;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 16) continue;
      let r = data[i], g = data[i + 1], b = data[i + 2];
      r = Math.max(0, Math.min(255, cFactor * (r - 128) + 128 + bOff));
      g = Math.max(0, Math.min(255, cFactor * (g - 128) + 128 + bOff));
      b = Math.max(0, Math.min(255, cFactor * (b - 128) + 128 + bOff));
      if (gamma !== 1.0) {
        r = 255 * Math.pow(r / 255, invGamma);
        g = 255 * Math.pow(g / 255, invGamma);
        b = 255 * Math.pow(b / 255, invGamma);
      }
      if (saturation !== 0) {
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        r = Math.max(0, Math.min(255, lum + (r - lum) * sFactor));
        g = Math.max(0, Math.min(255, lum + (g - lum) * sFactor));
        b = Math.max(0, Math.min(255, lum + (b - lum) * sFactor));
      }
      data[i] = r; data[i + 1] = g; data[i + 2] = b;
    }
  }

  // 2. Despeckle Box Smooth (reduces stray 1px JPEG noise before tracing)
  const desp = Math.max(0, Math.min(3, Math.round(Number(proOpts.despeckleRadius) || 0)));
  if (desp > 0) {
    const src = new Uint8ClampedArray(data);
    for (let y = desp; y < h - desp; y++) {
      for (let x = desp; x < w - desp; x++) {
        const o = (y * w + x) * 4;
        if (src[o + 3] < 24) continue;
        let sr = 0, sg = 0, sb = 0, cnt = 0;
        for (let dy = -desp; dy <= desp; dy++) {
          for (let dx = -desp; dx <= desp; dx++) {
            const no = ((y + dy) * w + (x + dx)) * 4;
            if (src[no + 3] >= 24) {
              sr += src[no]; sg += src[no + 1]; sb += src[no + 2]; cnt++;
            }
          }
        }
        if (cnt > 0) {
          data[o] = sr / cnt; data[o + 1] = sg / cnt; data[o + 2] = sb / cnt;
        }
      }
    }
  }

  // 3. Edge Unsharp Mask Sharpening
  const sharp = Number(proOpts.sharpen) || 0;
  if (sharp > 0) {
    const amt = (sharp / 100) * 1.4;
    const src = new Uint8ClampedArray(data);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const o = (y * w + x) * 4;
        if (src[o + 3] < 24) continue;
        for (let ch = 0; ch < 3; ch++) {
          const blur = (src[o - 4 + ch] + src[o + 4 + ch] + src[o - w * 4 + ch] + src[o + w * 4 + ch]) * 0.25;
          data[o + ch] = Math.max(0, Math.min(255, src[o + ch] + (src[o + ch] - blur) * amt));
        }
      }
    }
  }

  // 4. Thin Outline Weight Boost (dark morphological dilation so thin ink outlines become stitchable satins!)
  const thick = Math.max(0, Math.min(3, Math.round(Number(proOpts.outlineThickenPx) || 0)));
  if (thick > 0) {
    const src = new Uint8ClampedArray(data);
    for (let y = thick; y < h - thick; y++) {
      for (let x = thick; x < w - thick; x++) {
        const o = (y * w + x) * 4;
        if (src[o + 3] < 24) continue;
        let minLum = src[o] * 0.299 + src[o + 1] * 0.587 + src[o + 2] * 0.114;
        let bestO = o;
        for (let dy = -thick; dy <= thick; dy++) {
          for (let dx = -thick; dx <= thick; dx++) {
            const no = ((y + dy) * w + (x + dx)) * 4;
            if (src[no + 3] < 200) continue;
            const lum = src[no] * 0.299 + src[no + 1] * 0.587 + src[no + 2] * 0.114;
            if (lum < 75 && lum < minLum) {
              minLum = lum;
              bestO = no;
            }
          }
        }
        if (bestO !== o) {
          data[o] = src[bestO]; data[o + 1] = src[bestO + 1]; data[o + 2] = src[bestO + 2];
        }
      }
    }
  }

  // 5. Background Removal (Contiguous Border Flood-Fill OR Global Knockout + Defringe Halo Cleanup)
  if (proOpts.proAutoRemoveBg !== false) {
    const tol = Math.max(5, Math.min(95, Number(proOpts.bgTolerance) || 28));
    const contiguous = proOpts.bgContiguous !== false;
    const defringe = Math.max(0, Math.min(3, Math.round(Number(proOpts.bgDefringePx) || 0)));

    const corners = [0, w - 1, (h - 1) * w, (h - 1) * w + (w - 1)];
    let transparentCorners = 0;
    let sr = 0, sg = 0, sb = 0, scnt = 0;
    for (const p of corners) {
      const o = p * 4;
      if (data[o + 3] < 24) transparentCorners++;
      else { sr += data[o]; sg += data[o + 1]; sb += data[o + 2]; scnt++; }
    }
    if (transparentCorners < 2 && scnt > 0) {
      const br = sr / scnt, bg = sg / scnt, bb = sb / scnt;
      const removed = new Uint8Array(w * h);
      if (contiguous) {
        const visited = new Uint8Array(w * h);
        const q = new Int32Array(w * h);
        let qh = 0, qt = 0;
        const tryPush = (p) => {
          if (visited[p]) return;
          visited[p] = 1;
          const o = p * 4;
          if (Math.hypot(data[o] - br, data[o + 1] - bg, data[o + 2] - bb) <= tol) q[qt++] = p;
        };
        for (let x = 0; x < w; x++) { tryPush(x); tryPush((h - 1) * w + x); }
        for (let y = 1; y < h - 1; y++) { tryPush(y * w); tryPush(y * w + w - 1); }
        while (qh < qt) {
          const p = q[qh++];
          removed[p] = 1;
          data[p * 4 + 3] = 0;
          const x = p % w, y = (p - x) / w;
          if (x > 0) tryPush(p - 1);
          if (x < w - 1) tryPush(p + 1);
          if (y > 0) tryPush(p - w);
          if (y < h - 1) tryPush(p + w);
        }
      } else {
        for (let p = 0; p < w * h; p++) {
          const o = p * 4;
          if (Math.hypot(data[o] - br, data[o + 1] - bg, data[o + 2] - bb) <= tol) {
            removed[p] = 1;
            data[o + 3] = 0;
          }
        }
      }

      // Edge Halo Defringe passes
      for (let pass = 0; pass < defringe; pass++) {
        const nextRem = new Uint8Array(removed);
        const haloTol = tol + 32;
        for (let y = 1; y < h - 1; y++) {
          for (let x = 1; x < w - 1; x++) {
            const p = y * w + x;
            if (removed[p]) continue;
            if (removed[p - 1] || removed[p + 1] || removed[p - w] || removed[p + w]) {
              const o = p * 4;
              if (Math.hypot(data[o] - br, data[o + 1] - bg, data[o + 2] - bb) <= haloTol) {
                data[o + 3] = 0;
                nextRem[p] = 1;
              }
            }
          }
        }
        removed.set(nextRem);
      }
    }
  }

  // 6. K-Means Color Palette Quantization Cap
  const maxCols = Math.round(Number(proOpts.maxPaletteColors) || 0);
  if (maxCols >= 2) {
    const samples = [];
    for (let i = 0; i < data.length; i += 16) {
      if (data[i + 3] >= 128) samples.push([data[i], data[i + 1], data[i + 2]]);
    }
    if (samples.length > maxCols) {
      const centers = [];
      for (let k = 0; k < maxCols; k++) centers.push([...samples[Math.floor((k * samples.length) / maxCols)]]);
      for (let it = 0; it < 6; it++) {
        const sums = Array.from({ length: maxCols }, () => [0, 0, 0, 0]);
        for (const s of samples) {
          let best = 0, bd = Infinity;
          for (let k = 0; k < maxCols; k++) {
            const d = (s[0] - centers[k][0]) ** 2 + (s[1] - centers[k][1]) ** 2 + (s[2] - centers[k][2]) ** 2;
            if (d < bd) { bd = d; best = k; }
          }
          sums[best][0] += s[0]; sums[best][1] += s[1]; sums[best][2] += s[2]; sums[best][3]++;
        }
        for (let k = 0; k < maxCols; k++) {
          if (sums[k][3] > 0) {
            centers[k] = [sums[k][0] / sums[k][3], sums[k][1] / sums[k][3], sums[k][2] / sums[k][3]];
          }
        }
      }
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 128) { data[i + 3] = 0; continue; }
        let best = 0, bd = Infinity;
        for (let k = 0; k < maxCols; k++) {
          const d = (data[i] - centers[k][0]) ** 2 + (data[i + 1] - centers[k][1]) ** 2 + (data[i + 2] - centers[k][2]) ** 2;
          if (d < bd) { bd = d; best = k; }
        }
        data[i] = Math.round(centers[best][0]);
        data[i + 1] = Math.round(centers[best][1]);
        data[i + 2] = Math.round(centers[best][2]);
        data[i + 3] = 255;
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return c;
}

// ==================== COMMERCIAL SHOP PRODUCTION & MACHINE SPEC SHEET RENDERER ====================
export function renderProductionSpecCard(containerEl, job) {
  if (!containerEl) return;
  const spec = job?.productionSpec;
  if (!spec) {
    containerEl.classList.add('hidden');
    return;
  }
  const q = spec.quote || {};
  const pm = job.dstOptimization?.proMeta || {};
  containerEl.classList.remove('hidden');
  containerEl.innerHTML = `
    <div class="card-head">
      <div class="card-title"><span class="ic">🏭</span> Commercial Machine Setup &amp; Production Sheet</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        ${job.files?.bomCsv ? `<a class="act-btn" style="padding:4px 10px;font-size:11px;" href="${job.files.bomCsv}?download=1" download="${job.files.bomCsvName}">📊 Production BOM (.CSV)</a>` : ''}
        ${job.files?.objectsJson ? `<a class="act-btn" style="padding:4px 10px;font-size:11px;" href="${job.files.objectsJson}?download=1" download="${job.files.objectsJsonName}">🧩 Objects Map (.JSON)</a>` : ''}
      </div>
    </div>

    <div class="prod-spec-grid">
      <div class="prod-spec-box">
        <div class="prod-lbl">Needle &amp; Thread Spec</div>
        <div class="prod-val">${spec.needleSpec}</div>
        <div class="prod-sub">${spec.threadBrand} · ${spec.threadWeight} · ${spec.tensionTarget}</div>
      </div>
      <div class="prod-spec-box">
        <div class="prod-lbl">Stabilizer / Backing &amp; Topping</div>
        <div class="prod-val">${spec.stabilizer}</div>
        <div class="prod-sub">Topping: ${spec.topping}</div>
      </div>
      <div class="prod-spec-box">
        <div class="prod-lbl">Batch Run Quote (${q.batchQty} pcs @ ${spec.effectiveSpm} SPM)</div>
        <div class="prod-val">$${q.unitTotal}/pc · Total $${q.batchTotal}</div>
        <div class="prod-sub">${spec.runMinutesPerPiece} min/pc · ${q.batchHours} hrs batch · ${q.conesNeeded} cone(s) · ${q.bobbinsNeeded} bobbin(s)</div>
      </div>
    </div>

    ${(pm.bastingStitches > 0 || pm.knockdownStitches > 0 || pm.matrixCount > 1) ? `
      <div class="prod-badges-row">
        ${pm.bastingStitches > 0 ? `<span class="dq-chip ok">✓ Basting Box (+${pm.bastingStitches} st)</span>` : ''}
        ${pm.knockdownStitches > 0 ? `<span class="dq-chip ok">✓ Knockdown Nap Mesh (+${pm.knockdownStitches} st)</span>` : ''}
        ${pm.matrixCount > 1 ? `<span class="dq-chip ok">✓ Step-and-Repeat Matrix (${pm.matrixCount}× patches)</span>` : ''}
      </div>
    ` : ''}

    <details class="pro-tuning" style="margin-top:10px;">
      <summary>🧵 ${spec.needleBarCount}-Needle Bar Cone Loading Map (${spec.needleMap.length} stops · ${spec.threadBrand})</summary>
      <div class="needle-map-list">
        ${spec.needleMap.map((n) => `
          <div class="needle-row">
            <span class="zz-mono">Stop ${String(n.stop).padStart(2, '0')}</span>
            <span class="needle-pill">Needle #${n.needle}</span>
            <span class="zz-dot" style="background:${n.hex};"></span>
            <span class="needle-name">${n.name}</span>
            <span class="muted">${n.brandCode}</span>
            <span class="zz-mono">${n.stitches.toLocaleString()} st · ${n.estMeters} m</span>
          </div>
        `).join('')}
      </div>
    </details>
  `;
}
