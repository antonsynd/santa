# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Talking Santa: a three.js Santa in Chrome who listens, answers in English or Mandarin, and changes his world live. README.md covers what guests can say and do, the keys, and first-time setup.

## Commands

```sh
npm run party                # speech server, bridge and page; opens Chrome. Add `-- --no-open` to skip that
npm run fresh                # the same, after deleting .state/ (the world and which conversations to resume; effects/ stays)
npm run check                # tsc, then scripts/checks.ts
node scripts/checks.ts       # only the behaviour checks: effect filter, stop phrases, voice splitting, sentence cutting
```

There is no test framework, linter or build step. `scripts/checks.ts` is a list of cases that always runs whole, so add new cases there. Node runs the `.ts` files directly: use erasable syntax only (no enums or parameter properties) and `.ts` in import paths.

Two scripts drive the running party in headless Chrome:

```sh
node scripts/shots.ts <outdir> 'name=S.s.play("dab")@@1500'   # run code on the page, wait 1500 ms, screenshot. S is window.__santa
node scripts/talk.ts <outdir> "Santa, fart!" clip.wav         # typed text, or a recording played into the mic
```

`window.__santa` (end of `src/main.ts`) exposes the live objects. `http://127.0.0.1:8787/health` shows what is up, whether Santa is mid-turn, and the whole world state.

## Working while the party is running

- Saving a file changes the live show. `src/` hot-reloads, `effects/*.js` reloads on stage, `prompts/*.md` restarts that Claude in the same conversation, and `bridge/` or `shared/` restarts the bridge. For risky work, use a clone with other ports.
- The bridge accepts one page. A newer one "benches" the older, so running `shots.ts` or `talk.ts` disconnects the guests' screen.
- All three ports are in `shared/ports.ts`. Change them there to run a second copy next to the live one.

## Architecture

`scripts/party.ts` starts and restarts three processes:

1. **Page** (`src/`, Vite): rendering, sound, mic capture, input.
2. **Bridge** (`bridge/index.ts`, Node): the hub. It owns the world, the conversation, the microphone turns and two Claude processes.
3. **Speech** (`speech/serve.py`): mlx-audio with Whisper and Kokoro, called over HTTP by `bridge/speech.ts`.

**A guest's turn.** The page streams mic audio over its WebSocket. `Standby` in `bridge/speech.ts` listens for the wake word (`shared/wake.ts`), then `Listener` transcribes repeatedly and commits words once two passes agree. The text goes to the host Claude. Its streamed reply is cut into sentences (`bridge/sentences.ts`), each is voiced, and the page plays them in order. An interruption raises `epoch` in `bridge/index.ts`, and anything asynchronous that finds an old epoch must drop its result.

**Two Claudes** (`bridge/brain.ts`) are long-lived `claude -p` processes speaking stream-json, resumed from session files in `.state/`. *host* (`prompts/santa.md`) talks to guests; *elf* (`prompts/elf.md`) writes effects one job at a time, so the chat never waits. Guests talk to them, so they deliberately have no shell, files, user settings or CLAUDE.md, only the MCP tools in `bridge/tools.ts`, which the bridge serves itself. Tool calls from a turn that was cut off are refused in `bridge/index.ts`. Their hooks post to `/hook` and drive Santa's body language.

**The world** (`World` in `shared/types.ts`, `WorldStore` in `bridge/world.ts`) is lasting state: scene, mood, outfit, props, effects, Mrs. Claus. The bridge has the only true copy; the page mirrors it and diffs on arrival. Tools edit it with `world.change(group, fn)`, and one group (one guest request) is one undo step. Momentary things such as animations, gags and walks are messages (`ToPage`, `ToBridge`), not state.

**Who asked matters.** Santa's strolls and Mrs. Claus's visits start on the page (`src/roam.ts`, `src/missus.ts`) as requests that the bridge may refuse. They go through `wander()` and `dropBy()`, not `change()`, so undo ignores them. `strolled` and `missus` record whether it was a guest's choice; what guests chose is not undone by the characters themselves. Unprompted speech is quieter on purpose (`NEWS` and `HO` in `bridge/index.ts`).

**Elf effects** are untrusted code. They pass `bridge/check.ts` (an AST filter that resolves names by scope and adds loop guards and runtime checks on computed property names), then a rehearsal on the page (`src/effects.ts`, with the trimmed three.js from `shared/fence.ts`), then go live and are saved in `effects/`. The CSP in `vite.config.ts` blocks loading and fetching, but not navigation, so nothing that leads to `window` or `document` may get through. `scripts/checks.ts` holds the known escapes; add new ones there. The stage bounds in `src/effects.ts` are repeated in `prompts/elf.md`.

**Page components** are `createX()` factories that return an object with `dispose()`, usually with `update(dt, t)`. `src/main.ts` wires them together and has one `import.meta.hot.accept` line for each; Vite needs that exact text. A component without a line causes a full reload.

**Characters.** `createSanta(mrs)` in `src/santa.ts` builds both Santa and Mrs. Claus, so every clip must work for both. Clips are functions that bend a pose at time `t`. The elves and the reindeer have their own rig in `src/friends.ts`.

## Things that span files

- **A gag:** its name in `GAGS` (`shared/types.ts`), the movement in `src/santa.ts`, timing and props in `src/gags.ts`, noises in `src/silly.ts`, and the `gag` tool description.
- **A scene:** `SCENES` (and `HOMES` if it is one of Santa's own places) in `shared/types.ts`, a file in `src/backdrops/`, the map and hot-reload line in `src/main.ts`, `moodFor` in `bridge/world.ts`, and the `set_scene` description.
- **Someone who speaks:** the types in `shared/types.ts`, `VOICE` in `bridge/speech.ts`, `PITCH` in `src/sound.ts`, `NAMES` in `src/ui.ts`, a colour in `src/style.css`, their names in `shared/wake.ts` (the call and `question`) and in `PROMPT` in `bridge/speech.ts`, and `prompts/santa.md`.

## Constraints

- Models, textures and sound effects are made in code, and the CSP blocks anything remote except the YouTube player. Reuse `src/backdrops/kit.ts` and `src/fluff.ts` instead of adding asset files.
- The picture is capped at 30 fps and about 1200p because Whisper and Kokoro share the GPU. Pose tracking runs on the CPU for the same reason.
- Audio and camera pictures never leave the Mac. Claude only gets text, after the wake word or the button.
- Santa stays cute and family-friendly. Undressing stops at his underwear.
