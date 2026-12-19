import * as THREE from 'three';
import { PALETTE } from '../config';
import { toon, flat } from '../engine/materials';
import { bakedModel, hasModel } from '../engine/models';
import { resolveCircle, boxGround, pointBlocked } from '../world/colliders';
import { isLand, groundHeight } from '../world/layout';
import type { Input } from '../engine/input';
import type { Vehicle } from './vehicles';

const RADIUS = 0.4, HEIGHT = 1.7, WALK = 5, RUN = 9, JUMP = 6.5, GRAVITY = 20;

export class Player {
  pos = new THREE.Vector3(0, 0, 5);
  velY = 0;
  grounded = true;
  yaw = 0; // 0 = facing -Z (across the bay)
  pitch = -0.08;
  firstPerson = false;
  camDist = 6;
  mesh: THREE.Group;
  vehicle: Vehicle | null = null;
  private lastLook = 0;

  constructor(scene: THREE.Scene, private camera: THREE.PerspectiveCamera) {
    this.mesh = new THREE.Group();
    if (hasModel('player')) {
      const model = bakedModel('player', ['antenna_tip']);
      model.rotation.y = Math.PI; // glTF front is +Z; the controller treats -Z as forward
      this.mesh.add(model);
    } else {
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(RADIUS, HEIGHT - RADIUS * 2, 4, 8), toon(PALETTE.player));
      body.position.y = HEIGHT / 2;
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.15, 0.1), flat(PALETTE.cyan));
      visor.position.set(0, HEIGHT - 0.35, -RADIUS + 0.02);
      this.mesh.add(body, visor);
    }
    scene.add(this.mesh);
    this.mesh.rotation.y = this.yaw;
  }

  enter(v: Vehicle) {
    this.vehicle = v;
    this.mesh.visible = false;
    this.yaw = v.yaw;
    this.camDist = Math.max(this.camDist, 9);
  }

  exit(spot: THREE.Vector3) {
    this.vehicle = null;
    this.pos.copy(spot);
    this.velY = 0;
    this.mesh.visible = true;
    this.camDist = 6;
  }

  private look(input: Input, dt: number) {
    const sens = input.isTouch ? 0.004 : 0.0025;
    if (input.lookDelta.x || input.lookDelta.y) this.lastLook = performance.now();
    this.yaw -= input.lookDelta.x * sens;
    this.pitch = THREE.MathUtils.clamp(this.pitch - input.lookDelta.y * sens, -1.3, 1.2);
    if (input.togglePressed) this.firstPerson = !this.firstPerson;
    if (input.zoomDelta) {
      const min = this.vehicle ? 5 : 1.5;
      this.camDist = THREE.MathUtils.clamp(this.camDist + input.zoomDelta * 0.8, min, 16);
      if (input.zoomDelta < 0 && this.camDist <= min) this.firstPerson = true;
      if (input.zoomDelta > 0 && this.firstPerson) { this.firstPerson = false; this.camDist = min + 1; }
    }
    // In a vehicle, swing the camera back behind it when the player is not steering the view
    if (this.vehicle && performance.now() - this.lastLook > 1200 && Math.abs(this.vehicle.speed) > 1) {
      let d = this.vehicle.yaw - this.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.yaw += d * Math.min(1, dt * 2.5);
      this.pitch += (-0.18 - this.pitch) * Math.min(1, dt * 2);
    }
  }

  update(dt: number, input: Input) {
    this.look(input, dt);
    if (this.vehicle) {
      this.vehicle.drive(dt, input);
      this.pos.copy(this.vehicle.pos);
    } else {
      this.walk(dt, input);
    }
    this.updateCamera();
  }

  private walk(dt: number, input: Input) {
    const speed = input.run ? RUN : WALK;
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    let mx = fx * input.move.y + rx * input.move.x;
    let mz = fz * input.move.y + rz * input.move.x;
    const ml = Math.hypot(mx, mz);
    if (ml > 1) { mx /= ml; mz /= ml; }
    const nx = this.pos.x + mx * speed * dt, nz = this.pos.z + mz * speed * dt;
    if (isLand(nx, this.pos.z)) this.pos.x = nx;
    if (isLand(this.pos.x, nz)) this.pos.z = nz;
    const before = this.pos.clone();
    resolveCircle(this.pos, RADIUS, HEIGHT);
    if (!isLand(this.pos.x, this.pos.z)) this.pos.copy(before);

    if (input.jumpPressed && this.grounded) { this.velY = JUMP; this.grounded = false; }
    this.velY -= GRAVITY * dt;
    this.pos.y += this.velY * dt;
    const g = Math.max(groundHeight(this.pos.x, this.pos.z), boxGround(this.pos.x, this.pos.z, RADIUS, this.pos.y));
    if (this.pos.y <= g) { this.pos.y = g; this.velY = 0; this.grounded = true; }
    else if (this.pos.y - g > 0.05) this.grounded = false;

    this.mesh.position.copy(this.pos);
    if (ml > 0.05) {
      let d = Math.atan2(-mx, -mz) - this.mesh.rotation.y;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.mesh.rotation.y += d * Math.min(1, dt * 12);
    }
  }

  private updateCamera() {
    const v = this.vehicle;
    const headY = v ? v.seatHeight : HEIGHT - 0.15;
    const head = new THREE.Vector3(this.pos.x, this.pos.y + headY, this.pos.z);
    const look = new THREE.Vector3(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
    if (!v) this.mesh.visible = !this.firstPerson;
    if (this.firstPerson) {
      if (v) head.add(new THREE.Vector3(-Math.sin(v.yaw), 0, -Math.cos(v.yaw)).multiplyScalar(-0.2));
      this.camera.position.copy(head);
    } else {
      const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
      const pivot = v ? head.clone().add(new THREE.Vector3(0, 1.2, 0)) : head.clone().add(new THREE.Vector3(rx * 0.7, 0.6, rz * 0.7));
      let d = this.camDist;
      const tmp = new THREE.Vector3();
      for (let s = 0.3; s <= this.camDist; s += 0.25) {
        tmp.copy(pivot).addScaledVector(look, -s);
        if (pointBlocked(tmp) || tmp.y < -0.2) { d = Math.max(0.3, s - 0.3); break; }
      }
      this.camera.position.copy(pivot).addScaledVector(look, -d);
    }
    this.camera.lookAt(this.camera.position.clone().add(look));
  }
}
