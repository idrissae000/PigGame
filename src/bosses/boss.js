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
    super(game, key, x, z, { ...opts, def }); this.boss = true; this.phase = 1; this.act = null; this.lastUse = {}; this.cool = 1.6; this.display = def.name; this.rounds = def.attacks.hose?.rounds; this.opts.def = def;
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
    const o = []; let sum = 0;
    for (const [k, a] of Object.entries(this.def.attacks)) { if ((a.only && a.only !== this.who) || (a.phase || 1) > this.phase || d < (a.min || 0) || d > a.max) continue; if (a.gap && this.t - (this.lastUse[k] ?? -99) < a.gap) continue; if (k === 'hose' && (this.rounds <= 0 || !this.los)) continue; if (['lunge', 'throwWeapon', 'throwFood', 'ride'].includes(k) && !this.los) continue; const w = a.weight * (k === this.prev ? 0.35 : 1); sum += w; o.push([k, w]); }
    let r = rand(sum); for (const [k, w] of o) if ((r -= w) <= 0) return (this.prev = k); return null;
  }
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
    if (i >= s.n && s.n < a.count) { s.n++; const at = g.player.pos.clone().addScaledVector(g.player.vel, 0.25).setY(0.02); s.pend = [...(s.pend || []), { at, t: s.t + a.windup }]; g.fx.ring(at, a.radius, a.windup / this.tempo, 0xff6a20, 'fill'); }
    this.actor.pose = cyc < a.windup * 0.7 ? 'slamup' : 'strike';
    for (const q of [...(s.pend || [])]) if (s.t >= q.t) { s.pend.splice(s.pend.indexOf(q), 1); g.audio.play('slam', { pos: q.at, vol: 0.7 }); g.fx.puff(q.at, 14, [0.35, 0.32, 0.28], 2, 0.5); g.fx.ring(q.at, a.radius, 0.35, 0xffaa66, 'wave'); g.player.shake(0.3); if (dist2D(g.player.pos, q.at) < a.radius && g.player.pos.y < 1 && g.player.takeDamage(a.damage * this.dmgScale(), { from: q.at, attacker: this }) === 'parried') this.onParried(); }
    return s.t > a.windup * (a.count + 1) + 0.1;
  }
  throwFood(dt, a, d, yaw, s) {
    this.still(dt); this.turn(yaw, dt, 7); this.actor.pose = (s.t % 0.34) < 0.2 ? 'windup' : 'strike';
    if (s.t > a.windup + s.n * 0.34 && s.n < a.count) { s.n++; const o = this.hands(), v = this.lead(a, d / a.speed, this.target.eye().y - 0.5); v.x += rand(-0.6, 0.6); v.z += rand(-0.6, 0.6); v.sub(o).normalize(); this.game.projectiles.enemyShot(this, o, v, a.speed, a.damage * this.dmgScale(), { mesh: 'food', spin: 8, pad: 0.25, blockTo: a.blocked }); this.game.audio.play('swing', { pos: this.pos }); }
    return s.n >= a.count && s.t > a.windup + a.count * 0.34 + 0.3;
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
