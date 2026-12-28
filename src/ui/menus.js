import { el, esc } from './hud.js';
import { ACTIONS, codeName } from '../engine/settings.js';
import { CHARACTERS } from '../player/abilities.js';
import { WEAPONS } from '../player/weapons.js';
import POTIONS from '../economy/potions.json';
import ARMOR from '../economy/armor.json';
import PROG from '../economy/progression.json';
import ACH from '../story/achievements.json';
import { STAGES } from '../story/stages.js';

/** Every full-screen menu. Each method renders into one container; nothing here runs game logic beyond buying/equipping. */
export class Menus {
  constructor(root, game) { this.game = game; this.box = el('div', 'menu'); root.append(this.box); this.open = null; this.pickedChar = 'Obi'; addEventListener('keydown', (e) => { if (this.open && !game.input.capture && e.code === 'Escape') this.back(); }); }
  show(name, arg) { this.game.hud.h.classList.add('under'); this.stopMix(); this.open = name; this.box.classList.add('on'); this.box.innerHTML = ''; this[name](arg); this.box.scrollTop = 0; }
  hide() { this.game.hud.h.classList.remove('under'); this.stopMix(); this.open = null; this.box.classList.remove('on'); this.box.innerHTML = ''; }
  back() { const g = this.game, o = this.open; if (g.uiOpen) { g.closeUi(); return; } if (o === 'pause') return; if (o === 'main') return; this.show(g.stage && !g.stage.def.backdrop ? 'pause' : 'main'); }
  render(html, on = {}) { this.box.innerHTML = html; this.bind(on); }
  bind(on) { this.box.querySelectorAll('[data-a]').forEach((b) => { b.onclick = () => { this.game.audio.start(); this.game.audio.play('ui'); on[b.dataset.a]?.(b.dataset.v, b); }; }); }
  nav(items) { return '<div class="nav">' + items.filter(Boolean).map(([a, t, s, dis]) => `<button data-a="${a}" ${dis ? 'disabled' : ''}>${t}${s ? `<small>${s}</small>` : ''}</button>`).join('') + '</div>'; }

  main() {
    const g = this.game, r = g.profile.run, ch = r && STAGES[r.stage];
    this.render(`<div class="main"><h1>Undead<span>Siege</span></h1><p class="tag">King Yoshi has a serum, an army, and a list of grievances. You have a pistol.</p>${this.nav([
      r && ch && !r.done && ['cont', 'Continue', `${r.character}, ${ch.title}`], ['new', 'New story'], ['surv', 'Survival', g.profile.bestWave ? 'best wave ' + g.profile.bestWave : 'endless waves, account-wide progress'], g.profile.reached.length > 1 && r && ['stages', 'Chapter select'], ['ach', 'Achievements', `${Object.keys(g.profile.achievements).length} of ${Object.keys(ACH).length}`], ['set', 'Settings']])}</div>`,
    { cont: () => g.continueStory(), new: () => this.show('chars', 'story'), surv: () => this.show('chars', 'survival'), ach: () => this.show('achievements'), set: () => this.show('settings'), stages: () => this.show('stages') });
  }
  chars(mode) {
    const g = this.game, over = mode === 'story' && g.profile.run && !g.profile.run.done;
    const draw = () => this.render(`<div class="panel"><div class="top"><div><h2>Who are you?</h2><p class="sub">Everyone fights the same. Nobody's ability is the same.${mode === 'story' ? ' Play as Saad, Abdullah or Burger and they are no longer among the missing.' : ''}</p></div><button class="btn" data-a="back">Back</button></div><div class="chars">${Object.entries(CHARACTERS).map(([n, c]) => `<button data-a="pick" data-v="${n}" class="${n === this.pickedChar ? 'sel' : ''} ${c.ui ? 'tint' : ''}" ${c.ui ? `style="--a1:${c.ui[0]};--a2:${c.ui[1]}"` : ''}><b>${n}</b><em>${esc(c.name)}</em><p>${esc(c.desc)} ${c.cooldown}s cooldown.</p></button>`).join('')}</div><p style="margin:22px 0"><button class="btn pri" data-a="go">Play as ${this.pickedChar}</button> ${over ? `<small style="color:var(--dim);margin-left:12px">Replaces your current story (${g.profile.run.character}). Bacon, level and gear are kept.</small>` : ''}</p></div>`,
      { back: () => this.back(), pick: (v) => { this.pickedChar = v; draw(); }, go: () => (mode === 'story' ? g.newStory(this.pickedChar) : g.survival()) }); draw();
  }
  stages() {
    const g = this.game; this.render(`<div class="panel"><div class="top"><div><h2>Chapter select</h2><p class="sub">Replays from here using your current story choices.</p></div><button class="btn" data-a="back">Back</button></div>${Object.values(STAGES).filter((s) => s.chapter && g.profile.reached.includes(s.id)).map((s) => `<div class="row"><div><b>${esc(s.title)}</b><p>Chapter ${s.chapter}</p></div><button class="btn" data-a="go" data-v="${s.id}">Play</button></div>`).join('')}</div>`,
      { back: () => this.back(), go: (v) => { const r = g.profile.run; r.at = null; r.done = false; r.stage = v; g.continueStory(); } });
  }
  pause(note) { const g = this.game; this.render(`<div class="main"><h1 style="font-size:80px">Paused</h1><p class="tag">${esc(note || g.stage.def.title || '')}</p>${this.nav([['res', 'Resume'], !g.stage.def.survival && ['chk', 'Restart from checkpoint'], ['set', 'Settings'], ['quit', 'Save and quit to menu']])}</div>`, { res: () => g.resume(), chk: () => { g.menus.hide(); g.beginPlay(() => g.loadStage(g.stage.id)); }, set: () => this.show('settings'), quit: () => g.toMenu() }); }
  achievements() { const g = this.game.profile.achievements; this.render(`<div class="panel"><div class="top"><h2>Achievements</h2><button class="btn" data-a="back">Back</button></div><div class="achs">${Object.entries(ACH).map(([id, a]) => `<div class="${g[id] ? 'got' : ''}"><b>${a.hidden && !g[id] ? 'Hidden' : esc(a.name)}</b><p>${a.hidden && !g[id] ? 'Keep looking.' : esc(a.desc)}</p></div>`).join('')}</div></div>`, { back: () => this.back() }); }

