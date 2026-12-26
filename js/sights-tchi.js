// Across C. M. Recto Street from the Tayabas Community Hospital, after street views of May 2024 and the satellite picture of 2026: the white house with the horseshoes and its tower,
// the house with two brown gables and the roller gate, the waiting shed, the tricycle terminal under the mango trees, the open lot at the corner. js/world.js has the walls that stop a vehicle, in the same axes.
import * as THREE from 'three';
import { W, height } from './world.js';
import { hex } from './kit.js';
import { TRIM, PAINT, SHEET, DARK, LIME, PAVE, opening } from './masonry.js';
import { sight, lerp, shade, times, soil, bar, tube, text, carpet, IRON, WHITE } from './sights-lmtown.js';

const { sin, cos, PI } = Math, YAW = Math.atan2(-.79, .61), PURE = hex('#eceae3'), RED = hex('#9a4a35'), TILE = hex('#a34f3a'), CREAM = hex('#d9c9a2'), GATE = hex('#e9ebec'), BLACK = hex('#26262a'), BROWN = hex('#6e4531'), PANEL = hex('#80604c'), GREY = hex('#a7a49b'), NIGHT = [DARK, [30, 30, 32], .1];
const at = (ox, oz) => (x, z) => [ox - .79 * x + .61 * z, oz - .61 * x - .79 * z], A = [644.52, 584.88], B = [622.39, 559.96], C = [607, 546], wa = at(...A), wb = at(...B), wc = at(...C);
const block = (m, x0, x1, y0, y1, z0, z1, c, f = 'fblr', t = PAINT) => m.box(x0, x1, y0, y1, z0, z1, c, t, .3, f);
const pipe = (m, P, col, r, n) => tube(m, P.map(p => [...p, r]), col, { n });
// a strip of red tiles leaning on a wall: from z0 at the height y1 down to z1 at y0, with a white board under its edge
function awning(m, x0, x1, y0, y1, z0, z1) {
  m.twice(() => m.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z0], [x0, y1, z0], TILE, SHEET, .3)); if (!m.lo) for (let x = x0 + .1; x < x1; x += .2) pipe(m, [[x, y1 + .01, z0], [x, y0 + .02, z1 + .03]], shade(TILE, 1.08), .045, 5);
  for (const x of [x0, x1]) m.quad([x, y0 - .12, z1], [x, y0 - .12, z0], [x, y1, z0], [x, y0, z1], PURE, PAINT, .2), m.quad([x, y0 - .12, z0], [x, y0 - .12, z1], [x, y0, z1], [x, y1, z0], PURE, PAINT, .2); m.box(x0, x1, y0 - .16, y0 - .01, z1 - .05, z1, PURE, PAINT, .3, 'fbtulr');
}
const shoe = (m, x, y, z, r) => { if (m.lo) return; const P = times(15, i => { const a = -2.5 + 5 * i / 14; return [x + sin(a) * r * .8, y + cos(a) * r, z]; }); pipe(m, P, RED, r * .17, 6); };
const pillar = (m, x, z, y, h, w = .2) => { m.box(x - w, x + w, y - .4, y + h, z - w, z + w, CREAM, PAINT, .35, 'fblr'); m.box(x - w - .06, x + w + .06, y + h, y + h + .1, z - w - .06, z + w + .06, CREAM, TRIM, .3, 'fblrtu'); m.box(x - w * .7, x + w * .7, y + h + .1, y + h + .2, z - w * .7, z + w * .7, CREAM, TRIM, .3, 'fblrt'); };
const rail = (m, x0, x1, y, h, z) => { m.box(x0, x1, y + .05, y + .09, z - .02, z + .02, BLACK, PAINT, .1, 'fbtu'); m.box(x0, x1, y + h - .16, y + h - .12, z - .02, z + .02, BLACK, PAINT, .1, 'fbtu'); if (!m.lo) for (let x = x0 + .07; x < x1; x += .13) bar(m, [x, y, z], [x, y + h, z], .016, BLACK); };
// white double gate in a black frame, its top bent up to the middle
function leaves2(m, x0, x1, y, h, rise, z) {
  const n = m.lo ? 2 : 12, top = x => y + h + rise * sin((x - x0) / (x1 - x0) * PI); m.twice(() => { for (let i = 0; i < n; i++) { const a = lerp(x0, x1, i / n), b = lerp(x0, x1, (i + 1) / n); m.quad([a, y + .08, z], [b, y + .08, z], [b, top(b), z], [a, top(a), z], GATE, PAINT, .15); } });
  if (m.lo) return; pipe(m, times(13, i => { const x = lerp(x0, x1, i / 12); return [x, top(x), z]; }), BLACK, .035, 6); for (const x of [x0 + .03, (x0 + x1) / 2 - .04, (x0 + x1) / 2 + .04, x1 - .03]) m.box(x - .03, x + .03, y + .05, top(x), z - .03, z + .03, BLACK, PAINT, .1, 'fblr'); for (const v of [.08, .95]) m.box(x0, x1, y + v, y + v + .05, z - .03, z + .03, BLACK, PAINT, .1, 'fbtu');
}

