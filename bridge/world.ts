import { existsSync, readdirSync, readFileSync, watch, writeFileSync } from 'node:fs';
import { OPENING, type EffectItem, type Mood, type SceneName, type World } from '../shared/types.ts';
import { check } from './check.ts';
import { EFFECTS, STATE } from './config.ts';

const FILE = `${STATE}world.json`;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Every place has weather that suits it. What a guest has just asked for wins. */
export function moodFor(scene: SceneName, m: Mood, keep: { time?: boolean; snow?: boolean; fog?: boolean } = {}): Mood {
  if (scene === 'beach') return { ...m, time: m.time === 'night' && !keep.time ? 'sunset' : m.time, snow: keep.snow ? m.snow : 0, fog: keep.fog ? m.fog : 0.15 };
  if (scene === 'village' || scene === 'shanghai' || scene === 'castle') return { ...m, time: keep.time ? m.time : 'night', snow: keep.snow ? m.snow : Math.max(m.snow, 0.35), fog: keep.fog ? m.fog : 0.35 };
  return m;
}

/** The one true copy of what is on stage. The page only ever mirrors it. */
export class WorldStore {
  now: World = structuredClone(OPENING);
  private past: { world: World; group: string }[] = [];
  private sources = new Map<string, string>();
  private originals = new Map<string, string>(); // name@version → the file as it was, so undo can bring an older look back
  private version = Date.now() % 1e9;
  private changed: () => void;

  constructor(changed: () => void) {
    this.changed = changed;
    try { if (existsSync(FILE)) this.now = { ...structuredClone(OPENING), ...JSON.parse(readFileSync(FILE, 'utf8')) }; } catch { /* start fresh */ }
    this.now.effects = this.now.effects.filter((e) => this.load(e.name));
    for (const e of this.now.effects) this.keep(e);
    // editing a file in effects/ by hand reloads that effect live
    const timers = new Map<string, NodeJS.Timeout>();
    watch(EFFECTS, (_e, f) => {
      if (!f?.endsWith('.js')) return;
      clearTimeout(timers.get(f));
      timers.set(f, setTimeout(() => {
        const name = f.slice(0, -3), before = this.sources.get(name), on = this.now.effects.find((e) => e.name === name);
        if (!on || !this.load(name) || this.sources.get(name) === before) return;
        // undo keeps the edit too, instead of writing the old file back over it
        const old = on.version, version = ++this.version; this.keep({ name, version });
        this.slip(() => true, (w) => { for (const e of w.effects) if (e.name === name && e.version === old) e.version = version; });
      }, 120));
    });
  }
  private load(name: string) {
    const f = `${EFFECTS}${name}.js`;
    if (!existsSync(f)) return false;
    const c = check(readFileSync(f, 'utf8'));
    if (!c.ok) { console.error(`[effects] ${name}: ${c.error}`); return false; }
    this.sources.set(name, c.code);
    return true;
  }
  private keep(e: EffectItem) { this.originals.set(`${e.name}@${e.version}`, readFileSync(`${EFFECTS}${e.name}.js`, 'utf8')); }
  private save() { writeFileSync(FILE, JSON.stringify(this.now)); this.changed(); }

  /** Changes made in the same group (one thing Santa was asked for) are undone together. */
  change(group: string, fn: (w: World) => void) {
    const before = structuredClone(this.now);
    fn(this.now);
    if (same(before, this.now)) return false;
    if (this.past.at(-1)?.group !== group) this.past.push({ world: before, group });
    if (this.past.length > 60) this.past.shift();
    this.save();
    return true;
  }
  /** A change no guest made. It goes into the past too, as far back as `held` is true, so undo neither sees it nor takes it back. */
  private slip(held: (w: World) => boolean, fn: (w: World) => void) {
    fn(this.now);
    for (let i = this.past.length - 1; i >= 0 && held(this.past[i].world); i--) fn(this.past[i].world);
    this.save();
  }
  /** Santa strolled somewhere else by himself. */
  wander(to: SceneName) {
    const from = this.now.scene; if (from === to) return;
    this.slip((w) => w.scene === from, (w) => {
      // back to the mood from before his stroll, unless a guest changed it on the way
      const m = w.strolled && same(w.mood, moodFor(w.scene, w.strolled.mood, w.kept)) ? w.strolled.mood : w.mood;
      w.scene = to; w.strolled = { mood: m }; w.mood = moodFor(to, m, w.kept);
    });
  }
  /** Mrs. Claus came or went by herself. */
  dropBy(here: boolean) { const was = this.now.missus, is = here ? 'dropped_in' as const : null; this.slip((w) => w.missus === was, (w) => { w.missus = is; }); }
  undo() { const p = this.past.pop(); if (!p) return false; this.now = p.world;
    for (const e of this.now.effects) { const was = this.originals.get(`${e.name}@${e.version}`); if (was !== undefined && was !== this.source(e.name)) writeFileSync(`${EFFECTS}${e.name}.js`, was); }
    this.now.effects = this.now.effects.filter((e) => this.load(e.name)); this.save(); return true;
  }
  reset(group: string) { return this.change(group, (w) => Object.assign(w, structuredClone(OPENING))); }

  putEffect(group: string, name: string, source?: string) {
    if (source !== undefined) {
      // an effect saved earlier under this name steps aside instead of being lost
      const old = this.now.effects.some((e) => e.name === name) ? null : this.source(name);
      if (old !== null && old !== source) { let n = 2; while (existsSync(`${EFFECTS}${name}_${n}.js`)) n++; writeFileSync(`${EFFECTS}${name}_${n}.js`, old); }
      writeFileSync(`${EFFECTS}${name}.js`, source);
    }
    if (!this.load(name)) return false;
    const item: EffectItem = { name, version: ++this.version };
    this.keep(item);
    return this.change(group, (w) => { w.effects = [...w.effects.filter((e) => e.name !== name), item].slice(-8); });
  }
  dropEffect(group: string, name: string) { return this.change(group, (w) => { w.effects = w.effects.filter((e) => e.name !== name); }); }
  /** A crashed effect goes for good: undo must not bring it back. */
  crash(name: string) { this.slip(() => true, (w) => { w.effects = w.effects.filter((e) => e.name !== name); }); }

  source(name: string) { const f = `${EFFECTS}${name}.js`; return /^[a-z0-9_]+$/.test(name) && existsSync(f) ? readFileSync(f, 'utf8') : null; }
  saved() { return readdirSync(EFFECTS).filter((f) => f.endsWith('.js')).map((f) => f.slice(0, -3)); }
  message() { return { t: 'world' as const, world: this.now, sources: Object.fromEntries(this.now.effects.map((e) => [e.name, this.sources.get(e.name) ?? ''])) }; }
  describe() {
    const w = this.now;
    return JSON.stringify({ scene: w.scene, how_you_got_here: w.strolled ? 'you wandered here by yourself' : 'the guests chose it, or it is where the party began', mood: w.mood, santa: w.outfit, mrs_claus: w.missus === 'invited' ? 'here, invited by the guests' : w.missus ? 'here, dropped in by herself' : 'not here', props: w.props.map((p) => `${p.kind} (${p.spot})`), effects_on_stage: w.effects.map((e) => e.name), saved_effects_you_can_replay: this.saved().filter((n) => !w.effects.some((e) => e.name === n)) });
  }
}
