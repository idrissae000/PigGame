import * as THREE from 'three';
import CH from '../../chapters/chapter-03.json';
import CAST from './cast.json';
import { war } from './war.js';
import { Ally, roster, survivors } from './allies.js';
import { FORT, fortress } from './fortress.js';
import { makeFahad, makeLostFriend } from '../bosses/boss.js';
import { CHARACTERS } from '../player/abilities.js';
import { poster, readable } from './props.js';
import { potion } from './city.js';
import { epilogueLines, creditsFor } from './endings.js';
import { rand, pick } from '../engine/utils.js';
import { behead } from '../cutscenes/gore.js';

const S = CH.scenes;
const STORM = { top: '#1c1a22', bottom: '#5a3a34', glow: '#b04a2a', clouds: 1, fog: '#352a2a', fogDensity: 0.016, sun: { color: '#ffb090', intensity: 2.0, dir: [-0.4, 0.6, 0.5] }, hemi: ['#8a8494', '#40322c', 0.95], env: 0.65, exposure: 1.45, sat: 0.85 };
function crates(s, pts, every = 22) { for (const [x, z] of pts) { let t = 0; s.onTick((dt) => { if (s.game.cinematic) return; t -= dt; if (t <= 0) { t = every; s.game.pickups.drop('ammo', { x, y: 0, z }, 0.3); } }); } }
/** Every playable character who is still alive, plus John Human, Trevor.exe, the Joker and John Armor, from here to Fahad. */
const allies = (s, x, z) => roster(s.game).forEach((f, i, all) => s.game.allies.push(new Ally(s.game, f, x + (i - (all.length - 1) / 2) * 1.8, z, i)));

/** The walk up to the gate, filmed from behind. Everyone in the squad is in it; the real allies take over where the actors stop. */
async function march(s) {
  const g = s.game, X = -12, Z = -246, GO = 15, slots = g.allies.map((a, i) => { const k = Math.ceil((i + 1) / 2) * (i % 2 ? 1 : -1); return [a, k * 1.15, -Math.abs(k) * 0.5]; });
  const walkers = slots.map(([a, x, z]) => { a.actor.root.visible = false; const w = s.actor(a.spec, X + x, Z + z, 0); w.moving = { x: X + x, z: Z + z + GO, speed: 1.5 }; w.t += x; if (a.kit.fly) { w.lift = 0.55; w.pose = 'hover'; w.glow.setRGB(...a.kit.glow); } return [a, w]; }), lead = s.actor({ ...CHARACTERS[g.character].model, gun: 'rifle' }, X, Z + 0.4, 0); lead.moving = { x: X, z: Z + 0.4 + GO, speed: 1.5 };
  const A = { lead }; for (const [a, w] of walkers) A[a.name.toLowerCase()] = w;
  await s.cutscene(S.march, A); const at = lead.root.position; g.hud.fade(0, 0.3); g.player.spawn(at.x, at.z, Math.PI); s.removeActor(lead); for (const [a, w] of walkers) { a.place(w.root.position.x, w.root.position.z, 0); a.actor.root.visible = true; s.removeActor(w); }
}