function* horseshoeHouse(m) {
  const y = soil(m, 4, 1), L = -2, R = 10.9, top = x => y + 4.12 + (x > .8 && x < 5.2 ? .7 * sin((x - .8) / 4.4 * PI) ** .8 : 0);
  // body, its tiled roof behind the parapet, and the front wall with the curved gable
  block(m, L, R, y - .5, y + 3.6, -14, -.2, PURE, 'blr'); m.hip([[L - .3, -.3], [R + .3, -.3], [R + .3, -14.3], [L - .3, -14.3]], y + 3.6, [L + 5, -7.2], [R - 5, -7.2], y + 5, TILE, { over: 0, closed: true, fascia: [.18, PURE] });
  const win = (x, w, y0, h) => opening(x, y0, w, h, .2, { rise: 0, n: 1, fill: NIGHT }), holes = m.lo ? [] : [win(-.3, 1.5, y + .95, 1.1), win(4.4, 1.3, y + .95, 1.1), win(7.4, 1.6, y + .95, 1.1), win(2.3, 1, y + .02, 2.05)];
  m.wall(L, R, y - .5, top, 0, PURE, PAINT, { holes, wear: .25 }); m.quad([R, y + 3.5, -.25], [L, y + 3.5, -.25], [L, y + 4.12, -.25], [R, y + 4.12, -.25], PURE, PAINT, .3); for (const [x, f] of [[L, 'l'], [R, 'r']]) m.box(x - .01, x + .01, y + 3.5, y + 4.12, -.25, 0, PURE, PAINT, .3, f);
  const P = times(m.lo ? 7 : 29, i => { const x = lerp(L - .05, R + .05, i / (m.lo ? 6 : 28)); return [x, top(x)]; }); for (let i = 0; i < P.length - 1; i++) { const [a, b] = [P[i], P[i + 1]]; m.quad([a[0], a[1] - .02, .09], [b[0], b[1] - .02, .09], [b[0], b[1] + .11, .09], [a[0], a[1] + .11, .09], RED, PAINT, .25); m.quad([a[0], a[1] + .11, .09], [b[0], b[1] + .11, .09], [b[0], b[1] + .11, -.3], [a[0], a[1] + .11, -.3], RED, PAINT, .4); }
  m.box(L - .05, R, y + 3.02, y + 3.17, 0, .1, RED, PAINT, .25, 'flrtu'); if (!m.lo) { m.slab(times(20, i => [2.93 + cos(i / 20 * 2 * PI) * .36, y + 4.06 + sin(i / 20 * 2 * PI) * .36]), 0, .03, CREAM, PAINT, .2); shoe(m, 2.93, y + 4.06, .07, .24); for (const [a, b] of [[1.7, 2.5], [3.36, 4.2]]) m.box(a, b, y + 4.03, y + 4.09, 0, .03, RED, PAINT, .2, 'ftu'); }
  yield;
  awning(m, L - .05, 1.5, y + 2.3, y + 2.9, 0, 1.25); awning(m, 3.6, 8.9, y + 2.25, y + 2.85, 0, 1.25);
  for (const x of [-1.8, 1.3, 5.4, 8.7]) m.box(x - .11, x + .11, y - .3, y + 2.2, .95, 1.17, CREAM, PAINT, .3, 'fblr');
  // middle block and tower: two windows under little red roofs, a curved top with the horseshoe again, an open deck under a flat tiled roof
  block(m, .1, 9.3, y + 3.6, y + 5.55, -9.4, -2.6, PURE, 'fblrt'); m.box(6.1, 9.4, y + 5.5, y + 5.62, -9.5, -2.5, RED, PAINT, .3, 'flrtu'); if (!m.lo) { m.box(7, 8.3, y + 4.85, y + 5.35, -2.6, -2.56, RED, PAINT, .2, 'flrtu'); m.box(7.1, 8.2, y + 4.93, y + 5.27, -2.56, -2.55, hex('#7c8791'), DARK, .1, 'f'); }
  const T0 = .38, T1 = 5.71, tt = x => y + 7.3 + .4 * sin((x - T0) / (T1 - T0) * PI), tw = m.lo ? [] : [win(2, 1.3, y + 5.35, .95), win(4.1, 1.35, y + 5.35, .95)]; m.wall(T0, T1, y + 5.5, y + 6.6, -2.55, PURE, PAINT, { holes: tw, wear: .3 }); m.wall(T0, T1, y + 6.6, tt, -2.55, PURE, PAINT, { wear: .3 }); block(m, T0, T1, y + 5.5, y + 7.2, -7.6, -2.75, PURE, 'blrt'); for (const x of [T0, T1]) m.box(x - .01, x + .01, y + 5.5, y + 7.3, -2.8, -2.55, PURE, PAINT, .3, 'lr');
  for (const x of [2, 4.1]) { m.box(x - .8, x + .8, y + 5.22, y + 5.34, -2.55, -2.35, RED, PAINT, .3, 'flrtu'); awning(m, x - .8, x + .8, y + 6.4, y + 6.68, -2.55, -2.05); if (!m.lo) for (let u = -.55; u < .6; u += .12) bar(m, [x + u, y + 5.36, -2.5], [x + u, y + 6.28, -2.5], .014, IRON); }
  if (!m.lo) { const Q = times(15, i => { const x = lerp(T0, T1, i / 14); return [x, tt(x) + .04, -2.5]; }); pipe(m, Q, RED, .07, 6); shoe(m, 3.04, y + 7.32, -2.5, .16); }
  for (const x of [T0 + .25, 2.1, 3.95, T1 - .25]) for (const z of [-2.95, -7.3]) m.box(x - .12, x + .12, y + 7.2, y + 8.45, z - .12, z + .12, CREAM, PAINT, .3, 'fblr'); for (const z of [-2.95, -7.3]) m.box(T0 + .2, T1 - .2, y + 7.75, y + 7.83, z - .04, z + .04, RED, PAINT, .2, 'fbtu');
  m.hip([[T0 - .45, -2.1], [T1 + .45, -2.1], [T1 + .45, -8.1], [T0 - .45, -8.1]], y + 8.45, [2.6, -5.1], [3.5, -5.1], y + 9.15, TILE, { over: 0, closed: true, fascia: [.24, TILE] }); block(m, T0 - .4, T1 + .4, y + 8.4, y + 8.45, -8, -2.15, PURE, 'u');
}
function* horseshoeYard(m) {                              // the line along the street: z = 4.4
  const Z = 4.4, g = x => soil(m, x, Z), run = (a, b, h, fn) => { const n = Math.ceil((b - a) / 3); for (let i = 0; i < n; i++) { const p = lerp(a, b, i / n), q = lerp(a, b, (i + 1) / n), y = Math.max(g(p), g(q)); m.box(p, q, Math.min(g(p), g(q)) - .4, y + h, Z - .09, Z + .09, CREAM, PAINT, .5, 'fb'); m.box(p, q, y + h, y + h + .09, Z - .15, Z + .15, RED, PAINT, .4, 'fbtu'); fn?.(p, q, y + h + .09); } };
  run(-8.4, -.75, 1.15, (p, q, y) => { m.box(p, q, y - .32, y - .22, Z + .09, Z + .12, RED, PAINT, .3, 'ftu'); rail(m, p, q, y, .72, Z); });
  for (const [a, b] of [[-.4, .5], [.9, 1.75], [3.55, 5], [5.4, 6.4]]) run(a, b, .35, (p, q, y) => rail(m, p, q, y, 1.45, Z)); for (const x of [-8.6, -11.3]) pillar(m, x, Z, g(x), 2.2); for (const x of [-.58, .7, 5.2]) pillar(m, x, Z, g(x), 2.05, .17); for (const x of [1.95, 3.4]) m.box(x - .15, x + .15, g(x) - .4, g(x) + 2.3, Z - .15, Z + .15, CREAM, PAINT, .35, 'fblr');
  leaves2(m, -11.1, -8.8, g(-10), 1.75, .3, Z); leaves2(m, 2.12, 3.23, g(2.7), .95, .22, Z); { const y = g(2.7); awning(m, 1.75, 3.65, y + 2.25, y + 2.75, Z - .5, Z + .55); awning(m, 1.75, 3.65, y + 2.25, y + 2.75, Z - .5, Z - .52); }
  yield;
  { // the arched gate for cars: white wall with red lines between two tall cream pillars
    const y = g(8.6), a = 7.15, b = 10.05; m.wall(a - .2, b + .2, y - .3, x => y + 3.3 + (x - a) * .16, Z, PURE, PAINT, { holes: [{ ...opening((a + b) / 2, y - .3, 2.7, 2.85, .3, { rise: .85, n: m.lo ? 4 : 14 }), fill: null }], wear: .3 }); m.quad([b + .2, y - .3, Z - .3], [a - .2, y - .3, Z - .3], [a - .2, y - .3, Z - .3], [a - .2, y - .3, Z - .3], PURE); m.box(a - .2, b + .2, y + 2.75, y + 3.3, Z - .3, Z - .29, PURE, PAINT, .3, 'b');
    m.quad([a - .2, y + 3.27, Z + .06], [b + .2, y + 3.73, Z + .06], [b + .2, y + 3.87, Z + .06], [a - .2, y + 3.41, Z + .06], RED, PAINT, .3); m.quad([a - .2, y + 3.41, Z + .06], [b + .2, y + 3.87, Z + .06], [b + .2, y + 3.87, Z - .35], [a - .2, y + 3.41, Z - .35], RED, PAINT, .4); m.box(a, b, y + 2.95, y + 3.04, Z, Z + .06, RED, PAINT, .3, 'ftu');
    if (!m.lo) pipe(m, times(15, i => { const t = i / 14 * PI; return [(a + b) / 2 - cos(t) * 1.42, y + 1.72 + sin(t) * .95, Z + .03]; }), CREAM, .1, 6); leaves2(m, a + .14, b - .14, y, 1.65, .82, Z - .16);
    for (const [x, h] of [[a - .35, 3.75], [b + .35, 4.35]]) { pillar(m, x, Z, y, h, .27); shoe(m, x, y + 2.95, Z + .31, .19); }
  }
  // drives of concrete before both gates, the low stones before the flower beds
  for (const [a, b] of [[-11.3, -8.4], [6.9, 10.4]]) carpet(m, [[b, 10], [a, 10], [a, Z], [b, Z]], GREY, { type: TRIM, wear: .4, up: .04, step: 2 });
  if (!m.lo) for (let i = 0; i < 14; i++) { const x = lerp(-8, 6, i / 13), z = 6.1 + .25 * sin(i * 2.3), r = .12 + .06 * sin(i * 5.1) ** 2; m.lathe(x, g(x) + .02, z, [[r, 0], [r * 1.1, r * .7], [r * .5, r * 1.3], [.01, r * 1.35]], hex('#8b8579'), LIME, 7, .5); }
  // terminal sign
  { const x = 11.4, z = 6.3, y = soil(m, x, z); m.box(x - .04, x + .04, y - .3, y + 1.1, z - .04, z + .04, WHITE, PAINT, .4, 'fblr'); m.box(x - .55, x + .55, y + 1, y + 1.62, z + .04, z + .07, WHITE, PAINT, .35, 'fblrtu'); if (!m.lo) { text(m, 'TCHI TODA', x, y + 1.44, z + .075, .13, hex('#b5382f')); text(m, 'TRICYCLE', x, y + 1.25, z + .075, .11, BLACK); text(m, 'TERMINAL', x, y + 1.08, z + .075, .11, BLACK); } }
}
function* gableHouse(m) {
  const y = soil(m, 0, 0), CREME = hex('#d6c79f'), LIGHT = hex('#e6e4dc'), ROOF = hex('#7d4c34');
  // body of two storeys under a brown roof, three gables towards the street, the biggest in the middle
  block(m, -10.2, 3.6, y - .5, y + 3, -16.5, -4.4, CREME, 'fblr'); block(m, -7.4, 3.4, y + 3, y + 5, -16.3, -5.6, CREME, 'fblr'); m.hip([[-8, -5], [4, -5], [4, -16.9], [-8, -16.9]], y + 5, [-4, -11], [.4, -11], y + 7.4, ROOF, { over: 0, closed: true, fascia: [.2, BROWN] });
  const gable = (c, w, y0, h, z, d, wall) => { const a = c - w / 2, b = c + w / 2, Y = y0 + h; m.twice(() => { for (const [p, q] of [[a - .35, c], [b + .35, c]]) { const e = y0 - .35 * h / (w / 2); p < c ? m.quad([p, e, z + .4], [q, Y, z + .4], [q, Y, z - d], [p, e, z - d], ROOF, SHEET, .4) : m.quad([q, Y, z + .4], [p, e, z + .4], [p, e, z - d], [q, Y, z - d], ROOF, SHEET, .4); } }); m.slab([[a, y0], [b, y0], [c, Y - .06]], z - .05, z, wall, PAINT, .3); if (!m.lo) for (const s of [-1, 1]) bar(m, [c + s * (w / 2 + .35), y0 - .35 * h / (w / 2) - .06, z + .4], [c, Y - .06, z + .4], .15, LIGHT, PAINT, .2, .05); };
  block(m, -4.2, -.6, y + 3, y + 5.2, -5.6, -4.5, CREME, 'flr'); gable(-2.4, 3.6, y + 5.1, 1.35, -4.5, 6, CREME); block(m, -9.8, -6.6, y + 2.4, y + 3.9, -4.6, -3.4, CREME, 'flrtu'); gable(-8.2, 3.2, y + 3.85, 1.15, -3.4, 5, CREME);
  if (!m.lo) { for (const [x, w, a, b, z] of [[-2.4, 1.5, 3.7, 4.9, -4.49], [-8.2, 1.4, 2.7, 3.6, -3.39], [1.6, 1.8, 3.5, 4.6, -5.59]]) { m.box(x - w / 2 - .06, x + w / 2 + .06, y + a - .06, y + b + .06, z, z + .03, BROWN, PAINT, .2, 'flrtu'); for (const s of [-1, 1]) m.box(x + s * w / 4 - w / 4 + .03, x + s * w / 4 + w / 4 - .03, y + a, y + b, z + .03, z + .035, hex('#56606a'), DARK, .1, 'f'); } for (const x of [-9.6, -6.8, -4]) m.box(x - .13, x + .13, y - .2, y + 2.4, -3.7, -3.44, CREME, PAINT, .3, 'fblr'); m.box(-6, -5, y, y + 2.1, -4.39, -4.35, BROWN, PAINT, .3, 'flrt'); }
  m.twice(() => m.quad([-10.4, y + 2.55, -3], [-1.8, y + 2.55, -3], [-1.8, y + 3.15, -4.5], [-10.4, y + 3.15, -4.5], ROOF, SHEET, .4)); yield;
  // the garage in front: white roller gate between cream piers, a tiled edge, a terrace with white balusters on top
  block(m, -1.8, 2.45, y - .4, y + 3.1, -4.6, -.1, LIGHT, 'lrt'); for (const x of [-1.65, 2.3]) m.box(x - .16, x + .16, y - .4, y + 3.1, -.2, 0, CREME, PAINT, .3, 'fblr'); m.box(-1.5, 2.15, y + 2.65, y + 3.1, -.12, 0, LIGHT, PAINT, .2, 'fu'); m.box(-1.5, 2.15, y + .02, y + 2.65, -.16, -.12, hex('#dfe1e1'), PAINT, .15, 'f'); if (!m.lo) for (let v = .1; v < 2.6; v += .085) m.box(-1.5, 2.15, y + v, y + v + .02, -.12, -.105, hex('#c4c8c9'), PAINT, .1, 'ftu');
  m.twice(() => m.quad([-2.1, y + 3.1, .45], [2.75, y + 3.1, .45], [2.75, y + 3.65, -.7], [-2.1, y + 3.65, -.7], ROOF, SHEET, .4)); m.box(-2.1, 2.75, y + 3, y + 3.12, .38, .45, BROWN, PAINT, .3, 'fbtulr'); block(m, -1.9, 2.55, y + 3.1, y + 3.66, -4.5, -.7, LIGHT, 'lrt'); m.railing(-1.9, 2.5, y + 3.66, -.85, .85, 20, WHITE);
  // brown sheet gate and fence between brick piers
  const F = [[-2, .02], [-4.7, -.5], [-6.2, -.8], [-11.6, -3.2]]; for (let i = 0; i < 3; i++) m.along(F[i + 1], F[i], l => { const h = soil(m, l / 2, 0); m.box(.12, l - .12, h + .06, h + 1.85, -.04, .02, PANEL, PAINT, .4, 'fblrt'); if (!m.lo) for (let x = .12; x < l; x += i === 0 ? 1.23 : 1.7) m.box(x, x + .06, h, h + 1.9, -.06, .05, shade(PANEL, .7), PAINT, .3, 'fblrt'); }); for (const [x, z] of F) { const h = soil(m, x, z); m.box(x - .17, x + .17, h - .3, h + 2.05, z - .17, z + .17, hex('#6f6a66'), TRIM, .5, 'fblrt'); }
  carpet(m, [[2.6, 5.6], [-11, 5.6], [-11.6, -3], [-2, .1], [2.6, .1]], GREY, { type: TRIM, wear: .5, up: .04, step: 2 }); m.box(2.6, 5, y - .4, y + 1.1, -.2, -.05, LIGHT, PAINT, .6, 'fblrt');
}
function* waiting(m) {                                    // white waiting shed at the corner of Ilang-ilang Street
  const y = soil(m, 7.5, .5) + .12, X0 = 5.5, X1 = 9.6, Z0 = -.6, Z1 = 1.3; m.box(X0, X1, y - .5, y, Z0, Z1, GREY, TRIM, .5, 'fblrt'); for (const x of [X0 + .15, X1 - .15]) for (const z of [Z0 + .15, Z1 - .15]) m.box(x - .15, x + .15, y, y + 2.4, z - .15, z + .15, PURE, PAINT, .35, 'fblr');
  m.box(X0 - .15, X1 + .15, y + 2.4, y + 2.85, Z0 - .15, Z1 + .15, PURE, PAINT, .3, 'fblru'); m.hip([[X0 - .1, Z1 + .1], [X1 + .1, Z1 + .1], [X1 + .1, Z0 - .1], [X0 - .1, Z0 - .1]], y + 2.8, [X0 + 1.1, .35], [X1 - 1.1, .35], y + 3.25, hex('#36566f'), { over: 0, closed: true, fascia: [.05, PURE] }); m.box(X0 + .3, X1 - .3, y, y + .45, Z0 + .2, Z0 + .6, PURE, TRIM, .5, 'flrt'); m.box(X0 + .3, X1 - .3, y, y + .95, Z0 + .08, Z0 + .2, PURE, PAINT, .4, 'fblrt');
}
function* corner(m) {                                     // the open lot at the other corner of Ilang-ilang Street: low sign wall, notice board, fence of balusters, a vendor's tent
  const g = (x, z) => soil(m, x, z), y = g(1.5, .45), BLUE = hex('#2f78b4'), CLOTH = hex('#7f86c8'); m.box(.1, 3, y - .4, y + 1.05, .35, .55, PURE, PAINT, .6, 'fblrt'); if (!m.lo) { text(m, 'ON-GOING', 1.55, y + .66, .555, .17, hex('#a8653a')); text(m, 'DEVELOPMENT WORKS', 1.55, y + .36, .555, .13, hex('#a8653a')); }
  { const x = 4.4, z = -.5, h = g(x, z); for (const e of [-.62, .62]) m.box(x + e - .04, x + e + .04, h - .3, h + 2.35, z - .04, z + .04, BLUE, PAINT, .3, 'fblrt'); m.box(x - .66, x + .66, h + 1.05, h + 2.3, z + .04, z + .08, BLUE, PAINT, .3, 'fblrtu'); m.box(x - .58, x + .58, h + 1.12, h + 2.22, z + .08, z + .09, WHITE, PAINT, .2, 'f'); if (!m.lo) { text(m, 'NOTICE', x, h + 2.02, z + .095, .15, BLUE); for (let i = 0; i < 5; i++) m.box(x - .48, x + .48 - .13 * (i % 3), h + 1.3 + i * .12, h + 1.34 + i * .12, z + .09, z + .094, hex('#6b7680'), PAINT, .1, 'f'); } }
  for (let x = 5.4; x < 22; x += 3) { const h = Math.max(g(x, -1.5), g(x + 3, -1.5)), low = Math.min(g(x, -1.5), g(x + 3, -1.5)); m.box(x, x + 3, low - .4, h + .3, -1.6, -1.4, CREAM, PAINT, .6, 'fbt'); m.railing(x + .12, x + 2.88, h + .3, -1.5, .8, 11, CREAM); m.box(x - .13, x + .13, low - .4, h + 1.25, -1.63, -1.37, CREAM, PAINT, .5, 'fblrt'); }
  yield;
  { const x = 13, z = 1, h = g(x, z), r = 1.45; for (const a of [-r, r]) for (const b of [-r, r]) bar(m, [x + a, g(x + a, z + b), z + b], [x + a, h + 2.15, z + b], .03, IRON); m.twice(() => m.hip([[x - r - .1, z + r + .1], [x + r + .1, z + r + .1], [x + r + .1, z - r - .1], [x - r - .1, z - r - .1]], h + 2.1, [x - .05, z], [x + .05, z], h + 2.95, CLOTH, { over: 0, closed: true, fascia: [.22, PURE] }));
    m.twice(() => m.quad([x - r, h + .75, z + r], [x - r, h + .75, z - r], [x - r, h + 2.1, z - r], [x - r, h + 2.1, z + r], PURE, PAINT, .35)); m.box(x - 1.1, x + 1.1, h + .72, h + .78, z + .6, z + 1.25, hex('#b9b4a6'), PAINT, .4, 'fblrtu'); m.box(x - 1.1, x + 1.1, h + .1, h + .72, z + 1.22, z + 1.25, BLUE, PAINT, .4, 'fb'); if (!m.lo) for (let i = 0; i < 7; i++) m.box(x - .95 + i * .29, x - .75 + i * .29, h + .78, h + .95 + .05 * (i % 3), z + .75, z + 1, [RED, CREAM, BLUE][i % 3], PAINT, .3, 'fblrt'); }
}
export function tchi() {
  W.clear = [...(W.clear || []), [[-3, 3.4], [31, 3.4], [31, -11], [7, -14.5], [-.5, -14.5]].flatMap(p => wc(...p))];
  W.clear.push([792.7, 773.6, 800.6, 782.7, 809.7, 774.8, 801.8, 765.7]);          // the lawn before the white house of three levels further south: neither fence nor bananas
  (W.clear ??= []).push([...[[-12, 10], [23, 10], [23, -1], [11.2, -1], [11.2, -15], [-12, -15]].flatMap(p => wa(...p))]);
  const put = (f, l) => (W.planted ??= []).push(...l.map(([x, z, k, s]) => [...f(x, z), k, s]));
  put(wa, [[-4.2, 5.6, 1, .5], [-6.6, 1.2, 0, .8], [-7.6, -3, 5, .8], [-4.8, -2, 4, .75], [-9.4, -7, 6, .9], [-5.6, -9, 2, .9], [14.2, 2, 8, .7], [20.4, 1.6, 6, 1.15], [23.6, 2.4, 4, 1], [16.6, 1.9, 5, .8]]); put(wa, [[-8, 5.1, 15, .45], [-7, 5.2, 18, .4], [-6, 5.1, 15, .45], [-5.2, 5.2, 18, .35], [-3, 5.2, 15, .45], [-1.6, 5.2, 18, .5], [.2, 5.4, 15, .4], [4.2, 5.4, 18, .55], [5.4, 5.3, 15, .6], [6.2, 5.3, 18, .5], [11.5, 4.8, 15, .85], [12.6, 4.4, 18, .9], [-3.6, 2.6, 15, .85], [-6, 3, 18, .9], [-7.8, 2.8, 15, .95]]);
  put(wc, [[17.4, -7.4, 1, .95], [20.9, -5.4, 1, .85], [4, -8, 4, .6], [8.2, -5.6, 5, .55], [11.6, -8, 4, .65], [14.2, -5.2, 5, .5], [24.5, -5.8, 5, .65], [28, -7.6, 4, .65], [1.4, -11, 5, .6], ...Array.from({ length: 12 }, (_, i) => [5.6 + i * 1.45, -2.6 - .5 * (i % 3), i % 2 ? 18 : 15, .8 + .1 * (i % 4)])]);
  put(wb, [[4.2, -2.2, 0, .7], [5.4, -3.2, 2, .75]]);
  (W.parked ??= []).push(...[[15, 5.2], [17.4, 5.4], [19.8, 5.1]].map(([x, z], i) => ['tricycle', ...wa(x, z), Math.atan2(.61, .79) + .5 + i * .06, .2 + i * .27]), ['auv', ...wb(.3, 2.7), Math.atan2(.61, .79), .4]);
  const h = height(...A), k = height(...B), l = height(...C), g = new THREE.Group(); g.add(sight('horseshoe house', [A[0], h, A[1], YAW], [horseshoeHouse, horseshoeYard]), sight('gable house', [B[0], k, B[1], YAW], [gableHouse, waiting]), sight('corner lot', [C[0], l, C[1], YAW], [corner])); return g;
}
