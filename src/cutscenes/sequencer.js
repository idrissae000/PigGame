import { Vector3 } from 'three';
import { CHARACTERS } from '../player/abilities.js';
import { coverage } from './angles.js';
import { clamp, lerp, smooth } from '../engine/utils.js';

const V = (a) => new Vector3(...a), LIMP = ['dead', 'lie', 'prone', 'felled', 'bow', 'cut', 'slump', 'kneel', 'work'];

/**
 * Plays cutscenes described as JSON step lists (see chapters/*.json). One step = one object:
 *  {say, who, dur?}  {shot:{from|orbit,look,to?,lookTo?,dur?,fov?,fovTo?,shake?,hold?,still?}}  {wait}  {fade:'out'|'in', dur, color?}  {sfx}
 *  {pose:{actor,pose}}  {move:{actor,to:[x,z],speed?,wait?}}  {face:{actor,at:[x,z]}}  {shake}  {blink}  {title, sub}
 *  {choice:{flag,prompt,options:[{text,value,steps?}]}}  {if:{flag,is},then,else}  {set:{flag:value}}  {call}  {broadcast}
 *  {stand:{at:[x,z],face:[x,z],pose?,gun?}} puts the player's character in the scene as actor 'player'; {stand:null} removes them.
 * Camera: orbit:{c:[x,y,z],r:[from,to],a:[deg,deg],h:[from,to]} circles a point (0 deg is +z). A shot with no move gets a slow push.
 * follow:'actor' moves the camera with an actor: from, to and look are then offsets from where that actor stands. fade with wait:false runs on under the next step.
 * Actors turn and walk at a human pace (Stage.updateActor) and look at whoever is speaking. Only skipping a scene moves them instantly.
 * While people talk, the camera cuts to a new angle on the speaker every few seconds; hold:true keeps a shot until the next one.
 * Text may be a string or {CharacterName: '...', default: '...'}; {player} expands to the character's name.
 */
export class Sequencer {
  constructor(game) { this.game = game; this.cam = null; this.skip = false; this.holdT = 0; this.instant = false; }
  text(t) { const c = this.game.character; const s = typeof t === 'object' ? t[c] ?? t.default : t; return s.replaceAll('{player}', c); }
  name(w) { return w === 'player' ? this.game.character : w; }

  async run(stage, steps, actors = {}) {
    const g = this.game;
    this.actors = actors; this.standIn = null; this.angle = 0; this.skip = false; g.cinematic = true; g.hud.letterbox(true); this.cam = null;
    try { await this.play(stage, steps); }
    finally { if (g.stage === stage) { for (const a of stage.actors) a.lookAt = null; g.cinematic = false; g.hud.letterbox(false); g.hud.clearSay(); this.stand(stage, null); g.input.endFrame(); this.cam = null; g.gfx.camera.fov = g.settings.fov; g.gfx.camera.updateProjectionMatrix(); } }
  }
  /** Dialogue over live gameplay: no camera or control changes. */
  async bark(stage, lines) { for (const l of lines) { const t = this.text(l.say); this.game.hud.say(this.name(l.who), t); this.game.audio.speak(t, { who: l.who, kind: 'dialogue' }); await stage.wait(l.dur || this.dur(t)); } this.game.hud.clearSay(); }
  actor(who) { const k = who?.toLowerCase(); return k === 'player' ? this.standIn : this.actors[k]; }
  stand(stage, o) {
    if (this.standIn) { stage.removeActor(this.standIn); this.standIn = null; } if (!o) return;
    const [x, z] = o.at, f = o.face || [x, z - 1]; this.standIn = stage.actor({ ...CHARACTERS[this.game.character].model, gun: o.gun }, x, z, Math.atan2(f[0] - x, f[1] - z), o.pose);
  }
  /** Cut to a fresh angle on whoever is speaking, unless the current shot has only just started. */
  cover(stage, who, dur) {
    const c = this.cam, a = this.actor(who); if (!c || c.hold || !a || !a.root.visible || a.moving || c.t < (c.on === a ? 4.5 : 2.2)) return;
    const s = coverage(stage, a, this.angle++, this.game.gfx.camera.position); if (!s) return;
    this.shot({ ...s, dur: Math.max(5, dur + 1) }); this.cam.on = a;
  }
  dur(t) { return Math.max(1.6, 0.9 + t.length * 0.052); }

