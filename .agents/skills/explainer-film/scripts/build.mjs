// Builds a self-contained HTML player (and a .vtt captions file beside it) from the script,
// the theme module and the timeline that voice.mjs wrote.
// Usage: node build.mjs <script.json> <theme.mjs> <workdir> <out.html>
// Cues and acts come from the script, timing from the timeline, so cue edits need no new voice run.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const fail = (message) => {
  console.error(message);
  process.exit(1);
};
const [scriptPath, themePath, workArg, outArg] = process.argv.slice(2);
if (!outArg) fail('Usage: build.mjs <script.json> <theme.mjs> <workdir> <out.html>');
const work = resolve(workArg);
for (const f of ['timeline.json', 'soundtrack.mp3'])
  if (!existsSync(resolve(work, f))) fail(`Missing ${resolve(work, f)}: run voice.mjs first.`);
const script = JSON.parse(readFileSync(scriptPath, 'utf8'));
const timeline = JSON.parse(readFileSync(resolve(work, 'timeline.json'), 'utf8'));
const order = (list) => list.map((s) => s.id).join('\n');
if (order(script.scenes) !== order(timeline.scenes))
  fail('The scenes were added, removed or reordered since they were voiced: run voice.mjs again.');
const scenes = timeline.scenes.map((t, i) => {
  const s = script.scenes[i];
  if (s.narration.trim() !== t.narration || (s.hold ?? 0.32) !== t.hold)
    fail(`Scene ${t.id} changed since it was voiced: run voice.mjs again.`);
  for (const [cue, v] of Object.entries(s.cues ?? {}))
    if (!(typeof v === 'number' && v >= 0 && v <= 1)) fail(`Cue ${t.id}.${cue} must be a fraction from 0 to 1.`);
  return { ...t, act: s.act ?? '', cues: s.cues ?? {} };
});
const film = { title: script.title ?? '', duration: timeline.duration, fps: timeline.fps, soundtrack: timeline.soundtrack, scenes };

const b64 = (s) => Buffer.from(s).toString('base64');
const kit = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'kit.mjs'), 'utf8');
const theme = readFileSync(themePath, 'utf8');
const audio = readFileSync(resolve(work, 'soundtrack.mp3')).toString('base64');
const esc = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

