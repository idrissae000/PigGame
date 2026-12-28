import CH from '../../chapters/chapter-02.json';
import CH3 from '../../chapters/chapter-03.json';
import CAST from './cast.json';
import { CHARACTERS } from '../player/abilities.js';
import { readable } from './props.js';

const S = CH.scenes;

export const hq = {
  id: 'hq', chapter: 2, title: 'Resistance HQ', bounds: { x0: -20, z0: -22, x1: 20, z1: 14 }, seed: 41, start: [0, 9.5, 0], noAbility: true, ambience: { drone: 0.35 },
  env: { top: '#0b1016', bottom: '#1a2530', glow: '#2a4a58', fog: '#0d1318', fogDensity: 0.012, hemi: ['#86a4b8', '#2a3036', 0.9], env: 0.7, exposure: 1.6, sat: 0.95 },
  build(s) {
    const L = s.level; L.poolSize = 14;
    L.ground('hull', 0, -4, 40, 36); L.wall('hull', 0, 12, 36, 5, 'x'); L.wall('hull', -18, 0, 24, 5, 'z'); L.wall('hull', 18, 0, 24, 5, 'z'); L.wall('hull', 0, -12, 36, 5, 'x', [[-10, 2.4, 2.4]]); L.roof('hull', 0, 0, 36.4, 24.4, 5);
    for (const z of [-8, 0, 8]) { L.deco('metal', 0, 4.6, z, 36, 0.35, 0.4); for (const x of [-12, 0, 12]) { L.deco('glow:#bfe4ff:2.4', x, 4.5, z, 3.4, 0.06, 0.24); L.light(x, 4.1, z, '#bfe0ff', 42, 16); } }
    for (const x of [-17.7, 17.7]) L.deco('glow:#e2503f:2', x, 0.25, 0, 0.05, 0.05, 23); for (const x of [-8, 8]) for (const z of [-9, 9]) L.box('metal', x, 0, z, 0.8, 5, 0.8);
    // Holo table
    L.cyl('metal', 0, 0, 0.7, 1.5, 1.15, 0.9, { seg: 24 }); L.cyl('glow:#4fd8ff:1.6', 0, 0.9, 0.7, 1.3, 1.3, 0.02, { seg: 32, collide: false }); for (let i = 0; i < 26; i++) { const a = L.rng() * 7, r = L.rng(); L.deco('glow:#2fa8d8:1.2', Math.cos(a) * r, 0.92, 0.7 + Math.sin(a) * r, 0.1 + L.rng() * 0.12, 0.06 + L.rng() * 0.4, 0.1 + L.rng() * 0.12); } L.light(0, 1.7, 0.7, '#4fd8ff', 9, 7);
    for (const x of [-4.5, -2.3, 2.3, 4.5]) { L.desk(x, -10.9, 1.9, 0.8); L.screen(x, 1.05, -11.1, 1.2, 0.7, 0, x > 0 ? '#5fd0c0' : '#e8b64c', 1.1); }
    // The Joker
    L.box('wood', -13, 0, -3, 0.9, 1.05, 6); L.box('metal', -17.4, 0, -3, 0.5, 3.2, 6); for (let i = 0; i < 6; i++) { L.deco('flat:#17191b:0.4:0.7', -17.05, 1.1 + (i % 3) * 0.7, -5 + Math.floor(i / 3) * 2.6, 0.08, 0.14, 1.5); L.deco('wood', -17.05, 1.02 + (i % 3) * 0.7, -4.5 + Math.floor(i / 3) * 2.6, 0.08, 0.18, 0.5); } L.sign('THE JOKER', -17.1, 3.7, -3, 4.4, 0.8, Math.PI / 2, '#b06aff', null, 2.2); L.light(-15, 2.8, -3, '#a050ff', 16, 8); L.crate(-15, 1.3, 1); L.crate(-14, 1.6, 0.7);
    // Trevor.exe
    L.cyl('metal', 9, 0, -9.6, 1.2, 1.3, 0.35); L.cyl('glass', 9, 0.35, -9.6, 1.05, 1.05, 2.5, { collide: false, seg: 24 }); L.cyl('metal', 9, 2.85, -9.6, 1.2, 1.1, 0.3, { collide: false }); L.sign('TREVOR.EXE', 9, 3.75, -11.75, 4, 0.75, 0, '#60ffe8', null, 2); L.light(9, 1.8, -8.4, '#40ffe0', 14, 7); L.desk(11.8, -10, 2, 0.8); ['#6fe0a0', '#ffc93c', '#ff5a4a', '#ee5fa0'].forEach((c, i) => L.cyl(`glow:${c}:1.2`, 11.2 + i * 0.4, 0.8, -10, 0.07, 0.09, 0.26, { collide: false }));
    // John Armor
    L.box('metal', 13, 0, 3, 0.9, 1.05, 5); L.sign('JOHN ARMOR', 17.75, 3.7, 3, 4.6, 0.8, -Math.PI / 2, '#ffd08a', null, 2); L.light(15, 2.8, 3, '#ffb060', 14, 8); for (const z of [1.2, 3, 4.8]) { L.cyl('metal', 17, 0, z, 0.05, 0.2, 1.1, { collide: false }); L.deco('flat:#59616a:0.4:0.6', 17, 1.05, z, 0.3, 0.7, 0.55); }
    // Exit
    L.box('metal', 0, 0, 11.75, 3.4, 3, 0.2); L.deco('hazard', 0, 3, 11.7, 3.8, 0.25, 0.3); L.sign('CITY', 0, 3.55, 11.75, 1.6, 0.5, Math.PI, '#e2503f', null, 2); for (const [x, z] of [[-6, 10.6], [6.4, 10.4], [7.6, 10.7]]) L.crate(x, z, 1.1);
    // Secret room behind the loose panel
    L.deco('hull', -10, 0, -11.93, 2.4, 2.4, 0.1, 0.012); L.sign('MAINTENANCE. NOT A SECRET ROOM.', -10, 2.75, -11.77, 2.6, 0.22, 0, '#8fa0a8'); L.deco('glow:#ff6ad0:1.2', -8.83, 0, -11.86, 0.02, 2.35, 0.02);
    L.room('brick', -10, -16.5, 9, 8.6, 3, { s: [[0, 2.4, 2.4]] }); L.roof('concrete', -10, -16.5, 9.4, 9, 3); L.light(-10, 2.5, -16, '#ff8ad8', 16, 9);
    L.sign('MADE FOR, AND ABOUT,\nTHESE ABSOLUTE PIGS', -10, 2.35, -20.55, 5.4, 0.9, 0, '#ff9ade', null, 1.6); L.sign('OBI  ·  ABDUL  ·  HAMZAH\nSAAD  ·  ABDULLAH  ·  BURGER', -10, 1.35, -20.55, 5.4, 0.8, 0, '#ece4d4'); ['Obi: still cold', 'Abdul: called tails', 'Hamzah: a joke, dawg'].forEach((t, i) => L.sign(t, -14.25, 2.1 - i * 0.5, -16.5, 3, 0.34, Math.PI / 2, '#e8b64c')); ['Saad: 20 rounds', 'Abdullah: excused', 'Burger: ask about Ralph'].forEach((t, i) => L.sign(t, -5.75, 2.1 - i * 0.5, -16.5, 3, 0.34, -Math.PI / 2, '#e8b64c'));
    L.desk(-10, -18.6, 2.4, 0.9); L.screen(-11.2, 0.82, -18.7, 0.5, 0.3, 0, '#ff9ade', 1.2); for (let i = 0; i < 6; i++) L.chair(-12.5 + i, -15 + (i % 2) * 0.7, Math.PI + 0.2 * i);
  },
  async run(s) {
    const g = s.game, p = g.profile, F = p.flags, john = s.actor(CAST.johnhuman, 0, -1.1, 0), A = { 'john human': john }; s.actor(CAST.joker, -14.6, -3, Math.PI / 2); s.actor(CAST.johnarmor, 14.6, 3, -Math.PI / 2);
    const exe = s.actor(CAST.trevorexe, 9, -9.6, 0, 'talk', 0.35); exe.glow.setRGB(0.05, 0.35, 0.33); exe.mat.transparent = true; exe.mat.opacity = 0.7;
    s.interact({ x: -13, z: -3, y: 1.3, r: 2.8, label: 'Trade with the Joker', use: () => g.openUi('joker') }); s.interact({ x: 9, z: -8.9, y: 1.5, r: 2.8, label: 'Talk to Trevor.exe', use: () => g.openUi('trevor') }); s.interact({ x: 13, z: 3, y: 1.3, r: 2.8, label: 'Trade with John Armor', use: () => g.openUi('armor') });
    readable(s, -16.6, 1.4, 0.6, 'Read the Joker’s terminal', CH.notes.hustle, { term: true });
    p.friendsWith('saved').forEach((f, i) => { const a = s.actor(CHARACTERS[f].model, -5.5 + i * 1.6, 6.4 - i, 1.2 + i); s.interact({ x: a.root.position.x, z: a.root.position.z, y: 1.4, r: 2, label: `Talk to ${f}`, use: () => g.seq.bark(s, CH3.hqFriends[f]) }); });
    const refresh = () => { const m = F.m; s.mk && s.unmark(s.mk); s.mk = [0, 2, 4, 6, 7].includes(m) ? s.marker(0, -1.1, 'John Human', 2.2) : s.marker(0, 11.6, 'City'); s.objective({ 0: 'Talk to John Human', 1: 'Gear up, then take the depot northeast', 2: 'Give John Human the base potion', 3: 'Take the C4 to the Piggie Bank, southeast', 4: 'Give John Human the Water of Life', 5: 'Find your friends before time runs out', 6: 'Bring it to John Human', 7: 'Prepare. Tell John Human when you’re ready.' }[m]); };
    const talk = async () => {
      if (s.leave) return; const m = F.m;
      if (m === 0) { s.hooks = { missingLine: async () => { const n = p.friendsWith('missing'); await g.seq.play(s, [{ who: 'John Human', say: CH.missing[n.length].replace('{names}', n.join(' and ')) }]); } }; await s.cutscene(S.briefing, A); p.setFlag('m', 1); }
      else if (m === 2) { await s.cutscene(S.giveBase, A); p.setFlag('m', 3); g.hud.toast('C4 acquired', 'good'); }
      else if (m === 4) { await s.cutscene(S.giveWater, A); p.setFlag('clock', 600); p.setFlag('m', 5); if (!p.addItem('cure2')) g.hud.toast('You are already carrying three Level 2 Cures'); else g.hud.toast('Level 2 Cure', 'good'); }
      else if (m === 6) { await s.cutscene(S.giveHead, A); for (const f of p.friendsWith('missing')) p.run.friends[f] = 'lost'; p.setFlag('m', 7); g.hud.fade(0, 2); g.player.spawn(0, 4.5, 0); await s.cutscene(CH3.scenes.ready, A); }
      else if (m === 7) { await s.cutscene(CH3.scenes.finalPush, A); if (g.seq.picked === 'go') { p.setFlag('final'); s.leave = 'c3_assault'; } }
      else await g.seq.bark(s, [{ who: 'John Human', say: CH.talk[m] }]);
      g.weapons.topUp(0.35); g.checkpoint(0, 5, 0, 'Progress saved'); refresh();
    };
    s.interact({ x: 0, z: -1.1, y: 1.4, r: 3.6, label: 'Talk to John Human', use: talk }); s.interact({ x: 0, z: 11.6, y: 1.5, r: 2.6, label: () => (F.m === 0 ? 'Talk to John Human first' : 'Go out into the city'), use: () => { if (F.m > 0) s.leave = 'city'; else g.audio.play('deny'); } });
    if (F.m === undefined) p.setFlag('m', 0); if (F.m === 0) { g.player.spawn(0, 4.5, 0); await talk(); } else refresh();
    await s.until(() => s.leave); g.audio.play('door'); g.hud.fade(1, 0.5); await s.wait(0.55); return s.leave;
  },
};
