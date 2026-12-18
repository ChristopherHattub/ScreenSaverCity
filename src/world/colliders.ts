import * as THREE from 'three';

export interface Box { min: THREE.Vector3; max: THREE.Vector3; }
export const colliders: Box[] = [];

export function addBoxCollider(center: THREE.Vector3, size: THREE.Vector3) {
  const half = size.clone().multiplyScalar(0.5);
  colliders.push({ min: center.clone().sub(half), max: center.clone().add(half) });
}
