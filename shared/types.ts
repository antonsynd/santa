export const SCENES = ['village', 'workshop', 'beach', 'space', 'shanghai'] as const;
export const TIMES = ['night', 'dawn', 'day', 'sunset'] as const;
export const ANIMS = ['wave', 'laugh', 'dance', 'nod', 'shrug', 'point', 'facepalm', 'spin'] as const;
export const PROPS = ['tree', 'presents', 'snowman', 'lanterns', 'duck', 'dumplings', 'disco_ball', 'candy_canes', 'gingerbread', 'hotpot'] as const;
export const SPOTS = ['left', 'right', 'front_left', 'front_right', 'back_left', 'back_right', 'above'] as const;
export const GLASSES = ['none', 'round', 'sunglasses'] as const;

export type SceneName = (typeof SCENES)[number];
export type TimeName = (typeof TIMES)[number];
export type AnimName = (typeof ANIMS)[number];
export type PropName = (typeof PROPS)[number];
export type SpotName = (typeof SPOTS)[number];

export interface Mood { time: TimeName; fog: number; snow: number; light: string | null }
export interface Outfit { suit: string; glasses: (typeof GLASSES)[number] }
export interface PropItem { id: string; kind: PropName; spot: SpotName }
export interface EffectItem { name: string; version: number }
export interface World { scene: SceneName; mood: Mood; outfit: Outfit; props: PropItem[]; effects: EffectItem[] }

export const OPENING: World = {
  scene: 'village',
  mood: { time: 'night', fog: 0.35, snow: 0.55, light: null },
  outfit: { suit: '#a30d1c', glasses: 'none' },
  props: [{ id: 'p0', kind: 'tree', spot: 'left' }, { id: 'p1', kind: 'presents', spot: 'front_left' }],
  effects: [],
};

export type JobState = 'queued' | 'working' | 'live' | 'failed';
export interface Job { id: number; request: string; state: JobState; note?: string }
export interface ChatLine { id: number; role: 'guest' | 'santa' | 'note'; text: string }
export type Body = 'think' | 'cast' | 'hammer' | 'look' | 'idle';

export type ToPage =
  | { t: 'world'; world: World; sources: Record<string, string> }
  | { t: 'transcript'; committed: string; tentative: string; final: boolean }
  | { t: 'say'; turn: number; text: string; audio: string | null }
  | { t: 'turn'; turn: number; state: 'start' | 'end' }
  | { t: 'chat'; lines: ChatLine[] }
  | { t: 'jobs'; jobs: Job[] }
  | { t: 'anim'; name: AnimName }
  | { t: 'body'; what: Body }
  | { t: 'tryEffect'; id: number; name: string; source: string }
  | { t: 'status'; speech: boolean; host: boolean; elf: boolean }
  | { t: 'wake' }
  | { t: 'benched' };

export type ToBridge =
  | { t: 'mic'; on: boolean; cancel?: boolean }
  | { t: 'standby'; on: boolean }
  | { t: 'text'; text: string }
  | { t: 'interrupt' }
  | { t: 'quiet' }
  | { t: 'undo' } | { t: 'reset' }
  | { t: 'effectResult'; id: number; ok: boolean; error?: string }
  | { t: 'effectCrashed'; name: string; error: string };
