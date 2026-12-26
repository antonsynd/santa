import * as THREE from 'three';
import type { Party } from '../shared/types.ts';
import { disposeTree } from './fluff.ts';

const BURSTS = 14, SPARKS = 190, PAPER = 520;
const FIRE = ['#ffcf5a', '#ff5a4a', '#5affa0', '#6ab8ff', '#ff8ae0', '#fff1d0'];
const CONFETTI = ['#d8202f', '#f2b84b', '#1f9d5a', '#f7f1e6', '#3c86d8', '#ff8fb8'];

/** Fireworks behind Santa and confetti over him, ready to go off at once. */
export function createCelebration(onBang: () => void) {
  const root = new THREE.Group();

  const n = BURSTS * SPARKS, pos = new Float32Array(n * 3).fill(-999), col = new Float32Array(n * 3), vel = new Float32Array(n * 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const sparks = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.2, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  sparks.frustumCulled = false; root.add(sparks);
  const bursts = Array.from({ length: BURSTS }, () => ({ wait: -1, life: 0, color: new THREE.Color(), at: new THREE.Vector3(), ring: false }));
  const glow = new THREE.PointLight('#ffffff', 0, 60, 1.2); glow.position.set(0, 7, -9); root.add(glow);

  const paper = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.085, 0.13), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.45 }), PAPER);
  paper.frustumCulled = false; paper.visible = false; root.add(paper);
  const bits = Array.from({ length: PAPER }, (_, i) => { paper.setColorAt(i, new THREE.Color(CONFETTI[i % CONFETTI.length])); return { p: new THREE.Vector3(0, -9, 0), v: new THREE.Vector3(), r: new THREE.Euler(), s: 1, w: 0 }; });
  let paperLife = 0, light = 0;
  const o = new THREE.Object3D(), d = new THREE.Vector3();

  function bang(i: number) {
    const b = bursts[i]; b.life = 2.5; light = 1; glow.color.copy(b.color); onBang();
    for (let k = 0; k < SPARKS; k++) {
      const j = (i * SPARKS + k) * 3;
      b.ring ? d.set(Math.cos(k), Math.sin(k), Math.sin(k * 1.7) * 0.25).normalize() : d.randomDirection();
      const sp = b.ring && k % 3 ? 4.6 : 2.2 + Math.random() * 2.8;
      pos.set([b.at.x, b.at.y, b.at.z], j); vel.set([d.x * sp, d.y * sp, d.z * sp], j);
    }
  }
  return {
    root,
    /** Indoors nobody could see fireworks, so it is confetti there. */
    start(asked: Party, indoors = false) {
      const kind = indoors ? 'confetti' : asked;
      if (kind !== 'confetti') bursts.forEach((b, i) => { b.wait = i * 0.42 + Math.random() * 0.25; b.color.set(FIRE[Math.floor(Math.random() * FIRE.length)]); b.at.set((Math.random() - 0.5) * 17, 4.6 + Math.random() * 3, -17 - Math.random() * 3); b.ring = Math.random() < 0.35; if (Math.abs(b.at.x) < 2) b.at.x += b.at.x < 0 ? -2.4 : 2.4; });
      if (kind !== 'fireworks') {
        paperLife = 9; paper.visible = true;
        bits.forEach((b, i) => { const side = i % 2 ? 1 : -1; b.p.set(side * (4.4 + Math.random() * 0.4), 0.3, 0.8 + Math.random()); b.v.set(-side * (1.4 + Math.random() * 5), 6.4 + Math.random() * 5.4, (Math.random() - 0.6) * 3); b.r.set(Math.random() * 6, Math.random() * 6, 0); b.s = 0.8 + Math.random() * 0.7; b.w = 3 + Math.random() * 8; });
        onBang();
      }
    },
    update(dt: number) {
      let any = false;
      for (let i = 0; i < BURSTS; i++) {
        const b = bursts[i];
        if (b.wait >= 0) { b.wait -= dt; any = true; if (b.wait < 0) bang(i); }
        if (b.life <= 0) continue;
        any = true; b.life -= dt;
        const drag = Math.exp(-dt * 1.5), fade = Math.max(0, b.life / 2.5) ** 1.4;
        for (let k = 0; k < SPARKS; k++) {
          const j = (i * SPARKS + k) * 3;
          vel[j] *= drag; vel[j + 1] = vel[j + 1] * drag - dt * 1.1; vel[j + 2] *= drag;
          pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt;
          const tw = fade * (b.life < 1.2 ? 0.3 + Math.random() * 1.2 : 1) * 3;
          col[j] = b.color.r * tw; col[j + 1] = b.color.g * tw; col[j + 2] = b.color.b * tw;
        }
        if (b.life <= 0) pos.fill(-999, i * SPARKS * 3, (i + 1) * SPARKS * 3);
      }
      sparks.visible = any;
      if (any) { g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; }
      light = Math.max(0, light - dt * 1.8); glow.intensity = light * light * 34;
      if (paperLife > 0) {
        paperLife -= dt; if (paperLife <= 0) paper.visible = false;
        const drag = Math.exp(-dt * 1.7);
        bits.forEach((b, i) => {
          if (b.p.y > 0.03) { b.v.multiplyScalar(drag); b.v.y -= dt * 3.4; b.p.addScaledVector(b.v, dt); b.p.x += Math.sin(paperLife * 3 + i) * dt * 0.35; b.r.x += dt * b.w; b.r.y += dt * b.w * 0.6; } else { b.p.y = 0.03; b.r.x = -Math.PI / 2; }
          o.position.copy(b.p); o.rotation.copy(b.r); o.scale.setScalar(b.s * Math.min(1, paperLife * 1.5)); o.updateMatrix(); paper.setMatrixAt(i, o.matrix);
        });
        paper.instanceMatrix.needsUpdate = true;
      }
    },
    dispose() { disposeTree(root); },
  };
}
