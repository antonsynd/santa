import * as THREE from 'three';
import type { GagName, Outfit } from '../shared/types.ts';
import { fuse, paint, std, type Part } from './backdrops/kit.ts';
import { disposeTree } from './fluff.ts';
import type { Santa } from './santa.ts';
import { createSilly } from './silly.ts';

/** Slapstick: the clips in santa.ts move him, this file adds the noises, clouds and props at the right moment. */
export interface Theatre { santa(): Santa; audio(): AudioContext; out(): AudioNode; ready(): boolean; giggle(): void }

const S = Math.sin, PI = Math.PI, v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const GAS = ['#a9c93f', '#8fb52f', '#c3d95a'], WHITE = ['#ffffff', '#eaf2ff'], FIRE = ['#ffa51e', '#ff5a12', '#e8260c'], SMOKE = ['#e8edf5', '#cfd8e6'];

export function createGags(on: Theatre) {
  const root = new THREE.Group(), snd = createSilly(on.audio, on.out, on.ready);

  // ---- soft clouds, signs and crumbs ----
  const soft = paint(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 6, 64, 64, 62); g.addColorStop(0, '#ffffffff'); g.addColorStop(0.55, '#ffffffd8'); g.addColorStop(1, '#ffffff00'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
  const sign = (t: string, color: string) => paint(128, 128, (c) => { c.font = '800 104px Nunito, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 16; c.lineJoin = 'round'; c.strokeStyle = '#ffffff'; c.strokeText(t, 64, 70); c.fillStyle = color; c.fillText(t, 64, 70); });
  const zed = sign('Z', '#5b7bd8'), star = sign('★', '#ffc21c');
  const clouds = Array.from({ length: 70 }, () => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, transparent: true, depthWrite: false })); m.visible = false; root.add(m); return { m, v: v(), life: 0, full: 1, size: 1, grow: 1, solid: 0.8 }; });
  let nextCloud = 0;
  function cloud(p: THREE.Vector3, vel: THREE.Vector3, color: string, size: number, grow: number, life: number, solid = 0.8, map = soft) {
    const c = clouds[nextCloud++ % clouds.length]; c.m.position.copy(p); c.v.copy(vel); c.m.material.color.set(color); if (c.m.material.map !== map) { c.m.material.map = map; } c.size = size; c.grow = grow; c.life = c.full = life; c.solid = solid; c.m.visible = true;
  }
  const CRUMBS = 90, crumbs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.045, 1), std('#ffffff', 0.85), CRUMBS); crumbs.frustumCulled = false; crumbs.castShadow = true; root.add(crumbs);
  const bits = Array.from({ length: CRUMBS }, () => ({ p: v(0, -9), v: v(), life: 0 })), dummy = new THREE.Object3D(), tint = new THREE.Color(); let nextBit = 0; dummy.scale.setScalar(0); dummy.updateMatrix(); for (let i = 0; i < CRUMBS; i++) { crumbs.setMatrixAt(i, dummy.matrix); crumbs.setColorAt(i, tint.set('#fff')); }
  function burst(p: THREE.Vector3, n: number, colors: string[], speed: number, lift = 1, life = 1.4) { for (let i = 0; i < n; i++) { const k = nextBit++ % CRUMBS, b = bits[k]; b.p.copy(p); b.v.randomDirection().multiplyScalar(speed * (0.4 + Math.random() * 0.8)); b.v.y = Math.abs(b.v.y) + lift; b.life = life * (0.7 + Math.random() * 0.5); crumbs.setColorAt(k, tint.set(colors[i % colors.length])); } crumbs.instanceColor!.needsUpdate = true; }

  // ---- props ----
  const prop = <T extends THREE.Object3D>(o: T) => { o.visible = false; root.add(o); return o; };
  const banana = prop(fuse([0, 1, 2, 3].flatMap((i): Part[] => { const a = i * PI / 2; return [[new THREE.CapsuleGeometry(0.055, 0.24, 6, 12).scale(1.3, 1, 0.55), '#ffd22e', S(a) * 0.17, 0.07, Math.cos(a) * 0.17, 1.35 * Math.cos(a), 0, -1.35 * S(a)]]; }).concat([[new THREE.CapsuleGeometry(0.06, 0.12, 6, 12), '#ffd22e', 0, 0.16, 0], [new THREE.CylinderGeometry(0.025, 0.035, 0.09, 10), '#6b4a1c', 0, 0.28, 0]]))); banana.scale.setScalar(1.5);
  const bite = (n: number) => { // a cookie with n bites out of its top
    const holes = [[0.05, 0.42], [-0.3, 0.2], [0.33, 0.08]].slice(0, n), pts: THREE.Vector2[] = [];
    for (let i = 0; i < 90; i++) { const a = i / 90 * PI * 2; let R = 0.4; for (const [x, y] of holes) for (let q = 0.4; q > 0.02; q -= 0.01) if (Math.hypot(Math.cos(a) * q - x, S(a) * q - y) < 0.24) R = Math.min(R, q); pts.push(new THREE.Vector2(Math.cos(a) * R, S(a) * R)); }
    const chips = [[0.05, 0.22], [-0.2, 0.1], [0.2, -0.02], [-0.06, -0.08], [-0.24, -0.16], [0.12, -0.24], [-0.05, -0.29], [0.27, -0.17]].filter(([x, y]) => holes.every(([a, b]) => Math.hypot(x - a, y - b) > 0.3));
    return fuse([[new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 0.05, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.02, bevelSegments: 2 }), '#c98a45', 0, 0, -0.03], ...chips.map(([x, y]): Part => [new THREE.SphereGeometry(0.038, 10, 8), '#4a2614', x, y, 0.045])], 0.8);
  };
  const cookie = prop(new THREE.Group()), bites = [0, 1, 2].map((n) => { const b = bite(n); cookie.add(b); return b; });
  const cream = std('#fffaf0', 0.55), pie = prop(new THREE.Group()), tin = fuse([[new THREE.CylinderGeometry(0.46, 0.34, 0.14, 32), '#d9a55c', 0, 0, 0, PI / 2]], 0.7), whip = new THREE.Group(); pie.add(tin, whip); tin.position.z = -0.08;
  const blob = (R: number, list: [number, number, number, number][], into: THREE.Object3D) => { for (const [x, y, z, r] of list) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), cream); m.position.set(x, y, z); m.scale.z = 0.6; m.castShadow = true; into.add(m); } return R; };
  blob(0, [[0, 0, 0.02, 0.24], ...Array.from({ length: 9 }, (_, i): [number, number, number, number] => [Math.cos(i * 0.698) * 0.28, S(i * 0.698) * 0.28, 0, 0.13])], whip);
  const mess = new THREE.Group(); blob(0, [[0, 0.02, 0.5, 0.3], [0.24, 0.12, 0.44, 0.2], [-0.25, 0.1, 0.44, 0.21], [0.1, 0.24, 0.45, 0.2], [-0.12, 0.25, 0.44, 0.18], [0.2, -0.16, 0.5, 0.18], [-0.18, -0.18, 0.5, 0.2], [0.02, -0.32, 0.54, 0.14], [0.36, -0.05, 0.36, 0.13], [-0.37, -0.04, 0.36, 0.14]], mess); mess.visible = false;
  const heap = new THREE.Group(); blob(0, [[0, 0.24, 0, 0.5], [0.34, 0.12, 0.1, 0.32], [-0.34, 0.12, 0.08, 0.33], [0.1, 0.1, 0.36, 0.34], [-0.12, 0.12, -0.34, 0.36], [0.05, 0.55, 0.02, 0.3]], heap); heap.children.forEach((c) => { c.scale.z = 1; }); heap.visible = false;
  const bubble = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), new THREE.MeshPhysicalMaterial({ color: '#bfe6ff', transparent: true, opacity: 0.62, roughness: 0.05, clearcoat: 1, depthWrite: false })); bubble.visible = false;
  const egg = prop(new THREE.Mesh(new THREE.SphereGeometry(0.2, 28, 20).scale(0.85, 1.12, 0.85), new THREE.MeshPhysicalMaterial({ color: '#f2b84b', metalness: 0.85, roughness: 0.22, clearcoat: 0.6 }))); egg.castShadow = true;
  const orbit = prop(new THREE.Group()), stars = Array.from({ length: 5 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: star, transparent: true, depthWrite: false })); s.scale.setScalar(0.3); orbit.add(s); return s; });

  // ---- where things are ----
  const at = (o: THREE.Object3D, out = v()) => o.getWorldPosition(out);
  const A = () => on.santa().anchors, tmp = v(), q = new THREE.Quaternion(), way = v();
  const dir = (o: THREE.Object3D, x: number, y: number, z: number) => way.set(x, y, z).applyQuaternion(o.getWorldQuaternion(q)).clone();
  const gas = (n: number, big = 1) => { const p = at(A().rear), d = dir(A().torso, 0, 0.1, -1); for (let i = 0; i < n; i++) cloud(p.clone().add(v((Math.random() - 0.5) * 0.25, (Math.random() - 0.5) * 0.25, 0)), d.clone().multiplyScalar(0.5 + Math.random() * 0.7).add(v((Math.random() - 0.5) * 0.3, 0.12 + Math.random() * 0.25, 0.25)), GAS[i % 3], 0.3 * big, 1.1 * big, 1.6 + Math.random() * 0.9, 0.6); };
  const poof = (p: THREE.Vector3, n: number, colors: string[], spread: number, size = 0.5, life = 0.9, solid = 0.85) => { for (let i = 0; i < n; i++) { const d = v().randomDirection(); cloud(p.clone().addScaledVector(d, spread * 0.5), d.multiplyScalar(spread).add(v(0, 0.3, 0.2)), colors[i % colors.length], size, size * 1.2, life * (0.7 + Math.random() * 0.6), solid); } };
  const floor = (dx = 0, dz = 0) => { const g = on.santa().group; return v(g.position.x + dx, 0.05, g.position.z + dz); };

  type Cue = [at: number, run: (k: number) => void];
  /** What happens when, in seconds from the start of the move. k is the loudness. */
  const CUES: Record<GagName, Cue[]> = {
    fart: [[0.85, (k) => { snd.fart(k); gas(7); }], [1.05, () => gas(5)], [1.35, () => gas(4)], [1.9, () => on.giggle()]],
    rocket_fart: [[0.35, (k) => snd.fart(k * 0.6, 'stutter')], [0.95, (k) => { snd.fart(k, 'long'); poof(floor(), 12, SMOKE, 1.3, 0.6, 1.3); }], [2.6, (k) => snd.fart(k * 0.35, 'squeaky')], [3.25, (k) => snd.slide(false, k)], [3.84, (k) => { snd.thud(k); poof(floor(), 14, SMOKE, 1.6, 0.55, 1.1); }], [4.1, (k) => { snd.stars(k); on.giggle(); }]],
    burp: [[0.72, (k) => { snd.burp(k); }], [0.9, () => { const m = A().mouth; for (let i = 0; i < 4; i++) cloud(at(m), dir(A().torso, (Math.random() - 0.5) * 0.3, 0.25, 0.8), GAS[i % 3], 0.16, 0.7, 1.3, 0.45); }], [1.7, () => on.giggle()]],
    sneeze: [[0.3, (k) => snd.sneezeUp(k)], [0.95, (k) => snd.sneezeUp(k)], [1.6, (k) => snd.sneezeUp(k * 1.2)], [2.17, (k) => { snd.sneeze(k); const m = at(A().mouth); for (let i = 0; i < 14; i++) cloud(m, dir(A().torso, (Math.random() - 0.5) * 0.9, (Math.random() - 0.4) * 0.5, 1.3 + Math.random()), WHITE[i % 2], 0.12, 0.7, 0.8, 0.5); }], [3.24, (k) => snd.pop(k * 0.5)]],
    hiccups: [0.5, 1.35, 2.05, 3.2].map((t): Cue => [t, (k) => { snd.hic(k); const m = at(A().mouth); for (let i = 0; i < 2; i++) cloud(m, v((Math.random() - 0.5) * 0.4, 0.7 + Math.random() * 0.3, 0.3), '#cfeaff', 0.13, 0.05, 1.5, 0.7); }]),
    belly_jiggle: [0.3, 1.3, 2.3].map((t): Cue => [t, (k) => snd.boing(k)]),
    belly_drum: Array.from({ length: 21 }, (_, i): Cue => [0.3 + i * 0.2, (k) => { if (![5, 13, 14].includes(i)) snd.bongo(i % 4 === 2 || i % 7 === 3, k); }]),
    banana_slip: [[0.95, (k) => { snd.slide(true, k); }], [1.44, (k) => { snd.thud(k * 1.1); poof(floor(0, 0.5), 9, SMOKE, 1.4, 0.45, 0.8); }], [1.7, (k) => { snd.stars(k); on.giggle(); }]],
    inflate: [...[0.3, 0.9, 1.5, 2.1].map((t): Cue => [t, (k) => snd.pump(k)]), [3.3, (k) => snd.raspberry(1.75, k)], [5.15, (k) => { snd.thud(k); poof(floor(), 9, SMOKE, 1.3, 0.45, 0.8); on.giggle(); }]],
    big_head: [[0.3, (k) => { snd.slide(true, k * 0.7); }], [0.65, (k) => snd.boing(k)], [3.12, (k) => { snd.pop(k); poof(at(A().head), 8, WHITE, 1.2, 0.4, 0.6); }]],
    shrink: [[0.25, (k) => snd.slide(false, k)], [1.3, (k) => { snd.hic(k * 0.4); }], [2.2, (k) => snd.hic(k * 0.4)], [3.9, (k) => { snd.pop(k); snd.boing(k * 0.8, 0.05); poof(floor().setY(1), 10, WHITE, 1.6, 0.5, 0.7); }]],
    head_spin: [[0.35, (k) => snd.slide(true, k * 0.6)], [0.9, (k) => snd.slide(true, k * 0.6)], [1.5, (k) => snd.slide(false, k * 0.6)], [2.3, (k) => { snd.stars(k); }]],
    eat_cookie: [...[1.1, 2.3, 3.5].map((t): Cue => [t, (k) => { snd.crunch(k); burst(at(A().mouth), 10, ['#c98a45', '#a96c30', '#4a2614'], 0.9, 0.6); }]), [4.4, (k) => snd.burp(k * 0.35)]],
    pie_in_face: [[0.45, (k) => snd.slide(true, k * 0.6)], [0.95, (k) => { snd.splat(k); burst(at(A().mouth), 26, ['#fffaf0', '#fff2dc'], 2.1, 0.8); on.giggle(); }]],
    snow_on_head: [[0.2, (k) => snd.slide(false, k * 0.7)], [0.75, (k) => { snd.thud(k * 0.8); burst(at(A().head).add(v(0, 0.8, 0)), 26, WHITE, 1.8, 0.6); poof(at(A().head).add(v(0, 0.7, 0)), 8, WHITE, 1.4, 0.45, 0.7); on.giggle(); }], ...[2.2, 2.45, 2.7, 2.95].map((t): Cue => [t, () => burst(at(A().head).add(v(0, 0.7, 0)), 14, WHITE, 2.2, 0.8)])],
    dizzy: [[0.1, (k) => snd.stars(k)], [1.8, (k) => snd.stars(k)]],
    faint: [[1.25, (k) => snd.slide(false, k * 0.7)], [1.72, (k) => { snd.thud(k); poof(floor(0, 0.5), 9, SMOKE, 1.4, 0.45, 0.8); }], [2.1, (k) => snd.stars(k * 0.7)]],
    scratch_bum: [[0.75, (k) => snd.scratch(k)]],
    snore: [...[0.5, 2.4, 4.3].map((t): Cue => [t, (k) => snd.snore(k)]), ...[0.9, 1.7, 2.8, 3.6, 4.7].map((t, i): Cue => [t, () => cloud(at(A().head).add(v(0.95, 0.35, 0.5)), v(0.35, 0.75, 0), '#ffffff', 0.34 + (i % 2) * 0.14, 0.2, 2.1, 1, zed)]), [5.95, (k) => { snd.pop(k); burst(at(A().mouth), 7, ['#cfeaff'], 0.9, 0.4, 0.6); }]],
    shiver: [[0.35, (k) => snd.teeth(k)], ...[0.5, 1.4, 2.3].map((t): Cue => [t, () => cloud(at(A().mouth), dir(A().torso, 0, 0.2, 0.6), '#ffffff', 0.18, 0.6, 1.1, 0.4)])],
    embarrassed: [[0.1, (k) => snd.twang(k)], [1.6, () => on.giggle()]],
    spicy: [[0.6, (k) => snd.hic(k * 0.5)], [1.65, (k) => snd.kettle(k)], [3.05, (k) => snd.fire(k)], [4.3, () => on.giggle()]],
    chicken: [...[0.3, 0.75, 1.2, 1.65, 2.1, 2.55, 3.0].map((t): Cue => [t, (k) => snd.cluck(k)]), [3.45, (k) => snd.cluck(k, true)], [4.85, (k) => { snd.pop(k); poof(egg.position.clone(), 6, WHITE, 0.8, 0.3, 0.6); }], [5.1, (k) => { snd.cluck(k, true); on.giggle(); }]],
    air_guitar: [[0.3, (k) => snd.guitar(k)], [2.4, () => on.giggle()]],
  };

  let id = 0, was = 0, spray = 0, lastWear: string | undefined, undressing: ReturnType<typeof setTimeout> | null = null;
  const smooth = THREE.MathUtils.smoothstep;
  function props(name: string | null, t: number, T: number) {
    const s = on.santa(), a = s.anchors, g = s.group.position;
    banana.visible = name === 'banana_slip' && t < 4.7; if (banana.visible) { const f = THREE.MathUtils.clamp((t - 0.95) / 0.9, 0, 1); banana.position.set(g.x + 0.45 + f * 1.55, 0.02 + S(f * PI) * 1.9, g.z + 0.75); banana.rotation.set(f * 9, 0.4, f * 7); }
    cookie.visible = name === 'eat_cookie' && t > 0.15 && t < 3.55; if (cookie.visible) { const n = t < 1.12 ? 0 : t < 2.32 ? 1 : 2; bites.forEach((b, i) => { b.visible = i === n; }); let near = 0; for (const h of [1.1, 2.3, 3.5]) near = Math.max(near, smooth(t, h - 0.35, h - 0.05) * (1 - smooth(t, h, h + 0.2))); if (cookie.parent !== a.torso) a.torso.add(cookie); cookie.position.set(0, 2.13 + near * 0.13, 1.42 - near * 0.12); cookie.rotation.x = -0.2; cookie.scale.setScalar(Math.min(1, (t - 0.15) * 5) * 1.05); }
    pie.visible = name === 'pie_in_face' && t > 0.42 && t < 1.9; if (pie.visible) { const u = Math.min(1, (t - 0.42) / 0.53), to = at(a.head, tmp); to.z += 0.75; if (u < 1) { pie.position.set(to.x + (1 - u) * 1.6, to.y - (1 - u) * 1.5 + S(u * PI) * 0.7, to.z + (1 - u) * 5.5); pie.rotation.set(0, PI + (1 - u) * 0.4, u * 5); whip.visible = true; } else { const d = t - 0.95; whip.visible = false; pie.position.y -= d * 0.1 + 0.012; pie.position.z += 0.012; pie.rotation.x += 0.05; } }
    mess.visible = name === 'pie_in_face' && t > 0.95 && t < 3.5; if (mess.visible) { if (mess.parent !== a.head) a.head.add(mess); const pop = Math.min(1, (t - 0.95) * 12), go = smooth(t, 2.3, 3.45); mess.scale.set(pop * (1 - go * 0.6), pop * (1 + (t - 0.95) * 0.12) * (1 - go), pop * (1 - go * 0.3)); mess.position.y = -(t - 0.95) * 0.05 - go * 0.15; }
    heap.visible = name === 'snow_on_head' && t > 0.2 && t < 3.3; if (heap.visible) { if (heap.parent !== a.head) a.head.add(heap); const f = Math.min(1, (t - 0.2) / 0.55), go = smooth(t, 2.15, 3.2); heap.position.set(0.05, 0.72 + (1 - f * f) * 3.6, 0); heap.scale.set(1.05 * (1 - go), (1 - go) * (1 - 0.2 * S(Math.min(1, Math.max(0, t - 0.75) * 4) * PI)), 1.05 * (1 - go)); heap.rotation.y = 0; }
    bubble.visible = name === 'snore' && t > 0.6 && t < 5.95; if (bubble.visible) { if (bubble.parent !== a.head) a.head.add(bubble); const r = 0.06 + (0.5 - 0.5 * Math.cos(t * PI / 0.95)) * (0.13 + t * 0.022); bubble.scale.setScalar(r); bubble.position.set(0.07 + r * 0.5, -0.14 - r * 0.3, 0.68 + r * 0.7); }
    egg.visible = name === 'chicken' && t > 4.8; if (egg.visible) { const k = Math.min(1, (t - 4.8) * 6) * (1 - smooth(t, 5.8, 6)); egg.position.set(g.x, 0.22 + Math.abs(S((t - 4.8) * 9)) * 0.2 * Math.max(0, 1 - (t - 4.8) * 1.5), g.z + 0.95); egg.scale.setScalar(Math.max(0.01, k) * 1.15); egg.rotation.z = S(t * 9) * 0.12; } else egg.position.set(g.x, 0.2, g.z + 0.95);
    const see: Partial<Record<string, [number, number]>> = { banana_slip: [1.5, 4.7], dizzy: [0.1, 4], rocket_fart: [4.0, 5.8], faint: [1.9, 4.2], head_spin: [2.2, 3.7], inflate: [5.2, 6.8] }, w = name ? see[name] : undefined;
    orbit.visible = !!w && t > w[0] && t < w[1]; if (orbit.visible) { at(a.head, orbit.position); orbit.position.y += s.flat ? 0.75 : 0.95; stars.forEach((q, i) => { const c = T * 3.4 + i * 1.257; q.position.set(Math.cos(c) * 0.95, S(T * 5 + i) * 0.07, S(c) * 0.5); q.scale.setScalar(0.25 + S(c) * 0.05); }); }
  }
  /** Things that stream rather than pop. */
  function stream(name: string, t: number, dt: number) {
    spray += dt; const step = 0.045, a = A(); if (spray < step) return; spray = 0;
    if (name === 'rocket_fart' && t > 1 && t < 2.3) { const p = at(a.rear); for (let i = 0; i < 2; i++) cloud(p.clone().add(v((Math.random() - 0.5) * 0.4, -0.5, 0)), v((Math.random() - 0.5) * 0.7, -1.4, 0.4), i ? GAS[1] : GAS[0], 0.45, 1.1, 1.5, 0.65); }
    if (name === 'inflate' && t > 3.3 && t < 5) cloud(at(a.mouth), dir(a.torso, (Math.random() - 0.5) * 0.4, 0, 1.6), '#ffffff', 0.14, 0.8, 0.6, 0.5);
    if (name === 'spicy' && t > 1.7 && t < 3.05) for (const s of [-1, 1]) { const p = a.head.localToWorld(tmp.set(s * 0.68, 0.05, 0.05)).clone(); cloud(p, dir(a.head, s * 1.9, 0.5 + Math.random() * 0.3, 0.1), '#ffffff', 0.13, 0.9, 0.7, 0.75); }
    if (name === 'spicy' && t > 3.08 && t < 4.15) for (let i = 0; i < 2; i++) cloud(at(a.mouth), dir(a.torso, (Math.random() - 0.5) * 0.7, (Math.random() - 0.35) * 0.5, 2.6 + Math.random()), FIRE[Math.floor(Math.random() * 3)], 0.16, 1.2, 0.55, 0.85);
  }

  return {
    root,
    /** Something new to wear, or less: a cloud hides the change, then he notices. */
    dressed(o: Outfit, live: boolean) {
      const wear = o.wear ?? 'suit', changed = lastWear !== undefined && lastWear !== wear; lastWear = wear; if (!changed || !live) return;
      const g = on.santa().group.position; for (const y of [0.4, 1.1, 1.8]) poof(v(g.x, y, g.z + 0.6), 13, WHITE, 1.25, 0.75, 1.0, 0.95);
      snd.slide(wear === 'suit', 0.8); snd.pop(0.8);
      if (undressing) clearTimeout(undressing); if (wear === 'boxers') undressing = setTimeout(() => { if (!on.santa().now) on.santa().play('embarrassed', true); }, 900);
    },
    hush() { snd.hush(); if (undressing) clearTimeout(undressing); },
    sounds: snd,
    update(dt: number, T: number) {
      const c = on.santa().now, name = c && c.name in CUES ? c.name as GagName : null;
      if (c && c.id !== id) { id = c.id; was = -0.001; }
      if (c && name) { if (c.t - was < 0.3) for (const [when, run] of CUES[name]) if (when > was && when <= c.t) run(c.loud); was = c.t; stream(name, c.t, dt); }
      props(name, c?.t ?? 0, T);
      for (const q of clouds) if (q.life > 0) { q.life -= dt; const u = 1 - Math.max(0, q.life) / q.full; q.v.multiplyScalar(1 - Math.min(1, dt * 1.9)); q.m.position.addScaledVector(q.v, dt); q.m.scale.setScalar(q.size + q.grow * Math.sqrt(u)); q.m.material.opacity = q.solid * (1 - u * u) * Math.min(1, u * 14 + 0.25); q.m.visible = q.life > 0; }
      let moved = false;
      bits.forEach((b, i) => { if (b.life <= 0) return; moved = true; b.life -= dt; b.v.y -= 6.5 * dt; b.p.addScaledVector(b.v, dt); if (b.p.y < 0.04) { b.p.y = 0.04; b.v.set(b.v.x * 0.5, 0, b.v.z * 0.5); } dummy.position.copy(b.p); dummy.scale.setScalar(b.life > 0 ? Math.min(1, b.life * 4) : 0); dummy.rotation.set(i, T * 3 + i, 0); dummy.updateMatrix(); crumbs.setMatrixAt(i, dummy.matrix); });
      if (moved) crumbs.instanceMatrix.needsUpdate = true;
    },
    dispose() { snd.hush(); root.removeFromParent(); for (const o of [cookie, mess, heap, bubble]) { o.removeFromParent(); disposeTree(o); } disposeTree(root); for (const t of [soft, zed, star]) t.dispose(); },
  };
}
export type Gags = ReturnType<typeof createGags>;
