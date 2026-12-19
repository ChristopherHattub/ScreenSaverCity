import * as THREE from 'three';
import { PALETTE } from '../config';
import { toon, flat } from '../engine/materials';
import { addBoxCollider } from './colliders';
import { instancedModel, bakedModel } from '../engine/models';
import { WORLD, ISLANDS } from './layout';

// Deterministic RNG so the city is identical on every load.
export function rng(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// Blender building variants: [name, width (along street), depth, height]. Mirrors BUILDINGS in assets/blender/build_assets.py
// (deco tower x2, shop with billboard, brownstone, hotel, fire-escape apartments, warehouse, streamline).
const VARIANTS: [string, number, number, number][] = [
  ['deco_a', 14, 14, 30], ['deco_b', 16, 16, 42], ['deco_c', 11, 12, 12], ['deco_d', 13, 14, 16],
  ['deco_e', 14, 16, 32], ['deco_f', 14, 12, 20], ['deco_g', 18, 16, 14], ['deco_h', 16, 14, 24],
];
export const CITY_MODELS = [...VARIANTS.map((v) => v[0]), 'lamp', 'pier', 'palm', 'bridge', 'theater', 'diner', 'lighthouse'];

/** Reserved lots on each shore: [xCenter, width] where generic buildings are not placed. */
export const NEAR_RESERVED: [number, number][] = [[-110, 32], [-40, 20], [30, 18], [70, 8]];
export const FAR_RESERVED: [number, number][] = [[60, 18]];

export function buildSky(scene: THREE.Scene): THREE.ShaderMaterial {
  const geo = new THREE.SphereGeometry(1500, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(PALETTE.skyTop) }, bottom: { value: new THREE.Color(PALETTE.skyBottom) } },
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
    fragmentShader: `uniform vec3 top; uniform vec3 bottom; varying vec3 vP;
      void main(){ float h = clamp(normalize(vP).y*2.2+0.05,0.0,1.0); gl_FragColor = vec4(mix(bottom, top, pow(h,0.7)),1.0);} `,
  });
  scene.add(new THREE.Mesh(geo, mat));
  const r = rng(7);
  const pts: number[] = [];
  for (let i = 0; i < 500; i++) {
    const a = r() * Math.PI * 2, e = 0.2 + r() * 1.2;
    pts.push(Math.cos(a) * Math.cos(e) * 1400, Math.sin(e) * 1400, Math.sin(a) * Math.cos(e) * 1400);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, fog: false })));
  const moon = new THREE.Mesh(new THREE.CircleGeometry(45, 32), flat(0xfff1d6, { fog: false }));
  moon.position.set(-300, 420, -1200);
  moon.lookAt(0, 0, 0);
  scene.add(moon);
  return mat;
}

function plate(scene: THREE.Scene, x0: number, x1: number, z0: number, z1: number, y: number, color: number) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), toon(color));
  m.rotation.x = -Math.PI / 2;
  m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
  scene.add(m);
  return m;
}

export function buildGround(scene: THREE.Scene) {
  const { near, far, xMin, xMax, waterY } = WORLD;
  // Water
  const water = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), flat(PALETTE.water));
  water.rotation.x = -Math.PI / 2;
  water.position.y = waterY;
  scene.add(water);
  // Land plates (extend past the walkable limits so edges are never seen)
  plate(scene, xMin - 300, xMax + 300, near.water, near.back + 300, 0, PALETTE.ground);
  plate(scene, xMin - 300, xMax + 300, far.back - 600, far.water, 0, PALETTE.ground);
  for (const [z0, z1, c] of [
    [near.promenade[0], near.promenade[1], PALETTE.promenade], [near.road - near.roadHalf, near.road + near.roadHalf, PALETTE.road],
    [near.walk[0], near.walk[1], PALETTE.sidewalk], [far.promenade[0], far.promenade[1], PALETTE.promenade],
    [far.road - far.roadHalf, far.road + far.roadHalf, PALETTE.road], [far.walk[0], far.walk[1], PALETTE.sidewalk],
  ] as [number, number, number][]) plate(scene, xMin - 300, xMax + 300, z0, z1, 0.01, c);
  // Seawalls
  for (const z of [near.water, far.water]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(xMax - xMin + 600, 1.2, 0.6), toon(PALETTE.trim));
    wall.position.set(0, -0.3, z);
    scene.add(wall);
  }
  // Promenade railings (gap at piers handled by leaving them low)
  // Lane dashes on both roads
  const dashGeo = new THREE.PlaneGeometry(2.5, 0.25);
  const n = Math.floor((xMax - xMin) / 6);
  const dashes = new THREE.InstancedMesh(dashGeo, flat(PALETTE.window), n * 2);
  const m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    m.makeRotationX(-Math.PI / 2).setPosition(xMin + i * 6, 0.02, near.road); dashes.setMatrixAt(i, m);
    m.makeRotationX(-Math.PI / 2).setPosition(xMin + i * 6, 0.02, far.road); dashes.setMatrixAt(n + i, m);
  }
  scene.add(dashes);
  // Islands
  for (const isl of ISLANDS) {
    const g = new THREE.Mesh(new THREE.CylinderGeometry(isl.r, isl.r + 3, 1.2, 28), toon(PALETTE.sand));
    g.position.set(isl.x, -0.6, isl.z);
    scene.add(g);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(isl.r - 3, isl.r, 0.3, 28), toon(PALETTE.ground));
    top.position.set(isl.x, 0.0, isl.z);
    scene.add(top);
  }
  // World boundary walls (invisible)
  addBoxCollider(new THREE.Vector3(0, 5, near.back + 1), new THREE.Vector3(600, 10, 2));
  addBoxCollider(new THREE.Vector3(0, 5, far.back - 1), new THREE.Vector3(600, 10, 2));
}

