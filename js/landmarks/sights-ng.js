// Places visitors reported in December 2026: the substation on the Pagbilao road, the Iglesia ni Cristo chapel at Calumpang and San Roque Parish Church at Ilasan.
// After street views of April to August 2024 and satellite pictures of 2026. What no camera reaches is marked "assumed".
import { height } from '../world.js';
import { hex } from '../kit.js';
import { Q } from '../light.js';
import { opening, BLOCK, TRIM, WOOD, SHEET, DARK, PAINT, PAVE } from '../masonry.js';
import { sight, local, carpet, lerp, rnd, shade, times, soil, bar, shrub, IRON, WHITE } from './sights-lmtown.js';
import { say, bars, line, plant, clear, mapOf, mapRing, chapel } from './sights-k3.js';

const { sin, cos, PI, min, max, abs, round } = Math, front = (m, p, q, fn) => m.along(local(m, ...p), local(m, ...q), fn), STEEL = hex('#8f9698');

// ==================== NGCP substation: 560 m of stained hollow-block wall with pillars and barbed wire; the big yard behind it, two small ones, pylons
const WALL = [
  [[1201, 319.7], [1212.1, 328.7], [1230, 343.3], [1243.8, 353.9], [1257.5, 364.4], [1271.3, 373.5], [1285.3, 382.7]], [[1285.3, 382.7], [1295.9, 388.6], [1311.5, 397.4], [1327.1, 406.3], [1342.9, 415.2], [1358.5, 424.1], [1374, 432.9]],
  [[1374, 432.9], [1385.4, 438.4], [1396.7, 444.1], [1411.6, 450.1], [1424.8, 455.5], [1442.6, 462.1], [1460.5, 468.8], [1478.2, 475.4], [1485.2, 477.5]], [[1493.6, 480.3], [1498.6, 482], [1519.7, 488.9], [1540.9, 495.7], [1562.5, 502.7], [1581, 510.3]],
  [[1581, 510.3], [1599.6, 518], [1615.5, 526], [1631.3, 533.7], [1647.1, 541.5], [1663.8, 550.1]], [[1663.8, 550.1], [1680.4, 558.7], [1697.1, 567.4], [1713.7, 576.1], [1722.9, 581.1]], [[1729, 584.6], [1744.5, 593.6]],
], GREEN = hex('#3f7a52');
const wallOf = P => function* (m) {
  for (let s = 0; s + 1 < P.length; s++) { front(m, P[s], P[s + 1], l => { const n = max(1, round(l / 3.1)), w = l / n; m.age = .6; for (let i = 0; i < n; i++) { const a = i * w, y = min(soil(m, a, 0), soil(m, a + w, 0)), c = shade(hex('#a8a79f'), .9 + .16 * rnd(i + s * 7 + P[0][0]));
    m.box(a, a + w, y - .9, y + 2.35, -.08, .08, c, BLOCK, .8, 'fbt'); m.box(a - .15, a + .15, y - .9, y + 2.5, -.15, .15, shade(c, 1.05), TRIM, .75, 'fblrt'); if (m.lo) continue; bar(m, [a, y + 2.4, 0], [a, y + 3, .28], .05, STEEL); for (const t of [.3, .65, 1]) bar(m, [a, y + 2.4 + .6 * t, .28 * t], [a + w, y + 2.4 + .6 * t, .28 * t], .015, STEEL); } }); yield; }
};
// steel gate on a rail between two posts, pushed half open: the lane behind it stays a lane
const gateOf = (a, b) => function* (m) {
  front(m, a, b, l => { const y = min(soil(m, 0, 0), soil(m, l, 0)); for (const x of [0, l]) m.box(x - .25, x + .25, y - .8, y + 2.9, -.25, .25, hex('#c9c8bf'), PAINT, .5, 'fblrt'); m.box(.25, l * .5, y + .1, y + 2.3, -.32, -.26, GREEN, PAINT, .4, 'fblrt'); m.box(.25, l - .25, y, y + .05, -.31, -.27, STEEL, PAINT, .4, 'fbt'); if (m.lo) return;
    for (let x = .3; x < l * .5; x += .55) m.box(x, x + .06, y + .1, y + 2.35, -.26, -.23, shade(GREEN, .8), PAINT, .3, 'flr'); for (const [x, w] of [[.22, .9], [.33, .7]]) m.box(l * x, l * x + w, y + 1.1, y + 1.75, -.23, -.21, hex('#e6e4da'), PAINT, .3, 'flrt'); });
};
// the big yard in its own axes: u along its south edge, v away from the road
const U = [.887, .462], V = [.487, -.873], Y = (u, v) => [1328 + u * U[0] + v * V[0], 309 + u * U[1] + v * V[1]], YARD = [Y(0, 0), Y(290, 0), Y(290, 228), Y(0, 228)];
function* ground(m) {                                                          // dark gravel with two pale service roads
  const N = 24, K = 19, at = (i, j) => { const [x, z] = Y(i * 290 / N, j * 12), [a, b] = local(m, x, z); return [a, height(x, z) + .22 - m.o[1], b]; };
  for (let j = 0; j < K; j++) for (let i = 0; i < N; i++) m.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), j === 5 || j === 12 ? hex('#a9a59b') : hex('#625c60'), PAVE, .5); yield;
}
const portals = (rows, H, bay) => function* (m) {                              // rows of lattice portals (plain posts on phones, to save memory) with strings of insulators, the switchgear on short posts between them
  const lo = m.lo || Q.low, S = hex('#9ea4a4'), CLAY = hex('#7a4a3a'); for (const [p, q] of rows) { front(m, p, q, l => { const n = round(l / bay), w = l / n; for (let i = 0; i <= n; i++) { const x = i * w, y = soil(m, x, 0); if (lo) m.box(x - .22, x + .22, y - .3, y + H, -.22, .22, S, PAINT, .3, 'fblr'); else { for (const e of [-.4, .4]) m.box(x - .07, x + .07, y - .3, y + H, e - .07, e + .07, S, PAINT, .3, 'fblr'); for (let k = 0, h = H / 9; k < 9; k++) bar(m, [x, y + k * h, k % 2 ? .4 : -.4], [x, y + (k + 1) * h, k % 2 ? -.4 : .4], .06, S); }
    if (i === n) continue; const v = soil(m, x + w, 0), Q = (t, h) => [x + w * t, lerp(y, v, t) + h, 0]; for (const h of lo ? [H - .4] : [H - .8, H]) bar(m, Q(0, h), Q(1, h), lo ? .5 : .11, S); if (lo) continue; for (let k = 0; k < 8; k++) bar(m, Q(k / 8, k % 2 ? H : H - .8), Q((k + 1) / 8, k % 2 ? H - .8 : H), .05, S);
    for (const t of [.2, .5, .8]) { const [X, h] = Q(t, H - .8), g = soil(m, X, 5); m.lathe(X, h - 1.7, 0, [[.05, 0], [.15, .3], [.15, 1.4], [.04, 1.7]], CLAY, PAINT, 5, .1); line(m, [X, h - 1.7, 0], [X, g + 5.2, 5], .035, STEEL); m.box(X - .09, X + .09, g - .2, g + 3, 4.91, 5.09, S, PAINT, .3, 'fblr'); m.lathe(X, g + 3, 5, [[.1, 0], [.19, .3], [.19, 1.8], [.08, 2.2]], CLAY, PAINT, 5, .1); } } }); yield; }
};
const pylon = (x, z, turn) => function* (m) {                                 // lattice tower, 38 m, three pairs of arms
  const [a, b] = local(m, x, z), y = soil(m, a, b), H = 38, G = hex('#a9aeae'), R = t => t < .72 ? lerp(3.4, .75, t / .72) : .75; m.in(a, y, b, turn); const P = (k, t) => [(k % 4 < 2 ? 1 : -1) * R(t), t * H, ((k + 1) % 4 < 2 ? 1 : -1) * R(t)], T = [0, .16, .3, .43, .54, .64, .72, .81, .9, .97];
  for (let i = 0; i + 1 < T.length; i++) for (let k = 0; k < 4; k++) { bar(m, P(k, T[i]), P(k, T[i + 1]), .2, G); bar(m, P(k, T[i]), P(k + 1, T[i + 1]), .12, G); if (!m.lo) bar(m, P(k + 1, T[i]), P(k, T[i + 1]), .1, G); bar(m, P(k, T[i + 1]), P(k + 1, T[i + 1]), .12, G); }
  for (const [t, w] of [[.72, 5.6], [.81, 6.6], [.9, 5]]) for (const e of [-1, 1]) for (const s of [-.75, .75]) { bar(m, [e * .75, t * H, s], [e * w, t * H + .5, 0], .13, G); bar(m, [e * .75, t * H + 1.6, s], [e * w, t * H + .5, 0], .13, G); } for (const e of [-1, 1]) bar(m, [e * .75, .97 * H, 0], [0, H + 1.5, 0], .14, G); m.out(); yield;
};
export function ngcp() {
  clear(YARD.flat(), ...WALL.flatMap(P => P.slice(1).map((q, i) => { const [a, b] = [P[i], q], l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = (b[1] - a[1]) / l * 1.1, v = (b[0] - a[0]) / l * 1.1; return [a[0] + u, a[1] - v, b[0] + u, b[1] - v, b[0] - u, b[1] + v, a[0] - u, a[1] + v]; }))); const g = [], at = (x, z) => [x, height(x, z), z, 0];
  for (const [i, P] of WALL.entries()) { const [x, z] = P[P.length >> 1]; g.push(sight('ngcp wall ' + i, at(x, z), [wallOf(P)])); }
  g.push(sight('ngcp gate', at(1489.4, 478.9), [gateOf([1485.4, 477.6], [1493.4, 480.2])]), sight('ngcp gate 2', at(1726, 583), [gateOf([1723.1, 581.2], [1728.8, 584.5])]));
  g.push(sight('ngcp yard', at(...Y(145, 114)), [ground, portals([[Y(8, 14), Y(176, 14)], ...[44, 80, 104, 128, 164, 188, 212].map(v => [Y(8, v), Y(280, v)])], 14, 24)]), sight('ngcp small yards', at(1610, 480), [portals([[[1540, 466], [1584, 486]], [[1535, 475], [1579, 495]], [[1646, 455], [1690, 477]], [[1642, 464], [1686, 486]]], 6.5, 11)]));
  for (const [x, z, a] of [[1387, 141, .4], [1339.6, 179, .4], [1301, 255.5, .4], [1710, 370, .9]]) g.push(sight('ngcp pylon', at(x, z), [pylon(x, z, a)])); return g;
}

