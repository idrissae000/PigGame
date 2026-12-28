import './ui/style.css';
import { Game } from './engine/game.js';
import { ENEMIES } from './enemies/enemy.js';
import { showGpuPanel } from './ui/gpulost.js';

let game = null;
try { game = new Game(document.getElementById('view'), document.getElementById('ui')); } catch (e) {
  // Browsers refuse WebGL after repeated driver crashes; say so instead of leaving a blank page.
  if (!/webgl/i.test(String(e?.message))) throw e;
  console.error(e); showGpuPanel('none');
}
if (game) {
  game.menuModels = Object.fromEntries(Object.entries(ENEMIES).filter(([, v]) => v.model).map(([k, v]) => [k, v.model]));
  game.start();
  // Test hook: `?debug` exposes the game object on window. See NOTES.md.
  if (new URLSearchParams(location.search).has('debug')) window.game = game;
}
