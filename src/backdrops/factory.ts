import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { rng } from '../fluff.ts';
import { add, bake, bow, candyCane, fuse, garland, glow, halo, lights, paint, puffs, std, type Backdrop, type Part } from './kit.ts';

const box = (w: number, h: number, d: number, r = 0.04) => new RoundedBoxGeometry(w, h, d, 2, r);
const ball = (r: number) => new THREE.SphereGeometry(r, 20, 14);
const rod = (r: number, h: number, r2 = r) => new THREE.CylinderGeometry(r, r2, h, 20);
const HALF = Math.PI / 2;

/** What rolls down the line. Every toy stands on y = 0 and is about 0.7 tall. */
const TOYS: (() => Part[])[] = [
  () => [ // teddy
    [ball(0.2), '#b9793f', 0, 0.22, 0], [ball(0.13), '#e6bd86', 0, 0.21, 0.1], [ball(0.17), '#b9793f', 0, 0.52, 0], [ball(0.07), '#e6bd86', 0, 0.48, 0.13], [ball(0.03), '#2a1a12', 0, 0.51, 0.2],
    ...[-1, 1].flatMap((s): Part[] => [[ball(0.065), '#b9793f', s * 0.13, 0.66, 0], [ball(0.022), '#1d1410', s * 0.06, 0.56, 0.155], [ball(0.075), '#b9793f', s * 0.2, 0.3, 0.06], [ball(0.085), '#b9793f', s * 0.12, 0.08, 0.13]]), [box(0.16, 0.05, 0.05, 0.02), '#cf1a2c', 0, 0.37, 0.15]],
  () => [ // robot
    [box(0.34, 0.32, 0.24), '#3c86d8', 0, 0.3, 0], [box(0.28, 0.22, 0.22), '#dfe6ee', 0, 0.58, 0], [rod(0.012, 0.12), '#8a939e', 0, 0.74, 0], [ball(0.035), '#ff4b3e', 0, 0.81, 0], [box(0.18, 0.1, 0.02, 0.01), '#ffd04a', 0, 0.32, 0.125],
    ...[-1, 1].flatMap((s): Part[] => [[ball(0.035), '#16324d', s * 0.065, 0.6, 0.11], [box(0.08, 0.26, 0.1), '#dfe6ee', s * 0.23, 0.3, 0], [box(0.12, 0.14, 0.18), '#28527f', s * 0.09, 0.07, 0.02]])],
  () => [ // duck
    [ball(0.22), '#ffc93c', 0, 0.22, -0.03], [ball(0.14), '#ffc93c', 0, 0.48, 0.1], [new THREE.ConeGeometry(0.06, 0.14, 12), '#ff7a2a', 0, 0.47, 0.27, HALF], [new THREE.ConeGeometry(0.09, 0.2, 12), '#ffc93c', 0, 0.32, -0.25, -0.9], [ball(0.022), '#1d1410', -0.06, 0.53, 0.21], [ball(0.022), '#1d1410', 0.06, 0.53, 0.21]],
  () => [ // toy car
    [box(0.62, 0.17, 0.32), '#d8242f', 0, 0.19, 0], [box(0.32, 0.17, 0.28), '#f8f2e6', -0.03, 0.35, 0], [box(0.12, 0.1, 0.29, 0.02), '#5fb4ff', 0.06, 0.36, 0], ...[[-0.2, 0.16], [0.2, 0.16], [-0.2, -0.16], [0.2, -0.16]].map(([x, z]): Part => [rod(0.09, 0.07), '#23232b', x, 0.09, z, HALF])],
  () => [ // blocks
    [box(0.27, 0.27, 0.27), '#2d9d62', -0.15, 0.14, 0, 0, 0.2], [box(0.27, 0.27, 0.27), '#f0b63c', 0.15, 0.14, 0, 0, -0.15], [box(0.27, 0.27, 0.27), '#d8343f', 0, 0.41, 0, 0, 0.5]],
  () => [ // nutcracker
    ...[-1, 1].flatMap((s): Part[] => [[rod(0.055, 0.22), '#f8f2e6', s * 0.075, 0.14, 0], [box(0.11, 0.06, 0.16, 0.02), '#1d1d24', s * 0.075, 0.03, 0.03], [rod(0.04, 0.24), '#c8202f', s * 0.18, 0.4, 0], [ball(0.05), '#ffc93c', s * 0.17, 0.53, 0]]),
    [rod(0.13, 0.3), '#c8202f', 0, 0.39, 0], [rod(0.135, 0.04), '#1d1d24', 0, 0.3, 0], [ball(0.115), '#f0c39a', 0, 0.62, 0], [rod(0.11, 0.2, 0.12), '#1d1d24', 0, 0.78, 0], [ball(0.03), '#ffc93c', 0, 0.78, 0.115], [box(0.1, 0.07, 0.03, 0.01), '#fbf6f0', 0, 0.56, 0.11], [ball(0.016), '#1d1410', -0.04, 0.65, 0.105], [ball(0.016), '#1d1410', 0.04, 0.65, 0.105]],
  () => [ // rocking horse
    [new THREE.CapsuleGeometry(0.11, 0.24, 6, 14), '#f4efe4', 0, 0.36, 0, 0, 0, HALF], [new THREE.CapsuleGeometry(0.06, 0.16, 6, 12), '#f4efe4', 0.2, 0.52, 0, 0, 0, -0.5], [new THREE.CapsuleGeometry(0.055, 0.1, 6, 12), '#f4efe4', 0.3, 0.61, 0, 0, 0, 1.2], [box(0.18, 0.06, 0.24, 0.02), '#cf1a2c', -0.02, 0.46, 0],
    ...[-1, 1].flatMap((s): Part[] => [[rod(0.025, 0.26), '#f4efe4', 0.12, 0.2, s * 0.08], [rod(0.025, 0.26), '#f4efe4', -0.12, 0.2, s * 0.08], [new THREE.TorusGeometry(0.42, 0.025, 6, 24, 1.3), '#2d9d62', 0, 0.47, s * 0.1, 0, 0, -HALF - 0.65]])],
];
const GIFTS = [['#c4182a', '#ffd76a'], ['#1f7a4a', '#fbf6f0'], ['#2f6fc4', '#ffd76a'], ['#f0b63c', '#c4182a'], ['#7d4bc0', '#ffc6e2'], ['#fbf6f0', '#c4182a']];
const gift = (i: number, s = 0.52): Part[] => { const [a, b] = GIFTS[i % GIFTS.length], h = s * (0.8 + (i % 3) * 0.18), l = (x: number): Part => [new THREE.TorusGeometry(s * 0.14, s * 0.045, 8, 18), b, x * s * 0.15, h + s * 0.09, 0, 0, 0, x * 0.6];
  return [[box(s, h, s), a, 0, h / 2, 0], [box(s * 1.03, h * 1.01, s * 0.18, 0.01), b, 0, h / 2, 0], [box(s * 0.18, h * 1.01, s * 1.03, 0.01), b, 0, h / 2, 0], l(-1), l(1), [ball(s * 0.07), b, 0, h + s * 0.06, 0]]; };

