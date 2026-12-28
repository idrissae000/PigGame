import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { damp } from '../engine/utils.js';

/* Primitive-built characters on a simple jointed skeleton. Each bone is one merged, vertex-coloured mesh.
   To swap in .glb models later, keep the Actor interface: root, pose, speed, update(dt), flash(), dispose(). */

const geoCache = new Map();
const col = (g, c) => {
  const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g.index ? g.toNonIndexed() : g;
};
const sph = (c, x, y, z, rx, ry = rx, rz = rx, seg = 14) => col(new THREE.SphereGeometry(1, seg, Math.ceil(seg * 0.7)).scale(rx, ry, rz).translate(x, y, z), c);
const box = (c, x, y, z, w, h, d, rx = 0, rz = 0) => col(new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateZ(rz).translate(x, y, z), c);
const cap = (c, x, y, z, r, l) => col(new THREE.CapsuleGeometry(r, l, 4, 10).translate(x, y, z), c);
const cyl = (c, x, y, z, a, b, h, rx = 0, rz = 0) => col(new THREE.CylinderGeometry(a, b, h, 12).rotateX(rx).rotateZ(rz).translate(x, y, z), c);
const cone = (c, x, y, z, r, h, rx = 0, rz = 0) => col(new THREE.ConeGeometry(r, h, 8).rotateX(rx).rotateZ(rz).translate(x, y, z), c);

