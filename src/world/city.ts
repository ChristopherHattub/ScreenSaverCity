import * as THREE from 'three';
import { PALETTE } from '../config';
import { toon, flat } from '../engine/materials';
import { addBoxCollider } from './colliders';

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

/** Art Deco block: stacked setbacks, fins, a crown, lit windows. */
function decoBuilding(r: () => number, w: number, d: number, h: number, color: number): THREE.Group {
  const g = new THREE.Group();
  const tiers = 1 + Math.floor(r() * 3);
  let y = 0, cw = w, cd = d, th = h * (tiers === 1 ? 1 : 0.6);
  for (let t = 0; t < tiers; t++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(cw, th, cd), toon(color));
    b.position.y = y + th / 2;
    g.add(b);
    // trim band at top of each tier
    const trim = new THREE.Mesh(new THREE.BoxGeometry(cw + 0.3, 0.4, cd + 0.3), toon(PALETTE.trim));
    trim.position.y = y + th;
    g.add(trim);
    y += th;
    cw *= 0.7; cd *= 0.7; th = (h - y) > 2 ? Math.max(3, (h * 0.4) / tiers) : 2;
  }
  // crown spire
  if (r() > 0.5) {
    const sp = new THREE.Mesh(new THREE.ConeGeometry(Math.min(cw, cd) * 0.35, 4 + r() * 6, 4), toon(PALETTE.trim));
    sp.position.y = y + 2;
    g.add(sp);
  }
  // vertical fins on the street face
  const fins = 2 + Math.floor(r() * 3);
  for (let i = 0; i < fins; i++) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.35, h * 0.55, 0.5), toon(PALETTE.trim));
    f.position.set(-w / 2 + (w / (fins + 1)) * (i + 1), h * 0.3, d / 2 + 0.2);
    g.add(f);
  }
  g.userData.height = y;
  return g;
}

export function buildStreet(scene: THREE.Scene) {
  const r = rng(42);
  const colors = [PALETTE.bldA, PALETTE.bldB, PALETTE.bldC, PALETTE.bldD];
  const winGeo = new THREE.PlaneGeometry(0.9, 1.2);
  const windows: THREE.Matrix4[] = [];
  const { halfWalk, zMin, zMax } = STREET;

  for (const side of [-1, 1]) {
    let z = zMin;
    while (z < zMax) {
      const w = 10 + r() * 8;
      const d = 12 + r() * 8;
      const h = 10 + r() * 30;
      // Leave a gap for landmarks at the north end and the plaza
      const cz = z + w / 2;
      if (Math.abs(cz - 0) < 7 && side === 1) { z += 14; continue; } // side alley
      const b = decoBuilding(r, w, d, h, colors[Math.floor(r() * colors.length)]);
      b.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
      const cx = side * (halfWalk + d / 2 + 0.5);
      b.position.set(cx, 0, cz);
      scene.add(b);
      addBoxCollider(new THREE.Vector3(cx, h / 2, cz), new THREE.Vector3(d, h, w));

      // windows on the street-facing facade
      const faceX = side * (halfWalk + 0.45);
      const cols = Math.floor((w - 2) / 2.2);
      const rows = Math.floor((h * 0.6 - 3) / 2.6);
      for (let ry = 0; ry < rows; ry++) {
        for (let cxI = 0; cxI < cols; cxI++) {
          if (r() < 0.35) continue; // some windows dark
          const m = new THREE.Matrix4();
          m.makeRotationY(side === -1 ? Math.PI / 2 : -Math.PI / 2);
          m.setPosition(faceX, 4 + ry * 2.6, z + 1.5 + cxI * 2.2);
          windows.push(m);
        }
      }
      z += w + 0.5;
    }
  }
  const inst = new THREE.InstancedMesh(winGeo, flat(PALETTE.window), windows.length);
  windows.forEach((m, i) => inst.setMatrixAt(i, m));
  scene.add(inst);

  // Street lamps
  for (let z = zMin + 5; z < zMax; z += 18) {
    for (const s of [-1, 1]) {
      const lamp = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 5, 6), toon(PALETTE.trim));
      pole.position.y = 2.5;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), flat(PALETTE.window));
      bulb.position.y = 5.1;
      lamp.add(pole, bulb);
      lamp.position.set(s * 7, 0, z);
      scene.add(lamp);
      addBoxCollider(new THREE.Vector3(s * 7, 2.5, z), new THREE.Vector3(0.3, 5, 0.3));
    }
  }

  // North boundary
  addBoxCollider(new THREE.Vector3(0, 5, zMax + 22), new THREE.Vector3(80, 10, 2));
  // East/west limits beyond the buildings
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
