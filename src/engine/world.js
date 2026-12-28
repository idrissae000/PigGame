import { Vector3 } from 'three';
import { Terrain } from './terrain.js';

const CELL = 8;
const key = (i, j) => i * 4096 + j;

/** Static collision (axis-aligned boxes in a spatial hash) + a 1m navigation grid. Ground is y = 0 unless the level sets a terrain. */
export class World {
  constructor(bounds) {
    this.bounds = bounds; // {x0,z0,x1,z1}
    this.colliders = [];
    this.hash = new Map();
    this.w = Math.ceil(bounds.x1 - bounds.x0);
    this.h = Math.ceil(bounds.z1 - bounds.z0);
    this.blocked = new Uint8Array(this.w * this.h);
    this.flow = new Float32Array(this.w * this.h).fill(Infinity);
    this.flowCell = -1; this.oy = 0; this.terrain = null;
  }
  setTerrain(fn, pad = 14) { const b = this.bounds; return (this.terrain = new Terrain(fn, { x0: b.x0 - pad, z0: b.z0 - pad, x1: b.x1 + pad, z1: b.z1 + pad })); }
  /** Height of the bare ground, ignoring anything standing on it. */
  ground(x, z) { return this.terrain ? this.terrain.at(x, z) : 0; }

  addBox(x, y, z, w, h, d, opts = {}) {
    y += this.oy;
    const c = { x0: x - w / 2, y0: y, z0: z - d / 2, x1: x + w / 2, y1: y + h, z1: z + d / 2, on: true, ...opts };
    this.colliders.push(c);
    for (let i = Math.floor(c.x0 / CELL); i <= Math.floor(c.x1 / CELL); i++)
      for (let j = Math.floor(c.z0 / CELL); j <= Math.floor(c.z1 / CELL); j++) {
        const k = key(i + 1024, j + 1024);
        if (!this.hash.has(k)) this.hash.set(k, []);
        this.hash.get(k).push(c);
      }
    return c;
  }

