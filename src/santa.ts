import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { AnimName, Outfit } from '../shared/types.ts';
import { paint } from './backdrops/kit.ts';
import { M, type Moment } from './follow.ts';
import { disposeTree, furMaterial, puffs3d, ring, rng, taper, trim, type Puff } from './fluff.ts';

export type Attitude = 'idle' | 'listen' | 'think' | 'talk';

/** `hand` is a point to reach for: out from the middle, up, and forward. `k` is how much it counts. */
interface Arm { out: number; fwd: number; twist: number; bend: number; swing: number; k: number; hand: number[]; pole: number[] }
interface Leg { out: number; fwd: number }
interface Pose {
  headX: number; headY: number; headZ: number; bodyX: number; bodyY: number; bodyZ: number; lift: number; belly: number;
  /** hop leaves the ground; x, y, z, rx and ry move all of him */
  hop: number; x: number; y: number; z: number; rx: number; ry: number;
  /** gags: all of him bigger or smaller, a balloon head, a swollen middle, a red face, closed eyes, a head that turns right round, a hat that flies up */
  size: number; big: number; fat: number; red: number; shut: number; spin: number; hat: number;
  brow: number; smile: number; L: Arm; R: Arm; legL: Leg; legR: Leg;
}
const arms = (): Arm => ({ out: 0.42, fwd: 0.18, twist: 0, bend: 0.55, swing: 0, k: 0, hand: [1, 1.2, 0.4], pole: [0.25, -1, -0.5] });
/** Reach for a point. The elbow leans toward the pole. */
function to(a: Arm, x: number, y: number, z: number, k: number, px = 0.25, py = -1, pz = -0.5) { a.hand = [x, y, z]; a.pole = [px, py, pz]; a.k = k; }
const rest = (): Pose => ({
  headX: 0, headY: 0, headZ: 0, bodyX: 0, bodyY: 0, bodyZ: 0, lift: 0, belly: 0, brow: 0, smile: 0.4,
  size: 0, big: 0, fat: 0, red: 0, shut: 0, spin: 0, hat: 0,
  hop: 0, x: 0, y: 0, z: 0, rx: 0, ry: 0, L: arms(), R: arms(), legL: { out: 0, fwd: 0 }, legR: { out: 0, fwd: 0 },
});

const S = Math.sin, PI = Math.PI;
const ease = (t: number, d: number, k = 0.25) => THREE.MathUtils.smoothstep(t, 0, k) * (1 - THREE.MathUtils.smoothstep(t, d - k, d));

