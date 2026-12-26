/** Cuts streamed text into sentences, so Santa can start talking before the reply is finished. */
export class Sentences {
  private buf = '';
  private out: (s: string) => void;
  constructor(out: (s: string) => void) { this.out = out; }
  push(t: string) {
    this.buf += t;
    for (;;) {
      const m = /^[\s\S]*?(?:[。！？]+["”』」]*|(?<!\b(?:Mrs?|Ms|Dr|St|Jr))[.!?…]+["”')\]]*(?=\s))/.exec(this.buf);
      if (!m) return;
      let end = m[0].length;
      // glue very short openers such as "Ho!" to what follows, but only if it is already here
      if (m[0].trim().length < 5) { const n = /^[\s\S]*?(?:[。！？]+|(?<!\b(?:Mrs?|Ms|Dr|St|Jr))[.!?…]+(?=\s))/.exec(this.buf.slice(end)); if (!n) return; end += n[0].length; }
      this.emit(this.buf.slice(0, end)); this.buf = this.buf.slice(end);
    }
  }
  clear() { this.buf = ''; }
  flush() { this.emit(this.buf); this.buf = ''; }
  private emit(s: string) {
    const clean = s.replace(/\*[^*\n]{0,60}\*/g, '').replace(/[*_#`~]/g, '').replace(/\p{Extended_Pictographic}|\uFE0F|\u200D/gu, '').replace(/\s+/g, ' ').trim();
    if (/[\p{L}\p{N}]/u.test(clean)) this.out(clean);
  }
}