const assault = {
  id: 'c3_assault', chapter: 3, title: 'The Meatworks', bounds: FORT, shooters: 5, seed: 31, env: STORM, rain: true, paTier: 3, start: [-12, -246, Math.PI], ambience: { rain: 0.6, wind: 0.6, drone: 0.7 },
  build(s) { fortress(s); s.level.cyl('wood', -12, 0, -218, 0.05, 0.07, 1.75); },
  async run(s) {
    const g = s.game, p = g.profile, head = s.actor(CAST.johnpork, -12, -218, Math.PI, 'idle', 0); for (const b of ['uaL', 'uaR', 'thL', 'thR']) head.bones[b].visible = false; s.level.owned.push(head.bones.torso.geometry = new THREE.BufferGeometry()); head.pose = 'x';
    // Four fights, each with a checkpoint. flags.siege counts the ones already won, so dying never costs more than one of them.
    if (p.run.at && p.flags.siege === undefined) { p.run.at = null; g.player.spawn(...this.start); } // a save from the old, smaller base
    const top = { stationary: true, y: 6.2 }, INF = ['mid', 'mid', 'mid', 'late'], many = (type, n) => Array(n).fill(type), fresh = !p.run.at; if (fresh) p.setFlag('siege', 0);
    allies(s, -12, g.player.pos.z - (fresh ? 3 : 0)); for (const [x, z] of [[-14, -204], [-6, -188], [-12, -152], [-9, -140], [-15, -96], [-8, -84], [-16, -64]]) crates(s, [[x, z]], 40);
    if (fresh) { g.hud.fade(1, 0); await march(s); s.objective('Reach the meatworks'); await s.until(() => g.player.pos.z > -227); await s.cutscene(S.stake); g.player.spawn(-12, -221, Math.PI); g.checkpoint(-10, -222, Math.PI); }
    s.wait(9).then(() => g.propaganda.scripted(s, 'ch3')).catch(() => {}); g.audio.ambient({ rain: 0.5, drone: 0.8, tension: 0.7 });
    if (p.flags.siege < 1) g.seq.bark(s, S.arrivalAllies).catch(() => {});
    /** Place every type in the list once, spread over the given spots. */
    const spread = (types, r, spots) => types.sort(() => Math.random() - 0.5).flatMap((type, i) => s.scatter([type], 1, ...spots[i % spots.length], r));
    // Tanks drive back and forth along lanes that were checked for clearance; helicopters come in over the wall.
    const tank = (x, z, yaw, ...route) => ['tank', x, z, { yaw, route: [[x, z], ...route] }], heli = (x, z) => ['heli', x, z, { y: 30, area: [-62, -246, 40, -54] }];
    const FIGHTS = [
      { text: 'Break the outer gate', done: 'GATE BROKEN', cap: 26, go: [-12, -190, 'Gate'], at: [-12, -192], list: () => [['guard', -22, -199], ['guard', -2, -199], ['bulwark', -12, -200], ['sniper', -28, -190, { ...top, y: 8.2 }], ['sniper', 4, -190, { ...top, y: 8.2 }], ...spread([...many('guard', 4), ...many('razor', 4), ...many('grenadier', 2), 'bulwark', 'brute', 'gunner', 'champion', ...s.scatter(INF, 20, -12, -205, 8).map((q) => q[0])], 9, [[-30, -206], [8, -206], [-12, -186], [-12, -180], [-46, -206]]), heli(-12, -150)] },
      { text: 'Take the motor pool', done: 'MOTOR POOL CLEAR', cap: 30, go: [-12, -142, 'Processing'], at: [-12, -143], list: () => [tank(-13, -157, -Math.PI / 2, [-20, -161], [-26, -162], [-20, -161]), ...spread([...many('guard', 9), ...many('razor', 6), ...many('bulwark', 3), ...many('grenadier', 3), ...many('gunner', 2), ...many('brute', 3), 'champion', ...many('mid', 14), ...many('late', 5)], 9, [[-12, -160], [-28, -172], [27, -171], [0, -164], [-20, -152], [6, -178]]), heli(-12, -110)] },
      { text: 'Clear the processing yard', done: 'YARD CLEAR', cap: 32, go: [-12, -84, 'Inner court'], at: [-12, -86], list: () => [['sniper', -24, -140, top], ['sniper', 0, -140, top], tank(-21, -96, Math.PI / 2, [-3, -96]), heli(-50, -60), ...spread([...many('guard', 9), ...many('razor', 7), ...many('bulwark', 4), ...many('grenadier', 4), ...many('gunner', 3), ...many('brute', 3), ...many('champion', 2), ...many('mid', 15), ...many('late', 6)], 10, [[-12, -110], [-48, -118], [24, -118], [-12, -97], [-44, -106], [22, -128]])] },
      { text: 'Take the inner court', done: 'COURT CLEAR', cap: 32, go: null, at: [-12, -52], list: () => [['sniper', 26, -58, top], ['sniper', -52, -58, top], tank(-24, -74, Math.PI / 2, [2, -74]), tank(-44, -56, Math.PI / 2, [-16, -56]), heli(-50, -140), heli(30, -140), ...spread([...many('guard', 7), ...many('razor', 7), ...many('bulwark', 4), ...many('grenadier', 4), ...many('gunner', 3), ...many('brute', 3), ...many('champion', 3), ...many('mid', 12), ...many('late', 5)], 10, [[-12, -62], [-36, -64], [14, -60], [-12, -54], [-30, -80], [12, -76]])] },
    ];
    let on = false; war(s, () => on);
    for (let i = p.flags.siege; i < FIGHTS.length; i++) {
      const F = FIGHTS[i]; on = true; await s.clearArea(F.text, 'siege' + i, F.list(), { cap: F.cap }); on = false; g.audio.play('level'); g.hud.title(F.done, '', 2); g.weapons.topUp(0.25); p.setFlag('siege', i + 1);
      g.checkpoint(...(F.go ? [g.player.pos.x, g.player.pos.z] : F.at), Math.PI); if (F.go) { s.objective('Push forward'); await s.reach(F.go[0], F.go[1], 6, F.go[2]); g.checkpoint(...F.at, Math.PI); }
    }
    p.setFlag('minis', p.friendsWith('lost')); s.objective('Get to the building'); await s.reach(-12, -47, 3.5, 'Building'); return p.flags.minis.length ? 'c3_lost' : 'c3_fahad';
  },
};

