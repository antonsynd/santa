import * as THREE from 'three';
import type { FriendAct, FriendName, SceneName } from '../shared/types.ts';
import { add, bake, bow, glow, paint, std } from './backdrops/kit.ts';
import { contact } from './finish.ts';
import { disposeTree, taper } from './fluff.ts';

/**
 * Pip and Juniper, the elves who build things, and Comet the reindeer. They wander, chat, nap and
 * throw snowballs on their own, stop to listen when a guest talks, and do what Santa asks of them.
 */
type Mood = 'ready' | 'listening' | 'thinking' | 'talking';
type Act = 'idle' | 'wave' | 'jump' | 'dance' | 'spin' | 'laugh' | 'sing' | 'sleep' | 'hug' | 'throw' | 'offer' | 'hammer' | 'chat' | 'sniff' | 'shake' | 'ride' | 'cheer' | 'fly';
type Step = { go: THREE.Vector3; run?: boolean } | { act: Act; secs: number; face?: 'us' | 'santa' | THREE.Vector3; at?: number; then?: () => void } | { call: () => void } | { chase: Friend; secs: number };
export interface Stagehands {
  camera: THREE.Camera;
  obstacles(): THREE.Vector3[];
  santa(what: 'laugh' | 'look' | 'stay', at?: THREE.Vector3): void;
  santaAt(): THREE.Vector3;
  sound(what: 'pop' | 'whoosh' | 'sparkle' | 'sleigh', loud?: number): void;
}
interface Pose { lift: number; lean: number; tilt: number; turn: number; squash: number; hx: number; hy: number; hz: number; lOut: number; lFwd: number; rOut: number; rFwd: number; smile: number; sit: number }
const rest = (): Pose => ({ lift: 0, lean: 0, tilt: 0, turn: 0, squash: 0, hx: 0, hy: 0, hz: 0, lOut: 0.32, lFwd: 0, rOut: 0.32, rFwd: 0, smile: 0, sit: 0 });
interface Rig { root: THREE.Group; sway: THREE.Group; head: THREE.Group; legs: THREE.Object3D[]; armL?: THREE.Group; armR?: THREE.Group; tail?: THREE.Object3D; ears: THREE.Object3D[]; eyes: { oval: THREE.Object3D; arc: THREE.Object3D }[]; mouth: THREE.Object3D; hold: THREE.Group; shades: THREE.Object3D; bubble: THREE.Object3D; scarf?: THREE.Object3D; tall: number }

const S = Math.sin, PI = Math.PI, V = THREE.Vector3;
const v = (x: number, y: number, z: number) => new V(x, y, z);
const joint = (p: THREE.Object3D, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };
const curve = (...p: [number, number, number][]) => new THREE.CatmullRomCurve3(p.map((q) => v(...q)));

function face(head: THREE.Group, x: number, y: number, z: number, size: number, turn: number) {
  const dark = new THREE.MeshPhysicalMaterial({ color: '#23130e', roughness: 0.16, clearcoat: 1, envMapIntensity: 0.5 }), white = new THREE.MeshBasicMaterial({ color: '#ffffff' }), line = std('#2a1610', 0.6);
  return [-1, 1].map((s) => {
    const socket = joint(head, s * x, y, z); socket.rotation.y = s * turn; socket.scale.setScalar(size);
    const oval = joint(socket);
    add(oval, new THREE.SphereGeometry(1, 24, 18), dark, 0, 0, 0, false).scale.set(0.062, 0.084, 0.03);
    add(oval, new THREE.SphereGeometry(1, 12, 10), white, 0.018, 0.032, 0.024, false).scale.set(0.021, 0.024, 0.008);
    add(oval, new THREE.SphereGeometry(1, 10, 8), white, -0.02, -0.03, 0.025, false).scale.set(0.01, 0.01, 0.005);
    const arc = add(socket, taper(curve([-0.08, -0.02, 0], [-0.045, 0.03, 0.012], [0, 0.046, 0.018], [0.045, 0.03, 0.012], [0.08, -0.02, 0]), (u) => 0.007 + S(u * PI) * 0.012, 20, 8), line, 0, 0, 0, false); arc.visible = false;
    return { oval, arc };
  });
}
function grin(head: THREE.Group, y: number, z: number, w: number) {
  add(head, taper(curve([-w, 0.03, -w * 0.35], [-w * 0.55, -0.008, -0.004], [0, -0.022, 0.004], [w * 0.55, -0.008, -0.004], [w, 0.03, -w * 0.35]), (u) => 0.005 + S(u * PI) * 0.007, 20, 8), std('#7a2c28', 0.7), 0, y, z, false);
}
function extras(head: THREE.Group, x: number, y: number, z: number, r: number, bubbleR: number, by: number, bz: number) {
  const shades = joint(head, 0, y, z), black = std('#0c0d12', 0.15);
  for (const s of [-1, 1]) add(shades, new THREE.SphereGeometry(r, 20, 14), black, s * x, 0, 0, false).scale.set(1.15, 0.95, 0.3);
  add(shades, new THREE.BoxGeometry(x * 1.4, r * 0.25, 0.02), black, 0, r * 0.4, 0.01, false);
  const bubble = add(head, new THREE.SphereGeometry(bubbleR, 32, 24), new THREE.MeshPhysicalMaterial({ color: '#dff1ff', transparent: true, opacity: 0.16, roughness: 0.05, clearcoat: 1, depthWrite: false }), 0, by, bz, false);
  shades.visible = bubble.visible = false;
  return { shades, bubble };
}

