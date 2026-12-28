import { Settings } from './settings.js';
import { Input } from './input.js';
import { Audio } from './audio.js';
import { Gfx } from './gfx.js';
import { LIMITS } from './gpu.js';
import { Fx } from './fx.js';
import { Crowd } from '../enemies/crowd.js';
import { Profile } from '../economy/profile.js';
import { Pickups } from '../economy/pickups.js';
import POTIONS from '../economy/potions.json';
import { Player } from '../player/player.js';
import { Body } from '../player/body.js';
import { Weapons } from '../player/weapons.js';
import { Abilities } from '../player/abilities.js';
import { Projectiles } from '../player/projectiles.js';
import { Propaganda, BROADCASTS } from '../propaganda/propaganda.js';
import { Sequencer } from '../cutscenes/sequencer.js';
import { Stage, StageAbort } from '../story/stage.js';
import { STAGES } from '../story/stages.js';
import ACH from '../story/achievements.json';
import POSTERS from '../propaganda/posters.json';
import { Hud } from '../ui/hud.js';
import { Menus } from '../ui/menus.js';
import { showGpuPanel } from '../ui/gpulost.js';
import { angleDiff, clamp, dist2D } from './utils.js';

const UP = { x: 0, y: 1, z: 0 };
const FWD_BACK = 1.9; // how far round behind an enemy counts as "from behind" (radians off their facing)

