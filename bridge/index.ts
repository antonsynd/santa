import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { watch, writeFileSync } from 'node:fs';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { WebSocketServer, type WebSocket } from 'ws';
import { findWake, onlyStop } from '../shared/wake.ts';
import { HOMES, SCENES, type Body, type ChatLine, type Guest, type Job, type SceneName, type ToBridge, type ToPage } from '../shared/types.ts';
import { Brain } from './brain.ts';
import { check } from './check.ts';
import { ELF_MODEL, HOST_MODEL, MODELS_READY, PAGE_ORIGINS, PORT, ROOT, SPEECH } from './config.ts';
import { Sentences } from './sentences.ts';
import { Listener, speak, Standby, warmUp } from './speech.ts';
import { elfTools, hostTools, type Crew } from './tools.ts';
import { WorldStore } from './world.ts';

const log = (...a: unknown[]) => console.log(new Date().toLocaleTimeString('en-US', { hour12: false }), ...a);

// ---- the page ----
let page: WebSocket | null = null;
const send = (m: ToPage) => { if (page?.readyState === 1) page.send(JSON.stringify(m)); };
const up = { speech: false, host: false, elf: false };
const status = () => send({ t: 'status', ...up });
const world = new WorldStore(() => send(world.message()));

// ---- conversation log ----
const chat: ChatLine[] = [];
let lineId = 0;
function addLine(role: ChatLine['role'], text: string, who?: Guest) { const l = { id: ++lineId, role, text, who }; chat.push(l); if (chat.length > 40) chat.shift(); send({ t: 'chat', lines: chat }); return l; }

// ---- Santa's turn: text streams in, sentences go out as sound ----
let turn = 0, epoch = 0, hostWorking = false, pageQuiet = true, listener: Listener | null = null, standby: Standby | null = null;
let voice: Promise<void> = Promise.resolve(), reading = new AbortController(), spoken: ChatLine | null = null, askedAt = 0, firstSound = false;
/** How loud they are when nobody asked: news from the stage, Mrs. Claus dropping by, and a ho ho ho. An answer to a guest is 1. */
const NEWS = 0.5, VISIT = 0.35, HO = 0.25;
let asked = false; // a guest started this turn, rather than news from the stage
const notes: string[] = [];
let told: string[] = []; // the notes that went out with the last message
const playing: string[] = []; // lines the page is reading out
let aside: string | null = null; // worth knowing, but not worth speaking up about

/** Queues one spoken line, for Santa or for one of his friends. */
function utter(text: string, who?: Guest) {
  if (!/[\p{L}\p{N}]/u.test(text)) return; // a lone dash is Santa choosing to say nothing
  const mine = epoch, loud = asked ? 1 : NEWS;
  if (who) { addLine('santa', text, who); spoken = null; }
  else if (spoken) { spoken.text += (/[\u3400-\u9fff。！？]$/.test(spoken.text) ? '' : ' ') + text; send({ t: 'chat', lines: chat }); } else spoken = addLine('santa', text);
  const sound = up.speech ? speak(text, 30_000, reading.signal, who).catch((e) => { if (mine === epoch) console.error('[voice]', e.message); return null; }) : Promise.resolve(null);
  voice = voice.then(async () => {
    const audio = await sound;
    if (mine !== epoch) return;
    if (!firstSound) { firstSound = true; log(`Santa spoke ${((Date.now() - askedAt) / 1000).toFixed(1)}s after the question`); }
    pageQuiet = false; playing.push(text);
    send({ t: 'say', text, audio, who, loud });
  });
}
const sentences = new Sentences((text) => utter(text));

const host = new Brain('host', HOST_MODEL, 'low', {
  text(t) { if (hostWorking) sentences.push(t); },
  textEnd() { if (hostWorking) sentences.flush(); },
  tool(name) { if (hostWorking) { log('host uses', name); if (name === 'get_world') lastBody = Date.now(); else body('cast'); } },
  result(r) {
    if (!hostWorking) return;
    sentences.flush(); hostWorking = false;
    if (!r.ok) { console.error('[host]', r.text); if (!spoken) sentences.push('Oh dear, my mind wandered off to the reindeer. Say that again? '); }
    const mine = epoch;
    void voice.then(() => { if (mine === epoch) { send({ t: 'turn', state: 'end' }); soon(); } });
  },
  up(v) { up.host = v; status(); },
});