  settings() {
    const g = this.game, S = g.settings, rng = (k, t, a, b, st) => `<label class="set"><span>${t}</span><input type="range" data-k="${k}" min="${a}" max="${b}" step="${st}" value="${S[k]}"></label>`, chk = (k, t) => `<label class="set"><span>${t}</span><input type="checkbox" data-k="${k}" ${S[k] ? 'checked' : ''}></label>`, sel = (k, t, o) => `<label class="set"><span>${t}</span><select data-k="${k}">${o.map(([v, n]) => `<option value="${v}" ${S[k] === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
    this.render(`<div class="panel"><div class="top"><h2>Settings</h2><button class="btn" data-a="back">Done</button></div><div class="cols"><div><h3>Game</h3>${sel('difficulty', 'Difficulty', [['normal', 'Normal'], ['hard', 'Hard (+28% enemy damage)']])}${rng('sensitivity', 'Mouse sensitivity', 0.2, 3, 0.05)}${rng('fov', 'Field of view', 60, 100, 1)}${chk('invertY', 'Invert look')}${chk('thirdPerson', `Third-person camera (${esc(g.input.label('camera'))} in play)`)}<h3>Picture and sound</h3>${sel('quality', 'Graphics', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']])}<p style="font-size:14px;color:var(--dim)">Running on ${esc(g.gfx.gpu.name || 'an unknown GPU')}.${g.gfx.gpu.integrated ? ' This is the integrated graphics chip, so detail is limited. If this computer also has an NVIDIA or AMD graphics card, open Windows Settings, System, Display, Graphics, set your browser to High performance, and restart it.' : ''}</p>${rng('volume', 'Volume', 0, 1, 0.05)}${rng('ambience', 'Ambience', 0, 1, 0.05)}<div class="set"><span>Fullscreen (also stops Ctrl+W closing the tab)</span><button class="btn" data-a="full">Toggle</button></div></div>
      <div><h3>Controls</h3>${Object.entries(ACTIONS).map(([k, n]) => `<div class="set"><span>${n}</span><button class="btn" data-a="bind" data-v="${k}">${S.binds[k].map(codeName).join(' or ') || 'unbound'}</button></div>`).join('')}<p style="margin-top:12px"><button class="btn" data-a="reset">Reset controls</button></p></div></div></div>`,
    { back: () => this.back(), reset: () => { S.resetBinds(); this.show('settings'); }, bind: (k, b) => { b.textContent = 'Press a key'; b.classList.add('wait'); setTimeout(() => { g.input.capture = (code) => { if (code !== 'Escape') S.rebind(k, code); const y = this.box.scrollTop; this.show('settings'); this.box.scrollTop = y; }; }, 60); },
      full: async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else { await document.documentElement.requestFullscreen(); await navigator.keyboard?.lock?.(['ControlLeft', 'KeyW', 'KeyC', 'KeyR', 'Tab', 'Escape'].slice(0, 5)); } } catch { /* fullscreen refused */ } } });
    this.box.querySelectorAll('[data-k]').forEach((i) => { i.oninput = () => { const k = i.dataset.k; S[k] = i.type === 'checkbox' ? i.checked : i.type === 'range' ? +i.value : i.value; S.save(); g.audio.applyVolume(); if (k === 'quality') { S.qualityPicked = true; S.save(); g.gfx.applyQuality(); } }; });
  }

  // ---- vendors ----
  shop(title, sub, body, on) {
    const g = this.game, y = this.box.scrollTop;
    this.render(`<div class="panel"><div class="top"><div><h2>${title}</h2><p class="sub">${sub}</p></div><div class="row" style="border:0;padding:0"><span class="cost">${g.profile.bacon.toLocaleString()} bacon</span><button class="btn" data-a="leave">Leave</button></div></div>${body}</div>`, { leave: () => g.closeUi(), ...on }); this.box.scrollTop = y;
  }
  row(name, desc, act, cost, lock, val, done) { const p = this.game.profile, poor = cost && p.bacon < cost; return `<div class="row ${lock ? 'locked' : ''}"><div><b>${esc(name)}</b><p>${esc(desc)}</p></div><div class="r">${cost && !done ? `<span class="cost">${cost.toLocaleString()}</span>` : ''}<button class="btn" data-a="${act}" data-v="${val}" ${lock || poor || done ? 'disabled' : ''}>${done || lock || (poor ? 'Too expensive' : 'Buy')}</button></div></div>`; }
  bought(msg) { this.game.audio.play('buy'); this.game.hud.toast(msg, 'good'); this.game.profile.save(); }
  joker() {
    const g = this.game, p = g.profile, draw = () => {
      const stat = (w) => w.kind === 'beam' ? `${w.damage}/sec${w.burn ? ` + ${w.burn}/sec burn` : ''}${w.slow ? ', 50% slow' : ''}. ${w.battery}s battery, ${w.recharge}s recharge.` : w.kind === 'melee' ? `${w.damage} per swing, ${w.range}m reach.` : `${w.damage.toLocaleString()} damage${w.projectile?.radius ? ', explosive' : ''}. ${w.mag} loaded, ${w.reserve} spare.`;
      const list = (s) => Object.entries(WEAPONS).filter(([, w]) => w.slot === s && w.vendor).map(([id, w]) => this.row(w.name, `${stat(w)} ${w.blurb}`, 'buy', w.vendor.cost, p.lockReason(w.vendor), id, p.weapons.includes(id) && 'Owned')).join('');
      const full = p.weapons.every((id) => { const w = WEAPONS[id], a = p.ammo[id]; return !w.mag || !a || (a.reserve >= w.reserve && a.mag >= w.mag); });
      this.shop('The Joker', '“Everything here fell off a truck. I pushed the truck.”', this.row('Fill all ammo', 'Tops up every gun you own.', 'ammo', PROG.ammoRefillCost, null, '', full && 'Full') + `<h3>Primary</h3>${list('primary')}<h3>Secondary</h3>${list('secondary')}<h3>Melee</h3>${list('melee')}`,
        { buy: (id) => { if (p.spend(WEAPONS[id].vendor.cost)) { p.weapons.push(id); g.weapons.add(id); this.bought(WEAPONS[id].name); } draw(); }, ammo: () => { if (p.spend(PROG.ammoRefillCost)) { g.weapons.refillAll(); this.bought('Ammo filled'); } draw(); } });
    }; draw();
  }
  armor() {
    const g = this.game, p = g.profile, draw = () => this.shop('John Armor', '“Name’s John. I sell armor. Nobody ever asks a follow-up.”', `<p style="color:var(--dim)">Wearing ${Math.ceil(p.armor)} points. Armor absorbs damage until it breaks. A new set replaces the old one.</p>` + Object.entries(ARMOR).map(([id, a]) => this.row(a.name, `Absorbs ${a.absorbs} damage. ${a.blurb}`, 'buy', a.cost, p.lockReason(a), id, p.armor >= a.absorbs && 'Not needed')).join(''), { buy: (id) => { if (p.spend(ARMOR[id].cost)) { p.armor = ARMOR[id].absorbs; this.bought(ARMOR[id].name); } draw(); } }); draw();
  }
  trevor(tab = 'buy') {
    const g = this.game, p = g.profile, draw = () => { this.shop('Trevor.exe', '“HELLO. I AM A RECORDING OF A MAN WHO LOVED CHEMISTRY.”', `<div class="tabs"><button data-a="tab" data-v="buy" class="${tab === 'buy' ? 'sel' : ''}">Buy</button><button data-a="tab" data-v="mix" class="${tab === 'mix' ? 'sel' : ''}">Mix it yourself</button></div><p style="color:var(--dim)">${tab === 'buy' ? 'You can carry three of each.' : 'Costs less. Stop all three pours in the green or you lose the ingredients.'}</p>` + Object.entries(POTIONS).map(([id, d]) => this.row(`${d.name} (${p.item(id)} of ${PROG.itemCap})`, d.desc, tab, tab === 'buy' ? d.cost : d.mix, p.lockReason(d), id, p.item(id) >= PROG.itemCap && 'Full')).join(''),
      { tab: (v) => { tab = v; draw(); }, buy: (id) => { if (p.spend(POTIONS[id].cost)) { p.addItem(id); this.bought(POTIONS[id].name); } draw(); }, mix: (id) => { if (p.spend(POTIONS[id].mix)) this.mix(id); } }); if (tab === 'mix') this.box.querySelectorAll('[data-a=mix]:not(:disabled)').forEach((b) => { b.textContent = 'Mix'; }); }; draw();
  }
  /** Three pours, each faster with a smaller target. */
  mix(id) {
    const g = this.game, d = POTIONS[id]; let step = 0, t = 0, zone, w;
    const next = () => { w = 0.2 - step * 0.045 - d.level * 0.012; zone = 0.1 + Math.random() * (0.8 - w); t = 0; this.render(`<div class="panel"><div class="top"><h2>Mixing ${esc(d.name)}</h2></div><div class="mix"><h3>Pour ${step + 1} of 3</h3><div class="track"><i style="left:${zone * 100}%;width:${w * 100}%"></i><b></b></div><button class="btn pri" data-a="stop">Stop pouring (Space)</button></div></div>`, { stop }); this.needle = this.box.querySelector('.track b'); this.box.querySelector('.btn').focus(); };
    const pos = () => { const q = (t * (0.55 + step * 0.22)) % 2; return q > 1 ? 2 - q : q; };
    const stop = () => { const x = pos(); if (x < zone || x > zone + w) { g.audio.play('glass'); g.hud.toast('Ruined. The ingredients are gone.', 'bad'); g.profile.save(); this.show('trevor', 'mix'); return; } g.audio.play('drink'); step++; if (step >= 3) { this.stopMix(); g.profile.addItem(id); this.bought(d.name + ' mixed'); this.show('trevor', 'mix'); } else next(); };
    let last = performance.now(); const tick = (n) => { t += (n - last) / 1000; last = n; this.needle.style.left = pos() * 100 + '%'; this.mixRaf = requestAnimationFrame(tick); };
    next(); this.mixTest = () => zone + w / 2; this.mixStop = stop; this.mixRaf = requestAnimationFrame(tick);
  }
  stopMix() { cancelAnimationFrame(this.mixRaf); }
  note(o) { this.render(`<div class="note ${o.term ? 'term' : ''}"><h3>${esc(o.title)}</h3>${esc(o.text)}<br><button class="btn" data-a="x">Close</button></div>`, { x: () => this.game.closeUi() }); this.box.querySelector('.btn').focus(); }
  credits(o) { this.render(`<div class="credits"><h1>Thank You For Playing</h1><p>Play again with other characters to explore different outcomes and easter eggs.</p>${o.extra ? `<p class="extra">${esc(o.extra)}</p>` : ''}<p>${esc(o.summary)}</p><button class="btn" data-a="x">Back to menu</button></div>`, { x: () => this.game.toMenu() }); }
}
