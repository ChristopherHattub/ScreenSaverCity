import * as THREE from 'three';

// Slow dusk -> night -> pre-dawn loop. One full cycle every CYCLE seconds.
const CYCLE = 480;
const KEYS = [
  { t: 0.0, top: 0x2a1450, bottom: 0xe0629a, fog: 0x6a3a8f, hemi: 1.5 },   // dusk
  { t: 0.35, top: 0x140b36, bottom: 0xb04a9e, fog: 0x4a2f86, hemi: 1.25 }, // evening (reference look)
  { t: 0.65, top: 0x080520, bottom: 0x4a2a7a, fog: 0x2a1a5a, hemi: 0.9 },  // deep night
  { t: 0.85, top: 0x120a34, bottom: 0x8a4aa0, fog: 0x3a2470, hemi: 1.1 },  // pre-dawn
  { t: 1.0, top: 0x2a1450, bottom: 0xe0629a, fog: 0x6a3a8f, hemi: 1.5 },
];

const a = new THREE.Color(), b = new THREE.Color();
function lerpHex(h0: number, h1: number, k: number, out: THREE.Color) { return out.copy(a.setHex(h0)).lerp(b.setHex(h1), k); }

export class SkyCycle {
  phase: number;
  constructor(private sky: THREE.ShaderMaterial, private fog: THREE.Fog, private hemi: THREE.HemisphereLight, start = 0.35) {
    this.phase = start;
  }
  update(dt: number) {
    this.phase = (this.phase + dt / CYCLE) % 1;
    let i = 0;
    while (i < KEYS.length - 2 && KEYS[i + 1].t <= this.phase) i++;
    const k0 = KEYS[i], k1 = KEYS[i + 1];
    const k = THREE.MathUtils.smoothstep(this.phase, k0.t, k1.t);
    lerpHex(k0.top, k1.top, k, this.sky.uniforms.top.value);
    lerpHex(k0.bottom, k1.bottom, k, this.sky.uniforms.bottom.value);
    lerpHex(k0.fog, k1.fog, k, this.fog.color);
    this.hemi.intensity = THREE.MathUtils.lerp(k0.hemi, k1.hemi, k);
  }
}
