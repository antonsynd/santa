export const SCENES = ['village', 'workshop', 'factory', 'castle', 'beach', 'space', 'shanghai'] as const;
/** Rooms: no sky, no snow, no fireworks. */
export const INDOORS: readonly string[] = ['workshop', 'factory'];
/** Santa's own places. He wanders everywhere, but here most, and he may leave these even when guests chose them. */
export const HOMES = ['village', 'workshop', 'factory', 'castle'] as const;
export const TIMES = ['night', 'dawn', 'day', 'sunset'] as const;
export const ANIMS = ['wave', 'laugh', 'dance', 'nod', 'shrug', 'point', 'facepalm', 'spin',
  'clap', 'bow', 'dab', 'flex', 'hands_up', 'tada', 'hero', 'salute', 'blow_kiss', 'karate', 'meditate',
  'disco', 'worm', 'macarena', 'twist', 'floss', 'robot', 'horse_dance', 'ymca', 'kicks', 'moonwalk', 'headbang', 'hula', 'swim', 'square_dance',
  'stretch', 'yawn', 'belly_pat', 'look_around', 'warm_hands', 'groove', 'tiptoe', 'check_list', 'laugh_quietly'] as const;
/** Slapstick, with its own sounds and props (src/gags.ts). */
export const GAGS = ['fart', 'rocket_fart', 'burp', 'sneeze', 'hiccups', 'belly_jiggle', 'belly_drum', 'banana_slip', 'inflate', 'big_head', 'shrink', 'head_spin',
  'eat_cookie', 'pie_in_face', 'snow_on_head', 'dizzy', 'faint', 'scratch_bum', 'snore', 'shiver', 'embarrassed', 'spicy', 'chicken', 'air_guitar'] as const;
/** Moves for two. */
export const COUPLE = ['kiss', 'hug', 'scold', 'blush', 'curtsy'] as const;
/** What Mrs. Claus can be asked to do. She has all of Santa's dances too. */
export const MISSUS = ['come', 'leave', 'kiss_santa', 'hug_santa', 'scold_santa', 'dance_with_santa', 'curtsy', 'wave', 'laugh', 'clap', 'blow_kiss', 'facepalm', 'shrug', 'dab', 'flex', 'disco', 'twist', 'floss', 'hula', 'macarena', 'square_dance', 'air_guitar'] as const;
/** What he has on. He always keeps his underwear. */
export const WEAR = ['suit', 'long_johns', 'boxers'] as const;
export const WALKS = ['stroll', 'closer', 'left', 'right', 'back', 'tree', 'away', 'home'] as const;
export const COPY = ['follow', 'learn', 'repeat', 'stop'] as const;
export const PROPS = ['tree', 'presents', 'snowman', 'lanterns', 'duck', 'dumplings', 'disco_ball', 'candy_canes', 'gingerbread', 'hotpot'] as const;
export const SPOTS = ['left', 'right', 'front_left', 'front_right', 'back_left', 'back_right', 'above'] as const;
export const GLASSES = ['none', 'round', 'sunglasses'] as const;

export const PARTIES = ['fireworks', 'confetti', 'both'] as const;

export const MUSIC = ['on', 'off', 'louder', 'quieter'] as const;

export const FRIENDS = ['pip', 'juniper', 'comet'] as const;
export const FRIEND_ACTS = ['come_here', 'wave', 'jump', 'dance', 'spin', 'laugh', 'sing', 'sleep', 'hug_santa', 'snowball_santa', 'snowball_us', 'bring_present', 'ride_reindeer', 'fly', 'play_chase', 'leave', 'come_back'] as const;

