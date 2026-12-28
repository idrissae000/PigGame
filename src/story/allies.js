import { Vector3 } from 'three';
import { Actor } from '../enemies/models.js';
import { CHARACTERS, disposeTree, horse } from '../player/abilities.js';
import { angleDiff, clamp, damp, dist2D, rand } from '../engine/utils.js';

/* How each playable character fights when the player is somebody else. dmg per shot, gap between shots, every = seconds between
   abilities, dur = how long the ability lasts, shot = the gun during it. All of it is then scaled by SHARE (BOSS_SHARE against bosses): allies hold ground and set up kills, but the player has to win the fight. */
const KITS = {
  Obi: { gun: 'rifle', dmg: 110, gap: [0.28, 0.5], sound: 'rifle', every: [14, 19], dur: 9 },
  Abdul: { gun: 'pistol', dmg: 150, gap: [0.35, 0.6], sound: 'pistol', every: [12, 17], dur: 0 },
  Hamzah: { gun: 'rifle', dmg: 60, gap: [0.14, 0.22], sound: 'smg', every: [15, 20], dur: 9, shot: { dmg: 110, gap: [0.09, 0.12], sound: 'lmg' } },
  Saad: { gun: 'hose', dmg: 420, gap: [1, 1.5], sound: 'sniper', color: 0xff8030, every: [15, 20], dur: 9, shot: { dmg: 1000, gap: [0.5, 0.65], sound: 'sniper' } },
  Abdullah: { gun: 'chips', dmg: 90, gap: [0.18, 0.28], sound: 'swing', mesh: 'chip', speed: 38, every: [12, 17], dur: 0 },
  Burger: { gun: 'rifle', dmg: 900, gap: [2, 2.8], sound: 'thump', mesh: 'burger', speed: 30, blast: 4, every: [16, 21], dur: 10 },
};
const SHARE = 0.22, BOSS_SHARE = 0.04, HP = 1000, RANGE = 32;

/** A friend fighting beside the player: own weapon, own ability, used often. Goes down for a while when hurt but never dies. */
export class Ally {
  constructor(game, name, x, z, slot = 0) {
    this.game = game; this.name = name; this.kit = KITS[name]; this.pos = new Vector3(x, 0, z); this.vel = new Vector3(); this.yaw = 0; this.hp = HP; this.down = 0; this.cool = rand(0.5, 1.5);
    this.path = []; this.pathT = 0; this.scan = 0; this.height = 1.75; this._e = new Vector3(); this.jobs = []; this.activeT = 0; this.abT = 3 + slot * 2.5; this.side = slot % 2 ? 1 : -1; this.sideT = 0; this.uses = 0; this.hitCd = new Map();
    const a = slot * 1.9 + 0.8; this.off = { x: Math.cos(a) * 3.4, z: Math.sin(a) * 3.4 }; this.arm(this.kit.gun);
  }
  arm(gun) { this.actor?.dispose(); this.actor = new Actor({ ...CHARACTERS[this.name].model, gun }); this.game.stage.group.add(this.actor.root); this.put(); }
  get spec() { return { ...CHARACTERS[this.name].model, gun: this.kit.gun }; }
  eye() { return this._e.set(this.pos.x, this.pos.y + 1.55 + (this.horse ? 0.78 : 0), this.pos.z); }
  takeDamage(n) {
    if (this.down > 0 || this.safeT > 0 || this.game.cinematic) return 'miss';
    this.hp -= n * 0.6; this.actor.flash(); if (this.hp <= 0) { this.down = 7; this.finish(); this.game.hud.toast(`${this.name} is down for a moment`, 'bad'); } return true;
  }
  /** All ally damage goes through here. from lets shields be flanked. */
  hit(e, n) {
    if (!e.hostile) return false; const killed = e.takeDamage(n * (e.boss ? BOSS_SHARE : SHARE), { weapon: 'ally', dot: true, from: this.pos });
    if (this.coldT > 0 && !killed) { e.slow(0.4, 3); e.frost(3); } return killed;
  }
  blast(p, r, n) { const g = this.game; g.fx.explosion(p, r); g.audio.play('explosion', { pos: p, range: 80, vol: 0.6 }); for (const e of [...g.enemies]) if (e.hostile && dist2D(e.pos, p) < r + e.radius) e.takeDamage(n * (e.boss ? BOSS_SHARE : SHARE), { weapon: 'ally', chain: true }); }

