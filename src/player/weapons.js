import { Vector3 } from 'three';
import W from './weapons.json';
import { viewModel } from './viewmodels.js';
import { damp, rand, clamp } from '../engine/utils.js';

export const WEAPONS = W;
const HEAD_MUL = 1.5;
const fresh = (id) => { const w = W[id]; return { mag: w.mag || 0, reserve: w.reserve || 0, battery: w.battery || 0, kills: 0 }; };

/** Owned-weapon list, firing, reloading, melee and view-model animation. Stats live in weapons.json. */
export class Weapons {
  constructor(game) { this.game = game; this.models = {}; this.sway = new Vector3(); this.reset(['bd49', 'knife'], {}); }
  /** Give the player a weapon list. `state` holds ammo per weapon and is mutated in place (so it can be saved). */
  reset(ids, state) {
    this.ids = [...ids]; this.state = state; for (const id of ids) state[id] ||= fresh(id);
    this.cur = null; this.cool = 0; this.reloadT = 0; this.swingT = 0; this.adsK = 0; this.adsHeld = false; this.kickZ = 0; this.throwCd = 0; this.charged = null; this.draw = 0; this.override = null; this.beamOn = false; this.batteryLock = {};
    if (this.vm) this.vm.visible = false;
    this.select(this.ids[0]);
  }
  /** Drop cached view models (the gilded finish rebuilds them). Their materials are shared, so only geometry goes. */
  clearModels() { for (const m of Object.values(this.models)) { m.removeFromParent(); m.traverse((o) => o.geometry?.dispose()); } this.models = {}; this.vm = null; }
  add(id, equip = true) { if (!this.ids.includes(id)) { this.ids.push(id); this.ids.sort((a, b) => order(a) - order(b)); } this.state[id] ||= fresh(id); if (equip) this.select(id); }
  get def() { return W[this.cur]; }
  get ammo() { return this.state[this.cur]; }
  select(id) {
    if (!id || id === this.cur) return;
    this.cur = id; this.state[id] ||= fresh(id); this.reloadT = 0; this.swingT = 0; this.draw = 1; this.cool = 0.18;
    if (this.vm) this.vm.visible = false;
    const gold = this.game.profile?.goldSkin, k = W[id].model + (gold ? 'g' : '');
    this.vm = this.models[k] ||= viewModel(W[id].model, gold); this.vm.visible = true;
    if (!this.vm.parent) this.game.gfx.vmScene.add(this.vm);
  }
  /** Temporarily force a weapon (abilities). */
  setOverride(id) { if (id) { this.before = this.override ? this.before : this.cur; this.override = id; this.state[id] = fresh(id); this.cur = null; this.select(id); } else if (this.override) { this.override = null; this.select(this.ids.includes(this.before) ? this.before : this.ids[0]); } }
  cycle(d) { if (this.override || this.ids.length < 2) return; this.select(this.ids[(this.ids.indexOf(this.cur) + d + this.ids.length) % this.ids.length]); this.game.audio.play('ui'); }
  slot(s) { if (this.override) return; const l = this.ids.filter((i) => W[i].slot === s); if (l.length) this.select(l[(l.indexOf(this.cur) + 1) % l.length]); }
  interrupt() { this.reloadT = 0; }
  /** Ammo pickup: refills a fraction of reserve for every owned gun. */
  refill(frac) { for (const id of this.ids) { const w = W[id], s = this.state[id]; if (w.reserve) s.reserve = Math.min(w.reserve, s.reserve + Math.max(1, Math.ceil(w.reserve * frac))); } }
  refillAll() { for (const id of this.ids) { const k = this.state[id].kills; Object.assign(this.state[id], fresh(id), { kills: k }); } this.batteryLock = {}; }
  /** Guarantee a minimum after respawn so nobody is stuck with an empty gun. */
  topUp(frac) { for (const id of this.ids) { const w = W[id], s = this.state[id]; if (w.mag) { s.mag = w.mag; s.reserve = Math.max(s.reserve, Math.ceil(w.reserve * frac)); } if (w.battery) s.battery = Math.max(s.battery, w.battery * frac); } }