function elf(o: { tunic: string; hat: string; trim: string; hair: string; skin: string; stripes: [string, string]; girl: boolean }): Rig {
  const root = new THREE.Group(), sway = joint(root);
  const cloth = std(o.tunic, 0.85), capM = std(o.hat, 0.85), trimM = std(o.trim, 0.8), hair = std(o.hair, 0.8), skin = new THREE.MeshPhysicalMaterial({ color: o.skin, roughness: 0.6, sheen: 0.4, sheenColor: new THREE.Color('#ffb59a') }), gold = std('#f2b84b', 0.25, { metalness: 0.9 }), boot = std('#5a2f1c', 0.6), pink = std('#f58f80', 0.7);
  const tights = std('#ffffff', 0.85, { map: paint(8, 64, (c) => { for (let i = 0; i < 6; i++) { c.fillStyle = o.stripes[i % 2]; c.fillRect(0, i * 10.7, 8, 10.7); } }) });
  const legs = [-1, 1].map((s) => {
    const l = joint(sway, s * 0.095, 0.42, 0);
    add(l, new THREE.CylinderGeometry(0.062, 0.058, 0.32, 14), tights, 0, -0.16, 0);
    add(l, new THREE.SphereGeometry(0.085, 18, 14), boot, 0, -0.35, 0.03).scale.set(0.9, 0.72, 1.3);
    add(l, taper(curve([0, -0.36, 0.1], [0, -0.35, 0.18], [0, -0.28, 0.225], [0, -0.235, 0.19]), (u) => 0.055 * (1 - u) + 0.016, 16, 10), boot); add(l, new THREE.SphereGeometry(0.026, 10, 8), gold, 0, -0.225, 0.185);
    add(l, new THREE.TorusGeometry(0.066, 0.024, 8, 18), trimM, 0, -0.27, 0).rotation.x = PI / 2;
    bake(l); return l;
  });
  const body = joint(sway);
  add(body, new THREE.LatheGeometry(([[0.02, 0.36], [0.245, 0.36], [0.255, 0.4], [0.225, 0.5], [0.185, 0.64], [0.135, 0.76], [0.02, 0.8]] as const).map(([x, y]) => new THREE.Vector2(x, y)), 32), cloth);
  for (let i = 0; i < 9; i++) { const a = i * 0.698; const p = add(body, new THREE.ConeGeometry(0.065, 0.13, 4), trimM, S(a) * 0.15, 0.7, Math.cos(a) * 0.15); p.rotation.set(PI + Math.cos(a) * 0.55, 0, -S(a) * 0.55); }
  add(body, new THREE.TorusGeometry(0.213, 0.026, 8, 32), boot, 0, 0.53, 0).rotation.x = PI / 2; add(body, new THREE.BoxGeometry(0.075, 0.07, 0.03), gold, 0, 0.53, 0.22);
  add(body, new THREE.TorusGeometry(0.25, 0.03, 8, 32), trimM, 0, 0.375, 0).rotation.x = PI / 2;
  bake(body);
  const arm = (s: number) => { const a = joint(sway, s * 0.155, 0.7, 0); add(a, new THREE.CapsuleGeometry(0.055, 0.2, 6, 14), cloth, 0, -0.13, 0); add(a, new THREE.TorusGeometry(0.052, 0.022, 8, 16), trimM, 0, -0.255, 0).rotation.x = PI / 2; add(a, new THREE.SphereGeometry(0.066, 16, 12), skin, 0, -0.32, 0); bake(a); return a; };
  const armL = arm(-1), armR = arm(1), hold = joint(sway, 0, 0.52, 0.36);

  const head = joint(sway, 0, 0.98, 0.01);
  add(head, new THREE.SphereGeometry(0.29, 40, 30), skin).scale.set(1.04, 0.95, 0.95);
  add(head, new THREE.SphereGeometry(0.042, 16, 12), pink, 0, -0.035, 0.285);
  for (const s of [-1, 1]) {
    add(head, new THREE.SphereGeometry(0.058, 16, 12), pink, s * 0.17, -0.07, 0.208, false).scale.set(1, 0.72, 0.3);
    const e = add(head, new THREE.ConeGeometry(0.075, 0.27, 16), skin, s * 0.36, 0.02, -0.01); e.rotation.set(0.1, 0, -s * 1.22); e.scale.z = 0.5;
    if (o.girl) { add(head, new THREE.SphereGeometry(0.12, 20, 16), hair, s * 0.27, -0.12, -0.08).scale.set(0.8, 1.2, 0.9); add(head, new THREE.SphereGeometry(0.085, 18, 14), hair, s * 0.3, -0.28, -0.05); bow(head, 0.13, s * 0.31, -0.19, 0.04, o.trim); }
    else add(head, new THREE.SphereGeometry(0.075, 16, 12), hair, s * 0.24, 0.03, 0.05).scale.set(0.7, 1.2, 1);
  }
  add(head, new THREE.SphereGeometry(0.295, 32, 20, 0, PI * 2, 0, 1.75), hair, 0, 0.005, -0.035).rotation.x = -0.72;
  for (const [x, r] of [[-0.11, 0.06], [-0.01, 0.07], [0.09, 0.06]]) add(head, new THREE.SphereGeometry(r, 16, 12), hair, x, 0.178, 0.205).scale.set(1.2, 0.7, 0.7);
  add(head, new THREE.TorusGeometry(0.255, 0.052, 12, 36), trimM, 0, 0.165, -0.02).rotation.x = PI / 2 - 0.16;
  add(head, taper(curve([0, 0.17, -0.02], [0, 0.36, -0.04], [0.04, 0.53, -0.07], [0.15, 0.62, -0.09], [0.27, 0.56, -0.06]), (u) => 0.25 * (1 - u) ** 0.85 + 0.016, 40, 24), capM); add(head, new THREE.SphereGeometry(0.045, 16, 12), gold, 0.285, 0.535, -0.055);
  grin(head, -0.112, 0.262, 0.078);
  bake(head);
  const eyes = face(head, 0.112, 0.025, 0.252, 0.72, 0.36);
  const mouth = add(head, new THREE.SphereGeometry(0.05, 20, 14), std('#8e2f33', 0.7), 0, -0.145, 0.24, false);
  return { root, sway, head, legs, armL, armR, ears: [], eyes, mouth, hold, ...extras(head, 0.1, 0.03, 0.285, 0.085, 0.47, 0.12, 0), tall: 1.75 };
}

