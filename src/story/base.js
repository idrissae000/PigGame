import CH from '../../chapters/chapter-02.json';
import CAST from './cast.json';
import { poster, readable } from './props.js';

const S = CH.scenes;
const NIGHT = { top: '#0a0f1a', bottom: '#262c38', glow: '#3a3240', clouds: 1, fog: '#14181f', fogDensity: 0.022, sun: { color: '#8fa6d0', intensity: 2, dir: [0.4, 0.8, 0.3] }, hemi: ['#7f8eac', '#3c3630', 1.1], env: 0.6, exposure: 1.9, sat: 0.8 };

/** Fahad's base: cell, hallway, "left, first right", then the guarded yard. */
export function buildBase(s) {
  const L = s.level;
  L.ground('concrete', -10, -13, 52, 40); L.ground('dirt', -11, -65, 54, 46);
  L.room('tile', 0, 0, 7, 7, 3.2, { n: [[0, 2.4, 2.5]] }); L.roof('concrete', 0, 0, 7.4, 7.4, 3.2);
  L.deco('metal', 0, 2.9, -0.4, 6.6, 0.08, 0.08); for (const x of [-2, -1, 1.4, 2.3]) { L.deco('metal', x, 2.4, -0.4, 0.03, 0.5, 0.03); L.deco('rust', x, 2.3, -0.4, 0.03, 0.12, 0.14); } L.cyl('metal', 1.4, 0, 1.2, 0.2, 0.2, 0.012, { collide: false }); L.desk(-2.6, -1.8, 1.4, 0.7, 'z');
  // Hallway A
  L.wall('concrete', -2, -14.75, 22.5, 3.2, 'z'); L.wall('concrete', 2, -14.75, 22.5, 3.2, 'z', [[0.75, 2.4, 2.4]]); L.roof('concrete', 0, -14.75, 4.4, 23, 3.2);
  // Guard room
  L.wall('concrete', 6, -18, 8, 3.2, 'x'); L.wall('concrete', 6, -10, 8, 3.2, 'x'); L.wall('concrete', 10, -14, 8.4, 3.2, 'z'); L.roof('concrete', 6, -14, 8.4, 8.4, 3.2);
  L.desk(8.6, -14, 2.4, 0.9, 'z'); L.chair(7.4, -14, Math.PI / 2); L.box('metal', 5, 0, -17.5, 2.8, 2, 0.5); L.crate(3, -11, 0.9); L.screen(9.7, 1.4, -14, 1.2, 0.7, -Math.PI / 2, '#e07a5a', 1);
  // Hallway B (T junction) and the first right, hallway C
  L.wall('concrete', -17, -26, 30, 3.2, 'x'); L.wall('concrete', 8, -26, 12, 3.2, 'x'); L.wall('concrete', -9, -30, 46, 3.2, 'x', [[-3, 4, 2.8]]); L.wall('concrete', -32, -28, 4.4, 3.2, 'z'); L.wall('concrete', 14, -28, 4.4, 3.2, 'z'); L.roof('concrete', -9, -28, 46.4, 4.4, 3.2);
  L.wall('concrete', -14, -37, 14, 3.2, 'z'); L.wall('concrete', -10, -37, 14, 3.2, 'z'); L.roof('concrete', -12, -37, 4.4, 14, 3.2); L.wall('concrete', -11, -44, 50, 5, 'x', [[-1, 4, 2.8]]);
  for (const [x, z, k] of [[1.4, -8.4, 1.1], [-1.4, -20.5, 1.1], [-6.5, -26.8, 1.1], [-20, -29.2, 1.2], [6.5, -29.1, 1.2], [-10.9, -38, 1], [12.8, -27, 1.2], [-30.5, -27.2, 1.3]]) L.crate(x, z, k);
  for (const z of [-8, -18]) L.deco('hazard', 0, 0.005, z, 3.6, 0.01, 0.18); L.sign('YARD', -12, 2.95, -29.75, 2, 0.4, 0, '#e8b64c', '#15110c'); L.sign('COLD STORE 3', 0, 2.8, -3.75, 2.2, 0.36, Math.PI, '#cfc7b5', '#15110c');
  for (const [x, z, c, k] of [[0, -9, '#ffb070', 9], [0, -22, '#ffb070', 8], [6, -14, '#ff9a60', 12], [-12, -28, '#ffb070', 10], [-26, -28, '#ff6040', 7], [8, -28, '#ffb070', 8], [-12, -40, '#a8c0ff', 9]]) { L.light(x, 2.6, z, c, k * 1.6, 9, { flicker: 0.07 }); L.deco(`glow:${c}:2.5`, x, 3.1, z, 0.9, 0.06, 0.16); }
  // Yard
  L.fence(-36, -64, 40, 'z', 4); L.fence(14, -64, 40, 'z', 4); L.fence(-25.5, -84, 21, 'x', 4); L.fence(2.5, -84, 23, 'x', 4); L.box('concrete', -15.4, 0, -84, 0.8, 5, 1); L.box('concrete', -8.6, 0, -84, 0.8, 5, 1); L.box('metal', -12, 4.4, -84, 7, 0.6, 0.6);
  for (const [x, z, ax, m] of [[-20, -52, 'z', 'rust'], [-4, -54, 'x', 'metal'], [6, -62, 'z', 'rust'], [-27, -64, 'x', 'metal'], [-13, -66, 'x', 'rust'], [-2, -72, 'z', 'metal'], [-22, -75, 'z', 'rust']]) L.box(m, x, 0, z, ax === 'x' ? 6 : 2.4, 2.6, ax === 'x' ? 2.4 : 6);
  L.car(-30, -53, 'z', '#2a3126'); L.car(8, -50, 'z', '#2a3126'); for (const [x, z] of [[-9, -60], [-17, -59], [-8, -77], [1, -80], [-30, -78]]) L.crate(x, z, 1.2); L.barrel(-24, -58, true); L.barrel(2, -66, true);
  L.watchtower(8, -78, 6); L.watchtower(-32, -48, 6); L.lamp(-15.5, -46, true, 1); L.lamp(-8, -82, true, -1); L.lamp(10, -56, true, -1); L.lamp(-33, -70, true, 1); L.speaker(-4, 6, -48);
  poster(s, 'p04', 1.78, -20, -Math.PI / 2, 1.7); poster(s, 'p05', -24, -26.22, Math.PI, 1.7);
}
const BOUNDS = { x0: -38, z0: -90, x1: 16, z1: 5 };

