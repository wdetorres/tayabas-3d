// What stands beside the wide roads at the landmarks, as Street View shows it (June 2024): low walls, tubs, posts. The road itself, its kerbs, lamps and long walls
// are numbers in js/roads.js, js/verge.js and js/street.js.
import { W, height } from './world.js';
import { hex } from './kit.js';
import { Mason, LIME, TRIM, PAINT, SHEET } from './masonry.js';
import { along } from './verge.js';
import { sight, bar, soil, rnd } from './sights-lmbridges.js';
import { beside } from './sights-lmspans.js';

const CONCRETE = hex('#b4b0a4'), STEEL = hex('#a9adad'), RUST = hex('#8a4f3a'), GREY = hex('#8f9494');
const HERE = [-690, 0, 1130, Math.PI / 2], kerb = (id, s, e, off) => { const [x, z, dx, dz] = along(W.ways[id], s), w = e * (W.ways[id].hw + off); return [x - dz * w - HERE[0], z + dx * w - HERE[2]]; };      // heading east: local x and z are metres east and south of HERE
// a low wall on the ground through the points of a line
const low = (m, pts, h, t, col) => { for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = [pts[i], pts[i + 1]], u = soil(m, ...a), v = soil(m, ...b); m.along(a, b, l => { const P = (x, k, z) => [x, (x ? v : u) + k, z], q = t / 2; m.quad(P(0, -.6, q), P(l, -.6, q), P(l, h, q), P(0, h, q), col, LIME, .5); m.quad(P(l, -.6, -q), P(0, -.6, -q), P(0, h, -q), P(l, h, -q), col, LIME, .5); m.quad(P(0, h, q), P(l, h, q), P(l, h, -q), P(0, h, -q), col, LIME, .6); }); } };
const line = (id, s0, s1, e, off, step = 9) => Array.from({ length: Math.ceil((s1 - s0) / step) + 1 }, (_, i) => kerb(id, Math.min(s0 + i * step, s1), e, off));
const TUBS = [12, 18.2, 24, 30.4, 36, 42.3, 48];
// the open field before the city hall: a second low wall behind the grass strip, round tubs along the road that leads in, one post with floodlights
function* field(m) {
  m.age = .5; const S = { at: HERE }; low(m, [...line(2591, 1, 168, 1, 4.6, 6), ...line(2630, 24, 120, 1, 1.7, 6)], .32, .22, CONCRETE); yield;
  for (const s of TUBS) beside(m, S, 2630, s, 1, .1, () => m.lathe(0, -.1, 0, [[.36, 0], [.46, .1], [.5, .62], [.42, .62], [.38, .5], [.01, .48]], hex('#a8a498'), LIME, m.lo ? 7 : 14, .6)); yield;
  const y = soil(m, 6, 78); bar(m, [6, y - .3, 78], [6, y + 9, 78], .09, STEEL, PAINT, 7, .3); m.box(5.1, 6.9, y + 8.7, y + 8.8, 77.95, 78.05, STEEL, PAINT, .2, 'fblrtu'); for (const x of [5.3, 6.7]) m.box(x - .3, x + .3, y + 8.8, y + 9.3, 77.8, 78.1, hex('#5d6163'), PAINT, .2, 'fblrtu');
  // the bare corner north of the way in: a hut of old sheets, a fence of crooked sticks, a white board
  const h = soil(m, 34, -24); m.box(32.2, 35.8, h - .3, h + 2.1, -25.6, -22.6, GREY, SHEET, .7, 'fblr'); m.quad([31.8, h + 2.05, -22.2], [36.2, h + 2.05, -22.2], [36.2, h + 2.45, -26], [31.8, h + 2.45, -26], hex('#9a9f9d'), SHEET, .6); m.box(33, 33.8, h, h + 1.8, -22.6, -22.57, hex('#4d4a44'), PAINT, .4, 'f');
}
function* small(m) {
  const S = { at: HERE }; for (const id of [2591, 1479]) for (let s = 14; s < W.ways[id].len - 6; s += 31) beside(m, S, id, s, 1, .62, () => { for (const z of [-.32, .32]) m.box(-.55, .55, .1, .15, z - .035, z + .035, RUST, PAINT, .5, 'fblrt'); for (const x of [-.52, 0, .52]) m.box(x - .03, x + .03, .1, .15, -.32, .32, RUST, PAINT, .5, 'fblrt'); }); yield;
  for (let i = 0; i < 26; i++) { const x = 14 + i * 1.15, z = -29 + i * .32, y = soil(m, x, z), a = (rnd(i, 3) - .5) * .5; bar(m, [x, y - .2, z], [x + a, y + 1.1 + .4 * rnd(i, 4), z + a * .4], .03, hex('#8b7a63'), PAINT, 5, .6); if (i % 3 === 0) bar(m, [x, y + .8, z], [x + 3.4, soil(m, x + 3.4, z + .95) + .85, z + .95], .022, hex('#8b7a63'), PAINT, 4, .6); } yield;
  const y = soil(m, 20, -23); for (const x of [18.8, 21.2]) bar(m, [x, y - .2, -23], [x, y + 2.4, -23], .035, STEEL, PAINT, 6, .3); m.box(18.7, 21.3, y + 1.2, y + 2.4, -22.98, -22.94, hex('#e4e2da'), PAINT, .3, 'fblrtu');
}
export function cityroad() {
  HERE[1] = height(HERE[0], HERE[2]); for (const s of TUBS) { const [x, z] = kerb(2630, s, 1, .1); (W.beams ??= []).push([x + HERE[0], z + HERE[2], x + HERE[0], z + HERE[2] + .01, .45]); } return sight('cityroad', HERE, { stone: [field], small: [small] }, { size: 260 });
}
