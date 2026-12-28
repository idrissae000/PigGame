import { clamp, lerp } from './utils.js';

/* Hills, craters and cliffs. A stage gives a height function; it is sampled every CELL metres and the same triangles are
   used for drawing (Level.terrain), walking (World.move) and shooting (World.raycast), so what you see is what you hit. */
const CELL = 2;
export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Smooth repeatable noise, 0..1. */
export function noise2(x, z, seed = 1) {
  const at = (i, j) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(seed, 144665); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return lerp(lerp(at(i, j), at(i + 1, j), a), lerp(at(i, j + 1), at(i + 1, j + 1), a), b);
}
/** Bowl with a raised rim. */
export const crater = (d, r, depth) => (d > r * 1.7 ? 0 : (d < r ? -depth * (1 - (d / r) ** 2) : 0) + depth * 0.35 * Math.exp(-((((d / r) - 1.05) / 0.25) ** 2)));
export const mound = (d, r, h) => (d >= r ? 0 : h * (1 - (d / r) ** 2) ** 2);

export class Terrain {
  constructor(fn, { x0, z0, x1, z1 }) {
    this.x0 = x0; this.z0 = z0; this.nx = Math.ceil((x1 - x0) / CELL); this.nz = Math.ceil((z1 - z0) / CELL); this.w = this.nx + 1; this.h = new Float32Array(this.w * (this.nz + 1)); this.max = 0;
    for (let j = 0; j <= this.nz; j++) for (let i = 0; i <= this.nx; i++) { let y = fn(x0 + i * CELL, z0 + j * CELL); if (Math.abs(y) < 0.03) y = 0; this.h[j * this.w + i] = y; if (y > this.max) this.max = y; }
  }
  at(x, z) {
    const a = clamp((x - this.x0) / CELL, 0, this.nx - 1e-4), b = clamp((z - this.z0) / CELL, 0, this.nz - 1e-4), i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * this.w + i, H = this.h, p = H[k], q = H[k + this.w + 1];
    return u >= v ? p + u * (H[k + 1] - p) + v * (q - H[k + 1]) : p + v * (H[k + this.w] - p) + u * (q - H[k + this.w]);
  }
  normal(x, z) { const a = this.at(x - 0.5, z) - this.at(x + 0.5, z), b = this.at(x, z - 0.5) - this.at(x, z + 0.5), l = Math.hypot(a, 1, b); return [a / l, 1 / l, b / l]; }
  /** Distance along a ray to the ground, or null. Steps shrink as the ray nears the surface. */
  ray(o, d, max) {
    let t = 0, last = 0;
    for (let n = 0; n < 400 && t <= max; n++) {
      const y = o.y + d.y * t; if (d.y >= 0 && y > this.max) return null;
      const gap = y - this.at(o.x + d.x * t, o.z + d.z * t);
      if (gap < 0) { let a = last, b = t; for (let i = 0; i < 7; i++) { const m = (a + b) / 2; if (o.y + d.y * m < this.at(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; } return b; }
      if (t === max) return null; last = t; t = Math.min(max, t + Math.max(0.4, gap * 0.55));
    }
    return null;
  }
  /** Triangles grouped by material: { name: { p, n, uv } }. Level ground is merged into long strips. */
  build(matAt, tileOf) {
    const out = {}, H = this.h, w = this.w, X = (i) => this.x0 + i * CELL, Z = (j) => this.z0 + j * CELL;
    const vert = (g, t, i, j) => { const x = X(i), z = Z(j), l = H[j * w + Math.max(0, i - 1)], r = H[j * w + Math.min(this.nx, i + 1)], u = H[Math.max(0, j - 1) * w + i], d = H[Math.min(this.nz, j + 1) * w + i], a = (l - r) / (2 * CELL), b = (u - d) / (2 * CELL), q = Math.hypot(a, 1, b); g.p.push(x, H[j * w + i], z); g.n.push(a / q, 1 / q, b / q); g.uv.push(x / t, -z / t); };
    const quad = (m, i, j, len) => { const g = out[m] ||= { p: [], n: [], uv: [] }, t = tileOf(m); for (const [a, b] of [[0, 0], [len, 1], [len, 0], [0, 0], [0, 1], [len, 1]]) vert(g, t, i + a, j + b); };
    for (let j = 0; j < this.nz; j++) {
      let run = 0, rm = null, start = 0; const flush = () => { if (run) quad(rm, start, j, run); run = 0; };
      for (let i = 0; i < this.nx; i++) {
        const k = j * w + i, a = H[k], b = H[k + 1], c = H[k + w], d = H[k + w + 1], flat = !a && !b && !c && !d, slope = Math.max(a, b, c, d) - Math.min(a, b, c, d), m = matAt(X(i) + 1, Z(j) + 1, (a + d) / 2, slope / CELL);
        if (flat && run && m === rm) { run++; continue; } flush(); if (flat) { run = 1; rm = m; start = i; } else quad(m, i, j, 1);
      }
      flush();
    }
    return out;
  }
}
