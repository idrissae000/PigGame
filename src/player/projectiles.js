import * as THREE from 'three';
import { randInt } from '../engine/utils.js';
import { LIMITS } from '../engine/gpu.js';

const mt = (c, r = 0.6) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
const MESH = {
  burger: () => { const g = new THREE.Group(), a = (geo, c, y) => { const q = new THREE.Mesh(geo, mt(c)); q.position.y = y; g.add(q); }; a(new THREE.SphereGeometry(0.17, 14, 8, 0, 7, 0, 1.6), '#c98a3c', 0.04); a(new THREE.CylinderGeometry(0.18, 0.18, 0.03, 14), '#4f8a30', 0.03); a(new THREE.CylinderGeometry(0.175, 0.175, 0.06, 14), '#4a2412', -0.02); a(new THREE.CylinderGeometry(0.17, 0.15, 0.06, 14), '#c98a3c', -0.08); return g; },
  chip: () => { const q = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 6), mt('#e0a93c')); q.scale.set(1, 0.2, 0.8); return q; },
  hammer: () => { const g = new THREE.Group(); const h = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.4, 0.22), mt('#6f7a86', 0.25)); h.position.y = 0.3; const s = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.7), mt('#5a3a22')); g.add(h, s); return g; },
  bullet: () => { const q = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.4, 0.5) })); q.scale.z = 7; return q; },
  can: () => new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.14, 10), mt('#9a9f9a', 0.3)),
  cleaver: () => { const g = new THREE.Group(), b = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.4, 0.75), mt('#9aa0a4', 0.25)); const s = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.4), mt('#4a3222')); s.rotation.x = Math.PI / 2; s.position.z = 0.55; g.add(b, s); return g; },
  rock: () => { const q = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 0), mt('#6a6560', 0.95)); q.scale.set(1.2, 0.8, 1); return q; },
  shell: () => { const q = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.7, 4, 8).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2, 0.6) })); return q; },
  hook: () => { const g = new THREE.Group(), m = mt('#8a8f92', 0.3), a = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.045, 6, 14, 4), m), b = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.4, 6), m); a.rotation.y = Math.PI / 2; b.rotation.x = Math.PI / 2; b.position.set(0, 0.2, -0.25); g.add(a, b); return g; },
  food: (i) => { const q = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), mt(['#b5502a', '#c9a23c', '#6a8a30'][i])); q.scale.y = 0.75; return q; },
};
/* One template per kind, cloned per shot. Clones share geometry and materials, so shooting uploads nothing and never
   makes three.js throw away and recompile a shader. Templates live as long as the page; do not dispose them. */
const templates = {};
function make(kind) { const i = kind === 'food' ? randInt(0, 2) : 0; return (templates[kind + i] ||= MESH[kind](i)).clone(); }

export class Projectiles {
  constructor(game) { this.game = game; this.list = []; }
  /** o: { mesh, pos, vel, gravity, owner:'player'|'enemy', dmg, onHit(point, enemy, hit), radius, life, spin, attacker } */
  spawn(o) {
    while (this.list.length >= LIMITS.projectiles) this.remove(this.list[0]);
    const mesh = make(o.mesh); mesh.position.copy(o.pos); mesh.lookAt(o.pos.clone().add(o.vel)); this.game.gfx.scene.add(mesh);
    const p = { gravity: 0, life: 5, pad: 0.05, ...o, pos: o.pos.clone(), vel: o.vel.clone(), node: mesh }; this.list.push(p); return p;
  }
  enemyShot(attacker, pos, dir, speed, dmg, o = {}) { return this.spawn({ mesh: 'bullet', pos, vel: dir.clone().multiplyScalar(speed), owner: 'enemy', dmg, attacker, life: 3, ...o }); }
  update(dt) {
    const g = this.game;
    for (const p of [...this.list]) {
      p.life -= dt; p.vel.y -= p.gravity * dt;
      const sp = p.vel.length(), d = p.vel.clone().divideScalar(sp || 1); let len = sp * dt, gone = p.life <= 0;
      const w = g.world.raycast(p.pos, d, len); if (w) len = w.t;
      if (p.owner === 'player') {
        let best = null; for (const e of g.enemies) { const h = e.rayHit(p.pos, d, best ? best.h.t : len, p.pad); if (h) best = { e, h }; }
        if (best) { p.pos.addScaledVector(d, best.h.t); p.onHit(p.pos, best.e, best.h, d); gone = true; }
      } else {
        for (const T of [g.player, ...g.allies]) { const h = segBody(p.pos, d, len, T, p.pad); if (h !== null) { const r = T.takeDamage(p.dmg, { from: p.attacker?.pos || p.pos, attacker: p.attacker, ranged: true, blockTo: p.blockTo }); if (r !== 'miss') { p.burst?.(p.pos, T, r); if (r === 'parried' && p.attacker) { const back = p.attacker.head().sub(p.pos).normalize(); g.fx.tracer(p.pos, p.attacker.head(), 0xffffff, 0.02, 0.12); if (g.world.sees(p.pos, p.pos.clone().addScaledVector(back, 2))) { p.attacker.onParried(true); p.attacker.takeDamage(p.attacker.boss ? 200 : 500, { weapon: 'parry' }); } } gone = true; } break; } }
      }
      if (!gone && w) { if (p.onHit) p.onHit(w.point, null, w, d); else g.fx.impact(w.point, w.normal); gone = true; }
      if (gone) { this.remove(p); continue; }
      p.pos.addScaledVector(p.vel, dt); p.node.position.copy(p.pos);
      if (p.spin) { p.node.rotation.x += p.spin * dt; p.node.rotation.z += p.spin * 0.4 * dt; }
    }
  }
  remove(p) { p.node.removeFromParent(); this.list = this.list.filter((q) => q !== p); }
  clear() { [...this.list].forEach((p) => this.remove(p)); }
}
/** Segment vs. a standing body's vertical cylinder. */
function segBody(o, d, len, T, pad) {
  const r = 0.38 + pad, h = T.height || 1.75, px = o.x - T.pos.x, pz = o.z - T.pos.z, a = d.x * d.x + d.z * d.z, b = px * d.x + pz * d.z, c = px * px + pz * pz - r * r, q = b * b - a * c;
  if (q < 0 || a < 1e-9) return null;
  const t = c < 0 ? 0 : (-b - Math.sqrt(q)) / a; if (t < 0 || t > len) return null;
  const y = o.y + d.y * t; return y > T.pos.y && y < T.pos.y + h ? t : null;
}
