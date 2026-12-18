// Records the player frame by frame to a 1080p H.264 MP4 with the soundtrack, plus a poster PNG.
// Usage (from a folder where `playwright` is installed):
//   node record.mjs <film.html> <workdir> <out.mp4> [--poster <seconds>]
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const fail = (message) => {
  console.error(message);
  process.exit(1);
};
const args = process.argv.slice(2);
const flag = args.indexOf('--poster');
const poster = flag >= 0 ? Number(args.splice(flag, 2)[1]) : 0;
const [htmlArg, workArg, outArg] = args;
if (!outArg || !Number.isFinite(poster)) fail('Usage: record.mjs <film.html> <workdir> <out.mp4> [--poster <seconds>]');
const wav = resolve(workArg, 'soundtrack.wav');
if (!existsSync(wav)) fail(`Missing ${wav}: run voice.mjs first.`);
let chromium;
try {
  ({ chromium } = createRequire(resolve('package.json'))('playwright'));
} catch {
  fail('Playwright not found here: run `npm i -D playwright && npx playwright install chromium` in this folder.');
}

const out = resolve(outArg);
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(pathToFileURL(resolve(htmlArg)).href + '#record');
  await page.waitForFunction(() => window.__film);
  if (errors.length) fail(`The page failed: ${errors.join('\n')}`);
  const { duration, fps, soundtrack } = await page.evaluate(() => window.__film);
  if (createHash('sha256').update(readFileSync(wav)).digest('hex') !== soundtrack)
    fail('The soundtrack is not the one this player was built from: run voice.mjs, then build.mjs again.');
  const frames = Math.ceil(duration * fps);
  const ffmpeg = spawn(
    'ffmpeg',
    ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-i', '-', '-i', wav,
     '-vf', 'scale=in_range=pc:out_range=tv,format=yuv420p',
     '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-color_range', 'tv',
     '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', out],
    { stdio: ['pipe', 'inherit', 'inherit'] },
  );
  let exited = false;
  const closed = once(ffmpeg, 'close').then(([code]) => ((exited = true), code));
  ffmpeg.stdin.on('error', () => {});
  for (let i = 0; i < frames && !exited; i++) {
    await page.evaluate((t) => window.__setTime(t), i / fps);
    const shot = await page.screenshot({ type: 'jpeg', quality: 92 });
    if (!ffmpeg.stdin.write(shot)) await Promise.race([once(ffmpeg.stdin, 'drain'), closed]);
    if (i % 300 === 0) console.log(`Recorded ${i} / ${frames}`);
  }
  if (exited) fail(`ffmpeg stopped before the last frame (exit ${await closed}); see its message above.`);
  ffmpeg.stdin.end();
  const code = await closed;
  if (code !== 0) fail(`ffmpeg exited with ${code}`);
  if (errors.length) fail(`The page failed while recording: ${errors.join('\n')}`);
  await page.evaluate((t) => window.__setTime(t), Math.min(poster, duration));
  await page.screenshot({ path: out.replace(/\.mp4$/, '') + '.png' });
  console.log(`Wrote ${out} (${duration.toFixed(2)} s, ${frames} frames)`);
} finally {
  await browser.close();
}
