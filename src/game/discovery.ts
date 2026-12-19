import * as THREE from 'three';
import { EGGS, type EggDef } from '../content/eggs';
import type { Landmark } from '../world/landmarks';

const SAVE_KEY = 'city.found.v1';

export class Discovery {
  found = new Set<string>(JSON.parse(localStorage.getItem(SAVE_KEY) || '[]'));
  private targets = new Map<string, THREE.Object3D>();
  onFound: (egg: EggDef) => void = () => {};

  constructor(landmarks: Landmark[]) {
    for (const l of landmarks) this.targets.set(l.id, l.object);
  }

  get total() { return EGGS.length; }

  update(playerPos: THREE.Vector3, camera: THREE.Camera) {
    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir);
    const wp = new THREE.Vector3();
    for (const egg of EGGS) {
      if (this.found.has(egg.id)) continue;
      const obj = this.targets.get(egg.id);
      if (!obj) continue;
      obj.getWorldPosition(wp);
      let hit = false;
      if (egg.mode === 'near') {
        hit = Math.hypot(wp.x - playerPos.x, wp.z - playerPos.z) < (egg.radius ?? 4);
      } else if (wp.distanceTo(camera.position) < (egg.maxDist ?? 300)) {
        const to = wp.clone().sub(camera.position).normalize();
        hit = THREE.MathUtils.radToDeg(camDir.angleTo(to)) < (egg.maxAngleDeg ?? 6);
      }
      if (hit) {
        this.found.add(egg.id);
        localStorage.setItem(SAVE_KEY, JSON.stringify([...this.found]));
        this.onFound(egg);
      }
    }
  }

  reset() { this.found.clear(); localStorage.removeItem(SAVE_KEY); }
}
