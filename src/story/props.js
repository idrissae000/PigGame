import POSTERS from '../propaganda/posters.json';

/** Propaganda poster on a wall. yaw = direction it faces. Reading it counts towards Lore Hunter. */
export function poster(s, id, x, z, yaw, y = 1.75) {
  const d = POSTERS.find((p) => p.id === id), g = s.game;
  s.level.panel(x, y, z, 1.25, 1.75, yaw, (c, W, H) => {
    c.fillStyle = '#d9cba9'; c.fillRect(0, 0, W, H); c.fillStyle = '#a3271f'; c.fillRect(W * 0.05, H * 0.035, W * 0.9, H * 0.66);
    c.fillStyle = '#d9cba9'; for (let i = 0; i < 16; i++) { c.save(); c.translate(W / 2, H * 0.37); c.rotate(i * 0.3927); c.globalAlpha = 0.13; c.beginPath(); c.moveTo(0, 0); c.lineTo(-W * 0.07, -H * 0.33); c.lineTo(W * 0.07, -H * 0.33); c.fill(); c.restore(); }
    c.fillStyle = '#1b1512'; const e = (a, b, r, q) => { c.beginPath(); c.ellipse(W * a, H * b, W * r, H * q, 0, 0, 7); c.fill(); }; // crowned pig silhouette
    e(0.5, 0.42, 0.21, 0.15); e(0.5, 0.66, 0.34, 0.1); c.beginPath(); c.moveTo(W * 0.31, H * 0.36); c.lineTo(W * 0.27, H * 0.22); c.lineTo(W * 0.43, H * 0.29); c.fill(); c.beginPath(); c.moveTo(W * 0.69, H * 0.36); c.lineTo(W * 0.73, H * 0.22); c.lineTo(W * 0.57, H * 0.29); c.fill();
    c.fillStyle = '#d9a83c'; c.beginPath(); c.moveTo(W * 0.38, H * 0.27); [[0.38, 0.17], [0.44, 0.22], [0.5, 0.14], [0.56, 0.22], [0.62, 0.17], [0.62, 0.27]].forEach(([a, b]) => c.lineTo(W * a, H * b)); c.fill();
    c.fillStyle = '#a3271f'; e(0.5, 0.45, 0.075, 0.04); c.fillStyle = '#1b1512'; e(0.475, 0.45, 0.013, 0.014); e(0.525, 0.45, 0.013, 0.014);
    c.textAlign = 'center'; let f = W * 0.16; c.font = `900 ${f}px Impact, sans-serif`; while (c.measureText(d.big).width > W * 0.88) c.font = `900 ${f -= 1}px Impact, sans-serif`; c.fillText(d.big, W / 2, H * 0.83);
    f = W * 0.055; c.font = `700 ${f}px sans-serif`; while (c.measureText(d.small).width > W * 0.86) c.font = `700 ${f -= 0.5}px sans-serif`; c.fillText(d.small, W / 2, H * 0.92);
    c.fillStyle = 'rgba(40,25,10,.16)'; for (let i = 0; i < 40; i++) c.fillRect(Math.random() * W, Math.random() * H, Math.random() * 26, 1.5);
  });
  const r = g.profile.run; if (!r) return;
  s.interact({ x, y, z, r: 2.6, label: () => (r.posters.includes(id) ? 'Poster (already read)' : 'Read poster'), use: () => {
    if (!r.posters.includes(id)) { r.posters.push(id); g.profile.save(); g.checkLore(); } g.hud.toast(`“${d.big}. ${d.small}.” ${r.posters.length} of ${POSTERS.length} posters`);
  } });
}
/** Small readable object: note, terminal or recording. */
export function readable(s, x, y, z, label, note, o = {}) { return s.interact({ x, y, z, r: o.r || 2, label, use: async () => { await s.game.readNote(note.title, note.text, o.term); o.after?.(); } }); }
/** A dead body as scenery. */
export function body(s, spec, x, z, yaw) { return s.actor(spec, x, z, yaw, 'dead'); }
