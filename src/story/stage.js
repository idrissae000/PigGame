import { Group, Vector3 } from 'three';
import { World } from '../engine/world.js';
import { Level } from '../engine/level.js';
import { Actor } from '../enemies/models.js';
import { Enemy } from '../enemies/enemy.js';
import { dist2D } from '../engine/utils.js';
import { LIMITS } from '../engine/gpu.js';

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
  load() { this.level.maxLights = this.game.gfx.tier.lights; this.def.build(this); this.group.add(this.level.finish()); this.game.gfx.setEnvironment(this.def.env); this.game.audio.ambient(this.def.ambience || {}); }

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
  spawn(type, x, z, opts) { const p = opts?.y ? { x, z } : this.world.nearestFree(x, z); const e = new Enemy(this.game, type, p.x, p.z, opts); this.game.enemies.push(e); return e; }
  /** Every repeating spawner must check this, so no script can fill a level without limit. */
  canSpawn(max = LIMITS.hostiles) { return this.hostiles().length < Math.min(max, LIMITS.hostiles); }
  /** Non-combat character. */
  actor(spec, x, z, yaw = 0, pose = 'idle', y = 0) {
    const a = new Actor(spec); a.root.position.set(x, y, z); a.root.rotation.y = yaw; a.pose = pose; a.blend = 60; a.update(0.2); a.blend = 9; a.home = pose;
    this.group.add(a.root); this.actors.push(a); return a;
  }
  removeActor(a) { a.dispose(); this.actors = this.actors.filter((q) => q !== a); }
  updateActor(a, dt) {
    const m = a.moving;
    if (m) {
      const p = a.root.position, d = Math.hypot(m.x - p.x, m.z - p.z), s = m.speed * dt;
      if (d <= s) { p.x = m.x; p.z = m.z; a.speed = 0; a.moving = null; } else { p.x += (m.x - p.x) / d * s; p.z += (m.z - p.z) / d * s; a.speed = m.speed; a.root.rotation.y = Math.atan2(m.x - p.x, m.z - p.z); }
    }
    a.update(dt);
  }
  /** o: { x,z,y?, r?, label, use(it), once?, hint? } */
  interact(o) { const it = { r: 2.2, y: 1, on: true, ...o }; it.pos = new Vector3(it.x, it.y, it.z); this.interactables.push(it); return it; }
  /** Interactable whose use resolves a promise; shows a waypoint marker by default. */
  async waitInteract(o) { let done = false; const m = o.marker === false ? null : this.marker(o.x, o.z, o.markerLabel || ''); this.interact({ ...o, once: true, use: () => { done = true; } }); await this.until(() => done); if (m) this.unmark(m); }
  marker(x, z, label = '', y = 1.8, color) { const m = { pos: new Vector3(x, y, z), label, color }; this.markers.push(m); return m; }
  unmark(m) { this.markers = this.markers.filter((q) => q !== m); }
  objective(text) { this.game.hud.objective(text); }
  async reach(x, z, r = 3, label = '') { const m = this.marker(x, z, label); await this.until(() => dist2D(this.game.player.pos, m.pos) < r); this.unmark(m); }
  hostiles(tag) { return this.game.enemies.filter((e) => e.hostile && (!tag || e.opts.tag === tag)); }
  async cleared(tag) { await this.until(() => !this.hostiles(tag).length); }
  cutscene(steps, actors) { return this.game.seq.run(this, steps, actors); }
}
