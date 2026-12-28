import { clamp, rand } from './utils.js';

/* All sound is synthesised, so the game ships with no audio files. To use recordings later, replace entries in SFX. */
const SFX = {
  rifle: (a, o) => { a.noise({ ...o, dur: 0.16, f: 2600, to: 500, v: 0.55 }); a.tone({ ...o, f: 160, to: 45, dur: 0.12, v: 0.5, type: 'square' }); },
  smg: (a, o) => { a.noise({ ...o, dur: 0.09, f: 3400, to: 900, v: 0.42 }); a.tone({ ...o, f: 230, to: 70, dur: 0.07, v: 0.3, type: 'square' }); },
  pistol: (a, o) => { a.noise({ ...o, dur: 0.12, f: 3000, to: 700, v: 0.45 }); a.tone({ ...o, f: 210, to: 60, dur: 0.09, v: 0.4 }); },
  lmg: (a, o) => { a.noise({ ...o, dur: 0.2, f: 1900, to: 300, v: 0.6 }); a.tone({ ...o, f: 120, to: 36, dur: 0.16, v: 0.6, type: 'square' }); },
  sniper: (a, o) => { a.noise({ ...o, dur: 0.6, f: 2200, to: 200, v: 0.7 }); a.tone({ ...o, f: 130, to: 30, dur: 0.3, v: 0.6 }); },
  pigshot: (a, o) => { a.noise({ ...o, dur: 0.14, f: 1500, to: 350, v: 0.45 }); a.tone({ ...o, f: 140, to: 50, dur: 0.1, v: 0.35, type: 'square' }); },
  laser: (a, o) => a.tone({ ...o, f: 900, to: 620, dur: 0.12, v: 0.08, type: 'sawtooth' }),
  thump: (a, o) => { a.tone({ ...o, f: 190, to: 60, dur: 0.2, v: 0.5 }); a.noise({ ...o, dur: 0.1, f: 700, v: 0.2 }); },
  explosion: (a, o) => { a.noise({ ...o, dur: 1.3, f: 900, to: 60, v: 1 }); a.tone({ ...o, f: 90, to: 22, dur: 0.8, v: 0.9 }); },
  cannon: (a, o) => { a.noise({ ...o, dur: 0.9, f: 1500, to: 70, v: 1 }); a.tone({ ...o, f: 120, to: 24, dur: 0.6, v: 1 }); },
  rotor: (a, o) => { a.noise({ ...o, dur: 0.07, f: 260, to: 120, v: 0.34 }); a.tone({ ...o, f: 62, to: 40, dur: 0.07, v: 0.22 }); },
  tracks: (a, o) => { a.tone({ ...o, f: rand(44, 52), to: 40, dur: 0.26, v: 0.26, type: 'sawtooth', lp: 260 }); a.noise({ ...o, dur: 0.05, f: 1300, v: 0.05 }); },
  incoming: (a, o) => a.tone({ ...o, f: 1500, to: 380, dur: 1.7, v: 0.12 }),
  swing: (a, o) => a.noise({ ...o, dur: 0.18, f: 700, to: 2400, v: 0.16, q: 2 }),
  slash: (a, o) => { a.noise({ ...o, dur: 0.13, f: 4200, to: 1200, v: 0.3 }); a.tone({ ...o, f: 110, to: 60, dur: 0.1, v: 0.35 }); },
  hit: (a, o) => a.noise({ ...o, dur: 0.05, f: 1800, v: 0.22 }),
  head: (a, o) => { a.tone({ ...o, f: 1500, to: 900, dur: 0.07, v: 0.16 }); a.noise({ ...o, dur: 0.06, f: 2600, v: 0.2 }); },
  empty: (a, o) => a.tone({ ...o, f: 1900, dur: 0.03, v: 0.1, type: 'square' }),
  reload: (a, o) => { a.noise({ ...o, dur: 0.05, f: 2600, v: 0.2 }); a.noise({ ...o, at: 0.35, dur: 0.05, f: 1700, v: 0.22 }); },
  step: (a, o) => a.noise({ ...o, dur: 0.07, f: rand(300, 500), v: 0.09 }),
  hurt: (a, o) => { a.tone({ ...o, f: 170, to: 80, dur: 0.2, v: 0.4, type: 'triangle' }); a.noise({ ...o, dur: 0.12, f: 500, v: 0.3 }); },
  block: (a, o) => { a.noise({ ...o, dur: 0.08, f: 900, v: 0.35 }); a.tone({ ...o, f: 320, to: 200, dur: 0.1, v: 0.2 }); },
  parry: (a, o) => { a.tone({ ...o, f: 1350, to: 1250, dur: 0.5, v: 0.2 }); a.tone({ ...o, f: 2040, dur: 0.35, v: 0.12 }); a.noise({ ...o, dur: 0.05, f: 5000, v: 0.3 }); },
  grunt: (a, o) => { const f = rand(80, 125); a.tone({ ...o, f, to: f * 0.7, dur: 0.2, v: 0.3, type: 'sawtooth', lp: 750, wob: 38 }); a.tone({ ...o, at: 0.22, f: f * 1.15, to: f * 0.6, dur: 0.16, v: 0.25, type: 'sawtooth', lp: 650, wob: 42 }); },
  squeal: (a, o) => a.tone({ ...o, f: rand(650, 900), to: 300, dur: 0.45, v: 0.22, type: 'sawtooth', lp: 2100, wob: 30 }),
  cough: (a, o) => { a.noise({ ...o, dur: 0.12, f: 900, v: 0.2, q: 2 }); a.noise({ ...o, at: 0.25, dur: 0.16, f: 700, v: 0.2, q: 2 }); },
  bacon: (a, o) => { a.tone({ ...o, f: 660, dur: 0.07, v: 0.1 }); a.tone({ ...o, at: 0.06, f: 990, dur: 0.1, v: 0.1 }); },
  ammo: (a, o) => { a.noise({ ...o, dur: 0.05, f: 2200, v: 0.16 }); a.tone({ ...o, at: 0.04, f: 420, dur: 0.06, v: 0.12 }); },
  ui: (a, o) => a.tone({ ...o, f: 520, dur: 0.04, v: 0.08, type: 'triangle' }),
  buy: (a, o) => { a.tone({ ...o, f: 440, dur: 0.08, v: 0.12 }); a.tone({ ...o, at: 0.08, f: 660, dur: 0.14, v: 0.12 }); },
  deny: (a, o) => a.tone({ ...o, f: 160, to: 120, dur: 0.18, v: 0.16, type: 'square' }),
  drink: (a, o) => { for (let i = 0; i < 3; i++) a.tone({ ...o, at: i * 0.16, f: 280 + i * 30, to: 460, dur: 0.1, v: 0.16 }); },
  level: (a, o) => [523, 659, 784, 1046].forEach((f, i) => a.tone({ ...o, at: i * 0.1, f, dur: 0.3, v: 0.12, type: 'triangle' })),
  ability: (a, o) => { a.tone({ ...o, f: 110, to: 440, dur: 0.5, v: 0.25, type: 'sawtooth', lp: 1200 }); a.noise({ ...o, dur: 0.5, f: 400, to: 3000, v: 0.2 }); },
  coin: (a, o) => { a.tone({ ...o, f: 2100, dur: 0.5, v: 0.14 }); a.tone({ ...o, f: 2800, dur: 0.4, v: 0.08 }); },
  burp: (a, o) => { a.tone({ ...o, f: 95, to: 52, dur: 1.4, v: 0.8, type: 'sawtooth', lp: 500, wob: 19 }); a.noise({ ...o, dur: 1.2, f: 260, v: 0.4 }); },
  neigh: (a, o) => a.tone({ ...o, f: 900, to: 420, dur: 0.9, v: 0.25, type: 'sawtooth', lp: 1800, wob: 14 }),
  slap: (a, o) => { a.noise({ ...o, dur: 0.07, f: 2400, v: 0.8 }); a.tone({ ...o, f: 200, to: 90, dur: 0.06, v: 0.4 }); },
  spit: (a, o) => a.noise({ ...o, dur: 0.12, f: 3200, to: 1500, v: 0.25, q: 3 }),
  door: (a, o) => { a.noise({ ...o, dur: 0.5, f: 300, v: 0.35 }); a.tone({ ...o, at: 0.35, f: 90, to: 60, dur: 0.2, v: 0.5 }); },
  alarm: (a, o) => { for (let i = 0; i < 4; i++) a.tone({ ...o, at: i * 0.5, f: i % 2 ? 520 : 700, dur: 0.45, v: 0.16, type: 'square', lp: 1600 }); },
  siren: (a, o) => { a.tone({ ...o, f: 240, to: 520, dur: 2, v: 0.12, type: 'sawtooth', lp: 900 }); a.tone({ ...o, at: 2, f: 520, to: 240, dur: 2, v: 0.12, type: 'sawtooth', lp: 900 }); },
  alert: (a, o) => { a.tone({ ...o, f: 220, to: 330, dur: 0.18, v: 0.28, type: 'sawtooth', lp: 1200 }); a.tone({ ...o, at: 0.14, f: 440, dur: 0.3, v: 0.2, type: 'sawtooth', lp: 1500 }); },
  pa: (a, o) => { a.noise({ ...o, dur: 0.3, f: 1800, v: 0.12, q: 4 }); a.tone({ ...o, at: 0.1, f: 620, dur: 0.35, v: 0.09 }); a.tone({ ...o, at: 0.45, f: 465, dur: 0.6, v: 0.09 }); },
  glass: (a, o) => { a.noise({ ...o, dur: 0.25, f: 5200, v: 0.4 }); a.tone({ ...o, f: 2600, to: 1800, dur: 0.15, v: 0.12 }); },
  slam: (a, o) => { a.tone({ ...o, f: 70, to: 20, dur: 0.7, v: 1 }); a.noise({ ...o, dur: 0.5, f: 300, to: 60, v: 0.8 }); },
  roar: (a, o) => { a.tone({ ...o, f: 120, to: 60, dur: 1.2, v: 0.6, type: 'sawtooth', lp: 900, wob: 27 }); a.tone({ ...o, f: 520, to: 210, dur: 0.9, v: 0.18, type: 'sawtooth', lp: 1500, wob: 33 }); },
  gas: (a, o) => a.noise({ ...o, dur: 3.5, f: 3600, to: 1400, v: 0.35 }),
  thunder: (a, o) => a.noise({ ...o, dur: 3, f: 220, to: 40, v: 0.6 }),
  radio: (a, o) => { a.noise({ ...o, dur: 1.4, f: 2200, v: 0.14, q: 3 }); for (let i = 0; i < 6; i++) a.tone({ ...o, at: rand(1.2), f: rand(300, 1200), dur: 0.08, v: 0.05, type: 'square' }); },
  heart: (a, o) => { a.tone({ ...o, f: 62, to: 40, dur: 0.12, v: 0.5 }); a.tone({ ...o, at: 0.2, f: 55, to: 36, dur: 0.14, v: 0.35 }); },
};

