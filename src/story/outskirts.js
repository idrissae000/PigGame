import * as THREE from 'three';
import { crater, mound, noise2, smoothstep } from '../engine/terrain.js';

/* Everything past the city's north and west walls: hills, cliffs, dirt roads. Also the holes and heaves inside the city. */
export const CITY = { x0: -210, z0: -210, x1: 100, z1: 100 };
/** Level pads the raid bases stand on: [x, z, flat radius, height]. */
export const PADS = { ridge: [-20, -165, 19, 7], quarry: [-160, -160, 25, -6], farm: [-165, -40, 21, 2.5], scrap: [-165, 56, 21, 1], pump: [58, -162, 19, 3.5] };
const ROADS = [[[0, -100], [0, -130], [-16, -148]], [[48, -100], [58, -145]], [[-48, -100], [-72, -128], [-138, -152]], [[-100, -48], [-128, -46], [-146, -40]], [[-100, 48], [-146, 56]], [[-100, 0], [-128, -4], [-158, 6], [-165, 36]], [[-158, 6], [-165, -20]], [[-160, -60], [-150, -100], [-158, -136]], [[-39, -163], [-90, -158], [-136, -160]], [[-1, -165], [40, -163]]];
const HOLES = [[0, 34, 4.6, 1], [48, 18, 4.4, 1.1], [-48, 14, 4.6, 1], [-30, 48, 4.4, 0.9], [18, 0, 4.4, 1], [-20, -48, 4.6, 1.1], [48, -70, 4.8, 1.1], [0, -72, 4.6, 1], [70, 48, 4.4, 0.9], [-74, -48, 4.4, 1]];
const HEAVES = [[0, 12, 5.5, 0.9], [-48, -28, 5.5, 1], [30, 48, 5.5, 0.9], [-24, 0, 5.5, 0.8], [48, -22, 5.5, 1], [0, -36, 5.5, 0.9], [-70, 48, 5.5, 0.8], [26, -48, 5.5, 0.8]];
const segDist = (x, z, [ax, az], [bx, bz]) => { const dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
export const roadDist = (x, z) => { let d = 99; for (const r of ROADS) for (let i = 1; i < r.length; i++) d = Math.min(d, segDist(x, z, r[i - 1], r[i])); return d; };
const wild = (x, z) => Math.max(-(x + 115), -(z + 115));

export function height(x, z) {
  const d = wild(x, z);
  if (d <= 0) {
    let h = 0; for (const [a, b, r, k] of HOLES) h += crater(Math.hypot(x - a, z - b), r, k); for (const [a, b, r, k] of HEAVES) h += mound(Math.hypot(x - a, z - b), r, k);
    h += mound(Math.hypot(x - 72, z + 24), 18, 7.5) * (0.75 + 0.5 * noise2(x / 5, z / 5, 9)); // the tower block that fell down
    const px = Math.abs(x + 24), pz = Math.abs(z - 24); if (px < 17 && pz < 17) h += Math.min(smoothstep(17, 11, px), smoothstep(17, 11, pz)) * (noise2(x / 9, z / 9, 4) * 4.4 - 1.4); // the park
    return h;
  }
  const n = noise2(x / 46, z / 46, 3), soft = (n - 0.32) * 9, rough = soft + (n - 0.3) * 9 + (noise2(x / 17, z / 17, 5) - 0.5) * 5 + (noise2(x / 7, z / 7, 7) - 0.5) * 1.3;
  let h = rough + (soft - rough) * smoothstep(11, 3.5, roadDist(x, z)); h *= smoothstep(0, 28, d);
  for (const [a, b, r, y] of Object.values(PADS)) h += (y - h) * smoothstep(r + 19, r, Math.hypot(x - a, z - b));
  const e = Math.min(x + 210, z + 210, x < -115 ? 100 - z : 99, z < -115 ? 100 - x : 99); return h + smoothstep(15, -6, e) * 26 * smoothstep(0, 20, d); // cliffs all round
}
const BLOCK = (v) => { const q = ((v + 168) % 48 + 48) % 48; return q > 6 && q < 42; };
export function surface(x, z, h, slope) {
  if (wild(x, z) <= 2) { if (Math.abs(x + 24) < 17 && Math.abs(z - 24) < 17) return 'grass'; if (Math.abs(x - 72) < 17 && Math.abs(z + 24) < 17) return noise2(x / 4, z / 4, 2) > 0.5 ? 'concrete' : 'dirt'; return h < -0.35 ? 'dirt' : slope && BLOCK(x) && BLOCK(z) ? 'concrete' : 'asphalt'; }
  return slope > 1 ? 'concrete' : roadDist(x, z) < 3.4 + noise2(x / 6, z / 6, 8) * 1.4 || slope > 0.6 ? 'dirt' : noise2(x / 13, z / 13, 6) > 0.62 ? 'dirt' : 'grass';
}

const boulder = (L, x, z, s) => L.at(x, z, () => { const g = new THREE.IcosahedronGeometry(s, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.8 + noise2(p.getX(i) * 2 + x, p.getY(i) * 2 + p.getZ(i) * 3 + z, 11) * 0.45; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.75, p.getZ(i) * k); } g.computeVertexNormals(); g.translate(x, s * 0.35, z); L.push('concrete', g); L.world.addBox(x, 0, z, s * 1.5, s * 0.95, s * 1.5); });
const tree = (L, x, z, r) => L.at(x, z, () => { const h = 5 + r() * 4; L.cyl('wood', x, -0.3, z, 0.1, 0.28, h, { seg: 7 }); for (let i = 0; i < 6; i++) { const a = r() * 6.28, l = 1.2 + r() * 1.8; L.deco('wood', x + Math.cos(a) * l * 0.4, h * (0.45 + r() * 0.45), z + Math.sin(a) * l * 0.4, l, 0.09, 0.09, [0, -a, 0.6]); } });
/** Trees, boulders, wrecks and ruins across the wild. keep(x, z) = false leaves a spot clear. */
export function dress(L) {
  const r = L.rng, clear = (x, z, m) => roadDist(x, z) > m && Object.values(PADS).every(([a, b, q]) => Math.hypot(x - a, z - b) > q + 2);
  let trees = 0, rocks = 0; for (let i = 0; i < 2600 && (trees < 170 || rocks < 95); i++) { const x = -205 + r() * 300, z = -205 + r() * 300; if (wild(x, z) < 6) continue; if (trees < 170 && noise2(x / 24, z / 24, 21) > 0.45) { if (clear(x, z, 4)) { tree(L, x, z, r); trees++; } } else if (rocks < 95 && clear(x, z, 5)) { boulder(L, x, z, 0.7 + r() * r() * 3.2); rocks++; } }
  for (const [x, z, a, u] of [[-3, -122, 'z', 1], [50, -124, 'z', 0], [-66, -124, 'x', 1], [-124, -47, 'x', 0], [-128, 52, 'x', 1], [-126, -3, 'x', 1], [-156, -98, 'z', 1], [-94, -159, 'x', 0], [16, -164, 'x', 1]]) L.car(x, z, a, '#4a443a', !!u);
  // Ruined farmhouses and a fallen stretch of motorway
  for (const [x, z] of [[-122, -92], [-90, -190], [24, -134], [-186, 12], [-126, 86], [-126, 20]]) L.at(x, z, () => { L.wall('brick', x, z - 4, 10, 2.8, 'x', [[2, 1.6, 1.4]], 0.4, -0.6); L.wall('brick', x - 5, z, 8, 3.4, 'z', [[0, 1.6]], 0.4, -0.6); L.wall('brick', x + 5, z + 1.5, 5, 1.9, 'z', [], 0.4, -0.6); L.rubble(x + 1, z + 1, 14, 3.4, false); L.deco('wood', x, 1.4, z - 1, 7, 0.2, 0.2, [0, 0.6, 0.3]); });
  for (let i = 0; i < 5; i++) { const z = -196 + i * 14; L.at(94, z, () => { L.box('concrete', 92, -1, z, 2, 9 - (i % 2) * 3, 2.4); if (i !== 2) L.deco('concrete', 92, 8, z + 6, 9, 0.9, 13.5, [i === 3 ? 0.22 : 0, 0, 0]); }); }
  for (const [x, z] of [[-6, -112], [54, -112], [-54, -112], [-112, -42], [-112, 6], [-112, 54]]) { L.barrel(x, z, true); L.sandbags(x + (z < -110 ? 3 : 0), z + (z < -110 ? 0 : 3), 3.4, z < -110 ? 'x' : 'z'); }
  for (const [x, z, t, a] of [[-8, -113.6, 'CITY LIMITS\nTURN BACK', Math.PI], [-113.6, -8, 'CITY LIMITS\nTURN BACK', -Math.PI / 2]]) L.at(x, z, () => { L.box('metal', x, 0, z, 0.15, 2.2, 0.15); L.sign(t, x + Math.sin(a) * 0.12, 2.3, z + Math.cos(a) * 0.12, 2.6, 1.1, a, '#ece4d4', '#3a2a20'); });
  // The park and the fallen tower
  for (const [x, z] of [[-34, 14], [-15, 17], [-30, 33], [-13, 32], [-24, 12], [-36, 26]]) tree(L, x, z, r); L.at(-24, 24, () => { L.cyl('concrete', -24, 0, 24, 1, 1.2, 1); L.cyl('rust', -24, 1, 24, 0.3, 0.45, 2.2, { rot: [0.2, 0, 0.3] }); });
  for (let i = 0; i < 46; i++) { const a = r() * 6.28, d = 3 + r() * 13, x = 72 + Math.cos(a) * d, z = -24 + Math.sin(a) * d, s = 0.8 + r() * 2.4; L.at(x, z, () => L.deco(r() > 0.5 ? 'concrete' : 'facadeC', x, -0.7, z, s * 1.6, s * 0.7, s, [r() * 0.8, r() * 6, r() * 0.8])); }
  for (const [x, z, h] of [[62, -34, 9], [84, -16, 12], [61, -14, 6]]) L.at(x, z, () => { L.box('concrete', x, -1, z, 0.9, h, 0.9); L.deco('rust', x + 0.2, h - 1, z, 0.06, 1.6, 0.06, 0.2); });
}