function ask(text: string, fromGuest: boolean) {
  if (host.busy) interrupt();
  turn++; hostWorking = true; asked = fromGuest; spoken = null; askedAt = Date.now(); firstSound = false;
  if (fromGuest) addLine('guest', text);
  if (aside) notes.push(aside); aside = null;
  if (strolled === world.now.scene) notes.push(`While nobody needed you, you wandered off to the ${strolled} by yourself; no guest asked for it. That is where you all are now. You like to wander, so there is no need to apologise or to go back unless someone asks.`); strolled = null;
  told = notes.splice(0);
  send({ t: 'turn', state: 'start' });
  host.send([...told.map((n) => `[Stage note] ${n}`), text].filter(Boolean).join('\n\n'));
}
function interrupt() {
  epoch++; pageQuiet = true; hostWorking = false; playing.length = 0;
  sentences.clear();
  if (host.interrupt()) notes.unshift(...told); told = []; // news nobody read yet is still news
  // the next answer must not wait behind sentences nobody will hear
  reading.abort(); reading = new AbortController(); voice = Promise.resolve();
}
/** "Santa, stop": he and his friends drop everything, and nobody answers back. */
function halt() { interrupt(); send({ t: 'stop' }); }
/** A ho ho ho out of nowhere. Each is read once and kept. It never talks over a guest. */
const HOHO = ['Ho ho ho!', 'Ho, ho, hooo!', 'Ho ho ho! Merry Christmas!', 'Hmm hm hm, ho ho!', 'Ho ho! Oh, I do love this song.', 'Ho ho ho! Who ate my cookies?', '呵呵呵，圣诞快乐！'];
const hohos = new Map<string, string>();
let lastHo = '', strolled: SceneName | null = null;
const busy = () => hostWorking || !!listener || !!standby?.hearing, quiet = () => !busy() && pageQuiet;
/** Says something nobody asked for, softly. It is dropped if anything else happens first. */
async function pipeUp(text: string, loud: number, who?: Guest, wait = 0) {
  const mine = epoch;
  try { if (!hohos.has(text)) hohos.set(text, await speak(text, 30_000, undefined, who)); } catch { return false; }
  if (wait) await new Promise((r) => setTimeout(r, wait));
  if (mine !== epoch || !up.speech || !quiet()) return false;
  pageQuiet = false; playing.push(text); send({ t: 'say', text, audio: hohos.get(text)!, who, loud });
  return true;
}
async function hoho(tries = 5) {
  if (!up.speech || !quiet()) { if (tries > 0 && !hostWorking && !listener) setTimeout(() => void hoho(tries - 1), 1500); return; }
  const text = HOHO.filter((h) => h !== lastHo)[Math.floor(Math.random() * (HOHO.length - 1))];
  if (await pipeUp(text, HO)) lastHo = text;
}
/** With nobody talking and nothing being built, he may stroll anywhere. If guests took him to the beach, space or Shanghai, he stays until they say otherwise. */
function wander(to: SceneName) {
  const mayLeave = !!world.now.strolled || (HOMES as readonly string[]).includes(world.now.scene);
  if (busy() || jobs.some((j) => j.state === 'queued' || j.state === 'working') || !SCENES.includes(to) || !mayLeave) return;
  log('strolled to', to); world.wander(to); strolled = to;
}
/** Mrs. Claus pops in or goes home by herself, but only in a quiet moment. If guests invited her, she stays until they say otherwise. */
const HELLO = ["Don't mind me, I only came for the cookies.", 'There you all are! What a lovely party.', 'I heard laughing, so I had to come and look.', 'Has he been behaving himself?', '大家好呀，我来看看热闹。'], BYE = ["Right, I've got something in the oven. Have fun!", "I'll leave you to it. Don't let him eat everything.", '我先回去看看锅，你们玩得开心！'];
async function dropBy(here: boolean) {
  if (!quiet() || (here ? world.now.missus !== null : world.now.missus !== 'dropped_in')) return;
  log(here ? 'Mrs. Claus dropped in' : 'Mrs. Claus went home'); world.dropBy(here);
  aside = here ? 'Mrs. Claus has just dropped in by herself. She is at your side.' : 'Mrs. Claus has gone home again by herself.';
  const lines = here ? HELLO : BYE;
  await pipeUp(lines[Math.floor(Math.random() * lines.length)], VISIT, 'mrs_claus', here ? 3500 : 100);
}
/** Stage news waits for a gap in the conversation, then Santa brings it up himself. */
let gap: NodeJS.Timeout | null = null;
function soon() {
  if (gap) clearTimeout(gap);
  gap = setTimeout(() => {
    if (!notes.length || hostWorking || !pageQuiet || listener || !up.host) return;
    ask('', false);
  }, 900);
}
function note(text: string) { notes.push(text); soon(); }

