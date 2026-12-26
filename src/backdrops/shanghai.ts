import * as THREE from 'three';
import { rng } from '../fluff.ts';
import { add, bake, bow, garland, glow, halo, paint, std, type Backdrop } from './kit.ts';

/** Looking across the Huangpu from the Bund. */
export function create(): Backdrop {
  const group = new THREE.Group();
  const r = rng(2025);
  const deck = add(group, new THREE.BoxGeometry(60, 0.4, 16), std('#ffffff', 0.42, { map: paint(256, 256, (c) => { c.fillStyle = '#6f6a72'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { c.fillStyle = `hsl(280 4% ${40 + r() * 9}%)`; c.fillRect(i * 64 + 1, k * 64 + 1, 62, 62); } }, [15, 4]) }), 0, -0.21, 3.4);
  deck.castShadow = false;
  const stone = std('#cfc4b4', 0.7);
  add(group, new THREE.BoxGeometry(60, 0.16, 0.42), stone, 0, 1.1, -4.4);
  add(group, new THREE.BoxGeometry(60, 0.2, 0.5), stone, 0, 0.1, -4.4);
  for (let i = -30; i <= 30; i++) add(group, new THREE.CylinderGeometry(0.07, 0.11, 0.9, 10), stone, i * 0.8, 0.6, -4.4);

  const waterGeo = new THREE.PlaneGeometry(260, 60, 1, 1);
  const waterMat = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 } },
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 u; uniform float t; float h(float x){ return fract(sin(x*91.7)*4375.5); }
      void main(){ float y = 1.-u.y; float w = sin(u.y*420.+t*2.)*.0016*(1.+y*5.)+sin(u.y*150.-t)*.002; float x = u.x + w; float col = floor(x*150.); float a = h(col);
        vec3 c = mix(vec3(.02,.03,.08), vec3(.12,.07,.17), u.y); vec3 hue = a<.3?vec3(1.,.35,.5):a<.55?vec3(1.,.7,.3):a<.8?vec3(.35,.6,1.):vec3(.7,.35,1.);
        float band = smoothstep(.5,.0,abs(fract(x*150.)-.5))*step(.3,h(col+3.)); float rip = .55+.45*sin(u.y*600.+t*3.+a*20.);
        c += hue*band*rip*smoothstep(.0,.95,u.y)*.85; gl_FragColor = vec4(c,1.); }`,
  });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.rotation.x = -Math.PI / 2; water.position.set(0, -1.2, -36); group.add(water);

  // ordinary towers with lit windows
  const facade = (hue: string) => paint(64, 256, (c) => { c.fillStyle = '#0c1024'; c.fillRect(0, 0, 64, 256); for (let x = 0; x < 6; x++) { let y = Math.floor(r() * 4); while (y < 32) { const run = 1 + Math.floor(r() * 4); if (r() < 0.46) { c.fillStyle = r() > 0.3 ? '#ffd39a' : hue; c.globalAlpha = 0.5 + r() * 0.5; for (let k = 0; k < run && y + k < 32; k++) c.fillRect(x * 10.6 + 1.5, (y + k) * 8 + 1.5, 7.2, 5); } y += run + (r() < 0.5 ? 1 : 0); } } });
  const mats = ['#7fc8ff', '#ff8fb0', '#c79bff'].map((h) => { const m = facade(h); return new THREE.MeshStandardMaterial({ color: '#1a2138', roughness: 0.35, emissive: '#ffffff', emissiveMap: m, emissiveIntensity: 0.62, fog: false }); });
  for (let i = 0; i < 70; i++) {
    const h = 5 + r() ** 2 * 17, w = 2.2 + r() * 2.6, x = (i / 69 - 0.5) * 150 + r() * 2;
    add(group, new THREE.BoxGeometry(w, h, w), mats[i % 3], x, h / 2 - 1.2, -68 - r() * 16, false);
  }
  const pink = glow('#ff3f8e', 2.2), violet = glow('#8a5cff', 1.8), steel = std('#5a4a78', 0.35, { metalness: 0.5, emissive: '#6a2f8a', emissiveIntensity: 0.6, fog: false });

  // Oriental Pearl Tower
  const pearl = new THREE.Group();
  pearl.position.set(-15.5, -1.2, -60);
  for (let i = 0; i < 3; i++) { const a = i * 2.094; add(pearl, new THREE.CylinderGeometry(0.5, 0.5, 19, 14), steel, Math.sin(a) * 1.2, 9.5, Math.cos(a) * 1.2, false); const leg = add(pearl, new THREE.CylinderGeometry(0.32, 0.32, 8.5, 10), steel, Math.sin(a) * 3, 3, Math.cos(a) * 3, false); leg.rotation.set(-Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5); }
  add(pearl, new THREE.SphereGeometry(3.3, 40, 30), pink, 0, 7, 0, false);
  for (let i = 0; i < 5; i++) add(pearl, new THREE.SphereGeometry(0.75, 20, 16), violet, 0, 11.3 + i * 1.55, 0, false);
  add(pearl, new THREE.SphereGeometry(2.3, 40, 30), pink, 0, 20, 0, false);
  add(pearl, new THREE.CylinderGeometry(0.4, 0.6, 4, 12), steel, 0, 23.6, 0, false);
  add(pearl, new THREE.SphereGeometry(0.85, 24, 18), violet, 0, 25.8, 0, false);
  add(pearl, new THREE.CylinderGeometry(0.06, 0.24, 8, 10), pink, 0, 30, 0, false);
  for (const [y, rad] of [[7, 3.34], [20, 2.34]]) for (const k of [-0.35, 0, 0.35]) { const b = add(pearl, new THREE.TorusGeometry(rad * Math.cos(k), 0.07, 8, 60), glow('#ffe1f0', 2.6), 0, y + Math.sin(k) * rad, 0, false); b.rotation.x = Math.PI / 2; }
  group.add(pearl);

  // Shanghai Tower: a twisting, tapering glass column
  const twist = new THREE.CylinderGeometry(1, 1, 38, 24, 60);
  { const p = twist.attributes.position; for (let i = 0; i < p.count; i++) { const u = (p.getY(i) + 19) / 38, a = Math.atan2(p.getZ(i), p.getX(i)), q = a + u * 2.1, k = Math.hypot(p.getX(i), p.getZ(i)) * (2.9 - u * 1.35) * (1 + 0.1 * Math.cos(3 * a)); p.setXYZ(i, Math.cos(q) * k, p.getY(i), Math.sin(q) * k); } twist.computeVertexNormals(); }
  const st = add(group, twist, new THREE.MeshStandardMaterial({ color: '#26406a', roughness: 0.2, metalness: 0.4, emissive: '#bfe4ff', emissiveMap: facade('#aee0ff'), emissiveIntensity: 1.25, fog: false }), 17, 17.8, -66, false);

  // World Financial Center, the bottle opener
  const wf = new THREE.Shape([[-2.3, 0], [2.3, 0], [1.9, 30], [-1.9, 30]].map(([x, y]) => new THREE.Vector2(x, y)));
  wf.holes.push(new THREE.Path([[-1.15, 25.4], [1.15, 25.4], [1.4, 28.8], [-1.4, 28.8]].map(([x, y]) => new THREE.Vector2(x, y))));
  const wmap = facade('#8fc4ff'); wmap.wrapS = wmap.wrapT = THREE.RepeatWrapping; wmap.repeat.set(1 / 4.6, 1 / 30);
  const wm = new THREE.MeshStandardMaterial({ color: '#1d3a78', roughness: 0.25, emissive: '#7fb0ff', emissiveMap: wmap, emissiveIntensity: 0.9, fog: false });
  add(group, new THREE.ExtrudeGeometry(wf, { depth: 2.6, bevelEnabled: false }), wm, 9.6, -1.2, -64, false);
  add(group, new THREE.BoxGeometry(4, 0.22, 2.8), glow('#9fd0ff', 3), 9.6, 28.9, -62.7, false);

  // Jin Mao, stepped like a pagoda
  const jm = new THREE.MeshStandardMaterial({ color: '#4a3c2a', roughness: 0.4, emissive: '#ffb64a', emissiveMap: facade('#ffe0a0'), emissiveIntensity: 1.3, fog: false });
  let y = -1.2;
  for (let i = 0; i < 8; i++) { const h = 4.6 - i * 0.42, w = 4.1 - i * 0.36; add(group, new THREE.BoxGeometry(w, h, w), jm, 24.4, y + h / 2, -63, false); add(group, new THREE.BoxGeometry(w + 0.3, 0.16, w + 0.3), glow('#ffcf6a', 2.4), 24.4, y + h, -63, false); y += h; }
  add(group, new THREE.ConeGeometry(0.4, 4.5, 8), glow('#ffcf6a', 2), 24.4, y + 2.2, -63, false);

  // the big screen on a tower, and a sign across the river
  const sign = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => new THREE.MeshBasicMaterial({ map: paint(w, h, draw), color: new THREE.Color(1.5, 1.5, 1.5), fog: false });
  const cn = '"PingFang SC","Hiragino Sans GB",sans-serif';
  const tall = sign(192, 768, (c) => { const g = c.createLinearGradient(0, 0, 0, 768); g.addColorStop(0, '#6d0a22'); g.addColorStop(1, '#2a0640'); c.fillStyle = g; c.fillRect(0, 0, 192, 768); c.font = `700 140px ${cn}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffd873'; [...'圣诞快乐'].forEach((x, i) => c.fillText(x, 96, 120 + i * 176)); });
  add(group, new THREE.BoxGeometry(6.4, 25, 4), std('#1b1740', 0.4, { fog: false }), -26, 11.3, -62, false); add(group, new THREE.PlaneGeometry(5.4, 21.6), tall, -26, 12.2, -59.9, false);
  const wide = sign(1024, 128, (c) => { c.fillStyle = '#14062e'; c.fillRect(0, 0, 1024, 128); c.font = `800 88px ${cn}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ff6a8a'; c.fillText('MERRY CHRISTMAS', 512, 68); });
  add(group, new THREE.BoxGeometry(17, 2.5, 0.6), std('#14102e', 0.5, { fog: false }), 17.2, 0.55, -52, false); add(group, new THREE.PlaneGeometry(16.4, 2.05), wide, 17.2, 0.55, -51.6, false);
  // searchlights
  const beamMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; void main(){ float e = max(0.,1.-abs(u.x-.5)*2.); gl_FragColor = vec4(vec3(.6,.62,1.)*pow(e,1.6)*pow(max(0.,1.-u.y),1.5)*.42,1.); }' });
  const search = [-31, -7, 3.5, 31].map((x) => { const g = new THREE.PlaneGeometry(3.4, 46); { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setX(i, p.getX(i) * 0.14); } g.translate(0, 23, 0); const m = add(group, g, beamMat, x, 0, -88, false); return m; });
  // greenery on the railing
  const rail = Array.from({ length: 10 }, (_, i) => { const x = (i - 5) * 1.9; return garland([[x, 1.14, -4.12], [x + 0.48, 0.86, -4.06], [x + 0.95, 0.76, -4.05], [x + 1.42, 0.86, -4.06], [x + 1.9, 1.14, -4.12]], 0.09); });
  rail.forEach((g, i) => { group.add(g.group); bow(group, 0.36, (i - 5) * 1.9, 1.1, -3.98); });

  // lanterns along the promenade
  const paper = glow('#ff2f22', 1.15), cap = std('#e6b04a', 0.3, { metalness: 0.9 });
  const lanterns: THREE.Group[] = [];
  for (let i = 0; i < 9; i++) {
    const g = new THREE.Group();
    g.position.set((i - 4) * 1.7, 4.75 - Math.cos(((i - 4) / 4) * 1.4) * 0.45, -3.2);
    add(g, new THREE.SphereGeometry(0.33, 24, 18), paper, 0, -0.45, 0, false).scale.y = 0.82;
    for (const s of [-1, 1]) add(g, new THREE.CylinderGeometry(0.14, 0.14, 0.07, 18), cap, 0, -0.45 + s * 0.27, 0, false);
    add(g, new THREE.CylinderGeometry(0.018, 0.05, 0.34, 8), cap, 0, -0.93, 0, false);
    add(g, new THREE.CylinderGeometry(0.006, 0.006, 0.3, 4), std('#222'), 0, -0.05, 0, false);
    halo(g, '#ff4a2a', 1.5, 0.32, 0, -0.45, 0.1); add(g, new THREE.TorusGeometry(0.332, 0.007, 6, 40), cap, 0, -0.45, 0, false).scale.y = 0.82;
    group.add(g); lanterns.push(g);
  }
  const l = new THREE.PointLight('#ff5a3c', 18, 12, 1.7); l.position.set(0, 4.2, -2.2); group.add(l);

  // a river boat with bulbs
  const boat = new THREE.Group();
  add(boat, new THREE.BoxGeometry(7, 0.8, 1.8), std('#7a1f2c', 0.6, { fog: false }), 0, 0, 0, false); add(boat, new THREE.BoxGeometry(5, 0.9, 1.4), glow('#ffcf7a', 1.4), -0.2, 0.8, 0, false); add(boat, new THREE.BoxGeometry(5.8, 0.18, 1.9), glow('#ff4b3e', 2), -0.2, 1.36, 0, false);
  group.add(boat);
  bake(group, [water, boat, ...search, ...lanterns]);
  for (const g of lanterns) bake(g);
  return {
    group,
    look: { top: '#0b0a26', mid: '#2a1a52', low: '#8a3f7a', key: '#ffc9a0', keyI: 185, sun: '#a07bd8', sunI: 0.35, rim: '#ff5fa8', rimI: 4.4, fill: '#8a6ad0', fillI: 0.6, env: 0.36, stars: 0.25, fogNear: 60, fogFar: 260, nightOnly: true },
    update(_dt, t, flicker) {
      waterMat.uniforms.t.value = t;
      pink.emissiveIntensity = 1.9 + Math.sin(t * 1.4) * 0.6; pink.emissive.setHSL((0.92 + Math.sin(t * 0.22) * 0.07) % 1, 1, 0.6);
      violet.emissive.setHSL((0.7 + Math.sin(t * 0.3) * 0.1) % 1, 1, 0.65);
      paper.emissiveIntensity = 1.15 * (1 - flicker * Math.random() * 0.8);
      wm.emissiveIntensity = 1.0 + Math.sin(t * 0.8) * 0.15;
      rail.forEach((g) => g.update(t, flicker)); search.forEach((s, i) => { s.rotation.z = Math.sin(t * 0.25 + i * 1.9) * 0.42; });
      lanterns.forEach((g, i) => { g.rotation.z = Math.sin(t * 1.2 + i * 0.7) * 0.07; });
      boat.position.set(((t * 1.1) % 90) - 45, -0.8, -30 + Math.sin(t * 0.3));
    },
  };
}