let laugh = 0;
/** 0 before a, 1 after b. */
const up = THREE.MathUtils.smoothstep;
/** 1 between a and b, with soft edges. */
const mid = (t: number, a: number, b: number, e = 0.2) => up(t, a, a + e) * (1 - up(t, b - e, b));
/** Lies on his back, head to the left. */
function flat(p: Pose, d: number) { p.ry += PI / 2 * d; p.rx -= PI / 2 * d; p.y += 0.98 * d; p.x += 1.85 * d; p.z += 0.5 * d; }
/** Each clip bends the pose at time t. R is Santa's arm on screen right. */
const CLIPS: Record<AnimName, { len: number; run(p: Pose, t: number, k: number): void }> = {
  wave: { len: 2.6, run(p, t, k) { p.R.out += 1.95 * k; p.R.fwd += 0.25 * k; p.R.bend = 0.2; p.R.swing = (0.35 + S(t * 11) * 0.45) * k; p.headZ += -0.12 * k; p.smile = 1; p.brow += 0.6 * k; } },
  laugh: { len: 2.8, run(p, t, k) { const h = Math.abs(S(t * 9)); p.headX -= 0.24 * k; p.belly += h * 0.09 * k; laugh = 0.35 + h * 0.35; p.lift += h * 0.05 * k; p.L.out += 0.1 * k; p.R.out += 0.1 * k; p.L.fwd += 0.5 * k; p.R.fwd += 0.5 * k; p.L.bend += 1.1 * k; p.R.bend += 1.1 * k; p.L.twist = p.R.twist = 0.75 * k; p.smile = 1.2; p.brow += 0.7 * k; } },
  dance: { len: 6, run(p, t, k) { const b = t * 7.4; p.bodyZ += S(b / 2) * 0.13 * k; p.bodyY += S(b / 2) * 0.35 * k; p.lift += Math.abs(S(b / 2)) * 0.16 * k; p.headZ -= S(b / 2) * 0.16 * k; p.L.out += (0.9 + S(b / 2) * 0.7) * k; p.R.out += (0.9 - S(b / 2) * 0.7) * k; p.L.bend += 0.9 * k; p.R.bend += 0.9 * k; p.L.swing = S(b) * 0.4 * k; p.R.swing = -S(b) * 0.4 * k; p.smile = 1; } },
  nod: { len: 1.4, run(p, t, k) { p.headX += (0.12 + S(t * 11) * 0.17) * k; p.smile = 0.8; } },
  shrug: { len: 1.9, run(p, _t, k) { p.L.out += 0.45 * k; p.R.out += 0.45 * k; p.L.bend += 1.0 * k; p.R.bend += 1.0 * k; p.L.twist = p.R.twist = -0.6 * k; p.headZ += 0.2 * k; p.lift += 0.04 * k; p.brow += 1 * k; p.smile = 0.1; } },
  point: { len: 2.2, run(p, t, k) { p.R.out += 0.95 * k; p.R.fwd += 0.35 * k; p.R.bend = 0.55 - 0.45 * k; p.headY += 0.35 * k; p.bodyY += 0.15 * k; p.R.swing = S(t * 6) * 0.05 * k; p.brow += 0.5 * k; } },
  facepalm: { len: 2.6, run(p, t, k) { p.R.out -= 0.62 * k; p.R.fwd += 2.12 * k; p.R.bend -= 0.45 * k; p.R.twist = 0.3 * k; p.headX += 0.12 * k; p.headY += (0.12 + S(t * 5) * 0.06) * k; p.brow -= 0.8 * k; p.smile = 0; } },
  spin: { len: 1.7, run(p, t, k) { p.bodyY += THREE.MathUtils.smootherstep(t, 0.1, 1.5) * PI * 2; p.lift += S(Math.min(1, t / 1.6) * PI) * 0.35; p.L.out += 0.9 * k; p.R.out += 0.9 * k; p.smile = 1; } },
  // ---- for two ----
  kiss: { len: 2.6, run(p, t, k) { const b = mid(t, 0.4, 1.7, 0.35); p.bodyX += 0.2 * b; p.headX -= 0.05 * b; p.headZ -= 0.14 * b; p.lift += 0.07 * b; p.shut = b; p.L.fwd -= 0.35 * b; p.R.fwd -= 0.35 * b; p.legL.fwd -= 0.5 * b; p.red = 0.3 * k; p.smile = t > 1.7 ? 1.3 : 0.5; } },
  hug: { len: 3.8, run(p, t, k) { const b = mid(t, 0.3, 3.4, 0.45); for (const a of [p.L, p.R]) to(a, 0.6, 1.85, 1.5, b); p.bodyX += 0.12 * b; p.headZ += 0.2 * b; p.bodyZ += S(t * 3.2) * 0.07 * b; p.shut = b; p.red = 0.25 * k; p.smile = 1.2; } },
  scold: { len: 3.4, run(p, t, k) { to(p.R, 0.72 + S(t * 11) * 0.17, 2.4, 0.95, k); to(p.L, 0.98, 1.15, 0.42, k, 1, 0.1, -0.5); p.bodyX += 0.1 * k; p.headZ += S(t * 5.5) * 0.09 * k; p.headX += 0.06 * k; p.brow -= 0.9 * k; p.smile = t > 2.6 ? 1 : 0; laugh = 0.2 + Math.max(0, S(t * 9)) * 0.25 * mid(t, 0.3, 2.6); } },
  blush: { len: 3.4, run(p, t, k) { for (const a of [p.L, p.R]) to(a, 0.52, 2.25, 1.08, k); p.red = 0.85 * k; p.headZ += S(t * 3) * 0.14 * k; p.bodyZ -= S(t * 3) * 0.07 * k; p.headX += 0.08 * k; p.brow += 0.8 * k; p.smile = 1.3; } },
  curtsy: { len: 2.8, run(p, t, k) { const b = mid(t, 0.3, 2.2, 0.5); for (const a of [p.L, p.R]) to(a, 1.2, 1.0, 0.4, k, 1, 0.2, -0.3); p.lift -= 0.16 * b; p.headX += 0.28 * b; p.bodyX += 0.1 * b; p.legL.fwd -= 0.45 * b; p.smile = 1.2; } },
  // ---- poses ----
  // ---- slapstick: the sounds and props are in gags.ts ----
  fart: { len: 3.6, run(p, t, k) { const b = mid(t, 0.75, 1.95, 0.15), w = mid(t, 2.05, 3.5); p.ry -= 0.95 * mid(t, 0.1, 3.4, 0.4); p.headY += (0.75 * (1 - w) + 0.2) * k; p.bodyX += 0.3 * b; p.bodyZ += (0.12 + S(t * 75) * 0.025) * b; p.legR.out += 0.5 * b; p.red = 0.35 * b; p.brow += (t < 0.75 ? 1.2 : -0.5 * b) * k; p.shut = b * 0.9; if (w > 0) to(p.L, 0.35 + S(t * 13) * 0.3, 2.3, 1.15, w); p.smile = t > 1.9 ? 1.3 : 0.2; } },
  rocket_fart: { len: 6, run(p, t, k) { const sq = mid(t, 0.2, 1.05, 0.3), fly = up(t, 1.0, 2.3), fall = up(t, 3.3, 3.85); p.lift -= 0.16 * sq; p.bodyX += 0.25 * sq; p.red = 0.8 * mid(t, 0.3, 2.4); p.bodyZ += S(t * 60) * 0.03 * mid(t, 0.5, 2.3); p.y += 7 * fly * fly * (1 - fall * fall); if (t > 1 && t < 3.8) { for (const a of [p.L, p.R]) to(a, 1.1, 2.95, 0.2, k); p.smile = 1.2; laugh = 0.7; } p.lift -= 0.2 * mid(t, 3.82, 4.3, 0.12); p.fat += 0.25 * mid(t, 3.82, 4.2, 0.1); const d = mid(t, 4.1, 5.9); p.headZ += S(t * 5) * 0.25 * d; p.bodyZ += S(t * 4) * 0.1 * d; } },
  burp: { len: 2.8, run(p, t, k) { const b = mid(t, 0.7, 1.55, 0.1); to(p.R, 0.3, 1.45 + S(t * 14) * 0.05, 1.1, k * (1 - up(t, 1.5, 1.7))); p.belly += 0.07 * mid(t, 0.1, 0.8) - 0.03 * b; laugh = b; p.headX -= 0.2 * b; p.headZ += S(t * 50) * 0.02 * b; p.bodyX -= 0.06 * b; if (t > 1.6) to(p.R, 0.1, 2.15, 1.12, k); p.red = 0.5 * up(t, 1.5, 1.8) * k; p.brow += 1.1 * k; p.smile = t > 1.6 ? 1.2 : 0.4; } },
  sneeze: { len: 4, run(p, t, k) { const a = up(t, 0.3, 0.6) * 0.3 + up(t, 0.95, 1.25) * 0.3 + up(t, 1.6, 2.0) * 0.4, go = up(t, 2.15, 2.22), b = go * (1 - up(t, 2.5, 3.1)); p.headX += -0.42 * a * (1 - go) + 0.55 * b; p.bodyX += -0.14 * a * (1 - go) + 0.42 * b; laugh = Math.max(0.6 * a * (1 - go), b); p.shut = Math.max(a * 0.8 * (1 - go), b); p.brow += 1.2 * a * (1 - go) - b; p.hop += 0.2 * mid(t, 2.15, 2.5, 0.12); p.z -= 0.35 * b; const h = THREE.MathUtils.clamp((t - 2.17) / 1.05, 0, 1); p.hat = S(h * PI) * 0.95; p.belly += 0.06 * a * (1 - go); if (t > 3) to(p.R, 0.1, 2.3, 1.12, k); p.smile = t > 2.9 ? 0.9 : 0; } },
  hiccups: { len: 4.4, run(p, t, k) { for (const h of [0.5, 1.35, 2.05, 3.2]) { const b = mid(t, h, h + 0.3, 0.09); p.hop += 0.2 * b; p.headX -= 0.22 * b; p.belly += 0.07 * b; laugh = Math.max(laugh, b * 0.6); p.L.out += 0.4 * b; p.R.out += 0.4 * b; p.brow += 1.4 * b; } if (t > 2.4 && t < 3.1) p.smile = 1.1; else p.smile = 0.1; p.red = 0.2 * k; } },
  belly_jiggle: { len: 3.8, run(p, t, k) { const w = [0.3, 1.3, 2.3].reduce((s, h) => s + (t > h ? S((t - h) * 21) * Math.exp(-(t - h) * 3.2) : 0), 0); p.fat += w * 0.16; p.lift += w * 0.05; for (const a of [p.L, p.R]) to(a, 0.75, 1.15 + w * 0.12, 0.85, k); p.headX += 0.18 * k; p.smile = 1.1; laugh = 0.3 * k; } },
  belly_drum: { len: 4.8, run(p, t, k) { const b = t * 5, l = Math.max(0, S(b * PI)), r = Math.max(0, -S(b * PI)); to(p.L, 0.42, 1.5, 1.42 - l * 0.4, k, 1, 0, 0); to(p.R, 0.42, 1.5, 1.42 - r * 0.4, k, 1, 0, 0); p.fat += (l + r) * 0.035 * k; p.headX += S(b * PI) * 0.07 * k; p.headZ += S(b * PI / 2) * 0.16 * k; p.bodyY += S(b * PI / 2) * 0.12 * k; p.smile = 1.2; } },
  banana_slip: { len: 6, run(p, t, k) { const f = up(t, 0.95, 1.35) * (1 - up(t, 4.6, 5.5)); if (t < 0.95) { p.legL.fwd += S(t * 11) * 0.4 * k; p.legR.fwd -= S(t * 11) * 0.4 * k; p.headY += 0.5 * k; p.smile = 1; } flat(p, f); p.y += S(THREE.MathUtils.clamp((t - 0.95) / 0.5, 0, 1) * PI) * 0.95; if (t > 0.95 && t < 4.6) { const w = 1 - up(t, 1.5, 2); p.legL.fwd += (0.5 + S(t * 19) * 0.5 * w) * f; p.legR.fwd += (0.75 - S(t * 19) * 0.5 * w) * f; for (const a of [p.L, p.R]) to(a, 1.45, 2.2 + S(t * 20 + a.hand[0]) * 0.4 * w, 0.1, f); laugh = 0.8 * w; p.shut = w * 0 + mid(t, 1.6, 3.6) * 0.8; p.brow += 1.3 * w; p.smile = 0; } if (t > 4.6) p.smile = 1; } },
  inflate: { len: 7, run(p, t, k) { const n = [0.3, 0.9, 1.5, 2.1].reduce((s, h) => s + up(t, h, h + 0.35), 0) / 4, out = up(t, 3.3, 4.9), f = n * (1 - out), z = mid(t, 3.3, 5.1, 0.25), q = (t - 3.3) * 7; p.fat += f * 0.95 + S(t * 9) * 0.02 * f; p.big += f * 0.12; p.y += 0.75 * up(t, 2.1, 3.2) * (1 - up(t, 4.7, 5.2)) + (0.8 + S(q) * 0.75) * z; p.x += S(q * 0.62) * 1.5 * z; p.bodyZ += S(q * 0.9) * 0.5 * z; p.headZ -= S(q * 0.9) * 0.3 * z; for (const a of [p.L, p.R]) { a.out += 0.95 * Math.max(f, z); a.bend *= 1 - f; } for (const l of [p.legL, p.legR]) l.out += 0.3 * f; p.red = 0.45 * f; p.brow += 1.2 * k * (1 - out); laugh = 0.9 * z; p.smile = t > 5.2 ? 0.9 : 0; const d = mid(t, 5.1, 6.9); p.headZ += S(t * 6) * 0.2 * d; } },
  big_head: { len: 4, run(p, t, k) { const g = up(t, 0.3, 0.6) * (1 - up(t, 3.1, 3.25)), w = S((t - 0.6) * 16) * Math.exp(-Math.max(0, t - 0.6) * 2.4) * (t > 0.6 ? 1 : 0); p.big += g * (0.72 + w * 0.22); p.headZ += S(t * 3.4) * 0.2 * g; p.bodyZ -= S(t * 3.4) * 0.1 * g; for (const a of [p.L, p.R]) to(a, 1.45, 2.3, 0.3, k * g); p.brow += 1.2 * g; p.smile = t > 3.2 ? 1.2 : 0.3; } },
  shrink: { len: 5, run(p, t, k) { const g = up(t, 0.25, 0.7) * (1 - up(t, 3.9, 4.05)), w = t > 4.05 ? S((t - 4.05) * 20) * Math.exp(-(t - 4.05) * 5) : 0; p.size += -0.72 * g + w * 0.14; const s = mid(t, 1.1, 3.7); p.headX -= 0.35 * s; to(p.R, 1.2 + S(t * 14) * 0.2, 2.85, 0.3, s); p.hop += Math.abs(S(t * 9)) * 0.35 * s; p.brow += k; laugh = 0.4 * s; p.smile = 1.1; } },
  head_spin: { len: 3.8, run(p, t, k) { p.spin = THREE.MathUtils.smootherstep(t, 0.3, 2.3) * PI * 6; const d = mid(t, 2.2, 3.7); p.headZ += S(t * 7) * 0.25 * d; p.bodyZ -= S(t * 7) * 0.08 * d; p.L.out += 0.5 * k; p.R.out += 0.5 * k; p.brow += k; p.smile = 0.5; } },
  eat_cookie: { len: 5.6, run(p, t, k) { let c = 0; for (const h of [1.1, 2.3, 3.5]) c = Math.max(c, mid(t, h - 0.35, h + 0.12, 0.2)); const chew = [1.1, 2.3, 3.5].some((h) => t > h + 0.1 && t < h + 0.8); for (const a of [p.L, p.R]) to(a, 0.4, 2.05 + c * 0.12, 1.32 - c * 0.12, k * (1 - up(t, 3.75, 4.1))); laugh = Math.max(c, chew ? 0.25 + S(t * 22) * 0.25 : 0); p.headX += 0.2 * c - 0.05; p.smile = 1.1; if (t > 4.1) { to(p.R, 0.35, 1.4 + S(t * 9) * 0.1, 1.1, k); p.belly += 0.04 * k; } } },
  pie_in_face: { len: 5, run(p, t, k) { const b = mid(t, 0.95, 1.7, 0.09); if (t < 0.9) { p.R.out += 1.8 * k; p.R.bend = 0.2; p.R.swing = S(t * 12) * 0.4; p.smile = 1; } p.headX -= 0.4 * b; p.bodyX -= 0.22 * b; p.z -= 0.25 * b; p.hop += 0.1 * b; const w = mid(t, 2.4, 3.6); to(p.L, 0.25, 2.5 + S(t * 9) * 0.25, 1.25, w); to(p.R, 0.25, 2.5 - S(t * 9) * 0.25, 1.25, w); p.headZ += S(t * 9) * 0.1 * w; p.L.out += 0.7 * mid(t, 1, 2.3); p.R.out += 0.7 * mid(t, 1, 2.3); p.smile = t > 3.3 ? 1.3 : 0.2; if (t > 3.4) laugh = 0.4 + S(t * 9) * 0.2; } },
  snow_on_head: { len: 4.6, run(p, t, k) { const b = mid(t, 0.75, 1.3, 0.09), s = mid(t, 2.1, 3.3); p.lift -= 0.16 * b; p.headX += 0.2 * b; p.shut = Math.max(b, s * 0.9); p.headY += S(t * 30) * 0.4 * s; p.headZ += S(t * 25) * 0.12 * s; p.bodyY += S(t * 30 - 0.6) * 0.18 * s; p.brow += (t < 2 ? -0.6 : 0.6) * k; p.smile = t > 3.2 ? 1.2 : 0; } },
  dizzy: { len: 4.2, run(p, t, k) { const a = t * 4.4; p.bodyZ += S(a) * 0.17 * k; p.bodyX += Math.cos(a) * 0.1 * k; p.headZ += S(a - 0.8) * 0.28 * k; p.headX += Math.cos(a - 0.8) * 0.16 * k; p.x += S(a) * 0.12 * k; p.L.out += (0.6 + S(a) * 0.3) * k; p.R.out += (0.6 - S(a) * 0.3) * k; laugh = 0.3 * k; p.shut = 0.45 * k; p.smile = 0.2; } },
  faint: { len: 5.6, run(p, t, k) { const f = up(t, 1.25, 1.75) * (1 - up(t, 4.3, 5.1)); to(p.R, 0.2, 2.95, 0.85, k * mid(t, 0.05, 4.3), 1, 0.6, 0.2); p.headX -= 0.25 * mid(t, 0.2, 1.6); p.bodyZ += S(t * 5) * 0.06 * mid(t, 0.3, 1.3); flat(p, f); p.shut = mid(t, 0.7, 4.2); p.brow += k; p.smile = t > 4.2 ? 1 : 0; if (t > 3.2 && t < 3.5) p.shut = 0; } },
  scratch_bum: { len: 3.6, run(p, t, k) { p.ry -= 0.9 * mid(t, 0, 3.5, 0.4); p.headY += 0.7 * k; to(p.L, 0.62, 0.98 + S(t * 17) * 0.13, -0.85, k, 1, 0.2, -0.6); p.bodyX += 0.16 * k; p.bodyZ += S(t * 17) * 0.025 * k; p.shut = mid(t, 1, 2.7); p.smile = 1.2; p.brow += 0.6 * k; } },
  snore: { len: 7, run(p, t, k) { const s = mid(t, 0.2, 5.9, 0.7), b = S(t * PI / 0.95); p.headX += (0.3 - b * 0.1) * s; p.headZ += 0.16 * s; p.bodyX += 0.09 * s; p.belly += b * 0.05 * s; p.shut = t < 6 ? s : 0; laugh = Math.max(0, b) * 0.35 * s; p.L.fwd *= 1 - s; p.R.fwd *= 1 - s; const w = mid(t, 5.95, 6.5, 0.08); p.hop += 0.25 * w; p.brow += 1.6 * w; p.L.out += 0.9 * w; p.R.out += 0.9 * w; p.smile = 0.2 * k; } },
  shiver: { len: 3.8, run(p, t, k) { const j = S(t * 62) * 0.03 * k; p.bodyZ += j; p.headZ -= j * 1.6; p.x += j * 0.7; to(p.L, -0.1, 1.72, 1.05, k); to(p.R, -0.1, 1.55, 1.12, k); p.lift += 0.05 * k; p.headX += 0.14 * k; laugh = 0.12 + Math.max(0, S(t * 45)) * 0.18 * k; p.brow += 0.9 * k; p.smile = 0; p.legL.out -= 0.05 * k; p.legR.out -= 0.05 * k; } },
  embarrassed: { len: 4, run(p, t, k) { to(p.L, 0.02, 0.95, 1.16, k); to(p.R, 0.14, 0.9, 1.2, k); p.red = 0.75 * k; p.headX += 0.12 * k; p.headY += (t < 1.4 ? -0.55 : t < 2.5 ? 0.55 : 0) * k; p.headZ += 0.1 * k; p.bodyX += 0.12 * k; p.lift -= 0.05 * k; p.brow += 1.3 * k; p.smile = t > 2.5 ? 1.2 : 0; } },
  spicy: { len: 5.6, run(p, t, k) { const h = up(t, 0.4, 1.9) * (1 - up(t, 4.4, 5.3)), s = mid(t, 1.7, 3.0), f = mid(t, 3.05, 4.25, 0.12); p.red = h; p.headZ += S(t * 48) * 0.035 * s; p.lift += S(t * 48) * 0.012 * s; p.hat = Math.abs(S(t * 11)) * 0.3 * s; for (const a of [p.L, p.R]) to(a, 0.75 + S(t * 16 + a.hand[0]) * 0.1, 2.15 + S(t * 16) * 0.12, 1.0, mid(t, 0.5, 3)); laugh = Math.max(0.4 * mid(t, 0.5, 1.8), f); p.headX -= 0.12 * f; p.bodyX += 0.1 * f; for (const a of [p.L, p.R]) a.out += 0.9 * f; p.brow += (1.2 - f * 1.8) * k; p.smile = t > 4.5 ? 1.1 : 0; } },
  chicken: { len: 6, run(p, t, k) { const f = mid(t, 0.1, 3.9), b = S(t * 13), sq = mid(t, 3.9, 5.0, 0.25); for (const a of [p.L, p.R]) to(a, 0.72, 1.85, 0.5, k, 1, 0.1 + b * 0.8 * f, 0); p.headX += Math.max(0, S(t * 6.5)) * 0.3 * f; p.headY += S(t * 3.2) * 0.4 * f; p.bodyX += 0.22 * f; p.lift += Math.abs(S(t * 6.5)) * 0.08 * f - 0.2 * sq; p.legL.fwd += Math.max(0, S(t * 6.5)) * 0.4 * f; p.legR.fwd += Math.max(0, -S(t * 6.5)) * 0.4 * f; p.red = 0.5 * sq; p.bodyZ += S(t * 55) * 0.02 * sq; p.brow += k; p.smile = t > 4.9 ? 1.3 : 0.4; } },
  air_guitar: { len: 6, run(p, t, k) { const b = t * 8.5, s = S(b); to(p.L, 1.35, 2.05 + S(t * 2.2) * 0.2, 0.7, k); to(p.R, 0.32, 1.3 + s * 0.22, 1.12, k); p.headX += (0.12 + s * 0.24) * k; p.bodyZ -= 0.15 * k; p.bodyX -= 0.1 * mid(t, 3.6, 5.8) * k; p.legL.out += 0.32 * k; p.legR.out += 0.32 * k; if (t > 3.4) p.legR.fwd += Math.abs(S(b / 2)) * 0.6 * k; p.hop += t > 3.4 ? Math.abs(S(b / 2)) * 0.12 * k : 0; laugh = 0.45 * k; p.brow -= 0.4 * k; p.smile = 1.2; } },
  // ---- poses ----
  clap: { len: 3, run(p, t, k) { const o = 0.12 + Math.abs(S(t * 9)) * 0.42; to(p.L, o, 1.72, 0.98, k); to(p.R, o, 1.72, 0.98, k); p.smile = 1; p.lift += Math.abs(S(t * 9)) * 0.03; p.brow += 0.5 * k; } },
  bow: { len: 3, run(p, t, k) { const b = THREE.MathUtils.smoothstep(t, 0.2, 0.9) * (1 - THREE.MathUtils.smoothstep(t, 1.9, 2.7)); p.bodyX += 0.62 * b; p.headX += 0.25 * b; to(p.L, -0.05, 1.2, 1.08, k); to(p.R, 1.55, 1.55, -0.1, k); p.smile = 0.9; } },
  dab: { len: 3.4, run(p, t, k) { const m = t < 1.6, j = Math.min(1, k * 1.3) * Math.min(1, Math.abs(t - 1.6) * 5), s = m ? 1 : -1; to(m ? p.R : p.L, 1.5, 2.55, 0.1, j); to(m ? p.L : p.R, -0.25, 2.1, 1.05, j, 1, 0.3, 0.4); p.headY -= 0.5 * s * j; p.headX += 0.42 * j; p.bodyZ += 0.16 * s * j; p.lift -= 0.05 * j; p.smile = 0.8; } },
  flex: { len: 3.4, run(p, t, k) { const h = Math.abs(S(t * 4.2)); for (const a of [p.L, p.R]) to(a, 1.22 - h * 0.14, 2.5 + h * 0.06, 0.22, k, 1, 0, 0); p.bodyY += S(t * 2.1) * 0.35 * k; p.belly += h * 0.03 * k; p.headZ += S(t * 2.1) * 0.12 * k; p.brow += 0.8 * k; p.smile = 1; } },
  hands_up: { len: 3.2, run(p, t, k) { const w = S(t * 8) * 0.18; to(p.L, 1.12 + w, 2.9, 0.25, k); to(p.R, 1.12 - w, 2.9, 0.25, k); p.bodyZ += S(t * 4) * 0.08 * k; p.lift += Math.abs(S(t * 8)) * 0.07 * k; p.smile = 1.1; p.brow += 0.8 * k; } },
  tada: { len: 2.6, run(p, t, k) { const u = THREE.MathUtils.smoothstep(t, 0, 0.35); for (const a of [p.L, p.R]) to(a, 1.55, 1.7 + u * 0.7, 0.55, k); p.legR.out += 0.4 * k; p.bodyZ -= 0.1 * k; p.headX -= 0.12 * k; p.hop += S(Math.min(1, t / 0.45) * PI) * 0.22; p.smile = 1.2; p.brow += 1 * k; } },
  hero: { len: 3.6, run(p, t, k) { for (const a of [p.L, p.R]) to(a, 1.0, 1.12, 0.45, k, 1, 0.1, -0.5); p.bodyX -= 0.1 * k; p.headX -= 0.14 * k; p.headY += (0.35 + S(t * 1.2) * 0.1) * k; p.legL.out += 0.16 * k; p.legR.out += 0.16 * k; p.belly += 0.04 * k; p.brow += 0.3 * k; p.smile = 0.8; } },
  salute: { len: 2.4, run(p, _t, k) { to(p.R, 0.78, 2.72, 0.75, k, 1, 0, 0); p.bodyX -= 0.05 * k; p.headX -= 0.05 * k; p.smile = 0.6; p.brow += 0.4 * k; } },
  blow_kiss: { len: 2.8, run(p, t, k) { const o = THREE.MathUtils.smoothstep(t, 1, 1.5); to(p.R, 0.12 + o * 1.0, 2.12 - o * 0.1, 1.08 - o * 0.2, k); p.headZ += 0.16 * k; p.bodyX += 0.08 * o * k; p.smile = 1; p.brow += 0.6 * k; } },
  karate: { len: 4.2, run(p, t, k) { const b = Math.floor(t / 0.6), u = THREE.MathUtils.smoothstep(t % 0.6, 0, 0.16), r = b % 2 === 0, kick = b === 5; to(p.R, r ? 0.35 : 0.8, 1.75, r ? 0.5 + u * 0.7 : 0.55, k); to(p.L, r ? 0.8 : 0.35, 1.75, r ? 0.55 : 0.5 + u * 0.7, k); p.bodyY += (r ? -0.3 : 0.3) * k; if (kick) { p.legR.fwd += 1.35 * u * k; p.bodyX -= 0.22 * u * k; } p.brow -= 0.7 * k; p.smile = 0.1; if (u < 0.6) laugh = 0.3 * k; } },
  meditate: { len: 6, run(p, t, k) { p.y += (0.5 + S(t * 1.6) * 0.09) * k; for (const l of [p.legL, p.legR]) { l.fwd += 1.35 * k; l.out -= 0.42 * k; } for (const a of [p.L, p.R]) to(a, 1.05, 1.18, 0.85, k, 1, -0.2, 0); p.headX += 0.05 * k; p.headY *= 1 - k; p.smile = 1; } },
  // ---- dances ----
  disco: { len: 6.5, run(p, t, k) { const b = t * 7.2, m = t < 3.2, a = m ? p.R : p.L, o = m ? p.L : p.R, up = THREE.MathUtils.smoothstep(S(b / 2), -0.4, 0.4); to(a, -0.05 + up * 1.4, 1.2 + up * 1.65, 0.98 - up * 0.75, k); to(o, 1.0, 1.12, 0.45, k, 1, 0.1, -0.5); p.bodyZ += S(b / 2) * 0.13 * (m ? -1 : 1) * k; p.bodyY += S(b / 2) * 0.22 * (m ? 1 : -1) * k; p.lift += Math.abs(S(b / 2)) * 0.1 * k; (m ? p.legR : p.legL).out += 0.28 * k; p.headY += (m ? 0.3 : -0.3) * up * k; p.smile = 1.1; } },
  worm: { len: 6, run(p, t, k) { const d = THREE.MathUtils.smootherstep(t, 0, 0.8) * (1 - THREE.MathUtils.smootherstep(t, 5.1, 6)), w = t * 8.5; p.ry -= PI / 2 * d; p.rx += (PI / 2 + S(w) * 0.27) * d; p.y += (1.02 + Math.max(0, S(w + 1.2)) * 0.2) * d; p.x += (1.5 - (t - 3) * 0.12) * d; p.z += 0.75 * d; p.legL.fwd -= (0.35 + S(w - 1.5) * 0.45) * d; p.legR.fwd -= (0.35 + S(w - 1.5) * 0.45) * d; p.headX -= (0.88 + S(w + 0.9) * 0.24) * d; for (const a of [p.L, p.R]) to(a, 1.15, 2.35, 0.75 + S(w) * 0.2, Math.min(k, d)); p.smile = 1.1; } },
  macarena: { len: 8.6, run(p, t, k) { const b = t / 0.42, seq: [number, number, number][] = [[0.55, 1.8, 1.1], [0.62, 2.05, 1.08], [-0.2, 1.95, 1.02], [0.85, 2.85, 0.4], [-0.15, 1.15, 1.08], [1.0, 1.05, 0.5]]; const at = (v: number) => seq[Math.max(0, Math.min(5, Math.floor(v / 2)))]; const wig = b > 12 ? THREE.MathUtils.smoothstep(b, 12, 12.6) : 0; to(p.R, ...at(b), k); to(p.L, ...at(b - 1), k); p.bodyZ += (S(b * PI) * 0.05 + S(b * PI) * 0.12 * wig) * k; p.bodyY += S(b * PI) * 0.3 * wig * k; p.lift += Math.abs(S(b * PI / 2)) * 0.05 * k; if (b > 17) p.hop += Math.max(0, S((b - 17) / 2 * PI)) * 0.4 * k; p.smile = 1; } },
  twist: { len: 6, run(p, t, k) { const s = S(t * 8), d = 0.5 + S(t * 1.3) * 0.5; p.bodyY += s * 0.5 * k; p.lift -= d * 0.1 * k; p.legL.out += 0.12 * k; p.legR.out += 0.12 * k; p.legL.fwd += s * 0.12 * k; p.legR.fwd -= s * 0.12 * k; to(p.L, 0.95, 1.65, 0.75 + s * 0.3, k); to(p.R, 0.95, 1.65, 0.75 - s * 0.3, k); p.headY -= s * 0.35 * k; p.smile = 1; } },
  floss: { len: 6, run(p, t, k) { const b = t * 9, s = THREE.MathUtils.clamp(S(b) * 1.8, -1, 1), f = Math.floor(b / PI) % 3 === 1 ? -1 : 1; to(p.R, 0.95 + s * 0.45, 1.2, (f > 0 ? 0.85 : -0.4) + 0.1, k); to(p.L, 0.95 - s * 0.45, 1.2, (f > 0 ? -0.4 : 0.85) + 0.1, k); p.bodyZ += s * 0.14 * k; p.x -= s * 0.1 * k; p.headZ -= s * 0.1 * k; p.lift += 0.02 * k; p.smile = 0.9; } },
  robot: { len: 6.4, run(p, t, k) { const i = Math.floor(t / 0.55) % 6, R: [number, number, number][] = [[1.1, 2.45, 0.5], [1.2, 1.2, 0.75], [0.75, 1.8, 1.05], [1.55, 1.9, 0.2], [1.1, 2.45, 0.5], [0.6, 1.5, 1.15]], L: [number, number, number][] = [[1.2, 1.2, 0.75], [1.1, 2.45, 0.5], [1.55, 1.9, 0.2], [0.75, 1.8, 1.05], [1.55, 1.9, 0.2], [0.6, 1.5, 1.15]]; to(p.R, ...R[i], k, 1, 0, 0); to(p.L, ...L[i], k, 1, 0, 0); p.headY = [-0.5, 0.5, 0, -0.5, 0.5, 0][i] * k; p.bodyY = [0.3, -0.3, 0.3, 0, -0.3, 0][i] * k; p.headX = [0, 0, 0.2, 0, 0, -0.15][i] * k; p.bodyX += i === 5 ? 0.2 * k : 0; p.smile = 0.2; p.brow = 0; } },
  horse_dance: { len: 7, run(p, t, k) { const b = t * 7.6, h = Math.abs(S(b)), lasso = t > 3.4; p.hop += h * 0.14 * k; const g = Math.floor(b / PI) % 4; p.legL.out += (g === 0 || g === 2 ? 0.4 : 0.08) * k; p.legR.out += (g === 1 || g === 3 ? 0.4 : 0.08) * k; if (lasso) { to(p.R, 1.05 + Math.cos(t * 11) * 0.2, 2.85, 0.25 + S(t * 11) * 0.3, k); to(p.L, 0.25, 1.55, 1.08, k); } else { to(p.R, 0.0, 1.5 - h * 0.12, 1.1, k); to(p.L, 0.1, 1.62 - h * 0.12, 1.08, k); } p.bodyY += S(b / 4) * 0.2 * k; p.smile = 1; } },
  ymca: { len: 7.2, run(p, t, k) { const i = Math.floor(t / 0.9) % 4; if (i === 0) { to(p.L, 1.3, 2.85, 0.1, k); to(p.R, 1.3, 2.85, 0.1, k); } if (i === 1) { to(p.L, 0.85, 2.5, 0.75, k, 1, 0.8, 0); to(p.R, 0.85, 2.5, 0.75, k, 1, 0.8, 0); } if (i === 2) { to(p.L, 1.35, 2.75, 0.15, k); to(p.R, -0.35, 2.75, 1.0, k, 1, 0.8, 0.2); p.bodyZ += 0.14 * k; } if (i === 3) { to(p.L, 0.82, 3.0, 0.3, k, 1, 0.4, 0); to(p.R, 0.82, 3.0, 0.3, k, 1, 0.4, 0); } p.hop += S(Math.min(1, (t % 0.9) / 0.4) * PI) * 0.1 * k; p.smile = 1.1; p.brow += 0.5 * k; } },
  kicks: { len: 6, run(p, t, k) { const b = t * 5, s = S(b), l = Math.max(0, s), r = Math.max(0, -s); p.legL.fwd += l * 1.35 * k; p.legR.fwd += r * 1.35 * k; p.hop += Math.abs(S(b)) * 0.1 * k; p.bodyX -= Math.abs(s) * 0.1 * k; for (const a of [p.L, p.R]) to(a, 1.5, 1.95, 0.2, k); p.bodyY += s * 0.12 * k; p.smile = 1.1; } },
  moonwalk: { len: 5.6, run(p, t, k) { const d = THREE.MathUtils.smootherstep(t, 0, 0.6) * (1 - THREE.MathUtils.smootherstep(t, 5, 5.6)), u = THREE.MathUtils.clamp((t - 0.6) / 4.2, 0, 1), s = S(t * 5.5); p.ry -= 1.25 * d; p.x += (-0.95 + u * 1.9) * d; p.z += 0.35 * d; p.legL.fwd += s * 0.45 * k; p.legR.fwd -= s * 0.45 * k; p.bodyX += 0.12 * k; p.headX += Math.abs(S(t * 5.5)) * 0.14 * k; to(p.L, 1.0, 1.25, 0.35 - s * 0.45, k); to(p.R, 1.0, 1.25, 0.35 + s * 0.45, k); p.smile = 0.8; } },
  headbang: { len: 4.6, run(p, t, k) { const b = S(t * 11); p.headX += (0.18 + b * 0.38) * k; p.bodyX += (0.14 + b * 0.1) * k; to(p.R, 1.15, 2.75 + b * 0.12, 0.4, k); to(p.L, 0.8, 1.5, 0.85, k); p.legL.out += 0.2 * k; p.legR.out += 0.2 * k; p.brow -= 0.4 * k; p.smile = 1; laugh = 0.25 * k; } },
  hula: { len: 6.5, run(p, t, k) { const a = t * 4.6, m = S(t * 0.97) > 0 ? 1 : -1, w = S(t * 5) * 0.14; p.bodyZ += Math.cos(a) * 0.13 * k; p.bodyX += S(a) * 0.09 * k; p.x += Math.cos(a) * 0.09 * k; to(p.R, m > 0 ? 1.5 : 0.05, 1.8 + w, m > 0 ? 0.45 : 1.1, k); to(p.L, m > 0 ? 0.05 : 1.5, 1.8 - w, m > 0 ? 1.1 : 0.45, k); p.headY += 0.35 * m * k; p.smile = 1; } },
  swim: { len: 5.5, run(p, t, k) { const a = t * 5; p.bodyX += 0.3 * k; p.headX -= 0.25 * k; to(p.R, 0.95, 2.0 + S(a) * 0.75, 0.45 + Math.cos(a) * 0.65, k); to(p.L, 0.95, 2.0 - S(a) * 0.75, 0.45 - Math.cos(a) * 0.65, k); p.bodyY += Math.cos(a) * 0.3 * k; p.legL.fwd += S(a * 2) * 0.2 * k; p.legR.fwd -= S(a * 2) * 0.2 * k; p.headZ += S(a) * 0.1 * k; p.smile = 1; } },
  square_dance: { len: 7.6, run(p, t, k) { const b = t / 0.475, i = Math.floor(b) % 4, side = Math.floor(b / 4) % 2 ? 1 : -1, s = S(b * PI); p.x += side * (i === 3 ? 0.3 : (i + 1) * 0.1) * k; if (i === 3) { to(p.L, 0.12, 2.0, 1.02, k); to(p.R, 0.12, 2.0, 1.02, k); } else { to(p.L, 1.25, 1.75 + s * 0.35, 0.65, k); to(p.R, 1.25, 1.75 - s * 0.35, 0.65, k); } (side > 0 ? p.legR : p.legL).out += (i % 2 ? 0.05 : 0.3) * k; p.bodyZ += s * 0.07 * k; p.lift += Math.abs(s) * 0.06 * k; p.headZ += side * 0.1 * k; p.smile = 1; } },
  // ---- little habits, for when nobody needs him ----
  stretch: { len: 3.8, run(p, t, k) { const u = THREE.MathUtils.smoothstep(t, 0.2, 1.4) * (1 - THREE.MathUtils.smoothstep(t, 2.6, 3.4)); for (const a of [p.L, p.R]) to(a, 1.45 - u * 0.4, 1.9 + u * 1.05, 0.25, k); p.bodyX -= 0.12 * u; p.headX -= 0.22 * u; p.lift += 0.09 * u; p.bodyZ += S(t * 1.8) * 0.12 * u; laugh = 0.25 * u; p.smile = 0.9; } },
  yawn: { len: 3.4, run(p, t, k) { const u = THREE.MathUtils.smoothstep(t, 0.3, 1.2) * (1 - THREE.MathUtils.smoothstep(t, 2.0, 2.8)); laugh = 0.85 * u; p.headX -= 0.28 * u; to(p.R, 0.2, 2.05, 1.12, k * Math.max(u, 0.001)); p.belly += 0.05 * u; p.lift += 0.04 * u; p.brow += 0.9 * u; p.smile = 1 * k; } },
  belly_pat: { len: 3.2, run(p, t, k) { const h = Math.abs(S(t * 6.5)); to(p.L, 0.42, 1.2, 1.12 + h * 0.14, k); to(p.R, 0.42, 1.2, 1.12 + (1 - h) * 0.14, k); p.belly += h * 0.05 * k; p.headX += 0.12 * k; p.bodyX -= 0.05 * k; p.smile = 1; } },
  look_around: { len: 4.2, run(p, t, k) { const s = S(t * 1.5); p.headY += s * 0.75 * k; p.bodyY += s * 0.25 * k; if (t > 1 && t < 3.4) to(s > 0 ? p.R : p.L, 0.8, 2.7, 0.78, k, 1, 0, 0); p.brow += 0.6 * k; } },
  warm_hands: { len: 3.6, run(p, t, k) { const r = S(t * 15) * 0.08; to(p.L, 0.12, 1.85 + r, 1.0, k); to(p.R, 0.12, 1.85 - r, 1.0, k); p.headX += 0.16 * k; p.lift += Math.abs(S(t * 7)) * 0.03 * k; p.smile = 0.9; if (t > 2 && t < 2.8) laugh = 0.3; } },
  groove: { len: 6, run(p, t, k) { const b = t * 4.2; p.bodyZ += S(b) * 0.09 * k; p.lift += Math.abs(S(b)) * 0.05 * k; p.headZ -= S(b) * 0.12 * k; p.headX += Math.abs(S(b)) * 0.07 * k; p.L.fwd += (0.45 + S(b) * 0.25) * k; p.R.fwd += (0.45 - S(b) * 0.25) * k; p.L.bend += 0.8 * k; p.R.bend += 0.8 * k; p.legL.out += Math.max(0, S(b)) * 0.14 * k; p.legR.out += Math.max(0, -S(b)) * 0.14 * k; p.smile = 1; } },
  tiptoe: { len: 3, run(p, t, k) { p.lift += (0.08 + S(t * 4) * 0.06) * k; p.bodyX += S(t * 4) * 0.05 * k; to(p.L, 0.5, 1.15, -1.05, k); to(p.R, 0.5, 1.15, -1.05, k); p.headY += S(t * 1.6) * 0.3 * k; p.smile = 0.8; } },
  check_list: { len: 4.6, run(p, t, k) { to(p.L, 0.5, 1.62, 1.06, k); const tick = Math.max(0, S(t * 4.4)); to(p.R, 0.02, 1.75 + tick * 0.14, 1.12, k); p.headX += 0.26 * k; p.headY += (-0.12 + S(t * 1.6) * 0.1) * k; p.headZ += 0.06 * k; p.brow += 0.5 * (t > 3 ? 1.6 : 0) * k; p.smile = t > 3 ? 1 : 0.3; } },
  laugh_quietly: { len: 2.2, run(p, t, k) { const h = Math.abs(S(t * 8)); p.headX -= 0.12 * k; p.lift += h * 0.04 * k; p.belly += h * 0.06 * k; laugh = 0.2 + h * 0.15; p.smile = 1.1; } },
};

