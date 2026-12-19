import * as THREE from 'three';
import { PALETTE } from '../config';
import { flat } from '../engine/materials';
import { bakedModel } from '../engine/models';
import { addBoxCollider } from './colliders';
import { WORLD, ISLANDS } from './layout';

// Landmarks are Blender models (assets/blender/build_assets.py). Animated parts are looked up by node name.
export interface Landmark { id: string; object: THREE.Object3D; update?: (t: number) => void; }

export const LANDMARK_MODELS = ['clock_tower', 'phone_box', 'rain_bench', 'trash_cans', 'ape_tower', 'saucer', 'harbor_boat', 'fin', 'volcano', 'robot'];
const N = WORLD.near, F = WORLD.far;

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
    const g = put(scene, 'clock_tower', ['hoverboard'], v(-110, 0, N.lot + 7.5), Math.PI);
    const board = node(g, 'hoverboard');
    const y0 = board.position.y;
    addBoxCollider(v(-110, 6, N.lot + 7.5), v(30, 12, 14));
    out.push({ id: 'clock-tower', object: g, update: (t) => { board.position.y = y0 + Math.sin(t * 2) * 0.15; board.rotation.z = Math.sin(t * 1.3) * 0.05; } });
  }

  // Ringing booth, left sidewalk, facing the road
  {
    const g = put(scene, 'phone_box', ['bell', 'handset'], v(4, 0, N.walk[0] + 2), Math.PI);
    const light = node(g, 'bell');
    const handset = node(g, 'handset');
    const hy = handset.position.y;
    addBoxCollider(v(4, 1.5, N.walk[0] + 2), v(1.6, 3, 1.6));
    out.push({ id: 'phone-box', object: g, update: (t) => { const ring = Math.sin(t * 0.7) > 0.3; light.visible = ring && Math.sin(t * 18) > 0; handset.position.y = hy + (ring ? Math.abs(Math.sin(t * 30)) * 0.03 : 0); } });
  }

  // Rainy day bench, right sidewalk
  {
    const g = put(scene, 'rain_bench', ['umbrella'], v(10, 0, 4), Math.PI);
    const um = node(g, 'umbrella');
    out.push({ id: 'rain-bench', object: g, update: (t) => { um.rotation.x = Math.sin(t * 1.3) * 0.08; } });
  }

  // Alley lurkers in the side alley
  {
    const g = put(scene, 'trash_cans', ['eyes0', 'eyes1', 'eyes2'], v(70, 0, N.lot + 8), Math.PI);
    const eyes = [0, 1, 2].map((i) => node(g, 'eyes' + i));
    const base = eyes.map((e) => e.position.y);
    addBoxCollider(v(70, 0.6, N.lot + 8), v(4, 1.2, 1.2));
    out.push({ id: 'alley-lurkers', object: g, update: (t) => {
      eyes.forEach((e, i) => { e.position.y = base[i] - 0.25 + Math.max(0, Math.sin(t * 1.5 + i * 2)) * 0.45; });
    } });
  }

  // Ape on a far skyline tower swatting at biplanes
  {
    const g = put(scene, 'ape_tower', ['ape', 'plane0', 'plane1', 'plane2'], v(60, 0, F.lot - 7.5));
    addBoxCollider(v(60, 85, F.lot - 7.5), v(16, 170, 14));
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
    const g = put(scene, 'saucer', ['cow', 'beam'], v(-56, 48, -114));
    const cow = node(g, 'cow');
    const beam = node(g, 'beam') as THREE.Mesh;
    if (beam.isMesh) beam.material = flat(PALETTE.neon, { transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide });
    out.push({ id: 'cow-abduction', object: g, update: (t) => {
      g.position.y = 48 + Math.sin(t * 0.8) * 2;
      g.rotation.y = t * 0.2;
      const k = (t * 0.15) % 1;
      cow.position.y = -38 + k * 34; cow.rotation.x = t; cow.visible = k < 0.95;
    } });
  }

  // Boat chased by a fin in the harbor
  {
    const rock = ISLANDS.find((i) => i.name === 'rock')!;
    const boat = put(scene, 'harbor_boat', [], v(rock.x, 0, rock.z));
    const fin = put(scene, 'fin', [], v(rock.x, 0, rock.z));
    out.push({ id: 'water-fin', object: fin, update: (t) => {
      const a = t * 0.35;
      boat.position.set(rock.x + Math.cos(a) * 22, -0.3, rock.z + Math.sin(a) * 22); boat.rotation.y = -a;
      const b = a - 0.35;
      fin.position.set(rock.x + Math.cos(b) * 22, -0.5, rock.z + Math.sin(b) * 22); fin.rotation.y = -b;
    } });
  }

  // Volcano on the far shore, with drifting smoke
  {
    const g = put(scene, 'volcano', [], v(-250, 0, -480));
    const smokeMat = flat(0x6a3a7a, { fog: false, transparent: true, opacity: 0.6 });
    const smoke = Array.from({ length: 5 }, () => { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(10, 1), smokeMat); g.add(s); return s; });
    out.push({ id: 'volcano', object: g, update: (t) => {
      smoke.forEach((s, i) => { const k = (t * 0.08 + i / 5) % 1; s.position.set(Math.sin(i) * 8, 118 + k * 80, 0); s.scale.setScalar(0.6 + k * 1.6); });
    } });
  }

  // Big robot on the far shore
  {
    const g = put(scene, 'robot', ['eye', 'antenna_tip'], v(170, 0, -400), -0.3);
    const eye = node(g, 'eye');
    const tip = node(g, 'antenna_tip');
    out.push({ id: 'big-robot', object: g, update: (t) => { eye.visible = Math.sin(t * 0.5) > -0.8; tip.visible = Math.sin(t * 4) > 0; } });
  }

  // Movie palace and diner on Main Street
  {
    const g = put(scene, 'theater', [], v(-40, 0, N.lot + 8), Math.PI);
    addBoxCollider(v(-40, 8, N.lot + 8), v(18, 16, 16));
    addBoxCollider(v(-40, 1.2, N.lot - 0.9), v(1.6, 2.4, 1.4));
    out.push({ id: 'theater', object: g });
  }
  {
    const g = put(scene, 'diner', [], v(30, 0, N.lot + 4.5), Math.PI);
    addBoxCollider(v(30, 2.5, N.lot + 4.5), v(16, 5, 8));
    out.push({ id: 'diner', object: g });
  }
  // Lighthouse on its island, beam sweeping the bay
  {
    const isl = ISLANDS.find((i) => i.name === 'lighthouse')!;
    const g = put(scene, 'lighthouse', ['beam_pivot'], v(isl.x - 8, 0, isl.z - 6));
    const pivot = node(g, 'beam_pivot');
    const beam = pivot.children[0] as THREE.Mesh | undefined;
    if (beam?.isMesh) beam.material = flat(0xffe08a, { transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide });
    addBoxCollider(v(isl.x - 8, 6, isl.z - 6), v(8, 12, 8));
    out.push({ id: 'lighthouse', object: g, update: (t) => { pivot.rotation.y = t * 0.6; } });
  }
  // The bridge itself is a discovery: reach its middle
  {
    const o = new THREE.Object3D();
    o.position.set(WORLD.bridge.x, 0, -110);
    scene.add(o);
    out.push({ id: 'bridge', object: o });
  }

  return out;
}
