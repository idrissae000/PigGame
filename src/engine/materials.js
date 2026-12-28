import * as THREE from 'three';
import { seeded, clamp, lerp } from './utils.js';

/* Procedural PBR textures: every surface gets matching colour, normal and roughness maps, so
   primitive geometry still reacts to light. Swap for real texture files later by name. */

function noiseField(size, seed) {
  const cache = {};
  return (x, y, freq, oct = 4) => {
    let v = 0, amp = 0.5, f = freq;
    for (let o = 0; o < oct; o++, f *= 2, amp *= 0.5) {
      let g = cache[f];
      if (!g) { const r = seeded(seed + f * 131); g = cache[f] = Float32Array.from({ length: f * f }, r); }
      const px = (x / size) * f, py = (y / size) * f;
      const i = Math.floor(px), j = Math.floor(py), u = px - i, w = py - j;
      const su = u * u * (3 - 2 * u), sw = w * w * (3 - 2 * w);
      const at = (a, b) => g[((b % f) + f) % f * f + ((a % f) + f) % f];
      v += amp * lerp(lerp(at(i, j), at(i + 1, j), su), lerp(at(i, j + 1), at(i + 1, j + 1), su), sw);
    }
    return v;
  };
}

/** paint(x, y, noise) -> { c:[r,g,b] 0..1, h: height 0..1, r: roughness 0..1, e?: [r,g,b] } */
function makeMaps(size, seed, bump, paint) {
  const n = noiseField(size, seed), H = new Float32Array(size * size);
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); return [c, g, g.createImageData(size, size)]; };
  const [cc, cg, ci] = mk(), [rc, rg, ri] = mk(), [nc, ng, ni] = mk(), [ec, eg, ei] = mk();
  let emissive = false;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const p = paint(x, y, n), i = (y * size + x) * 4;
    H[y * size + x] = p.h;
    for (let k = 0; k < 3; k++) { ci.data[i + k] = clamp(p.c[k], 0, 1) * 255; ei.data[i + k] = p.e ? clamp(p.e[k], 0, 1) * 255 : 0; }
    if (p.e) emissive = true;
    ri.data[i] = 0; ri.data[i + 1] = clamp(p.r, 0.04, 1) * 255; ri.data[i + 2] = 0;
    ci.data[i + 3] = ri.data[i + 3] = ei.data[i + 3] = 255;
  }
  const at = (x, y) => H[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (at(x - 1, y) - at(x + 1, y)) * bump, dy = (at(x, y + 1) - at(x, y - 1)) * bump, l = Math.hypot(dx, dy, 1), i = (y * size + x) * 4;
    ni.data[i] = (dx / l * 0.5 + 0.5) * 255; ni.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; ni.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; ni.data[i + 3] = 255;
  }
  cg.putImageData(ci, 0, 0); rg.putImageData(ri, 0, 0); ng.putImageData(ni, 0, 0); eg.putImageData(ei, 0, 0);
  const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  return { map: tex(cc, true), roughnessMap: tex(rc), normalMap: tex(nc), ...(emissive && { emissiveMap: tex(ec, true) }) };
}

const tint = (c, k) => c.map((v) => v * k);
const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

