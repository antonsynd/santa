import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { AnimName, Outfit } from '../shared/types.ts';
import { paint } from './backdrops/kit.ts';
import { disposeTree, furMaterial, puffs3d, ring, rng, taper, trim, type Puff } from './fluff.ts';

export type Attitude = 'idle' | 'listen' | 'think' | 'talk';

interface Arm { out: number; fwd: number; twist: number; bend: number; swing: number }
interface Pose {
  headX: number; headY: number; headZ: number; bodyX: number; bodyY: number; bodyZ: number; lift: number; belly: number;
  brow: number; smile: number; L: Arm; R: Arm;
}
const rest = (): Pose => ({
  headX: 0, headY: 0, headZ: 0, bodyX: 0, bodyY: 0, bodyZ: 0, lift: 0, belly: 0, brow: 0, smile: 0.4,
  L: { out: 0.42, fwd: 0.18, twist: 0, bend: 0.55, swing: 0 }, R: { out: 0.42, fwd: 0.18, twist: 0, bend: 0.55, swing: 0 },
});

const S = Math.sin, PI = Math.PI;
const ease = (t: number, d: number, k = 0.25) => THREE.MathUtils.smoothstep(t, 0, k) * (1 - THREE.MathUtils.smoothstep(t, d - k, d));

let laugh = 0;
/** Each clip bends the pose at time t. R is Santa's arm on screen right. */
const CLIPS: Record<AnimName, { len: number; run(p: Pose, t: number, k: number): void }> = {
  wave: { len: 2.6, run(p, t, k) { p.R.out += 1.95 * k; p.R.fwd += 0.25 * k; p.R.bend = 0.2; p.R.swing = (0.35 + S(t * 11) * 0.45) * k; p.headZ += -0.12 * k; p.smile = 1; p.brow += 0.6 * k; } },
  laugh: { len: 2.8, run(p, t, k) { const h = Math.abs(S(t * 9)); p.headX -= 0.24 * k; p.belly += h * 0.09 * k; laugh = 0.35 + h * 0.35; p.lift += h * 0.05 * k; p.L.out += 0.1 * k; p.R.out += 0.1 * k; p.L.fwd += 0.5 * k; p.R.fwd += 0.5 * k; p.L.bend += 1.1 * k; p.R.bend += 1.1 * k; p.L.twist = p.R.twist = 0.75 * k; p.smile = 1.2; p.brow += 0.7 * k; } },
  dance: { len: 6, run(p, t, k) { const b = t * 7.4; p.bodyZ += S(b / 2) * 0.13 * k; p.bodyY += S(b / 2) * 0.35 * k; p.lift += Math.abs(S(b / 2)) * 0.16 * k; p.headZ -= S(b / 2) * 0.16 * k; p.L.out += (0.9 + S(b / 2) * 0.7) * k; p.R.out += (0.9 - S(b / 2) * 0.7) * k; p.L.bend += 0.9 * k; p.R.bend += 0.9 * k; p.L.swing = S(b) * 0.4 * k; p.R.swing = -S(b) * 0.4 * k; p.smile = 1; } },
  nod: { len: 1.4, run(p, t, k) { p.headX += (0.12 + S(t * 11) * 0.17) * k; p.smile = 0.8; } },
  shrug: { len: 1.9, run(p, _t, k) { p.L.out += 0.45 * k; p.R.out += 0.45 * k; p.L.bend += 1.0 * k; p.R.bend += 1.0 * k; p.L.twist = p.R.twist = -0.6 * k; p.headZ += 0.2 * k; p.lift += 0.04 * k; p.brow += 1 * k; p.smile = 0.1; } },
  point: { len: 2.2, run(p, t, k) { p.R.out += 0.95 * k; p.R.fwd += 0.35 * k; p.R.bend = 0.55 - 0.45 * k; p.headY += 0.35 * k; p.bodyY += 0.15 * k; p.R.swing = S(t * 6) * 0.05 * k; p.brow += 0.5 * k; } },
  facepalm: { len: 2.6, run(p, t, k) { p.R.out -= 0.62 * k; p.R.fwd += 2.12 * k; p.R.bend -= 0.45 * k; p.R.twist = 0.3 * k; p.headX += 0.12 * k; p.headY += (0.12 + S(t * 5) * 0.06) * k; p.brow -= 0.8 * k; p.smile = 0; } },
  spin: { len: 1.7, run(p, t, k) { p.bodyY += THREE.MathUtils.smootherstep(t, 0.1, 1.5) * PI * 2; p.lift += S(Math.min(1, t / 1.6) * PI) * 0.35; p.L.out += 0.9 * k; p.R.out += 0.9 * k; p.smile = 1; } },
};

