import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const STATE = `${ROOT}.state/`;
export const EFFECTS = `${ROOT}effects/`;
export const MODELS_READY = `${ROOT}.cache/ready`; // written once both speech models have loaded
export const PORT = 8787;
export const SPEECH = 'http://127.0.0.1:8765';
export const STT_MODEL = 'mlx-community/whisper-large-v3-turbo-asr-fp16';
export const TTS_MODEL = 'mlx-community/Kokoro-82M-bf16';
export const HOST_MODEL = process.env.SANTA_HOST_MODEL ?? 'haiku';
export const ELF_MODEL = process.env.SANTA_ELF_MODEL ?? 'opus';
export const PAGE_ORIGINS = new Set(['http://127.0.0.1:5173', 'http://localhost:5173']);
mkdirSync(STATE, { recursive: true });
mkdirSync(EFFECTS, { recursive: true });