/** Models face +z. spec fields: skin, shirt, pants, bulk, snout, ears, hooves, tusks, hair, hat, armor, gun, spores, eye, apron, coat, crown */
function buildParts(s) {
  const skin = s.skin || '#c99a7b', shirt = s.shirt || '#4a5560', pants = s.pants || '#2c3038', b = s.bulk || 1, shoe = s.hooves ? '#231a16' : '#1a1a1c', P = {};
  P.torso = [cap(shirt, 0, 0.3, 0, 0.19 * b, 0.27), box(pants, 0, 0.02, 0, 0.3 * b, 0.14, 0.22 * b), box('#15130f', 0, 0.09, 0, 0.33 * b, 0.05, 0.25 * b), cyl(skin, 0, 0.63, 0, 0.07, 0.085, 0.12)];
  if (b > 1.15) P.torso.push(sph(shirt, 0, 0.22, 0.07 * b, 0.23 * b, 0.23 * b, 0.21 * b, 18));
  if (s.armor) P.torso.push(box(s.armor, 0, 0.36, 0.02, 0.42 * b, 0.36, 0.3 * b + 0.06), box('#26241f', -0.1, 0.2, 0.18 * b + 0.05, 0.1, 0.12, 0.07), box('#26241f', 0.08, 0.2, 0.18 * b + 0.05, 0.13, 0.12, 0.07), sph(s.armor, -0.27 * b, 0.52, 0, 0.12), sph(s.armor, 0.27 * b, 0.52, 0, 0.12));
  if (s.shield) P.torso.push(box(s.shield, 0, 0.12, 0.52, 0.86, 1.3, 0.05), box('#20272d', 0, 0.62, 0.55, 0.5, 0.09, 0.02), box('#c9a227', 0, 0.12, 0.55, 0.86, 0.06, 0.02), box('#20272d', 0.24, 0.3, 0.36, 0.08, 0.08, 0.32));
  if (s.apron) P.torso.push(box(s.apron, 0, 0.16, 0.24 * b, 0.4 * b, 0.6, 0.03));
  if (s.coat) P.torso.push(box(s.coat, 0, 0.0, -0.13 * b, 0.42 * b, 0.62, 0.06), box(s.coat, -0.17 * b, 0.12, 0.13 * b, 0.1, 0.66, 0.07), box(s.coat, 0.17 * b, 0.12, 0.13 * b, 0.1, 0.66, 0.07));
  if (s.tie) P.torso.push(box(s.tie, 0, 0.36, 0.2 * b, 0.06, 0.3, 0.02));
  P.head = [sph(skin, 0, 0.14, 0, 0.125, 0.155, 0.14, 18), sph(skin, 0, 0.06, 0.035, 0.09, 0.075, 0.09)];
  if (s.snout) P.head.push(cyl(s.snoutColor || '#d98a86', 0, 0.11, 0.16, 0.058, 0.07, 0.1, Math.PI / 2), box('#4a1f22', -0.022, 0.115, 0.212, 0.018, 0.03, 0.006), box('#4a1f22', 0.022, 0.115, 0.212, 0.018, 0.03, 0.006));
  else P.head.push(cone(skin, 0, 0.13, 0.145, 0.025, 0.06, 0.5), box('#6b3f38', 0, 0.06, 0.128, 0.06, 0.012, 0.01));
  if (s.ears) P.head.push(cone(skin, -0.1, 0.29, 0, 0.055, 0.14, 0.35, 0.5), cone(skin, 0.1, 0.29, 0, 0.055, 0.14, 0.35, -0.5));
  else P.head.push(sph(skin, -0.125, 0.13, 0, 0.02, 0.04, 0.03, 8), sph(skin, 0.125, 0.13, 0, 0.02, 0.04, 0.03, 8));
  if (s.tusks) P.head.push(cone('#d8cfb0', -0.06, 0.09, 0.17, 0.014, 0.08), cone('#d8cfb0', 0.06, 0.09, 0.17, 0.014, 0.08));
  if (s.hair) P.head.push(sph(s.hair, 0, 0.21, -0.03, 0.135, 0.11, 0.14), sph(s.hair, 0, 0.13, -0.06, 0.13, 0.13, 0.1));
  if (s.beard) P.head.push(sph(s.beard, 0, 0.03, 0.05, 0.095, 0.075, 0.09));
  if (s.hat) P.head.push(sph(s.hat, 0, 0.2, -0.01, 0.16, 0.13, 0.17), cyl(s.hat, 0, 0.19, 0, 0.175, 0.175, 0.03));
  if (s.cap) P.head.push(cyl(s.cap, 0, 0.29, 0, 0.17, 0.14, 0.07), cyl(s.cap, 0, 0.24, 0.02, 0.14, 0.15, 0.05), box('#0c0c0c', 0, 0.22, 0.14, 0.2, 0.015, 0.1));
  if (s.crown) { P.head.push(cyl('#c79a2c', 0, 0.3, 0, 0.11, 0.1, 0.06)); for (let i = 0; i < 5; i++) P.head.push(cone('#c79a2c', Math.sin(i * 1.257) * 0.1, 0.36, Math.cos(i * 1.257) * 0.1, 0.022, 0.07)); }
  if (s.glasses) P.head.push(box('#0a0a0a', -0.05, 0.165, 0.13, 0.075, 0.045, 0.02), box('#0a0a0a', 0.05, 0.165, 0.13, 0.075, 0.045, 0.02), box('#0a0a0a', 0, 0.17, 0.135, 0.04, 0.012, 0.012));
  if (s.paint) P.head.push(sph('#e8e6e0', 0, 0.14, 0.012, 0.125, 0.145, 0.137), box('#a01c1c', 0, 0.06, 0.142, 0.13, 0.022, 0.01), box('#1d3f2a', -0.05, 0.2, 0.128, 0.03, 0.05, 0.02), box('#1d3f2a', 0.05, 0.2, 0.128, 0.03, 0.05, 0.02));
  if (s.spores) { const r = [[0.09, 0.2, 0.08], [-0.08, 0.05, 0.1], [0.05, 0.25, 0.05]]; for (const [x, y, z] of r) P.head.push(sph('#c65f7d', x, y, z, 0.03, 0.03, 0.03, 8)); for (const [x, y, z] of [[0.13, 0.4, 0.13], [-0.12, 0.25, 0.15], [0.02, 0.5, 0.17]]) P.torso.push(sph('#c65f7d', x, y, z, 0.045, 0.045, 0.03, 8)); }
  const ab = 1 + (b - 1) * 0.5, sleeve = s.sleeves === false ? skin : shirt;
  const ua = () => [cap(sleeve, 0, -0.13, 0, 0.062 * ab, 0.18)], fa = () => [cap(s.bareArms ? skin : sleeve, 0, -0.11, 0, 0.05 * ab, 0.16), s.hooves ? cyl('#2b1f1a', 0, -0.26, 0, 0.05, 0.065, 0.1) : sph(skin, 0, -0.26, 0, 0.055, 0.065, 0.055, 10)];
  P.uaL = ua(); P.uaR = ua(); P.faL = fa(); P.faR = fa();
  const th = () => [cap(pants, 0, -0.2, 0, 0.085 * ab, 0.26)], sh = () => [cap(pants, 0, -0.19, 0, 0.066 * ab, 0.24), s.hooves ? cyl(shoe, 0, -0.4, 0.01, 0.065, 0.085, 0.1) : box(shoe, 0, -0.41, 0.045, 0.11, 0.09, 0.25)];
  P.thL = th(); P.thR = th(); P.shL = sh(); P.shR = sh();
  // Held items are modelled pointing +z, then turned to extend along the forearm.
  const G = '#17191b', W = '#4a3222', held = [];
  if (s.gun === 'rifle') held.push(box(G, 0, -0.3, 0.16, 0.05, 0.09, 0.42), box(W, 0, -0.31, -0.12, 0.045, 0.1, 0.2), cyl(G, 0, -0.29, 0.5, 0.014, 0.014, 0.3, Math.PI / 2), box(G, 0, -0.4, 0.17, 0.035, 0.15, 0.06));
  if (s.gun === 'sniper') held.push(box(W, 0, -0.3, 0.1, 0.05, 0.08, 0.6), cyl(G, 0, -0.28, 0.7, 0.014, 0.016, 0.75, Math.PI / 2), cyl(G, 0, -0.21, 0.12, 0.025, 0.025, 0.24, Math.PI / 2));
  if (s.gun === 'cleaver') held.push(cyl(W, 0, -0.28, 0.06, 0.02, 0.02, 0.2, Math.PI / 2), box('#8b9196', 0, -0.28, 0.36, 0.02, 0.2, 0.42), box('#5a1515', 0, -0.36, 0.38, 0.022, 0.04, 0.38));
  if (s.gun === 'bat') held.push(cyl(W, 0, -0.28, 0.35, 0.045, 0.022, 0.75, Math.PI / 2));
  if (s.gun === 'chips') held.push(box('#2f9a3c', 0, -0.32, 0.08, 0.2, 0.28, 0.1), box('#ffdc2e', 0, -0.32, 0.135, 0.15, 0.1, 0.01));
  if (s.gun === 'pistol') held.push(box(G, 0, -0.29, 0.12, 0.04, 0.06, 0.22), box(G, 0, -0.35, 0.05, 0.035, 0.1, 0.05));
  if (s.gun === 'shiv') held.push(cyl(W, 0, -0.28, 0.06, 0.018, 0.018, 0.12, Math.PI / 2), box('#9aa0a4', 0, -0.28, 0.22, 0.012, 0.035, 0.2));
  if (s.gun === 'sword') held.push(cyl('#2f3f9a', 0, -0.28, 0.04, 0.018, 0.018, 0.18, Math.PI / 2), box('#2f3f9a', 0, -0.28, 0.14, 0.2, 0.035, 0.04), box('#c9d6e6', 0, -0.28, 0.52, 0.055, 0.012, 0.72));
  if (s.gun === 'minigun') { for (let i = 0; i < 6; i++) held.push(cyl('#4a5058', Math.sin(i * 1.047) * 0.045, -0.3 + Math.cos(i * 1.047) * 0.045, 0.56, 0.016, 0.016, 0.78, Math.PI / 2)); held.push(cyl(G, 0, -0.3, 0.9, 0.07, 0.07, 0.04, Math.PI / 2), cyl(G, 0, -0.3, 0.3, 0.075, 0.075, 0.06, Math.PI / 2), box('#2c3136', 0, -0.3, 0.04, 0.17, 0.19, 0.34), box('#8a6a1c', 0.15, -0.38, 0.02, 0.14, 0.2, 0.22), box(G, 0, -0.17, 0.05, 0.03, 0.05, 0.2)); }
  if (s.gun === 'hose') held.push(cyl('#c4571c', 0, -0.28, 0.25, 0.07, 0.06, 0.7, Math.PI / 2), cyl('#d8a13a', 0, -0.28, 0.63, 0.09, 0.06, 0.1, Math.PI / 2));
  P.faR.push(...held.map((q) => q.translate(0, 0.28, 0).rotateX(Math.PI / 2).translate(0, -0.28, 0)));
  return P;
}
const EYE_GEO = mergeGeometries([new THREE.SphereGeometry(0.018, 8, 6).translate(-0.05, 0.165, 0.122), new THREE.SphereGeometry(0.018, 8, 6).translate(0.05, 0.165, 0.122)]);
const eyeMats = new Map();
const eyeMat = (c) => { if (!eyeMats.has(c)) eyeMats.set(c, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(c === '#111111' ? 1 : 2.2) })); return eyeMats.get(c); };

