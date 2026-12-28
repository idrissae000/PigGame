import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Enemy } from './enemy.js';
import { angleDiff, clamp, damp, rand, dist2D } from '../engine/utils.js';

/* Fahad's tanks and helicopters. They are ordinary enemies to everything else in the game (targets, waves, explosions, abilities);
   only the body, the hit box and the behaviour differ. Placeholder art: boxes merged into 2 or 3 meshes, so one costs less to draw than a person. */
const V3 = THREE.Vector3;
const paint = (g, c) => { const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const box = (c, x, y, z, w, h, d, rx = 0) => paint(new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z), c);
const cyl = (c, x, y, z, r, h, ax = 'y', r2 = r) => { const g = new THREE.CylinderGeometry(r, r2, h, 14); if (ax === 'x') g.rotateZ(Math.PI / 2); if (ax === 'z') g.rotateX(Math.PI / 2); return paint(g.translate(x, y, z), c); };
const G = '#3b4632', D = '#1b1d1c', M = '#565d58', R = '#7a2a20';
const SHAPES = {
  tank: () => ({
    base: [box(G, 0, 1.05, 0, 2.3, 0.75, 5.2), box(G, 0, 0.95, 2.62, 2.3, 0.5, 0.7, 0.6), box(D, 0, 1.2, -2.66, 1.7, 0.45, 0.12), box(M, 0, 1.46, -1.9, 1.6, 0.1, 1.1), ...[-1, 1].flatMap((q) => [box(D, q * 1.42, 0.55, 0, 0.62, 1.0, 5.5), box(G, q * 1.42, 1.12, 0, 0.72, 0.12, 5.7), ...[-2, -1, 0, 1, 2].map((z) => cyl(M, q * 1.74, 0.5, z, 0.4, 0.06, 'x')), box(R, q * 1.76, 0.95, 2.2, 0.04, 0.3, 0.7)])],
    top: [box(G, 0, 0.35, -0.1, 1.9, 0.7, 2.3), box(M, 0, 0.35, 1.15, 0.9, 0.5, 0.4), cyl(D, 0, 0.38, 2.9, 0.13, 3.4, 'z'), cyl(D, 0, 0.38, 4.55, 0.2, 0.4, 'z'), cyl(M, -0.45, 0.78, -0.4, 0.36, 0.16), cyl(D, 0.6, 0.62, 1.4, 0.06, 0.9, 'z'), box(R, 0, 0.36, -1.27, 1.3, 0.4, 0.04)],
  }),
  heli: () => ({
    base: [box(G, 0, 0, 0.2, 1.7, 1.5, 3.2), box('#101a20', 0, 0.15, 1.95, 1.4, 1.0, 0.7, 0.35), box(G, 0, -0.35, 2.2, 1.2, 0.5, 0.9), box(G, 0, 0.3, -3.1, 0.42, 0.5, 3.8), box(G, 0, 0.95, -4.85, 0.12, 1.4, 0.8), box(M, 0, 0.92, 0, 0.8, 0.4, 1.8), cyl(D, 0, 1.25, 0, 0.09, 0.5), box(G, 0, -0.2, 0, 4.2, 0.12, 0.7), ...[-1, 1].flatMap((q) => [cyl(D, q * 1.75, -0.42, 0.1, 0.27, 1.5, 'z'), box(D, q * 0.85, -1.15, 0.2, 0.09, 0.09, 3.2), box(D, q * 0.8, -0.95, 0.9, 0.06, 0.45, 0.06), box(D, q * 0.8, -0.95, -0.6, 0.06, 0.45, 0.06), box(R, q * 0.87, 0.1, -0.7, 0.03, 0.5, 0.8)]), cyl(D, 0, -0.95, 1.9, 0.08, 1.1, 'z')],
    top: [box(D, 0, 0, 0, 0.3, 0.05, 9.4), box(D, 0, 0, 0, 9.4, 0.05, 0.3), cyl(M, 0, 0, 0, 0.2, 0.16)],
    tail: [box(D, 0, 0, 0, 0.05, 1.7, 0.14), box(D, 0, 0, 0, 0.05, 0.14, 1.7)],
  }),
};
const cache = {};
const shape = (k) => (cache[k] ||= Object.fromEntries(Object.entries(SHAPES[k]()).map(([n, p]) => [n, mergeGeometries(p)])));

