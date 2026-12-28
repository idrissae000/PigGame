import * as THREE from 'three';
import CH from '../../chapters/chapter-02.json';
import CAST from './cast.json';
import { CHARACTERS } from '../player/abilities.js';
import { poster, readable, body } from './props.js';
import { dist2D, pick, rand } from '../engine/utils.js';
import { CITY, dress, height, surface } from './outskirts.js';
import { buildRaids, onRaid, runRaids } from './raids.js';
import { runEvents, runSide } from './side.js';
import { behead, spray } from '../cutscenes/gore.js';

const S = CH.scenes;
/** A playable character part way through turning. */
const PIGGED = (f) => ({ ...CHARACTERS[f].model, snout: true, ears: true, eye: '#ffb04a' });
const SITES = { Saad: [24, -72], Abdullah: [-24, -24], Burger: [24, 24] };
const DOOR = { x: -52.4, z: 72 };
const GENERIC = [[-24, 72], [-24, -72], [-72, 24]]; // the other blocks are the park, the fallen tower and two raid bases

/** Ground-floor room with solid floors above it. */
function hollow(L, m, x, z, w, d, h, gaps) { L.room('brick', x, z, w, d, 4, gaps); L.box(m, x, 4, z, w + 0.4, h - 4, d + 0.4); L.deco('concrete', x, 4, z, w + 0.8, 0.3, d + 0.8); L.deco('concrete', x, h - 0.2, z, w + 0.7, 0.5, d + 0.7); }