let lastBody = 0, hooksSeen = 0;
function body(what: Body) { const now = Date.now(); if (now - lastBody < 250) return; lastBody = now; send({ t: 'body', what }); }

// ---- the elves: one job at a time ----
const jobs: Job[] = [];
let jobId = 0, job: Job | null = null, tries = 0, elfTimer: NodeJS.Timeout | null = null, elfSaid = '', hammer: NodeJS.Timeout | null = null;
const showJobs = () => send({ t: 'jobs', jobs: jobs.slice(-4) });
function queueJob(request: string) { const j: Job = { id: ++jobId, request, state: 'queued' }; jobs.push(j); log(`job ${j.id}:`, request); showJobs(); setImmediate(nextJob); return j; }
function nextJob() {
  if (job) return;
  job = jobs.find((j) => j.state === 'queued') ?? null;
  if (!job) return;
  job.state = 'working'; tries = 0; elfSaid = ''; showJobs();
  hammer = setInterval(() => { if (!listener && pageQuiet) body('hammer'); }, 5200); body('hammer');
  elfTimer = setTimeout(() => { log(`job ${job?.id} took too long`); elf.interrupt(true); }, 240_000);
  elf.send(`Job ${job.id}: ${job.request}\n\nOn stage now: ${world.describe()}`);
}
function endJob(state: 'live' | 'failed', why = '') {
  if (!job) return;
  const j = job; job = null;
  if (elfTimer) clearTimeout(elfTimer); if (hammer) clearInterval(hammer);
  j.state = state; j.note = why; showJobs(); log(`job ${j.id} ${state}`, why);
  note(state === 'live' ? `Job ${j.id} is now on stage: ${j.request}` : `Job ${j.id} broke and is not on stage: ${j.request}`);
  setTimeout(() => { const i = jobs.indexOf(j); if (i >= 0) jobs.splice(i, 1); showJobs(); }, 14_000);
  nextJob();
}
const elf = new Brain('elf', ELF_MODEL, 'medium', {
  text(t) { elfSaid = (elfSaid + t).slice(-600); }, textEnd() {}, tool(name) { log('elf uses', name); elfSaid = ''; },
  result(r) { if (job) { if (job.note === 'live') endJob('live'); else endJob('failed', r.ok ? elfSaid.trim() : r.text); } },
  up(v) { up.elf = v; status(); },
});

let rehearsal = 0;
const waiting = new Map<number, (r: { ok: boolean; error?: string }) => void>();
async function publish(name: string, source: string) {
  const mine = job;
  if (tries >= 2) return { ok: false, message: 'Two versions failed already. Stop here and say why in one line.' };
  const c = check(source);
  let error = c.ok ? '' : c.error;
  if (c.ok) {
    if (!page) return { ok: false, message: 'No screen is connected. Stop here.' };
    const id = ++rehearsal;
    const r = await new Promise<{ ok: boolean; error?: string }>((done) => {
      const timer = setTimeout(() => { waiting.delete(id); done({ ok: false, error: 'The rehearsal did not finish in 12 seconds.' }); }, 12_000);
      waiting.set(id, (x) => { clearTimeout(timer); waiting.delete(id); done(x); });
      send({ t: 'tryEffect', id, name, source: c.code });
    });
    if (job !== mine) return { ok: false, message: 'This job has already ended. Stop here.' };
    if (r.ok) {
      world.putEffect(`job:${job?.id ?? id}`, name, source);
      if (job) job.note = 'live';
      return { ok: true, message: `${name} is live on stage.` };
    }
    error = r.error ?? 'It failed in rehearsal.';
  }
  tries++; log(`effect ${name} refused:`, error);
  return { ok: false, message: `${error}\n${tries < 2 ? 'Fix it and publish once more.' : 'That was the last try. Stop and say why in one line.'}` };
}

