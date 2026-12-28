import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LIMITS } from '../engine/gpu.js';

/* Living enemies outside the nearest few are drawn here: one low-poly body, instanced, one draw call for all of them.
   A full Actor costs 11 draw calls (and as many again for shadows), so this is what makes a big horde affordable.
   They are ordinary enemies. They move, attack and can be shot; only the drawing is cheaper. */

/** Box with a flat colour. tint = 1 takes the enemy's shirt colour. swing = leg direction, 0 for parts that stay still. */
function part(c, x, y, z, w, h, d, { tint = 0, swing = 0 } = {}) {
  const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z), n = g.attributes.position.count, k = new THREE.Color(c), col = new Float32Array(n * 3), lod = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { col.set([k.r, k.g, k.b], i * 3); lod.set([tint, swing], i * 2); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aLod', new THREE.BufferAttribute(lod, 2)); return g;
}
/** Faces +z, feet at y = 0, arms out in front, like the shambling and aiming poses it stands in for. */
function body() {
  const S = '#cf9088', P = '#30343c';
  return mergeGeometries([
    part('#fff', 0, 1.22, 0.04, 0.42, 0.62, 0.28, { tint: 1 }), part(P, 0, 0.9, 0, 0.36, 0.16, 0.26),
    part(S, 0, 1.68, 0.08, 0.24, 0.28, 0.26), part('#d98a86', 0, 1.65, 0.24, 0.12, 0.1, 0.08), part(S, -0.1, 1.85, 0.07, 0.07, 0.1, 0.05), part(S, 0.1, 1.85, 0.07, 0.07, 0.1, 0.05),
    ...[-0.24, 0.24].flatMap((x) => [part('#fff', x, 1.38, 0.18, 0.11, 0.12, 0.34, { tint: 1 }), part(S, x, 1.34, 0.46, 0.09, 0.1, 0.24)]),
    ...[-1, 1].map((q) => part(P, q * 0.1, 0.42, 0, 0.15, 0.84, 0.17, { swing: q })),
  ]);
}

export class Crowd {
  constructor(scene) {
    const g = body(); this.step = new THREE.InstancedBufferAttribute(new Float32Array(LIMITS.crowd * 2), 2).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aStep', this.step);
    const m = new THREE.MeshLambertMaterial({ vertexColors: true });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aLod;\nattribute vec2 aStep;')
        .replace('#include <color_vertex>', 'vColor = color * mix( vec3( 1.0 ), instanceColor, aLod.x );')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float swingA = sin( aStep.x ) * aStep.y * aLod.y, hipY = transformed.y - 0.86;
          transformed.z += -sin( swingA ) * hipY * abs( aLod.y );
          transformed.y += ( cos( swingA ) - 1.0 ) * hipY * abs( aLod.y );
          transformed.x += sin( aStep.x ) * 0.05 * aStep.y * transformed.y;`);
    };
    const q = this.mesh = new THREE.InstancedMesh(g, m, LIMITS.crowd); q.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    q.setColorAt(0, new THREE.Color('#fff')); // creates the colour buffer up front, so the shader is only built once
    q.frustumCulled = false; q.count = 0; scene.add(q);
    this.o = new THREE.Object3D(); this.c = new THREE.Color();
  }
  update(enemies) {
    const { mesh, o, c } = this; let n = 0;
    for (const e of enemies) {
      if (!e.lod || e.dead || e.cured || n >= LIMITS.crowd) continue;
      const a = e.actor, wide = a.scale * (1 + ((a.spec.bulk || 1) - 1) * 0.7);
      o.position.copy(e.pos); o.rotation.y = e.yaw; o.scale.set(wide, a.scale, wide); o.updateMatrix(); mesh.setMatrixAt(n, o.matrix);
      mesh.setColorAt(n, a.flashT > 0 ? c.setRGB(1, 0.2, 0.15) : c.set(a.spec.shirt || '#4a5560'));
      this.step.setXY(n, a.phase, Math.min(0.6, a.speed * 0.35)); n++;
    }
    mesh.count = n; if (!n) return;
    mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = this.step.needsUpdate = true;
  }
}
