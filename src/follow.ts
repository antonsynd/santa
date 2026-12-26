import * as THREE from 'three';
import type { CopyMove } from '../shared/types.ts';
import type { FromWorker } from './pose-worker.ts';

/**
 * Santa copies whoever stands in front of the webcam. He can mirror them live, or watch a few seconds
 * and then dance it back. Pictures are read in memory on this computer and never stored or sent.
 */
/** One moment of someone's pose, turned into numbers Santa's body understands. */
export type Moment = number[];
/** Where each number sits in a Moment. Each arm is an upper and a lower direction, then 1 if it is in view. */
export const M = { L: 0, R: 7, bodyX: 14, bodyY: 15, bodyZ: 16, headX: 17, headY: 18, headZ: 19, hop: 20, x: 21, legL: 22, legR: 24, clasp: 26, size: 27 } as const;

const COUNT = 3, WATCH = 7, NOBODY = 40;
const clamp = THREE.MathUtils.clamp;
const LINES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];

/** Turns body points into a mirror image: the guest's left hand moves Santa's hand on the left of the screen. */
export function createReader() {
  let ground = NaN, middle = NaN, lastT = 0, withHips = false;
  return (p: Float32Array, aspect: number, t: number): Moment | null => {
    const at = (i: number) => new THREE.Vector3(-p[i * 6], -p[i * 6 + 1], -p[i * 6 + 2] * 0.85), sure = (i: number) => p[i * 6 + 3], px = (i: number) => p[i * 6 + 4] * aspect, py = (i: number) => p[i * 6 + 5];
    if (sure(11) < 0.5 || sure(12) < 0.5) return null;
    const dt = Math.min(0.5, (t - lastT) / 1000); lastT = t;
    const m: Moment = new Array(M.size).fill(0), l = at(11), r = at(12), hips = sure(23) > 0.5 && sure(24) > 0.5, d = new THREE.Vector3();
    for (const [o, a, b, c] of [[M.L, 11, 13, 15], [M.R, 12, 14, 16]]) {
      d.subVectors(at(b), at(a)).normalize().toArray(m, o); d.subVectors(at(c), at(b)).normalize().toArray(m, o + 3);
      m[o + 6] = sure(b) > 0.45 && sure(c) > 0.4 ? 1 : 0;
    }
    m[M.clasp] = m[M.L + 6] && m[M.R + 6] ? 1 - THREE.MathUtils.smoothstep(at(15).distanceTo(at(16)), 0.1, 0.32) : 0;
    d.subVectors(r, l); // from screen left to screen right
    m[M.bodyZ] = clamp(Math.atan2(d.y, Math.hypot(d.x, d.z)) * 0.9, -0.5, 0.5);
    m[M.bodyY] = clamp(-Math.atan2(d.z, Math.max(0.05, d.x)) * 0.9, -1.1, 1.1);
    if (hips) { d.addVectors(l, r).multiplyScalar(0.5).sub(at(23).add(at(24)).multiplyScalar(0.5)); m[M.bodyX] = clamp((Math.atan2(d.z, d.y) - 0.12) * 0.7, -0.3, 0.8); m[M.bodyZ] = clamp((m[M.bodyZ] + Math.atan2(-d.x, d.y)) * 0.55, -0.55, 0.55); }
    // the head, from the nose and ears
    const ears = Math.max(0.03, Math.hypot(px(7) - px(8), py(7) - py(8))), wide = Math.hypot(px(11) - px(12), py(11) - py(12));
    m[M.headY] = clamp(-((px(0) - (px(7) + px(8)) / 2) / Math.max(ears, wide * 0.3)) * 1.0, -0.8, 0.8);
    m[M.headZ] = clamp(Math.atan2(py(7) - py(8), Math.abs(px(7) - px(8)) + 0.01), -0.5, 0.5) * (Math.abs(m[M.headY]) > 0.6 ? 0.3 : 1) - m[M.bodyZ] * 0.5;
    m[M.headX] = clamp(((py(0) - (py(7) + py(8)) / 2) / Math.max(ears, wide * 0.3) - 0.12) * 0.9, -0.45, 0.5);
    // jumping, crouching and stepping sideways, measured against where they have been standing
    const y = hips ? (py(23) + py(24)) / 2 : (py(11) + py(12)) / 2, x = (px(11) + px(12)) / 2, torso = Math.max(0.08, hips ? Math.abs(y - (py(11) + py(12)) / 2) : wide * 1.3);
    if (Number.isNaN(ground) || hips !== withHips) { withHips = hips; ground = y; middle = x; }
    ground += (y - ground) * (1 - Math.exp(-dt * 0.5)); middle += (x - middle) * (1 - Math.exp(-dt * 0.12));
    const up = (ground - y) / torso; m[M.hop] = Math.abs(up) < 0.07 ? 0 : clamp((up - Math.sign(up) * 0.07) * 1.1, -0.3, 0.8);
    m[M.x] = clamp((middle - x) / torso * 0.55, -0.6, 0.6);
    for (const [o, h, a, k] of [[M.legL, 23, 27, 25], [M.legR, 24, 28, 26]]) {
      if (sure(h) < 0.5 || sure(k) < 0.5) continue;
      d.subVectors(at(sure(a) > 0.5 ? a : k), at(h)).normalize(); const knee = at(k).sub(at(h)).normalize();
      m[o] = clamp(Math.asin(clamp(d.x * (o === M.legL ? -1 : 1), -1, 1)) - 0.08, 0, 0.9); m[o + 1] = clamp(Math.atan2(knee.z, Math.max(0.15, -knee.y)) - 0.3, 0, 1.3);
    }
    return m;
  };
}

