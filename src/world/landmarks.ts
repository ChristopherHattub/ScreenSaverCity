import * as THREE from 'three';
import { PALETTE } from '../config';
import { flat } from '../engine/materials';
import { bakedModel } from '../engine/models';
import { addBoxCollider } from './colliders';

// Landmarks are Blender models (assets/blender/build_assets.py). Animated parts are looked up by node name.
export interface Landmark { id: string; object: THREE.Object3D; update?: (t: number) => void; }

export const LANDMARK_MODELS = ['clock_tower', 'phone_box', 'rain_bench', 'trash_cans', 'ape_tower', 'saucer', 'harbor_boat', 'fin', 'volcano', 'robot'];

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const node = (g: THREE.Object3D, n: string) => g.getObjectByName(n) ?? new THREE.Object3D();

function put(scene: THREE.Scene, name: string, keep: string[], pos: THREE.Vector3, rotY = 0) {
  const g = bakedModel(name, keep);
  g.position.copy(pos);
  g.rotation.y = rotY;
  scene.add(g);
  return g;
}

export function buildLandmarks(scene: THREE.Scene): Landmark[] {
  const out: Landmark[] = [];

  // Clock tower courthouse, north end, facing down Main Street
  {
    const g = put(scene, 'clock_tower', ['hoverboard'], v(0, 0, 104), Math.PI);
    const board = node(g, 'hoverboard');
    const y0 = board.position.y;
    addBoxCollider(v(0, 6, 104), v(30, 12, 14));
    out.push({ id: 'clock-tower', object: g, update: (t) => { board.position.y = y0 + Math.sin(t * 2) * 0.15; board.rotation.z = Math.sin(t * 1.3) * 0.05; } });
  }

  // Ringing booth, left sidewalk, facing the road
  {
    const g = put(scene, 'phone_box', ['bell', 'handset'], v(-8.6, 0.2, 80), Math.PI / 2);
    const light = node(g, 'bell');
    const handset = node(g, 'handset');
    const hy = handset.position.y;
    addBoxCollider(v(-8.6, 1.5, 80), v(1.6, 3, 1.6));
    out.push({ id: 'phone-box', object: g, update: (t) => { const ring = Math.sin(t * 0.7) > 0.3; light.visible = ring && Math.sin(t * 18) > 0; handset.position.y = hy + (ring ? Math.abs(Math.sin(t * 30)) * 0.03 : 0); } });
  }

  // Rainy day bench, right sidewalk
  {
    const g = put(scene, 'rain_bench', ['umbrella'], v(8.9, 0.2, 31), -Math.PI / 2);
    const um = node(g, 'umbrella');
    out.push({ id: 'rain-bench', object: g, update: (t) => { um.rotation.x = Math.sin(t * 1.3) * 0.08; } });
  }

  // Alley lurkers in the side alley
  {
    const g = put(scene, 'trash_cans', ['eyes0', 'eyes1', 'eyes2'], v(14, 0, 0), -Math.PI / 2);
    const eyes = [0, 1, 2].map((i) => node(g, 'eyes' + i));
    const base = eyes.map((e) => e.position.y);
    addBoxCollider(v(14, 0.6, 0), v(1.2, 1.2, 4));
    out.push({ id: 'alley-lurkers', object: g, update: (t) => {
      eyes.forEach((e, i) => { e.position.y = base[i] - 0.25 + Math.max(0, Math.sin(t * 1.5 + i * 2)) * 0.45; });
    } });
  }

  // Ape on a far skyline tower swatting at biplanes
  {
    const g = put(scene, 'ape_tower', ['ape', 'plane0', 'plane1', 'plane2'], v(140, 0, -560));
    const ape = node(g, 'ape');
    const arm = node(g, 'ape_arm');
    const planes = [0, 1, 2].map((i) => node(g, 'plane' + i));
    out.push({ id: 'giant-ape', object: ape, update: (t) => {
      arm.rotation.z = -0.3 + Math.sin(t * 2) * 0.7;
      ape.rotation.y = Math.sin(t * 0.3) * 0.3;
      planes.forEach((p, i) => {
        const a = t * 0.4 + (i * Math.PI * 2) / 3;
        p.position.set(Math.cos(a) * 40, 205 + Math.sin(a * 2) * 6, Math.sin(a) * 40);
        p.rotation.y = -a - Math.PI / 2;
      });
    } });
  }

  // Saucer abducting a cow over the bay
  {
    const g = put(scene, 'saucer', ['cow', 'beam'], v(-70, 55, -220));
    const cow = node(g, 'cow');
    const beam = node(g, 'beam') as THREE.Mesh;
    if (beam.isMesh) beam.material = flat(PALETTE.neon, { transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide });
    out.push({ id: 'cow-abduction', object: g, update: (t) => {
      g.position.y = 55 + Math.sin(t * 0.8) * 2;
      g.rotation.y = t * 0.2;
      const k = (t * 0.15) % 1;
      cow.position.y = -38 + k * 34; cow.rotation.x = t; cow.visible = k < 0.95;
    } });
  }

  // Boat chased by a fin in the harbor
  {
    const boat = put(scene, 'harbor_boat', [], v(0, 0, -160));
    const fin = put(scene, 'fin', [], v(0, 0, -160));
    out.push({ id: 'water-fin', object: fin, update: (t) => {
      const a = t * 0.35;
      boat.position.set(Math.cos(a) * 30, -0.3, -160 + Math.sin(a) * 18); boat.rotation.y = -a;
      const b = a - 0.35;
      fin.position.set(Math.cos(b) * 30, -0.5, -160 + Math.sin(b) * 18); fin.rotation.y = -b;
    } });
  }

  // Volcano on the far shore, with drifting smoke
  {
    const g = put(scene, 'volcano', [], v(-260, 0, -680));
    const smokeMat = flat(0x6a3a7a, { fog: false, transparent: true, opacity: 0.6 });
    const smoke = Array.from({ length: 5 }, () => { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(10, 1), smokeMat); g.add(s); return s; });
    out.push({ id: 'volcano', object: g, update: (t) => {
      smoke.forEach((s, i) => { const k = (t * 0.08 + i / 5) % 1; s.position.set(Math.sin(i) * 8, 118 + k * 80, 0); s.scale.setScalar(0.6 + k * 1.6); });
    } });
  }

  // Big robot on the far shore
  {
    const g = put(scene, 'robot', ['eye', 'antenna_tip'], v(330, 0, -700), -0.4);
    const eye = node(g, 'eye');
    const tip = node(g, 'antenna_tip');
    out.push({ id: 'big-robot', object: g, update: (t) => { eye.visible = Math.sin(t * 0.5) > -0.8; tip.visible = Math.sin(t * 4) > 0; } });
  }

  return out;
}
