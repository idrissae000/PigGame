import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { GpuGuard, gpuInfo, tierFor } from './gpu.js';

const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, hurt: { value: 0 }, sat: { value: 0.85 }, cold: { value: 0 }, vig: { value: 0.9 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time,hurt,sat,cold,vig; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
    void main(){
      vec2 d=vUv-.5; float r=dot(d,d);
      vec2 o=d*r*.006;
      vec3 c=vec3(texture2D(tDiffuse,vUv+o).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv-o).b);
      float l=dot(c,vec3(.299,.587,.114));
      c=mix(vec3(l),c,sat);
      c=mix(c,c*vec3(.75,.95,1.25)+vec3(0.,.02,.05),cold);
      c*=1.-r*vig;
      c=mix(c,vec3(.45,.0,.02),clamp(hurt*r*2.6,0.,.85));
      c+=(h(vUv+fract(time))-.5)*.035;
      gl_FragColor=vec4(c,1.);
    }`,
};

const skyMat = () => new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() }, glow: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, clouds: { value: 1 }, time: { value: 0 } },
  vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec3 p; uniform vec3 top,bottom,glow,sunDir; uniform float clouds,time;
    float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
    float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    float fbm(vec2 q){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(q);q*=2.1;a*=.5;}return v;}
    void main(){
      vec3 d=normalize(p); float u=clamp(d.y,0.,1.);
      vec3 c=mix(bottom,top,pow(u,.55));
      vec2 q=d.xz/(d.y+.18)*1.4+time*.012;
      float cl=smoothstep(.35,.8,fbm(q))*smoothstep(0.,.18,d.y)*clouds;
      c=mix(c,c*.45+glow*.06,cl);
      c+=glow*pow(max(dot(d,normalize(sunDir)),0.),24.)*(.7-cl*.5);
      c+=glow*.35*exp(-u*9.);
      gl_FragColor=vec4(c,1.);
    }`,
});

/** Renderer, lights, sky, post-processing. The gun lives in its own scene so it never clips into walls. */
export class Gfx {
  constructor(canvas, settings) {
    this.settings = settings;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.gpu = gpuInfo(r.getContext()); this.scale = 1; this.camPos = new THREE.Vector3();
    // Integrated graphics start on Low unless the player has chosen otherwise in Settings.
    if (this.gpu.integrated && !settings.qualityPicked) settings.quality = 'low';
    this.guard = new GpuGuard(r.getContext(), (stuck) => this.degrade(stuck));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(75, 1, 0.05, 500);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);
    this.vmScene = new THREE.Scene();
    this.vmCamera = new THREE.PerspectiveCamera(55, 1, 0.01, 10);
    this.vmLight = new THREE.DirectionalLight(0xffffff, 1.6); this.vmLight.position.set(-1, 2, 1);
    this.vmHemi = new THREE.HemisphereLight(0xffffff, 0x222222, 0.8);
    this.vmFlash = new THREE.PointLight(0xffb050, 0, 4); this.vmFlash.position.set(0.2, 0, -1);
    this.vmScene.add(this.vmLight, this.vmHemi, this.vmFlash);

