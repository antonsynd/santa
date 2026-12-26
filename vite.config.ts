import { defineConfig } from 'vite';
import { BRIDGE_PORT, PAGE_PORT } from './shared/ports.ts';

// Elf-written code runs in this page, so the page may only talk to itself and the bridge.
const csp = [
  "default-src 'none'",
  "script-src 'self' blob: 'wasm-unsafe-eval'", // the pose model is WebAssembly
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "img-src 'self' blob: data:",
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
  `connect-src 'self' blob: ws://127.0.0.1:${PAGE_PORT} ws://127.0.0.1:${BRIDGE_PORT}`,
  'frame-src https://www.youtube-nocookie.com', // the music player
  "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'",
].join('; ');

export default defineConfig({
  optimizeDeps: { include: ['@mediapipe/tasks-vision'] },
  worker: { format: 'es' },
  server: {
    host: '127.0.0.1', port: PAGE_PORT, strictPort: true,
    cors: false, fs: { deny: ['.env', '.env.*', '*.{crt,pem}', ...['.git', '.state', '.cache', '.claude', '.venv', 'logs'].map((d) => `**/${d}/**`)] },
    headers: { 'Content-Security-Policy': csp },
    watch: { ignored: ['**/.venv/**', '**/.cache/**', '**/.state/**', '**/effects/**', '**/logs/**', '**/bridge/**', '**/prompts/**'] },
  },
});
