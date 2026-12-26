import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ShadePass } from './ao.ts';
import { createFinish } from './finish.ts';
import type { Mood, TimeName } from '../shared/types.ts';

interface Palette { top: string; mid: string; low: string; key: string; keyI: number; sun: string; sunI: number; rim: string; rimI: number; fill: string; fillI: number; env: number; stars: number }
export const PALETTES: Record<TimeName, Palette> = {
  night: { top: '#050a1f', mid: '#122a5c', low: '#3c5f9e', key: '#ffcb96', keyI: 235, sun: '#6f95dd', sunI: 0.55, rim: '#7fb2ff', rimI: 4, fill: '#4a6cb4', fillI: 0.34, env: 0.17, stars: 1 },
  dawn: { top: '#27305f', mid: '#a2688f', low: '#ffc3a0', key: '#ffd0a6', keyI: 200, sun: '#ffb59a', sunI: 1.1, rim: '#c9a3ff', rimI: 2.4, fill: '#b98aa8', fillI: 0.6, env: 0.3, stars: 0.25 },
  day: { top: '#2f7fd0', mid: '#8cc4ee', low: '#e4f3fb', key: '#fff0d8', keyI: 130, sun: '#fff1da', sunI: 2.1, rim: '#d8edff', rimI: 1.4, fill: '#bcd8f2', fillI: 0.75, env: 0.35, stars: 0 },
  sunset: { top: '#2a1f55', mid: '#c4506a', low: '#ffb25e', key: '#ffc08a', keyI: 195, sun: '#ff9a5e', sunI: 1.5, rim: '#ff7f6e', rimI: 2.8, fill: '#b06a88', fillI: 0.55, env: 0.28, stars: 0.12 },
};

/** What a backdrop may override: space is always dark, the workshop is always cosy. */
export type Look = Partial<Palette> & { fogNear?: number; fogFar?: number; noSnow?: boolean; aurora?: number; nightOnly?: boolean };

/** Plenty for a party, and it leaves half the GPU to the speech models. */
export const FPS = 30;
const FRAME = 1 / FPS;

