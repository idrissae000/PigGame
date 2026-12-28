import * as THREE from 'three';

const M = {};
const m = (c, r = 0.5, k = 0) => (M[c + r + k] ||= new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: k }));
const glow = (c, i = 2.5) => (M['g' + c + i] ||= new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) }));
const GOLD = m('#d8a03a', 0.22, 1);
const steel = () => m('#2b2e32', 0.38, 0.75), dark = () => m('#141517', 0.6, 0.3), wood = () => m('#5a3a22', 0.65), skin = () => m('#c08e6e', 0.75), sleeve = () => m('#3a434a', 0.9);

/** First-person weapon models; -z is forward. Each returns a group with userData {muzzle, ads:[x,y,z]}. */
export function viewModel(kind, gold) {
  const g = new THREE.Group(), add = (geo, mt, x, y, z, rx = 0, ry = 0, rz = 0) => { const q = new THREE.Mesh(geo, mt); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); g.add(q); return q; };
  const B = (mt, x, y, z, w, h, d, ...r) => add(new THREE.BoxGeometry(w, h, d), mt, x, y, z, ...r);
  const C = (mt, x, y, z, a, b, h, ...r) => add(new THREE.CylinderGeometry(a, b, h, 18), mt, x, y, z, ...(r.length ? r : [Math.PI / 2]));
  const S = (mt, x, y, z, r, sx = 1, sy = 1, sz = 1) => { const q = add(new THREE.SphereGeometry(r, 16, 12), mt, x, y, z); q.scale.set(sx, sy, sz); return q; };
  const hand = (x, y, z, rx = 0) => { S(skin(), x, y, z, 0.034, 1, 0.9, 1.25); add(new THREE.CapsuleGeometry(0.036, 0.2, 4, 10), sleeve(), x * 1.35 + 0.01, y - 0.06, z + 0.16, 1.15 + rx, 0, x > 0 ? 0.1 : -0.35); };
  const st = gold ? GOLD : steel();
  let muzzle = [0, 0.02, -0.5], ads = [0, -0.075, -0.2], hip = [0.13, -0.135, -0.3];
  switch (kind) {
    case 'pistol': B(st, 0, 0.02, -0.06, 0.028, 0.036, 0.2); B(dark(), 0, -0.012, -0.05, 0.025, 0.03, 0.17); B(dark(), 0, -0.055, 0.02, 0.027, 0.09, 0.042, 0.25); B(dark(), 0, 0.043, -0.15, 0.004, 0.01, 0.006); hand(0.0, -0.055, 0.03); hand(-0.035, -0.065, 0.02); muzzle = [0, 0.02, -0.18]; ads = [0, -0.055, -0.3]; break;
    case 'rifle': case 'carbine': { const w = kind === 'rifle' ? wood() : m('#3d4a34', 0.7);
      B(st, 0, 0, -0.08, 0.042, 0.06, 0.28); B(dark(), 0, 0.036, -0.1, 0.03, 0.014, 0.22); C(st, 0, 0.012, -0.42, 0.0085, 0.0085, 0.3); C(dark(), 0, 0.012, -0.57, 0.014, 0.014, 0.05); B(w, 0, 0.0, -0.3, 0.044, 0.05, 0.17); B(w, 0, -0.022, 0.16, 0.034, 0.065, 0.21, -0.1); B(w, 0, -0.065, 0.045, 0.03, 0.085, 0.04, 0.35); B(dark(), 0, -0.085, -0.1, 0.026, 0.13, 0.055, kind === 'rifle' ? -0.28 : 0); B(dark(), 0, 0.045, -0.47, 0.005, 0.035, 0.006); B(dark(), -0.012, 0.05, -0.03, 0.005, 0.016, 0.02); B(dark(), 0.012, 0.05, -0.03, 0.005, 0.016, 0.02); hand(0.0, -0.065, 0.05); hand(-0.012, -0.03, -0.3, -0.2); muzzle = [0, 0.012, -0.6]; ads = [0, -0.066, -0.2]; break; }
    case 'uzi': B(st, 0, 0.01, -0.06, 0.044, 0.06, 0.24); C(dark(), 0, 0.012, -0.21, 0.011, 0.011, 0.07); B(dark(), 0, -0.065, -0.02, 0.032, 0.1, 0.045); B(st, 0, -0.14, -0.02, 0.024, 0.08, 0.034); B(dark(), 0, 0.045, -0.15, 0.005, 0.014, 0.005); hand(0, -0.07, -0.005); muzzle = [0, 0.012, -0.26]; ads = [0, -0.058, -0.28]; break;
    case 'launcher': C(m('#a0522d', 0.5), 0, 0.01, -0.12, 0.062, 0.062, 0.5); C(m('#d9a441', 0.5), 0, 0.01, -0.38, 0.072, 0.066, 0.05); C(m('#d9a441', 0.5), 0, 0.01, 0.12, 0.066, 0.072, 0.05); C(m('#050505', 1), 0, 0.01, -0.41, 0.052, 0.052, 0.006); B(dark(), 0, -0.08, 0.03, 0.03, 0.1, 0.045, 0.3); S(m('#c98a3c', 0.6), 0, 0.085, 0, 0.04, 1, 0.6, 1); hand(0, -0.09, 0.04); hand(-0.03, -0.055, -0.2); muzzle = [0, 0.01, -0.45]; ads = [0, -0.13, -0.25]; break;
    case 'lmg': B(st, 0, 0, -0.08, 0.07, 0.085, 0.36); C(st, 0, 0.012, -0.44, 0.018, 0.018, 0.4); C(m('#5b2a80', 0.4), 0, 0.012, -0.32, 0.034, 0.034, 0.2); B(m('#2c7a3c', 0.5), 0.012, -0.1, -0.08, 0.1, 0.12, 0.12); B(dark(), 0, -0.07, 0.07, 0.032, 0.1, 0.045, 0.3); B(m('#5b2a80', 0.6), 0, -0.02, 0.2, 0.045, 0.09, 0.2); hand(0, -0.075, 0.08); hand(-0.04, -0.05, -0.28); muzzle = [0, 0.012, -0.66]; ads = [0, -0.1, -0.2]; break;
    case 'hose': C(m('#c4571c', 0.45), 0, 0, -0.15, 0.036, 0.042, 0.55); for (let i = 0; i < 5; i++) C(m('#8c3a10', 0.5), 0, 0, -0.34 + i * 0.1, 0.044, 0.044, 0.014); C(m('#d8a13a', 0.25, 0.9), 0, 0, -0.45, 0.026, 0.05, 0.1); B(dark(), 0, -0.07, 0.05, 0.03, 0.09, 0.04, 0.3); hand(0, -0.075, 0.06); hand(-0.02, -0.04, -0.2); muzzle = [0, 0, -0.52]; ads = [0, -0.08, -0.25]; break;
    case 'chips': { B(m('#2f9a3c', 0.3, 0.3), -0.12, -0.02, -0.06, 0.13, 0.18, 0.05, -0.3, 0.3, 0.1); B(m('#e8c24a', 0.3, 0.3), -0.115, -0.01, -0.032, 0.1, 0.07, 0.02, -0.3, 0.3, 0.1); hand(-0.13, -0.1, 0); const c = S(m('#e0a93c', 0.7), 0.03, 0.02, -0.12, 0.036, 1, 0.22, 0.8); c.rotation.z = 0.5; hand(0.04, 0, -0.08); muzzle = [0.03, 0.02, -0.2]; hip = [0.08, -0.13, -0.3]; ads = [0.03, -0.1, -0.28]; break; }
    case 'finger': hand(0, -0.02, -0.02); C(skin(), 0, 0.0, -0.11, 0.011, 0.014, 0.14); S(glow('#ff2a2a', 2), 0, 0, -0.185, 0.013); muzzle = [0, 0, -0.2]; hip = [0.14, -0.12, -0.32]; ads = [0.04, -0.08, -0.3]; break;
    case 'eyes': muzzle = [0, 0.06, -0.1]; hip = [0, 0, 0]; ads = [0, 0, 0]; break;
    case 'knife': B(m('#9aa0a4', 0.25, 0.9), 0, 0.02, -0.15, 0.006, 0.032, 0.2, 0.1); C(m('#2a2018', 0.9), 0, 0, 0, 0.016, 0.018, 0.11); hand(0, 0, 0.01); hip = [0.17, -0.13, -0.32]; break;
    case 'hammer': C(wood(), 0, 0, -0.1, 0.015, 0.017, 0.5); B(m('#6f7a86', 0.25, 0.9), 0, 0.0, -0.37, 0.1, 0.2, 0.1); B(glow('#66b8ff', 1.8), 0, 0.0, -0.37, 0.105, 0.03, 0.105); hand(0, 0, 0.08); hip = [0.19, -0.12, -0.34]; break;
    case 'fist': S(m('#2a1a1e', 0.35, 0.6), 0, 0, -0.08, 0.062, 1, 0.9, 1.2); for (let i = 0; i < 4; i++) S(glow('#ff3a1a', 1.8), -0.038 + i * 0.025, 0.015, -0.148, 0.012); C(m('#2a1a1e', 0.35, 0.6), 0, -0.03, 0.08, 0.05, 0.06, 0.26, 1.35); hip = [0.18, -0.13, -0.34]; muzzle = [0, 0, -0.16]; break;
    case 'sword': B(m('#c9d6e6', 0.15, 1), 0, 0.02, -0.42, 0.007, 0.05, 0.68); B(glow('#6fc8ff', 1.3), 0, 0.02, -0.42, 0.009, 0.01, 0.62); B(m('#2f3f9a', 0.35, 0.6), 0, 0.02, -0.07, 0.03, 0.17, 0.035); S(m('#e8c24a', 0.2, 1), 0, 0.02, -0.075, 0.022); C(m('#2f3f9a', 0.6), 0, 0.02, 0.02, 0.014, 0.014, 0.15); hand(0, 0.015, 0.03); hip = [0.2, -0.14, -0.32]; break;
    case 'polo': C(wood(), 0, 0, -0.35, 0.012, 0.014, 1.0); C(m('#d9c48f', 0.5), 0, 0, -0.85, 0.035, 0.035, 0.24, 0, 0, Math.PI / 2); hand(0, 0, 0.08); hip = [0.22, -0.12, -0.3]; break;
    default: break;
  }
  // Push everything out from the lens so weapons frame the view instead of filling it.
  const back = kind === 'eyes' ? 0 : 1;
  g.userData = { muzzle: new THREE.Vector3(...muzzle), ads: new THREE.Vector3(ads[0], ads[1], ads[2] - 0.12 * back), hip: new THREE.Vector3(hip[0] + 0.03 * back, hip[1] - 0.045 * back, hip[2] - 0.2 * back) };
  return g;
}
