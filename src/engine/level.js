import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mat } from './materials.js';
import { seeded } from './utils.js';

const LIGHT_POOL = 9;

function boxGeo(w, h, d, tile) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; // +x -x +y -y +z -z
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile); }
  return g;
}

/** Builds static geometry + collision together. Meshes are merged per material in finish(). */
export class Level {
  constructor(world, seed = 1) {
    this.world = world;
    this.group = new THREE.Group();
    this.batches = new Map();
    this.fires = [];
    this.rng = seeded(seed);
    this.owned = []; // textures/materials to dispose with the level
    this.oy = 0;
    // Props find their own footing on uneven ground.
    for (const k of ['car', 'crate', 'barrel', 'sandbags', 'rubble', 'lamp', 'speaker', 'watchtower', 'fire', 'building', 'chair', 'desk']) { const f = this[k]; this[k] = (...a) => (this.oy || !world.terrain ? f.apply(this, a) : this.at(a[k === 'building' ? 1 : 0], a[k === 'building' ? 2 : k === 'fire' ? 2 : 1], () => f.apply(this, a))); }
  }
  /** Build something with y = 0 meaning the ground at (x, z). */
  at(x, z, fn) { const was = this.oy; this.oy = this.world.oy = this.world.ground(x, z); try { return fn(); } finally { this.oy = this.world.oy = was; } }
  /** Give the level hills. matAt(x, z, height, slope) names the surface of each patch. Call before placing anything. */
  terrain(fn, matAt) {
    const parts = this.world.setTerrain(fn).build(matAt, (m) => mat(m).userData.tile);
    for (const m in parts) { const g = new THREE.BufferGeometry(), q = parts[m]; g.setAttribute('position', new THREE.Float32BufferAttribute(q.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(q.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(q.uv, 2)); this.push(m, g, false); }
  }
  push(name, geo, shadow = true) {
    if (this.oy) geo.translate(0, this.oy, 0);
    const k = name + (shadow ? '' : '|ns');
    if (!this.batches.has(k)) this.batches.set(k, []);
    this.batches.get(k).push(geo.index ? geo.toNonIndexed() : geo);
  }
  /** Box sitting on y. opts: {collide, rot, shadow} plus any collider flags. */
  box(name, x, y, z, w, h, d, o = {}) {
    const g = boxGeo(w, h, d, mat(name).userData.tile);
    if (o.rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...(Array.isArray(o.rot) ? o.rot : [0, o.rot, 0]))));
    g.translate(x, y + h / 2, z);
    this.push(name, g, o.shadow !== false);
    if (o.collide === false) return null;
    const r = typeof o.rot === 'number' ? o.rot : 0, c = Math.abs(Math.cos(r)), s = Math.abs(Math.sin(r));
    return this.world.addBox(x, y, z, w * c + d * s, h, w * s + d * c, o.tag ? { tag: o.tag } : {});
  }
  deco(name, x, y, z, w, h, d, rot = 0) { return this.box(name, x, y, z, w, h, d, { collide: false, rot }); }
  cyl(name, x, y, z, r1, r2, h, o = {}) {
    const g = new THREE.CylinderGeometry(r1, r2, h, o.seg || 12);
    if (o.rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...o.rot)));
    g.translate(x, y + h / 2, z);
    this.push(name, g);
    if (o.collide !== false) this.world.addBox(x, y, z, Math.max(r1, r2) * 1.7, h, Math.max(r1, r2) * 1.7);
  }
  ground(name, x, z, w, d, y = 0) {
    const g = new THREE.PlaneGeometry(w, d), t = mat(name).userData.tile, uv = g.attributes.uv;
    for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * w / t, uv.getY(i) * d / t);
    g.rotateX(-Math.PI / 2); g.translate(x, y, z);
    this.push(name, g);
  }
  /** Stand-alone mesh for things that move (doors etc). */
  dynBox(name, x, y, z, w, h, d) {
    const mesh = new THREE.Mesh(boxGeo(w, h, d, mat(name).userData.tile), mat(name));
    mesh.position.set(x, this.oy + y + h / 2, z); mesh.castShadow = mesh.receiveShadow = true;
    this.group.add(mesh);
    const collider = this.world.addBox(x, y, z, w, h, d);
    return { mesh, collider, open: () => { mesh.visible = false; collider.on = false; this.world.buildNav(); } };
  }
  /** Wall along x or z with door gaps. gaps: [[offsetFromCentre, width, height?]] */
  wall(name, x, z, len, h, axis, gaps = [], th = 0.4, y = 0) {
    const put = (off, l, yy, hh) => l > 0.02 && hh > 0.02 && (axis === 'x' ? this.box(name, x + off, yy, z, l, hh, th) : this.box(name, x, yy, z + off, th, hh, l));
    let a = -len / 2;
    for (const [o, w, gh = 2.6] of [...gaps].sort((p, q) => p[0] - q[0])) {
      put((a + o - w / 2) / 2, o - w / 2 - a, y, h);
      put(o, w, y + gh, h - gh);
      a = o + w / 2;
    }
    put((a + len / 2) / 2, len / 2 - a, y, h);
  }
  room(name, x, z, w, d, h, gaps = {}, th = 0.4) {
    this.wall(name, x, z - d / 2, w + th, h, 'x', gaps.n, th);
    this.wall(name, x, z + d / 2, w + th, h, 'x', gaps.s, th);
    this.wall(name, x - w / 2, z, d - th, h, 'z', gaps.w, th);
    this.wall(name, x + w / 2, z, d - th, h, 'z', gaps.e, th);
  }
  roof(name, x, z, w, d, y, th = 0.3) { this.box(name, x, y, z, w, th, d); }

  light(x, y, z, color = '#ffd9a0', intensity = 20, dist = 14, o = {}) {
    // Virtual: only the nearest few get a real light each frame (see update), so big maps stay cheap.
    const l = { position: new THREE.Vector3(x, y + this.oy, z), color: new THREE.Color(color), distance: dist, intensity, userData: { base: intensity, flicker: o.flicker || 0, seed: this.rng() * 99 } };
    (this.virtual ||= []).push(l);
    return l;
  }
  spot(x, y, z, tx, ty, tz, color, intensity, angle = 0.7, dist = 25, shadow = true) {
    const l = new THREE.SpotLight(color, intensity, dist, angle, 0.6, 1.6);
    l.position.set(x, y, z); l.target.position.set(tx, ty, tz); l.castShadow = shadow;
    l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.001; l.shadow.normalBias = 0.03;
    l.userData = { base: intensity, flicker: 0, seed: 0 };
    this.group.add(l, l.target);
    (this.lights ||= []).push(l);
    return l;
  }

  /** Solid building block with ledges, parapet, rooftop clutter and an optional shattered crown. */
  building(m, x, z, w, d, h, o = {}) {
    this.box(m, x, 0, z, w, h, d);
    this.deco('concrete', x, 3.5, z, w + 0.35, 0.28, d + 0.35); this.deco('concrete', x, h - 0.2, z, w + 0.4, 0.5, d + 0.4); this.deco('concrete', x, 0, z, w + 0.2, 0.7, d + 0.2);
    const r = this.rng;
    if (o.ruin ?? r() < 0.4) for (let i = 0; i < 5; i++) { const bw = w * (0.15 + r() * 0.3), bd = d * (0.15 + r() * 0.3); this.deco(m, x + (r() - 0.5) * (w - bw), h, z + (r() - 0.5) * (d - bd), bw, 1 + r() * 4, bd); }
    else { this.deco('metal', x + (r() - 0.5) * w * 0.5, h + 0.3, z + (r() - 0.5) * d * 0.5, 2.4, 1.8, 2); this.cyl('rust', x + (r() - 0.5) * w * 0.6, h + 0.3, z + (r() - 0.5) * d * 0.6, 0.9, 0.9, 2.4, { collide: false }); this.deco('metal', x + w * 0.3, h, z - d * 0.3, 0.08, 6, 0.08); }
  }
  /** Row of mismatched buildings along an axis; used to wall in arenas and streets. */
  skyline(x, z, len, axis, depth = 12, lo = 9, hi = 24) {
    const mats = ['facadeA', 'facadeB', 'facadeC', 'brick']; let a = -len / 2, i = Math.floor(this.rng() * 4);
    while (a < len / 2 - 0.1) { let w = 9 + this.rng() * 9; if (len / 2 - a - w < 7) w = len / 2 - a; const h = lo + this.rng() * (hi - lo), c = a + w / 2; this.building(mats[i++ % 4], axis === 'x' ? x + c : x, axis === 'x' ? z : z + c, axis === 'x' ? w : depth, axis === 'x' ? depth : w, h); a += w; }
  }

  // ---- props ----
  crate(x, z, s = 1.1, y = 0) { this.box('wood', x, y, z, s, s, s, { rot: 0 }); }
  barrel(x, z, fire = false) { this.cyl('rust', x, 0, z, 0.36, 0.36, 1.05); if (fire) this.fire(x, 1.0, z, 0.6); }
  fire(x, y, z, size = 1, light = false) { this.fires.push({ x, y: y + this.oy, z, size }); if (light) this.light(x, y + 1.2, z, '#ff7a2a', 34 * size, 16, { flicker: 0.45 }); }
  sandbags(x, z, len, axis = 'x') {
    for (let r = 0; r < 3; r++) for (let i = 0; i < len / 0.7 - (r % 2) * 0.5; i++) {
      const o = -len / 2 + 0.35 + i * 0.7 + (r % 2) * 0.35, g = new THREE.CapsuleGeometry(0.17, 0.38, 3, 8);
      g.rotateZ(Math.PI / 2); if (axis === 'z') g.rotateY(Math.PI / 2);
      g.translate(axis === 'x' ? x + o : x, 0.17 + r * 0.3, axis === 'x' ? z : z + o);
      this.push('flat:#6d6250:0.95', g);
    }
    this.world.addBox(x, 0, z, axis === 'x' ? len : 0.5, 0.95, axis === 'x' ? 0.5 : len);
  }
  car(x, z, axis = 'x', color = '#5b3230', burnt = false) {
    const body = burnt ? 'rust' : `flat:${color}:0.45:0.4`, X = axis === 'x', r = X ? 0 : Math.PI / 2;
    const at = (lx, ly, lz, w, h, d, m) => { const px = X ? lx : lz, pz = X ? lz : -lx; this.box(m, x + px, ly, z + pz, w, h, d, { collide: false, rot: r }); };
    at(0, 0.38, 0, 4.2, 0.55, 1.8, body); at(-0.2, 0.93, 0, 2.2, 0.55, 1.55, burnt ? 'flat:#111111:0.9' : 'flat:#10151a:0.1:0.5'); at(-0.2, 1.46, 0, 2.0, 0.07, 1.5, body);
    at(2.08, 0.45, 0, 0.12, 0.25, 1.7, 'flat:#222222:0.6'); at(-2.08, 0.45, 0, 0.12, 0.25, 1.7, 'flat:#222222:0.6');
    if (!burnt) { at(2.12, 0.62, 0.6, 0.06, 0.16, 0.35, 'flat:#cccccc:0.2'); at(2.12, 0.62, -0.6, 0.06, 0.16, 0.35, 'flat:#cccccc:0.2'); }
    for (const a of [-1.35, 1.35]) for (const b of [-0.85, 0.85]) {
      const g = new THREE.CylinderGeometry(0.36, 0.36, 0.24, 14); g.rotateX(Math.PI / 2); if (!X) g.rotateY(Math.PI / 2);
      g.translate(x + (X ? a : b), 0.36, z + (X ? b : a)); this.push('flat:#151515:0.95', g);
    }
    this.world.addBox(x, 0, z, X ? 4.3 : 1.9, 1.45, X ? 1.9 : 4.3);
    if (burnt) this.fire(x, 0.9, z, 0.9);
  }
  rubble(x, z, n = 8, spread = 2, collide = true) {
    for (let i = 0; i < n; i++) {
      const s = 0.2 + this.rng() * 0.75, a = this.rng() * 7, r = this.rng() * spread;
      this.box(this.rng() > 0.4 ? 'concrete' : 'brick', x + Math.cos(a) * r, -s * 0.2, z + Math.sin(a) * r, s * 1.4, s * 0.8, s, { collide: false, rot: [this.rng(), this.rng() * 6, this.rng()] });
    }
    if (collide && spread <= 2.5) this.world.addBox(x, 0, z, spread * 0.9, 0.55, spread * 0.9);
  }
  lamp(x, z, on = false, dir = 1) {
    this.cyl('metal', x, 0, z, 0.07, 0.11, 6); this.deco('metal', x + dir * 0.7, 5.95, z, 1.6, 0.1, 0.12);
    this.deco(on ? 'glow:#ffd9a0:3' : 'flat:#333333', x + dir * 1.35, 5.86, z, 0.55, 0.09, 0.22);
    if (on) this.light(x + dir * 1.35, 5.4, z, '#ffcf96', 45, 17, { flicker: 0.06 });
  }
  speaker(x, y, z) { this.cyl('metal', x, 0, z, 0.06, 0.08, y, { seg: 8 }); for (const s of [-1, 1]) this.cyl('flat:#8d8d85:0.5:0.4', x + s * 0.3, y - 0.3, z, 0.24, 0.09, 0.45, { rot: [0, 0, -s * Math.PI / 2], collide: false }); (this.speakers ||= []).push(new THREE.Vector3(x, y + this.oy, z)); }
  watchtower(x, z, h = 6) {
    for (const a of [-1.5, 1.5]) for (const b of [-1.5, 1.5]) this.box('wood', x + a, 0, z + b, 0.25, h, 0.25);
    this.box('wood', x, h, z, 3.8, 0.2, 3.8);
    for (const [a, b, w, d] of [[0, -1.8, 3.8, 0.12], [0, 1.8, 3.8, 0.12], [-1.8, 0, 0.12, 3.8], [1.8, 0, 0.12, 3.8]]) this.box('wood', x + a, h + 0.2, z + b, w, 0.75, d, { tag: 'rail' });
    for (const a of [-1.7, 1.7]) for (const b of [-1.7, 1.7]) this.deco('wood', x + a, h + 0.2, z + b, 0.14, 2.3, 0.14);
    this.deco('metal', x, h + 2.5, z, 4.2, 0.12, 4.2);
    for (let i = 0; i < 6; i++) this.deco('wood', x, i * h / 6 + 0.5, z - 1.55, 3, 0.1, 0.08);
  }
  fence(x, z, len, axis = 'x', h = 3) {
    const n = Math.max(1, Math.round(len / 3));
    for (let i = 0; i <= n; i++) { const o = -len / 2 + i * len / n; this.deco('metal', axis === 'x' ? x + o : x, 0, axis === 'x' ? z : z + o, 0.14, h + 0.2, 0.14); }
    for (const y of [0.05, h * 0.5, h - 0.25]) this.deco('metal', x, y, z, axis === 'x' ? len : 0.08, 0.1, axis === 'x' ? 0.08 : len);
    this.deco('rust', x, 0.15, z, axis === 'x' ? len : 0.04, h * 0.68, axis === 'x' ? 0.04 : len);
    this.world.addBox(x, 0, z, axis === 'x' ? len : 0.2, h, axis === 'x' ? 0.2 : len);
  }
  desk(x, z, w = 2, d = 0.9, axis = 'x') { const [a, b] = axis === 'x' ? [w, d] : [d, w]; this.box('metal', x, 0.72, z, a, 0.08, b, { collide: false }); for (const s of [-1, 1]) this.deco('metal', x + (axis === 'x' ? s * (w / 2 - 0.1) : 0), 0, z + (axis === 'x' ? 0 : s * (w / 2 - 0.1)), axis === 'x' ? 0.08 : d * 0.9, 0.72, axis === 'x' ? d * 0.9 : 0.08); this.world.addBox(x, 0, z, a, 0.8, b); }
  /** Emissive screen on a stand/wall; yaw faces +z by default. */
  screen(x, y, z, w = 0.8, h = 0.5, yaw = 0, color = '#5fd0c0', k = 1.4) {
    this.deco('flat:#0c0d0f:0.4', x, y, z, w + 0.08, h + 0.08, 0.08, yaw);
    this.deco(`glow:${color}:${k}`, x + Math.sin(yaw) * 0.05, y + 0.04, z + Math.cos(yaw) * 0.05, w, h, 0.01, yaw);
  }
  chair(x, z, yaw = 0) {
    const p = (lx, y, lz, w, h, d) => this.deco('wood', x + lx * Math.cos(yaw) + lz * Math.sin(yaw), y, z - lx * Math.sin(yaw) + lz * Math.cos(yaw), w, h, d, yaw);
    p(0, 0.45, 0, 0.5, 0.06, 0.5); p(0, 0.5, -0.23, 0.5, 0.6, 0.05);
    for (const a of [-0.2, 0.2]) for (const b of [-0.2, 0.2]) p(a, 0, b, 0.05, 0.45, 0.05);
  }
  /** Flat panel with canvas-drawn text; used for signs, graffiti and propaganda posters. */
  panel(x, y, z, w, h, yaw, draw, o = {}) {
    const c = document.createElement('canvas'); c.width = Math.round(256 * Math.min(4, Math.max(1, w / h))); c.height = Math.round(c.width * h / w);
    draw(c.getContext('2d'), c.width, c.height);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const m = o.glow ? new THREE.MeshBasicMaterial({ map: t, transparent: true }) : new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, transparent: !!o.alpha });
    if (o.glow) m.color.setScalar(o.glow);
    m.polygonOffset = true; m.polygonOffsetFactor = -2;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    mesh.position.set(x, y + this.oy, z); mesh.rotation.y = yaw; mesh.receiveShadow = true;
    this.group.add(mesh); this.owned.push(t, m);
    return mesh;
  }
  sign(text, x, y, z, w, h, yaw = 0, color = '#ffffff', bg = null, glow = 0) {
    return this.panel(x, y, z, w, h, yaw, (g, W, H) => {
      if (bg) { g.fillStyle = bg; g.fillRect(0, 0, W, H); }
      const lines = text.split('\n'); let s = H / lines.length * 0.78;
      const f = (q) => `${q}px Impact, "Arial Narrow", sans-serif`;
      g.font = f(s); const m = Math.max(...lines.map((l) => g.measureText(l).width)); if (m > W * 0.92) { s *= W * 0.92 / m; g.font = f(s); }
      g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
      lines.forEach((l, i) => g.fillText(l, W / 2, H * (i + 0.5) / lines.length + s * 0.04));
    }, { glow, alpha: !bg });
  }

  finish() {
    this.pool = Array.from({ length: Math.min(this.poolSize || LIGHT_POOL, this.maxLights ?? Infinity, this.virtual?.length || 0) }, () => { const l = new THREE.PointLight(0xffffff, 0, 10, 1.8); this.group.add(l); return l; });
    for (const [k, geos] of this.batches) {
      const name = k.replace('|ns', ''), mesh = new THREE.Mesh(mergeGeometries(geos), mat(name));
      const glow = name.startsWith('glow:') || name === 'glass';
      mesh.castShadow = !k.endsWith('|ns') && !glow; mesh.receiveShadow = !glow;
      mesh.matrixAutoUpdate = false;
      this.group.add(mesh);
      geos.forEach((g) => g.dispose());
    }
    this.batches.clear();
    this.world.buildNav();
    return this.group;
  }
  update(t, cam) {
    for (const l of [...(this.lights || []), ...(this.virtual || [])]) if (l.userData.flicker || !l.isLight) {
      const s = l.userData.seed, n = Math.sin(t * 11 + s) * 0.5 + Math.sin(t * 23.7 + s * 2) * 0.3 + Math.sin(t * 5.1 + s) * 0.2;
      l.intensity = l.userData.base * (1 + n * l.userData.flicker);
    }
    if (!this.pool?.length) return;
    const near = this.virtual.map((l) => [l.position.distanceTo(cam), l]).sort((a, b) => a[0] - b[0]), edge = near[this.pool.length]?.[0] ?? Infinity;
    this.pool.forEach((p, i) => { const [d, l] = near[i]; p.position.copy(l.position); p.color.copy(l.color); p.distance = l.distance; p.intensity = l.intensity * Math.min(1, (edge - d) / 5); });
  }
  dispose() {
    this.group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); if (o.isLight) o.dispose?.(); });
    this.owned.forEach((o) => o.dispose());
    this.group.removeFromParent();
  }
}