function build(s) {
  const L = s.level, r = L.rng, F = ['facadeA', 'facadeB', 'facadeC', 'brick'];
  L.terrain(height, surface); L.skyline(0, 107, 214, 'x', 14, 14, 38); L.skyline(107, 0, 200, 'z', 14, 14, 38);
  // The north and west walls have a gap at the end of every street, out into the hills
  for (const [c, l] of [[-77.5, 45], [-24, 34], [24, 34], [77.5, 45]]) { L.skyline(c, -107, l, 'x', 14, 12, 34); L.skyline(-107, c, l, 'z', 14, 12, 34); } L.building('brick', -107, -107, 14, 14, 20); dress(L); buildRaids(s);
  for (const x of [-72, -24, 24, 72]) for (const z of [-72, -24, 24, 72]) if (!(x === 72 && z === -24) && !(x === -24 && z === 24)) L.box('concrete', x, 0, z, 36, 0.06, 36, { shadow: false });
  for (const a of [-48, 0, 48]) for (let b = -94; b < 95; b += 8) if (Math.abs(((b + 144) % 48) - 0) > 7 && ((b + 144) % 48) < 41) { const flat = (x, z) => !s.world.ground(x, z) && !s.world.ground(x + 1.6, z + 1.6) && !s.world.ground(x - 1.6, z - 1.6); if (flat(a, b)) L.ground('flat:#a89f86:0.9', a, b, 0.16, 3, 0.012); if (flat(b, a)) L.ground('flat:#a89f86:0.9', b, a, 3, 0.16, 0.012); }
  const quad = (cx, cz, skip = []) => { [[-9, -9], [9, -9], [-9, 9], [9, 9]].forEach(([a, b], i) => { if (skip.includes(i)) return; if (r() < 0.14) { L.rubble(cx + a, cz + b, 26, 6, false); L.fire(cx + a, 0.2, cz + b, 1.5); L.wall('brick', cx + a, cz + b - 6, 9, 2 + r() * 3, 'x'); return; } L.building(F[Math.floor(r() * 4)], cx + a, cz + b, 13 + r() * 1.6, 13 + r() * 1.6, 10 + r() * 24); }); };
  GENERIC.forEach(([x, z]) => quad(x, z));
  // HQ entrance
  quad(-72, 72, [1, 3]); L.building('brick', -62, 72, 14, 34, 13, { ruin: false }); L.box('metal', -54.9, 0, 72, 0.3, 2.8, 2.6); L.sign('NO HANDLE. NO ENTRY.', -54.7, 3.25, 72, 2.8, 0.35, Math.PI / 2, '#cfc7b5'); L.light(-53.6, 3.2, 72, '#ff5a40', 14, 9); L.deco('glow:#ff5a40:3', -54.8, 3.7, 72, 0.12, 0.12, 0.5);
  // Mission A: depot
  { const X = 72, Z = -72; L.fence(X, Z - 18, 36, 'x', 3.4); L.fence(X + 18, Z, 36, 'z', 3.4); L.fence(X - 18, Z - 10.5, 15, 'z', 3.4); L.fence(X - 18, Z + 10.5, 15, 'z', 3.4); L.fence(X - 4, Z + 18, 28, 'x', 3.4); L.fence(X + 15.7, Z + 18, 4.6, 'x', 3.4); L.sign('ROYAL SUPPLY DEPOT', X - 18, 4, Z, 6, 0.7, -Math.PI / 2, '#e8b64c', '#1a1610'); L.box('metal', X - 18, 3.6, Z, 0.3, 1.1, 7);
    L.room('metal', 77, -77, 14, 11, 4, { w: [[1, 2.8, 2.8]], s: [[4, 2.6, 2.8]] }); L.roof('metal', 77, -77, 14.4, 11.4, 4); L.light(77, 3.4, -77, '#ffcf8f', 22, 12); L.deco('glow:#ffdca8:3', 77, 3.92, -77, 1.4, 0.06, 0.2); L.box('metal', 81, 0, -79, 1.1, 1, 1.1); L.crate(73, -80.6, 1.2); L.crate(74.4, -80.7, 1); L.crate(82, -73.2, 1.1); L.desk(77, -81.4, 3, 0.8);
    L.watchtower(58.5, -86, 6); L.watchtower(86, -58.6, 6); L.box('rust', 64, 0, -62, 6, 2.6, 2.4); L.box('metal', 66, 0, -84, 2.4, 2.6, 6); L.box('rust', 80, 0, -63, 2.4, 2.6, 6); L.sandbags(60, -72, 5, 'z'); L.car(67.5, -73, 'z', '#2a3126'); L.barrel(62, -78, true); L.lamp(57, -66, true, 1); L.lamp(88, -70, true, -1); }
  // Mission B: Piggie Bank
  { L.room('concrete', 72, 72, 30, 26, 7, { w: [[0, 4.4, 3.6]] }, 0.6); L.roof('concrete', 72, 72, 31, 27, 7, 0.6); L.box('concrete', 72, 7.6, 72, 26, 4, 22); for (const z of [62, 67.5, 76.5, 82]) L.cyl('concrete', 55.6, 0, z, 0.55, 0.65, 7, { seg: 16 }); L.box('concrete', 55.6, 7, 72, 2.4, 1.2, 25); L.sign('PIGGIE BANK', 54.35, 7.6, 72, 11, 1.3, -Math.PI / 2, '#e8b64c', '#17130e', 1.3);
    L.ground('tile', 72, 72, 29.4, 25.4, 0.075); L.wall('concrete', 78, 72, 25.4, 7, 'z', [[0, 3, 3]], 1); for (const z of [63, 81]) L.box('wood', 68, 0, z, 1, 1.1, 8); L.box('wood', 66, 0, 72, 1, 1.1, 5); for (const [x, z] of [[62, 64], [62, 80], [73, 66], [73, 78]]) L.cyl('concrete', x, 0, z, 0.5, 0.5, 7); L.desk(74, 72 + 9, 2, 0.8);
    for (const [x, z] of [[64, 72], [73, 72]]) L.light(x, 5.4, z, '#ffd9a0', 34, 17); L.light(83, 4, 72, '#7ad0ff', 26, 12); L.cyl('metal', 83, 0, 72, 0.5, 0.7, 1, { seg: 16 }); for (let i = 0; i < 10; i++) L.box('flat:#b8503c:0.5', 81 + (i % 5) * 1.1, 0, i < 5 ? 61 : 82.6, 0.9, 0.5 + r() * 1.1, 1.4); s.vault = L.dynBox('metal', 78, 0, 72, 0.8, 3, 3); }
  // Friend sites (open lots)
  { const [x, z] = SITES.Saad; for (const [a, b, c, u] of [[-12, -11, '#50606a'], [-6, -11, '#6a3a30', 1], [6, -12, '#7a7466'], [12, -10, '#39424a', 1], [-11, 11, '#5a4a38'], [10, 12, '#4a5a4a']]) L.car(x + a, z + b, 'z', c, !!u); L.box('rust', x, 0, z - 3.6, 8, 2.8, 0.3); L.box('rust', x - 4, 0, z - 1.4, 0.3, 2.8, 4.6); L.box('rust', x + 4, 0, z - 1.4, 0.3, 2.8, 4.6); L.roof('rust', x, z - 1.4, 8.3, 4.8, 2.8, 0.2); L.sign('LONG STAY PARKING', x, 3.3, z + 1, 5, 0.6, 0, '#cfc7b5', '#1a1814'); L.lamp(x - 8, z + 5, true, 1); L.light(x, 2.2, z, '#ff9a5a', 12, 8, { flicker: 0.2 }); }
  { const [x, z] = SITES.Abdullah; for (const [a, b] of [[-11, -10], [-3, -12], [8, -10], [-12, 5], [11, 4], [-4, 12], [7, 12]]) { L.box('wood', x + a, 0, z + b, 3.6, 0.9, 1.4); for (const q of [-1.7, 1.7]) L.deco('wood', x + a + q, 0, z + b, 0.1, 2.5, 0.1); L.box(['flat:#7a3a30:0.95', 'flat:#3a5a4a:0.95', 'flat:#a8894a:0.95'][Math.floor(r() * 3)], x + a, 2.4, z + b, 4, 0.08, 2.4, { rot: [0.12, 0, 0], collide: false }); } L.cyl('concrete', x, 0, z - 2.4, 1.5, 1.7, 0.8); L.sign('OLD MARKET', x, 4, z + 17.6, 6, 0.9, 0, '#e8b64c', '#1a1610'); for (const q of [-3.4, 3.4]) L.box('metal', x + q, 0, z + 17.6, 0.2, 4.4, 0.2); L.lamp(x + 6, z - 4, true, -1); L.fire(x + 11, 1, z + 4, 1); L.rubble(x - 12, z + 13, 12, 2.4); }
  { const [x, z] = SITES.Burger; L.room('tile', x, z - 2, 16, 11, 4, { s: [[0, 3, 2.8]] }); L.roof('concrete', x, z - 2, 16.6, 11.6, 4); L.sign('BURGERS', x, 5.2, z + 3.6, 8, 1.5, 0, '#ff6a40', null, 2.4); L.box('metal', x, 4.3, z + 3.4, 9, 0.2, 0.3); L.light(x, 3.4, z - 2, '#ffd0a0', 22, 12); L.light(x, 5, z + 5.5, '#ff6a40', 20, 11); L.box('wood', x + 2, 0, z - 5, 9, 1.1, 0.9); for (const a of [-5.5, -2]) { L.desk(x + a, z - 0.5, 1.6, 1); L.chair(x + a, z + 0.8, Math.PI); L.chair(x + a, z - 1.8, 0); } L.car(x - 12, z + 11, 'x', '#a8322a'); L.car(x + 10, z + 11, 'x', '#4a5a63', true); L.sign('MENU: BACON CHEESEBURGER\n(DISCONTINUED)', x + 2, 2.9, z - 7.2, 4.4, 0.8, 0, '#ece4d4', '#241a14'); }
  // Bunker ruins
  { const x = -72, z = -72; L.rubble(x - 6, z - 6, 40, 7, false); L.rubble(x + 7, z + 6, 30, 6, false); L.wall('concrete', x, z - 5, 12, 2.4, 'x', [[2, 3, 2]]); L.wall('concrete', x - 6, z, 9, 1.6, 'z'); L.wall('concrete', x + 6, z + 1.5, 5, 2.8, 'z'); L.desk(x - 3.4, z - 3.6, 2, 0.8); L.deco('metal', x - 3.4, 0.8, z - 3.7, 0.7, 0.4, 0.4); L.deco('glow:#ff4030:3', x - 3.15, 0.95, z - 3.48, 0.05, 0.05, 0.02); L.fire(x + 3, 0.2, z + 2, 1.6, true); L.fire(x - 10, 0.2, z + 9, 1.3); L.light(x - 3.4, 1.6, z - 3, '#ff6040', 5, 5, { flicker: 0.5 }); }
  // John Pork's shrine, down an alley
  { quad(-72, -24); const x = -72, z = -24; for (const [a, b, h] of [[-0.6, -1.4, 0.2], [-0.3, -1.6, 0.28], [0.1, -1.5, 0.16], [0.45, -1.62, 0.24], [0.7, -1.4, 0.14]]) { L.cyl('flat:#e8dfc8:0.8', x + a, 0.06, z + b, 0.05, 0.05, h, { collide: false }); L.deco('glow:#ffb050:4', x + a, 0.07 + h, z + b, 0.025, 0.06, 0.025); } L.light(x, 0.8, z - 1.3, '#ffa050', 9, 7, { flicker: 0.25 }); L.box('metal', x, 0, z - 2.1, 2.4, 1.3, 0.5); L.sign('HE OPENED THE DOOR', x, 1.0, z - 1.83, 2.1, 0.32, 0, '#ece4d4'); L.deco('flat:#7a2430:0.9', x + 0.1, 0.07, z - 1.15, 0.3, 0.05, 0.18); }
  // Hidden rooms
  { const x = 24, z = -24; quad(x, z, [0, 3]); hollow(L, 'facadeB', x - 9, z - 9, 14, 14, 22, { e: [[3, 2.6, 2.6]] }); hollow(L, 'facadeA', x + 9, z + 9, 14, 14, 26, { w: [[-3, 2.6, 2.6]] });
    L.light(x - 9, 3.2, z - 9, '#ff9a6a', 18, 12); L.sign('THE PIGS', x - 9, 2.9, z - 15.75, 8, 1.5, 0, '#e2503f'); L.sign('OBI IS COLD   ABDUL CALLED TAILS\nHAMZAH IS THE JOKE   SAAD HAS THE HOSE\nABDULLAH: EXCUSE YOU   BURGER WANTS A HORSE', x - 9, 1.4, z - 15.75, 9.5, 1.5, 0, '#ece4d4'); L.sign('WE CALLED EACH OTHER PIGS\nBEFORE IT WAS THE LAW', x - 15.75, 1.9, z - 9, 7, 1.3, Math.PI / 2, '#e8b64c'); L.barrel(x - 13, z - 4, true);
    L.light(x + 9, 3.3, z + 9, '#d8e4ff', 14, 11); L.chair(x + 8, z + 8, 2.6); L.chair(x + 9.6, z + 7.6, 3.4); L.chair(x + 8.9, z + 9.6, 0.3); }
  // Street dressing
  for (const [x, z, a, c, u] of [[-3, 60, 'z', '#5a4a48', 1], [2.5, 30, 'z', '#48586a'], [-46, 40, 'z', '#6a5f4a'], [50, 40, 'z', '#5c3230', 1], [30, 50, 'x', '#39424a'], [-20, 46, 'x', '#7a7466', 1], [-30, -48, 'x', '#50565c'], [20, -46, 'x', '#6a2f2a', 1], [46, -30, 'z', '#44505a'], [-50, -20, 'z', '#5a5a4a', 1], [3, -80, 'z', '#605040'], [-70, 0, 'x', '#3a4a5a', 1], [70, 2, 'x', '#7a6a5a'], [-3, -14, 'z', '#4a4a50'], [30, 1, 'x', '#6a4a40', 1]]) L.car(x, z, a, c, !!u);
  for (const [x, z, on] of [[-43, 60, 1], [-43, 84], [5.4, 50, 1], [-5.4, 10, 1], [5.4, -12, 1], [-43, 6, 1], [43, 5.4, 1], [43, -43, 1], [-43, -44, 1], [5.4, -60], [-5.4, -90, 1], [43, 60, 1], [-60, 43, 1], [60, 43], [-90, -5, 1], [88, -5, 1]]) L.lamp(x, z, !!on, x % 2 ? 1 : -1);
  for (const [x, z] of [[-48, 52], [0, 0], [48, -8], [-8, -48], [49, 94], [-93, -44], [94, 46], [0, 92]]) { L.barrel(x + 3, z + 2.4, true); L.sandbags(x - 1, z + 3.4, 4); } for (const [x, z] of [[-40, 48], [12, 47], [44, 14], [-44, -60], [2, -30], [60, -46], [-60, 2], [90, 20]]) L.rubble(x, z, 12, 2);
  for (const [x, z] of [[-41, 50], [4.8, 4.8], [43, 44], [-5, -44], [44, -52]]) L.speaker(x, 6.5, z);
  poster(s, 'p06', -54.88, 79, Math.PI / 2, 1.8); L.box('concrete', -40.4, 0, 6.4, 0.3, 3, 2.4); poster(s, 'p07', -40.57, 6.4, -Math.PI / 2); poster(s, 'p08', 56.67, 60.5, -Math.PI / 2, 1.9); L.box('concrete', 7, 0, -53, 2.4, 3, 0.3); poster(s, 'p09', 7, -52.8, 0); poster(s, 'p10', 69.77, -78.4, -Math.PI / 2, 1.9);
}

