import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng } from '../fluff.ts';
import type { Look } from '../stage.ts';

export interface Backdrop { group: THREE.Group; look: Look; update(dt: number, t: number, flicker: number): void }

export const std = (color: string, roughness = 0.8, more: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...more });
export const glow = (color: string, i = 2) => new THREE.MeshStandardMaterial({ color: '#000', emissive: color, emissiveIntensity: i });

export function add(parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = shadow; o.receiveShadow = true;
  parent.add(o);
  return o;
}

export function joint(parent: THREE.Object3D, x = 0, y = 0, z = 0) { const o = new THREE.Group(); o.position.set(x, y, z); parent.add(o); return o; }

export function scatter(g: THREE.BufferGeometry, m: THREE.Material, items: { p: [number, number, number]; s: number | [number, number, number]; r?: number; c?: string }[]) {
  const o = new THREE.InstancedMesh(g, m, items.length);
  const d = new THREE.Object3D(), c = new THREE.Color();
  items.forEach((it, i) => {
    d.position.set(...it.p);
    typeof it.s === 'number' ? d.scale.setScalar(it.s) : d.scale.set(...it.s);
    d.rotation.set(0, it.r ?? 0, 0);
    d.updateMatrix();
    o.setMatrixAt(i, d.matrix);
    if (it.c) o.setColorAt(i, c.set(it.c));
  });
  o.castShadow = o.receiveShadow = true;
  return o;
}

/** Rolling ground that stays flat where Santa stands. */
export function ground(color: string, bumps: number, m: Partial<THREE.MeshPhysicalMaterialParameters> = {}, size = 130) {
  const g = new THREE.PlaneGeometry(size, size, 180, 180);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z);
    const n = Math.sin(x * 0.31 + 1) * Math.cos(z * 0.27) + 0.5 * Math.sin(x * 0.83 + z * 0.6) + 0.12 * Math.sin(x * 3.1) * Math.sin(z * 2.7);
    p.setY(i, n * bumps * THREE.MathUtils.smoothstep(d, 2.5, 14) - 0.01);
  }
  g.computeVertexNormals();
  const o = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color, roughness: 0.9, ...m }));
  o.receiveShadow = true;
  return o;
}

/** Ground covered in glinting snow. */
export function snowfield(bumps: number) {
  const land = ground('#c8d6f0', bumps, { roughness: 0.85, sheen: 0.7, sheenColor: new THREE.Color('#a9c8ff'), sheenRoughness: 0.5 });
  sparkle(land.material); return land;
}
/** A wood of snowy firs. Only the near ones cast shadows; those far away never reach the light. */
export function forest(items: Parameters<typeof scatter>[2], green: string, cap: THREE.Material) {
  const near = items.filter((i) => Math.hypot(i.p[0], i.p[2]) < 24), far = items.filter((i) => !near.includes(i)), leaf = std(green, 0.95), fir = pine(false), snow = pine(true);
  return [near, far].flatMap((part) => [scatter(fir, leaf, part), scatter(snow, cap, part)].map((m) => { m.castShadow = part === near; return m; }));
}

/** A string of coloured bulbs that twinkle one by one. */
export function lights(points: [number, number, number][], count: number, colors = ['#ff4b3e', '#ffc93c', '#3ddc84', '#4aa8ff', '#ff7ad9'], size = 0.055) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const group = new THREE.Group();
  group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, count * 2, 0.012, 5), std('#1c2a22')));
  const mats = colors.map((c) => glow(c, 3));
  const r = rng(count);
  for (let i = 0; i < count; i++) {
    const p = curve.getPointAt((i + 0.5) / count);
    const b = new THREE.Mesh(new THREE.SphereGeometry(size, 12, 10), mats[i % mats.length]);
    b.position.copy(p); b.position.y -= size * 1.3; b.scale.y = 1.35 + r() * 0.1;
    group.add(b);
  }
  return { group, update(t: number, flicker: number) { mats.forEach((m, i) => { m.emissiveIntensity = (2.2 + Math.sin(t * 2.4 + i * 1.7) * 1.3) * (1 - flicker * (0.3 + 0.7 * Math.random())); }); } };
}

