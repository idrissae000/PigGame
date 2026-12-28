import { Group, Vector3 } from 'three';
import { World } from '../engine/world.js';
import { Level } from '../engine/level.js';
import { Actor } from '../enemies/models.js';
import { Enemy } from '../enemies/enemy.js';
import { VEHICLES } from '../enemies/vehicles.js';
import { angleDiff, clamp, damp, dist2D, pick, rand } from '../engine/utils.js';
import { LIMITS } from '../engine/gpu.js';
import { placeEggs } from './eggs.js';

export class StageAbort extends Error {}

/**
 * One loaded level and its script. Scripts are async functions; every await goes through wait()/until(),
 * which run on game time (so pausing works) and reject when the stage is torn down (so dead scripts can't act).
 */
export class Stage {
  constructor(game, def) {
    this.game = game; this.def = def; this.id = def.id;
    this.waits = []; this.aborted = false; this.time = 0; this.interactables = []; this.actors = []; this.markers = []; this.tickers = []; this.noSave = !!def.noSave;
    this.group = new Group(); game.gfx.scene.add(this.group);
    this.world = new World(def.bounds); this.level = new Level(this.world, def.seed || 7);
  }
  load() { this.level.maxLights = this.game.gfx.tier.lights; this.def.build(this); placeEggs(this); this.group.add(this.level.finish()); this.game.gfx.setEnvironment(this.def.env); this.game.audio.ambient(this.def.ambience || {}); }

  // ---- script timing ----
  until(fn) { if (this.aborted) return Promise.reject(new StageAbort()); return new Promise((ok, no) => this.waits.push({ fn, ok, no })); }
  wait(s) { const end = this.time + s; return this.until(() => this.time >= end); }
  tick(dt) {
    this.time += dt;
    for (const t of [...this.tickers]) t(dt);
    for (const w of [...this.waits]) { if (this.aborted) return; let v; try { v = w.fn(); } catch (e) { this.waits = this.waits.filter((q) => q !== w); w.no(e); continue; } if (v) { this.waits = this.waits.filter((q) => q !== w); w.ok(v); } }
    this.level.update(this.time, this.game.gfx.camera.position);
    for (const a of this.actors) this.updateActor(a, dt);
  }
  onTick(fn) { this.tickers.push(fn); return () => { this.tickers = this.tickers.filter((q) => q !== fn); }; }
  dispose() {
    this.aborted = true; const w = this.waits; this.waits = []; w.forEach((q) => q.no(new StageAbort()));
    this.actors.forEach((a) => a.dispose()); this.level.dispose(); this.group.removeFromParent();
  }

