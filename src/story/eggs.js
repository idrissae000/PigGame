import * as THREE from 'three';
import DATA from './eggs.json';

/* Easter eggs. Each one is a line in eggs.json: where it is, what it looks like and what it does.
   Finding one is saved to the account. The five rubber pigs and the full set each have an achievement. */
export const EGGS = Object.entries(DATA).flatMap(([stage, list]) => list.map((e) => ({ ...e, stage })));
const PIGS = EGGS.filter((e) => e.kind === 'pig').length;

function rubberPig(s, e) {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: '#ff8fb0', roughness: 0.3, emissive: '#5a1c30' }), k = new THREE.MeshStandardMaterial({ color: '#4a1f2a' }); s.level.owned.push(m, k);
  const add = (geo, mt, x, y, z) => { const q = new THREE.Mesh(geo, mt); q.position.set(x, y, z); g.add(q); s.level.owned.push(geo); return q; };
  add(new THREE.SphereGeometry(0.16, 14, 10), m, 0, 0.17, 0).scale.z = 1.3; add(new THREE.SphereGeometry(0.11, 12, 8), m, 0, 0.27, 0.19); add(new THREE.CylinderGeometry(0.045, 0.05, 0.05, 10), m, 0, 0.26, 0.31).rotation.x = Math.PI / 2;
  for (const x of [-0.06, 0.06]) { add(new THREE.ConeGeometry(0.035, 0.08, 6), m, x, 0.38, 0.17); add(new THREE.SphereGeometry(0.014, 6, 5), k, x * 0.7, 0.31, 0.285); }
  g.position.set(e.x, (e.y || 0) + s.world.ground(e.x, e.z), e.z); g.rotation.y = e.yaw || 0; s.group.add(g); return g;
}
function found(g, id) {
  const p = g.profile; if (p.eggs.includes(id)) return false;
  p.eggs.push(id); g.audio.play('level'); g.hud.toast(`Secret found. ${p.eggs.length} of ${EGGS.length}`, 'good');
  if (EGGS.filter((e) => e.kind === 'pig' && p.eggs.includes(e.id)).length === PIGS) p.achieve('piglets');
  if (p.eggs.length >= EGGS.length) p.achieve('rooting');
  p.save(); return true;
}

/** Called while a stage is being built, before its geometry is merged. */
export function placeEggs(s) {
  const g = s.game, L = s.level;
  for (const e of DATA[s.id] || []) {
    L.at(e.x, e.z, () => { for (const b of e.boxes || []) L.box(...b); for (const q of e.signs || []) L.sign(...q); });
    const at = { x: e.x, y: (e.y || 0) + (e.kind === 'pig' ? 0.25 : 0), z: e.z, r: e.r || 2.4, label: e.label };
    if (e.kind === 'pig') {
      const m = rubberPig(s, e); if (g.profile.eggs.includes(e.id)) { m.visible = false; continue; }
      s.interact({ ...at, label: 'Squeeze the rubber pig', once: true, use: () => { m.visible = false; g.audio.play('squeal'); g.profile.addBacon(200); g.hud.toast('It squeaks. +200 bacon', 'good'); found(g, e.id); } });
    } else if (e.kind === 'coin') {
      s.interact({ ...at, use: () => {
        if (!g.profile.spend(50)) { g.audio.play('deny'); g.hud.toast('You need 50 bacon to make a wish'); return; }
        const win = Math.random() < 0.5; g.audio.play('coin'); if (win) g.profile.addBacon(100); g.hud.toast(win ? 'Heads. The fountain gives you 100 bacon' : 'Tails. The fountain keeps it', win ? 'good' : 'bad'); found(g, e.id);
      } });
    } else if (e.kind === 'burger') {
      s.interact({ ...at, once: true, use: () => { const P = g.player; P.hp = P.maxHp; g.audio.play('drink'); g.hud.toast('The last cheeseburger in the city. Full health', 'good'); found(g, e.id); } });
    } else s.interact({ ...at, use: async () => { if (e.sfx) g.audio.play(e.sfx); await g.readNote(e.title, e.text, e.term); found(g, e.id); } });
  }
}