/** One fight per friend who was not saved. Skipped entirely when there are none. */
const lost = {
  id: 'c3_lost', chapter: 3, title: 'The Ones You Didn’t Reach', bounds: { ...FORT, z0: -89 }, seed: 31, env: STORM, rain: true, paTier: 3, start: [-12, -49, 0], ambience: { rain: 0.5, drone: 0.8, tension: 1 }, build: fortress,
  async run(s) {
    const g = s.game, p = g.profile; let q = p.flags.minis || []; if (!q.length) return 'c3_fahad'; crates(s, [[-28, -60], [4, -74], [-14, -62]]); allies(s, -14, -47); war(s, () => false);
    while (q.length) {
      const f = q[0], b = makeLostFriend(g, f, -12, -74, { yaw: 0 }); g.enemies.push(b); s.objective(`Put ${f} to rest`); g.seq.bark(s, S.minis[f]).catch(() => {}); b.stunT = 3;
      await s.until(() => b.dead); if (b.horse) b.horse.visible = false; g.weapons.topUp(0.5); await g.seq.bark(s, S.miniEnd); q = q.slice(1); p.setFlag('minis', q); g.checkpoint(-12, -49, 0, 'Checkpoint'); await s.wait(1);
    }
    s.objective('Go inside'); await s.reach(-12, -45.5, 3.4, 'Building'); return 'c3_fahad';
  },
};

