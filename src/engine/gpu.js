/* Everything that stops the game from overloading the graphics card lives here.
   Background: at 2560x1440 with 4x MSAA and no frame cap, the game drove an integrated GPU (240 Hz screen)
   hard enough that Windows reset the display driver. Raise these numbers with care. */

/** Hard ceilings on things that exist or are drawn at once. */
export const LIMITS = {
  fps: 60, menuFps: 30, pausedFps: 10,
  hostiles: 72,      // repeating spawners stop here. This costs CPU, not GPU
  enemiesDrawn: 24,  // nearest living enemies drawn as full models. This is the expensive one
  crowd: 128,        // the rest are drawn by enemies/crowd.js in a single draw call
  corpses: 12, projectiles: 48, pickups: 40, rings: 12,
};

/** pixels: most pixels rendered per frame. fill: particle overdraw allowed per system, in whole screens. */
const TIERS = {
  low: { pixels: 1.0e6, samples: 0, shadow: 0, bloom: false, lights: 4, fill: 3 },
  medium: { pixels: 2.1e6, samples: 2, shadow: 1024, bloom: true, lights: 9, fill: 5 },
  high: { pixels: 3.7e6, samples: 4, shadow: 2048, bloom: true, lights: 14, fill: 9 },
};
/** Applied on top of the chosen tier when the browser picked an integrated or software GPU. */
const INTEGRATED = { pixels: 1.3e6, samples: 0, shadow: 1024, lights: 6, fill: 4 };

export function gpuInfo(gl) {
  const x = gl.getExtension('WEBGL_debug_renderer_info'), raw = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
  const name = (raw.match(/^ANGLE \([^,]+, (.+?)(?: \(0x| Direct3D|, )/)?.[1] || raw).trim();
  const integrated = /Intel(?!.*Arc)|Radeon(\(TM\))? ((R\d |Vega \d+ )?(Mobile )?Graphics|\d{3}M\b)|SwiftShader|Basic Render|llvmpipe/i.test(raw);
  return { name, integrated };
}
export function tierFor(quality, integrated) {
  const t = { ...(TIERS[quality] || TIERS.high) };
  if (integrated) for (const k in INTEGRATED) t[k] = Math.min(t[k], INTEGRATED[k]);
  return t;
}

const MAX_IN_FLIGHT = 2, WINDOW = 60, STUCK_MS = 1500;

/**
 * Frame pacing and back-pressure. Never lets more than two frames queue on the GPU, and asks for cheaper
 * rendering (onSlow) when the GPU cannot keep up.
 */
export class GpuGuard {
  constructor(gl, onSlow) { this.gl = gl; this.onSlow = onSlow; this.fences = []; this.next = 0; this.skipped = 0; this.graceUntil = 0; this.resetWindow(); }
  resetWindow() { this.n = 0; this.sum = 0; this.blocked = 0; this.lastFrame = 0; }
  /** Stage loads compile shaders and upload textures, which says nothing about steady-state speed. */
  grace(ms = 5000) { this.graceUntil = performance.now() + ms; this.strikes = 0; this.resetWindow(); }

  /** Frame cap: true when the next frame is due. Independent of monitor refresh rate. */
  due(now, fps) {
    const step = 1000 / fps; if (this.next - now > step) this.next = now;
    if (now < this.next - 1.5) return false;
    this.next = Math.max(this.next + step, now); return true;
  }
  /** False while the GPU is still working through earlier frames. */
  ready(now) {
    const gl = this.gl;
    while (this.fences.length && gl.getSyncParameter(this.fences[0].s, gl.SYNC_STATUS) === gl.SIGNALED) gl.deleteSync(this.fences.shift().s);
    if (this.fences.length < MAX_IN_FLIGHT) return true;
    this.skipped++; this.blocked++;
    if (now > this.graceUntil && now - this.fences[0].t > STUCK_MS) { this.onSlow(true); this.grace(); }
    return false;
  }
  /** Call after submitting a frame. `measure` is false for menus and pauses, which run at a lower rate on purpose. */
  submitted(now, measure) {
    const gl = this.gl, s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); if (s) this.fences.push({ s, t: now });
    if (!measure || now < this.graceUntil) { this.resetWindow(); return; }
    const d = now - this.lastFrame; if (this.lastFrame && d < 1000) { this.sum += d; this.n++; } this.lastFrame = now;
    if (this.n < WINDOW) return;
    // Slow only counts when frames were held back by the GPU; a busy CPU is not helped by fewer pixels.
    const slow = this.sum / this.n > 1300 / LIMITS.fps && this.blocked > WINDOW * 0.1;
    this.strikes = slow ? (this.strikes || 0) + 1 : 0; this.resetWindow();
    if (this.strikes >= 2) { this.onSlow(false); this.grace(1500); }
  }
}
