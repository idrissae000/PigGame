import { Actor } from '../enemies/models.js';
import { CHARACTERS } from './abilities.js';

/** Which held item stands in for each first-person weapon model. */
const HELD = { pistol: 'pistol', uzi: 'pistol', rifle: 'rifle', carbine: 'rifle', launcher: 'rifle', lmg: 'rifle', hose: 'hose', hammer: 'bat', polo: 'bat', sword: 'sword', knife: 'shiv' };

/** The player's own character, seen only in third person. Purely visual: nothing collides with it or targets it. */
export class Body {
  constructor(game) { this.game = game; this.actor = null; this.key = ''; }
  hide() { if (this.actor) this.actor.root.visible = false; }
  update(dt) {
    const g = this.game, P = g.player, W = g.weapons, w = W.def, unarmed = g.stage.def.unarmed;
    if (!P.third || g.cinematic || P.camDist < 0.75) { this.hide(); return; }
    const gun = unarmed ? undefined : HELD[w.model], key = g.character + gun;
    if (key !== this.key) { this.actor?.dispose(); this.actor = new Actor({ ...CHARACTERS[g.character].model, gun }); this.key = key; g.gfx.scene.add(this.actor.root); }
    const a = this.actor, r = a.root; r.visible = true;
    r.position.set(P.pos.x, P.pos.y + (P.mounted ? 1.1 : 0), P.pos.z); r.rotation.y = P.yaw + Math.PI;
    a.speed = P.speedNow; const melee = w.kind === 'melee';
    a.pose = P.dead ? 'dead' : P.mounted ? (W.swingT > 0 ? 'strike' : 'sit') : W.swingT > 0 ? (W.swingT > W.swingMax * 0.6 ? 'windup' : 'strike') : P.blocking ? 'guard' : P.crouched ? 'crouch' : unarmed || melee || P.sprinting ? 'idle' : 'aim';
    a.update(dt);
  }
}
