import '@fontsource/mountains-of-christmas/700.css';
import '@fontsource-variable/nunito';
import './style.css';
import * as THREE from 'three';
import { ANIMS, GAGS, HOMES, INDOORS, OPENING, SCENES, type SceneName, type ToPage, type World, type Party } from '../shared/types.ts';
import { createStage, FPS } from './stage.ts';
import { createSanta, type Attitude } from './santa.ts';
import { createSnow } from './snow.ts';
import { createProps } from './props.ts';
import { createCelebration } from './celebrate.ts';
import { contact } from './finish.ts';
import { createFriends } from './friends.ts';
import { createEffects } from './effects.ts';
import { createUI, type Phase } from './ui.ts';
import { createInput, type Controls } from './input.ts';
import { createFollow } from './follow.ts';
import { createRoam } from './roam.ts';
import { createGags } from './gags.ts';
import { createMissus } from './missus.ts';
import { createMusic, type Quiet } from './music.ts';
import { createMic } from './mic.ts';
import { connect } from './net.ts';
import * as sound from './sound.ts';
import { disposeTree } from './fluff.ts';
import { afterWake } from '../shared/wake.ts';
import { puffs, type Backdrop } from './backdrops/kit.ts';
import * as village from './backdrops/village.ts';
import * as workshop from './backdrops/workshop.ts';
import * as factory from './backdrops/factory.ts';
import * as castle from './backdrops/castle.ts';
import * as beach from './backdrops/beach.ts';
import * as space from './backdrops/space.ts';
import * as shanghai from './backdrops/shanghai.ts';

// ---- what is on stage. The bridge owns the real copy; this one lets the page run alone. ----
let world: World = structuredClone(OPENING), sources: Record<string, string> = {};
let scenes: Record<SceneName, { create(): Backdrop }> = { village, workshop, factory, castle, beach, space, shanghai };

const stage = createStage(document.getElementById('stage') as HTMLCanvasElement);
let santa = createSanta(), snow = createSnow(), props = createProps();
stage.scene.add(santa.group, snow.object, props.root);
let effects = createEffects(stage, () => santa, sound.level, (name, error) => net.send({ t: 'effectCrashed', name, error }));
const bang = () => sound.fx.boom();
let party = createCelebration(bang);
const feet = [-1, 1].map((s) => { const c = contact(0.95, 1.15, 0.55); c.position.set(s * 0.34, 0.013, 0.1); return c; });
const shade = Object.assign(contact(3.2, 2.4, 0.3), { name: 'santa-shadow' });
stage.scene.add(party.root, ...feet, shade);
const hands = {
  camera: stage.camera as THREE.Camera,
  obstacles: () => [...props.root.children.map((c) => c.position).filter((p) => p.y < 1), ...(missus.here ? [missus.her.group.position] : [])],
  santaAt: () => santa.group.position,
  santa(what: 'laugh' | 'look' | 'stay') { if (what === 'stay') santa.stay(); if (what === 'laugh' && ph !== 'listening') santa.play('laugh'); },
  sound(what: 'pop' | 'whoosh' | 'sparkle' | 'sleigh', loud = 1) { sound.fx[what](loud); },
};
const household = { santa: () => santa, props: () => props.root.children.map((c) => c.position).filter((p) => p.y < 1), wide: () => Math.min(1.1, stage.camera.aspect / 1.78), wish: (here: boolean) => net.send({ t: 'missus', here }) };
let missus = createMissus(household);
stage.scene.add(missus.root);
let friends = createFriends(hands);
stage.scene.add(friends.root);
const roamer = { santa: () => santa, friends: () => friends, props: hands.obstacles, wide: () => Math.min(1.1, stage.camera.aspect / 1.78), hoho: () => net.send({ t: 'hoho' }), travel };
/** He strolls anywhere, his own places most. He leaves the beach, space or Shanghai only if he wandered there himself, and any place a guest just chose is kept for ten minutes. */
function travel() {
  const mine = (s: SceneName) => (HOMES as readonly string[]).includes(s);
  if (!shown || !(world.strolled || mine(shown)) || performance.now() < stayUntil) return;
  const rest = SCENES.filter((s) => s !== shown).flatMap((s) => mine(s) ? [s, s] : [s]);
  strolling = true; setTimeout(() => { strolling = false; }, 6000);
  net.send({ t: 'wander', to: rest[Math.floor(Math.random() * rest.length)] });
}
let roam = createRoam(roamer);
const theatre = { santa: () => santa, audio: sound.audio, out: sound.effectsOut, ready: sound.unlocked, giggle: () => friends.giggle() };
let gags = createGags(theatre);
stage.scene.add(gags.root);
let strolling = false, stayUntil = 0;
let backdrop: Backdrop | null = null, shown: SceneName | null = null;

