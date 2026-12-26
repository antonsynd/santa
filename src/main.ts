import '@fontsource/mountains-of-christmas/700.css';
import '@fontsource-variable/nunito';
import './style.css';
import * as THREE from 'three';
import { ANIMS, OPENING, SCENES, type SceneName, type ToPage, type World } from '../shared/types.ts';
import { createStage } from './stage.ts';
import { createSanta, type Attitude } from './santa.ts';
import { createSnow } from './snow.ts';
import { createProps } from './props.ts';
import { createEffects } from './effects.ts';
import { createUI, type Phase } from './ui.ts';
import { createInput, type Controls } from './input.ts';
import { createMic } from './mic.ts';
import { connect } from './net.ts';
import * as sound from './sound.ts';
import { disposeTree } from './fluff.ts';
import { afterWake } from '../shared/wake.ts';
import type { Backdrop } from './backdrops/kit.ts';
import * as village from './backdrops/village.ts';
import * as workshop from './backdrops/workshop.ts';
import * as beach from './backdrops/beach.ts';
import * as space from './backdrops/space.ts';
import * as shanghai from './backdrops/shanghai.ts';

// ---- what is on stage. The bridge owns the real copy; this one lets the page run alone. ----
let world: World = structuredClone(OPENING), sources: Record<string, string> = {};
let scenes: Record<SceneName, { create(): Backdrop }> = { village, workshop, beach, space, shanghai };

const stage = createStage(document.getElementById('stage') as HTMLCanvasElement);
let santa = createSanta(), snow = createSnow(), props = createProps();
stage.scene.add(santa.group, snow.object, props.root);
let effects = createEffects(stage, () => santa, sound.level, (name, error) => net.send({ t: 'effectCrashed', name, error }));
let backdrop: Backdrop | null = null, shown: SceneName | null = null;

function setBackdrop(name: SceneName, force = false) {
  if (shown === name && !force) return;
  if (backdrop) disposeTree(backdrop.group);
  backdrop = scenes[name].create();
  stage.scene.add(backdrop.group);
  stage.setLook(backdrop.look);
  if (shown && shown !== name) { sound.fx.whoosh(); wipe = 1; }
  shown = name;
}
async function apply(next: World, src: Record<string, string>) {
  world = next; sources = src;
  setBackdrop(world.scene);
  stage.setMood(world.mood);
  snow.amount = stage.snowAllowed ? world.mood.snow : 0;
  santa.dress(world.outfit);
  const at = props.sync(world.props);
  if (at && booted) { sound.fx.pop(); glance(at); }
  const fresh = await effects.sync(world, sources);
  if (fresh.length && booted) { sound.fx.sparkle(); santa.look(0, 0.4); }
}
const glance = (p: THREE.Vector3) => santa.look(THREE.MathUtils.clamp(p.x / 3, -1, 1), THREE.MathUtils.clamp((p.y - 2) / 3, -0.6, 0.8), 1.8);

// ---- conversation state ----
let speechUp = false, online = false, listening = false, thinking = false, started = false, booted = false, micOk = false;
let pressedAt = 0, handsFree = false, quietFor = 0, spokeUp = false, flicker = 0, wipe = 0, floor = 0.02;
let wakeOn = localStorage.getItem('wake') !== 'off', waiting = false, woken = false, held = false, lastText = '', textAt = 0;
const phase = (): Phase => listening ? 'listening' : sound.speaking() ? 'talking' : !online ? 'offline' : thinking ? 'thinking' : 'ready';
const FACE: Record<Phase, Attitude> = { offline: 'idle', ready: 'idle', listening: 'listen', thinking: 'think', talking: 'talk' };
let ph: Phase | null = null;
/** Room audio only goes to the wake word while Santa is free: never while he talks, or he would wake himself. */
function standby() {
  const want = wakeOn && micOk && online && speechUp && phase() === 'ready';
  if (want === waiting) return;
  waiting = want; mic.standby(want); if (!listening) net.send({ t: 'standby', on: want }); ui.wake(want);
}
function refresh() { const p = phase(); standby(); if (p === ph) return; ph = p; ui.phase(p); santa.attitude = FACE[p]; sound.duck(p !== 'ready' && p !== 'offline'); }