  async play(stage, steps) {
    const g = this.game;
    for (const s of steps) {
      if (s.say !== undefined) {
        const t = this.text(s.say), a = this.actor(s.who), was = a?.pose; if (a && ['idle', 'talk'].includes(was)) a.pose = 'talk';
        if (a) { const near = stage.actors.filter((q) => q !== a && q.root.visible && !LIMP.includes(q.pose) && q.root.position.distanceTo(a.root.position) < 9); for (const q of near) q.lookAt = a; a.lookAt = this.standIn && this.standIn !== a ? this.standIn : near[0]; }
        if (!this.skip && !this.instant) this.cover(stage, s.who, s.dur || this.dur(t));
        if (!this.skip) { g.hud.say(this.name(s.who), t, s.style); g.audio.speak(t, { who: s.who, kind: 'dialogue' }); const end = stage.time + (s.dur || this.dur(t)), min = stage.time + 0.2; await stage.until(() => this.skip || this.instant || stage.time >= end || (stage.time > min && (g.input.pressed('fire') || g.input.pressed('interact') || g.input.pressed('jump')))); }
        if (a && a.pose === 'talk') a.pose = was; g.hud.clearSay();
      } else if (s.shot) this.shot(s.shot);
      else if (s.stand !== undefined) this.stand(stage, s.stand);
      else if (s.wait !== undefined && !s.fade) await this.pause(stage, s.wait);
      else if (s.fade) { g.hud.fade(s.fade === 'out' ? 1 : 0, this.skip ? 0.05 : s.dur ?? 1, s.color); if (s.wait !== false) await this.pause(stage, s.dur ?? 1); }
      else if (s.sfx) g.audio.play(s.sfx, { vol: s.vol ?? 1 });
      else if (s.pose) { const a = this.actor(s.pose.actor); if (a) { a.pose = s.pose.pose; a.blend = s.pose.blend || 9; } }
      else if (s.move) { const a = this.actor(s.move.actor); if (a) { const [x, z] = s.move.to; if (this.skip) { a.root.position.x = x; a.root.position.z = z; } else { a.moving = { x, z, speed: s.move.speed || 2 }; if (s.move.wait) { await stage.until(() => !a.moving || this.skip); if (a.moving) { a.moving = null; a.speed = 0; a.root.position.x = x; a.root.position.z = z; } } } } }
      else if (s.face) { const a = this.actor(s.face.actor); if (a) { const p = a.moving || a.root.position, yaw = Math.atan2(s.face.at[0] - p.x, s.face.at[1] - p.z); if (this.skip || this.instant) a.root.rotation.y = yaw; else if (a.moving) a.moving.yaw = yaw; else a.turnTo = yaw; } }
      else if (s.shake) { if (this.cam) this.cam.trauma = s.shake; }
      else if (s.blink) g.hud.blink(s.blink);
      else if (s.title) { g.hud.title(this.text(s.title), s.sub); await this.pause(stage, s.dur ?? 3); }
      else if (s.broadcast) await g.propaganda.scripted(stage, s.broadcast, () => this.skip || this.instant);
      else if (s.set) for (const k in s.set) g.profile.setFlag(k, s.set[k]);
      else if (s.call) await stage.hooks?.[s.call]?.();
      else if (s.if) { const v = g.profile.flags[s.if.flag], ok = 'is' in s.if ? v === s.if.is : !!v; await this.play(stage, (ok ? s.then : s.else) || []); }
      else if (s.choice) {
        this.skip = false; const c = s.choice, i = await this.choose(stage, this.text(c.prompt || ''), c.options.map((o) => this.text(o.text))), o = c.options[i];
        if (c.flag) g.profile.setFlag(c.flag, o.value ?? i);
        this.picked = o.value ?? i; if (o.steps) await this.play(stage, o.steps);
      }
    }
  }
  async pause(stage, t) { if (this.instant || this.skip) return; const end = stage.time + t; await stage.until(() => stage.time >= end || this.skip); }
  /** Keyboard/scroll driven so it works under pointer lock. Resolves to an index. */
  async choose(stage, prompt, options) {
    const g = this.game, I = g.input; let i = 0; const min = stage.time + 0.3; I.endFrame();
    g.hud.choice(prompt, options, i); this.choosing = options;
    const r = await stage.until(() => {
      if (this.autoChoice !== undefined && this.autoChoice !== null) { i = Math.min(this.autoChoice, options.length - 1); return { i }; }
      let d = 0; if (I.pressed('next') || I.pressed('back') || I.edges.has('ArrowDown')) d = 1; if (I.pressed('prev') || I.pressed('forward') || I.edges.has('ArrowUp')) d = -1;
      if (d) { i = (i + d + options.length) % options.length; g.hud.choice(prompt, options, i); g.audio.play('ui'); }
      for (let k = 0; k < options.length; k++) if (I.edges.has('Digit' + (k + 1))) { i = k; return { i }; }
      return stage.time > min && (I.pressed('fire') || I.pressed('interact') || I.edges.has('Enter')) && { i };
    });
    this.choosing = null; g.hud.choice(null); g.audio.play('ui'); I.endFrame(); return r.i;
  }
  shot(s) {
    const O = s.orbit, look = V(s.look), from = V(s.from || O.c); let to = V(s.to || s.from || O.c), dur = s.dur || 1;
    // Nothing is locked off: a shot with no move of its own creeps towards its subject and slides a little sideways.
    if (!s.to && !O && !s.still) { const d = look.clone().sub(from), l = d.length(), k = Math.min(0.16 * l, 0.5) / l; to.addScaledVector(d, k); to.x += d.z / l * 0.16; to.z -= d.x / l * 0.16; dur = Math.max(dur, 9); }
    this.cam = { from, to, look, lookTo: V(s.lookTo || s.look), dur, t: 0, orbit: O, hold: s.hold, fov: s.fov || 50, fovTo: s.fovTo || s.fov || 50, sway: s.shake ?? 0.35, trauma: 0, track: s.track && this.actor(s.track), follow: s.follow && this.actor(s.follow), roll: s.roll || 0 };
  }
  update(dt) {
    const g = this.game;
    this.holdT = g.input.isDown('jump') ? this.holdT + dt : 0; if (this.holdT > 0.9 && !this.choosing) this.skip = true;
    const c = this.cam; if (!c) return;
    c.t += dt; c.trauma = Math.max(0, c.trauma - dt * 1.5);
    const k = smooth(clamp(c.t / c.dur, 0, 1)), cam = g.gfx.camera, L = c.look.clone().lerp(c.lookTo, k), t = c.t;
    if (c.track) { const p = c.track.root.position; L.set(p.x, p.y + L.y, p.z); }
    if (c.orbit) { const o = c.orbit, a = lerp(o.a[0], o.a[1], k) * Math.PI / 180, r = lerp(o.r[0], o.r[1], k); cam.position.set(o.c[0] + Math.sin(a) * r, o.c[1] + lerp(o.h[0], o.h[1], k), o.c[2] + Math.cos(a) * r); }
    else { cam.position.lerpVectors(c.from, c.to, k); if (c.t > c.dur && c.dur > 2) cam.position.addScaledVector(c.to.clone().sub(c.from).normalize(), Math.min(0.2, (c.t - c.dur) * 0.02)); }
    if (c.follow) { const p = c.follow.root.position; cam.position.add(p); L.add(p); }
    cam.lookAt(L);
    const w = c.sway * 0.012, q = c.trauma ** 2 * 0.07;
    cam.rotation.x += Math.sin(t * 0.9) * w + Math.sin(t * 47) * q; cam.rotation.y += Math.sin(t * 0.63 + 1) * w + Math.sin(t * 53 + 2) * q; cam.rotation.z += c.roll + Math.sin(t * 0.5) * w * 0.6;
    cam.fov = lerp(cam.fov, lerp(c.fov, c.fovTo, k), c.t <= dt ? 1 : 0.2); cam.updateProjectionMatrix();
    const l = g.audio.listener ||= {}; l.x = cam.position.x; l.z = cam.position.z; l.yaw = cam.rotation.y;
  }
}