function setBackdrop(name: SceneName, force = false) {
  if (shown === name && !force) return;
  if (backdrop) disposeTree(backdrop.group);
  backdrop = scenes[name].create();
  stage.scene.add(backdrop.group);
  stage.setLook(backdrop.look);
  friends.arrive(name);
  shown = name;
}
/** A snow flurry fills the screen, the world changes behind it, and it blows away again. */
let flurry = 0, flurryGoal = 0, onFull: (() => void) | null = null;
const whiteout = () => new Promise<void>((done) => { if (!strolling) sound.fx.whoosh(); flurryGoal = 1; onFull = done; setTimeout(() => { if (onFull === done) { onFull = null; done(); } }, 1500); });
let queue: Promise<void> = Promise.resolve();
function apply(next: World, src: Record<string, string>) { return queue = queue.then(() => change(next, src)).catch((e) => console.error(e)).finally(() => { flurryGoal = 0; }); }
async function change(next: World, src: Record<string, string>) {
  if (shown && shown !== next.scene && booted) { if (!strolling) stayUntil = performance.now() + 600_000; await whiteout(); }
  world = next; sources = src;
  const moved = shown !== world.scene; setBackdrop(world.scene); if (moved) missus.settle();
  missus.sync(world.missus, !booted);
  stage.setMood(world.mood); flurryGoal = 0;
  snow.amount = stage.snowAllowed ? world.mood.snow : 0;
  gags.dressed(world.outfit, booted); santa.dress(world.outfit);
  const at = props.sync(world.props);
  if (at && booted) { sound.fx.pop(); glance(at); }
  const fresh = await effects.sync(world, sources);
  if (fresh.length && booted) { sound.fx.sparkle(); santa.look(0, 0.4); }
}
const glance = (p: THREE.Vector3) => santa.look(THREE.MathUtils.clamp(p.x / 3, -1, 1), THREE.MathUtils.clamp((p.y - 2) / 3, -0.6, 0.8), 1.8);

// ---- conversation state ----
let speechUp = false, online = false, listening = false, thinking = false, started = false, awake = false, booted = false, micOk = false;
let pressedAt = 0, handsFree = false, quietFor = 0, spokeUp = false, flicker = 0, intro = 1, floor = 0.02;
let wakeOn = localStorage.getItem('wake') !== 'off', waiting: 'wake' | 'stop' | null = null, woken = false, held = false, lastText = '', textAt = 0;
const phase = (): Phase => listening ? 'listening' : sound.speaking() ? 'talking' : !online ? 'offline' : thinking ? 'thinking' : 'ready';
const FACE: Record<Phase, Attitude> = { offline: 'idle', ready: 'idle', listening: 'listen', thinking: 'think', talking: 'talk' };
const HUSH: Record<Phase, Quiet> = { offline: 'full', ready: 'full', listening: 'listening', thinking: 'talking', talking: 'talking' };
let ph: Phase | null = null;
/** While Santa is free, room audio goes to the wake word. While he is busy it only counts if someone says "Santa, stop", or he would wake himself. */
function standby() {
  const p = phase(), want = !(wakeOn && micOk && online && speechUp) ? null : p === 'ready' ? 'wake' : p === 'talking' || p === 'thinking' ? 'stop' : null;
  if (want === waiting) return;
  waiting = want; mic.standby(!!want); if (!listening) net.send({ t: 'standby', on: want }); ui.wake(want === 'wake', want === 'stop');
}
function refresh() { const p = phase(); standby(); if (p === ph) return; ph = p; ui.phase(p); santa.attitude = FACE[p]; sound.duck(p !== 'ready' && p !== 'offline'); music.duck(HUSH[p]); friends.mood(p === 'offline' ? 'ready' : p); }