/** Stands in for Actor: the same fields the rest of the game touches, on a rigid body. */
class Machine {
  constructor(kind) {
    const g = shape(kind), m = this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.25, emissive: '#fff', emissiveIntensity: 1 });
    m.emissive.setRGB(0, 0, 0); this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body);
    for (const k in g) { const q = this[k] = new THREE.Mesh(g[k], m); q.castShadow = true; q.receiveShadow = true; this.body.add(q); }
    if (kind === 'tank') this.top.position.set(0, 1.45, 0.1); else { this.top.position.y = 1.5; this.top.castShadow = false; this.tail.position.set(0.12, 1.2, -4.95); }
    this.spec = { shirt: G }; this.glow = new THREE.Color(0, 0, 0); this.scale = 1; this.y = 0; this.pitch = 0; this.speed = 0; this.phase = 0; this.flashT = 0; this.pose = 'idle';
  }
  flash() { this.flashT = 0.07; }
  update(dt) { this.flashT -= dt; const k = this.flashT > 0 ? 0.16 : 0; this.mat.emissive.setRGB(this.glow.r + k, this.glow.g + k * 0.6, this.glow.b + k * 0.5); }
  char() { this.mat.color.set('#3a3431'); this.mat.metalness = 0; this.mat.roughness = 1; this.glow.setRGB(0.05, 0.012, 0.002); }
  dispose() { this.root.removeFromParent(); this.mat.dispose(); }
}

/** Ray against a box standing at pos and turned by yaw. */
function rayBox(o, d, pos, yaw, x, y0, y1, z0, z1, max) {
  const s = Math.sin(yaw), c = Math.cos(yaw), px = o.x - pos.x, pz = o.z - pos.z, O = [px * c - pz * s, o.y - pos.y, px * s + pz * c], D = [d.x * c - d.z * s, d.y, d.x * s + d.z * c], lo = [-x, y0, z0], hi = [x, y1, z1]; let a = 0, b = max;
  for (let i = 0; i < 3; i++) { if (Math.abs(D[i]) < 1e-8) { if (O[i] < lo[i] || O[i] > hi[i]) return null; continue; } let t0 = (lo[i] - O[i]) / D[i], t1 = (hi[i] - O[i]) / D[i]; if (t0 > t1) [t0, t1] = [t1, t0]; a = Math.max(a, t0); b = Math.min(b, t1); if (a > b) return null; }
  return a < max ? a : null;
}

