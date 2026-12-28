import * as THREE from 'three';
import { rand } from '../engine/utils.js';
import { LIMITS } from '../engine/gpu.js';

const G = { bacon: new THREE.BoxGeometry(0.34, 0.035, 0.1, 6, 1, 1), ammo: new THREE.BoxGeometry(0.24, 0.16, 0.16) };
{ const p = G.bacon.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + Math.sin(p.getX(i) * 26) * 0.025); G.bacon.computeVertexNormals(); }
const M = { bacon: new THREE.MeshStandardMaterial({ color: '#d8604c', roughness: 0.35, emissive: '#7a1c10', emissiveIntensity: 0.8 }), ammo: new THREE.MeshStandardMaterial({ color: '#5a6a3a', roughness: 0.6, emissive: '#3a4a10', emissiveIntensity: 0.8 }) };

/** Dropped loot. Drifts to the player when close. */
export class Pickups {
  constructor(game) { this.game = game; this.list = []; }
  drop(kind, pos, amount) { if (this.list.length >= LIMITS.pickups) this.evict(); const m = new THREE.Mesh(G[kind], M[kind]); m.position.set(pos.x + rand(-0.5, 0.5), 0.9 + (pos.y || 0), pos.z + rand(-0.5, 0.5)); m.castShadow = true; this.game.gfx.scene.add(m); this.list.push({ kind, m, amount, t: 0, base: pos.y || 0, vy: 2.5 }); }
  update(dt) {
    const g = this.game, P = g.player;
    for (const p of [...this.list]) {
      p.t += dt; const o = p.m.position, dx = P.pos.x - o.x, dz = P.pos.z - o.z, d = Math.hypot(dx, dz);
      p.vy -= 9 * dt; o.y = Math.max(g.world.ground(o.x, o.z) + 0.35 + Math.sin(p.t * 3) * 0.06, o.y + p.vy * dt); p.m.rotation.y += dt * 2;
      if (d < 4 && p.t > 0.4 && !P.dead) { const s = (10 - d * 1.5) * dt; o.x += dx / d * Math.min(d, s); o.z += dz / d * Math.min(d, s); }
      if (d < 0.9 && p.t > 0.4 && !P.dead) { this.collect(p); this.remove(p); } else if (p.t > 90) this.remove(p);
    }
  }
  collect(p) { const g = this.game; g.audio.play(p.kind); if (p.kind === 'bacon') g.profile.addBacon(p.amount); else { g.weapons.refill(p.amount); g.hud.toast('Ammo +' + Math.round(p.amount * 100) + '%'); } }
  /** Bank anything left on the ground (stage exits), so bacon is never lost. */
  clear(bank = true) { for (const p of [...this.list]) { if (bank && p.kind === 'bacon') this.game.profile.addBacon(p.amount); this.remove(p); } }
  /** Make room by dropping the oldest item. Bacon is banked, so nothing earned is lost. */
  evict() { const p = this.list[0]; if (p.kind === 'bacon') this.game.profile.addBacon(p.amount); this.remove(p); }
  remove(p) { p.m.removeFromParent(); this.list = this.list.filter((q) => q !== p); }
}