/** Owns every system, the main loop, and the stage lifecycle. */
export class Game {
  constructor(canvas, ui) {
    this.settings = new Settings(); this.input = new Input(canvas, this.settings); this.audio = new Audio(this.settings);
    this.gfx = new Gfx(canvas, this.settings); this.fx = new Fx(this.gfx); this.crowd = new Crowd(this.gfx.scene); this.profile = new Profile();
    this.enemies = []; this.allies = []; this.shooters = 0; this.stage = null; this.paused = true; this.cinematic = false; this.uiOpen = false; this.prompt = ''; this.stats = {};
    this.hud = new Hud(ui, this);
    this.player = new Player(this); this.body = new Body(this); this.weapons = new Weapons(this); this.abilities = new Abilities(this); this.abilities.jobs = [];
    this.projectiles = new Projectiles(this); this.pickups = new Pickups(this); this.propaganda = new Propaganda(this); this.seq = new Sequencer(this);
    this.menus = new Menus(ui, this);
    this.profile.onLevel = (l) => { this.audio.play('level'); this.hud.title('LEVEL ' + l, 'New gear unlocked at the HQ', 2.4); };
    this.profile.onAchievement = (id) => { this.audio.play('level'); this.hud.achievement(ACH[id]); };
    this.input.onUnlock = () => { if (this.stage && !this.uiOpen && !this.paused && !this.menus.open) this.pause(); };
    addEventListener('blur', () => { if (this.stage && !this.paused && !this.uiOpen && !this.input.forced) this.pause(); });
    // Ctrl is the brief's crouch key and Ctrl+W closes the tab, so ask before leaving mid-game.
    addEventListener('beforeunload', (e) => { if (this.stage && !this.stage.def.backdrop && !this.input.forced && !this.stopped) { this.profile.save(); e.preventDefault(); } });
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.onGpuLost(); });
    this.last = performance.now(); this.renderDt = 0; this.loop = this.loop.bind(this);
  }
  get world() { return this.stage.world; }
  get character() { return this.stage?.def.survival || !this.profile.run ? this.menus.pickedChar : this.profile.run.character; }
  get controlsOn() { return this.input.active && !this.cinematic && !this.uiOpen && !this.paused; }

  start() { this.loadBackdrop(); this.menus.show('main'); requestAnimationFrame(this.loop); }
  loop(now) {
    if (this.stopped) return; requestAnimationFrame(this.loop); if (this.manual) return;
    const G = this.gfx.guard, back = !!this.stage?.def.backdrop, idle = !back && (this.paused || this.uiOpen);
    if (!G.due(now, idle ? LIMITS.pausedFps : back ? LIMITS.menuFps : LIMITS.fps)) return;
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    this.update(dt); this.renderDt += dt;
    if (!G.ready(now)) return; // the GPU is behind: keep the game running but do not queue more work
    this.gfx.render(this.renderDt); this.renderDt = 0; G.submitted(now, !idle && !back);
  }
  /** The driver reset or the browser dropped the WebGL context. Stop cleanly, save, and offer a reload on Low. */
  onGpuLost() {
    if (this.stopped) return; this.stopped = true; showGpuPanel('lost');
    this.settings.quality = 'low'; this.settings.save(); this.profile.save(); this.input.unlock(); this.audio.hush(); this.audio.ctx?.suspend();
  }
  update(dt) {
    const s = this.stage; if (!s) return;
    if (s.def.backdrop) { s.tick(dt); this.fx.update(dt, this.gfx.camera.position, s.level.fires); s.def.backdrop(s, this.gfx.camera); this.input.endFrame(); return; }
    if (this.paused || this.uiOpen) { this.input.endFrame(); return; }
    if (this.slowmo > 0) { this.slowmo -= dt; dt *= 0.35; }
    s.tick(dt); if (this.stage !== s) return;
    if (this.cinematic) { this.seq.update(dt); this.body.hide(); this.breathe(dt); } else {
      if (this.controlsOn && this.input.pressed('camera')) { this.settings.thirdPerson = !this.settings.thirdPerson; this.settings.save(); this.player.camDist = 0; this.hud.toast(this.settings.thirdPerson ? 'Third person' : 'First person'); }
      this.player.update(dt); this.weapons.update(dt); this.abilities.update(dt); if (this.controlsOn && !this.player.dead && this.input.pressed('throw')) this.throwLure();
      if (this.enemies.length && !this.player.dead) s.world.updateFlow(this.player.pos.x, this.player.pos.z);
      for (const e of [...this.enemies]) { e.update(dt); if (this.stage !== s) return; }
      for (const a of this.allies) a.update(dt);
      this.enemies = this.enemies.filter((e) => { if ((e.dead || e.cured) && e.corpseT <= 0) { e.dispose(); return false; } return true; });
      this.capEnemies();
      this.projectiles.update(dt); if (this.stage !== s) return;
      this.pickups.update(dt); this.interaction(); this.body.update(dt);
    }
    this.crowd.update(this.enemies);
    if (s.def.rain) { this.roofT = (this.roofT || 0) - dt; if (this.roofT <= 0) { this.roofT = 0.2; const c = this.gfx.camera.position; this.fx.rain.visible = !s.world.raycast(c, UP, 12); } }
    this.gfx.showGun = !this.cinematic && !this.player.third && !this.player.dead && !s.def.unarmed;
    this.propaganda.update(dt); this.fx.view.world = s.world.terrain && s.world;
    this.fx.update(dt, this.gfx.camera.position, s.level.fires);
    this.hud.update(dt);
    this.input.endFrame();
  }

  /** Nobody thinks during a cutscene, but anyone in the background keeps breathing (and falling, if they were hit). */
  breathe(dt) { for (const e of [...this.enemies, ...this.allies]) { const a = e.actor; if (!a?.root.visible) continue; a.speed = Math.max(0, a.speed - 6 * dt); if (!e.dead && a.speed < 0.2 && !['zombie', 'aim', 'kneel', 'hover'].includes(a.pose)) a.pose = 'idle'; a.update(dt); } }
  /** Bounds what enemies cost to draw: the oldest corpses fade early and only the nearest living ones get a full model. The rest go to the crowd. */
  capEnemies() {
    let extra = -LIMITS.corpses, alive = 0; for (const e of this.enemies) if (!e.dead) alive++; else if (!e.boss && !e.opts.lootable && e.corpseT > 1.5) extra++;
    if (extra > 0) for (const e of this.enemies.filter((q) => q.dead && !q.boss && !q.opts.lootable && q.corpseT > 1.5).sort((a, b) => a.corpseT - b.corpseT).slice(0, extra)) e.corpseT = 1.5;
    const room = Math.max(12, LIMITS.enemiesDrawn - this.allies.length); // allies are full models too, so they share the budget
    if (alive <= room) { for (const e of this.enemies) e.lod = false; return; }
    const p = this.player.pos, far = this.enemies.filter((e) => !e.dead && !e.boss && !e.heavy && e.actor.root.visible);
    // Soldiers count as closer, so their aim tells stay readable; so do current models, so nobody flickers at the cut-off.
    for (const e of far) e.rank = dist2D(e.pos, p) - (e.isPig ? 10 : 0) - (e.def.elite ? 15 : 0) - (e.lod ? 0 : 2);
    far.sort((a, b) => a.rank - b.rank).forEach((e, i) => { e.lod = i >= room && !e.cured && !e.def.passive; if (i >= room) e.actor.root.visible = false; });
  }

  // ---- stages ----
  loadBackdrop() { this.gfx.guard.grace(); this.teardown(); const d = STAGES.menu; this.stage = new Stage(this, d); this.stage.load(); this.gfx.showGun = false; this.hud.show(false); this.fx.rain.visible = !!d.rain; }
  teardown() {
    this.body.hide();
    const s = this.stage; this.stage = null; if (s) s.dispose();
    this.enemies.forEach((e) => e.dispose()); this.allies.forEach((a) => a.dispose?.()); this.enemies = []; this.allies = []; this.shooters = 0; this.crowd.update([]);
    this.projectiles.clear(); this.pickups.clear(); this.fx.clear(); this.cinematic = false; this.prompt = ''; this.slowmo = 0; this.seq.cam = null; this.seq.choosing = null;
  }
  /** Load a stage and run its script; the script's return value is the next stage id. */
  loadStage(id, fresh = true) {
    const def = STAGES[id]; if (!def) throw new Error('No stage ' + id);
    this.gfx.guard.grace(); this.abilities.reset(); this.teardown(); this.hud.resetStage(); this.hud.show(true);
    const p = this.profile, run = p.run, s = this.stage = new Stage(this, def); this.stats = {}; this.lures = def.lures ?? 5;
    this.player.reset(); s.load();
    // Weapons: either the player's own (ammo persists) or a loadout fixed by the scene.
    const lo = typeof def.loadout === 'function' ? def.loadout(s) : def.loadout;
    if (lo) this.weapons.reset(lo, {}); else { this.weapons.reset(p.weapons, p.ammo); this.weapons.topUp(0.35); }
    if (!def.noSave && run) { if (run.stage !== id) run.at = null; run.stage = id; if (!p.reached.includes(id)) p.reached.push(id); p.save(); }
    this.fx.rain.visible = !!def.rain; this.propaganda.reset(); this.gfx.camera.fov = this.settings.fov; this.gfx.camera.updateProjectionMatrix();
    this.hud.fade(1, 0); this.hud.fade(0, 1.2); this.paused = false; this.uiOpen = false;
    if (def.start) this.player.spawn(...def.start); if (run?.at && !def.noSave) this.player.spawn(run.at.x, run.at.z, run.at.yaw);
    if (!fresh || (run?.at && !def.noSave)) this.player.invulnT = 3; // nobody gets killed on the spot they respawn on
    this.player.updateCamera(0.016);
    def.run(s).then((next) => { if (this.stage !== s) return; p.save(); if (next) this.loadStage(next); else if (next === null) this.toMenu(); })
      .catch((e) => { if (!(e instanceof StageAbort)) { console.error(e); this.lastError = e; } });
  }
  /** Mid-stage autosave: where to respawn. */
  checkpoint(x, z, yaw = 0, note = 'Checkpoint') { const r = this.profile.run; if (!r || this.stage.noSave) return; r.at = { x, z, yaw }; this.profile.save(); this.hud.toast(note, 'good'); }
  newStory(character) { this.profile.newRun(character); this.beginPlay(() => this.loadStage('c1_street')); }
  continueStory() { this.beginPlay(() => this.loadStage(this.profile.run.stage)); }
  survival() { this.beginPlay(() => this.loadStage('survival')); }
  async beginPlay(fn) { this.audio.start(); this.menus.hide(); await this.input.lock(); this.input.flush(); fn(); if (!this.input.active) this.pause(); }
  toMenu() { this.profile.save(); this.uiOpen = false; this.paused = true; this.abilities.reset(); this.input.unlock(); this.audio.hush(); this.loadBackdrop(); this.menus.show('main'); }
  pause() { if (this.paused || this.stopped) return; this.paused = true; this.input.unlock(); this.audio.hush(); this.menus.show('pause'); }
  async resume() { this.menus.hide(); this.audio.start(); const ok = await this.input.lock(); if (!ok && !this.input.active) { this.menus.show('pause', 'Your browser needs a moment before it recaptures the mouse. Click Resume again.'); return; } this.input.flush(); this.paused = false; this.last = performance.now(); }
  /** Open a blocking menu (vendor, note) over gameplay. Resolves when closed. */
  openUi(name, arg) { this.uiOpen = true; this.input.unlock(); return new Promise((ok) => { this.uiDone = ok; this.menus.show(name, arg); }); }
  async closeUi() { this.menus.hide(); const ok = await this.input.lock(); this.uiOpen = false; this.input.flush(); this.uiDone?.(); this.uiDone = null; if (!ok && !this.input.active) this.pause(); }

  // ---- combat events ----
  onPlayerDeath() {
    if (this.stage.onDeath) { this.stage.onDeath(); return; }
    this.abilities.end(); const p = this.profile; if (p.run && !this.stage.noSave) p.run.deaths++;
    this.stats.died = true; p.flags && !this.stage.noSave && p.setFlag('died_' + this.stage.id); p.save();
    this.hud.dead(true, this.stage.def.survival ? `Wave ${this.stage.waveN || 1}. Bacon, XP and unlocks are kept.` : 'Returning to the last checkpoint. Bacon, XP and unlocks are kept.');
    const s = this.stage; s.wait(3.2).then(() => { if (s.def.survival) this.toMenu(); else this.loadStage(s.id, false); }).catch(() => {});
  }
  onEnemyKilled(e, info) {
    const p = this.profile, n = e.bacon ? e.bacon() : 0; if (n) { this.pickups.drop('bacon', e.pos, n); }
    if (Math.random() < (e.def.ammo || 0)) this.pickups.drop('ammo', e.pos, 0.08 + Math.random() * 0.12);
    if (e.def.xp) p.addXp(e.def.xp); p.count('kills'); this.weapons.onKill(info); this.stage.onKill?.(e, info);
  }
  onEnemyCured(e) { this.profile.addXp(e.def.cureXp || 0); this.profile.count('cured'); this.hud.toast(`Cured. +${e.def.cureXp || 0} XP`, 'good'); this.stage.onCured?.(e); }
  onChoke() { this.profile.count('chipKills'); this.hud.toast('Choked', 'good'); }
  onCharged(id) { if (id === 'zelda') this.profile.count('zeldaCharges'); }
  onAlert(e) { this.stage?.onAlert?.(e); }
  noise(pos, r, kind) { for (const e of this.enemies) if (!e.dead && dist2D(e.pos, pos) < r) e.hear?.(pos, kind); }
  canBackstab(e) { if (!e.hostile || e.alert || e.boss) return false; return Math.abs(angleDiff(e.yaw, Math.atan2(this.player.pos.x - e.pos.x, this.player.pos.z - e.pos.z))) > FWD_BACK; }
  explode(p, r, dmg, info = {}) {
    this.fx.explosion(p, r, info.color); this.audio.play('explosion', { pos: p, range: 110 }); this.player.shake(clamp(1 - this.player.pos.distanceTo(p) / (r * 5), 0, 0.7)); this.noise(p, 45, 'gunshot');
    const cold = info.weapon && this.abilities.cold; if (cold) dmg *= cold.damage;
    let kills = 0; for (const e of [...this.enemies]) { if (!e.hostile) continue; const d = Math.max(0, Math.hypot(e.pos.x - p.x, e.pos.y + 0.9 - p.y, e.pos.z - p.z) - e.radius); if (d > r) continue; if (e.takeDamage(dmg * (d < r * 0.35 ? 1 : 1 - (d / r - 0.35) * 0.75), { chain: true, ...info })) kills++; else if (cold) this.abilities.chill(e); this.hud.hitmarker(e.dead, false); }
    this.stage.onExplosion?.(p, r); return kills;
  }

  /** Enemy grenade: a red ring marks the landing spot for as long as it is in the air. */
  lob(attacker, from, to, time, r, dmg) {
    this.fx.ring(to, r, time, 0xff2a10, 'fill'); let t = 0;
    const off = this.stage.onTick((dt) => {
      if (this.cinematic) return; t += dt; const k = Math.min(1, t / time);
      this.fx.burst({ x: from.x + (to.x - from.x) * k, y: from.y * (1 - k) + to.y * k + Math.sin(k * Math.PI) * 5 + 0.1, z: from.z + (to.z - from.z) * k }, 1, { speed: 0.1, g: 0, color: [3, 1.2, 0.3], life: 0.25, size: 0.2 });
      if (k < 1) return; off(); const p = to.clone().setY(to.y + 0.4); this.fx.explosion(p, r); this.audio.play('explosion', { pos: p, range: 90, vol: 0.7 });
      for (const q of [this.player, ...this.allies]) if (dist2D(q.pos, to) < r && q.pos.y - to.y < 2) { if (q.shake) q.shake(0.4); q.takeDamage(dmg, { from: to, attacker, parryable: false }); }
    });
  }

  // ---- interaction ----
  interaction() {
    const P = this.player, eye = P.eye(), d = P.dir(), prof = this.profile; this.prompt = ''; if (P.dead || !this.controlsOn) return;
    let best = null, score = 0.45;
    const test = (x, y, z, r, label, use) => { const dx = x - eye.x, dy = (y - eye.y) * 0.5, dz = z - eye.z, l = Math.hypot(dx, dz); if (l > r) return; const s = (dx * d.x + dy * d.y + dz * d.z) / (Math.hypot(dx, dy, dz) || 1) + (l < 0.8 ? 0.5 : 0); if (s > score) { score = s; best = { label, use }; } };
    for (const it of this.stage.interactables) if (it.on) test(it.pos.x, it.pos.y, it.pos.z, it.r, typeof it.label === 'function' ? it.label() : it.label, () => { if (it.once) it.on = false; return it.use(it); });
    for (const e of this.enemies) {
      const c = e.def.cure; if (!c || e.dead || e.cured || e.noCure) continue; const n = prof.item(c); if (!n && !e.def.passive) continue;
      test(e.pos.x, e.pos.y + 0.8, e.pos.z, 2.5, n ? `Cure (${POTIONS[c].name}, ${n} held)` : `Needs a ${POTIONS[c].name}`, () => { if (prof.useItem(c)) { this.audio.play('drink'); e.cure(); } else this.audio.play('deny'); });
    }
    if (!best) return; this.prompt = best.label;
    if (this.input.pressed('interact')) { this.input.consume('interact'); this.audio.play('ui'); best.use()?.catch?.((e) => { if (!(e instanceof StageAbort)) { console.error(e); this.lastError = e; } }); }
  }
  makeLootable(e) {
    this.stage.interact({ x: e.pos.x, y: 0.4, z: e.pos.z, r: 2.4, once: true, label: 'Take weapon', use: () => { const w = this.weapons, had = w.ids.includes('carbine'); w.add('carbine', !had); if (had) w.state.carbine.reserve = Math.min(168, w.state.carbine.reserve + 36); else { w.state.carbine.mag = 24; w.state.carbine.reserve = 24; } this.audio.play('ammo'); this.hud.toast(had ? 'Carbine ammo +36' : 'Looted Pig Carbine', 'good'); } });
  }
  /** Lob a tin can: sound-reactive enemies go and look. */
  throwLure() {
    if (this.lures <= 0) { this.audio.play('deny'); this.hud.toast('Nothing left to throw'); return; }
    this.lures--; const P = this.player, d = P.aim(); d.y += 0.18; this.audio.play('swing');
    this.projectiles.spawn({ mesh: 'can', pos: P.eye().clone().addScaledVector(P.dir(), 0.4), vel: d.normalize().multiplyScalar(15), gravity: 12, owner: 'player', spin: 14, onHit: (p) => { this.audio.play('block', { pos: p }); this.audio.play('coin', { pos: p, vol: 0.6 }); this.fx.ring({ x: p.x, z: p.z, y: 0 }, 3, 0.6, 0xffffff, 'wave'); this.noise(p, 15, 'lure'); } });
  }
  /** An explosion that hurts the player and allies, less towards the edge. */
  barrage(p, r, dmg, attacker = null) {
    this.fx.explosion(p, r); this.audio.play('explosion', { pos: p, range: 130 }); this.player.shake(clamp(1 - this.player.pos.distanceTo(p) / (r * 4), 0, 0.6)); if (!dmg) return;
    for (const q of [this.player, ...this.allies]) { const d = Math.hypot(q.pos.x - p.x, q.pos.y + 0.5 - p.y, q.pos.z - p.z); if (d < r) q.takeDamage(dmg * (1 - 0.6 * Math.max(0, d / r - 0.3)), { from: p, attacker, parryable: false }); }
  }
  usePotion(id) {
    const d = POTIONS[id], P = this.player; if (d.kind === 'cure') { this.hud.toast('Walk up to an infected Humanoid to use a cure'); return; }
    if (!this.profile.useItem(id)) return; this.audio.play('drink');
    if (d.kind === 'health') { P.hp = P.maxHp; P.over = d.value; P.overT = d.time; } else P.buff(d.kind, d.value, d.time);
    this.hud.toast(d.name, 'good');
  }
  readNote(title, text, term = false) { return this.openUi('note', { title, text, term }); }
  checkLore() { const r = this.profile.run; if (r && r.posters.length >= POSTERS.length && Object.keys(BROADCASTS.scripted).every((b) => r.broadcasts.includes(b)) && !this.profile.goldSkin) { this.profile.goldSkin = true; this.profile.achieve('lore_hunter'); const c = this.weapons.cur; this.weapons.clearModels(); this.weapons.cur = null; this.weapons.select(c); this.hud.toast('Unlocked: Gilded weapon finish', 'good'); this.profile.save(); } }
}
