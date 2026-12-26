# Talking Santa

A 3D Santa in the browser who listens, talks back in English or Mandarin, and rebuilds his world while you watch. Speech runs on this Mac. Claude Code is the brain, so it needs internet and a signed-in `claude`.

## Start the party

```sh
npm run fresh    # Santa forgets earlier chats, opening scene
npm run party    # carry on where you left off
```

Chrome opens at http://127.0.0.1:5173/. Click once to turn on the sound, and allow the mic.

## Talk to Santa

| | |
|---|---|
| Wake word | "Hey Santa, …" or "嘿，圣诞老人，……" |
| Keyboard | hold **Space**, or tap it and just talk |
| Controller | hold or tap **✕ ○ □ △** or **R2** |
| Typing | **/** |

Pressing the button while Santa talks cuts him off. The wake word pauses while he talks, so he can't wake himself.

| Key | Controller | |
|---|---|---|
| Z | D-pad left | undo |
| 1–8 | D-pad up, down | animations (up laughs, down dances) |
| M | Options | music |
| W | | wake word on or off |
| L | | hide the chat log |
| F | | full screen |

White words in the live transcript are settled: two passes in a row agreed on them. Gold words may still change.

While the wake word is on, the mic stays open and Whisper checks speech on this Mac. Audio never leaves the Mac. Claude gets text, and only after someone calls Santa or presses the button.

## First time

```sh
npm install
uv venv --python 3.12
uv pip install -r requirements.txt
```

The first start downloads about 2 GB of speech models into `.cache/`.

## How it fits together

- `src/` is the page (three.js). Each component swaps in place when you edit it.
- `bridge/` is one Node process that connects everything and owns the world, so a page reload loses nothing.
- `speech/serve.py` runs Whisper and Kokoro.
- `prompts/santa.md` talks to guests. `prompts/elf.md` writes new effects. Edit either one live.
- `effects/` keeps every effect the elves got working. Edit a file and it reloads on stage; ask Santa to bring one back by name.

Two headless Claudes run side by side, so Santa keeps chatting while the elf writes code. Neither has a shell or file tools. Elf code is filtered (`bridge/check.ts`), rehearsed out of view, and fenced in by a content security policy.

`SANTA_HOST_MODEL` and `SANTA_ELF_MODEL` change the models. `npm run check` runs the type and filter checks.

## Credits

three.js (MIT), mlx-audio (MIT), Kokoro-82M (Apache 2.0), Whisper (MIT), Nunito (OFL), Mountains of Christmas (Apache 2.0). Santa, the scenes and all sounds are made in code. The carols are in the public domain.