function gear(R: number, teeth: number, color: string, hub = '#e2a93c') {
  const parts: Part[] = [[new THREE.TorusGeometry(R * 0.8, R * 0.14, 8, 40), color], [rod(R * 0.24, 0.2), hub, 0, 0, 0, HALF]];
  for (let i = 0; i < teeth; i++) { const a = (i / teeth) * 6.2832; parts.push([box(R * 0.2, R * 0.24, 0.16, 0.02), color, Math.cos(a) * R, Math.sin(a) * R, 0, 0, 0, a - HALF]); }
  for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.2832; parts.push([box(R * 0.13, R * 0.75, 0.1, 0.02), color, Math.cos(a) * R * 0.42, Math.sin(a) * R * 0.42, 0, 0, 0, a - HALF]); }
  return fuse(parts, 0.35);
}

export function create(): Backdrop {
  const group = new THREE.Group(), r = rng(77), moving: THREE.Object3D[] = [], ticks: ((t: number, f: number) => void)[] = [];
  const live = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, on: THREE.Object3D = group) => { o.position.set(x, y, z); on.add(o); moving.push(o); return o; };
  const gold = std('#e2a93c', 0.28, { metalness: 0.85 }), red = std('#b8182a', 0.32), cream = std('#f5e6cc', 0.6), dark = std('#23262f', 0.6), wood = std('#5a321b', 0.8), green = std('#1d6b4a', 0.45);

  // the hall: chequered floor, green walls with a candy-striped rail
  const tiles = paint(256, 256, (c) => { for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { c.fillStyle = (i + k) % 2 ? '#a3483c' : '#e3c9a0'; c.fillRect(i * 64, k * 64, 64, 64); c.globalAlpha = 0.08; c.fillStyle = '#3a1a10'; for (let q = 0; q < 14; q++) c.fillRect(i * 64 + r() * 60, k * 64 + r() * 60, 1 + r() * 8, 1.4); c.globalAlpha = 0.5; c.strokeStyle = '#6a3a28'; c.strokeRect(i * 64, k * 64, 64, 64); c.globalAlpha = 1; } }, [7, 6]);
  add(group, new THREE.PlaneGeometry(30, 26), std('#ffffff', 0.42, { map: tiles }), 0, 0, 0, false).rotation.x = -HALF;
  const boards = paint(256, 256, (c) => { c.fillStyle = '#2f6a5a'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff0a' : '#0000000e'; c.fillRect(i * 32, 0, 32, 256); c.fillStyle = '#12352c'; c.fillRect(i * 32, 0, 2, 256); } }, [5, 1]);
  const wall = std('#ffffff', 0.85, { map: boards });
  add(group, new THREE.BoxGeometry(30, 12, 0.3), wall, 0, 6, -9.8); for (const s of [-1, 1]) add(group, new THREE.BoxGeometry(0.3, 12, 26), wall, s * 11.5, 6, 2);
  const stripe = paint(128, 32, (c) => { c.fillStyle = '#fbf6f0'; c.fillRect(0, 0, 128, 32); c.fillStyle = '#cf1a2c'; for (const x of [0, 64]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 32, 0); c.lineTo(x + 64, 32); c.lineTo(x + 32, 32); c.fill(); } }, [22, 1]);
  add(group, new THREE.BoxGeometry(23, 0.3, 0.12), std('#ffffff', 0.4, { map: stripe }), 0, 2.05, -9.6);
  for (const x of [-9.6, -3.2, 3.2, 9.6]) add(group, box(0.42, 12, 0.5), wood, x, 6, -9.5);
  for (const z of [-8.6, -5.4]) { add(group, box(23, 0.32, 0.32), wood, 0, 7.4, z); for (let i = 0; i < 8; i++) add(group, box(0.14, 1.9, 0.14), wood, -9.8 + i * 2.8, 8.2, z).rotation.z = i % 2 ? 0.7 : -0.7; }

  // tall windows on a snowy night
  const night = paint(256, 384, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 384); g.addColorStop(0, '#0b1a46'); g.addColorStop(0.7, '#36599f'); g.addColorStop(1, '#93b4e8'); c.fillStyle = g; c.fillRect(0, 0, 256, 384);
    for (let i = 0; i < 9; i++) { const x = i * 32 + r() * 12, h = 70 + r() * 70; c.fillStyle = '#1c405a'; c.beginPath(); c.moveTo(x, 330 - h); c.lineTo(x + 26, 340); c.lineTo(x - 26, 340); c.fill(); }
    c.fillStyle = '#dce8fb'; c.beginPath(); c.ellipse(120, 384, 200, 56, 0, 0, 7); c.fill();
    c.fillStyle = '#fff'; for (let i = 0; i < 150; i++) { c.globalAlpha = 0.3 + r() * 0.7; c.beginPath(); c.arc(r() * 256, r() * 384, 0.6 + r() * 2, 0, 7); c.fill(); } c.globalAlpha = 1;
  });
  const pane = new THREE.MeshBasicMaterial({ map: night, toneMapped: false });
  for (const x of [-6.4, 6.4]) {
    add(group, new THREE.PlaneGeometry(2.7, 3.3), pane, x, 4.4, -9.6, false); add(group, new THREE.CircleGeometry(1.35, 32, 0, Math.PI), new THREE.MeshBasicMaterial({ color: '#0b1a46', toneMapped: false }), x, 6.05, -9.6, false);
    for (const k of [-1.35, 0, 1.35]) add(group, box(0.13, 3.4, 0.14), cream, x + k, 4.4, -9.54); for (const y of [2.75, 4.4, 6.05]) add(group, box(2.85, 0.13, 0.14), cream, x, y, -9.54); add(group, new THREE.TorusGeometry(1.36, 0.08, 8, 30, Math.PI), cream, x, 6.05, -9.54);
    const g = garland([[x - 1.5, 6, -9.3], [x - 0.8, 5.55, -9.2], [x, 5.4, -9.2], [x + 0.8, 5.55, -9.2], [x + 1.5, 6, -9.3]], 0.13); group.add(g.group); ticks.push(g.update);
  }

  // the toy machine, off to the left of the middle so Santa never hides it
  const m = new THREE.Group(); m.position.set(-4.7, 0, -6.2); group.add(m);
  add(m, box(3.3, 2.9, 2, 0.22), red, 0, 1.75, 0); add(m, box(3.6, 0.32, 2.25, 0.1), gold, 0, 0.3, 0); add(m, box(3.5, 0.2, 2.15, 0.08), gold, 0, 3.22, 0);
  add(m, new THREE.SphereGeometry(1.12, 32, 16, 0, 6.2832, 0, HALF), red, 0, 3.28, 0); add(m, rod(0.26, 0.9), gold, 0, 4.7, 0); add(m, rod(0.62, 0.62, 0.2), gold, 0, 5.3, 0);
  const port = glow('#ffb44a', 2.2); add(m, new THREE.CircleGeometry(0.62, 36), port, -0.55, 2.05, 1.03, false); add(m, new THREE.TorusGeometry(0.64, 0.09, 10, 36), gold, -0.55, 2.05, 1.02); halo(m, '#ffb44a', 3, 0.4, -0.55, 2.05, 1.4);
  const inside = live(gear(0.44, 9, '#7a2a14', '#7a2a14'), -0.55, 2.05, 1.08, m); inside.scale.z = 0.3;
  const needles = [0, 1].map((i) => { add(m, rod(0.24, 0.08), gold, 0.65 + i * 0.56, 2.45, 1.02).rotation.x = HALF; add(m, rod(0.2, 0.1), cream, 0.65 + i * 0.56, 2.45, 1.02).rotation.x = HALF; const n = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.17, 0.02).translate(0, 0.07, 0), new THREE.MeshStandardMaterial({ color: '#c4182a' })); return live(n, 0.65 + i * 0.56, 2.43, 1.09, m); });
  const lamps = ['#ff4b3e', '#ffd04a', '#3ddc84', '#4aa8ff'].map((c, i) => { const g = glow(c, 2); add(m, ball(0.09), g, 0.52 + i * 0.26, 1.9, 1.03, false); return g; });
  for (const s of [-1, 1]) { const c = new THREE.CatmullRomCurve3([new THREE.Vector3(s * 1.6, 1, 0.2), new THREE.Vector3(s * 2.1, 1.3, 0.2), new THREE.Vector3(s * 2.15, 2.9, 0.1), new THREE.Vector3(s * 1.7, 3.8, 0), new THREE.Vector3(s * 0.9, 3.95, 0)]); add(m, new THREE.TubeGeometry(c, 40, 0.13, 12), gold); }
  add(m, box(1.3, 0.95, 0.9, 0.1), green, 0.85, 1.15, 1.2); // the chute the toys come out of
  const wheel = live(gear(0.85, 14, '#e2a93c', '#b8182a'), 2.4, 4.15, -0.4, m), wheel2 = live(gear(0.55, 9, '#1d8a5a'), 3.62, 4.72, -0.4, m);
  const steam = puffs(12, '#ffffff', 0.4); group.add(...steam);
  const swag = garland([[-1.75, 3.35, 1.12], [-0.9, 3.05, 1.2], [0, 3.3, 1.18], [0.9, 3.05, 1.2], [1.75, 3.35, 1.12]], 0.12); m.add(swag.group); ticks.push(swag.update); bow(m, 0.5, 0, 3.32, 1.3);
  const sign = paint(800, 360, (c) => { c.fillStyle = '#7a1420'; c.fillRect(0, 0, 800, 360); c.strokeStyle = '#ffd76a'; c.lineWidth = 10; c.strokeRect(14, 14, 772, 332); c.fillStyle = '#ffe9b8'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 132px "Mountains of Christmas", serif'; c.fillText('Toy Factory', 400, 130); c.font = '600 84px "PingFang SC", sans-serif'; c.fillText('玩具工厂', 400, 262); });
  add(group, box(3.3, 1.55, 0.14), gold, 3.45, 5.05, -8.6); add(group, new THREE.PlaneGeometry(3.14, 1.41), new THREE.MeshStandardMaterial({ map: sign, emissive: '#ffffff', emissiveMap: sign, emissiveIntensity: 0.45, roughness: 0.6 }), 3.45, 5.05, -8.52, false); for (const s of [-1, 1]) add(group, rod(0.02, 2.4), dark, 3.45 + s * 1.3, 7, -8.6);

  // the main belt: toys go into the wrapping machine, presents come out
  const Y = 1.02, Z = -3.95, WRAP = 5.1, L = 17;
  add(group, box(L + 1, 0.2, 1.06, 0.06), green, 0, Y - 0.19, Z); add(group, box(L + 1, 0.07, 0.07, 0.03), gold, 0, Y - 0.02, Z + 0.52);
  for (let i = 0; i < 9; i++) add(group, box(0.16, 0.8, 0.8), wood, -8 + i * 2, 0.4, Z);
  const track = paint(128, 64, (c) => { c.fillStyle = '#2b2e38'; c.fillRect(0, 0, 128, 64); c.fillStyle = '#454a58'; c.fillRect(0, 0, 10, 64); c.fillRect(64, 0, 10, 64); }, [18, 1]);
  add(group, new THREE.BoxGeometry(L + 0.8, 0.05, 0.92), std('#ffffff', 0.7, { map: track }), 0, Y - 0.06, Z);
  const rollers = Array.from({ length: 18 }, (_, i) => live(fuse([[rod(0.1, 0.06), '#e2a93c', 0, 0, 0, HALF], [box(0.03, 0.17, 0.07, 0.01), '#7a4a12']]), -8.3 + i * 0.975, Y - 0.19, Z + 0.54));
  const w = new THREE.Group(); w.position.set(WRAP, Y - 0.05, Z); group.add(w);
  add(w, box(1.5, 0.35, 1.3, 0.08), red, 0, 1.24, 0); for (const s of [-1, 1]) add(w, box(1.5, 1.3, 0.14, 0.04), red, 0, 0.55, s * 0.6); add(w, box(1.6, 0.1, 1.4, 0.04), gold, 0, 1.45, 0); add(w, box(1.2, 0.72, 0.05, 0.02), cream, 0, 0.62, 0.68); bow(w, 0.95, 0, 0.7, 0.76);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) add(w, box(0.03, 0.95, 0.2, 0.01), i % 2 ? cream : red, s * 0.74, 0.6, -0.44 + i * 0.22);
  const beacon = glow('#ff4b3e', 3); add(w, new THREE.CapsuleGeometry(0.1, 0.1, 6, 14), beacon, 0, 1.6, 0, false);
  const N = 14, line = Array.from({ length: N }, (_, i) => { const o = live(new THREE.Group(), 0, Y, Z), toy = fuse(TOYS[i % TOYS.length]()), box2 = fuse(gift(i)); toy.rotation.y = (r() - 0.5) * 0.5; box2.rotation.y = (r() - 0.5) * 0.5; toy.scale.setScalar(1.12); o.add(toy, box2); return { o, toy, box2 }; });

  // presents ride home along the ceiling
  add(group, box(23, 0.09, 0.09, 0.03), gold, 0, 6.6, -9.15);
  const riders = Array.from({ length: 9 }, (_, i) => { const p = gift(i + 3, 0.6); p.forEach((q) => { q[2] = q[2] ?? 0; q[3] = (q[3] ?? 0) - 1.35; }); p.push([rod(0.015, 0.9), '#e2a93c', 0, -0.4, 0], [ball(0.07), '#e2a93c', 0, 0, 0]); return live(fuse(p), 0, 6.57, -9.15); });

  // a glass tube that bounces baubles up to the roof
  const tube = new THREE.MeshPhysicalMaterial({ color: '#cfe6ff', roughness: 0.08, transparent: true, opacity: 0.2, depthWrite: false });
  add(group, new THREE.CylinderGeometry(0.42, 0.42, 8, 28, 1, true), tube, 8.3, 4.2, -6.6, false); for (const y of [0.3, 2.9, 5.5]) add(group, new THREE.TorusGeometry(0.43, 0.06, 8, 28), gold, 8.3, y, -6.6).rotation.x = HALF;
  const baubles = Array.from({ length: 9 }, (_, i) => live(new THREE.Mesh(ball(0.27), std(['#d8343f', '#f0b63c', '#2d9d62', '#3c86d8', '#ff8ac4'][i % 5], 0.2, { metalness: 0.35 })), 8.3, 0, -6.6));

  // gears on the wall, a heap of finished presents, sweets by the door
  const g1 = live(gear(1.15, 16, '#c98a2c'), 0.9, 3.55, -9.35), g2 = live(gear(0.72, 10, '#b8182a'), -0.92, 3.1, -9.35), g3 = live(gear(0.5, 7, '#f5e6cc'), 2.15, 2.62, -9.35);
  const heap: [number, number, number, number][] = [[6.1, 0, -6.6, 1.1], [7, 0, -5.8, 0.85], [5.4, 0, -5.9, 0.75], [6.5, 0.95, -6.5, 0.8], [5.8, 1.05, -6.6, 0.6], [6.3, 1.7, -6.6, 0.55], [-8.6, 0, -5, 0.9], [-7.9, 0, -4.6, 0.6], [-8.4, 0.95, -5, 0.55]];
  heap.forEach(([x, y, z, s], i) => { const o = fuse(gift(i * 2 + 1, s)); o.position.set(x, y, z); o.rotation.y = r() * 1.2 - 0.6; group.add(o); });
  candyCane(group, 1.7, -5.7, 0, -2.5, 0.2);
  const rug = add(group, new THREE.CylinderGeometry(2.9, 2.9, 0.035, 64), std('#155e44', 1), 0, 0.018, 0.2, false); rug.scale.z = 0.72; const edge = add(group, new THREE.TorusGeometry(2.6, 0.05, 8, 64), std('#eac27a', 1), 0, 0.035, 0.2, false); edge.rotation.x = -HALF; edge.scale.y = 0.72;

  const string = lights([[-9.5, 6.7, -5.2], [-6, 5.95, -5], [-2.6, 6.55, -5], [0.8, 5.95, -5], [4.2, 6.55, -5], [7, 5.95, -5], [9.5, 6.7, -5.2]], 46); group.add(string.group); ticks.push(string.update);
  const bulb = glow('#ffd79a', 4);
  for (const x of [-4.2, 4.2]) { add(group, rod(0.015, 3), dark, x, 7, -3); add(group, new THREE.ConeGeometry(0.42, 0.34, 24, 1, true), std('#1d6b4a', 0.4, { side: THREE.DoubleSide }), x, 5.45, -3); add(group, ball(0.15), bulb, x, 5.32, -3, false); halo(group, '#ffc46a', 1.8, 0.35, x, 5.25, -2.9); const l = new THREE.PointLight('#ffc07a', 26, 13, 1.6); l.position.set(x, 4.7, -3.2); group.add(l); }

  bake(group, [...moving, ...line.map((q) => q.o)]);
  return {
    group,
    look: { top: '#12231f', mid: '#1c352e', low: '#2a4a3f', key: '#ffd3a2', keyI: 135, sun: '#ffc48a', sunI: 0.4, rim: '#ffb36a', rimI: 2, fill: '#b99a78', fillI: 0.55, env: 0.28, stars: 0, fogNear: 24, fogFar: 130, noSnow: true },
    update(_dt, t, flicker) {
      for (const f of ticks) f(t, flicker);
      const go = t * 0.62; track.offset.x = -(go * 18 / (L + 0.8)) % 1;
      line.forEach(({ o, toy, box2 }, i) => {
        const x = ((go + i * (L / N)) % L) - L / 2, before = x < WRAP; o.position.x = x; toy.visible = before; box2.visible = !before;
        const near = Math.abs(x - WRAP) < 0.6; o.scale.setScalar(near ? 0.9 : 1); o.position.y = Y - 0.03 + Math.abs(Math.sin(t * 9 + i)) * 0.012; o.rotation.z = Math.sin(t * 3 + i * 2) * 0.03;
      });
      rollers.forEach((q) => { q.rotation.z = -t * 5; });
      riders.forEach((q, i) => { q.position.x = 10.5 - ((t * 0.5 + i * 2.35) % 21.15); q.rotation.z = Math.sin(t * 1.7 + i) * 0.09; });
      baubles.forEach((b, i) => { b.position.y = 0.3 + ((t * 1.1 + i * 0.9) % 8.1); b.position.x = 8.3 + Math.sin(t * 3 + i * 2) * 0.09; });
      inside.rotation.z = t * 1.6; wheel.rotation.z = t * 0.7; wheel2.rotation.z = -t * 0.7 * 14 / 9; g1.rotation.z = t * 0.35; g2.rotation.z = -t * 0.35 * 1.6; g3.rotation.z = -t * 0.35 * 16 / 7;
      needles.forEach((n, i) => { n.rotation.z = Math.sin(t * (1.3 + i * 0.6) + i) * 0.8 + Math.sin(t * 9 + i) * 0.08; });
      lamps.forEach((l, i) => { l.emissiveIntensity = Math.floor(t * 2.5) % 4 === i ? 4.5 : 0.7; });
      port.emissiveIntensity = (2 + Math.sin(t * 4) * 0.5) * (1 - flicker * Math.random()); bulb.emissiveIntensity = 4 * (1 - flicker * Math.random() * 0.8);
      beacon.emissiveIntensity = 1 + 4 * Math.max(0, ...line.map(({ o }) => 1 - Math.abs(o.position.x - WRAP) * 1.6));
      steam.forEach((s, i) => { const k = (t * 0.22 + i / 12) % 1; s.position.set(-4.7 + Math.sin(i * 4 + t * 0.6) * 0.3 * k, 5.6 + k * 2, -6.2); s.scale.setScalar(0.35 + k * 1.5); s.material.opacity = Math.sin(k * 3.14) * 0.4; });
    },
  };
}
