import { rand, pick } from '../engine/utils.js';

/**
 * The battle around the player's battle: guns flashing behind the skyline, tracers going up, and shells that land close by.
 * Shells are marked with a ring for almost two seconds, and never fall on anybody who is under a roof. active() says whether a fight is on.
 */
export function war(s, active) {
  const g = s.game, B = s.world.bounds; let far = 2, near = 9, aa = 1, burst = null;
  return s.onTick((dt) => {
    if (g.cinematic || g.player.dead) return; const P = g.player.pos;
    if ((far -= dt) <= 0) { far = rand(2.2, 5.5); const side = pick([[B.x0 - 14, rand(P.z - 60, P.z + 60)], [B.x1 + 14, rand(P.z - 60, P.z + 60)], [rand(B.x0, B.x1), B.z0 - 18]]), q = { x: side[0], y: rand(8, 20), z: side[1] }; g.fx.flash(q, 0xff9040, 900, 70); g.fx.burst(q, 14, { speed: 9, color: [3, 1.3, 0.3], life: 0.8, size: 0.5 }); g.audio.play('explosion', { pos: q, range: 220, vol: 0.45 }); }
    if ((aa -= dt) <= 0) { aa = rand(4, 9); const x = pick([B.x0 - 20, B.x1 + 20]), z = P.z + rand(-50, 50); burst = { x, z, n: 12, t: 0, dx: rand(-0.5, 0.5), dz: rand(-0.4, 0.4) }; }
    if (burst && (burst.t -= dt) <= 0) { const b = burst; b.t = 0.07; b.dx += rand(-0.03, 0.03); const y = 12 + (12 - b.n) * 4; g.fx.tracer(g.player.eye().clone().set(b.x + b.dx * y, y, b.z + b.dz * y), g.player.eye().clone().set(b.x + b.dx * (y + 7), y + 7, b.z + b.dz * (y + 7)), 0xff6030, 0.09, 0.3); if (--b.n <= 0) burst = null; }
    if (!active()) { near = Math.max(near, 6); return; }
    if ((near -= dt) <= 0) {
      near = rand(8, 13); const a = rand(6.28), r = rand(3, 13), x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r, y = s.world.ground(x, z), UP = { x: 0, y: 1, z: 0 };
      if (!s.world.isFree(x, z) || s.world.raycast({ x, y: y + 0.3, z }, UP, 30) || s.world.raycast({ x: P.x, y: P.y + 1, z: P.z }, UP, 30)) { near = 2; return; }
      g.audio.play('incoming', { pos: { x, y, z }, range: 80 }); const at = P.clone().set(x, y, z); g.lob(null, P.clone().set(x + 18, y + 46, z + 10), at, 1.9, 4, 170); s.wait(1.9).then(() => g.explode(at.clone().setY(y + 0.4), 4, 1200, { weapon: 'shell' })).catch(() => {});
    }
  });
}
