import { Vector3 } from 'three';
import { clamp, lerp, smooth } from '../engine/utils.js';

const V = (a) => new Vector3(...a);

/**
 * Plays cutscenes described as JSON step lists (see chapters/*.json). One step = one object:
 *  {say, who, dur?}  {shot:{from,look,to?,lookTo?,dur?,fov?,shake?}}  {wait}  {fade:'out'|'in', dur, color?}  {sfx}
 *  {pose:{actor,pose}}  {move:{actor,to:[x,z],speed?,wait?}}  {face:{actor,at:[x,z]}}  {shake}  {blink}  {title, sub}
 *  {choice:{flag,prompt,options:[{text,value,steps?}]}}  {if:{flag,is},then,else}  {set:{flag:value}}  {call}  {broadcast}
 * Text may be a string or {CharacterName: '...', default: '...'}; {player} expands to the character's name.
 */
export class Sequencer {
  constructor(game) { this.game = game; this.cam = null; this.skip = false; this.holdT = 0; this.instant = false; }
  text(t) { const c = this.game.character; const s = typeof t === 'object' ? t[c] ?? t.default : t; return s.replaceAll('{player}', c); }
  name(w) { return w === 'player' ? this.game.character : w; }

  async run(stage, steps, actors = {}) {
    const g = this.game;
    this.actors = actors; this.skip = false; g.cinematic = true; g.hud.letterbox(true); this.cam = null;
    try { await this.play(stage, steps); }
    finally { if (g.stage === stage) { g.cinematic = false; g.hud.letterbox(false); g.hud.clearSay(); g.input.endFrame(); this.cam = null; g.gfx.camera.fov = g.settings.fov; g.gfx.camera.updateProjectionMatrix(); } }
  }
  /** Dialogue over live gameplay: no camera or control changes. */
  async bark(stage, lines) { for (const l of lines) { const t = this.text(l.say); this.game.hud.say(this.name(l.who), t); this.game.audio.speak(t, { who: l.who, kind: 'dialogue' }); await stage.wait(l.dur || this.dur(t)); } this.game.hud.clearSay(); }
  dur(t) { return Math.max(1.6, 0.9 + t.length * 0.052); }

  async play(stage, steps) {
    const g = this.game;
    for (const s of steps) {
      if (s.say !== undefined) {
        const t = this.text(s.say), a = this.actors[s.who?.toLowerCase()], was = a?.pose; if (a && ['idle', 'talk'].includes(was)) a.pose = 'talk';
        if (!this.skip) { g.hud.say(this.name(s.who), t, s.style); g.audio.speak(t, { who: s.who, kind: 'dialogue' }); const end = stage.time + (s.dur || this.dur(t)), min = stage.time + 0.2; await stage.until(() => this.skip || this.instant || stage.time >= end || (stage.time > min && (g.input.pressed('fire') || g.input.pressed('interact') || g.input.pressed('jump')))); }
        if (a && a.pose === 'talk') a.pose = was; g.hud.clearSay();
      } else if (s.shot) this.shot(s.shot, stage);
      else if (s.wait !== undefined) await this.pause(stage, s.wait);
      else if (s.fade) { g.hud.fade(s.fade === 'out' ? 1 : 0, this.skip ? 0.05 : s.dur ?? 1, s.color); await this.pause(stage, s.dur ?? 1); }
      else if (s.sfx) g.audio.play(s.sfx, { vol: s.vol ?? 1 });
      else if (s.pose) { const a = this.actors[s.pose.actor]; if (a) { a.pose = s.pose.pose; if (s.pose.blend) a.blend = s.pose.blend; } }
      else if (s.move) { const a = this.actors[s.move.actor]; if (a) { const [x, z] = s.move.to; if (this.skip) { a.root.position.x = x; a.root.position.z = z; } else { a.moving = { x, z, speed: s.move.speed || 2 }; if (s.move.wait) { await stage.until(() => !a.moving || this.skip); if (a.moving) { a.moving = null; a.speed = 0; a.root.position.x = x; a.root.position.z = z; } } } } }
      else if (s.face) { const a = this.actors[s.face.actor]; if (a) a.root.rotation.y = Math.atan2(s.face.at[0] - a.root.position.x, s.face.at[1] - a.root.position.z); }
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
  shot(s, stage) { this.cam = { from: V(s.from), to: V(s.to || s.from), look: V(s.look), lookTo: V(s.lookTo || s.look), dur: s.dur || 1, t: 0, fov: s.fov || 50, sway: s.shake ?? 0.35, trauma: 0, track: s.track && this.actors[s.track], roll: s.roll || 0 }; }
  update(dt) {
    const g = this.game;
    this.holdT = g.input.isDown('jump') ? this.holdT + dt : 0; if (this.holdT > 0.9 && !this.choosing) this.skip = true;
    const c = this.cam; if (!c) return;
    c.t += dt; c.trauma = Math.max(0, c.trauma - dt * 1.5);
    const k = smooth(clamp(c.t / c.dur, 0, 1)), cam = g.gfx.camera, L = c.look.clone().lerp(c.lookTo, k), t = c.t;
    if (c.track) { const p = c.track.root.position; L.set(p.x, p.y + L.y, p.z); }
    cam.position.lerpVectors(c.from, c.to, k); cam.lookAt(L);
    const w = c.sway * 0.012, q = c.trauma ** 2 * 0.07;
    cam.rotation.x += Math.sin(t * 0.9) * w + Math.sin(t * 47) * q; cam.rotation.y += Math.sin(t * 0.63 + 1) * w + Math.sin(t * 53 + 2) * q; cam.rotation.z += c.roll + Math.sin(t * 0.5) * w * 0.6;
    cam.fov = lerp(cam.fov, c.fov, c.t <= dt ? 1 : 0.2); cam.updateProjectionMatrix();
    const l = g.audio.listener ||= {}; l.x = cam.position.x; l.z = cam.position.z; l.yaw = cam.rotation.y;
  }
}
