import { findWake } from '../shared/wake.ts';
import { SPEECH, STT_MODEL, TTS_MODEL } from './config.ts';

const RATE = 16000;
const CJK = /[\u3400-\u9fff]/;

export function wav(pcm: Buffer) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

interface Word { word: string; start: number; end: number }
interface Heard { words: Word[]; language: string }

async function transcribe(pcm: Buffer, language?: string, prompt = '', patience = 30_000): Promise<Heard> {
  const f = new FormData();
  f.append('file', new Blob([new Uint8Array(wav(pcm))], { type: 'audio/wav' }), 'speech.wav');
  f.append('model', STT_MODEL);
  f.append('word_timestamps', 'true');
  f.append('response_format', 'verbose_json');
  f.append('temperature', '0');
  if (language) f.append('language', language);
  if (prompt) f.append('prompt', prompt);
  const r = await fetch(`${SPEECH}/v1/audio/transcriptions`, { method: 'POST', body: f, signal: AbortSignal.timeout(patience) });
  if (!r.ok) throw new Error(`Speech server said ${r.status}`);
  const j = await r.json() as { language?: string; segments?: { words?: Word[]; no_speech_prob?: number; avg_logprob?: number; compression_ratio?: number }[] };
  const words = (j.segments ?? []).filter((s) => !((s.no_speech_prob ?? 0) > 0.6 && (s.avg_logprob ?? 0) < -0.8) && (s.compression_ratio ?? 1) < 2.6).flatMap((s) => s.words ?? []);
  return { words, language: j.language ?? 'en' };
}

const norm = (w: string) => w.toLowerCase().replace(/[\s\p{P}]/gu, '');
const join = (w: Word[]) => w.map((x) => x.word).join('').replace(/(?<=[\u3400-\u9fff]),\s*/g, '，').replace(/(?<=[\u3400-\u9fff])\?/g, '？');

/**
 * Live transcription. Everything not yet committed is transcribed again and again while the
 * guest talks. When two passes in a row agree on the next words, those words are committed
 * and never change; the rest stays tentative.
 */
export class Listener {
  private chunks: Buffer[] = [];
  private bytes = 0;
  private windowStart = 0; // bytes before this belong to committed words
  private committed: Word[] = [];
  private previous: Word[] = [];
  private language: string | undefined;
  private guess = 'en';
  private peak = 0;
  private ended = false;
  private wake: (() => void) | null = null;
  private emit: (committed: string, tentative: string) => void;
  readonly done: Promise<string>;

  /** `heard` is audio from before the listener existed, such as the wake phrase itself. */
  constructor(emit: (committed: string, tentative: string) => void, heard?: Buffer) {
    this.emit = emit;
    if (heard) this.push(heard);
    this.done = this.run();
  }
  push(b: Buffer) {
    if (this.ended || this.bytes > RATE * 2 * 90) return;
    this.chunks.push(b); this.bytes += b.length;
    let s = 0;
    for (let i = 0; i + 1 < b.length; i += 2) s += b.readInt16LE(i) ** 2;
    this.peak = Math.max(this.peak, Math.sqrt(s / (b.length / 2)));
    this.wake?.();
  }
  end() { this.ended = true; this.wake?.(); }
  cancel() { this.chunks = []; this.bytes = 0; this.peak = 0; this.end(); }

  private async run() {
    let seen = 0;
    while (!this.ended) {
      if (this.bytes - seen < RATE * 2 * 0.3 || this.bytes < RATE * 2 * 0.7 || this.peak < 260) { await new Promise<void>((r) => { this.wake = r; }); this.wake = null; continue; }
      seen = this.bytes;
      try { await this.pass(false); } catch (e) { console.error('[ears]', (e as Error).message); await new Promise((r) => setTimeout(r, 400)); }
    }
    if (this.bytes < RATE * 2 * 0.25 || this.peak < 260) return '';
    if (seen < this.bytes || this.previous.length) {
      // if the last look fails, what is already on screen is still a good question
      try { await this.pass(true); } catch (e) { console.error('[ears]', (e as Error).message); this.committed.push(...this.previous); }
    }
    const text = join(this.committed).trim();
    // what Whisper tends to invent from room noise
    if (this.peak < 900 && /^(thank you|thanks for watching|you|bye|okay|merry christmas|字幕.*|谢谢观看.*)[.!。！]?$/i.test(text)) return '';
    return text;
  }

  private async pass(final: boolean) {
    const all = Buffer.concat(this.chunks);
    const from = this.windowStart, offset = from / 2 / RATE;
    let audio = all.subarray(from);
    if (final) audio = Buffer.concat([audio, Buffer.alloc(RATE * 2 * 0.2)]);
    // this prompt teaches Whisper Santa's name; in Mandarin any prompt makes it worse
    let heard = await transcribe(audio, this.language, (this.language ?? this.guess) === 'zh' ? '' : 'Hey Santa, Merry Christmas!');
    if (!['en', 'zh'].includes(heard.language)) heard = await transcribe(audio, 'en');
    this.guess = heard.language;
    const last = this.committed.at(-1)?.end ?? -1;
    // words are placed on the utterance's own clock, then anything already committed is dropped
    let words = heard.words.map((w) => ({ word: w.word, start: w.start + offset, end: w.end + offset })).filter((w) => (w.start + w.end) / 2 > last);
    for (let n = Math.min(4, words.length, this.committed.length); n > 0; n--) {
      if (words.slice(0, n).every((w, i) => norm(w.word) === norm(this.committed[this.committed.length - n + i].word)) && words[0].start < last + 0.35) { words = words.slice(n); break; }
    }
    let agree = 0;
    if (final) agree = words.length;
    else while (agree < words.length && agree < this.previous.length && norm(words[agree].word) === norm(this.previous[agree].word)) agree++;
    // the newest word is often cut off mid-sound, so it always waits for one more pass
    if (!final && agree === words.length) agree = Math.max(0, agree - 1);
    this.committed.push(...words.slice(0, agree));
    this.previous = words.slice(agree);
    if (this.committed.length) this.language = heard.language === 'zh' || CJK.test(join(this.committed)) ? 'zh' : 'en';
    // long speech: slide the window past committed words so each pass stays quick
    const end = this.committed.at(-1)?.end ?? 0;
    if (!final && this.bytes / 2 / RATE - offset > 12 && end > offset + 4) this.windowStart = Math.floor(end * RATE) * 2;
    this.emit(join(this.committed).trim(), join(this.previous).trimEnd());
  }
}