// ==================== Iglesia ni Cristo, Calumpang: the chapel of js/landmarks/sights-k3.js in the size of this outline, on a lawn above the highway; fence, gate and guard house
const CAL = [-4543.2, 180.25, 6251.6, .98], CK = .76, SKY = hex('#dfe8ec'), SLIT = hex('#8197a6');
function* chapelYard(m) {
  const spike = (x, z, h, w) => { const y = soil(m, x, z); m.box(x - w, x + w, y - .6, y + h, z - w, z + w, SKY, PAINT, .3, 'fblr'); m.spire(x, y + h, z, w * 1.25, w * 2.4, .02, SKY, WHITE, 0); return y + h + w * 2.4; }, F = 28.4, step = 4.2; m.age = .2;
  for (let i = 0; i < 8; i++) { const x = 7.7 - i * step, a = x - step; if (i) spike(x, F, 1.9, .24); const y = min(soil(m, a, F), soil(m, x, F)); m.box(a + .24, x - .24, y - .7, y + .75, F - .09, F + .09, SKY, PAINT, .35, 'fbt'); bars(m, a + .24, x - .24, y + .8, y + 1.85, F, IRON, .17); if (m.lo) m.box(a, x, y + 1.7, y + 1.8, F - .05, F + .05, IRON, PAINT, .1, 'fbt'); } spike(7.7 - 8 * step, F, 1.9, .24); yield;
  for (const x of [7.7, 12.7]) { const y = spike(x, F, 2.9, .38); m.lathe(x, y - .1, F, [[.05, 0], [.17, .12], [.2, .5], [.04, .72]], IRON, PAINT, m.lo ? 5 : 8, 0); }
  for (const [x, s] of [[8.1, 1], [12.3, -1]]) { const y = soil(m, x, F); m.in(x, y, F - .1, s > 0 ? -1.35 : 1.35); const [a, b] = s > 0 ? [0, 2] : [-2, 0]; bars(m, a, b, .12, 2.1, 0, IRON, .15, .03); m.out(); }      // both leaves stand open
  { const y = soil(m, 15, 25.4); m.box(13.4, 16.8, y - .5, y + 2.6, 23.6, 27.3, SKY, PAINT, .3, 'fblr'); m.box(13.1, 17.1, y + 2.6, y + 2.82, 23.2, 27.8, WHITE, PAINT, .3, 'fblrtu'); m.box(14.1, 16.1, y + 1, y + 2, 27.3, 27.33, hex('#26343f'), DARK, 0, 'f'); }
  m.along([13.5, 23.4], [13.5, -5], l => m.twice(() => { for (let i = 0; i < 9; i++) { const a = i * l / 9, y = min(soil(m, a, 0), soil(m, a + l / 9, 0)); m.box(a, a + l / 9, y - .6, y + 2.2, -.1, .1, WHITE, PAINT, .4, 'fbt'); m.box(a - .15, a + .15, y - .6, y + 2.3, -.16, .16, WHITE, PAINT, .4, 'fblrt'); } })); yield;
  for (const [z, a, b, h] of [[16.5, -21, 6.4, .55], [22.5, -21, 6.4, .3]]) for (let x = a; x < b - .1; x += (b - a) / 8) { const e = x + (b - a) / 8, y = max(soil(m, x, z), soil(m, e, z)); m.box(x, e, min(soil(m, x, z + 1), soil(m, e, z + 1)) - .5, y + h, z - .35, z + .35, SLIT, BLOCK, .5, 'fblrt'); m.box(x, e, y + h, y + h + .08, z - .42, z + .42, WHITE, PAINT, .3, 'fblrt'); if (!m.lo) for (const t of [.25, .75]) shrub(m, lerp(x, e, t), y + h, z - .1, [[.2, 0], [.42, .3], [.18, .6]], 40, hex('#4c7a35'), x * 7 + t, .1); }
}
export function calumpang() {
  const [x, y, z, a] = CAL, P = mapOf(CAL); clear(mapRing(P, [-27, 29.5], [18, 29.5], [18, 3], [7, 3], [7, -25], [-7, -25], [-7, 3], [-27, 3])); for (const [u, v, k, s] of [[-17, 10, 0, .5], [-11, 19.5, 0, .45], [4.5, 19.5, 0, .45], [-19, 19.5, 0, .45]]) plant([...P(u, v), k, s]);
  const o = sight('calumpang', [x - .7 * cos(a), y + .35, z - .7 * sin(a), a], [chapel]); o.scale.setScalar(CK); o.position.y -= 4 * (1 - CK); return [o, sight('calumpang yard', CAL, [chapelYard])];
}

