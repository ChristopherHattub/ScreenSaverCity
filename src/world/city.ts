import * as THREE from 'three';
import { PALETTE } from '../config';
import { toon, flat } from '../engine/materials';
import { addBoxCollider } from './colliders';
import { instancedModel } from '../engine/models';

// Deterministic RNG so the city is identical on every load.
function rng(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export const STREET = { halfRoad: 6, halfWalk: 10, zMin: -90, zMax: 90 };

export function buildSky(scene: THREE.Scene) {
  const geo = new THREE.SphereGeometry(900, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color(PALETTE.skyTop) },
      bottom: { value: new THREE.Color(PALETTE.skyBottom) },
    },
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
    fragmentShader: `uniform vec3 top; uniform vec3 bottom; varying vec3 vP;
      void main(){ float h = clamp(normalize(vP).y*1.6+0.15,0.0,1.0); gl_FragColor = vec4(mix(bottom, top, h),1.0);} `,
  });
  scene.add(new THREE.Mesh(geo, mat));

  // Stars
  const r = rng(7);
  const pts: number[] = [];
  for (let i = 0; i < 400; i++) {
    const a = r() * Math.PI * 2, e = 0.25 + r() * 1.1;
    pts.push(Math.cos(a) * Math.cos(e) * 800, Math.sin(e) * 800, Math.sin(a) * Math.cos(e) * 800);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, fog: false })));

  // Moon
  const moon = new THREE.Mesh(new THREE.CircleGeometry(30, 32), flat(0xfff1d6, { fog: false }));
  moon.position.set(-250, 330, -700);
  moon.lookAt(0, 0, 0);
  scene.add(moon);
}

export function buildGround(scene: THREE.Scene) {
  const { halfRoad, halfWalk, zMin, zMax } = STREET;
  const len = zMax - zMin + 40;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), toon(PALETTE.ground));
  ground.rotation.x = -Math.PI / 2;
  ground.position.z = 0;
  scene.add(ground);

  const road = new THREE.Mesh(new THREE.PlaneGeometry(halfRoad * 2, len), toon(PALETTE.road));
  road.rotation.x = -Math.PI / 2;
  road.position.y = 0.01;
  scene.add(road);

  for (const s of [-1, 1]) {
    const walk = new THREE.Mesh(new THREE.BoxGeometry(halfWalk - halfRoad, 0.2, len), toon(PALETTE.sidewalk));
    walk.position.set(s * (halfRoad + (halfWalk - halfRoad) / 2), 0.1, 0);
    scene.add(walk);
  }

  // Lane dashes
  const dashGeo = new THREE.PlaneGeometry(0.25, 2.5);
  const dashes = new THREE.InstancedMesh(dashGeo, flat(PALETTE.window), Math.floor(len / 6));
  const m = new THREE.Matrix4();
  for (let i = 0; i < dashes.count; i++) {
    m.makeRotationX(-Math.PI / 2).setPosition(0, 0.02, zMin - 20 + i * 6);
    dashes.setMatrixAt(i, m);
  }
  scene.add(dashes);

  // Harbor water past the south plaza
  const water = new THREE.Mesh(new THREE.PlaneGeometry(2000, 900), flat(PALETTE.water));
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, -0.6, zMin - 30 - 450);
  scene.add(water);
  // Seawall collider so the player can't walk into the bay
  addBoxCollider(new THREE.Vector3(0, 1, zMin - 31), new THREE.Vector3(300, 2, 2));
  const rail = new THREE.Mesh(new THREE.BoxGeometry(260, 0.8, 0.4), toon(PALETTE.trim));
  rail.position.set(0, 0.4, zMin - 30);
  scene.add(rail);
}

// Blender building variants: [name, width (along street), depth, height]. Mirrors BUILDINGS in assets/blender/build_assets.py.
const VARIANTS: [string, number, number, number][] = [
  ['deco_a', 12, 14, 22], ['deco_b', 14, 16, 34], ['deco_c', 10, 12, 14],
  ['deco_d', 16, 14, 26], ['deco_e', 12, 16, 40], ['deco_f', 14, 12, 18],
];
export const STREET_MODELS = [...VARIANTS.map((v) => v[0]), 'lamp'];

export function buildStreet(scene: THREE.Scene) {
  const r = rng(42);
  const { halfWalk, zMin, zMax } = STREET;
  const placements = new Map<string, THREE.Matrix4[]>();
  const place = (name: string, m: THREE.Matrix4) => { if (!placements.has(name)) placements.set(name, []); placements.get(name)!.push(m); };

  for (const side of [-1, 1]) {
    let z = zMin;
    let last = -1;
    while (z < zMax) {
      let vi = Math.floor(r() * VARIANTS.length);
      if (vi === last) vi = (vi + 1) % VARIANTS.length;
      last = vi;
      const [name, w, d, h] = VARIANTS[vi];
      const cz = z + w / 2;
      if (side === 1 && Math.abs(cz) < 8) { z += 14; continue; } // side alley for the trash-can egg
      const cx = side * (halfWalk + d / 2 + 0.5);
      const m = new THREE.Matrix4().makeRotationY(side === -1 ? Math.PI / 2 : -Math.PI / 2).setPosition(cx, 0, cz);
      place(name, m);
      addBoxCollider(new THREE.Vector3(cx, h / 2, cz), new THREE.Vector3(d, h, w));
      z += w + 0.6;
    }
  }

  // Street lamps, bulb arm hanging over the road
  for (let z = zMin + 5; z < zMax; z += 18) {
    for (const s of [-1, 1]) {
      place('lamp', new THREE.Matrix4().makeRotationY(s === -1 ? Math.PI / 2 : -Math.PI / 2).setPosition(s * 7.5, 0.2, z));
      addBoxCollider(new THREE.Vector3(s * 7.5, 2.5, z), new THREE.Vector3(0.4, 5, 0.4));
    }
  }

  for (const [name, mats] of placements) scene.add(instancedModel(name, mats));

  // North boundary + east/west limits
  addBoxCollider(new THREE.Vector3(0, 5, zMax + 22), new THREE.Vector3(80, 10, 2));
  addBoxCollider(new THREE.Vector3(-60, 5, 0), new THREE.Vector3(2, 10, 300));
  addBoxCollider(new THREE.Vector3(60, 5, 0), new THREE.Vector3(2, 10, 300));
}

/** Far-shore silhouettes: cheap flat shapes that fade into the fog like the screensaver's back layers. */
export function buildSkyline(scene: THREE.Scene) {
  const r = rng(99);
  const mat = flat(PALETTE.silhouette, { fog: false });
  const g = new THREE.Group();
  for (let x = -700; x < 700; x += 14 + r() * 20) {
    const h = 30 + r() * 120;
    const w = 12 + r() * 22;
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 10), mat);
    b.position.set(x, h / 2 - 1, -620 - r() * 60);
    g.add(b);
  }
  scene.add(g);
}