  // ---- content helpers ----
  spawn(type, x, z, opts) { const p = opts?.y ? { x, z } : this.world.nearestFree(x, z); const e = new (VEHICLES[type] || Enemy)(this.game, type, p.x, p.z, opts); this.game.enemies.push(e); return e; }
  /** Every repeating spawner must check this, so no script can fill a level without limit. */
  canSpawn(max = LIMITS.hostiles) { return this.hostiles().length < Math.min(max, LIMITS.hostiles); }
  /** Scatter up to n enemies over open ground around a point, within the hostile limit. table: types to draw from. */
  horde(table, n, x, z, r, opts) {
    const out = [];
    for (let i = 0; i < n && this.canSpawn(); i++) for (let k = 0; k < 10; k++) { const a = rand(6.28), d = Math.sqrt(Math.random()) * r, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (!this.world.isFree(px, pz)) continue; out.push(this.spawn(pick(table), px, pz, { ...opts })); break; }
    return out;
  }
  /** Non-combat character. */
  actor(spec, x, z, yaw = 0, pose = 'idle', y = 0) {
    const a = new Actor(spec); a.lift = y; a.root.position.set(x, y + this.world.ground(x, z), z); a.root.rotation.y = yaw; a.pose = pose; a.blend = 60; a.update(0.2); a.blend = 9; a.home = pose;
    this.group.add(a.root); this.actors.push(a); return a;
  }
  removeActor(a) { a.dispose(); this.actors = this.actors.filter((q) => q !== a); }
  updateActor(a, dt) {
    const m = a.moving, p = a.root.position, r = a.root.rotation;
    if (m) {
      // Turn first, then walk: pick up speed, slow down on arrival. m.yaw = which way to end up facing; m.through = a waypoint, do not stop.
      const d = Math.hypot(m.x - p.x, m.z - p.z), off = d > 0.05 ? this.turn(a, Math.atan2(m.x - p.x, m.z - p.z), dt) : 0, want = m.speed * clamp(1.25 - off * 0.9, 0, 1) * (m.through ? 1 : clamp(d * 1.8, 0.12, 1));
      a.walk = (a.walk || 0) + clamp(want - (a.walk || 0), -9 * dt, 5 * dt); const s = a.walk * dt;
      if (d <= Math.max(s, m.through ? 0.4 : 0.02)) { if (!m.through) { p.x = m.x; p.z = m.z; } a.moving = null; if (m.yaw !== undefined) a.turnTo = m.yaw; } else { p.x += (m.x - p.x) / d * s; p.z += (m.z - p.z) / d * s; }
      p.y = (a.lift || 0) + this.world.ground(p.x, p.z); a.speed = Math.max(a.walk, Math.min(1.2, Math.abs(a.spin || 0) * 0.4));
    } else {
      if (a.turnTo !== undefined && this.turn(a, a.turnTo, dt) < 0.015 && Math.abs(a.spin) < 0.1) { a.turnTo = undefined; a.spin = 0; }
      if (a.walk || a.spin) { a.walk = Math.max(0, (a.walk || 0) - 9 * dt); a.speed = Math.max(a.walk, Math.min(1.2, Math.abs(a.spin || 0) * 0.4)); if (a.turnTo === undefined) a.spin = 0; if (!a.walk && !a.spin) a.speed = 0; }
    }
    let look = 0; if (a.lookAt && a.lookAt !== a) { const q = a.lookAt.root.position, k = angleDiff(r.y, Math.atan2(q.x - p.x, q.z - p.z)); if (Math.abs(k) < 2.2) look = clamp(k, -0.95, 0.95); } a.look = damp(a.look, look, 5, dt);
    a.update(dt);
  }
  /** Swing round at a human pace, easing in and out. Returns how far there is still to go. */
  turn(a, yaw, dt) { const d = angleDiff(a.root.rotation.y, yaw); a.spin = damp(a.spin || 0, clamp(d * 5, -4.2, 4.2), 11, dt); a.root.rotation.y += Math.abs(a.spin * dt) > Math.abs(d) ? d : a.spin * dt; return Math.abs(d); }
  /** o: { x,z,y?, r?, label, use(it), once?, hint? } */
  interact(o) { const it = { r: 2.2, y: 1, on: true, ...o }; it.pos = new Vector3(it.x, it.y + this.world.ground(it.x, it.z), it.z); this.interactables.push(it); return it; }
  /** Interactable whose use resolves a promise; shows a waypoint marker by default. */
  async waitInteract(o) { let done = false; const m = o.marker === false ? null : this.marker(o.x, o.z, o.markerLabel || ''); this.interact({ ...o, once: true, use: () => { done = true; } }); await this.until(() => done); if (m) this.unmark(m); }
  marker(x, z, label = '', y = 1.8, color) { const m = { pos: new Vector3(x, y + this.world.ground(x, z), z), label, color }; this.markers.push(m); return m; }
  unmark(m) { this.markers = this.markers.filter((q) => q !== m); }
  objective(text) { this.game.hud.objective(text); }
  async reach(x, z, r = 3, label = '') { const m = this.marker(x, z, label); await this.until(() => dist2D(this.game.player.pos, m.pos) < r); this.unmark(m); }
  hostiles(tag) { return this.game.enemies.filter((e) => e.hostile && (!tag || e.opts.tag === tag)); }
  /** n [type, x, z] entries on open ground around a point, for clearArea(). */
  scatter(table, n, x, z, r) {
    const out = [];
    for (let i = 0; i < n; i++) for (let k = 0; k < 12; k++) { const a = rand(6.28), d = Math.sqrt(Math.random()) * r, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (this.world.isFree(px, pz)) { out.push([pick(table), px, pz]); break; } }
    return out;
  }
  /**
   * "Kill them all" objective that can always be finished. The total is fixed when it starts and counted down on screen,
   * reinforcements come only from `list`, and the last few enemies are marked (and fetched if they get stuck).
   */
  async clearArea(text, tag, list = [], { cap = 16, show } = {}) {
    const q = [...list], total = q.length + this.hostiles(tag).length; let t = 0;
    await this.until(() => {
      if (q.length && this.time > t && this.hostiles(tag).length < cap) { t = this.time + 0.35; const P = this.game.player, i = Math.max(0, q.slice(0, 10).findIndex(([, x, z, o]) => o?.y || dist2D({ x, z }, P.pos) > 45 || (dist2D({ x, z }, P.pos) > 9 && !this.world.sees(P.eye(), { x, y: this.world.ground(x, z) + 1.5, z })))), [type, x, z, o] = q.splice(i, 1)[0]; /* out of sight first */ this.spawn(type, x, z, { ...o, tag }); }
      const alive = this.hostiles(tag), left = alive.length + q.length; this.stragglers(q.length ? [] : alive);
      if (!show || show()) this.objective(`${text}. ${left} of ${total} left`);
      return !left;
    });
    this.stragglers([]);
  }
  /** Mark the last few enemies of a fight. Anyone who cannot get near the player for 12 seconds is moved within reach. */
  stragglers(list) {
    const on = list.length <= 5 ? list : [], P = this.game.player.pos;
    for (const [e, m] of this.tracked ||= new Map()) if (!on.includes(e) || !e.hostile) { this.unmark(m); this.tracked.delete(e); }
    for (const e of on) {
      let m = this.tracked.get(e); if (!m) { m = this.marker(e.pos.x, e.pos.z, '', 1.8, '#ff6a50'); m.since = this.time; this.tracked.set(e, m); }
      m.pos.set(e.pos.x, e.pos.y + 2.1, e.pos.z);
      if (e.opts.stationary || e.boss || e.heavy || (e.alert && e.los) || dist2D(e.pos, P) < 12) { m.since = this.time; continue; }
      if (this.time - m.since < 12) continue; m.since = this.time; e.setAlert();
      for (let k = 0; k < 30; k++) { const a = rand(6.28), d = rand(12, 20), x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d; if (this.world.isFree(x, z) && this.world.flowNext(x, z)) { e.pos.set(x, 0, z); e.path = []; break; } }
    }
  }
  async cleared(tag) { await this.until(() => !this.hostiles(tag).length); }
  cutscene(steps, actors) { return this.game.seq.run(this, steps, actors); }
}
