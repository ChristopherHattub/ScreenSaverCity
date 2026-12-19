import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { GAME_NAME, GAME_TAGLINE, PALETTE } from './config';
import { Input } from './engine/input';
import { buildSky, buildGround, buildCity, buildSkyline, CITY_MODELS } from './world/city';
import { buildLandmarks } from './world/landmarks';
import { Player } from './game/player';
import { Discovery } from './game/discovery';
import { EGGS } from './content/eggs';
import { loadModels } from './engine/models';
import { Ambience } from './engine/audio';
import { SkyCycle } from './world/sky-cycle';
import { takePhoto, showPhoto } from './game/photo';
import { Lore } from './game/lore';
import { WORLD, ISLANDS } from './world/layout';
import { Vehicle, Traffic } from './game/vehicles';
import { CAR_COLORS } from './config';
import { LANDMARK_MODELS } from './world/landmarks';

document.title = GAME_NAME;
const $ = (id: string) => document.getElementById(id)!;
$('title').textContent = GAME_NAME;
$('startTitle').textContent = GAME_NAME;
$('startTag').textContent = GAME_TAGLINE;

const canvas = $('game') as HTMLCanvasElement;
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
if (isTouch) document.body.classList.add('is-touch');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isTouch, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.25 : 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(PALETTE.fog, 60, 650);
const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 3200);

const hemi = new THREE.HemisphereLight(0xffc6e8, 0x3b2357, 1.4);
scene.add(hemi);
const moonLight = new THREE.DirectionalLight(0xbfa8ff, 1.6);
moonLight.position.set(-60, 120, -80);
scene.add(moonLight);

const playBtn = $('play') as HTMLButtonElement;
playBtn.disabled = true;
await loadModels([...CITY_MODELS, ...LANDMARK_MODELS, 'player', 'car', 'speedboat'], (d, n) => { playBtn.textContent = `Loading city ${Math.round((d / n) * 100)}%`; });
playBtn.disabled = false;
playBtn.textContent = 'Start exploring';

const skyMat = buildSky(scene);
const skyCycle = new SkyCycle(skyMat, scene.fog as THREE.Fog, hemi);
buildGround(scene);
buildCity(scene);
buildSkyline(scene);
const landmarks = buildLandmarks(scene);

const input = new Input(canvas, $('ui'));
const player = new Player(scene, camera);
const discovery = new Discovery(landmarks);

// Drivable vehicles: parked cars on both shores, speedboats at the piers.
const vehicles: Vehicle[] = [
  new Vehicle('car', -70, 10.8, Math.PI / 2, CAR_COLORS[0]),
  new Vehicle('car', 50, 21.2, -Math.PI / 2, CAR_COLORS[1]),
  new Vehicle('car', 140, 10.8, Math.PI / 2, CAR_COLORS[2]),
  new Vehicle('car', -20, -230.8, -Math.PI / 2, CAR_COLORS[3]),
  new Vehicle('car', 120, -241.2, Math.PI / 2, CAR_COLORS[4]),
  new Vehicle('boat', -24, -12, 0, undefined),
  new Vehicle('boat', 24, -202, 0, undefined),
  new Vehicle('boat', -64, -64, Math.PI, undefined),
];
for (const v of vehicles) scene.add(v.root);
const traffic = new Traffic(scene);
const lore = new Lore(scene, () => discovery.found.size);
const prompt = $('prompt');
const speedo = $('speed');

// UI
const count = $('count');
const updateCount = () => { count.textContent = `${discovery.found.size}/${discovery.total}`; };
updateCount();
let toastTimer = 0;
function showToast(text: string) {
  const t = $('toast');
  t.textContent = text;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => t.classList.remove('show'), 2600);
}
discovery.onFound = (egg) => { updateCount(); showToast(`Found: ${egg.name}`); };
const book = $('book');
const openBook = () => {
  const list = $('bookList');
  const eggItems = EGGS.map((e) => {
    const li = document.createElement('li');
    const found = discovery.found.has(e.id);
    li.className = found ? 'found' : '';
    const b = document.createElement('b'); b.textContent = found ? e.name : '???';
    const s = document.createElement('span'); s.textContent = e.hint;
    li.append(b, s);
    return li;
  });
  const h1 = document.createElement('h3'); h1.textContent = `Secrets ${discovery.found.size}/${discovery.total}`;
  const h2 = document.createElement('h3'); h2.textContent = `Notes ${lore.readNotes().length}/${lore.notesTotal}`;
  const noteItems = lore.readNotes().map((n) => {
    const li = document.createElement('li'); li.className = 'note found';
    const b = document.createElement('b'); b.textContent = n.title;
    const p = document.createElement('p'); p.textContent = n.text;
    li.append(b, p);
    return li;
  });
  list.replaceChildren(h1, ...eggItems, h2, ...noteItems);
  book.classList.remove('hidden');
  document.exitPointerLock?.();
};
$('bookBtn').addEventListener('click', openBook);
$('closeBook').addEventListener('click', () => book.classList.add('hidden'));
$('resetBook').addEventListener('click', () => { discovery.reset(); lore.reset(); updateCount(); openBook(); });
addEventListener('keydown', (e) => { if (e.code === 'KeyG') book.classList.contains('hidden') ? openBook() : book.classList.add('hidden'); });
const ambience = new Ambience();
const soundBtn = $('soundBtn');
const syncSound = () => { soundBtn.textContent = ambience.muted ? 'Sound off' : 'Sound on'; };
syncSound();
soundBtn.addEventListener('click', () => { ambience.start(); ambience.toggle(); syncSound(); });
addEventListener('keydown', (e) => { if (e.code === 'KeyM') { ambience.toggle(); syncSound(); } });

