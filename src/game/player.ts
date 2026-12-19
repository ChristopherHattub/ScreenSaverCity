import * as THREE from 'three';
import { PALETTE } from '../config';
import { toon, flat } from '../engine/materials';
import { bakedModel, hasModel } from '../engine/models';
import { colliders } from '../world/colliders';
import type { Input } from '../engine/input';

const RADIUS = 0.4, HEIGHT = 1.7, WALK = 5, RUN = 9, JUMP = 6.5, GRAVITY = 20, STEP = 0.45;

export class Player {
  pos = new THREE.Vector3(0, 0.2, 60);
  velY = 0;
  grounded = true;
  yaw = 0; // facing -Z (toward the harbor)
  pitch = -0.1;
  firstPerson = false;
  camDist = 6;
  mesh: THREE.Group;

  constructor(scene: THREE.Scene, private camera: THREE.PerspectiveCamera) {
    this.mesh = new THREE.Group();
    if (hasModel('player')) {
      const model = bakedModel('player', ['antenna_tip']);
      model.rotation.y = Math.PI; // glTF front is +Z; the controller treats -Z as forward
      this.mesh.add(model);
    } else {
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(RADIUS, HEIGHT - RADIUS * 2, 4, 8), toon(PALETTE.player));
      body.position.y = HEIGHT / 2;
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.15, 0.1), flat(PALETTE.neon));
      visor.position.set(0, HEIGHT - 0.35, -RADIUS + 0.02);
      this.mesh.add(body, visor);
    }
    scene.add(this.mesh);
    this.mesh.rotation.y = this.yaw;
  }

  private groundAt(x: number, z: number, feet: number): number {
    let g = 0;
    for (const b of colliders) {
      if (x + RADIUS > b.min.x && x - RADIUS < b.max.x && z + RADIUS > b.min.z && z - RADIUS < b.max.z) {
        if (b.max.y <= feet + STEP && b.max.y > g) g = b.max.y;
      }
    }
    return Math.max(g, (Math.abs(x) > 6 && Math.abs(x) < 10) ? 0.2 : 0); // sidewalks are 0.2 high
  }

  private resolveXZ() {
    const p = this.pos;
    for (const b of colliders) {
      if (p.y + STEP >= b.max.y || p.y + HEIGHT <= b.min.y) continue;
      const cx = Math.max(b.min.x, Math.min(p.x, b.max.x));
      const cz = Math.max(b.min.z, Math.min(p.z, b.max.z));
      const dx = p.x - cx, dz = p.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < RADIUS * RADIUS) {
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2), push = RADIUS - d;
          p.x += (dx / d) * push; p.z += (dz / d) * push;
        } else {
          // centre inside the box: push out along the shallowest axis
          const ox = Math.min(p.x - b.min.x, b.max.x - p.x), oz = Math.min(p.z - b.min.z, b.max.z - p.z);
          if (ox < oz) p.x = p.x - b.min.x < b.max.x - p.x ? b.min.x - RADIUS : b.max.x + RADIUS;
          else p.z = p.z - b.min.z < b.max.z - p.z ? b.min.z - RADIUS : b.max.z + RADIUS;
        }
      }
    }
  }

  private pointBlocked(v: THREE.Vector3) {
    for (const b of colliders) if (v.x > b.min.x && v.x < b.max.x && v.y > b.min.y && v.y < b.max.y && v.z > b.min.z && v.z < b.max.z) return true;
    return false;
  }

  update(dt: number, input: Input) {
    const sens = input.isTouch ? 0.004 : 0.0025;
    this.yaw -= input.lookDelta.x * sens;
    this.pitch = THREE.MathUtils.clamp(this.pitch - input.lookDelta.y * sens, -1.3, 1.2);
    if (input.togglePressed) this.firstPerson = !this.firstPerson;
    if (input.zoomDelta) {
      this.camDist = THREE.MathUtils.clamp(this.camDist + input.zoomDelta * 0.8, 1.5, 12);
      if (input.zoomDelta < 0 && this.camDist <= 1.5) this.firstPerson = true;
      if (input.zoomDelta > 0 && this.firstPerson) { this.firstPerson = false; this.camDist = 2.5; }
    }

    // Movement relative to camera yaw
    const speed = input.run ? RUN : WALK;
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    let mx = fx * input.move.y + rx * input.move.x;
    let mz = fz * input.move.y + rz * input.move.x;
    const ml = Math.hypot(mx, mz);
    if (ml > 1) { mx /= ml; mz /= ml; }
    this.pos.x += mx * speed * dt;
    this.pos.z += mz * speed * dt;
    this.resolveXZ();

    if (input.jumpPressed && this.grounded) { this.velY = JUMP; this.grounded = false; }
    this.velY -= GRAVITY * dt;
    this.pos.y += this.velY * dt;
    const g = this.groundAt(this.pos.x, this.pos.z, this.pos.y);
    if (this.pos.y <= g) { this.pos.y = g; this.velY = 0; this.grounded = true; }
    else if (this.pos.y - g > 0.05) this.grounded = false;

    this.mesh.position.copy(this.pos);
    if (ml > 0.05) {
      const target = Math.atan2(-mx, -mz);
      let d = target - this.mesh.rotation.y;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.mesh.rotation.y += d * Math.min(1, dt * 12);
    }

    // Camera
    const head = new THREE.Vector3(this.pos.x, this.pos.y + HEIGHT - 0.15, this.pos.z);
    const look = new THREE.Vector3(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
    this.mesh.visible = !this.firstPerson;
    if (this.firstPerson) {
      this.camera.position.copy(head);
    } else {
      const pivot = head.clone().add(new THREE.Vector3(rx * 0.7, 0.6, rz * 0.7)); // over-the-shoulder
      let d = this.camDist;
      const tmp = new THREE.Vector3();
      for (let s = 0.3; s <= this.camDist; s += 0.25) {
        tmp.copy(pivot).addScaledVector(look, -s);
        if (this.pointBlocked(tmp) || tmp.y < 0.3) { d = Math.max(0.3, s - 0.3); break; }
      }
      this.camera.position.copy(pivot).addScaledVector(look, -d);
    }
    this.camera.lookAt(this.camera.position.clone().add(look));
  }
}
