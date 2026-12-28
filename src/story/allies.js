import { Vector3 } from 'three';
import { Actor } from '../enemies/models.js';
import { CHARACTERS, disposeTree, horse } from '../player/abilities.js';
import CAST from './cast.json';
import { angleDiff, clamp, damp, dist2D, rand } from '../engine/utils.js';

/* How each ally fights. dmg per shot, gap between shots, every = seconds between abilities, use = which ability (see ABILITIES).
   All of it is then scaled by SHARE (BOSS_SHARE against bosses): allies hold ground and set up kills, but the player has to win the fight. */
const KITS = {
  Obi: { gun: 'rifle', dmg: 110, gap: [0.28, 0.5], sound: 'rifle', every: [14, 19], use: 'jacket' },
  Abdul: { gun: 'pistol', dmg: 150, gap: [0.35, 0.6], sound: 'pistol', every: [12, 17], use: 'lucky' },
  Hamzah: { gun: 'rifle', dmg: 60, gap: [0.14, 0.22], sound: 'smg', every: [15, 20], use: 'joker' },
  Saad: { gun: 'hose', dmg: 420, gap: [1, 1.5], sound: 'sniper', color: 0xff8030, every: [15, 20], use: 'predator' },
  Abdullah: { gun: 'chips', dmg: 90, gap: [0.18, 0.28], sound: 'swing', mesh: 'chip', speed: 38, every: [12, 17], use: 'burp' },
  Burger: { gun: 'rifle', dmg: 900, gap: [2, 2.8], sound: 'thump', mesh: 'burger', speed: 30, blast: 4, every: [16, 21], use: 'ralph' },
  // The resistance: not playable, always in the finale
  'John Human': { cast: 'johnhuman', gun: 'pistol', dmg: 150, gap: [0.45, 0.7], sound: 'pistol', every: [5, 7.5], use: 'telekinesis', line: 'Hold still. This is going to feel strange.' },
  'Trevor.exe': { cast: 'trevorexe', fly: 3.1, beam: true, dmg: 95, gap: [0.09, 0.09], burst: [1.1, 0.7], sound: 'laser', color: 0x60ffe8, every: [10, 14], use: 'lasers', line: 'Pest control subroutine. Finally.', glow: [0.008, 0.055, 0.052] },
  Joker: { cast: 'joker', gun: 'pistol', dmg: 150, gap: [0.3, 0.55], sound: 'pistol', every: [3.5, 6], use: 'random', line: 'I sell all of these. I may as well try them.' },
  'John Armor': { cast: 'johnarmor', gun: 'minigun', dmg: 105, gap: [0.06, 0.075], burst: [2.8, 1.1], sound: 'smg', every: [13, 17], use: 'minigun', tough: 0.35, slow: 0.72, line: 'Stand behind me. Everybody.' },
};
export const SQUAD = ['John Human', 'Trevor.exe', 'Joker', 'John Armor'];
/* Every ability in the game. dur = how long it lasts, gun = what is held meanwhile, shot = how the gun changes. The Joker draws from this whole list, so anything added here is his too. */
const ABILITIES = {
  jacket: { name: "Nate's Jacket", dur: 9 }, lucky: { name: 'Lucky Bastard', dur: 0 }, joker: { name: 'You’re a Joke Dawg', dur: 9, gun: 'rifle', shot: { dmg: 110, gap: [0.09, 0.12], sound: 'lmg' } },
  predator: { name: 'The Predator', dur: 9, gun: 'hose', shot: { dmg: 1000, gap: [0.5, 0.65], sound: 'sniper', color: 0xff8030 } }, burp: { name: 'The Wolf’s Breath', dur: 0 }, ralph: { name: 'Ralph', dur: 10 },
  telekinesis: { name: 'telekinesis', dur: 0 }, lasers: { name: 'laser eyes and flight', dur: 6, fly: 5.2, shot: { beam: true, dmg: 130, gap: [0.08, 0.08], burst: [2.5, 0.3], splash: 2.2, sound: 'laser', color: 0x60ffe8 } },
  minigun: { name: 'the minigun', dur: 6, gun: 'minigun', shot: { dmg: 120, gap: [0.045, 0.055], burst: [6, 0.1], sound: 'smg' } },
};
/** With a big squad each of them counts for a little less, so the total stays about the same. */
const crowdMul = (g) => Math.min(1, 6 / g.allies.length);
const SHARE = 0.22, BOSS_SHARE = 0.04, HP = 1000, RANGE = 32;