// ---- tools and hooks over HTTP ----
const crew = (group: () => string): Crew => ({ world, group, queueJob, publish, animate: (name) => send({ t: 'anim', name }), celebrate: (kind) => send({ t: 'celebrate', kind }), music: (what) => send({ t: 'music', what }), walk: (where) => send({ t: 'walk', where }), copy: (what) => send({ t: 'copy', what }), missus(move, line) { if (move) send({ t: 'missus', move }); if (line && hostWorking) { sentences.flush(); utter(line, 'mrs_claus'); } }, friend(who, act, line) { if (act) send({ t: 'friend', who, act }); if (line && hostWorking) { sentences.flush(); utter(line, who === 'elves' || who === 'everyone' ? 'pip' : who); } } });
const hostCrew = crew(() => `turn:${turn}`), elfCrew = crew(() => `job:${job?.id ?? 0}`);

async function readBody(req: IncomingMessage) { const b: Buffer[] = []; let n = 0; for await (const c of req) { n += c.length; if (n > 2e6) throw new Error('too big'); b.push(c); } return Buffer.concat(b).toString(); }

const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
  const url = new URL(req.url ?? '/', `http://127.0.0.1:${PORT}`);
  // Browsers always send an Origin on these requests; the Claude processes never do. No web page gets to call the tools.
  if (req.headers.origin || req.headers.host !== `127.0.0.1:${PORT}`) { res.writeHead(403).end(); return; }
  try {
    if (url.pathname === '/health') { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ ...up, page: !!page, hostWorking, hooksSeen, jobs, world: world.now })); return; }
    if (req.method !== 'POST') { res.writeHead(405).end(); return; }
    if (url.pathname === '/hook') {
      const e = JSON.parse(await readBody(req)) as { hook_event_name?: string };
      res.writeHead(200, { 'content-type': 'application/json' }).end('{}');
      hooksSeen++;
      const isHost = url.searchParams.get('who') === 'host';
      if (e.hook_event_name === 'PreToolUse') body(isHost ? 'cast' : 'hammer');
      if (e.hook_event_name === 'PostToolUse' && isHost) body('look');
      return;
    }
    if (url.pathname === '/mcp/host' || url.pathname === '/mcp/elf') {
      const parsed = JSON.parse(await readBody(req));
      // he was cut off: whatever he still wanted to do belongs to a question nobody is waiting on
      if (url.pathname === '/mcp/host' && host.cutOff && parsed.method === 'tools/call') { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ jsonrpc: '2.0', id: parsed.id, result: { content: [{ type: 'text', text: 'A guest cut you off, so this was not done.' }], isError: true } })); return; }
      const mcp = url.pathname === '/mcp/host' ? hostTools(hostCrew) : elfTools(elfCrew);
      const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
      res.on('close', () => { void transport.close(); void mcp.close(); });
      await mcp.connect(transport as Parameters<typeof mcp.connect>[0]);
      await transport.handleRequest(req, res, parsed);
      return;
    }
    res.writeHead(404).end();
  } catch (e) { console.error('[http]', (e as Error).message); if (!res.headersSent) res.writeHead(400).end(); }
});