class Vehicle extends Enemy {
  constructor(...a) { super(...a); this.heavy = true; this.alert = true; this.smokeT = 0; this.humT = 0; this.cool = rand(1.2, 2.4); this.mgCool = rand(1, 3); this.act = null; }
  makeActor(d) { return new Machine(d.vehicle); }
  get isPig() { return true; }
  stun(t) { this.stunT = Math.max(this.stunT, Math.min(1.2, t * 0.3)); this.act = null; }
  setAlert() { this.alert = true; }
  cancelAttack() { this.act = null; }
  /** Explosions hurt machines, small arms much less, unless they come from behind. */
  takeDamage(n, info = {}) {
    if (this.dead) return false; if (info.weapon === 'airstrike') n = Math.min(n, this.maxHp * 0.6 / this.def.armor); const s = info.from || this.game.player.pos, rear = this.def.vehicle === 'tank' && Math.abs(angleDiff(this.yaw + Math.PI, Math.atan2(s.x - this.pos.x, s.z - this.pos.z))) < 0.8;
    if (this.def.vehicle === 'tank' && !info.from && !info.dot && !info.chain && !rear && !this.game.tankTip) { this.game.tankTip = true; this.game.hud.toast('Tank armour. Use explosives, or hit it from behind'); }
    if (info.weapon !== 'ally' || (!this.game.vehicle && dist2D(this.pos, this.game.player.pos) < 35)) this.game.vehicle = this;
    return super.takeDamage(n * (info.chain ? this.def.blast : rear ? 1 : this.def.armor), { ...info, stealthKill: false });
  }
  update(dt) {
    const g = this.game, A = this.actor; if (this.dead) { this.wreck(dt); A.update(dt); return; }
    A.root.visible = true; if (this.slowT > 0) this.slowT -= dt; if (this.frostT > 0 && (this.frostT -= dt) <= 0) A.glow.copy(this.warm);
    if (this.burnT > 0) { this.burnT -= dt; if (this.takeDamage(this.burnDps * dt, { dot: true, weapon: 'burn' })) return; }
    const k = dt * (this.slowT > 0 ? this.slowMul : 1); if (this.stunT > 0) { this.stunT -= dt; this.act = null; this.vel.multiplyScalar(Math.exp(-3 * dt)); } else { this.parryStun = false; this.think(k); }
    this.drive(k);
    if (this.hp < this.maxHp * 0.5 && (this.smokeT -= dt) <= 0) { this.smokeT = this.hp < this.maxHp * 0.25 ? 0.07 : 0.16; g.fx.smoke.add({ x: this.pos.x + rand(-0.4, 0.4), y: this.pos.y + 1.7, z: this.pos.z + rand(-0.4, 0.4), vx: rand(-0.4, 0.4), vy: rand(1.4, 2.4), vz: rand(-0.4, 0.4), life: 1.6, s0: 0.4, s1: 1.7, r: 0.09, gr: 0.085, b: 0.08, a: 0.5 }); }
    if (g.vehicle === this) g.hud.boss({ name: this.def.name, hp: this.hp, maxHp: this.maxHp });
    if ((this.humT -= dt) <= 0) { this.humT = this.def.hum; g.audio.play(this.def.sound, { pos: this.pos, range: 85 }); }
    A.update(dt); this.sync();
  }
  aimYaw(p) { return Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z); }
  look(dt, every = 0.25) { this.losT = (this.losT || 0) - dt; if (this.losT <= 0) { this.losT = every; this.target = this.pickTarget(); this.los = this.game.world.sees(this.head(this.eye), this.target.eye()); } if (this.target.down > 0) this.target = this.game.player; return this.target; }
  bullet(from, p, spread, dmg, speed) {
    const g = this.game, d = from.distanceTo(p.pos), t = p.eye().clone(); t.y -= 0.35; const k = d / speed * 0.5; t.x += (p.vel?.x || 0) * k + rand(-spread, spread) * d; t.y += rand(-spread, spread) * d * 0.6; t.z += (p.vel?.z || 0) * k + rand(-spread, spread) * d;
    g.projectiles.enemyShot(this, from, t.sub(from).normalize(), speed, dmg * this.dmgScale()); g.audio.play('pigshot', { pos: from, range: 90 }); if (Math.random() < 0.5) g.fx.flash(from, 0xffaa55, 22, 9);
  }
  die(info) {
    this.dead = true; this.hp = 0; this.act = null; const g = this.game; this.opts.lootable = true; this.corpseT = 45; this.actor.char(); if (g.vehicle === this) { g.vehicle = null; g.hud.boss(null); }
    const y = this.pos.y; this.pos.y = g.world.ground(this.pos.x, this.pos.z); g.onEnemyKilled(this, info); this.pos.y = y; g.hud.toast(`${this.def.name} destroyed`, 'good');
  }
  /** After the fight a wreck smokes for a while, then sinks into the ground. */
  wreck(dt) {
    this.corpseT -= dt; if (this.corpseT < 2) this.actor.root.position.y -= dt * 1.4; if ((this.smokeT -= dt) > 0) return; this.smokeT = 0.14;
    const q = this.actor.root.position; this.game.fx.smoke.add({ x: q.x + rand(-0.8, 0.8), y: q.y + 1.5, z: q.z + rand(-0.8, 0.8), vx: rand(-0.3, 0.3), vy: rand(1.5, 2.6), vz: rand(-0.3, 0.3), life: 2, s0: 0.5, s1: 2, r: 0.07, gr: 0.065, b: 0.06, a: 0.5 });
    this.game.fx.burst({ x: q.x + rand(-0.8, 0.8), y: q.y + 1.3, z: q.z + rand(-0.8, 0.8) }, 1, { speed: 0.6, g: -3, color: [2, 0.7, 0.1], life: 0.6, size: 0.24 });
  }
}

