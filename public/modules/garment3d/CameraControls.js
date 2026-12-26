// CameraControls — Damped 360° Orbit, Zoom, Pan, Mobile Touch, Auto-Rotate, and Smooth Preset Transitions

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const PRESETS = {
  front: { pos: [0, 0.12, 2.75], target: [0, 0.05, 0] },
  back:  { pos: [0, 0.12, -2.75], target: [0, 0.05, 0] },
  left:  { pos: [2.75, 0.12, 0], target: [0, 0.05, 0] },
  right: { pos: [-2.75, 0.12, 0], target: [0, 0.05, 0] },
  hero:  { pos: [1.55, 0.35, 2.35], target: [0, 0.05, 0] },
  macro: { pos: [0.22, 0.22, 1.25], target: [0.16, 0.16, 0.15] },
};

export class CameraControls {
  constructor(camera, domElement) {
    this.camera = camera;
    this.controls = new OrbitControls(camera, domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.enablePan = true;
    this.controls.minDistance = 0.85;
    this.controls.maxDistance = 6.5;
    this.controls.autoRotate = false;
    this.controls.autoRotateSpeed = 1.6;
    this.controls.target.set(0, 0.05, 0);

    this.anim = null;
  }

  setAutoRotate(enabled) {
    this.controls.autoRotate = Boolean(enabled);
  }

  zoom(factor) {
    const offset = this.camera.position.clone().sub(this.controls.target);
    offset.multiplyScalar(factor);
    const len = offset.length();
    if (len >= this.controls.minDistance && len <= this.controls.maxDistance) {
      this.camera.position.copy(this.controls.target).add(offset);
      this.controls.update();
    }
  }

  animateToPreset(name, durationMs = 450) {
    const p = PRESETS[name] || PRESETS.front;
    this.anim = {
      start: performance.now(),
      duration: durationMs,
      fromPos: this.camera.position.clone(),
      toPos: new THREE.Vector3(...p.pos),
      fromTarget: this.controls.target.clone(),
      toTarget: new THREE.Vector3(...p.target),
    };
  }

  snapToPreset(name) {
    const p = PRESETS[name] || PRESETS.front;
    this.anim = null;
    this.camera.position.set(...p.pos);
    this.controls.target.set(...p.target);
    this.controls.update();
  }

  update() {
    if (this.anim) {
      const t = Math.min(1, (performance.now() - this.anim.start) / this.anim.duration);
      const ease = 1 - Math.pow(1 - t, 3);
      this.camera.position.lerpVectors(this.anim.fromPos, this.anim.toPos, ease);
      this.controls.target.lerpVectors(this.anim.fromTarget, this.anim.toTarget, ease);
      if (t >= 1) this.anim = null;
    }
    this.controls.update();
  }

  dispose() {
    this.controls.dispose();
  }
}
