import * as THREE from 'three';
import { CAR_COLORS } from '../config';
import { bakedModel } from '../engine/models';
import { resolveCircle } from '../world/colliders';
import { isLand, isWater, groundHeight, WORLD } from '../world/layout';
import type { Input } from '../engine/input';

export type VehicleKind = 'car' | 'boat';

function paint(obj: THREE.Object3D, color: number) {
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && (m.material as THREE.Material).name === 'paint') {
      const mat = (m.material as THREE.MeshToonMaterial).clone();
      mat.color.setHex(color);
      m.material = mat;
    }
  });
}

/** A drivable car or boat. Forward is -Z in local space (models face +Z, so they are turned around inside the root). */
export class Vehicle {
  root = new THREE.Group();
  pos: THREE.Vector3;
  speed = 0;
  wheels: THREE.Object3D[] = [];
  readonly radius: number;
  readonly seatHeight: number;

  constructor(public kind: VehicleKind, x: number, z: number, public yaw: number, color?: number) {
    const model = bakedModel(kind === 'car' ? 'car' : 'speedboat', kind === 'car' ? ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'] : []);
    model.rotation.y = Math.PI;
    if (color !== undefined) paint(model, color);
    for (const n of ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr']) { const w = model.getObjectByName(n); if (w) this.wheels.push(w); }
    this.root.add(model);
    this.radius = kind === 'car' ? 1.5 : 1.8;
    this.seatHeight = kind === 'car' ? 1.3 : 1.1;
    this.pos = new THREE.Vector3(x, 0, z);
    this.sync(0);
  }

  private canBeAt(x: number, z: number) { return this.kind === 'car' ? isLand(x, z) : isWater(x, z); }

  drive(dt: number, input: Input) {
    const car = this.kind === 'car';
    const throttle = input.move.y;
    const max = car ? (input.run ? 34 : 24) : (input.run ? 24 : 16);
    const acc = car ? 14 : 8;
    if (throttle > 0.05) this.speed += throttle * acc * dt * (this.speed < 0 ? 2 : 1);
    else if (throttle < -0.05) this.speed += throttle * (this.speed > 0 ? acc * 2 : acc * 0.6) * dt;
    else this.speed *= 1 - (car ? 1.2 : 0.5) * dt;
    this.speed = THREE.MathUtils.clamp(this.speed, car ? -8 : -5, max);
    const grip = THREE.MathUtils.clamp(Math.abs(this.speed) / (car ? 6 : 4), 0, 1);
    this.yaw += -input.move.x * (car ? 1.9 : 1.2) * grip * Math.sign(this.speed || 1) * dt;
    this.move(dt);
  }

  /** Coast to a stop while nobody drives. */
  idle(dt: number) {
    if (Math.abs(this.speed) > 0.01) { this.speed *= 1 - 2 * dt; this.move(dt); } else this.sync(dt);
  }

  private move(dt: number) {
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    const nx = this.pos.x + fx * this.speed * dt;
    const nz = this.pos.z + fz * this.speed * dt;
    let blocked = false;
    if (this.canBeAt(nx, this.pos.z)) this.pos.x = nx; else blocked = true;
    if (this.canBeAt(this.pos.x, nz)) this.pos.z = nz; else blocked = true;
    if (this.kind === 'car') {
      const before = this.pos.clone();
      if (resolveCircle(this.pos, this.radius, 1.6, 0.3)) { blocked = true; if (!this.canBeAt(this.pos.x, this.pos.z)) this.pos.copy(before); }
    }
    if (blocked) this.speed *= 0.4;
    this.sync(dt);
  }

  sync(dt: number) {
    if (this.kind === 'car') {
      this.pos.y = groundHeight(this.pos.x, this.pos.z);
      for (const w of this.wheels) w.rotation.x -= (this.speed * dt) / 0.42;
    } else {
      const t = performance.now() / 1000;
      this.pos.y = WORLD.waterY + 0.15 + Math.sin(t * 2 + this.pos.x) * 0.08;
      this.root.rotation.z = Math.sin(t * 1.7) * 0.03;
      this.root.rotation.x = -Math.min(0.12, Math.abs(this.speed) * 0.006);
    }
    this.root.position.copy(this.pos);
    this.root.rotation.y = this.yaw;
  }

  /** Where the driver should stand after getting out, or null if there is no land close enough. */
  exitSpot(): THREE.Vector3 | null {
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const tries: THREE.Vector3[] = [];
    if (this.kind === 'car') for (const s of [1, -1]) tries.push(this.pos.clone().addScaledVector(right, 2.6 * s));
    else for (let r = 3; r <= 9; r += 1.5) for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) tries.push(new THREE.Vector3(this.pos.x + Math.cos(a) * r, 0, this.pos.z + Math.sin(a) * r));
    for (const p of tries) {
      if (!isLand(p.x, p.z)) continue;
      p.y = groundHeight(p.x, p.z);
      const q = p.clone();
      resolveCircle(q, 0.4, 1.7);
      if (q.distanceTo(p) < 0.01) return p;
    }
    return null;
  }
}

/** Ambient traffic: kinematic cars driving the two shore roads, wrapping at the ends. */
export class Traffic {
  cars: { root: THREE.Object3D; wheels: THREE.Object3D[]; x: number; z: number; dir: 1 | -1; v: number; target: number }[] = [];

  constructor(scene: THREE.Scene) {
    const lanes: [number, 1 | -1][] = [
      [WORLD.near.road - 3, 1], [WORLD.near.road + 3, -1], [WORLD.far.road + 3, 1], [WORLD.far.road - 3, -1],
    ];
    let k = 0;
    for (const [z, dir] of lanes) {
      for (let i = 0; i < 3; i++) {
        const model = bakedModel('car', ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr']);
        paint(model, CAR_COLORS[k++ % CAR_COLORS.length]);
        // model faces +Z; point it along +X or -X
        model.rotation.y = dir === 1 ? Math.PI / 2 : -Math.PI / 2;
        const root = new THREE.Group();
        root.add(model);
        scene.add(root);
        const wheels = ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'].map((n) => model.getObjectByName(n)!).filter(Boolean);
        const target = 9 + ((k * 37) % 7);
        this.cars.push({ root, wheels, x: WORLD.xMin + 10 + i * 140 + k * 13, z, dir, v: target, target });
      }
    }
  }

  update(dt: number, avoid: THREE.Vector3[]) {
    const x0 = WORLD.xMin + 4, x1 = WORLD.bridge.x - 12;
    for (const c of this.cars) {
      let blocked = false;
      for (const p of avoid) {
        const ahead = (p.x - c.x) * c.dir;
        if (ahead > 0 && ahead < 10 && Math.abs(p.z - c.z) < 2.6) blocked = true;
      }
      for (const o of this.cars) {
        if (o === c || o.z !== c.z) continue;
        const ahead = (o.x - c.x) * c.dir;
        if (ahead > 0 && ahead < 8) blocked = true;
      }
      c.v += ((blocked ? 0 : c.target) - c.v) * Math.min(1, dt * (blocked ? 4 : 1));
      c.x += c.v * c.dir * dt;
      if (c.x > x1) c.x = x0; else if (c.x < x0) c.x = x1;
      c.root.position.set(c.x, 0, c.z);
      for (const w of c.wheels) w.rotation.x -= (c.v * dt) / 0.42;
    }
  }
}