/** Follows opts.route back and forth. The turret turns on its own: a ring marks where the shell will land, then it fires. */
export class Tank extends Vehicle {
  constructor(...a) { super(...a); this.turret = this.yaw; this.leg = 1; this.height = 2.3; }
  head(out = new V3()) { return out.set(this.pos.x, this.pos.y + 1.9, this.pos.z); }
  rayHit(o, d, max, pad = 0) { if (this.dead) return null; const t = rayBox(o, d, this.pos, this.yaw, 1.75 + pad, 0, 1.5 + pad, -2.8 - pad, 2.95 + pad, max), u = rayBox(o, d, this.pos, this.turret, 0.95 + pad, 1.4, 2.35 + pad, -1.2 - pad, 1.4 + pad, t ?? max), q = u ?? t; return q === null ? null : { t: q, part: 'body' }; }
  muzzle(l = 4.8) { return new V3(this.pos.x + Math.sin(this.turret) * l, this.pos.y + 1.83, this.pos.z + Math.cos(this.turret) * l); }
  think(dt) {
    const g = this.game, D = this.def, p = this.look(dt), d = dist2D(p.pos, this.pos), yaw = this.aimYaw(p), a = this.act; this.cool -= dt; this.mgCool -= dt;
    if (!a || !a.at) this.turret += clamp(angleDiff(this.turret, yaw), -1.5 * dt, 1.5 * dt);
    const on = Math.abs(angleDiff(this.turret, yaw)) < 0.12;
    if (a) {
      a.t += dt;
      if (a.k === 'shell') {
        const m = this.muzzle();
        if (!a.at) { g.fx.tracer(m, p.eye(), 0xff1010, 0.02, 0.03); if (a.t < D.windup || !on) { if (a.t > 5) this.act = null; return; } a.at = p.pos.clone(); a.at.x += (p.vel?.x || 0) * 0.35; a.at.z += (p.vel?.z || 0) * 0.35; a.at.y = g.world.ground(a.at.x, a.at.z); a.t = 0; g.fx.ring(a.at, D.radiusHit, 0.6 + d / 75, 0xff2a10, 'fill'); g.audio.play('alert', { pos: this.pos, range: 60 }); return; }
        this.turret += clamp(angleDiff(this.turret, Math.atan2(a.at.x - this.pos.x, a.at.z - this.pos.z)), -2 * dt, 2 * dt); if (a.t < 0.6) return;
        const v = a.at.clone().setY(a.at.y + 0.2).sub(m), T = Math.max(0.1, v.length() / 75); g.audio.play('cannon', { pos: m, range: 150 }); g.fx.flash(m, 0xffb060, 200, 18); g.fx.puff(m, 12, [0.5, 0.46, 0.4], 1.6, 0.5); this.kick = 1; this.vel.x -= Math.sin(this.turret) * 1.2; this.vel.z -= Math.cos(this.turret) * 1.2;
        g.projectiles.spawn({ mesh: 'shell', pos: m, vel: v.multiplyScalar(1 / T), owner: 'enemy', dmg: D.damage * this.dmgScale(), attacker: this, life: T + 0.5, pad: 0.15, burst: (q) => g.barrage(q, D.radiusHit, 0, this), onHit: (q) => g.barrage(q, D.radiusHit, D.damage * this.dmgScale(), this) }); this.act = null; this.cool = D.cooldown * rand(0.85, 1.25); return;
      }
      if (a.t > 0.5 + a.n * 0.1) { a.n++; const m = this.muzzle(2); m.y -= 0.1; this.bullet(m, p, 0.035, D.mg, 48); if (a.n >= 9) { this.act = null; this.mgCool = rand(3, 4.5); } } return;
    }
    if (!this.los || !on) return;
    if (this.cool <= 0 && d > 6 && d < D.range) this.act = { k: 'shell', t: 0 }; else if (this.mgCool <= 0 && d < 30) this.act = { k: 'mg', t: 0, n: 0 };
  }
  drive(dt) {
    const R = this.opts.route, q = R?.[this.leg % R.length]; let want = 0;
    if (q && this.stunT <= 0) {
      const dx = q[0] - this.pos.x, dz = q[1] - this.pos.z; if (Math.hypot(dx, dz) < 1) { this.leg = (this.leg + 1) % R.length; this.restT = rand(2, 5); } else if (!((this.restT = (this.restT || 0) - dt) > 0)) {
        // It reverses instead of turning round when the next stop is behind it.
        const a = Math.atan2(dx, dz), back = Math.abs(angleDiff(this.yaw, a)) > 1.7, off = angleDiff(this.yaw, back ? a + Math.PI : a); this.yaw += clamp(off, -0.7 * dt, 0.7 * dt); if (Math.abs(off) < 0.35) want = (back ? -1 : 1) * this.def.speed;
      }
    }
    if (this.act?.k === 'shell') want *= 0.25; this.go = damp(this.go || 0, want, 2, dt); this.vel.x = damp(this.vel.x, 0, 5, dt); this.vel.z = damp(this.vel.z, 0, 5, dt); if (!R) this.vel.set(0, 0, 0);
    this.pos.x += (Math.sin(this.yaw) * this.go + this.vel.x) * dt; this.pos.z += (Math.cos(this.yaw) * this.go + this.vel.z) * dt; this.pos.y = this.game.world.ground(this.pos.x, this.pos.z); this.solid(dt);
  }
  /** Nobody walks through a tank, and standing in front of a moving one hurts. */
  solid(dt) {
    const g = this.game, s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.ranT = (this.ranT || 0) - dt;
    for (const p of [g.player, ...g.allies]) {
      if (p.pos.y - this.pos.y > 1.7) continue; const dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, x = dx * c - dz * s, z = dx * s + dz * c, X = 2.15, Z = 3.25; if (Math.abs(x) >= X || Math.abs(z) >= Z) continue;
      const side = X - Math.abs(x) < Z - Math.abs(z), ox = side ? Math.sign(x || 1) * (X - Math.abs(x)) : 0, oz = side ? 0 : Math.sign(z || 1) * (Z - Math.abs(z)); g.world.move(p.pos, 0.35, 1.7, ox * c + oz * s, 0, -ox * s + oz * c, 0.35);
      if (!this.dead && !side && Math.abs(this.go) > 0.8 && Math.sign(z) === Math.sign(this.go) && this.ranT <= 0) { this.ranT = 1; p.takeDamage(160 * this.dmgScale(), { from: this.pos, attacker: this, unblockable: true, parryable: false }); p.push?.(dx, dz, 9); }
    }
  }
  sync() { super.sync(); const A = this.actor; if (!A.top || this.dead) return; this.kick = Math.max(0, (this.kick || 0) - 0.04); A.top.rotation.y = (this.turret ?? this.yaw) - this.yaw; A.body.rotation.x = -this.kick * 0.05; A.body.position.y = Math.abs(this.go || 0) > 0.3 ? Math.sin(this.game.gfx.time * 23) * 0.012 : 0; }
  die(info) {
    super.die(info); const g = this.game, p = this.pos.clone().setY(this.pos.y + 1.2); this.pop = 7; g.explode(p, 5.5, 1500, { weapon: 'wreck' }); g.fx.explosion(p.clone().setY(p.y + 1), 4);
  }
  wreck(dt) { super.wreck(dt); this.go = 0; if (this.corpseT > 2) this.solid(dt); const t = this.actor.top; if (this.pop !== null) { this.pop -= 16 * dt; t.position.y += this.pop * dt; t.rotation.z += dt * 1.6; t.position.x += dt * 1.1; if (this.pop < 0 && t.position.y < 1.4) { t.position.y = 1.4; t.rotation.z = 0.35; this.pop = null; } } }
}

