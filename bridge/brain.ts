import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { PORT, ROOT, STATE } from './config.ts';

export interface BrainEvents { text(t: string): void; textEnd(): void; tool(name: string): void; result(r: { ok: boolean; text: string }): void; up(ready: boolean): void }

/** One headless Claude Code process that stays alive for the whole party. */
export class Brain {
  private child: ChildProcessWithoutNullStreams | null = null;
  private waiting: string[] = [];
  private running: string | null = null;
  private stopping = false;
  private replacing = false;
  private stale = false; // the running turn was cut off: whatever it still sends is old news
  private born = 0;
  private failures = 0;
  private watchdog: NodeJS.Timeout | null = null;
  readonly who: 'host' | 'elf';
  private model: string; private effort: string; private on: BrainEvents; private sessionFile: string; private dir: string;

  constructor(who: 'host' | 'elf', model: string, effort: string, on: BrainEvents) {
    this.who = who; this.model = model; this.effort = effort; this.on = on;
    this.dir = `${STATE}${who}/`; this.sessionFile = `${STATE}${who}.session`;
    mkdirSync(this.dir, { recursive: true });
    const hook = [{ hooks: [{ type: 'http', url: `http://127.0.0.1:${PORT}/hook?who=${who}`, timeout: 2 }] }];
    writeFileSync(`${this.dir}settings.json`, JSON.stringify({ hooks: { PreToolUse: hook, PostToolUse: hook } }));
    writeFileSync(`${this.dir}mcp.json`, JSON.stringify({ mcpServers: { santa: { type: 'http', url: `http://127.0.0.1:${PORT}/mcp/${who}` } } }));
  }
  /** The running turn was cut off, so any tool call that still arrives belongs to a question nobody is waiting on. */
  get cutOff() { return this.stale; }
  get busy() { return this.running !== null || this.waiting.length > 0; }

  start() {
    const session = existsSync(this.sessionFile) ? readFileSync(this.sessionFile, 'utf8').trim() : '';
    const args = [
      '-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--include-partial-messages',
      '--model', this.model, '--effort', this.effort,
      '--tools', '', // guests talk to this process, so it gets no shell and no files
      '--strict-mcp-config', '--mcp-config', `${this.dir}mcp.json`, '--allowedTools', 'mcp__santa__*',
      '--permission-mode', 'dontAsk', '--setting-sources', '', '--settings', `${this.dir}settings.json`, '--disable-slash-commands',
      '--system-prompt-file', `${ROOT}prompts/${this.who === 'host' ? 'santa' : 'elf'}.md`, '--system-prompt-snapshot', 'off',
      ...(session ? ['--resume', session] : []),
    ];
    // a clean environment: nothing from the shell that started us, and none of the owner's saved notes
    const env: NodeJS.ProcessEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^CLAUDE/.test(k) || ['CLAUDE_CONFIG_DIR', 'CLAUDE_CODE_OAUTH_TOKEN'].includes(k)));
    Object.assign(env, { CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1', CLAUDE_CODE_DISABLE_CLAUDE_MDS: '1', ENABLE_TOOL_SEARCH: 'false' });
    const child = spawn('claude', args, { cwd: this.dir, env });
    this.child = child; this.born = Date.now();
    let err = '';
    child.stderr.on('data', (d) => { err = (err + d).slice(-1500); });
    child.stdin.on('error', () => {});
    createInterface({ input: child.stdout }).on('line', (l) => { try { this.line(JSON.parse(l)); } catch (e) { if (!(e instanceof SyntaxError)) console.error(`[${this.who}]`, e); } });
    child.on('error', (e) => { err = String(e); });
    child.on('close', (code) => {
      if (this.child !== child) return;
      this.child = null; this.on.up(false);
      if (this.stopping) return;
      console.error(`[${this.who}] exited with ${code}. ${err.trim()}`);
      if (this.replacing) this.replacing = false;
      else if (Date.now() - this.born < 6000) { this.failures++; if (session) rmSync(this.sessionFile, { force: true }); } else this.failures = 0;
      const lost = this.running && !this.stale; this.running = null; this.stale = false;
      if (lost) this.on.result({ ok: false, text: 'The process stopped.' });
      setTimeout(() => this.start(), Math.min(20_000, 500 * 2 ** this.failures));
    });
    this.on.up(true);
    this.next();
  }
  stop() { this.stopping = true; this.child?.kill(); }
  /** Picks up an edited prompt without losing the conversation. */
  restart() { if (this.child) { this.replacing = true; this.child.kill(); } }

  send(text: string) { this.waiting.push(text); this.next(); }
  /** Stops the current turn. Unless `report` is set, nothing more is heard from it. True if a message was dropped before it was ever read. */
  interrupt(report = false) {
    const unread = this.waiting.length > 0; this.waiting = [];
    if (this.running === null || !this.child || this.stale) return unread;
    this.stale = !report;
    this.child.stdin.write(JSON.stringify({ type: 'control_request', request_id: crypto.randomUUID(), request: { subtype: 'interrupt' } }) + '\n');
    const c = this.child;
    this.watchdog ??= setTimeout(() => { this.watchdog = null; if (this.running && this.child === c) c.kill(); }, 4000);
    return unread;
  }
  private next() {
    if (this.running !== null || !this.child || !this.waiting.length) return;
    this.running = this.waiting.splice(0).join('\n\n');
    this.child.stdin.write(JSON.stringify({ type: 'user', message: { role: 'user', content: this.running } }) + '\n');
  }
  private line(m: any) {
    if (m.type === 'system' && m.subtype === 'init') {
      writeFileSync(this.sessionFile, m.session_id);
      const bad = (m.mcp_servers ?? []).filter((s: any) => s.status !== 'connected' && s.status !== 'pending');
      if (bad.length) console.error(`[${this.who}] tools not connected`, bad);
    } else if (m.type === 'stream_event') {
      const e = m.event;
      if (this.stale) return;
      if (e.type === 'content_block_delta' && e.delta.type === 'text_delta') this.on.text(e.delta.text);
      else if (e.type === 'content_block_start' && e.content_block.type === 'tool_use') this.on.tool(e.content_block.name.replace('mcp__santa__', ''));
      else if (e.type === 'content_block_stop') this.on.textEnd();
    } else if (m.type === 'result') {
      if (this.watchdog) { clearTimeout(this.watchdog); this.watchdog = null; }
      const old = this.stale;
      this.failures = 0; this.running = null; this.stale = false;
      if (!old) this.on.result({ ok: !m.is_error, text: String(m.result ?? '') });
      this.next();
    }
  }
}