  near(x0, z0, x1, z1) {
    const out = new Set();
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++)
      for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
        const list = this.hash.get(key(i + 1024, j + 1024));
        if (list) for (const c of list) if (c.on) out.add(c);
      }
    return out;
  }

  /** Move an upright box (half-width r, height h), sliding on walls and stepping up small ledges. */
  move(pos, r, h, dx, dy, dz, step = 0.45, snap = 0) {
    const res = { hitX: false, hitZ: false, grounded: false, hitHead: false };
    const near = this.near(Math.min(pos.x, pos.x + dx) - r, Math.min(pos.z, pos.z + dz) - r,
      Math.max(pos.x, pos.x + dx) + r, Math.max(pos.z, pos.z + dz) + r);
    const hits = (x, y, z) => {
      let top = -Infinity;
      for (const c of near)
        if (x + r > c.x0 && x - r < c.x1 && z + r > c.z0 && z - r < c.z1 && y + h > c.y0 && y < c.y1 - 1e-4) top = Math.max(top, c.y1);
      return top;
    };
    const axis = (nx, nz, flag) => {
      if (this.terrain && this.ground(nx, nz) - pos.y > 0.06 + 1.15 * (Math.abs(nx - pos.x) + Math.abs(nz - pos.z))) { res[flag] = true; return; } // too steep to climb
      const top = hits(nx, pos.y, nz);
      if (top === -Infinity) { pos.x = nx; pos.z = nz; return; }
      if (top - pos.y <= step && hits(nx, top + 0.001, nz) === -Infinity) { pos.x = nx; pos.z = nz; pos.y = top + 0.001; return; }
      res[flag] = true;
    };
    if (dx) axis(pos.x + dx, pos.z, 'hitX');
    if (dz) axis(pos.x, pos.z + dz, 'hitZ');
    let ny = pos.y + dy;
    for (const c of near) {
      if (pos.x + r <= c.x0 || pos.x - r >= c.x1 || pos.z + r <= c.z0 || pos.z - r >= c.z1) continue;
      if (dy <= 0 && pos.y >= c.y1 - 0.02 && ny < c.y1) { ny = c.y1; res.grounded = true; }
      if (dy > 0 && pos.y + h <= c.y0 + 0.02 && ny + h > c.y0) { ny = c.y0 - h - 0.001; res.hitHead = true; }
    }
    const gy = this.ground(pos.x, pos.z); if (ny <= gy || (!res.grounded && dy <= 0 && ny - gy < snap)) { ny = gy; res.grounded = true; } // snap keeps feet on the ground going downhill
    pos.y = ny;
    pos.x = Math.min(this.bounds.x1 - r, Math.max(this.bounds.x0 + r, pos.x));
    pos.z = Math.min(this.bounds.z1 - r, Math.max(this.bounds.z0 + r, pos.z));
    return res;
  }

  /** Nearest hit against boxes and the ground plane. */
  raycast(o, d, max = 200) {
    let best = max, hit = null, axis = 1, sign = 1;
    let slope = null;
    if (this.terrain) { const t = this.terrain.ray(o, d, max); if (t !== null) { best = t; hit = 'ground'; slope = this.terrain.normal(o.x + d.x * t, o.z + d.z * t); } }
    else if (d.y < -1e-6) { const t = -o.y / d.y; if (t >= 0 && t < best) { best = t; hit = 'ground'; } }
    for (const c of this.colliders) {
      if (!c.on || c.noShot) continue;
      let t0 = 0, t1 = best, ax = -1, sg = 1;
      for (let a = 0; a < 3; a++) {
        const p = a === 0 ? o.x : a === 1 ? o.y : o.z, v = a === 0 ? d.x : a === 1 ? d.y : d.z;
        const lo = a === 0 ? c.x0 : a === 1 ? c.y0 : c.z0, hi = a === 0 ? c.x1 : a === 1 ? c.y1 : c.z1;
        if (Math.abs(v) < 1e-9) { if (p < lo || p > hi) { t0 = 1; t1 = 0; break; } continue; }
        let n = (lo - p) / v, f = (hi - p) / v;
        if (n > f) { const s = n; n = f; f = s; }
        if (n > t0) { t0 = n; ax = a; sg = v > 0 ? -1 : 1; }
        if (f < t1) t1 = f;
        if (t0 > t1) break;
      }
      if (t0 <= t1 && ax >= 0 && t0 < best) { best = t0; hit = c; axis = ax; sign = sg; slope = null; }
    }
    if (!hit) return null;
    const normal = slope ? new Vector3(...slope) : new Vector3(axis === 0 ? sign : 0, axis === 1 ? sign : 0, axis === 2 ? sign : 0);
    return { t: best, collider: hit, normal, point: new Vector3(o.x + d.x * best, o.y + d.y * best, o.z + d.z * best) };
  }

  /** True if nothing solid lies between two points. */
  sees(a, b) {
    const d = new Vector3(b.x - a.x, b.y - a.y, b.z - a.z);
    const len = d.length();
    if (len < 0.01) return true;
    return !this.raycast(a, d.divideScalar(len), len - 0.05);
  }

  // ---- navigation ----
  buildNav() {
    this.blocked.fill(0);
    const pad = 0.4;
    for (const c of this.colliders) {
      if (!c.on) continue; const base = this.ground((c.x0 + c.x1) / 2, (c.z0 + c.z1) / 2); if (c.y1 - base < 0.5 || c.y0 - base > 1.7) continue;
      const i0 = Math.max(0, Math.ceil(c.x0 - pad - this.bounds.x0 - 0.5)), i1 = Math.min(this.w - 1, Math.floor(c.x1 + pad - this.bounds.x0 - 0.5));
      const j0 = Math.max(0, Math.ceil(c.z0 - pad - this.bounds.z0 - 0.5)), j1 = Math.min(this.h - 1, Math.floor(c.z1 + pad - this.bounds.z0 - 0.5));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) this.blocked[j * this.w + i] = 1;
    }
    if (this.terrain) for (let c = 0; c < this.blocked.length; c++) { const x = this.cx(c), z = this.cz(c), h = this.ground(x, z); if (Math.max(Math.abs(this.ground(x + 1, z) - h), Math.abs(this.ground(x, z + 1) - h)) > 1.05) this.blocked[c] = 1; }
    this.flowCell = -1;
  }
  cell(x, z) {
    const i = Math.floor(x - this.bounds.x0), j = Math.floor(z - this.bounds.z0);
    return i < 0 || j < 0 || i >= this.w || j >= this.h ? -1 : j * this.w + i;
  }
  cx(c) { return this.bounds.x0 + (c % this.w) + 0.5; }
  cz(c) { return this.bounds.z0 + Math.floor(c / this.w) + 0.5; }
  isFree(x, z) { const c = this.cell(x, z); return c >= 0 && !this.blocked[c]; }

  /** Nearest open cell centre to a point (spiral search). */
  nearestFree(x, z, maxR = 8) {
    if (this.isFree(x, z)) return { x, z };
    for (let r = 1; r <= maxR; r++)
      for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++)
        if (Math.max(Math.abs(i), Math.abs(j)) === r && this.isFree(x + i, z + j)) { const c = this.cell(x + i, z + j); return { x: this.cx(c), z: this.cz(c) }; }
    return { x, z };
  }
  neighbours(c, fn) {
    const w = this.w, i = c % w, j = (c / w) | 0;
    const L = i > 0 && !this.blocked[c - 1], R = i < w - 1 && !this.blocked[c + 1];
    const U = j > 0 && !this.blocked[c - w], D = j < this.h - 1 && !this.blocked[c + w];
    if (L) fn(c - 1, 1); if (R) fn(c + 1, 1); if (U) fn(c - w, 1); if (D) fn(c + w, 1);
    if (L && U && !this.blocked[c - w - 1]) fn(c - w - 1, 1.414);
    if (R && U && !this.blocked[c - w + 1]) fn(c - w + 1, 1.414);
    if (L && D && !this.blocked[c + w - 1]) fn(c + w - 1, 1.414);
    if (R && D && !this.blocked[c + w + 1]) fn(c + w + 1, 1.414);
  }
  /** Distance field from the player, shared by every chasing enemy. */
  updateFlow(x, z, maxDist = 70) {
    const f = this.nearestFree(x, z, 4), start = this.cell(f.x, f.z);
    if (start < 0 || start === this.flowCell) return;
    this.flowCell = start;
    this.flow.fill(Infinity);
    this.flow[start] = 0;
    const q = [start];
    for (let n = 0; n < q.length; n++) {
      const c = q[n], base = this.flow[c];
      if (base > maxDist) continue;
      this.neighbours(c, (m, cost) => { if (base + cost < this.flow[m] - 0.01) { this.flow[m] = base + cost; q.push(m); } });
    }
  }
  /** Next waypoint towards the player, or null when unreachable. */
  flowNext(x, z) {
    const f = this.nearestFree(x, z, 3), c = this.cell(f.x, f.z);
    if (c < 0 || this.flow[c] === Infinity) return null;
    let best = this.flow[c], to = c;
    this.neighbours(c, (m) => { if (this.flow[m] < best) { best = this.flow[m]; to = m; } });
    return { x: this.cx(to), z: this.cz(to), dist: this.flow[c] };
  }
  /** A* for patrols, lures and allies. */
  path(ax, az, bx, bz, limit = 6000) {
    const A = this.nearestFree(ax, az), B = this.nearestFree(bx, bz);
    const s = this.cell(A.x, A.z), e = this.cell(B.x, B.z);
    if (s < 0 || e < 0) return [];
    const g = new Map([[s, 0]]), from = new Map(), heap = [[0, s]], w = this.w;
    const H = (c) => Math.hypot((c % w) - (e % w), ((c / w) | 0) - ((e / w) | 0));
    const push = (n) => { let i = heap.push(n) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= n[0]) break; heap[i] = heap[p]; i = p; } heap[i] = n; };
    const pop = () => {
      const top = heap[0], n = heap.pop();
      if (heap.length) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++; if (heap[k][0] >= n[0]) break; heap[i] = heap[k]; i = k; } heap[i] = n; }
      return top;
    };
    const closed = new Set();
    while (heap.length && limit--) {
      const c = pop()[1];
      if (c === e) {
        const out = []; let p = c;
        while (p !== s) { out.push({ x: this.cx(p), z: this.cz(p) }); p = from.get(p); }
        return out.reverse();
      }
      if (closed.has(c)) continue;
      closed.add(c);
      this.neighbours(c, (m, cost) => { const ng = g.get(c) + cost; if (ng < (g.get(m) ?? Infinity)) { g.set(m, ng); from.set(m, c); push([ng + H(m), m]); } });
    }
    return [];
  }
}