/** Circles its target. Rakes the ground with its gun, or drops three rockets on marked spots. Shot down, it spins into the ground. */
export class Heli extends Vehicle {
  constructor(...a) { super(...a); this.air = true; this.alt = this.opts.alt || 15; this.pos.y = this.alt + 14; this.ang = rand(6.28); this.dir = Math.random() < 0.5 ? 1 : -1; this.height = 2; this.bank = 0; this.nose = 0; this.sync(); }
  head(out = new V3()) { return out.copy(this.pos); }
  rayHit(o, d, max, pad = 0) { if (this.dead) return null; const t = rayBox(o, d, this.pos, this.yaw, 1.1 + pad, -1.2 - pad, 1.4 + pad, -1.8 - pad, 2.7 + pad, max), u = rayBox(o, d, this.pos, this.yaw, 0.35 + pad, -0.1, 1.6 + pad, -5.2, -1.7, t ?? max), q = u ?? t; return q === null ? null : { t: q, part: 'body' }; }
  think(dt) {
    const g = this.game, D = this.def, p = this.look(dt), d = dist2D(p.pos, this.pos), a = this.act; this.cool -= dt; this.turn(this.aimYaw(p), dt, 1.6);
    if (a) {
      a.t += dt; const m = this.pos.clone().add(new V3(Math.sin(this.yaw) * 2.6, -1, Math.cos(this.yaw) * 2.6));
      if (a.k === 'gun') { if (a.t < 0.9) { g.fx.tracer(m, p.eye(), 0xff1010, 0.02, 0.03); return; } if (a.t > 0.9 + a.n * 0.085) { a.n++; this.bullet(m, p, 0.045, D.damage, 56); } if (a.n >= 22) { this.act = null; this.cool = D.cooldown * rand(0.8, 1.3); } }
      else { if (a.t > 0.3 + a.n * 0.35) { a.n++; const to = p.pos.clone(), q = a.n * 0.35; to.x += (p.vel?.x || 0) * q + rand(-1.5, 1.5); to.z += (p.vel?.z || 0) * q + rand(-1.5, 1.5); to.y = g.world.ground(to.x, to.z); g.lob(this, m.clone().setY(m.y - 0.3), to, 1.15, 3.6, D.rocket * this.dmgScale()); g.audio.play('thump', { pos: m, range: 90 }); } if (a.n >= 3) { this.act = null; this.cool = D.cooldown * rand(0.9, 1.4); } }
      return;
    }
    if (this.cool <= 0 && this.los && d < D.range && this.pos.y < this.alt + 4 && !g.player.dead) this.act = { k: Math.random() < 0.55 ? 'gun' : 'rockets', t: 0, n: 0 };
  }
  drive(dt) {
    const p = this.target || this.game.player, B = this.game.world.bounds, Z = this.opts.area || [B.x0 + 8, B.z0 + 8, B.x1 - 8, B.z1 - 8]; this.ang += this.dir * 0.32 * dt; if (Math.random() < dt * 0.08) this.dir *= -1;
    const tx = clamp(p.pos.x + Math.cos(this.ang) * 17, Z[0], Z[2]), tz = clamp(p.pos.z + Math.sin(this.ang) * 17, Z[1], Z[3]), dx = tx - this.pos.x, dz = tz - this.pos.z, l = Math.hypot(dx, dz) || 1, v = Math.min(this.def.speed, l * 0.9) * (this.act ? 0.45 : 1);
    this.vel.x = damp(this.vel.x, dx / l * v, 1.4, dt); this.vel.z = damp(this.vel.z, dz / l * v, 1.4, dt); this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt; this.pos.y = damp(this.pos.y, this.alt + Math.sin(this.game.gfx.time * 0.9 + this.ang) * 0.5, 0.9, dt);
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.nose = damp(this.nose, clamp((this.vel.x * s + this.vel.z * c) * 0.035, -0.3, 0.3) + 0.08, 3, dt); this.bank = damp(this.bank, clamp((this.vel.x * c - this.vel.z * s) * -0.045, -0.4, 0.4), 3, dt); this.spin(dt, 26);
    if (this.pos.y < this.alt + 3 && Math.random() < dt * 14) { const y = this.game.world.ground(this.pos.x, this.pos.z), a = rand(6.28); this.game.fx.smoke.add({ x: this.pos.x + Math.cos(a) * 2, y: y + 0.2, z: this.pos.z + Math.sin(a) * 2, vx: Math.cos(a) * 6, vy: 0.4, vz: Math.sin(a) * 6, drag: 1.5, life: 0.9, s0: 0.5, s1: 1.8, r: 0.3, gr: 0.28, b: 0.26, a: 0.18 }); }
  }
  spin(dt, w) { this.actor.top.rotation.y += w * dt; this.actor.tail.rotation.x += w * 1.6 * dt; }
  sync() { super.sync(); const b = this.actor.body; b.rotation.set(this.nose || 0, 0, this.bank || 0); }
  die(info) { super.die(info); this.game.fx.explosion(this.pos, 3); this.game.audio.play('explosion', { pos: this.pos, range: 130 }); this.falling = true; this.vy = 1; }
  wreck(dt) {
    super.wreck(dt); if (!this.falling) return; const g = this.game; this.corpseT = 45; this.vy -= 9 * dt; this.yaw += 5 * dt; this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt; this.pos.y += this.vy * dt; this.nose = Math.min(0.5, this.nose + dt * 0.4); this.spin(dt, 14); this.sync();
    if ((this.floorT = (this.floorT || 0) - dt) <= 0) { this.floorT = 0.1; const h = g.world.raycast({ x: this.pos.x, y: this.pos.y + 1, z: this.pos.z }, { x: 0, y: -1, z: 0 }, 60); this.floor = h ? this.pos.y + 1 - h.t : g.world.ground(this.pos.x, this.pos.z); }
    if (this.pos.y > this.floor + 1.1) return; this.falling = false; this.pos.y = this.floor + 0.9; this.bank = 0.3; this.sync(); g.explode(this.pos.clone(), 6, 2500, { weapon: 'wreck' }); g.barrage(this.pos.clone(), 5, 120);
  }
}
export const VEHICLES = { tank: Tank, heli: Heli };