function placeName(p: THREE.Vector3) {
  if (Math.abs(p.x - WORLD.bridge.x) < 8 && p.z < 0 && p.z > -220) return 'The Bridge';
  for (const i of ISLANDS) if ((p.x - i.x) ** 2 + (p.z - i.z) ** 2 < (i.r + 6) ** 2) return i.name === 'lighthouse' ? 'Lighthouse Island' : i.name === 'palm' ? 'Palm Island' : 'The Rocks';
  if (p.z >= 0) return 'Main Street';
  if (p.z <= -220) return 'Across the Bay';
  return 'The Bay';
}
let photoOpen = false;
async function photo() {
  if (photoOpen) return;
  photoOpen = true;
  document.exitPointerLock?.();
  $('hud').style.visibility = 'hidden';
  const { blob, url } = await takePhoto(renderer, () => composer.render(), discovery.found.size, discovery.total, placeName(player.pos));
  $('hud').style.visibility = '';
  showPhoto(blob, url, () => { photoOpen = false; });
}
$('photoBtn').addEventListener('click', () => { void photo(); });
addEventListener('keydown', (e) => { if (e.code === 'KeyP' && $('start').classList.contains('hidden')) void photo(); });

$('play').addEventListener('click', () => {
  ambience.start();
  $('start').classList.add('hidden');
  if (!isTouch) canvas.requestPointerLock();
});

// Debug/share params: ?play skips the title screen, ?fp starts in first person, ?at=x,z,yawDeg sets the spawn.
const qs = new URLSearchParams(location.search);
if (qs.has('play')) $('start').classList.add('hidden');
if (qs.has('fp')) player.firstPerson = true;
const at = qs.get('at')?.split(',').map(Number);
if (at && at.length >= 2 && at.every(Number.isFinite)) { player.pos.x = at[0]; player.pos.z = at[1]; player.mesh.position.copy(player.pos); if (at[2] !== undefined) player.yaw = player.mesh.rotation.y = THREE.MathUtils.degToRad(at[2]); }

// Glow on neon signs and lit windows. Lighter settings on phones and with ?lowfx.
const lowFx = isTouch || qs.has('lowfx');
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), lowFx ? 0.55 : 0.7, 0.45, 0.8);
if (!qs.has('nofx')) composer.addPass(bloom);
composer.addPass(new OutputPass());

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(w, h);
  bloom.resolution.set(lowFx ? w / 3 : w / 2, lowFx ? h / 3 : h / 2);
  camera.aspect = w / h;
  camera.fov = w < h ? 80 : 70;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

if (qs.has('debug')) (window as unknown as Record<string, unknown>).__game = { player, vehicles, discovery, renderer, lore };

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  input.poll();
  const paused = !$('start').classList.contains('hidden') || !book.classList.contains('hidden') || photoOpen || lore.open;
  // Interactions: dialogue advance, then vehicles / notes / residents (closest wins)
  let near: Vehicle | null = null;
  let thing = (!player.vehicle && !lore.open) ? lore.nearest(player.pos) : null;
  if (!player.vehicle) {
    let best = 5;
    for (const v of vehicles) { const d = v.pos.distanceTo(player.pos); if (d < best) { best = d; near = v; } }
    if (near && thing && thing.pos.distanceTo(player.pos) > near.pos.distanceTo(player.pos)) thing = null;
    if (thing) near = null;
  }
  if (input.interactPressed && lore.open) lore.advance();
  else if (!paused && input.interactPressed) {
    if (player.vehicle) {
      const spot = player.vehicle.exitSpot();
      if (spot) player.exit(spot); else showToast('Get closer to land to get out');
    } else if (thing) thing.act();
    else if (near) player.enter(near);
  }
  const label = player.vehicle ? 'Get out' : thing ? thing.label : near ? (near.kind === 'boat' ? 'Take the boat' : 'Drive') : '';
  prompt.textContent = player.vehicle || lore.open ? '' : label ? (isTouch ? '' : `E: ${label}`) : '';
  prompt.classList.toggle('show', !!prompt.textContent && !paused);
  if (input.useButton) { input.useButton.textContent = lore.open ? 'Next' : label.replace('Talk to ', 'Talk'); input.useButton.classList.toggle('hidden', lore.open ? false : (!label || paused)); }
  speedo.style.display = player.vehicle ? 'block' : 'none';
  if (player.vehicle) speedo.textContent = `${Math.round(Math.abs(player.vehicle.speed) * 2.237)} mph`;

  if (!paused) player.update(dt, input);
  else player.update(0, { ...input, move: { x: 0, y: 0 }, lookDelta: { x: 0, y: 0 }, jumpPressed: false, togglePressed: false, interactPressed: false, zoomDelta: 0 } as Input);
  for (const v of vehicles) if (v !== player.vehicle) v.idle(dt);
  traffic.update(paused ? 0 : dt, [player.pos, ...vehicles.filter((v) => v.kind === 'car').map((v) => v.pos)]);
  for (const l of landmarks) l.update?.(t);
  skyCycle.update(dt);
  lore.update(t);
  if (!paused) discovery.update(player.pos, camera);
  composer.render();
  input.endFrame();
});