/** A friend fighting beside the player: own weapon, own ability, used often. Goes down for a while when hurt but never dies. */
export class Ally {
  constructor(game, name, x, z, slot = 0) {
    this.game = game; this.name = name; this.kit = KITS[name]; this.person = this.kit.cast ? { model: CAST[this.kit.cast], line: this.kit.line } : CHARACTERS[name]; this.tried = {}; this.burstT = 0; this.alt = 0; this.pos = new Vector3(x, 0, z); this.vel = new Vector3(); this.yaw = 0; this.hp = HP; this.down = 0; this.cool = rand(0.5, 1.5);
    this.path = []; this.pathT = 0; this.scan = 0; this.height = 1.75; this._e = new Vector3(); this.jobs = []; this.activeT = 0; this.abT = 3 + slot * 2.5; this.side = slot % 2 ? 1 : -1; this.sideT = 0; this.uses = 0; this.hitCd = new Map();
    const a = slot * 1.9 + 0.8; this.off = { x: Math.cos(a) * 3.4, z: Math.sin(a) * 3.4 }; this.arm(this.kit.gun);
  }
  arm(gun) { this.actor?.dispose(); this.actor = new Actor({ ...this.person.model, gun }); if (this.kit.glow) this.actor.glow.setRGB(...this.kit.glow); this.game.stage.group.add(this.actor.root); this.put(); }
  get spec() { return { ...this.person.model, gun: this.kit.gun }; }
  /** Metres off the ground right now, or 0 for people who walk. */
  get fly() { return (this.activeT > 0 && ABILITIES[this.active]?.fly) || this.kit.fly || 0; }
  eye() { return this._e.set(this.pos.x, this.pos.y + 1.55 + (this.horse ? 0.78 : 0), this.pos.z); }
  takeDamage(n) {
    if (this.down > 0 || this.safeT > 0 || this.game.cinematic) return 'miss';
    this.hp -= n * (this.kit.tough || 0.6); this.actor.flash(); if (this.hp <= 0) { this.down = 7; this.finish(); this.game.hud.toast(`${this.name} is down for a moment`, 'bad'); } return true;
  }
  /** All ally damage goes through here. from lets shields be flanked. */
  hit(e, n) {
    if (!e.hostile) return false; const killed = e.takeDamage(n * (e.boss ? BOSS_SHARE : SHARE) * crowdMul(this.game), { weapon: 'ally', dot: true, from: this.pos });
    if (this.coldT > 0 && !killed) { e.slow(0.4, 3); e.frost(3); } return killed;
  }
  blast(p, r, n) { const g = this.game; g.fx.explosion(p, r); g.audio.play('explosion', { pos: p, range: 80, vol: 0.6 }); for (const e of [...g.enemies]) if (e.hostile && dist2D(e.pos, p) < r + e.radius) e.takeDamage(n * (e.boss ? BOSS_SHARE : SHARE) * crowdMul(g), { weapon: 'ally', chain: true }); }

