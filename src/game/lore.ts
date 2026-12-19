import * as THREE from 'three';
import { NOTES, NPCS, type NoteDef, type NpcDef } from '../content/lore';
import { bakedModel, hasModel } from '../engine/models';
import { flat, toonUnique } from '../engine/materials';
import { addBoxCollider } from '../world/colliders';
import { groundHeight } from '../world/layout';

const SAVE_KEY = 'city.notes.v1';

export interface Interactable { label: string; pos: THREE.Vector3; act: () => void; }

/** Found notes + resident NPCs. Shows text in the dialogue box. */
export class Lore {
  read = new Set<string>(JSON.parse(localStorage.getItem(SAVE_KEY) || '[]'));
  private noteObjs = new Map<string, THREE.Object3D>();
  private npcObjs: { def: NpcDef; obj: THREE.Object3D; talk: number }[] = [];
  private dialog: HTMLElement;
  private queue: { name: string; text: string }[] = [];
  open = false;
  onChange: () => void = () => {};

  constructor(scene: THREE.Scene, private foundCount: () => number) {
    this.dialog = document.getElementById('dialog')!;
    this.dialog.addEventListener('click', () => this.advance());
    const paperMat = flat(0xfff1d6);
    const glowMat = flat(0xffb86b, { transparent: true, opacity: 0.35, depthWrite: false });
    for (const n of NOTES) {
      const g = new THREE.Group();
      const paper = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.65), paperMat);
      paper.rotation.z = 0.15;
      const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.02, 16), glowMat);
      glow.position.y = -0.1;
      g.add(paper, glow);
      g.position.set(n.at[0], groundHeight(n.at[0], n.at[1]) + 0.6, n.at[1]);
      g.visible = !this.read.has(n.id);
      scene.add(g);
      this.noteObjs.set(n.id, g);
    }
    for (const def of NPCS) {
      let obj: THREE.Object3D;
      if (hasModel('player')) {
        const m = bakedModel('player', ['antenna_tip']);
        m.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (!mesh.isMesh) return;
          const mat = mesh.material as THREE.MeshToonMaterial;
          if (mat.isMeshToonMaterial) { const c = toonUnique(mat.color.getHex()); c.color.lerp(new THREE.Color(def.tint), 0.45); mesh.material = c; }
        });
        m.rotation.y = Math.PI;
        obj = new THREE.Group().add(m);
      } else obj = new THREE.Mesh(new THREE.CapsuleGeometry(0.4, 0.9), flat(def.tint));
      obj.position.set(def.at[0], groundHeight(def.at[0], def.at[1]), def.at[1]);
      obj.rotation.y = def.facing;
      obj.scale.setScalar(1.08);
      scene.add(obj);
      addBoxCollider(new THREE.Vector3(def.at[0], 0.9, def.at[1]), new THREE.Vector3(0.8, 1.8, 0.8));
      this.npcObjs.push({ def, obj, talk: 0 });
    }
  }

  get notesTotal() { return NOTES.length; }
  readNotes(): NoteDef[] { return NOTES.filter((n) => this.read.has(n.id)); }

  update(t: number) {
    for (const [id, o] of this.noteObjs) if (o.visible) { o.rotation.y = t * 1.2; o.position.y = groundHeight(o.position.x, o.position.z) + 0.6 + Math.sin(t * 2 + o.position.x) * 0.08; void id; }
    for (const n of this.npcObjs) n.obj.position.y = groundHeight(n.obj.position.x, n.obj.position.z) + Math.abs(Math.sin(t * 2 + n.obj.position.x)) * 0.04;
  }

  nearest(pos: THREE.Vector3): Interactable | null {
    let best: Interactable | null = null, bd = 3.6;
    for (const n of NOTES) {
      if (this.read.has(n.id)) continue;
      const d = Math.hypot(pos.x - n.at[0], pos.z - n.at[1]);
      if (d < bd) { bd = d; best = { label: 'Read note', pos: new THREE.Vector3(n.at[0], 0, n.at[1]), act: () => this.readNote(n) }; }
    }
    for (const n of this.npcObjs) {
      const d = Math.hypot(pos.x - n.def.at[0], pos.z - n.def.at[1]);
      if (d < bd) { bd = d; best = { label: `Talk to ${n.def.name.split(',')[0]}`, pos: n.obj.position, act: () => this.talk(n) }; }
    }
    return best;
  }

  private readNote(n: NoteDef) {
    this.read.add(n.id);
    localStorage.setItem(SAVE_KEY, JSON.stringify([...this.read]));
    const o = this.noteObjs.get(n.id);
    if (o) o.visible = false;
    this.show([{ name: n.title, text: n.text }]);
    this.onChange();
  }

  private talk(n: { def: NpcDef; talk: number }) {
    const extra = n.def.later && this.foundCount() >= n.def.later.found ? n.def.later.lines : [];
    const lines = [...n.def.lines, ...extra];
    const line = lines[n.talk % lines.length];
    n.talk++;
    this.show([{ name: n.def.name, text: line }]);
  }

  private show(items: { name: string; text: string }[]) {
    this.queue = items;
    this.open = true;
    document.exitPointerLock?.();
    this.render();
  }

  private render() {
    const item = this.queue[0];
    if (!item) { this.open = false; this.dialog.classList.remove('show'); return; }
    this.dialog.replaceChildren();
    const b = document.createElement('b'); b.textContent = item.name;
    const p = document.createElement('p'); p.textContent = item.text;
    const hint = document.createElement('span'); hint.textContent = 'E or tap to continue';
    this.dialog.append(b, p, hint);
    this.dialog.classList.add('show');
  }

  advance() { this.queue.shift(); this.render(); }

  reset() {
    this.read.clear();
    localStorage.removeItem(SAVE_KEY);
    for (const o of this.noteObjs.values()) o.visible = true;
  }
}