export function createStage(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.fog = new THREE.Fog('#3c5f9e', 10, 60);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 400);

  // the key is a stage spotlight on Santa, so the world behind can stay as dark as the hour asks
  const key = new THREE.SpotLight('#ffc58a', 300, 30, 0.36, 0.75, 2);
  key.position.set(-4.4, 6.6, 7.4);
  key.target.position.set(0, 1.6, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 5;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.03;
  Object.assign(key.shadow.camera, { near: 3, far: 20 });
  const sun = new THREE.DirectionalLight('#6f95dd', 0.6);
  sun.position.set(7, 11, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 4; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05;
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 12, bottom: -10, near: 0.5, far: 45 });
  const rim = new THREE.DirectionalLight('#7fb2ff', 4);
  rim.position.set(5, 5, -6);
  const rim2 = new THREE.DirectionalLight('#7fb2ff', 1.5);
  rim2.position.set(-6, 3.5, -5);
  const fill = new THREE.HemisphereLight('#5b7fc4', '#40303a', 0.6);
  scene.add(key, key.target, sun, rim, rim2, fill);

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(180, 48, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() }, stars: { value: 1 }, aurora: { value: 0 }, time: { value: 0 } },
      vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `varying vec3 d; uniform vec3 top, mid, low; uniform float stars, time, aurora;
        float h1(float x){ return fract(sin(x*127.1)*43758.5); }
        float n1(float x){ float i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(h1(i),h1(i+1.),f); }
        vec3 curtain(float a, float y, float s, float base){ float y0 = base + .028*sin(a*3.1+time*.11+s) + .014*sin(a*7.3-time*.19+s*2.);
          float d = y-y0; float c = smoothstep(-.012,.006,d)*exp(-max(d,0.)*(11.+6.*n1(a*9.+s)));
          float ray = .35+.65*n1(a*38.+time*.35+s*9.)*(.5+.5*n1(a*120.-time*.5)); float patchy = smoothstep(.2,.75,n1(a*2.3+time*.05+s*3.));
          return c*ray*patchy*mix(vec3(.12,1.,.52), vec3(.55,.25,1.), smoothstep(.0,.13,d)); }
        float h(vec3 p){ return fract(sin(dot(p, vec3(12.99,78.23,37.72))) * 43758.55); }
        void main(){ vec3 n = normalize(d); float y = n.y;
          vec3 c = mix(low, mid, smoothstep(-.02,.16,y)); c = mix(c, top, smoothstep(.12,.62,y));
          vec3 g = floor(n*130.); vec3 f = fract(n*130.)-.5; float s = h(g);
          float tw = .6+.4*sin(time*(1.+s*3.)+s*90.);
          c += stars * step(.988,s) * smoothstep(.32,.0,length(f)) * tw * smoothstep(.02,.3,y) * vec3(1.6,1.7,2.);
          if (aurora > .001) { float a = atan(n.x,-n.z); c += aurora*(curtain(a,y,0.,.075)*.62 + curtain(a*1.2+2.,y,4.,.115)*.42); }
          gl_FragColor = vec4(c,1.); }`,
    }),
  );
  sky.name = 'sky';
  sky.frustumCulled = false;
  scene.add(sky);
  const su = (sky.material as THREE.ShaderMaterial).uniforms;

  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
  composer.addPass(new RenderPass(scene, camera));
  const ao = new ShadePass(scene, camera);
  composer.addPass(ao);
  const bokeh = new BokehPass(scene, camera, { focus: 9, aperture: 0.0009, maxblur: 0.0055 });
  // steam, snow and glows have no depth of their own, so keep them out of the focus calculation
  const solidOnly = (pass: BokehPass | ShadePass) => {
    const inner = pass.render.bind(pass) as BokehPass['render'], see: THREE.Object3D[] = [];
    pass.render = (...a: Parameters<typeof inner>) => {
      scene.traverseVisible((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if ((o as THREE.Points).isPoints || (o as THREE.Sprite).isSprite || (m && !Array.isArray(m) && m.transparent)) see.push(o); });
      // layers rather than visible, so children of a hidden object still count
      const was = see.map((o) => o.layers.mask); for (const o of see) o.layers.mask = 0;
      renderer.shadowMap.autoUpdate = false; // this frame's shadows are already drawn
      try { inner(...a); } finally { see.forEach((o, i) => { o.layers.mask = was[i]; }); see.length = 0; renderer.shadowMap.autoUpdate = true; }
    };
  };
  solidOnly(bokeh); solidOnly(ao);
  composer.addPass(bokeh);
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.26, 0.62, 1.25);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const finish = createFinish();
  composer.addPass(finish);

  // ---- mood ----
  let look: Look = {};
  let mood: Mood = { time: 'night', fog: 0.35, snow: 0.5, light: null };
  const goal = { top: new THREE.Color(), mid: new THREE.Color(), low: new THREE.Color(), key: new THREE.Color(), sun: new THREE.Color(), rim: new THREE.Color(), fill: new THREE.Color() };
  let p: Palette = PALETTES.night;
  function retarget() {
    // a night look steps aside when somebody asks for another hour
    p = { ...PALETTES[mood.time], ...(look.nightOnly && mood.time !== 'night' ? {} : look) };
    goal.top.set(p.top); goal.mid.set(p.mid); goal.low.set(p.low); goal.key.set(p.key); goal.sun.set(p.sun); goal.rim.set(p.rim); goal.fill.set(p.fill);
    if (mood.light) { goal.key.lerp(new THREE.Color(mood.light), 0.6); goal.sun.lerp(new THREE.Color(mood.light), 0.7); goal.rim.set(mood.light); goal.fill.lerp(new THREE.Color(mood.light), 0.6); }
  }
  retarget();
  let first = true;

  // ---- quality: step down when frames stay slow, step back up when there is room ----
  const LEVELS = [{ dpr: 2, ao: true, dof: true, bloom: true }, { dpr: 1.5, ao: true, dof: true, bloom: true }, { dpr: 1.5, ao: false, dof: true, bloom: true }, { dpr: 1.25, ao: false, dof: false, bloom: true }, { dpr: 1, ao: false, dof: false, bloom: false }];
  let level = 0, slow = 0, fast = 0, frameAvg = FRAME;
  let best = FRAME, target = FRAME, patience = 15, trial: { was: number; age: number } | null = null;
  const setLevel = (n: number) => { level = n; slow = fast = 0; resize(); };
  function resize() {
    const w = window.innerWidth, h = window.innerHeight, q = LEVELS[level];
    // a 4K TV already has plenty of pixels, and the speech models need the GPU too, so cap the total as well as the ratio
    const dpr = Math.min(window.devicePixelRatio, q.dpr, Math.sqrt(2.6e6 / (w * h)));
    renderer.setPixelRatio(dpr); renderer.setSize(w, h);
    composer.setPixelRatio(dpr); composer.setSize(w, h);
    ao.enabled = q.ao; bokeh.enabled = q.dof; finish.uniforms.aspect.value = w / h; bloom.enabled = q.bloom;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  return {
    THREE, renderer, scene, camera, bokeh, bloom, ao, finish,
    setLook(l: Look) { look = l; retarget(); },
    setMood(m: Mood) { mood = m; retarget(); },
    get snowAllowed() { return !look.noSnow; },
    /** The shortest frame this screen can show, in seconds. */
    pace(s: number) { best = Math.max(FRAME, Math.min(s, 0.05)); target = Math.max(target, best); },
    get frameTime() { return frameAvg; },
    get level() { return level; },
    render(dt: number, t: number) {
      const k = first ? 1 : 1 - Math.exp(-dt * 2.2);
      first = false;
      su.top.value.lerp(goal.top, k); su.mid.value.lerp(goal.mid, k); su.low.value.lerp(goal.low, k);
      su.stars.value += (p.stars - su.stars.value) * k; su.time.value = t; su.aurora.value += ((mood.time === 'night' ? look.aurora ?? 0 : 0) - su.aurora.value) * k;
      finish.uniforms.time.value = t;
      key.color.lerp(goal.key, k); key.intensity += (p.keyI - key.intensity) * k;
      sun.color.lerp(goal.sun, k); sun.intensity += (p.sunI - sun.intensity) * k;
      rim.color.lerp(goal.rim, k); rim.intensity += (p.rimI - rim.intensity) * k;
      rim2.color.copy(rim.color); rim2.intensity = rim.intensity * 0.45;
      fill.color.lerp(goal.fill, k); fill.intensity += (p.fillI - fill.intensity) * k;
      scene.environmentIntensity += (p.env - scene.environmentIntensity) * k;
      const fog = scene.fog as THREE.Fog;
      fog.color.copy(su.low.value).lerp(su.mid.value, 0.35);
      const near = (look.fogNear ?? 12) * (1.4 - mood.fog), far = (look.fogFar ?? 90) * (1.35 - mood.fog * 1.1);
      fog.near += (near - fog.near) * k; fog.far += (far - fog.far) * k;
      composer.render(dt);
      if (document.visibilityState === 'visible' && dt < 0.2) {
        frameAvg += (dt - frameAvg) * 0.03;
        if (frameAvg < target * 0.9) target = Math.max(best, frameAvg); // it was only busy for a while
        slow = frameAvg > target * 1.4 ? slow + dt : 0;
        fast = frameAvg < target * 1.12 ? fast + dt : 0;
        if (trial && (trial.age += dt) > 3) {
          // drawing less made no difference, so the display itself is slow (a TV at 24 Hz, say)
          if (frameAvg > trial.was * 0.85 && frameAvg < 1 / 22) { target = frameAvg; setLevel(level - 1); }
          trial = null;
        } else if (!trial && slow > 2.5 && level < LEVELS.length - 1) { trial = { was: frameAvg, age: 0 }; setLevel(level + 1); patience = Math.min(240, patience * 2); }
        else if (!trial && fast > patience && level > 0) setLevel(level - 1);
      }
    },
  };
}
export type Stage = ReturnType<typeof createStage>;