// ==================== San Roque Parish Church, Ilasan: cream hall that widens towards its front, name and round seal on the gable, a bowed white porch. The gable was seen over the wall of the yard, the plan from above; doors, windows and columns are assumed
const ROQ = [4520, 191.2, -4124.4, .84];
function* sanRoque(m) {
  const K = hex('#ddd1b8'), D = hex('#3a2f2b'), R = hex('#8f3f39'), L = 26.8, F = 11.5, B = 6.9, E = 4.5, T = 9.4, GL = [DARK, hex('#1f2a33'), .12]; m.age = .25;
  for (const [p, q] of [[[-B, -L], [-F, -2.4]], [[F, -2.4], [B, -L]]]) m.along(p, q, l => { m.wall(0, l, -1.5, E, 0, K, PAINT, { holes: times(6, i => opening(l * (i + .5) / 6, 1, 1.5, 2.4, .16, { fill: GL })), wear: .35 }); for (let i = 0; i <= 6; i++) m.box(l * i / 6 - .17, l * i / 6 + .17, -1.5, E, 0, .16, shade(K, 1.06), PAINT, .3, 'flr'); });
  m.in(0, 0, -L, PI); m.slab([[-B, -1.5], [B, -1.5], [B, E], [0, T - .1], [-B, E]], -.2, 0, K, PAINT, .4); m.out(); yield;
  m.wall(-F, F, -1.5, E, -2.4, K, PAINT, { holes: [opening(0, 0, 2.6, 3.1, .25, { fill: [WOOD, hex('#5b3324')] }), ...[-6.4, 6.4].map(x => opening(x, 0, 1.6, 2.7, .25, { fill: [WOOD, hex('#5b3324')] }))], wear: .3 }); m.slab([[-F, 3.55], [F, 3.55], [F, E], [0, T - .15], [-F, E]], -.3, 0, K, PAINT, .3, true); m.box(-F, F, 3.5, 3.56, -2.4, 0, WHITE, PAINT, .2, 'u');
  for (const x of [-11.1, -7.4, -3.7, 3.7, 7.4, 11.1]) m.box(x - .28, x + .28, -1.2, 3.55, -.55, 0, shade(K, 1.06), PAINT, .3, 'fblr'); m.box(-F, F, -1.5, .02, -2.4, .3, hex('#b9b5a9'), PAVE, .4, 'flrt'); m.box(-4.5, 4.5, -1.5, -.16, .3, .75, hex('#b9b5a9'), PAVE, .4, 'flrt');
  const f = z => lerp(F, B, (.5 - z) / (L + 1)) + .55, y = z => E - (T - E) * .55 / (f(z) - .55); m.twice(() => { for (const e of [-1, 1]) for (let i = 0; i < 4; i++) { const [a, b] = e > 0 ? [lerp(.5, -L - .5, i / 4), lerp(.5, -L - .5, (i + 1) / 4)] : [lerp(.5, -L - .5, (i + 1) / 4), lerp(.5, -L - .5, i / 4)]; m.quad([e * f(a), y(a), a], [e * f(b), y(b), b], [0, T, b], [0, T, a], R, SHEET, .35); } });
  for (const e of [-1, 1]) bar(m, [e * f(.5), y(.5) - .1, .48], [0, T - .1, .48], .12, D, PAINT, .2, .34); yield;
  { const x = -5, h = 6.05; m.slab(times(24, i => [x + sin(i * PI / 12) * .52, h + cos(i * PI / 12) * .52]), 0, .06, hex('#40566e'), PAINT, .1); m.slab(times(24, i => [x + sin(i * PI / 12) * .36, h + cos(i * PI / 12) * .36]), .06, .08, hex('#d9d6c8'), PAINT, .1); say(m, 'DIOCESE OF LUCENA', 0, 5.85, .02, .36, D, { d: .05 }); say(m, 'SAN ROQUE PARISH CHURCH', 0, 4.75, .02, .6, D, { d: .06 }); }
  for (const [a, b] of [[[0, T + .1], [0, T + 1.6]], [[-.42, T + 1.1], [.42, T + 1.1]]]) bar(m, [...a, .2], [...b, .2], .14, WHITE);
  carpet(m, mapRing(mapOf(ROQ), [-10.4, 2], [-1.5, 6.5], [1.2, 39], [-5.4, 39]).reduce((a, v, i) => (i % 2 ? a[a.length - 1].push(v) : a.push([v]), a), []), hex('#b7b4aa'), { step: 1.5, type: TRIM });      // concrete strip to the gate on the south side
  const n = m.lo ? 8 : 16, X = i => lerp(-9.4, 9.4, i / n), Z = x => .9 + 3.3 * (1 - (x / 9.4) ** 2); for (let i = 0; i < n; i++) { const a = X(i), b = X(i + 1), p = Z(a), q = Z(b); m.quad([a, 2.95, p], [b, 2.95, q], [b, 3.35, q], [a, 3.35, p], WHITE, PAINT, .3); m.quad([a, 3.35, p], [b, 3.35, q], [b, 3.35, 0], [a, 3.35, 0], WHITE, PAINT, .5); m.quad([a, 2.95, 0], [b, 2.95, 0], [b, 2.95, q], [a, 2.95, p], WHITE, PAINT, .2); }
  for (const x of [-8.6, -5.4, -2.2, 2.2, 5.4, 8.6]) { const z = Z(x) - .3, g = soil(m, x, z); m.lathe(x, g - .2, z, [[.17, 0], [.17, 3.2 - g]], WHITE, PAINT, m.lo ? 5 : 10, .3); }
}
export const ilasan = () => { const P = mapOf(ROQ); clear(mapRing(P, [-14, 40], [24, 40], [24, 4], [13, -4], [8.5, -28], [-8.5, -28], [-14, 0])); plant([...P(7.6, 10.5), 5, .75], [...P(5.7, 29.5), 5, .9], [...P(21, 19), 10, .8], [...P(21.5, 8.5), 8, .9]); return sight('san roque', ROQ, [sanRoque]); };
