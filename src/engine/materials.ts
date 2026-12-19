import * as THREE from 'three';

// 3-step toon gradient so everything reads flat and illustrated.
const gradient = (() => {
  const data = new Uint8Array([90, 170, 255]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RedFormat);
  tex.minFilter = tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
})();

const cache = new Map<string, THREE.Material>();

export function toon(color: number): THREE.Material {
  const key = 't' + color;
  let m = cache.get(key);
  if (!m) {
    m = new THREE.MeshToonMaterial({ color, gradientMap: gradient });
    cache.set(key, m);
  }
  return m;
}

export function flat(color: number, opts: THREE.MeshBasicMaterialParameters = {}): THREE.Material {
  const key = 'f' + color + JSON.stringify(opts);
  let m = cache.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color, ...opts });
    cache.set(key, m);
  }
  return m;
}

/** A toon material that is not shared, for things that get recoloured per instance (car paint). */
export function toonUnique(color: number): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({ color, gradientMap: gradient });
}
