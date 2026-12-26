import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Small seeded generator so Santa's beard looks the same after every hot reload. */
export function rng(seed = 7) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
/** Eases an angle toward another, the short way round. */
export function turnToward(from: number, to: number, dt: number, k: number) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
  return from + d * (1 - Math.exp(-dt * k));
}

export const furMaterial = () =>
  new THREE.MeshPhysicalMaterial({ color: '#f7f3ee', roughness: 0.95, sheen: 0.6, sheenRoughness: 0.7, sheenColor: new THREE.Color('#e6ecff'), emissive: '#fff4ea', emissiveIntensity: 0.1 });

/** A smooth tube whose thickness changes along its length. */
export function taper(curve: THREE.Curve<THREE.Vector3>, radius: (u: number) => number, along = 40, around = 16) {
  const g = new THREE.TubeGeometry(curve, along, 1, around, false);
  const p = g.attributes.position as THREE.BufferAttribute, c = new THREE.Vector3(), q = new THREE.Vector3(), row = around + 1;
  for (let i = 0; i <= along; i++) {
    curve.getPointAt(i / along, c);
    const r = radius(i / along);
    for (let j = 0; j <= around; j++) { const k = i * row + j; q.fromBufferAttribute(p, k).sub(c).multiplyScalar(r).add(c); p.setXYZ(k, q.x, q.y, q.z); }
  }
  g.computeVertexNormals();
  // close both ends with a dome
  const parts = [g.toNonIndexed(), ...[0, 1].map((u) => { const s = new THREE.SphereGeometry(radius(u), around, 10); const at = curve.getPointAt(u); s.translate(at.x, at.y, at.z); return s.toNonIndexed(); })];
  return mergeGeometries(parts)!;
}

export interface Puff { at: THREE.Vector3; r: number; flat?: number }

/** Overlapping soft balls that read as one fluffy shape. */
export function puffs3d(list: Puff[], material: THREE.Material, around = 24, down = 18) {
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, around, down), material, list.length), m = new THREE.Matrix4();
  list.forEach((p, i) => { m.makeScale(p.r, p.r * (p.flat ?? 1), p.r).setPosition(p.at); mesh.setMatrixAt(i, m); });
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Puffy wool trim along a path. */
export function trim(path: THREE.Vector3[], radius: number, material: THREE.Material, seed = 1, closed = true) {
  const r = rng(seed), curve = new THREE.CatmullRomCurve3(path, closed), group = new THREE.Group();
  const core = new THREE.Mesh(new THREE.TubeGeometry(curve, 72, radius * 0.86, 14, closed), material);
  core.castShadow = core.receiveShadow = true;
  group.add(core);
  const n = Math.max(3, Math.round(curve.getLength() / (radius * 0.72))), list: Puff[] = [], tan = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 0; i < n; i++) for (let k = 0; k < 5; k++) {
    const u = Math.min(1, (i + (k % 2) * 0.5) / (closed ? n : n - 1)) % (closed ? 1 : 1.0001), p = curve.getPointAt(u);
    curve.getTangentAt(u, tan);
    a.set(0, 1, 0).cross(tan); if (a.lengthSq() < 0.01) a.set(1, 0, 0); a.normalize(); b.crossVectors(tan, a).normalize();
    const th = (k / 5) * Math.PI * 2 + i * 0.7;
    list.push({ at: p.addScaledVector(a, Math.cos(th) * radius * 0.52).addScaledVector(b, Math.sin(th) * radius * 0.52), r: radius * (0.52 + r() * 0.12) });
  }
  group.add(puffs3d(list, material, 12, 10)); // small and many: finer ones cost a third of the whole frame
  return group;
}

export function ring(rx: number, rz: number, y: number, n = 24) {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return new THREE.Vector3(Math.sin(a) * rx, y, Math.cos(a) * rz);
  });
}

export function disposeTree(o: THREE.Object3D) {
  o.traverse((c) => {
    const m = c as THREE.Mesh; if (c instanceof THREE.InstancedMesh) c.dispose();
    m.geometry?.dispose?.();
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const mat of mats) {
      for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose();
      mat.dispose();
    }
  });
  o.removeFromParent();
}
