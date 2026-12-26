import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { ANIMS, COPY, FRIEND_ACTS, FRIENDS, GAGS, GLASSES, INDOORS, MISSUS, MUSIC, PARTIES, PROPS, SCENES, SPOTS, TIMES, WALKS, WEAR, type AnimName, type Cast, type CopyMove, type FriendAct, type Job, type MissusMove, type MusicMove, type Party, type WalkTo } from '../shared/types.ts';
import { moodFor, type WorldStore } from './world.ts';

export interface Crew {
  world: WorldStore;
  group(): string;
  animate(name: AnimName): void;
  celebrate(kind: Party): void;
  music(what: MusicMove): void;
  copy(what: CopyMove): void;
  walk(where: WalkTo): void;
  /** Mrs. Claus does something, says something, or both. */
  missus(move?: MissusMove, line?: string): void;
  friend(who: Cast, act?: FriendAct, line?: string): void;
  queueJob(request: string): Job;
  publish(name: string, source: string): Promise<{ ok: boolean; message: string }>;
}
const say = (text: string, isError = false) => ({ content: [{ type: 'text' as const, text }], isError });
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/).describe('A hex color such as #2f6fc4');

/** What the guests chose this turn, so changing the scene does not undo it. */
const chosen = { turn: '', time: false, snow: false, fog: false };
function choices(turn: string) { if (chosen.turn !== turn) Object.assign(chosen, { turn, time: false, snow: false, fog: false }); return chosen; }
export function hostTools(c: Crew) {
  const s = new McpServer({ name: 'santa', version: '1.0.0' });
  const w = c.world;
  const done = (changed: boolean, text: string) => say(changed ? text : 'Nothing changed: it was already like that.');
  s.registerTool('set_scene', { description: 'Switch the whole backdrop. village: snowy street. workshop: cosy room with a fireplace. factory: your toy factory, with a conveyor belt and a wrapping machine. castle: your home at the North Pole, with polar bears. beach, space and shanghai are trips.', inputSchema: { scene: z.enum(SCENES) } }, async ({ scene }) =>
    done(w.change(c.group(), (x) => { x.scene = scene; x.strolled = null; const { time, snow, fog } = choices(c.group()); x.kept = { time, snow, fog }; x.mood = moodFor(scene, x.mood, x.kept); }), `The backdrop is now ${scene}. Mood: ${JSON.stringify(w.now.mood)}.`));
  s.registerTool('set_mood', { description: 'Change time of day, fog, snowfall or light color. Leave out what should stay. Time of day and snow do not show in the workshop, the factory or space.', inputSchema: { time: z.enum(TIMES).optional(), fog: z.number().min(0).max(1).optional(), snow: z.number().min(0).max(1).optional().describe('0 none, 0.5 gentle, 1 blizzard'), light: color.or(z.literal('normal')).optional().describe('Tint for the whole scene, or normal') } }, async (a) =>
    done(w.change(c.group(), (x) => { const keep = choices(c.group()), was = JSON.stringify(x.mood); keep.time ||= !!a.time; keep.snow ||= a.snow !== undefined; keep.fog ||= a.fog !== undefined; x.mood = { time: a.time ?? x.mood.time, fog: a.fog ?? x.mood.fog, snow: a.snow ?? x.mood.snow, light: a.light === undefined ? x.mood.light : a.light === 'normal' ? null : a.light }; if (JSON.stringify(x.mood) !== was) x.kept = { time: x.kept.time || keep.time, snow: x.kept.snow || keep.snow, fog: x.kept.fog || keep.fog }; }), `Mood is now ${JSON.stringify(w.now.mood)}.${[...INDOORS, 'space'].includes(w.now.scene) && (a.snow || a.time) ? ` But it never snows in the ${w.now.scene}, and time of day does not show there, so nobody sees that part. Offer to change the scene.` : ''}`));
  s.registerTool('play_animation', { description: 'Move your own body: a gesture, a pose or a dance. Dances last 5 to 8 seconds. Several calls in one turn play one after another, as a routine.', inputSchema: { name: z.enum(ANIMS) } }, async ({ name }) => { c.animate(name); return say(`You do the ${name}.`); });
  s.registerTool('gag', { description: 'Slapstick with sound effects and props, 3 to 7 seconds each: farts, burps, pratfalls and cartoon stunts. rocket_fart: you blast off the screen and crash back. inflate: you swell like a balloon and fly about. spicy: red face, steam from your ears, fire breath. chicken: you cluck and lay a golden egg. pie_in_face: a guest throws it. Several calls in one turn play one after another.', inputSchema: { name: z.enum(GAGS) } }, async ({ name }) => { c.animate(name); return say(`You do the ${name}, with its sound effect.`); });
  s.registerTool('celebrate', { description: 'Set off fireworks in the sky, confetti cannons, or both, right now. Lasts a few seconds. Good for toasts, wins, birthdays and countdowns.', inputSchema: { kind: z.enum(PARTIES) } }, async ({ kind }) => { c.celebrate(kind); if (INDOORS.includes(w.now.scene) && kind !== 'confetti') return say('You are indoors, so the confetti cannons are going off instead. Fireworks need a scene with a sky.'); return say(`${kind === 'both' ? 'Fireworks and confetti are' : kind === 'confetti' ? 'The confetti is' : 'The fireworks are'} going off now.`); });
  s.registerTool('mrs_claus', { description: 'Cue your wife, Mrs. Claus: a move, a line she says aloud in her own voice, or both. come: she joins you and stays until someone asks her to leave. leave: she goes home. Any other move brings her in first if she is away. dance_with_santa: you two dance together.', inputSchema: { move: z.enum(MISSUS).optional(), line: z.string().max(200).optional().describe('What she says aloud, one short sentence in the language of the guests') } }, async ({ move, line }) => {
    if (!move && !line) return say('Give a move, a line, or both.', true);
    if (move === 'leave' && !w.now.missus) return say('She is not here right now.');
    const was = w.now.missus; w.change(c.group(), (x) => { x.missus = move === 'leave' ? null : move === 'come' ? 'invited' : x.missus ?? 'invited'; }); c.missus(move, line);
    return say(`${move === 'leave' ? 'She waves and walks off.' : was ? 'She is at your side.' : 'She is walking in to join you.'}${line ? ' She has said her line aloud, so do not repeat or explain it. Unless you have a really good quip, finish with only a dash (-), which nobody hears.' : ''}`);
  });
  s.registerTool('friends', { description: 'Cue your friends on stage: Pip and Juniper (elves) and Comet (reindeer). Give an act, a line for one of them to say aloud in their own voice, or both. Call it again for the next friend.', inputSchema: { who: z.enum([...FRIENDS, 'elves', 'everyone']), act: z.enum(FRIEND_ACTS).optional().describe('come_here walks to the front to greet the guests; snowball_us hits the screen; fly is for comet'), line: z.string().max(200).optional().describe('What that friend says aloud, one short sentence in the language of the guests') } }, async ({ who, act, line }) => {
    if (!act && !line) return say('Give an act, a line, or both.', true);
    c.friend(who, act, line); return say(`${who}: ${[act, line && 'speaking'].filter(Boolean).join(', ')}.${line ? ' They have said it aloud, so do not repeat or explain it. Unless you have a really good quip, finish with only a dash (-), which nobody hears.' : ''}`);
  });
  s.registerTool('walk', { description: 'Walk somewhere on stage. stroll: wander about. closer: right up to the guests. away: off screen until someone calls you. home: your usual place in the middle. You already come back by yourself whenever a guest calls you.', inputSchema: { where: z.enum(WALKS) } }, async ({ where }) => { c.walk(where); return say(where === 'away' ? 'You are walking off. Guests can still hear you, and you come back when they call.' : `You are walking: ${where}.`); });
  s.registerTool('copy_moves', { description: 'Use the webcam to copy a guest. follow: mirror their body live until told to stop. learn: count down, watch them for 7 seconds, then dance it back. repeat: do the last learned dance again. stop: camera off. You only get body positions, never a picture, so you cannot see faces, clothes or objects.', inputSchema: { what: z.enum(COPY) } }, async ({ what }) => { c.copy(what); return say({ follow: 'The camera is starting. You copy whoever stands in front of it.', learn: 'The camera is starting. After a countdown you watch for 7 seconds, then dance it back by yourself.', repeat: 'You are doing the dance you learned.', stop: 'You stopped copying and the camera is off.' }[what]); });
  s.registerTool('music', { description: 'The background music: cozy Christmas jazz. Turn it on or off, or change how loud it is. You cannot pick another song.', inputSchema: { what: z.enum(MUSIC) } }, async ({ what }) => { c.music(what); return say(`The music is ${what === 'on' ? 'playing' : what === 'off' ? 'off' : what} now.`); });
  s.registerTool('dress_santa', { description: 'Change your suit color, your glasses or what you have on. wear: suit, long_johns (red woolly underwear), or boxers (heart-print boxer shorts and stripy socks, with your hat and mittens). Undressing never goes further than boxers.', inputSchema: { wear: z.enum(WEAR).optional(), suit: color.optional(), glasses: z.enum(GLASSES).optional() } }, async (a) =>
    done(w.change(c.group(), (x) => { x.outfit = { suit: a.suit ?? x.outfit.suit, glasses: a.glasses ?? x.outfit.glasses, wear: a.wear ?? x.outfit.wear ?? 'suit' }; }), 'You are wearing it now.'));
  s.registerTool('spawn_prop', { description: 'Place one ready-made item right away. For anything not in the list use ask_elves.', inputSchema: { kind: z.enum(PROPS), spot: z.enum(SPOTS).optional().describe('Disco balls and lanterns look best above or back_left/back_right') } }, async ({ kind, spot }) => {
    const full = (p: string) => w.now.props.filter((q) => q.spot === p).length;
    const at = kind === 'disco_ball' ? 'above' : spot ?? (['right', 'front_right', 'back_right', 'back_left', 'front_left', 'left'] as const).reduce((a, b) => full(b) < full(a) ? b : a);
    return done(w.change(c.group(), (x) => { x.props = [...x.props, { id: crypto.randomUUID().slice(0, 8), kind, spot: at }].slice(-12); }), `${kind} is on stage (${at}).`);
  });
  s.registerTool('remove_item', { description: 'Take away a prop by kind, or an effect by name. See get_world for the names.', inputSchema: { name: z.string() } }, async ({ name }) => {
    const ok = w.change(c.group(), (x) => { x.props = x.props.filter((p) => p.kind !== name); x.effects = x.effects.filter((e) => e.name !== name); });
    return ok ? say(`${name} is gone.`) : say(`There is no ${name} on stage. On stage now: ${w.describe()}`, true);
  });
  s.registerTool('ask_elves', { description: 'For anything the quick tools cannot do: new creatures, objects, vehicles, weather, light shows, or something for Santa to wear or hold. The elves write code for it, which takes about a minute. Returns at once.', inputSchema: { request: z.string().max(400).describe('What to build, in one or two vivid sentences: look, motion, place, size') } }, async ({ request }) => { const j = c.queueJob(request); return say(`Job ${j.id} is with the elves. It is NOT on stage yet; a stage note will tell you when it is.`); });
  s.registerTool('replay_effect', { description: 'Bring back an effect the elves already built. See saved_effects_you_can_replay in get_world.', inputSchema: { name: z.string() } }, async ({ name }) => w.source(name) && w.putEffect(c.group(), name) ? say(`${name} is back on stage.`) : say(`No saved effect called ${name}. Saved: ${w.saved().join(', ') || 'none'}`, true));
  s.registerTool('undo', { description: 'Take back the last change.' }, async () => say(w.undo() ? 'The last change is undone.' : 'There is nothing to undo.'));
  s.registerTool('reset_world', { description: 'Back to the opening scene.' }, async () => done(w.reset(c.group()), 'The opening scene is back.'));
  s.registerTool('get_world', { description: 'What is on stage now.', annotations: { readOnlyHint: true } }, async () => say(w.describe()));
  return s;
}

export function elfTools(c: Crew) {
  const s = new McpServer({ name: 'santa', version: '1.0.0' });
  s.registerTool('get_world', { description: 'What is on stage now, and the names of saved effects.', annotations: { readOnlyHint: true } }, async () => say(c.world.describe()));
  s.registerTool('read_effect', { description: 'The source of a saved effect, to change it. Publish under the same name to replace it.', inputSchema: { name: z.string() }, annotations: { readOnlyHint: true } }, async ({ name }) => say(c.world.source(name) ?? `There is no effect called ${name}.`));
  s.registerTool('publish_effect', { description: 'Checks the module, rehearses it out of view, and puts it on stage if it works.', inputSchema: { name: z.string().regex(/^[a-z][a-z0-9_]{1,30}$/).describe('Short snake_case name, e.g. dancing_panda'), source: z.string().describe('The whole ES module') } }, async ({ name, source }) => { const r = await c.publish(name, source); return say(r.message, !r.ok); });
  s.registerTool('remove_effect', { description: 'Take one effect off the stage.', inputSchema: { name: z.string() } }, async ({ name }) => say(c.world.dropEffect(c.group(), name) ? `${name} is gone.` : `${name} was not on stage.`));
  return s;
}
