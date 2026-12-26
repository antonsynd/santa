import * as THREE from 'three';
import { rng } from '../fluff.ts';
import { add, ground, lights, std, type Backdrop } from './kit.ts';

export function create(): Backdrop {
  const group = new THREE.Group();
  const r = rng(8);
  const sand = ground('#f0d29a', 0.12, { roughness: 1 }, 60);
  sand.position.z = 21; group.add(sand);

  const seaGeo = new THREE.PlaneGeometry(240, 150, 150, 110);
  seaGeo.rotateX(-Math.PI / 2);
  const sea = new THREE.Mesh(seaGeo, new THREE.MeshPhysicalMaterial({ color: '#1593a8', roughness: 0.16, metalness: 0.05, clearcoat: 0.6, clearcoatRoughness: 0.12 }));
  sea.position.set(0, -0.12, -82); group.add(sea);
  const foam = add(group, new THREE.PlaneGeometry(120, 0.9, 160, 1), new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, roughness: 1 }), 0, 0.03, -7.4, false);
  foam.rotation.x = -Math.PI / 2;
  const base = Float32Array.from(seaGeo.attributes.position.array);

  const palms: THREE.Group[] = [];
  const palm = (x: number, z: number, h: number, lean: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const c = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -0.2, 0), new THREE.Vector3(lean * 0.25, h * 0.4, 0), new THREE.Vector3(lean, h, 0)]);
    add(g, new THREE.TubeGeometry(c, 24, 0.17, 10), std('#8a6240', 0.95));
    for (let i = 1; i < 14; i++) { const p = c.getPointAt(i / 14); const o = add(g, new THREE.TorusGeometry(0.175, 0.025, 6, 16), std('#6f4c30', 1), p.x, p.y, 0); o.rotation.x = Math.PI / 2; }
    const crown = new THREE.Group();
    crown.position.set(lean, h, 0);
    for (let i = 0; i < 11; i++) {
      const lg = new THREE.PlaneGeometry(0.62, 2.7, 6, 14);
      lg.translate(0, 1.35, 0);
      const p = lg.attributes.position;
      for (let k = 0; k < p.count; k++) { const y = p.getY(k), u = y / 2.7, wx = p.getX(k) * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.1)); const cut = 1 - 0.3 * Math.abs(Math.sin(u * 40)); p.setXYZ(k, wx * cut, y * (1 - u * 0.2), 0.35 * Math.sin(u * 1.4) - u * u * 2.0 - Math.abs(wx) * 0.5); }
      lg.computeVertexNormals();
      const leaf = add(crown, lg, std(i % 2 ? '#2f8f4a' : '#3fa857', 0.65, { side: THREE.DoubleSide }));
      leaf.rotation.order = 'YXZ'; leaf.rotation.set(1.05 + r() * 0.25, (i / 11) * 6.28 + r() * 0.2, 0);
      leaf.rotation.x = 1.0 + r() * 0.35;
    }
    for (let i = 0; i < 3; i++) add(crown, new THREE.SphereGeometry(0.17, 18, 14), std('#6b4526', 0.8), Math.sin(i * 2.1) * 0.22, -0.16, Math.cos(i * 2.1) * 0.22);
    g.add(crown); palms.push(crown); group.add(g);
  };
  palm(-6.2, -3.4, 5.4, 1.5); palm(6.6, -2.6, 4.8, -1.3); palm(-9.8, -6, 6.2, 0.9); palm(10.4, -5.4, 5.8, -0.5);

  // parasol, surfboard, sandcastle
  const par = new THREE.Group();
  par.position.set(4.7, 0, -3.1); par.rotation.z = -0.16;
  add(par, new THREE.CylinderGeometry(0.045, 0.045, 3.2, 12), std('#fff', 0.5), 0, 1.5, 0);
  for (let i = 0; i < 10; i++) add(par, new THREE.SphereGeometry(1.6, 6, 12, (i / 10) * 6.2832, 0.6284, 0, 1.0), std(i % 2 ? '#fff6e8' : '#e0323f', 0.8, { side: THREE.DoubleSide }), 0, 1.6, 0);
  group.add(par);
  const board = add(group, new THREE.SphereGeometry(1, 32, 24), std('#ffd44a', 0.25), -4.4, 1.35, -3.3);
  board.scale.set(0.36, 1.5, 0.06); board.rotation.set(-0.15, 0.3, 0.1);
  const stripe = add(group, new THREE.SphereGeometry(1, 32, 24), std('#e0323f', 0.25), -4.4, 1.35, -3.28);
  stripe.scale.set(0.09, 1.47, 0.07); stripe.rotation.copy(board.rotation);
  const cs = std('#e4bf7f', 1);
  for (const [x, z, h] of [[3.0, -1.3, 0.5], [3.55, -1.3, 0.5], [3.28, -1.6, 0.8]]) { add(group, new THREE.CylinderGeometry(0.19, 0.23, h, 16), cs, x, h / 2, z); add(group, new THREE.ConeGeometry(0.22, 0.28, 16), cs, x, h + 0.13, z); }

  const s = lights([[-4.9, 5.2, -3.4], [-2.4, 4.4, -3.5], [0, 4.2, -3.5], [2.6, 4.3, -3.2], [5.5, 4.7, -2.7]], 30);
  group.add(s.group);
  add(group, new THREE.SphereGeometry(5, 32, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe9b0').multiplyScalar(1.5), fog: false }), -28, 21, -125, false);
  for (const [x, z, w] of [[-34, -96, 16], [38, -104, 22]]) { const o = add(group, new THREE.SphereGeometry(1, 24, 16), std('#3c8a63', 1), x, -1.5, z, false); o.scale.set(w, 6, 6); }

  return {
    group, look: { fogNear: 40, fogFar: 200 },
    update(_dt, t, flicker) {
      s.update(t, flicker);
      const p = seaGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) { const x = base[i * 3], z = base[i * 3 + 2]; p.setY(i, Math.sin(x * 0.35 + t * 1.1) * 0.1 + Math.sin(z * 0.5 + t * 1.5) * 0.13 + Math.sin((x + z) * 0.9 + t * 2) * 0.04); }
      p.needsUpdate = true; seaGeo.computeVertexNormals();
      foam.position.z = -7.4 + Math.sin(t * 0.8) * 0.55; (foam.material as THREE.Material).opacity = 0.55 + Math.cos(t * 0.8) * 0.3;
      palms.forEach((c, i) => { c.rotation.z = Math.sin(t * 0.9 + i) * 0.045; c.rotation.x = Math.sin(t * 0.7 + i * 2) * 0.03; });
    },
  };
}