const runtime = `
import draw from 'film-theme';
import { palette, clamp, smooth, esc } from 'film-kit';
const film = ${JSON.stringify(film).replaceAll('<', '\\u003c')};
const svg = document.getElementById('film');
const caption = document.getElementById('caption');
const record = location.hash === '#record';
const reduced = !record && matchMedia('(prefers-reduced-motion: reduce)').matches;
if (record) document.body.classList.add('record');
const acts = [...new Set(film.scenes.map((s) => s.act).filter(Boolean))];
const actX = [];
{ let x = 1824; for (let i = acts.length - 1; i >= 0; i--) { actX[i] = x - acts[i].length * 8.6; x -= acts[i].length * 17.2 + 52; } }
const ease = (v) => (reduced ? (v > 0 ? 1 : 0) : smooth(v));
function render(t) {
  t = Math.max(0, Math.min(film.duration, t));
  let index = 0;
  while (index + 1 < film.scenes.length && film.scenes[index + 1].start <= t) index++;
  const scene = film.scenes[index];
  const progress = clamp((t - scene.start) / scene.seconds);
  const position = (id) => {
    const i = film.scenes.findIndex((s) => s.id === id);
    if (i < 0) throw new Error('Unknown scene ' + id);
    return i;
  };
  const from = (id, start, span = 0.1) => {
    const i = position(id);
    return i < index ? 1 : i > index ? 0 : ease((progress - start) / span);
  };
  const at = (id, cue, span = 0.1, delay = 0) => {
    const i = position(id);
    if (i !== index) return i < index ? 1 : 0;
    if (!(cue in scene.cues)) throw new Error('Unknown cue ' + id + '.' + cue);
    return from(id, scene.cues[cue] + delay, span);
  };
  const body = draw({ scene, index, scenes: film.scenes, progress, time: t, reduced, at, from });
  const head =
    '<rect width="1920" height="1080" fill="' + palette.bg + '"/>' +
    '<text x="96" y="78" font-size="34" font-weight="650" fill="' + palette.ink + '">' + esc(film.title) + '</text>' +
    acts.map((a, i) => {
      const on = a === scene.act;
      return '<text x="' + actX[i] + '" y="78" font-size="30" text-anchor="middle" font-weight="' + (on ? 700 : 520) + '" fill="' + (on ? palette.accent : palette.muted) + '">' + esc(a) + '</text>' +
        (on ? '<rect x="' + (actX[i] - a.length * 8.6) + '" y="94" width="' + a.length * 17.2 + '" height="4" rx="2" fill="' + palette.accent + '"/>' : '');
    }).join('');
  svg.innerHTML = '<g id="chrome">' + head + '</g><g id="scene">' + body + '</g>';
  if (caption.textContent !== scene.narration) caption.textContent = scene.narration;
  return { scene: scene.id, progress };
}
window.__film = film;
window.__setTime = render;
render(${Number(script.posterSeconds ?? 0)});
const audio = document.getElementById('audio');
const seek = document.getElementById('seek');
const play = document.getElementById('play');
seek.max = film.duration;
const tick = () => { render(audio.currentTime); seek.value = audio.currentTime; if (!audio.paused) requestAnimationFrame(tick); };
play.onclick = () => (audio.paused ? audio.play().then(tick) : audio.pause());
audio.onpause = () => (play.textContent = 'Play');
audio.onplay = () => (play.textContent = 'Pause');
seek.oninput = () => { audio.currentTime = Number(seek.value); render(audio.currentTime); };
`;

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(film.title)}</title>
<script type="importmap">${JSON.stringify({ imports: { 'film-kit': `data:text/javascript;base64,${b64(kit)}`, 'film-theme': `data:text/javascript;base64,${b64(theme)}` } })}</script>
<style>
body{margin:0;background:#eceef1;font-family:Inter,ui-sans-serif,system-ui,sans-serif;color:#17191e}
#stage{max-width:1280px;margin:24px auto 0}
#film{display:block;width:100%;height:auto;background:#f8f9fa;border-radius:12px}
#film text{font-family:Inter,ui-sans-serif,system-ui,sans-serif}
#controls{max-width:1280px;margin:12px auto;display:flex;gap:12px;align-items:center}
#controls input{flex:1}
#controls button{font:inherit;padding:8px 18px;border-radius:8px;border:1px solid #b9bfc8;background:white;cursor:pointer}
#controls button:focus-visible,#controls input:focus-visible{outline:3px solid #0f766e;outline-offset:2px}
#caption{max-width:1280px;margin:0 auto 24px;font-size:18px;line-height:1.5}
body.record{background:#f8f9fa}
body.record #stage{max-width:none;width:1920px;height:1080px;margin:0}
body.record #film{width:1920px;height:1080px;border-radius:0}
body.record #controls,body.record #caption{display:none}
</style></head>
<body>
<div id="stage"><svg id="film" viewBox="0 0 1920 1080" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(film.title)}"></svg></div>
<div id="controls"><button id="play" type="button">Play</button><input id="seek" type="range" min="0" step="0.01" value="0" aria-label="Position"></div>
<p id="caption" aria-live="polite"></p>
<audio id="audio" preload="auto" src="data:audio/mpeg;base64,${audio}"></audio>
<script type="module">${runtime}</script>
</body></html>
`;
const out = resolve(outArg);
writeFileSync(out, html);
const stamp = (t) => new Date(t * 1000).toISOString().slice(11, 23);
const vtt = ['WEBVTT', ...scenes.map((s) => `${stamp(s.start)} --> ${stamp(s.start + s.seconds)}\n${s.narration}`)].join('\n\n') + '\n';
writeFileSync(out.replace(/\.html$/, '') + '.vtt', vtt);
console.log(`Wrote ${out} (${film.duration.toFixed(2)} s)`);