  startReload() {
    const w = this.def, s = this.ammo; if (this.reloadT > 0 || !w.mag || w.infinite || s.mag >= w.mag || s.reserve <= 0) return;
    this.reloadT = this.reloadMax = w.reload / this.game.player.speedBuff(); this.game.audio.play('reload');
  }
  muzzleWorld() {
    const P = this.game.player; if (P.third) return P.eye().clone().addScaledVector(P.dir(), 0.75).add(new Vector3(Math.cos(P.yaw) * 0.22, -0.28, -Math.sin(P.yaw) * 0.22));
    const c = this.game.gfx.camera, u = this.vm.userData, l = this.vm.position.clone().add(u.muzzle);
    return c.localToWorld(l);
  }
  /** Nearest enemy or wall along a ray. */
  trace(o, d, max) {
    const g = this.game, w = g.world.raycast(o, d, max); let best = null, lim = w ? w.t : max;
    for (const e of g.enemies) { const h = e.rayHit(o, d, lim); if (h) { best = { e, h }; lim = h.t; } }
    return { wall: best ? null : w, hit: best, t: lim, point: o.clone().addScaledVector(d, lim) };
  }
  damage(e, n, h, dir, extra = {}) {
    const g = this.game, head = h?.part === 'head', cold = g.abilities.cold, final = n * (cold ? cold.damage : 1) * (head && !extra.noHead ? HEAD_MUL : 1) * g.player.damageBuff();
    const killed = e.takeDamage(final, { weapon: this.cur, head, mouth: h?.mouth, dir, ...extra });
    if (cold && !killed) g.abilities.chill(e);
    if (!extra.dot) { g.hud.hitmarker(killed, head); g.audio.play(head ? 'head' : 'hit'); }
    if (killed && this.def.killExplosion && !extra.chain) { const k = this.def.killExplosion; g.explode(e.pos.clone().setY(e.pos.y + 1), k.radius, final * k.fraction, { chain: true, weapon: this.cur }); }
    return killed;
  }

