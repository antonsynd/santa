import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { rng } from '../fluff.ts';
import { add, bake, bow, candyCane, clock, fuse, garland, glow, ground, halo, lights, paint, pine, puffs, scatter, sparkle, std, wreath, type Backdrop, type Part } from './kit.ts';

type P3 = [number, number, number];
const HALF = Math.PI / 2;
const box = (w: number, h: number, d: number, r = 0.04) => new RoundedBoxGeometry(w, h, d, 2, r);
const ball = (r: number) => new THREE.SphereGeometry(r, 22, 16);
const rod = (top: number, h: number, bottom = top) => new THREE.CylinderGeometry(top, bottom, h, 24);

/** Santa's home at the North Pole. The gate stands right of the middle, where Santa never hides it. */
export function create(): Backdrop {
  const group = new THREE.Group(), r = rng(24), ticks: ((t: number, f: number) => void)[] = [], moving: THREE.Object3D[] = [];
  const land = ground('#c3d2ec', 0.4); (land.material as THREE.Material).dispose();
  const snow = sparkle(new THREE.MeshPhysicalMaterial({ color: '#c8d6f0', roughness: 0.85, sheen: 0.7, sheenColor: new THREE.Color('#a9c8ff'), sheenRoughness: 0.5 })); land.material = snow; group.add(land);
  const cap = std('#dbe6fa', 0.9), gold = std('#e2a93c', 0.28, { metalness: 0.85 }), wood = std('#5b3018', 0.8), trim = std('#f3f6ff', 0.6);
  const bricks = (rx: number, ry: number) => paint(256, 256, (c) => { const q = rng(9); c.fillStyle = '#8fa6d0'; c.fillRect(0, 0, 256, 256); for (let y = 0; y < 8; y++) for (let x = -1; x < 5; x++) { c.fillStyle = ['#b9caea', '#aebfe3', '#c6d5f1', '#b2c6ea'][Math.floor(q() * 4)]; c.beginPath(); c.roundRect(x * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 28, 6); c.fill(); } }, [rx, ry]);
  const stone = (rx: number, ry: number) => std('#ffffff', 0.7, { map: bricks(rx, ry) });
  const lit = glow('#ffb54f', 2.1), roofs = [std('#a81c2e', 0.55), std('#1d6a55', 0.55)];
  ticks.push((t, f) => { lit.emissiveIntensity = 2.1 + Math.sin(t * 2.7) * 0.14 - f * Math.random() * 1.6; });

  // ---- the castle ----
  const flags: THREE.Mesh[] = [], castle = new THREE.Group(); castle.position.set(3, -0.1, -23); castle.scale.setScalar(0.72); group.add(castle);
  const window = (on: THREE.Object3D, x: number, y: number, z: number, s = 1, turn = 0) => {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = turn; g.scale.setScalar(s); on.add(g);
    add(g, box(0.62, 0.95, 0.12), trim, 0, 0, 0); add(g, new THREE.CylinderGeometry(0.31, 0.31, 0.12, 24), trim, 0, 0.47, 0).rotation.x = HALF;
    add(g, new THREE.BoxGeometry(0.44, 0.86, 0.1), lit, 0, 0, 0.04, false); add(g, new THREE.CylinderGeometry(0.22, 0.22, 0.1, 20), lit, 0, 0.45, 0.04, false).rotation.x = HALF;
    add(g, new THREE.BoxGeometry(0.045, 1.2, 0.04), trim, 0, 0.1, 0.1); add(g, new THREE.BoxGeometry(0.46, 0.045, 0.04), trim, 0, 0.08, 0.1); add(g, box(0.74, 0.12, 0.26, 0.05), cap, 0, -0.5, 0.06);
  };
  const tower = (x: number, z: number, R: number, h: number, roof: number, i: number, on: THREE.Object3D = castle) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); on.add(g);
    add(g, rod(R, h, R * 1.08), stone(Math.max(2, Math.round(R * 4)), Math.max(1, Math.round(h / 2))), 0, h / 2, 0);
    add(g, rod(R * 1.22, 0.42, R), trim, 0, h + 0.1, 0);
    const n = Math.round(R * 9); for (let k = 0; k < n; k++) { const a = (k / n) * 6.2832; const b = add(g, box(0.26, 0.4, 0.2, 0.04), trim, Math.sin(a) * R * 1.13, h + 0.5, Math.cos(a) * R * 1.13); b.rotation.y = a; add(g, box(0.28, 0.1, 0.22, 0.04), cap, Math.sin(a) * R * 1.13, h + 0.73, Math.cos(a) * R * 1.13).rotation.y = a; }
    add(g, rod(R * 0.86, 0.9), stone(4, 1), 0, h + 0.6, 0);
    const pts = [[1.2, 0], [1.08, 0.08], [0.8, 0.3], [0.5, 0.56], [0.24, 0.8], [0.001, 1]].map(([a, b]) => new THREE.Vector2(a * R, b * roof)); add(g, new THREE.LatheGeometry(pts, 40), roofs[i % 2], 0, h + 1, 0);
    const top = [[0.56, 0.54], [0.5, 0.6], [0.24, 0.84], [0.001, 1.04]].map(([a, b]) => new THREE.Vector2(a * R, b * roof)); add(g, new THREE.LatheGeometry(top, 40), cap, 0, h + 1, 0); add(g, new THREE.TorusGeometry(R * 1.16, 0.1, 8, 40), cap, 0, h + 1.05, 0).rotation.x = HALF;
    add(g, rod(0.03, 1), gold, 0, h + 1.4 + roof, 0); add(g, ball(0.1), gold, 0, h + 1.95 + roof, 0);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.5, 10, 1).translate(0.48, 0, 0), new THREE.MeshStandardMaterial({ color: i % 2 ? '#f0b63c' : '#d8242f', side: THREE.DoubleSide, roughness: 0.7 })); f.position.set(0, h + 1.62 + roof, 0); g.add(f); flags.push(f); moving.push(f);
    window(g, 0, h * 0.78, R * 1.01, Math.min(1.1, R * 0.8)); if (h > 5) { window(g, R * 0.5, h * 0.45, R * 0.9, 0.85, 0.5); window(g, -R * 0.5, h * 0.45, R * 0.9, 0.85, -0.5); }
    halo(g, '#ffab4a', 2.6, 0.2, 0, h * 0.78, R + 0.4);
    const ring = lights(Array.from({ length: 13 }, (_, k) => [Math.sin(k * 0.5236) * R * 1.27, h - 0.08 + Math.sin(k * 1.57) * 0.06, Math.cos(k * 0.5236) * R * 1.27] as P3), Math.round(R * 16), undefined, 0.075); g.add(ring.group); ticks.push(ring.update);
    return g;
  };
  const wall = (x: number, w: number, h: number, z: number) => {
    add(castle, box(w, h, 1.2, 0.05), stone(Math.round(w / 1.6), Math.max(1, Math.round(h / 2))), x, h / 2, z); add(castle, box(w + 0.1, 0.22, 1.4, 0.06), trim, x, h + 0.05, z);
    for (let i = 0; i < w / 0.8; i++) { const q = x - w / 2 + 0.4 + i * 0.8; add(castle, box(0.42, 0.5, 0.34), trim, q, h + 0.38, z + 0.5); add(castle, box(0.46, 0.12, 0.38, 0.05), cap, q, h + 0.66, z + 0.5); }
    const pts: P3[] = []; for (let i = 0; i <= Math.round(w / 1.4) * 2; i++) pts.push([x - w / 2 + i * w / (Math.round(w / 1.4) * 2), h - (i % 2 ? 0.75 : 0.25), z + 0.72]); const g = garland(pts, 0.16); castle.add(g.group); ticks.push(g.update);
  };
  wall(-6.9, 8, 3.9, 0); wall(9.6, 5.4, 3.9, 0); add(castle, box(9.4, 7, 3, 0.05), stone(6, 4), 2.6, 3.5, -2.6); add(castle, box(9.7, 0.3, 3.3, 0.08), cap, 2.6, 7.1, -2.6);
  tower(-11, 0.2, 1.45, 6, 3.4, 0); tower(-5.7, -1.2, 1.15, 8, 3.2, 1); tower(-8.4, -4, 1.5, 9.4, 3.6, 0); tower(-2.4, -0.2, 1.2, 5.6, 3, 0); tower(7, -0.2, 1.2, 5.6, 3, 0); tower(12.6, 0.2, 1.4, 6.6, 3.4, 1); tower(9.3, -4, 1.35, 9, 3.4, 0); tower(2.4, -4, 1.9, 9.2, 3.8, 1);
  for (const x of [-0.6, 0.9, 5.2]) window(castle, x, 5.4, -1.06, 1.15);

  // gatehouse with the big front door
  const gate = new THREE.Group(); gate.position.set(3.9, 0, 0.3); castle.add(gate);
  add(gate, box(4.1, 4.9, 1.6, 0.06), stone(3, 3), 0, 2.45, 0); add(gate, box(4.4, 0.26, 1.9, 0.08), cap, 0, 4.98, 0); for (let i = 0; i < 5; i++) add(gate, box(0.46, 0.5, 0.4), trim, -1.7 + i * 0.85, 5.3, 0.6);
  add(gate, box(2.5, 2.4, 0.2), trim, 0, 1.2, 0.78); add(gate, new THREE.CylinderGeometry(1.25, 1.25, 0.2, 40), trim, 0, 2.4, 0.78).rotation.x = HALF;
  const door = std('#9a1d2a', 0.5); add(gate, new THREE.BoxGeometry(2.05, 2.4, 0.16), door, 0, 1.2, 0.86); add(gate, new THREE.CylinderGeometry(1.02, 1.02, 0.16, 40), door, 0, 2.4, 0.86).rotation.x = HALF;
  add(gate, new THREE.BoxGeometry(0.05, 3.3, 0.05), wood, 0, 1.7, 0.95); for (const y of [0.55, 1.9]) add(gate, box(1.95, 0.13, 0.06, 0.02), gold, 0, y, 0.95); for (const s of [-1, 1]) { add(gate, new THREE.TorusGeometry(0.12, 0.03, 8, 20), gold, s * 0.24, 1.25, 1.0); const w = wreath(gate, 0.34, s * 0.52, 2.35, 1.0); ticks.push(w.update); }
  const arch = garland(Array.from({ length: 15 }, (_, i) => { const a = Math.PI * i / 14; return [-Math.cos(a) * 1.42, 2.4 + Math.sin(a) * 1.42, 1] as P3; }), 0.19); gate.add(arch.group); ticks.push(arch.update); bow(gate, 0.95, 0, 3.95, 1.15);
  halo(gate, '#ffb04a', 6, 0.32, 0, 1.8, 1.9); const doorLight = new THREE.PointLight('#ffae52', 16, 12, 1.5); doorLight.position.set(0, 3, 4.4); gate.add(doorLight);

  // nutcracker guards
  const guard = (): Part[] => [...[-1, 1].flatMap((s): Part[] => [[rod(0.13, 0.7), '#f8f2e6', s * 0.17, 0.5, 0], [box(0.26, 0.18, 0.38), '#1d1d24', s * 0.17, 0.1, 0.05], [rod(0.1, 0.62), '#c8202f', s * 0.42, 1.2, 0], [ball(0.12), '#ffc93c', s * 0.4, 1.53, 0], [ball(0.1), '#fbf6f0', s * 0.42, 0.86, 0], [ball(0.035), '#1d1410', s * 0.1, 1.86, 0.235]]),
    [rod(0.3, 0.75, 0.33), '#c8202f', 0, 1.18, 0], [rod(0.34, 0.1), '#1d1d24', 0, 0.94, 0], [box(0.13, 0.13, 0.05, 0.02), '#ffc93c', 0, 0.94, 0.33], [ball(0.27), '#f0c39a', 0, 1.8, 0], [rod(0.27, 0.5, 0.29), '#1d1d24', 0, 2.22, 0], [ball(0.07), '#ffc93c', 0, 2.2, 0.28], [box(0.24, 0.16, 0.07, 0.03), '#fbf6f0', 0, 1.66, 0.24], [box(0.3, 0.05, 0.06, 0.02), '#1d1410', 0, 1.76, 0.26], ...[0.1, -0.05, -0.2].map((y): Part => [ball(0.035), '#ffc93c', 0, 1.18 + y, 0.32])];
  for (const [x, z, s] of [[4.25, -20.6, 0.85], [7.45, -20.6, 0.85]] as const) { const g = fuse(guard()); g.position.set(x, 0, z); g.scale.setScalar(s); group.add(g); }

  // a lantern-lit path to the door
  const path = new THREE.CatmullRomCurve3([new THREE.Vector3(0.4, 0.02, -2.4), new THREE.Vector3(2.6, 0.02, -6), new THREE.Vector3(4.6, 0.02, -11), new THREE.Vector3(5.75, 0.02, -21)]), flag: { p: P3; s: P3; r: number; c: string }[] = [];
  for (let i = 0; i < 90; i++) { const p = path.getPointAt(i / 90), k = (r() - 0.5) * 1.7; flag.push({ p: [p.x + k, 0.03, p.z + (r() - 0.5) * 0.3], s: [0.24 + r() * 0.12, 0.05, 0.18 + r() * 0.08], r: r() * 3, c: ['#8d9cc4', '#a2b0d4', '#7b8bb6'][i % 3] }); }
  group.add(scatter(new THREE.CylinderGeometry(1, 1.05, 1, 7), std('#ffffff', 0.85), flag));
  const flame = glow('#ffc46a', 2.8), iron = std('#18222e', 0.42, { metalness: 0.7 }), glass = new THREE.MeshBasicMaterial({ color: '#ffb860', transparent: true, opacity: 0.28, depthWrite: false });
  for (const u of [0.24, 0.42, 0.6, 0.78]) for (const s of [-1, 1]) { const p = path.getPointAt(u), x = p.x + s * 1.25; add(group, rod(0.035, 0.95), iron, x, 0.47, p.z); add(group, rod(0.13, 0.05, 0.09), iron, x, 0.96, p.z); add(group, rod(0.13, 0.26), glass, x, 1.1, p.z, false); add(group, new THREE.CapsuleGeometry(0.045, 0.08, 4, 10), flame, x, 1.1, p.z, false); add(group, new THREE.ConeGeometry(0.19, 0.16, 6), iron, x, 1.3, p.z); add(group, ball(0.13), cap, x, 1.35, p.z).scale.y = 0.45; halo(group, '#ffb45a', 1.5, 0.4, x, 1.1, p.z + 0.1); }

  // the Pole itself
  const pole = new THREE.Group(); pole.position.set(-4.75, 0, -2.9); group.add(pole);
  const twist = paint(64, 64, (c) => { c.fillStyle = '#fbf6f0'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#cf1a2c'; for (const o of [-64, 0, 64]) { c.beginPath(); c.moveTo(o, 0); c.lineTo(o + 32, 0); c.lineTo(o + 96, 64); c.lineTo(o + 64, 64); c.fill(); } }, [1, 5]);
  add(pole, rod(0.16, 3.7), std('#ffffff', 0.3, { map: twist }), 0, 1.85, 0); add(pole, ball(0.33), gold, 0, 3.95, 0); add(pole, new THREE.SphereGeometry(0.36, 22, 10, 0, 6.2832, 0, 1), cap, 0, 3.97, 0); add(pole, new THREE.SphereGeometry(0.85, 26, 12), snow, 0, -0.1, 0).scale.y = 0.45;
  const words = paint(640, 220, (c) => { c.fillStyle = '#6b3a1e'; c.fillRect(0, 0, 640, 220); c.fillStyle = '#00000022'; for (let i = 0; i < 12; i++) c.fillRect(0, 10 + i * 18, 640, 2); c.fillStyle = '#fff3d6'; c.textAlign = 'center'; c.font = '700 96px "Mountains of Christmas", serif'; c.fillText('North Pole', 320, 104); c.font = '600 62px "PingFang SC", sans-serif'; c.fillText('北极 · 0 km', 320, 186); });
  const plank = new THREE.Group(); plank.position.set(0.12, 2.75, 0.2); plank.rotation.set(0, 0.16, -0.04); pole.add(plank); add(plank, box(1.86, 0.7, 0.1, 0.05), wood, 0, 0, 0); add(plank, new THREE.PlaneGeometry(1.76, 0.6), std('#ffffff', 0.75, { map: words }), 0, 0, 0.056, false); add(plank, box(1.92, 0.12, 0.2, 0.05), cap, 0, 0.38, 0);
  halo(pole, '#ffd58a', 1.7, 0.35, 0, 3.95, 0.3);

  // a polar bear who has seen it all, and a cub
  const fur = std('#eef2fb', 0.95), pink = std('#d9a0a0', 0.8), ink = std('#1c1f2a', 0.3), bears: THREE.Group[] = [];
  for (const [x, z, s, a] of [[-6.7, -5.6, 1.15, 0.55], [-2.55, -5.6, 0.62, 0.25]] as const) {
    const b = new THREE.Group(); b.position.set(x, -0.05, z); b.scale.setScalar(s); b.rotation.y = a; group.add(b); bears.push(b); moving.push(b);
    const body = fuse([[ball(0.72), '#e4eaf7', 0, 0.68, 0], [ball(0.42), '#f6f8fe', 0, 0.62, 0.4], ...[-1, 1].flatMap((q): Part[] => [[new THREE.CapsuleGeometry(0.19, 0.42, 6, 14), '#e4eaf7', q * 0.48, 0.72, 0.42, 0.55, 0, q * 0.25], [ball(0.27), '#e4eaf7', q * 0.44, 0.2, 0.5], [ball(0.13), '#c9a7ad', q * 0.44, 0.2, 0.73]])], 0.95); b.add(body);
    const head = new THREE.Group(); head.position.set(0, 1.55, 0.18); b.add(head); add(head, ball(0.45), fur); add(head, ball(0.22), fur, 0, -0.1, 0.38).scale.set(1.05, 0.8, 1); add(head, ball(0.075), ink, 0, -0.02, 0.59).scale.y = 0.75;
    for (const q of [-1, 1]) { add(head, ball(0.14), fur, q * 0.33, 0.36, 0); add(head, ball(0.08), pink, q * 0.33, 0.36, 0.08); add(head, ball(0.05), ink, q * 0.17, 0.09, 0.41); }
    const scarf = std(s > 1 ? '#c4182a' : '#1f7a4a', 0.9); add(b, new THREE.TorusGeometry(0.4, 0.12, 10, 28), scarf, 0, 1.2, 0.12).rotation.x = HALF - 0.12; add(b, box(0.2, 0.55, 0.09), scarf, 0.24, 0.95, 0.62).rotation.set(-0.15, 0, 0.15);
    ticks.push((t) => { const k = Math.sin(t * 1.5 + x); body.scale.set(1 + k * 0.012, 1 + k * 0.018, 1 + k * 0.012); head.rotation.set(Math.sin(t * 0.6 + x) * 0.1, Math.sin(t * 0.37 + x * 2) * 0.45, Math.sin(t * 0.5 + x) * 0.1); });
  }

  // ice crystals that glow from inside, frosted firs, drifts, and mountains of ice behind
  const ice = new THREE.MeshPhysicalMaterial({ color: '#a9d4ff', roughness: 0.12, clearcoat: 1, emissive: '#2f74d8', emissiveIntensity: 0.55, flatShading: true });
  for (const [cx, cz, s] of [[7.4, -4.4, 1], [-8.8, -8.6, 1.5], [9.6, -9.6, 1.7]] as const) { for (let i = 0; i < 7; i++) { const h = (0.7 + r() * 1.5) * s, a = r() * 6.28, d = (i ? 0.25 + r() * 0.5 : 0) * s, q = add(group, new THREE.ConeGeometry(0.2 * s, h, 6), ice, cx + Math.sin(a) * d, h * 0.42, cz + Math.cos(a) * d); q.rotation.set(Math.cos(a) * d * 0.5, r() * 3, -Math.sin(a) * d * 0.5); } halo(group, '#6fb6ff', 3.4 * s, 0.28, cx, 0.7 * s, cz + 0.6); }
  ticks.push((t) => { ice.emissiveIntensity = 0.5 + Math.sin(t * 0.9) * 0.18; });
  const firs: { p: P3; s: number; r: number }[] = []; for (let i = 0; i < 70; i++) { const s = i % 2 ? 1 : -1, d = r(); firs.push({ p: [s * (12 + d * 24), -0.2, -11 - r() * 26], s: 0.8 + r() * 1.1, r: r() * 6 }); }
  firs.push({ p: [-9.2, -0.1, -5.2], s: 1.1, r: 1 }, { p: [9.3, -0.1, -5.8], s: 1.2, r: 2 }, { p: [-3.3, -0.1, -11.5], s: 0.7, r: 3 }, { p: [10.4, -0.1, -14.4], s: 1, r: 1 });
  group.add(scatter(pine(false), std('#2a6a5a', 0.95), firs), scatter(pine(true), cap, firs));
  const peaks: { p: P3; s: P3; r: number; c: string }[] = []; for (let i = 0; i < 20; i++) peaks.push({ p: [(i - 9.5) * 9 + r() * 5, -1, -62 - r() * 24], s: [8 + r() * 6, 11 + r() * 13, 8], r: r() * 6, c: ['#86a4dc', '#9db8ea', '#7593cf'][i % 3] });
  group.add(scatter(new THREE.ConeGeometry(1, 1, 7).translate(0, 0.5, 0), std('#ffffff', 0.9, { flatShading: true }), peaks));
  const drifts: { p: P3; s: P3; r: number }[] = []; for (const [x, z, w, h] of [[-6.4, -2.2, 2.2, 0.5], [6.6, -2.6, 2.4, 0.55], [-8, -12, 4, 0.8], [0.4, -13.5, 3, 0.5], [9.4, -15.5, 4, 0.9], [-4, -21.4, 5, 0.8], [12.5, -21, 4, 0.8], [-5.6, 1.6, 1.6, 0.36], [5.6, 1.4, 1.8, 0.4]]) drifts.push({ p: [x, -0.08, z], s: [w, h, w * 0.6], r: r() * 0.8 - 0.4 });
  group.add(scatter(new THREE.SphereGeometry(1, 36, 18), snow, drifts));
  for (const [x, z, h, a] of [[-3.45, -3.7, 1.2, 0.3], [5.45, -3.2, 1.25, 2.8]] as const) candyCane(group, h, x, 0, z, a);

  // chimney smoke and a moon behind the tallest tower
  const smoke = puffs(9, '#b9c8e6', 0.18); group.add(...smoke); ticks.push((t) => smoke.forEach((m, i) => { const k = (t * 0.05 + i / 9) % 1; m.position.set(8.8 + k * 1.6, 7.4 + k * 3, -25); m.scale.setScalar(0.5 + k * 2.4); m.material.opacity = Math.sin(k * 3.14) * 0.2; }));
  add(group, new THREE.SphereGeometry(4, 40, 30), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff1d0').multiplyScalar(1.12), fog: false }), 17, 19, -92, false); halo(group, '#ffe6b0', 34, 0.5, 17, 19, -93);
  const string = lights([[-4.75, 3.55, -2.9], [-2.4, 4.25, -3.3], [0.2, 4.6, -3.5], [2.9, 4.3, -3.4], [5.6, 3.5, -3.6]], 32); group.add(string.group); ticks.push(string.update); add(group, rod(0.06, 3.6), wood, 5.6, 1.75, -3.6); add(group, ball(0.13), gold, 5.6, 3.6, -3.6);
  ticks.push((t) => flags.forEach((f, i) => { const p = f.geometry.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k); p.setZ(k, Math.sin(x * 5 - t * 5 + i) * 0.12 * x); } p.needsUpdate = true; f.rotation.y = Math.sin(t * 0.4 + i) * 0.25; }));

  bake(group, moving);
  return { group, look: { aurora: 1.5, fogNear: 14, fogFar: 85 }, update(_dt, t, flicker) { clock.value = t; for (const f of ticks) f(t, flicker); } };
}
