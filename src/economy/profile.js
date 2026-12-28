import P from './progression.json';

const KEY = 'undead-siege.save';
const blank = () => ({
  v: 2, // 2: player health went from 200 to 1000, and armor scaled with it
  bacon: 0, xp: 0, level: 1, armor: 0, weapons: ['sidearm', 'knife'], ammo: {}, items: {}, friends: [], twoSaved: false,
  achievements: {}, counters: {}, goldSkin: false, run: null, bestWave: 0, reached: [], eggs: [],
});

/** Account-wide save: bacon, XP, gear and achievements persist across chapters and playthroughs. `run` is the current story. */
export class Profile {
  constructor() {
    let s = null; try { s = JSON.parse(localStorage.getItem(KEY)); } catch { /* unreadable save: start fresh */ }
    if (s && !s.v) { s.v = 2; s.armor = (s.armor || 0) * 5; }
    Object.assign(this, blank(), s || {});
    this.onChange = () => {}; this.onLevel = () => {}; this.onAchievement = () => {};
  }
  save() { const { onChange, onLevel, onAchievement, ...data } = this; try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* storage unavailable */ } }
  wipe() { Object.assign(this, blank()); this.save(); }

  newRun(character) {
    const friends = {}; for (const f of P.friends) if (f !== character) friends[f] = 'missing';
    this.run = { character, stage: 'c1_street', flags: {}, friends, posters: [], broadcasts: [], logs: [], deaths: 0, at: null };
    if (P.friends.includes(character)) this.unlockFriend(character);
    this.save();
  }
  get flags() { return this.run?.flags || {}; }
  setFlag(k, v = true) { if (this.run) { this.run.flags[k] = v; this.save(); } }
  friendsWith(state) { return Object.keys(this.run?.friends || {}).filter((f) => this.run.friends[f] === state); }
  unlockFriend(f) { if (!this.friends.includes(f)) this.friends.push(f); }

  addBacon(n) { this.bacon += n; this.onChange('bacon', n); }
  spend(n) { if (this.bacon < n) return false; this.bacon -= n; this.count('spent', n); this.onChange('bacon', -n); this.save(); return true; }
  addXp(n) {
    this.xp += n; const lv = P.levels.filter((t) => this.xp >= t).length;
    if (lv > this.level) { this.level = lv; this.onLevel(lv); if (lv >= P.levels.length) this.achieve('max_level'); this.save(); }
    this.onChange('xp', n);
  }
  xpBar() { const a = P.levels[this.level - 1], b = P.levels[this.level]; return b ? (this.xp - a) / (b - a) : 1; }
  count(k, n = 1) { const c = this.counters[k] = (this.counters[k] || 0) + n; for (const a of P.counterAchievements) if (a.counter === k && c >= a.at) this.achieve(a.id); return c; }
  achieve(id) { if (this.achievements[id]) return; this.achievements[id] = Date.now(); this.save(); this.onAchievement(id); }

  item(id) { return this.items[id] || 0; }
  addItem(id, n = 1) { const have = this.item(id); if (have >= P.itemCap) return false; this.items[id] = Math.min(P.itemCap, have + n); this.onChange('items'); return true; }
  useItem(id) { if (!this.item(id)) return false; this.items[id]--; this.onChange('items'); return true; }
  /** Unlock test shared by every vendor entry. Returns null when available, otherwise the reason. */
  lockReason(v) {
    if (v.level && this.level < v.level) return `Requires Level ${v.level}`;
    if (v.friend && !this.friends.includes(v.friend)) return `Save ${v.friend} to unlock`;
    if (v.saves && !this.twoSaved) return `Save ${v.saves} of 3 friends to unlock`;
    return null;
  }
}