function placeRow(r: () => number, place: (n: string, m: THREE.Matrix4) => void, side: 'near' | 'far', reserved: [number, number][]) {
  const { xMin } = WORLD;
  const s = WORLD[side];
  const faceRot = side === 'near' ? Math.PI : 0; // building fronts face the road / bay
  const dir = side === 'near' ? 1 : -1; // lots extend away from the bay
  let x = xMin + 4;
  let last = -1;
  while (x < WORLD.bridge.x - 14) {
    const res = reserved.find(([cx, w]) => x + 8 > cx - w / 2 && x < cx + w / 2);
    if (res) { x = res[0] + res[1] / 2 + 0.6; continue; }
    let vi = Math.floor(r() * VARIANTS.length);
    if (vi === last) vi = (vi + 1) % VARIANTS.length;
    last = vi;
    const [name, w, d, h] = VARIANTS[vi];
    const sc = side === 'far' ? 1.2 + r() * 0.7 : 1;
    if (reserved.some(([cx, rw]) => x + w * sc > cx - rw / 2 && x < cx + rw / 2)) { x += 2; continue; }
    const cx = x + (w * sc) / 2;
    const cz = s.lot + dir * ((d * sc) / 2);
    const m = new THREE.Matrix4().makeRotationY(faceRot).scale(new THREE.Vector3(sc, sc, sc)).setPosition(cx, 0, cz);
    place(name, m);
    addBoxCollider(new THREE.Vector3(cx, (h * sc) / 2, cz), new THREE.Vector3(w * sc, h * sc, d * sc));
    x += w * sc + 0.6;
  }
}

export function buildCity(scene: THREE.Scene) {
  const r = rng(42);
  const placements = new Map<string, THREE.Matrix4[]>();
  const place = (name: string, m: THREE.Matrix4) => { if (!placements.has(name)) placements.set(name, []); placements.get(name)!.push(m); };
  placeRow(r, place, 'near', NEAR_RESERVED);
  placeRow(r, place, 'far', FAR_RESERVED);

  // Street lamps along both roads (bulb arm hangs over the road)
  for (let x = WORLD.xMin + 8; x < WORLD.bridge.x - 8; x += 18) {
    for (const [z, rot] of [[WORLD.near.walk[0] + 0.6, Math.PI], [WORLD.near.promenade[1] + 0.6, 0], [WORLD.far.walk[1] - 0.6, 0], [WORLD.far.promenade[0] - 0.6, Math.PI]] as [number, number][]) {
      place('lamp', new THREE.Matrix4().makeRotationY(rot).setPosition(x, 0, z));
      addBoxCollider(new THREE.Vector3(x, 2.5, z), new THREE.Vector3(0.4, 5, 0.4));
    }
  }

  // Palms on the promenades and islands
  const palmSpots: [number, number][] = [];
  for (let x = WORLD.xMin + 17; x < WORLD.bridge.x - 10; x += 36) palmSpots.push([x, 3], [x + 9, -224]);
  palmSpots.push([-80, -95], [-58, -118], [-85, -112], [55, -138], [66, -146], [62, -132]);
  for (const [x, z] of palmSpots) {
    place('palm', new THREE.Matrix4().makeRotationY(r() * Math.PI * 2).setPosition(x, 0, z));
    addBoxCollider(new THREE.Vector3(x, 2, z), new THREE.Vector3(0.6, 4, 0.6));
  }

  for (const [name, mats] of placements) scene.add(instancedModel(name, mats));

  // Piers (model extends toward +Z from its origin)
  for (const [x, z, rot] of [[-20, 0, Math.PI], [20, -220, 0], [-70, -83, 0]] as [number, number, number][]) {
    const p = bakedModel('pier');
    p.position.set(x, 0, z);
    p.rotation.y = rot;
    scene.add(p);
  }

  // Bridge across the east end of the bay
  const bridge = bakedModel('bridge');
  bridge.position.set(WORLD.bridge.x, 0.05, (WORLD.bridge.z0 + WORLD.bridge.z1) / 2);
  scene.add(bridge);
}

/** Far-away silhouettes beyond the far shore: cheap flat shapes in the fog, like the screensaver's back layer. */
export function buildSkyline(scene: THREE.Scene) {
  const r = rng(99);
  const mat = flat(PALETTE.silhouette, { fog: false });
  for (let x = -1100; x < 1100; x += 16 + r() * 22) {
    const h = 40 + r() * 140;
    const w = 14 + r() * 24;
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 10), mat);
    b.position.set(x, h / 2 - 1, -700 - r() * 80);
    scene.add(b);
  }
  // Rolling hills behind the near shore so looking back is not empty
  const hill = flat(0x24164e, { fog: false });
  for (let x = -900; x < 900; x += 140) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(120 + r() * 60, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), hill);
    m.scale.y = 0.35;
    m.position.set(x, 0, 420 + r() * 60);
    scene.add(m);
  }
}
