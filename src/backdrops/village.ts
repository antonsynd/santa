import * as THREE from 'three';
import { rng } from '../fluff.ts';
import { add, glow, ground, lights, puffs, scatter, std, type Backdrop } from './kit.ts';

function pineGeometry(snow: boolean) {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const g = new THREE.ConeGeometry(1.15 - i * 0.24, 1.25, 14, 3);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const a = Math.atan2(p.getZ(k), p.getX(k)); if (p.getY(k) < -0.3) p.setY(k, p.getY(k) - Math.abs(Math.sin(a * 5)) * 0.14); }
    if (snow) g.scale(0.9, 0.62, 0.9);
    g.translate(0, 1.1 + i * 0.72 + (snow ? 0.27 : 0), 0);
    parts.push(g.toNonIndexed());
  }
  const n = parts.reduce((s, g) => s + g.attributes.position.count, 0);
  const pos = new Float32Array(n * 3);
  let o = 0;
  for (const g of parts) { pos.set(g.attributes.position.array, o); o += g.attributes.position.array.length; }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.computeVertexNormals();
  return out;
}

export function create(): Backdrop {
  const group = new THREE.Group();
  const r = rng(12);
  group.add(ground('#c3d2ec', 0.55, { sheen: 0.6, sheenColor: new THREE.Color('#a9c8ff'), sheenRoughness: 0.5 }));

  const trees = [];
  for (let i = 0; i < 120; i++) {
    const a = (r() - 0.5) * 2.5, d = 20 + r() * 34;
    trees.push({ p: [Math.sin(a) * d, -0.2, -Math.cos(a) * d + 2] as [number, number, number], s: 0.9 + r() * 1.3, r: r() * 6 });
  }
  trees.push({ p: [-7.4, -0.1, -4] as [number, number, number], s: 1.35, r: 1 }, { p: [7.6, -0.1, -5] as [number, number, number], s: 1.5, r: 2 }, { p: [9.6, -0.1, -3] as [number, number, number], s: 1.1, r: 0 });
  group.add(scatter(pineGeometry(false), std('#1f4a3a', 0.95), trees), scatter(pineGeometry(true), std('#b9cbea', 0.9), trees));

  // cottages with warm windows
  const windows = glow('#ffb347', 2.6);
  const wall = ['#8a4b38', '#a8623f', '#6f4a52', '#94663f'];
  const smoke: { m: THREE.Sprite; k: number; x: number; y: number; z: number }[] = [];
  ([[-6.4, -10, 0.5], [-2.6, -14, 0.15], [3.1, -12.5, -0.2], [7.2, -10.5, -0.5], [11.8, -14, -0.6], [-11.6, -13, 0.6]] as const).forEach(([x, z, rot], i) => {
    const h = new THREE.Group();
    h.position.set(x, 0, z); h.rotation.y = rot;
    add(h, new THREE.BoxGeometry(2.7, 1.9, 2.4), std(wall[i % 4]), 0, 0.9, 0);
    const roof = new THREE.Shape([new THREE.Vector2(-1.75, 0), new THREE.Vector2(1.75, 0), new THREE.Vector2(0, 1.6)]);
    const rg = new THREE.ExtrudeGeometry(roof, { depth: 2.8, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 4 });
    add(h, rg, std('#c5d4ee', 0.9), 0, 1.8, -1.4);
    add(h, new THREE.BoxGeometry(0.42, 1.2, 0.42), std('#7a4a3c'), 0.85, 2.9, 0);
    add(h, new THREE.BoxGeometry(0.56, 0.14, 0.56), std('#ffffff'), 0.85, 3.55, 0);
    for (const wx of [-0.78, 0.78]) {
      add(h, new THREE.BoxGeometry(0.62, 0.68, 0.06), std('#f5ead8'), wx, 1.05, 1.2);
      for (const [a, b] of [[-0.13, -0.15], [0.13, -0.15], [-0.13, 0.15], [0.13, 0.15]]) add(h, new THREE.BoxGeometry(0.22, 0.26, 0.08), windows, wx + a, 1.05 + b, 1.21, false);
    }
    add(h, new THREE.BoxGeometry(0.58, 1.1, 0.08), std('#20503a'), 0, 0.55, 1.21);
    add(h, new THREE.TorusGeometry(0.15, 0.05, 8, 20), std('#2f8a52'), 0, 0.82, 1.28);
    group.add(h);
    if (i % 2 === 0) puffs(9, '#b9c8e6', 0.22).forEach((m, k) => { group.add(m); smoke.push({ m, k: k / 9, x: x + 0.85 * Math.cos(rot), y: 3.7, z }); });
  });

  // lamp posts, with strings of bulbs between them
  const lampGlow = glow('#ffcf7a', 4);
  for (const [x, z] of [[-4.6, -3.2], [4.6, -3.2]]) {
    add(group, new THREE.CylinderGeometry(0.05, 0.08, 3.4, 12), std('#1b2430', 0.5, { metalness: 0.6 }), x, 1.7, z);
    add(group, new THREE.SphereGeometry(0.2, 20, 16), lampGlow, x, 3.55, z, false);
    add(group, new THREE.ConeGeometry(0.3, 0.2, 16), std('#f4f8ff'), x, 3.82, z);
    const l = new THREE.PointLight('#ffb65c', 14, 9, 1.8);
    l.position.set(x, 3.4, z + 0.3);
    group.add(l);
  }
  const bulbs = lights([[-4.6, 3.6, -3.2], [-2.3, 4.15, -3.4], [0, 4.5, -3.5], [2.3, 4.15, -3.4], [4.6, 3.6, -3.2]], 30);
  group.add(bulbs.group);

  // moon and far hills
  add(group, new THREE.SphereGeometry(4.2, 40, 30), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff3d6').multiplyScalar(1.25), fog: false }), 21, 31, -88, false);
  const hills = [];
  for (let i = 0; i < 16; i++) hills.push({ p: [(i - 7.5) * 11 + r() * 4, -4, -62 - r() * 14] as [number, number, number], s: [13 + r() * 5, 13 + r() * 15, 11] as [number, number, number], r: r() * 6 });
  group.add(scatter(new THREE.ConeGeometry(1, 1.4, 7, 1), std('#a9c0e6', 1, { flatShading: true }), hills));

  return {
    group, look: {},
    update(_dt, t, flicker) {
      bulbs.update(t, flicker);
      windows.emissiveIntensity = 2.6 + Math.sin(t * 3) * 0.15 - flicker * Math.random() * 1.8;
      for (const s of smoke) { const k = (s.k + t * 0.07) % 1; s.m.position.set(s.x + Math.sin(t * 0.5 + s.k * 9) * 0.2 + k * 0.8, s.y + k * 2.8, s.z); s.m.scale.setScalar(0.5 + k * 2.2); s.m.visible = k < 0.95; }
    },
  };
}
