import { Vector3 } from 'three';

/* Coverage: the camera set-ups a director would shoot for one speaker. a = angle off their eyeline (radians),
   d = distance, h = height against their eyes. Each move runs from the first value to the second. */
const SETUPS = [
  { a: [0.62, 0.38], d: [2.1, 1.6], h: [0.05, 0], fov: 40 },       // three-quarter dolly in
  { a: [-0.5, -0.24], d: [1.4, 1.25], h: [0, 0.03], fov: 36 },     // close-up, arcing round
  { a: [0.25, 0.1], d: [2.1, 1.6], h: [-0.6, -0.45], fov: 46 },    // low push
  { a: [-1.0, -0.45], d: [2.5, 2.3], h: [0.2, 0.12], fov: 38 },    // sideways track
  { a: [0.85, 0.5], d: [3.5, 2.8], h: [1.1, 0.5], fov: 42 },       // crane down
];

function clear(world, head, p, others) {
  if (p.y < 0.3 || !world.sees(head, p)) return false;
  const dx = p.x - head.x, dz = p.z - head.z, l = dx * dx + dz * dz;
  for (const o of others) { const q = o.root.position, k = Math.min(1, Math.max(0, ((q.x - head.x) * dx + (q.z - head.z) * dz) / l)); if (Math.hypot(head.x + dx * k - q.x, head.z + dz * k - q.z) < 0.5) return false; }
  return true;
}
/** Next usable set-up on an actor, or null if walls or other people block all of them. n rotates through the list. */
export function coverage(stage, actor, n, camPos) {
  const s = actor.scale, k = Math.min(1.4, Math.max(0.75, s)), head = actor.bones.head.getWorldPosition(new Vector3()); head.y += 0.12 * s;
  const others = stage.actors.filter((a) => a !== actor && a.root.visible), facing = actor.root.rotation.y, seen = Math.atan2(camPos.x - head.x, camPos.z - head.z);
  // Prefer their eyeline; if they face a wall, work from the side the camera is already on.
  for (const base of [facing, seen]) for (let i = 0; i < SETUPS.length; i++) for (const m of [1, -1]) {
    const c = SETUPS[(n + i) % SETUPS.length], at = (j) => new Vector3(head.x + Math.sin(base + c.a[j] * m) * c.d[j] * k, head.y + c.h[j] * k, head.z + Math.cos(base + c.a[j] * m) * c.d[j] * k), from = at(0), to = at(1);
    if (clear(stage.world, head, from, others) && clear(stage.world, head, to, others)) return { from: from.toArray(), to: to.toArray(), look: head.toArray(), fov: c.fov };
  }
  return null;
}