const fahad = {
  id: 'c3_fahad', chapter: 3, title: 'Fahad', bounds: { x0: -18, z0: -20, x1: 18, z1: 18 }, seed: 9, paTier: 0, start: [0, 13, 0], ambience: { drone: 0.8, tension: 1 },
  env: { top: '#0c0808', bottom: '#2a1814', glow: '#4a2018', fog: '#1a100e', fogDensity: 0.014, hemi: ['#a89080', '#3a2620', 0.6], env: 0.55, exposure: 1.5, sat: 0.92 },
  build(s) {
    const L = s.level; L.ground('tile', 0, 0, 36, 36); L.wall('brick', 0, 17, 34, 8, 'x'); L.wall('brick', 0, -17, 34, 8, 'x', [[0, 3, 3]]); L.wall('brick', -17, 0, 34, 8, 'z'); L.wall('brick', 17, 0, 34, 8, 'z'); L.roof('metal', 0, 0, 35, 35, 8);
    for (const x of [-8, 8]) for (const z of [-8, 8]) L.cyl('concrete', x, 0, z, 0.95, 1.05, 8, { seg: 16 }); for (const x of [-12, -4, 4, 12]) { L.deco('metal', x, 6.6, 0, 0.14, 0.2, 33); for (let z = -14; z < 15; z += 4) if (L.rng() > 0.35) { L.deco('metal', x, 5.2, z, 0.04, 1.4, 0.04); L.deco('rust', x, 5.0, z, 0.05, 0.25, 0.22); } }
    for (const [x, z] of [[-10, -10], [10, -10], [-10, 10], [10, 10], [0, 0]]) { L.light(x, 6, z, x ? '#ff9a60' : '#ffe0c0', x ? 46 : 60, 20, { flicker: x ? 0.08 : 0 }); L.deco(x ? 'glow:#ff9a60:3' : 'glow:#ffe0c0:3', x, 6.5, z, 1.4, 0.08, 0.4); }
    for (const [x, z] of [[-15.5, -12], [-15.5, 6], [15.5, -4], [15.5, 12]]) { L.crate(x, z, 1.4); L.crate(x, z + 1.5, 1.1); } L.barrel(-15.6, 14, true); L.barrel(15.6, -14, true); L.sign('KEEP THE LINE MOVING', 0, 5.6, -16.75, 11, 1.1, 0, '#cfa88a'); s.door = L.dynBox('metal', 0, 0, -17, 3, 3, 0.5);
  },
  async run(s) {
    const g = s.game, p = g.profile, P = g.player, A = { fahad: s.actor(CAST.fahad, 0, -8, 0, 'menace') };
    g.pickups.drop('ammo', { x: 3, z: 12 }, 0.4); allies(s, 0, 15); const line = () => g.allies.forEach((a, i, all) => a.place((i - (all.length - 1) / 2) * 1.9, 14.6 - (i % 2) * 1.1, Math.PI)); line(); await s.cutscene(S.fahadIntro, A); s.removeActor(A.fahad); P.spawn(0, 11, 0);
    const b = makeFahad(g, 0, -8, { yaw: 0 }); g.enemies.push(b); crates(s, [[-13, 0], [13, 0], [0, 13]], 24); s.objective('Kill Fahad'); g.audio.ambient({ drone: 1, tension: 1 }); let shift = false; b.onPhase = () => { shift = true; P.safe = true; }; // nothing in flight may kill the player after the deciding hit
    const swap = () => { const a = s.actor(CAST.fahad, 0, 0, 0, 'kneel'); b.actor.root.visible = false; A.fahad = a; return a; };
    s.hooks = { stage: () => swap(), swell: () => { A.fahad.root.scale.multiplyScalar(1.12); A.fahad.glow.setRGB(0.2, 0.02, 0.01); g.fx.burst({ x: 0, y: 1.8, z: 0 }, 30, { speed: 4, color: [3, 0.4, 0.2], life: 0.8 }); }, pop: () => { behead(s, A.fahad, { pop: true, fall: null, dir: [0, -1] }); } };
    const guard = () => { for (const e of g.enemies) if (e !== b && e.hostile) e.takeDamage(1e7, { dot: true, weapon: 'airstrike' }); }; // whoever he called falls with him
    await s.until(() => shift); guard(); g.abilities.end(); g.projectiles.clear(); await s.wait(0.2); line(); await s.cutscene(S.fahadPhase2, A); s.removeActor(A.fahad); b.pos.set(0, 0, 0); b.actor.root.visible = true; b.actor.root.scale.multiplyScalar(1.12); P.spawn(0, 9, 0); P.hp = P.maxHp; P.invulnT = 1.5; b.enterPhase2(); b.sync(); P.safe = false;
    g.hud.toast('Fahad is enraged', 'bad'); await s.until(() => { P.safe ||= b.dead; return b.dead; }); if (!p.flags.died_c3_fahad) p.achieve('flawless_fahad'); guard(); s.objective(''); g.projectiles.clear(); g.audio.ambient({ drone: 0.6 }); await s.wait(0.8); line();
    await s.cutscene(S.fahadEnd, A); if (g.allies[0]) g.seq.bark(s, [{ who: g.allies[0].name, say: 'Go. We’ll hold the room.' }]).catch(() => {}); P.spawn(0.4, 3, 0); A.fahad.pose = 'dead'; p.setFlag('fahadDown'); g.pickups.clear();
    s.interact({ x: 0.7, y: 0.3, z: 0.2, r: 2.4, label: 'Search Fahad’s coat', use: async () => { await g.readNote(CH.notes.phone.title, CH.notes.phone.text, true); p.setFlag('phone'); } });
    s.objective('Go through the door Fahad was guarding'); await s.waitInteract({ x: 0, z: -16.6, y: 1.4, r: 2.8, label: 'Open the door', markerLabel: 'Door' }); g.audio.play('door'); s.door.open(); await s.reach(0, -17, 1.6); return 'c3_yoshi';
  },
};

