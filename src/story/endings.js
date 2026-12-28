import CH from '../../chapters/chapter-03.json';

const E = CH.epilogue;

/** The graveside monologue. saved: 0..2, yoshi: 'spared' | 'killed'. */
export const epilogueLines = (saved, yoshi) => [...E.base1, E.saved[Math.min(2, saved)], ...E.base2, E.yoshi[yoshi], ...E.base3];

export function creditsFor(p) {
  const r = p.run, saved = p.friendsWith('saved'), took = p.friendsWith('sacrificed')[0], spared = p.flags.yoshi === 'spared';
  const s = [`You played as ${r.character}.`, saved.length ? `You saved ${saved.join(' and ')}.` : 'You saved no one.', took ? `${took} gave everything.` : '', spared ? 'King Yoshi lives.' : 'King Yoshi is dead.', `You fell ${r.deaths} ${r.deaths === 1 ? 'time' : 'times'}.`].filter(Boolean).join(' ');
  return { summary: s, extra: saved.length === 2 && spared ? E.pacifist : '' };
}
