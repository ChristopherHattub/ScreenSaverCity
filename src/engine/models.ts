import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toon, flat, toonUnique } from './materials';

// Blender material naming convention: 'pal_<key>' = toon shaded, 'emit_<key>' = unlit glow.
function convertMaterial(src: THREE.Material): THREE.Material {
  const color = (src as THREE.MeshStandardMaterial).color?.getHex(THREE.SRGBColorSpace) ?? 0xffffff;
  if (src.name === 'pal_carBody') { const m = toonUnique(color); m.name = 'paint'; return m; }
  if (src.name.startsWith('emit_glass')) return flat(color, { transparent: true, opacity: 0.35, depthWrite: false });
  return src.name.startsWith('emit_') ? flat(color) : toon(color);
}

const models = new Map<string, THREE.Group>();

export async function loadModels(names: string[], onProgress?: (done: number, total: number) => void) {
  const loader = new GLTFLoader();
  let done = 0;
  await Promise.all(names.map(async (n) => {
    try {
      const gltf = await loader.loadAsync(`${import.meta.env.BASE_URL}models/${n}.glb`);
      gltf.scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) m.material = convertMaterial(m.material as THREE.Material);
      });
      models.set(n, gltf.scene);
    } catch (e) {
      console.warn('model failed', n, e);
    }
    onProgress?.(++done, names.length);
  }));
}

export function hasModel(name: string) { return models.has(name); }

/**
 * Clone a model and merge every mesh that is not under a node named in `keep` into one mesh per material.
 * Kept nodes stay as live objects so the game can animate them by name.
 */
export function bakedModel(name: string, keep: string[] = []): THREE.Group {
  const src = models.get(name);
  const out = new THREE.Group();
  out.name = name;
  if (!src) return out;
  const root = src.clone(true);
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const keepSet = new Set(keep);
  const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const keptNodes: THREE.Object3D[] = [];

  const isKept = (o: THREE.Object3D) => {
    for (let p: THREE.Object3D | null = o; p && p !== root; p = p.parent) if (keepSet.has(p.name)) return true;
    return false;
  };
  root.traverse((o) => {
    if (!keepSet.has(o.name)) return;
    for (let p = o.parent; p && p !== root; p = p.parent) if (keepSet.has(p.name)) return; // nested: moves with its parent
    keptNodes.push(o);
  });
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || isKept(m)) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', m.geometry.getAttribute('position').clone());
    g.setAttribute('normal', m.geometry.getAttribute('normal').clone());
    g.setIndex(m.geometry.getIndex()!.clone());
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    const mat = m.material as THREE.Material;
    if (!byMat.has(mat)) byMat.set(mat, []);
    byMat.get(mat)!.push(g);
  });
  for (const [mat, geos] of byMat) out.add(new THREE.Mesh(mergeGeometries(geos), mat));
  for (const k of keptNodes) {
    // keep the node's transform relative to the model root
    const wm = new THREE.Matrix4().multiplyMatrices(inv, k.matrixWorld);
    k.removeFromParent();
    wm.decompose(k.position, k.quaternion, k.scale);
    out.add(k);
  }
  return out;
}

/** Many copies of one static model: one InstancedMesh per material. */
export function instancedModel(name: string, matrices: THREE.Matrix4[]): THREE.Group {
  const baked = bakedModel(name);
  const out = new THREE.Group();
  for (const child of baked.children) {
    const m = child as THREE.Mesh;
    const inst = new THREE.InstancedMesh(m.geometry, m.material, matrices.length);
    matrices.forEach((mx, i) => inst.setMatrixAt(i, mx));
    inst.computeBoundingSphere();
    out.add(inst);
  }
  return out;
}