    this.sun = new THREE.DirectionalLight(0xffffff, 1);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 160 });
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.05;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x333333, 0.5);
    this.scene.add(this.sun, this.sun.target, this.hemi);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), skyMat());
    this.sky.frustumCulled = false; this.sky.renderOrder = -1;
    this.scene.add(this.sky);
    this.pmrem = new THREE.PMREMGenerator(r);
    this.time = 0; this.hurt = 0; this.cold = 0; this.showGun = true;

    const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
    this.composer = new EffectComposer(r, target);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.vmPass = new RenderPass(this.vmScene, this.vmCamera);
    this.vmPass.clear = false; this.vmPass.clearDepth = true;
    this.composer.addPass(this.vmPass);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.45, 0.6, 1.0);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade);

    this.applyQuality();
    // Each resize reallocates every render target, so wait for the drag to settle.
    addEventListener('resize', () => { clearTimeout(this.resizeT); this.resizeT = setTimeout(() => this.resize(), 120); });
  }

  applyQuality() {
    const t = this.tier = tierFor(this.settings.quality, this.gpu.integrated), sh = this.sun.shadow;
    this.scale = 1; this.guard.grace();
    this.sun.castShadow = t.shadow > 0;
    if (t.shadow && sh.mapSize.x !== t.shadow) { sh.mapSize.set(t.shadow, t.shadow); sh.map?.dispose(); sh.map = null; }
    this.bloom.enabled = t.bloom;
    for (const rt of [this.composer.renderTarget1, this.composer.renderTarget2]) if (rt.samples !== t.samples) { rt.samples = t.samples; rt.dispose(); }
    this.resize();
  }
  /** The GPU is not keeping up: render fewer pixels, then fall back to Low. Picking a quality in Settings undoes it. */
  degrade(stuck) {
    if (stuck || this.scale <= 0.65) { if (this.settings.quality !== 'low') { this.settings.quality = 'low'; this.applyQuality(); } if (!stuck) return; this.scale = 0.64; } else this.scale *= 0.8;
    this.resize(); console.info(`Graphics reduced to keep up: ${this.settings.quality}, ${Math.round(this.scale * 100)}% resolution (${this.gpu.name})`);
  }
  resize() {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5, Math.sqrt(this.tier.pixels / (w * h))) * this.scale);
    this.renderer.setSize(w, h);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(w, h);
    for (const c of [this.camera, this.vmCamera]) { c.aspect = w / h; c.updateProjectionMatrix(); }
  }

  /** env: { top, bottom, glow, clouds, fog, fogDensity, sun:{color,intensity,dir}, hemi:[sky,ground,intensity], env, exposure, indoor, sat } */
  setEnvironment(e) {
    const u = this.sky.material.uniforms;
    u.top.value.set(e.top || '#000'); u.bottom.value.set(e.bottom || '#000'); u.glow.value.set(e.glow || '#000');
    u.clouds.value = e.clouds ?? 1;
    const s = e.sun || { color: '#fff', intensity: 0, dir: [0.3, 1, 0.2] };
    this.sunDir = new THREE.Vector3(...s.dir).normalize();
    u.sunDir.value.copy(this.sunDir);
    this.sun.color.set(s.color); this.sun.intensity = s.intensity; this.sun.visible = s.intensity > 0;
    const [a, b, k] = e.hemi || ['#889', '#222', 0.5];
    this.hemi.color.set(a); this.hemi.groundColor.set(b); this.hemi.intensity = k;
    this.vmHemi.color.set(a); this.vmHemi.groundColor.set(b); this.vmHemi.intensity = Math.max(0.6, k * 1.3);
    this.vmLight.color.set(s.color); this.vmLight.intensity = e.indoor ? 1 : 1 + s.intensity * 0.5;
    this.sky.visible = !e.indoor;
    this.scene.background = new THREE.Color(e.fog || '#000');
    this.scene.fog = new THREE.FogExp2(e.fog || '#000', e.fogDensity ?? 0.01);
    this.renderer.toneMappingExposure = e.exposure ?? 1;
    this.grade.uniforms.sat.value = e.sat ?? 0.85;
    // Reflections: prefilter the sky itself so wet ground and metal pick up the horizon.
    const tmp = new THREE.Scene(), dome = new THREE.Mesh(new THREE.SphereGeometry(50, 24, 12), this.sky.material);
    tmp.add(dome);
    this.envRT?.dispose();
    this.envRT = this.pmrem.fromScene(tmp, 0.03);
    dome.geometry.dispose();
    this.scene.environment = this.vmScene.environment = this.envRT.texture;
    this.scene.environmentIntensity = e.env ?? 0.7;
    this.vmScene.environmentIntensity = Math.max(0.7, e.env ?? 0.7);
  }

  render(dt) {
    this.time += dt;
    const c = this.camera.getWorldPosition(this.camPos);
    this.sky.position.copy(c);
    this.sky.material.uniforms.time.value = this.time;
    // Snap the shadow frustum so shadow edges don't crawl as the player walks.
    const snap = 76 / this.sun.shadow.mapSize.x * 8;
    this.sun.target.position.set(Math.round(c.x / snap) * snap, 0, Math.round(c.z / snap) * snap);
    if (this.sunDir) this.sun.position.copy(this.sun.target.position).addScaledVector(this.sunDir, 80);
    const g = this.grade.uniforms;
    g.time.value = this.time % 10; g.hurt.value = this.hurt; g.cold.value = this.cold;
    this.vmPass.enabled = this.showGun;
    this.vmFlash.intensity *= Math.exp(-30 * dt);
    this.composer.render(dt);
  }
}