export function createSanta() {
  const group = new THREE.Group();
  group.name = 'santa';
  const r = rng(42);

  const velvet = new THREE.MeshPhysicalMaterial({ color: '#b3101f', roughness: 0.82, sheen: 0.45, sheenRoughness: 0.35, sheenColor: new THREE.Color('#ff7a6b') });
  const skin = new THREE.MeshPhysicalMaterial({ color: '#f7c4a4', roughness: 0.62, sheen: 0.4, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffb59a'), emissive: '#ff8a60', emissiveIntensity: 0.05 });
  const nosePink = new THREE.MeshPhysicalMaterial({ color: '#f58f80', roughness: 0.5, sheen: 0.5, sheenColor: new THREE.Color('#ffc0b0'), clearcoat: 0.2, clearcoatRoughness: 0.5 });
  const leather = new THREE.MeshPhysicalMaterial({ color: '#17120f', roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.3 });
  const gold = new THREE.MeshStandardMaterial({ color: '#f2b84b', roughness: 0.22, metalness: 1 });
  const wool = new THREE.MeshPhysicalMaterial({ color: '#14643c', roughness: 0.9, sheen: 1, sheenColor: new THREE.Color('#7ee2a8'), sheenRoughness: 0.5 });
  const fur = furMaterial();
  const hair = furMaterial();

  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    parent.add(o);
    return o;
  };
  const joint = (parent: THREE.Object3D, x: number, y: number, z: number) => {
    const o = new THREE.Group();
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  };

  // legs and boots stay planted while the body moves
  for (const s of [-1, 1]) {
    mesh(new THREE.CapsuleGeometry(0.27, 0.35, 8, 24), velvet, group, s * 0.34, 0.68, 0);
    mesh(new THREE.CapsuleGeometry(0.235, 0.3, 8, 24), leather, group, s * 0.36, 0.3, 0);
    const toe = mesh(new THREE.SphereGeometry(0.27, 28, 20), leather, group, s * 0.39, 0.16, 0.16);
    toe.scale.set(0.95, 0.68, 1.45);
    toe.rotation.y = s * 0.25;
    const cuff = trim(ring(0.25, 0.25, 0), 0.085, fur, 20 + s);
    cuff.position.set(s * 0.36, 0.56, 0);
    group.add(cuff);
  }

  const body = joint(group, 0, 0.7, 0);
  const torso = joint(body, 0, -0.7, 0);

  // coat
  const profile = new THREE.CatmullRomCurve3([[0.62, 0.66], [0.8, 0.84], [0.9, 1.08], [0.9, 1.32], [0.82, 1.56], [0.7, 1.8], [0.54, 2.02], [0.34, 2.17], [0.02, 2.24]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const outline = profile.getPoints(48).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y));
  const coat = mesh(new THREE.LatheGeometry(outline, 64), velvet, torso);
  coat.scale.z = 0.94;
  torso.add(trim(ring(0.75, 0.71, 0.72, 32), 0.12, fur, 5));
  const front = [0.34, 0.45, 0.56, 0.66, 0.76].map((u) => { const p = profile.getPointAt(u); return new THREE.Vector3(0, p.y, p.x * 0.94 + 0.005); });
  torso.add(trim(front, 0.085, fur, 6, false));
  const hem = [0.06, 0.1, 0.14, 0.175].map((u) => { const p = profile.getPointAt(u); return new THREE.Vector3(0, p.y, p.x * 0.94 + 0.005); });
  torso.add(trim(hem, 0.085, fur, 7, false));

  const belt = mesh(new THREE.LatheGeometry([[0.88, 1.03], [0.935, 1.045], [0.94, 1.14], [0.935, 1.235], [0.88, 1.25]].map(([x, y]) => new THREE.Vector2(x, y)), 64), leather, torso);
  belt.scale.z = 0.95;
  const buckle = joint(torso, 0, 1.14, 0.915);
  for (const [w, h, x, y] of [[0.4, 0.06, 0, 0.14], [0.4, 0.06, 0, -0.14], [0.06, 0.34, -0.17, 0], [0.06, 0.34, 0.17, 0], [0.2, 0.045, 0.06, 0]] as const)
    mesh(new RoundedBoxGeometry(w, h, 0.07, 3, 0.02), gold, buckle, x, y, 0);

  // arms
  const arm = (side: number) => {
    const shoulder = joint(torso, side * 0.6, 1.9, 0.02);
    mesh(new THREE.SphereGeometry(0.27, 28, 20), velvet, shoulder);
    const upper = mesh(new THREE.CapsuleGeometry(0.235, 0.36, 10, 28), velvet, shoulder, 0, -0.27, 0);
    upper.scale.set(1.05, 1, 1.05);
    const elbow = joint(shoulder, 0, -0.55, 0);
    mesh(new THREE.CapsuleGeometry(0.232, 0.22, 10, 28), velvet, elbow, 0, -0.17, 0);
    const cuff = trim(ring(0.175, 0.175, 0, 16), 0.1, fur, 30 + side);
    cuff.position.y = -0.4;
    elbow.add(cuff);
    const hand = joint(elbow, 0, -0.58, 0);
    mesh(new THREE.SphereGeometry(0.175, 28, 20), wool, hand).scale.set(0.82, 1.12, 1);
    const fingers = mesh(new THREE.SphereGeometry(0.15, 24, 18), wool, hand, 0, -0.12, 0.03);
    fingers.scale.set(0.75, 1.05, 1.05);
    const thumb = mesh(new THREE.CapsuleGeometry(0.06, 0.1, 6, 14), wool, hand, -side * 0.1, -0.02, 0.12);
    thumb.rotation.set(-0.5, 0, -side * 0.6);
    return { side, shoulder, elbow, hand };
  };
  const armL = arm(-1), armR = arm(1);

  // head: big and round on a small body, which is most of what makes a character read as cute
  const neck = joint(torso, 0, 2.12, 0.04);
  const head = joint(neck, 0, 0.6, 0.02);
  head.scale.setScalar(1.24);
  skin.map = paint(1024, 512, (c) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, 1024, 512);
    // blush is painted on, so the cheeks stay soft instead of sticking out
    for (const s of [-1, 1]) { const x = (0.25 + s * 0.104) * 1024, y = 0.565 * 512, g = c.createRadialGradient(x, y, 0, x, y, 62); g.addColorStop(0, '#ff8c80'); g.addColorStop(0.45, '#ff9f92d0'); g.addColorStop(1, '#ffb0a000'); c.fillStyle = g; c.fillRect(x - 70, y - 70, 140, 140); }
  });
  const skull = mesh(new THREE.SphereGeometry(0.6, 64, 48), skin, head);
  skull.scale.set(1.02, 0.97, 0.95);
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.11, 24, 18), skin, head, s * 0.6, 0.0, 0.0).scale.set(0.55, 1, 0.8);
  mesh(new THREE.SphereGeometry(0.1, 36, 28), nosePink, head, 0, -0.07, 0.6).scale.set(1.18, 0.95, 0.9);

  // eyes: glossy dark ovals set into the face, no eyeballs. They squeeze into happy arcs when he laughs.
  const dark = new THREE.MeshPhysicalMaterial({ color: '#23130e', roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 0.5 });
  const line = new THREE.MeshStandardMaterial({ color: '#2a1610', roughness: 0.6 });
  const glint = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const eyes = [-1, 1].map((s) => {
    const socket = joint(head, s * 0.205, 0.05, 0.535);
    socket.rotation.y = s * 0.34;
    const oval = joint(socket, 0, 0, 0);
    const pupil = mesh(new THREE.SphereGeometry(1, 36, 28), dark, oval);
    pupil.scale.set(0.066, 0.086, 0.03); pupil.castShadow = false;
    const big = mesh(new THREE.SphereGeometry(1, 16, 12), glint, oval, 0.02, 0.034, 0.024); big.scale.set(0.02, 0.023, 0.008); big.castShadow = false;
    const small = mesh(new THREE.SphereGeometry(1, 12, 10), glint, oval, -0.022, -0.032, 0.025); small.scale.set(0.01, 0.01, 0.005); small.castShadow = false;
    const arc = mesh(taper(new THREE.CatmullRomCurve3([[-0.085, -0.025, -0.005], [-0.05, 0.028, 0.012], [0, 0.047, 0.018], [0.05, 0.028, 0.012], [0.085, -0.025, -0.005]].map(([x, y, z]) => new THREE.Vector3(x, y, z))), (u) => 0.006 + S(u * PI) * 0.012, 28, 10), line, socket);
    arc.castShadow = false; arc.visible = false;
    return { s, socket, oval, arc };
  });

  const brows = [-1, 1].map((s) => {
    const g = joint(head, s * 0.215, 0.215, 0.515);
    g.rotation.y = s * 0.34;
    mesh(taper(new THREE.CatmullRomCurve3([[-0.09, -0.004, 0], [-0.03, 0.03, 0.02], [0.04, 0.03, 0.02], [0.105, -0.014, -0.01]].map(([x, y, z]) => new THREE.Vector3(s * x, y, z))), (u) => 0.014 + S(Math.min(1, u * 1.05) * PI) ** 0.7 * 0.024, 24, 12), hair, g);
    return { s, g };
  });

  // mouth: a small warm smile that opens softly
  const jaw = joint(head, 0, -0.08, 0.05);
  const hollow = mesh(new THREE.SphereGeometry(0.1, 32, 24), new THREE.MeshStandardMaterial({ color: '#8e2f33', roughness: 0.7, emissive: '#4a1014', emissiveIntensity: 0.5 }), head, 0, -0.262, 0.505);
  hollow.castShadow = false;
  const tongue = mesh(new THREE.SphereGeometry(0.06, 24, 18), new THREE.MeshStandardMaterial({ color: '#f08a8c', roughness: 0.6 }), jaw, 0, -0.23, 0.475);
  tongue.scale.set(1.15, 0.5, 0.75); tongue.castShadow = false;
  const smile = mesh(taper(new THREE.CatmullRomCurve3([[-0.1, 0.035, -0.02], [-0.055, -0.008, 0.008], [0, -0.022, 0.014], [0.055, -0.008, 0.008], [0.1, 0.035, -0.02]].map(([x, y, z]) => new THREE.Vector3(x, y, z))), (u) => 0.007 + S(u * PI) * 0.012, 28, 10), new THREE.MeshStandardMaterial({ color: '#d9786c', roughness: 0.6 }), jaw, 0, -0.2, 0.505);
  smile.castShadow = false;

  // beard: soft overlapping puffs, like whipped cream
  const beard = joint(jaw, 0, 0.08, -0.05);
  const beardAt = (u: number, v: number) => {
    const a = u * 1.75, side = Math.abs(u);
    const top = THREE.MathUtils.lerp(-0.47, 0.02, THREE.MathUtils.smoothstep(side, 0.08, 0.8)), bottom = THREE.MathUtils.lerp(-0.84, -0.26, side ** 1.5), w = 1 - 0.42 * v ** 1.6;
    return new THREE.Vector3(S(a) * 0.57 * w, THREE.MathUtils.lerp(top, bottom, v), Math.cos(a) * (0.5 + 0.08 * S(v * PI * 0.8)) + 0.02);
  };
  const core = mesh(new THREE.SphereGeometry(0.5, 40, 28), hair, beard, 0, -0.56, 0.08);
  core.scale.set(0.96, 0.66, 0.82);
  const puffy: Puff[] = [];
  const rows = [15, 13, 10, 7, 4];
  rows.forEach((n, row) => { for (let i = 0; i < n; i++) { const v = row / (rows.length - 1), u = n === 1 ? 0 : (i / (n - 1)) * 2 - 1, k = row % 2 ? 0.94 : 1; const p = beardAt(u * k * (1 - v * 0.25), v); puffy.push({ at: p, r: (0.125 + v * 0.025 + r() * 0.018) * (1 - Math.abs(u) * 0.18), flat: 0.9 }); } });
  puffy.push({ at: new THREE.Vector3(0, -0.87, 0.47), r: 0.11 });
  beard.add(puffs3d(puffy, hair));

  // moustache: two smooth swooshes with curled tips
  const tache = joint(head, 0, -0.15, 0.585);
  for (const s of [-1, 1]) mesh(taper(new THREE.CatmullRomCurve3([[-0.01, 0.012, 0.03], [0.08, -0.012, 0.045], [0.19, -0.03, 0.0], [0.29, 0.0, -0.075], [0.345, 0.062, -0.125]].map(([x, y, z]) => new THREE.Vector3(s * x, y, z))), (u) => 0.012 + 0.066 * (1 - u) ** 0.75 * Math.min(1, 0.72 + u * 3), 40, 20), hair, tache);

  // hair round the back and sides
  const back: Puff[] = [];
  for (let row = 0; row < 3; row++) for (let i = 0; i < 13; i++) { const a = PI + ((i / 12) * 2 - 1) * 1.62; back.push({ at: new THREE.Vector3(S(a) * 0.55, 0.16 - row * 0.17, Math.cos(a) * 0.52), r: 0.14 + r() * 0.02 }); }
  head.add(puffs3d(back, hair));

  // hat: a tapering tube that flops to one side
  const hat = joint(head, 0, 0.35, -0.04);
  hat.rotation.x = -0.13;
  const hatCurve = new THREE.CatmullRomCurve3([[0, 0.02, 0], [0, 0.18, 0], [0.04, 0.36, -0.03], [0.18, 0.5, -0.05], [0.42, 0.49, -0.02], [0.63, 0.31, 0.05], [0.72, 0.06, 0.11]].map((p) => new THREE.Vector3(...(p as [number, number, number]))));
  const hatMat = velvet.clone();
  hatMat.side = THREE.DoubleSide;
  mesh(taper(hatCurve, (u) => 0.485 * (1 - u) ** 0.8 + 0.055, 60, 40), hatMat, hat);
  hat.add(trim(ring(0.53, 0.515, 0.0, 28), 0.115, fur, 40));
  const pom = joint(hat, 0.735, -0.03, 0.13);
  const pl: Puff[] = [{ at: new THREE.Vector3(), r: 0.13 }];
  for (let i = 0; i < 22; i++) { const y = 1 - ((i + 0.5) / 22) * 2, a = i * 2.39996, q = Math.sqrt(1 - y * y); pl.push({ at: new THREE.Vector3(Math.cos(a) * q, y, S(a) * q).multiplyScalar(0.098), r: 0.06 }); }
  pom.add(puffs3d(pl, fur));

  // glasses
  const glasses = joint(head, 0, 0.05, 0.6);
  const lens = new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.12, roughness: 0.12, clearcoat: 0.6, envMapIntensity: 0.5, depthWrite: false });
  for (const s of [-1, 1]) {
    mesh(new THREE.TorusGeometry(0.14, 0.013, 12, 40), gold, glasses, s * 0.2, 0, 0.01);
    // a curved lens: a flat one is a mirror and flashes white
    const glass = mesh(new THREE.SphereGeometry(0.26, 36, 12, 0, PI * 2, 0, 0.545), lens, glasses, s * 0.2, 0, -0.212);
    glass.rotation.x = PI / 2; glass.castShadow = false;
    const side = new THREE.CatmullRomCurve3([[0.335, 0.02, 0.01], [0.46, 0.025, -0.1], [0.575, 0.015, -0.32], [0.6, -0.01, -0.58]].map(([x, y, z]) => new THREE.Vector3(s * x, y, z)));
    mesh(new THREE.TubeGeometry(side, 20, 0.012, 8), gold, glasses);
  }
  const bridge = mesh(new THREE.TorusGeometry(0.06, 0.012, 10, 20, PI), gold, glasses, 0, -0.01, 0.015);
  bridge.scale.y = 0.6;

  // ---- behaviour ----
  group.scale.setScalar(0.93);
  let attitude: Attitude = 'idle';
  let clip: { name: AnimName; t: number } | null = null;
  let mouth = 0, mouthTarget = 0, blink = 1.5, blinkT = -1, saccade = 0, clock = 0, floppy = 0, floppyV = 0, lastYaw = 0;
  const gaze = new THREE.Vector2(), gazeTarget = new THREE.Vector2();
  const lookAt = { x: 0, y: 0, until: 0 };
  const cur = rest();
  const damp = THREE.MathUtils.damp;

  function follow(c: Pose, p: Pose, dt: number) {
    const k = 11;
    for (const key of ['headX', 'headY', 'headZ', 'bodyX', 'bodyZ', 'lift', 'belly', 'brow', 'smile'] as const) c[key] = damp(c[key], p[key], key === 'belly' || key === 'lift' ? 22 : k, dt);
    c.bodyY = clip?.name === 'spin' ? p.bodyY : damp(c.bodyY > PI ? c.bodyY - PI * 2 : c.bodyY, p.bodyY, k, dt);
    for (const s of ['L', 'R'] as const) for (const key of ['out', 'fwd', 'twist', 'bend', 'swing'] as const) c[s][key] = damp(c[s][key], p[s][key], key === 'swing' ? 24 : k, dt);
  }

  function update(dt: number, t: number) {
    clock = t;
    const p = rest();
    laugh = 0;
    const breath = S(t * 1.7);
    p.belly += breath * 0.012;
    p.bodyZ += S(t * 0.6) * 0.018;
    p.bodyY += S(t * 0.37) * 0.05;
    p.L.out += breath * 0.02; p.R.out += breath * 0.02;
    p.headY += S(t * 0.43) * 0.1 + S(t * 0.91) * 0.04;
    p.headX += S(t * 0.7) * 0.025;

    if (attitude === 'listen') { p.headZ += 0.17; p.headX += 0.05; p.bodyX += 0.05; p.brow += 0.75; p.R.fwd += 1.15; p.R.out += 0.75; p.R.bend += 1.5; p.R.twist = 0.12; p.headY *= 0.3; }
    if (attitude === 'think') { p.R.fwd += 0.75; p.R.out -= 0.12; p.R.bend += 1.45 + S(t * 3.2) * 0.12; p.R.twist = 0.62; p.headZ -= 0.1; p.headX -= 0.06; p.headY += 0.16; p.brow += 0.4; p.smile = 0.15; }
    if (attitude === 'talk') {
      p.headX += S(t * 3.1) * 0.05 - mouth * 0.05; p.headY += S(t * 1.3) * 0.1; p.headZ += S(t * 1.9) * 0.05;
      p.L.fwd += 0.35 + S(t * 2.1) * 0.22; p.L.bend += 0.45 + S(t * 2.7) * 0.25; p.R.fwd += 0.35 + S(t * 1.7 + 2) * 0.24; p.R.bend += 0.45 + S(t * 2.4 + 1) * 0.25;
      p.L.twist = S(t * 1.9) * 0.2; p.R.twist = S(t * 2.2 + 1) * 0.2; p.belly += mouth * 0.02; p.brow += 0.25 + mouth * 0.5; p.smile = 0.7;
    }
    if (clip) {
      clip.t += dt;
      const c = CLIPS[clip.name];
      if (clip.t >= c.len) clip = null;
      else c.run(p, clip.t, ease(clip.t, c.len));
    }
    if (t < lookAt.until) { p.headY += lookAt.x * 0.55; p.headX -= lookAt.y * 0.35; }
    follow(cur, p, dt);

    body.rotation.set(cur.bodyX, cur.bodyY, cur.bodyZ);
    body.position.y = 0.7 + cur.lift;
    torso.scale.set(1 + cur.belly * 0.6, 1, 1 + cur.belly);
    neck.rotation.set(cur.headX, cur.headY, cur.headZ);
    neck.scale.set(1 / torso.scale.x, 1, 1 / torso.scale.z);
    for (const [a, q] of [[armL, cur.L], [armR, cur.R]] as const) {
      a.shoulder.rotation.set(-q.fwd, 0, a.side * q.out);
      a.elbow.rotation.set(-q.bend, 0, a.side * (q.swing - q.twist));
    }

    // jaw, lips and beard
    const wide = Math.max(mouthTarget, laugh);
    mouth = damp(mouth, wide, wide > mouth ? 34 : 20, dt);
    const open = mouth;
    jaw.rotation.x = open * 0.12;
    beard.position.y = 0.08 - open * 0.03;
    hollow.scale.set(0.62 + open * 0.42, 0.12 + open * 0.72, 0.5);
    hollow.position.y = -0.262 - open * 0.045;
    tongue.position.y = -0.225 - open * 0.03; tongue.visible = open > 0.12;
    smile.scale.set(0.85 + cur.smile * 0.25 - open * 0.1, 0.5 + cur.smile * 0.7 + open * 0.5, 1);
    smile.position.y = -0.2 - open * 0.055;
    tache.rotation.x = -open * 0.05;
    tache.position.y = -0.15 + cur.smile * 0.01 + open * 0.012;

    // blinking and glances
    blink -= dt;
    if (blink < 0) { blinkT = 0; blink = 1.6 + Math.random() * 3.6; }
    let shut = 0;
    if (blinkT >= 0) { blinkT += dt; shut = S(Math.min(1, blinkT / 0.17) * PI); if (blinkT > 0.17) blinkT = -1; }
    saccade -= dt;
    if (saccade < 0) { saccade = 0.7 + Math.random() * 2.2; attitude === 'think' ? gazeTarget.set(0.25, 0.3) : gazeTarget.set((Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.12); }
    if (t < lookAt.until) gazeTarget.set(lookAt.x * 0.45, lookAt.y * 0.35);
    gaze.x = damp(gaze.x, gazeTarget.x - cur.headY * 0.4, 18, dt);
    gaze.y = damp(gaze.y, gazeTarget.y + cur.headX * 0.3, 18, dt);
    const happy = cur.smile > 0.92 && attitude !== 'think';
    for (const e of eyes) {
      e.oval.visible = !happy; e.arc.visible = happy;
      e.oval.position.set(THREE.MathUtils.clamp(gaze.x, -0.5, 0.5) * 0.06, THREE.MathUtils.clamp(gaze.y, -0.4, 0.4) * 0.05, 0);
      e.oval.scale.set(1 + shut * 0.12, Math.max(0.09, (0.96 + cur.brow * 0.05) * (1 - shut)), 1);
    }
    for (const b of brows) { b.g.position.y = 0.215 + cur.brow * 0.028 - shut * 0.008; b.g.rotation.z = b.s * (-0.06 - cur.brow * 0.05) + (attitude === 'think' ? 0.16 : 0); }

    // the hat tip swings behind the head
    const yaw = cur.headY + cur.headZ + cur.bodyZ + cur.lift * 2;
    floppyV += (-(yaw - lastYaw) * 9 - floppy * 70 * dt - floppyV * 5 * dt);
    floppy += floppyV * dt;
    lastYaw = yaw;
    hat.rotation.z = THREE.MathUtils.clamp(floppy, -0.12, 0.12);
    pom.position.set(0.735, -0.03 + Math.abs(floppy) * 0.1, 0.13 + floppy * 0.4);
  }

  return {
    group,
    anchors: { head, hand: armR.hand },
    play(name: AnimName) { clip = { name, t: 0 }; },
    set attitude(a: Attitude) { attitude = a; },
    get attitude() { return attitude; },
    set mouth(v: number) { mouthTarget = v; },
    look(x: number, y: number, seconds = 1.4) { lookAt.x = x; lookAt.y = y; lookAt.until = clock + seconds; },
    dress(o: Outfit) {
      for (const m of [velvet, hatMat]) { m.color.set(o.suit); m.sheenColor.set(o.suit).lerp(new THREE.Color('#ffffff'), 0.25); }
      glasses.visible = o.glasses !== 'none';
      const dark = o.glasses === 'sunglasses';
      lens.color.set(dark ? '#0b0d12' : '#ffffff');
      lens.opacity = dark ? 0.94 : 0.12;
    },
    update,
    dispose() { disposeTree(group); },
  };
}
export type Santa = ReturnType<typeof createSanta>;