const yoshi = {
  id: 'c3_yoshi', chapter: 3, title: 'The Control Room', bounds: { x0: -10, z0: -26, x1: 10, z1: 14 }, seed: 13, start: [0, 11, 0], noAbility: true, ambience: { drone: 0.8 },
  env: { top: '#04060a', bottom: '#0a1016', glow: '#0c1a24', fog: '#060a0e', fogDensity: 0.03, hemi: ['#5c7888', '#20262c', 0.7], env: 0.45, exposure: 1.7, sat: 0.9 },
  build(s) {
    const L = s.level; L.ground('hull', 0, -6, 20, 40); L.wall('hull', -7, 1.5, 21, 4, 'z'); L.wall('hull', 7, 1.5, 21, 4, 'z'); L.wall('hull', 0, 12, 14, 4, 'x'); L.wall('hull', 0, -9, 14, 4, 'x', [[4.6, 2.6, 2.6]]); L.roof('hull', 0, 1.5, 14.4, 21.4, 4);
    for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) if (i !== 7 || j === 2) if (i !== 8 || j === 2) L.screen(-5.6 + i * 1.38, 0.95 + j * 0.92, -8.7, 1.2, 0.72, 0, pick(['#4aa8c0', '#5fd0c0', '#c05a4a', '#7a9ab0'], L.rng), 0.5 + L.rng() * 0.8); L.box('metal', -1, 0, -7.6, 8.6, 0.85, 1.1); for (let i = 0; i < 16; i++) L.deco(pick(['glow:#ff4030:2', 'glow:#40ff90:2', 'glow:#ffb040:2'], L.rng), -5 + i * 0.52, 0.86, -7.4, 0.05, 0.03, 0.05);
    for (const x of [-6.5, 6.5]) for (const z of [-4, 0, 4, 8]) { L.box('metal', x, 0, z, 0.8, 2.6, 1.6); L.deco('glow:#40c0ff:1.6', x - Math.sign(x) * 0.42, 1.2 + (z % 3) * 0.2, z, 0.02, 0.05, 1.1); } L.light(0, 2.4, -6.6, '#6fd0e8', 26, 13); L.light(0, 3, 6, '#5a90a8', 22, 14);
    L.desk(-4.6, 3, 2, 0.8, 'z'); L.screen(-4.9, 0.95, 3, 0.8, 0.5, Math.PI / 2, '#7fe3a2', 1.2); L.cyl('metal', 0.9, 0.85, -7.3, 0.02, 0.04, 0.4, { collide: false }); L.cyl('flat:#1a1a1a', 0.9, 1.22, -7.25, 0.05, 0.05, 0.14, { collide: false }); poster(s, 'p12', 6.05, 10, -Math.PI / 2);
    // Dispenser hall
    L.wall('hull', -8, -17, 16, 6, 'z'); L.wall('hull', 8, -17, 16, 6, 'z'); L.wall('hull', 0, -25, 16, 6, 'x'); L.roof('hull', 0, -17, 16.4, 16, 6); L.cyl('metal', 0, 0, -21, 2.2, 2.5, 3.6, { seg: 24 }); L.cyl('metal', 0, 3.6, -21, 0.8, 1.8, 2.4, { seg: 24, collide: false }); for (const x of [-4.6, 4.6]) { L.cyl('metal', x, 0, -22, 1.1, 1.1, 0.4); L.cyl('glow:#c04070:0.7', x, 0.4, -22, 0.85, 0.85, 3.2, { collide: false, seg: 20 }); L.cyl('metal', x, 3.6, -22, 1.1, 1.1, 0.4, { collide: false }); L.deco('metal', x / 2, 4.2, -21.6, 4, 0.3, 0.3); } L.light(0, 3.4, -17, '#ff90a8', 60, 18); L.deco('hazard', 0, 0.01, -17.9, 6, 0.02, 0.4); L.box('metal', 0, 0, -18.2, 0.9, 1.1, 0.6); L.sign('PIGNOSIS DISPERSAL', 0, 2.6, -18.42, 3.2, 0.5, 0, '#ffb0c0', null, 1.4);
    s.lab = L.light(0, 1.6, -18, '#40ff9a', 0, 10);
  },
  async run(s) {
    const g = s.game, p = g.profile, P = g.player, chair = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: '#241a1e', roughness: 0.5 }); for (const [x, y, z, w, h, d] of [[0, 0.45, 0, 0.9, 0.14, 0.8], [0, 1.15, -0.4, 0.95, 1.5, 0.14], [-0.48, 0.7, 0, 0.12, 0.1, 0.7], [0.48, 0.7, 0, 0.12, 0.1, 0.7], [0, 0.2, 0, 0.14, 0.5, 0.14]]) { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.castShadow = true; chair.add(q); s.level.owned.push(q.geometry); } chair.position.set(0, 0, -6); chair.rotation.y = Math.PI; s.group.add(chair); s.level.owned.push(m);
    const y = s.actor(CAST.yoshi, 0, -6, Math.PI, 'sit', 0.28), A = { yoshi: y }; let turning = false; s.onTick((dt) => { if (turning && chair.rotation.y > 0) { chair.rotation.y = Math.max(0, chair.rotation.y - dt * 1.8); y.root.rotation.y = chair.rotation.y; } });
    s.hooks = { turn: () => { turning = true; }, load: () => { s.lab.userData.base = 40; potion(s, 0, 1.1, -18.2, '#40ffa0', 1.3); }, gas: () => { let t = 0; s.onTick((dt) => { t += dt; if (t > 0.03) { t = 0; for (let i = 0; i < 3; i++) g.fx.smoke.add({ x: rand(-1, 1), y: 5, z: -21 + rand(-1, 1), vx: rand(-2, 2), vy: rand(-1, 1), vz: rand(-1, 4), drag: 0.5, life: 3, s0: 1, s1: 5, r: 0.35, gr: 0.85, b: 0.6, a: 0.22 }); } }); } };
    readable(s, -4.6, 0.95, 3, 'Read the unsent broadcast', CH.notes.unsent, { term: true, after: () => p.setFlag('unsent') });
    if (!p.flags.yoshi) { s.objective('Someone is in the chair'); await s.until(() => P.pos.z < -0.5 && Math.abs(P.pos.x) < 4); await s.cutscene(S.yoshi, A); p.achieve(p.flags.yoshi === 'spared' ? 'mercy' : 'no_mercy'); P.spawn(0, -3.6, 0); g.checkpoint(2, -3); } else { chair.rotation.y = 0; y.root.rotation.y = 0; y.pose = p.flags.yoshi === 'spared' ? 'beg' : 'dead'; }
    s.objective('Put the cure in the dispenser'); await s.waitInteract({ x: 0, y: 1.2, z: -18.2, r: 2.8, label: 'Load the master cure', markerLabel: 'Dispenser' }); await s.cutscene(S.deploy, A); return 'c3_outside';
  },
};

