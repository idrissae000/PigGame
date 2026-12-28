import B from './broadcasts.json';
import { rand } from '../engine/utils.js';

export const BROADCASTS = B;

/** Two layers: scripted story broadcasts, and an ambient PA loop (random, no repeats until the pool is exhausted). */
export class Propaganda {
  constructor(game) { this.game = game; this.pools = {}; this.t = 40; this.busy = 0; }
  reset() { this.t = rand(25, 50); this.busy = 0; this.game.audio.hush(); }
  update(dt) {
    const g = this.game, tier = g.stage?.def.paTier;
    if (this.busy > 0) { this.busy -= dt; if (this.busy <= 0) g.hud.pa(null); return; }
    if (!tier || g.cinematic) return;
    this.t -= dt; if (this.t > 0) return;
    this.t = rand(60, 120);
    let p = this.pools[tier]; if (!p?.length) p = this.pools[tier] = [...B.ambient[tier]];
    const line = p.splice(Math.floor(Math.random() * p.length), 1)[0];
    const s = g.stage.level.speakers?.reduce((a, b) => (a && a.distanceTo(g.player.pos) < b.distanceTo(g.player.pos) ? a : b), null);
    g.audio.play('pa', s ? { pos: s, range: 140 } : {}); g.audio.speak(line, { who: 'yoshi', kind: 'pa' }); g.hud.pa(line); this.busy = 3 + line.length * 0.055;
  }
  /** Plays a story broadcast; resolves when finished. Counts towards Lore Hunter. */
  async scripted(stage, id, skip = () => false) {
    const g = this.game, r = g.profile.run; if (r && !r.broadcasts.includes(id)) { r.broadcasts.push(id); g.checkLore(); }
    this.busy = 0; g.audio.play('pa');
    for (const l of B.scripted[id].lines) { if (skip()) break; this.busy = 99; g.hud.pa(l, true); g.audio.speak(l, { who: 'yoshi', kind: 'pa' }); const end = stage.time + 1.4 + l.length * 0.06; await stage.until(() => stage.time > end || skip()); }
    this.busy = 0; g.hud.pa(null); g.audio.hush();
  }
}