  update(dt) {
    const g = this.game, P = g.player, I = g.input, w = this.def, s = this.ammo, play = g.controlsOn && !P.dead && P.stunned <= 0 && !g.hud.wheelOpen;
    this.cool -= dt; this.throwCd -= dt; this.draw = Math.max(0, this.draw - dt * 5);
    for (const id of new Set([...this.ids, this.cur])) { const d = W[id], q = this.state[id]; if (d.battery && !(id === this.cur && this.beamOn)) { q.battery = Math.min(d.battery, q.battery + dt * d.battery / d.recharge); if (q.battery > d.battery * 0.15) this.batteryLock[id] = false; } }
    if (this.charged) { this.charged.t -= dt; if (this.charged.t <= 0) { this.charged = null; g.hud.toast('Charge spent'); } }
    this.beamOn = false;
    if (play) {
      if (I.pressed('next')) this.cycle(1); if (I.pressed('prev')) this.cycle(-1);
      if (I.pressed('slot1')) this.slot('primary'); if (I.pressed('slot2')) this.slot('secondary'); if (I.pressed('slot3')) this.slot('melee');
      if (I.pressed('reload')) this.startReload();
    }
    if (w !== this.def) { this.animate(dt, false); return; }
    this.adsHeld = play && I.isDown('ads') && w.kind !== 'melee' && !P.blocking && this.reloadT <= 0;
    if (this.reloadT > 0) { this.reloadT -= dt; if (this.reloadT <= 0) { const n = Math.min(w.mag - s.mag, s.reserve); s.mag += n; s.reserve -= n; } }
    if (this.swingT > 0) { const b = this.swingT; this.swingT -= dt; if (b > this.swingMax * 0.6 && this.swingT <= this.swingMax * 0.6) this.meleeHit(); }
    if (play && !P.blocking) {
      const want = w.auto || w.kind === 'melee' ? I.isDown('fire') : I.pressed('fire');
      if (w.blast && I.isDown('ads') && this.cool <= 0 && this.swingT <= 0) { this.cool = 0.16; this.blast(w.blast); }
      if (w.kind === 'melee' && w.throw && I.pressed('ads') && this.throwCd <= 0) this.throwHammer();
      if (want && this.cool <= 0 && this.reloadT <= 0 && this.swingT <= 0) this.fire(dt);
      else if (I.pressed('fire') && w.mag && !w.infinite && s.mag <= 0 && s.reserve <= 0) g.audio.play('empty');
    }
    this.animate(dt, play);
  }
  fire(dt) {
    const g = this.game, P = g.player, w = this.def, s = this.ammo, rate = P.speedBuff();
    if (w.kind === 'melee') {
      const k = this.charged?.id === this.cur ? w.charge.speedMul || 1 : 1; this.swingT = this.swingMax = w.swing / rate / k; this.swingSide = -(this.swingSide || 1); g.audio.play('swing'); return;
    }
    if (w.kind === 'beam') { this.beam(dt, w, s); return; }
    if (!w.infinite && s.mag <= 0) { if (s.reserve > 0) this.startReload(); else if (g.input.pressed('fire')) g.audio.play('empty'); return; }
    if (!w.infinite) s.mag--;
    this.cool = 60 / w.rpm / rate;
    const o = P.eye().clone(), sp = w.spread * (this.adsHeld ? 0.25 : 1) * (P.crouched ? 0.7 : 1) * (1 + P.speedNow * 0.12), d = P.aim();
    d.x += rand(-sp, sp); d.y += rand(-sp, sp); d.z += rand(-sp, sp); d.normalize();
    const mz = this.muzzleWorld();
    g.audio.play(w.sound); g.noise(P.pos, 38, 'gunshot');
    P.recoil += w.recoil * 0.55; P.pitch = clamp(P.pitch + w.recoil * 0.3, -1.5, 1.5); P.yaw += rand(-w.recoil, w.recoil) * 0.25; P.shake(w.recoil * 2.2); this.kickZ = Math.min(0.09, this.kickZ + 0.035 + w.recoil * 0.6);
    if (w.kind === 'projectile') {
      const q = w.projectile, id = this.cur;
      g.projectiles.spawn({ mesh: q.mesh, pos: mz, vel: this.trace(o, d, 120).point.sub(mz).normalize().multiplyScalar(q.speed), gravity: q.gravity, owner: 'player', spin: 9, pad: 0.07, onHit: (p, e, h, dir) => {
        if (q.radius) { g.explode(p, q.radius, w.damage * P.damageBuff(), { weapon: id }); return; }
        if (e) { const choke = w.mouthKill && h.mouth && !e.boss; if (choke) g.onChoke(e); this.damage(e, choke ? e.hp + 1 : w.damage, h, dir, { weapon: id, choke }); g.fx.blood(p, dir, 4); } else g.fx.puff(p, 2, [0.7, 0.5, 0.2], 0.2);
      } });
      return;
    }
    g.gfx.vmFlash.intensity = 5; g.fx.flash(mz, 0xffb060, 26, 13);
    g.fx.burst(mz, 3, { speed: 2, color: [3, 1.8, 0.6], life: 0.08, size: 0.022, g: 0 });
    const r = this.trace(o, d, 160); if (Math.random() < 0.75 || w.infinite) g.fx.tracer(mz, r.point, g.abilities.cold ? 0x7fd8ff : undefined);
    if (r.hit) { g.fx.blood(r.point, d); this.damage(r.hit.e, w.damage, r.hit.h, d); } else if (r.wall) g.fx.impact(r.point, r.wall.normal);
  }
  beam(dt, w, s) {
    const g = this.game, P = g.player;
    if (s.battery <= 0 || this.batteryLock[this.cur]) { if (s.battery <= 0) this.batteryLock[this.cur] = true; if (g.input.pressed('fire')) g.audio.play('empty'); return; }
    s.battery -= dt; this.beamOn = true;
    const o = P.eye().clone(), d = P.aim(), r = this.trace(o, d, 90), mz = this.muzzleWorld(), c = w.color;
    if (w.model === 'eyes') { const side = new Vector3(Math.cos(P.yaw), 0, -Math.sin(P.yaw)); for (const k of [-0.05, 0.05]) g.fx.tracer(o.clone().addScaledVector(side, k).addScaledVector(d, 0.3).setY(o.y - 0.03), r.point, c, 0.014, 0.03); } else g.fx.tracer(mz, r.point, c, 0.016, 0.03);
    this.bt = (this.bt || 0) - dt; if (this.bt <= 0) { this.bt = 0.09; g.audio.play('laser'); g.noise(P.pos, 24, 'gunshot'); g.fx.burst(r.point, 3, { speed: 2, color: c === '#ff2020' ? [3, 0.4, 0.2] : [0.4, 3, 0.7], life: 0.3 }); if (r.hit) g.hud.hitmarker(false, false); }
    if (r.hit) { const e = r.hit.e; if (w.burn) e.burn(w.burn, w.burnTime); if (w.slow) e.slow(w.slow, 0.6); this.damage(e, w.damage * dt * P.speedBuff(), null, d, { dot: true }); }
  }
  meleeHit() {
    const g = this.game, P = g.player, w = this.def, d = P.dir(), o = P.eye().clone(); let any = false;
    const mul = this.charged?.id === this.cur ? w.charge.damageMul || 1 : 1;
    // Nearest first, so a weapon that hits one target hits the one in front.
    for (const e of [...g.enemies].sort((a, b) => a.pos.distanceToSquared(P.pos) - b.pos.distanceToSquared(P.pos))) {
      if (!e.hostile) continue;
      const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, l = Math.hypot(dx, dz);
      if (l > w.range + e.radius || Math.abs(e.pos.y - P.pos.y) > 2.2) continue;
      if ((dx * -Math.sin(P.yaw) + dz * -Math.cos(P.yaw)) / (l || 1) < 0.62) continue;
      if (!g.world.sees(o, e.head())) continue;
      const back = g.canBackstab(e); if (any && w.single && !back) continue;
      any = true; g.fx.blood(e.head().setY(e.pos.y + 1.2), d, 10);
      this.damage(e, w.damage * mul, null, d, { melee: true, stealthKill: back }); if (back) g.hud.toast('Takedown', 'good');
    }
    if (any) { g.audio.play('slash'); P.shake(0.12); }
    else { const h = g.world.raycast(o, d, w.range); if (h) { g.fx.impact(h.point, h.normal); g.audio.play('block', { vol: 0.5 }); } }
  }
  blast(n) {
    const g = this.game, P = g.player, d = P.aim(), o = P.eye().clone(), r = this.trace(o, d, 100), mz = this.muzzleWorld();
    g.fx.tracer(mz, r.point, 0xff3a1a, 0.05, 0.12); g.fx.burst(r.point, 10, { speed: 5, color: [3, 0.6, 0.2] }); g.audio.play('laser', { vol: 5 }); P.shake(0.1); this.kickZ = 0.05; g.noise(P.pos, 30, 'gunshot');
    if (r.hit) this.damage(r.hit.e, n, null, d);
  }
  throwHammer() {
    const g = this.game, P = g.player, t = this.def.throw, id = this.cur, o = P.eye().clone(), d = P.aim();
    this.throwCd = t.cooldown; this.swingT = this.swingMax = 0.4; g.audio.play('swing');
    g.projectiles.spawn({ mesh: 'hammer', pos: o.addScaledVector(d, 0.6), vel: d.clone().multiplyScalar(34), gravity: 2, owner: 'player', spin: 16, pad: 0.15, onHit: (p) => {
      for (let i = 0; i < 7; i++) { let a = p.clone().add(new Vector3(rand(-1, 1), 13, rand(-1, 1))); for (let k = 0; k < 5; k++) { const b = a.clone().lerp(p, 1 / (5 - k)).add(k < 4 ? new Vector3(rand(-0.8, 0.8), 0, rand(-0.8, 0.8)) : new Vector3()); g.fx.tracer(a, b, 0x88ccff, 0.03, 0.22); a = b; } }
      g.explode(p, t.radius, t.damage * P.damageBuff(), { weapon: id, color: [0.6, 1.4, 3] });
    } });
  }
  /** Count kills towards the melee charge states. */
  onKill() {
    for (const id of this.ids) { const c = W[id].charge; if (!c || id !== this.cur || this.charged) continue; const s = this.state[id]; s.kills++; if (s.kills >= c.kills) { s.kills = 0; this.charged = { id, t: c.time, max: c.time }; this.game.audio.play('ability'); this.game.hud.toast(W[id].name + ' CHARGED', 'good'); this.game.onCharged(id); } }
  }
  animate(dt, play) {
    const g = this.game, P = g.player, vm = this.vm, u = vm.userData, w = this.def, I = g.input;
    this.adsK = damp(this.adsK, this.adsHeld ? 1 : 0, 14, dt); this.kickZ = damp(this.kickZ, 0, 14, dt);
    const lx = play ? I.dx : 0, ly = play ? I.dy : 0; this.sway.x = damp(this.sway.x, clamp(-lx * 0.0012, -0.03, 0.03), 8, dt); this.sway.y = damp(this.sway.y, clamp(ly * 0.0012, -0.03, 0.03), 8, dt);
    const k = this.adsK, mv = P.grounded ? Math.min(1, P.speedNow / 5) * (1 - k * 0.85) : 0;
    vm.position.lerpVectors(u.hip, u.ads, k);
    vm.position.x += Math.sin(P.bob) * 0.011 * mv + this.sway.x; vm.position.y += -Math.abs(Math.cos(P.bob)) * 0.011 * mv + this.sway.y - this.draw * 0.18; vm.position.z += this.kickZ;
    let rx = this.kickZ * 1.1 - this.draw * 0.6, ry = this.sway.x * 2, rz = this.sway.x * 2;
    if (P.sprinting && this.reloadT <= 0 && this.swingT <= 0 && w.model !== 'eyes') this.sprintK = damp(this.sprintK || 0, 1, 9, dt); else this.sprintK = damp(this.sprintK || 0, 0, 12, dt);
    ry += this.sprintK * 0.6; rx -= this.sprintK * 0.25; vm.position.y -= this.sprintK * 0.03;
    if (this.reloadT > 0) { const q = Math.sin(Math.PI * (1 - this.reloadT / this.reloadMax)); rx -= q * 0.6; rz += q * 0.5; vm.position.y -= q * 0.08; }
    if (this.swingT > 0) { const q = 1 - this.swingT / this.swingMax, a = Math.sin(q * Math.PI), sd = this.swingSide || 1; if (w.model === 'knife' || w.model === 'fist') { vm.position.z -= a * 0.24; vm.position.x -= a * 0.1; ry += a * 0.35; } else { rx += a * 0.5 - q * 0.9 * a; ry += sd * (1 - 2 * q) * 1.3 * a + a * 0.4; vm.position.x -= a * 0.12; vm.position.z -= a * 0.12; } }
    this.blockK = damp(this.blockK || 0, P.blocking || P.parryT > 0 ? 1 : 0, 20, dt); rz += this.blockK * 1.05; ry += this.blockK * 0.5; vm.position.x -= this.blockK * 0.1; vm.position.y += this.blockK * 0.03;
    vm.rotation.set(rx, ry, rz);
    const cam = g.gfx.camera, target = g.settings.fov * (1 - k * (1 - (w.adsFov || 1))) * (P.sprinting ? 1.05 : 1), f = damp(cam.fov, target, 12, dt); if (Math.abs(f - cam.fov) > 0.01) { cam.fov = f; cam.updateProjectionMatrix(); }
  }
}
const SLOT = { primary: 0, secondary: 1, melee: 2, ability: 3 };
const order = (id) => SLOT[W[id].slot] * 100 + Object.keys(W).indexOf(id);
