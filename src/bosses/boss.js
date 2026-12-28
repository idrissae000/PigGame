import { Vector3 } from 'three';
import B from './bosses.json';
import { Enemy } from '../enemies/enemy.js';
import { CHARACTERS, disposeTree, horse } from '../player/abilities.js';
import { angleDiff, dist2D, rand } from '../engine/utils.js';

export const BOSSES = B;

/**
 * Bosses pick a weighted attack that fits the current range, then run it as a small timeline.
 * Each attack method is called every frame with (dt, spec, distance, yaw) and returns true when finished.
 */
export class Boss extends Enemy {
  constructor(game, key, def, x, z, opts = {}) {
    super(game, key, x, z, { ...opts, def }); this.boss = true; this.phase = 1; this.act = null; this.lastUse = {}; this.lastN = {}; this.n = 0; this.cool = 1.6; this.display = def.name; this.rounds = def.attacks.hose?.rounds; this.opts.def = def;
  }
  /** Speeds up everything a boss does: windups, recoveries, cooldowns, turning and the animation itself. */
  get tempo() { return this.def.tempo?.[this.phase - 1] || 1; }
  turn(yaw, dt, rate = 7) { super.turn(yaw, dt, rate * this.tempo); }
  /** A parry breaks the attack outright and leaves the boss open. */
  onParried() {
    const g = this.game; if (this.dead || this.shifting) return;
    if (this.act) { this.lastUse[this.act.name] = this.t; this.act = null; } this.lift = 0; this.telegraph?.remove(); g.hud.warn('');
    this.stunT = Math.max(this.stunT, 1.5); this.parryStun = true; this.cool = 0.5; g.fx.ring(this.pos, 4, 0.35, 0x99ccff, 'wave'); g.fx.burst(this.head(), 20, { speed: 4, g: 2, color: [1.6, 2.2, 3], life: 0.5, size: 0.08 });
  }
  get dmg() { return this.phase === 2 ? this.def.phase2.damage : this.def.damage; }
  die(i) { this.game.hud.boss(null); this.game.hud.warn(''); this.telegraph?.remove(); super.die(i); this.corpseT = 9999; }
  dispose() { super.dispose(); this.telegraph?.remove(); if (this.horse) { disposeTree(this.horse); this.horse = null; } }
  stun(t) { if (this.act?.locked) return; this.stunT = Math.max(this.stunT, t * 0.35); }
  cancelAttack() { this.act = null; }
  takeDamage(n, info = {}) {
    if (this.def.phase2 && this.phase === 1 && this.hp - n <= 0 && !this.dead) { if (this.shifting) return false; this.shifting = true; this.hp = 1; this.invulnerable = true; this.act = null; this.game.hud.warn(''); this.telegraph?.remove(); this.onPhase?.(); return false; }
    return super.takeDamage(n, info);
  }
  enterPhase2() { this.phase = 2; this.frostT = 0; this.shifting = false; this.invulnerable = false; this.hp = this.maxHp = this.def.phase2.hp; this.display = this.def.phase2.name; this.actor.glow.setRGB(0.16, 0.02, 0.01); this.cool = 1; }
  update(dt) { this.actor.rate = this.tempo; super.update(dt); if (!this.dead) this.game.hud.boss({ name: this.display, hp: this.hp, maxHp: this.maxHp }); }

