import { FRIENDS } from './types.ts';

// "Hey Santa" (or one of his friends) and what Whisper sometimes hears instead, plus the Mandarin versions.
const CALLED = `(?:santas?|sana|sanna|santo|sanda|senta|santana|satan|${FRIENDS.join('|')}|(?:mrs|missus|misses|missis|miss|ms)\\.?[\\s,]+(?:claus|clause|claws|klaus|santa))`;
const EN = new RegExp(`\\b(?:hey|hay|hi|hello|ok|okay|yo|dear)[\\s,.!-]+(?:there[\\s,]+)?${CALLED}\\b[\\s,.!?]*(?:claus\\b[\\s,.!?]*)?`, 'i');
const NAME = '(?:圣诞|聖誕|圣誕|聖诞)(?:老人|老公公|老爷爷|爷爷)(?:家)?';
const FRIEND = '(?:圣诞奶奶|圣诞婆婆|圣诞老奶奶|圣诞太太|皮皮|朱朱|小鹿|驯鹿|小精灵)';
const ZH = new RegExp(`(?:嘿|嗨|喂|诶|欸|哎|哈[喽啰罗]|你好|您好|hey|hi)[\\s，,。.!！]*(?:${NAME}|${FRIEND})[\\s，,。.!！?？]*|${NAME}[\\s，,]*(?:你好|您好)[\\s，,。.!！]*`, 'i');

export function findWake(text: string): { start: number; end: number } | null {
  const m = ZH.exec(text) ?? EN.exec(text);
  return m ? { start: m.index, end: m.index + m[0].length } : null;
}
/** Returns what follows the wake phrase, or null if nobody called Santa. */
export function afterWake(text: string): string | null {
  const w = findWake(text);
  return w ? text.slice(w.end).trim() : null;
}

/** Without spaces and punctuation, which Whisper puts anywhere. */
const bare = (t: string) => t.replace(/[\s\p{P}]/gu, '');
/** What was said besides the call. The wake word was already heard, so here a clipped "Hey" or half a name still counts as the call. */
export const question = (text: string) => bare(afterWake(text) ?? text
  .replace(/^[\s\p{P}]*(?:(?:hey|hay|hi|hello|ok|okay|yo|dear)[\s\p{P}]*(?:\p{Script=Latin}+)?|santa|sandra|sana)/iu, '') // "Hey Pep": a greeting and one word is still only the call
  .replace(/^[\s\p{P}]*(?:嘿|嗨|喂|诶|欸|哎|哈[喽啰罗]?|你好?|您好?)?[\s\p{P}]*(?:[圣聖][诞誕]?(?:老人?|老?公公?|老?爷爷?)?|皮皮?|朱朱?|小鹿?|驯鹿?|小精灵?)?/u, ''));

const STOPS = ['stop', 'be quiet', 'quiet', 'hush', 'shush', 'shut up', 'enough', "that's enough", 'thats enough', 'never mind', 'nevermind'];
const STOP_EN = `(?:${STOPS.join('|')})`, STOP_ZH = '(?:停|别说|別說|别讲|不要说|不要說|安静|安靜|闭嘴|閉嘴|够了|夠了|打住|住口)';
const CUT = new RegExp(`\\b${CALLED}[\\s,.!-]+(?:claus[\\s,.!-]+)?(?:please[\\s,]+|you can[\\s,]+|ok(?:ay)?[\\s,]+)?${STOP_EN}\\b|\\bstop(?: it| talking)?[\\s,.!-]+${CALLED}\\b|(?:${NAME}|${FRIEND})[\\s，,。.!！]*(?:请|請|你|先|快)*${STOP_ZH}`, 'i');
/** "Santa, stop": the only thing he listens for while he talks. It needs a name, so his own words can't set it off. */
export const heardStop = (text: string) => CUT.test(text);
/** Where the stop phrase starts, whether anything else follows ("stop the music"), and whether it is only an echo of a line being played. */
export function stopCall(text: string, playing: string[]) {
  const m = CUT.exec(text), said = m ? bare(m[0]).toLowerCase() : '';
  return m && { start: m.index, only: onlyStop(text.slice(m.index)), echo: playing.some((l) => bare(l).toLowerCase().includes(said)) };
}

const ONLY = new RegExp(`^(?:please|ok|okay)?(?:(?:${STOPS.map(bare).join('|')})(?:it|talking|now|please|santa)*)+$|^(?:请|請|你|先|快)*(?:${STOP_ZH}(?:下来|下來|一下|止|话|話|了|吧|啦|点|點)*|算了)+$`, 'i');
const FIRST = new RegExp(`^\\s*(?:${CALLED}\\b|${NAME}|${FRIEND})`, 'i');
/** True when stopping is all they asked for. "Stop the music" is a wish for Santa instead. */
export const onlyStop = (text: string) => ONLY.test(bare((afterWake(text) ?? text).replace(FIRST, '')));