  // ---- abilities ----
  use(near) {
    const g = this.game, K = this.kit, all = Object.keys(ABILITIES), pool = all.filter((k) => k !== this.active), k = K.use === 'random' ? pool[Math.floor(rand(pool.length))] : K.use, A = ABILITIES[k];
    this.active = k; this.activeT = A.dur; this.abT = A.dur * (K.use === 'random' ? 1 : 0) + rand(...K.every); this.burstT = 0; g.audio.play('ability', { pos: this.pos, range: 60, vol: 0.6 });
    if (this.uses++ === 0) g.hud.toast(`${this.name}: “${this.person.line}”`, 'good'); else if (K.use === 'random' && !this.tried[k]) g.hud.toast(`${this.name} tries ${A.name}`, 'good'); this.tried[k] = (this.tried[k] || 0) + 1;
    if (A.gun && A.gun !== K.gun) this.arm(A.gun); this[k](near);
  }
  jacket() { this.safeT = ABILITIES.jacket.dur; this.coldT = 14; this.actor.glow.setRGB(0.01, 0.055, 0.12); this.game.fx.ring(this.pos, 7, 0.7, 0x88ccff, 'wave'); }
  lucky(near) {
    const g = this.game; g.audio.play('coin', { pos: this.pos }); const heads = Math.random() < 0.5;
    this.jobs.push({ t: 0.6, fn: () => {
      if (!heads) { this.hp = Math.max(1, this.hp * 0.75); this.actor.flash(); return; }
      near.filter((e) => e.hostile).slice(0, 6).forEach((e, i) => this.jobs.push({ t: 0.2 + i * 0.14, fn: () => { if (e.dead) return; const p = e.pos.clone(); g.fx.tracer(p.clone().add(new Vector3(6, 45, 4)), p, 0xffcc88, 0.09, 0.3); this.blast(p, 3, 2500); } }));
    } });
  }
  joker() { this.actor.glow.setRGB(0.04, 0.008, 0.07); }
  predator() { this.actor.glow.setRGB(0.08, 0.024, 0.004); }
  burp(near) { const g = this.game; g.audio.play('burp', { pos: this.pos, range: 70 }); g.fx.ring(this.pos, 22, 0.8, 0x4fc84a, 'wave'); g.fx.ring(this.pos, 17, 0.8, 0xffdc2e, 'wave'); for (const e of near) if (dist2D(e.pos, this.pos) < 22) { if (!e.boss) e.stun(3.5); } }
  ralph() { this.arm('bat'); this.horse = horse(); this.game.stage.group.add(this.horse); this.game.audio.play('neigh', { pos: this.pos }); }
  lasers() { this.actor.glow.setRGB(0.012, 0.09, 0.085); this.game.fx.ring(this.pos, 4, 0.5, 0x60ffe8, 'wave'); }
  minigun() { this.actor.glow.setRGB(0.07, 0.03, 0.004); this.game.fx.ring(this.pos, 4, 0.5, 0xffb060, 'wave'); }
  /** Pick somebody up without touching them, then throw them at their friends. Bosses and vehicles get a slab of the road instead. */
  telekinesis(near) {
    const g = this.game, ok = near.filter((e) => e.hostile && !e.boss && !e.heavy && !e.lifted && g.world.sees(this.eye(), e.head())), e = ok.sort((a, b) => b.maxHp - a.maxHp)[Math.floor(rand(Math.min(3, ok.length)))], big = near.find((q) => q.hostile && (q.boss || q.heavy));
    if (!e || (big && Math.random() < 0.5)) { if (big) this.jobs.push({ t: 0.5, fn: () => { if (big.dead) return; const o = this.eye().clone(); o.y += 1.6; const v = big.head().clone().sub(o), d = v.length(); v.normalize().multiplyScalar(30); v.y += d / 30 * 3; g.fx.puff(this.pos, 10, [0.4, 0.38, 0.34]); g.projectiles.spawn({ mesh: 'rock', pos: o, vel: v, gravity: 6, owner: 'player', life: 3, pad: 0.4, spin: 5, onHit: (p) => this.blast(p.clone(), 3, 3200) }); } }); return; }
    e.cancelAttack(); e.lifted = true; const h = this.held = { e, t: 0, y0: e.pos.y, vel: null, from: e.pos.clone() }; g.audio.play('gas', { pos: e.pos, vol: 0.25 }); h.glow = e.actor.glow.clone(); e.actor.glow.setRGB(0.05, 0.02, 0.13);
  }
  /** Moves whoever is being held or is in the air. Runs until they have landed, whatever happens to John Human. */
  carry(dt) {
    const h = this.held, g = this.game; if (!h) return; const e = h.e, W = g.world; h.t += dt;
    const drop = () => { e.pos.y = W.ground(e.pos.x, e.pos.z); e.lifted = false; e.opts.y = 0; e.opts.stationary = false; e.path = []; e.pathT = 0; e.vel.set(0, 0, 0); e.actor.glow.copy(h.glow); e.sync(); this.held = null; };
    if (!h.vel) {
      const k = Math.min(1, h.t / 0.7); e.pos.y = h.y0 + 2.7 * k * k * (3 - 2 * k) + Math.sin(h.t * 7) * 0.08; e.yaw += dt * 3; this.actor.pose = 'lift'; g.fx.tracer(this.eye().clone().add(new Vector3(0, -0.1, 0)), e.pos.clone().setY(e.pos.y + 1), 0x9a60ff, 0.02, 0.04);
      if (Math.random() < 0.5) g.fx.burst({ x: e.pos.x, y: e.pos.y + 0.6, z: e.pos.z }, 1, { speed: 1, g: -1, color: [1.2, 0.5, 3], life: 0.5, size: 0.08 });
      if (h.t < 1.15 && !e.dead && this.down <= 0) return;
      const mark = this.near?.filter((q) => q !== e && q.hostile && !q.lifted && dist2D(q.pos, e.pos) < 24)[Math.floor(rand(4))], a = mark ? Math.atan2(mark.pos.x - e.pos.x, mark.pos.z - e.pos.z) : this.yaw + rand(-0.6, 0.6), d = mark ? dist2D(mark.pos, e.pos) : 14, T = 0.75, floor = W.ground(e.pos.x + Math.sin(a) * d, e.pos.z + Math.cos(a) * d);
      h.vel = new Vector3(Math.sin(a) * d / T, (floor - e.pos.y) / T + 9 * T, Math.cos(a) * d / T); g.audio.play('swing', { pos: e.pos, vol: 2 }); return;
    }
    h.vel.y -= 18 * dt; const n = h.vel.clone().multiplyScalar(dt), c = e.pos.clone().setY(e.pos.y + 0.9), wall = W.raycast(c, n.clone().normalize(), n.length() + 0.5); if (!wall) e.pos.add(n); e.yaw += dt * 12;
    if (!wall && e.pos.y > W.ground(e.pos.x, e.pos.z) + 0.05 && h.t < 6) return;
    if (!W.isFree(e.pos.x, e.pos.z)) { const q = W.nearestFree(e.pos.x, e.pos.z); e.pos.x = q.x; e.pos.z = q.z; }
    drop(); const p = e.pos.clone().setY(e.pos.y + 0.5); g.audio.play('slam', { pos: p }); g.fx.puff(p, 16, [0.38, 0.34, 0.3], 2, 0.5); g.fx.ring(e.pos, 3.4, 0.4, 0x9a60ff, 'wave'); g.fx.blood(p, { x: 0, z: 0 }, 14);
    for (const q of [...g.enemies]) if (q.hostile && dist2D(q.pos, e.pos) < 3.4 + q.radius) { this.hit(q, q === e ? 6000 : 2600); if (!q.dead && !q.boss) q.stun(1.6); }
  }
  finish() { const was = this.active; this.activeT = 0; this.jobs = []; const g = this.kit.glow || [0, 0, 0]; if (this.horse) { disposeTree(this.horse); this.horse = null; } if (was && (ABILITIES[was].gun || was === 'ralph') && (this.actor.spec.gun !== this.kit.gun)) this.arm(this.kit.gun); this.actor.glow.setRGB(...g); }

