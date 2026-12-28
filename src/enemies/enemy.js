import { Vector3, Color } from 'three';
import DATA from './enemies.json';
import { Actor } from './models.js';
import { angleDiff, clamp, damp, rand, randInt, dist2D } from '../engine/utils.js';

export const ENEMIES = DATA;

/** Every hostile (and curable) body in the world. Bosses extend this. */
export class Enemy {
  /** opts: { unaware, wander (shamble about until it notices you), patrol:[{x,z}], stationary, y, yaw, model, hp, tag, lootable } */
  constructor(game, type, x, z, opts = {}) {
    const d = this.def = DATA[type] || opts.def;
    this.game = game; this.type = type; this.opts = opts;
    this.hp = this.maxHp = opts.hp || d.hp;
    this.pos = new Vector3(x, (opts.y || 0) + game.world.ground(x, z), z);
    this.yaw = opts.yaw ?? rand(6.28);
    this.radius = d.radius || 0.36;
    this.actor = this.makeActor(d, opts);
    this.height = 1.78 * this.actor.scale;
    this.state = 'chase'; this.t = 0;
    this.cool = rand(0.2, 1); this.chargeCool = rand(2, 5);
    this.slowMul = 1; this.slowT = 0; this.burnT = 0; this.burnDps = 0; this.stunT = 0;
    this.alert = !opts.unaware; this.awareness = 0; this.investigate = null; this.path = []; this.pathT = 0; this.patrolI = 0; this.lookT = 0;
    this.dead = false; this.cured = false; this.corpseT = 0; this.voiceT = rand(2, 9); this.vel = new Vector3();
    this.eye = new Vector3(); this.side = Math.random() < 0.5 ? 1 : -1; this.sideT = 0;
    if (d.passive) this.actor.pose = opts.pose || 'slump';
    this.sync();
    game.stage.group.add(this.actor.root);
  }
  makeActor(d, opts) { return new Actor({ ...d.model, ...opts.model }); }
  get hostile() { return !this.dead && !this.cured && !this.def.passive; }
  get isPig() { return this.def.faction === 'pig'; }
  head(out = new Vector3()) { const s = this.actor.scale, k = this.actor.pitch; return out.set(this.pos.x + Math.sin(this.yaw) * 0.08, this.pos.y + (1.74 + this.actor.y - Math.abs(k) * 0.9) * s, this.pos.z + Math.cos(this.yaw) * 0.08); }
  sync() { const r = this.actor.root; r.position.copy(this.pos); r.rotation.y = this.yaw; }
  dmgScale() { return this.game.settings.difficulty === 'hard' ? 1.28 : 1; }

  /** Ray against head sphere then body cylinder-ish capsule. */
  rayHit(o, d, max, pad = 0) {
    if (this.dead || this.cured || this.def.passive) return null;
    const h = this.head(), hr = 0.19 * this.actor.scale + pad;
    let best = null;
    const ox = o.x - h.x, oy = o.y - h.y, oz = o.z - h.z, b = ox * d.x + oy * d.y + oz * d.z, c = ox * ox + oy * oy + oz * oz - hr * hr, q = b * b - c;
    if (q > 0) { const t = -b - Math.sqrt(q); if (t > 0 && t < max) { const face = -(d.x * Math.sin(this.yaw) + d.z * Math.cos(this.yaw)); best = { t, part: 'head', mouth: face > 0.35 && (oy + d.y * t) < 0.09 * this.actor.scale }; } }
    const px = o.x - this.pos.x, pz = o.z - this.pos.z, a = d.x * d.x + d.z * d.z, r = this.radius + pad;
    if (a > 1e-8) {
      const bb = px * d.x + pz * d.z, cc = px * px + pz * pz - r * r, qq = bb * bb - a * cc;
      if (qq > 0) { const t = cc < 0 ? 0 : (-bb - Math.sqrt(qq)) / a, y = o.y + d.y * t; if (t >= 0 && t < max && y > this.pos.y && y < this.pos.y + this.height * 0.88 && (!best || t < best.t)) best = { t, part: 'body' }; }
    }
    return best;
  }

