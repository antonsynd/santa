import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { rng } from '../fluff.ts';
import { add, bake, bow, candyCane, clock, garland, glow, ground, halo, lights, puffs, scatter, sparkle, std, wreath, type Backdrop } from './kit.ts';

type P3 = [number, number, number];

/** A fir made of drooping skirts; the snow version is the same skirts, a little higher and shorter. */
function pine(snow: boolean) {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const R = 1.3 * (1 - i / 6.6), y = 0.55 + i * 0.6, H = 1.0 - i * 0.04, reach = snow ? 0.8 : 1, pts: THREE.Vector2[] = [];
    for (let k = 0; k <= 8; k++) { const u = k / 8; pts.push(new THREE.Vector2(R * reach * u ** 0.8 + 0.001, y + H * (1 - u * reach) ** 1.25 + (snow ? 0.06 : 0))); }
    if (!snow) pts.push(new THREE.Vector2(R * 0.5, y + 0.12));
    else pts.push(new THREE.Vector2(R * reach * 0.94, y + H * (1 - reach) ** 1.25 - 0.03));
    const g = new THREE.LatheGeometry(pts, 40), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), z = p.getZ(k), d = Math.hypot(x, z), a = Math.atan2(z, x), e = (d / R) ** 2, w = Math.sin(a * 8 + i * 1.7) * 0.6 + Math.sin(a * 13 + i) * 0.4;
      const s = 1 + w * (snow ? 0.13 : 0.08) * e; p.setXYZ(k, x * s, p.getY(k) - e * (0.07 + w * 0.06), z * s);
    }
    g.computeVertexNormals(); g.deleteAttribute('uv'); parts.push(g);
  }
  return mergeGeometries(parts)!;
}