  // ---- abilities ----
  use(near) {
    const g = this.game, d = CHARACTERS[this.name]; this.abT = rand(...this.kit.every); this.activeT = this.kit.dur; g.audio.play('ability', { pos: this.pos, range: 60, vol: 0.6 });
    if (this.uses++ === 0) g.hud.toast(`${this.name}: “${d.line}”`, 'good'); this[d.ability](near);
  }
  jacket() { this.safeT = this.kit.dur; this.coldT = 14; this.actor.glow.setRGB(0.03, 0.16, 0.34); this.game.fx.ring(this.pos, 7, 0.7, 0x88ccff, 'wave'); }
  lucky(near) {
    const g = this.game; g.audio.play('coin', { pos: this.pos }); const heads = Math.random() < 0.5;
    this.jobs.push({ t: 0.6, fn: () => {
      if (!heads) { this.hp = Math.max(1, this.hp * 0.75); this.actor.flash(); return; }
      near.filter((e) => e.hostile).slice(0, 6).forEach((e, i) => this.jobs.push({ t: 0.2 + i * 0.14, fn: () => { if (e.dead) return; const p = e.pos.clone(); g.fx.tracer(p.clone().add(new Vector3(6, 45, 4)), p, 0xffcc88, 0.09, 0.3); this.blast(p, 3, 2500); } }));
    } });
  }
  joker() { this.actor.glow.setRGB(0.12, 0.02, 0.2); }
  predator() { this.actor.glow.setRGB(0.24, 0.07, 0.01); }
  burp(near) { const g = this.game; g.audio.play('burp', { pos: this.pos, range: 70 }); g.fx.ring(this.pos, 22, 0.8, 0x4fc84a, 'wave'); g.fx.ring(this.pos, 17, 0.8, 0xffdc2e, 'wave'); for (const e of near) if (dist2D(e.pos, this.pos) < 22) { if (!e.boss) e.stun(3.5); } }
  ralph() { this.arm('bat'); this.horse = horse(); this.game.stage.group.add(this.horse); this.game.audio.play('neigh', { pos: this.pos }); }
  finish() { this.activeT = 0; this.jobs = []; this.actor.glow.setRGB(0, 0, 0); if (this.horse) { disposeTree(this.horse); this.horse = null; this.arm(this.kit.gun); } }

