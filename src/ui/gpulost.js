import { el } from './hud.js';

const TEXT = {
  lost: ['The graphics card stopped responding', 'Your browser lost its connection to the graphics card, so the game has stopped. Your progress is saved up to the last checkpoint.', 'Graphics have been set to Low. You can raise them again in Settings.'],
  none: ['The game can’t start 3D graphics', 'Your browser is not giving pages access to the graphics card. This can happen after a graphics driver crash.', 'Close every browser window, open the browser again, and come back. If that doesn’t help, restart the computer.'],
};
/** Full-screen notice for a graphics failure. Plain DOM, so it works with no WebGL at all. */
export function showGpuPanel(kind) {
  if (document.querySelector('.gpu-lost')) return;
  const [title, body, hint] = TEXT[kind], e = el('div', 'gpu-lost', `<div><h1>${title}</h1><p>${body}</p><p>${hint}</p><button class="btn pri">Reload the game</button></div>`);
  e.setAttribute('role', 'alertdialog'); e.setAttribute('aria-label', title); document.body.append(e);
  const b = e.querySelector('button'); b.onclick = () => location.reload(); b.focus();
}