/**
 * Straight into the party, with no title screen. Chrome may refuse to play sound on a page nobody has
 * touched yet; then the first click or key anywhere turns it on, and the rest already runs.
 */
async function begin() {
  started = true;
  const first = () => { if (!awake) void start(); };
  addEventListener('pointerdown', first, true); addEventListener('keydown', first, true);
  // a page that reloads itself keeps its sound, a page the browser reloads does not
  addEventListener('keydown', (e) => { if (((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'r') || e.key === 'F5') { e.preventDefault(); location.reload(); } });
  void sound.unlock().catch(() => {});
  for (let i = 0; i < 10 && !sound.unlocked(); i++) await new Promise((r) => setTimeout(r, 80));
  if (awake) return;
  if (sound.unlocked()) await start(); else ui.openGate(true);
}
async function start() {
  if (awake) return;
  awake = true; ui.openGate(false);
  await sound.unlock();
  music.toggle(true); sound.fx.sleigh(); santa.play('wave');
  try { await mic.open(); micOk = true; refresh(); } catch { ui.toast('The mic is blocked. Allow it in the address bar, or type instead.', 8000); }
}
/** Hold to talk, or tap once and Santa stops listening when you do. */
async function press() {
  held = true;
  if (!awake) { await start(); return; }
  if (listening) { if (handsFree) finish(); return; }
  if (!micOk) { try { await mic.open(); micOk = true; } catch { ui.toast('The mic is blocked. Allow it in the address bar, or type instead.', 6000); return; } }
  if (!online) { ui.toast('Santa is still waking up'); return; }
  if (!speechUp) { ui.toast('Santa is still finding his voice. You can type to him already', 5000); return; }
  cutIn();
  // letting go while the browser asked about the mic counts as a tap
  listening = true; handsFree = !held; woken = false; quietFor = 0; spokeUp = false; lastText = ''; textAt = pressedAt = performance.now();
  roam.call(); net.send({ t: 'mic', on: true }); mic.start(); sound.fx.listen(); ui.heard('', '', false); refresh();
}
/** The bridge heard "Hey Santa" and is already transcribing, so the page just joins in. */
function wake() {
  if (listening) return;
  listening = true; handsFree = true; woken = true; quietFor = 0; spokeUp = false; lastText = ''; textAt = pressedAt = performance.now();
  roam.call(); waiting = null; ui.saidDone(0); mic.start(false); sound.fx.listen(); ui.heard('', '', false); ui.wake(false); refresh();
}
/** What was said besides calling Santa. The bridge already heard the wake word, so a clipped "Hey" is fine here. */
const question = (text: string) => (afterWake(text) ?? text
  .replace(/^[\s\p{P}]*(?:(?:hey|hay|hi|hello|ok|okay|yo|dear)[\s\p{P}]*(?:\p{Script=Latin}+)?|santa|sandra|sana)/iu, '') // "Hey Pep": a greeting and one word is still only the call
  .replace(/^[\s\p{P}]*(?:嘿|嗨|喂|诶|欸|哎|哈[喽啰罗]?|你好?|您好?)?[\s\p{P}]*(?:[圣聖][诞誕]?(?:老人?|老?公公?|老?爷爷?)?|皮皮?|朱朱?|小鹿?|驯鹿?|小精灵?)?/u, '')).replace(/[\s\p{P}]/gu, '');
function giveUp() { mic.stop(); listening = false; net.send({ t: 'mic', on: false, cancel: true }); ui.heard('', '', true); refresh(); }
function release() {
  held = false;
  if (!listening || handsFree) return;
  if (performance.now() - pressedAt < 280) { handsFree = true; return; }
  finish();
}
function finish() { mic.stop(); listening = false; thinking = true; net.send({ t: 'mic', on: false }); sound.fx.sent(); refresh(); }
function cutIn() { ui.saidDone(0); if (sound.speaking() || thinking) { sound.hush(); thinking = false; net.send({ t: 'interrupt' }); } }
function typed(text: string) { if (!online) { ui.toast('Santa is still waking up'); return; } if (listening) { mic.stop(); listening = false; net.send({ t: 'mic', on: false, cancel: true }); ui.heard('', '', true); }
  cutIn(); roam.call(); thinking = true; net.send({ t: 'text', text }); refresh(); }

const jukebox = { fallback: (play: boolean) => { sound.toggleMusic(play); }, volume: (k: number) => sound.carolVolume(k) };
const followEvents = {
  toast: (text: string, ms?: number) => ui.toast(text, ms), problem: (text: string) => net.send({ t: 'camera', problem: text }), changed: (on: boolean) => { if (!on) santa.copy = null; },
  beep: (high: boolean) => high ? sound.fx.sparkle() : sound.fx.pop(), proud: () => { santa.play('tada'); friends.cheer(); },
};
let follow = createFollow(document.body, followEvents);
const celebrate = (kind: Party) => party.start(kind, INDOORS.includes(shown ?? ''));
let music = createMusic(document.body, jukebox);
const uiEvents = { text: typed, micDown: () => void press(), micUp: release };
let ui = createUI(document.getElementById('ui')!, uiEvents);
const mic = createMic((d) => net.pcm(d), () => {
  micOk = false;
  if (listening) { listening = false; net.send({ t: 'mic', on: false, cancel: true }); }
  ui.toast('The mic went away. Press the button to look for it again.', 6000); refresh();
});
const controls: Controls = {
  press: () => void press(), release,
  key(k) {
    const i = Number(k) - 1;
    if (i >= 0 && i < ANIMS.length) santa.play(ANIMS[i]);
    else if (k === '9') celebrate('fireworks');
    else if (k === '0') celebrate('confetti');
    else if (k === 'g') santa.play(GAGS[Math.floor(Math.random() * GAGS.length)]);
    else if (k === 'm') ui.toast(music.toggle() ? 'Music on' : 'Music off', 1500);
    else if (k === '-' || k === '=' || k === '+') ui.toast(`Music ${music.louder(k === '-' ? -10 : 10)}%`, 1200);
    else if (k === 'w') { wakeOn = !wakeOn; localStorage.setItem('wake', wakeOn ? 'on' : 'off'); standby(); ui.toast(wakeOn ? 'Say “Hey Santa” any time' : 'Wake word off. Use the button', 2600); }
    else if (k === 'v') music.peek();
    else if (k === 'c') roam.call(), void follow.do(follow.mode === 'off' ? 'follow' : 'stop');
    else if (k === 'r') roam.call(), void follow.do('learn');
    else if (k === 'z') net.send({ t: 'undo' });
    else if (k === 'l') ui.toggleLog();
    else if (k === '/' || k === 'enter') ui.focus();
    else if (k === 'f') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    else if (k === 'b' && !online) { const n = SCENES[(SCENES.indexOf(world.scene) + 1) % SCENES.length]; void apply({ ...world, scene: n }, sources); }
  },
  pad(n) { if (n === 'undo') net.send({ t: 'undo' }); else if (n === 'music') music.toggle(); else santa.play(n); },
  padSeen(n) { ui.toast(`${n} is a mic now. Hold any face button to talk`, 5000); },
};
let input = createInput(controls);

// ---- bridge ----
let saved: { chat?: ToPage; jobs?: ToPage } = {};
function receive(m: ToPage) {
  switch (m.t) {
    case 'world': void apply(m.world, m.sources).then(() => { booted = true; }); break;
    case 'wake': wake(); break;
    case 'stop': if (listening) break; sound.hush(); thinking = false; waiting = null; ui.saidDone(0); ui.heard('', '', true); friends.halt(); santa.halt(); missus.halt(); gags.hush(); roam.hush(); void follow.do('stop'); ui.toast('OK, quiet now', 1500); refresh(); break;
    case 'transcript':
      { const all = m.committed + m.tentative; if (all !== lastText) { lastText = all; textAt = performance.now(); } if (woken && listening) spokeUp = !!question(all); }
      ui.heard(m.committed, m.tentative, m.final); if (m.final && !m.committed) { thinking = false; ui.toast('Santa didn’t catch that', 2200); refresh(); } break;
    case 'say': if (!listening) { sound.say(m.turn, m.text, m.audio, m.who, m.loud); } break;
    case 'turn': thinking = m.state === 'start'; refresh(); break;
    case 'chat': saved.chat = m; ui.chat(m.lines); break;
    case 'jobs': saved.jobs = m; ui.jobs(m.jobs); friends.work(m.jobs.some((j) => j.state === 'working')); break;
    case 'anim': santa.play(m.name, true); break;
    case 'walk': roam.send(m.where); break;
    case 'copy': if (m.what !== 'stop') roam.call(); void follow.do(m.what); break;
    case 'celebrate': celebrate(m.kind); friends.cheer(); break;
    case 'missus': void queue.then(() => missus.do(m.move)); break;
    case 'friend': void queue.then(() => friends.do(m.who, m.act)); break; // after any scene change
    case 'music': if (m.what === 'on' || m.what === 'off') music.toggle(m.what === 'on'); else { if (m.what === 'louder' && !music.on) music.toggle(true); music.louder(m.what === 'louder' ? 18 : -18); } break;
    case 'body':
      if (m.what === 'cast') { sound.fx.sparkle(); burst(); }
      if (m.what === 'hammer') { sound.fx.hammer(); flicker = 1; }
      if (m.what === 'look') santa.look(Math.random() - 0.5, 0.3, 1);
      break;
    case 'tryEffect':
      effects.rehearse(m.name, m.source).then(() => net.send({ t: 'effectResult', id: m.id, ok: true }), (e) => net.send({ t: 'effectResult', id: m.id, ok: false, error: String(e?.message ?? e) }));
      break;
    case 'status': online = m.host; speechUp = m.speech; ui.voice(speechUp); refresh(); break;
    case 'benched': online = false; ui.toast('Santa moved to another window', 60_000); refresh(); break;
  }
}
const net = connect(receive, (up) => { if (!up) { online = false; waiting = null; mic.standby(false); ui.wake(false); if (listening) { mic.stop(); listening = false; } thinking = false; refresh(); } });
const wireVoice = () => sound.onVoice((text, who) => { ui.said(text, who); refresh(); santa.attitude = who === 'santa' ? FACE[phase()] : 'idle'; }, () => { ui.saidDone(); net.send({ t: 'quiet' }); refresh(); });
wireVoice();

// ---- magic dust when Santa uses a tool ----
const dust = (() => {
  const n = 160, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3).fill(-99), v = Array.from({ length: n }, () => new THREE.Vector3());
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.PointsMaterial({ color: new THREE.Color('#ffd77a').multiplyScalar(3), size: 0.045, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const o = new THREE.Points(g, m); o.frustumCulled = false; stage.scene.add(o);
  let life = 0;
  return {
    fire(at: THREE.Vector3) { life = 1; for (let i = 0; i < n; i++) { p.set([at.x, at.y, at.z], i * 3); v[i].randomDirection().multiplyScalar(0.7 + Math.random() * 2.6); v[i].y += 1.4; } },
    update(dt: number) { if (life <= 0) { o.visible = false; return; } o.visible = true; life -= dt * 0.75; m.opacity = Math.max(0, life); for (let i = 0; i < n; i++) { v[i].y -= dt * 2.4; v[i].multiplyScalar(1 - dt * 0.9); p[i * 3] += v[i].x * dt; p[i * 3 + 1] += v[i].y * dt; p[i * 3 + 2] += v[i].z * dt; } g.attributes.position.needsUpdate = true; },
  };
})();
const burst = () => dust.fire(santa.anchors.hand.getWorldPosition(new THREE.Vector3()));

// ---- breath in the cold air ----
const breath = puffs(7, '#e8f0ff', 0.12), puffAge = breath.map((_, i) => i / 7);
stage.scene.add(...breath);
const mouthAt = new THREE.Vector3();
function breathe(dt: number) {
  const cold = shown === 'village' || shown === 'shanghai', rate = ph === 'talking' ? 0.75 : 0.32;
  breath.forEach((b, i) => {
    puffAge[i] += dt * rate;
    if (puffAge[i] >= 1) { puffAge[i] -= 1; santa.anchors.head.localToWorld(mouthAt.set(0, -0.27, 0.62)); b.position.copy(mouthAt); b.userData.on = cold && (ph === 'talking' ? sound.speaker() === 'santa' && sound.level() > 0.12 : i % 3 === 0); }
    const k = puffAge[i]; b.visible = !!b.userData.on;
    b.position.y -= dt * 0.03; b.position.z += dt * 0.34; b.position.x += dt * 0.2;
    b.scale.setScalar(Math.sin(Math.min(1, k * 1.05) * Math.PI) * (0.12 + k * 0.42) + 0.001);
  });
}

// ---- frame loop ----
void apply(world, sources);
let last = performance.now(), T = 0, zoom = 0;
const aim = new THREE.Vector3(0, 1.83, 0), look = new THREE.Vector3();
/** How often this screen really refreshes: at 50 or 75 Hz the nearest it gets to 30 fps is 25. */
let tick = 0, beat = Infinity;
const ticks: number[] = [];
function pace(ms: number) {
  if (tick) ticks.push(ms - tick);
  tick = ms;
  if (ticks.length < 90) return;
  beat = Math.min(beat, Math.max(4, ticks.sort((a, b) => a - b)[22])); ticks.length = 0;
  stage.pace(Math.ceil((1000 / FPS - 4) / beat) * beat / 1000);
}
function frame(ms: number) {
  requestAnimationFrame(frame); pace(ms);
  if (ms - last < 1000 / FPS - 4) return;
  const dt = Math.min(0.1, (ms - last) / 1000); last = ms; T += dt;
  const who = sound.speaker(), loud = sound.speaking() ? sound.level() : 0;
  santa.mouth = who === 'santa' ? loud : 0;
  missus.say(who === 'mrs_claus' ? loud : 0);
  if (who !== 'santa' && who !== 'mrs_claus' && loud) friends.say(who, loud);
  if (listening) {
    const v = mic.level; ui.level(v);
    floor += (Math.min(v, 0.12) - floor) * dt * (v < floor ? 4 : 0.25);
    if (v > floor * 2.2 + 0.03) { if (!woken) spokeUp = true; quietFor = 0; } else quietFor += dt;
    if (handsFree) {
      // a noisy room never goes quiet, so words that stop changing also end the turn
      const settled = (performance.now() - textAt) / 1000, open = (performance.now() - pressedAt) / 1000;
      if (spokeUp && lastText && (quietFor > 1.15 || settled > 2.4)) finish();
      else if (!spokeUp && (woken ? open > 7 : quietFor > 7)) woken && !question(lastText) ? giveUp() : finish();
      else if (spokeUp && !lastText && quietFor > 3) finish(); // a noise, not words
      else if (open > 40) finish();
    }
  } else ui.level(0);
  flicker = Math.max(0, flicker - dt * 1.6);
  santa.avoid = hands.obstacles(); roam.update(dt, started && ph === 'ready' && follow.mode === 'off');
  santa.copy = follow.update();
  santa.update(dt, T); gags.update(dt, T); missus.update(dt, T, started && ph === 'ready' && follow.mode === 'off');
  { const o = santa.offset, fade = santa.flat ? 0 : 1 / (1 + o.up * 2.2); feet.forEach((c, i) => { const s = i ? 0.34 : -0.34; c.position.x = o.x + s * Math.cos(o.yaw) + 0.1 * Math.sin(o.yaw); c.position.z = o.z - s * Math.sin(o.yaw) + 0.1 * Math.cos(o.yaw); c.material.opacity = 0.55 * fade; }); shade.position.x = o.x; shade.position.z = o.z; }
  snow.update(dt, T); props.update(dt, T); effects.update(dt, T); dust.update(dt); party.update(dt); friends.update(dt, T); breathe(dt);
  backdrop?.update(dt, T, flicker);
  const close = ph === 'listening' ? 1 : ph === 'talking' ? 0.6 : 0;
  zoom += (close - zoom) * Math.min(1, dt * 1.6); 
  flurry += Math.sign(flurryGoal - flurry) * Math.min(Math.abs(flurryGoal - flurry), dt * (flurryGoal ? 2.3 : 1.15));
  if (flurry >= 1 && onFull) { const f = onFull; onFull = null; f(); }
  stage.finish.uniforms.flurry.value = flurry * flurry * (3 - 2 * flurry);
  // before the first click the camera waits high over the scene; then it swoops down to Santa
  if (started) intro = Math.max(0, intro - dt / 4.2);
  const far = intro * intro * intro * (intro * (intro * 6 - 15) + 10);
  const wide = Math.max(1, 1.62 / stage.camera.aspect);
  stage.camera.position.set(Math.sin(T * 0.11) * 0.5, 2.28 + Math.sin(T * 0.17) * 0.09, (9.5 - zoom * 0.8) * wide);
  if (far > 0) { stage.camera.position.x += far * (-3.4 + Math.sin(T * 0.07) * 0.8); stage.camera.position.y += far * 2.1; stage.camera.position.z += far * 5.2; }
  // the camera drifts a little toward him when he wanders, but never chases him off stage
  const him = THREE.MathUtils.clamp(santa.group.position.x, -3, 3) * 0.16; aim.x += (him - aim.x) * Math.min(1, dt * 1.2);
  stage.camera.lookAt(look.copy(aim).setY(aim.y + far * 0.75));
  (stage.bokeh.uniforms as Record<string, { value: number }>).focus.value = stage.camera.position.z - 0.5;
  stage.render(dt, T);
}
requestAnimationFrame(frame);

// clicking somebody gets an answer
const ray = new THREE.Raycaster();
stage.renderer.domElement.addEventListener('pointerdown', (e) => {
  ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), stage.camera);
  if (friends.poke(ray)) sound.fx.pop();
  else if (ph === 'ready' && ray.intersectObject(santa.group, true).length) santa.play((['laugh', 'wave', 'spin', 'shrug'] as const)[Math.floor(Math.random() * 4)]);
});

