import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { PropItem, PropName, SpotName } from '../shared/types.ts';
import { add, bake, glow, halo, puffs, std } from './backdrops/kit.ts';
import { disposeTree, rng } from './fluff.ts';

const SPOT: Record<SpotName, [number, number, number]> = {
  left: [-2.75, 0, -0.9], right: [2.75, 0, -0.9], front_left: [-2.0, 0, 0.7], front_right: [2.0, 0, 0.7], back_left: [-3.7, 0, -2.3], back_right: [3.7, 0, -2.3], above: [0, 4.05, -1.7],
};
type Tick = (t: number) => void;
const V = THREE.Vector2;

const BUILD: Record<PropName, (g: THREE.Group) => Tick | void> = {
  tree(g) {
    const r = rng(5), green = std('#2a8a55', 0.85), leaf = new THREE.ConeGeometry(0.021, 0.3, 4);
    leaf.translate(0, 0.15, 0);
    add(g, new THREE.CylinderGeometry(0.13, 0.17, 0.5, 12), std('#5d3a22'), 0, 0.25, 0);
    const at = (u: number, a: number, k = 1) => new THREE.Vector3(Math.sin(a) * (1 - u) * 1.05 * k, 0.4 + u * 2.6, Math.cos(a) * (1 - u) * 1.05 * k);
    add(g, new THREE.ConeGeometry(0.92, 2.6, 24), std('#134a2e', 1), 0, 1.7, 0);
    const n = 7000, im = new THREE.InstancedMesh(leaf, green, n), d = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    for (let i = 0; i < n; i++) { const u = 1 - Math.sqrt(r()), a = r() * 6.283, tier = 1.06 - 0.24 * ((u * 7) % 1); d.position.copy(at(u, a, tier * 0.86)); d.quaternion.setFromUnitVectors(up, new THREE.Vector3(Math.sin(a) + (r() - 0.5) * 0.9, -0.35 + r() * 0.75, Math.cos(a) + (r() - 0.5) * 0.9).normalize()); d.scale.setScalar(0.75 + r() * 0.6); d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, c.setHSL(0.36 + r() * 0.06, 0.45, 0.4 + r() * 0.55)); }
    im.castShadow = im.receiveShadow = true; g.add(im);
    const cap = std('#d9a441', 0.3, { metalness: 0.8 });
    const mats = ['#ff5a45', '#ffd68a', '#ffd68a', '#7fc4ff'].map((x) => glow(x, 3));
    for (let i = 0; i < 110; i++) { const u = i / 112; const p = at(u, i * 0.52, 1.12); add(g, new THREE.SphereGeometry(0.036, 10, 8), mats[i % 4], p.x, p.y, p.z, false); }
    // a gold ribbon winding up the tree
    const wind = new THREE.CatmullRomCurve3(Array.from({ length: 70 }, (_, i) => at(0.03 + i / 76, i * 0.42 + 1, 1.1 + Math.sin(i * 1.4) * 0.03))), band = new THREE.TubeGeometry(wind, 420, 0.03, 6); { const q = band.attributes.position; for (let i = 0; i < q.count; i++) { const m2 = wind.getPointAt(Math.min(1, Math.floor(i / 7) / 420)); q.setY(i, m2.y + (q.getY(i) - m2.y) * 1.7); } band.computeVertexNormals(); }
    add(g, band, std('#d9a441', 0.32, { metalness: 0.75, emissive: '#6a4310', emissiveIntensity: 0.5 }));
    const balls = ['#c2182b', '#e8ad3a', '#f5e6ce', '#8f1530'].map((x) => new THREE.MeshPhysicalMaterial({ color: x, roughness: 0.2, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08 }));
    for (let i = 0; i < 46; i++) { const p = at(0.03 + (i / 46) * 0.84, i * 2.4, 1.1), s = 0.075 + r() * 0.05; add(g, new THREE.SphereGeometry(s, 22, 16), balls[i % 4], p.x, p.y - 0.03, p.z); add(g, new THREE.CylinderGeometry(0.018, 0.022, 0.03, 8), cap, p.x, p.y - 0.03 + s, p.z); }
    halo(g, '#ffd98a', 1.7, 0.32, 0, 3.15, 0.1);
    const star = new THREE.Shape(Array.from({ length: 10 }, (_, i) => new V(Math.sin(i * 0.6283) * (i % 2 ? 0.11 : 0.25), Math.cos(i * 0.6283) * (i % 2 ? 0.11 : 0.25))));
    const s = add(g, new THREE.ExtrudeGeometry(star, { depth: 0.05, bevelSize: 0.02, bevelThickness: 0.03 }), glow('#ffd35c', 1.9), 0, 3.15, 0, false);
    bake(g, [s]);
    return (t) => { s.rotation.y = Math.sin(t) * 0.5; mats.forEach((m, i) => { m.emissiveIntensity = 2 + Math.sin(t * 3 + i * 1.6) * 1.6; }); };
  },
  presents(g) {
    const box = (x: number, y: number, z: number, w: number, h: number, c: string, rib: string, ry: number) => {
      const o = new THREE.Group(); o.position.set(x, y + h / 2, z); o.rotation.y = ry; g.add(o);
      add(o, new RoundedBoxGeometry(w, h, w, 3, 0.03), std(c, 0.45)); const m = std(rib, 0.25, { metalness: 0.3 });
      add(o, new THREE.BoxGeometry(w * 1.02, h * 1.02, w * 0.16), m); add(o, new THREE.BoxGeometry(w * 0.16, h * 1.02, w * 1.02), m);
      for (const s of [-1, 1]) { const b = add(o, new THREE.TorusGeometry(w * 0.16, w * 0.045, 10, 24), m, s * w * 0.15, h / 2 + w * 0.1, 0); b.rotation.set(0.3, 0.5 * s, s * 0.6); b.scale.y = 0.7; }
    };
    box(0, 0, 0, 0.62, 0.5, '#c8202f', '#ffd98a', 0.3); box(0.55, 0, 0.25, 0.42, 0.36, '#1f7a4a', '#f4efe4', -0.4); box(-0.08, 0.5, 0, 0.4, 0.3, '#2f6fc4', '#ffffff', 0.9); box(-0.58, 0, 0.2, 0.36, 0.44, '#f0b63c', '#c8202f', 0.2);
    bake(g);
  },
  snowman(g) {
    const snow = std('#f6f9ff', 0.95), coal = std('#15171c', 0.6);
    add(g, new THREE.SphereGeometry(0.62, 36, 28), snow, 0, 0.55, 0); add(g, new THREE.SphereGeometry(0.44, 36, 28), snow, 0, 1.33, 0);
    const h = new THREE.Group(); h.position.y = 1.92; g.add(h);
    add(h, new THREE.SphereGeometry(0.32, 32, 24), snow);
    const nose = add(h, new THREE.ConeGeometry(0.055, 0.38, 14), std('#ff8a2a', 0.6), 0, 0, 0.46); nose.rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) { add(h, new THREE.SphereGeometry(0.04, 14, 10), coal, s * 0.11, 0.09, 0.29); const a = add(g, new THREE.CylinderGeometry(0.018, 0.03, 0.85, 8), std('#5b3a22'), s * 0.72, 1.5, 0); a.rotation.z = -s * 1.05; }
    for (let i = 0; i < 5; i++) add(h, new THREE.SphereGeometry(0.02, 8, 8), coal, (i - 2) * 0.055, -0.11 + Math.abs(i - 2) * 0.02, 0.3);
    for (let i = 0; i < 3; i++) add(g, new THREE.SphereGeometry(0.04, 12, 10), coal, 0, 1.15 + i * 0.17, 0.43);
    const sc = add(g, new THREE.TorusGeometry(0.31, 0.09, 12, 36), std('#c8202f', 1), 0, 1.68, 0); sc.rotation.x = Math.PI / 2; add(g, new RoundedBoxGeometry(0.17, 0.55, 0.07, 3, 0.03), std('#c8202f', 1), 0.17, 1.4, 0.4).rotation.x = -0.2;
    add(h, new THREE.CylinderGeometry(0.36, 0.36, 0.045, 32), coal, 0, 0.25, 0); add(h, new THREE.CylinderGeometry(0.22, 0.24, 0.36, 32), coal, 0, 0.45, 0); add(h, new THREE.CylinderGeometry(0.245, 0.245, 0.07, 32), std('#c8202f'), 0, 0.32, 0);
    return (t) => { h.rotation.z = Math.sin(t * 1.6) * 0.09; h.rotation.y = Math.sin(t * 0.7) * 0.3; };
  },
  lanterns(g) {
    const paper = glow('#ff2f22', 1.2), gold = std('#e6b04a', 0.3, { metalness: 0.9 }), all: THREE.Group[] = [];
    [[-0.5, 2.7, 0], [0.42, 3.15, -0.2], [0.1, 2.0, 0.2]].forEach(([x, y, z]) => { const o = new THREE.Group(); o.position.set(x, y, z); g.add(o); all.push(o); add(o, new THREE.SphereGeometry(0.34, 28, 20), paper, 0, 0, 0, false).scale.y = 0.85; for (let i = 0; i < 6; i++) { const q = add(o, new THREE.TorusGeometry(0.343, 0.008, 6, 40), gold, 0, 0, 0, false); q.rotation.y = i * 0.5236; q.scale.y = 0.85; } for (const s of [-1, 1]) add(o, new THREE.CylinderGeometry(0.14, 0.14, 0.08, 20), gold, 0, s * 0.29, 0); add(o, new THREE.CylinderGeometry(0.02, 0.06, 0.42, 10), std('#d8262a'), 0, -0.55, 0); add(o, new THREE.CylinderGeometry(0.006, 0.006, 3, 4), gold, 0, 1.8, 0, false); });
    return (t) => { all.forEach((o, i) => { o.rotation.z = Math.sin(t * 1.3 + i) * 0.08; o.position.y += Math.sin(t * 1.1 + i * 2) * 0.0007; }); paper.emissiveIntensity = 1.2 + Math.sin(t * 5) * 0.08; };
  },
  duck(g) {
    const y = std('#ffc928', 0.28), o = new THREE.Group(); g.add(o);
    const b = add(o, new THREE.SphereGeometry(0.62, 40, 30), y, 0, 0.5, 0); b.scale.set(0.95, 0.75, 1.2);
    const tail = add(o, new THREE.ConeGeometry(0.24, 0.5, 20), y, 0, 0.78, -0.72); tail.rotation.x = -0.9;
    for (const s of [-1, 1]) { const w = add(o, new THREE.SphereGeometry(0.34, 24, 18), std('#ffbd14', 0.3), s * 0.54, 0.56, -0.05); w.scale.set(0.32, 0.65, 1.1); w.rotation.x = 0.25; add(o, new THREE.SphereGeometry(0.055, 16, 12), std('#101216', 0.1), s * 0.19, 1.36, 0.72); add(o, new THREE.SphereGeometry(0.018, 8, 8), glow('#ffffff', 1), s * 0.2, 1.385, 0.77, false); }
    add(o, new THREE.SphereGeometry(0.42, 36, 28), y, 0, 1.25, 0.4); add(o, new THREE.SphereGeometry(0.17, 24, 16), std('#ff7a1f', 0.35), 0, 1.17, 0.82).scale.set(1.15, 0.42, 1);
    add(o, new THREE.ConeGeometry(0.27, 0.5, 28), std('#c8202f', 0.9), 0, 1.78, 0.36).rotation.x = -0.12; add(o, new THREE.TorusGeometry(0.26, 0.065, 12, 30), std('#fff', 1), 0, 1.56, 0.37).rotation.x = Math.PI / 2 - 0.12; add(o, new THREE.SphereGeometry(0.08, 14, 12), std('#fff', 1), 0, 2.05, 0.33);
    return (t) => { o.rotation.z = Math.sin(t * 2.4) * 0.09; o.position.y = Math.abs(Math.sin(t * 2.4)) * 0.07; };
  },
  dumplings(g) {
    const bam = std('#d2a466', 0.75), rim = std('#b98344', 0.7), dough = new THREE.MeshPhysicalMaterial({ color: '#f8efe0', roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4 });
    const pots = puffs(9, '#ffffff', 0.1); g.add(...pots);
    for (let k = 0; k < 2; k++) { const y = 0.2 + k * 0.36; add(g, new THREE.CylinderGeometry(0.72, 0.72, 0.3, 48, 1, true), new THREE.MeshStandardMaterial({ color: '#d2a466', roughness: 0.75, side: THREE.DoubleSide }), 0, y, 0); add(g, new THREE.CylinderGeometry(0.7, 0.7, 0.04, 40), bam, 0, y - 0.1, 0); for (const s of [-1, 1]) add(g, new THREE.TorusGeometry(0.73, 0.03, 8, 48), rim, 0, y + s * 0.14, 0).rotation.x = Math.PI / 2; }
    const pts: [number, number][] = [[0, 0]]; for (let i = 0; i < 6; i++) pts.push([Math.sin(i * 1.047) * 0.43, Math.cos(i * 1.047) * 0.43]);
    pts.forEach(([x, z]) => { const dg = new THREE.SphereGeometry(0.2, 40, 24), p = dg.attributes.position; for (let i = 0; i < p.count; i++) { const Y = p.getY(i), u = Math.max(0, Y / 0.2), a = Math.atan2(p.getZ(i), p.getX(i)), s = 1 + Math.sin(a * 14) * 0.07 * u; p.setXYZ(i, p.getX(i) * s, Y * 0.72 + u ** 6 * 0.05, p.getZ(i) * s); } dg.computeVertexNormals(); add(g, dg, dough, x, 0.66, z); });
    return (t) => pots.forEach((m, i) => { const k = (t * 0.22 + i / 9) % 1; m.position.set(Math.sin(i * 2.4 + t * 0.6) * 0.35, 0.85 + k * 1.5, Math.cos(i * 2.4) * 0.3); m.scale.setScalar(Math.sin(k * Math.PI) * (0.5 + k * 1.1) + 0.001); });
  },
  disco_ball(g) {
    const o = new THREE.Group(); o.position.y = 0.2; g.add(o);
    const n = 700, tile = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.06, 0.012), new THREE.MeshStandardMaterial({ color: '#fff', metalness: 1, roughness: 0.06, envMapIntensity: 4, emissive: '#8899bb', emissiveIntensity: 0.25 }), n), d = new THREE.Object3D(), c = new THREE.Color();
    for (let i = 0; i < n; i++) { const y = 1 - ((i + 0.5) / n) * 2, a = i * 2.39996, q = Math.sqrt(1 - y * y); d.position.set(Math.cos(a) * q, y, Math.sin(a) * q).multiplyScalar(0.46); d.lookAt(d.position.clone().multiplyScalar(2)); d.updateMatrix(); tile.setMatrixAt(i, d.matrix); tile.setColorAt(i, c.setHSL((i * 0.13) % 1, 0.35, 0.78)); }
    o.add(tile); add(o, new THREE.SphereGeometry(0.445, 32, 24), std('#5a6072', 0.3, { metalness: 0.9 })); add(g, new THREE.CylinderGeometry(0.014, 0.014, 5, 6), std('#888'), 0, 3, 0, false);
    const spots = ['#ff3f7a', '#3fb8ff', '#ffd23f', '#6bff8a'].map((x, i) => { const s = new THREE.SpotLight(x, 90, 16, 0.24, 0.45, 1.4); s.position.set(0, 0.3, 0.6); g.add(s, s.target); return { s, i }; });
    return (t) => { o.rotation.y = t * 0.8; for (const { s, i } of spots) s.target.position.set(Math.sin(t * 0.9 + i * 1.57) * 4, -4, 1.4 + Math.cos(t * 0.7 + i * 1.57) * 2.6); };
  },
  candy_canes(g) {
    const r = std('#d8202f', 0.25), w = std('#fffaf2', 0.25);
    [[-0.35, 0, 0.12, 1], [0.35, 0.1, -0.15, 1.2]].forEach(([x, z, tilt, s]) => { const o = new THREE.Group(); o.position.set(x, 0, z); o.rotation.z = tilt; o.scale.setScalar(s); g.add(o); const c = new THREE.CatmullRomCurve3([[0, -0.1], [0, 0.6], [0, 1.25], [0.08, 1.52], [0.3, 1.62], [0.52, 1.5], [0.58, 1.25]].map(([a, b]) => new THREE.Vector3(a, b, 0))); const N = 22; for (let i = 0; i < N; i++) { const pts = [0, 0.5, 1].map((k) => c.getPointAt((i + k) / N)); add(o, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 6, 0.095, 18), i % 2 ? r : w); } for (const u of [0, 1]) { const p = c.getPointAt(u); add(o, new THREE.SphereGeometry(0.095, 18, 14), u ? r : w, p.x, p.y, 0); } });
    bake(g);
  },
  gingerbread(g) {
    const o = new THREE.Group(); o.position.y = 0.75; g.add(o); const m = std('#a8622c', 0.85), ice = std('#fff6ea', 0.6);
    add(o, new THREE.SphereGeometry(0.36, 32, 24), m, 0, 0.75, 0).scale.z = 0.45; add(o, new THREE.CapsuleGeometry(0.27, 0.4, 10, 28), m, 0, 0.12, 0).scale.z = 0.55;
    const limb = (x: number, y: number, rz: number) => { const p = new THREE.Group(); p.position.set(x, y, 0); p.rotation.z = rz; o.add(p); add(p, new THREE.CapsuleGeometry(0.13, 0.36, 8, 20), m, 0, -0.24, 0).scale.z = 0.8; const c = add(p, new THREE.TorusGeometry(0.125, 0.022, 8, 24), ice, 0, -0.36, 0); c.rotation.x = Math.PI / 2; return p; };
    const a = [limb(-0.22, 0.33, -1.1), limb(0.22, 0.33, 1.1)], l = [limb(-0.15, -0.18, -0.2), limb(0.15, -0.18, 0.2)];
    for (const s of [-1, 1]) add(o, new THREE.SphereGeometry(0.045, 14, 12), ice, s * 0.12, 0.82, 0.16); const sm = add(o, new THREE.TorusGeometry(0.13, 0.02, 8, 24, Math.PI), ice, 0, 0.72, 0.16); sm.rotation.z = Math.PI;
    ['#d8202f', '#2f9d5a', '#f0b63c'].forEach((c, i) => add(o, new THREE.SphereGeometry(0.05, 14, 12), std(c, 0.25), 0, 0.3 - i * 0.17, 0.155));
    return (t) => { o.position.y = 0.75 + Math.abs(Math.sin(t * 4)) * 0.13; o.rotation.z = Math.sin(t * 4) * 0.09; a[0].rotation.z = -1.4 + Math.sin(t * 8) * 0.5; a[1].rotation.z = 1.4 + Math.sin(t * 8) * 0.5; l[0].rotation.x = Math.sin(t * 4) * 0.4; l[1].rotation.x = -Math.sin(t * 4) * 0.4; };
  },
  hotpot(g) {
    const steel = std('#c9ced8', 0.22, { metalness: 0.95 });
    add(g, new THREE.CylinderGeometry(0.42, 0.5, 0.34, 32), std('#2a2c33', 0.5), 0, 0.17, 0); add(g, new THREE.LatheGeometry([[0, 0.36], [0.6, 0.36], [0.8, 0.5], [0.84, 0.82], [0.9, 0.84]].map(([x, y]) => new V(x, y)), 56), new THREE.MeshStandardMaterial({ color: '#c9ced8', metalness: 0.95, roughness: 0.22, side: THREE.DoubleSide }));
    const half = (c: string, s: number) => { const q = add(g, new THREE.CircleGeometry(0.82, 48, s, Math.PI), std(c, 0.18), 0, 0.74, 0, false); q.rotation.x = -Math.PI / 2; }; half('#c4281a', 0); half('#f1e2c0', Math.PI);
    add(g, new THREE.BoxGeometry(1.64, 0.4, 0.035), steel, 0, 0.62, 0);
    const bits: THREE.Mesh[] = []; const r = rng(3);
    for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = 0.12 + r() * 0.6; bits.push(add(g, i % 3 ? new THREE.SphereGeometry(0.05 + r() * 0.035, 14, 10) : new THREE.TorusGeometry(0.06, 0.022, 8, 16), std(['#e23b22', '#f7d9a8', '#4fa052', '#fff3dc', '#a8622c'][i % 5], 0.4), Math.sin(a) * d, 0.76, Math.cos(a) * d)); }
    const st = puffs(10, '#ffffff', 0.1); g.add(...st);
    const fl = new THREE.PointLight('#ff6a2a', 5, 3); fl.position.set(0, 0.4, 0.7); g.add(fl);
    return (t) => { bits.forEach((b, i) => { b.position.y = 0.76 + Math.sin(t * 5 + i * 1.9) * 0.018; b.rotation.y = t + i; }); st.forEach((m, i) => { const k = (t * 0.25 + i / 10) % 1; m.position.set(Math.sin(i * 2.4 + t * 0.5) * 0.4, 0.85 + k * 1.7, Math.cos(i * 2.4) * 0.35); m.scale.setScalar(Math.sin(k * Math.PI) * (0.5 + k * 1.2) + 0.001); }); };
  },
};