export class Audio {
  constructor(settings) { this.settings = settings; this.loops = {}; this.listener = null; this.pending = {}; }
  /** Must be called from a user gesture. */
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.ctx = new C();
    this.master = c.createGain(); const comp = c.createDynamicsCompressor();
    this.master.connect(comp); comp.connect(c.destination);
    this.amb = c.createGain(); this.amb.connect(this.master);
    const b = this.buf = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.applyVolume(); this.ambient(this.pending);
  }
  applyVolume() { if (this.ctx) { this.master.gain.value = this.settings.volume; this.amb.gain.value = this.settings.ambience; } }
  out(o) {
    const c = this.ctx, g = c.createGain(); let v = o.vol ?? 1;
    if (o.pos && this.listener) {
      const L = this.listener, dx = o.pos.x - L.x, dz = o.pos.z - L.z, d = Math.hypot(dx, dz);
      v *= clamp(1 - d / (o.range || 60), 0, 1) ** 1.6;
      const p = c.createStereoPanner(); p.pan.value = d < 0.5 ? 0 : clamp((dx * Math.cos(L.yaw) - dz * Math.sin(L.yaw)) / d, -1, 1) * 0.8;
      g.connect(p); p.connect(this.master);
    } else g.connect(this.master);
    g.gain.value = v;
    return v > 0.004 ? g : null;
  }
  env(dest, o) { const g = this.ctx.createGain(), t = this.ctx.currentTime + (o.at || 0); g.gain.setValueAtTime(o.v, t); g.gain.exponentialRampToValueAtTime(0.0008, t + o.dur); g.connect(dest); return [g, t]; }
  noise(o) {
    const c = this.ctx, [g, t] = this.env(o.dest, o), s = c.createBufferSource(), f = c.createBiquadFilter();
    s.buffer = this.buf; s.loop = true; f.type = o.q ? 'bandpass' : 'lowpass'; f.Q.value = o.q || 0.5;
    f.frequency.setValueAtTime(o.f, t); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + o.dur);
    s.connect(f); f.connect(g); s.start(t, Math.random() * 2); s.stop(t + o.dur);
  }
  tone(o) {
    const c = this.ctx, [g, t] = this.env(o.dest, o), s = c.createOscillator(); let node = s;
    s.type = o.type || 'sine'; s.frequency.setValueAtTime(o.f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + o.dur);
    if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; s.connect(f); node = f; }
    if (o.wob) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = o.wob; lg.gain.value = o.f * 0.22; l.connect(lg); lg.connect(s.frequency); l.start(t); l.stop(t + o.dur); }
    node.connect(g); s.start(t); s.stop(t + o.dur);
  }
  play(name, o = {}) {
    if (!this.ctx || this.ctx.state !== 'running' || !SFX[name]) return;
    const dest = this.out(o); if (dest) SFX[name](this, { dest });
  }
  /** Crossfade ambient beds: { rain, drone, wind, tension } each 0..1. */
  ambient(levels = {}) {
    this.pending = levels;
    if (!this.ctx) return;
    const c = this.ctx, mk = {
      rain: (g) => { const s = c.createBufferSource(), f = c.createBiquadFilter(); s.buffer = this.buf; s.loop = true; f.type = 'highpass'; f.frequency.value = 1400; s.connect(f); f.connect(g); s.start(); return 0.12; },
      wind: (g) => { const s = c.createBufferSource(), f = c.createBiquadFilter(), l = c.createOscillator(), lg = c.createGain(); s.buffer = this.buf; s.loop = true; f.type = 'bandpass'; f.Q.value = 3; f.frequency.value = 320; l.frequency.value = 0.13; lg.gain.value = 170; l.connect(lg); lg.connect(f.frequency); s.connect(f); f.connect(g); s.start(); l.start(); return 0.35; },
      drone: (g) => { for (const f of [41, 41.4, 61.7]) { const s = c.createOscillator(), lp = c.createBiquadFilter(); s.type = 'sawtooth'; s.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = 170; s.connect(lp); lp.connect(g); s.start(); } return 0.16; },
      tension: (g) => { const s = c.createOscillator(), l = c.createOscillator(), a = c.createGain(), lg = c.createGain(), lp = c.createBiquadFilter(); s.type = 'sawtooth'; s.frequency.value = 55; lp.type = 'lowpass'; lp.frequency.value = 420; l.type = 'square'; l.frequency.value = 4.4; lg.gain.value = 0.5; a.gain.value = 0.5; l.connect(lg); lg.connect(a.gain); s.connect(lp); lp.connect(a); a.connect(g); s.start(); l.start(); return 0.2; },
    };
    for (const k in mk) {
      if (!this.loops[k]) { if (!levels[k]) continue; const g = c.createGain(); g.gain.value = 0; g.connect(this.amb); this.loops[k] = { g, k: mk[k](g) }; }
      this.loops[k].g.gain.setTargetAtTime((levels[k] || 0) * this.loops[k].k, c.currentTime, 0.8);
    }
  }
  /**
   * Hook for recorded or generated voices. No provider is set, so lines are captions plus the PA chime.
   * Set `audio.voice = { speak(text, { who, kind }), stop() }` to wire one in; nothing else has to change.
   */
  speak(text, meta = {}) { this.voice?.speak(text, meta); }
  hush() { this.voice?.stop(); }
}
