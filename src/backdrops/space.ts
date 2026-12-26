import * as THREE from 'three';
import { rng } from '../fluff.ts';
import { add, bake, bow, candyCane, clock, glow, ground, halo, lights, paint, scatter, sparkle, std, type Backdrop } from './kit.ts';

export function create(): Backdrop {
  const group = new THREE.Group();
  const r = rng(77);
  const moon = ground('#77698f', 0.9, { roughness: 1 }); sparkle(moon.material, 1.1); group.add(moon);
  // drifting colour behind the stars
  for (const [x, y, s, c, o] of [[-60, 30, 90, '#7a2fd0', 0.95], [10, 44, 110, '#2447c8', 0.9], [62, 26, 84, '#c0307e', 0.8], [28, 20, 56, '#ff7a4a', 0.4], [-20, 16, 60, '#1fa0b8', 0.6]] as const) halo(group, c, s, o, x, y, -130);
  // a Christmas camp: candy canes with bulbs strung between them
  for (const x of [-4.5, 4.5]) { candyCane(group, 4.1, x, 0, -3.3, x < 0 ? 0 : Math.PI); bow(group, 0.6, x, 2.7, -3.05); }
  const camp = lights([[-3.3, 3.75, -3.3], [-1.8, 4.25, -3.4], [0, 4.6, -3.5], [1.8, 4.25, -3.4], [3.3, 3.75, -3.3]], 28); group.add(camp.group);
  const dome = add(group, new THREE.SphereGeometry(1.5, 40, 24, 0, 6.2832, 0, 1.5708), std('#efe9f4', 0.5), 6.4, -0.05, -6.4); dome.scale.y = 0.95;
  for (const a of [-0.75, 0.05]) { const w = add(group, new THREE.CircleGeometry(0.27, 28), glow('#ffb95a', 2), 6.4 + Math.sin(a) * 1.5, 0.78, -6.4 + Math.cos(a) * 1.32, false); w.rotation.y = a; halo(group, '#ffab4a', 1.6, 0.35, 6.4 + Math.sin(a) * 1.6, 0.78, -6.2 + Math.cos(a) * 1.4); }
  const craters = [];
  for (let i = 0; i < 46; i++) { const a = r() * 6.28, d = 4.5 + r() * 26; craters.push({ p: [Math.sin(a) * d, 0, -Math.abs(Math.cos(a)) * d + 1] as [number, number, number], s: 0.3 + r() * 1.3 }); }
  const cg = new THREE.TorusGeometry(1, 0.22, 10, 32); cg.rotateX(-Math.PI / 2); cg.scale(1, 0.55, 1);
  group.add(scatter(cg, std('#8f80a8', 1), craters));

  // a candy-striped gas giant with rings
  const planet = new THREE.Group();
  planet.position.set(-17, 15, -52); planet.rotation.z = 0.42;
  const bands = paint(16, 512, (c) => { const cs = ['#f7ded0', '#d8475a', '#f3a58f', '#fff1e2', '#b52f4a', '#f7c9b0', '#e2697a', '#fff1e2']; let y = 0, i = 0; while (y < 512) { const h = 14 + r() * 44; c.fillStyle = cs[i++ % cs.length]; c.fillRect(0, y, 16, h); y += h; } });
  const ball = add(planet, new THREE.SphereGeometry(8, 64, 48), std('#ffffff', 0.9, { map: bands, fog: false }), 0, 0, 0, false);
  const rg = new THREE.RingGeometry(10, 16, 128, 1);
  const rt = paint(512, 4, (c) => { for (let x = 0; x < 512; x++) { c.fillStyle = `rgba(255,${200 + Math.floor(r() * 40)},${170 + Math.floor(r() * 60)},${(0.15 + r() * 0.6) * Math.sin((x / 512) * Math.PI)})`; c.fillRect(x, 0, 1, 4); } });
  { const p = rg.attributes.position, uv = rg.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (Math.hypot(p.getX(i), p.getY(i)) - 10) / 6, 0.5); }
  const rings = add(planet, rg, new THREE.MeshBasicMaterial({ map: rt, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false }), 0, 0, 0, false);
  rings.rotation.x = Math.PI / 2 - 0.35;
  group.add(planet);

  // home, small and far away
  const earth = add(group, new THREE.SphereGeometry(2.6, 48, 36), std('#ffffff', 0.55, { fog: false, map: paint(512, 256, (c) => { c.fillStyle = '#2563b8'; c.fillRect(0, 0, 512, 256); for (let i = 0; i < 26; i++) { c.fillStyle = i % 3 ? '#3f9b56' : '#c9b06a'; c.beginPath(); c.ellipse(r() * 512, 50 + r() * 156, 14 + r() * 44, 8 + r() * 24, r() * 3, 0, 7); c.fill(); } c.globalAlpha = 0.75; for (let i = 0; i < 36; i++) { c.fillStyle = '#fff'; c.beginPath(); c.ellipse(r() * 512, r() * 256, 20 + r() * 40, 3 + r() * 6, 0, 0, 7); c.fill(); } }) }), 15, 13, -42, false);

  // rocket sleigh
  const rocket = new THREE.Group();
  add(rocket, new THREE.LatheGeometry([[0, -1.1], [0.5, -1.05], [0.62, -0.4], [0.6, 0.4], [0.4, 1.1], [0, 1.65]].map(([x, y]) => new THREE.Vector2(x, y)), 40), std('#f5f0e8', 0.3));
  add(rocket, new THREE.ConeGeometry(0.42, 0.75, 32), std('#d8263a', 0.3), 0, 1.36, 0);
  add(rocket, new THREE.TorusGeometry(0.22, 0.06, 12, 28), std('#f2b84b', 0.25, { metalness: 1 }), 0, 0.35, 0.58);
  add(rocket, new THREE.CircleGeometry(0.2, 28), glow('#7fd8ff', 1.6), 0, 0.35, 0.6);
  for (let i = 0; i < 3; i++) { const f = add(rocket, new THREE.BoxGeometry(0.08, 0.85, 0.6), std('#d8263a', 0.35), Math.sin(i * 2.09) * 0.7, -0.85, Math.cos(i * 2.09) * 0.7); f.rotation.y = i * 2.09; }
  const flame = add(rocket, new THREE.ConeGeometry(0.3, 1.2, 20), glow('#ff9a3c', 4), 0, -1.65, 0, false); flame.rotation.x = Math.PI;
  group.add(rocket);

  const rocks = Array.from({ length: 34 }, (_, i) => {
    const m = add(group, i % 4 === 0 ? new THREE.TorusGeometry(0.32, 0.13, 14, 30) : new THREE.DodecahedronGeometry(0.2 + r() * 0.4, 0), std(i % 4 === 0 ? ['#ff8fb8', '#8fe0ff', '#ffd76a'][i % 3] : '#8d87a0', i % 4 ? 0.95 : 0.35, { flatShading: i % 4 !== 0 }), 0, 0, 0, false);
    return { m, a: r() * 6.28, d: 9 + r() * 15, y: 3.4 + r() * 8, s: 0.02 + r() * 0.04 };
  });
  bake(group, [planet, earth, rocket, ...rocks.map((k) => k.m)]);
  return {
    group,
    look: { top: '#04030f', mid: '#0d0a2b', low: '#2a1a55', key: '#fff0dc', keyI: 165, sun: '#fff2e0', sunI: 0.7, rim: '#8f7bff', rimI: 4.4, fill: '#6a58b8', fillI: 0.4, env: 0.2, stars: 2.4, fogNear: 30, fogFar: 160, noSnow: true },
    update(_dt, t, flicker) {
      clock.value = t; camp.update(t, flicker);
      ball.rotation.y = t * 0.05; earth.rotation.y = t * 0.08;
      const a = t * 0.28;
      rocket.position.set(Math.sin(a) * 9.5, 5 + Math.sin(t * 0.6) * 0.9, -11 + Math.cos(a) * 4.5);
      rocket.rotation.set(0, 0, -Math.sign(Math.cos(a)) * 1.25 * Math.min(1, Math.abs(Math.cos(a)) * 3));
      flame.scale.y = 0.8 + Math.random() * 0.5;
      for (const k of rocks) { const b = k.a + t * k.s; k.m.position.set(Math.sin(b) * k.d, k.y + Math.sin(t * 0.4 + k.a) * 0.3, -Math.abs(Math.cos(b)) * k.d - 3); k.m.rotation.set(t * k.s * 9, t * k.s * 7, 0); }
    },
  };
}
