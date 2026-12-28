import WAVES from '../enemies/waves.json';
import { dist2D, pick } from '../engine/utils.js';

export const OVERCAST = { top: '#4a5260', bottom: '#8b8f92', glow: '#a8937c', clouds: 1, fog: '#6d7277', fogDensity: 0.016, sun: { color: '#ffe2c0', intensity: 2.6, dir: [0.5, 0.75, 0.35] }, hemi: ['#b4bfce', '#57504a', 1.0], env: 0.75, exposure: 1.35, sat: 0.82 };

const SPAWNS = [[-31, -31], [31, -31], [-31, 31], [31, 31], [0, -33], [0, 33], [-33, 0], [33, 0]];

function build(s) {
  const L = s.level;
  L.ground('asphalt', 0, 0, 90, 90);
  L.skyline(0, -44, 100, 'x', 14); L.skyline(0, 44, 100, 'x', 14); L.skyline(-44, 0, 74, 'z', 14); L.skyline(44, 0, 74, 'z', 14);
  L.box('concrete', 0, 0, 0, 9, 0.35, 9); L.box('concrete', 0, 0.35, 0, 7, 0.35, 7); L.cyl('concrete', 0, 0.7, 0, 0.9, 1.2, 2.4); L.cyl('rust', 0.1, 3.1, 0, 0.35, 0.5, 1.4, { rot: [0.2, 0, 0.15] });
  L.car(-12, 9, 'x', '#4a5a63'); L.car(14, -11, 'z', '#6b2f2a', true); L.car(18, 16, 'x', '#7a7466'); L.car(-19, -15, 'z', '#39424a', true);
  L.sandbags(8, 9, 5); L.sandbags(-9, -8, 5); L.sandbags(-10, 2, 4, 'z'); L.sandbags(11, 1, 4, 'z');
  for (const [x, z] of [[5, -18], [6.2, -18], [5.6, -16.8], [-20, 6], [-20, 7.2], [22, 3], [-6, 21], [-4.8, 21]]) L.crate(x, z, 1.15); L.crate(5.5, -17.9, 0.9, 1.15);
  L.barrel(-14, -4, true); L.barrel(16, 7, true); L.barrel(3, 24, true); L.barrel(-24, 22); L.light(-14, 2.4, -4, '#ff8a3a', 26, 14, { flicker: 0.4 }); L.light(16, 2.4, 7, '#ff8a3a', 26, 14, { flicker: 0.4 });
  for (const [x, z, on] of [[-26, -10, true], [26, 12, true], [-8, 28, false], [10, -28, false]]) L.lamp(x, z, on, x > 0 ? -1 : 1);
  for (const [x, z] of [[-28, 26], [27, -26], [-27, -24], [25, 27]]) L.rubble(x, z, 14, 2.4); L.speaker(-6, 5.5, -27);
  L.box('metal', 0, 0, 27, 3, 2.3, 1); L.sign('SUPPLIES', 0, 1.8, 26.47, 2.6, 0.5, Math.PI, '#e8b64c', '#15110c'); L.screen(0, 0.9, 26.48, 1.6, 0.7, Math.PI, '#e8b64c', 1.1);
}
export const survival = {
  id: 'survival', title: 'Survival', survival: true, noSave: true, bounds: { x0: -40, z0: -40, x1: 40, z1: 40 }, seed: 11, env: OVERCAST, ambience: { wind: 0.7, drone: 0.5 }, paTier: 1, start: [0, 12, 0], build,
  async run(s) {
    const g = s.game;
    for (const [n, label, x] of [['joker', 'Weapons and ammo', -0.9], ['trevor', 'Potions', 0], ['armor', 'Armor', 0.9]]) s.interact({ x, z: 26.4, y: 1.3, r: 2.6, label, use: () => g.openUi(n) });
    g.hud.title('SURVIVAL', 'Hold the square. Bacon and XP carry over to the story.');
    s.objective('Get ready'); await s.wait(4);
    for (let n = 1; ; n++) {
      s.waveN = n; const base = WAVES.waves[Math.min(n, WAVES.waves.length) - 1], mul = WAVES.growth ** Math.max(0, n - WAVES.waves.length), q = [];
      for (const t in base) for (let i = 0; i < Math.round(base[t] * mul); i++) q.push(t); q.sort(() => Math.random() - 0.5);
      g.hud.wave('WAVE ' + n); g.hud.title('WAVE ' + n, '', 1.6); g.audio.play('siren');
      let t = 0; const total = q.length;
      await s.until(() => {
        const alive = s.hostiles().length; s.objective(`${alive + q.length} of ${total} remaining`); s.stragglers(q.length ? [] : s.hostiles());
        if (q.length && s.time > t && s.canSpawn(WAVES.maxAlive)) { t = s.time + WAVES.spawnGap; const far = SPAWNS.filter((p) => dist2D({ x: p[0], z: p[1] }, g.player.pos) > 18); const [x, z] = pick(far); s.spawn(q.pop(), x + Math.random() * 3 - 1.5, z + Math.random() * 3 - 1.5); }
        return !q.length && !alive;
      });
      g.profile.bestWave = Math.max(g.profile.bestWave, n); g.profile.save(); g.audio.play('level');
      const m = s.marker(0, 26.5, 'Supplies'), end = s.time + WAVES.rest; g.weapons.refill(0.15);
      await s.until(() => { s.objective(`Next wave in ${Math.ceil(end - s.time)}s. Supplies are open.`); return s.time >= end; }); s.unmark(m);
    }
  },
};
export const menu = {
  id: 'menu', noSave: true, bounds: { x0: -40, z0: -40, x1: 40, z1: 40 }, seed: 11, rain: true, build, ambience: { rain: 0.5, drone: 0.6 },
  env: { ...OVERCAST, top: '#141a24', bottom: '#4a3a38', glow: '#a04a30', fog: '#2a2628', fogDensity: 0.022, sun: { color: '#8fa4c8', intensity: 2.2, dir: [-0.5, 0.6, -0.4] }, hemi: ['#4d5a70', '#241c18', 0.7], exposure: 1.7 },
  backdrop(s, cam) { if (!s.crew) { s.crew = [['late', 6, 3, -2.2], ['guard', 3, 4.5, -2.6], ['brute', 9.5, -1, -2.0], ['mid', 5, -1.5, -2.3]].map(([t, x, z, y]) => { const e = s.actor(s.game.menuModels[t], x, z, y, t === 'mid' || t === 'late' ? 'zombie' : t === 'guard' ? 'aim' : 'menace'); return e; }); } const t = s.time * 0.05; cam.position.set(-3 + Math.sin(t) * 1.5, 1.5, 12 + Math.cos(t)); cam.lookAt(4, 1.5, 0); if (cam.fov !== 50) { cam.fov = 50; cam.updateProjectionMatrix(); } },
};
