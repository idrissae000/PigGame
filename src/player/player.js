import { Vector3 } from 'three';
import { clamp, damp } from '../engine/utils.js';

export const BASE = { hp: 200, speed: 5, sprint: 1.6, crouch: 0.5, ads: 0.6, regenDelay: 6, regen: 14, parryWindow: 0.26, parryCooldown: 0.55, blockMul: 0.4 };

/** Movement, look, health, armour, block/parry. */
export class Player {
  constructor(game) {
    this.game = game; this.pos = new Vector3(); this.vel = new Vector3(); this.kick = new Vector3();
    this._eye = new Vector3(); this.yaw = 0; this.pitch = 0; this.reset();
  }
  reset() {
    this.hp = this.maxHp = BASE.hp; this.over = 0; this.overT = 0; this.dead = false; this.safe = false; this.crouched = false; this.eyeH = 1.62; this.vy = 0; this.grounded = true;
    this.hurtT = 99; this.parryT = 0; this.parryCd = 0; this.blocking = false; this.bob = 0; this.trauma = 0; this.recoil = 0; this.stepD = 0; this.speedNow = 0; this.minHp = 0;
    this.vel.set(0, 0, 0); this.kick.set(0, 0, 0); this.buffs = {}; this.stunned = 0; this.mounted = false; this.roll = 0; this.moveMul = 1; this.lockMove = false;
  }
  get height() { return this.crouched ? 1.15 : this.mounted ? 2.5 : 1.78; }
  eye() { return this._eye.set(this.pos.x, this.pos.y + this.eyeH, this.pos.z); }
  dir(out = new Vector3()) { const c = Math.cos(this.pitch); return out.set(-Math.sin(this.yaw) * c, Math.sin(this.pitch), -Math.cos(this.yaw) * c); }
  spawn(x, z, yaw = 0, y = 0) { this.pos.set(x, y, z); this.yaw = yaw; this.pitch = 0; this.vel.set(0, 0, 0); this.vy = 0; }
  lookAt(x, y, z) { const dx = x - this.pos.x, dz = z - this.pos.z; this.yaw = Math.atan2(-dx, -dz); this.pitch = Math.atan2(y - this.pos.y - this.eyeH, Math.hypot(dx, dz)); }
  push(dx, dz, k) { const l = Math.hypot(dx, dz) || 1; this.kick.x += dx / l * k; this.kick.z += dz / l * k; }
  shake(t) { this.trauma = Math.min(1, this.trauma + t); }
  buff(kind, value, time) { this.buffs[kind] = { value, t: time, max: time }; }
  speedBuff() { return 1 + (this.buffs.speed?.value || 0); }
  damageBuff() { return 1 + (this.buffs.damage?.value || 0); }
  get armor() { return this.game.profile.armor; }

  /** Returns 'parried' | 'miss' | true. info: {from, attacker, unblockable, parryable, blockTo} */
  takeDamage(n, info = {}) {
    const g = this.game;
    if (this.dead || g.cinematic || this.god || this.safe) return 'miss';
    if (info.blockTo !== undefined && this.parryT > 0) this.blocking = true; // chips through a parry too
    else if (this.parryT > 0 && info.parryable !== false) {
      this.parryCd = 0; g.fx.flash(this.eye().addScaledVector(this.dir(), 0.8), 0x99ccff, 30, 8); g.audio.play('parry'); g.hud.parry(); this.shake(0.15); g.stats.parries = (g.stats.parries || 0) + 1;
      return 'parried';
    }
    if (this.blocking && !info.unblockable) { n = info.blockTo ?? n * BASE.blockMul; g.audio.play('block'); }
    else g.audio.play('hurt');
    if (info.from) g.hud.damageFrom(info.from);
    this.hurtT = 0; this.shake(clamp(n / 120, 0.12, 0.6));
    g.gfx.hurt = Math.min(1.4, g.gfx.hurt + n / 90);
    const soak = Math.min(this.over, n); this.over -= soak; n -= soak;
    const a = Math.min(g.profile.armor, n); g.profile.armor -= a; n -= a;
    this.hp = Math.max(this.minHp, this.hp - n);
    if (this.hp <= 0) { this.dead = true; this.hp = 0; g.onPlayerDeath(); }
    return true;
  }
  heal(n) { this.hp = Math.min(this.maxHp, this.hp + n); }

