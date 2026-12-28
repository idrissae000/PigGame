import * as THREE from 'three';
import Q from './sidequests.json';
import { onRaid } from './raids.js';
import { dist2D, pick, rand } from '../engine/utils.js';

/* Side quests and random events in the city. Quest text and places are data in sidequests.json; each kind below is one way to play them.
   flags.sideDone = finished ids, flags.sideOn = the one in progress, flags.sideGot = points already done for it. */
const BLUE = '#7fd3e0';
export function runSide(s, door) {
  const g = s.game, p = g.profile, F = p.flags, P = g.player, done = () => F.sideDone || [], bark = (who, say) => g.seq.bark(s, [{ who, say }]).catch(() => {}); let line = '';
  s.onTick(() => { g.hud.side(line || s.raidLine || ''); });
  if (done().includes('deadair')) s.def.paTier = Math.min(s.def.paTier, 1);

  /** Each returns true when finished, false when failed. */
  const KINDS = {
    async collect(q) {
      const got = () => F.sideGot || [], left = new Set(q.points.map((_, i) => i).filter((i) => !got().includes(i)));
      for (const i of left) { const o = s.world.nearestFree(...q.points[i]), m = s.marker(o.x, o.z, q.title, 1.4, BLUE), tag = glint(s, o.x, 0.5, o.z);
        s.interact({ x: o.x, z: o.z, y: 0.6, r: 2.6, once: true, label: q.label, use: () => { left.delete(i); s.unmark(m); tag.visible = false; p.setFlag('sideGot', [...got(), i]); g.audio.play(q.mute ? 'glass' : 'ammo'); if (q.ambush && left.size) { g.audio.play('alarm', { vol: 0.5 }); for (let n = 0; n < 2; n++) hunt(s, q.ambush / 2); } } }); }
      await s.until(() => { line = `${q.title}: ${q.points.length - left.size} of ${q.points.length} ${q.noun}`; return !left.size; }); return true;
    },
    async run(q) {
      const o = s.world.nearestFree(...q.to), m = s.marker(o.x, o.z, 'Delivery', 1.6, BLUE), end = s.time + q.time; let ok = false;
      await s.until(() => { line = `${q.title}: ${Math.max(0, Math.ceil(end - s.time))}s`; ok = dist2D(P.pos, o) < 4.5; return ok || s.time > end; }); s.unmark(m); return ok;
    },
    async cure(q) {
      while (p.item('cure1') < 3) p.addItem('cure1'); const sick = q.points.map(([x, z]) => { const e = s.spawn('early', x, z, { tag: 'ward' }); e.mk = s.marker(e.pos.x, e.pos.z, 'Patient', 1.2, BLUE); return e; });
      await s.until(() => { let n = 0; for (const e of sick) if (e.cured) { n++; if (e.mk) { s.unmark(e.mk); e.mk = null; } } line = `${q.title}: ${n} of ${sick.length} patients cured`; return n === sick.length; }); return true;
    },
    async bounty(q) {
      const o = s.world.nearestFree(...q.at2), m = s.marker(o.x, o.z, q.target, 2.4, BLUE); line = `${q.title}: find him on the north-west road`;
      await s.until(() => dist2D(P.pos, o) < 48); const e = s.spawn('brute', o.x, o.z, { unaware: true, tag: 'bounty', hp: q.hp, speedMul: 1.35, model: { scale: 1.62, apron: '#d8d0c0', armor: '#7a1c1c', bulk: 2.2 } }); for (let i = 0; i < 4; i++) s.spawn('guard', o.x + rand(-6, 6), o.z + rand(-6, 6), { unaware: true, tag: 'bounty' });
      await s.until(() => { m.pos.set(e.pos.x, e.pos.y + 3.2, e.pos.z); if (e.alert && !e.dead) g.hud.boss({ name: q.target, hp: e.hp, maxHp: e.maxHp }); line = `${q.title}: kill him`; return e.dead; }); g.hud.boss(null); s.unmark(m); return true;
    },
    async defend(q) {
      const c = { x: q.at[0], z: q.at[1] }, m = s.marker(c.x, c.z, 'Hold here', 2.2, BLUE), end = s.time + q.time; let next = 0, away = 0, last = s.time;
      await s.until(() => { const dt = s.time - last; last = s.time; away = dist2D(P.pos, c) > 24 ? away + dt : 0; line = away ? `${q.title}: GET BACK. ${Math.ceil(8 - away)}s` : `${q.title}: ${Math.ceil(end - s.time)}s`; if (s.time > next) { next = s.time + 7; hunt(s, 4, c); } return away > 8 || s.time > end; }); s.unmark(m); return away <= 8;
    },
    async escort(q, npc) {
      const a = npc.a, m = s.marker(0, 0, q.who, 1.9, BLUE), goal = { x: door.x + 2.6, z: door.z }; let path = [], think = 0, next = s.time + 9, n = 0, last = s.time; npc.busy = true;
      await s.until(() => {
        const o = a.root.position, dt = s.time - last; last = s.time; m.pos.set(o.x, o.y + 2, o.z); const near = s.hostiles().some((e) => e.alert && dist2D(e.pos, o) < 8), far = dist2D(P.pos, o) > 15;
        line = `${q.title}: ${near ? 'keep them off her' : far ? 'she’s waiting for you' : `${Math.round(dist2D(o, goal))}m to the door`}`; if (s.time > next && n < 4) { next = s.time + 17; n++; hunt(s, 3, o); }
        if (near || far) { a.moving = null; a.pose = near ? 'scared' : 'idle'; path = []; return false; } a.pose = 'idle'; think -= dt;
        if (!path.length && !a.moving) { if (think > 0) return false; think = 0.5; path = s.world.path(o.x, o.z, goal.x, goal.z, 30000); } if (!a.moving && path.length) { const c = path.shift(); a.moving = { ...c, speed: 3.4, through: true }; } return dist2D(o, goal) < 2.4;
      }); s.unmark(m); s.wait(4).then(() => { a.root.visible = false; }).catch(() => {}); return true;
    },
  };
  const start = async (q, npc) => {
    p.setFlag('sideOn', q.id); g.hud.title(q.title.toUpperCase(), 'Side quest', 2.2); let ok = false; ok = await KINDS[q.kind](q, npc); line = ''; p.setFlag('sideOn', null); p.setFlag('sideGot', []);
    if (!ok) { g.audio.play('deny'); g.hud.toast(`${q.title} failed. Talk to ${q.who} to try again`, 'bad'); bark(q.who, q.fail); return; }
    p.setFlag('sideDone', [...done(), q.id]); p.addBacon(q.bacon); p.addXp(q.xp); const item = q.item && p.addItem(q.item); g.audio.play('level'); g.hud.title('SIDE QUEST COMPLETE', q.title, 2.6); g.hud.toast(`+${q.bacon} bacon, +${q.xp} XP${item ? ' and a potion' : ''}`, 'good'); if (q.mute) s.def.paTier = 1; if (done().length >= Q.length) p.achieve('good_neighbour'); p.save(); bark(q.who, q.end);
  };
  for (const q of Q) {
    if (q.kind === 'escort' && done().includes(q.id)) continue;
    const o = s.world.nearestFree(...q.at), npc = { a: s.actor(q.model, o.x, o.z, q.yaw) }, mk = done().includes(q.id) ? null : s.marker(o.x, o.z, '!', 2.3, BLUE); if (mk) { mk.near = 45; npc.mk = mk; }
    const it = s.interact({ x: o.x, z: o.z, y: 1.4, r: 2.8, label: `Talk to ${q.who}`, use: async () => {
      if (done().includes(q.id)) return bark(q.who, q.after); if (F.sideOn === q.id) return bark(q.who, 'Still out there. Please.'); if (F.sideOn) return bark(q.who, 'You’ve already got a job on. Finish that first.');
      if (F.clock > 0 && F.m === 5) return bark(q.who, 'Your friends are out there. Go. This can wait.'); if (npc.mk) { s.unmark(npc.mk); npc.mk = null; } if (q.kind === 'escort') it.on = false; bark(q.who, q.offer); await start(q, npc);
    } });
    // A job that can be left half done carries on after a reload. The timed ones start over.
    if (F.sideOn === q.id) { if (['collect', 'cure', 'bounty'].includes(q.kind)) { if (npc.mk) s.unmark(npc.mk); start(q, npc).catch(() => {}); } else p.setFlag('sideOn', null); }
  }
}
function glint(s, x, y, z) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshBasicMaterial({ color: new THREE.Color('#7fd3e0').multiplyScalar(1.8) })); m.position.set(x, y + s.world.ground(x, z), z); s.group.add(m); s.level.owned.push(m.material, m.geometry); s.onTick((dt) => { m.rotation.y += dt * 2; }); return m; }
/** A few enemies who already know where the player is, arriving from out of sight. */
function hunt(s, n, c = s.game.player.pos) {
  const P = s.game.player; if (!s.canSpawn(66)) return;
  for (let i = 0; i < 24; i++) { const a = rand(6.28), d = rand(18, 30), x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d; if (!s.world.isFree(x, z) || onRaid(x, z, 0) || s.world.sees({ x, y: s.world.ground(x, z) + 1.6, z }, P.eye())) continue; s.horde(['mid', 'mid', 'late', 'guard'], n, x, z, 3, { tag: 'hunt' }); return; }
}