export const city = {
  id: 'city', chapter: 2, title: 'The City', bounds: CITY, seed: 77, rain: true, paTier: 2, start: [DOOR.x + 2.4, DOOR.z, -Math.PI / 2], ambience: { rain: 0.8, wind: 0.5, drone: 0.4 }, build,
  env: { top: '#3c434d', bottom: '#7b8084', glow: '#8a7a6c', clouds: 1, fog: '#5c6268', fogDensity: 0.0175, sun: { color: '#d8dde8', intensity: 1.9, dir: [0.45, 0.8, -0.3] }, hemi: ['#a4aebb', '#4c4843', 1.05], env: 0.8, exposure: 1.3, sat: 0.7 },
  async run(s) {
    const g = s.game, p = g.profile, F = p.flags, R = p.run, P = g.player, say = (line, who = 'John Human') => g.seq.bark(s, [{ who, say: line }]).catch(() => {}), late = F.m >= 7;
    if (late) this.paTier = 3; else this.paTier = 2; runRaids(s); runSide(s, DOOR); runEvents(s);
    s.interact({ ...DOOR, y: 1.5, r: 2.8, label: 'Enter the HQ', use: () => { s.leave = 'hq'; } });
    if (!R.broadcasts.includes('ch2')) s.wait(12).then(() => g.propaganda.scripted(s, 'ch2')).catch(() => {});

    // ---- easter eggs ----
    readable(s, -75.4, 1, -75.6, 'Listen to the transceiver', CH.notes.trevor, { term: true, after: () => p.achieve('trevor') });
    s.interact({ x: -72, y: 0.4, z: -25.2, r: 2.4, label: 'Look closer', use: async () => { await g.readNote(CH.notes.shrine.title, CH.notes.shrine.text); if (!F.shrine) { p.setFlag('shrine'); await g.seq.bark(s, CH.shrineLine); } } });
    s.interact({ x: 33, y: 0.8, z: -15, r: 2.6, once: true, label: 'Three chairs', use: () => g.seq.bark(s, CH.chairs) }); s.interact({ x: 15, y: 1.8, z: -39.4, r: 3, once: true, label: 'Read the wall', use: () => g.seq.bark(s, CH.wall) });
    if (F.m < 5) for (const [f, x, z] of [['Saad', 7, -41], ['Abdullah', -41, -7], ['Burger', 41, 7]]) if (R.friends[f]) { const l = CH.friends[f].log; readable(s, x, 0.6, z, 'Play the voice recorder', { title: l.title, text: g.seq.text(l.text) }, { after: () => { if (!R.logs.includes(f)) { R.logs.push(f); p.save(); } } }); s.level.panel(x, 0.35, z, 0.35, 0.5, rand(6), (c, w, h) => { c.fillStyle = '#1a1a1c'; c.fillRect(0, 0, w, h); c.fillStyle = '#ff5040'; c.fillRect(w * 0.7, h * 0.1, w * 0.15, h * 0.1); c.fillStyle = '#8a9a9a'; c.fillRect(w * 0.15, h * 0.35, w * 0.7, h * 0.3); }, { glow: 1.6 }); }

    // ---- scenery bodies, curable civilians ----
    for (const [x, z, y] of [[-46, 66, 1], [6, 62, 2], [-12, 47, 4], [40, 48, 5], [-49, -4, 0.4], [2, -20, 3], [49, -60, 2]]) body(s, { ...CAST.civilian, shirt: pick(['#5d6a72', '#6a4a42', '#4a5a42', '#7a6a4a']) }, x, z, y);
    for (const [x, z] of [[-41, 78], [-7, 40], [7, 14], [41, -8], [-41, -40], [-60, 41], [60, 7], [8, -88]]) s.spawn('early', x, z);

    // ---- garrisons ----
    const U = (t, x, z, tag, o) => s.spawn(t, x, z, { unaware: true, tag, ...o }), full = F.m <= 1, bank = F.m <= 3;
    U('guard', 60, -76, 'A', { patrol: [{ x: 58, z: -70, wait: 2 }, { x: 62, z: -82, wait: 2 }] }); U('guard', 72, -66, 'A', { patrol: [{ x: 72, z: -67 }, { x: 86, z: -68, wait: 2 }, { x: 87, z: -84 }, { x: 71, z: -86, wait: 2 }] });
    if (full) { U('guard', 67, -76, 'A', { stationary: true, yaw: -Math.PI / 2 }); U('guard', 77, -74, 'A', { patrol: [{ x: 73, z: -76, wait: 3 }, { x: 80, z: -75, wait: 3 }] }); U('sniper', 58.5, -86, 'A', { stationary: true, y: 6.2, yaw: 0.5, sweep: 0.8 }); U('sniper', 86, -58.6, 'A', { stationary: true, y: 6.2, yaw: -2.2, sweep: 0.9 }); U('brute', 84, -80, 'A', { yaw: -1.6 }); }
    U('guard', 52.5, 66, 'B', { patrol: [{ x: 52.5, z: 62, wait: 2 }, { x: 52.5, z: 82, wait: 2 }] }); U('guard', 63, 72, 'B', { yaw: -1.6 });
    if (bank) { U('guard', 52, 79, 'B', { yaw: -1.2 }); U('guard', 70, 63, 'B', { patrol: [{ x: 70, z: 62 }, { x: 64, z: 82, wait: 2 }] }); U('guard', 71, 80, 'B', { yaw: -1.6 }); U('guard', 75.6, 69, 'B', { stationary: true, yaw: -1.6 }); U('brute', 75, 74.5, 'B', { yaw: -1.6 }); U('brute', 64, 66, 'B', { yaw: -1.4 }); U('sniper', 57.6, 72, 'B', { stationary: true, y: 7.65, yaw: -1.57, sweep: 0.8 }); }

    // ---- roaming population, scaled by level and progress ----
    // The streets are kept full around the player. Most shamble about until they see or hear something; a few packs hunt.
    const streets = late ? ['mid', 'mid', 'mid', 'mid', 'late', 'late', 'guard'] : ['mid', 'mid', 'mid', 'mid', 'mid', 'late'];
    const hunters = late ? ['late', 'mid', 'mid', 'guard', 'guard', 'brute', 'sniper'] : F.m >= 3 ? ['mid', 'mid', 'mid', 'late', 'guard', 'guard', 'brute'] : ['mid', 'mid', 'mid', 'late', 'guard'];
    const crowd = late ? 54 : F.m >= 3 ? 50 : 44, look = new THREE.Vector3();
    /** One pack at a random open spot, off mission ground and never where the player would see it appear. */
    const pack = (min, max, hunt) => {
      for (let i = 0; i < 14; i++) {
        const a = rand(6.28), d = rand(min, max), x = P.pos.x + Math.cos(a) * d, z = P.pos.z + Math.sin(a) * d;
        if (x > 96 || z > 96 || x < -196 || z < -196 || onRaid(x, z) || !s.world.isFree(x, z) || (x > 52 && z < -52) || (x > 52 && z > 56) || dist2D({ x, z }, DOOR) < 20 || (s.quiet && dist2D({ x, z }, s.quiet) < 38)) continue; // nobody new wanders into a rescue
        if (s.time > 1 && P.dir(look).x * Math.cos(a) + look.z * Math.sin(a) > 0.1 && g.world.sees({ x, y: g.world.ground(x, z) + 1.6, z }, P.eye())) continue;
        s.horde(hunt ? hunters : streets, hunt ? 2 + Math.floor(rand(3)) : 3 + Math.floor(rand(4)), x, z, 5, hunt ? { tag: 'roam' } : { tag: 'roam', unaware: true, wander: true }); return;
      }
    };
    for (let i = 0; i < 40 && s.hostiles('roam').length < crowd; i++) pack(20, 72, false);
    let spawnT = 6, huntT = 15;
    s.onTick((dt) => {
      if (g.cinematic) return; huntT -= dt; if ((spawnT -= dt) > 0) return; spawnT = 0.8;
      for (const e of s.hostiles('roam')) if (dist2D(e.pos, P.pos) > 85) { e.corpseT = -1; e.dead = true; e.releaseToken(); }
      const roam = s.hostiles('roam');
      // City already full: the nearest wanderers catch the player's scent instead, so keeping quiet is never a safe place to stand.
      if (roam.length >= crowd) { if (huntT <= 0 && dist2D(P.pos, DOOR) > 16 && roam.filter((e) => e.alert).length < 14) { huntT = 12; roam.filter((e) => !e.alert).sort((p, q) => dist2D(p.pos, P.pos) - dist2D(q.pos, P.pos)).slice(0, 4).forEach((e) => e.setAlert(false)); } return; }
      const hunt = huntT <= 0 && dist2D(P.pos, DOOR) > 16 && roam.filter((e) => e.alert).length < 14; if (hunt) huntT = 12; pack(hunt ? 30 : 38, hunt ? 48 : 72, hunt);
    });

    // Whoever was sacrificed is still lying where it happened.
    for (const f of p.friendsWith('sacrificed')) { const [x, z] = SITES[f]; behead(s, s.actor(PIGGED(f), x, f === 'Burger' ? z - 3.2 : z - 1.2, 0, 'felled'), { done: true }); }

    // ---- missions ----
    const home = (t) => { s.objective(t); s.marker(DOOR.x, DOOR.z, 'HQ'); };
    if (F.m === 1) this.missionA(s, home).catch(() => {}); else if (F.m === 3) this.missionB(s, home).catch(() => {});
    else if (F.m === 5 || F.m === 6) this.friends(s, home, say); else home(late ? 'Prepare for the final push. Return to John Human when ready.' : 'Return to the HQ');
    if (F.m > 3) s.vault.open();
    if (F.m !== 3 && F.m < 3) s.interact({ x: 77.4, y: 1.5, z: 72, r: 2.6, label: 'Vault door. You need explosives.', use: () => g.audio.play('deny') });
    s.wait(35).then(() => say(CH.radio.roam[F.m > 2 ? 1 : 0].replace('John Human: ', ''))).catch(() => {});
    await s.until(() => s.leave); g.audio.play('door'); g.hud.fade(1, 0.4); await s.wait(0.45); return 'hq';
  },

  async missionA(s, home) {
    const g = s.game, p = g.profile; s.objective('Retrieve the base potion from the depot. Quiet or loud.');
    const glow = potion(s, 81, 1.0, -79, '#5aa8ff');
    s.until(() => dist2D(g.player.pos, { x: 54, z: -72 }) < 34).then(() => g.checkpoint(46, -56, -0.9)).catch(() => {});
    await s.waitInteract({ x: 81, y: 1.2, z: -79, r: 2.6, label: 'Take the base potion', markerLabel: 'Base potion' });
    glow.visible = false; g.audio.play('alarm'); p.setFlag('m', 2); p.run.at = { x: 47, z: -56, yaw: 0.8 }; p.save(); g.hud.warn('ALARM'); s.wait(2.5).then(() => g.hud.warn('')).catch(() => {});
    for (const e of s.hostiles('A')) e.setAlert(); g.audio.ambient({ rain: 0.8, tension: 1, drone: 0.6 }); g.seq.bark(s, S.gotBase).catch(() => {});
    for (const [t, x, z] of [['guard', 56, -70], ['guard', 56, -74], ['guard', 62, -58], ['brute', 58, -72]]) s.spawn(t, x, z, { tag: 'A' });
    home('Fight your way out. Return to the HQ.'); await s.until(() => dist2D(g.player.pos, { x: 72, z: -72 }) > 40); g.hud.toast('Clear of the depot', 'good'); g.audio.ambient(this.ambience);
  },
  async missionB(s, home) {
    const g = s.game, p = g.profile, P = g.player; s.objective('Get the C4 to the vault in the Piggie Bank');
    s.until(() => dist2D(P.pos, { x: 54, z: 72 }) < 30).then(() => g.checkpoint(44, 50, -2.4)).catch(() => {});
    await s.waitInteract({ x: 77.4, y: 1.4, z: 72, r: 2.8, label: 'Plant the C4', markerLabel: 'Vault' }); g.audio.play('block');
    const c4 = potion(s, 77.45, 1.4, 72, '#ff3020', 0.3); for (let i = 5; i > 0; i--) { g.hud.warn(`C4: ${i}. GET BACK.`); g.audio.play('empty'); c4.visible = !c4.visible; await s.wait(1); } g.hud.warn('');
    c4.visible = false; const d = Math.hypot(P.pos.x - 77.5, P.pos.z - 72); g.explode(P.pos.clone().set(77, 1.5, 72), 6, 3000, {}); s.vault.open(); if (d < 5) P.takeDamage(350, { from: P.pos.clone().set(77, 1, 72), unblockable: true, parryable: false });
    for (const e of s.hostiles('B')) e.setAlert(); g.audio.ambient({ rain: 0.6, tension: 1, drone: 0.6 }); s.objective('Take the Water of Life'); const w = potion(s, 83, 1.0, 72, '#a8f0ff');
    await s.waitInteract({ x: 83, y: 1.2, z: 72, r: 2.6, label: 'Take the Water of Life', markerLabel: 'Water of Life' }); w.visible = false; p.setFlag('m', 4); p.run.at = { x: 45, z: 60, yaw: 1.2 }; p.save(); p.addBacon(400); g.hud.toast('Vault bacon +400', 'good'); g.audio.play('alarm');
    g.seq.bark(s, S.gotWater).catch(() => {}); for (const [t, x, z] of [['guard', 52, 70], ['guard', 52, 74], ['guard', 58, 64], ['brute', 60, 72], ['brute', 56, 78]]) s.spawn(t, x, z, { tag: 'B' });
    home('Fight your way out. Return to the HQ.'); await s.until(() => dist2D(P.pos, { x: 72, z: 72 }) > 34); g.audio.ambient(this.ambience);
  },

  friends(s, home, say) {
    const g = s.game, p = g.profile, F = p.flags, R = p.run, st = {};
    const left = () => p.friendsWith('missing'), done = () => p.friendsWith('sacrificed').length > 0;
    const goal = () => { if (done()) home(left().length && F.clock > 0 ? 'Bring it to John Human, or save who’s left first' : 'Bring it to John Human'); else s.objective(F.clock > 0 ? 'Reach your friends. One has to be the one.' : 'They’ve turned. One still has to be the one.'); };
    if (F.clock > 0) s.onTick((dt) => { if (g.cinematic || !left().length) return; F.clock -= dt; const c = Math.max(0, F.clock); g.hud.wave(c > 0 ? `${Math.floor(c / 60)}:${String(Math.floor(c % 60)).padStart(2, '0')}` : ''); if (c <= 0 && !s.expired) { s.expired = true; g.audio.play('siren'); say(CH.radio.expired.replace('John Human: ', '')); goal(); for (const f of left()) st[f].a.pose = 'heave'; } });
    for (const f of left()) {
      const [x, z] = SITES[f], fz = f === 'Burger' ? z - 3.2 : z - 1.2, o = st[f] = { a: s.actor(PIGGED(f), x, fz, 0, F.clock > 0 ? 'kneel' : 'heave'), m: s.marker(x, fz, f, 1.9, '#7fd3e0') };
      s.until(() => dist2D(g.player.pos, { x, z }) < 26).then(async () => { g.checkpoint(...({ Saad: [24, -49, 0], Abdullah: [-24, 0, 0], Burger: [24, 47, 0] }[f])); g.hud.toast(`Pigs are guarding ${f}`); for (const [t, a, b] of [['guard', -6, 7], ['guard', 6, 7], ['mid', -9, 3], ['mid', 9, 3], ['brute', 0, 9]]) s.spawn(t, x + a, z + b, { tag: f }); s.quiet = { x, z }; let near = true; await s.clearArea(`Kill the pigs guarding ${f}`, f, [], { show: () => { const n = dist2D(g.player.pos, { x, z }) < 40; if (near && !n) goal(); near = n; return n; } }); s.quiet = null; goal(); if (o.gone) return; g.audio.play('level'); o.it = s.interact({ x, z: fz, y: 1, r: 2.8, label: `Go to ${f}`, use: () => o.on && this.meet(s, f, o, goal) }); o.on = true; }).catch(() => {});
    }
    goal();
  },
  /** Two blows with a cleaver, on camera. The body stays in the city for good; the head is what John Human needs. */
  async execution(s, f, body, lines, stand, turned) {
    const g = s.game, k = f.toLowerCase(), { x, z } = body.root.position, sx = s.world.isFree(x - 1.12, z + 0.45) ? -1 : 1, neck = [x, z + 0.45], hit = [x + sx * 1.12, z + 0.45]; let head = null;
    const at = () => body.bones.head.getWorldPosition(g.player.pos.clone()), strike = [{ sfx: 'swing' }, { pose: { actor: 'player', pose: 'chop', blend: 26 } }, { wait: 0.1 }];
    s.hooks = {
      cut1: () => { const p = at(); g.audio.play('slash'); g.fx.blood(p, { x: -sx, y: 0.5, z: 0.3 }, 26); spray(s, p, { x: -sx * 0.8, y: 0.9, z: 0.5 }, 45, 3.2); spray(s, p, { x: sx * 0.6, y: 0.8, z: 0.1 }, 18, 2.6); body.pose = 'cut'; body.blend = 22; body.flash(); let t = 0; const off = s.onTick((dt) => { t += dt; if (head || t > 4) return off(); spray(s, at(), { x: -sx * 0.5, y: 0.8, z: 0.4 }, 2, 2 + Math.sin(t * 20)); }); },
      cut2: () => { head = behead(s, body, { dir: [-sx * 0.55, 0.85] }); },
      take: () => { if (head) head.visible = false; },
    };
    await s.cutscene([{ stand: { ...stand.stand, gun: 'cleaver' } }, { shot: { orbit: { c: [x, 1.2, z], r: [2.6, 1.7], a: [38, 8], h: [0.5, 0.1] }, look: [x, turned ? 1.5 : 1.12, z], dur: 14, fov: 38 } }, ...lines, { wait: 0.8 }, { who: 'player', say: 'Close your eyes.' }, { pose: { actor: k, pose: 'bow', blend: 4 } },
      { shot: { from: [x - sx * 1.5, 1.35, z + 3.1], to: [x - sx * 1.2, 1.25, z + 2.8], look: [x + sx * 0.4, 1.05, z + 0.35], dur: 7, fov: 46, hold: true } }, { move: { actor: 'player', to: hit, speed: 1.5, wait: true } }, { face: { actor: 'player', at: neck } }, { wait: 0.9 },
      { sfx: 'heart' }, { pose: { actor: 'player', pose: 'raise', blend: 5 } }, { wait: 1.5 }, ...strike, { call: 'cut1' }, { shake: 0.6 }, { wait: 0.65 },
      { shot: { from: [x - sx * 1.25, 1.3, z + 1.75], to: [x - sx * 1.15, 1.2, z + 1.6], look: [x + sx * 0.05, 0.98, z + 0.4], dur: 3, fov: 40, hold: true } }, { pose: { actor: 'player', pose: 'raise', blend: 8 } }, { wait: 0.8 }, ...strike, { call: 'cut2' }, { shake: 1 }, { wait: 1.5 },
      { shot: { from: [x - sx * 1.9, 0.42, z + 3.3], to: [x - sx * 1.7, 0.5, z + 2.9], look: [x - sx * 0.2, 0.45, z + 0.7], dur: 6, fov: 48, hold: true } }, { pose: { actor: 'player', pose: 'idle', blend: 3 } }, { wait: 2.6 },
      { shot: { orbit: { c: [x, 0.3, z + 0.7], r: [2.5, 2.0], a: [-sx * 60, -sx * 20], h: [1.5, 1.9] }, look: [x, 0.2, z + 0.7], dur: 9, fov: 44, hold: true } }, { wait: 1 }, { who: 'player', say: "I'm sorry. I'm sorry. I'm sorry." }, { wait: 1.6 }, { fade: 'out', dur: 1.2 }, { call: 'take' }, { wait: 0.8 }, { fade: 'in', dur: 1.6 }], { [k]: body });
  },
  /** The choice: cure, sacrifice, or walk away. */
  async meet(s, f, o, goal) {
    const g = s.game, p = g.profile, F = p.flags, R = p.run, D = CH.friends[f], a = o.a.root.position, first = !o.met; o.met = true;
    const missing = p.friendsWith('missing').length, sac = p.friendsWith('sacrificed').length > 0, n = p.item('cure2'), turned = !(F.clock > 0), only = missing === 1 && !sac;
    const cure = turned ? 'Cure them (too late)' : only ? 'Cure them (they are the last one left)' : n ? `Cure them (Level 2 Cure, ${n} held)` : 'Cure them (no Level 2 Cure held)';
    const opts = [{ text: cure, value: 'cure' }]; if (!sac) opts.push({ text: `Sacrifice ${f}`, value: 'sacrifice' }); opts.push({ text: 'Not yet', value: 'leave' });
    o.on = false; g.player.crouched = false;
    const stand = { stand: { at: [a.x - 0.6, a.z + 2.2], face: [a.x, a.z] } };
    await s.cutscene([stand, { shot: { from: [a.x + 0.7, 1.35, a.z + 1.9], to: [a.x + 0.4, 1.25, a.z + 1.6], look: [a.x, turned ? 1.5 : 1.12, a.z], dur: 10, fov: 42 } }, ...(first && !turned ? D.find : []), ...(turned ? [{ sfx: 'grunt' }, { who: 'player', say: `${f}? Can you hear me?` }, { wait: 1 }] : []), { choice: { prompt: f, options: opts } }], { [f.toLowerCase()]: o.a });
    const c = g.seq.picked;
    if (c === 'cure') {
      if (turned || only || !p.useItem('cure2')) { g.audio.play('deny'); g.hud.toast(turned ? 'They are too far gone to cure' : only ? 'John Human needs one. This is the last one.' : 'You need a Level 2 Cure. Trevor.exe sells them.', 'bad'); o.on = true; return; }
      g.audio.play('drink'); o.gone = true; o.it.on = false; s.unmark(o.m); R.friends[f] = 'saved'; p.unlockFriend(f); p.addXp(100); const saved = p.friendsWith('saved').length; if (saved >= 2) { p.twoSaved = true; p.achieve('savior'); } p.save();
      // The change happens on camera, inside the glow of the cure.
      let h = null; const A = { f: o.a, [f.toLowerCase()]: o.a }, x = a.x, z = a.z, glow = (n) => g.fx.burst({ x, y: 1, z }, n, { speed: 1.5, g: -1, color: [0.4, 2, 0.9], life: 1.2, size: 0.09 });
      s.hooks = { glow: () => glow(30), change: () => { glow(40); for (let i = 0; i < 16; i++) g.fx.smoke.add({ x: x + rand(-0.35, 0.35), y: rand(0.3, 1.5), z: z + rand(-0.1, 0.4), vy: 0.5, life: 1.1, s0: 0.7, s1: 1.3, r: 0.6, gr: 0.95, b: 0.78, a: 0.5 }); h = s.actor(CHARACTERS[f].model, x, z, o.a.root.rotation.y, 'kneel'); s.removeActor(o.a); A.f = A[f.toLowerCase()] = h; } };
      await s.cutscene([{ shot: { from: [a.x + 0.7, 1.4, a.z + 2], look: [a.x, 1.3, a.z], dur: 1, fov: 42 } }, { call: 'glow' }, { wait: 0.7 }, { call: 'change' }, { wait: 1.3 }, { pose: { actor: 'f', pose: 'idle', blend: 4 } }, { wait: 1 }, ...D.cured, { fade: 'out', dur: 0.8 }], A); s.removeActor(h); g.hud.fade(0, 1); g.hud.toast(`${f} saved`, 'good'); g.checkpoint(g.player.pos.x, g.player.pos.z, g.player.yaw);
    } else if (c === 'sacrifice') {
      const lines = turned ? [{ who: 'player', say: `I don't know if you can hear me, ${f}. It's for everyone. I'm sorry it's you.` }] : D.farewell;
      await this.execution(s, f, o.a, lines, stand, turned);
      o.gone = true; o.it.on = false; s.unmark(o.m); R.friends[f] = 'sacrificed'; p.setFlag('m', 6); p.achieve('hard_choice'); g.checkpoint(g.player.pos.x, g.player.pos.z, g.player.yaw);
    } else o.on = true;
    goal();
  },
};
/** Small glowing quest item. */
export function potion(s, x, y, z, color, size = 1) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.09 * size, 0.12 * size, 0.36 * size, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.6) })); m.position.set(x, y + 0.18 * size, z); s.group.add(m); s.level.owned.push(m.material, m.geometry); return m; }
