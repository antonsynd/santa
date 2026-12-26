import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { ANIMS, GLASSES, PROPS, SCENES, SPOTS, TIMES, type AnimName, type Job } from '../shared/types.ts';
import type { WorldStore } from './world.ts';

export interface Crew {
  world: WorldStore;
  group(): string;
  animate(name: AnimName): void;
  queueJob(request: string): Job;
  publish(name: string, source: string): Promise<{ ok: boolean; message: string }>;
}
const say = (text: string, isError = false) => ({ content: [{ type: 'text' as const, text }], isError });
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/).describe('A hex color such as #2f6fc4');

export function hostTools(c: Crew) {
  const s = new McpServer({ name: 'santa', version: '1.0.0' });
  const w = c.world;
  const done = (changed: boolean, text: string) => say(changed ? text : 'Nothing changed: it was already like that.');
  s.registerTool('set_scene', { description: 'Switch the whole backdrop.', inputSchema: { scene: z.enum(SCENES) } }, async ({ scene }) =>
    done(w.change(c.group(), (x) => { x.scene = scene; if (scene === 'beach' && x.mood.time === 'night') x.mood = { ...x.mood, time: 'sunset', snow: 0, fog: 0.15 }; if (scene === 'village' || scene === 'shanghai') x.mood = { ...x.mood, time: 'night', snow: Math.max(x.mood.snow, 0.35), fog: 0.35 }; }), `The backdrop is now ${scene}.`));
  s.registerTool('set_mood', { description: 'Change time of day, fog, snowfall or light color. Leave out what should stay. Time of day and snow do not show in the workshop or in space.', inputSchema: { time: z.enum(TIMES).optional(), fog: z.number().min(0).max(1).optional(), snow: z.number().min(0).max(1).optional().describe('0 none, 0.5 gentle, 1 blizzard'), light: color.or(z.literal('normal')).optional().describe('Tint for the whole scene, or normal') } }, async (a) =>
    done(w.change(c.group(), (x) => { x.mood = { time: a.time ?? x.mood.time, fog: a.fog ?? x.mood.fog, snow: a.snow ?? x.mood.snow, light: a.light === undefined ? x.mood.light : a.light === 'normal' ? null : a.light }; }), `Mood is now ${JSON.stringify(w.now.mood)}.${['workshop', 'space'].includes(w.now.scene) && (a.snow || a.time) ? ` But it never snows in the ${w.now.scene}, and time of day does not show there, so nobody sees that part. Offer to change the scene.` : ''}`));
  s.registerTool('play_animation', { description: 'Move your own body once.', inputSchema: { name: z.enum(ANIMS) } }, async ({ name }) => { c.animate(name); return say(`You do the ${name}.`); });
  s.registerTool('dress_santa', { description: 'Change your suit color or glasses.', inputSchema: { suit: color.optional(), glasses: z.enum(GLASSES).optional() } }, async (a) =>
    done(w.change(c.group(), (x) => { x.outfit = { suit: a.suit ?? x.outfit.suit, glasses: a.glasses ?? x.outfit.glasses }; }), 'You are wearing it now.'));
  s.registerTool('spawn_prop', { description: 'Place one ready-made item right away. For anything not in the list use ask_elves.', inputSchema: { kind: z.enum(PROPS), spot: z.enum(SPOTS).optional().describe('Disco balls and lanterns look best above or back_left/back_right') } }, async ({ kind, spot }) => {
    const free = (kind === 'disco_ball' ? ['above'] as const : ['right', 'front_right', 'back_right', 'back_left', 'front_left', 'left'] as const).find((p) => !w.now.props.some((q) => q.spot === p));
    const at = kind === 'disco_ball' ? 'above' : spot ?? free ?? 'right';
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
