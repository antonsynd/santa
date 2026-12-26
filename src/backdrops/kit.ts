import * as THREE from 'three';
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
