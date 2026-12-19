import * as THREE from 'three';
import { GAME_NAME } from '../config';

// Photo mode: grabs the current frame, adds a branded caption bar, and offers share / save.
export async function takePhoto(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, found: number, total: number, place: string) {
  renderer.render(scene, camera);
  const src = renderer.domElement;
  const w = src.width, h = src.height;
  const shot = document.createElement('canvas');
  shot.width = w; shot.height = h;
  const g = shot.getContext('2d')!;
  g.drawImage(src, 0, 0); // must happen in the same task as render()
  const bar = Math.round(h * 0.13);
  const grad = g.createLinearGradient(0, h - bar * 1.6, 0, h);
  grad.addColorStop(0, 'rgba(20,11,54,0)');
  grad.addColorStop(1, 'rgba(20,11,54,0.92)');
  g.fillStyle = grad;
  g.fillRect(0, h - bar * 1.6, w, bar * 1.6);
  const pad = Math.round(h * 0.035);
  g.textBaseline = 'alphabetic';
  g.fillStyle = '#ffb86b';
  g.font = `800 ${Math.round(bar * 0.42)}px system-ui, -apple-system, sans-serif`;
  g.fillText(GAME_NAME.toUpperCase(), pad, h - pad - bar * 0.32);
  g.fillStyle = '#f1e6ff';
  g.font = `600 ${Math.round(bar * 0.22)}px system-ui, -apple-system, sans-serif`;
  g.fillText(`${place} · ${found}/${total} secrets found`, pad, h - pad);
  g.textAlign = 'right';
  g.fillStyle = '#5ef2ff';
  g.fillText(location.host || 'play in your browser', w - pad, h - pad);

  const blob: Blob = await new Promise((res) => shot.toBlob((b) => res(b!), 'image/png'));
  return { blob, url: URL.createObjectURL(blob) };
}

export function showPhoto(blob: Blob, url: string, onClose: () => void) {
  const wrap = document.createElement('div');
  wrap.className = 'overlay photo';
  const img = document.createElement('img');
  img.src = url;
  img.alt = 'Your photo';
  const row = document.createElement('div');
  row.className = 'row';
  const file = new File([blob], 'screensaver-city.png', { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    const share = document.createElement('button');
    share.className = 'big';
    share.textContent = 'Share';
    share.addEventListener('click', () => { nav.share({ files: [file], title: 'Screensaver City' }).catch(() => {}); });
    row.append(share);
  }
  const save = document.createElement('a');
  save.className = 'big';
  save.textContent = 'Save';
  save.href = url;
  save.download = 'screensaver-city.png';
  const close = document.createElement('button');
  close.className = 'pill';
  close.textContent = 'Back to the city';
  close.addEventListener('click', () => { wrap.remove(); URL.revokeObjectURL(url); onClose(); });
  row.append(save, close);
  wrap.append(img, row);
  document.getElementById('ui')!.append(wrap);
}
