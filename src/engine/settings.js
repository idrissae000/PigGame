const KEY = 'undead-siege.settings';

export const ACTIONS = {
  forward: 'Move forward', back: 'Move back', left: 'Strafe left', right: 'Strafe right',
  jump: 'Jump', sprint: 'Sprint (hold)', crouch: 'Crouch (toggle)',
  fire: 'Shoot', ads: 'Aim down sights / alt-fire', reload: 'Reload', interact: 'Interact',
  throw: 'Throw lure', block: 'Block (hold) / Parry (tap)', ability: 'Character ability', wheel: 'Potion wheel (hold)',
  camera: 'Switch first / third person',
  next: 'Next weapon', prev: 'Previous weapon', slot1: 'Primary', slot2: 'Secondary', slot3: 'Melee',
};

export const DEFAULT_BINDS = {
  forward: ['KeyW'], back: ['KeyS'], left: ['KeyA'], right: ['KeyD'],
  jump: ['Space'], sprint: ['ShiftLeft'], crouch: ['ControlLeft', 'KeyC'],
  fire: ['Mouse0'], ads: ['Mouse2'], reload: ['KeyR'], interact: ['KeyE'],
  throw: ['KeyG'], block: ['KeyF'], ability: ['KeyQ'], wheel: ['Tab'], camera: ['KeyV'],
  next: ['WheelDown'], prev: ['WheelUp'], slot1: ['Digit1'], slot2: ['Digit2'], slot3: ['Digit3'],
};

const DEFAULTS = {
  sensitivity: 1, fov: 75, invertY: false, thirdPerson: false, volume: 0.7, ambience: 0.7,
  quality: 'high', qualityPicked: false, difficulty: 'normal',
};

export class Settings {
  constructor() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* corrupt or blocked storage: use defaults */ }
    Object.assign(this, DEFAULTS, saved);
    this.binds = { ...structuredClone(DEFAULT_BINDS), ...(saved.binds || {}) };
  }
  save() {
    try { localStorage.setItem(KEY, JSON.stringify(this)); } catch { /* storage unavailable */ }
  }
  /** Bind a code to an action, removing it from any other action that used it. */
  rebind(action, code) {
    for (const a in this.binds) this.binds[a] = this.binds[a].filter((c) => c !== code);
    this.binds[action] = [code];
    this.save();
  }
  resetBinds() { this.binds = structuredClone(DEFAULT_BINDS); this.save(); }
}

const NAMES = { Mouse0: 'LMB', Mouse1: 'MMB', Mouse2: 'RMB', WheelUp: 'Wheel ↑', WheelDown: 'Wheel ↓', ControlLeft: 'Ctrl', ShiftLeft: 'Shift', Space: 'Space' };
export const codeName = (c) => (c ? NAMES[c] || c.replace(/^Key|^Digit/, '') : 'unbound');
