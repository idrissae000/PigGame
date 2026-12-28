import CH from '../../chapters/chapter-01.json';
import CAST from './cast.json';
import { PointLight, Mesh, CylinderGeometry, MeshBasicMaterial, Color } from 'three';
import { poster, readable, body } from './props.js';
import { dist2D, pick } from '../engine/utils.js';

const S = CH.scenes;
const DUSK = { top: '#3a4254', bottom: '#a07a62', glow: '#ff8a4a', clouds: 1, fog: '#6e5c54', fogDensity: 0.019, sun: { color: '#ffb888', intensity: 3.0, dir: [-0.55, 0.42, -0.6] }, hemi: ['#a3a9b8', '#554640', 1], env: 0.75, exposure: 1.3, sat: 0.88 };

const street = {
  id: 'c1_street', chapter: 1, title: 'The Overrun', bounds: { x0: -13, z0: -72, x1: 13, z1: 62 }, seed: 21, env: DUSK, ambience: { wind: 0.8, drone: 0.4 }, paTier: 1, start: [0, 55, 0], loadout: ['knife'],
  build(s) {
    const L = s.level;
    L.ground('asphalt', 0, -5, 16, 140); for (const x of [-10.5, 10.5]) L.box('concrete', x, 0, -5, 5, 0.06, 140, { shadow: false });
    L.skyline(-19, -5, 146, 'z', 12, 10, 26); L.skyline(19, -5, 146, 'z', 12, 10, 26); L.building('facadeC', 0, 68, 30, 10, 18, {}); L.building('facadeA', 0, -79, 34, 12, 26, { ruin: true });
    for (let z = 50; z > -70; z -= 9) L.ground('flat:#b8b09a:0.9', 0, z, 0.16, 3, 0.012);
    // Police car and first pistol
    L.car(-3.4, 43, 'x', '#dfe3e6'); L.deco('glow:#ff3030:3', -3.9, 1.53, 42.6, 0.35, 0.14, 0.5); L.deco('glow:#3060ff:3', -3.9, 1.53, 43.4, 0.35, 0.14, 0.5); L.light(-3.8, 2.4, 43, '#ff4040', 22, 12, { flicker: 0.9 });
    L.car(4.5, 34, 'z', '#6a5a48', true); L.car(-5, 27, 'z', '#44505a'); L.car(5.5, 8, 'z', '#7a3a30'); L.car(-4.8, -9, 'x', '#50565c', true); L.car(3.8, -20, 'z', '#8a8272');
    // Army checkpoint
    L.sandbags(-4.5, 17, 5); L.sandbags(4.5, 17, 5); L.box('hazard', 0, 0, 19.5, 3.4, 0.85, 0.5); L.box('metal', 8.6, 0, 15, 2.6, 1.2, 1.4); L.crate(7, 13.2, 1); L.crate(-8, 14.5, 1.2); L.crate(-8, 13, 0.9); L.lamp(7.7, 21, true, -1); L.lamp(-7.7, 38, false, 1); L.lamp(-7.7, -4, true, 1); L.lamp(7.7, -28, false, -1);
    for (const [x, z] of [[8, 26], [-9, 4], [9, -12], [-9, -26]]) L.rubble(x, z, 12, 2);
    L.barrel(-7.5, 20, true); L.barrel(7.4, -4, true); L.barrel(-7.4, -34, true); L.fire(9.4, 0.2, 38, 1.4, true); L.fire(-9.6, 0.2, -16, 1.5, true);
    // Plaza where it goes wrong
    L.ground('tile', 0, -52, 26, 32, 0.014); L.cyl('concrete', 0, 0, -58, 2.6, 2.8, 0.7); L.cyl('concrete', 0, 0.7, -58, 0.5, 0.7, 2.6); L.sandbags(-6, -47, 4); L.sandbags(6, -51, 4); L.speaker(8, 6, -40); L.speaker(-8, 6, 30);
    L.sign('24H DINER', -12.95, 4.4, 24, 5, 1.1, Math.PI / 2, '#ff9a6a', '#1a1412', 1.4); L.sign('CLINIC', 12.95, 4.4, -2, 4, 1.1, -Math.PI / 2, '#8ad8c8', '#101816', 1.4); L.sign('EVACUATION  →', 0, 1.95, 19.2, 3, 0.55, 0, '#e8b64c', '#1a1610');
    poster(s, 'p01', 12.93, 45, -Math.PI / 2); poster(s, 'p02', -12.93, 10, Math.PI / 2); poster(s, 'p03', 12.93, -32, -Math.PI / 2);
    body(s, CAST.civilian, 6.5, 47, 1); body(s, { ...CAST.civilian, shirt: '#2c3a5a', cap: '#1c2438' }, -1.2, 44.6, 2.2); body(s, { ...CAST.civilian, shirt: '#46523a', hat: '#46523a' }, 6.2, 18.6, 0.4); body(s, { ...CAST.civilian, shirt: '#46523a', hat: '#46523a' }, -2.6, 15.6, 4);
  },
  async run(s) {
    const g = s.game, I = g.input, T = { tag: 'step' }, bark = (k) => g.seq.bark(s, S[k]).catch(() => {});
    // The far end of the street is already lost. They shamble about until something draws them in.
    s.horde(['mid', 'mid', 'mid', 'late'], 26, 0, -48, 22, { unaware: true, wander: true });
    if (!g.profile.run.at) {
      g.hud.title('CHAPTER ONE', 'Outbreak', 4); s.objective(`Move with ${['forward', 'left', 'back', 'right'].map((k) => I.label(k)).join(' ')}. Reach the police car.`); bark('arrive');
      await s.waitInteract({ x: -1.2, z: 44.6, y: 0.4, r: 2.6, label: 'Take the pistol', markerLabel: 'Police car' });
      g.weapons.add('sidearm'); g.audio.play('ammo'); bark('cop');
      s.objective(`${I.label('fire')} to shoot, ${I.label('ads')} to aim, ${I.label('reload')} to reload`);
      await s.wait(1.6); s.spawn('mid', 3, 24, T); await s.wait(2.2); s.spawn('mid', -3, 22, T); bark('firstContact'); await s.cleared('step');
      s.objective(`Hold ${I.label('block')} to block. Tap it just before a hit lands to parry.`);
      for (const [x, z] of [[0, 26], [6, 22], [-6, 21]]) s.spawn('mid', x, z, T); await s.cleared('step');
      const sick = s.spawn('early', 9.4, 30, { yaw: -1.5 }); s.objective(`Push forward. ${I.label('sprint')} to sprint, ${I.label('crouch')} to crouch.`); await s.reach(0, 18, 7, 'Checkpoint'); void sick;
      g.checkpoint(0, 24);
    } else { g.weapons.add('sidearm'); }
    bark('rifle'); s.objective('Search the army checkpoint'); await s.waitInteract({ x: 8.4, z: 14.6, y: 1.1, r: 2.8, label: 'Take the BD-49', markerLabel: 'Weapon crate' }); g.weapons.add('bd49'); g.audio.play('ammo');
    g.propaganda.scripted(s, 'ch1').catch(() => {});
    await s.clearArea('Hold the checkpoint', 'step', [['mid', 0, -8], ['mid', -5, -6], ['mid', 5, -4], ['late', 0, -12], ['mid', -8, 34], ['mid', 8, 36], ['mid', 0, -10], ['mid', -6, -14], ['mid', 6, -12], ['late', 4, -16], ['mid', 0, 38], ['mid', -4, -8], ['mid', 4, -8], ['late', -6, -12]], { cap: 9 });
    s.objective(`Get to the plaza. ${I.label('ability')} uses your ability.`); for (const [t, x, z] of [['mid', 3, -24], ['late', -5, -28], ['mid', 7, -30], ['mid', -7, -26], ['mid', 0, -32], ['late', 5, -34], ['mid', -3, -36]]) s.spawn(t, x, z);
    await s.reach(0, -46, 7, 'Plaza');
    // Scripted loss: cannot die, cannot win.
    const P = g.player; P.minHp = 1; P.noRegen = true; bark('plaza'); g.audio.ambient({ wind: 0.6, drone: 1, tension: 1 });
    let next = 0; const end = s.time + 55, pts = [[-10, -30], [10, -30], [-11, -66], [11, -66], [0, -69], [-11, -48], [11, -44]];
    await s.until(() => { s.objective(s.time < end ? `Survive. ${Math.ceil(end - s.time)}s` : 'There are too many of them'); if (s.time > next && s.canSpawn(40)) { next = s.time + 0.4; const [x, z] = pick(pts.filter((p) => dist2D({ x: p[0], z: p[1] }, P.pos) > 8)); s.spawn(pick(['mid', 'mid', 'mid', 'late', 'late']), x, z, { speedMul: 1.25 }); } if (s.time > end) P.hp = Math.max(1, P.hp - P.maxHp / 250); return P.hp <= 1; });
    // The nearest ones become actors where they stand and close in. Everybody else stays in view, except anyone who would be inside the camera.
    s.objective(''); const near = g.enemies.filter((e) => e.hostile).sort((a, b) => dist2D(a.pos, { x: 0, z: -48 }) - dist2D(b.pos, { x: 0, z: -48 }));
    [[0.4, -47.2], [-1.6, -47.6], [2, -48], [-3, -49], [0.6, -50]].forEach(([x, z], i) => { const e = near[i], q = e ? e.pos : { x: x * 2, z: z - 6 }, d = Math.max(0.01, dist2D(q, { x, z })), k = Math.min(1, 6 / d), a = s.actor(e?.actor.spec || g.menuModels.mid, x + (q.x - x) * k, z + (q.z - z) * k, Math.atan2(x - q.x, z - q.z), 'zombie'); a.moving = { x, z, speed: 1.5, yaw: 0 }; if (e) e.actor.root.visible = e.lod = false; });
    for (const e of near.slice(5)) if (dist2D(e.pos, { x: 0.8, z: -44 }) < 5.5) e.actor.root.visible = e.lod = false;
    g.hud.pa(null); await s.cutscene(S.overrun); return 'c1_bunker';
  },
};

