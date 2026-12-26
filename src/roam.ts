import * as THREE from 'three';
import type { AnimName, WalkTo } from '../shared/types.ts';
import type { Friends } from './friends.ts';
import type { Santa } from './santa.ts';

/** What Santa does when nobody needs him: little habits, strolls, visits, sometimes a trip off screen. He hurries back when called. */
export interface Stagecraft { santa(): Santa; friends(): Friends; props(): THREE.Vector3[]; wide(): number; hoho(): void; travel(): void }

const HABITS: AnimName[] = ['stretch', 'yawn', 'belly_pat', 'look_around', 'warm_hands', 'groove', 'groove', 'tiptoe', 'check_list', 'check_list', 'wave', 'clap'];
const SHOWING_OFF: AnimName[] = ['twist', 'disco', 'floss', 'hula', 'moonwalk', 'flex', 'robot', 'swim', 'square_dance'];
/** Now and then something slips out, quietly. */
const OOPS: AnimName[] = ['fart', 'burp', 'hiccups', 'scratch_bum', 'scratch_bum', 'belly_jiggle', 'snore', 'eat_cookie', 'sneeze'];
const any = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];

export function createRoam(on: Stagecraft) {
  let wait = 5, last: AnimName | null = null, lastTrip = 0, clock = 0, awayUntil = 0, sent = false, travelling = false, side = 1, nextHo = 150 + Math.random() * 120, nextTrip = 240 + Math.random() * 120;
  const at = (x: number, z: number) => new THREE.Vector3(x, 0, z);
  const clear = (x: number, z: number) => on.props().every((p) => Math.hypot(p.x - x, p.z - z) > 1.75);
  function somewhere() {
    for (let i = 0; i < 30; i++) { const z = -1.5 + Math.random() * 2.3, x = (Math.random() * 2 - 1) * (3.0 - z * 0.3) * on.wide(); if (clear(x, z) && on.santa().group.position.distanceTo(at(x, z)) > 1.2) return at(x, z); }
    return at(0, 0);
  }
  const tree = () => { const p = on.props().filter((q) => q.x < -1.5 && q.z < 0)[0]; return p ? at(p.x + 1.95, p.z + 0.6) : at(-1, 0); };
  function habit() { let h = any(HABITS); if (h === last) h = any(HABITS); last = h; on.santa().play(h); }
  function oops() { let h = any(OOPS); if (h === last) h = any(OOPS); last = h; on.santa().play(h, false, 0.25); }
  function leave() { side = Math.random() < 0.7 ? 1 : -1; lastTrip = clock; awayUntil = clock + 9 + Math.random() * 5; on.santa().walk(at(side * 7.4 * on.wide(), -1.9)); }

  function whim() {
    const s = on.santa(), f = on.friends(), r = Math.random(), home = Math.hypot(s.group.position.x, s.group.position.z) < 0.4;
    if (!home && r < 0.3) { s.walk(at(0, 0)); return; }
    if (r < 0.06) { oops(); return; }
    if (r < 0.5) { habit(); return; }
    if (r < 0.68) { s.walk(somewhere(), false, () => { if (Math.random() < 0.6) habit(); }); return; }
    if (r < 0.76) { s.walk(tree(), false, () => { s.look(-0.8, 0.7, 3); s.play('belly_pat'); }); return; }
    if (r < 0.87) {
      const pal = any(['pip', 'juniper', 'comet'] as const), p = f.where(pal); if (!p) { habit(); return; }
      s.walk(at(p.x + (p.x > s.group.position.x ? -1.75 : 1.75), p.z + 0.1), false, () => { const q = f.where(pal); if (q) s.face(q); s.play(any(['wave', 'clap', 'laugh_quietly'] as const)); f.greet(pal, s.group.position); }); return;
    }
    if (r < 0.94) { s.play(any(SHOWING_OFF)); f.join(); return; }
    if (clock - lastTrip > 75 && clock < nextTrip - 40) leave(); else habit();
  }
  return {
    /** He was told to be quiet, so no ho ho ho for a while. */
    hush() { nextHo = clock + 300; },
    /** Somebody needs him, wherever he is. */
    call() { sent = travelling = false; awayUntil = 0; wait = 6; const s = on.santa(), p = s.group.position; if (Math.hypot(p.x, p.z) > 0.15 || s.walking) s.walk(at(0, 0), true); },
    /** A guest told him where to go. He stays there until he is called or told otherwise. */
    send(where: WalkTo) {
      const s = on.santa(); awayUntil = 0; travelling = false; wait = 5;
      if (where === 'home') { this.call(); return; }
      if (where === 'stroll') { sent = false; s.walk(somewhere(), false, () => s.walk(somewhere(), false, () => habit())); return; }
      sent = true;
      if (where === 'away') { side = 1; s.walk(at(7.4 * on.wide(), -1.9)); return; }
      s.walk(where === 'closer' ? at(0, 2.3) : where === 'tree' ? tree() : where === 'back' ? at(0.4, -2.2) : at((where === 'left' ? -1 : 1) * 2.1 * on.wide(), 0.9));
    },
    update(dt: number, free: boolean) {
      clock += dt; const s = on.santa();
      if (travelling && !s.walking) { travelling = false; if (awayUntil) { awayUntil = clock + 3.5; on.travel(); } }
      if (awayUntil && clock > awayUntil && !s.walking) { awayUntil = 0; // back again, sometimes from the other side
        if (Math.random() < 0.5) s.group.position.x *= -1;
        s.walk(Math.random() < 0.5 ? at(0, 0) : somewhere(), false, () => s.play(any(['wave', 'tada', 'check_list'] as const))); wait = 4; return; }
      // a ho ho ho every 4 to 8 minutes
      if (free && clock > nextHo && Math.abs(s.group.position.x) < 5 && !s.busy) { nextHo = clock + 240 + Math.random() * 240; s.play('laugh'); on.hoho(); wait = 4; return; }
      if (!free || s.busy || awayUntil) return;
      if ((wait -= dt) > 0) return;
      wait = 2.5 + Math.random() * 4.5;
      // every 5 to 9 minutes he walks off and turns up in another of his places
      if (!sent && clock > nextTrip) { nextTrip = clock + 300 + Math.random() * 240; leave(); travelling = true; return; }
      if (sent) { if (Math.abs(s.group.position.x) < 5) habit(); } else whim();
    },
    /** Go now, for trying it out. */
    trip() { nextTrip = 0; wait = 0; },
    get info() { return { sent, away: awayUntil > 0, wait: +wait.toFixed(1) }; },
  };
}