const RECIPES = {
  asphalt: { tile: 6, bump: 1.4, paint: (x, y, n) => {
    const v = n(x, y, 8), g = n(x, y, 64, 2), crack = Math.abs(n(x, y, 4, 3) - 0.47) < 0.003 ? 1 : 0, wet = clamp((0.44 - v) * 9, 0, 1);
    return { c: tint([0.34, 0.345, 0.355], (0.55 + v * 0.5 + g * 0.35) * (1 - crack * 0.6) * (1 - wet * 0.35)), h: g * 0.6 * (1 - wet) - crack * 0.35, r: lerp(0.9, 0.12, wet) };
  } },
  concrete: { tile: 4, bump: 2.5, paint: (x, y, n) => {
    const v = n(x, y, 4), g = n(x, y, 32, 3), stain = clamp((n(x + 90, y, 3) - 0.5) * 4, 0, 1), seam = x < 2 || y < 2 ? 1 : 0;
    return { c: tint([0.56, 0.55, 0.53], 0.6 + v * 0.45 + g * 0.25 - stain * 0.22 - seam * 0.25), h: g * 0.5 + v * 0.4 - seam, r: 0.75 + g * 0.3 };
  } },
  brick: { tile: 3, bump: 4, paint: (x, y, n) => {
    const row = Math.floor(y / 16), ox = (x + (row % 2) * 16) % 256, col = Math.floor(ox / 32), mx = ox % 32, my = y % 16;
    const mortar = mx < 2 || my < 2, id = Math.sin(row * 91.7 + col * 47.3) * 0.5 + 0.5, g = n(x, y, 32, 3), v = n(x, y, 3);
    return mortar ? { c: tint([0.35, 0.33, 0.31], 0.6 + g * 0.6), h: 0.1, r: 0.95 } : { c: tint(mix([0.38, 0.17, 0.13], [0.27, 0.15, 0.13], id), 0.5 + g * 0.5 + v * 0.5), h: 0.65 + g * 0.4, r: 0.85 };
  } },
  metal: { tile: 3, bump: 2, paint: (x, y, n) => {
    const px = x % 128, py = y % 128, seam = px < 2 || py < 2, bolt = Math.hypot(((px + 116) % 128) - 124 + 4, ((py + 116) % 128) - 120) < 3, g = n(x, y * 0.25, 64, 2), v = n(x, y, 4), rust = clamp((n(x + 40, y, 6) - 0.56) * 9, 0, 1);
    return { c: mix(tint([0.3, 0.32, 0.34], 0.65 + g * 0.35 + v * 0.35), [0.27, 0.14, 0.08], rust * 0.75).map((q) => (seam ? q * 0.4 : q)), h: seam ? 0 : bolt ? 1 : 0.5 + rust * 0.2 * g, r: lerp(0.42, 0.95, rust) + g * 0.1 };
  }, metalness: 0.55 },
  rust: { tile: 3, bump: 3, paint: (x, y, n) => { const v = n(x, y, 6), g = n(x, y, 40, 3); return { c: mix([0.3, 0.13, 0.06], [0.16, 0.1, 0.08], v).map((q) => q * (0.6 + g)), h: g, r: 0.95 }; }, metalness: 0.3 },
  wood: { tile: 2.5, bump: 3, paint: (x, y, n) => { const p = Math.floor(x / 42), seam = x % 42 < 2, g = n(x * 4 + p * 71, y * 0.4, 16, 3); return { c: tint([0.36, 0.24, 0.15], (0.55 + g * 0.8) * (seam ? 0.35 : 1) * (0.85 + (p % 3) * 0.12)), h: seam ? 0 : 0.5 + g * 0.4, r: 0.8 }; } },
  tile: { tile: 2.4, bump: 3, paint: (x, y, n) => { const s = x % 64 < 2 || y % 64 < 2, g = n(x, y, 6), ch = (Math.floor(x / 64) + Math.floor(y / 64)) % 2; return { c: tint(ch ? [0.3, 0.33, 0.34] : [0.24, 0.26, 0.28], s ? 0.4 : 0.65 + g * 0.6), h: s ? 0 : 0.7, r: s ? 0.9 : 0.25 + g * 0.35 }; } },
  dirt: { tile: 5, bump: 4, paint: (x, y, n) => { const v = n(x, y, 5), g = n(x, y, 40, 3); return { c: mix([0.2, 0.155, 0.11], [0.13, 0.14, 0.09], v).map((q) => q * (0.6 + g * 0.9)), h: g * 0.7 + v * 0.5, r: 0.95 }; } },
  grass: { tile: 5, bump: 5, paint: (x, y, n) => { const v = n(x, y, 5), g = n(x, y, 64, 2); return { c: mix([0.16, 0.27, 0.09], [0.28, 0.33, 0.13], v).map((q) => q * (0.5 + g)), h: g, r: 0.95 }; } },
  hazard: { tile: 2, bump: 1, paint: (x, y, n) => { const s = Math.floor((x + y) / 32) % 2, g = n(x, y, 12); return { c: tint(s ? [0.75, 0.55, 0.08] : [0.08, 0.08, 0.08], 0.5 + g * 0.8), h: g, r: 0.6 }; } },
  hull: { tile: 4, bump: 1.6, paint: (x, y, n) => { const a = x % 128, b = y % 64, seam = a < 2 || b < 2, g = n(x, y, 12); return { c: tint([0.17, 0.19, 0.22], seam ? 0.35 : 0.8 + g * 0.4), h: seam ? 0 : 0.6, r: 0.35 + g * 0.3 }; }, metalness: 0.4 },
};