export const interrogation = {
  id: 'c2_interrogation', chapter: 2, title: 'Cold Store', bounds: BOUNDS, seed: 31, unarmed: true, noAbility: true, start: [0, 1.6, 0], loadout: ['knife'], env: NIGHT, ambience: { drone: 0.9 },
  build(s) { buildBase(s); s.slab = s.level.dynBox('rust', 0, 0, -3.72, 2.5, 2.55, 0.1); s.level.spot(0, 3.05, -0.4, 0, 0, 0.3, '#ffd9a8', 55, 0.95, 9); s.level.light(0, 1.6, 2.4, '#8aa4c8', 3, 5); s.level.deco('glow:#ffe2b8:3', 0, 3.1, -0.4, 0.5, 0.05, 0.5); },
  async run(s) {
    const g = s.game, A = { fahad: s.actor(CAST.fahad, 0, -1.2, 0, 'menace'), assistant: s.actor(CAST.assistant, 0, -5, 0), johnpork: s.actor(CAST.johnpork, 0, -5.5, 0) }; A.johnpork.root.visible = false;
    // A sliding cold-store door, so people come and go through it instead of appearing and vanishing.
    let open = 0, want = 0; const x0 = s.slab.mesh.position.x, slide = (v) => { want = v; g.audio.play('door'); }; s.onTick((dt) => { open += Math.max(-dt * 1.7, Math.min(dt * 1.7, want - open)); s.slab.mesh.position.x = x0 + open * 2.5; });
    s.hooks = { doorOpen: () => slide(1), clearRoom: () => { slide(0); s.wait(1).then(() => { A.fahad.root.visible = A.assistant.root.visible = false; }).catch(() => {}); }, johnEnters: () => { A.fahad.root.visible = A.assistant.root.visible = false; A.johnpork.root.visible = true; slide(1); }, johnLeaves: () => { A.johnpork.pose = 'idle'; A.johnpork.moving = { x: 0, z: -6, speed: 3.4 }; } };
    await s.cutscene(S.interrogation, A); return 'c2_escape';
  },
};

