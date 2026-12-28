import './ui/style.css';
import { Game } from './engine/game.js';
import { ENEMIES } from './enemies/enemy.js';

const game = new Game(document.getElementById('view'), document.getElementById('ui'));
game.menuModels = Object.fromEntries(Object.entries(ENEMIES).map(([k, v]) => [k, v.model]));
game.start();
// Test hook: `?debug` exposes the game object on window. See NOTES.md.
if (new URLSearchParams(location.search).has('debug')) window.game = game;