const outside = {
  id: 'c3_outside', chapter: 3, title: 'Breathe', bounds: FORT, seed: 31, env: { ...STORM, bottom: '#8a7a6a', glow: '#ffc890', exposure: 1.6 }, unarmed: true, noAbility: true, start: [-12, -46, 0], ambience: { wind: 0.5 }, build: fortress,
  async run(s) {
    const g = s.game, crew = roster(g).map((f) => new Ally(g, f, 0, 0)); crew.forEach((a, i) => { s.actor({ ...a.spec, gun: a.spec.gun || 'rifle' }, -23.5 + i * 1.3, -66 + (i % 2) * 1.6, 1.3, 'aim'); a.dispose(); });
    const pigs = [[-8, -60], [-6, -64], [-9.5, -64.6], [-4, -60], [-5, -67], [-11, -57]].map(([x, z], i) => s.actor(i % 3 === 1 ? { ...g.menuModels.late } : CAST.guard, x, z, -1.6 - i * 0.1, i % 3 === 1 ? 'zombie' : 'aim'));
    let shoot = true; s.onTick(() => { if (shoot && Math.random() < 0.12) { const a = new THREE.Vector3(-19 + rand(5), 1.4, -66), b = new THREE.Vector3(-7 + rand(-3, 3), 1.2, -62 + rand(-4, 4)); g.fx.tracer(a, b); g.audio.play('pistol', { vol: 0.4 }); } });
    s.hooks = { mist: () => { for (let i = 0; i < 90; i++) g.fx.smoke.add({ x: rand(-30, 8), y: rand(6, 14), z: rand(-80, -50), vx: rand(-0.5, 0.5), vy: -1.4, vz: rand(-0.5, 0.5), life: rand(5, 9), s0: 4, s1: 8, r: 0.5, gr: 0.9, b: 0.72, a: 0.16 }); }, collapse: () => { shoot = false; pigs.forEach((a, i) => { s.wait(i * 0.25).then(() => { a.pose = 'kneel'; }).catch(() => {}); }); }, revert: () => { for (const a of pigs) { const q = a.root.position, y = a.root.rotation.y; s.wait(rand(0.1, 1.2)).then(async () => { g.fx.burst({ x: q.x, y: 1.1, z: q.z }, 14, { speed: 1.4, g: -1, color: [0.5, 2, 1], life: 1.2, size: 0.07 }); for (let i = 0; i < 14; i++) g.fx.smoke.add({ x: q.x + rand(-0.4, 0.4), y: rand(0.2, 1.4), z: q.z + rand(-0.4, 0.4), vy: 0.4, life: 1.3, s0: 0.8, s1: 1.5, r: 0.55, gr: 0.92, b: 0.75, a: 0.5 }); await s.wait(0.3); s.actor({ ...CAST.civilian, shirt: pick(['#5d6a72', '#6a4a42', '#4a5a42']) }, q.x, q.z, y, 'kneel'); a.root.visible = false; }).catch(() => {}); } } };
    await s.cutscene(S.outside); return 'c3_epilogue';
  },
};

