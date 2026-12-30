# Vendored three.js

three.js **r188** (`three.module.min.js` + `three.core.js` from the npm build,
plus the `examples/jsm` addons used by the Mockup Studio: GLTFLoader,
OrbitControls, DecalGeometry, RoomEnvironment, BufferGeometryUtils,
SkeletonUtils), vendored so the project stays dependency-free.

three.js is MIT licensed — Copyright © 2010-2026 three.js authors
(https://threejs.org), license text: https://github.com/mrdoob/three.js/blob/dev/LICENSE

The addons are re-exported through the import map in `mockup.html`
(`three` → `./vendor/three/three.module.min.js`, `three/addons/` →
`./vendor/three/`), which is why the relative imports between the addon
files must keep their on-disk layout.