void begin();

// ---- hot reload: swap one component and leave the rest of the party running ----
// Vite finds these by their exact text, so import.meta.hot.accept can't be shortened.
if (import.meta.hot) {
  import.meta.hot.accept('./santa.ts', (m) => { if (!m) return; const a = santa.attitude, at = santa.group.position.clone(); santa.dispose(); santa = m.createSanta(); santa.group.position.copy(at); santa.dress(world.outfit); santa.attitude = a; stage.scene.add(santa.group); });
  import.meta.hot.accept('./snow.ts', (m) => { if (!m) return; const n = snow.amount; snow.dispose(); snow = m.createSnow(); snow.amount = n; stage.scene.add(snow.object); });
  import.meta.hot.accept('./props.ts', (m) => { if (!m) return; props.dispose(); props = m.createProps(); stage.scene.add(props.root); props.sync(world.props); });
  import.meta.hot.accept('./celebrate.ts', (m) => { if (!m) return; party.dispose(); party = m.createCelebration(bang); stage.scene.add(party.root); });
  import.meta.hot.accept('./friends.ts', (m) => { if (!m) return; friends.dispose(); friends = m.createFriends(hands); stage.scene.add(friends.root); if (shown) friends.arrive(shown); if (ph && ph !== 'offline') friends.mood(ph); });
  import.meta.hot.accept('./follow.ts', (m) => { if (!m) return; const was = follow.mode; follow.dispose(); follow = m.createFollow(document.body, followEvents); if (was === 'follow') void follow.do('follow'); });
  import.meta.hot.accept('./missus.ts', (m) => { if (!m) return; missus.dispose(); missus = m.createMissus(household); stage.scene.add(missus.root); missus.sync(world.missus, true); });
  import.meta.hot.accept('./gags.ts', (m) => { if (!m) return; gags.dispose(); gags = m.createGags(theatre); gags.dressed(world.outfit, false); stage.scene.add(gags.root); });
  import.meta.hot.accept('./roam.ts', (m) => { if (m) roam = m.createRoam(roamer); });
  import.meta.hot.accept('./music.ts', (m) => { if (!m) return; const play = music.on; music.dispose(); music = m.createMusic(document.body, jukebox); music.toggle(play); if (ph) music.duck(HUSH[ph]); });
  import.meta.hot.accept('./effects.ts', (m) => { if (!m) return; effects.dispose(); effects = m.createEffects(stage, () => santa, sound.level, (name: string, error: string) => net.send({ t: 'effectCrashed', name, error })); void effects.sync(world, sources); });
  import.meta.hot.accept('./ui.ts', (m) => { if (!m) return; ui.dispose(); ui = m.createUI(document.getElementById('ui')!, uiEvents); ui.openGate(started && !awake); ui.wake(waiting === 'wake', waiting === 'stop'); ui.voice(speechUp); ph = null; refresh(); if (saved.chat) receive(saved.chat); if (saved.jobs) receive(saved.jobs); });
  import.meta.hot.accept('./input.ts', (m) => { if (!m) return; input.dispose(); input = m.createInput(controls); });
  const swap = (name: SceneName) => (m: unknown) => { if (!m) return; scenes = { ...scenes, [name]: m as { create(): Backdrop } }; if (shown === name) setBackdrop(name, true); };
  import.meta.hot.accept('./backdrops/village.ts', swap('village'));
  import.meta.hot.accept('./backdrops/workshop.ts', swap('workshop'));
  import.meta.hot.accept('./backdrops/factory.ts', swap('factory'));
  import.meta.hot.accept('./backdrops/castle.ts', swap('castle'));
  import.meta.hot.accept('./backdrops/beach.ts', swap('beach'));
  import.meta.hot.accept('./backdrops/space.ts', swap('space'));
  import.meta.hot.accept('./backdrops/shanghai.ts', swap('shanghai'));
}

// a handle for checks in the console and in scripts/check.ts
Object.assign(window, { __santa: { get s() { return santa; }, stage, get music() { return music.state; }, get friends() { return friends; }, get follow() { return follow; }, get roam() { return roam; }, get gags() { return gags; }, get missus() { return missus; }, party: celebrate, get spoke() { return spokeUp; }, question, skip: () => { started = true; intro = 0; }, apply: (w: Partial<World>) => apply({ ...world, ...w }, sources), get world() { return world; }, get state() { return { phase: ph, online, listening, thinking, level: stage.level, fps: Math.round(1 / stage.frameTime), effects: effects.names(), draws: stage.renderer.info.render.calls }; } } });