function glowVial(s, x, y, z, color) { const m = new Mesh(new CylinderGeometry(0.045, 0.055, 0.2, 12), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(1.4) })); m.position.set(x, y, z); s.group.add(m); s.level.owned.push(m.material); return m; }

export function buildBunkerRoom(L) {
  L.ground('concrete', 0, 0, 12, 9); L.room('concrete', 0, 0, 12, 9, 3, { e: [[0, 2.4, 2.3]] }); L.roof('concrete', 0, 0, 12.4, 9.4, 3);
  for (const x of [-4, 0, 4]) L.deco('metal', x, 2.8, 0, 0.2, 0.2, 9); L.deco('rust', 0, 2.62, -4.1, 12, 0.14, 0.14); L.deco('rust', 0, 2.4, -4.1, 12, 0.09, 0.09);
  L.box('metal', -4.75, 0.35, 2.5, 1.1, 0.12, 2.3); L.deco('flat:#5a5a48:0.95', -4.75, 0.47, 2.5, 1.05, 0.16, 2.2); L.deco('flat:#b8b0a0:0.95', -4.75, 0.6, 3.3, 0.7, 0.12, 0.4);
  L.desk(1, -3.8, 3.4, 0.9); L.desk(2.4, 3.9, 2, 0.8); L.box('wood', -5.6, 0, -2.6, 0.5, 2.1, 2.2); for (let i = 0; i < 12; i++) L.deco(['flat:#7a3a30', 'flat:#3a5a4a', 'flat:#a8894a'][i % 3], -5.33, 0.5 + (i % 3) * 0.55, -3.4 + i * 0.15, 0.14, 0.28, 0.1);
  for (const [x, z, k] of [[5.1, 3.6, 1.1], [5.1, 2.5, 0.8], [4.2, 3.8, 0.7]]) L.crate(x, z, k); L.chair(2.4, 3, Math.PI); L.barrel(-3.2, -4); L.cyl('glass', 0.2, 0.8, -3.8, 0.09, 0.12, 0.3, { collide: false }); L.cyl('glass', 1.9, 0.8, -3.7, 0.06, 0.06, 0.34, { collide: false }); L.cyl('metal', 2.4, 0.8, -3.9, 0.12, 0.14, 0.2, { collide: false });
}
const bunker = {
  id: 'c1_bunker', chapter: 1, title: "Trevor's Bunker", bounds: { x0: -7, z0: -15, x1: 38, z1: 15 }, seed: 5, unarmed: true, noAbility: true, start: [-3, 1.6, -1.2], loadout: ['knife'], ambience: { drone: 0.7 },
  env: { indoor: false, top: '#05070c', bottom: '#141820', glow: '#20242e', fog: '#0c0d10', fogDensity: 0.03, hemi: ['#7a8090', '#3a332c', 0.45], env: 0.35, exposure: 1.35, sat: 0.85 },
  build(s) {
    const L = s.level; buildBunkerRoom(L);
    s.lamp = L.spot(-0.6, 2.75, 0.4, -0.6, 0, 0.4, '#ffcf8f', 60, 1.15, 9); L.deco('glow:#ffdca8:3', -0.6, 2.8, 0.4, 0.5, 0.05, 0.16); s.l2 = L.light(1, 1.9, -3.3, '#a8ffd0', 7, 5, { flicker: 0.05 }); L.light(-4.6, 2.2, 1.6, '#ffb878', 9, 6, { flicker: 0.12 }); L.screen(3, 0.8, 4.05, 0.55, 0.38, Math.PI, '#76d29a', 1.1);
    s.door = L.dynBox('metal', 6, 0, 0, 0.3, 2.3, 2.4);
    // Passage and yard
    L.ground('concrete', 9, 0, 6, 3); L.wall('concrete', 9, -1.5, 6, 3, 'x'); L.wall('concrete', 9, 1.5, 6, 3, 'x'); L.roof('concrete', 9, 0, 6, 3.4, 3); L.ground('dirt', 25, 0, 28, 30);
    for (const [x, z, y] of [[33, -7, 5], [33, 7, 5], [30, 0, 5.5]]) { L.cyl('metal', x, 0, z, 0.08, 0.1, y); L.deco('glow:#dfe8ff:6', x - 0.2, y, z, 0.2, 0.6, 0.9); } L.spot(31, 5.4, -5, 15, 0, 0, '#dfe8ff', 420, 0.6, 40, false); L.spot(31, 5.4, 5, 15, 0, 0, '#dfe8ff', 420, 0.6, 40, true); L.car(29, -9, 'z', '#2a3126'); L.car(28, 9, 'z', '#2a3126'); L.fence(37, 0, 30, 'z');
    s.fahad = s.actor(CAST.fahad, 22, 0, -Math.PI / 2, 'menace'); for (const [x, z] of [[21, -4], [21, 4], [23.5, -6.5], [23.5, 6.5], [25, -2.4], [25, 2.6], [18.5, -5.6], [18.5, 5.6]]) s.actor(CAST.guard, x, z, Math.atan2(14 - x, -z), 'aim');
    s.trevor = s.actor(CAST.trevor, -3.75, 2.35, 0, 'slap'); s.trevor.root.rotation.y = Math.atan2(-0.8, 0.9);
    readable(s, 2.6, 1, 3.9, 'Listen to the radio log', CH.notes.radio);
  },
  async run(s) {
    const g = s.game, p = g.profile, A = { trevor: s.trevor, fahad: s.fahad }; let v;
    s.hooks = { brew1: () => { v = glowVial(s, 1, 0.92, -3.65, '#3a6adf'); }, brew2: () => v.material.color.set('#c0b040'), brew3: () => v.material.color.set('#3dff9a').multiplyScalar(1.5), dim: () => { s.lamp.intensity = s.lamp.userData.base = 16; s.l2.userData.base = 3; g.fx.puff({ x: 0, y: 2.6, z: 0 }, 14, [0.4, 0.38, 0.35], 1.2, 0.4); }, blast: () => { g.fx.explosion({ x: 5.4, y: 1, z: 0 }, 6); g.audio.play('explosion'); s.door.mesh.visible = false; } };
    s.trevorLight = new PointLight('#ffd0a0', 3, 4); s.trevorLight.position.set(-3.6, 1.9, 3.1); s.group.add(s.trevorLight);
    await s.cutscene(S.wake, A);
    g.player.spawn(-1.6, -0.2, 0); g.player.lookAt(1, 0.95, -3.65); s.objective('Drink the cure'); await s.waitInteract({ x: 1, z: -3.65, y: 0.95, r: 2.6, label: 'Drink the cure', marker: true });
    g.audio.play('drink'); v.visible = false; g.fx.burst(g.player.eye().addScaledVector(g.player.dir(), 0.7), 14, { speed: 0.7, g: -1, color: [0.4, 2, 0.9], life: 1, size: 0.05 }); g.player.hp = g.player.maxHp; await g.seq.bark(s, S.cured);
    // Easter egg 9: a second cure, left where only someone looking would find it.
    if (!p.flags.secondCure) { const q = glowVial(s, 5.72, 0.14, 4.18, '#3dff9a'); s.interact({ x: 5.6, y: 0.2, z: 4.1, r: 2.1, once: true, label: 'Take the hidden cure', use: () => { q.visible = false; p.setFlag('secondCure'); p.addItem('cure1'); g.hud.toast('Level 1 Cure. The label says “for the next one.”', 'good'); } }); }
    s.objective('Look around, then talk to Trevor'); await s.waitInteract({ x: 1, z: -2.9, y: 1.4, r: 2.6, label: 'Talk to Trevor', markerLabel: 'Trevor' }); s.trevor.moving = { x: 0.6, z: -1.4, speed: 1.6, yaw: -0.7 };
    await s.cutscene(S.address, A);
    if (p.flags.bunker === 'refuse') { await s.cutscene(S.refuse, A); return 'c2_interrogation'; }
    g.player.spawn(2, 0, -Math.PI / 2); g.seq.bark(s, S.goOut).catch(() => {}); s.objective('Open the door'); await s.waitInteract({ x: 5.8, z: 0, y: 1.3, r: 2.6, label: 'Open the door' }); g.audio.play('door'); s.door.open(); s.objective('Step outside'); await s.until(() => g.player.pos.x > 11.6); await s.cutscene(S.outside, A);
    return 'c2_interrogation';
  },
};
export const chapter1 = [street, bunker];