export function create(): Backdrop {
  const group = new THREE.Group(), r = rng(12), ticks: ((t: number, flicker: number) => void)[] = [];
  const snowMat = () => sparkle(new THREE.MeshPhysicalMaterial({ color: '#c8d6f0', roughness: 0.85, sheen: 0.7, sheenColor: new THREE.Color('#a9c8ff'), sheenRoughness: 0.5 }));
  const land = ground('#c3d2ec', 0.55); (land.material as THREE.Material).dispose(); const snow = snowMat(); land.material = snow; group.add(land);
  const cap = std('#dbe6fa', 0.9);

  // drifts: at the houses, round the lamps and along the edges of the picture
  const drifts: { p: P3; s: P3; r: number }[] = [];
  for (const [x, z, w, h] of [[-4.7, -3.3, 0.9, 0.22], [4.7, -3.3, 0.95, 0.24], [-6.2, -2.2, 2.2, 0.62], [6.4, -2.4, 2.4, 0.7], [-7.6, -7.4, 3, 0.7], [-2.2, -11.6, 2.6, 0.5], [3.4, -9.6, 2.6, 0.5], [8.4, -7.8, 3, 0.8], [0.5, -7.6, 3.4, 0.4], [-5.2, 1.6, 1.6, 0.42], [5.4, 1.4, 1.8, 0.46]]) drifts.push({ p: [x, -0.08, z], s: [w, h, w * 0.6], r: r() * 0.8 - 0.4 });
  group.add(scatter(new THREE.SphereGeometry(1, 40, 20), snow, drifts));

  // forest, thinner in front of the moon
  const trees: { p: P3; s: number; r: number; c?: string }[] = [], tones = ['#ffffff', '#d5e8dc', '#b9d6d6', '#e2efcf'];
  for (let i = 0; i < 130; i++) {
    const a = (r() - 0.5) * 2.5, d = 19 + r() * 32, x = Math.sin(a) * d; if (Math.abs(a + 0.18) < 0.06 && d < 40) continue;
    trees.push({ p: [x, -0.3, -Math.cos(a) * d + 2], s: 0.75 + r() * 0.95, r: r() * 6, c: tones[i % 4] });
  }
  trees.push({ p: [-7.7, -0.1, -4.2], s: 1.3, r: 1 }, { p: [7.9, -0.1, -5], s: 1.4, r: 2 }, { p: [-5.0, -0.1, -7.6], s: 0.72, r: 3 }, { p: [1.4, -0.1, -9.6], s: 0.62, r: 4 }, { p: [-0.9, -0.1, -12], s: 0.95, r: 4 }, { p: [5.4, -0.1, -8.6], s: 0.66, r: 5 });
  group.add(scatter(pine(false), std('#2a6a4e', 0.95), trees), scatter(pine(true), cap, trees));
  // the near ones are dressed
  const twinkle = ['#ffd58a', '#ff6a5a', '#7fd0ff', '#ffa8dc'].map((c) => glow(c, 3));
  for (const f of trees.slice(-6)) for (let i = 0; i < 34; i++) { const u = i / 34, tier = Math.min(5, Math.floor(u * 6)), a = i * 2.4, R = 1.3 * (1 - tier / 6.6) * 0.97; add(group, new THREE.SphereGeometry(0.045, 8, 6), twinkle[i % 4], f.p[0] + Math.sin(a) * R * f.s, f.p[1] + (0.55 + tier * 0.6) * f.s, f.p[2] + Math.cos(a) * R * f.s, false); }
  ticks.push((t, f) => twinkle.forEach((m, i) => { m.emissiveIntensity = (2.3 + Math.sin(t * 1.9 + i * 1.8) * 1.5) * (1 - f * Math.random()); }));

  // cottages, no two the same
  const windows = glow('#ffb347', 1.9), trim = std('#f2e6d2', 0.8), wood = std('#4b2c20', 0.85), ice = new THREE.MeshPhysicalMaterial({ color: '#dcebff', roughness: 0.12, transparent: true, opacity: 0.75 });
  const eave = ['#ff5a4a', '#ffd04a', '#5fe08f', '#5fb4ff'].map((c) => glow(c, 3));
  ticks.push((t, f) => { eave.forEach((m, i) => { m.emissiveIntensity = (2 + Math.sin(t * 2.2 + i * 1.57) * 1.4) * (1 - f * Math.random()); }); windows.emissiveIntensity = 1.9 + Math.sin(t * 3) * 0.12 - f * Math.random() * 1.5; });
  const smoke: { m: THREE.Sprite; k: number; x: number; y: number; z: number }[] = [];
  const HOUSES = [ // x, z, turn, size, wall, roof height, door
    [-6.5, -9.4, 0.5, 1.05, '#8f3f34', 1.7, '#1f5a40'], [-2.7, -14.2, 0.15, 1.12, '#80603f', 2.1, '#a3222e'], [3.5, -11.8, -0.22, 0.98, '#3f6a68', 1.6, '#a3222e'],
    [7.5, -9.8, -0.5, 1.12, '#a3583a', 1.95, '#1f5a40'], [12.4, -14, -0.6, 1.2, '#6d4a5c', 1.8, '#c98a2c'], [-12, -13.2, 0.6, 1.15, '#5a6b4a', 1.7, '#a3222e'],
  ] as const;
  HOUSES.forEach(([x, z, rot, s, wall, H, door], i) => {
    const h = new THREE.Group(); h.position.set(x, -0.05, z); h.rotation.y = rot; h.scale.setScalar(s); group.add(h);
    add(h, new THREE.BoxGeometry(2.7, 1.9, 2.4), std(wall, 0.9), 0, 0.95, 0);
    for (const s2 of [-1, 1]) add(h, new RoundedBoxGeometry(0.16, 1.95, 0.16, 2, 0.03), trim, s2 * 1.33, 0.95, 1.2);
    // gable in front, thick snow on top
    const tri = new THREE.Shape([new THREE.Vector2(-1.42, 0), new THREE.Vector2(1.42, 0), new THREE.Vector2(0, H * 0.86)]);
    add(h, new THREE.ExtrudeGeometry(tri, { depth: 2.4, bevelEnabled: false }), std(wall, 0.9), 0, 1.85, -1.2);
    const w = 1.95, t = 0.2, slab = new THREE.Shape(); slab.moveTo(-w, -0.18); slab.lineTo(0, H); slab.lineTo(w, -0.18); slab.lineTo(w, -0.18 + t); slab.quadraticCurveTo(0.3, H + t * 0.9, 0, H + t * 1.35); slab.quadraticCurveTo(-0.3, H + t * 0.9, -w, -0.18 + t); slab.closePath();
    add(h, new THREE.ExtrudeGeometry(slab, { depth: 2.9, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.1, bevelSegments: 5, curveSegments: 12 }), cap, 0, 1.85, -1.4);
    for (let k = 0; k < 26; k++) { const u = (k / 25) * 2 - 1, ex = u * w * 0.98, ey = 1.85 + (1 - Math.abs(u)) * (H + 0.18) - 0.2; add(h, new THREE.SphereGeometry(0.052, 8, 6), eave[k % 4], ex, ey, 1.6, false); if (k % 2) { const l = 0.1 + r() * 0.24; const c = add(h, new THREE.ConeGeometry(0.026, l, 6), ice, ex, ey - 0.02 - l / 2, 1.5, false); c.rotation.x = Math.PI; } }
    add(h, new RoundedBoxGeometry(0.44, 1.5, 0.44, 2, 0.04), std('#74463a', 0.95), 0.9, H + 1.2, -0.2); add(h, new THREE.SphereGeometry(0.34, 20, 10), cap, 0.9, H + 1.95, -0.2).scale.y = 0.45;
    for (const wx of [-0.82, 0.82]) {
      add(h, new RoundedBoxGeometry(0.72, 0.8, 0.08, 2, 0.03), trim, wx, 1.08, 1.21);
      for (const [a, b] of [[-0.145, -0.165], [0.145, -0.165], [-0.145, 0.165], [0.145, 0.165]]) add(h, new THREE.BoxGeometry(0.25, 0.29, 0.06), windows, wx + a, 1.08 + b, 1.235, false);
      add(h, new RoundedBoxGeometry(0.84, 0.1, 0.2, 2, 0.03), cap, wx, 0.67, 1.28);
      halo(h, '#ffab4a', 2.1, 0.17, wx, 1.05, 1.5);
    }
    add(h, new THREE.CircleGeometry(0.2, 24), windows, 0, 2.4, 1.215, false); add(h, new THREE.TorusGeometry(0.21, 0.045, 8, 28), trim, 0, 2.4, 1.22);
    add(h, new RoundedBoxGeometry(0.66, 1.24, 0.1, 2, 0.03), trim, 0, 0.6, 1.2); add(h, new RoundedBoxGeometry(0.52, 1.12, 0.1, 2, 0.03), std(door, 0.6), 0, 0.56, 1.24);
    if (i < 4) ticks.push(wreath(h, 0.17, 0, 0.8, 1.33).update); else add(h, new THREE.TorusGeometry(0.15, 0.05, 8, 20), std('#2f8a52'), 0, 0.82, 1.32);
    if (i < 4 && i !== 1) { const l = new THREE.PointLight('#ffa24a', 2.6, 6.5, 1.5); l.position.set(0, 0.9, 2.3); h.add(l); }
    if (i % 2 === 0 || i === 3) puffs(9, '#b9c8e6', 0.18).forEach((m, k) => { group.add(m); smoke.push({ m, k: k / 9, x: x + 0.9 * s * Math.cos(rot), y: (H + 2.2) * s, z: z - 0.9 * s * Math.sin(rot) }); });
  });
  ticks.push((t) => { for (const s of smoke) { const k = (s.k + t * 0.06) % 1; s.m.position.set(s.x + Math.sin(t * 0.5 + s.k * 9) * 0.15 + k * 0.9, s.y + k * 2.6, s.z); s.m.scale.setScalar(0.35 + k * 1.7); s.m.material.opacity = 0.2 * Math.sin(Math.min(1, k * 1.1) * Math.PI); } });

  // street lamps: a glass lantern on a dressed post
  const iron = std('#18222e', 0.42, { metalness: 0.7 }), flame = glow('#ffc46a', 2.6), glass = new THREE.MeshBasicMaterial({ color: '#ffb860', transparent: true, opacity: 0.3, depthWrite: false });
  for (const x of [-4.6, 4.6]) {
    const p = new THREE.Group(); p.position.set(x, 0, -3.2); group.add(p);
    add(p, new THREE.CylinderGeometry(0.17, 0.23, 0.32, 16), iron, 0, 0.16, 0); add(p, new THREE.CylinderGeometry(0.05, 0.075, 3.1, 14), iron, 0, 1.6, 0);
    for (const y of [0.4, 2.3, 3.06]) add(p, new THREE.SphereGeometry(0.095, 16, 10), iron, 0, y, 0).scale.y = 0.6;
    add(p, new THREE.CylinderGeometry(0.21, 0.13, 0.08, 6), iron, 0, 3.16, 0); add(p, new THREE.CylinderGeometry(0.235, 0.17, 0.5, 6), glass, 0, 3.44, 0, false); add(p, new THREE.CapsuleGeometry(0.075, 0.16, 6, 14), flame, 0, 3.42, 0, false);
    for (let k = 0; k < 6; k++) { const a = k * 1.047 + 0.52; add(p, new THREE.CylinderGeometry(0.012, 0.012, 0.52, 6), iron, Math.sin(a) * 0.2, 3.44, Math.cos(a) * 0.2, false); }
    add(p, new THREE.ConeGeometry(0.33, 0.24, 6), iron, 0, 3.81, 0); add(p, new THREE.SphereGeometry(0.27, 24, 12), cap, 0, 3.86, 0).scale.y = 0.55; add(p, new THREE.SphereGeometry(0.05, 12, 8), iron, 0, 4.04, 0);
    halo(p, '#ffb45a', 2.6, 0.5, 0, 3.42, 0.1);
    const g = garland(Array.from({ length: 22 }, (_, i) => [Math.sin(i * 0.9) * 0.11, 0.55 + i * 0.075, Math.cos(i * 0.9) * 0.11] as P3), 0.065); p.add(g.group); ticks.push(g.update); bow(p, 0.42, 0, 2.55, 0.14);
    const l = new THREE.PointLight('#ffb050', 13, 9, 1.6); l.position.set(0, 2.7, 1.1); p.add(l);
  }
  const bulbs = lights([[-4.6, 3.75, -3.2], [-2.3, 4.3, -3.4], [0, 4.68, -3.5], [2.3, 4.3, -3.4], [4.6, 3.75, -3.2]], 34); group.add(bulbs.group); ticks.push(bulbs.update);

  // Santa's sleigh, parked and loaded
  const sleigh = new THREE.Group(); sleigh.position.set(5.75, 0.02, -4.9); sleigh.rotation.y = -0.45; group.add(sleigh);
  const red = new THREE.MeshPhysicalMaterial({ color: '#a80f20', roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.2 }), gold = std('#e2a93c', 0.28, { metalness: 0.85 });
  const side = new THREE.Shape(); side.moveTo(-1.1, 0.35); side.lineTo(0.75, 0.35); side.bezierCurveTo(1.25, 0.4, 1.3, 0.95, 1.02, 1.12); side.bezierCurveTo(0.8, 0.72, 0.45, 0.72, 0.1, 0.78); side.bezierCurveTo(-0.4, 0.85, -0.65, 1.1, -0.85, 1.5); side.bezierCurveTo(-1.25, 1.62, -1.35, 0.8, -1.1, 0.35);
  add(sleigh, new THREE.ExtrudeGeometry(side, { depth: 0.9, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 5, curveSegments: 20 }), red, 0, 0, -0.45);
  for (const z of [-0.42, 0.42]) { const c = new THREE.CatmullRomCurve3(([[-1.35, 0.1], [-0.4, 0.06], [0.9, 0.06], [1.4, 0.2], [1.55, 0.55], [1.35, 0.72]] as const).map(([a, b]) => new THREE.Vector3(a, b, z))); add(sleigh, new THREE.TubeGeometry(c, 50, 0.035, 10), gold); for (const x of [-0.8, 0.1, 0.8]) add(sleigh, new THREE.CylinderGeometry(0.025, 0.025, 0.32, 8), gold, x, 0.2, z); }
  const swirl = add(sleigh, new THREE.TorusGeometry(0.17, 0.024, 8, 30, 5), gold, -0.72, 0.85, 0.53); swirl.rotation.z = 0.6; add(sleigh, new THREE.TorusGeometry(0.11, 0.02, 8, 30, 5), gold, 0.7, 0.62, 0.53);
  add(sleigh, new THREE.SphereGeometry(0.5, 28, 20), std('#7a4e2c', 1), -0.35, 1.2, 0).scale.set(1, 1.05, 0.8);
  ([['#1f7a4a', 0.2, 1.06, 0.3], ['#f0b63c', -0.1, 1.62, 0.34], ['#2f6fc4', -0.62, 1.66, 0.3]] as const).forEach(([c, x, y, q], i) => { const b = add(sleigh, new RoundedBoxGeometry(q, q, q, 3, 0.03), std(c, 0.45), x, y, 0.1); b.rotation.set(0.2 * i, 0.5 + i, 0.15); add(b, new THREE.BoxGeometry(q * 1.03, q * 1.03, q * 0.18), std('#f7efe2', 0.4)); });

  for (const [x, z, h, a] of [[-3.55, -3.9, 1.25, 0.3], [3.45, -4.1, 1.25, 2.8], [-5.35, 0.5, 1.05, 0.2], [5.5, 0.35, 1.05, 2.9]] as const) candyCane(group, h, x, 0, z, a);

  // moon, hills, and now and then somebody crossing the sky
  add(group, new THREE.SphereGeometry(3.3, 40, 30), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff1d0').multiplyScalar(1.15), fog: false }), -15.8, 17.2, -88, false); halo(group, '#ffe6b0', 30, 0.55, -15.8, 17.2, -89);
  const hills: { p: P3; s: P3; r: number }[] = [];
  for (let i = 0; i < 16; i++) hills.push({ p: [(i - 7.5) * 11 + r() * 4, -5, -62 - r() * 14], s: [16 + r() * 7, 9 + r() * 5, 11], r: r() * 6 });
  group.add(scatter(new THREE.SphereGeometry(1, 28, 16), std('#9db4dd', 1), hills));
  const flight = new THREE.Group(), dark = new THREE.MeshBasicMaterial({ color: '#141a33', fog: false }), nose = glow('#ff3a2a', 6); group.add(flight);
  for (let i = 0; i < 5; i++) { const d = new THREE.Group(); d.position.x = i * 1.5; flight.add(d); add(d, new THREE.CapsuleGeometry(0.2, 0.55, 4, 10), dark, 0, 0, 0, false).rotation.z = 1.5; add(d, new THREE.CapsuleGeometry(0.1, 0.4, 4, 8), dark, 0.42, 0.3, 0, false).rotation.z = -0.5; add(d, new THREE.SphereGeometry(0.16, 10, 8), dark, 0.6, 0.55, 0, false); for (const s of [-1, 1]) add(d, new THREE.CylinderGeometry(0.02, 0.03, 0.5, 5), dark, 0.5, 0.9, s * 0.1, false).rotation.z = s * 0.4; for (const q of [-0.35, -0.2, 0.25, 0.4]) add(d, new THREE.CylinderGeometry(0.035, 0.03, 0.55, 5), dark, q, -0.38, 0, false).rotation.z = q * 1.6; if (i === 4) { add(d, new THREE.SphereGeometry(0.09, 10, 8), nose, 0.78, 0.55, 0, false); } }
  const s2 = add(flight, new THREE.ExtrudeGeometry(side, { depth: 0.5, bevelEnabled: false }), dark, -2.2, -0.8, -0.2, false); s2.scale.setScalar(1.1); add(flight, new THREE.SphereGeometry(0.42, 12, 10), dark, -2.3, 0.6, 0, false); add(flight, new THREE.ConeGeometry(0.22, 0.6, 10), dark, -2.25, 1.2, 0, false);
  const trail = Array.from({ length: 26 }, (_, i) => halo(group, i % 2 ? '#ffd98a' : '#fff4d8', 0.7, 0.75));
  ticks.push((t) => {
    const k = ((t + 27) % 46) / 13; flight.visible = k < 1; const x = -36 + k * 72, y = 12.5 + Math.sin(k * 3.14) * 4.2;
    flight.position.set(x, y, -66); flight.rotation.z = Math.cos(k * 3.14) * 0.2; flight.children.forEach((c, i) => { if (i < 5) c.position.y = Math.sin(t * 5 + i) * 0.12; });
    trail.forEach((s, i) => { const b = k - 0.05 - i * 0.008; s.visible = k < 1.25 && b > 0 && b < 1; s.position.set(-36 + b * 72, 12.2 + Math.sin(b * 3.14) * 4.2 - i * 0.05 + Math.sin(i * 7) * 0.3, -66); s.scale.setScalar((0.9 - i * 0.03) * (0.6 + 0.6 * Math.abs(Math.sin(t * 6 + i * 2)))); });
  });

  bake(group, [flight]);
  return { group, look: { aurora: 1 }, update(_dt, t, flicker) { clock.value = t; for (const f of ticks) f(t, flicker); } };
}