  update(dt) {
    const g = this.game, P = g.player; this.cool -= dt; this.scan -= dt; this.abT -= dt; this.sideT -= dt; this.safeT = (this.safeT || 0) - dt; this.coldT = (this.coldT || 0) - dt;
    this.carry(dt);
    for (const j of [...this.jobs]) if ((j.t -= dt) <= 0) { this.jobs.splice(this.jobs.indexOf(j), 1); j.fn(); }
    if (this.down > 0) { this.down -= dt; const a = this.actor; a.pose = 'kneel'; a.speed = 0; if (this.down <= 0) { this.hp = HP; this.safeT = 2; } a.update(dt); this.put(); return; }
    this.hp = Math.min(HP, this.hp + 25 * dt);
    if (this.activeT > 0 && (this.activeT -= dt) <= 0) this.finish();
    if (this.scan <= 0) {
      this.scan = 0.35; let best = RANGE; this.foe = null; this.near = [];
      for (const e of g.enemies) { if (!e.hostile || !e.alert) continue; const d = dist2D(e.pos, this.pos); if (d < RANGE) this.near.push(e); if (d < best && g.world.sees(this.eye(), e.head())) { best = d; this.foe = e; } }
      if (this.abT <= 0 && this.activeT <= 0 && this.foe && !P.dead && !this.held) this.use(this.near.sort((p, q) => dist2D(p.pos, this.pos) - dist2D(q.pos, this.pos)));
    }
    const f = this.foe?.hostile ? this.foe : null; if (this.horse) this.ride(dt, f); else { this.walk(dt, f); if (f && !(this.held && !this.held.vel)) this.shoot(f); }
    if (this.held && !this.held.vel) this.actor.pose = 'lift'; else if (this.fly) this.actor.pose = 'hover'; this.actor.update(dt); this.put();
  }
  move(dt, mx, mz, v, grip = 8) { const l = Math.hypot(mx, mz) || 1; this.vel.x = damp(this.vel.x, mx / l * v, grip, dt); this.vel.z = damp(this.vel.z, mz / l * v, grip, dt); this.game.world.move(this.pos, 0.35, 1.7, this.vel.x * dt, 0, this.vel.z * dt); this.height_(dt); this.actor.speed = Math.hypot(this.vel.x, this.vel.z); }
  /** Feet on the ground, or rising to flying height as far as the ceiling allows. */
  height_(dt) { const W = this.game.world, y0 = W.ground(this.pos.x, this.pos.z), want = this.fly; if (!want && this.alt < 0.02) { this.alt = 0; this.pos.y = y0; return; } if ((this.roofT = (this.roofT || 0) - dt) <= 0) { this.roofT = 0.3; const r = W.raycast({ x: this.pos.x, y: y0 + 0.5, z: this.pos.z }, { x: 0, y: 1, z: 0 }, 12); this.roof = r ? r.t + 0.5 - 2.1 : 99; } this.alt = damp(this.alt, Math.max(0, Math.min(want + (want ? Math.sin(this.game.gfx.time * 1.3 + this.sideT) * 0.25 : 0), this.roof)), 2.6, dt); this.pos.y = y0 + this.alt; }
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
    if (this.kit.slow && d < 20) v *= this.kit.slow; if (this.fly) v *= 1.25;
    this.move(dt, mx, mz, v);
    const want = f ? Math.atan2(f.pos.x - this.pos.x, f.pos.z - this.pos.z) : v ? Math.atan2(mx, mz) : this.yaw; this.yaw += clamp(angleDiff(this.yaw, want), -9 * dt, 9 * dt); this.actor.pose = f ? 'aim' : 'idle';
  }
  shoot(f) {
    const g = this.game, K = this.kit, S = { ...K, ...(this.activeT > 0 && ABILITIES[this.active].shot && { beam: false, burst: null, mesh: null, ...ABILITIES[this.active].shot }) }, dx = f.pos.x - this.pos.x, dz = f.pos.z - this.pos.z; if (this.cool > 0 || Math.abs(angleDiff(this.yaw, Math.atan2(dx, dz))) > 0.3) return; this.cool = rand(...S.gap);
    // burst: seconds of fire, then seconds of rest
    if (S.burst) { if (!(this.burstT > g.stage.time)) { if (this.restT > g.stage.time) return; this.burstT = g.stage.time + S.burst[0]; this.restT = this.burstT + S.burst[1]; } }
    if (S.beam) { this.beam(f, S); return; }
    const o = this.eye().clone().add(new Vector3(Math.sin(this.yaw) * 0.7, -0.15, Math.cos(this.yaw) * 0.7)), t = f.head().clone(); t.y -= 0.35 * f.actor.scale;
    if (S.mesh) {
      const v = t.sub(o), time = v.length() / S.speed, vel = v.normalize().multiplyScalar(S.speed); vel.x += f.vel.x * 0.8; vel.z += f.vel.z * 0.8; vel.y += time * 1.5;
      g.projectiles.spawn({ mesh: S.mesh, pos: o, vel, gravity: 3, owner: 'player', dmg: S.dmg, life: 3, pad: 0.12, spin: 6, onHit: (p, e) => { if (S.blast) this.blast(p.clone(), S.blast, S.dmg); else if (e) this.hit(e, S.dmg); } });
    } else {
      if (S.gap[0] >= 0.1 || Math.random() < 0.45) g.fx.tracer(o, t, this.coldT > 0 ? 0x7fd8ff : S.color || 0xffc070, S.dmg > 400 ? 0.03 : 0.012); g.fx.flash(o, S.color || 0xffaa55, 10, 7);
      if (Math.random() < 0.72 && this.hit(f, S.dmg * (this.coldT > 0 ? 1.5 : 1)) && S.dmg >= 1000) this.blast(f.pos.clone().setY(f.pos.y + 1), 3, 500);
    }
    g.audio.play(S.sound, { pos: this.pos, vol: 0.4, range: 50 });
  }
  /** Laser eyes: two beams that stay on the target. splash also burns whoever is standing next to it. */
  beam(f, S) {
    const g = this.game, h = this.actor.bones.head, t = f.head().clone(); t.y -= 0.25 * f.actor.scale; this.actor.root.updateMatrixWorld(true);
    for (const x of [-0.05, 0.05]) g.fx.tracer(h.localToWorld(new Vector3(x, 0.165, 0.13)), t, S.color, S.splash ? 0.03 : 0.02, 0.1); g.fx.burst(t, 3, { speed: 2.5, color: [0.5, 3, 2.7], life: 0.3 }); this.hit(f, S.dmg);
    if (S.splash) for (const e of this.near || []) if (e !== f && e.hostile && dist2D(e.pos, f.pos) < S.splash) this.hit(e, S.dmg * 0.5);
    if (!((this.humT || 0) > g.stage.time)) { this.humT = g.stage.time + 0.12; g.audio.play('laser', { pos: this.pos, range: 45, vol: 0.7 }); }
  }
  /** Ralph: charge the nearest enemy, trample it, wheel round for the next. */
  ride(dt, f) {
    const g = this.game, P = g.player, far = dist2D(this.pos, P.pos) > 24, t = far || !f ? P.pos : f.pos, dx = t.x - this.pos.x, dz = t.z - this.pos.z, d = Math.hypot(dx, dz);
    if (d > (f && !far ? 1.5 : 6)) this.yaw += clamp(angleDiff(this.yaw, Math.atan2(dx, dz)), -3.4 * dt, 3.4 * dt); this.move(dt, Math.sin(this.yaw), Math.cos(this.yaw), 10, 5);
    this.actor.pose = 'sit'; this.actor.speed = 0;
    for (const e of g.enemies) if (e.hostile && !e.air && dist2D(e.pos, this.pos) < 2 + e.radius) { this.actor.pose = 'strike'; if (this.hitCd.get(e) > g.gfx.time) continue; this.hitCd.set(e, g.gfx.time + 0.8); this.hit(e, 700); if (!e.boss && !e.dead) { e.stun(1); e.vel.set(Math.sin(this.yaw) * 10, 0, Math.cos(this.yaw) * 10); } g.audio.play('slam', { pos: this.pos, vol: 0.4 }); g.fx.blood(e.head(), { x: Math.sin(this.yaw), z: Math.cos(this.yaw) }); }
    this.horse.position.copy(this.pos); this.horse.rotation.y = this.yaw; const s = Math.hypot(this.vel.x, this.vel.z); this.horse.userData.legs.forEach((l, i) => { l.rotation.x = Math.sin(g.gfx.time * 13 + i * 1.7) * Math.min(0.8, s * 0.08); });
  }
  /** Stand somewhere and wait, for cutscenes. */
  place(x, z, yaw) { if (this.held) { this.held.t = 99; this.held.vel ||= new Vector3(); this.carry(0); } this.finish(); this.down = 0; this.alt = this.kit.fly ? 0.4 : 0; this.pos.set(x, this.game.world.ground(x, z) + this.alt, z); this.vel.set(0, 0, 0); this.yaw = yaw; this.path = []; this.foe = null; this.actor.pose = this.kit.fly ? 'hover' : 'idle'; this.actor.speed = 0; this.actor.update(0.5); this.put(); }
  put() { const r = this.actor.root; r.position.copy(this.pos); if (this.horse) r.position.y += 0.78; r.rotation.y = this.yaw; }
  dispose() { this.actor.dispose(); if (this.horse) { disposeTree(this.horse); this.horse = null; } }
}
/** Everyone playable who is not the player and is still alive: not sacrificed, not lost. */
export const roster = (g) => [...survivors(g), ...SQUAD];
export const survivors = (g) => Object.keys(CHARACTERS).filter((c) => c !== g.character && [undefined, 'saved'].includes(g.profile.run.friends[c]));