export const escape = {
  id: 'c2_escape', chapter: 2, title: 'Hallway, Left, First Right', bounds: BOUNDS, seed: 31, start: [0, 1, 0], loadout: ['knife'], env: NIGHT, ambience: { wind: 0.4, drone: 0.7 }, rain: false, paTier: 2, lures: 6,
  build: buildBase,
  async run(s) {
    const g = s.game, P = g.player, G = (type, x, z, o) => s.spawn(type, x, z, { unaware: true, lootable: type === 'guard', ...o }), mid = !!g.profile.run.at;
    s.level.light(0, 2.4, 0, '#ffd9a8', 12, 8);
    readable(s, 8.6, 0.95, -14.6, 'Read the torn page', CH.notes.journal, { after: () => g.profile.setFlag('journal') });
    if (!mid) G('guard', 0, -13, { stationary: true, yaw: Math.PI });
    G('guard', 7, -14, { stationary: true, yaw: Math.PI / 2 });
    G('guard', -4, -28, { patrol: [{ x: -28, z: -28, wait: 2.5 }, { x: 10, z: -28, wait: 2.5 }] });
    G('guard', -12, -42.4, { stationary: true, yaw: Math.PI });
    G('guard', -16, -56, { patrol: [{ x: -16, z: -56 }, { x: -31, z: -58, wait: 2 }, { x: -31, z: -70 }, { x: -18, z: -70, wait: 2 }] });
    G('guard', 0, -58, { patrol: [{ x: 2, z: -58, wait: 2 }, { x: 11, z: -68 }, { x: 3, z: -78, wait: 2 }, { x: -7, z: -70 }] });
    G('guard', -12, -80, { patrol: [{ x: -17, z: -80, wait: 3 }, { x: -7, z: -80, wait: 3 }] });
    G('guard', -10, -62, { yaw: 0 }); G('sniper', 8, -78, { stationary: true, y: 6.2, yaw: -2.2, sweep: 0.9 });
    s.onAlert = () => { if (!s.warned) { s.warned = true; g.audio.ambient({ drone: 1, tension: 1 }); s.wait(9).then(() => { s.warned = false; if (!g.enemies.some((e) => e.hostile && e.alert)) g.audio.ambient(escape.ambience); }).catch(() => {}); } };
    const I = g.input;
    if (!mid) {
      g.hud.title('ESCAPE', 'Hallway, left, first right', 3); s.objective(`Press ${I.label('crouch')} to crouch. Get behind the guard and use your blade.`);
      await s.until(() => P.pos.z < -16 || !g.enemies.some((e) => e.hostile && e.pos.z > -16 && Math.abs(e.pos.x) < 2)); s.objective(`Take weapons off bodies. ${I.label('throw')} throws a can to lure guards away.`);
      await s.reach(-12, -29, 3.4, 'First right'); g.checkpoint(-12, -31.5);
    }
    s.objective('Get to the yard'); await s.reach(-12, -45.5, 3, 'Yard'); g.seq.bark(s, S.yard).catch(() => {});
    s.objective('Cross the yard to the gate'); await s.reach(-12, -84, 3, 'Gate');
    const pr = g.profile; if (!pr.weapons.includes('carbine')) { pr.weapons.push('carbine'); pr.ammo.carbine = { mag: 24, reserve: 96, battery: 0, kills: 0 }; }
    await s.cutscene(S.escaped); pr.setFlag('m', 0); return 'hq';
  },
};