function reindeer(): Rig {
  const root = new THREE.Group(), sway = joint(root);
  const coat = new THREE.MeshPhysicalMaterial({ color: '#9a6238', roughness: 0.85, sheen: 0.6, sheenColor: new THREE.Color('#ffcf9a') }), cream = std('#f0dcbc', 0.9), hoof = std('#3a241a', 0.6), horn = std('#d8b98a', 0.7), gold = std('#f2b84b', 0.25, { metalness: 0.9 }), red = std('#c4182a', 0.9);
  const legs = ([[-1, 1], [1, 1], [-1, -1], [1, -1]] as const).map(([s, f]) => { const l = joint(sway, s * 0.16, 0.62, f * 0.31); add(l, new THREE.CapsuleGeometry(0.07, 0.34, 6, 14), coat, 0, -0.24, 0); add(l, new THREE.CylinderGeometry(0.075, 0.09, 0.13, 14), hoof, 0, -0.555, 0); bake(l); return l; });
  const body = joint(sway);
  const trunk = add(body, new THREE.CapsuleGeometry(0.28, 0.5, 12, 28), coat, 0, 0.8, 0); trunk.rotation.x = PI / 2; trunk.scale.set(1, 1, 1.02);
  add(body, new THREE.SphereGeometry(0.25, 24, 18), cream, 0, 0.7, 0.06).scale.set(0.9, 0.86, 1.5);
  for (const [x, y, z] of [[0.17, 0.99, -0.2], [-0.12, 1.04, -0.32], [0.05, 1.075, -0.12], [-0.19, 0.98, -0.08]]) add(body, new THREE.SphereGeometry(0.035, 10, 8), cream, x, y, z, false);
  add(body, taper(curve([0, 0.9, 0.38], [0, 1.08, 0.5], [0, 1.28, 0.56]), (u) => 0.2 - u * 0.055, 16, 20), coat);
  const saddle = add(body, new THREE.CylinderGeometry(0.297, 0.297, 0.34, 32, 1, true, -1.25, 2.5), std('#c4182a', 0.85, { side: THREE.DoubleSide }), 0, 0.8, -0.04); saddle.rotation.set(-PI / 2, 0, 0); saddle.rotation.y = 0;
  bake(body);
  const scarf = joint(sway); add(scarf, new THREE.TorusGeometry(0.17, 0.055, 10, 28), red, 0, 1.12, 0.5).rotation.x = PI / 2 + 0.4; add(scarf, new THREE.SphereGeometry(0.07, 16, 12), gold, 0, 0.99, 0.69); bake(scarf);
  const tail = joint(sway, 0, 0.98, -0.52); add(tail, new THREE.SphereGeometry(0.085, 16, 12), cream).scale.set(0.8, 1.3, 0.8);
  const head = joint(sway, 0, 1.4, 0.6);
  add(head, new THREE.SphereGeometry(0.235, 32, 24), coat).scale.set(0.98, 1, 1.02);
  add(head, new THREE.SphereGeometry(0.165, 28, 20), cream, 0, -0.085, 0.215).scale.set(1.05, 0.82, 1.05);
  for (const s of [-1, 1]) {
    add(head, new THREE.SphereGeometry(0.05, 14, 10), std('#f58f80', 0.8), s * 0.17, -0.06, 0.15, false).scale.set(0.6, 0.7, 0.9);
    add(head, taper(curve([s * 0.09, 0.2, -0.03], [s * 0.17, 0.4, -0.07], [s * 0.32, 0.55, -0.05], [s * 0.34, 0.74, 0]), (u) => 0.034 - u * 0.016, 24, 10), horn);
    add(head, taper(curve([s * 0.19, 0.43, -0.07], [s * 0.15, 0.55, 0.02], [s * 0.17, 0.64, 0.05]), (u) => 0.026 - u * 0.012, 12, 8), horn); add(head, taper(curve([s * 0.3, 0.52, -0.05], [s * 0.43, 0.58, 0], [s * 0.47, 0.67, 0.03]), (u) => 0.024 - u * 0.011, 12, 8), horn);
  }
  const bulbs = ['#ff5a45', '#ffd68a', '#7fd0ff', '#7fe0a0'].map((c) => glow(c, 2.6));
  [[-0.34, 0.75, 0], [0.34, 0.75, 0], [-0.17, 0.65, 0.05], [0.17, 0.65, 0.05], [-0.47, 0.68, 0.03], [0.47, 0.68, 0.03], [-0.24, 0.47, -0.02], [0.24, 0.47, -0.02]].forEach(([x, y, z], i) => add(head, new THREE.SphereGeometry(0.03, 10, 8), bulbs[i % 4], x, y, z, false));
  add(head, new THREE.SphereGeometry(0.072, 22, 16), new THREE.MeshPhysicalMaterial({ color: '#e0182a', roughness: 0.2, clearcoat: 1, emissive: '#ff2a1a', emissiveIntensity: 0.9 }), 0, -0.035, 0.385);
  grin(head, -0.15, 0.355, 0.075);
  bake(head);
  const ears = [-1, 1].map((s) => { const e = joint(head, s * 0.2, 0.1, -0.05); const c = add(e, new THREE.SphereGeometry(0.09, 16, 12), coat, s * 0.1, 0.02, 0); c.scale.set(1.35, 0.6, 0.5); add(e, new THREE.SphereGeometry(0.06, 14, 10), std('#f2b8a0', 0.9), s * 0.11, 0.02, 0.025, false).scale.set(1.2, 0.5, 0.4); return e; });
  const eyes = face(head, 0.105, 0.055, 0.2, 0.72, 0.42);
  const mouth = add(head, new THREE.SphereGeometry(0.045, 18, 12), std('#7a2f2c', 0.8), 0, -0.18, 0.318, false);
  return { root, sway, head, legs, tail, ears, eyes, mouth, scarf, hold: joint(sway, 0, 0.95, 0.95), ...extras(head, 0.1, 0.055, 0.24, 0.085, 0.42, 0.02, 0.1), tall: 2.35 };
}

/** How loud a snowball is, next to 1 for the same sound elsewhere. */
const SNOWBALL = 0.5;
const HOME: Record<FriendName, [number, number]> = { pip: [2.1, -0.5], juniper: [3.0, 0.15], comet: [3.5, -1.8] };
const FRONT: Record<FriendName, [number, number]> = { pip: [1.55, 0.75], juniper: [2.35, 0.7], comet: [3.55, -0.7] };

class Friend {
  pos = new V(); yaw = 0; steps: Step[] = []; act: { name: Act; t: number; secs: number; face?: 'us' | 'santa' | THREE.Vector3; at?: number; then?: () => void } | null = null;
  asked = false; next = 2 + Math.random() * 4; walk = 0; speed = 0; stuck = 0; blink = 2; shut = -1; lift = 0; rider: Friend | null = null; away = false; talk = 0; phase = Math.random() * 9;
  cur = rest(); shade = contact(0.8, 0.8, 0.45);
  readonly name: FriendName; readonly rig: Rig;
  constructor(name: FriendName, rig: Rig) { this.name = name; this.rig = rig; const [x, z] = HOME[name]; this.pos.set(x, 0, z); }
  get isElf() { return this.name !== 'comet'; }
  get busy() { return !!this.act || this.steps.length > 0; }
}