/** One soft puff of smoke or steam. */
export function puffs(n: number, color = '#dfe8f7', opacity = 0.3) {
  const map = paint(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#ffffffff'); g.addColorStop(0.5, '#ffffff66'); g.addColorStop(1, '#ffffff00'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
  const m = new THREE.SpriteMaterial({ map, color, opacity, transparent: true, depthWrite: false });
  return Array.from({ length: n }, () => new THREE.Sprite(m));
}

/** Paints a small texture; every backdrop texture is drawn here, so there is nothing to download. */
export function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

// ---- festive dressing, shared by the sets ----
export const clock = { value: 0 };

/** Gives a snow material tiny glints that come and go. */
export function sparkle<M extends THREE.Material>(m: M, strength = 1.5): M {
  m.onBeforeCompile = (s) => {
    s.uniforms.clock = clock;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform float clock; float gh(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec2 g = vAt.xz*17., c = floor(g); float k = gh(c); vec2 o = fract(g)-.5-(vec2(gh(c+3.),gh(c+9.))-.5)*.6;
          float on = step(.9,k)*smoothstep(.13,.02,length(o))*pow(.5+.5*sin(clock*(1.+k)+gh(c+5.)*60.+vAt.x*2.),10.);
          totalEmissiveRadiance += vec3(.85,.95,1.2)*on*${strength.toFixed(2)}*smoothstep(26.,8.,length(vViewPosition)); }`);
  };
  return m;
}

let soft: THREE.CanvasTexture | null = null;
/** A soft glow around a light. */
export function halo(parent: THREE.Object3D, color: string, size: number, opacity: number, x = 0, y = 0, z = 0) {
  soft ??= paint(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 12; i++) { const k = i / 12; g.addColorStop(k, `rgba(255,255,255,${((1 - k) ** 2 * Math.exp(-k * 1.8)).toFixed(3)})`); } c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft.clone(), color, opacity, transparent: true, depthWrite: false }));
  s.material.blending = THREE.AdditiveBlending; s.material.fog = false;
  s.scale.setScalar(size); s.position.set(x, y, z); parent.add(s);
  return s;
}

/** A thick evergreen garland with bulbs and berries along a line. */
export function garland(points: [number, number, number][], thick = 0.09, bulbs = ['#ffcf7a', '#ff5a4a']) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), len = curve.getLength(), r = rng(Math.round(len * 31) + points.length);
  const g = new THREE.Group(), leaf = new THREE.ConeGeometry(thick * 0.26, thick * 1.9, 4); leaf.translate(0, thick * 0.85, 0);
  const n = Math.min(2600, Math.ceil(len * 15 / thick * 0.9)), im = new THREE.InstancedMesh(leaf, std('#ffffff', 0.9), n), d = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i < n; i++) { const u = (i + r()) / n; d.position.copy(curve.getPointAt(Math.min(1, u))); v.randomDirection().addScaledVector(curve.getTangentAt(Math.min(1, u)), 0.8).normalize(); d.quaternion.setFromUnitVectors(up, v); d.scale.setScalar(0.7 + r() * 0.6); d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, c.setHSL(0.37 + r() * 0.05, 0.55, 0.13 + r() * 0.14)); }
  im.castShadow = im.receiveShadow = true; g.add(im);
  const mats = bulbs.map((b) => glow(b, 3)), count = Math.floor(len / (thick * 3.2));
  for (let i = 0; i < count; i++) { const p = curve.getPointAt((i + 0.5) / count); add(g, new THREE.SphereGeometry(thick * 0.32, 10, 8), mats[i % mats.length], p.x + (r() - 0.5) * thick, p.y + (r() - 0.6) * thick, p.z + thick * 0.8, false); }
  return { group: g, update(t: number, flicker = 0) { mats.forEach((m, i) => { m.emissiveIntensity = (2.6 + Math.sin(t * 2 + i * 2.4) * 1.1) * (1 - flicker * Math.random()); }); } };
}

export function bow(parent: THREE.Object3D, size: number, x: number, y: number, z: number, color = '#c4182a') {
  const g = new THREE.Group(), m = std(color, 0.45); g.position.set(x, y, z); g.scale.setScalar(size); parent.add(g);
  for (const s of [-1, 1]) { const l = add(g, new THREE.TorusGeometry(0.3, 0.1, 10, 24), m, s * 0.34, 0.06, 0); l.scale.set(1, 0.68, 0.8); l.rotation.z = s * 0.35; const t = add(g, new THREE.BoxGeometry(0.17, 0.7, 0.05), m, s * 0.2, -0.42, 0); t.rotation.z = s * 0.32; }
  add(g, new THREE.SphereGeometry(0.15, 16, 12), m, 0, 0, 0.06);
  return g;
}

export function wreath(parent: THREE.Object3D, radius: number, x: number, y: number, z: number) {
  const pts = Array.from({ length: 13 }, (_, i) => [Math.sin(i * 0.5236) * radius, Math.cos(i * 0.5236) * radius, 0] as [number, number, number]);
  const w = garland(pts, Math.min(0.15, radius * 0.3), ['#ff4a3d', '#ffd58a']); w.group.position.set(x, y, z); parent.add(w.group);
  bow(w.group, radius * 0.75, 0, -radius * 0.95, radius * 0.4);
  return w;
}

let stripes: THREE.CanvasTexture | null = null;
export function candyCane(parent: THREE.Object3D, h: number, x: number, y: number, z: number, turn = 0) {
  stripes ??= paint(64, 64, (c) => { c.fillStyle = '#fbf6f0'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#cf1a2c'; for (const o of [-64, 0, 64]) { c.beginPath(); c.moveTo(o, 0); c.lineTo(o + 30, 0); c.lineTo(o + 94, 64); c.lineTo(o + 64, 64); c.fill(); } });
  const t = stripes.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(7, 1); t.needsUpdate = true;
  const R = h * 0.16, top = h - R, pts = [new THREE.Vector3(0, -0.05, 0), new THREE.Vector3(0, top * 0.5, 0), new THREE.Vector3(0, top, 0)];
  for (let i = 1; i <= 6; i++) { const a = Math.PI * i / 6.4; pts.push(new THREE.Vector3(R - Math.cos(a) * R, top + Math.sin(a) * R, 0)); }
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = turn; parent.add(g);
  const m = std('#ffffff', 0.28, { map: t }); add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, h * 0.042, 14), m); add(g, new THREE.SphereGeometry(h * 0.042, 14, 10), std('#fbf6f0', 0.28), pts.at(-1)!.x, pts.at(-1)!.y, 0);
  return g;
}

/** Wraps a trunk or a post in bulbs. */
export function wrapLights(parent: THREE.Object3D, at: (u: number) => THREE.Vector3, radius: number, turns: number, count: number, colors = ['#ffd58a', '#ff6a5a', '#7fe0a0']) {
  const mats = colors.map((c) => glow(c, 3));
  for (let i = 0; i < count; i++) { const u = i / count, p = at(u), a = u * turns * 6.283; add(parent, new THREE.SphereGeometry(0.045, 10, 8), mats[i % mats.length], p.x + Math.sin(a) * radius, p.y, p.z + Math.cos(a) * radius, false); }
  return (t: number) => mats.forEach((m, i) => { m.emissiveIntensity = 2.6 + Math.sin(t * 2.6 + i * 2.1) * 1.3; });
}

const sameLook = (m: THREE.Material) => {
  const s = m as THREE.MeshStandardMaterial;
  // glowing, textured and see-through materials are animated or special, so only the very same one may merge
  if (m.type !== 'MeshStandardMaterial' || s.map || s.emissiveMap || m.transparent || s.emissive.getHex() || s.flatShading) return m.uuid;
  return [s.color.getHex(), s.roughness, s.metalness, s.side, s.fog, s.vertexColors].join();
};
/** Merges everything that never moves into a few big meshes, so hundreds of bulbs and boards cost almost nothing. */
export function bake(root: THREE.Object3D, moving: THREE.Object3D[] = []) {
  root.updateMatrixWorld(true);
  const back = root.matrixWorld.clone().invert(), skip = new Set(moving), sets = new Map<string, { m: THREE.Material; cast: boolean; take: boolean; gs: THREE.BufferGeometry[] }>(), gone: THREE.Mesh[] = [];
  const walk = (o: THREE.Object3D) => {
    if (skip.has(o)) return;
    const m = o as THREE.Mesh;
    if (m.isMesh && !(o as THREE.InstancedMesh).isInstancedMesh && !Array.isArray(m.material) && m.material.type !== 'ShaderMaterial' && !m.children.some((c) => skip.has(c))) {
      const key = `${sameLook(m.material)}|${m.castShadow}|${m.receiveShadow}`;
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n) && !(n === 'color' && m.material.vertexColors)) g.deleteAttribute(n);
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      g.morphAttributes = {}; g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(back, m.matrixWorld));
      if (!sets.has(key)) sets.set(key, { m: m.material, cast: m.castShadow, take: m.receiveShadow, gs: [] });
      sets.get(key)!.gs.push(g); gone.push(m);
    }
    o.children.forEach(walk);
  };
  root.children.forEach(walk);
  for (const m of gone) { const kids = [...m.children]; for (const k of kids) { k.updateMatrixWorld(true); root.attach(k); } m.removeFromParent(); m.geometry.dispose(); }
  for (const { m, cast, take, gs } of sets.values()) { const o = new THREE.Mesh(mergeGeometries(gs)!, m); gs.forEach((g) => g.dispose()); o.castShadow = cast; o.receiveShadow = take; root.add(o); }
}

export type Part = [g: THREE.BufferGeometry, color: string, x?: number, y?: number, z?: number, rx?: number, ry?: number, rz?: number];
/** Many coloured parts as one mesh, so a whole toy costs a single draw. */
export function fuse(parts: Part[], roughness = 0.4) {
  const d = new THREE.Object3D(), c = new THREE.Color();
  const gs = parts.map(([geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0]) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(), n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    c.set(color); for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    d.position.set(x, y, z); d.rotation.set(rx, ry, rz); d.updateMatrix(); g.applyMatrix4(d.matrix); geo.dispose();
    return g;
  });
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness }), o = new THREE.Mesh(mergeGeometries(gs)!, m);
  gs.forEach((g) => g.dispose()); o.castShadow = o.receiveShadow = true;
  return o;
}

/** A fir made of drooping skirts; the snow version is the same skirts, a little higher and shorter. */
export function pine(snow: boolean) {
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