  update(dt) {
    const g = this.game, I = g.input, S = g.settings, play = g.controlsOn && !this.dead;
    // Look
    if (play && !g.hud.wheelOpen) {
      const zoom = g.gfx.camera.fov / S.fov, k = 0.0022 * S.sensitivity * zoom;
      this.yaw -= I.dx * k; this.pitch = clamp(this.pitch - I.dy * k * (S.invertY ? -1 : 1), -1.5, 1.5);
    }
    this.stunned = Math.max(0, this.stunned - dt);
    const can = play && this.stunned <= 0;
    // Block / parry
    this.parryT -= dt; this.parryCd -= dt;
    if (can && I.pressed('block') && this.parryCd <= 0) { this.parryT = BASE.parryWindow; this.parryCd = BASE.parryCooldown; g.weapons.interrupt(); g.audio.play('swing', { vol: 0.6 }); }
    this.blocking = can && I.isDown('block');
    // Move
    let fx = 0, fz = 0;
    if (can && !this.lockMove) { fz = (I.isDown('forward') ? 1 : 0) - (I.isDown('back') ? 1 : 0); fx = (I.isDown('right') ? 1 : 0) - (I.isDown('left') ? 1 : 0); if (I.pressed('crouch') && !this.mounted) this.toggleCrouch(); }
    const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l;
    this.sprinting = can && I.isDown('sprint') && fz > 0 && !this.blocking && !g.weapons.adsHeld;
    if (this.sprinting && this.crouched) this.toggleCrouch();
    let sp = BASE.speed * this.speedBuff() * this.moveMul;
    if (this.mounted) sp *= 2.1; else if (this.crouched) sp *= BASE.crouch; else if (this.sprinting) sp *= BASE.sprint;
    if (g.weapons.adsHeld && !this.mounted) sp *= BASE.ads; if (this.blocking) sp *= 0.55;
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), tx = (-s * fz + c * fx) * sp, tz = (-c * fz - s * fx) * sp, a = this.grounded ? 13 : 4;
    this.vel.x = damp(this.vel.x, tx, a, dt); this.vel.z = damp(this.vel.z, tz, a, dt);
    this.kick.multiplyScalar(Math.exp(-6 * dt));
    if (can && !this.lockMove && I.pressed('jump') && this.grounded) { if (this.crouched) this.toggleCrouch(); else { this.vy = 5.6; this.grounded = false; } }
    this.vy -= 16 * dt;
    const bx = this.pos.x, bz = this.pos.z, y0 = this.pos.y;
    const r = g.world.move(this.pos, 0.34, this.height, (this.vel.x + this.kick.x) * dt, this.vy * dt, (this.vel.z + this.kick.z) * dt);
    if (r.grounded) { if (!this.grounded && this.vy < -7) { this.shake(0.1); g.audio.play('step', { vol: 2 }); } this.vy = 0; }
    if (r.hitHead) this.vy = Math.min(0, this.vy);
    this.grounded = r.grounded;
    if (this.pos.y > y0 && r.grounded) this.eyeH -= this.pos.y - y0; // smooth steps
    this.speedNow = Math.hypot(this.pos.x - bx, this.pos.z - bz) / Math.max(dt, 1e-4);
    // Footsteps double as noise for stealth
    if (this.grounded) { this.stepD += this.speedNow * dt; if (this.stepD > (this.sprinting ? 2.7 : 2.1)) { this.stepD = 0; g.audio.play('step', { vol: this.crouched ? 0.3 : 1 }); if (!this.crouched) g.noise(this.pos, this.sprinting ? 11 : 4.5, 'step'); } }
    // Vitals
    this.hurtT += dt; if (this.hurtT > BASE.regenDelay && !this.dead && this.hp < this.maxHp && !this.noRegen) this.heal(BASE.regen * dt);
    if (this.overT > 0) { this.overT -= dt; if (this.overT <= 0) this.over = 0; }
    for (const k in this.buffs) { this.buffs[k].t -= dt; if (this.buffs[k].t <= 0) delete this.buffs[k]; }
    if (this.hp < 50 && !this.dead) { this.beat = (this.beat || 0) - dt; if (this.beat <= 0) { this.beat = 0.9; g.audio.play('heart'); } }
    this.updateCamera(dt);
  }
  toggleCrouch() {
    if (this.crouched && [...this.game.world.near(this.pos.x - 0.34, this.pos.z - 0.34, this.pos.x + 0.34, this.pos.z + 0.34)].some((c) => this.pos.x + 0.33 > c.x0 && this.pos.x - 0.33 < c.x1 && this.pos.z + 0.33 > c.z0 && this.pos.z - 0.33 < c.z1 && c.y0 < this.pos.y + 1.78 && c.y1 > this.pos.y + 1.1)) return;
    this.crouched = !this.crouched;
  }
  updateCamera(dt) {
    const g = this.game, cam = g.gfx.camera;
    this.eyeH = damp(this.eyeH, this.dead ? 0.35 : this.mounted ? 2.45 : this.crouched ? 0.98 : 1.62, 12, dt);
    this.roll = damp(this.roll, this.dead ? 0.7 : 0, 5, dt);
    const moving = this.grounded ? Math.min(1, this.speedNow / 5) : 0; this.bob += dt * this.speedNow * 1.55;
    this.trauma = Math.max(0, this.trauma - dt * 1.6); this.recoil = damp(this.recoil, 0, 9, dt);
    const q = this.trauma ** 2, t = performance.now() * 0.04, amp = g.weapons.adsHeld ? 0.25 : 1;
    cam.position.copy(this.eye()); cam.position.y += Math.sin(this.bob * 2) * 0.028 * moving * amp * (this.mounted ? 4 : 1);
    cam.rotation.set(this.pitch + this.recoil + q * 0.06 * Math.sin(t * 1.3), this.yaw + q * 0.06 * Math.sin(t * 1.7 + 2), this.roll + q * 0.05 * Math.sin(t * 2.1 + 5) - (this.vel.x * Math.cos(this.yaw) - this.vel.z * Math.sin(this.yaw)) * 0.0022);
    const L = g.audio.listener ||= {}; L.x = cam.position.x; L.z = cam.position.z; L.yaw = this.yaw;
    g.gfx.hurt = damp(g.gfx.hurt, this.hp < 50 && !this.dead ? 0.45 : 0, 2.5, dt);
  }
}
