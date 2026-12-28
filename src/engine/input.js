import { codeName } from './settings.js';

/** Keyboard/mouse state mapped through remappable binds. Edge presses last exactly one update. */
export class Input {
  constructor(canvas, settings) {
    this.canvas = canvas;
    this.settings = settings;
    this.down = new Set();
    this.edges = new Set();
    this.dx = 0; this.dy = 0;
    this.locked = false;
    this.forced = false;      // debug/testing: act as if locked
    this.capture = null;      // settings menu waits for next code
    this.onUnlock = () => {};
    this.onKey = () => {};

    const press = (code, e) => {
      if (this.capture) { const c = this.capture; this.capture = null; e.preventDefault(); e.stopPropagation(); c(code); return; }
      if (!this.down.has(code)) this.edges.add(code);
      this.down.add(code);
    };
    addEventListener('keydown', (e) => {
      if (this.capture || (this.active && !/^F\d+$/.test(e.code))) e.preventDefault();
      if (!e.repeat) { press(e.code, e); this.onKey(e.code); }
    }, true);
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('mousedown', (e) => press('Mouse' + e.button, e), true);
    addEventListener('mouseup', (e) => this.down.delete('Mouse' + e.button));
    addEventListener('wheel', (e) => {
      const code = e.deltaY > 0 ? 'WheelDown' : 'WheelUp';
      if (this.capture) press(code, e); else if (this.active) this.edges.add(code);
      if (this.active) e.preventDefault();
    }, { passive: false });
    addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => {
      if (!this.active) return;
      // Some browsers emit huge bogus deltas right after locking.
      if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
      this.dx += e.movementX; this.dy += e.movementY;
    });
    addEventListener('blur', () => this.down.clear());
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === canvas;
      if (was && !this.locked) { this.down.clear(); this.onUnlock(); }
    });
  }
  get active() { return this.locked || this.forced; }
  async lock() {
    if (this.forced || this.locked) return true;
    // The promise can settle before pointerlockchange fires (and older browsers return none), so wait for the event.
    const changed = new Promise((ok) => {
      const done = () => { clearTimeout(t); document.removeEventListener('pointerlockchange', done); document.removeEventListener('pointerlockerror', done); ok(); };
      const t = setTimeout(done, 1000); document.addEventListener('pointerlockchange', done); document.addEventListener('pointerlockerror', done);
    });
    try { await this.canvas.requestPointerLock(); } catch { return false; }
    if (document.pointerLockElement !== this.canvas) await changed;
    return (this.locked = document.pointerLockElement === this.canvas);
  }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  isDown(a) { return (this.settings.binds[a] || []).some((c) => this.down.has(c)); }
  pressed(a) { return (this.settings.binds[a] || []).some((c) => this.edges.has(c)); }
  consume(a) { for (const c of this.settings.binds[a] || []) this.edges.delete(c); }
  label(a) { return codeName((this.settings.binds[a] || [])[0]); }
  /** Forget held keys and clicks, so the click that closes a menu does not also shoot. */
  flush() { this.down.clear(); this.endFrame(); }
  endFrame() { this.edges.clear(); this.dx = 0; this.dy = 0; }
}
