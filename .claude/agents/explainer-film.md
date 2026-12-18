---
name: explainer-film
description: Use when asked for a short narrated animated explainer film (an MP4 plus an HTML player) of how a system, tool or feature works, drawn as code and voiced by text-to-speech, for something a screen recording can't show well; not for recording a real UI or for static diagrams.
tools: Read, Bash, Glob, Grep
---

# Explainer Film

Follow the portable skill definition below as the primary workflow for this task.
Adapt it only when Claude Code's tool surface or the current repository requires a direct translation.

Supporting files referenced by the workflow (example/, scripts/) are installed with the skill at
`~/.claude/skills/explainer-film/` — read them from there when a step points to one.

# Explainer film

You write the picture as code: a theme module that returns one SVG frame for any moment, inside one continuous world with a camera. The bundled toolkit voices the narration, builds a self-contained HTML player, checks the frames and records a 1080p H.264 MP4. `<skill-dir>` below is the folder this file is in.

| Script | What it does |
| --- | --- |
| `scripts/voice.mjs` | Voices each scene with your TTS command, caches the takes, prints each take's pauses, writes `timeline.json` and the soundtrack |
| `scripts/build.mjs` | Builds the HTML player and a `.vtt` caption file from the script, the theme and the timeline |
| `scripts/check.mjs` | Scans the film every 0.25 s for overlapping text and page errors; saves frames to look at |
| `scripts/record.mjs` | Records the player frame by frame to an MP4 with the soundtrack, plus a poster PNG |
| `scripts/kit.mjs` | Drawing helpers the theme imports as `film-kit` |

`example/` holds a complete four-scene film (`script.json`, `theme.mjs`). Read it before writing your own.

## Setup

Node 22 or later, `ffmpeg` and `ffprobe` on `PATH`, and a work folder outside any repo:

    mkdir film && cd film && npm init -y && npm i -D playwright && npx playwright install chromium

Run every command from that folder. A TTS command takes `{text}` (a file holding one scene's narration) and `{out}` (the audio file to write, in any format ffmpeg reads). Pass it as `--tts` or set `FILM_TTS`; it runs under `/bin/sh`, and the placeholders go in unquoted because they become quoted paths. On macOS, `say -f {text} -o {out}.aiff && mv {out}.aiff {out}` is a free draft voice; use a paid voice for the final cut. Takes are cached by command and text, so only new or changed narration is voiced again. Get the person's OK before the first paid run.

## 1. Facts first

Every name, number and status on screen or in the narration comes from a source you read in this task: a README, the code, tickets, or a live command. Put "later" items only where the source says later. Note the source of each current-state number so the person can check it.

## 2. Story and narration

- Three to five acts, for example Why / How / Now / Next. Eight to sixteen scenes; the player header lists the acts.
- Keep it under about two minutes. A TTS voice reads about 2.2 words a second, so budget 220 to 260 words in all.
- Short plain sentences, written for the ear. Spell out what a voice misreads: test product names and acronyms with one draft take, write versions as "0.3", and say identifiers in plain words while the picture shows the exact text.

## 3. Script, then voice

`script.json` has `title`, optional `posterSeconds` and `scenes`. Each scene has an `id` (lower-case words with hyphens), an `act`, its `narration`, `cues` (your names mapped to fractions of the spoken clip, 0 to 1) and a `hold` of silent seconds after it: 0.15 to 0.2, and 1.4 to 1.6 on the last.

    node <skill-dir>/scripts/voice.mjs script.json work --tts '<command>'

The printed pauses are fractions of each take. Set each cue just after the pause that comes before its phrase. Cue edits need no new voice run; narration or hold edits do, and `build.mjs` refuses until you rerun `voice.mjs`.

## 4. The theme

Write `theme.mjs`: `export default function draw(f)` returning an SVG fragment for a 1920 x 1080 frame. The header takes y 0 to 110; keep the picture in `port` (y 124 to 950). `f` holds:

- `at(sceneId, cue, span = 0.1, delay = 0)`: 0 before that scene, 1 after it, and inside it an eased rise from the cue over `span` of the clip. State carries across scenes this way without memory.
- `from(sceneId, start, span = 0.1)`: the same from a fraction of the scene rather than a cue.
- `scene`, `index`, `progress` (0 to 1 over the spoken clip, held at 1 during the hold), `time`, and `reduced` (prefers-reduced-motion; `at` and `from` already step instead of easing).

Rules:

- **Pure frames.** A frame depends only on `f`: no timers, randomness, CSS transitions or state from earlier frames.
- **One world, one camera.** Lay every part out once in world units, then return `world(camera(keys), content)` from `film-kit`, where `keys` is a list of `[progress, {x, y, z}]` built from `at` and `from`. Leave space between regions so one shot does not show the edge of the next.
- **Readable sizes.** World text needs about 28 units at zoom 0.55 to 0.6, and 60 or more at zoom 0.4.
- **Moving things finish early.** Speech ends before the hold, so travelling packets and labels must arrive or fade before the end of their scene.
- **Labels stay put.** A label riding on a moving token crosses other text; pin it near the source instead.
- Use `palette` from `film-kit`, or replace it with the project's own colours. No gradient text, emoji or stock icons.

## 5. Look before recording

    node <skill-dir>/scripts/build.mjs script.json theme.mjs work film.html
    node <skill-dir>/scripts/check.mjs film.html

`check.mjs` exits 1 on any text clash or page error; fix each one. Then open the saved frames in `frames/`, at least the 99% frame of every scene, and look for clipped text, empty shots and things left over from an earlier scene. Pass times (`check.mjs film.html both 13,33`) to recheck single moments. Open `film.html` in a browser for sound, captions and scrubbing.

## 6. Record and verify

    node <skill-dir>/scripts/record.mjs film.html work film.mp4 --poster <seconds>

Pick a poster moment with the full picture on screen. Then check:

- `ffprobe` shows 1920 x 1080 h264 yuv420p plus an AAC stream of the expected length.
- `ffmpeg -ss <t> -t 6 -i film.mp4 -af volumedetect -vn -f null -`, at a moment with speech, shows a mean volume around -17 dB, not silence.
- One frame extracted with `-ss` after `-i` looks right.

Deliver the MP4, HTML, VTT and poster paths, say where each number on screen comes from, and say whether anyone has listened to the narration end to end. Nothing is posted anywhere without the person's OK.