  /** True when a hit lands on a raised shield. Flanking, explosions, fire, abilities and any stun get past it. */
  shielded(info) {
    if (!this.def.shield || this.stunT > 0 || info.chain || info.stealthKill || ['burn', 'parry', 'airstrike', 'ralph'].includes(info.weapon)) return false;
    const s = info.from || this.game.player.pos; return Math.abs(angleDiff(this.yaw, Math.atan2(s.x - this.pos.x, s.z - this.pos.z))) < 1.05;
  }
  takeDamage(n, info = {}) {
    if (this.dead || this.cured || this.def.passive || this.invulnerable || this.game.player.dead) return false;
    if (this.shielded(info)) {
      n *= this.def.shield; const g = this.game; if (!(this.clangT > g.stage.time)) { this.clangT = g.stage.time + 0.12; g.fx.burst(this.head().addScaledVector(new Vector3(Math.sin(this.yaw), -0.6, Math.cos(this.yaw)), 0.7), 4, { speed: 3, color: [2, 1.6, 0.8], life: 0.2, size: 0.04 }); g.audio.play('block', { pos: this.pos, vol: 0.5 }); }
      if (!info.from && !g.shieldTip) { g.shieldTip = true; g.hud.toast('Shielded. Flank it, blow it up, or parry it'); }
    }
    if (this.parryStun && this.stunT > 0 && !info.dot && info.weapon !== 'parry') n *= 1.5;
    if (info.stealthKill) n = this.hp;
    this.hp -= n;
    this.actor.flash();
    if (info.stun) this.stun(info.stun);
    if (!this.alert && this.hp > 0) this.setAlert(true);
    if (this.hp <= 0) { this.die(info); return true; }
    if (!info.dot && n >= this.maxHp * 0.25 && Math.random() > (this.def.poise || 0) && !this.boss && this.state !== 'charge') this.stunT = Math.max(this.stunT, 0.22);
    return false;
  }
  stun(t) { this.stunT = Math.max(this.stunT, this.boss ? t * 0.35 : t); if (this.state !== 'chase') { this.cancelAttack(); } }
  /** The player parried this enemy's attack: stunned, open to 1.5x damage, and anyone close by staggers too. */
  onParried(ranged = false) {
    if (this.dead) return; const g = this.game;
    this.stun(ranged ? 2 : 3); this.parryStun = true; this.cool = Math.max(this.cool, 0.8);
    g.fx.ring(this.pos, 3.5, 0.35, 0x99ccff, 'wave'); g.fx.burst(this.head(), 14, { speed: 3, g: 2, color: [1.6, 2.2, 3], life: 0.5, size: 0.06 });
    if (!ranged) for (const e of g.enemies) if (e !== this && e.hostile && !e.boss && dist2D(e.pos, this.pos) < 3.5) e.stun(1);
  }
  slow(mul, t) { this.slowMul = Math.min(this.slowT > 0 ? this.slowMul : 1, mul); this.slowT = Math.max(this.slowT, t); }
  /** Icy tint for as long as cold weapons slow this enemy. */
  frost(t) { if (!(this.frostT > 0)) this.warm = this.actor.glow.clone(); this.frostT = t; this.actor.glow.setRGB(0.02, 0.14, 0.34); }
  burn(dps, t) { this.burnDps = dps; this.burnT = t; }
  cancelAttack() { this.releaseToken(); this.shots = 0; this.glint = false; this.state = 'chase'; this.cool = Math.max(this.cool, 0.4); }
  releaseToken() { if (this.token) { this.token = false; this.game.shooters--; } }

  die(info = {}) {
    this.dead = true; this.hp = 0; this.releaseToken(); this.lod = false; this.actor.root.visible = true;
    this.actor.pose = 'dead'; this.actor.blend = 9;
    this.corpseT = this.opts.lootable ? 9999 : 14;
    this.game.audio.play(this.isPig ? 'squeal' : 'grunt', { pos: this.pos });
    this.game.onEnemyKilled(this, info);
    if (this.opts.lootable) this.game.makeLootable(this);
  }
  cure() {
    this.cured = true; this.releaseToken(); this.actor.glow = new Color(0.05, 0.25, 0.12);
    const old = this.actor; const m = { skin: '#c99a7b', shirt: old.spec.shirt, pants: old.spec.pants, hair: '#2a1c14' };
    this.actor = new Actor(m); this.actor.pose = 'kneel'; this.game.stage.group.add(this.actor.root); old.dispose(); this.sync();
    this.actor.glow = new Color(0.03, 0.2, 0.1);
    this.corpseT = 7; this.game.fx.burst(this.head(), 20, { speed: 1.5, g: -1, color: [0.4, 2, 0.9], life: 1.2, size: 0.07 });
    this.game.onEnemyCured(this);
  }