  think(dt) {
    const g = this.game, p = this.target = g.player, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz), k = this.tempo;
    this.cool -= dt * k; this.t += dt * k;
    if (p.dead) { this.actor.pose = 'menace'; this.vel.set(0, 0, 0); this.actor.speed = 0; return; }
    this.los = g.world.sees(this.head(this.eye), p.eye());
    if (this.act) { const a = this.act; a.t += dt * k; if (this[a.name](dt, a.spec, d, yaw, a)) { this.act = null; this.cool = Math.random() < (a.spec.combo || 0) ? 0.05 : a.spec.cooldown * (this.phase === 2 ? 0.75 : 1); this.lastUse[a.name] = this.t; g.hud.warn(''); } this.applyMove(dt); return; }
    this.actor.pose = 'idle';
    if (this.cool <= 0) { const name = this.pick(d); if (name) { this.act = { name, spec: this.def.attacks[name], t: 0, n: 0 }; return; } }
    if (d > this.def.range * 0.8) { const n = this.los ? null : g.world.flowNext(this.pos.x, this.pos.z), tx = n ? n.x - this.pos.x : dx, tz = n ? n.z - this.pos.z : dz; this.turn(Math.atan2(tx, tz), dt, 5); this.step(tx, tz, this.def.speed * (this.phase === 2 ? 1.25 : 1), dt); } else { this.turn(yaw, dt, 5); this.vel.multiplyScalar(Math.exp(-8 * dt)); }
    this.applyMove(dt);
  }
  pick(d) {
    if (this.next) { const n = this.next; this.next = null; const a = this.def.attacks[n]; if (a && d <= a.max) return this.used(n); }
    const o = []; let sum = 0;
    for (const [k, a] of Object.entries(this.def.attacks)) { if ((a.only && a.only !== this.who) || (a.phase || 1) > this.phase || d < (a.min || 0) || d > a.max) continue; if (a.gap && this.t - (this.lastUse[k] ?? -99) < a.gap) continue; if (k === 'hose' && (this.rounds <= 0 || !this.los)) continue; if (['lunge', 'throwWeapon', 'throwFood', 'ride', 'hook', 'furnace'].includes(k) && !this.los) continue; if (k === 'summon' && this.game.enemies.filter((e) => e.hostile && !e.boss).length > 1) continue;
      // cycle: the longer an attack has gone unused, the likelier it is, and the last two are off the table. That walks through the whole kit.
      const age = this.n - (this.lastN[k] ?? -6), w = this.def.cycle ? (age <= 2 ? 0.0001 : Math.sqrt(a.weight) * age * age) : a.weight * (k === this.prev ? 0.35 : 1); sum += w; o.push([k, w]); }
    let r = rand(sum); for (const [k, w] of o) if ((r -= w) <= 0) return this.used(k); return null;
  }
  used(k) { this.prev = k; this.lastN[k] = ++this.n; return k; }
  /** Hits the player and every ally inside a circle. Returns what happened to the player. */
  area(p, r, dmg, info = {}, low = 1.2) { const g = this.game; for (const q of g.allies) if (dist2D(q.pos, p) < r && q.pos.y < low + 1) q.takeDamage(dmg); return dist2D(g.player.pos, p) < r && g.player.pos.y < low ? g.player.takeDamage(dmg * this.dmgScale(), { from: this.pos, attacker: this, ...info }) : 'miss'; }
  /** Where the target will be after t seconds, scaled by how well this attack leads (0 aims at where they are now). */
  lead(a, t, y = 0) { const p = this.target, k = (a.lead || 0) * t; return new Vector3(p.pos.x + p.vel.x * k, y, p.pos.z + p.vel.z * k); }
  still(dt) { this.vel.multiplyScalar(Math.exp(-10 * dt)); }
  hands() { return this.head(new Vector3()).add(new Vector3(Math.sin(this.yaw) * 0.8, -0.4, Math.cos(this.yaw) * 0.8)); }

  // ---- shared ----
  swing(dt, a, d, yaw, s) {
    this.still(dt); if (s.t < a.windup) { this.actor.pose = 'windup'; if (s.t < a.windup * 0.8) this.turn(yaw, dt, 6); return false; }
    this.actor.pose = 'strike'; if (!s.hit) { s.hit = true; this.game.audio.play('swing', { pos: this.pos, vol: 2 }); if (d < a.max + 0.7 && Math.abs(angleDiff(this.yaw, yaw)) < 1.2) this.strike(this.target, this.dmg, 6); } return s.t > a.windup + 0.45;
  }
  lunge(dt, a, d, yaw, s) {
    if (s.t < a.windup) { this.still(dt); this.actor.pose = 'heave'; const q = this.lead(a, d / (a.speed * this.tempo) + (a.windup - s.t) / this.tempo); this.turn(Math.atan2(q.x - this.pos.x, q.z - this.pos.z), dt, 8); if (!s.cue) { s.cue = 1; this.game.audio.play('roar', { pos: this.pos, vol: 0.7 }); } return false; }
    if (s.t < a.windup + 0.75 && !s.hit) { this.actor.pose = 'zombie'; this.vel.set(Math.sin(this.yaw) * a.speed * this.tempo, 0, Math.cos(this.yaw) * a.speed * this.tempo); if (d < this.radius + 1.3) { s.hit = true; this.strike(this.target, this.dmg, 9); } return false; }
    this.still(dt); this.actor.pose = 'strike'; return s.t > a.windup + 1.15;
  }

  // ---- Fahad ----
  throwWeapon(dt, a, d, yaw, s) {
    this.still(dt); this.turn(yaw, dt, 6); if (s.t < a.windup) { this.actor.pose = 'windup'; return false; } this.actor.pose = 'strike';
    if (!s.hit) { s.hit = true; const o = this.hands(), v = this.lead(a, d / a.speed, this.target.eye().y - 0.4); v.sub(o).normalize(); this.game.projectiles.enemyShot(this, o, v, a.speed, this.dmg * this.dmgScale(), { mesh: 'cleaver', spin: 18, pad: 0.25 }); this.game.audio.play('swing', { pos: this.pos, vol: 2 }); } return s.t > a.windup + 0.4;
  }
  bellySlam(dt, a, d, yaw, s) {
    const g = this.game; s.locked = true; this.still(dt); const cue = a.windup - 0.42 * this.tempo; // the cue is always 0.42 real seconds
    if (!s.ring) { s.ring = this.telegraph = g.fx.ring(this.pos, 16, a.windup / this.tempo, 0x66ccff, 'fill'); g.audio.play('roar', { pos: this.pos }); }
    if (s.t < a.windup) { this.actor.pose = s.t > a.windup * 0.75 ? 'prone' : 'slamup'; const k = Math.max(0, (s.t - a.windup * 0.35) / (a.windup * 0.65)); this.lift = Math.sin(k * Math.PI) * 3.4; g.hud.warn(s.t > cue ? `PARRY NOW  [${g.input.label('block')}]` : 'BELLY SLAM'); return false; }
    this.lift = 0; this.actor.pose = 'prone';
    if (!s.hit) { s.hit = true; g.hud.warn(''); g.audio.play('slam'); g.player.shake(0.8); for (let i = 0; i < 3; i++) g.fx.ring(this.pos, 40, 0.7 + i * 0.15, 0xffaa66, 'wave'); g.fx.puff(this.pos, 26, [0.35, 0.32, 0.28], 2.4, 0.5); const r = g.player.takeDamage(a.damage[this.phase - 1] * this.dmgScale(), { from: this.pos, attacker: this, unblockable: true }); for (const q of g.allies) if (dist2D(q.pos, this.pos) < 16) q.takeDamage(a.damage[this.phase - 1]); if (r === 'parried') { this.onParried(); this.stunT = 2.2; g.hud.toast('Fahad is stunned', 'good'); } }
    return s.t > a.windup + 0.6;
  }
  vomit(dt, a, d, yaw, s) {
    const g = this.game; this.still(dt); this.actor.pose = 'heave';
    if (!s.zone) { s.zone = g.player.pos.clone().setY(0.02); this.telegraph = g.fx.ring(s.zone, a.radius, a.windup / this.tempo, 0xff1a10, 'fill'); g.audio.play('burp', { pos: this.pos }); }
    this.turn(Math.atan2(s.zone.x - this.pos.x, s.zone.z - this.pos.z), dt, 6);
    if (s.t < a.windup) { g.hud.warn(dist2D(g.player.pos, s.zone) < a.radius ? 'GET OUT OF THE RED' : ''); return false; }
    if (!s.hit) { s.hit = true; g.hud.warn(''); const o = this.hands(); for (let i = 0; i < 46; i++) { const k = 1.1; g.fx.smoke.add({ x: o.x, y: o.y, z: o.z, vx: (s.zone.x - o.x) / k + rand(-2, 2), vy: 4 + rand(-1, 1.5), vz: (s.zone.z - o.z) / k + rand(-2, 2), g: 9, life: 1.1, s0: 0.35, s1: 0.7, r: 0.4, gr: 0.48, b: 0.1, a: 0.85 }); } g.fx.puff(s.zone, 24, [0.38, 0.45, 0.1], 2.2, 0.6); g.audio.play('slam', { vol: 0.6 }); if (dist2D(g.player.pos, s.zone) < a.radius && g.player.pos.y < 1.5) g.player.takeDamage(a.damage * this.dmgScale(), { from: this.pos, unblockable: true, parryable: false }); }
    return s.t > a.windup + 0.5;
  }
  groundSlams(dt, a, d, yaw, s) {
    const g = this.game; this.still(dt); this.turn(yaw, dt, 5); const cyc = s.t % a.windup, i = Math.floor(s.t / a.windup);
    if (i >= s.n && s.n < a.count) { s.n++; const at = g.player.pos.clone().addScaledVector(g.player.vel, 0.1).setY(0.02); s.pend = [...(s.pend || []), { at, t: s.t + a.windup }]; g.fx.ring(at, a.radius, a.windup / this.tempo, 0xff6a20, 'fill'); }
    this.actor.pose = cyc < a.windup * 0.7 ? 'slamup' : 'strike';
    for (const q of [...(s.pend || [])]) if (s.t >= q.t) { s.pend.splice(s.pend.indexOf(q), 1); g.audio.play('slam', { pos: q.at, vol: 0.7 }); g.fx.puff(q.at, 14, [0.35, 0.32, 0.28], 2, 0.5); g.fx.ring(q.at, a.radius, 0.35, 0xffaa66, 'wave'); g.player.shake(0.3); if (dist2D(g.player.pos, q.at) < a.radius && g.player.pos.y < 0.3 && g.player.takeDamage(a.damage * this.dmgScale(), { from: q.at, attacker: this }) === 'parried') this.onParried(); }
    return s.t > a.windup * (a.count + 1) + 0.1;
  }
  throwFood(dt, a, d, yaw, s) {
    this.still(dt); this.turn(yaw, dt, 7); this.actor.pose = (s.t % 0.34) < 0.2 ? 'windup' : 'strike';
    if (s.t > a.windup + s.n * 0.34 && s.n < a.count) { s.n++; const o = this.hands(), v = this.lead(a, d / a.speed, this.target.eye().y - 0.5); v.x += rand(-0.6, 0.6); v.z += rand(-0.6, 0.6); v.sub(o).normalize(); this.game.projectiles.enemyShot(this, o, v, a.speed, a.damage * this.dmgScale(), { mesh: 'food', spin: 8, pad: 0.25, blockTo: a.blocked }); this.game.audio.play('swing', { pos: this.pos }); }
    return s.n >= a.count && s.t > a.windup + a.count * 0.34 + 0.3;
  }

  /** A meat hook on a chain. Unblocked, it drags the player in for a swing. */
  hook(dt, a, d, yaw, s) {
    const g = this.game, P = g.player; this.still(dt); const o = this.hands();
    if (s.t < a.windup) { this.turn(yaw, dt, 7); this.actor.pose = 'windup'; g.fx.tracer(o, P.eye().clone().setY(P.eye().y - 0.5), 0xff3010, 0.014, 0.03); if (!s.cue) { s.cue = 1; g.audio.play('block', { pos: this.pos }); } g.hud.warn('HOOK'); return false; }
    this.actor.pose = 'strike';
    if (!s.p) { g.hud.warn(''); const v = this.lead(a, d / a.speed, P.eye().y - 0.5).sub(o).normalize(); s.end = s.t + 1.5; s.p = g.projectiles.enemyShot(this, o, v, a.speed, a.damage * this.dmgScale(), { mesh: 'hook', pad: 0.3, life: 0.75, burst: (q, T, r) => { s.p.hit = true; if (T === P && r === true && !P.blocking) { s.grab = s.t; g.hud.toast('Hooked', 'bad'); } } }); g.audio.play('swing', { pos: this.pos, vol: 2 }); }
    if (s.grab) { const l = Math.max(d, 0.1); g.fx.tracer(o, P.eye().clone().setY(P.pos.y + 1.1), 0x9a9a9a, 0.03, 0.03); if (d > 2.9 && s.t - s.grab < 1.4) { const v = Math.min(24 * dt, d - 2.8); g.world.move(P.pos, 0.35, 1.7, (this.pos.x - P.pos.x) / l * v, 0, (this.pos.z - P.pos.z) / l * v, 0.35); return false; } this.next = 'swing'; return true; }
    if (g.projectiles.list.includes(s.p)) { g.fx.tracer(o, s.p.pos, 0x9a9a9a, 0.03, 0.03); return false; } return s.t > a.windup + 0.5;
  }
  /** Several charges in a row along a marked line. Running into the wall leaves him open. */
  bullrush(dt, a, d, yaw, s) {
    const g = this.game, dir = new Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)), o = this.pos.clone().setY(1), first = s.n === 0, wind = first ? a.windup : a.windup * 0.7; s.t0 ??= 0; const t = s.t - s.t0;
    if (t < wind) { this.still(dt); if (t < wind - 0.35) this.turn(yaw, dt, 9); this.actor.pose = 'heave'; const h = g.world.raycast(o, dir, 34); g.fx.tracer(this.pos.clone().setY(0.12), this.pos.clone().setY(0.12).addScaledVector(dir, h ? h.t : 30), t > wind - 0.35 ? 0xffffff : 0xff2a10, 0.22, 0.03); if (!s.cue) { s.cue = 1; g.audio.play('roar', { pos: this.pos }); g.hud.warn('GET OFF THE LINE'); } return false; }
    g.hud.warn(''); this.actor.pose = 'zombie'; const v = a.speed * this.tempo; this.vel.set(dir.x * v, 0, dir.z * v); const h = g.world.raycast(o, dir, 3); s.hits ||= new Set();
    for (const q of [g.player, ...g.allies]) if (!s.hits.has(q) && dist2D(q.pos, this.pos) < this.radius + 1.3 && q.pos.y < 1.6) { s.hits.add(q); this.strike(q, this.dmg, 13); if (!this.act) return true; }
    if (!(h && h.t < this.radius + 0.5) && t < wind + 2.6) return false;
    s.n++; s.t0 = s.t; s.cue = 0; s.hits = null; this.vel.set(0, 0, 0); g.audio.play('slam', { pos: this.pos }); g.fx.puff(this.pos, 18, [0.4, 0.34, 0.3], 2.2, 0.5); g.player.shake(0.35); if (s.n < a.count[this.phase - 1]) return false;
    this.stunT = 1.3; this.actor.pose = 'kneel'; return true;
  }
  /** Spins with the cleaver out, following the player. */
  whirl(dt, a, d, yaw, s) {
    const g = this.game; if (s.t < a.windup) { this.still(dt); this.actor.pose = 'windup'; if (!s.cue) { s.cue = 1; g.audio.play('roar', { pos: this.pos, vol: 0.7 }); this.telegraph = g.fx.ring(this.pos, a.reach, a.windup / this.tempo, 0xff2a10, 'fill'); } return false; }
    this.actor.pose = 'aim'; this.yaw += 15 * dt; const v = a.speed * this.tempo, l = d || 1; this.vel.x += (g.player.pos.x - this.pos.x) / l * v * 5 * dt; this.vel.z += (g.player.pos.z - this.pos.z) / l * v * 5 * dt; const m = Math.hypot(this.vel.x, this.vel.z); if (m > v) this.vel.multiplyScalar(v / m);
    const beat = Math.floor((s.t - a.windup) / 0.75); if (beat !== s.beat) { s.beat = beat; g.audio.play('swing', { pos: this.pos, vol: 2 }); g.fx.ring(this.pos, a.reach, 0.3, 0xffaa66, 'wave'); if (this.area(this.pos, a.reach, this.dmg * 0.6, {}, 2) === 'parried') { this.onParried(); return true; } }
    if (s.t < a.windup + a.time) return false; this.stunT = 0.8; return true;
  }
  /** Rings of force across the whole floor. Jump each one. */
  quake(dt, a, d, yaw, s) {
    const g = this.game, P = g.player, R = 28, S = 13 / this.tempo, N = a.waves[this.phase - 1]; this.still(dt); s.w ||= [];
    if (s.t < a.windup) { this.turn(yaw, dt, 5); this.actor.pose = 'slamup'; g.hud.warn('JUMP THE WAVES'); if (!s.cue) { s.cue = 1; g.audio.play('roar', { pos: this.pos }); } return false; }
    if (s.n < N && s.t > a.windup + s.n * 2) { s.n++; s.w.push({ t: s.t, p: this.pos.clone(), hit: new Set() }); g.fx.ring(this.pos, R, R / S / this.tempo, 0xffc040, 'wave'); g.audio.play('slam', { pos: this.pos }); g.player.shake(0.5); g.fx.puff(this.pos, 18, [0.38, 0.34, 0.3], 2, 0.5); }
    this.actor.pose = (s.t - a.windup) % 2 < 0.7 || s.n >= N ? 'strike' : 'slamup';
    for (const w of s.w) { const r = (s.t - w.t) * S; for (const q of [P, ...g.allies]) { if (w.hit.has(q) || Math.abs(dist2D(q.pos, w.p) - r) > 0.55 || r > R) continue; if (q === P && P.pos.y > 0.3) continue; w.hit.add(q); if (q !== P) { q.takeDamage(a.damage); continue; } if (P.takeDamage(a.damage * this.dmgScale(), { from: w.p, attacker: this, unblockable: true }) === true) P.push(P.pos.x - w.p.x, P.pos.z - w.p.z, 6); } }
    if (s.n >= N) g.hud.warn(''); return s.n >= N && s.t > s.w[N - 1].t + 2.4;
  }
  /** Shouts for his best. Only when most of the last ones are dead. */
  summon(dt, a, d, yaw, s) {
    const g = this.game, W = g.world; this.still(dt); this.actor.pose = 'slamup'; if (!s.cue) { s.cue = 1; g.audio.play('roar', { pos: this.pos }); g.hud.toast('Fahad calls his guard', 'bad'); g.fx.ring(this.pos, 8, 0.8, 0xff2a10, 'wave'); }
    if (s.t < a.windup) return false; const list = a.calls[this.phase - 1], B = W.bounds;
    list.forEach((type, i) => { const q = W.nearestFree(i % 2 ? B.x1 - 5 : B.x0 + 5, i < 2 ? B.z0 + 6 : B.z1 - 8); g.fx.puff({ x: q.x, y: 1, z: q.z }, 10, [0.3, 0.27, 0.25], 1.6, 0.5); g.stage.spawn(type, q.x, q.z, { tag: 'guard' }); }); return true;
  }
  /** The hooks on the ceiling let go. Half of what falls is aimed at the player. */
  carcasses(dt, a, d, yaw, s) {
    const g = this.game, B = g.world.bounds; this.still(dt); this.turn(yaw, dt, 4); this.actor.pose = 'raise'; if (!s.cue) { s.cue = 1; g.audio.play('roar', { pos: this.pos }); g.hud.warn('LOOK UP'); } s.fall ||= [];
    if (s.n < a.count && s.t > a.windup + s.n * a.every) { const p = s.n % 2 ? new Vector3(rand(B.x0 + 4, B.x1 - 4), 0.02, rand(B.z0 + 5, B.z1 - 4)) : g.player.pos.clone().addScaledVector(g.player.vel, 0.35).setY(0.02); s.n++; s.fall.push({ p, t: s.t + a.fall }); g.fx.ring(p, a.radius, a.fall / this.tempo, 0xff2a10, 'fill'); g.audio.play('block', { pos: p, vol: 0.5 }); }
    for (const q of [...s.fall]) { const left = q.t - s.t, y = Math.max(0, left / a.fall) ** 0.5 * 7; if (left < a.fall * 0.6) g.fx.burst({ x: q.p.x, y: y + 0.6, z: q.p.z }, 2, { speed: 0.3, g: 0, color: [0.8, 0.1, 0.08], life: 0.16, size: 0.5 }); if (left > 0) continue; s.fall.splice(s.fall.indexOf(q), 1); g.audio.play('slam', { pos: q.p }); g.fx.blood(q.p.clone().setY(0.6), { x: 0, z: 0 }, 16); g.fx.puff(q.p, 10, [0.35, 0.12, 0.1], 1.6, 0.5); this.area(q.p, a.radius, a.damage, { from: q.p, unblockable: true, parryable: false }); }
    if (s.n >= a.count) g.hud.warn(''); return s.n >= a.count && !s.fall.length;
  }
  /** Breathes fire in a cone that turns slower than the player can run. */
  furnace(dt, a, d, yaw, s) {
    const g = this.game, H = 0.4; this.still(dt); const o = this.head().clone(), f = new Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)); o.addScaledVector(f, 0.5);
    if (s.t < a.windup) { this.turn(yaw, dt, 5); this.actor.pose = 'heave'; g.hud.warn('GET BEHIND HIM'); if (!s.cue) { s.cue = 1; g.audio.play('burp', { pos: this.pos }); } g.fx.burst(o, 2, { speed: 0.8, g: -1, color: [3, 1, 0.2], life: 0.3, size: 0.14 }); return false; }
    g.hud.warn(''); this.actor.pose = 'aim'; this.turn(yaw, dt, 0.3);
    for (let i = 0; i < 5; i++) { const q = this.yaw + rand(-H, H), v = rand(12, 17); g.fx.add.add({ x: o.x, y: o.y - 0.1, z: o.z, vx: Math.sin(q) * v, vy: rand(-3.2, -0.6), vz: Math.cos(q) * v, drag: 0.6, life: rand(0.5, 0.8), s0: 0.25, s1: 1.3, r: 2.4, gr: rand(0.5, 1), b: 0.12, a: 0.55 }); }
    const beat = Math.floor((s.t - a.windup) / 0.42); if (beat !== s.beat) { s.beat = beat; g.audio.play('gas', { pos: this.pos, vol: 0.5 }); const P = g.player; for (const q of [P, ...g.allies]) { const dx = q.pos.x - this.pos.x, dz = q.pos.z - this.pos.z; if (Math.hypot(dx, dz) < a.length && Math.abs(angleDiff(this.yaw, Math.atan2(dx, dz))) < H && g.world.sees(o, q.eye())) q.takeDamage(q === P ? a.damage * this.dmgScale() : a.damage, { from: this.pos, attacker: this, unblockable: true, parryable: false }); } }
    return s.t > a.windup + a.time;
  }

  // ---- lost friends ----
  hose(dt, a, d, yaw, s) {
    const g = this.game; this.still(dt); this.actor.pose = 'aim'; this.turn(yaw, dt, 6); const o = this.hands(), lock = a.windup - 0.4; s.aim ||= this.target.eye().clone();
    if (s.t < lock) { s.aim.lerp(this.target.eye(), 1 - Math.exp(-7 * dt)); if (!this.los && s.t > 0.3) return true; }
    const dir = s.aim.clone().setY(s.aim.y - 0.25).sub(o).normalize();
    if (s.t < a.windup) { const h = g.world.raycast(o, dir, 80); g.fx.tracer(o, o.clone().addScaledVector(dir, h ? h.t : 80), s.t > lock ? 0xffffff : 0xff6a10, s.t > lock ? 0.03 : 0.014, 0.03); g.hud.warn(s.t > lock ? 'MOVE' : ''); return false; }
    if (!s.hit) { s.hit = true; this.rounds--; g.hud.warn(''); g.projectiles.enemyShot(this, o, dir, a.speed, a.damage * this.dmgScale(), { pad: 0.08 }); g.audio.play('sniper', { pos: this.pos, range: 120 }); g.fx.flash(o, 0xff8030, 60, 14); if (this.rounds === 0) g.hud.toast('The hose is empty', 'good'); } return s.t > a.windup + 0.35;
  }
  burp(dt, a, d, yaw, s) {
    const g = this.game, P = g.player; this.still(dt); this.turn(yaw, dt, 5); this.actor.pose = s.t < a.windup ? 'windup' : 'heave'; if (s.t < a.windup) { g.hud.warn(s.t > a.windup - 0.42 ? `PARRY NOW  [${g.input.label('block')}]` : 'BREAK LINE OF SIGHT'); if (!s.cue) { s.cue = 1; this.telegraph = g.fx.ring(this.pos, 10, a.windup, 0x9fe06a, 'fill'); } return false; }
    if (!s.hit) { s.hit = true; g.hud.warn(''); g.audio.play('burp'); g.player.shake(0.6); for (let i = 0; i < 3; i++) g.fx.ring(this.pos, a.radius, 0.8 + i * 0.15, 0x9fe06a, 'wave'); const r = this.los && d < a.radius ? P.takeDamage(30, { from: this.pos, attacker: this, unblockable: true }) : 'miss'; if (r === 'parried') this.onParried(); else if (r === true) { P.stunned = a.stun; g.hud.toast('Stunned', 'bad'); } } return s.t > a.windup + 0.4;
  }
  ride(dt, a, d, yaw, s) {
    if (s.t < a.windup) { this.still(dt); this.turn(yaw, dt, 8); if (!s.cue) { s.cue = 1; this.game.audio.play('neigh', { pos: this.pos }); } return false; }
    const bx = this.pos.x, bz = this.pos.z; this.turn(yaw, dt, 0.9); this.vel.set(Math.sin(this.yaw) * a.speed, 0, Math.cos(this.yaw) * a.speed); this.actor.pose = d < 6 && !s.hit ? 'windup' : 'sit';
    if (!s.hit && d < 2.3) { s.hit = true; this.actor.pose = 'strike'; this.strike(this.target, this.dmg, 10); s.end = s.t + 0.5; } s.stuck = (s.stuck || 0) + (s.px !== undefined && Math.hypot(bx - s.px, bz - s.pz) < a.speed * dt * 0.2 ? dt : 0); s.px = bx; s.pz = bz;
    return s.t > (s.end || a.windup + 1.7) || s.stuck > 0.12;
  }
  sync() { super.sync(); this.actor.root.position.y += (this.lift || 0) + (this.horse ? 0.78 : 0); if (this.horse) { this.horse.position.copy(this.pos); this.horse.rotation.y = this.yaw; const v = Math.hypot(this.vel.x, this.vel.z); this.horse.userData.legs.forEach((l, i) => { l.rotation.x = Math.sin(this.game.gfx.time * 14 + i * 1.7) * Math.min(0.8, v * 0.08); }); } }
  head(out) { const h = super.head(out); h.y += (this.lift || 0) + (this.horse ? 0.78 + 0.44 : 0); return h; }
}

export const makeFahad = (g, x, z, o) => new Boss(g, 'fahad', B.fahad, x, z, o);
/** A friend who was not saved in time. */
export function makeLostFriend(g, name, x, z, o) {
  const model = { ...CHARACTERS[name].model, snout: true, ears: true, hooves: true, eye: '#ff6a3a', scale: 1.12, ...(name === 'Saad' && { gun: 'hose' }), ...(name === 'Burger' && { gun: 'bat' }) }, b = new Boss(g, 'mini', { ...B.mini, name, model }, x, z, o);
  b.who = name; b.maxHp = b.hp = B.mini.hp; if (name === 'Burger') { b.horse = horse(); g.stage.group.add(b.horse); b.height = 2.7; b.radius = 0.75; }
  return b;
}
