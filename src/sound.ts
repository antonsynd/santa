import type { Guest } from '../shared/types.ts';
/** All sound is synthesised here, so there are no samples to license. The carols are in the public domain. */
let ctx: AudioContext | null = null;
let master: GainNode, music: GainNode, sfx: GainNode, voice: GainNode, analyser: AnalyserNode;
const buf = new Uint8Array(512);

export function audio() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain(); master.connect(ctx.destination);
    music = ctx.createGain(); music.gain.value = 0; music.connect(master);
    sfx = ctx.createGain(); sfx.gain.value = 0.5; sfx.connect(master);
    voice = ctx.createGain(); voice.gain.value = 1.15;
    analyser = ctx.createAnalyser(); analyser.fftSize = 512; analyser.smoothingTimeConstant = 0.3;
    voice.connect(analyser); analyser.connect(master);
  }
  return ctx;
}
/** Where sound effects go. */
export const effectsOut = () => { audio(); return sfx; };
export const unlocked = () => ctx?.state === 'running';
export const unlock = () => audio().resume();
/** Loudness of Santa's voice right now, 0 to 1. */
export function level() {
  if (!ctx) return 0;
  analyser.getByteTimeDomainData(buf);
  let s = 0;
  for (const v of buf) s += ((v - 128) / 128) ** 2;
  return Math.min(1, Math.sqrt(s / buf.length) * 5.2);
}

// ---- Santa's voice: sentences play back to back ----
export type Speaker = 'santa' | Guest;
const PITCH: Record<Speaker, number> = { santa: 1, pip: 1.24, juniper: 1.17, comet: 0.86, mrs_claus: 0.97 };
let queue: { text: string; buffer: AudioBuffer | null; turn: number; who: Speaker; loud: number }[] = [], who: Speaker = 'santa';
/** Whose voice is playing now. */
export const speaker = () => who;
let now: { src: AudioBufferSourceNode | null; timer: number } | null = null;
let onLine: (text: string, who: Speaker) => void = () => {}, onQuiet: () => void = () => {};
let epoch = 0, decoding: Promise<void> = Promise.resolve();
export function onVoice(line: typeof onLine, quiet: typeof onQuiet) { onLine = line; onQuiet = quiet; }
export const speaking = () => now !== null || queue.length > 0;
export function say(turn: number, text: string, b64: string | null, by: Speaker = 'santa', loud = 1) {
  const mine = epoch;
  decoding = decoding.then(async () => {
    let buffer: AudioBuffer | null = null;
    if (b64) try { buffer = await audio().decodeAudioData(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer); } catch { /* the caption still shows */ }
    if (mine !== epoch) return;
    queue.push({ turn, text, buffer, who: by, loud });
    if (!now) next();
  });
}
function next() {
  const q = queue.shift();
  if (!q) { now = null; who = 'santa'; onQuiet(); return; }
  who = q.who;
  // `now` is set before onLine, because the page asks speaking() from inside it
  if (!q.buffer || !unlocked()) { now = { src: null, timer: window.setTimeout(next, 900 + q.text.length * 45) }; onLine(q.text, q.who); return; }
  const src = audio().createBufferSource();
  src.buffer = q.buffer; const g = audio().createGain(); g.gain.value = q.loud; src.connect(g).connect(voice);
  src.onended = () => { if (now?.src === src) next(); };
  now = { src, timer: 0 };
  src.playbackRate.value = PITCH[q.who];
  src.start();
  onLine(q.text, q.who);
}
export function hush() {
  epoch++; queue = [];
  if (now) { const n = now; now = null; clearTimeout(n.timer); try { n.src?.stop(); } catch { /* already stopped */ } }
}

