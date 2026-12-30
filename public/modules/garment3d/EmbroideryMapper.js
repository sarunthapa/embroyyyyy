// EmbroideryMapper — True Surface-Conforming 3D Projection via DecalGeometry
// Raycasts directly onto the real GLB garment mesh triangles and projects a DecalGeometry
// that hugs every fold, crease, and curvature from ALL 360° viewing angles (never floats!).

import * as THREE from 'three';
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';

export class EmbroideryMapper {
  constructor(scene) {
    this.scene = scene;
    this.decalGroup = new THREE.Group();
    this.decalGroup.name = 'EmbroideryDecals';
    this.scene.add(this.decalGroup);
    this.raycaster = new THREE.Raycaster();
  }

  clear() {
    while (this.decalGroup.children.length > 0) {
      const child = this.decalGroup.children[0];
      this.decalGroup.remove(child);
      if (child.geometry) child.geometry.dispose();
    }
  }

  /**
   * Projects the embroidery onto the target meshes using surface raycasting + DecalGeometry.
   * @param {THREE.Mesh[]} meshes - Garment meshes in world space (already centered & normalized to ~1.6 units height)
   * @param {THREE.Material} material - PBR EmbroideryMaterial
   * @param {object} opts - { dir:[dx,dy,dz], offset:[ox,oy], size, rotationDeg, worldHitPoint?, worldHitNormal? }
   */
  project(meshes, material, opts) {
    this.clear();
    if (!meshes || meshes.length === 0 || !material) return false;

    // Ensure world matrices are up-to-date
    meshes.forEach((m) => m.updateWorldMatrix(true, false));

    const box = new THREE.Box3();
    meshes.forEach((m) => box.expandByObject(m));
    const center = box.getCenter(new THREE.Vector3());
    const dims = box.getSize(new THREE.Vector3());

    let hitPoint = opts.worldHitPoint ? opts.worldHitPoint.clone() : null;
    let hitNormal = opts.worldHitNormal ? opts.worldHitNormal.clone().normalize() : null;

    if (!hitPoint) {
      const dirVec = new THREE.Vector3(...(opts.dir || [0, 0, 1])).normalize();
      // Compute tangent basis perpendicular to cast direction
      const worldUp = Math.abs(dirVec.y) > 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
      const right = new THREE.Vector3().crossVectors(worldUp, dirVec).normalize();
      const up = new THREE.Vector3().crossVectors(dirVec, right).normalize();

      const [ox, oy] = opts.offset || [0, 0.1];
      const rayTarget = center.clone()
        .addScaledVector(right, ox * dims.x)
        .addScaledVector(up, oy * dims.y);

      const rayOrigin = rayTarget.clone().addScaledVector(dirVec, Math.max(dims.x, dims.y, dims.z) * 2.2);
      const rayDir = dirVec.clone().negate();

      this.raycaster.set(rayOrigin, rayDir);
      const hits = this.raycaster.intersectObjects(meshes, false);
      if (hits.length === 0) {
        // Fallback cast through garment center along the same direction
        this.raycaster.set(center.clone().addScaledVector(dirVec, 3.0), rayDir);
        const fallback = this.raycaster.intersectObjects(meshes, false);
        if (fallback.length === 0) return false;
        hitPoint = fallback[0].point.clone();
        hitNormal = fallback[0].face
          ? fallback[0].face.normal.clone().transformDirection(fallback[0].object.matrixWorld).normalize()
          : dirVec.clone();
      } else {
        hitPoint = hits[0].point.clone();
        hitNormal = hits[0].face
          ? hits[0].face.normal.clone().transformDirection(hits[0].object.matrixWorld).normalize()
          : dirVec.clone();
      }
    }

    // Build stable decal orientation aligned to surface normal + upright Y + user rotation
    const dummy = new THREE.Object3D();
    dummy.position.copy(hitPoint);
    dummy.lookAt(hitPoint.clone().add(hitNormal));
    if (opts.rotationDeg) {
      dummy.rotateZ((opts.rotationDeg * Math.PI) / 180);
    }

    const s = Math.max(0.06, opts.size || 0.25);
    const decalSize = new THREE.Vector3(s, s, Math.max(0.28, s * 0.85));

    // Project onto every intersected garment mesh so multi-mesh jackets/hoodies conform seamlessly
    for (const mesh of meshes) {
      try {
        const decalGeo = new DecalGeometry(mesh, hitPoint, dummy.rotation, decalSize);
        if (decalGeo.attributes.position && decalGeo.attributes.position.count > 0) {
          const decalMesh = new THREE.Mesh(decalGeo, material);
          decalMesh.renderOrder = 2;
          this.decalGroup.add(decalMesh);
        } else {
          decalGeo.dispose();
        }
      } catch {
        // Skip non-compatible helper submeshes
      }
    }

    return this.decalGroup.children.length > 0;
  }

  dispose() {
    this.clear();
    this.scene.remove(this.decalGroup);
  }
}
