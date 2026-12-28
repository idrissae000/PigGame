import * as THREE from 'three';
import C from './characters.json';
import { rand, dist2D } from '../engine/utils.js';

export const CHARACTERS = C;

/** Character abilities, all cooldown-gated. Numbers live in characters.json. */
export class Abilities {
  constructor(game) { this.game = game; this.cd = 0; this.activeT = 0; }
  get def() { return C[this.game.character]; }
  reset() { this.end(); this.cd = 0; this.jobs = []; }
  use() {
    const g = this.game, d = this.def; if (this.cd > 0 || this.activeT > 0) { g.audio.play('deny'); return; }
    this.cd = d.cooldown; this.activeT = d.duration; g.audio.play('ability'); g.hud.toast(`${g.character}: “${d.line}”`, 'good'); this[d.ability](d);
  }
  jacket(d) { const g = this.game, P = g.player; P.invulnT = Math.max(P.invulnT, d.invincible); g.fx.ring(P.pos, 8, 0.8, 0x88ccff, 'wave'); g.fx.puff(P.eye().addScaledVector(P.dir(), 1), 12, [0.6, 0.75, 0.9], 1, 0.3); }
  /** Cold weapon stats while Nate's Jacket is on, otherwise null. */
  get cold() { return (this.activeT > 0 && this.def?.cold) || null; }
  chill(e) { const c = this.cold; if (!c) return; e.slow(c.slow, c.time); e.frost(c.time); if (Math.random() < 0.4) this.game.fx.puff(e.head(), 1, [0.6, 0.8, 1], 0.4, 0.3); }
  lucky(d) {
    const g = this.game, P = g.player; g.audio.play('coin'); g.profile.count('coinFlips');
    const heads = this.forceCoin ?? Math.random() < 0.5;
    this.jobs.push({ t: 0.7, fn: () => {
      if (!heads) { g.hud.title('TAILS', 'That one was on you.', 1.6); const n = P.hp * 0.25; P.hp = Math.max(1, P.hp - n); g.gfx.hurt = 1; g.audio.play('hurt'); P.shake(0.4); return; }
      g.hud.title('HEADS', 'Airstrike inbound.', 1.6);
      // Every hostile counts, infected included. This used to test isPig, so most coin flips hit nobody.
      const hit = g.enemies.filter((e) => e.hostile && !e.boss && dist2D(e.pos, P.pos) < d.radius).sort((a, b) => dist2D(a.pos, P.pos) - dist2D(b.pos, P.pos));
      if (!hit.length) { this.cd = 0; g.hud.toast('Nobody in range. The coin comes back'); return; }
      hit.forEach((e, i) => this.jobs.push({ t: 0.5 + i * 0.06, fn: () => { if (e.dead) return; const p = e.pos.clone(); g.fx.tracer(p.clone().add(new THREE.Vector3(6, 45, 4)), p, 0xffcc88, 0.09, 0.3); g.fx.explosion(p, 5); if (i % 3 === 0) g.audio.play('explosion', { pos: p, range: 110 }); P.shake(0.2); e.takeDamage(1e6, { weapon: 'airstrike' }); } }));
    } });
  }
  joker() { this.game.weapons.setOverride('lmg'); }
  predator() { this.game.weapons.setOverride('hose'); }
  burp(d) {
    const g = this.game, P = g.player; g.audio.play('burp'); P.shake(0.7);
    for (let i = 0; i < 3; i++) this.jobs.push({ t: i * 0.14, fn: () => g.fx.ring(P.pos, d.radius, 0.9, i % 2 ? 0xffdc2e : 0x4fc84a, 'wave') });
    g.fx.puff(P.eye().addScaledVector(P.dir(), 1), 14, [0.35, 0.45, 0.15], 2, 0.3);
    for (const e of g.enemies) if (e.hostile && dist2D(e.pos, P.pos) < d.radius) { e.setAlert(); e.stun(d.stun); }
  }
  ralph() { const g = this.game; g.audio.play('neigh'); g.player.crouched = false; g.player.mounted = true; g.weapons.setOverride('polo'); this.horse = horse(); g.gfx.scene.add(this.horse); this.hitCd = new Map(); }
  end() {
    const g = this.game; this.activeT = 0; if (g.weapons?.override) g.weapons.setOverride(null);
    if (g.player?.mounted) g.player.mounted = false; if (this.horse) { disposeTree(this.horse); this.horse = null; } if (g.gfx) g.gfx.cold = 0;
  }
  update(dt) {
    const g = this.game, P = g.player, d = this.def; if (!d) return;
    this.cd = Math.max(0, this.cd - dt);
    for (const j of [...this.jobs]) { j.t -= dt; if (j.t <= 0) { this.jobs.splice(this.jobs.indexOf(j), 1); j.fn(); } }
    if (g.controlsOn && !P.dead && g.input.pressed('ability') && !g.stage.def.noAbility) this.use();
    if (this.activeT <= 0) return;
    this.activeT -= dt;
    if (this.cold) g.gfx.cold = Math.min(0.7, g.gfx.cold + dt * 3);
    if (this.horse) {
      const h = this.horse, s = P.speedNow; h.position.copy(P.pos); h.rotation.y = P.yaw + Math.PI; const t = this.game.gfx.time * (4 + s * 0.8); h.userData.legs.forEach((l, i) => { l.rotation.x = Math.sin(t + (i % 2 ? Math.PI : 0) + (i > 1 ? 1 : 0)) * Math.min(0.8, s * 0.08); });
      if (s > 4) for (const e of g.enemies) if (e.hostile && !e.air && dist2D(e.pos, P.pos) < 1.7 + e.radius && !(this.hitCd.get(e) > g.gfx.time)) { this.hitCd.set(e, g.gfx.time + 0.8); e.takeDamage(d.trample, { weapon: 'ralph', stun: 1 }); g.hud.hitmarker(e.dead, false); g.audio.play('slam', { vol: 0.5 }); e.vel.set(-Math.sin(P.yaw) * 12 + rand(-3, 3), 0, -Math.cos(P.yaw) * 12 + rand(-3, 3)); g.fx.blood(e.head(), P.dir()); }
    }
    if (g.weapons.override === 'hose' && g.weapons.ammo.mag <= 0 && g.weapons.cool <= 0) this.activeT = 0;
    if (this.activeT <= 0) this.end();
  }
}
/** Remove an object that owns its geometry and materials outright. Not for actors or projectiles, which share theirs. */
export function disposeTree(o) { o.removeFromParent(); o.traverse((q) => { q.geometry?.dispose(); q.material?.dispose(); }); }
/** Ralph. Built from primitives, loved unconditionally. Faces +z. */
export function horse() {
  const g = new THREE.Group(), c = new THREE.MeshStandardMaterial({ color: '#5a3520', roughness: 0.7 }), k = new THREE.MeshStandardMaterial({ color: '#17100c', roughness: 0.9 });
  const add = (geo, m, x, y, z, rx = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.x = rx; q.castShadow = true; g.add(q); return q; };
  add(new THREE.CapsuleGeometry(0.36, 1.0, 6, 14), c, 0, 1.25, 0, Math.PI / 2); add(new THREE.CapsuleGeometry(0.18, 0.6, 6, 12), c, 0, 1.68, 0.86, 0.6); add(new THREE.CapsuleGeometry(0.13, 0.36, 6, 12), c, 0, 2.02, 1.22, 1.75); add(new THREE.BoxGeometry(0.06, 0.6, 0.16), k, 0, 1.88, 0.76, 0.6);
  for (const x of [-0.07, 0.07]) add(new THREE.ConeGeometry(0.04, 0.14, 6), c, x, 2.2, 1.04); add(new THREE.CapsuleGeometry(0.06, 0.6, 4, 8), k, 0, 1.1, -0.95, 0.25); add(new THREE.BoxGeometry(0.5, 0.08, 0.5), k, 0, 1.62, 0);
  g.userData.legs = [[-0.2, 0.55], [0.2, 0.55], [0.2, -0.5], [-0.2, -0.5]].map(([x, z]) => { const p = new THREE.Group(); p.position.set(x, 1.05, z); const l = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.06, 1.0, 8), c); l.position.y = -0.5; l.castShadow = true; const h = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, 0.1, 8), k); h.position.y = -1; p.add(l, h); g.add(p); return p; });
  return g;
}