const REST = { torso: [0, 0.92, 0], head: [0, 0.68, 0], faL: [0, -0.28, 0], faR: [0, -0.28, 0], shL: [0, -0.42, 0], shR: [0, -0.42, 0] };
const Z = [0, 0, 0];
/** Joint target rotations. Every pose is {bone:[x,y,z]}, plus y/pitch offsets for the whole body. */
const POSES = {
  idle: (t) => ({ torso: [0.03 + Math.sin(t * 1.6) * 0.015, 0, 0], uaL: [0.05, 0, 0.12], uaR: [0.05, 0, -0.12], faL: [-0.2, 0, 0], faR: [-0.2, 0, 0] }),
  walk: (t, v) => { const s = Math.sin(t), a = Math.min(0.85, 0.35 + v * 0.09); return { torso: [0.08 + v * 0.02, s * 0.08, 0], thL: [-s * a, 0, 0], thR: [s * a, 0, 0], shL: [Math.max(0, Math.cos(t)) * a * 1.3, 0, 0], shR: [Math.max(0, -Math.cos(t)) * a * 1.3, 0, 0], uaL: [s * a * 0.8, 0, 0.12], uaR: [-s * a * 0.8, 0, -0.12], faL: [-0.5, 0, 0], faR: [-0.5, 0, 0], y: Math.abs(Math.cos(t)) * 0.04 }; },
  zombie: (t, v) => { const w = POSES.walk(t, v), s = Math.sin(t); return { ...w, torso: [0.28, s * 0.15, s * 0.08], uaL: [-1.2 + s * 0.15, 0, 0.1], uaR: [-1.35 - s * 0.15, 0, -0.1], faL: [-0.35, 0, 0], faR: [-0.25, 0, 0], head: [-0.15, 0, s * 0.12] }; },
  aim: (t, v) => ({ ...(v > 0.3 ? POSES.walk(t, v) : {}), torso: [0.08, 0.35, 0], uaR: [-1.0, 0.1, -0.1], faR: [-0.5, 0, 0], uaL: [-1.15, -0.55, 0.15], faL: [-0.7, 0, 0], head: [0, -0.35, 0] }),
  crouch: (t, v) => { const w = POSES.walk(t, v * 0.5), m = v > 0.3 ? 1 : 0; return { torso: [0.45, 0.3, 0], head: [-0.35, -0.3, 0], uaR: [-1.2, 0.1, -0.1], faR: [-0.5, 0, 0], uaL: [-1.35, -0.55, 0.15], faL: [-0.7, 0, 0], thL: [-0.95 + w.thL[0] * m * 0.6, 0, 0.1], thR: [-0.95 + w.thR[0] * m * 0.6, 0, -0.1], shL: [1.5, 0, 0], shR: [1.5, 0, 0], y: -0.3 }; },
  guard: () => ({ torso: [0.12, 0.2, 0], uaL: [-1.5, -0.5, 0], uaR: [-1.5, 0.5, 0], faL: [-1.3, 0, 0], faR: [-1.3, 0, 0], thL: [-0.25, 0, 0], shL: [0.3, 0, 0] }),
  windup: () => ({ torso: [-0.18, 0.45, 0], uaR: [-2.7, 0, -0.3], faR: [-0.7, 0, 0], uaL: [-0.6, 0, 0.3], faL: [-0.8, 0, 0], thL: [-0.35, 0, 0], shL: [0.4, 0, 0] }),
  strike: () => ({ torso: [0.45, -0.5, 0], uaR: [-0.7, 0, 0.3], faR: [-0.1, 0, 0], uaL: [0.4, 0, 0.3], thR: [-0.4, 0, 0], shR: [0.4, 0, 0] }),
  slamup: () => ({ torso: [-0.35, 0, 0], uaL: [-2.8, 0, 0.5], uaR: [-2.8, 0, -0.5], head: [-0.2, 0, 0], thL: [-0.6, 0, 0], thR: [-0.6, 0, 0], shL: [1, 0, 0], shR: [1, 0, 0] }),
  prone: () => ({ pitch: 1.45, y: -0.65, uaL: [-0.4, 0, 1.2], uaR: [-0.4, 0, -1.2] }),
  heave: (t) => ({ torso: [0.75 + Math.sin(t * 9) * 0.08, 0, 0], head: [-0.5, 0, 0], uaL: [0.3, 0, 0.5], uaR: [0.3, 0, -0.5], thL: [-0.4, 0, 0], thR: [-0.4, 0, 0], shL: [0.6, 0, 0], shR: [0.6, 0, 0], y: -0.08 }),
  stunned: (t) => ({ torso: [0.35, 0, Math.sin(t * 5) * 0.1], head: [0.4, 0, Math.sin(t * 5) * 0.25], uaL: [-0.1, 0, 0.3], uaR: [-0.1, 0, -0.3], thL: [-0.2, 0, 0], thR: [-0.2, 0, 0], shL: [0.35, 0, 0], shR: [0.35, 0, 0], y: -0.04 }),
  dead: () => ({ pitch: -1.5, y: -0.78, uaL: [-0.2, 0, 1.1], uaR: [-0.3, 0, -0.8], thL: [0.1, 0, 0.2], thR: [-0.15, 0, -0.15], shR: [0.4, 0, 0], head: [0.1, 0.5, 0] }),
  lie: (t) => ({ pitch: -1.5, y: -0.78, torso: [Math.sin(t * 2) * 0.03, 0, 0], uaL: [-0.5, 0, 0.5], uaR: [-0.1, 0, -0.5], faL: [-1.2, 0, 0] }),
  slump: (t) => ({ y: -0.72, torso: [-0.18, 0, 0.12], head: [0.45 + Math.sin(t * 2.2) * 0.06, 0.2, 0.15], thL: [-1.45, 0, 0.12], thR: [-1.35, 0, -0.15], shL: [0.15, 0, 0], shR: [0.4, 0, 0], uaL: [0.1, 0, 0.25], uaR: [0.1, 0, -0.25], faL: [-0.3, 0, 0], faR: [-0.3, 0, 0] }),
  bow: (t) => ({ y: -0.42, torso: [0.62 + Math.sin(t * 3) * 0.012, 0, 0], head: [0.55, 0, 0], thL: [0, 0, 0.1], thR: [0, 0, -0.1], shL: [1.55, 0, 0], shR: [1.55, 0, 0], uaL: [0.45, 0, 0.12], uaR: [0.45, 0, -0.12], faL: [-0.3, 0, 0.4], faR: [-0.3, 0, -0.4] }),
  cut: (t) => ({ ...POSES.bow(t), torso: [0.78, 0.1, Math.sin(t * 24) * 0.05], head: [0.75, 0.3, 0.62], uaL: [-0.1 + Math.sin(t * 27) * 0.12, 0, 0.5], uaR: [-0.1 + Math.sin(t * 23) * 0.12, 0, -0.5] }),
  felled: () => ({ pitch: 1.47, y: -0.66, torso: [0.03, 0, 0.06], uaL: [-0.35, 0, 1.15], uaR: [0.25, 0, -0.5], faL: [-0.5, 0, 0], faR: [-0.2, 0, 0], thL: [0.02, 0, 0.16], thR: [-0.05, 0, -0.1], shL: [0.25, 0, 0], shR: [0.5, 0, 0] }),
  raise: () => ({ torso: [-0.2, 0, 0], head: [0.4, 0, 0], uaR: [-2.85, 0, 0.12], faR: [-0.55, 0, 0], uaL: [-2.75, 0, -0.2], faL: [-0.75, 0, 0], thL: [-0.3, 0, 0], shL: [0.25, 0, 0], thR: [0.15, 0, 0] }),
  chop: () => ({ torso: [0.5, 0, 0], head: [0, 0, 0], uaR: [-1.5, 0, 0.16], faR: [-0.06, 0, 0], uaL: [-1.35, 0, -0.35], faL: [-0.35, 0, 0], thL: [-0.6, 0, 0], shL: [0.55, 0, 0], thR: [0.25, 0, 0], y: -0.05 }),
  hover: (t) => ({ y: 0.05 + Math.sin(t * 2.2) * 0.05, torso: [0.16, Math.sin(t * 0.8) * 0.05, 0], head: [-0.1, 0, 0], uaL: [0.3, 0, 0.5], uaR: [0.3, 0, -0.5], faL: [-0.4, 0, 0], faR: [-0.4, 0, 0], thL: [0.12 + Math.sin(t * 1.7) * 0.06, 0, 0.04], thR: [-0.3, 0, -0.04], shL: [0.35, 0, 0], shR: [0.85, 0, 0] }),
  lift: (t) => ({ torso: [-0.06, 0.15, 0], head: [-0.15, 0, 0], uaR: [-1.9 + Math.sin(t * 6) * 0.05, 0.1, -0.1], faR: [-0.25, 0, 0], uaL: [-0.5, 0, 0.4], faL: [-0.9, 0, 0], thL: [-0.2, 0, 0], shL: [0.25, 0, 0] }),
  flail: (t) => ({ torso: [-0.2, 0, Math.sin(t * 9) * 0.25], head: [-0.3, Math.sin(t * 11) * 0.4, 0], uaL: [-2.2 + Math.sin(t * 15) * 0.7, 0, 0.6], uaR: [-2.2 + Math.cos(t * 14) * 0.7, 0, -0.6], thL: [Math.sin(t * 13) * 0.7, 0, 0.2], thR: [Math.cos(t * 12) * 0.7, 0, -0.2], shL: [0.7, 0, 0], shR: [0.7, 0, 0] }),
  sit: (t) => ({ y: -0.44, torso: [0.03 + Math.sin(t * 1.5) * 0.015, 0, 0], thL: [-1.5, 0, 0.1], thR: [-1.5, 0, -0.1], shL: [1.5, 0, 0], shR: [1.5, 0, 0], uaL: [-0.35, 0, 0.1], uaR: [-0.35, 0, -0.1], faL: [-0.9, 0, 0], faR: [-0.9, 0, 0] }),
  kneel: (t) => ({ y: -0.42, torso: [0.22, 0, Math.sin(t * 1.4) * 0.02], head: [0.4, 0, 0], thL: [0, 0, 0.1], thR: [0, 0, -0.1], shL: [1.55, 0, 0], shR: [1.55, 0, 0], uaL: [0.25, 0, 0.1], uaR: [0.25, 0, -0.1], faL: [-0.4, 0, 0.3], faR: [-0.4, 0, -0.3] }),
  beg: (t) => ({ ...POSES.kneel(t), head: [-0.3, 0, Math.sin(t * 8) * 0.05], uaL: [-1.1, -0.3, 0], uaR: [-1.1, 0.3, 0], faL: [-1.3, 0, 0], faR: [-1.3, 0, 0], torso: [0.1 + Math.sin(t * 10) * 0.02, 0, 0] }),
  talk: (t) => ({ torso: [0.04, Math.sin(t * 0.9) * 0.08, 0], head: [Math.sin(t * 3.1) * 0.07, Math.sin(t * 1.3) * 0.1, 0], uaL: [-0.35 + Math.sin(t * 2.3) * 0.2, 0, 0.18], uaR: [-0.5 + Math.sin(t * 1.9 + 1) * 0.3, 0, -0.18], faL: [-1 + Math.sin(t * 2.7) * 0.25, 0, 0], faR: [-1.1 + Math.sin(t * 2.1) * 0.35, 0, 0] }),
  scared: (t) => ({ torso: [0.2, Math.sin(t * 14) * 0.02, 0], head: [0.05, Math.sin(t * 2) * 0.5, 0], uaL: [-0.9, 0, -0.1], uaR: [-0.9, 0, 0.1], faL: [-1.7, 0, 0], faR: [-1.7, 0, 0], thL: [-0.2, 0, 0], thR: [-0.2, 0, 0], shL: [0.35, 0, 0], shR: [0.35, 0, 0], y: -0.04 }),
  slap: (t) => ({ torso: [0.35, Math.sin(t * 6) * 0.5, 0], uaR: [-1.4, Math.sin(t * 6) * 0.9, -0.2], faR: [-0.3, 0, 0], uaL: [-0.4, 0, 0.2], faL: [-0.7, 0, 0] }),
  work: (t) => ({ torso: [0.25, 0, 0], head: [0.3, 0, 0], uaL: [-0.9, 0.2, 0.1], uaR: [-0.9 + Math.sin(t * 5) * 0.15, -0.2, -0.1], faL: [-0.9, 0, 0], faR: [-0.9, Math.sin(t * 5) * 0.3, 0] }),
  menace: (t) => ({ torso: [0.18, 0, 0], head: [0.05, Math.sin(t * 0.8) * 0.15, Math.sin(t * 1.1) * 0.08], uaL: [0.35, 0, 0.45], uaR: [0.35, 0, -0.45], faL: [-0.9, 0, -0.7], faR: [-0.9, 0, 0.7] }),
  point: () => ({ torso: [0.05, -0.2, 0], uaR: [-1.5, 0, 0], faR: [0, 0, 0], uaL: [0.1, 0, 0.15] }),
  inject: () => ({ torso: [-0.1, 0, 0], head: [-0.35, 0.4, 0], uaR: [-1.6, -0.6, 0], faR: [-2, 0, 0], uaL: [0, 0, 0.3] }),
};
const BONES = ['torso', 'head', 'uaL', 'uaR', 'faL', 'faR', 'thL', 'thR', 'shL', 'shR'];

