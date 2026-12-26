import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { rng } from '../fluff.ts';
import { add, bake, bow, candyCane, garland, glow, halo, lights, paint, puffs, std, wreath, type Backdrop } from './kit.ts';

const planks = (base: string, dark: string, rep: [number, number]) => paint(512, 512, (c) => {
  const r = rng(4);
  for (let i = 0; i < 8; i++) {
    c.fillStyle = base; c.fillRect(0, i * 64, 512, 64);
    c.globalAlpha = r() * 0.25; c.fillStyle = dark; c.fillRect(0, i * 64, 512, 64);
    for (let k = 0; k < 26; k++) { c.globalAlpha = 0.05 + r() * 0.12; c.fillRect(0, i * 64 + r() * 64, 512, 0.6 + r() * 1.8); }
    c.globalAlpha = 0.75; c.fillRect(0, i * 64, 512, 2.5); c.fillRect(r() * 512, i * 64, 2.5, 64); c.globalAlpha = 1;
  }
}, rep);

export function create(): Backdrop {
  const group = new THREE.Group();
  const r = rng(31);
  const floor = add(group, new THREE.PlaneGeometry(26, 22), std('#ffffff', 0.55, { map: planks('#9a6238', '#3f2210', [4, 4]) }), 0, 0, 0, false);
  floor.rotation.x = -Math.PI / 2;
  const wallMat = std('#ffffff', 0.85, { map: planks('#7b4527', '#2c160a', [3, 1.6]) });
  add(group, new THREE.BoxGeometry(26, 11, 0.3), wallMat, 0, 5.5, -5.6);
  for (const s of [-1, 1]) add(group, new THREE.BoxGeometry(0.3, 11, 22), wallMat, s * 10, 5.5, 3);
  const beam = std('#4a2814', 0.8);
  for (const x of [-8.5, -4.6, 4.6, 8.5]) add(group, new RoundedBoxGeometry(0.42, 11, 0.42, 3, 0.06), beam, x, 5.5, -5.3);
  add(group, new RoundedBoxGeometry(20, 0.45, 0.5, 3, 0.06), beam, 0, 6.3, -5.2);

  // round window with a snowy night outside
  const view = paint(256, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#0d1c4a'); g.addColorStop(0.7, '#3d64ad'); g.addColorStop(1, '#8fb0e6'); c.fillStyle = g; c.fillRect(0, 0, 256, 256);
    c.fillStyle = '#fff3cf'; c.beginPath(); c.arc(82, 74, 21, 0, 7); c.fill();
    c.fillStyle = '#fff'; for (let i = 0; i < 90; i++) { c.globalAlpha = 0.3 + r() * 0.7; c.beginPath(); c.arc(r() * 256, r() * 256, 0.6 + r() * 1.7, 0, 7); c.fill(); } c.globalAlpha = 1;
    for (let i = 0; i < 9; i++) { const x = i * 32 + r() * 14, h = 50 + r() * 50; c.fillStyle = '#1f4560'; c.beginPath(); c.moveTo(x, 214 - h); c.lineTo(x + 22, 220); c.lineTo(x - 22, 220); c.fill(); }
    c.fillStyle = '#dce8fb'; c.beginPath(); c.ellipse(110, 250, 190, 44, 0, 0, 7); c.fill();
  });
  add(group, new THREE.CircleGeometry(1.35, 48), new THREE.MeshBasicMaterial({ map: view, toneMapped: false }), 0, 4.2, -5.42, false);
  const ring = wreath(group, 1.62, 0, 4.2, -5.2);
  add(group, new THREE.TorusGeometry(1.4, 0.15, 14, 56), beam, 0, 4.2, -5.38);
  add(group, new THREE.BoxGeometry(0.09, 2.7, 0.08), beam, 0, 4.2, -5.36); add(group, new THREE.BoxGeometry(2.7, 0.09, 0.08), beam, 0, 4.2, -5.36);

  // fireplace
  const stone = std('#6d635e', 0.95), fire: THREE.Mesh[] = [];
  const fp = new THREE.Group();
  fp.position.set(5.75, 0, -4.7);
  group.add(fp);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) add(fp, new RoundedBoxGeometry(0.62 + r() * 0.14, 0.44, 0.9, 3, 0.09), stone, s * 1.15, 0.24 + i * 0.45, 0);
  add(fp, new RoundedBoxGeometry(3.4, 0.32, 1.15, 3, 0.07), beam, 0, 2.55, 0.05);
  add(fp, new THREE.BoxGeometry(2.2, 8, 0.7), stone, 0, 6.6, -0.2);
  add(fp, new THREE.BoxGeometry(2, 2.3, 0.1), std('#120a08'), 0, 1.15, -0.35);
  for (let i = 0; i < 3; i++) { const l = add(fp, new THREE.CylinderGeometry(0.12, 0.12, 1.2, 10), beam, 0, 0.16 + (i === 2 ? 0.2 : 0), i * 0.16 - 0.1); l.rotation.z = Math.PI / 2; }
  for (let i = 0; i < 9; i++) { const f = add(fp, new THREE.ConeGeometry(0.17, 0.85, 10), glow(['#ff4a10', '#ff8a1e', '#ffc04a'][i % 3], 2.3), (i - 4) * 0.14, 0.65, (i % 3) * 0.1, false); fire.push(f); }
  const fireLight = new THREE.PointLight('#ff7a2a', 16, 12, 1.5);
  fireLight.position.set(5.6, 1.1, -3.1);
  group.add(fireLight);
  // stockings
  ['#c8202f', '#1f7a4a', '#e8b13a'].forEach((c, i) => {
    add(fp, new THREE.CapsuleGeometry(0.13, 0.42, 6, 14), std(c, 0.95), (i - 1) * 0.72, 2.05, 0.66);
    add(fp, new THREE.CapsuleGeometry(0.12, 0.16, 6, 14), std(c, 0.95), (i - 1) * 0.72 + 0.11, 1.8, 0.68).rotation.z = 1.2;
    add(fp, new THREE.CylinderGeometry(0.17, 0.17, 0.13, 18), std('#fff', 1), (i - 1) * 0.72, 2.34, 0.66);
  });

  // mantel: garland, candles, a little tree
  const mantel = garland([[-1.75, 2.62, 0.62], [-0.9, 2.45, 0.7], [0, 2.66, 0.66], [0.9, 2.45, 0.7], [1.75, 2.62, 0.62]], 0.12); fp.add(mantel.group);
  for (const x of [-1.72, 0, 1.72]) bow(fp, 0.42, x, 2.62, 0.78);
  const candle = glow('#ffd27a', 3);
  for (const [x, h] of [[-1.3, 0.5], [-1.02, 0.34], [1.05, 0.38], [1.35, 0.54]]) { add(fp, new THREE.CylinderGeometry(0.075, 0.08, h, 16), std('#f6ead2', 0.6), x, 2.7 + h / 2, 0.15); add(fp, new THREE.SphereGeometry(0.045, 10, 10), candle, x, 2.79 + h, 0.15, false).scale.y = 1.8; halo(fp, '#ffb45a', 0.8, 0.35, x, 2.8 + h, 0.2); }
  for (let i = 0; i < 4; i++) add(fp, new THREE.ConeGeometry(0.3 - i * 0.06, 0.34, 18), std('#1f6a45', 0.9), 0, 2.95 + i * 0.2, 0.12);
  halo(fp, '#ff7a2a', 4.6, 0.5, 0, 0.9, 0.7);
  const embers = Array.from({ length: 26 }, () => halo(group, '#ffa04a', 0.07, 0.9));

  // garland along the beam, a dressed tree, and a toy train that never gets tired
  const swag = garland([[-8.4, 5.7, -4.75], [-6.5, 5.15, -4.75], [-4.6, 5.65, -4.75], [-3.2, 5.55, -4.75]], 0.15); group.add(swag.group);
  const mini = garland(Array.from({ length: 90 }, (_, i) => { const u = i / 90, a = u * 44; return [Math.sin(a) * (1 - u) * 0.85, u * 2.5, Math.cos(a) * (1 - u) * 0.85] as [number, number, number]; }), 0.15, ['#ffd27a', '#ff5a4a', '#8fd4ff']);
  mini.group.position.set(-3.9, 0.35, -4.2); group.add(mini.group); add(group, new THREE.CylinderGeometry(0.12, 0.14, 0.5, 12), beam, -3.9, 0.25, -4.2); add(group, new THREE.ConeGeometry(0.7, 2.4, 20), std('#143f2a', 1), -3.9, 1.5, -4.2); add(group, new THREE.OctahedronGeometry(0.16), glow('#ffd35c', 2.4), -3.9, 3.02, -4.2, false);
  const track = std('#5b3a22', 0.8), rail = std('#c9a25a', 0.3, { metalness: 0.8 });
  for (let i = 0; i < 64; i++) { const a = (i / 64) * 6.2832, s = add(group, new THREE.BoxGeometry(0.07, 0.03, 0.36), track, Math.sin(a) * 2.95, 0.02, -3.55 + Math.cos(a) * 0.95); s.rotation.y = Math.atan2(Math.sin(a) * 0.95, Math.cos(a) * 2.95); }
  for (const k of [-0.1, 0.1]) { const pts = Array.from({ length: 60 }, (_, i) => new THREE.Vector3(Math.sin(i / 60 * 6.2832) * (2.95 + k), 0.05, -3.55 + Math.cos(i / 60 * 6.2832) * (0.95 + k))); add(group, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 160, 0.013, 6, true), rail); }
  const cars = ['#c8202f', '#1f7a4a', '#f0b63c', '#3c86d8'].map((c, i) => {
    const o = new THREE.Group(), m = std(c, 0.35), dark = std('#1c1c22', 0.5); group.add(o);
    for (const x of [-0.17, 0.17]) for (const z of [-0.12, 0.12]) add(o, new THREE.CylinderGeometry(0.07, 0.07, 0.04, 16), dark, x, 0.02, z).rotation.x = Math.PI / 2;
    if (i === 0) { const b = add(o, new THREE.CylinderGeometry(0.13, 0.13, 0.42, 20), m, 0.06, 0.2, 0); b.rotation.z = Math.PI / 2; add(o, new RoundedBoxGeometry(0.2, 0.36, 0.28, 2, 0.02), m, -0.17, 0.28, 0); add(o, new RoundedBoxGeometry(0.26, 0.04, 0.34, 2, 0.015), rail, -0.17, 0.48, 0); add(o, new THREE.CylinderGeometry(0.055, 0.035, 0.18, 14), rail, 0.17, 0.4, 0); }
    else { add(o, new RoundedBoxGeometry(0.46, 0.2, 0.28, 2, 0.02), m, 0, 0.18, 0); for (let k = 0; k < 3; k++) add(o, new RoundedBoxGeometry(0.13, 0.13, 0.13, 2, 0.015), std(['#f4efe4', '#c8202f', '#3c86d8', '#f0b63c'][(i + k) % 4], 0.4), (k - 1) * 0.14, 0.33, 0); }
    return o;
  });
  const steam = puffs(6, '#ffffff', 0.4); group.add(...steam);
  candyCane(group, 1.5, 3.35, 0, -4.9, 0.2);

  // shelves full of toys
  const colors = ['#d8343f', '#2d9d62', '#f0b63c', '#3c86d8', '#f4efe4', '#b45fd0'];
  for (const y of [1.3, 2.5, 3.7]) {
    add(group, new RoundedBoxGeometry(3.6, 0.12, 0.8, 2, 0.03), beam, -6.6, y, -4.95);
    for (let i = 0; i < 6; i++) {
      const c = std(colors[Math.floor(r() * 6)], 0.4), x = -8.1 + i * 0.6, k = Math.floor(r() * 4), z = -4.85;
      if (k === 0) add(group, new RoundedBoxGeometry(0.42, 0.42, 0.42, 3, 0.05), c, x, y + 0.28, z).rotation.y = r();
      if (k === 1) add(group, new THREE.SphereGeometry(0.22, 24, 18), c, x, y + 0.29, z);
      if (k === 2) { add(group, new THREE.CapsuleGeometry(0.15, 0.2, 6, 16), c, x, y + 0.31, z); add(group, new THREE.SphereGeometry(0.13, 18, 14), std('#c98f5a', 0.9), x, y + 0.64, z); }
      if (k === 3) { add(group, new RoundedBoxGeometry(0.44, 0.2, 0.26, 3, 0.05), c, x, y + 0.24, z); for (const s of [-1, 1]) add(group, new THREE.CylinderGeometry(0.09, 0.09, 0.32, 16), std('#222'), x + s * 0.13, y + 0.14, z).rotation.x = Math.PI / 2; }
    }
  }
  // workbench
  add(group, new RoundedBoxGeometry(3.4, 0.18, 1.2, 3, 0.04), std('#b27a48', 0.6), -6.2, 0.98, -2.7);
  for (const s of [-1, 1]) add(group, new RoundedBoxGeometry(0.2, 0.95, 1, 2, 0.04), beam, -6.2 + s * 1.45, 0.47, -2.7);
  add(group, new RoundedBoxGeometry(0.6, 0.36, 0.45, 3, 0.05), std('#d8343f', 0.4), -6.7, 1.25, -2.6);
  add(group, new THREE.BoxGeometry(0.09, 0.4, 0.47), std('#f0b63c', 0.4), -6.7, 1.25, -2.6);
  add(group, new THREE.CylinderGeometry(0.035, 0.035, 0.6, 10), std('#d9a66b'), -5.5, 1.11, -2.4).rotation.z = 1.5;

  const rug = add(group, new THREE.CylinderGeometry(3.1, 3.1, 0.035, 72), std('#8e1f2c', 1), 0, 0.018, 0.2, false);
  rug.scale.z = 0.72;
  const rug2 = add(group, new THREE.TorusGeometry(2.7, 0.045, 8, 72), std('#eac27a', 1), 0, 0.035, 0.2, false);
  rug2.rotation.x = -Math.PI / 2; rug2.scale.y = 0.72;

  const a = lights([[-8.5, 5.9, -4.9], [-4.6, 5.3, -4.8], [0, 6.0, -4.8], [4.6, 5.3, -4.8], [8.5, 5.9, -4.9]], 40, ['#ffd28a', '#ffb45c'], 0.06);
  group.add(a.group);
  const hang = glow('#ffcf8a', 4);
  for (const x of [-3.2, 3.2]) { add(group, new THREE.CylinderGeometry(0.012, 0.012, 5, 6), std('#111'), x, 7.4, -1.6); add(group, new THREE.SphereGeometry(0.15, 20, 16), hang, x, 4.85, -1.6, false); const l = new THREE.PointLight('#ffb870', 12, 9, 1.7); l.position.set(x, 4.4, -2.6); group.add(l); }

  bake(group, [...fire, ...cars]);
  return {
    group,
    look: { top: '#2a150c', mid: '#3a1d10', low: '#4a2614', key: '#ffcf9a', keyI: 125, sun: '#ffb57a', sunI: 0.25, rim: '#ff9e57', rimI: 2.1, fill: '#c98a5a', fillI: 0.42, env: 0.24, stars: 0, fogNear: 20, fogFar: 120, noSnow: true },
    update(_dt, t, flicker) {
      a.update(t, flicker);
      hang.emissiveIntensity = 4 * (1 - flicker * Math.random() * 0.8);
      fire.forEach((f, i) => { const s = 0.75 + 0.35 * Math.sin(t * (7 + i) + i * 2) + 0.12 * Math.sin(t * 19 + i); f.scale.set(1, s, 1); f.position.y = 0.3 + s * 0.42; f.rotation.z = Math.sin(t * 5 + i) * 0.13; });
      fireLight.intensity = 14 + Math.sin(t * 11) * 2.4 + Math.sin(t * 23) * 1.6;
      mantel.update(t, flicker); swag.update(t, flicker); ring.update(t, flicker); mini.update(t);
      candle.emissiveIntensity = 3 + Math.sin(t * 13) * 0.5;
      embers.forEach((e, i) => { const k = (t * (0.16 + (i % 5) * 0.03) + i / 26) % 1; e.position.set(5.75 + Math.sin(i * 5 + t * 1.3) * (0.4 + k * 0.7), 0.6 + k * 3.6, -3.9 + k * 0.9); e.material.opacity = Math.sin(k * 3.14) * 0.9; });
      cars.forEach((c, i) => { const a = t * 0.42 - i * 0.235; c.position.set(Math.sin(a) * 2.95, 0.09, -3.55 + Math.cos(a) * 0.95); c.rotation.y = Math.atan2(Math.sin(a) * 0.95, Math.cos(a) * 2.95); });
      steam.forEach((s, i) => { const k = (t * 0.5 + i / 6) % 1, a = t * 0.42 - k * 0.3; s.position.set(Math.sin(a) * 2.95, 0.62 + k * 0.8, -3.55 + Math.cos(a) * 0.95); s.scale.setScalar(0.1 + k * 0.55); s.material.opacity = (1 - k) * 0.5; });
    },
  };
}
