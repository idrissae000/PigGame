import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { noise2 } from '../engine/terrain.js';
import { rand } from '../engine/utils.js';

const V = THREE.Vector3, NECK = 0.69;
/** Cut flesh, spine and windpipe, facing up (1) or down (-1). */
function stump(s, bone, y, up) {
  const part = (g, c, py) => { const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g.translate(0, y + py * up, 0); };
  const geo = mergeGeometries([part(new THREE.CylinderGeometry(0.083, 0.088, 0.03, 14), '#5a0808', 0), part(new THREE.CylinderGeometry(0.062, 0.062, 0.012, 14), '#a01414', 0.017), part(new THREE.CylinderGeometry(0.024, 0.026, 0.05, 8).translate(0, 0, -0.03), '#e4d6bc', 0.028), part(new THREE.TorusGeometry(0.017, 0.007, 6, 10).rotateX(Math.PI / 2).translate(0, 0, 0.03), '#d08a80', 0.026)]);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25 })); bone.add(m); s.level.owned.push(geo, m.material);
}
/** A dark, wet, uneven pool that spreads for a while. full = already spread. */
export function bloodPool(s, x, z, r, full = false, y = 0.075) {
  const g = new THREE.CircleGeometry(1, 40), p = g.attributes.position; for (let i = 1; i < p.count; i++) { const a = Math.atan2(p.getY(i), p.getX(i)), k = 0.72 + 0.4 * noise2(Math.cos(a) * 1.6 + x, Math.sin(a) * 1.6 + z, 5); p.setXY(i, p.getX(i) * k, p.getY(i) * k); } g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#4a0406', roughness: 0.14, polygonOffset: true, polygonOffsetFactor: -4 })); m.position.set(x, s.world.ground(x, z) + y, z); m.receiveShadow = true; s.group.add(m); s.level.owned.push(g, m.material);
  let t = full ? 1 : 0; m.scale.setScalar(full ? r : 0.05); if (!full) { const off = s.onTick((dt) => { t = Math.min(1, t + dt / 9); m.scale.setScalar(r * (0.05 + 0.95 * (1 - (1 - t) ** 3))); if (t >= 1) off(); }); }
}
const neckOf = (a) => { a.root.updateMatrixWorld(true); return a.bones.torso.localToWorld(new V(0, NECK + 0.02, 0)); };
export function spray(s, p, dir, n, v = 3) { const F = s.game.fx.smoke; for (let i = 0; i < n; i++) { const k = rand(0.35, 1) * v; F.add({ x: p.x, y: p.y, z: p.z, vx: dir.x * k + rand(-0.6, 0.6), vy: dir.y * k + rand(-0.2, 0.9), vz: dir.z * k + rand(-0.6, 0.6), g: 9.8, life: rand(0.5, 1.1), s0: rand(0.05, 0.13), s1: 0.05, r: rand(0.3, 0.5), gr: 0.01, b: 0.015, a: 0.95 }); } }

/**
 * Take an actor's head off. The head becomes its own tumbling object (returned, or null) and the body stays in the stage.
 * dir: [x, z] the head flies. fall: pose the body drops into, or null to leave it. pop: the head is destroyed. done: already happened earlier.
 */
export function behead(s, a, { dir = [0.7, 0.9], fall = 'felled', pop = false, done = false } = {}) {
  const g = s.game, head = a.bones.head, torso = a.bones.torso, k = a.scale; stump(s, torso, NECK, 1);
  a.root.updateMatrixWorld(true); const c = head.localToWorld(new V(0, 0.13, 0)), q = head.getWorldQuaternion(new THREE.Quaternion()); head.removeFromParent();
  const none = a.bones.head = new THREE.Object3D(); none.position.set(0, 0.68, 0); torso.add(none); a.headless = true; // the pose code still has something to turn
  if (done) { a.pose = fall; a.blend = 60; a.update(1); a.blend = 9; const n = neckOf(a); bloodPool(s, n.x, n.z, 1.25, true); return null; }
  const first = neckOf(a); bloodPool(s, first.x, first.z, 0.7); g.audio.play('slash'); g.fx.blood(first, { x: dir[0], y: 0.4, z: dir[1] }, 40); spray(s, first, new V(dir[0], 0.9, dir[1]), 60, 4);
  let obj = null;
  if (pop) { spray(s, c, new V(0, 1, 0), 90, 5); for (let i = 0; i < 26; i++) g.fx.smoke.add({ x: c.x, y: c.y, z: c.z, vx: rand(-4, 4), vy: rand(1, 6), vz: rand(-4, 4), g: 9.8, life: 1.6, s0: 0.16, s1: 0.14, r: i % 4 ? 0.36 : 0.85, gr: i % 4 ? 0.02 : 0.78, b: i % 4 ? 0.02 : 0.66, a: 1 }); }
  else {
    obj = new THREE.Group(); obj.position.copy(c); obj.quaternion.copy(q); obj.scale.setScalar(k); obj.add(head); head.position.set(0, -0.13, 0); head.rotation.set(0, 0, 0); stump(s, head, 0.0, -1); s.group.add(obj);
    const v = new V(dir[0] * 1.5, 1.7, dir[1] * 1.5), r = 0.135 * k, axis = new V(), turn = new THREE.Quaternion(); let drip = 0, still = 0;
    const off = s.onTick((dt) => {
      v.y -= 9.8 * dt; const p = obj.position; if (s.world.isFree(p.x + v.x * dt * 3, p.z + v.z * dt * 3)) { p.x += v.x * dt; p.z += v.z * dt; } else { v.x *= -0.3; v.z *= -0.3; } p.y += v.y * dt;
      const floor = s.world.ground(p.x, p.z) + 0.06 + r, sp = Math.hypot(v.x, v.z); if (p.y < floor) { p.y = floor; if (v.y < -1) { g.audio.play('thump', { pos: p, vol: 0.5 }); spray(s, p, new V(0, 1, 0), 10, 1.4); } v.y = v.y < -0.8 ? -v.y * 0.32 : 0; const f = Math.exp(-1.5 * dt); v.x *= f; v.z *= f; }
      if (sp > 0.02) { axis.set(v.z / sp, 0, -v.x / sp); obj.quaternion.premultiply(turn.setFromAxisAngle(axis, sp / r * dt * 0.8)); }
      if ((drip -= dt) < 0 && sp > 0.15) { drip = 0.07; g.fx.smoke.add({ x: p.x, y: p.y, z: p.z, g: 9.8, life: 0.8, s0: 0.09, s1: 0.09, r: 0.36, gr: 0.01, b: 0.01, a: 0.9 }); }
      still = sp < 0.12 ? still + dt : 0; if (still > 0.4) { off(); bloodPool(s, p.x, p.z, 0.34); }
    });
  }
  // The heart keeps going for a few seconds
  let t = 0, down = !fall, second = false; const up = new V(), off = s.onTick((dt) => {
    t += dt; if (!down && t > 1.1) { down = true; a.blend = 3.4; a.pose = fall; } if (!second && t > 2.6) { second = true; const n = neckOf(a); bloodPool(s, n.x, n.z, 1.25); g.audio.play('slam', { pos: n, vol: 0.35 }); }
    const beat = Math.max(0, Math.sin(t * 8)) * Math.max(0.12, 1 - t / 5); if (beat > 0.05) { const n = neckOf(a); up.set(0, 1, 0).transformDirection(torso.matrixWorld); spray(s, n, up, Math.ceil(beat * 5), 1 + beat * 3.4); } if (t > 6) off();
  });
  return obj;
}