/* Actor materials are recycled instead of disposed. Disposing the last one makes three.js delete the shader, and the
   next enemy would then stall the GPU recompiling it. The list never outgrows the most actors ever alive at once. */
const spareMats = [];

export class Actor {
  constructor(spec) {
    const k = JSON.stringify({ ...spec, eye: 0, scale: 0 });
    if (!geoCache.has(k)) { const p = buildParts(spec); for (const b in p) p[b] = mergeGeometries(p[b]); geoCache.set(k, p); }
    const parts = geoCache.get(k), wide = 1 + ((spec.bulk || 1) - 1) * 0.9;
    this.spec = spec;
    this.root = new THREE.Group();
    this.body = new THREE.Group(); this.root.add(this.body);
    this.scale = spec.scale || 1; this.root.scale.setScalar(this.scale);
    this.mat = spareMats.pop() || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
    this.bones = {};
    const pos = { ...REST, uaL: [0.235 * wide, 0.5, 0], uaR: [-0.235 * wide, 0.5, 0], thL: [0.095 * wide, 0.9, 0], thR: [-0.095 * wide, 0.9, 0] };
    const parent = { torso: 'body', head: 'torso', uaL: 'torso', uaR: 'torso', faL: 'uaL', faR: 'uaR', thL: 'body', thR: 'body', shL: 'thL', shR: 'thR' };
    for (const b of BONES) {
      const m = new THREE.Mesh(parts[b], this.mat); m.castShadow = m.receiveShadow = true;
      m.position.set(...pos[b]); this.bones[b] = m;
      (parent[b] === 'body' ? this.body : this.bones[parent[b]]).add(m);
    }
    if (!spec.glasses) this.bones.head.add(new THREE.Mesh(EYE_GEO, eyeMat(spec.eye || '#111111')));
    this.pose = 'idle'; this.speed = 0; this.t = Math.random() * 10; this.phase = Math.random() * 6; this.flashT = 0; this.look = 0; this.blend = 12;
    this.y = 0; this.pitch = 0; this.glow = new THREE.Color(0);
  }
  flash() { this.flashT = 0.09; }
  /** rate: plays every movement faster or slower. */
  update(dt) {
    dt *= this.rate || 1; this.t += dt; this.phase += dt * (3 + this.speed * 1.9) * (this.speed > 0.05 ? 1 : 0);
    const moving = this.speed > 0.15, fn = this.pose === 'idle' && moving ? POSES.walk : POSES[this.pose] || POSES.idle;
    const p = fn(['walk', 'zombie', 'aim', 'crouch'].includes(this.pose) || (this.pose === 'idle' && moving) ? this.phase : this.t, this.speed);
    const k = this.blend;
    for (const b of BONES) { const r = this.bones[b].rotation, q = p[b] || Z; r.x = damp(r.x, q[0], k, dt); r.y = damp(r.y, q[1] + (b === 'head' ? this.look : 0), k, dt); r.z = damp(r.z, q[2], k, dt); }
    this.y = damp(this.y, p.y || 0, k * 0.8, dt); this.pitch = damp(this.pitch, p.pitch || 0, k * 0.7, dt);
    this.body.position.y = this.y; this.body.rotation.x = this.pitch;
    // Pivot whole-body falls around the hips rather than the feet.
    this.body.position.z = -Math.sin(this.pitch) * 0.9; this.body.position.y += this.pitch ? (1 - Math.cos(this.pitch)) * 0.9 : 0;
    this.flashT -= dt;
    if (this.flashT > 0) this.mat.emissive.setRGB(0.55, 0.12, 0.08); else this.mat.emissive.copy(this.glow);
  }
  dispose() { if (this.gone) return; this.gone = true; this.root.removeFromParent(); const m = this.mat; m.emissive.setRGB(0, 0, 0); if (m.transparent) { m.transparent = false; m.opacity = 1; m.needsUpdate = true; } spareMats.push(m); }
}
