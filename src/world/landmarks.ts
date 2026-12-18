import * as THREE from 'three';
import { PALETTE } from '../config';
import { toon, flat } from '../engine/materials';
import { addBoxCollider } from './colliders';

// Placeholder primitives. Each will be replaced by a Blender-made .glb with the same id.
export interface Landmark { id: string; object: THREE.Object3D; update?: (t: number) => void; }

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function box(w: number, h: number, d: number, color: number, flatShade = false) {
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), flatShade ? flat(color) : toon(color));
}

export function buildLandmarks(scene: THREE.Scene): Landmark[] {
  const out: Landmark[] = [];

  // Clock tower courthouse at the north end of Main Street
  {
    const g = new THREE.Group();
    const hall = box(30, 12, 14, PALETTE.bldC); hall.position.y = 6; g.add(hall);
    for (let i = -2; i <= 2; i++) { const c = box(1.2, 10, 1.2, PALETTE.trim); c.position.set(i * 5, 5, 7.5); g.add(c); }
    const tower = box(7, 16, 7, PALETTE.bldA); tower.position.y = 20; g.add(tower);
    const face = new THREE.Mesh(new THREE.CircleGeometry(2.6, 24), flat(0xfff1d6)); face.position.set(0, 22, 3.55); g.add(face);
    const hand1 = box(0.25, 2, 0.1, PALETTE.trim, true); hand1.position.set(0, 22.8, 3.6); g.add(hand1);
    const hand2 = box(0.25, 1.4, 0.1, PALETTE.trim, true); hand2.position.set(0.5, 22.2, 3.6); hand2.rotation.z = -1; g.add(hand2);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(5.5, 6, 4), toon(PALETTE.trim)); roof.position.y = 31; roof.rotation.y = Math.PI / 4; g.add(roof);
    const steps = box(14, 1, 4, PALETTE.sidewalk); steps.position.set(0, 0.5, 9); g.add(steps);
    const board = box(1.6, 0.15, 0.5, PALETTE.neon, true); board.position.set(2, 1.2, 9); g.add(board);
    g.position.set(0, 0, 104);
    scene.add(g);
    addBoxCollider(v(0, 6, 104), v(30, 12, 14));
    out.push({ id: 'clock-tower', object: g, update: (t) => { board.position.y = 1.4 + Math.sin(t * 2) * 0.15; } });
  }

  // Blue phone box
  {
    const g = new THREE.Group();
    const body = box(1.4, 2.8, 1.4, 0x1f4fbf); body.position.y = 1.4; g.add(body);
    const top = box(1.5, 0.3, 1.5, 0x163a8c); top.position.y = 2.95; g.add(top);
    const light = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), flat(0xffffff)); light.position.y = 3.25; g.add(light);
    for (const s of [-1, 1]) for (const yy of [1.8, 1.2]) {
      const w = box(0.45, 0.45, 0.05, PALETTE.window, true); w.position.set(s * 0.32, yy + 0.3, 0.71); g.add(w);
    }
    g.position.set(-8.5, 0.2, 80);
    scene.add(g);
    addBoxCollider(v(-8.5, 1.5, 80), v(1.4, 3, 1.4));
    out.push({ id: 'phone-box', object: g, update: (t) => { light.visible = Math.sin(t * 3) > 0; } });
  }

  // Rainy day bench: bench + umbrella hooked on a lamp
  {
    const g = new THREE.Group();
    const seat = box(3, 0.2, 0.8, 0xffffff); seat.position.y = 0.6; g.add(seat);
    const back = box(3, 0.8, 0.15, 0xffffff); back.position.set(0, 1.1, -0.35); g.add(back);
    for (const s of [-1, 1]) { const l = box(0.15, 0.6, 0.7, PALETTE.trim); l.position.set(s * 1.3, 0.3, 0); g.add(l); }
    const um = new THREE.Mesh(new THREE.ConeGeometry(1, 0.6, 8, 1, true), toon(0x222233)); um.position.set(2.3, 2.6, 0); g.add(um);
    const handle = box(0.06, 1.4, 0.06, 0x222233); handle.position.set(2.3, 1.9, 0); g.add(handle);
    g.rotation.y = -Math.PI / 2;
    g.position.set(8.8, 0.2, 31);
    scene.add(g);
    out.push({ id: 'rain-bench', object: g, update: (t) => { um.rotation.z = Math.sin(t * 1.3) * 0.1; } });
  }

  // Alley lurkers: three trash cans with eyes that peek out
  {
    const g = new THREE.Group();
    const eyes: THREE.Object3D[] = [];
    for (let i = 0; i < 3; i++) {
      const can = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.45, 1.1, 10), toon(0x5a6a7a)); can.position.set(i * 1.3, 0.55, 0); g.add(can);
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.1, 10), toon(0x6a7a8a)); lid.position.set(i * 1.3, 1.15, 0); g.add(lid);
      const e = new THREE.Group();
      for (const s of [-1, 1]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 4), flat(0x9dff7a)); eye.position.set(s * 0.12, 0, 0.42); e.add(eye); }
      e.position.set(i * 1.3, 1.0, 0); g.add(e); eyes.push(e);
    }
    g.position.set(13, 0, -2);
    g.rotation.y = -Math.PI / 2;
    scene.add(g);
    out.push({ id: 'alley-lurkers', object: g, update: (t) => { eyes.forEach((e, i) => { e.position.y = 1.0 + Math.max(0, Math.sin(t * 1.5 + i * 2)) * 0.3; }); } });
  }

  // Ape on a far skyline tower, swatting at circling biplanes
  {
    const g = new THREE.Group();
    const tower = box(16, 170, 14, PALETTE.silhouette, true); tower.position.y = 85; g.add(tower);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(4, 30, 4), flat(PALETTE.silhouette)); spire.position.y = 185; g.add(spire);
    const ape = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(6, 8, 6), flat(0x1c0d2e)); body.scale.set(1, 1.3, 0.9); ape.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(3.5, 8, 6), flat(0x1c0d2e)); head.position.y = 9; ape.add(head);
    const arm = box(2.5, 12, 2.5, 0x1c0d2e, true); arm.geometry.translate(0, 6, 0); arm.position.set(5, 4, 0); ape.add(arm);
    ape.position.set(0, 196, 6); g.add(ape);
    const planes: THREE.Object3D[] = [];
    for (let i = 0; i < 3; i++) { const p = box(6, 1, 2, 0x1c0d2e, true); g.add(p); planes.push(p); }
    g.position.set(140, 0, -560);
    scene.add(g);
    out.push({ id: 'giant-ape', object: ape, update: (t) => {
      arm.rotation.z = -0.4 + Math.sin(t * 2) * 0.8;
      planes.forEach((p, i) => { const a = t * 0.4 + (i * Math.PI * 2) / 3; p.position.set(Math.cos(a) * 40, 210 + Math.sin(a * 2) * 6, Math.sin(a) * 40); p.rotation.y = -a; });
    } });
  }

  // Saucer abducting a cow over the bay
  {
    const g = new THREE.Group();
    const saucer = new THREE.Mesh(new THREE.SphereGeometry(10, 16, 6), toon(0xbfc7d6)); saucer.scale.set(1, 0.25, 1); g.add(saucer);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(4, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), flat(PALETTE.neon)); dome.position.y = 1.5; g.add(dome);
    const beam = new THREE.Mesh(new THREE.ConeGeometry(7, 40, 16, 1, true), flat(PALETTE.neon, { transparent: true, opacity: 0.25, depthWrite: false })); beam.position.y = -20; g.add(beam);
    const cow = new THREE.Group();
    const cb = box(3, 1.8, 1.6, 0xffffff); cow.add(cb);
    const spot = box(1, 1.82, 1.62, 0x111111); spot.position.x = 0.5; cow.add(spot);
    const ch = box(1, 1, 1, 0xffffff); ch.position.set(1.8, 0.5, 0); cow.add(ch);
    g.add(cow);
    g.position.set(-70, 55, -220);
    scene.add(g);
    out.push({ id: 'cow-abduction', object: g, update: (t) => {
      g.position.y = 55 + Math.sin(t * 0.8) * 2;
      const k = (t * 0.15) % 1; cow.position.y = -38 + k * 34; cow.rotation.z = t; cow.visible = k < 0.95;
    } });
  }

  // Fin circling in the harbor
  {
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.4, 3), toon(0x4a5a72));
    scene.add(fin);
    const boat = box(4, 1, 1.8, 0xffffff); scene.add(boat);
    out.push({ id: 'water-fin', object: fin, update: (t) => {
      const a = t * 0.35;
      boat.position.set(Math.cos(a) * 30, -0.2, -160 + Math.sin(a) * 18); boat.rotation.y = -a;
      const b = a - 0.35;
      fin.position.set(Math.cos(b) * 30, 0.4, -160 + Math.sin(b) * 18); fin.rotation.y = -b;
    } });
  }

  // Volcano on the far shore
  {
    const g = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.ConeGeometry(90, 120, 8, 1, true), flat(0x3a1a52)); cone.position.y = 55; g.add(cone);
    const glow = new THREE.Mesh(new THREE.CircleGeometry(22, 16), flat(0xff7a3c, { fog: false })); glow.rotation.x = -Math.PI / 2; glow.position.y = 113; g.add(glow);
    const smoke: THREE.Mesh[] = [];
    for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(10, 8, 6), flat(0x6a3a7a, { fog: false, transparent: true, opacity: 0.6 })); g.add(s); smoke.push(s); }
    g.position.set(-260, 0, -680);
    scene.add(g);
    out.push({ id: 'volcano', object: g, update: (t) => {
      smoke.forEach((s, i) => { const k = ((t * 0.08) + i / 5) % 1; s.position.set(Math.sin(i) * 8, 120 + k * 80, 0); s.scale.setScalar(0.6 + k * 1.6); });
    } });
  }

  // Big robot on the far shore
  {
    const g = new THREE.Group();
    const c = 0x24123a;
    const torso = box(26, 34, 14, c, true); torso.position.y = 70; g.add(torso);
    const head = box(14, 12, 12, c, true); head.position.y = 94; g.add(head);
    const eye = box(10, 2, 1, PALETTE.neon, true); eye.position.set(0, 95, 6.2); g.add(eye);
    for (const s of [-1, 1]) {
      const leg = box(8, 54, 8, c, true); leg.position.set(s * 8, 27, 0); g.add(leg);
      const arm = box(6, 32, 6, c, true); arm.position.set(s * 17, 66, 0); g.add(arm);
    }
    g.position.set(330, 0, -700);
    g.rotation.y = -0.4;
    scene.add(g);
    out.push({ id: 'big-robot', object: g, update: (t) => { eye.visible = Math.sin(t * 0.5) > -0.8; } });
  }

  return out;
}
