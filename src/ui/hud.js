import { Vector3 } from 'three';
import { angleDiff, clamp } from '../engine/utils.js';
import { WEAPONS } from '../player/weapons.js';
import POTIONS from '../economy/potions.json';

export const el = (tag, cls = '', html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** All in-game overlay UI (DOM). Reads game state each frame; everything else is pushed via methods. */
export class Hud {
  constructor(root, game) {
    this.game = game; this.root = root;
    const h = this.h = el('div', 'hud'); root.append(h);
    h.innerHTML = `
      <div class="play">
        <div class="cross"><i></i><i></i><i></i><i></i><b></b></div><div class="hitm"></div><div class="dmg"></div><div class="parryfx">PARRY</div>
        <div class="stealth"><div class="eye"><span></span></div><small></small></div>
        <div class="tl"><div class="obj"></div><div class="side"></div><div class="wave"></div></div>
        <div class="tr"><div class="bacon"><span class="n">0</span><small>BACON</small></div><div class="lvl"><span></span><div class="bar"><i></i></div></div></div>
        <div class="bl"><div class="buffs"></div><div class="vit"><div class="armor"><i></i></div><div class="hp"><i></i><em></em></div><div class="hpn"></div></div></div>
        <div class="br"><div class="wname"></div><div class="ammo"><span class="mag"></span><span class="res"></span></div><div class="charge"><i></i></div></div>
        <div class="bc"><div class="abil"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17"/><circle class="p" cx="20" cy="20" r="17"/></svg><kbd></kbd><small></small></div><div class="quick"></div></div>
        <div class="prompt"></div><div class="marks"></div>
        <div class="boss"><span></span><div class="bar"><i></i></div></div><div class="warn"></div>
      </div>
      <div class="pa"><b>PA SYSTEM</b><p></p></div><div class="toasts"></div>
      <div class="lbox"><i></i><i></i></div><div class="lids"><i></i><i></i></div><div class="fade"></div>
      <div class="subs"><b></b><p></p></div><div class="choice"></div><div class="title"><h1></h1><p></p></div><div class="skip">Hold <kbd>Space</kbd> to skip</div>
      <div class="wheel"></div><div class="dead"><h1>YOU DIED</h1><p></p></div>`;
    this.$ = (s) => h.querySelector(s);
    this.q = {}; for (const k of ['cross', 'hitm', 'dmg', 'parryfx', 'stealth', 'obj', 'side', 'wave', 'buffs', 'wname', 'mag', 'res', 'prompt', 'marks', 'boss', 'warn', 'pa', 'toasts', 'lbox', 'lids', 'fade', 'subs', 'choice', 'title', 'skip', 'wheel', 'dead', 'play', 'charge', 'abil', 'quick', 'hpn']) this.q[k] = this.$('.' + k);
    this.wheelOpen = false; this.wx = 0; this.wy = 0; this.memo = {}; this.markEls = [];
  }
  set(k, v, fn) { if (this.memo[k] !== v) { this.memo[k] = v; fn(v); } }
  txt(e, k, v) { this.set(k, v, () => { e.textContent = v; }); }
  show(v) { this.h.classList.toggle('on', v); }

  update(dt) {
    const g = this.game, P = g.player, p = g.profile, W = g.weapons, d = W.def, a = W.ammo, q = this.q, cine = g.cinematic;
    this.set('cine', cine, (v) => { q.play.style.opacity = v ? 0 : 1; q.skip.classList.toggle('on', v); });
    // Vitals
    const hp = Math.ceil(P.hp); this.set('hp', hp, () => { this.$('.hp i').style.width = hp / P.maxHp * 100 + '%'; this.$('.hp').classList.toggle('low', hp < P.maxHp * 0.3); this.$('.hp em').style.width = hp / P.maxHp * 100 + '%'; });
    this.txt(q.hpn, 'hpn', hp + (P.over > 0 ? ` +${Math.ceil(P.over)}` : '') + (p.armor > 0 ? `  ·  ${Math.ceil(p.armor)} armor` : ''));
    this.set('arm', Math.ceil(p.armor + P.over), (v) => { this.$('.armor i').style.width = clamp(v / P.maxHp, 0, 1) * 100 + '%'; });
    // Weapon
    this.txt(q.wname, 'wn', d.name);
    const melee = d.kind === 'melee', bat = !!d.battery;
    this.txt(q.mag, 'mag', melee ? '' : d.infinite ? '∞' : bat ? Math.ceil(a.battery) + 's' : String(a.mag)); this.txt(q.res, 'res', melee || d.infinite || bat ? '' : '/ ' + a.reserve);
    this.set('lowammo', !melee && !d.infinite && !bat && a.mag <= d.mag * 0.25, (v) => q.mag.classList.toggle('low', v));
    const ch = W.charged?.id === W.cur ? W.charged.t / W.charged.max : d.charge ? a.kills / d.charge.kills : d.throw ? 1 - clamp(W.throwCd / d.throw.cooldown, 0, 1) : -1;
    this.set('ch', Math.round(ch * 50), () => { q.charge.style.display = ch < 0 ? 'none' : 'block'; this.$('.charge i').style.width = ch * 100 + '%'; q.charge.classList.toggle('full', !!W.charged || (d.throw && ch >= 1)); });
    // Economy
    this.shown = this.shown ?? p.bacon; this.shown += (p.bacon - this.shown) * Math.min(1, dt * 9); this.txt(this.$('.bacon .n'), 'bac', Math.round(this.shown).toLocaleString());
    this.txt(this.$('.lvl span'), 'lv', 'LEVEL ' + p.level); this.set('xp', Math.round(p.xpBar() * 100), (v) => { this.$('.lvl i').style.width = v + '%'; });
    // Crosshair
    const spr = d.kind === 'melee' ? 5 : 5 + (W.adsHeld ? 0 : 5 + P.speedNow * 1.1) + W.kickZ * 160; this.set('spr', Math.round(spr), (v) => q.cross.style.setProperty('--g', v + 'px')); this.set('ads', W.adsHeld, (v) => q.cross.classList.toggle('ads', v)); this.set('blk', P.blocking, (v) => q.cross.classList.toggle('blk', v));
    // Ability
    const A = g.abilities, def = A.def; if (def) { this.set('abt', def.ui?.join() || '', () => { q.abil.classList.toggle('tint', !!def.ui); if (def.ui) { q.abil.style.setProperty('--a1', def.ui[0]); q.abil.style.setProperty('--a2', def.ui[1]); } }); this.txt(this.$('.abil small'), 'abn', A.activeT > 0 ? `${def.name} ${Math.ceil(A.activeT)}s` : A.cd > 0 ? Math.ceil(A.cd) + 's' : def.name); this.txt(this.$('.abil kbd'), 'abk', g.input.label('ability')); const k = A.activeT > 0 ? A.activeT / def.duration : 1 - A.cd / def.cooldown; this.set('abp', Math.round(k * 107), (v) => { this.$('.abil .p').style.strokeDashoffset = 107 - v; }); this.set('abr', A.cd <= 0, (v) => q.abil.classList.toggle('ready', v)); }
    this.set('quick', JSON.stringify(p.items) + g.input.label('wheel'), () => { const c1 = p.item('cure1'), c2 = p.item('cure2'), pot = Object.entries(p.items).filter(([k, n]) => n && !k.startsWith('cure')).reduce((s, [, n]) => s + n, 0); q.quick.innerHTML = `<span title="Level 1 Cure">Ⅰ&thinsp;×${c1}</span><span>Ⅱ&thinsp;×${c2}</span><span><kbd>${g.input.label('wheel')}</kbd> ${pot} potions</span>`; });
    const bs = [P.invulnT > 0 ? `<span class="over">invincible <b>${Math.ceil(P.invulnT)}s</b></span>` : '', A.cold ? `<span class="speed">ice weapons <b>${Math.ceil(A.activeT)}s</b></span>` : '', ...Object.entries(P.buffs).map(([k, b]) => `<span class="${k}">${k} +${Math.round(b.value * 100)}% <b>${Math.ceil(b.t)}s</b></span>`), P.over > 0 ? `<span class="over">overshield <b>${Math.ceil(P.overT)}s</b></span>` : ''].join(''); this.set('buffs', bs, (v) => { q.buffs.innerHTML = v; });
    // Prompt
    this.set('pr', g.prompt ? g.prompt + g.input.label('interact') : '', () => { q.prompt.innerHTML = g.prompt ? `<kbd>${g.input.label('interact')}</kbd> ${esc(g.prompt)}` : ''; });
    // Stealth
    let aw = 0, un = 0; for (const e of g.enemies) if (e.hostile && !e.alert) { un++; aw = Math.max(aw, e.awareness); }
    const alert = g.enemies.some((e) => e.hostile && e.alert); this.set('st', un && !alert ? Math.round(aw * 20) + (P.crouched ? 100 : 0) + g.lures * 1000 : -1, (v) => { q.stealth.classList.toggle('on', v >= 0); q.stealth.classList.toggle('hot', aw > 0.4); this.$('.eye span').style.width = aw * 100 + '%'; this.$('.stealth small').textContent = (aw > 0.4 ? 'SUSPICIOUS' : P.crouched ? 'CROUCHED' : 'UNSEEN') + `  ·  ${g.input.label('throw')} LURE ×${g.lures}`; });
    this.markers(g); if (this.wheelOpen || g.input.isDown('wheel')) this.updateWheel();
    this.fadeTick(dt);
  }
  fadeTick(dt) { const f = this.f; if (!f) return; f.t += dt; const k = f.dur <= 0 ? 1 : clamp(f.t / f.dur, 0, 1); this.q.fade.style.opacity = f.from + (f.to - f.from) * k; if (k >= 1) this.f = null; }
  fade(to, dur = 1, color = '#000') { this.q.fade.style.background = color; this.f = { from: parseFloat(this.q.fade.style.opacity || 0), to, dur, t: 0 }; }

  markers(g) {
    const list = (g.stage?.markers || []).filter((m) => !m.near || Math.hypot(m.pos.x - g.player.pos.x, m.pos.z - g.player.pos.z) < m.near), box = this.q.marks, cam = g.gfx.camera, v = this._v ||= new Vector3();
    while (this.markEls.length < list.length) { const e = el('div', 'mark', '<i></i><span></span>'); box.append(e); this.markEls.push(e); }
    this.markEls.forEach((e, i) => {
      const m = list[i]; if (!m) { e.style.display = 'none'; return; }
      v.copy(m.pos).project(cam); let x = v.x, y = v.y; const behind = v.z > 1;
      if (behind) { x = -x; y = -1; const s = Math.max(Math.abs(x), 0.01); x = x / s * 0.9; } x = clamp(x, -0.92, 0.92); y = clamp(y, -0.5, 0.8);
      const d = Math.hypot(m.pos.x - g.player.pos.x, m.pos.z - g.player.pos.z);
      e.style.display = 'block'; e.style.transform = `translate(${(x * 0.5 + 0.5) * innerWidth}px,${(0.5 - y * 0.5) * innerHeight}px)`; e.style.color = m.color || ''; e.lastChild.textContent = `${m.label ? m.label + ' · ' : ''}${Math.round(d)}m`; e.style.opacity = d < 3 ? 0.35 : 1;
    });
  }
  // ---- potion wheel ----
  updateWheel() {
    const g = this.game, I = g.input, w = this.q.wheel, hold = I.isDown('wheel') && g.controlsOn && !g.player.dead;
    if (hold && !this.wheelOpen) { this.wheelOpen = true; this.wx = this.wy = 0; this.sel = -1; const ids = this.wids = Object.keys(POTIONS).filter((k) => g.profile.item(k) > 0); w.innerHTML = `<div class="hubt"></div>` + ids.map((id, i) => { const an = i / ids.length * 6.283 - 1.571; return `<div class="slot" style="left:${50 + Math.cos(an) * 38}%;top:${50 + Math.sin(an) * 38}%;--c:${POTIONS[id].color}"><i></i><b>×${g.profile.item(id)}</b><small>${POTIONS[id].short}</small></div>`; }).join(''); w.classList.add('on'); w.querySelector('.hubt').innerHTML = ids.length ? 'Move mouse<br>release to use' : 'No potions<br>visit Trevor.exe'; }
    if (this.wheelOpen && hold) { this.wx = clamp(this.wx + I.dx, -90, 90); this.wy = clamp(this.wy + I.dy, -90, 90); const n = this.wids.length; let s = -1; if (n && Math.hypot(this.wx, this.wy) > 22) s = Math.round(((Math.atan2(this.wy, this.wx) + 1.571 + 6.283) % 6.283) / 6.283 * n) % n; if (s !== this.sel) { this.sel = s; w.querySelectorAll('.slot').forEach((e, i) => e.classList.toggle('sel', i === s)); if (s >= 0) { w.querySelector('.hubt').innerHTML = `<b>${POTIONS[this.wids[s]].name}</b><br>${POTIONS[this.wids[s]].desc}`; g.audio.play('ui'); } } }
    if (this.wheelOpen && !hold) { this.wheelOpen = false; w.classList.remove('on'); if (this.sel >= 0) g.usePotion(this.wids[this.sel]); }
  }
  // ---- pushes ----
  toast(t, kind = '') { const e = el('div', 'toast ' + kind, esc(t)); this.q.toasts.append(e); while (this.q.toasts.children.length > 5) this.q.toasts.firstChild.remove(); setTimeout(() => e.classList.add('out'), 2600); setTimeout(() => e.remove(), 3100); }
  achievement(a) { const e = el('div', 'toast ach', `<small>ACHIEVEMENT</small><b>${esc(a.name)}</b><span>${esc(a.desc)}</span>`); this.q.toasts.append(e); setTimeout(() => e.classList.add('out'), 5200); setTimeout(() => e.remove(), 5700); }
  pulse(e, cls) { e.className = e.className.split(' ')[0]; void e.offsetWidth; e.className += ' ' + cls; }
  hitmarker(kill, head) { this.pulse(this.q.hitm, kill ? 'kill' : head ? 'crit' : 'hit'); }
  parry() { this.pulse(this.q.parryfx, 'on'); }
  damageFrom(p) { const g = this.game, a = angleDiff(g.player.yaw + Math.PI, Math.atan2(p.x - g.player.pos.x, p.z - g.player.pos.z)); const e = el('i'); e.style.transform = `rotate(${-a}rad)`; this.q.dmg.append(e); setTimeout(() => e.remove(), 900); }
  objective(t) { if (t !== this.memo.obj) { this.memo.obj = t; this.q.obj.textContent = t || ''; this.pulse(this.q.obj, t ? 'new' : 'none'); } }
  /** Second line under the objective: side quests and raids. */
  side(t) { if (t !== this.memo.side) { this.memo.side = t; this.q.side.textContent = t || ''; } }
  wave(t) { this.q.wave.textContent = t || ''; }
  boss(b) { this.q.boss.classList.toggle('on', !!b); if (b) { this.txt(this.$('.boss span'), 'bn', b.name); this.$('.boss i').style.width = clamp(b.hp / b.maxHp, 0, 1) * 100 + '%'; } }
  warn(t) { this.txt(this.q.warn, 'warn', t || ''); this.q.warn.classList.toggle('on', !!t); }
  say(who, t, style = '') { this.q.subs.className = 'subs on ' + style; this.q.subs.children[0].textContent = who || ''; this.q.subs.children[1].textContent = t; }
  clearSay() { this.q.subs.className = 'subs'; }
  pa(t, big) { this.q.pa.classList.toggle('on', !!t); this.q.pa.classList.toggle('big', !!big); if (t) this.q.pa.children[1].textContent = t; }
  letterbox(v) { this.q.lbox.classList.toggle('on', v); }
  /** Eyelids: 'closed' | 'open' | 'wake' (a slow double blink). */
  blink(mode) { this.q.lids.className = 'lids ' + mode; }
  title(big, small = '', hold = 3) { const t = this.q.title; t.children[0].textContent = big; t.children[1].textContent = small; this.pulse(t, 'on'); clearTimeout(this.tt); this.tt = setTimeout(() => t.classList.remove('on'), hold * 1000); }
  choice(prompt, opts, sel) { const c = this.q.choice; c.classList.toggle('on', prompt !== null); if (prompt === null) return; c.innerHTML = `<p>${esc(prompt)}</p>` + opts.map((o, i) => `<div class="${i === sel ? 'sel' : ''}"><kbd>${i + 1}</kbd>${esc(o)}</div>`).join('') + '<small>Scroll or W/S to select, click to confirm</small>'; }
  dead(v, t = '') { this.q.dead.classList.toggle('on', v); this.q.dead.children[1].textContent = t; }
  resetStage() { this.boss(null); this.warn(''); this.pa(null); this.clearSay(); this.choice(null); this.letterbox(false); this.blink('open'); this.dead(false); this.wave(''); this.objective(''); this.side(''); this.q.title.classList.remove('on'); this.wheelOpen = false; this.q.wheel.classList.remove('on'); this.q.skip.classList.remove('on'); }
}
