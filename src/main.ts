import * as THREE from 'three';
import { GAME_NAME, GAME_TAGLINE, PALETTE } from './config';
import { Input } from './engine/input';
import { buildSky, buildGround, buildStreet, buildSkyline } from './world/city';
import { buildLandmarks } from './world/landmarks';
import { Player } from './game/player';
import { Discovery } from './game/discovery';
import { EGGS } from './content/eggs';
import { loadModels } from './engine/models';
import { STREET_MODELS } from './world/city';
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
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.5 : 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(PALETTE.fog, 40, 420);
const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 2000);

scene.add(new THREE.HemisphereLight(0xffc6e8, 0x3b2357, 1.4));
const moonLight = new THREE.DirectionalLight(0xbfa8ff, 1.6);
moonLight.position.set(-60, 120, -80);
scene.add(moonLight);

const playBtn = $('play') as HTMLButtonElement;
playBtn.disabled = true;
await loadModels([...STREET_MODELS, ...LANDMARK_MODELS, 'player'], (d, n) => { playBtn.textContent = `Loading city ${Math.round((d / n) * 100)}%`; });
playBtn.disabled = false;
playBtn.textContent = 'Start exploring';

buildSky(scene);
buildGround(scene);
buildStreet(scene);
buildSkyline(scene);
const landmarks = buildLandmarks(scene);

const input = new Input(canvas, $('ui'));
const player = new Player(scene, camera);
const discovery = new Discovery(landmarks);

// UI
const count = $('count');
const updateCount = () => { count.textContent = `${discovery.found.size}/${discovery.total}`; };
updateCount();
let toastTimer = 0;
discovery.onFound = (egg) => {
  updateCount();
  const t = $('toast');
  t.textContent = `Found: ${egg.name}`;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => t.classList.remove('show'), 2600);
};
const book = $('book');
const openBook = () => {
  const list = $('bookList');
  list.replaceChildren(...EGGS.map((e) => {
    const li = document.createElement('li');
    const found = discovery.found.has(e.id);
    li.className = found ? 'found' : '';
    const b = document.createElement('b'); b.textContent = found ? e.name : '???';
    const s = document.createElement('span'); s.textContent = e.hint;
    li.append(b, s);
    return li;
  }));
  book.classList.remove('hidden');
  document.exitPointerLock?.();
};
$('bookBtn').addEventListener('click', openBook);
$('closeBook').addEventListener('click', () => book.classList.add('hidden'));
$('resetBook').addEventListener('click', () => { discovery.reset(); updateCount(); openBook(); });
addEventListener('keydown', (e) => { if (e.code === 'KeyG') book.classList.contains('hidden') ? openBook() : book.classList.add('hidden'); });
$('play').addEventListener('click', () => {
  $('start').classList.add('hidden');
  if (!isTouch) canvas.requestPointerLock();
});

// Debug/share params: ?play skips the title screen, ?fp starts in first person, ?at=x,z,yawDeg sets the spawn.
const qs = new URLSearchParams(location.search);
if (qs.has('play')) $('start').classList.add('hidden');
if (qs.has('fp')) player.firstPerson = true;
const at = qs.get('at')?.split(',').map(Number);
if (at && at.length >= 2 && at.every(Number.isFinite)) { player.pos.x = at[0]; player.pos.z = at[1]; player.mesh.position.copy(player.pos); if (at[2] !== undefined) player.yaw = player.mesh.rotation.y = THREE.MathUtils.degToRad(at[2]); }

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w < h ? 80 : 70;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  input.poll();
  const paused = !$('start').classList.contains('hidden') || !book.classList.contains('hidden');
  if (!paused) player.update(dt, input);
  else player.update(0, { ...input, move: { x: 0, y: 0 }, lookDelta: { x: 0, y: 0 }, jumpPressed: false, togglePressed: false, zoomDelta: 0 } as Input);
  for (const l of landmarks) l.update?.(t);
  if (!paused) discovery.update(player.pos, camera);
  renderer.render(scene, camera);
  input.endFrame();
});
