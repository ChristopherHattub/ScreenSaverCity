import * as THREE from 'three';

export interface Box { min: THREE.Vector3; max: THREE.Vector3; }
export const colliders: Box[] = [];

export function addBoxCollider(center: THREE.Vector3, size: THREE.Vector3) {
  const half = size.clone().multiplyScalar(0.5);
  colliders.push({ min: center.clone().sub(half), max: center.clone().add(half) });
}

/** Push a vertical circle (feet at p.y, given height) out of every box it overlaps. Returns true if it hit something. */
export function resolveCircle(p: THREE.Vector3, radius: number, height: number, step = 0.45): boolean {
  let hit = false;
  for (const b of colliders) {
    if (p.y + step >= b.max.y || p.y + height <= b.min.y) continue;
    if (p.x + radius < b.min.x || p.x - radius > b.max.x || p.z + radius < b.min.z || p.z - radius > b.max.z) continue;
    const cx = Math.max(b.min.x, Math.min(p.x, b.max.x));
    const cz = Math.max(b.min.z, Math.min(p.z, b.max.z));
    const dx = p.x - cx, dz = p.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= radius * radius) continue;
    hit = true;
    if (d2 > 1e-8) {
      const d = Math.sqrt(d2), push = radius - d;
      p.x += (dx / d) * push; p.z += (dz / d) * push;
    } else {
      const ox = Math.min(p.x - b.min.x, b.max.x - p.x), oz = Math.min(p.z - b.min.z, b.max.z - p.z);
      if (ox < oz) p.x = p.x - b.min.x < b.max.x - p.x ? b.min.x - radius : b.max.x + radius;
      else p.z = p.z - b.min.z < b.max.z - p.z ? b.min.z - radius : b.max.z + radius;
    }
  }
  return hit;
}

/** Highest box top under a circle that is at most `step` above the feet. */
export function boxGround(x: number, z: number, radius: number, feet: number, step = 0.45): number {
  let g = -Infinity;
  for (const b of colliders) {
    if (x + radius > b.min.x && x - radius < b.max.x && z + radius > b.min.z && z - radius < b.max.z) {
      if (b.max.y <= feet + step && b.max.y > g) g = b.max.y;
    }
  }
  return g;
}

export function pointBlocked(v: THREE.Vector3) {
  for (const b of colliders) if (v.x > b.min.x && v.x < b.max.x && v.y > b.min.y && v.y < b.max.y && v.z > b.min.z && v.z < b.max.z) return true;
  return false;
}