export interface FollowEvents { toast(text: string, ms?: number): void; problem(text: string): void; changed(on: boolean): void; beep(high: boolean): void; proud(): void }

export function createFollow(host: HTMLElement, on: FollowEvents) {
  let worker: Worker | null = null, stream: MediaStream | null = null, warm: Promise<void> | null = null, busy = false, opening = false, session = 0;
  let mode: 'off' | 'follow' | 'count' | 'watch' | 'show' = 'off', back: 'off' | 'follow' = 'off', since = 0, seenAt = 0, beeped = 0, ms = 0;
  let now: Moment | null = null, points: Float32Array | null = null, read = createReader();
  let learned: { t: number; m: Moment }[] = JSON.parse(sessionStorage.getItem('dance') ?? '[]');
  const video = document.createElement('video'); video.muted = true; video.playsInline = true;
  const box = document.createElement('div'); box.className = 'mirror'; const pad = document.createElement('canvas'); pad.width = 480; pad.height = 360; const label = document.createElement('span'); box.append(pad, label); host.append(box);
  const c = pad.getContext('2d')!;
  const clock = () => performance.now() / 1000;

  function wake() {
    return warm ??= new Promise<void>((ok, no) => {
      const w = worker = new Worker(new URL('./pose-worker.ts', import.meta.url), { type: 'module' });
      const late = setTimeout(() => no(new Error('it took too long to load')), 25_000);
      w.onerror = (e) => { clearTimeout(late); no(new Error(e.message || 'it would not load')); };
      w.onmessage = (e: MessageEvent<FromWorker>) => {
        const m = e.data;
        if ('ready' in m) { clearTimeout(late); ok(); return; }
        busy = false;
        if ('error' in m) { console.warn('[camera]', m.error); clearTimeout(late); no(new Error(m.error)); return; }
        if (!stream) return;
        ms = m.ms; points = m.pose; const t = performance.now();
        const next = m.pose && read(m.pose, video.videoWidth / video.videoHeight || 1.33, t);
        if (next) { now = next; seenAt = clock(); if (mode === 'watch') learned.push({ t: clock() - since, m: next }); }
      };
    }).catch((e) => { worker?.terminate(); worker = null; warm = null; busy = false; throw e; });
  }
  async function open(): Promise<boolean> {
    if (stream) return true;
    if (opening) return false;
    opening = true; const mine = session;
    try {
      const got = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24 } } });
      if (mine !== session) { got.getTracks().forEach((t) => t.stop()); return false; }
      stream = got; got.getTracks()[0].onended = () => { if (stream === got) { finish(); on.toast('The camera went away', 4000); } };
      video.srcObject = got; await video.play(); await wake();
      if (mine !== session) return false;
      read = createReader(); now = null; seenAt = clock();
      return true;
    } catch (e) {
      if (mine !== session) return false;
      const why = (e as Error).name === 'NotAllowedError' ? 'the browser is not allowed to use the camera' : (e as Error).name === 'NotFoundError' ? 'there is no camera' : (e as Error).message;
      finish(); on.toast(`No camera: ${why}`, 6000); on.problem(`You could not watch the guests, because ${why}.`); return false;
    } finally { opening = false; }
  }
  function close() { stream?.getTracks().forEach((t) => t.stop()); stream = null; video.srcObject = null; now = null; points = null; }
  function finish() { session++; opening = false; mode = back = 'off'; close(); box.classList.remove('on'); on.changed(false); }
  const grab = window.setInterval(async () => {
    if (!stream || !worker || busy || video.readyState < 2 || document.hidden) return;
    busy = true;
    try { const frame = await createImageBitmap(video, { resizeWidth: 480, resizeHeight: Math.round(480 * video.videoHeight / video.videoWidth) || 360 }); if (worker) worker.postMessage({ frame, t: performance.now() }, [frame]); else { frame.close(); busy = false; } } catch { busy = false; }
  }, 55);

  function draw() {
    c.clearRect(0, 0, 480, 360);
    if (points) {
      const p = points, X = (i: number) => (1 - p[i * 6 + 4]) * 480, Y = (i: number) => p[i * 6 + 5] * 360; c.lineCap = 'round'; c.lineWidth = 13; c.strokeStyle = mode === 'watch' ? '#ff7a6b' : '#ffd77a';
      for (const [a, b] of LINES) if (p[a * 6 + 3] > 0.4 && p[b * 6 + 3] > 0.4) { c.beginPath(); c.moveTo(X(a), Y(a)); c.lineTo(X(b), Y(b)); c.stroke(); }
      c.fillStyle = '#fff3e0'; c.beginPath(); c.arc(X(0), Y(0), Math.max(14, Math.abs(X(7) - X(8)) * 0.75), 0, 7); c.fill();
    }
    if (mode === 'count' && now) { c.fillStyle = '#ffffff'; c.font = '800 190px "Nunito Variable", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(Math.max(1, Math.ceil(COUNT - (clock() - since)))), 240, 190); }
    if (mode === 'watch') { c.fillStyle = '#ff5a4a'; c.fillRect(0, 348, 480 * Math.min(1, (clock() - since) / WATCH), 12); }
    const text = opening ? 'Opening the camera…' : !now && mode !== 'show' ? 'Stand where I can see you' : mode === 'follow' ? 'Santa copies you' : mode === 'count' ? 'Get ready to dance' : mode === 'watch' ? 'Santa is watching' : 'His turn!';
    if (label.textContent !== text) label.textContent = text;
  }
  function sample(t: number): Moment | null {
    let i = learned.findIndex((f) => f.t > t); if (i < 0) return null; if (i === 0) return learned[0].m;
    const a = learned[i - 1], b = learned[i], k = (t - a.t) / Math.max(0.001, b.t - a.t); return a.m.map((v, j) => v + (b.m[j] - v) * k);
  }
  function perform() { mode = 'show'; since = clock() + 0.7; }

  return {
    get mode() { return mode; },
    get info() { return { mode, opening, seen: !!now, learned: learned.length, ms: Math.round(ms), now }; },
    async do(what: CopyMove) {
      if (what === 'stop') { if (mode !== 'off' || opening) finish(); return; }
      if (what === 'repeat') { if (learned.length < 8) { on.problem('Nobody has taught you a dance yet. Offer to watch one.'); return; } back = mode === 'follow' ? 'follow' : 'off'; perform(); on.changed(true); return; }
      const was = mode; if (what === 'follow' && was === 'follow') return;
      session++; opening = false; mode = what === 'follow' ? 'follow' : 'count'; back = what === 'learn' && was === 'follow' ? 'follow' : 'off'; since = clock(); beeped = 0; box.classList.add('on'); on.changed(true);
      if (await open()) { since = seenAt = clock(); }
    },
    /** What Santa's body should do right now, if anything. */
    update(): Moment | null {
      if (mode === 'off') return null;
      const t = clock();
      if (now && t - seenAt > 0.7) now = null;
      draw();
      if (mode === 'show') {
        if (t < since) return null;
        const long = learned.at(-1)!.t, m = sample((t - since) % (long + 0.25));
        if (t - since > long * 2 + 0.25) { on.proud(); if (back === 'follow' && stream) { mode = 'follow'; seenAt = t; } else finish(); return null; }
        return m ?? learned.at(-1)!.m;
      }
      if (!stream || opening) return null;
      if (t - seenAt > NOBODY) { finish(); on.toast('Nobody in view, so the camera is off', 4000); return null; }
      if (mode === 'count') {
        if (!now) { since = t; beeped = 0; return null; }
        const n = Math.floor(t - since) + 1; if (n > beeped && n <= COUNT) { beeped = n; on.beep(false); }
        if (t - since >= COUNT) { mode = 'watch'; since = t; learned = []; on.beep(true); }
        return null;
      }
      if (mode === 'watch') {
        if (t - since < WATCH) return null;
        if (learned.length < 20) { finish(); on.problem('You could not see the dance well enough. Ask them to stand back, in better light, and try again.'); return null; }
        try { sessionStorage.setItem('dance', JSON.stringify(learned.map((f) => ({ t: +f.t.toFixed(3), m: f.m.map((v) => +v.toFixed(3)) })))); } catch { /* it still works until the page reloads */ }
        if (back !== 'follow') close(); perform(); return null;
      }
      return now;
    },
    dispose() { finish(); clearInterval(grab); worker?.terminate(); worker = null; box.remove(); },
  };
}