export type FriendName = (typeof FRIENDS)[number];
export type FriendAct = (typeof FRIEND_ACTS)[number];
/** Everyone but Santa who can speak. */
export type Guest = FriendName | 'mrs_claus';
export type Cast = FriendName | 'elves' | 'everyone';
export type MusicMove = (typeof MUSIC)[number];
export type Party = (typeof PARTIES)[number];
export type SceneName = (typeof SCENES)[number];
export type TimeName = (typeof TIMES)[number];
export type GagName = (typeof GAGS)[number];
export type AnimName = (typeof ANIMS)[number] | GagName | (typeof COUPLE)[number];
export type MissusMove = (typeof MISSUS)[number];
export type WalkTo = (typeof WALKS)[number];
export type CopyMove = (typeof COPY)[number];
export type PropName = (typeof PROPS)[number];
export type SpotName = (typeof SPOTS)[number];

export interface Mood { time: TimeName; fog: number; snow: number; light: string | null }
export interface Outfit { suit: string; glasses: (typeof GLASSES)[number]; wear?: (typeof WEAR)[number] }
export interface PropItem { id: string; kind: PropName; spot: SpotName }
export interface EffectItem { name: string; version: number }
export interface World { scene: SceneName; mood: Mood; outfit: Outfit; props: PropItem[]; effects: EffectItem[];
  /** Set while Santa is somewhere he wandered to by himself, with the mood to go back to. Null when guests chose the place. */
  strolled: { mood: Mood } | null;
  /** What guests asked for in the weather here. Santa's strolls leave it alone. */
  kept: { time?: boolean; snow?: boolean; fog?: boolean };
  /** Mrs. Claus: invited by a guest, or she dropped in by herself. Null when she is away. */
  missus: 'invited' | 'dropped_in' | null }

export const OPENING: World = {
  scene: 'village',
  mood: { time: 'night', fog: 0.35, snow: 0.55, light: null },
  outfit: { suit: '#a30d1c', glasses: 'none' },
  props: [{ id: 'p0', kind: 'tree', spot: 'left' }, { id: 'p1', kind: 'presents', spot: 'front_left' }],
  effects: [],
  strolled: null,
  kept: {},
  missus: null,
};

export type JobState = 'queued' | 'working' | 'live' | 'failed';
export interface Job { id: number; request: string; state: JobState; note?: string }
export interface ChatLine { id: number; role: 'guest' | 'santa' | 'note'; text: string; who?: Guest }
export type Body = 'cast' | 'hammer' | 'look';

export type ToPage =
  | { t: 'world'; world: World; sources: Record<string, string> }
  | { t: 'transcript'; committed: string; tentative: string; final: boolean }
  | { t: 'say'; text: string; audio: string | null; who?: Guest; loud?: number }
  | { t: 'turn'; state: 'start' | 'end' }
  | { t: 'chat'; lines: ChatLine[] }
  | { t: 'jobs'; jobs: Job[] }
  | { t: 'anim'; name: AnimName }
  | { t: 'celebrate'; kind: Party }
  | { t: 'music'; what: MusicMove }
  | { t: 'copy'; what: CopyMove }
  | { t: 'walk'; where: WalkTo }
  | { t: 'friend'; who: Cast; act: FriendAct }
  | { t: 'missus'; move: MissusMove }
  | { t: 'body'; what: Body }
  | { t: 'tryEffect'; id: number; name: string; source: string }
  | { t: 'status'; speech: boolean; host: boolean; elf: boolean }
  | { t: 'wake' }
  | { t: 'stop' }
  | { t: 'benched' };

export type ToBridge =
  | { t: 'mic'; on: boolean; cancel?: boolean }
  | { t: 'standby'; on: 'wake' | 'stop' | null }
  | { t: 'text'; text: string }
  | { t: 'interrupt' }
  | { t: 'quiet' }
  | { t: 'camera'; problem: string }
  | { t: 'hoho' }
  | { t: 'wander'; to: SceneName }
  | { t: 'missus'; here: boolean }
  | { t: 'undo' } | { t: 'reset' }
  | { t: 'effectResult'; id: number; ok: boolean; error?: string }
  | { t: 'effectCrashed'; name: string; error: string };
