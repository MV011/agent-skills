// Example theme: one world (client, cache, database) and a camera. Every value depends only on the frame.
import { P, R, T, along, camera, g, palette as c, pill, poly, rise, world } from 'film-kit';

const client = [360, 540];
const cache = [960, 540];
const db = [1560, 540];
const box = ([x, y], label, sub, shown, tone = c.ink) =>
  rise(R(x - 190, y - 110, 380, 220, { stroke: tone, sw: 4, r: 22 }) + T(x, y - 8, label, 44, c.ink, 720, 'middle') + T(x, y + 40, sub, 26, c.muted, 560, 'middle'), shown);
const packet = ([x, y], tone = c.accent) => R(x - 26, y - 18, 52, 36, { fill: tone, stroke: 'white', sw: 3, r: 7 });

export default function draw({ at, from }) {
  const cam = camera([
    [1, { x: 960, y: 560, z: 0.82 }],
    [from('miss', 0, 0.15), { x: 960, y: 560, z: 0.9 }],
    [from('next', 0, 0.15), { x: 960, y: 900, z: 0.9 }],
  ]);
  const hasCache = at('miss', 'cache', 0.12);
  const direct = [[client[0] + 190, 540], [db[0] - 190, 540]];
  const toCache = [[client[0] + 190, 540], [cache[0] - 190, 540]];
  const toDb = [[cache[0] + 190, 540], [db[0] - 190, 540]];
  const trip = at('slow', 'trip', 0.3);
  const ask = at('miss', 'ask', 0.2);
  const through = at('miss', 'through', 0.2);
  const hitAsk = at('hit', 'ask', 0.2);
  const hit = at('hit', 'hit', 0.15);
  let movers = '';
  if (trip > 0 && trip < 1) movers += packet(along([...direct, ...direct.slice().reverse()], trip));
  if (ask > 0 && ask < 1) movers += packet(along(toCache, ask));
  if (through > 0 && through < 1) movers += packet(along([...toDb, ...toDb.slice().reverse()], through));
  if (hitAsk > 0 && hitAsk < 1) movers += packet(along(toCache, hitAsk));
  if (hit > 0 && hit < 1) movers += packet(along(toCache.slice().reverse(), hit), c.good);

  const content =
    g(P(poly(direct), c.line, 6), 1 - hasCache) +
    g(P(poly(toCache), c.line, 6) + P(poly(toDb), c.line, 6), hasCache) +
    box(client, 'App', 'asks for data', at('slow', 'client', 0.1)) +
    box(db, 'Database', 'slow to answer', at('slow', 'db', 0.1)) +
    rise(T(960, 380, 'A slow round trip, every time', 40, c.warn, 700, 'middle'), at('slow', 'trip', 0.1, 0.3) * (1 - hasCache)) +
    box(cache, 'Cache', 'keeps answers', hasCache, c.accent) +
    g(pill(cache[0], 710, 'answer kept', c.good, c.goodSoft), at('miss', 'keep', 0.08)) +
    g(pill(db[0], 710, 'not asked', c.muted, '#f0f2f7'), at('hit', 'quiet', 0.08)) +
    g(R(db[0] - 190, 430, 380, 220, { fill: 'white', stroke: 'none' }), 0.55 * at('hit', 'quiet', 0.08)) +
    movers +
    rise(R(560, 860, 800, 160, { stroke: c.accent, sw: 3, r: 18, dash: '14 10' }) + T(960, 952, 'How long does an answer stay fresh?', 34, c.ink, 680, 'middle'), at('next', 'ttl', 0.1));
  return world(cam, content);
}
