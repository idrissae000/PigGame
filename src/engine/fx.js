import * as THREE from 'three';
import { rand } from './utils.js';
import { LIMITS } from './gpu.js';

// Sprite sizes are fractions of screen height, so lowering the resolution really does shade fewer pixels.
const SIZE = 0.5, SIZE_MAX = 0.32;
const VERT = `uniform float px; attribute float size; attribute vec4 col; varying vec4 vc;
  void main(){ vc=col; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=px*min(size*${SIZE.toFixed(2)}/max(.1,-mv.z),${SIZE_MAX.toFixed(2)}); gl_Position=projectionMatrix*mv; }`;
const FRAG = `varying vec4 vc; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.15,d)*vc.a; if(a<.004) discard; gl_FragColor=vec4(vc.rgb,a);
  }`;

class Particles {
  constructor(scene, n, additive) {
    this.n = n; this.i = 0;
    this.p = Array.from({ length: n }, () => ({ life: 0 }));
    const g = this.geo = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('size', new THREE.BufferAttribute(new Float32Array(n), 1));
    g.setAttribute('col', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
    this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { px: { value: 720 } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = additive ? 3 : 2;
    scene.add(this.mesh);
  }
  add(o) { Object.assign(this.p[this.i], { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, s0: 0.1, s1: 0, r: 1, gr: 1, b: 1, a: 1, max: o.life }, o); this.i = (this.i + 1) % this.n; }
  /** view: { p, d, h, aspect, fill }. Only live, on-screen particles are sent, and only until `fill` screens are covered. */
  update(dt, view) {
    const P = this.geo.attributes.position.array, S = this.geo.attributes.size.array, C = this.geo.attributes.col.array, { p: cam, d: dir } = view;
    let i = 0, cover = 0;
    for (const q of this.p) {
      if (q.life <= 0) continue;
      q.life -= dt;
      const k = 1 - Math.max(0, q.life) / q.max, f = Math.exp(-q.drag * dt);
      q.vx *= f; q.vy = q.vy * f - q.g * dt; q.vz *= f;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      const floor = q.g > 0 ? (view.world ? view.world.ground(q.x, q.z) : 0) + 0.02 : 0;
      if (q.g > 0 && q.y < floor) { q.y = floor; q.vx *= 0.3; q.vz *= 0.3; q.vy = 0; }
      const size = q.s0 + (q.s1 - q.s0) * k, z = (q.x - cam.x) * dir.x + (q.y - cam.y) * dir.y + (q.z - cam.z) * dir.z;
      if (z < 0.05) continue;
      const s = Math.min(size * SIZE / Math.max(0.1, z), SIZE_MAX), area = s * s / view.aspect;
      if (cover + area > view.fill) continue;
      cover += area;
      P[i * 3] = q.x; P[i * 3 + 1] = q.y; P[i * 3 + 2] = q.z;
      S[i] = size;
      C[i * 4] = q.r; C[i * 4 + 1] = q.gr; C[i * 4 + 2] = q.b; C[i * 4 + 3] = q.a * Math.min(1, (1 - k) * 2.5) * Math.min(1, k * 14 + 0.3);
      i++;
    }
    this.cover = cover; this.geo.setDrawRange(0, i); this.mesh.visible = i > 0; this.mesh.material.uniforms.px.value = view.h;
    if (i) for (const a of ['position', 'size', 'col']) this.geo.attributes[a].needsUpdate = true;
  }
  clear() { this.p.forEach((q) => { q.life = 0; }); }
}

export class Fx {
  constructor(gfx) {
    this.gfx = gfx;
    const s = gfx.scene;
    this.add = new Particles(s, 1400, true);
    this.smoke = new Particles(s, 900, false);
    const tg = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true); tg.rotateX(Math.PI / 2); tg.translate(0, 0, 0.5);
    this.tracers = Array.from({ length: 40 }, () => { const m = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.visible = false; m.userData.life = 0; s.add(m); return m; });
    this.ti = 0;
    this.lights = Array.from({ length: 3 }, () => { const l = new THREE.PointLight(0xffaa55, 0, 18, 1.8); l.userData.k = 0; s.add(l); return l; });
    this.li = 0;
    const dg = new THREE.PlaneGeometry(1, 1);
    this.decals = new THREE.InstancedMesh(dg, new THREE.MeshBasicMaterial({ color: 0x080606, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, map: dot() }), 160);
    this.decals.frustumCulled = false; this.di = 0; s.add(this.decals);
    this.rings = []; this.ringMats = [];
    this.ringGeo = { edge: new THREE.RingGeometry(0.94, 1, 56), disc: new THREE.CircleGeometry(1, 48) };
    this.view = { p: new THREE.Vector3(), d: new THREE.Vector3(), h: 720, aspect: 1, fill: 1 };
    this.buildRain(s);
    this.clear();
  }
  buildRain(s) {
    const n = 3200, a = new Float32Array(n * 6), k = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const x = rand(40), y = rand(22), z = rand(40); a.set([x, y, z, x, y, z], i * 6); k[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('tip', new THREE.BufferAttribute(k, 1));
    this.rainMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, cam: { value: new THREE.Vector3() } },
      vertexShader: `attribute float tip; uniform float t; uniform vec3 cam; varying float a;
        void main(){ vec3 p=position; float sp=15.+fract(p.x*7.3)*5.; p.y-=t*sp; p.x+=t*1.5;
          vec3 o=cam-vec3(20.,8.,20.); p=mod(p-o,vec3(40.,22.,40.))+o; p+=vec3(-.05,.5,0.)*tip; a=.22-tip*.16;
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: 'varying float a; void main(){ gl_FragColor=vec4(.62,.68,.76,a); }' });
    this.rain = new THREE.LineSegments(g, this.rainMat); this.rain.frustumCulled = false; this.rain.visible = false; s.add(this.rain);
  }
  clear() {
    this.add.clear(); this.smoke.clear();
    const m = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < 160; i++) this.decals.setMatrixAt(i, m);
    this.decals.instanceMatrix.needsUpdate = true;
    [...this.rings].forEach((r) => r.remove());
  }
  flash(pos, color = 0xffaa55, k = 40, dist = 14) { const l = this.lights[this.li = (this.li + 1) % 3]; l.position.copy(pos); l.color.set(color); l.distance = dist; l.intensity = k; }
  tracer(a, b, color = 0xffc070, w = 0.012, life = 0.07) {
    const m = this.tracers[this.ti = (this.ti + 1) % 40], d = a.distanceTo(b);
    m.position.copy(a); m.lookAt(b); m.scale.set(w, w, d); m.material.color.set(color).multiplyScalar(2.5);
    m.visible = true; m.userData.life = m.userData.max = life;
  }
  decal(point, normal, size = 0.12) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    m.compose(point.clone().addScaledVector(normal, 0.012), q, new THREE.Vector3(size, size, size));
    this.decals.setMatrixAt(this.di = (this.di + 1) % 160, m); this.decals.instanceMatrix.needsUpdate = true;
  }
  burst(pos, n, o) { for (let i = 0; i < n; i++) { const v = o.speed ?? 4; this.add.add({ x: pos.x, y: pos.y, z: pos.z, vx: rand(-v, v), vy: rand(-v * 0.3, v), vz: rand(-v, v), g: o.g ?? 9, life: rand(0.2, o.life ?? 0.5), s0: o.size ?? 0.06, s1: 0, r: o.color[0], gr: o.color[1], b: o.color[2] }); } }
  impact(p, n) {
    for (let i = 0; i < 5; i++) this.add.add({ x: p.x, y: p.y, z: p.z, vx: n.x * 3 + rand(-2, 2), vy: n.y * 3 + rand(-1, 2.5), vz: n.z * 3 + rand(-2, 2), g: 10, life: rand(0.1, 0.3), s0: 0.05, r: 2.4, gr: 1.3, b: 0.5 });
    this.smoke.add({ x: p.x, y: p.y, z: p.z, vx: n.x, vy: n.y + 0.4, vz: n.z, drag: 2, life: 0.7, s0: 0.12, s1: 0.6, r: 0.35, gr: 0.34, b: 0.32, a: 0.4 });
    this.decal(p, n);
  }
  blood(p, d, n = 7) {
    for (let i = 0; i < n; i++) this.smoke.add({ x: p.x, y: p.y, z: p.z, vx: d.x * 2 + rand(-1.4, 1.4), vy: rand(0, 2.2), vz: d.z * 2 + rand(-1.4, 1.4), g: 9, life: rand(0.25, 0.6), s0: rand(0.05, 0.13), s1: 0.03, r: 0.3, gr: 0.015, b: 0.02, a: 0.9 });
    this.smoke.add({ x: p.x, y: p.y, z: p.z, vx: d.x, vy: 0.3, vz: d.z, drag: 3, life: 0.35, s0: 0.15, s1: 0.5, r: 0.35, gr: 0.03, b: 0.03, a: 0.35 });
  }
  puff(p, n = 6, c = [0.4, 0.4, 0.4], size = 0.8, a = 0.4) { for (let i = 0; i < n; i++) this.smoke.add({ x: p.x + rand(-0.3, 0.3), y: p.y, z: p.z + rand(-0.3, 0.3), vx: rand(-1, 1), vy: rand(0.2, 1.2), vz: rand(-1, 1), drag: 1, life: rand(0.6, 1.4), s0: size * 0.4, s1: size, r: c[0], gr: c[1], b: c[2], a }); }
  explosion(p, r = 4, color = [3, 1.4, 0.4]) {
    for (let i = 0; i < 36; i++) this.add.add({ x: p.x, y: p.y + 0.3, z: p.z, vx: rand(-1, 1) * r * 2.4, vy: rand(-0.2, 1.4) * r * 1.6, vz: rand(-1, 1) * r * 2.4, drag: 3.5, life: rand(0.25, 0.6), s0: r * 0.35, s1: r * 0.1, r: color[0], gr: color[1], b: color[2], a: 0.7 });
    this.burst(p, 26, { speed: r * 3, color, life: 0.9, size: 0.09 });
    for (let i = 0; i < 14; i++) this.smoke.add({ x: p.x + rand(-r, r) * 0.3, y: p.y + 0.4, z: p.z + rand(-r, r) * 0.3, vx: rand(-1, 1) * r * 0.5, vy: rand(0.5, 2.2), vz: rand(-1, 1) * r * 0.5, drag: 1.2, life: rand(0.8, 2), s0: r * 0.25, s1: r * 0.7, r: 0.11, gr: 0.1, b: 0.1, a: 0.6 });
    this.flash(new THREE.Vector3(p.x, p.y + 1, p.z), new THREE.Color(...color).multiplyScalar(0.4), 260, r * 6);
  }
  /** Ground telegraph. fill grows 0→1 over dur when fill=true, otherwise the ring expands outwards. */
  ring(pos, radius, dur, color = 0xff2222, mode = 'fill') {
    while (this.rings.length >= LIMITS.rings) this.rings[0].remove();
    // Geometry is shared and materials are recycled, so rings allocate nothing on the GPU after the first few.
    const g = new THREE.Group(), mk = (geo, op) => { const mt = this.ringMats.pop() || new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 }); mt.color.set(color); mt.opacity = op; const m = new THREE.Mesh(geo, mt); m.rotation.x = -Math.PI / 2; g.add(m); return m; };
    const edge = mk(this.ringGeo.edge, 0.95), disc = mk(this.ringGeo.disc, mode === 'fill' ? 0.3 : 0);
    g.position.set(pos.x, (pos.y || 0) + 0.06, pos.z); g.scale.setScalar(mode === 'wave' ? 0.1 : radius);
    this.gfx.scene.add(g);
    const h = { t: 0, g, remove: () => { if (h.gone) return; h.gone = true; g.removeFromParent(); this.ringMats.push(edge.material, disc.material); this.rings = this.rings.filter((q) => q !== h); } };
    h.update = (dt) => { h.t += dt; const k = Math.min(1, h.t / dur); if (mode === 'wave') { g.scale.setScalar(0.1 + radius * k); edge.material.opacity = 1 - k; } else disc.scale.setScalar(k); if (h.t >= dur) h.remove(); };
    this.rings.push(h);
    return h;
  }
  update(dt, camPos, fires) {
    if (fires) for (const f of fires) {
      if (Math.abs(f.x - camPos.x) + Math.abs(f.z - camPos.z) > 70) continue;
      f.acc = (f.acc || 0) + dt * 16;
      while (f.acc > 1) {
        f.acc--;
        const s = f.size;
        this.add.add({ x: f.x + rand(-0.3, 0.3) * s, y: f.y, z: f.z + rand(-0.3, 0.3) * s, vx: rand(-0.3, 0.3), vy: rand(1, 2.4) * s, vz: rand(-0.3, 0.3), life: rand(0.4, 0.9), s0: 0.65 * s, s1: 0.1 * s, r: 1.5, gr: 0.5, b: 0.1, a: 0.55 });
        if (Math.random() < 0.14) this.smoke.add({ x: f.x, y: f.y + 1.2 * s, z: f.z, vx: 0.5, vy: rand(1.2, 2), vz: 0, life: rand(2, 3.5), s0: 0.6 * s, s1: 2.6 * s, r: 0.06, gr: 0.06, b: 0.065, a: 0.4 });
      }
    }
    const v = this.view, cv = this.gfx.renderer.domElement; v.p.copy(camPos); this.gfx.camera.getWorldDirection(v.d); v.h = cv.height; v.aspect = cv.width / cv.height; v.fill = this.gfx.tier.fill;
    this.add.update(dt, v); this.smoke.update(dt, v);
    for (const m of this.tracers) if (m.visible) { m.userData.life -= dt; m.material.opacity = Math.max(0, m.userData.life / m.userData.max); if (m.userData.life <= 0) m.visible = false; }
    for (const l of this.lights) l.intensity = l.intensity < 0.2 ? 0 : l.intensity * Math.exp(-14 * dt);
    [...this.rings].forEach((r) => r.update(dt));
    this.rainMat.uniforms.t.value += dt; this.rainMat.uniforms.cam.value.copy(camPos);
  }
}
function dot() {
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 2, 16, 16, 16);
  r.addColorStop(0, '#fff'); r.addColorStop(0.5, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}
