// "Hey Santa" and what Whisper sometimes hears instead, plus the Mandarin versions.
const EN = /\b(?:hey|hay|hi|hello|ok|okay|yo|dear)[\s,.!-]+(?:there[\s,]+)?(?:santa|santas|sana|sanna|santo|sanda|senta|santana|satan)\b[\s,.!?]*(?:claus\b[\s,.!?]*)?/i;
const NAME = '(?:圣诞|聖誕|圣誕|聖诞)(?:老人|老公公|老爷爷|爷爷)(?:家)?';
const ZH = new RegExp(`(?:嘿|嗨|喂|诶|欸|哎|哈[喽啰罗]|你好|您好|hey|hi)[\\s，,。.!！]*${NAME}[\\s，,。.!！?？]*|${NAME}[\\s，,]*(?:你好|您好)[\\s，,。.!！]*`, 'i');

export function findWake(text: string): { start: number; end: number } | null {
  const m = ZH.exec(text) ?? EN.exec(text);
  return m ? { start: m.index, end: m.index + m[0].length } : null;
}
/** Returns what follows the wake phrase, or null if nobody called Santa. */
export function afterWake(text: string): string | null {
  const w = findWake(text);
  return w ? text.slice(w.end).trim() : null;
}
