import * as THREE from 'three';
import type { AnimName, GagName, MissusMove, World } from '../shared/types.ts';
import { paint } from './backdrops/kit.ts';
import { createSanta, type Santa } from './santa.ts';

/** Mrs. Claus. She comes and goes when guests ask, and sometimes drops in by herself, stays a few minutes and leaves again. */
export interface Household { santa(): Santa; props(): THREE.Vector3[]; wide(): number; /** She would like to come or go by herself. */ wish(here: boolean): void }

const HABITS: AnimName[] = ['wave', 'clap', 'look_around', 'warm_hands', 'groove', 'laugh_quietly', 'curtsy', 'stretch', 'blow_kiss'];
const DANCES: AnimName[] = ['dance', 'disco', 'twist', 'macarena', 'floss', 'hula', 'square_dance', 'ymca', 'kicks'];
/** What she makes of his nonsense. */
const SHOCKED: GagName[] = ['fart', 'rocket_fart', 'burp', 'scratch_bum', 'embarrassed', 'spicy'];
const any = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];

export function createMissus(on: Household) {
  const her = createSanta(true), root = new THREE.Group(); root.add(her.group);
  her.dress({ suit: '#a3182c', glasses: 'round', wear: 'suit' }); her.group.visible = false;
  let here: World['missus'] = null, stage: 'away' | 'coming' | 'here' | 'going' = 'away', side = 1, wait = 5, clock = 0, seen = -1, pending: MissusMove[] = [];
  let visit = 180 + Math.random() * 180, home = 0, busyUntil = 0, turned = false;
  const v = (x: number, z: number) => new THREE.Vector3(x, 0, z), him = () => on.santa().group.position;
  const far = () => v(7.4 * on.wide(), -1.7);
  /** Her place is at his side, away from the tree. */
  function beside(gap = 2.15) { const p = him(); side = p.x + gap < 3.6 * on.wide() ? 1 : -1; return v(THREE.MathUtils.clamp(p.x, -3, 3) + side * gap, THREE.MathUtils.clamp(p.z - 0.4, -2, 1)); }

  const heart = paint(96, 96, (c) => { c.fillStyle = '#ff4d6d'; c.strokeStyle = '#ffffff'; c.lineWidth = 7; c.beginPath(); c.moveTo(48, 82); c.bezierCurveTo(-8, 42, 18, 6, 48, 32); c.bezierCurveTo(78, 6, 104, 42, 48, 82); c.fill(); c.stroke(); });
  const hearts = Array.from({ length: 14 }, () => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: heart, transparent: true, depthWrite: false })); m.visible = false; root.add(m); return { m, life: 0, v: new THREE.Vector3() }; });
  let nth = 0; const at = new THREE.Vector3();
  function love(n: number) { for (let i = 0; i < n; i++) { const h = hearts[nth++ % hearts.length]; at.copy(him()).lerp(her.group.position, 0.5); h.m.position.set(at.x + (Math.random() - 0.5) * 0.9, 3 + Math.random() * 0.4, at.z + 0.7); h.v.set((Math.random() - 0.5) * 0.5, 0.55 + Math.random() * 0.5, 0.1); h.life = 1.6 + Math.random() * 0.7; h.m.visible = true; } }

  /** Walks up to him, and both turn to each other. */
  function close(then: () => void, gap = 1.62) { const s = on.santa(); s.stay(); busyUntil = clock + 8.5; turned = true; const p = him(); side = her.group.position.x >= p.x ? 1 : -1; her.avoid = on.props(); her.walk(v(p.x + side * gap, p.z + 0.12), false, () => { her.face(him()); s.face(her.group.position); wait = 6; setTimeout(then, 350); }); }
  function perform(m: MissusMove) {
    const s = on.santa(); wait = 6;
    if (m === 'kiss_santa') close(() => { her.play('kiss'); setTimeout(() => { love(9); s.play('blush'); }, 900); }, 1.5);
    else if (m === 'hug_santa') close(() => { her.play('hug'); s.play('hug'); setTimeout(() => love(5), 900); });
    else if (m === 'scold_santa') close(() => { her.play('scold'); setTimeout(() => s.play('shrug', true), 1300); }, 1.95);
    else if (m === 'dance_with_santa') { const d = any(DANCES), go = () => { her.front(); s.front(); her.play(d); s.play(d); seen = s.now?.id ?? seen; }; if (him().distanceTo(her.group.position) > 3 || him().distanceTo(her.group.position) < 1.9) her.walk(beside(), true, go); else go(); }
    else if (m !== 'come' && m !== 'leave') her.play(m, true);
  }
  function arrive() { stage = 'here'; wait = 4; if (pending.length) { const next = pending; pending = []; for (const m of next) perform(m); } else her.play(Math.random() < 0.5 ? 'curtsy' : 'wave'); }

  return {
    root, her,
    get here() { return stage !== 'away'; },
    get info() { return { here, stage, x: +her.group.position.x.toFixed(1), visit: +(visit - clock).toFixed(0), home: +(home - clock).toFixed(0) }; },
    /** What the party says: is she with us, and who asked? `calm` puts her in place without an entrance. */
    sync(next: World['missus'], calm = false) {
      const was = here; here = next;
      if (next && !was) {
        home = clock + 120 + Math.random() * 120; her.group.visible = true;
        if (calm) { her.group.position.copy(beside()); stage = 'here'; return; }
        if (stage === 'away') her.group.position.copy(far()); stage = 'coming'; her.walk(beside(), next === 'invited', arrive);
      } else if (!next && was) {
        // somebody sent her away: she won't pop straight back in
        visit = clock + (was === 'invited' || clock < home - 1 ? 600 : 360) + Math.random() * 240; pending = [];
        if (calm) { stage = 'away'; her.group.visible = false; return; }
        stage = 'going'; her.halt(); her.play('wave'); setTimeout(() => { if (stage === 'going') her.walk(far(), false, () => { if (stage === 'going') { stage = 'away'; her.group.visible = false; } }); }, 1500);
      }
    },
    do(m: MissusMove) { if (m === 'come' || m === 'leave') return; if (stage === 'here') perform(m); else pending.push(m); },
    halt() { pending = []; her.halt(); },
    /** After a change of scene she is at his side again. */
    settle() { if (stage === 'here') { her.stay(); her.group.position.copy(beside()); } },
    say(level: number) { her.mouth = level; if (level > 0.02) her.attitude = 'talk'; else if (her.attitude === 'talk') her.attitude = 'idle'; },
    /** Drop in, or go home, right now. For trying it out. */
    nudge() { visit = 0; home = 0; },
    /** `free` means nobody is talking to Santa. */
    update(dt: number, t: number, free: boolean) {
      clock += dt;
      for (const h of hearts) if (h.life > 0) { h.life -= dt; h.m.position.addScaledVector(h.v, dt); h.m.position.x += Math.sin(t * 4 + h.v.x * 20) * dt * 0.2; h.m.scale.setScalar(0.32 * Math.min(1, h.life * 2)); h.m.visible = h.life > 0; }
      if (free && !here && stage === 'away' && clock > visit) { visit = clock + 60; on.wish(true); }
      if (free && here === 'dropped_in' && stage === 'here' && clock > home) { home = clock + 60; on.wish(false); }
      if (turned && clock > busyUntil) { turned = false; her.front(); on.santa().front(); }
      if (stage === 'away') return;
      const s = on.santa(), now = s.now; if (clock > busyUntil) her.avoid = [...on.props(), him()];
      if (stage === 'here') {
        // his dances are for two, and his manners get a look
        if (now && now.id !== seen) { seen = now.id; if (!her.busy) { if ((DANCES as string[]).includes(now.name)) her.play(now.name, false); else if ((SHOCKED as string[]).includes(now.name)) { wait = 6; const id = now.id; setTimeout(() => { if (on.santa().now?.id === id && !her.busy) { her.face(him()); turned = true; busyUntil = clock + 4; her.play(any(['facepalm', 'scold', 'laugh'] as const)); } }, 1900); } } }
        if (!her.busy && !s.walking) { const d = him().distanceTo(her.group.position); if (Math.abs(him().x) < 4 && (d > 3.4 || d < 1.75 && clock > busyUntil)) her.walk(beside()); }
        if (free && !her.busy && (wait -= dt) < 0) { wait = 5 + Math.random() * 7; const r = Math.random(); if (r < 0.1 && !s.busy) perform(any(['kiss_santa', 'hug_santa'] as const)); else her.play(any(HABITS)); }
      }
      her.update(dt, t);
    },
    dispose() { root.removeFromParent(); her.dispose(); heart.dispose(); for (const h of hearts) h.m.material.dispose(); },
  };
}
export type Missus = ReturnType<typeof createMissus>;
