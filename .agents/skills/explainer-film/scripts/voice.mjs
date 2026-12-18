// Voices each scene, then writes timeline.json and the soundtrack, and prints each take's pauses.
// Usage: node voice.mjs <script.json> <workdir> [--tts '<command>']
// The command gets {text} (a file holding the narration) and {out} (the audio file to write,
// any format ffmpeg reads). It also comes from $FILM_TTS. Takes are cached by command and text,
// so only new or changed narration is voiced again.
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const FPS = 30;
const fail = (message) => {
  console.error(message);
  process.exit(1);
};
const args = process.argv.slice(2);
const flag = args.indexOf('--tts');
const tts = flag >= 0 ? args.splice(flag, 2)[1] : process.env.FILM_TTS;
const [scriptPath, workArg] = args;
if (!scriptPath || !workArg || !tts) fail("Usage: voice.mjs <script.json> <workdir> --tts '<command with {text} and {out}>'");
if (!tts.includes('{text}') || !tts.includes('{out}')) fail('The TTS command needs both {text} and {out}.');

const script = JSON.parse(readFileSync(scriptPath, 'utf8'));
const ids = new Set();
for (const s of script.scenes ?? []) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s.id ?? '')) fail(`Scene id must be lower-case words with hyphens: ${s.id}`);
  if (ids.has(s.id)) fail(`Duplicate scene id: ${s.id}`);
  ids.add(s.id);
  if (typeof s.narration !== 'string' || !s.narration.trim()) fail(`Scene ${s.id} has no narration.`);
  if (s.hold !== undefined && !(typeof s.hold === 'number' && s.hold >= 0 && s.hold <= 10))
    fail(`Scene ${s.id}: hold must be a number of seconds from 0 to 10.`);
  for (const [cue, v] of Object.entries(s.cues ?? {}))
    if (!(typeof v === 'number' && v >= 0 && v <= 1)) fail(`Cue ${s.id}.${cue} must be a fraction from 0 to 1.`);
}
if (!ids.size) fail('The script has no scenes.');

const work = resolve(workArg);
const temps = new Set();
process.on('exit', () => temps.forEach((dir) => rmSync(dir, { recursive: true, force: true })));
mkdirSync(resolve(work, 'takes'), { recursive: true });
const run = (cmd, argv) => {
  const r = spawnSync(cmd, argv, { encoding: 'utf8' });
  if (r.error) fail(`Could not run ${cmd}: ${r.error.message}`);
  if (r.status !== 0) fail(`${cmd} failed:\n${r.stderr}`);
  return r;
};
const quote = (s) => `'${s.replaceAll("'", `'\\''`)}'`;
const seconds = (file) =>
  Number(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).stdout.trim());

let start = 0;
const scenes = [];
for (const s of script.scenes) {
  const key = createHash('sha256').update(`${tts}\n${s.narration.trim()}`).digest('hex').slice(0, 12);
  const take = resolve(work, 'takes', `${s.id}-${key}.wav`);
  if (!existsSync(take)) {
    console.log(`Voicing ${s.id}`);
    // A fresh folder per take, so a command that writes nothing can't reuse an older file.
    const tmp = mkdtempSync(resolve(work, 'takes', `${s.id}-`));
    temps.add(tmp);
    const text = resolve(tmp, 'narration.txt');
    const raw = resolve(tmp, 'audio');
    writeFileSync(text, s.narration.trim() + '\n');
    const paths = { text: quote(text), out: quote(raw) };
    try {
      execFileSync('/bin/sh', ['-c', tts.replace(/\{(text|out)\}/g, (_, name) => paths[name])], {
        stdio: ['ignore', 'inherit', 'inherit'],
      });
    } catch {
      fail(`The TTS command failed for scene ${s.id}.`);
    }
    if (!existsSync(raw)) fail(`The TTS command wrote no audio for scene ${s.id}.`);
    run('ffmpeg', ['-v', 'error', '-y', '-i', raw, '-ac', '1', '-ar', '48000', '-f', 'wav', `${tmp}/take.wav`]);
    renameSync(`${tmp}/take.wav`, take);
  }
  const clip = seconds(take);
  if (!(clip > 0)) fail(`Take for ${s.id} has no length.`);
  const hold = s.hold ?? 0.32;
  const end = start + clip + hold;
  scenes.push({ id: s.id, act: s.act ?? '', narration: s.narration.trim(), cues: s.cues ?? {}, hold, start, seconds: clip, end, take });
  // The next scene starts on a frame boundary.
  start = Math.ceil(end * FPS - 1e-6) / FPS;

  const quiet = run('ffmpeg', ['-hide_banner', '-i', take, '-af', 'silencedetect=noise=-38dB:d=0.18', '-f', 'null', '-']);
  const starts = [...quiet.stderr.matchAll(/silence_start: ([\d.]+)/g)].map((m) => +m[1]);
  const ends = [...quiet.stderr.matchAll(/silence_end: ([\d.]+)/g)].map((m) => +m[1]);
  const f = (t) => (t / clip).toFixed(3);
  console.log(`  ${s.id} ${clip.toFixed(2)}s pauses: ${starts.map((t, k) => `${f(t)}-${f(ends[k] ?? clip)}`).join('  ') || 'none'}`);
}
const duration = scenes.at(-1).end;

// Soundtrack: each take padded to the start of the next scene, then joined.
const inputs = scenes.flatMap((s) => ['-i', s.take]);
const pads = scenes.map((s, i) => {
  const next = i + 1 < scenes.length ? scenes[i + 1].start : duration;
  return `[${i}:a]apad=whole_dur=${(next - s.start).toFixed(4)}[a${i}]`;
});
const graph = `${pads.join(';')};${scenes.map((_, i) => `[a${i}]`).join('')}concat=n=${scenes.length}:v=0:a=1[out]`;
run('ffmpeg', ['-v', 'error', '-y', ...inputs, '-filter_complex', graph, '-map', '[out]', '-ar', '48000', resolve(work, 'soundtrack.wav')]);
run('ffmpeg', ['-v', 'error', '-y', '-i', resolve(work, 'soundtrack.wav'), '-c:a', 'libmp3lame', '-b:a', '128k', resolve(work, 'soundtrack.mp3')]);

const soundtrack = createHash('sha256').update(readFileSync(resolve(work, 'soundtrack.wav'))).digest('hex');
writeFileSync(
  resolve(work, 'timeline.json'),
  JSON.stringify({ title: script.title ?? '', fps: FPS, duration, soundtrack, scenes: scenes.map(({ take, ...s }) => s) }, null, 2),
);
console.log(`${duration.toFixed(2)} s in ${scenes.length} scenes. Wrote ${resolve(work, 'timeline.json')}`);