/** Every minute or two something falls out of the sky, and the pigs saw it too. */
export function runEvents(s) {
  const g = s.game, P = g.player; let t = rand(45, 70), live = null;
  s.onTick((dt) => {
    if (g.cinematic) return;
    if (live) {
      live.y = Math.max(live.gy, live.y - dt * 7); live.box.position.y = live.y; const down = live.y <= live.gy; live.chute.visible = !down; live.puff -= dt; if (live.puff <= 0) { live.puff = 0.14; g.fx.smoke.add({ x: live.x, y: live.y + 0.8, z: live.z, vx: 0.6, vy: 2.4, vz: 0, drag: 0.3, life: 3.4, s0: 0.5, s1: 3, r: 0.6, gr: 0.12, b: 0.08, a: 0.35 }); }
      if (down && !live.it) { g.audio.play('slam', { pos: live.box.position, vol: 0.6 }); g.fx.puff({ x: live.x, y: live.gy, z: live.z }, 14); const L = live; L.it = s.interact({ x: L.x, z: L.z, y: 0.6, r: 2.8, once: true, label: 'Open the supply drop', use: () => { L.over = true; const b = 150 + Math.floor(rand(150)); g.profile.addBacon(b); g.weapons.refill(0.5); const i = pick(['cure1', 'speed1', 'damage1', 'health1']), ok = Math.random() < 0.5 && g.profile.addItem(i); g.audio.play('ammo'); g.hud.toast(`Supply drop: ${b} bacon, ammo${ok ? ' and a potion' : ''}`, 'good'); } }); }
      if (live.over || dist2D(P.pos, live) > 90) { s.unmark(live.m); if (live.it) live.it.on = false; live.box.visible = false; live = null; t = rand(80, 130); } return;
    }
    if ((t -= dt) > 0) return; t = 8; if (s.quiet || !s.canSpawn(66)) return;
    for (let i = 0; i < 20; i++) {
      const a = rand(6.28), d = rand(26, 46), x = P.pos.x + Math.cos(a) * d, z = P.pos.z + Math.sin(a) * d, gy = s.world.ground(x, z); if (!s.world.isFree(x, z) || onRaid(x, z) || s.world.raycast({ x, y: gy + 1, z }, { x: 0, y: 1, z: 0 }, 60)) continue;
      const box = new THREE.Group(), own = (geo, c) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, side: THREE.DoubleSide })); m.castShadow = true; box.add(m); s.level.owned.push(m.material, geo); return m; }; own(new THREE.BoxGeometry(1.1, 0.9, 1.1), '#6a7a4a').position.y = 0.45; const chute = own(new THREE.SphereGeometry(2.4, 14, 6, 0, 6.3, 0, 1.3), '#c8c0a8'); chute.position.y = 3.2;
      box.position.set(x, gy + 48, z); s.group.add(box); live = { x, z, gy, y: gy + 48, box, chute, puff: 0, m: s.marker(x, z, 'Supply drop', 1.6, '#e8b64c') }; g.hud.toast('Supply drop coming down nearby', 'good'); g.audio.play('siren', { vol: 0.4 });
      s.horde(['guard', 'guard', 'mid', 'late'], 5, x, z, 7, { tag: 'drop', unaware: true }); return;
    }
  });
}
