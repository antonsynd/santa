import * as THREE from 'three';
import { HIDDEN } from '../shared/fence.ts';
import type { World } from '../shared/types.ts';
import type { Santa } from './santa.ts';
import type { Stage } from './stage.ts';
import { disposeTree } from './fluff.ts';

/** Where elf-made effects may live. The bridge's prompts/elf.md quotes these numbers. */
export const BOUNDS = { min: new THREE.Vector3(-5, 0, -5), max: new THREE.Vector3(5, 5, 1.8) };
const SAFE = Object.freeze(Object.fromEntries(Object.entries(THREE).filter(([k]) => !HIDDEN.test(k))));
const LIMITS = { meshes: 500, triangles: 700_000, lights: 3, frameMs: 6 };

interface Running {
  name: string; version: number; root: THREE.Group; wear: { group: THREE.Group; anchor: 'head' | 'hand' }[];
  update?: (dt: number, t: number) => void; dispose?: () => void; guard?: () => void; born: number; slow: number;
}

export function createEffects(stage: Stage, santa: () => Santa, audioLevel: () => number, onCrash: (name: string, error: string) => void) {
  const santaAt = new THREE.Vector3();
  const live = new Map<string, Running>();
  const holder = new THREE.Group();
  stage.scene.add(holder);
  let clock = 0, wanted = new Set<string>();

  async function build(name: string, version: number, source: string): Promise<Running> {
    const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
    let mod: { default?: unknown; __guard?: () => void };
    try { mod = await import(/* @vite-ignore */ url); } finally { URL.revokeObjectURL(url); }
    if (typeof mod.default !== 'function') throw new Error('The module must export default a function effect(stage).');
    const root = new THREE.Group(), head = new THREE.Group(), hand = new THREE.Group();
    head.matrixAutoUpdate = hand.matrixAutoUpdate = false;
    const run: Running = { name, version, root, wear: [{ group: head, anchor: 'head' }, { group: hand, anchor: 'hand' }], guard: mod.__guard, born: clock, slow: 0 };
    try {
      mod.__guard?.();
      const api = Object.freeze({
        THREE: SAFE, root, head, hand,
        santaPosition: santaAt, // follows him as he walks about
        bounds: { min: BOUNDS.min.clone(), max: BOUNDS.max.clone() },
        audioLevel, random: Math.random,
      });
      const out = mod.default(api) as { update?: Running['update']; dispose?: Running['dispose'] } | undefined;
      if (out && typeof (out as { then?: unknown }).then === 'function') throw new Error('effect(stage) must return its object directly, not a promise.');
      run.update = out?.update?.bind(out);
      run.dispose = out?.dispose?.bind(out);
      return run;
    } catch (e) { drop(run); throw e; }
  }

  function drop(r: Running) {
    try { r.guard?.(); r.dispose?.(); } catch { /* it is leaving anyway */ }
    disposeTree(r.root);
    for (const w of r.wear) disposeTree(w.group);
  }

  function inspect(r: Running) {
    let meshes = 0, tris = 0, lights = 0;
    const box = new THREE.Box3(), face = new THREE.Box3(new THREE.Vector3(-0.55, 2.0, 0.8), new THREE.Vector3(0.55, 2.95, 8));
    r.root.updateMatrixWorld(true);
    for (const top of [r.root, ...r.wear.map((w) => w.group)]) top.traverse((o) => {
      if ([o.position.x, o.position.y, o.position.z, o.scale.x].some((v) => !Number.isFinite(v))) throw new Error('An object ended up with a position or scale that is not a number.');
      if ((o as THREE.Light).isLight) lights++;
      const m = o as THREE.InstancedMesh;
      if (!m.geometry) return;
      meshes++;
      const n = (m.geometry.index?.count ?? m.geometry.attributes.position?.count ?? 0) / 3;
      tris += m.isMesh ? n * (m.isInstancedMesh ? m.count : 1) : 0;
      if (top === r.root && m.isMesh && !m.isInstancedMesh && m.visible) {
        const mat = m.material as THREE.Material;
        if (mat.transparent && mat.opacity < 0.5) return;
        box.setFromObject(m);
        const s = box.getSize(new THREE.Vector3());
        if (box.intersectsBox(face) && Math.max(s.x, s.y) > 0.35) throw new Error("Something solid covers Santa's face. Keep |x| < 0.6, y 2.0 to 3.0 clear when z > 0.8.");
      }
    });
    if (!meshes && !lights) throw new Error('Nothing was added to stage.root, stage.head or stage.hand.');
    if (meshes > LIMITS.meshes) throw new Error(`${meshes} separate objects is too many. Use InstancedMesh and stay under ${LIMITS.meshes}.`);
    if (tris > LIMITS.triangles) throw new Error(`${Math.round(tris)} triangles is too many. Stay under ${LIMITS.triangles}.`);
    if (lights > LIMITS.lights) throw new Error(`${lights} lights is too many. Use at most ${LIMITS.lights}.`);
  }

  /** Runs a new effect out of view before anyone sees it. */
  async function rehearse(name: string, source: string) {
    const r = await build(name, -1, source);
    const target = new THREE.WebGLRenderTarget(256, 144), scene = new THREE.Scene();
    try {
      scene.add(new THREE.HemisphereLight('#fff', '#444', 1), r.root);
      for (const w of r.wear) scene.add(w.group);
      let worst = 0, total = 0;
      for (let i = 0; i < 90; i++) {
        const at = performance.now();
        r.guard?.();
        r.update?.(1 / 60, i / 20);
        const ms = performance.now() - at;
        total += ms; if (i > 5) worst = Math.max(worst, ms);
        if (i % 30 === 0) inspect(r);
      }
      if (total / 90 > LIMITS.frameMs || worst > 60) throw new Error(`update() takes ${(total / 90).toFixed(1)} ms a frame. Keep it under ${LIMITS.frameMs} ms.`);
      const gl = stage.renderer.getContext();
      const cam = stage.camera.clone();
      stage.renderer.setRenderTarget(target);
      stage.renderer.render(scene, cam);
      stage.renderer.setRenderTarget(null);
      const err = gl.getError();
      if (err && err !== gl.CONTEXT_LOST_WEBGL) throw new Error(`WebGL error ${err} while drawing.`);
    } finally { stage.renderer.setRenderTarget(null); drop(r); target.dispose(); }
  }

  const loading = new Set<string>();
  return {
    rehearse,
    async sync(world: World, sources: Record<string, string>): Promise<string[]> {
      wanted = new Set(world.effects.map((e) => `${e.name}@${e.version}`));
      for (const [n, r] of live) if (!wanted.has(`${n}@${r.version}`)) { live.delete(n); drop(r); }
      const fresh: string[] = [];
      for (const e of world.effects) {
        const key = `${e.name}@${e.version}`;
        if (live.has(e.name) || loading.has(key) || !sources[e.name]) continue;
        loading.add(key);
        try {
          const r = await build(e.name, e.version, sources[e.name]);
          if (!wanted.has(key)) { drop(r); continue; }
          live.set(e.name, r); holder.add(r.root); for (const w of r.wear) stage.scene.add(w.group);
          fresh.push(e.name);
        } catch (err) { onCrash(e.name, String((err as Error)?.message ?? err)); } finally { loading.delete(key); }
      }
      return fresh;
    },
    update(dt: number, t: number) { santaAt.copy(santa().group.position);
      clock = t;
      for (const [n, r] of live) {
        const at = performance.now();
        try { r.guard?.(); r.update?.(dt, t - r.born); } catch (err) { live.delete(n); drop(r); onCrash(n, String((err as Error)?.message ?? err)); continue; }
        r.slow = performance.now() - at > 14 ? r.slow + 1 : Math.max(0, r.slow - 0.2);
        if (r.slow > 40) { live.delete(n); drop(r); onCrash(n, 'It made frames too slow.'); continue; }
        for (const w of r.wear) { const a = santa().anchors[w.anchor]; a.updateWorldMatrix(true, false); w.group.matrix.copy(a.matrixWorld); w.group.matrixWorldNeedsUpdate = true; }
      }
    },
    names: () => [...live.keys()],
    dispose() { for (const r of live.values()) drop(r); live.clear(); holder.removeFromParent(); },
  };
}
