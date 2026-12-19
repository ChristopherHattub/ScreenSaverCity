// Unified input: keyboard + mouse (pointer lock) on desktop, virtual stick + drag-look on touch.
export class Input {
  move = { x: 0, y: 0 }; // x strafe, y forward (-1..1)
  lookDelta = { x: 0, y: 0 };
  run = false;
  jumpPressed = false;
  togglePressed = false;
  interactPressed = false;
  useButton: HTMLButtonElement | null = null;
  zoomDelta = 0;
  readonly isTouch: boolean;

  private keys = new Set<string>();
  private stickId: number | null = null;
  private stickOrigin = { x: 0, y: 0 };
  private lookId: number | null = null;
  private lookLast = { x: 0, y: 0 };

  constructor(private canvas: HTMLCanvasElement, private ui: HTMLElement) {
    this.isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

    addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === 'Space') this.jumpPressed = true;
      if (e.code === 'KeyV') this.togglePressed = true;
      if (e.code === 'KeyE' || e.code === 'KeyF') this.interactPressed = true;
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('click', () => {
      if (!this.isTouch && document.pointerLockElement !== canvas) canvas.requestPointerLock();
    });
    addEventListener('mousemove', (e) => {
      if (document.pointerLockElement === canvas) {
        this.lookDelta.x += e.movementX;
        this.lookDelta.y += e.movementY;
      }
    });
    canvas.addEventListener('wheel', (e) => { this.zoomDelta += Math.sign(e.deltaY); }, { passive: true });

    if (this.isTouch) this.setupTouch();
  }

  private setupTouch() {
    const stick = document.createElement('div');
    stick.className = 'stick';
    const knob = document.createElement('div');
    knob.className = 'knob';
    stick.appendChild(knob);
    const jump = document.createElement('button');
    jump.className = 'tbtn jump';
    jump.textContent = 'Jump';
    const cam = document.createElement('button');
    cam.className = 'tbtn cam';
    cam.textContent = '1P/3P';
    const use = document.createElement('button');
    use.className = 'tbtn use hidden';
    use.textContent = 'Drive';
    this.useButton = use;
    this.ui.append(stick, jump, cam, use);
    use.addEventListener('touchstart', (e) => { e.preventDefault(); this.interactPressed = true; });

    jump.addEventListener('touchstart', (e) => { e.preventDefault(); this.jumpPressed = true; });
    cam.addEventListener('touchstart', (e) => { e.preventDefault(); this.togglePressed = true; });

    const R = 50;
    this.canvas.addEventListener('touchstart', (e) => {
      for (const t of Array.from(e.changedTouches)) {
        if (t.clientX < innerWidth * 0.4 && this.stickId === null) {
          this.stickId = t.identifier;
          this.stickOrigin = { x: t.clientX, y: t.clientY };
          stick.style.left = t.clientX - 60 + 'px';
          stick.style.top = t.clientY - 60 + 'px';
          stick.style.display = 'block';
          knob.style.transform = 'translate(0px,0px)';
        } else if (this.lookId === null) {
          this.lookId = t.identifier;
          this.lookLast = { x: t.clientX, y: t.clientY };
        }
      }
      e.preventDefault();
    }, { passive: false });

    this.canvas.addEventListener('touchmove', (e) => {
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === this.stickId) {
          let dx = t.clientX - this.stickOrigin.x;
          let dy = t.clientY - this.stickOrigin.y;
          const len = Math.hypot(dx, dy);
          if (len > R) { dx = (dx / len) * R; dy = (dy / len) * R; }
          knob.style.transform = `translate(${dx}px,${dy}px)`;
          this.move.x = dx / R;
          this.move.y = -dy / R;
          this.run = len > R * 0.95;
        } else if (t.identifier === this.lookId) {
          this.lookDelta.x += (t.clientX - this.lookLast.x) * 1.6;
          this.lookDelta.y += (t.clientY - this.lookLast.y) * 1.6;
          this.lookLast = { x: t.clientX, y: t.clientY };
        }
      }
      e.preventDefault();
    }, { passive: false });

    const end = (e: TouchEvent) => {
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === this.stickId) {
          this.stickId = null;
          this.move.x = this.move.y = 0;
          this.run = false;
          stick.style.display = 'none';
        } else if (t.identifier === this.lookId) this.lookId = null;
      }
    };
    this.canvas.addEventListener('touchend', end);
    this.canvas.addEventListener('touchcancel', end);
  }

  /** Call once per frame before reading state. */
  poll() {
    if (!this.isTouch || this.stickId === null) {
      const k = this.keys;
      const x = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
      const y = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
      if (!this.isTouch || x || y) { this.move.x = x; this.move.y = y; }
      if (!this.isTouch) this.run = k.has('ShiftLeft') || k.has('ShiftRight');
    }
  }

  /** Call at end of frame to clear one-shot inputs. */
  endFrame() {
    this.lookDelta.x = this.lookDelta.y = 0;
    this.jumpPressed = this.togglePressed = this.interactPressed = false;
    this.zoomDelta = 0;
  }
}