  // ---- perception ----
  setAlert(chain = false) {
    if (this.alert || this.dead || this.def.passive) return;
    this.alert = true; this.awareness = 1; this.investigate = null; this.cool = Math.max(this.cool, 0.5);
    if (chain || !this.opts.wander) this.game.audio.play('alert', { pos: this.pos });
    this.game.onAlert(this);
    if (chain) for (const e of this.game.enemies) if (e !== this && !e.alert && !e.opts.wander === !this.opts.wander && dist2D(e.pos, this.pos) < 16) e.setAlert(false); // shamblers and soldiers do not raise each other
  }
  hear(pos, loud) {
    if (this.alert || this.dead || this.def.passive) return;
    if (loud === 'gunshot' && dist2D(pos, this.pos) < 18) { this.setAlert(true); return; }
    this.awareness = Math.max(this.awareness, 0.4);
    // Automatic fire calls this many times a second for a whole crowd, so only plan a new path when the noise has moved.
    if (!this.investigate || dist2D(this.investigate, pos) > 4) this.pathT = rand(0.5);
    this.investigate = { x: pos.x, z: pos.z, t: rand(4, 6) };
  }
  perceive(dt) {
    const p = this.game.player; if (p.dead) return;
    const dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz);
    const range = (this.def.attack === 'sniper' ? 34 : 19) * (p.crouched ? 0.55 : 1), ang = Math.abs(angleDiff(this.yaw, Math.atan2(dx, dz)));
    let seen = d < range && ang < 0.95 && this.game.world.sees(this.head(this.eye), p.eye());
    if (d < 1.3 && !p.crouched) seen = true;
    if (seen) { this.awareness += dt * (0.35 + 2.4 * (1 - d / range)) * (p.crouched ? 0.75 : 1.2); if (this.awareness > 0.5 && !this.investigate) this.investigate = { x: p.pos.x, z: p.pos.z, t: 3 }; if (this.awareness >= 1) this.setAlert(true); }
    else this.awareness = Math.max(this.investigate ? 0.3 : 0, this.awareness - dt * 0.22);
    this.seesPlayer = seen;
  }

  // ---- movement ----
  turn(yaw, dt, rate = 7) { this.yaw += clamp(angleDiff(this.yaw, yaw), -rate * dt, rate * dt); }
  step(dirX, dirZ, speed, dt) {
    const l = Math.hypot(dirX, dirZ) || 1;
    this.vel.x = damp(this.vel.x, dirX / l * speed, 8, dt); this.vel.z = damp(this.vel.z, dirZ / l * speed, 8, dt);
  }
  applyMove(dt) {
    for (const e of this.game.enemies) {
      if (e === this || e.dead || e.air || e.def.passive) continue;
      const dx = this.pos.x - e.pos.x, dz = this.pos.z - e.pos.z, m = this.radius + e.radius + 0.12, q = dx * dx + dz * dz;
      if (q < m * m && q > 1e-5) { const l = Math.sqrt(q), k = (m - l) * 5; this.vel.x += dx / l * k; this.vel.z += dz / l * k; }
    }
    const y = this.pos.y;
    this.world().move(this.pos, Math.min(0.38, this.radius), 1.7, this.vel.x * dt, 0, this.vel.z * dt, 0.35);
    this.pos.y = this.opts.y ? y : this.world().ground(this.pos.x, this.pos.z);
    const p = this.game.player, dx = this.pos.x - p.pos.x, dz = this.pos.z - p.pos.z, d = Math.hypot(dx, dz), m = this.radius + 0.4;
    if (d < m && d > 0.01 && Math.abs(p.pos.y - this.pos.y) < 1.6) { this.pos.x = p.pos.x + dx / d * m; this.pos.z = p.pos.z + dz / d * m; }
    this.actor.speed = Math.hypot(this.vel.x, this.vel.z);
  }
  world() { return this.game.world; }
  follow(tx, tz, speed, dt) {
    this.pathT -= dt;
    if (this.pathT <= 0) { this.pathT = 1.2 + rand(0.4); this.path = this.world().path(this.pos.x, this.pos.z, tx, tz); }
    while (this.path.length && Math.hypot(this.path[0].x - this.pos.x, this.path[0].z - this.pos.z) < 0.5) this.path.shift();
    const n = this.path[0];
    if (!n) { this.vel.multiplyScalar(0.8); return true; }
    this.turn(Math.atan2(n.x - this.pos.x, n.z - this.pos.z), dt); this.step(n.x - this.pos.x, n.z - this.pos.z, speed, dt);
    return false;
  }

  // ---- brain ----
  update(dt) {
    if (this.lifted) { this.actor.pose = this.dead ? 'dead' : 'flail'; this.actor.update(dt); this.sync(); return; } // held or thrown by John Human, who moves the body
    if (this.dead || this.cured) { this.corpseT -= dt; this.actor.update(dt); if (this.corpseT < 1.5 && this.dead) this.actor.root.position.y -= dt * 0.4; return; }
    // Distant, unaware enemies sleep.
    if (!this.alert || this.def.passive) { const far = dist2D(this.pos, this.game.player.pos) > 75; this.actor.root.visible = !far; if (far) { this.lod = false; return; } } else this.actor.root.visible = true;
    if (this.slowT > 0) this.slowT -= dt;
    if (this.frostT > 0 && (this.frostT -= dt) <= 0) this.actor.glow.copy(this.warm);
    if (this.burnT > 0) { this.burnT -= dt; if (Math.random() < dt * 20) this.game.fx.burst(this.head(), 1, { speed: 0.6, g: -3, color: [2, 0.7, 0.1], life: 0.5, size: 0.14 }); if (this.takeDamage(this.burnDps * dt, { dot: true, weapon: 'burn' })) return; }
    const ts = this.slowT > 0 ? this.slowMul : 1, edt = dt * ts;
    if (this.def.passive) { this.voiceT -= dt; if (this.voiceT < 0) { this.voiceT = rand(5, 12); this.game.audio.play('cough', { pos: this.pos, range: 18 }); } this.actor.update(dt); return; }
    if (this.stunT > 0) {
      this.stunT -= dt; this.vel.multiplyScalar(Math.exp(-8 * dt));
      if (this.parryStun) { this.starT = (this.starT || 0) - dt; if (this.starT <= 0) { this.starT = 0.07; const h = this.head(), a = this.game.gfx.time * 7, r = 0.32 * this.actor.scale; for (const q of [0, Math.PI]) this.game.fx.burst({ x: h.x + Math.cos(a + q) * r, y: h.y + 0.32 * this.actor.scale, z: h.z + Math.sin(a + q) * r }, 1, { speed: 0.05, g: 0, color: [3, 2.4, 0.5], life: 0.35, size: 0.09 }); } if (this.stunT <= 0) this.parryStun = false; } this.actor.pose = 'stunned'; this.applyMove(dt);
    } else if (!this.alert) { this.perceive(edt); if (!this.alert) this.unaware(edt); } else this.think(edt);
    this.voiceT -= dt; if (this.voiceT < 0) { this.voiceT = rand(4, 11); this.game.audio.play('grunt', { pos: this.pos, range: 26, vol: 0.7 }); }
    if (this.lod) { const a = this.actor; a.flashT -= edt; a.phase += edt * (3 + a.speed * 1.9) * (a.speed > 0.05 ? 1 : 0); } else this.actor.update(edt);
    this.sync();
  }
  unaware(dt) {
    const s = this.def.speed;
    this.actor.pose = this.opts.wander && !this.isPig ? 'zombie' : 'idle';
    if (this.opts.stationary) { this.vel.set(0, 0, 0); this.actor.speed = 0; this.lookT += dt; if (this.opts.sweep) this.yaw = this.opts.yaw + Math.sin(this.lookT * 0.45) * this.opts.sweep; if (this.awareness > 0.4 && this.seesPlayer) { const p = this.game.player.pos; this.turn(Math.atan2(p.x - this.pos.x, p.z - this.pos.z), dt, 2.5); } return; }
    if (this.investigate) {
      const q = this.investigate;
      if (dist2D(this.pos, q) > 1.4 && !this.follow(q.x, q.z, s * 0.6, dt)) { /* en route */ } else { q.t -= dt; this.vel.set(0, 0, 0); this.yaw += Math.sin(q.t * 2) * dt * 1.2; if (q.t <= 0) { this.investigate = null; this.pathT = 0; } }
    } else if (this.opts.wander) this.wander(dt, s);
    else if (this.opts.patrol?.length) {
      const q = this.opts.patrol[this.patrolI % this.opts.patrol.length];
      if (dist2D(this.pos, q) < 1) { this.vel.set(0, 0, 0); this.lookT += dt; if (this.lookT > (q.wait ?? 1.8)) { this.lookT = 0; this.patrolI++; this.pathT = 0; } } else this.follow(q.x, q.z, s * 0.42, dt);
    } else { this.vel.set(0, 0, 0); this.lookT += dt; this.yaw += Math.sin(this.lookT * 0.5) * dt * 0.5; }
    this.applyMove(dt);
  }
  /** Aimless shuffling between nearby open spots. Walks straight and slides along walls, so a big crowd needs no pathfinding. */
  wander(dt, s) {
    this.wanderT = (this.wanderT || 0) - dt; const q = this.goal;
    if (this.wanderT <= 0) { this.wanderT = rand(3, 9); this.goal = null; if (Math.random() < 0.75) { const a = rand(6.28), r = rand(4, 14), x = this.pos.x + Math.cos(a) * r, z = this.pos.z + Math.sin(a) * r; if (this.world().isFree(x, z)) this.goal = { x, z }; } }
    if (q && dist2D(this.pos, q) > 0.8) { const dx = q.x - this.pos.x, dz = q.z - this.pos.z; this.turn(Math.atan2(dx, dz), dt, 2); this.step(dx, dz, s * 0.35, dt); } else this.vel.multiplyScalar(Math.exp(-6 * dt));
  }
  /** Ranged pigs will shoot at an ally if one is closer than the player. */
  pickTarget() {
    const g = this.game; let best = g.player, d = dist2D(this.pos, g.player.pos);
    const near = this.def.attack === 'melee' ? 0.6 : 0.8; // melee enemies need more of a reason to turn away from the player
    for (const a of g.allies) { if (a.down > 0) continue; const q = dist2D(this.pos, a.pos); if (q < d * near) { best = a; d = q; } }
    return best;
  }
  think(dt) {
    const g = this.game, p = this.target = this.pickTarget(), dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz), a = this.def.attack;
    this.cool -= dt; this.chargeCool -= dt; this.t += dt; this.slamCool = (this.slamCool ?? 2) - dt; this.sideT -= dt;
    if (g.player.dead && p === g.player) { this.actor.pose = 'idle'; this.vel.set(0, 0, 0); this.actor.speed = 0; return; }
    this.losT = (this.losT || 0) - dt;
    if (this.losT <= 0) { this.losT = 0.15 + rand(0.1); this.los = g.world.sees(this.head(this.eye), p.eye()); }
    if (this.state === 'windup') { this.windup(dt, d, yaw, p); this.applyMove(dt); return; }
    if (this.state === 'recover') { this.vel.multiplyScalar(Math.exp(-6 * dt)); this.actor.pose = a === 'melee' ? 'strike' : 'aim'; if (this.t > 0.35) this.state = 'chase'; this.applyMove(dt); return; }
    if (this.state === 'charge') { this.charge(dt, d, p); return; }

    const isMelee = a === 'melee' || (a === 'sniper' && d < 2.2), range = isMelee ? (a === 'sniper' ? 2 : this.def.range) : this.def.range;
    this.actor.pose = a === 'melee' ? (this.isPig ? 'walk' : 'zombie') : 'aim';
    if (this.def.charge && this.chargeCool <= 0 && this.los && d > this.def.charge.min && d < this.def.charge.max) { this.state = 'windup'; this.kind = 'charge'; this.t = 0; g.audio.play('roar', { pos: this.pos, vol: 0.5 }); return; }
    if (this.def.slam && this.slamCool <= 0 && d < this.def.slam.range) { this.state = 'windup'; this.kind = 'slam'; this.t = 0; g.audio.play('roar', { pos: this.pos, vol: 0.6 }); g.fx.ring(this.pos, this.def.slam.radius, this.def.slam.windup, 0xff6a20, 'fill'); return; }
    if (d < range && this.los && this.cool <= 0 && Math.abs(p.pos.y - this.pos.y) < (isMelee ? 1.8 : 99)) {
      if (isMelee) { this.state = 'windup'; this.kind = 'melee'; this.t = 0; g.audio.play('swing', { pos: this.pos }); return; }
      if (a === 'grenade') { this.state = 'windup'; this.kind = a; this.t = 0; return; }
      if (g.shooters < (g.stage.def.shooters || 3)) { g.shooters++; this.token = true; this.state = 'windup'; this.kind = a; this.t = 0; this.aimAt = p.eye().clone(); return; }
    }
    // Positioning
    const sp = this.def.speed * (this.opts.speedMul || 1);
    if (this.opts.stationary) { this.vel.set(0, 0, 0); this.actor.speed = 0; this.turn(yaw, dt); return; }
    if (!isMelee && this.los && d < this.def.keep * 1.4) {
      if (this.sideT <= 0) { this.sideT = rand(1, 2.6); this.side *= -1; }
      const back = d < this.def.keep * 0.6 ? -1 : 0;
      this.turn(yaw, dt); this.step(Math.cos(yaw) * this.side + Math.sin(yaw) * back, -Math.sin(yaw) * this.side + Math.cos(yaw) * back, sp * 0.55, dt);
    } else if (isMelee && d < range * 0.75) { this.turn(yaw, dt); this.vel.multiplyScalar(Math.exp(-10 * dt)); }
    else if (this.los && d < 7) { this.turn(yaw, dt); this.step(dx, dz, sp, dt); }
    else if (p !== g.player) this.follow(p.pos.x, p.pos.z, sp, dt);
    else { const n = g.world.flowNext(this.pos.x, this.pos.z); if (n) { const ny = Math.atan2(n.x - this.pos.x, n.z - this.pos.z); this.turn(ny, dt); this.step(n.x - this.pos.x, n.z - this.pos.z, sp, dt); } else this.follow(p.pos.x, p.pos.z, sp, dt); }
    this.applyMove(dt);
  }
  windup(dt, d, yaw, p) {
    const g = this.game, D = this.def, k = this.kind;
    this.vel.multiplyScalar(Math.exp(-9 * dt));
    if (k === 'melee' || k === 'charge') {
      this.actor.pose = 'windup'; const w = k === 'charge' ? D.charge.windup || 0.8 : D.windup;
      if (this.t < w * 0.75) this.turn(yaw, dt);
      if (this.t >= w) {
        if (k === 'charge') { this.state = 'charge'; this.t = 0; this.hitDone = false; return; }
        g.audio.play('swing', { pos: this.pos });
        if (d < (D.attack === 'sniper' ? 2.4 : D.range) + 0.55 && Math.abs(angleDiff(this.yaw, yaw)) < 1.1 && Math.abs(p.pos.y - this.pos.y) < 1.8) this.strike(p, D.meleeDamage || D.damage);
        this.state = 'recover'; this.t = 0; this.cool = D.cooldown;
      }
      return;
    }
    if (k === 'slam') {
      this.actor.pose = 'slamup'; if (this.t < D.slam.windup) return;
      g.audio.play('slam', { pos: this.pos }); g.fx.puff(this.pos, 16, [0.35, 0.32, 0.28], 2, 0.5); g.fx.ring(this.pos, D.slam.radius, 0.35, 0xffaa66, 'wave');
      for (const q of [g.player, ...g.allies]) if (dist2D(q.pos, this.pos) < D.slam.radius && q.pos.y - this.pos.y < 1) this.strike(q, D.slam.damage, 7);
      this.state = 'recover'; this.t = 0; this.slamCool = D.slam.cooldown; this.cool = D.cooldown; return;
    }
    if (k === 'grenade') {
      this.actor.pose = 'windup'; this.turn(yaw, dt, 5); if (this.t < D.windup) return;
      const to = p.pos.clone(); to.x += (p.vel?.x || 0) * 0.45 + rand(-0.8, 0.8); to.z += (p.vel?.z || 0) * 0.45 + rand(-0.8, 0.8); g.lob(this, this.head().clone(), to.setY(g.world.ground(to.x, to.z)), D.flight, D.radiusHit, D.damage * this.dmgScale()); g.audio.play('thump', { pos: this.pos, range: 60 }); this.finishShot(); return;
    }
    this.actor.pose = 'aim'; this.turn(yaw, dt, D.burst ? 2.2 : 5);
    const eye = this.head(this.eye).clone(); eye.y -= 0.25;
    if (k === 'sniper') {
      // The laser tracks, then freezes for the last 0.35s so the shot can be dodged.
      if (this.t < D.windup - 0.35) this.aimAt.lerp(p.eye(), 1 - Math.exp(-6 * dt));
      const dir = this.aimAt.clone().sub(eye).normalize(), hit = g.world.raycast(eye, dir, 90);
      g.fx.tracer(eye, eye.clone().addScaledVector(dir, hit ? hit.t : 90), this.t > D.windup - 0.35 ? 0xffffff : 0xff1010, 0.012, 0.03);
      if (this.t >= D.windup) { g.projectiles.enemyShot(this, eye, dir, 130, D.damage * this.dmgScale()); g.audio.play('sniper', { pos: this.pos, range: 120 }); this.finishShot(); }
    } else {
      if (this.t > D.windup * 0.4 && !this.glint) { this.glint = true; g.fx.flash(eye, 0xff5533, 5, 5); }
      if (this.t >= D.windup + (this.shots || 0) * (D.burstGap || 0)) {
        const aim = p.eye().clone(); aim.y -= 0.25; const lead = d / D.bulletSpeed; aim.x += (p.vel?.x || 0) * lead * 0.5 + rand(-0.03, 0.03) * d; aim.z += (p.vel?.z || 0) * lead * 0.5 + rand(-0.03, 0.03) * d; aim.y += rand(-0.02, 0.02) * d;
        const muzzle = eye.addScaledVector(new Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)), 0.6);
        g.projectiles.enemyShot(this, muzzle, aim.sub(muzzle).normalize(), D.bulletSpeed, D.damage * this.dmgScale()); g.fx.flash(muzzle, 0xffaa55, 24, 9); g.audio.play('pigshot', { pos: this.pos, range: 80 }); this.shots = (this.shots || 0) + 1; if (this.shots >= (D.burst || 1)) this.finishShot();
      }
    }
  }
  finishShot() { this.releaseToken(); this.shots = 0; this.glint = false; this.state = 'recover'; this.t = 0; this.cool = this.def.cooldown * rand(0.85, 1.3); }
  charge(dt, d, p) {
    this.actor.pose = 'walk'; const c = this.def.charge, dir = new Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    this.vel.copy(dir).multiplyScalar(c.speed); const bx = this.pos.x, bz = this.pos.z; this.applyMove(dt);
    if (!this.hitDone && d < this.radius + 1.3) { this.hitDone = true; this.strike(p, this.def.damage, 7); }
    const stuck = Math.hypot(this.pos.x - bx, this.pos.z - bz) < c.speed * dt * 0.25;
    if (this.t > 1.5 || this.hitDone || (stuck && this.t > 0.1)) { if (stuck && !this.hitDone) this.stunT = 1.3; this.state = 'recover'; this.t = 0; this.chargeCool = c.cooldown; this.cool = this.def.cooldown; }
  }
  strike(p, dmg, knock = 2.5) {
    const r = p.takeDamage(dmg * this.dmgScale(), { from: this.pos, attacker: this, melee: true });
    if (r === 'parried') { this.onParried(); this.takeDamage(this.maxHp * (this.boss ? 0.01 : 0.15), { weapon: 'parry' }); } else if (r === true && p.push) p.push(p.pos.x - this.pos.x, p.pos.z - this.pos.z, knock);
  }
  bacon() { const [a, b] = this.def.bacon; return randInt(a, b); }
  dispose() { this.releaseToken(); this.actor.dispose(); }
}