/**
 * Waits for "Hey Santa". It only runs Whisper while someone is speaking, everything stays on
 * this Mac, and audio without the wake phrase is thrown away as soon as the sentence ends.
 */
export class Standby {
  private before: Buffer[] = [];
  private segment: Buffer[] | null = null;
  private size = 0;
  private total = 0; // bytes ever heard, so a cut stays in the right place while audio keeps arriving
  private checked = 0;
  private quiet = 0;
  private floor = 200;
  private busy = false;
  private over = false;
  private onWake: (audio: Buffer) => void;
  constructor(onWake: (audio: Buffer) => void) { this.onWake = onWake; }
  stop() { this.over = true; this.segment = null; }
  push(b: Buffer) {
    if (this.over) return;
    this.total += b.length;
    let s = 0;
    for (let i = 0; i + 1 < b.length; i += 2) s += b.readInt16LE(i) ** 2;
    const rms = Math.sqrt(s / (b.length / 2)), loud = rms > Math.max(260, this.floor * 2);
    this.floor += (Math.min(rms, 2500) - this.floor) * (rms < this.floor ? 0.2 : 0.004);
    if (!this.segment) {
      this.before.push(b); if (this.before.length > 6) this.before.shift();
      if (!loud) return;
      this.segment = this.before; this.before = []; this.size = this.segment.reduce((n, x) => n + x.length, 0); this.checked = 0; this.quiet = 0;
      return;
    }
    this.segment.push(b); this.size += b.length;
    this.quiet = loud ? 0 : this.quiet + b.length / 2 / RATE;
    // keep the last few seconds of a long conversation
    while (this.size > RATE * 2 * 5) { const old = this.segment.shift()!; this.size -= old.length; this.checked = Math.max(0, this.checked - old.length); }
    if (!this.busy && (this.size - this.checked > RATE * 2 * 0.6 || this.quiet > 0.5)) void this.look();
  }
  private async look() {
    const mine = this.segment, ended = this.quiet > 0.5;
    if (!mine) return;
    this.busy = true; this.checked = this.size;
    try {
      const heard = Buffer.concat(mine), startsAt = this.total - heard.length;
      const { words, language } = await transcribe(heard);
      const text = join(words), hit = ['en', 'zh'].includes(language) ? findWake(text) : null;
      if (!this.over && hit && this.segment === mine) {
        // cut the audio at the wake phrase: what people said before it is nobody's business
        let i = 0, chars = 0;
        while (i < words.length - 1 && chars + words[i].word.length <= hit.start) chars += words[i++].word.length;
        const cut = startsAt + Math.floor(Math.max(0, words[i].start - 0.08) * RATE) * 2;
        const all = Buffer.concat(mine), from = Math.max(0, cut - (this.total - all.length));
        this.stop(); this.onWake(all.subarray(from));
        return;
      }
    } catch { /* the speech server is restarting */ } finally { this.busy = false; }
    if (ended && this.segment === mine && this.quiet > 0.5) { this.before = mine.slice(-6); this.segment = null; }
  }
}

/** Kokoro reads one language at a time, so the sentence decides the voice. */
export async function speak(text: string, patience = 30_000): Promise<string> {
  const zh = CJK.test(text);
  const r = await fetch(`${SPEECH}/v1/audio/speech`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(patience),
    body: JSON.stringify({ model: TTS_MODEL, input: text, voice: zh ? 'zm_yunxi' : 'am_santa', lang_code: zh ? 'z' : 'a', speed: zh ? 1 : 1.04, response_format: 'wav' }),
  });
  if (!r.ok) throw new Error(`Speech server said ${r.status}`);
  const b = Buffer.from(await r.arrayBuffer());
  if (b.length < 100) throw new Error('Speech server sent no audio');
  return b.toString('base64');
}

/** The first call loads the models, so make it before a guest does. */
export async function warmUp() {
  for (;;) { try { if ((await fetch(`${SPEECH}/v1/models`, { signal: AbortSignal.timeout(2000) })).ok) break; } catch { /* still starting */ } await new Promise((r) => setTimeout(r, 700)); }
  // the very first load may still be downloading the models, so be patient and keep trying
  const long = 20 * 60_000;
  for (const job of [() => speak('Ho ho ho!', long), () => speak('圣诞快乐！', long), () => transcribe(Buffer.alloc(RATE * 2), undefined, '', long)])
    for (;;) { try { await job(); break; } catch (e) { console.error('[speech] not ready yet:', (e as Error).message); await new Promise((r) => setTimeout(r, 3000)); } }
}
