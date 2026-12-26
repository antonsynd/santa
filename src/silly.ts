/** Rude and silly noises, all made in code. Every sound takes a loudness, 1 being normal. */
export type Fart = 'classic' | 'squeaky' | 'rumbler' | 'stutter' | 'long';
const FARTS: Record<Fart, { len: number; from: number; to: number; tone: number; rough: number; gap: number }> = {
  classic: { len: 0.85, from: 105, to: 72, tone: 330, rough: 0.16, gap: 0 },
  squeaky: { len: 0.7, from: 190, to: 330, tone: 760, rough: 0.07, gap: 0 },
  rumbler: { len: 1.25, from: 58, to: 44, tone: 210, rough: 0.28, gap: 0 },
  stutter: { len: 1.15, from: 120, to: 84, tone: 380, rough: 0.14, gap: 7.5 },
  long: { len: 2.1, from: 84, to: 128, tone: 300, rough: 0.2, gap: 0 },
};

export function createSilly(audio: () => AudioContext, out: () => AudioNode, ready: () => boolean) {
  let playing: AudioScheduledSourceNode[] = [];
  const keep = (s: AudioScheduledSourceNode) => { playing.push(s); s.onended = () => { playing = playing.filter((q) => q !== s); }; };
  /** Plays samples written by `fill`, with a soft start and end. */
  function play(len: number, vol: number, fill: (d: Float32Array, rate: number) => void, at = 0) {
    if (!ready()) return;
    const c = audio(), b = c.createBuffer(1, Math.ceil(c.sampleRate * len), c.sampleRate), d = b.getChannelData(0); fill(d, c.sampleRate);
    let top = 1e-6; for (const v of d) top = Math.max(top, Math.abs(v));
    const n = d.length, edge = c.sampleRate * 0.008; for (let i = 0; i < n; i++) d[i] *= vol / top * Math.min(1, i / edge, (n - i) / edge);
    const s = c.createBufferSource(); s.buffer = b; s.connect(out()); s.start(c.currentTime + at); keep(s);
  }
  /** Lips, or anything else that flaps: uneven pulses, each ringing in a small cavity. */
  function flap(d: Float32Array, rate: number, o: { from: number; to: number; tone: number; rough: number; gap: number; wet?: number; tone2?: number }) {
    const n = d.length; let at = 0;
    while (at < n) {
      const u = at / n, f = (o.from + (o.to - o.from) * u) * (1 + Math.sin(u * 19) * 0.09 + (Math.random() - 0.5) * 2 * o.rough);
      const shape = Math.min(1, u * 14) * (1 - u ** 5), skip = o.gap && Math.sin(at / rate * o.gap * 6.283) < -0.25;
      if (!skip) for (let i = 0; i < Math.min(n - at, rate * 0.022); i++) {
        const t = i / rate, e = Math.exp(-t * 210), w = shape * (0.75 + Math.random() * 0.02);
        d[at + i] += w * e * (Math.sin(6.283 * o.tone * t) + 0.45 * Math.sin(6.283 * (o.tone2 ?? o.tone * 2.35) * t) + (Math.random() - 0.5) * (o.wet ?? 0.55));
      }
      at += Math.max(20, Math.round(rate / f));
    }
  }
  function sweep(from: number, to: number, len: number, vol: number, type: OscillatorType = 'sine', at = 0, wobble = 0) {
    if (!ready()) return;
    const c = audio(), t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type;
    o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.setValueAtTime(vol, t + len * 0.7); g.gain.linearRampToValueAtTime(0.0001, t + len);
    if (wobble) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = wobble; lg.gain.value = from * 0.12; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + len); }
    o.connect(g).connect(out()); o.start(t); o.stop(t + len); keep(o);
  }
  /** Filtered noise. `shape` is its loudness from 0 to 1 over its length. */
  const hiss = (len: number, vol: number, cut: number, shape: (u: number) => number, at = 0, low = 0) => play(len, vol, (d, rate) => { let a = 0, b = 0; const k = 1 - Math.exp(-6.283 * cut / rate), q = 1 - Math.exp(-6.283 * low / rate); for (let i = 0; i < d.length; i++) { a += (Math.random() * 2 - 1 - a) * k; b += (a - b) * q; d[i] = (low ? a - b : a) * shape(i / d.length); } }, at);
  const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];

  return {
    fart(k = 1, kind: Fart = pick(['classic', 'classic', 'squeaky', 'rumbler', 'stutter', 'long'] as const)) { const f = FARTS[kind], s = 0.9 + Math.random() * 0.25; play(f.len * (0.9 + Math.random() * 0.25), 0.62 * k, (d, r) => flap(d, r, { ...f, from: f.from * s, to: f.to * s })); return f.len; },
    burp(k = 1) { play(1.05, 0.6 * k, (d, r) => flap(d, r, { from: 92, to: 58, tone: 520, tone2: 980, rough: 0.12, gap: 0, wet: 0.35 })); },
    raspberry(len: number, k = 1) { play(len, 0.5 * k, (d, r) => flap(d, r, { from: 70, to: 210, tone: 520, rough: 0.25, gap: 0, wet: 1.1 })); },
    slide(up: boolean, k = 1, at = 0) { sweep(up ? 420 : 1500, up ? 1700 : 280, 0.5, 0.2 * k, 'sine', at, 7); },
    boing(k = 1, at = 0) { if (!ready()) return; play(0.75, 0.34 * k, (d, r) => { let ph = 0; for (let i = 0; i < d.length; i++) { const t = i / r; ph += 6.283 * (175 + 95 * Math.sin(t * 6.283 * (15 - t * 7)) * Math.exp(-t * 2.4)) / r; d[i] = (Math.sin(ph) + 0.35 * Math.sin(ph * 2.01) + 0.2 * Math.sin(ph * 3.02)) * Math.exp(-t * 4.4); } }, at); },
    thud(k = 1, at = 0) { sweep(140, 42, 0.26, 0.6 * k, 'sine', at); hiss(0.16, 0.25 * k, 900, (u) => (1 - u) ** 3, at); },
    splat(k = 1) { hiss(0.34, 0.5 * k, 1500, (u) => (1 - u) ** 2.4 * (0.6 + 0.4 * Math.sin(u * 60))); play(0.3, 0.3 * k, (d, r) => flap(d, r, { from: 60, to: 30, tone: 260, rough: 0.5, gap: 0, wet: 1.4 }), 0.05); },
    sneezeUp(k = 1) { hiss(0.32, 0.12 * k, 2600, (u) => u ** 1.5, 0, 500); sweep(330, 470, 0.3, 0.09 * k, 'triangle'); },
    sneeze(k = 1) { hiss(0.55, 0.55 * k, 6500, (u) => Math.min(1, u * 18) * (1 - u) ** 2.2, 0, 700); sweep(520, 170, 0.32, 0.26 * k, 'sawtooth'); },
    hic(k = 1) { sweep(380, 980, 0.085, 0.3 * k, 'triangle'); hiss(0.05, 0.12 * k, 3000, (u) => 1 - u, 0.075); },
    crunch(k = 1) { play(0.36, 0.4 * k, (d, r) => { for (let q = 0; q < 26; q++) { const at = Math.floor((q / 26) ** 1.4 * d.length * 0.9), w = 0.4 + Math.random() * 0.6; for (let i = 0; i < r * 0.009 && at + i < d.length; i++) d[at + i] += (Math.random() * 2 - 1) * w * Math.exp(-i / r * 520); } }); },
    snore(k = 1) { play(1.0, 0.3 * k, (d, r) => { flap(d, r, { from: 38, to: 46, tone: 190, tone2: 560, rough: 0.12, gap: 0, wet: 0.8 }); for (let i = 0; i < d.length; i++) d[i] *= Math.sin(i / d.length * Math.PI); }); hiss(0.75, 0.1 * k, 2600, (u) => Math.sin(u * Math.PI), 1.05, 900); },
    teeth(k = 1) { play(2.8, 0.2 * k, (d, r) => { for (let at = 0; at < d.length; at += Math.round(r / (15 + Math.random() * 4))) for (let i = 0; i < r * 0.012 && at + i < d.length; i++) { const t = i / r; d[at + i] += Math.sin(6.283 * 2300 * t) * Math.exp(-t * 480); } }); },
    cluck(k = 1, last = false) { const n = last ? 3 : 1; for (let i = 0; i < n; i++) sweep(i === n - 1 && last ? 540 : 480, i === n - 1 && last ? 1050 : 620, i === n - 1 && last ? 0.34 : 0.09, 0.17 * k, 'sawtooth', i * 0.16, last && i === n - 1 ? 26 : 0); },
    bongo(high: boolean, k = 1) { sweep(high ? 330 : 205, high ? 235 : 140, 0.17, 0.42 * k, 'sine'); hiss(0.03, 0.12 * k, 3000, (u) => 1 - u); },
    pump(k = 1) { hiss(0.32, 0.2 * k, 2400, (u) => Math.sin(u * Math.PI), 0, 500); sweep(240, 420, 0.32, 0.08 * k, 'triangle'); },
    kettle(k = 1) { sweep(900, 2300, 1.35, 0.1 * k, 'sine', 0, 13); hiss(1.35, 0.12 * k, 7000, (u) => u, 0, 2500); },
    fire(k = 1) { hiss(1.1, 0.42 * k, 1300, (u) => Math.min(1, u * 9) * (1 - u) ** 0.8, 0, 90); },
    stars(k = 1) { for (let i = 0; i < 7; i++) sweep([1568, 1760, 2093][i % 3], [1590, 1790, 2120][i % 3], 0.16, 0.06 * k, 'sine', i * 0.21); },
    scratch(k = 1) { for (let i = 0; i < 9; i++) hiss(0.09, 0.13 * k, 4200, (u) => Math.sin(u * Math.PI), i * 0.185, 1500); },
    guitar(k = 1) { // a power-chord riff through a fuzz box
      if (!ready()) return; const c = audio(), shape = c.createWaveShaper(), g = c.createGain(), lp = c.createBiquadFilter(), t0 = c.currentTime, curve = new Float32Array(257);
      for (let i = 0; i < 257; i++) curve[i] = Math.tanh((i / 128 - 1) * 9); shape.curve = curve; lp.type = 'lowpass'; lp.frequency.value = 2900; g.gain.value = 0.13 * k; shape.connect(lp).connect(g).connect(out());
      for (const [semi, at, len] of [[0, 0, 0.32], [3, 0.37, 0.32], [5, 0.74, 0.6], [0, 1.48, 0.32], [3, 1.85, 0.32], [7, 2.22, 0.17], [5, 2.41, 0.6], [0, 3.1, 0.32], [3, 3.47, 0.32], [5, 3.84, 0.5], [3, 4.4, 0.3], [0, 4.77, 0.9]]) for (const q of [0, 7, 12]) { const o = c.createOscillator(), a = c.createGain(); o.type = 'sawtooth'; o.frequency.value = 110 * 2 ** ((semi + q) / 12) * (1 + (Math.random() - 0.5) * 0.004); a.gain.setValueAtTime(0, t0 + at); a.gain.linearRampToValueAtTime(0.3, t0 + at + 0.008); a.gain.exponentialRampToValueAtTime(0.02, t0 + at + len); o.connect(a).connect(shape); o.start(t0 + at); o.stop(t0 + at + len + 0.02); keep(o); }
    },
    pop(k = 1) { sweep(260, 900, 0.1, 0.3 * k); },
    twang(k = 1) { sweep(700, 160, 0.3, 0.14 * k, 'triangle', 0, 30); },
    hush() { for (const s of playing) { try { s.stop(); } catch { /* already over */ } } playing = []; },
  };
}
export type Silly = ReturnType<typeof createSilly>;