export function createProps() {
  const root = new THREE.Group();
  const live = new Map<string, { g: THREE.Group; tick: Tick | void; born: number; dying: number; key: string }>();
  let now = 0;
  return {
    root,
    /** Reconciles what is on stage with the list, and returns where the newest item landed. */
    sync(items: PropItem[]): THREE.Vector3 | null {
      let at: THREE.Vector3 | null = null;
      const want = new Map(items.map((i) => [i.id, i]));
      for (const [id, p] of live) if (!want.has(id) && !p.dying) p.dying = now;
      const used: Record<string, number> = {};
      for (const it of items) {
        const n = used[it.spot] = (used[it.spot] ?? 0) + 1, key = `${it.kind}:${it.spot}:${n}`;
        const old = live.get(it.id);
        if (old && !old.dying && old.key === key) continue;
        if (old) { disposeTree(old.g); live.delete(it.id); }
        const g = new THREE.Group(), [x, y, z] = SPOT[it.spot], side = Math.sign(x) || (n % 2 ? 1 : -1);
        const k = (n - 1) % 3, row = Math.floor((n - 1) / 3);
        // a crowded spot fills up behind its first item, never off the edge of the screen
        g.position.set(x + side * [0, 1.05, -0.6][k], it.spot === 'above' && it.kind !== 'disco_ball' && it.kind !== 'lanterns' ? y - 0.2 : it.spot === 'above' && it.kind === 'lanterns' ? 1.4 : it.kind === 'disco_ball' ? 4.3 : y, z - [0, 0.6, 1.3][k] - row * 1.1);
        g.rotation.y = -x * 0.09;
        const tick = BUILD[it.kind](g);
        g.scale.setScalar(0.001);
        root.add(g);
        live.set(it.id, { g, tick, born: now, dying: 0, key });
        at = g.position;
      }
      return at;
    },
    update(_dt: number, t: number) {
      now = t;
      for (const [id, p] of live) {
        const k = Math.min(1, (t - p.born) / 0.7);
        let s = 1 - Math.pow(2, -9 * k) * Math.cos(k * 11);
        if (p.dying) { s = 1 - (t - p.dying) / 0.3; if (s <= 0) { disposeTree(p.g); live.delete(id); continue; } }
        p.g.scale.setScalar(Math.max(0.001, s));
        p.tick?.(t);
      }
    },
    dispose() { disposeTree(root); live.clear(); },
  };
}