export function createFriends(hands: Stagehands) {
  const root = new THREE.Group(); root.name = 'friends';
  const pip = new Friend('pip', elf({ tunic: '#2f8f4e', hat: '#c4182a', trim: '#ffe9c0', hair: '#c9622a', skin: '#fbd0b0', stripes: ['#c4182a', '#fff3e4'], girl: false }));
  const juniper = new Friend('juniper', elf({ tunic: '#b3243c', hat: '#1f7f74', trim: '#ffd9e2', hair: '#3a2018', skin: '#d99c74', stripes: ['#1f7f74', '#fff3e4'], girl: true }));
  const comet = new Friend('comet', reindeer());
  const all = [pip, juniper, comet];
  pip.rig.root.scale.setScalar(1.04); juniper.rig.root.scale.setScalar(0.98);
  for (const f of all) { f.rig.root.add(f.shade); if (!f.isElf) f.shade.scale.set(1.2, 2, 1); root.add(f.rig.root); }

  // things they carry
  const gifts = new Map([pip, juniper].map((f, i) => { const g = new THREE.Group(), box = std(['#2f6fc4', '#1f9d5a'][i], 0.4), band = std('#ffd98a', 0.3); add(g, new THREE.BoxGeometry(0.36, 0.3, 0.36), box); add(g, new THREE.BoxGeometry(0.37, 0.31, 0.07), band); add(g, new THREE.BoxGeometry(0.07, 0.31, 0.37), band); bow(g, 0.3, 0, 0.22, 0, '#ffd98a'); g.visible = false; root.add(g); return [f, g] as const; }));
  const tools = [pip, juniper].map((f) => { const m = joint(f.rig.armR!, 0, -0.33, 0.05); add(m, new THREE.CylinderGeometry(0.016, 0.016, 0.3, 8), std('#c98f5a')).rotation.x = PI / 2; const h = add(m, new THREE.CylinderGeometry(0.05, 0.05, 0.15, 14), std('#c4182a', 0.4), 0, 0, 0.15); h.position.set(0, 0, 0.15); m.visible = false; const block = joint(f.rig.root, 0, 0, 0.42); add(block, new THREE.BoxGeometry(0.3, 0.26, 0.24), std('#a8713f', 0.8), 0, 0.13, 0); add(block, new THREE.OctahedronGeometry(0.08), glow('#ffd35c', 1.6), 0, 0.33, 0, false); block.visible = false; return { f, m, block }; });

  // one pool of glitter for trails, poofs and splashes
  const N = 260, bits = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.03), new THREE.MeshBasicMaterial({ color: '#ffffff' }), N); bits.frustumCulled = false; root.add(bits);
  const bit = Array.from({ length: N }, () => ({ p: new V(0, -9, 0), v: new V(), life: 0, full: 1, g: 0 })); let turn = 0; const o3 = new THREE.Object3D(), tint = new THREE.Color();
  const GOLD = ['#ffd77a', '#fff1c8', '#ffb84a'], SNOW = ['#ffffff', '#dfeaff', '#f4f8ff'];
  function puff(at: THREE.Vector3, n: number, colors: string[], push: number, bright: number, g = 2.5) { for (let i = 0; i < n; i++) { const k = turn++ % N, b = bit[k]; b.p.copy(at); b.v.randomDirection().multiplyScalar(push * (0.3 + Math.random())); b.v.y += push * 0.5; b.life = b.full = 0.5 + Math.random() * 0.7; b.g = g; bits.setColorAt(k, tint.set(colors[k % colors.length]).multiplyScalar(bright)); } bits.instanceColor!.needsUpdate = true; }
  for (let i = 0; i < N; i++) bits.setColorAt(i, tint.set('#ffffff'));

  // little signs over their heads
  const signs = Object.fromEntries((['♥', '♪', '!', 'z', '?', '★'] as const).map((c, i) => [c, new THREE.MeshBasicMaterial({ map: paint(96, 96, (x) => { x.font = '900 84px "Nunito Variable", "Apple Symbols", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 12; x.lineJoin = 'round'; x.strokeStyle = '#ffffff'; x.strokeText(c, 48, 50); x.fillStyle = ['#e0243c', '#2f8f4e', '#e07a1a', '#3c6fd0', '#7a4fd0', '#e8a317'][i]; x.fillText(c, 48, 50); }), alphaTest: 0.5, side: THREE.DoubleSide })]));
  const floaters: { m: THREE.Mesh; t: number }[] = [], signShape = new THREE.PlaneGeometry(0.34, 0.34);
  function sign(f: Friend, c: keyof typeof signs) { if (floaters.length > 14) return; const m = new THREE.Mesh(signShape, signs[c]); m.position.copy(f.pos).add(v((Math.random() - 0.5) * 0.4, f.lift + f.rig.tall, 0.1)); root.add(m); floaters.push({ m, t: 0 }); }

  // snowballs
  const ballM = std('#f4f8ff', 0.9), balls: { m: THREE.Mesh; from: THREE.Vector3; to: THREE.Vector3; t: number; d: number; hit: () => void }[] = [];
  const splatMap = paint(256, 256, (c) => { c.fillStyle = '#f6faff'; for (let i = 0; i < 46; i++) { const a = i * 2.4, d = Math.sqrt(i / 46) * 82; c.beginPath(); c.arc(128 + S(a) * d, 128 + Math.cos(a) * d, 30 - d * 0.22 + (i % 5) * 2, 0, 7); c.fill(); } });
  const splat = new THREE.Sprite(new THREE.SpriteMaterial({ map: splatMap, transparent: true, depthTest: false, depthWrite: false, fog: false, opacity: 0 })); splat.renderOrder = 99; root.add(splat); let splatT = 9;
  function lob(f: Friend, to: THREE.Vector3, hit: () => void) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 12), ballM); m.castShadow = true; const from = f.pos.clone().add(v(0, f.lift + 0.95, 0.1)); root.add(m); balls.push({ m, from, to, t: 0, d: 0.35 + from.distanceTo(to) * 0.07, hit }); hands.sound('whoosh', SNOWBALL); }

  // ---- where they may go ----
  const US = new V(0, 1.6, 9.5), SANTA = new V(0, 2.2, 0);
  const wide = () => Math.min(1.1, (hands.camera as THREE.PerspectiveCamera).aspect / 1.78);
  function free(f: Friend, near?: THREE.Vector3): THREE.Vector3 {
    const obs = hands.obstacles(), w = wide(), edge = (q: Friend, z: number) => ((q.isElf ? 3.65 : 3.3) - z * 0.42) * w; // stays in view even when the camera leans in
    for (let i = 0; i < 40; i++) {
      const z = f.isElf ? -2.4 + Math.random() * 3.1 : -2.8 + Math.random() * 2, x = (Math.random() * 2 - 1) * edge(f, z), p = near ? near.clone().add(v((Math.random() - 0.5) * 2.4, 0, (Math.random() - 0.5) * 1.2)) : v(x, 0, z);
      if (Math.abs(p.x) < (f.isElf ? 1.45 : 1.95) || Math.hypot(p.x - SANTA.x, p.z - SANTA.z) < (f.isElf ? 1.4 : 1.9) || Math.abs(p.x) > edge(f, p.z)) continue;
      if (obs.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 1.15) || all.some((q) => q !== f && q.pos.distanceTo(p) < (q.isElf && f.isElf ? 0.7 : 1.15))) continue;
      return p;
    }
    return v(HOME[f.name][0] * w, 0, HOME[f.name][1]);
  }
  const put = (f: Friend, [x, z]: [number, number]) => v(x * wide(), 0, z);

  // ---- what they do when asked ----
  function stop(f: Friend) { f.stuck = 0; (f as Friend & { from?: THREE.Vector3 }).from = undefined; f.steps = []; f.act = null; if (f.rider) { const r = f.rider; f.rider = null; r.lift = 0; r.pos.copy(f.pos).add(v(0.8, 0, 0.2)); r.act = null; r.steps = []; } for (const q of all) if (q.rider === f) { q.rider = null; q.steps = []; q.act = null; f.lift = 0; } const g = gifts.get(f); if (g) g.visible = false; for (const t of tools) if (t.f === f) t.m.visible = t.block.visible = false; }
  function perform(f: Friend, what: FriendAct, asked = true) {
    stop(f); f.asked = asked;
    if (f.away && what !== 'leave') { f.away = false; f.rig.root.visible = true; }
    const other = f === pip ? juniper : pip, q = f.steps, act = (name: Act, secs: number, face: 'us' | 'santa' | THREE.Vector3 = 'us', at?: number, then?: () => void) => q.push({ act: name, secs, face, at, then });
    switch (what) {
      case 'come_here': q.push({ go: put(f, FRONT[f.name]), run: true }); act(f.isElf ? 'wave' : 'shake', 2.4); act('idle', 7); break;
      case 'wave': act('wave', 2.6); break;
      case 'jump': act('jump', 2.4); break;
      case 'dance': act('dance', 7); break;
      case 'spin': act('spin', 1.6); break;
      case 'laugh': act('laugh', 2.4); break;
      case 'sing': act('sing', 6); break;
      case 'sleep': act('sleep', 9); act('jump', 0.7); break;
      case 'hug_santa': hands.santa('stay'); q.push({ go: v(SANTA.x + (f.pos.x < SANTA.x ? -1 : 1) * (f === pip ? 1.12 : f === juniper ? 1.3 : 1.9), 0, SANTA.z + (f === pip ? 0.4 : f === juniper ? -0.35 : -0.1)), run: true }); act('hug', 3.4, 'santa', 0.5, () => hands.santa('laugh')); q.push({ go: free(f) }); break;
      case 'snowball_santa': hands.santa('stay'); act('throw', 1.1, 'santa', 0.45, () => lob(f, SANTA.clone().add(v(S(f.phase) * 0.2, -0.5, 0.7)), () => { hands.santa('laugh'); })); act('laugh', 2.2, 'santa'); break;
      case 'snowball_us': q.push({ go: put(f, FRONT[f.name]), run: true }); act('throw', 1.1, 'us', 0.45, () => lob(f, hands.camera.position.clone().add(v(0, -0.05, -0.8)), () => { splatT = 0; })); act('laugh', 2.6); break;
      case 'bring_present': if (!f.isElf) { act('jump', 2); break; }
        q.push({ go: v(5.9 * wide(), 0, -1.3), run: true }, { call: () => { gifts.get(f)!.visible = true; } }, { go: put(f, FRONT[f.name]) }); act('offer', 4, 'us', 3.6, () => { const g = gifts.get(f)!; puff(g.position, 46, GOLD, 2.4, 3); hands.sound('sparkle'); g.visible = false; }); act('jump', 1.4); break;
      case 'ride_reindeer': { const e = f.isElf ? f : pip; if (!f.isElf) stop(e); stop(comet); comet.away = false; comet.rig.root.visible = true; comet.asked = e.asked = asked;
        comet.steps.push({ act: 'idle', secs: 6, face: 'us' });
        e.steps.push({ go: comet.pos.clone().add(v(0.75, 0, 0.1)), run: true }, { call: () => { comet.rider = e; hands.sound('sleigh'); comet.act = null; comet.steps = [{ go: v(-4.3 * wide(), 0, -2.7), run: true }, { act: 'jump', secs: 1.2, face: 'us' }, { go: v(3.9 * wide(), 0, -2.3), run: true }, { go: put(comet, FRONT.comet), run: true }, { act: 'jump', secs: 1.4, face: 'us' }, { call: () => { if (comet.rider !== e) return; comet.rider = null; e.lift = 0; e.pos.copy(comet.pos).add(v(-0.85, 0, 0.35)); e.act = null; e.steps = [{ act: 'cheer', secs: 1.8, face: 'us' }]; } }]; } }, { act: 'ride', secs: 40 }); break; }
      case 'fly': if (f.isElf) { act('jump', 3); break; } act('fly', 11, 'us', 0.1, () => hands.sound('sleigh')); break;
      case 'play_chase': if (!f.isElf) { q.push({ go: free(f), run: true }, { go: free(f), run: true }); break; }
        stop(other); other.asked = asked; other.away = false; other.rig.root.visible = true; q.push(...Array.from({ length: 5 }, () => ({ go: free(f), run: true }))); act('laugh', 2); other.steps.push({ chase: f, secs: 9 }, { act: 'laugh', secs: 2, face: f.pos }); break;
      case 'leave': q.push({ go: v((f.pos.x < 0 ? -7 : 7) * wide(), 0, -1.8) }, { call: () => { f.away = true; f.rig.root.visible = false; } }); break;
      case 'come_back': f.pos.set(7 * wide(), 0, -1.5); q.push({ go: put(f, HOME[f.name]), run: true }); act(f.isElf ? 'wave' : 'shake', 2.4); break;
    }
  }

  // ---- what they do when nobody asks ----
  let cues: { who: FriendName | 'elves' | 'everyone'; what: FriendAct; at: number }[] = [];
  let mood: Mood = 'ready', working = false, scene: SceneName = 'village', lastTalk = 0, clock = 0;
  function whim(f: Friend) {
    f.asked = false; const r = Math.random(), other = f === pip ? juniper : pip;
    if (working && f.isElf) { f.steps.push({ act: 'hammer', secs: 5 + Math.random() * 3, face: f.pos.clone().add(v(-0.3, 0, 2)) }); return; }
    if (!f.isElf) {
      if (r < 0.42) f.steps.push({ go: free(f) }); else if (r < 0.68) f.steps.push({ act: 'sniff', secs: 3.5 }); else if (r < 0.85) f.steps.push({ act: 'shake', secs: 1.4 }); else if (r < 0.92 && clock - lastTalk > 45) f.steps.push({ act: 'sleep', secs: 8 }); else f.steps.push({ act: 'idle', secs: 3, face: 'us' });
      return;
    }
    if (r < 0.36) f.steps.push({ go: free(f) }, { act: 'idle', secs: 1.5, face: 'us' });
    else if (r < 0.54 && !other.busy && !other.away) { const p = free(f, other.pos); f.steps.push({ go: p }, { call: () => { if (other.busy) return; other.steps.push({ act: 'chat', secs: 5, face: f.pos }); f.steps.push({ act: 'chat', secs: 5, face: other.pos }); } }); }
    else if (r < 0.62 && !other.busy && !other.away && f.pos.distanceTo(other.pos) > 1) f.steps.push({ act: 'throw', secs: 1.1, face: other.pos, at: 0.45, then: () => lob(f, other.pos.clone().add(v(0, 0.9, 0.1)), () => { sign(other, '!'); if (!other.busy) other.steps.push({ act: 'laugh', secs: 1.8, face: f.pos }); }) }, { act: 'laugh', secs: 1.8, face: other.pos });
    else if (r < 0.68 && !comet.busy && !comet.away) f.steps.push({ go: comet.pos.clone().add(v(comet.pos.x > 0 ? -0.8 : 0.8, 0, 0.55)) }, { act: 'hug', secs: 2.6, face: comet.pos });
    else if (r < 0.76) f.steps.push({ act: 'wave', secs: 2.2, face: 'us' });
    else if (r < 0.83) f.steps.push({ act: 'sing', secs: 4, face: 'us' });
    else if (r < 0.9) f.steps.push({ act: 'dance', secs: 4, face: 'us' });
    else if (r < 0.94 && clock - lastTalk > 60) f.steps.push({ act: 'sleep', secs: 7 });
    else f.steps.push({ act: 'idle', secs: 3, face: 'santa' });
  }

  const dir = new V(), tmp = new V();
  function walkTo(f: Friend, goal: THREE.Vector3, run: boolean, dt: number) {
    dir.subVectors(goal, f.pos).setY(0); const d = dir.length(); if (d < 0.1) return true;
    dir.normalize(); f.stuck += dt;
    // step round Santa, the props and each other
    const avoid = (p: THREE.Vector3, R: number) => { tmp.subVectors(f.pos, p).setY(0); const q = tmp.length(); if (q > R + 0.5 || q < 0.01 || goal.distanceTo(p) < R * 0.9) return; const push = Math.max(0, 1 - (q - R * 0.6) / (R * 0.4 + 0.5)); tmp.normalize(); const side = Math.sign(tmp.x * dir.z - tmp.z * dir.x) || 1; if (tmp.dot(dir) < 0.35) dir.addScaledVector(tmp, push * 1.1).add(new V(-tmp.z * side, 0, tmp.x * side).multiplyScalar(push * 1.2)); };
    if (f.lift < 0.4) { avoid(v(SANTA.x, 0, SANTA.z), 1.25); for (const p of hands.obstacles()) avoid(p, 0.85); for (const q of all) if (q !== f && !q.away && q.rider !== f && f.rider !== q) avoid(q.pos, 0.55); }
    dir.normalize(); const top = (run ? 2.5 : 1.05) * (f.isElf ? 1 : 1.1) * Math.min(1, 0.35 + d);
    f.speed += (top - f.speed) * Math.min(1, dt * 6); f.pos.addScaledVector(dir, f.speed * dt);
    face2(f, Math.atan2(dir.x, dir.z), dt, 9);
    return d < 0.14 || f.stuck > 9;
  }
  function face2(f: Friend, yaw: number, dt: number, k = 5) { let d = (yaw - f.yaw) % (PI * 2); if (d > PI) d -= PI * 2; if (d < -PI) d += PI * 2; f.yaw += d * (1 - Math.exp(-dt * k)); }
  const spot = (w: 'us' | 'santa' | THREE.Vector3 | undefined) => w === 'us' ? US : w === 'santa' ? SANTA : w;

  function bend(f: Friend, p: Pose, a: Act, t: number, secs: number) {
    const k = Math.min(1, t * 5) * Math.min(1, (secs - t) * 5 + 0.001), b = t * 8;
    switch (a) {
      case 'wave': p.rOut = 2.5 + S(t * 12) * 0.4 * k; p.hz = -0.15 * k; p.smile = 1; p.lift = Math.abs(S(t * 6)) * 0.05; break;
      case 'jump': case 'cheer': p.lift = Math.abs(S(t * 5.5)) * 0.42; p.squash = -Math.max(0, S(t * 11 + 1.2)) * 0.08; p.lOut = p.rOut = 2.5; p.smile = 1; break;
      case 'dance': p.lift = Math.abs(S(b / 2)) * 0.14; p.tilt = S(b / 2) * 0.2 * k; p.turn = S(b / 4) * 0.7 * k; p.lOut = 1.3 + S(b / 2) * 1.0; p.rOut = 1.3 - S(b / 2) * 1.0; p.hz = -S(b / 2) * 0.22; p.smile = 1; if (S(t * 3) > 0.995) sign(f, '♪'); break;
      case 'spin': p.turn = THREE.MathUtils.smootherstep(t, 0, secs) * PI * 4; p.lift = S(Math.min(1, t / secs) * PI) * 0.3; p.lOut = p.rOut = 1.5; p.smile = 1; break;
      case 'laugh': p.lift = Math.abs(S(t * 10)) * 0.05; p.lean = -0.14 * k; p.hx = -0.25 * k; p.lFwd = p.rFwd = -1.1 * k; p.lOut = p.rOut = 0.05; p.smile = 1; break;
      case 'sing': p.tilt = S(t * 2.6) * 0.1; p.hx = -0.16; p.hz = S(t * 2.6) * 0.14; p.lOut = p.rOut = 0.9 + S(t * 2.6) * 0.2; p.lFwd = p.rFwd = -0.6; p.smile = 1; f.talk = Math.max(f.talk, 0.35 + S(t * 9) * 0.3); if (Math.floor(t * 1.4) !== Math.floor((t - 0.034) * 1.4)) sign(f, '♪'); break;
      case 'sleep': p.sit = k; p.hx = 0.42 * k; p.hz = 0.2 * k; p.lean = 0.05; p.squash = S(t * 1.8) * 0.02; f.shut = 0.085; if (Math.floor(t * 0.8) !== Math.floor((t - 0.034) * 0.8)) sign(f, 'z'); break;
      case 'hug': p.lOut = p.rOut = 0.5; p.lFwd = p.rFwd = -1.5 * k; p.lean = 0.16 * k; p.tilt = S(t * 3) * 0.06; p.hz = 0.2 * k; p.smile = 1; if (Math.floor(t * 1.6) !== Math.floor((t - 0.034) * 1.6)) sign(f, '♥'); break;
      case 'throw': p.rOut = 0.6; p.rFwd = t < 0.4 ? -2.9 * Math.min(1, t * 4) : -2.9 + Math.min(1, (t - 0.4) * 7) * 2.4; p.lean = t < 0.4 ? -0.2 * Math.min(1, t * 4) : 0.24 * k; if (!f.isElf) { p.hx = t < 0.4 ? 0.7 : -0.3; } p.smile = 1; break;
      case 'offer': p.lOut = p.rOut = 0.12; p.lFwd = p.rFwd = -1.25; p.lean = 0.08; p.hz = S(t * 2) * 0.1; p.smile = 1; p.lift = Math.abs(S(t * 5)) * 0.03; break;
      case 'hammer': { const h = (t * 2.4) % 1, s = h < 0.6 ? h / 0.6 : 1 - (h - 0.6) / 0.4; p.lean = 0.25; p.hx = 0.32; p.lOut = 0.1; p.lFwd = -0.9; p.rOut = 0.1; p.rFwd = -0.8 - s * 1.5; if (h < 0.034 * 2.4) puff(tmp.set(S(f.yaw) * 0.42, 0.38, Math.cos(f.yaw) * 0.42).add(f.pos), 5, GOLD, 1.2, 3); break; }
      case 'chat': { const mine = Math.floor(t * 0.8 + (f === pip ? 0 : 1)) % 2 === 0; p.hx = mine ? S(t * 7) * 0.08 : S(t * 4) * 0.12; if (mine) { p.rFwd = -0.9 + S(t * 5) * 0.4; p.rOut = 0.6; f.talk = Math.max(f.talk, 0.2 + Math.abs(S(t * 9)) * 0.35); } p.smile = S(t * 1.3) > 0.4 ? 1 : 0; if (Math.floor(t * 0.7) !== Math.floor((t - 0.034) * 0.7)) sign(f, (['!', '♥', '?', '★'] as const)[Math.floor(Math.random() * 4)]); break; }
      case 'sniff': p.hx = 0.95 * k; p.lean = 0.07 * k; p.hy = S(t * 2) * 0.25; break;
      case 'shake': p.hz = S(t * 26) * 0.24 * k; p.tilt = S(t * 26) * 0.03 * k; p.smile = 1; break;
      case 'ride': p.sit = 1; p.lFwd = p.rFwd = -0.9; p.smile = 1; p.hx = -0.1; break;
      case 'fly': p.lean = -0.12 + S(t * 3) * 0.06; p.smile = 1; break;
      default: if (f.isElf && mood === 'ready') p.hy = S(clock * 0.6 + f.phase) * 0.35; break;
    }
  }

  /** Never through Santa: whoever is in his way gets a gentle shove. */
  function yieldTo(f: Friend) { if (f.lift > 0.4 || f.act?.name === 'ride' || Math.abs(SANTA.x) > 6) return; const room = f.isElf ? 1.08 : 1.5, dx = f.pos.x - SANTA.x, dz = f.pos.z - SANTA.z, d = Math.hypot(dx, dz); if (d >= room) return; if (d < 0.01) f.pos.x = SANTA.x + room; else { f.pos.x = SANTA.x + dx / d * room; f.pos.z = SANTA.z + dz / d * room; } }

  function step(f: Friend, dt: number) {
    const p = rest(); let moving = false; f.talk *= Math.exp(-dt * 18);
    if (!f.act && f.steps.length && !(mood === 'listening' && !f.asked)) {
      const s = f.steps[0];
      if ('go' in s) { moving = true; if (walkTo(f, s.go, !!s.run, dt)) { f.steps.shift(); f.stuck = 0; } }
      else if ('chase' in s) { moving = true; s.secs -= dt; if (f.pos.distanceTo(s.chase.pos) > 0.75) walkTo(f, s.chase.pos, true, dt); f.stuck = 0; if (s.secs < 0) f.steps.shift(); }
      else if ('call' in s) { f.steps.shift(); s.call(); }
      else { f.steps.shift(); f.act = { name: s.act, t: 0, secs: s.secs, face: s.face, at: s.at, then: s.then }; }
    }
    if (!moving) f.speed *= Math.exp(-dt * 9);
    const a = f.act;
    if (a) {
      a.t += dt; bend(f, p, a.name, a.t, a.secs);
      if (a.then && a.t >= (a.at ?? 0)) { const go = a.then; a.then = undefined; go(); }
      const at = spot(a.face); if (at && a.name !== 'fly' && a.name !== 'ride') face2(f, Math.atan2(at.x - f.pos.x, at.z - f.pos.z) + (f.isElf ? 0 : at === US ? (f.pos.x > 0 ? -0.45 : 0.45) : 0), dt);
      if (a.name === 'fly') { const k = THREE.MathUtils.smootherstep(a.t, 0, 1.6) * (1 - THREE.MathUtils.smootherstep(a.t, a.secs - 1.8, a.secs)), ang = a.t * 1.25 + 1.2; f.lift = k * (2.75 + S(a.t * 1.7) * 0.35); (f as Friend & { from?: THREE.Vector3 }).from ??= f.pos.clone(); const from = (f as Friend & { from?: THREE.Vector3 }).from!; const w = wide(); tmp.set(S(ang) * 3.3 * w, 0, -1.9 + Math.cos(ang) * 1.0); const old = f.pos.clone(); f.pos.lerpVectors(from, tmp, k); face2(f, Math.atan2(f.pos.x - old.x, f.pos.z - old.z), dt, 6); f.walk += dt * 9; if (k > 0.2) puff(f.pos.clone().add(v(0, f.lift + 0.5, 0)), 2, GOLD, 0.5, 3.5, 0.8); }
      if (a.t >= a.secs) { if (a.name === 'fly') { (f as Friend & { from?: THREE.Vector3 }).from = undefined; } f.act = null; if (!f.steps.length) f.next = 2 + Math.random() * 5; }
    } else if (!moving) {
      // attention: guests first, then whoever is talking
      if (mood === 'listening') { face2(f, Math.atan2(US.x - f.pos.x, US.z - f.pos.z), dt, 6); if (f.isElf) { p.rOut = 2.15; p.rFwd = -0.35; p.hz = 0.2; p.lean = 0.1; } else p.hz = 0.2; }
      else if (mood === 'talking' || mood === 'thinking') { face2(f, Math.atan2(US.x - f.pos.x, US.z - f.pos.z) * 0.6 + Math.atan2(SANTA.x - f.pos.x, SANTA.z + 1.5 - f.pos.z) * 0.4, dt, 3); p.hy = THREE.MathUtils.clamp((SANTA.x - f.pos.x) * 0.3, -0.7, 0.7); p.hx = -0.12 + Math.max(0, S(clock * 2 + f.phase)) * 0.12; }
      if (mood === 'ready' && !f.steps.length && !f.away && (f.next -= dt) < 0) { f.next = 2.5 + Math.random() * 5; whim(f); }
    }
    if (f.talk > 0.12 && !a) { p.rFwd = -0.7 + S(clock * 5) * 0.35; p.lFwd = -0.5 + S(clock * 4 + 1) * 0.3; p.rOut = p.lOut = 0.6; p.hx += S(clock * 6) * 0.06; p.lift = Math.abs(S(clock * 5)) * 0.03; }
    // carrying something
    const gift = gifts.get(f); if (gift?.visible) { p.lFwd = p.rFwd = -1.25; p.lOut = p.rOut = 0.12; f.rig.hold.getWorldPosition(gift.position); root.worldToLocal(gift.position); gift.rotation.y = f.yaw; }

    if (f.act?.name !== 'fly' && f.act?.name !== 'ride') f.lift *= Math.exp(-dt * 4); // comes down gently if a flight is cut short
    yieldTo(f);
    // legs, then everything eases toward the pose
    f.walk += f.speed * dt * (f.isElf ? 8.5 : 5.2); const g = Math.min(1, f.speed / 0.9), up = f.act?.name === 'fly';
    if (g > 0.05) { p.lift += Math.abs(S(f.walk)) * (f.isElf ? 0.075 : 0.05) * g; p.tilt += S(f.walk) * 0.06 * g; p.lean += 0.08 * g; if (!gift?.visible) { p.lFwd += S(f.walk) * 0.8 * g; p.rFwd -= S(f.walk) * 0.8 * g; } }
    const c = f.cur, e = 1 - Math.exp(-dt * 14); for (const k of Object.keys(p) as (keyof Pose)[]) if (k === 'lift' || (k === 'turn' && f.act?.name === 'spin')) c[k] = p[k]; else if (k === 'turn' && Math.abs(c.turn) > PI) c.turn = p.turn; else c[k] += (p[k] - c[k]) * e;
    const r = f.rig, breathe = S(clock * 2.2 + f.phase) * 0.012;
    r.root.position.set(f.pos.x, f.lift, f.pos.z); r.root.rotation.y = f.yaw + c.turn;
    r.sway.position.y = c.lift - c.sit * (f.isElf ? 0.3 : 0.42); r.sway.rotation.set(c.lean, 0, c.tilt); r.sway.scale.set(1 - c.squash * 0.5, 1 + c.squash + breathe, 1 - c.squash * 0.5);
    r.head.rotation.set(c.hx - (f.isElf ? 0 : c.lean), c.hy, c.hz);
    if (r.armL && r.armR) { r.armL.rotation.set(c.lFwd, 0, -c.lOut); r.armR.rotation.set(c.rFwd, 0, c.rOut); }
    r.legs.forEach((l, i) => { const s = f.isElf ? (i ? -1 : 1) : (i === 0 || i === 3 ? 1 : -1); l.rotation.x = up ? S(f.walk + i * 1.5) * 0.7 : S(f.walk) * 0.75 * g * s - c.sit * (f.isElf ? 1.45 : i < 2 ? 1.45 : -1.45); l.rotation.z = f.isElf ? c.sit * (i ? 0.35 : -0.35) : 0; });
    if (r.tail) r.tail.rotation.x = S(clock * (c.smile > 0.5 ? 14 : 3)) * 0.25; r.ears.forEach((q, i) => { q.rotation.z = (i ? 1 : -1) * (0.12 + Math.max(0, S(clock * 1.3 + i * 2.2) - 0.85) * 3); });
    f.shade.position.y = 0.014 - f.lift; f.shade.material.opacity = 0.45 / (1 + f.lift * 2 + c.lift * 2);
    // face
    f.blink -= dt; if (f.blink < 0) { f.blink = 1.5 + Math.random() * 3.5; f.shut = 0; }
    let shut = 0; if (f.shut >= 0) { shut = S(Math.min(1, f.shut / 0.17) * PI); f.shut += dt; if (f.shut > 0.17) f.shut = -1; }
    const happy = c.smile > 0.6 && shut < 0.5; for (const q of r.eyes) { q.oval.visible = !happy; q.arc.visible = happy; q.oval.scale.y = Math.max(0.1, 1 - shut); }
    const open = Math.max(c.smile * 0.45, Math.min(1, f.talk * 1.3)); r.mouth.visible = open > 0.08; r.mouth.scale.set(0.95, 0.15 + open * 0.85, 0.5);
    for (const q of tools) if (q.f === f) { const on = f.act?.name === 'hammer'; q.m.visible = q.block.visible = on; }
  }

  /** Santa's cue. `who` may be one of them or a group. */
  function cue(who: FriendName | 'elves' | 'everyone', what: FriendAct) {
      const cast = who === 'everyone' ? all : who === 'elves' ? [pip, juniper] : all.filter((f) => f.name === who);
      if (what === 'ride_reindeer') { perform(cast.find((f) => f.isElf) ?? pip, what); return; }
      if (what === 'play_chase' && cast.length > 1) { perform(pip, what); return; }
      cast.forEach((f, i) => setTimeout(() => { if (root.parent) perform(f, what); }, i * 220));
  }

  return {
    root,
    do(who: FriendName | 'elves' | 'everyone', what: FriendAct) { const at = performance.now(); cues = [...cues.filter((c) => at - c.at < 4000), { who, what, at }]; cue(who, what); },
    say(who: FriendName, loud: number) { const f = all.find((q) => q.name === who)!; f.talk = Math.max(f.talk, loud); if (f.away) { f.away = false; f.rig.root.visible = true; } },
    mood(m: Mood) { mood = m; if (m === 'listening') { lastTalk = clock; for (const f of all) if (!f.asked && f.act && f.act.name !== 'ride') { stop(f); f.next = 2; } } },
    work(on: boolean) { if (working && !on) for (const f of [pip, juniper]) if (!f.asked) { stop(f); f.steps.push({ act: 'cheer', secs: 2.2, face: 'us' }); } if (on && !working) for (const f of [pip, juniper]) f.next = Math.random(); working = on; },
    cheer() { for (const f of all) if (!f.away && !f.asked) { stop(f); f.steps.push({ act: f.isElf ? 'cheer' : 'jump', secs: 3 + Math.random() * 2, face: 'us' }); } },
    where(who: FriendName) { const f = all.find((q) => q.name === who)!; return f.away || f.lift > 0.4 || f.asked && f.busy ? null : f.pos; },
    /** Santa has come over to say hello. */
    greet(who: FriendName, from: THREE.Vector3) { const f = all.find((q) => q.name === who)!; if (f.asked && f.busy) return; stop(f); f.steps.push({ act: f.isElf ? 'wave' : 'shake', secs: 1.8, face: from.clone() }, { act: 'laugh', secs: 1.6, face: from.clone() }); },
    /** He started dancing, so whoever is free dances along. */
    join() { for (const f of all) if (!f.away && !(f.asked && f.busy)) { stop(f); f.asked = false; f.steps.push({ act: f.isElf ? 'dance' : 'shake', secs: f.isElf ? 5 : 1.5, face: 'us' }); } },
    /** Something silly just happened, so whoever is free has a laugh. */
    giggle() { for (const f of all) if (!f.away && !(f.asked && f.busy) && f.act?.name !== 'ride' && Math.random() < 0.8) { stop(f); f.steps.push({ act: 'laugh', secs: 1.6 + Math.random(), face: SANTA.clone() }); } },
    /** Everyone drops what they were asked to do. */
    halt() { cues = []; for (const f of all) if (f.asked) { stop(f); f.asked = false; f.next = 3 + Math.random() * 4; } },
    /** A guest clicked: whoever is under the pointer answers. */
    poke(ray: THREE.Raycaster): FriendName | null {
      const hit = all.map((f) => ({ f, d: f.away ? Infinity : ray.intersectObject(f.rig.root, true)[0]?.distance ?? Infinity })).sort((a, b) => a.d - b.d)[0];
      if (hit.d === Infinity) return null;
      perform(hit.f, (hit.f.isElf ? ['jump', 'wave', 'spin', 'laugh'] : ['jump', 'laugh', 'spin'])[Math.floor(Math.random() * (hit.f.isElf ? 4 : 3))] as FriendAct); sign(hit.f, '♥'); return hit.f.name;
    },
    /** A new place: start from home, dressed for it. */
    arrive(s: SceneName) {
      scene = s;
      for (const f of all) { const gone = f.away; stop(f); (f as Friend & { from?: THREE.Vector3 }).from = undefined; f.lift = 0; f.pos.copy(put(f, HOME[f.name])); f.yaw = 0; f.next = 1.5 + Math.random() * 4; f.away = gone; f.rig.shades.visible = scene === 'beach'; f.rig.bubble.visible = scene === 'space'; if (f.rig.scarf) f.rig.scarf.visible = scene !== 'beach'; }
      // whatever was asked for along with the new place still happens there
      const fresh = cues.filter((c) => performance.now() - c.at < 4000); cues = []; for (const c of fresh) cue(c.who, c.what);
    },
    get state() { return Object.fromEntries(all.map((f) => [f.name, `${f.act?.name ?? (f.steps[0] ? 'moving' : 'idle')}${f.asked ? '*' : ''}${f.away ? ' away' : ''} @${f.pos.x.toFixed(1)},${f.pos.z.toFixed(1)}`])); },
    update(dt: number, t: number) {
      clock = t; { const s = hands.santaAt(); SANTA.set(s.x, 2.2, s.z); }
      for (const f of all) if (!f.away || f.steps.length) step(f, dt);
      if (comet.rider) { const e = comet.rider; e.pos.copy(comet.pos).add(tmp.set(S(comet.yaw) * -0.06, 0, Math.cos(comet.yaw) * -0.06)); e.yaw = comet.yaw; e.lift = comet.lift + 0.93 + comet.cur.lift; }
      bit.forEach((b, i) => { if (b.life > 0) { b.life -= dt; b.v.y -= b.g * dt; b.p.addScaledVector(b.v, dt); if (b.p.y < 0.02) { b.p.y = 0.02; b.v.set(0, 0, 0); } } o3.position.copy(b.p); o3.scale.setScalar(Math.max(0, b.life / b.full)); o3.rotation.set(t * 3 + i, t * 2 + i, 0); o3.updateMatrix(); bits.setMatrixAt(i, o3.matrix); }); bits.instanceMatrix.needsUpdate = true;
      for (let i = floaters.length - 1; i >= 0; i--) { const s = floaters[i]; s.t += dt; s.m.position.y += dt * 0.38; s.m.position.x += S(s.t * 4 + i) * dt * 0.12; s.m.scale.setScalar(Math.min(1, s.t * 6) * Math.min(1, (1.7 - s.t) * 4) + 0.001); if (s.t > 1.7) { s.m.removeFromParent(); floaters.splice(i, 1); } }
      for (let i = balls.length - 1; i >= 0; i--) { const b = balls[i]; b.t += dt / b.d; b.m.position.lerpVectors(b.from, b.to, Math.min(1, b.t)); b.m.position.y += S(Math.min(1, b.t) * PI) * 0.55; if (b.t >= 1) { puff(b.to, 26, SNOW, 1.7, 1, 5); hands.sound('pop', SNOWBALL); b.hit(); b.m.geometry.dispose(); b.m.removeFromParent(); balls.splice(i, 1); } }
      splatT += dt; splat.visible = splatT < 3; if (splat.visible) { splat.position.set(0.12, -0.02 - Math.max(0, splatT - 0.7) * 0.09, -1).applyMatrix4(hands.camera.matrixWorld); splat.scale.setScalar(0.42 * Math.min(1, 0.5 + splatT * 8)); splat.material.opacity = Math.min(1, (3 - splatT) * 0.8); }
    },
    dispose() { root.removeFromParent(); disposeTree(root); signShape.dispose(); },
  };
}
export type Friends = ReturnType<typeof createFriends>;
