# Talking Santa

A 3D Santa in the browser who listens, talks back in English or Mandarin, and rebuilds his world while you watch. Speech runs on this Mac. Claude Code is the brain, so it needs internet and a signed-in `claude`.

## Start the party

```sh
npm run fresh    # Santa forgets earlier chats, opening scene
npm run party    # carry on where you left off
```

Chrome opens at http://127.0.0.1:5173/. Click anywhere once to turn on the sound, and allow the mic. Cmd+R keeps the sound on. To never click at all, open the site settings from the icon left of the address and set Sound to Allow.

## Talk to Santa

| | |
|---|---|
| Wake word | "Hey Santa, …" (or Pip, Juniper, Comet, Mrs. Claus) or "嘿，圣诞老人，……" |
| Keyboard | hold **Space**, or tap it and just talk |
| Controller | hold or tap **✕ ○ □ △** or **R2** |
| Typing | **/** |

Pressing the button while Santa talks cuts him off. The wake word pauses while he talks, so he can't wake himself.

| Key | Controller | |
|---|---|---|
| Z | D-pad left | undo |
| 1–8 | D-pad up, down | animations (up laughs, down dances) |
| M | Options | music |
| − and + | | music volume |
| 9, 0 | | fireworks, confetti |
| W | | wake word on or off |
| L | | hide the chat log |
| G | | a random gag |
| C | | Santa copies you, on or off |
| R | | teach him a dance |
| V | | show the music player |
| F | | full screen |

White words in the live transcript are settled: two passes in a row agreed on them. Gold words may still change.

"Santa, stop" (or "圣诞老人，停") cuts him off while he talks or thinks, and his friends stop too. "Santa, stop the music" is a wish like any other. The name is needed, so his own voice can't set it off.

While the wake word is on, the mic stays open and Whisper checks speech on this Mac. Audio never leaves the Mac. Claude gets text, and only after someone calls Santa or presses the button. Anything said before "Hey Santa" is cut.

## Copying your moves

Santa can follow a guest through the webcam. "Santa, copy my moves" mirrors you live, "stop copying me" ends it. "Watch my dance, then do it yourself" counts down, watches for 7 seconds and dances it back twice. "Do that dance again" repeats it. Stand far enough back that your whole body shows.

The camera is only on while the stick figure is on screen, and it switches off by itself after 40 seconds with nobody in view. Pictures are read in the page's memory by [MediaPipe](https://ai.google.dev/edge/mediapipe) (Apache 2.0) and are never saved or sent. MediaPipe would normally report usage statistics to Google; `src/pose-worker.ts` and the page's security policy block that.

He also knows about 40 poses and dances, from the dab to the worm. Ask for one, or for a routine.

## Mrs. Claus

"Santa, invite Mrs. Claus" or "Hey Mrs. Claus" ("嘿，圣诞奶奶"). She stands at his side, answers in her own voice, dances with him, hugs, kisses or scolds him, and rolls her eyes at his farts. If guests invited her, she stays until someone asks her to leave. Every 6 to 10 minutes she may also drop in by herself for two to four minutes. She lives in `src/missus.ts` and shares Santa's bones and moves.

## Gags

"Santa, fart!" There are 24 gags with their own sounds and props: farts and a rocket fart, burps, sneezes, hiccups, a banana peel, a pie in the face, a spicy hotpot, a chicken that lays a golden egg, and more. He also strips to long johns or heart-print boxers when asked, and no further. The moves are in `src/santa.ts`, the props and timing in `src/gags.ts`, the noises in `src/silly.ts`. All the sounds are made in code.

## When nobody needs him

He stretches, checks his list, visits the tree and his friends, sometimes walks off screen, and lets out a ho ho ho every few minutes. Every 5 to 9 minutes he walks off and turns up somewhere else: mostly the village, the workshop, the toy factory or his castle at the North Pole, sometimes the beach, space or Shanghai. He remembers whether he wandered there or was asked to go. If guests took him to the beach, space or Shanghai, he stays until they say otherwise; his own places he keeps for at least ten minutes. Call him and he hurries back. "Santa, stop" also keeps the ho ho hos away for five minutes. It all lives in `src/roam.ts`.

## Pip, Juniper and Comet

Two elves and a reindeer live on stage. They wander, chat, nap, throw snowballs and hammer away while something is being built. Talk to them directly ("Hey Pip, what's your favourite snack?") or ask Santa: come here, wave, jump, dance, spin, laugh, sing, sleep, hug Santa, throw a snowball at Santa or at you, bring a present, ride the reindeer, fly (Comet), play chase, leave and come back. Clicking anyone gets an answer. In Mandarin they are 皮皮, 朱朱 and 小鹿. They live in `src/friends.ts`.

## Music

One YouTube video loops out of sight and gets quieter while anyone talks. **V** shows or hides the player. To change it, put another link at the top of `src/music.ts`; it swaps in without a reload. If YouTube can't play, Santa's own carols take over. YouTube's player talks to Google like any embedded video, and may show ads unless Chrome is signed in to Premium.

The picture is capped at 30 frames a second and about 1200p, so the speech models keep enough of the GPU.

## First time

You need a Mac with Apple silicon, Google Chrome, [Node](https://nodejs.org) 24 or newer, [uv](https://docs.astral.sh/uv/), and a recent [Claude Code](https://code.claude.com) that is signed in. Tested with Node 26 and Claude Code 2.1.358. The party uses your Claude plan.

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

Two headless Claudes run side by side, so Santa keeps chatting while the elf writes code. Neither has a shell or file tools.

### Is it safe?

Everything listens on this Mac only, and the bridge and the speech server turn other websites away. Guests still make a Claude write code that runs in the page. That code is filtered (`bridge/check.ts`), rehearsed out of view, and kept from loading or fetching anything from elsewhere by a content security policy. This is a careful filter, not a sandbox, so run it for friends and don't put it on the internet.

`npm run fresh` makes Santa forget. The old conversations stay on this Mac with your other Claude Code sessions, in the folders ending in `-state-host` and `-state-elf` in `~/.claude/projects/`.

### Settings

`SANTA_HOST_MODEL` and `SANTA_ELF_MODEL` change the models. `npm run check` runs the type and filter checks.

## Credits

MIT licensed, see `LICENSE`, except the pose model `public/pose/pose_landmarker_full.task`: that is Google's MediaPipe Pose Landmarker, under Apache 2.0 (`public/pose/LICENSE`).

three.js (MIT), MediaPipe (Apache 2.0), mlx-audio (MIT), Kokoro-82M (Apache 2.0), Whisper (MIT), Nunito (OFL), Mountains of Christmas (Apache 2.0). Santa, the scenes and all sounds are made in code. The carols are in the public domain.
