// Drawing helpers for film themes. Themes import them as `film-kit`; everything returns SVG text.
export const port = { x: 0, y: 124, w: 1920, h: 826, cx: 960, cy: 537 };
export const palette = {
  bg: '#f8f9fa',
  ink: '#17191e',
  muted: '#5c636e',
  line: '#dcdfe5',
  accent: '#0f766e',
  accentSoft: '#e3f3f1',
  good: '#2f7d32',
  goodSoft: '#e7f4e8',
  warn: '#a15c07',
  warnSoft: '#fcf1df',
  bad: '#b3261e',
};
export const mono = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

export const clamp = (v) => Math.max(0, Math.min(1, v));
export const smooth = (v) => clamp(v) ** 2 * (3 - 2 * clamp(v));
export const lerp = (a, b, p) => a + (b - a) * p;
export const n = (v) => Math.round(v * 100) / 100;
export const esc = (s) =>
  String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

/** A group; skipped when invisible. */
export const g = (content, opacity = 1, transform = '') =>
  opacity <= 0.003 || !content
    ? ''
    : `<g${opacity < 0.997 ? ` opacity="${n(clamp(opacity))}"` : ''}${transform ? ` transform="${transform}"` : ''}>${content}</g>`;
export const move = (x, y, s = 1) => `translate(${n(x)} ${n(y)})${s === 1 ? '' : ` scale(${n(s)})`}`;
/** Fades in while sliding up `d` units. */
export const rise = (content, p, d = 28) => g(content, p, `translate(0 ${n(d * (1 - p))})`);

export function T(x, y, label, size = 28, fill = palette.ink, weight = 560, anchor = 'start', family = '') {
  return `<text x="${n(x)}" y="${n(y)}" fill="${fill}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}"${family ? ` font-family="${family}"` : ''} letter-spacing="${size >= 60 ? -1.2 : -0.2}">${esc(label)}</text>`;
}
export const R = (x, y, w, h, o = {}) =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${o.r ?? 14}" fill="${o.fill ?? 'white'}" stroke="${o.stroke ?? palette.line}" stroke-width="${o.sw ?? 2}"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}/>`;
export const C = (x, y, r, fill = palette.accent, stroke = 'none', sw = 0) =>
  `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
/** A stroked path; `p` draws the first fraction of it. */
export const P = (d, stroke = palette.accent, sw = 6, p = 1, dash = '') =>
  p <= 0
    ? ''
    : `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"${
        p < 1 ? ` pathLength="1" stroke-dasharray="${n(clamp(p))} 2"` : dash ? ` stroke-dasharray="${dash}"` : ''
      }/>`;
export const poly = (pts) => 'M' + pts.map(([x, y]) => `${n(x)} ${n(y)}`).join('L');
/** The point a fraction `p` of the way along a polyline. */
export function along(pts, p) {
  const segs = pts.slice(1).map(([x, y], i) => Math.hypot(x - pts[i][0], y - pts[i][1]));
  let left = clamp(p) * segs.reduce((a, b) => a + b, 0);
  for (let i = 0; i < segs.length; i++) {
    if (left <= segs[i] || i === segs.length - 1) {
      const k = segs[i] ? Math.min(1, left / segs[i]) : 0;
      return [lerp(pts[i][0], pts[i + 1][0], k), lerp(pts[i][1], pts[i + 1][1], k)];
    }
    left -= segs[i];
  }
  return pts[0];
}
/** A small pill label centred on (cx, cy). */
export function pill(cx, cy, label, tone = palette.accent, fill = palette.accentSoft, size = 24) {
  const w = String(label).length * size * 0.56 + 34;
  return (
    R(cx - w / 2, cy - size * 0.92, w, size * 1.84, { fill, stroke: tone, r: size * 0.92 }) +
    T(cx, cy + size * 0.35, label, size, tone, 680, 'middle')
  );
}

/** Folds camera keys `[progress, {x, y, z}]` in order; zoom blends geometrically. */
export function camera(keys) {
  let cam = keys[0][1];
  for (const [p, v] of keys)
    if (p > 0) cam = { x: lerp(cam.x, v.x, p), y: lerp(cam.y, v.y, p), z: cam.z * (v.z / cam.z) ** p };
  return cam;
}
/** World content seen through the camera, clipped to the picture area. */
export function world(cam, content) {
  return (
    `<defs><clipPath id="kit-port"><rect x="${port.x}" y="${port.y}" width="${port.w}" height="${port.h}"/></clipPath></defs>` +
    `<g clip-path="url(#kit-port)"><g transform="translate(${port.cx} ${port.cy}) scale(${cam.z.toFixed(5)}) translate(${n(-cam.x)} ${n(-cam.y)})">${content}</g></g>`
  );
}
