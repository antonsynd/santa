import * as THREE from 'three';
import { rng } from '../fluff.ts';
import { add, bake, bow, ground, halo, lights, paint, std, wrapLights, type Backdrop } from './kit.ts';

export function create(): Backdrop {
  const group = new THREE.Group();
  const r = rng(8);
  const sand = ground('#f0d29a', 0.12, { roughness: 1 }, 60);
  sand.position.z = 21; group.add(sand);

  // two lines of foam that slide up the sand and thin out
  const wash = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { t: { value: 0 } },
    vertexShader: 'varying vec2 u; varying float x; void main(){ u = uv; x = position.x; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 u; varying float x; uniform float t; float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float line(float o, float w){ float e = .5 + o + .11*sin(x*.55+o*9.) + .07*sin(x*1.3+t*.2) + .2*sin(t*.55+o*7.); float d = u.y - e; return smoothstep(-.012,.02,d)*smoothstep(w,.0,d)*(.45+.55*smoothstep(.35,.7,n(vec2(x*5.,u.y*22.)))); }
      void main(){ float a = line(-.2,.22)*.95 + line(.12,.16)*.6; gl_FragColor = vec4(vec3(1.,.97,.92), clamp(a,0.,.95)); }`,
  });
  const seaGeo = new THREE.PlaneGeometry(240, 150, 150, 110);
  seaGeo.rotateX(-Math.PI / 2);
  const sea = new THREE.Mesh(seaGeo, new THREE.MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.16, metalness: 0.05, clearcoat: 0.6, clearcoatRoughness: 0.12 }));
  sea.position.set(0, -0.12, -82); group.add(sea);
  { const a = new THREE.Color('#5fe0d0'), b = new THREE.Color('#1b9cb4'), c = new THREE.Color('#0f5f8e'), q = new THREE.Color(), p = seaGeo.attributes.position, cs = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const d = 75 - p.getZ(i); q.copy(a).lerp(b, Math.min(1, d / 9)).lerp(c, THREE.MathUtils.smoothstep(d, 9, 60)); cs.set([q.r, q.g, q.b], i * 3); } seaGeo.setAttribute('color', new THREE.BufferAttribute(cs, 3)); }
  const foam = add(group, new THREE.PlaneGeometry(120, 2.6), wash, 0, 0.05, -7.2, false);
  foam.rotation.x = -Math.PI / 2;
  const base = Float32Array.from(seaGeo.attributes.position.array);

  const palms: THREE.Group[] = [], wrapped: ((t: number) => void)[] = [];
  const palm = (x: number, z: number, h: number, lean: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const c = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -0.2, 0), new THREE.Vector3(lean * 0.25, h * 0.4, 0), new THREE.Vector3(lean, h, 0)]);
    add(g, new THREE.TubeGeometry(c, 24, 0.17, 10), std('#8a6240', 0.95));
    for (let i = 1; i < 14; i++) { const p = c.getPointAt(i / 14); const o = add(g, new THREE.TorusGeometry(0.175, 0.025, 6, 16), std('#6f4c30', 1), p.x, p.y, 0); o.rotation.x = Math.PI / 2; }
    const crown = new THREE.Group();
    crown.position.set(lean, h, 0);
    for (let i = 0; i < 11; i++) {
      const lg = new THREE.PlaneGeometry(0.62, 2.7, 6, 14);
      lg.translate(0, 1.35, 0);
      const p = lg.attributes.position;
      for (let k = 0; k < p.count; k++) { const y = p.getY(k), u = y / 2.7, wx = p.getX(k) * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.1)); const cut = 1 - 0.3 * Math.abs(Math.sin(u * 40)); p.setXYZ(k, wx * cut, y * (1 - u * 0.2), 0.35 * Math.sin(u * 1.4) - u * u * 2.0 - Math.abs(wx) * 0.5); }
      lg.computeVertexNormals();
      const leaf = add(crown, lg, std(i % 2 ? '#2f8f4a' : '#3fa857', 0.65, { side: THREE.DoubleSide }));
      leaf.rotation.order = 'YXZ'; leaf.rotation.set(1.05 + r() * 0.25, (i / 11) * 6.28 + r() * 0.2, 0);
      leaf.rotation.x = 1.0 + r() * 0.35;
    }
    for (let i = 0; i < 3; i++) add(crown, new THREE.SphereGeometry(0.17, 18, 14), std('#6b4526', 0.8), Math.sin(i * 2.1) * 0.22, -0.16, Math.cos(i * 2.1) * 0.22);
    if (z > -5) wrapped.push(wrapLights(g, (u) => c.getPointAt(0.04 + u * 0.88), 0.2, 11, 90));
    g.add(crown); palms.push(crown); group.add(g);
  };
  palm(-6.2, -3.4, 5.4, 1.5); palm(6.6, -2.6, 4.8, -1.3); palm(-9.8, -6, 6.2, 0.9); palm(10.4, -5.4, 5.8, -0.5);

  // parasol, surfboard, sandcastle
  const par = new THREE.Group();
  par.position.set(4.7, 0, -3.1); par.rotation.z = -0.16;
  add(par, new THREE.CylinderGeometry(0.045, 0.045, 3.2, 12), std('#fff', 0.5), 0, 1.5, 0);
  for (let i = 0; i < 10; i++) add(par, new THREE.SphereGeometry(1.6, 6, 12, (i / 10) * 6.2832, 0.6284, 0, 1.0), std(i % 2 ? '#fff6e8' : '#e0323f', 0.8, { side: THREE.DoubleSide }), 0, 1.6, 0);
  group.add(par);
  const board = add(group, new THREE.SphereGeometry(1, 32, 24), std('#ffd44a', 0.25), -5.0, 1.35, -3.3);
  board.scale.set(0.36, 1.5, 0.06); board.rotation.set(-0.15, 0.3, 0.1);
  const stripe = add(group, new THREE.SphereGeometry(1, 32, 24), std('#e0323f', 0.25), -5.0, 1.35, -3.28);
  stripe.scale.set(0.09, 1.47, 0.07); stripe.rotation.copy(board.rotation);
  const cs = std('#e4bf7f', 1);
  for (const [x, z, h] of [[3.0, -1.3, 0.5], [3.55, -1.3, 0.5], [3.28, -1.6, 0.8]]) { add(group, new THREE.CylinderGeometry(0.19, 0.23, h, 16), cs, x, h / 2, z); add(group, new THREE.ConeGeometry(0.22, 0.28, 16), cs, x, h + 0.13, z); }

  const s = lights([[-4.9, 5.2, -3.4], [-2.4, 4.4, -3.5], [0, 4.2, -3.5], [2.6, 4.3, -3.2], [5.5, 4.7, -2.7]], 30);
  group.add(s.group);
  add(group, new THREE.SphereGeometry(7, 40, 30), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd488').multiplyScalar(1.35), fog: false }), -26, 13, -125, false);
  halo(group, '#ffb060', 74, 0.5, -26, 13, -126); halo(group, '#ffd9a0', 34, 0.35, -26, 13, -124);
  // the sun's path on the water
  const glints = Array.from({ length: 80 }, () => { const d = r() ** 1.6, z = -12 - d * 80; const g = halo(group, '#ffd9a0', 1, 0.6, -26 * (-z / 125) * 1.0 + (r() - 0.5) * (1.6 + d * 9), 0.06, z); g.scale.set(0.5 + d * 3.2, 0.06 + d * 0.3, 1); return g; });
  // soft evening clouds
  const cloud = paint(256, 96, (c) => { for (let i = 0; i < 26; i++) { const x = 40 + r() * 176, y = 44 + r() * 22, q = 12 + r() * 24, g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, '#ffffff66'); g.addColorStop(1, '#ffffff00'); c.fillStyle = g; c.fillRect(0, 0, 256, 96); } });
  for (const [x, y, w] of [[-52, 25, 34], [6, 30, 44], [48, 21, 38], [26, 12, 26], [-8, 17, 22]]) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloud, color: '#ffe3d2', transparent: true, opacity: 0.6, depthWrite: false, fog: false })); s.position.set(x, y, -132); s.scale.set(w, w * 0.32, 1); group.add(s); }
  // a sandman, because there is no snow
  const man = new THREE.Group(), ms = std('#e9c88c', 1), ink = std('#1a1a20', 0.3); man.position.set(-3.35, 0, -2.9); man.rotation.y = 0.35; group.add(man);
  add(man, new THREE.SphereGeometry(0.5, 30, 22), ms, 0, 0.42, 0); add(man, new THREE.SphereGeometry(0.36, 30, 22), ms, 0, 1.05, 0); add(man, new THREE.SphereGeometry(0.27, 28, 20), ms, 0, 1.55, 0);
  for (const s of [-1, 1]) { const e = add(man, new THREE.CylinderGeometry(0.095, 0.095, 0.03, 20), ink, s * 0.11, 1.6, 0.25); e.rotation.x = Math.PI / 2; } add(man, new THREE.BoxGeometry(0.1, 0.025, 0.02), ink, 0, 1.62, 0.26); add(man, new THREE.ConeGeometry(0.04, 0.24, 12), std('#ff8a2a'), 0, 1.52, 0.36).rotation.x = Math.PI / 2;
  add(man, new THREE.ConeGeometry(0.24, 0.48, 24), std('#c4182a', 0.9), 0, 1.97, 0).rotation.z = -0.12; add(man, new THREE.TorusGeometry(0.23, 0.06, 10, 26), std('#ffffff', 1), 0, 1.77, 0).rotation.x = Math.PI / 2; add(man, new THREE.SphereGeometry(0.075, 14, 10), std('#ffffff', 1), 0.03, 2.22, 0); bow(man, 0.42, 0, 1.3, 0.32);
  for (const [x, z, w] of [[-34, -96, 16], [38, -104, 22]]) { const o = add(group, new THREE.SphereGeometry(1, 24, 16), std('#3c8a63', 1), x, -1.5, z, false); o.scale.set(w, 6, 6); }

  bake(group, [sea, foam, ...palms]);
  for (const c of palms) bake(c);
  return {
    group, look: { fogNear: 40, fogFar: 200 },
    update(_dt, t, flicker) {
      s.update(t, flicker);
      const p = seaGeo.attributes.position, n = seaGeo.attributes.normal;
      for (let i = 0; i < p.count; i++) {
        const x = base[i * 3], z = base[i * 3 + 2], a = x * 0.35 + t * 1.1, b = z * 0.5 + t * 1.5, c = (x + z) * 0.9 + t * 2;
        p.array[i * 3 + 1] = Math.sin(a) * 0.1 + Math.sin(b) * 0.13 + Math.sin(c) * 0.04;
        // the slope of those same waves, which is much cheaper than working it out from the triangles
        const both = Math.cos(c) * 0.036, dx = Math.cos(a) * 0.035 + both, dz = Math.cos(b) * 0.065 + both, len = Math.sqrt(dx * dx + dz * dz + 1);
        n.array[i * 3] = -dx / len; n.array[i * 3 + 1] = 1 / len; n.array[i * 3 + 2] = -dz / len;
      }
      p.needsUpdate = n.needsUpdate = true;
      wash.uniforms.t.value = t; glints.forEach((g, i) => { g.material.opacity = Math.max(0, Math.sin(t * (1.2 + (i % 7) * 0.3) + i * 2.3)) ** 3 * 0.8; }); wrapped.forEach((w) => w(t));
     
      palms.forEach((c, i) => { c.rotation.z = Math.sin(t * 0.9 + i) * 0.045; c.rotation.x = Math.sin(t * 0.7 + i * 2) * 0.03; });
    },
  };
}