/** Santa, or Mrs. Claus: the same bones and moves in a dress, with a bun instead of a beard. */
export function createSanta(mrs = false) {
  const group = new THREE.Group();
  group.name = mrs ? 'mrs_claus' : 'santa';
  const r = rng(42);

  const velvet = new THREE.MeshPhysicalMaterial({ color: '#b3101f', roughness: 0.82, sheen: 0.45, sheenRoughness: 0.35, sheenColor: new THREE.Color('#ff7a6b') });
  const skin = new THREE.MeshPhysicalMaterial({ color: '#f7c4a4', roughness: 0.62, sheen: 0.4, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffb59a'), emissive: '#ff8a60', emissiveIntensity: 0.05 });
  const nosePink = new THREE.MeshPhysicalMaterial({ color: '#f58f80', roughness: 0.5, sheen: 0.5, sheenColor: new THREE.Color('#ffc0b0'), clearcoat: 0.2, clearcoatRoughness: 0.5 });
  const leather = new THREE.MeshPhysicalMaterial({ color: '#17120f', roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.3 });
  const gold = new THREE.MeshStandardMaterial({ color: '#f2b84b', roughness: 0.22, metalness: 1 });
  const wool = new THREE.MeshPhysicalMaterial({ color: '#14643c', roughness: 0.9, sheen: 1, sheenColor: new THREE.Color('#7ee2a8'), sheenRoughness: 0.5 });
  const cream = new THREE.MeshStandardMaterial({ color: '#fff3dc', roughness: 0.4 });
  const fur = furMaterial();
  const hair = furMaterial();

  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    parent.add(o);
    return o;
  };
  const joint = (parent: THREE.Object3D, x: number, y: number, z: number) => {
    const o = new THREE.Group();
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  };

  // under the suit: heart-print boxers, or red long johns, and striped socks
  const cloth: THREE.Mesh[] = [], boots: THREE.Mesh[] = [], fluff: THREE.Object3D[] = [], shorts: THREE.Object3D[] = [], buttons: THREE.Object3D[] = [];
  const bare = new THREE.MeshPhysicalMaterial({ color: '#f7c4a4', roughness: 0.62, sheen: 0.4, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffb59a'), emissive: '#ff8a60', emissiveIntensity: 0.05 });
  const knit = new THREE.MeshPhysicalMaterial({ color: '#c22a33', roughness: 0.95, sheen: 0.6, sheenColor: new THREE.Color('#ff9a90'), map: paint(64, 64, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#00000024'; for (let i = 0; i < 8; i++) c.fillRect(i * 8, 0, 3, 64); }, [22, 1]) });
  const heart = (c: CanvasRenderingContext2D, x: number, y: number, s: number) => { c.beginPath(); c.moveTo(x, y + s * 0.9); c.bezierCurveTo(x - s * 1.5, y - s * 0.1, x - s * 0.75, y - s * 1.15, x, y - s * 0.35); c.bezierCurveTo(x + s * 0.75, y - s * 1.15, x + s * 1.5, y - s * 0.1, x, y + s * 0.9); c.fill(); };
  const print = (rep: [number, number]) => new THREE.MeshPhysicalMaterial({ roughness: 0.85, side: THREE.DoubleSide, map: paint(256, 256, (c) => { c.fillStyle = '#fffaf2'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#e02a3c'; for (const [x, y] of [[64, 64], [192, 192]]) heart(c, x, y, 34); }, rep) });
  const hearts = print([5, 1]), heartsWide = print([10, 1.5]);
  const socks = new THREE.MeshPhysicalMaterial({ roughness: 0.95, sheen: 0.5, map: paint(32, 128, (c) => { for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#fbf6f0' : '#1f8a4c'; c.fillRect(0, i * 32, 32, 32); } }, [1, 2]) });

  // everything hangs on this, so a dance can move or tip all of him
  const all = joint(group, 0, 0, 0);
  // legs and boots stay planted unless a move lifts them
  const HIP = 0.86;
  const legs = [-1, 1].map((s) => {
    const leg = joint(all, s * 0.34, HIP, 0), at = (x: number) => x - s * 0.34;
    cloth.push(mesh(new THREE.CapsuleGeometry(0.27, 0.35, 8, 24), velvet, leg, 0, 0.68 - HIP, 0));
    boots.push(mesh(new THREE.CapsuleGeometry(0.235, 0.3, 8, 24), leather, leg, at(s * 0.36), 0.3 - HIP, 0));
    const toe = mesh(new THREE.SphereGeometry(0.27, 28, 20), leather, leg, at(s * 0.39), 0.16 - HIP, 0.16);
    boots.push(toe); toe.scale.set(0.95, 0.68, 1.45);
    const short = mesh(new THREE.CylinderGeometry(0.305, 0.36, 0.42, 32, 1, true), hearts, leg, at(s * 0.35), 0.68 - HIP, 0); shorts.push(short);
    toe.rotation.y = s * 0.25;
    const cuff = trim(ring(0.25, 0.25, 0), 0.085, fur, 20 + s);
    cuff.position.set(at(s * 0.36), 0.56 - HIP, 0);
    if (!mrs) { leg.add(cuff); fluff.push(cuff); }
    return { s, leg };
  });

  const body = joint(all, 0, 0.7, 0);
  const torso = joint(body, 0, -0.7, 0);

  // coat
  const profile = new THREE.CatmullRomCurve3((mrs ? [[1.02, 0.3], [0.99, 0.46], [0.9, 0.78], [0.77, 1.08], [0.7, 1.28], [0.73, 1.5], [0.67, 1.78], [0.54, 2.0], [0.34, 2.17], [0.02, 2.24]] : [[0.62, 0.66], [0.8, 0.84], [0.9, 1.08], [0.9, 1.32], [0.82, 1.56], [0.7, 1.8], [0.54, 2.02], [0.34, 2.17], [0.02, 2.24]]).map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const outline = profile.getPoints(48).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y));
  const coat = mesh(new THREE.LatheGeometry(outline, 64), velvet, torso);
  coat.scale.z = 0.94; cloth.push(coat);
  // boxers, a waistband with a bow, and a belly button
  const pants = mesh(new THREE.LatheGeometry([[0.3, 0.6], [0.66, 0.62], [0.83, 0.78], [0.925, 1.0], [0.93, 1.13]].map(([x, y]) => new THREE.Vector2(x, y)), 64), heartsWide, torso); pants.scale.z = 0.95; shorts.push(pants);
  const band = mesh(new THREE.TorusGeometry(0.915, 0.04, 12, 64), nosePink.clone(), torso, 0, 1.14, 0); (band.material as THREE.MeshPhysicalMaterial).color.set('#d8242f'); band.rotation.x = PI / 2; band.scale.y = 0.95; shorts.push(band);
  const navel = mesh(new THREE.SphereGeometry(0.045, 16, 12), nosePink, torso, 0, 1.33, 0.835); navel.scale.set(1, 1.25, 0.5); shorts.push(navel);
  for (let i = 0; i < 4; i++) { const p = profile.getPointAt(0.3 + i * 0.11), b = mesh(new THREE.SphereGeometry(0.045, 16, 12), cream, torso, 0, p.y, p.x * 0.94 + 0.01); b.scale.z = 0.5; buttons.push(b); }
  const waist = mrs ? trim(ring(1.02, 0.96, 0.33, 42), 0.1, fur, 5) : trim(ring(0.75, 0.71, 0.72, 32), 0.12, fur, 5); torso.add(waist); fluff.push(waist);
  const front = [0.34, 0.45, 0.56, 0.66, 0.76].map((u) => { const p = profile.getPointAt(u); return new THREE.Vector3(0, p.y, p.x * 0.94 + 0.005); });
  if (!mrs) { const f = trim(front, 0.085, fur, 6, false); torso.add(f); fluff.push(f); }
  const hem = [0.06, 0.1, 0.14, 0.175].map((u) => { const p = profile.getPointAt(u); return new THREE.Vector3(0, p.y, p.x * 0.94 + 0.005); });
  if (!mrs) { const h = trim(hem, 0.085, fur, 7, false); torso.add(h); fluff.push(h); }

  const belt = mesh(new THREE.LatheGeometry([[0.88, 1.03], [0.935, 1.045], [0.94, 1.14], [0.935, 1.235], [0.88, 1.25]].map(([x, y]) => new THREE.Vector2(x, y)), 64), leather, torso);
  belt.scale.z = 0.95; fluff.push(belt);
  const buckle = joint(torso, 0, 1.14, 0.915); fluff.push(buckle);
  for (const [w, h, x, y] of [[0.4, 0.06, 0, 0.14], [0.4, 0.06, 0, -0.14], [0.06, 0.34, -0.17, 0], [0.06, 0.34, 0.17, 0], [0.2, 0.045, 0.06, 0]] as const)
    mesh(new RoundedBoxGeometry(w, h, 0.07, 3, 0.02), gold, buckle, x, y, 0);

  if (mrs) {
    belt.removeFromParent(); buckle.removeFromParent(); belt.geometry.dispose();
    // an apron with a frill, a ribbon round the waist, a fur collar and a brooch
    const linen = new THREE.MeshPhysicalMaterial({ roughness: 0.9, sheen: 0.4, side: THREE.DoubleSide, map: paint(256, 256, (c) => { c.fillStyle = '#fffaf1'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#d8485a'; for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(32 + i * 64 + (k % 2) * 32, 32 + k * 64, 7, 0, 7); c.fill(); } }) });
    const cut = [0.12, 0.2, 0.3, 0.4, 0.5].map((u) => profile.getPointAt(u)), apron = mesh(new THREE.LatheGeometry(cut.map((p) => new THREE.Vector2(p.x + 0.025, p.y)), 40, -0.78, 1.56), linen, torso); apron.scale.z = 0.95;
    const low = cut[0], frill = Array.from({ length: 13 }, (_, i) => { const a = -0.78 + i * 0.13; return new THREE.Vector3(S(a) * (low.x + 0.03), low.y, Math.cos(a) * (low.x + 0.03) * 0.95); }); torso.add(trim(frill, 0.05, cream, 9, false));
    const ribbon = new THREE.MeshPhysicalMaterial({ color: '#1f7a4a', roughness: 0.4, sheen: 0.6 }), sash = mesh(new THREE.TorusGeometry(0.715, 0.055, 12, 56), ribbon, torso, 0, 1.28, 0); sash.rotation.x = PI / 2; sash.scale.y = 0.95;
    for (const s of [-1, 1]) { const l = mesh(new THREE.TorusGeometry(0.12, 0.042, 10, 22), ribbon, torso, s * 0.13, 1.3, 0.72); l.scale.set(1.1, 0.7, 0.7); l.rotation.z = s * 0.35; const tail = mesh(new THREE.BoxGeometry(0.07, 0.32, 0.025), ribbon, torso, s * 0.08, 1.12, 0.755); tail.rotation.set(-0.15, 0, s * 0.25); } mesh(new THREE.SphereGeometry(0.06, 14, 10), ribbon, torso, 0, 1.3, 0.76);
    torso.add(trim(ring(0.47, 0.45, 2.05, 24), 0.1, fur, 8)); mesh(new THREE.SphereGeometry(0.075, 20, 14), gold, torso, 0, 1.93, 0.6).scale.z = 0.5; mesh(new THREE.SphereGeometry(0.045, 16, 12), ribbon, torso, 0, 1.93, 0.635);
    wool.color.set('#fff0e0'); wool.sheenColor.set('#ffffff');
  }

  // arms
  const arm = (side: number) => {
    const shoulder = joint(torso, side * 0.6, 1.9, 0.02);
    cloth.push(mesh(new THREE.SphereGeometry(0.27, 28, 20), velvet, shoulder));
    const upper = mesh(new THREE.CapsuleGeometry(0.235, 0.36, 10, 28), velvet, shoulder, 0, -0.27, 0);
    upper.scale.set(1.05, 1, 1.05); cloth.push(upper);
    const elbow = joint(shoulder, 0, -0.55, 0);
    cloth.push(mesh(new THREE.CapsuleGeometry(0.232, 0.22, 10, 28), velvet, elbow, 0, -0.17, 0));
    const cuff = trim(ring(0.175, 0.175, 0, 16), 0.1, fur, 30 + side);
    cuff.position.y = -0.4;
    elbow.add(cuff); fluff.push(cuff);
    const hand = joint(elbow, 0, -0.58, 0);
    mesh(new THREE.SphereGeometry(0.175, 28, 20), wool, hand).scale.set(0.82, 1.12, 1);
    const fingers = mesh(new THREE.SphereGeometry(0.15, 24, 18), wool, hand, 0, -0.12, 0.03);
    fingers.scale.set(0.75, 1.05, 1.05);
    const thumb = mesh(new THREE.CapsuleGeometry(0.06, 0.1, 6, 14), wool, hand, -side * 0.1, -0.02, 0.12);
    thumb.rotation.set(-0.5, 0, -side * 0.6);
    return { side, shoulder, elbow, hand, k: 0, qs: new THREE.Quaternion(), qe: new THREE.Quaternion() };
  };
  const armL = arm(-1), armR = arm(1);
  // the list he checks twice
  const list = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.6), new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide, map: paint(128, 192, (c) => { c.fillStyle = '#fff3d8'; c.fillRect(0, 0, 128, 192); c.fillStyle = '#b3101f'; c.fillRect(30, 12, 68, 9); for (let i = 0; i < 7; i++) { c.fillStyle = '#1f8a4c'; c.fillRect(14, 36 + i * 21, 10, 10); c.fillStyle = '#6b5138'; c.fillRect(32, 39 + i * 21, 50 + (i * 37) % 34, 5); } }) }));
  list.castShadow = true; list.visible = false; torso.add(list);

  // head: big and round on a small body, which is most of what makes a character read as cute
  const neck = joint(torso, 0, 2.12, 0.04);
  const head = joint(neck, 0, 0.6, 0.02);
  head.scale.setScalar(1.24);
  skin.map = paint(1024, 512, (c) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, 1024, 512);
    // blush is painted on, so the cheeks stay soft instead of sticking out
    for (const s of [-1, 1]) { const x = (0.25 + s * 0.104) * 1024, y = 0.565 * 512, g = c.createRadialGradient(x, y, 0, x, y, 62); g.addColorStop(0, '#ff8c80'); g.addColorStop(0.45, '#ff9f92d0'); g.addColorStop(1, '#ffb0a000'); c.fillStyle = g; c.fillRect(x - 70, y - 70, 140, 140); }
  });
  const skull = mesh(new THREE.SphereGeometry(0.6, 64, 48), skin, head);
  skull.scale.set(1.02, 0.97, 0.95);
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.11, 24, 18), skin, head, s * 0.6, 0.0, 0.0).scale.set(0.55, 1, 0.8);
  mesh(new THREE.SphereGeometry(0.1, 36, 28), nosePink, head, 0, -0.07, 0.6).scale.set(1.18, 0.95, 0.9);

  // eyes: glossy dark ovals set into the face, no eyeballs. They squeeze into happy arcs when he laughs.
  const dark = new THREE.MeshPhysicalMaterial({ color: '#23130e', roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 0.5 });
  const line = new THREE.MeshStandardMaterial({ color: '#2a1610', roughness: 0.6 });
  const glint = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const eyes = [-1, 1].map((s) => {
    const socket = joint(head, s * 0.205, 0.05, 0.535);
    socket.rotation.y = s * 0.34;
    const oval = joint(socket, 0, 0, 0);
    const pupil = mesh(new THREE.SphereGeometry(1, 36, 28), dark, oval);
    pupil.scale.set(0.066, 0.086, 0.03); pupil.castShadow = false;
    const big = mesh(new THREE.SphereGeometry(1, 16, 12), glint, oval, 0.02, 0.034, 0.024); big.scale.set(0.02, 0.023, 0.008); big.castShadow = false;
    const small = mesh(new THREE.SphereGeometry(1, 12, 10), glint, oval, -0.022, -0.032, 0.025); small.scale.set(0.01, 0.01, 0.005); small.castShadow = false;
    const arc = mesh(taper(new THREE.CatmullRomCurve3([[-0.085, -0.025, -0.005], [-0.05, 0.028, 0.012], [0, 0.047, 0.018], [0.05, 0.028, 0.012], [0.085, -0.025, -0.005]].map(([x, y, z]) => new THREE.Vector3(x, y, z))), (u) => 0.006 + S(u * PI) * 0.012, 28, 10), line, socket);
    arc.castShadow = false; arc.visible = false;
    return { s, socket, oval, arc };
  });

  const brows = [-1, 1].map((s) => {
    const g = joint(head, s * 0.215, 0.215, 0.515);
    g.rotation.y = s * 0.34;
    mesh(taper(new THREE.CatmullRomCurve3([[-0.09, -0.004, 0], [-0.03, 0.03, 0.02], [0.04, 0.03, 0.02], [0.105, -0.014, -0.01]].map(([x, y, z]) => new THREE.Vector3(s * x, y, z))), (u) => 0.014 + S(Math.min(1, u * 1.05) * PI) ** 0.7 * 0.024, 24, 12), hair, g);
    return { s, g };
  });

  // mouth: a small warm smile that opens softly
  const jaw = joint(head, 0, -0.08, 0.05);
  const hollow = mesh(new THREE.SphereGeometry(0.1, 32, 24), new THREE.MeshStandardMaterial({ color: '#8e2f33', roughness: 0.7, emissive: '#4a1014', emissiveIntensity: 0.5 }), head, 0, -0.262, 0.505);
  hollow.castShadow = false;
  const tongue = mesh(new THREE.SphereGeometry(0.06, 24, 18), new THREE.MeshStandardMaterial({ color: '#f08a8c', roughness: 0.6 }), jaw, 0, -0.23, 0.475);
  tongue.scale.set(1.15, 0.5, 0.75); tongue.castShadow = false;
  const lips = mrs ? '#d23c55' : '#d9786c';
  const smile = mesh(taper(new THREE.CatmullRomCurve3([[-0.1, 0.035, -0.02], [-0.055, -0.008, 0.008], [0, -0.022, 0.014], [0.055, -0.008, 0.008], [0.1, 0.035, -0.02]].map(([x, y, z]) => new THREE.Vector3(x, y, z))), (u) => 0.007 + S(u * PI) * 0.012, 28, 10), new THREE.MeshStandardMaterial({ color: lips, roughness: 0.6 }), jaw, 0, -0.2, 0.505);
  smile.castShadow = false;

  // beard: soft overlapping puffs, like whipped cream
  const beard = joint(jaw, 0, 0.08, -0.05);
  const beardAt = (u: number, v: number) => {
    const a = u * 1.75, side = Math.abs(u);
    const top = THREE.MathUtils.lerp(-0.47, 0.02, THREE.MathUtils.smoothstep(side, 0.08, 0.8)), bottom = THREE.MathUtils.lerp(-0.84, -0.26, side ** 1.5), w = 1 - 0.42 * v ** 1.6;
    return new THREE.Vector3(S(a) * 0.57 * w, THREE.MathUtils.lerp(top, bottom, v), Math.cos(a) * (0.5 + 0.08 * S(v * PI * 0.8)) + 0.02);
  };
  const core = mesh(new THREE.SphereGeometry(0.5, 40, 28), hair, beard, 0, -0.56, 0.08);
  core.scale.set(0.96, 0.66, 0.82);
  const puffy: Puff[] = [];
  const rows = [15, 13, 10, 7, 4];
  rows.forEach((n, row) => { for (let i = 0; i < n; i++) { const v = row / (rows.length - 1), u = n === 1 ? 0 : (i / (n - 1)) * 2 - 1, k = row % 2 ? 0.94 : 1; const p = beardAt(u * k * (1 - v * 0.25), v); puffy.push({ at: p, r: (0.125 + v * 0.025 + r() * 0.018) * (1 - Math.abs(u) * 0.18), flat: 0.9 }); } });
  puffy.push({ at: new THREE.Vector3(0, -0.87, 0.47), r: 0.11 });
  beard.add(puffs3d(puffy, hair)); beard.visible = !mrs;

  const tacheHidden = mrs;
  // moustache: two smooth swooshes with curled tips
  const tache = joint(head, 0, -0.15, 0.585); tache.visible = !tacheHidden;
  for (const s of [-1, 1]) mesh(taper(new THREE.CatmullRomCurve3([[-0.01, 0.012, 0.03], [0.08, -0.012, 0.045], [0.19, -0.03, 0.0], [0.29, 0.0, -0.075], [0.345, 0.062, -0.125]].map(([x, y, z]) => new THREE.Vector3(s * x, y, z))), (u) => 0.012 + 0.066 * (1 - u) ** 0.75 * Math.min(1, 0.72 + u * 3), 40, 20), hair, tache);

  // hair round the back and sides
  const back: Puff[] = [];
  for (let row = 0; row < 3; row++) for (let i = 0; i < 13; i++) { const a = PI + ((i / 12) * 2 - 1) * 1.62; back.push({ at: new THREE.Vector3(S(a) * 0.55, 0.16 - row * 0.17, Math.cos(a) * 0.52), r: 0.14 + r() * 0.02 }); }
  head.add(puffs3d(back, hair));

  // hat: a tapering tube that flops to one side
  const hat = joint(head, 0, 0.35, -0.04);
  hat.rotation.x = -0.13;
  const hatCurve = new THREE.CatmullRomCurve3([[0, 0.02, 0], [0, 0.18, 0], [0.04, 0.36, -0.03], [0.18, 0.5, -0.05], [0.42, 0.49, -0.02], [0.63, 0.31, 0.05], [0.72, 0.06, 0.11]].map((p) => new THREE.Vector3(...(p as [number, number, number]))));
  const hatMat = velvet.clone();
  hatMat.side = THREE.DoubleSide;
  if (mrs) {
    // her bun sits where his hat does, so anything that makes a hat fly makes the bun fly
    const bun: Puff[] = [{ at: new THREE.Vector3(0, 0.36, -0.08), r: 0.24 }]; for (let i = 0; i < 26; i++) { const y = 1 - ((i + 0.5) / 26) * 2, a = i * 2.39996, q = Math.sqrt(1 - y * y); bun.push({ at: new THREE.Vector3(Math.cos(a) * q * 0.2, 0.36 + y * 0.18, -0.08 + S(a) * q * 0.2), r: 0.1 }); } hat.add(puffs3d(bun, hair));
    const leaf = new THREE.MeshPhysicalMaterial({ color: '#1f8a4c', roughness: 0.4, clearcoat: 0.4 }), berry = new THREE.MeshPhysicalMaterial({ color: '#e0202f', roughness: 0.2, clearcoat: 1 });
    for (const s of [-1, 1]) { const l = mesh(new THREE.SphereGeometry(0.13, 18, 12), leaf, hat, 0.24 + s * 0.12, 0.2 + s * 0.03, 0.27); l.scale.set(1, 0.45, 0.28); l.rotation.z = s * 0.45; } for (const [x, y] of [[0.2, 0.18], [0.28, 0.17], [0.24, 0.25]]) mesh(new THREE.SphereGeometry(0.045, 16, 12), berry, hat, x, y, 0.33);
    // hair swept back from the forehead, with curls by the ears
    const cap = mesh(new THREE.SphereGeometry(0.6, 48, 24, 0, PI * 2, 0, 1.32), hair, head, 0, 0.02, -0.03); cap.scale.set(1.09, 1.06, 1.04); cap.rotation.x = -0.52;
    const rim: Puff[] = []; for (let i = 0; i < 15; i++) { const a = ((i / 14) * 2 - 1) * 1.72, h = 0.41 - 0.36 * Math.abs(a / 1.72) ** 2.2; rim.push({ at: new THREE.Vector3(S(a) * 0.585, h, Math.cos(a) * 0.47 + 0.0), r: 0.125 + r() * 0.015 }); } for (const s of [-1, 1]) for (let i = 0; i < 3; i++) rim.push({ at: new THREE.Vector3(s * (0.585 - i * 0.015), -0.06 - i * 0.12, 0.13 - i * 0.05), r: 0.1 - i * 0.012 }); head.add(puffs3d(rim, hair));
    for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.04, 16, 12), gold, head, s * 0.6, -0.2, 0.14);
    for (const e of eyes) for (let i = 0; i < 3; i++) { const l = mesh(new THREE.CapsuleGeometry(0.0075, 0.045, 4, 8), line, e.socket, e.s * (0.045 + i * 0.02), 0.078 - i * 0.02, 0.012); l.rotation.z = -e.s * (0.45 + i * 0.35); l.castShadow = false; }
    for (const b of brows) b.g.scale.set(0.85, 0.7, 0.8);
  } else mesh(taper(hatCurve, (u) => 0.485 * (1 - u) ** 0.8 + 0.055, 60, 40), hatMat, hat);
  if (!mrs) hat.add(trim(ring(0.53, 0.515, 0.0, 28), 0.115, fur, 40));
  const pom = joint(hat, 0.735, -0.03, 0.13);
  const pl: Puff[] = [{ at: new THREE.Vector3(), r: 0.13 }];
  for (let i = 0; i < 22; i++) { const y = 1 - ((i + 0.5) / 22) * 2, a = i * 2.39996, q = Math.sqrt(1 - y * y); pl.push({ at: new THREE.Vector3(Math.cos(a) * q, y, S(a) * q).multiplyScalar(0.098), r: 0.06 }); }
  if (!mrs) pom.add(puffs3d(pl, fur));

  const rear = joint(torso, 0, 0.98, -0.9), mouthAt = joint(head, 0, -0.26, 0.62);

  // glasses
  const glasses = joint(head, 0, 0.05, 0.6);
  const lens = new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.12, roughness: 0.12, clearcoat: 0.6, envMapIntensity: 0.5, depthWrite: false });
  for (const s of [-1, 1]) {
    mesh(new THREE.TorusGeometry(0.14, 0.013, 12, 40), gold, glasses, s * 0.2, 0, 0.01);
    // a curved lens: a flat one is a mirror and flashes white
    const glass = mesh(new THREE.SphereGeometry(0.26, 36, 12, 0, PI * 2, 0, 0.545), lens, glasses, s * 0.2, 0, -0.212);
    glass.rotation.x = PI / 2; glass.castShadow = false;
    const side = new THREE.CatmullRomCurve3([[0.335, 0.02, 0.01], [0.46, 0.025, -0.1], [0.575, 0.015, -0.32], [0.6, -0.01, -0.58]].map(([x, y, z]) => new THREE.Vector3(s * x, y, z)));
    mesh(new THREE.TubeGeometry(side, 20, 0.012, 8), gold, glasses);
  }
  const bridge = mesh(new THREE.TorusGeometry(0.06, 0.012, 10, 20, PI), gold, glasses, 0, -0.01, 0.015);
  bridge.scale.y = 0.6;

  // ---- behaviour ----
  group.scale.setScalar(mrs ? 0.83 : 0.93);
  let attitude: Attitude = 'idle';
  let clip: { name: AnimName; t: number; loud: number; id: number } | null = null, next: AnimName[] = [], clips = 0;
  const start = (name: AnimName, loud = 1) => ({ name, t: 0, loud, id: ++clips });
  const pale = skin.color.clone(), hot = new THREE.Color('#f0402e');
  let copy: Moment | null = null, copying = 0;
  // walking: where to, how fast, and what to do on arrival
  let going: { to: THREE.Vector3; run: boolean; then?: () => void; age: number } | null = null, speed = 0, gait = 0, heading: number | null = null, obstacles: THREE.Vector3[] = [];
  const way = new THREE.Vector3(), aside = new THREE.Vector3();
  function turn(yaw: number, dt: number, k: number) { let d = (yaw - group.rotation.y) % (PI * 2); if (d > PI) d -= PI * 2; if (d < -PI) d += PI * 2; group.rotation.y += d * (1 - Math.exp(-dt * k)); }
  function stride(dt: number) {
    const at = group.position;
    if (!going || (clip && !going.run)) { speed = damp(speed, 0, 10, dt); turn(heading ?? Math.atan2(-at.x, 9.5 - at.z) * 0.85, dt, 5); return; }
    way.subVectors(going.to, at).setY(0); const far = way.length(); going.age += dt;
    if (far < 0.08) { if (going.to.lengthSq() < 0.01) at.set(0, 0, 0); const then = going.then; going = null; then?.(); return; }
    way.normalize();
    // round the presents rather than through them, unless he is stuck
    if (going.age < 6) for (const p of obstacles) { aside.subVectors(at, p).setY(0); const d = aside.length(); if (d > 1.9 || d < 0.01 || going.to.distanceTo(p) < 1.3) continue; const push = Math.min(1, (1.9 - d) / 0.7); aside.normalize(); const s = Math.sign(aside.x * way.z - aside.z * way.x) || 1; if (aside.dot(way) < 0.35) { way.addScaledVector(aside, push * 0.9); way.x -= aside.z * s * push * 1.1; way.z += aside.x * s * push * 1.1; } }
    way.setY(0).normalize(); speed = damp(speed, (going.run ? 3.4 : 1.15) * Math.min(1, 0.3 + far), 7, dt); at.addScaledVector(way, Math.min(far, speed * dt)); turn(Math.atan2(way.x, way.z), dt, 8);
  }
  let mouth = 0, mouthTarget = 0, blink = 1.5, blinkT = -1, saccade = 0, clock = 0, floppy = 0, floppyV = 0, lastYaw = 0;
  const gaze = new THREE.Vector2(), gazeTarget = new THREE.Vector2();
  const lookAt = { x: 0, y: 0, until: 0 };
  const cur = rest();
  const damp = THREE.MathUtils.damp;

  function follow(c: Pose, p: Pose, dt: number) {
    const k = 11;
    for (const key of ['headX', 'headY', 'headZ', 'bodyX', 'bodyZ', 'lift', 'belly', 'brow', 'smile'] as const) c[key] = damp(c[key], p[key], key === 'belly' || key === 'lift' ? 22 : k, dt);
    c.bodyY = clip?.name === 'spin' ? p.bodyY : damp(c.bodyY > PI ? c.bodyY - PI * 2 : c.bodyY, p.bodyY, k, dt);
    for (const key of ['size', 'big', 'fat', 'red', 'shut', 'hat'] as const) c[key] = damp(c[key], p[key], key === 'red' ? 8 : 26, dt);
    c.spin = p.spin;
    for (const key of ['hop', 'x', 'y', 'z', 'rx', 'ry'] as const) c[key] = damp(c[key], p[key], key === 'hop' ? 20 : 12, dt);
    for (const s of ['legL', 'legR'] as const) for (const key of ['out', 'fwd'] as const) c[s][key] = damp(c[s][key], p[s][key], 14, dt);
    for (const s of ['L', 'R'] as const) for (const key of ['out', 'fwd', 'twist', 'bend', 'swing'] as const) c[s][key] = damp(c[s][key], p[s][key], key === 'swing' ? 24 : k, dt);
  }

  // ---- arms that reach for a point, without going through his belly or beard ----
  const UPPER = 0.55, LOWER = 0.58, DOWN = new THREE.Vector3(0, -1, 0);
  const sh = new THREE.Vector3(), el = new THREE.Vector3(), ha = new THREE.Vector3(), u = new THREE.Vector3(), f = new THREE.Vector3(), pole = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), tilt = new THREE.Quaternion();
  const outside = (v: THREE.Vector3, cy: number, rx: number, ry: number, rz: number) => { const x = v.x / rx, y = (v.y - cy) / ry, z = (v.z - 0.02) / rz, d = Math.hypot(x, y, z); if (d >= 1) return; if (d < 0.05) { v.z = rz; return; } v.set(x / d * rx, cy + y / d * ry, 0.02 + z / d * rz); };
  /** Sets the arm's goal from an elbow and a hand position. */
  function settle(a: typeof armL, dt: number) {
    outside(el, 1.25, 0.84, 1.0, 0.8); u.subVectors(el, sh).normalize(); el.copy(sh).addScaledVector(u, UPPER);
    outside(ha, 1.25, 1.06, 1.12, 1.06); outside(ha, 2.74, 0.92, 0.95, 0.92); f.subVectors(ha, el).normalize();
    q1.setFromUnitVectors(DOWN, u); f.applyQuaternion(q2.copy(q1).invert()); q2.setFromUnitVectors(DOWN, f);
    const s = a.k < 0.02 ? 1 : 1 - Math.exp(-dt * 15); a.qs.slerp(q1, s); a.qe.slerp(q2, s);
  }
  function reach(a: typeof armL, p: Arm, dt: number) {
    sh.set(a.side * 0.6, 1.9, 0.02); ha.set(a.side * p.hand[0], p.hand[1], p.hand[2]);
    f.subVectors(ha, sh); const far = Math.min(f.length(), (UPPER + LOWER) * 0.985); f.normalize(); ha.copy(sh).addScaledVector(f, far);
    const along = (UPPER ** 2 - LOWER ** 2 + far ** 2) / (2 * far), off = Math.sqrt(Math.max(0, UPPER ** 2 - along ** 2));
    pole.set(a.side * p.pole[0], p.pole[1], p.pole[2]); pole.addScaledVector(f, -pole.dot(f)).normalize();
    el.copy(sh).addScaledVector(f, along).addScaledVector(pole, off); settle(a, dt);
  }
  /** Copies a guest's arm: the directions are theirs, the lengths are his. */
  function mimic(a: typeof armL, m: Moment, o: number, dt: number) {
    sh.set(a.side * 0.6, 1.9, 0.02); q1.copy(tilt).invert();
    u.fromArray(m, o).applyQuaternion(q1); f.fromArray(m, o + 3).applyQuaternion(q1);
    el.copy(sh).addScaledVector(u, UPPER); ha.copy(el).addScaledVector(f, LOWER);
    const c = m[M.clasp]; if (c > 0) { ha.x *= 1 - c * 0.85; ha.z += c * 0.25; }
    settle(a, dt);
  }

  function update(dt: number, t: number) {
    clock = t;
    const p = rest();
    laugh = 0;
    const breath = S(t * 1.7);
    p.belly += breath * 0.012;
    p.bodyZ += S(t * 0.6) * 0.018;
    p.bodyY += S(t * 0.37) * 0.05;
    p.L.out += breath * 0.02; p.R.out += breath * 0.02;
    p.headY += S(t * 0.43) * 0.1 + S(t * 0.91) * 0.04;
    p.headX += S(t * 0.7) * 0.025;

    if (attitude === 'listen') { p.headZ += 0.17; p.headX += 0.05; p.bodyX += 0.05; p.brow += 0.75; p.R.fwd += 1.15; p.R.out += 0.75; p.R.bend += 1.5; p.R.twist = 0.12; p.headY *= 0.3; }
    if (attitude === 'think') { p.R.fwd += 0.75; p.R.out -= 0.12; p.R.bend += 1.45 + S(t * 3.2) * 0.12; p.R.twist = 0.62; p.headZ -= 0.1; p.headX -= 0.06; p.headY += 0.16; p.brow += 0.4; p.smile = 0.15; }
    if (attitude === 'talk') {
      p.headX += S(t * 3.1) * 0.05 - mouth * 0.05; p.headY += S(t * 1.3) * 0.1; p.headZ += S(t * 1.9) * 0.05;
      p.L.fwd += 0.35 + S(t * 2.1) * 0.22; p.L.bend += 0.45 + S(t * 2.7) * 0.25; p.R.fwd += 0.35 + S(t * 1.7 + 2) * 0.24; p.R.bend += 0.45 + S(t * 2.4 + 1) * 0.25;
      p.L.twist = S(t * 1.9) * 0.2; p.R.twist = S(t * 2.2 + 1) * 0.2; p.belly += mouth * 0.02; p.brow += 0.25 + mouth * 0.5; p.smile = 0.7;
    }
    stride(dt);
    gait += speed * dt * (speed > 2 ? 4.6 : 5.6);
    if (speed > 0.05) {
      const g = Math.min(1, speed / 0.9), s = S(gait), big = speed > 2 ? 1.25 : 1;
      p.legL.fwd += s * 0.62 * g * big; p.legR.fwd -= s * 0.62 * g * big; p.bodyZ += Math.cos(gait) * 0.075 * g; p.lift += Math.abs(Math.cos(gait)) * 0.06 * g * big; p.bodyX += 0.05 * g * big;
      p.L.fwd -= s * 0.55 * g; p.R.fwd += s * 0.55 * g; p.L.out += 0.1 * g; p.R.out += 0.1 * g; p.headZ -= Math.cos(gait) * 0.05 * g; p.smile = Math.max(p.smile, 0.8);
      if (attitude === 'listen') { p.R.out -= 0.75 * g; p.R.bend -= 1.5 * g; p.R.fwd -= 1.15 * g; }
    }
    if (clip) {
      clip.t += dt;
      const c = CLIPS[clip.name];
      if (clip.t >= c.len) clip = next.length ? start(next.shift()!) : null;
      else c.run(p, clip.t, ease(clip.t, c.len));
    }
    // a guest to copy: their body takes over his, unless a clip is playing
    const m = clip ? null : copy;
    copying = damp(copying, m ? 1 : 0, 6, dt);
    if (m) {
      for (const key of ['bodyX', 'bodyY', 'bodyZ', 'headX', 'headY', 'headZ', 'hop', 'x'] as const) p[key] = THREE.MathUtils.lerp(p[key], m[M[key]], copying);
      if (p.hop < 0) { p.lift += p.hop; p.hop = 0; } // a crouch bends him, a jump lifts him
      p.legL.out = m[M.legL]; p.legL.fwd = m[M.legL + 1]; p.legR.out = m[M.legR]; p.legR.fwd = m[M.legR + 1];
      p.smile = Math.max(p.smile, 0.85); p.brow += 0.3;
    }
    if (t < lookAt.until && !m) { p.headY += lookAt.x * 0.55; p.headX -= lookAt.y * 0.35; }
    follow(cur, p, dt);

    body.rotation.set(cur.bodyX, cur.bodyY, cur.bodyZ);
    body.position.y = 0.7 + cur.lift;
    all.position.set(cur.x, cur.y + cur.hop, cur.z); all.rotation.set(cur.rx, cur.ry, 0, 'YXZ');
    all.scale.setScalar(1 + cur.size);
    for (const l of legs) { const q = l.s < 0 ? cur.legL : cur.legR; l.leg.rotation.set(-q.fwd, 0, l.s * q.out); }
    tilt.copy(body.quaternion);
    torso.scale.set(1 + cur.belly * 0.6 + cur.fat, 1 + cur.fat * 0.18, 1 + cur.belly + cur.fat);
    neck.rotation.set(cur.headX, cur.headY, cur.headZ);
    neck.scale.set(1 / torso.scale.x, 1 / torso.scale.y, 1 / torso.scale.z);
    head.scale.setScalar(1.24 * (1 + cur.big)); head.position.y = 0.6 + cur.big * 0.62; head.rotation.y = cur.spin; hat.position.y = 0.35 + cur.hat;
    skin.color.copy(pale).lerp(hot, cur.red * 0.75);
    for (const [a, q, want, o] of [[armL, cur.L, p.L, M.L], [armR, cur.R, p.R, M.R]] as const) {
      a.shoulder.rotation.set(-q.fwd, 0, a.side * q.out);
      a.elbow.rotation.set(-q.bend, 0, a.side * (q.swing - q.twist));
      const seen = m && m[o + 6] > 0.5, goal = clip ? want.k : seen ? copying : 0;
      if (clip && want.k > 0) reach(a, want, dt); else if (seen) mimic(a, m, o, dt);
      a.k = damp(a.k, goal, 13, dt);
      if (a.k > 0.002) { a.shoulder.quaternion.slerp(a.qs, a.k); a.elbow.quaternion.slerp(a.qe, a.k); }
    }

    list.visible = clip?.name === 'check_list' && clip.t > 0.35 && clip.t < 4.2;
    if (list.visible) { list.position.set(-0.3, 1.72, 1.3); list.rotation.set(-0.35, -0.12 + S(t * 2) * 0.05, 0.08); }

    // jaw, lips and beard
    const wide = Math.max(mouthTarget, laugh);
    mouth = damp(mouth, wide, wide > mouth ? 34 : 20, dt);
    const open = mouth;
    jaw.rotation.x = open * 0.12;
    beard.position.y = 0.08 - open * 0.03;
    hollow.scale.set(0.62 + open * 0.42, 0.12 + open * 0.72, 0.5);
    hollow.position.y = -0.262 - open * 0.045;
    tongue.position.y = -0.225 - open * 0.03; tongue.visible = open > 0.12;
    smile.scale.set(0.85 + cur.smile * 0.25 - open * 0.1, 0.5 + cur.smile * 0.7 + open * 0.5, 1);
    smile.position.y = -0.2 - open * 0.055;
    tache.rotation.x = -open * 0.05;
    tache.position.y = -0.15 + cur.smile * 0.01 + open * 0.012;

    // blinking and glances
    blink -= dt;
    if (blink < 0) { blinkT = 0; blink = 1.6 + Math.random() * 3.6; }
    let shut = 0;
    if (blinkT >= 0) { blinkT += dt; shut = S(Math.min(1, blinkT / 0.17) * PI); if (blinkT > 0.17) blinkT = -1; }
    shut = Math.max(shut, cur.shut);
    saccade -= dt;
    if (saccade < 0) { saccade = 0.7 + Math.random() * 2.2; attitude === 'think' ? gazeTarget.set(0.25, 0.3) : gazeTarget.set((Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.12); }
    if (t < lookAt.until) gazeTarget.set(lookAt.x * 0.45, lookAt.y * 0.35);
    gaze.x = damp(gaze.x, gazeTarget.x - cur.headY * 0.4, 18, dt);
    gaze.y = damp(gaze.y, gazeTarget.y + cur.headX * 0.3, 18, dt);
    const happy = cur.smile > 0.92 && attitude !== 'think';
    for (const e of eyes) {
      e.oval.visible = !happy; e.arc.visible = happy;
      e.oval.position.set(THREE.MathUtils.clamp(gaze.x, -0.5, 0.5) * 0.06, THREE.MathUtils.clamp(gaze.y, -0.4, 0.4) * 0.05, 0);
      e.oval.scale.set(1 + shut * 0.12, Math.max(0.09, (0.96 + cur.brow * 0.05) * (1 - shut)), 1);
    }
    for (const b of brows) { b.g.position.y = 0.215 + cur.brow * 0.028 - shut * 0.008; b.g.rotation.z = b.s * (-0.06 - cur.brow * 0.05) + (attitude === 'think' ? 0.16 : 0); }

    // the hat tip swings behind the head
    const yaw = cur.headY + cur.headZ + cur.bodyZ + cur.lift * 2;
    floppyV += (-(yaw - lastYaw) * 9 - floppy * 70 * dt - floppyV * 5 * dt);
    floppy += floppyV * dt;
    lastYaw = yaw;
    hat.rotation.z = THREE.MathUtils.clamp(floppy, -0.12, 0.12);
    pom.position.set(0.735, -0.03 + Math.abs(floppy) * 0.1, 0.13 + floppy * 0.4);
  }

  return {
    group,
    anchors: { head, hand: armR.hand, torso, rear, mouth: mouthAt },
    /** The move he is doing now, for its sounds and props. */
    get now() { return clip; },
    /** With `queue`, it waits for the move he is doing now, so several in a row make a routine. */
    play(name: AnimName, queue = false, loud = 1) { if (queue && clip) { if (next.length < 6) next.push(name); return; } next = []; clip = start(name, loud); },
    halt() { next = []; copy = null; if (clip) clip.t = Math.max(clip.t, CLIPS[clip.name].len - 0.3); },
    /** What a guest is doing right now, or null. */
    set copy(m: Moment | null) { copy = m; },
    /** How far he has moved from his spot, for the shadows. */
    get offset() { const y = group.rotation.y, x = all.position.x * 0.93, z = all.position.z * 0.93; return { x: group.position.x + x * Math.cos(y) + z * S(y), z: group.position.z + z * Math.cos(y) - x * S(y), yaw: y, up: Math.max(cur.hop, cur.y) }; },
    /** Walks there, then faces the guests. `then` runs on arrival. */
    walk(to: THREE.Vector3, run = false, then?: () => void) { if (run && clip) { next = []; clip.t = Math.max(clip.t, CLIPS[clip.name].len - 0.3); } heading = null; going = { to: to.clone(), run, then, age: 0 }; },
    stay() { going = null; },
    face(p: THREE.Vector3) { heading = Math.atan2(p.x - group.position.x, p.z - group.position.z) * 0.75; },
    /** Turns back to the guests. */
    front() { heading = null; },
    set avoid(o: THREE.Vector3[]) { obstacles = o; },
    get walking() { return !!going; },
    get busy() { return !!going || !!clip; },
    /** True while a dance needs the floor to itself. */
    get flat() { return Math.abs(cur.rx) > 0.5; },
    set attitude(a: Attitude) { attitude = a; },
    get attitude() { return attitude; },
    set mouth(v: number) { mouthTarget = v; },
    look(x: number, y: number, seconds = 1.4) { lookAt.x = x; lookAt.y = y; lookAt.until = clock + seconds; },
    dress(o: Outfit) {
      for (const m of [velvet, hatMat]) { m.color.set(o.suit); m.sheenColor.set(o.suit).lerp(new THREE.Color('#ffffff'), 0.25); }
      const wear = o.wear ?? 'suit', suit = wear === 'suit';
      for (const m of cloth) m.material = suit ? velvet : wear === 'boxers' ? bare : knit;
      for (const m of boots) m.material = suit ? leather : socks;
      for (const f of fluff) f.visible = suit; for (const s of shorts) s.visible = wear === 'boxers'; for (const b of buttons) b.visible = wear === 'long_johns';
      glasses.visible = o.glasses !== 'none';
      const dark = o.glasses === 'sunglasses';
      lens.color.set(dark ? '#0b0d12' : '#ffffff');
      lens.opacity = dark ? 0.94 : 0.12;
    },
    update,
    dispose() { disposeTree(group); },
  };
}
export type Santa = ReturnType<typeof createSanta>;