async function start() {
  await sound.unlock();
  started = true;
  sound.toggleMusic(true); sound.fx.sleigh(); santa.play('wave');
  try { await mic.open(); micOk = true; refresh(); } catch { ui.toast('The mic is blocked. Allow it in the address bar, or type instead.', 8000); }
}
/** Hold to talk, or tap once and Santa stops listening when you do. */
async function press() {
  held = true;
  if (!started) { ui.openGate(false); await start(); return; }
  if (listening) { if (handsFree) finish(); return; }
  if (!micOk) { try { await mic.open(); micOk = true; } catch { ui.toast('The mic is blocked. Allow it in the address bar, or type instead.', 6000); return; } }
  if (!online) { ui.toast('Santa is still waking up'); return; }
  cutIn();
  // letting go while the browser asked about the mic counts as a tap
  listening = true; handsFree = !held; woken = false; quietFor = 0; spokeUp = false; lastText = ''; textAt = pressedAt = performance.now();
  net.send({ t: 'mic', on: true }); mic.start(); sound.fx.listen(); ui.heard('', '', false); refresh();
}
/** The bridge heard "Hey Santa" and is already transcribing, so the page just joins in. */
function wake() {
  if (listening) return;
  listening = true; handsFree = true; woken = true; quietFor = 0; spokeUp = false; lastText = ''; textAt = pressedAt = performance.now();
  waiting = false; mic.start(false); sound.fx.listen(); ui.heard('', '', false); ui.wake(false); refresh();
}
function giveUp() { mic.stop(); listening = false; net.send({ t: 'mic', on: false, cancel: true }); ui.heard('', '', true); refresh(); }
function release() {
  held = false;
  if (!listening || handsFree) return;
  if (performance.now() - pressedAt < 280) { handsFree = true; return; }
  finish();
}
function finish() { mic.stop(); listening = false; thinking = true; net.send({ t: 'mic', on: false }); sound.fx.sent(); refresh(); }
function cutIn() { if (sound.speaking() || thinking) { sound.hush(); thinking = false; net.send({ t: 'interrupt' }); } }
function typed(text: string) { if (!online) { ui.toast('Santa is still waking up'); return; } cutIn(); thinking = true; net.send({ t: 'text', text }); refresh(); }

const uiEvents = { text: typed, start: () => void start(), micDown: () => void press(), micUp: release };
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
    else if (k === 'm') ui.toast(sound.toggleMusic() ? 'Music on' : 'Music off', 1500);
    else if (k === 'w') { wakeOn = !wakeOn; localStorage.setItem('wake', wakeOn ? 'on' : 'off'); standby(); ui.toast(wakeOn ? 'Say “Hey Santa” any time' : 'Wake word off. Use the button', 2600); }
    else if (k === 'z') net.send({ t: 'undo' });
    else if (k === 'l') ui.toggleLog();
    else if (k === '/' || k === 'enter') ui.focus();
    else if (k === 'f') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    else if (k === 'b' && !online) { const n = SCENES[(SCENES.indexOf(world.scene) + 1) % SCENES.length]; void apply({ ...world, scene: n }, sources); }
  },
  pad(n) { if (n === 'undo') net.send({ t: 'undo' }); else if (n === 'music') sound.toggleMusic(); else santa.play(n); },
  padSeen(n) { ui.toast(`${n} is a mic now. Hold any face button to talk`, 5000); },
};
let input = createInput(controls);

// ---- bridge ----
let saved: { chat?: ToPage; jobs?: ToPage } = {};
function receive(m: ToPage) {
  switch (m.t) {
    case 'world': void apply(m.world, m.sources).then(() => { booted = true; }); break;
    case 'wake': wake(); break;
    case 'transcript':
      { const all = m.committed + m.tentative; if (all !== lastText) { lastText = all; textAt = performance.now(); } if (woken && listening && afterWake(all)) spokeUp = true; }
      ui.heard(m.committed, m.tentative, m.final); if (m.final && !m.committed) { thinking = false; ui.toast('Santa didn’t catch that', 2200); refresh(); } break;
    case 'say': if (!listening) { sound.say(m.turn, m.text, m.audio); } break;
    case 'turn': thinking = m.state === 'start'; refresh(); break;
    case 'chat': saved.chat = m; ui.chat(m.lines); break;
    case 'jobs': saved.jobs = m; ui.jobs(m.jobs); break;
    case 'anim': santa.play(m.name); break;
    case 'body':
      if (m.what === 'cast') { sound.fx.sparkle(); burst(); }
      if (m.what === 'hammer') { sound.fx.hammer(); flicker = 1; }
      if (m.what === 'look') santa.look(Math.random() - 0.5, 0.3, 1);
      break;
    case 'tryEffect':
      effects.rehearse(m.name, m.source).then(() => net.send({ t: 'effectResult', id: m.id, ok: true }), (e) => net.send({ t: 'effectResult', id: m.id, ok: false, error: String(e?.message ?? e) }));
      break;
    case 'status': online = m.host; speechUp = m.speech; refresh(); break;
    case 'benched': online = false; ui.toast('Santa moved to another window', 60_000); refresh(); break;
  }
}
const net = connect(receive, (up) => { if (!up) { online = false; waiting = false; mic.standby(false); ui.wake(false); if (listening) { mic.stop(); listening = false; } thinking = false; refresh(); } });
const wireVoice = () => sound.onVoice((text) => { ui.said(text); refresh(); }, () => { ui.saidDone(); net.send({ t: 'quiet' }); refresh(); });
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

