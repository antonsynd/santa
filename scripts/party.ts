// Starts everything: speech, bridge and page. Ctrl-C stops it all.
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, rmSync, watch } from 'node:fs';
import { MODELS_READY, ROOT, STATE } from '../bridge/config.ts';
import { BRIDGE_PORT, PAGE_PORT, SPEECH_PORT } from '../shared/ports.ts';

const py = `${ROOT}.venv/bin/python`;
if (!existsSync(py)) { console.error('The speech tools are missing. See "First time" in README.md.'); process.exit(1); }

if (!existsSync(`${ROOT}node_modules/.bin/vite`)) { console.error('The page is not installed yet. Run `npm install` first.'); process.exit(1); }

// --fresh: Santa forgets earlier chats and the opening scene comes back. Saved effects stay.
if (process.argv.includes('--fresh')) rmSync(STATE, { recursive: true, force: true });

const live = new Map<string, ChildProcess>();
let ending = false;
function run(name: string, color: number, cmd: string, args: string[], env: Record<string, string> = {}, quiet = false) {
  const p = spawn(cmd, args, { cwd: ROOT, env: { ...process.env, ...env } });
  live.set(name, p);
  for (const s of [p.stdout, p.stderr]) s?.on('data', (d) => { for (const l of String(d).split('\n')) if (l.trim() && (!quiet || /error|traceback|exception/i.test(l))) console.log(`\x1b[${color}m${name.padEnd(7)}\x1b[0m ${l}`); });
  p.on('error', (e) => { console.error(`${name} could not start: ${e.message}`); end(); });
  p.on('exit', (code) => { if (ending) return; console.log(`${name} stopped (${code}). Starting it again.`); setTimeout(() => { if (!ending) run(name, color, cmd, args, env, quiet); }, code === 0 ? 100 : 1500); });
}
const has = existsSync(MODELS_READY); // the bridge writes this once both models have loaded
run('speech', 36, py, ['speech/serve.py', '--host', '127.0.0.1', '--port', String(SPEECH_PORT), '--allowed-origins', `http://127.0.0.1:${BRIDGE_PORT}`, '--log-dir', `${ROOT}logs`], { HF_HOME: `${ROOT}.cache/hf`, ...(has ? { HF_HUB_OFFLINE: '1' } : {}) }, has);
run('bridge', 33, process.execPath, ['bridge/index.ts']);
// restart the bridge when its code changes (it picks up the same conversations and world)
let edit: NodeJS.Timeout | undefined;
for (const d of ['bridge', 'shared']) watch(`${ROOT}${d}`, () => { clearTimeout(edit); edit = setTimeout(() => live.get('bridge')?.kill('SIGTERM'), 250); });
run('page', 32, `${ROOT}node_modules/.bin/vite`, ['--clearScreen', 'false']);
if (process.platform === 'darwin') run('awake', 90, 'caffeinate', ['-dis', '-w', String(process.pid)]);
if (!process.argv.includes('--no-open')) setTimeout(() => spawn('open', ['-a', 'Google Chrome', `http://127.0.0.1:${PAGE_PORT}/`]), 2500);
console.log(`\n  Santa is waking up at http://127.0.0.1:${PAGE_PORT}/\n`);
const end = () => { if (ending) return; ending = true; for (const p of live.values()) p.kill('SIGTERM'); setTimeout(() => process.exit(0), 600); };
process.on('SIGINT', end); process.on('SIGTERM', end); process.on('SIGHUP', end);