// ---- the page's socket ----
const wss = new WebSocketServer({ noServer: true, maxPayload: 1 << 20 });
server.on('upgrade', (req, socket, head) => {
  if (req.url !== '/page' || !PAGE_ORIGINS.has(req.headers.origin ?? '')) { socket.destroy(); return; }
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws));
});
wss.on('connection', (ws: WebSocket) => {
  if (page && page !== ws) { page.send(JSON.stringify({ t: 'benched' } satisfies ToPage)); page.close(); }
  deafen();
  page = ws; pageQuiet = true;
  status(); send(world.message()); send({ t: 'chat', lines: chat }); showJobs(); soon();
  ws.on('close', () => { if (page === ws) { page = null; deafen(); } });
  ws.on('error', (e) => { console.error('[page]', e.message); ws.close(); });
  ws.on('message', (data, binary) => { try { receive(data as Buffer, binary); } catch (e) { console.error('[page]', (e as Error).message); } });
  function receive(data: Buffer, binary: boolean) {
    if (page !== ws) return;
    if (binary) { if (listener) listener.push(data); else standby?.push(data); return; }
    const m = JSON.parse(String(data)) as ToBridge;
    switch (m.t) {
      case 'mic': void mic(m.on, m.cancel); break;
      case 'standby': standby?.stop(); standby = !m.on || !up.speech ? null : new Standby(wake, m.on === 'stop' ? { stop() { log('told to stop'); halt(); }, playing: () => playing } : null); break;
      case 'text': listener?.cancel(); listener = null; interrupt(); if (onlyStop(m.text)) halt(); else ask(m.text.slice(0, 400), true); break;
      case 'interrupt': interrupt(); break;
      case 'hoho': void hoho(); break;
      case 'wander': wander(m.to); break;
      case 'missus': dropBy(m.here); break;
      case 'camera': log('camera:', m.problem); note(m.problem.slice(0, 300)); break;
      case 'quiet': pageQuiet = true; playing.length = 0; soon(); break;
      case 'undo': world.undo(); break;
      case 'reset': world.reset(`key:${Date.now()}`); break;
      case 'effectResult': waiting.get(m.id)?.(m); break;
      case 'effectCrashed': if (world.now.effects.some((e) => e.name === m.name)) { log(`effect ${m.name} crashed:`, m.error); world.crash(m.name); note(`The effect ${m.name} fell apart and was taken off stage.`); } break;
    }
  }
});

function deafen() { listener?.cancel(); listener = null; standby?.stop(); standby = null; }
const listen = (heard?: Buffer) => new Listener((committed, tentative) => send({ t: 'transcript', committed, tentative, final: false }), heard);
let called: Listener | null = null; // the one that began with his name
/** Someone said "Hey Santa": carry on with the audio so far, so nothing they said gets lost. */
function wake(audio: Buffer) { standby = null; if (listener) return; log('wake word'); interrupt(); send({ t: 'wake' }); listener = called = listen(audio); }

async function mic(on: boolean, cancel = false) {
  standby?.stop(); standby = null;
  if (on) { interrupt(); listener?.cancel(); listener = listen(); return; }
  if (cancel) { listener?.cancel(); listener = null; soon(); return; }
  const mine = listener;
  if (!mine) return;
  const at = Date.now();
  mine.end();
  let text = '';
  try { text = await mine.done; } catch (e) { console.error('[ears]', (e as Error).message); }
  if (listener !== mine) return; // someone is already talking again
  listener = null;
  if (mine === called) text = text.slice(findWake(text)?.start ?? 0); // what they said before calling him stays here
  send({ t: 'transcript', committed: text, tentative: '', final: true });
  log(`heard in ${Date.now() - at}ms: ${text || '(nothing)'}`);
  if (text && onlyStop(text)) halt(); else if (text) ask(text, true); else soon();
}

// ---- start and stop ----
server.on('error', (e) => { console.error((e as NodeJS.ErrnoException).code === 'EADDRINUSE' ? `Port ${PORT} is taken. Is another Santa already running?` : e); process.exit(1); });
server.listen(PORT, '127.0.0.1', () => {
  log(`bridge on 127.0.0.1:${PORT}`);
  host.start(); elf.start();
  void warm();
});
const warm = () => warmUp().then(() => { up.speech = true; status(); writeFileSync(MODELS_READY, ''); log('speech is warm'); });
// if the speech server goes away, say so and wait for it to come back
setInterval(() => { if (up.speech) fetch(`${SPEECH}/v1/models`, { signal: AbortSignal.timeout(3500) }).then((r) => r.body?.cancel()).catch((e) => { if (!e.cause?.code || !up.speech) return; log('speech is gone'); up.speech = false; deafen(); status(); void warm(); }); }, 1000);
const edited = new Map<string, NodeJS.Timeout>();
watch(`${ROOT}prompts`, (_e, f) => {
  const brain = f === 'santa.md' ? host : f === 'elf.md' ? elf : null;
  if (!f || !brain) return;
  clearTimeout(edited.get(f));
  edited.set(f, setTimeout(() => { log(`${f} changed`); brain.restart(); }, 300));
});
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(s, () => { host.stop(); elf.stop(); process.exit(0); });
process.on('unhandledRejection', (e) => console.error('[bridge]', e));