// ---- effects ----
function bell(f: number, at: number, len: number, vol: number, out: AudioNode, type: OscillatorType = 'sine') {
  const c = audio();
  for (const [m, v] of [[1, 1], [2.76, 0.35], [5.4, 0.12]]) {
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = f * m;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol * v, at + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, at + len / m ** 0.4);
    o.connect(g).connect(out); o.start(at); o.stop(at + len);
  }
}
function noise(at: number, len: number, freq: number, vol: number, q = 1) {
  const c = audio(), b = c.createBuffer(1, c.sampleRate * len, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = vol;
  s.connect(f).connect(g).connect(sfx); s.start(at);
}
export const fx = {
  sparkle(_loud = 1) { if (!unlocked()) return; const t = audio().currentTime; [1568, 1976, 2349, 3136, 3951].forEach((f, i) => bell(f, t + i * 0.06, 0.7, 0.09, sfx)); },
  sleigh(_loud = 1) { if (!unlocked()) return; const t = audio().currentTime; for (let i = 0; i < 6; i++) { noise(t + i * 0.13, 0.09, 7200, i % 2 ? 0.28 : 0.5, 3); bell(3520 + Math.random() * 500, t + i * 0.13, 0.13, 0.03, sfx); } },
  hammer() { if (!unlocked()) return; const t = audio().currentTime; for (const d of [0, 0.19, 0.38]) { noise(t + d, 0.05, 2600, 0.4, 4); bell(1900 + Math.random() * 300, t + d, 0.12, 0.05, sfx, 'triangle'); } },
  pop(loud = 1) { if (!unlocked()) return; const c = audio(), t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(260, t); o.frequency.exponentialRampToValueAtTime(900, t + 0.09); g.gain.setValueAtTime(0.28 * loud, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.13); o.connect(g).connect(sfx); o.start(t); o.stop(t + 0.14); },
  whoosh(loud = 1) { if (unlocked()) noise(audio().currentTime, 0.8, 700, 0.7 * loud, 0.7); },
  boom() { if (!unlocked()) return; const t = audio().currentTime; noise(t, 0.5, 130, 1.1, 0.6); for (let i = 0; i < 5; i++) noise(t + 0.12 + Math.random() * 0.5, 0.05, 4200 + Math.random() * 2500, 0.12, 3); },
  oops() { if (!unlocked()) return; const t = audio().currentTime; bell(392, t, 0.4, 0.13, sfx, 'triangle'); bell(294, t + 0.17, 0.6, 0.13, sfx, 'triangle'); },
  listen() { if (!unlocked()) return; const t = audio().currentTime; bell(988, t, 0.2, 0.07, sfx); bell(1319, t + 0.07, 0.25, 0.07, sfx); },
  sent() { if (unlocked()) bell(880, audio().currentTime, 0.2, 0.06, sfx); },
};

// ---- music box: [semitones from C5, beats] ----
const _ = -99;
const TUNES: { bpm: number; notes: [number, number][] }[] = [
  { bpm: 168, notes: [[4, 1], [4, 1], [4, 2], [4, 1], [4, 1], [4, 2], [4, 1], [7, 1], [0, 1.5], [2, 0.5], [4, 4], [5, 1], [5, 1], [5, 1.5], [5, 0.5], [5, 1], [4, 1], [4, 1], [4, 0.5], [4, 0.5], [4, 1], [2, 1], [2, 1], [4, 1], [2, 2], [7, 2], [4, 1], [4, 1], [4, 2], [4, 1], [4, 1], [4, 2], [4, 1], [7, 1], [0, 1.5], [2, 0.5], [4, 4], [5, 1], [5, 1], [5, 1.5], [5, 0.5], [5, 1], [4, 1], [4, 1], [4, 0.5], [4, 0.5], [7, 1], [7, 1], [5, 1], [2, 1], [0, 4], [_, 4]] },
  { bpm: 92, notes: [[7, 1.5], [9, 0.5], [7, 1], [4, 3], [7, 1.5], [9, 0.5], [7, 1], [4, 3], [14, 2], [14, 1], [11, 3], [12, 2], [12, 1], [7, 3], [9, 2], [9, 1], [12, 1.5], [11, 0.5], [9, 1], [7, 1.5], [9, 0.5], [7, 1], [4, 3], [14, 2], [14, 1], [17, 1.5], [14, 0.5], [11, 1], [12, 3], [16, 3], [12, 1.5], [7, 0.5], [4, 1], [7, 1.5], [5, 0.5], [2, 1], [0, 5], [_, 4]] },
  { bpm: 144, notes: [[-5, 1], [0, 1], [0, 0.5], [2, 0.5], [0, 0.5], [-1, 0.5], [-3, 1], [-3, 1], [-3, 1], [2, 1], [2, 0.5], [4, 0.5], [2, 0.5], [0, 0.5], [-1, 1], [-5, 1], [-5, 1], [4, 1], [4, 0.5], [5, 0.5], [4, 0.5], [2, 0.5], [0, 1], [-3, 1], [-5, 0.5], [-5, 0.5], [-3, 1], [2, 1], [-1, 1], [0, 3], [_, 4]] },
];
let musicOn = false, carolLevel = 1, tune = 0, note = 0, due = 0, ducked = false;
export const musicPlaying = () => musicOn;
export function toggleMusic(on = !musicOn) { musicOn = on; if (on) { due = audio().currentTime + 0.2; note = 0; } duck(ducked); return on; }
/** 1 is the usual volume. */
export function carolVolume(k: number) { carolLevel = k; duck(ducked); }
export function duck(d: boolean) { ducked = d; if (ctx) music.gain.setTargetAtTime(!musicOn ? 0 : (d ? 0.025 : 0.2) * carolLevel, ctx.currentTime, 0.18); }
const pump = window.setInterval(() => {
  if (!musicOn || !unlocked()) return;
  const c = audio();
  if (due < c.currentTime) due = c.currentTime + 0.05;
  while (due < c.currentTime + 0.4) {
    const T = TUNES[tune], [n, b] = T.notes[note], beat = 60 / T.bpm;
    if (n !== _) { bell(523.25 * 2 ** (n / 12), due, 1.7, 0.2, music); if (note % 4 === 0) bell(261.6 * 2 ** ((n > 6 ? 0 : -5) / 12), due, 2, 0.09, music); }
    due += b * beat;
    if (++note >= T.notes.length) { note = 0; tune = (tune + 1) % TUNES.length; }
  }
}, 120);
if (import.meta.hot) import.meta.hot.dispose(() => { clearInterval(pump); ctx?.close(); });
