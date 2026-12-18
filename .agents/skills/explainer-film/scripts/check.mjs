// Scans the whole film (header included) every 0.25 s for overlapping text and page errors, and saves frames to look at.
// Usage (from a folder where `playwright` is installed):
//   node check.mjs <film.html> [shots|overlap|both] [t1,t2,...]
// Frames go to a `frames/` folder beside the HTML. Times you pass are also added to the scan. Without times, shots are four frames per scene,
// the last at 99% of the scene. Exits 1 on a text clash or a page error.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [htmlArg, mode = 'both', timesArg] = process.argv.slice(2);
if (!htmlArg || !['shots', 'overlap', 'both'].includes(mode))
  throw new Error('Usage: check.mjs <film.html> [shots|overlap|both] [t1,t2]');
let chromium;
try {
  ({ chromium } = createRequire(resolve('package.json'))('playwright'));
} catch {
  throw new Error('Playwright not found here: run `npm i -D playwright && npx playwright install chromium` in this folder.');
}
const html = resolve(htmlArg);
const out = resolve(dirname(html), 'frames');
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const errors = [];
let clashes = 0;
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, offline: true });
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(pathToFileURL(html).href + '#record');
  await page.waitForFunction(() => window.__film).catch(() => errors.push('The player did not start.'));
  const { scenes, duration } = errors.length ? { scenes: [], duration: 0 } : await page.evaluate(() => window.__film);
  const times = timesArg
    ? timesArg.split(',').map((t) => (t.trim() ? Number(t) : NaN))
    : scenes.flatMap((s) => [0.12, 0.45, 0.75, 0.99].map((f) => s.start + s.seconds * f));
  const bad = times.filter((t) => !Number.isFinite(t) || t < 0 || t > duration);
  if (bad.length) throw new Error(`Times must be seconds from 0 to ${duration}: ${bad.join(', ')}`);
  if (mode !== 'shots' && scenes.length) {
    const issues = await page.evaluate(
      ({ scenes, duration, extra }) => {
        const found = new Map();
        const faint = (el) => {
          let o = 1;
          for (let e = el; e && e.id !== 'film'; e = e.parentElement) o *= Number(e.getAttribute('opacity') ?? 1);
          return o < 0.3;
        };
        const steps = [];
        for (let t = 0; t <= duration; t += 0.25) steps.push(t);
        for (const t of [...steps, ...extra]) {
          window.__setTime(t);
          const scene = scenes.findLast((s) => s.start <= t) ?? scenes[0];
          const boxes = [...document.querySelectorAll('#film text')]
            .filter((el) => !faint(el))
            .map((el) => {
              const b = el.getBoundingClientRect();
              const r = { left: b.left, right: b.right, top: b.top, bottom: b.bottom, height: b.height };
              // Text inside a clipped group (film-kit's world) is only visible within the clip.
              const clip = el.closest('[clip-path]')?.getAttribute('clip-path')?.match(/url\(#([^)]+)\)/)?.[1];
              const box = clip && document.getElementById(clip)?.firstElementChild?.getBoundingClientRect();
              if (box) {
                r.left = Math.max(r.left, box.left);
                r.right = Math.min(r.right, box.right);
                r.top = Math.max(r.top, box.top);
                r.bottom = Math.min(r.bottom, box.bottom);
              }
              return { r, s: el.textContent };
            })
            .filter(({ r }) => r.right - r.left > 4 && r.bottom - r.top > 9);
          for (let i = 0; i < boxes.length; i++)
            for (let j = i + 1; j < boxes.length; j++) {
              const a = boxes[i];
              const b = boxes[j];
              if (
                a.r.left < b.r.right - 2 &&
                a.r.right > b.r.left + 2 &&
                a.r.top < b.r.bottom - 2 - a.r.height * 0.18 &&
                a.r.bottom > b.r.top + 2 + b.r.height * 0.18
              ) {
                const k = `${scene.id} clash "${a.s}" / "${b.s}"`;
                if (!found.has(k)) found.set(k, t.toFixed(2));
              }
            }
        }
        return [...found].map(([k, t]) => `${k} (first at ${t}s)`);
      },
      { scenes, duration, extra: timesArg ? times : [] },
    );
    clashes = issues.length;
    console.log(issues.length ? issues.join('\n') : 'No text clashes.');
  }
  if (mode !== 'overlap')
    for (const t of times) {
      await page.evaluate((t) => window.__setTime(t), t);
      const scene = scenes.findLast((s) => s.start <= t) ?? scenes[0];
      const name = `${String(Math.round(t * 100)).padStart(5, '0')}-${scene.id}.png`;
      await page.screenshot({ path: resolve(out, name) });
      console.log(name);
    }
  console.log(JSON.stringify({ errors }));
} finally {
  await browser.close();
}
if (clashes || errors.length) process.exitCode = 1;