  update(dt) {
    const g = this.game, P = g.player; this.cool -= dt; this.scan -= dt; this.abT -= dt; this.sideT -= dt; this.safeT = (this.safeT || 0) - dt; this.coldT = (this.coldT || 0) - dt;
    for (const j of [...this.jobs]) if ((j.t -= dt) <= 0) { this.jobs.splice(this.jobs.indexOf(j), 1); j.fn(); }
    if (this.down > 0) { this.down -= dt; const a = this.actor; a.pose = 'kneel'; a.speed = 0; if (this.down <= 0) { this.hp = HP; this.safeT = 2; } a.update(dt); this.put(); return; }
    this.hp = Math.min(HP, this.hp + 25 * dt);
    if (this.activeT > 0 && (this.activeT -= dt) <= 0) this.finish();
    if (this.scan <= 0) {
      this.scan = 0.35; let best = RANGE; this.foe = null; this.near = [];
      for (const e of g.enemies) { if (!e.hostile || !e.alert) continue; const d = dist2D(e.pos, this.pos); if (d < RANGE) this.near.push(e); if (d < best && g.world.sees(this.eye(), e.head())) { best = d; this.foe = e; } }
      if (this.abT <= 0 && this.activeT <= 0 && this.foe && !P.dead) this.use(this.near.sort((p, q) => dist2D(p.pos, this.pos) - dist2D(q.pos, this.pos)));
    }
    const f = this.foe?.hostile ? this.foe : null; if (this.horse) this.ride(dt, f); else { this.walk(dt, f); if (f) this.shoot(f); }
    this.actor.update(dt); this.put();
  }
  move(dt, mx, mz, v, grip = 8) { const l = Math.hypot(mx, mz) || 1; this.vel.x = damp(this.vel.x, mx / l * v, grip, dt); this.vel.z = damp(this.vel.z, mz / l * v, grip, dt); this.game.world.move(this.pos, 0.35, 1.7, this.vel.x * dt, 0, this.vel.z * dt); this.pos.y = this.game.world.ground(this.pos.x, this.pos.z); this.actor.speed = Math.hypot(this.vel.x, this.vel.z); }
  /** Keep up with the player when the way is clear, otherwise strafe, close in and back off like somebody in a gunfight. */
  walk(dt, f) {
    const g = this.game, P = g.player, d = dist2D(this.pos, P.pos); let mx = 0, mz = 0, v = 0;
    if (d > 45) { const q = g.world.nearestFree(P.pos.x + this.off.x, P.pos.z + this.off.z); this.pos.set(q.x, 0, q.z); this.path = []; }
    if (d > (f ? 16 : 6)) {
      this.pathT -= dt; if (this.pathT <= 0) { this.pathT = rand(0.7, 1); this.path = g.world.path(this.pos.x, this.pos.z, P.pos.x + this.off.x, P.pos.z + this.off.z); }
      while (this.path.length && dist2D(this.path[0], this.pos) < 0.6) this.path.shift(); const n = this.path[0]; if (n) { mx = n.x - this.pos.x; mz = n.z - this.pos.z; v = d > 12 ? 7.6 : 5; }
    } else if (f) {
      if (this.sideT <= 0) { this.sideT = rand(0.8, 2); this.side *= -1; } const dx = f.pos.x - this.pos.x, dz = f.pos.z - this.pos.z, l = Math.hypot(dx, dz) || 1, k = l < 6 ? -1.2 : l > 14 ? 1 : 0;
      mx = dz / l * this.side + dx / l * k; mz = -dx / l * this.side + dz / l * k; v = 3.6;
    }
    this.move(dt, mx, mz, v);
    const want = f ? Math.atan2(f.pos.x - this.pos.x, f.pos.z - this.pos.z) : v ? Math.atan2(mx, mz) : this.yaw; this.yaw += clamp(angleDiff(this.yaw, want), -9 * dt, 9 * dt); this.actor.pose = f ? 'aim' : 'idle';
  }
  shoot(f) {
    const g = this.game, K = this.kit, S = { ...K, ...(this.activeT > 0 && K.shot) }, dx = f.pos.x - this.pos.x, dz = f.pos.z - this.pos.z; if (this.cool > 0 || Math.abs(angleDiff(this.yaw, Math.atan2(dx, dz))) > 0.3) return; this.cool = rand(...S.gap);
    const o = this.eye().clone().add(new Vector3(Math.sin(this.yaw) * 0.7, -0.15, Math.cos(this.yaw) * 0.7)), t = f.head().clone(); t.y -= 0.35 * f.actor.scale;
    if (S.mesh) {
      const v = t.sub(o), time = v.length() / S.speed, vel = v.normalize().multiplyScalar(S.speed); vel.x += f.vel.x * 0.8; vel.z += f.vel.z * 0.8; vel.y += time * 1.5;
      g.projectiles.spawn({ mesh: S.mesh, pos: o, vel, gravity: 3, owner: 'player', dmg: S.dmg, life: 3, pad: 0.12, spin: 6, onHit: (p, e) => { if (S.blast) this.blast(p.clone(), S.blast, S.dmg); else if (e) this.hit(e, S.dmg); } });
    } else {
      g.fx.tracer(o, t, this.coldT > 0 ? 0x7fd8ff : S.color || 0xffc070, S.dmg > 400 ? 0.03 : 0.012); g.fx.flash(o, S.color || 0xffaa55, 10, 7);
      if (Math.random() < 0.72 && this.hit(f, S.dmg * (this.coldT > 0 ? 1.5 : 1)) && S.dmg >= 1000) this.blast(f.pos.clone().setY(f.pos.y + 1), 3, 500);
    }
    g.audio.play(S.sound, { pos: this.pos, vol: 0.4, range: 50 });
  }
  /** Ralph: charge the nearest enemy, trample it, wheel round for the next. */
  ride(dt, f) {
    const g = this.game, P = g.player, far = dist2D(this.pos, P.pos) > 24, t = far || !f ? P.pos : f.pos, dx = t.x - this.pos.x, dz = t.z - this.pos.z, d = Math.hypot(dx, dz);
    if (d > (f && !far ? 1.5 : 6)) this.yaw += clamp(angleDiff(this.yaw, Math.atan2(dx, dz)), -3.4 * dt, 3.4 * dt); this.move(dt, Math.sin(this.yaw), Math.cos(this.yaw), 10, 5);
    this.actor.pose = 'sit'; this.actor.speed = 0;
    for (const e of g.enemies) if (e.hostile && dist2D(e.pos, this.pos) < 2 + e.radius) { this.actor.pose = 'strike'; if (this.hitCd.get(e) > g.gfx.time) continue; this.hitCd.set(e, g.gfx.time + 0.8); this.hit(e, 700); if (!e.boss && !e.dead) { e.stun(1); e.vel.set(Math.sin(this.yaw) * 10, 0, Math.cos(this.yaw) * 10); } g.audio.play('slam', { pos: this.pos, vol: 0.4 }); g.fx.blood(e.head(), { x: Math.sin(this.yaw), z: Math.cos(this.yaw) }); }
    this.horse.position.copy(this.pos); this.horse.rotation.y = this.yaw; const s = Math.hypot(this.vel.x, this.vel.z); this.horse.userData.legs.forEach((l, i) => { l.rotation.x = Math.sin(g.gfx.time * 13 + i * 1.7) * Math.min(0.8, s * 0.08); });
  }
  /** Stand somewhere and wait, for cutscenes. */
  place(x, z, yaw) { this.finish(); this.down = 0; this.pos.set(x, 0, z); this.vel.set(0, 0, 0); this.yaw = yaw; this.path = []; this.foe = null; this.actor.pose = 'idle'; this.actor.speed = 0; this.actor.update(0.5); this.put(); }
  put() { const r = this.actor.root; r.position.copy(this.pos); if (this.horse) r.position.y += 0.78; r.rotation.y = this.yaw; }
  dispose() { this.actor.dispose(); if (this.horse) { disposeTree(this.horse); this.horse = null; } }
}
/** Everyone playable who is not the player and is still alive: not sacrificed, not lost. */
export const survivors = (g) => Object.keys(CHARACTERS).filter((c) => c !== g.character && [undefined, 'saved'].includes(g.profile.run.friends[c]));