const epilogue = {
  id: 'c3_epilogue', chapter: 3, title: 'Three Months Later', bounds: { x0: -40, z0: -40, x1: 40, z1: 40 }, seed: 3, unarmed: true, noAbility: true, start: [0, 6, 0], ambience: { wind: 0.35 },
  env: { top: '#4a7ab0', bottom: '#f0cfa8', glow: '#ffc890', clouds: 0.5, fog: '#d8c4b0', fogDensity: 0.009, sun: { color: '#ffd8a8', intensity: 4.2, dir: [-0.6, 0.4, -0.5] }, hemi: ['#b8cce4', '#6a6a4a', 0.9], env: 0.8, exposure: 1.05, sat: 1.05 },
  build(s) {
    const L = s.level; L.ground('grass', 0, 0, 90, 90); L.ground('dirt', 0, 6, 2, 16, 0.01); for (let i = 0; i < 26; i++) { const x = (L.rng() - 0.5) * 46, z = -3 - L.rng() * 22; if (Math.abs(x) < 3 && z > -7) continue; L.box('concrete', x, 0, z, 0.8, 0.7 + L.rng() * 0.5, 0.18); }
    L.box('concrete', 0, 0, -1.6, 1.1, 1.25, 0.22); L.box('concrete', 0, 0, -1.6, 1.5, 0.2, 0.5); L.sign('JOHN PORK\nHE OPENED THE DOOR', 0, 0.85, -1.485, 0.95, 0.5, 0, '#3a3630'); L.deco('flat:#7a2430:0.9', 0.1, 0.2, -1.4, 0.34, 0.05, 0.12); for (let i = 0; i < 14; i++) { const x = -0.6 + L.rng() * 1.3, z = -1.2 + L.rng() * 0.4; L.deco('flat:#3a6a2a:0.9', x, 0, z, 0.02, 0.22, 0.02); L.deco(pick(['flat:#f0e0e8:0.8', 'flat:#e8b0c0:0.8', 'flat:#f0d890:0.8'], L.rng), x, 0.2, z, 0.08, 0.07, 0.08); }
    for (const [x, z] of [[-9, -5], [10, -8], [-15, -14], [17, -3], [6, -18], [-20, 4]]) { L.cyl('wood', x, 0, z, 0.18, 0.28, 3, { seg: 8 }); for (let i = 0; i < 6; i++) { const g = new THREE.IcosahedronGeometry(1 + L.rng() * 0.7, 1); g.translate(x + (L.rng() - 0.5) * 1.8, 3.4 + L.rng() * 1.6, z + (L.rng() - 0.5) * 1.8); L.push(i % 2 ? 'flat:#4f7a34:0.95' : 'flat:#5f8a3c:0.95', g); } }
    L.fence(0, -28, 70, 'x', 1.2); for (let i = 0; i < 11; i++) L.building(pick(['facadeA', 'facadeC', 'brick'], L.rng), -50 + i * 10, -42, 9, 9, 10 + L.rng() * 20, { ruin: false }); for (const x of [-22, 14]) { L.cyl('hazard', x, 0, -35, 0.4, 0.4, 32, { seg: 8, collide: false }); L.deco('hazard', x + 6, 31, -35, 20, 0.6, 0.6); }
  },
  async run(s) {
    const g = s.game, p = g.profile, me = s.actor(CHARACTERS[g.character].model, 0, 5.5, Math.PI), saved = p.friendsWith('saved').length, spare = p.flags.yoshi !== 'killed'; me.moving = { x: 0, z: 0.4, speed: 1.1 };
    p.friendsWith('saved').forEach((f, i) => s.actor(CHARACTERS[f].model, -2.2 + i * 4.2, 9, Math.PI)); const L = epilogueLines(saved, spare ? 'spared' : 'killed'), shots = [{ from: [4.5, 1.8, 6], to: [3.2, 1.6, 4], look: [0, 1.2, 1] }, { from: [-1.8, 1.3, -0.4], to: [-1.5, 1.35, -0.7], look: [0, 1.5, 0.6] }, { from: [0.9, 1.7, 2.6], to: [0.6, 1.6, 2.0], look: [0, 0.8, -1.6] }, { from: [-3.5, 2.4, 5], to: [-2.6, 2.6, 5.6], look: [2, 2.2, -10] }];
    const steps = [{ shot: { from: [7, 3.4, 11], to: [5, 2.4, 8], look: [0, 1.4, -4], dur: 7, fov: 44 } }, { title: '3 MONTHS LATER', dur: 4 }, { wait: 0.6 }]; L.forEach((t, i) => { const q = shots[i % shots.length]; steps.push({ shot: { ...q, dur: 13, fov: 40 } }, { wait: 0.7 }, { who: 'player', say: t, dur: 2 + t.length * 0.058 }, { wait: 0.5 }); }); steps.push({ shot: { from: [0, 1.4, 1.2], to: [0, 3.4, 7], look: [0, 0.8, -1.6], lookTo: [0, 3, -12], dur: 9, fov: 46 } }, { wait: 4 }, { fade: 'out', dur: 3 }, { wait: 1 });
    await s.cutscene(steps); p.achieve('rebuilt'); p.run.done = true; p.save(); g.openUi('credits', creditsFor(p)); await s.until(() => false);
  },
};
export const chapter3 = [assault, lost, fahad, yoshi, outside, epilogue];