function facade(seed, base, style) {
  return { tile: 12, bump: 3, paint: (x, y, n) => {
    const cx = Math.floor(x / 64), cy = Math.floor(y / 64), u = (x % 64) / 64, v = (y % 64) / 64;
    const id = seeded(seed * 1000 + cx * 17 + cy * 101)(), g = n(x, y, 24, 3), s = n(x, y, 3), grime = 0.55 + g * 0.35 + s * 0.45;
    const inWin = style === 'strip' ? v > 0.3 && v < 0.82 : u > 0.22 && u < 0.78 && v > 0.2 && v < 0.82;
    const frame = inWin && (style === 'strip' ? u < 0.04 || v < 0.33 : Math.abs(u - 0.5) < 0.025 || u < 0.25 || u > 0.75 || v < 0.24);
    if (inWin && !frame) {
      const lit = id > 0.9, broken = id < 0.3 && n(x, y, 10, 2) > 0.42;
      return { c: broken ? [0.015, 0.015, 0.02] : [0.07, 0.085, 0.1], h: 0.1, r: broken ? 0.95 : 0.12, e: lit ? tint([0.85, 0.5, 0.22], 0.35 + g * 0.5) : [0, 0, 0] };
    }
    return { c: tint(frame ? [0.12, 0.12, 0.13] : base, grime), h: frame ? 0.4 : 0.7 + g * 0.3, r: 0.85, e: [0, 0, 0] };
  }, emissive: 0xffffff, emissiveIntensity: 0.9 };
}
RECIPES.facadeA = facade(1, [0.42, 0.4, 0.37], 'grid');
RECIPES.facadeB = facade(2, [0.33, 0.2, 0.17], 'grid');
RECIPES.facadeC = facade(3, [0.3, 0.33, 0.36], 'strip');

const cache = new Map();
/** Shared material by name. Never dispose these; levels reuse them. */
export function mat(name) {
  if (cache.has(name)) return cache.get(name);
  let m;
  const r = RECIPES[name];
  if (r) {
    m = new THREE.MeshStandardMaterial({ ...makeMaps(256, name.length * 977 + name.charCodeAt(name.length - 1), r.bump, r.paint), metalness: r.metalness || 0 });
    if (r.emissive) { m.emissive.set(r.emissive); m.emissiveIntensity = r.emissiveIntensity; }
    m.userData.tile = r.tile;
  } else if (name.startsWith('glow:')) { // glow:#rrggbb[:intensity]
    const [, col, k] = name.split(':');
    m = new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(+k || 2) });
    m.userData.tile = 1;
  } else if (name.startsWith('flat:')) { // flat:#rrggbb[:roughness[:metalness]]
    const [, col, ro, me] = name.split(':');
    m = new THREE.MeshStandardMaterial({ color: col, roughness: ro === undefined ? 0.8 : +ro, metalness: +me || 0 });
    m.userData.tile = 1;
  } else if (name === 'glass') {
    m = new THREE.MeshStandardMaterial({ color: 0x88aabb, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.22 });
    m.userData.tile = 1;
  } else throw new Error('Unknown material ' + name);
  m.name = name;
  cache.set(name, m);
  return m;
}