// ---- frame loop ----
void apply(world, sources);
let last = performance.now(), T = 0, zoom = 0;
const aim = new THREE.Vector3(0, 1.83, 0);
function frame(ms: number) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (ms - last) / 1000); last = ms; T += dt;
  santa.mouth = sound.speaking() ? sound.level() : 0;
  if (listening) {
    const v = mic.level; ui.level(v);
    floor += (Math.min(v, 0.12) - floor) * dt * (v < floor ? 4 : 0.25);
    if (v > floor * 2.2 + 0.03) { if (!woken) spokeUp = true; quietFor = 0; } else quietFor += dt;
    if (handsFree) {
      // a noisy room never goes quiet, so words that stop changing also end the turn
      const settled = (performance.now() - textAt) / 1000, open = (performance.now() - pressedAt) / 1000;
      if (spokeUp && lastText && (quietFor > 1.15 || settled > 2.4)) finish();
      else if (!spokeUp && (woken ? open > 7 : quietFor > 7)) woken ? giveUp() : finish();
      else if (spokeUp && !lastText && quietFor > 3) finish(); // a noise, not words
      else if (open > 40) finish();
    }
  } else ui.level(0);
  flicker = Math.max(0, flicker - dt * 1.6);
  santa.update(dt, T); snow.update(dt, T); props.update(dt, T); effects.update(dt, T); dust.update(dt);
  backdrop?.update(dt, T, flicker);
  const close = ph === 'listening' ? 1 : ph === 'talking' ? 0.6 : 0;
  zoom += (close - zoom) * Math.min(1, dt * 1.6); wipe = Math.max(0, wipe - dt * 1.1);
  const wide = Math.max(1, 1.62 / stage.camera.aspect);
  stage.camera.position.set(Math.sin(T * 0.11) * 0.5, 2.28 + Math.sin(T * 0.17) * 0.09, (9.5 - zoom * 0.8) * wide + wipe * wipe * 3);
  stage.camera.lookAt(aim);
  (stage.bokeh.uniforms as Record<string, { value: number }>).focus.value = stage.camera.position.z - 0.5;
  stage.bloom.strength = 0.32 + wipe * wipe * 1.6;
  stage.render(dt, T);
}
requestAnimationFrame(frame);

// ---- hot reload: swap one component and leave the rest of the party running ----
// Vite finds these by their exact text, so import.meta.hot.accept can't be shortened.
if (import.meta.hot) {
  import.meta.hot.accept('./santa.ts', (m) => { if (!m) return; const a = santa.attitude; santa.dispose(); santa = m.createSanta(); santa.dress(world.outfit); santa.attitude = a; stage.scene.add(santa.group); });
  import.meta.hot.accept('./snow.ts', (m) => { if (!m) return; const n = snow.amount; snow.dispose(); snow = m.createSnow(); snow.amount = n; stage.scene.add(snow.object); });
  import.meta.hot.accept('./props.ts', (m) => { if (!m) return; props.dispose(); props = m.createProps(); stage.scene.add(props.root); props.sync(world.props); });
  import.meta.hot.accept('./effects.ts', (m) => { if (!m) return; effects.dispose(); effects = m.createEffects(stage, () => santa, sound.level, (name: string, error: string) => net.send({ t: 'effectCrashed', name, error })); void effects.sync(world, sources); });
  import.meta.hot.accept('./ui.ts', (m) => { if (!m) return; ui.dispose(); ui = m.createUI(document.getElementById('ui')!, uiEvents); ui.openGate(!started); ui.wake(waiting); ph = null; refresh(); if (saved.chat) receive(saved.chat); if (saved.jobs) receive(saved.jobs); });
  import.meta.hot.accept('./input.ts', (m) => { if (!m) return; input.dispose(); input = m.createInput(controls); });
  const swap = (name: SceneName) => (m: unknown) => { if (!m) return; scenes = { ...scenes, [name]: m as { create(): Backdrop } }; if (shown === name) setBackdrop(name, true); };
  import.meta.hot.accept('./backdrops/village.ts', swap('village'));
  import.meta.hot.accept('./backdrops/workshop.ts', swap('workshop'));
  import.meta.hot.accept('./backdrops/beach.ts', swap('beach'));
  import.meta.hot.accept('./backdrops/space.ts', swap('space'));
  import.meta.hot.accept('./backdrops/shanghai.ts', swap('shanghai'));
}

// a handle for checks in the console and in scripts/check.ts
Object.assign(window, { __santa: { get s() { return santa; }, stage, apply: (w: Partial<World>) => apply({ ...world, ...w }, sources), get world() { return world; }, get state() { return { phase: ph, online, listening, thinking, level: stage.level, fps: Math.round(1 / stage.frameTime), effects: effects.names(), draws: stage.renderer.info.render.calls }; } } });
