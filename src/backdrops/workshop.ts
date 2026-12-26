import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { rng } from '../fluff.ts';
import { add, glow, lights, paint, std, type Backdrop } from './kit.ts';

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

  // round window with a night outside
  add(group, new THREE.CircleGeometry(1.35, 48), glow('#27518f', 1.1), 0, 4.2, -5.42, false);
  add(group, new THREE.TorusGeometry(1.4, 0.15, 14, 56), beam, 0, 4.2, -5.38);
  add(group, new THREE.BoxGeometry(0.09, 2.7, 0.08), beam, 0, 4.2, -5.36); add(group, new THREE.BoxGeometry(2.7, 0.09, 0.08), beam, 0, 4.2, -5.36);

  // fireplace
  const stone = std('#8b8078', 0.95), fire: THREE.Mesh[] = [];
  const fp = new THREE.Group();
  fp.position.set(6.4, 0, -4.7);
  group.add(fp);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) add(fp, new RoundedBoxGeometry(0.62 + r() * 0.14, 0.44, 0.9, 3, 0.09), stone, s * 1.15, 0.24 + i * 0.45, 0);
  add(fp, new RoundedBoxGeometry(3.4, 0.32, 1.15, 3, 0.07), beam, 0, 2.55, 0.05);
  add(fp, new THREE.BoxGeometry(2.2, 8, 0.7), stone, 0, 6.6, -0.2);
  add(fp, new THREE.BoxGeometry(2, 2.3, 0.1), std('#120a08'), 0, 1.15, -0.35);
  for (let i = 0; i < 3; i++) { const l = add(fp, new THREE.CylinderGeometry(0.12, 0.12, 1.2, 10), beam, 0, 0.16 + (i === 2 ? 0.2 : 0), i * 0.16 - 0.1); l.rotation.z = Math.PI / 2; }
  for (let i = 0; i < 9; i++) { const f = add(fp, new THREE.ConeGeometry(0.17, 0.85, 10), glow(['#ff6a1a', '#ffb02e', '#ffe08a'][i % 3], 3.2), (i - 4) * 0.14, 0.65, (i % 3) * 0.1, false); fire.push(f); }
  const fireLight = new THREE.PointLight('#ff7a2a', 40, 14, 1.8);
  fireLight.position.set(6.2, 1.4, -3.4);
  group.add(fireLight);
  // stockings
  ['#c8202f', '#1f7a4a', '#e8b13a'].forEach((c, i) => {
    add(fp, new THREE.CapsuleGeometry(0.13, 0.42, 6, 14), std(c, 0.95), (i - 1) * 0.72, 2.05, 0.66);
    add(fp, new THREE.CapsuleGeometry(0.12, 0.16, 6, 14), std(c, 0.95), (i - 1) * 0.72 + 0.11, 1.8, 0.68).rotation.z = 1.2;
    add(fp, new THREE.CylinderGeometry(0.17, 0.17, 0.13, 18), std('#fff', 1), (i - 1) * 0.72, 2.34, 0.66);
  });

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
  for (const x of [-3.2, 3.2]) { add(group, new THREE.CylinderGeometry(0.012, 0.012, 5, 6), std('#111'), x, 7.4, -1.6); add(group, new THREE.SphereGeometry(0.15, 20, 16), hang, x, 4.85, -1.6, false); const l = new THREE.PointLight('#ffb870', 16, 9, 1.8); l.position.set(x, 4.6, -1.4); group.add(l); }

  return {
    group,
    look: { top: '#2a150c', mid: '#3a1d10', low: '#4a2614', key: '#ffcf9a', keyI: 200, sun: '#ffb57a', sunI: 0.25, rim: '#ff9e57', rimI: 2.6, fill: '#c98a5a', fillI: 0.7, env: 0.4, stars: 0, fogNear: 20, fogFar: 120, noSnow: true },
    update(_dt, t, flicker) {
      a.update(t, flicker);
      hang.emissiveIntensity = 4 * (1 - flicker * Math.random() * 0.8);
      fire.forEach((f, i) => { const s = 0.75 + 0.35 * Math.sin(t * (7 + i) + i * 2) + 0.12 * Math.sin(t * 19 + i); f.scale.set(1, s, 1); f.position.y = 0.3 + s * 0.42; f.rotation.z = Math.sin(t * 5 + i) * 0.13; });
      fireLight.intensity = 34 + Math.sin(t * 11) * 6 + Math.sin(t * 23) * 4;
    },
  };
}
