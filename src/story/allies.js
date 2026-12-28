import { Vector3 } from 'three';
import { Actor } from '../enemies/models.js';
import { CHARACTERS } from '../player/abilities.js';
import { angleDiff, clamp, damp, dist2D, rand } from '../engine/utils.js';

/** A saved friend. Follows, covers the player, goes down for a while when hurt but never dies. */
export class Ally {
  constructor(game, name, x, z, hold = null) { this.game = game; this.name = name; this.pos = new Vector3(x, 0, z); this.vel = new Vector3(); this.actor = new Actor({ ...(CHARACTERS[name]?.model || hold?.model), gun: 'rifle' }); this.yaw = 0; this.hp = 300; this.down = 0; this.cool = 1; this.path = []; this.pathT = 0; this.scan = 0; this.hold = hold; this.off = rand(-2.5, 2.5); this._e = new Vector3(); this.height = 1.75; game.stage.group.add(this.actor.root); }
  eye() { return this._e.set(this.pos.x, this.pos.y + 1.55, this.pos.z); }
  takeDamage(n) { if (this.down > 0) return 'miss'; this.hp -= n * 0.5; this.actor.flash(); if (this.hp <= 0) { this.down = 9; this.game.hud.toast(`${this.name} is down for a moment`, 'bad'); } return true; }
  update(dt) {
    const g = this.game, P = g.player, a = this.actor; this.cool -= dt; this.scan -= dt;
    if (this.down > 0) { this.down -= dt; a.pose = 'kneel'; a.speed = 0; if (this.down <= 0) this.hp = 300; a.update(dt); this.put(); return; }
    if (this.scan <= 0) { this.scan = 0.35; let best = 28; this.foe = null; for (const e of g.enemies) { if (!e.hostile || !e.alert) continue; const d = dist2D(e.pos, this.pos); if (d < best && g.world.sees(this.eye(), e.head())) { best = d; this.foe = e; } } }
    const anchor = this.hold || P.pos, d = dist2D(this.pos, anchor); let mv = 0, mx = 0, mz = 0;
    if (d > (this.hold ? 1 : 6)) { this.pathT -= dt; if (this.pathT <= 0) { this.pathT = 0.8; this.path = g.world.path(this.pos.x, this.pos.z, anchor.x + this.off, anchor.z + this.off * 0.6); } while (this.path.length && Math.hypot(this.path[0].x - this.pos.x, this.path[0].z - this.pos.z) < 0.6) this.path.shift(); const n = this.path[0]; if (n) { mx = n.x - this.pos.x; mz = n.z - this.pos.z; mv = d > 12 ? 7 : 4.6; } if (d > 45 && !this.hold) { const f = g.world.nearestFree(P.pos.x + this.off, P.pos.z + 3); this.pos.set(f.x, 0, f.z); } }
    const l = Math.hypot(mx, mz) || 1; this.vel.x = damp(this.vel.x, mx / l * mv, 8, dt); this.vel.z = damp(this.vel.z, mz / l * mv, 8, dt); g.world.move(this.pos, 0.35, 1.7, this.vel.x * dt, 0, this.vel.z * dt); this.pos.y = 0;
    const f = this.foe && !this.foe.dead ? this.foe : null, want = f ? Math.atan2(f.pos.x - this.pos.x, f.pos.z - this.pos.z) : mv ? Math.atan2(mx, mz) : this.yaw; this.yaw += clamp(angleDiff(this.yaw, want), -8 * dt, 8 * dt);
    a.pose = f ? 'aim' : 'idle'; a.speed = Math.hypot(this.vel.x, this.vel.z);
    if (f && this.cool <= 0 && Math.abs(angleDiff(this.yaw, want)) < 0.3) { this.cool = rand(0.35, 0.7); const o = this.eye().clone().add(new Vector3(Math.sin(this.yaw) * 0.7, -0.15, Math.cos(this.yaw) * 0.7)), t = f.head().clone().setY(f.pos.y + 1.1); g.fx.tracer(o, t); g.fx.flash(o, 0xffaa55, 10, 7); g.audio.play('pistol', { pos: this.pos, vol: 0.5 }); if (Math.random() < 0.7) f.takeDamage(110, { weapon: 'ally', dot: true }); }
    a.update(dt); this.put();
  }
  put() { this.actor.root.position.copy(this.pos); this.actor.root.rotation.y = this.yaw; }
  dispose() { this.actor.dispose(); }
}
