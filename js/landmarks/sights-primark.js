// The mall at the foot of Luis Palad and P. Nadera Street with its forecourt and signs, and the red corner building across P. Nadera Street.
// Sizes are scaled from the street view of May and June 2024 on the mapped outline. The names of the shops are invented; their places, sizes and colours are not.
import { W, height } from '../world.js';
import { hex } from '../kit.js';
import { TRIM, WOOD, SHEET, PAINT, GLOW, GLASS } from '../masonry.js';
import { sight, lamps, lerp, rnd, shade, times, soil, bar, text, shrub, carpet } from './sights-lmtown.js';
import { front, mapAt, fan, gratings } from './sights-lmtown2.js';

const { sin, cos, PI, hypot, max } = Math, TAU = PI * 2;
const WA = [277.6, 110.9], WB = [254.6, 142.5], FA = [296.6, 173.1], FB = [319.6, 141.5], BASE = 183.4;        // corners at Luna and Nadera, Luna and Rizal, Rizal and Palad, Palad and Nadera Street; height 0 is the forecourt
const TAN = hex('#a58a6c'), STONE = hex('#dad8d1'), JOINT = hex('#a3a19a'), TOP = hex('#45494c'), PANEL = hex('#33373b'), WALLGREY = hex('#85888c'), BLUE = hex('#2a4888'), RED = hex('#ab2830'), WHITE = hex('#f1f0ec'), SMOKE = hex('#26343a'), FRAME = hex('#17191b'), SOFFIT = hex('#6a605a'), CREAMY = hex('#cfc3a6'), BROWN = hex('#2f2a27'), YEL = hex('#dba92c'), BLACK = hex('#1b1c1d'), STEEL = hex('#74797c');
const LOW = 3.55, HIGH = 4, WALLTOP = 10.75, BLUETOP = 12.65, SET = -1.4;                                       // undersides of the red canopy, wall and blue panel, how far the upper wall stands back
// a plane cut into pieces, so that the floodlights can fall off across it
const sheet = (m, x0, x1, y0, y1, z, col, type = PAINT, wear = .15, step = 2.4) => { const a = m.lo ? 1 : Math.ceil((x1 - x0) / step), b = m.lo ? 1 : Math.ceil((y1 - y0) / step); for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { const p = lerp(x0, x1, i / a), q = lerp(x0, x1, (i + 1) / a), r = lerp(y0, y1, j / b), s = lerp(y0, y1, (j + 1) / b); m.quad([p, r, z], [q, r, z], [q, s, z], [p, s, z], col, type, wear); } };
const slats = (m, x0, x1, y0, y1, z) => m.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], TAN, WOOD, .16, null, [[y0, x0], [y0, x1], [y1, x1], [y1, x0]]);        // the boards of the wood pattern, lying
const glass = (m, x0, x1, y0, y1, z, n, { lit = .5, col = SMOKE, rail = 0, w = .07 } = {}) => {
  m.age = lit; for (let i = 0; i < n; i++) m.quad(...[[i, y0], [i + 1, y0], [i + 1, y1], [i, y1]].map(([k, y]) => [lerp(x0, x1, k / n), y, z]), Array.isArray(col[0]) ? col[i % col.length] : col, GLASS, 0); m.age = 0; if (m.lo) return;
  for (let i = 0; i <= n; i++) { const x = lerp(x0 + w / 2, x1 - w / 2, i / n); m.box(x - w / 2, x + w / 2, y0, y1, z, z + .07, FRAME, PAINT, 0, 'flr'); } for (const y of [y0, y1 - w, ...rail ? [rail] : []]) m.box(x0, x1, y, y + w, z, z + .06, FRAME, PAINT, 0, 'ftu');
};
// frame of white stone tiles round a dark panel and a window
const surround = (m, x0, x1, y0, y1, z, w = .78, d = .34) => { for (const [a, b, c, e] of [[x0, x0 + w, y0, y1], [x1 - w, x1, y0, y1], [x0 + w, x1 - w, y1 - w, y1]]) m.box(a, b, c, e, z, z + d, STONE, TRIM, .3, 'flrtu'); if (m.lo) return; for (let y = y0 + .95; y < y1 - w; y += .95) for (const x of [x0, x1 - w]) m.box(x, x + w, y - .012, y + .012, z + d, z + d + .004, JOINT, PAINT, 0, 'f'); for (let x = x0 + w; x < x1 - .5; x += .95) m.box(x - .012, x + .012, y1 - w, y1, z + d, z + d + .004, JOINT, PAINT, 0, 'f'); };
// a line of width w through points, standing z0 to z1: the strokes of the big letters
const stroke = (m, P, w, z0, z1, col, shut = false) => {
  const n = P.length, N = P.map((p, i) => { const a = P[i ? i - 1 : shut ? n - 2 : 0], b = P[i < n - 1 ? i + 1 : shut ? 1 : i], u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]], q = c => { const l = hypot(...c) || 1; return [-c[1] / l, c[0] / l]; }, s = q(hypot(...u) ? u : v), t = q(hypot(...v) ? v : u), k = max(.6, 1 + s[0] * t[0] + s[1] * t[1]); return [(s[0] + t[0]) / k * w / 2, (s[1] + t[1]) / k * w / 2]; });
  const L = P.map((p, i) => [p[0] + N[i][0], p[1] + N[i][1]]), R = P.map((p, i) => [p[0] - N[i][0], p[1] - N[i][1]]), side = shade(col, .8);
  for (let i = 0; i + 1 < n; i++) { m.quad([...R[i], z1], [...R[i + 1], z1], [...L[i + 1], z1], [...L[i], z1], col, PAINT, .05); if (m.lo) continue; m.quad([...L[i], z1], [...L[i + 1], z1], [...L[i + 1], z0], [...L[i], z0], side, PAINT, .05); m.quad([...R[i], z0], [...R[i + 1], z0], [...R[i + 1], z1], [...R[i], z1], side, PAINT, .05); }
  if (!shut && !m.lo) for (const [a, b] of [[L[0], R[0]], [R[n - 1], L[n - 1]]]) m.quad([...a, z0], [...b, z0], [...b, z1], [...a, z1], side, PAINT, .05);
};
const ring = (x, y, r, n = 22) => times(n + 1, i => [x + cos(i / n * TAU) * r, y + sin(i / n * TAU) * r]), arc = (x, y, r, a, b, n = 9) => times(n + 1, i => { const t = lerp(a, b, i / n) * PI; return [x + cos(t) * r, y + sin(t) * r]; });
// plain round letters of our own: strokes in heights of the small letters, and how far to the next
const STEM = [[0, 0], [0, 1]], ARCH = x => [...arc(x + .28, .6, .3, 1, 0), [x + .58, 0]], NOSE = arc(.36, .53, .38, 1, .3, 7), WORD = [[[[0, 0], [0, 1.5]], [[0, 1.4], ...arc(.46, 1.02, .38, .5, -.5, 12), [0, .64]], 1.24], [STEM, NOSE, .82], [STEM, .43], [STEM, ARCH(0), ARCH(.56), 1.54], [ring(.42, .47, .4), [[.84, 0], [.84, 1]], 1.27], [STEM, NOSE, .8], [[[0, 0], [0, 1.72]], [[.72, 1], [.04, .42]], [[.27, .6], [.78, 0]], .8]];
// the sign on the blue panel: x = its left edge, u = height of the small letters
function bigName(m, x, y, z, u) {
  let q = x, dot; const L = WORD.reduce((s, w) => s + w.at(-1), 0) * u; WORD.forEach((w, i) => { for (const P of w.slice(0, -1)) stroke(m, P.map(p => [q + p[0] * u, y + 1.75 + p[1] * u]), .27 * u, z, z + .16, WHITE, P.length > 20); if (i === 2) dot = q; q += w.at(-1) * u; });
  const D = [[0, 0], [.2, .3], [.2, .46], [.12, .57], [0, .61], [-.12, .57], [-.2, .46], [-.2, .3]]; m.slab(D.map(p => [dot + p[0] * u, y + 1.75 + (1.13 + p[1]) * u]), z, z + .18, hex('#d2382f'), PAINT, .1);
  m.box(x - .25, x + L, y + .92, y + 1.6, z, z + .06, hex('#cb3a35'), PAINT, .15, 'flrtu'); text(m, 'TOWN CENTER', x - .1 + L / 2, y + 1.05, z + .07, .42, WHITE, { t: .15, gap: (L - .3) / 11 / .105 - 2, d: .04 }); text(m, 'TAYABAS', x + L * .46, y - .2, z, .9, WHITE, { t: .19, gap: .9, d: .1 });
}
const bluePanel = (m, x0, x1) => { sheet(m, x0, x1, 5, BLUETOP, SET + .42, BLUE, PAINT, .13); m.box(x0, x1, 5, BLUETOP, SET - .2, SET + .42, shade(BLUE, .9), PAINT, .25, 'lrtb'); m.box(x0 + .02, x1 - .02, 5, 5.42, SET + .42, SET + .45, WHITE, PAINT, .45, 'ft'); bigName(m, x0 + 1.45, 7.05, SET + .42, (x1 - x0 - 2.9) / 6.6); };
// one length of the red canopy; ends: which of its ends are seen. Its sheet underside carries tubes that burn at night
const awning = (m, x0, x1, z0, z1, y, h, ends = 'lr') => {
  m.box(x0, x1, y, y + h, z0, z1, RED, PAINT, .04, 'f' + ends); m.quad([x0, y + h - .1, z1], [x1, y + h - .1, z1], [x1, y + h, z0], [x0, y + h, z0], hex('#96928b'), PAINT, .6); m.quad([x0, y + .05, z0], [x1, y + .05, z0], [x1, y + .05, z1], [x0, y + .05, z1], SOFFIT, SHEET, .2); if (m.lo) return;
  const n = Math.round((x1 - x0) / 1.55); for (let i = 1; i < n; i++) { const x = lerp(x0, x1, i / n); m.box(x - .012, x + .012, y, y + h, z1, z1 + .008, hex('#e8b9b4'), PAINT, 0, 'f'); } m.box(x0, x1, y + h - .02, y + h + .02, z1 - .05, z1 + .02, hex('#8f8a86'), PAINT, .2, 'ft');
  m.age = .5; for (let x = x0 + 1.6; x < x1 - .6; x += 3.4) m.box(x - .6, x + .6, y + .0, y + .05, (z0 + z1) / 2 - .06, (z0 + z1) / 2 + .06, hex('#eef0ee'), GLOW, 0, 'u'); m.age = 0;
};
const column = (m, x, z, y1, col, w = .5) => { const y = soil(m, x, z); m.box(x - w / 2, x + w / 2, y - .2, y1, z - w / 2, z + w / 2, col, TRIM, .3, 'fblr'); if (!m.lo) m.box(x - w / 2 - .02, x + w / 2 + .02, y - .2, y + .35, z - w / 2 - .02, z + w / 2 + .02, shade(col, .7), TRIM, .5, 'fblrt'); };
const plate = (m, x, y, z, s) => { m.box(x - .3, x + .3, y, y + .17, z, z + .02, hex('#2a5fa8'), PAINT, 0, 'flrtu'); text(m, s, x, y + .045, z + .022, .08, WHITE, { t: .2 }); };
// shopfront of dark glass on a low base, following the ground; doors = middles of double doors
function shopfront(m, x0, x1, z, top, { doors = [], lit = .6, band = null, words = [] } = {}) {
  const n = Math.max(1, Math.round((x1 - x0) / 1.25)); let g = -9; for (let i = 0; i <= n; i++) g = max(g, soil(m, lerp(x0, x1, i / n), z)); m.box(x0, x1, g - 1.6, g + .22, z - .1, z + .05, BLACK, TRIM, .3, 'ft'); const t = band ? top - .85 : top;
  glass(m, x0, x1, g + .22, t, z, n, { lit, rail: g + 2.35 }); if (band) { m.box(x0, x1, t, top, z - .1, z + .08, band, PAINT, .15, 'fu'); for (const [s, x, col = WHITE, h = .42] of words) text(m, s, x, t + .12, z + .09, h, col, { t: .19, d: .03 }); } if (m.lo) return;
  for (const x of doors) { for (const e of [-1, 1]) { m.box(x + e * .06 - .02, x + e * .06 + .02, g + .75, g + 1.6, z + .1, z + .13, hex('#c9ccce'), PAINT, 0, 'flr'); m.box(x + e * 1.05 - .05, x + e * 1.05 + .05, g, g + 2.35, z, z + .11, hex('#3a3d40'), PAINT, 0, 'flr'); } m.box(x - .02, x + .02, g, g + 2.35, z, z + .1, FRAME, PAINT, 0, 'flr'); plate(m, x - .55, g + 2.02, z + .08, 'EXIT'); plate(m, x + .55, g + 2.02, z + .08, 'ENTRANCE'); }
  for (let i = 0; i < n; i++) if (rnd(i * 3.7 + x0) < .4) { const x = lerp(x0, x1, (i + .5) / n), h = .5 + .5 * rnd(i + x0), y = g + 1.1 + .4 * rnd(i * 2 + x0); if (doors.some(d => Math.abs(d - x) < 1.4)) continue; m.box(x - h * .36, x + h * .36, y, y + h, z + .004, z + .008, [hex('#d9c23a'), hex('#c8443c'), hex('#e6e2d6'), hex('#4f86b8')][Math.floor(rnd(i + 5 * x0) * 4)], PAINT, .05, 'f'); }       // posters in the panes
}
const kusina = (m, a, b) => { const c = (a + b) / 2; m.box(a, b, 7.55, 9.72, SET, SET + .14, PANEL, PAINT, .12, 'fu'); m.box(c - .98, c + .98, 7.68, 9.64, SET + .14, SET + .34, hex('#b32a28'), PAINT, .08, 'flrtu'); text(m, 'K', c, 8, SET + .35, 1.3, YEL, { t: .2, d: .08 }); glass(m, a, b, 5.1, 7.55, SET + .05, 5, { lit: .5 }); text(m, 'SALUSALO', c, 6.75, SET + .1, .42, YEL, { t: .2, d: .06, gap: .9 }); };      // the food shop upstairs
const flood = m => { m.flood = [...times(5, i => [...mapAt(FA, FB)(4 + i * 8, 1.2), 3.2, 6]), ...times(6, i => [...mapAt(FB, WA)(4 + i * 8, 1), 3, 5]), [...mapAt(FA, FB)(16, 6), 7, 11], [...mapAt(FA, FB)(25, 6), 7, 11], [...mapAt(FB, WA)(16, 6), 7, 11], [...mapAt(FB, WA)(25, 6), 7, 11]].map(([x, z, y, r]) => [x, BASE + y, z, r]); };

function* palad(m) {                                                             // the front on Luis Palad Street
  flood(m); yield;
  front(m, FA, FB, L => {
    const R = L + SET; m.box(0, R, 4.9, WALLTOP, SET - .3, SET, TOP, TRIM, .35, 'fltb'); m.box(-.02, R, WALLTOP - .12, WALLTOP + .02, SET - .34, SET + .05, shade(TOP, .8), PAINT, .4, 'flrtub');
    for (const [a, b] of [[.15, 5.85], [12.4, 14.1], [26.9, 28.3], [34.85, R - .15]]) { slats(m, a, b, 5.05, 10.15, SET + .05); m.box(a, b, 10.15, 10.2, SET, SET + .07, TOP, PAINT, .3, 'ft'); }
    surround(m, 5.9, 12.2, 5.05, 10.5, SET); m.box(6.68, 11.42, 7.75, 9.72, SET, SET + .16, YEL, PAINT, .15, 'fu'); text(m, 'MURA MART', 9.05, 8.75, SET + .17, .56, hex('#23345f'), { t: .2, d: .04, gap: .85 }); m.box(7.1, 11, 8.35, 8.5, SET + .16, SET + .17, hex('#b5372c'), PAINT, 0, 'f'); glass(m, 6.68, 11.42, 5.1, 7.75, SET + .05, 4, { lit: .35 }); text(m, 'GROCERY', 9.05, 6.2, SET + .06, .34, WHITE, { t: .16 });
    if (!m.lo) for (const x of [7.4, 9.05, 10.7]) { bar(m, [x, 10.45, SET + .3], [x, 10.75, SET + 1.15], .05, STEEL); m.box(x - .17, x + .17, 10.5, 10.78, SET + 1.1, SET + 1.32, BLACK, PAINT, 0, 'fblrtu'); }
    bluePanel(m, 14.1, 26.9);
    surround(m, 28.4, 34.8, 5.05, 10.5, SET); kusina(m, 29.18, 34.02);
  }); yield;
  front(m, FA, FB, L => {                                                        // canopy, columns, shopfronts and the grey wall that closes the walk at Rizal Street
    awning(m, 0, 13.6, -4, 1.8, HIGH, .95, 'l'); awning(m, 13.6, 27.4, -4, 2.35, HIGH + .1, .95, 'lr'); awning(m, 27.4, L + 1.8, -4, 1.8, HIGH, .95, 'r'); m.box(.25, L - .3, HIGH - .32, HIGH + .06, -1.12, -.78, CREAMY, TRIM, .3, 'fbu');
    for (const [i, x] of [.45, 6.5, 13.1, 20.1, 27.2, 33.4, 38.5].entries()) column(m, x, -.95, HIGH + .2, i > 4 ? hex('#474c48') : CREAMY); m.box(-.02, .25, soil(m, 0, -2) - .8, 5, -4.2, .02, WALLGREY, TRIM, .5, 'fr');
    m.box(.25, 34.6, 3.95, 5, -4.2, -4, BROWN, PAINT, .2, 'f'); shopfront(m, .25, 12.6, -4, 4, { doors: [8.7], band: hex('#c8a02c'), words: [['MURA MART', 4.4, hex('#23345f')], ['SULIT ARAW ARAW', 9.6, hex('#8f2a22'), .26]] }); shopfront(m, 13.4, 27, -4, 4.1, { doors: [17.6, 20.1, 22.6], lit: .8 }); shopfront(m, 27.6, 34.6, -4, 4, { doors: [31.4], lit: .7, band: PANEL, words: [['KUSINA', 31, WHITE, .45]] });
    for (const x of [13, 27.3]) m.box(x - .4, x + .3, soil(m, x, -4) - .8, 4.1, -4.2, -3.85, BROWN, TRIM, .2, 'flr');
  }); yield;
  const F = mapAt(FA, FB); carpet(m, [F(.2, 3.7), F(39.5, 1.7), F(39.5, -3.9), F(.2, -3.9)], hex('#8d8980'), { type: TRIM, wear: .1, up: .1, step: 1.3 }); m.flood = null;
}
function* nadera(m) {                                                            // the second front, seen from left to right: x counts from the corner of Luis Palad Street
  flood(m); yield;
  front(m, FB, WA, L => {
    m.box(1.4, 48.5, 4.6, WALLTOP, SET - .3, SET, TOP, TRIM, .35, 'fltrb'); m.box(1.4, 48.52, WALLTOP - .12, WALLTOP + .02, SET - .34, SET + .05, shade(TOP, .8), PAINT, .4, 'flrtub');
    for (const [a, b] of [[1.55, 4.05], [10.3, 13.6], [26.7, 29.45], [35.85, 39.4]]) { slats(m, a, b, 4.75, 10.15, SET + .05); m.box(a, b, 10.15, 10.2, SET, SET + .07, TOP, PAINT, .3, 'ft'); }
    surround(m, 4.1, 10.25, 5.05, 10.5, SET); kusina(m, 4.88, 9.47);
    bluePanel(m, 13.6, 26.7);
    surround(m, 29.5, 35.8, 4.75, 10.5, SET); m.box(30.28, 35.02, 8.05, 9.72, SET, SET + .06, PANEL, PAINT, .3, 'fu'); m.box(30.28, 35.02, 4.75, 5.45, SET, SET + .12, WHITE, PAINT, .4, 'ft'); glass(m, 30.28, 35.02, 5.45, 8.05, SET + .05, 5, { lit: .35, col: ['#d9d6cf', '#cf9fae', '#b7a3c4', '#a9bcc6', '#dcdad2'].map(c => shade(hex(c), .8)) });
    surround(m, 39.5, 45, 4.75, 10.5, SET); m.box(40.28, 44.22, 8.75, 9.72, SET, SET + .06, PANEL, PAINT, .3, 'fu'); sheet(m, 40.28, 44.22, 4.75, 8.75, SET + .05, WHITE, PAINT, .3); sheet(m, 45, 48.4, 4.75, 8.75, SET + .05, WHITE, PAINT, .35);
  }); yield;
  front(m, FB, WA, L => {
    awning(m, 1.8, 13.5, -4.5, 1.8, HIGH, .95, 'r'); awning(m, 13.5, L + .1, -4.5, 3.2, LOW, .95, 'lr');
    for (const x of [7.6, 13.9, 20.3, 26.8, 33.3, 39.8, 46.4]) column(m, x, -1, HIGH, BROWN, .45);
    shopfront(m, 4.6, 12.6, -4.5, HIGH, { doors: [8], lit: .7, band: PANEL, words: [['KUSINA', 8]] }); m.box(12.6, 16, -.5, HIGH, -4.8, -4.4, BROWN, TRIM, .25, 'flr'); shopfront(m, 16, 26, -4.5, LOW + .1, { doors: [21], lit: .9 }); m.box(26, 48.5, -.5, LOW + .1, -4.8, -4.45, BROWN, TRIM, .3, 'fl');
    if (!m.lo) for (const x of [13.4, 29.6, 38.2]) times(9, i => m.box(x, x + 1.5, soil(m, x, -4.4) + .9 + i * .16, soil(m, x, -4.4) + 1 + i * .16, -4.45, -4.4, hex('#4a4542'), PAINT, .2, 'ft'));
    const g = soil(m, 50, 0); m.box(48.5, L, g - .5, 4.6, -6, .3, WALLGREY, TRIM, .45, 'flrt'); if (!m.lo) times(13, i => m.quad([49, g + .15 + i * .17, .33], [51.2, g + .15 + i * .17, .33], [51.2, g + .3 + i * .17, .305], [49, g + .3 + i * .17, .305], hex('#c3c6c4'), PAINT, .2));
    m.box(48.52, 49.2, LOW + 1.1, WALLTOP - .6, -9, SET - .1, WALLGREY, TRIM, .4, 'r');
  }); yield;
  const N = mapAt(FB, WA); carpet(m, [N(1.5, .6), N(48.4, .6), N(48.4, -4.4), N(1.5, -4.4)], hex('#87837b'), { type: TRIM, wear: .1, up: .05, step: 1.9 }); m.flood = null;
}
function* backs(m) {                                                             // the grey walls on General Luna and J. P. Rizal Street
  front(m, WA, WB, L => {
    for (const [a, b, y] of [[5.9, 23.4, 10], [23.4, L, WALLTOP]]) { sheet(m, a, b, -.6, y, 0, WALLGREY, PAINT, .04, 3.4); m.box(a, b, y - .1, y + .05, -.25, .06, TOP, PAINT, .4, 'flrtb'); } m.box(23.4, 23.6, 10, WALLTOP, -.25, 0, WALLGREY, TRIM, .4, 'l'); const g = x => soil(m, x, .2);
    m.box(25.6, 26.6, g(26) - .1, g(26) + 2.3, 0, .06, hex('#c4c8c6'), PAINT, .35, 'flrt'); m.box(25.85, 26.35, g(26) + 1.45, g(26) + 1.95, .06, .07, SMOKE, PAINT, 0, 'f'); m.box(28, 31.9, g(30) - .1, g(30) + 3.1, 0, .05, BROWN, PAINT, .3, 'flrt'); roller(m, 28.1, 31.8, g(30), g(30) + 3, .06); m.box(28.3, 31.5, g(30) + 3.25, g(30) + 4.2, .02, .14, hex('#dccb45'), PAINT, .2, 'flrtu'); text(m, 'BAGSAKAN', 29.9, g(30) + 3.55, .15, .38, hex('#2c4f97'), { t: .19 });
    roller(m, 33.6, 38.1, g(36), g(36) + 4, .06); m.box(33.4, 38.3, g(36) + 4, g(36) + 4.2, 0, .12, shade(WALLGREY, .8), TRIM, .5, 'flrtu'); louvres(m, 33.8, 37.9, 6.4, 8.6, .02);
  }); yield;
  front(m, WB, FA, L => {
    sheet(m, 0, 14, -.4, 10, 0, hex('#8b8e93'), PAINT, .05, 3.4); sheet(m, 14, L, -.4, WALLTOP, 0, hex('#8b8e93'), PAINT, .05, 3.4); m.box(0, 14, 9.9, 10.05, -.25, .06, TOP, PAINT, .4, 'ftbr'); m.box(14, L, WALLTOP - .1, WALLTOP + .05, -.25, .06, TOP, PAINT, .4, 'flrtb'); m.box(13.9, 14, 10, WALLTOP, -.25, 0, WALLGREY, TRIM, .4, 'l');
    louvres(m, 2, 6.5, 6.9, 9.1, .02); louvres(m, 8.2, 12.7, 6.9, 9.1, .02); if (!m.lo) for (let x = 0; x < L; x += 2) { const g = Math.min(soil(m, x, .1), soil(m, x + 2, .1)); m.box(x, x + 2, g - .4, g + .47, 0, .22, hex('#9a9893'), TRIM, .6, 'ftlr'); }
    for (let x = 16; x < 46; x += 5) fan(m, x, soil(m, x, .2) + 3.1, .05, .95, .62); m.box(47.4, 48.4, soil(m, 48, 0), soil(m, 48, 0) + 1.8, .2, .26, hex('#6d7a86'), PAINT, .4, 'flrt'); if (!m.lo) times(8, i => m.box(47.5, 48.3, soil(m, 48, 0) + .3 + i * .17, soil(m, 48, 0) + .34 + i * .17, .26, .28, hex('#4a545d'), PAINT, .2, 'f'));
  });
}
const roller = (m, x0, x1, y0, y1, z, col = hex('#b4b7b5')) => { m.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], col, SHEET, .4, null, [[y0, x0], [y0, x1], [y1, x1], [y1, x0]]); if (!m.lo) for (const x of [x0, x1]) m.box(x - .06, x + .06, y0, y1, z - .05, z + .06, shade(col, .6), PAINT, .4, 'flr'); };
const louvres = (m, x0, x1, y0, y1, z) => { m.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], hex('#4b4f52'), PAINT, .2); if (m.lo) return; for (let y = y0 + .02; y < y1 - .1; y += .16) m.quad([x0, y, z + .09], [x1, y, z + .09], [x1, y + .13, z + .02], [x0, y + .13, z + .02], hex('#9da2a4'), PAINT, .4); for (let i = 0; i <= 4; i++) { const x = lerp(x0, x1, i / 4); m.box(x - .04, x + .04, y0, y1, z, z + .11, hex('#83888b'), PAINT, .4, 'flr'); } };
function* roof(m) {                                                              // one low gable of pale sheets between the parapets, a sunken deck at two corners
  front(m, FA, FB, L => {
    const D = -51.9, C = L / 2, e = 9.2, r = 10.55, Y = x => lerp(r, e, Math.abs(x - C) / C), S = hex('#cdc6ba'), T = hex('#c9b5a4'), slope = (x0, x1, z0, z1) => { const n = m.lo ? 1 : 3; for (let i = 0; i < n; i++) { const a = lerp(z1, z0, i / n), b = lerp(z1, z0, (i + 1) / n); m.quad([x0, Y(x0), a], [x1, Y(x1), a], [x1, Y(x1), b], [x0, Y(x0), b], x0 < C - 1 && i !== 1 ? T : S, SHEET, .3, null, [[-a, x0], [-a, x1], [-b, x1], [-b, x0]]); } };
    slope(6, C, D + .3, SET - .3); slope(.2, 6, D + 14, SET - .3); slope(C, 28, D + .3, SET - .3); slope(28, L - 1.7, D + 6, -11); if (!m.lo) m.box(C - .3, C + .3, r - .06, r + .03, D + .3, SET - .3, shade(S, .9), SHEET, .3, 'tlr');
    for (const [a, b, c, d, y, col] of [[.25, 6, D + .3, D + 14, 9, hex('#a08d6e')], [28, L - 1.7, -11, SET - .3, 8.6, hex('#55534e')], [28, L - 1.7, D + .3, D + 6, 8.4, hex('#8d8a84')]]) { m.quad([a, y, d], [b, y, d], [b, y, c], [a, y, c], col, TRIM, .6); m.quad([b, y, c], [b, y, d], [b, Y(b), d], [b, Y(b), c], WALLGREY, TRIM, .4); m.quad([a, y, d], [a, y, c], [a, Y(a), c], [a, Y(a), d], WALLGREY, TRIM, .4); for (const [z, f] of [[c, 0], [d, 1]]) { const q = [[a, y, z], [b, y, z], [b, Y(b), z], [a, Y(a), z]]; f ? m.quad(q[1], q[0], q[3], q[2], WALLGREY, TRIM, .4) : m.quad(...q, WALLGREY, TRIM, .4); } }
    m.box(6.2, 14.2, 9, 12.1, D + .35, D + 5.4, hex('#dcdad3'), TRIM, .4, 'fblrt'); if (!m.lo) { m.in(6.2, 0, D + 5, -PI / 2); louvres(m, .6, 1.8, 10.6, 11.7, .02); m.out(); }
    m.box(L - 1.75, L - 1.45, 9.6, WALLTOP, D + 3.4, SET, shade(TOP, 1.2), TRIM, .4, 'lt'); m.box(.02, .24, 9, WALLTOP, D + 14, SET, shade(WALLGREY, .9), TRIM, .4, 'rt'); m.box(.2, L - 1, 9, 9.95, D, D + .25, WALLGREY, TRIM, .4, 'fb');
    for (const [i, x] of [29.4, 31.6, 33.8].entries()) { m.box(x, x + 1.5, 8.6, 10, -5.4 - (i % 2) * 3, -4.2 - (i % 2) * 3, hex('#c9cac4'), PAINT, .4, 'fblrt'); if (!m.lo) m.lathe(x + .75, 10, -4.8 - (i % 2) * 3, [[.5, 0], [.5, .08], [.42, .08]], hex('#3a3c3c'), PAINT, 12, .1); }
  });
}
// two black posts with coloured boards at the corner, their faces up and down Luis Palad Street, on a yellow kerb with a white kiosk; the tall round post at the other end
function* signs(m) {
  m.flood = [[43.2, 2.4, 11], [41, 0, 9.5], [45.4, 0, 9.5], [2, 2.2, 13], [5.8, 2.2, 13]].map(([x, z, y]) => { const p = mapAt(FA, FB)(x, z); return [p[0], BASE + y, p[1], 4]; });
  front(m, FA, FB, () => {
    const g = soil(m, 42, 0), X = 43.2; m.box(39.3, 44.1, g - .4, g + .5, -1.05, 1.05, YEL, PAINT, .35, 'fblrt'); m.box(39.5, 43.9, g + .5, g + .52, -.85, .85, hex('#8e8a80'), TRIM, .4, 't');
    m.box(39.6, 42.4, g + .5, g + 2.75, -1, .95, hex('#dfe0da'), PAINT, .3, 'fblrt'); m.box(39.45, 42.55, g + 2.75, g + 2.87, -1.12, 1.1, hex('#b9bbb6'), PAINT, .3, 'fblrtu'); if (!m.lo) { m.box(39.9, 41, g + .9, g + 2.4, .95, .97, hex('#4c86b4'), PAINT, .1, 'f'); m.box(40, 40.9, g + 1.7, g + 2.3, .97, .98, hex('#e4dfc8'), PAINT, .1, 'f'); louvres(m, 41.3, 42.2, g + 1, g + 2.2, .96); }
    for (const z of [-1.1, 1.1]) m.box(X - .13, X + .13, g + .5, g + 11.4, z - .13, z + .13, hex('#34383a'), PAINT, .2, 'fblrt'); m.age = .28;
    const boards = [[9.35, 11.5, 1.45, '#2a5fae', 'PRIMARK', WHITE, .5], [8.1, 9.2, 1.02, '#e2b32e', 'MURA', hex('#23345f'), .48], [7, 8, 1.02, '#253f7c', 'MART', WHITE, .4], [5.9, 6.9, 1.02, '#c4302b', 'KUSINA', YEL, .32]];
    for (const [y0, y1, w, c, s, col, h] of boards) { m.box(X - .2, X + .2, g + y0, g + y1, -w, w, hex(c), PAINT, .15, 'fblrtu'); for (const e of [0, PI]) { m.in(X, 0, 0, PI / 2 + e); text(m, s, 0, g + (y0 + y1 - h) / 2, .21, h, col, { t: .2, d: .02, gap: .9 }); m.out(); } }
    m.age = .2; for (const y of [1.7, 2.75, 3.8, 4.85]) { m.box(X - .05, X + .05, g + y, g + y + .95, -.95, .95, hex('#5c676c'), GLASS, 0, 'lr'); m.box(X - .1, X + .1, g + y - .08, g + y, -1, 1, FRAME, PAINT, 0, 'fblrtu'); } m.age = 0; if (!m.lo) for (const z of [-1.9, 1.9]) { bar(m, [X, g + 9, Math.sign(z) * 1.1], [X, g + 9.2, z], .05, STEEL); m.box(X - .15, X + .15, g + 9.1, g + 9.35, z - .15, z + .15, BLACK, PAINT, 0, 'fblrtu'); }
    const x = 3.9, z = 2.2, h = soil(m, x, z); m.box(x - .6, x + .6, h - .2, h + 1.2, z - .6, z + .6, BLACK, PAINT, .3, 'fblrt'); m.lathe(x, h, z, [[.2, 1.2], [.2, 1.6], [.17, 1.6], [.16, 5.2], [.2, 5.2], [.2, 5.4], [.145, 5.4], [.13, 9.2], [.17, 9.2], [.17, 9.4], [.12, 9.4], [.1, 11.4]], hex('#a4a8a8'), PAINT, 12, .3);
    m.box(x - .16, x + .16, h + 10.45, h + 11.75, z - 1.25, z + 1.25, hex('#b32a28'), PAINT, .1, 'fblrtu'); m.box(x - .12, x + .12, h + 9.7, h + 10.4, z - 1.05, z + 1.05, hex('#6f7476'), PAINT, .15, 'fblrtu');
    for (const e of [0, PI]) { m.in(x, 0, z, PI / 2 + e); text(m, 'KUSINA', 0, h + 10.8, .17, .55, WHITE, { t: .2, d: .03, gap: .9 }); text(m, '24 ORAS', 0, h + 9.88, .13, .34, WHITE, { t: .18 }); stroke(m, [[-.85, 0], [-.85, 1.25], [0, 2.05], [.85, 1.25], [.85, 0]].map(p => [p[0], h + 11.75 + p[1]]), .34, 0, .13, YEL); m.out(); }       // a plain house of our own on top
    { const X = -10.2, Z = -49.6, h = soil(m, X, Z); m.box(X - .5, X + .5, h - .5, h + 1, Z - .5, Z + .5, hex('#a9a69d'), TRIM, .4, 'fblrt'); for (const e of [-.62, .62]) m.box(X + e - .06, X + e + .06, h + 1, h + 8.7, Z - .06, Z + .06, STEEL, PAINT, .3, 'fblr'); m.age = .25;      // the post with three boards of the bank at General Luna Street
      for (const [a, b, c, s, col, u] of [[5.3, 8.6, '#1f5a40', 'PRODUCERS', WHITE, .2], [4.35, 5.2, '#d9b53a', 'ATM', BLACK, .42], [3.55, 4.25, '#232527', '24 ORAS', YEL, .26]]) { m.box(X - .8, X + .8, h + a, h + b, Z - .13, Z + .13, hex(c), PAINT, .1, 'fblrtu'); for (const e of [0, PI]) { m.in(X, 0, Z, e); text(m, s, 0, h + (a + b - u) / 2, .14, u, col, { t: .2, gap: .9 }); m.out(); } } m.age = 0; }
  }); m.flood = null;
}
function* things(m) {                                                            // what stands on the forecourt: planters, boards, wheel stops, chain posts, drains
  if (m.lo) return; const stop = (x, z) => { const y = soil(m, x, z) + .1; times(6, i => m.box(x - .9 + i * .3, x - .6 + i * .3, y - .1, y + .11, z - .09, z + .09, i % 2 ? BLACK : YEL, PAINT, .4, 'fblrt')); }, post = (x, z) => { const y = soil(m, x, z); m.box(x - .24, x + .24, y, y + .08, z - .24, z + .24, BLACK, TRIM, .4, 'fblrt'); times(5, i => m.box(x - .035, x + .035, y + .08 + i * .19, y + .27 + i * .19, z - .035, z + .035, i % 2 ? BLACK : YEL, PAINT, .3, 'fblrt')); };
  front(m, FA, FB, () => {
    for (const x of [24.4, 27.4, 30.4, 33.4, 36.4]) stop(x, 3.4); for (const x of [6.6, 9.6]) stop(x, 3.2); for (const x of [14.4, 26.6]) { const y = soil(m, x, 1) + .1; m.lathe(x, y, 2.6, [[.2, 0], [.31, .95], [.33, 1], [.26, 1]], hex('#6b6f73'), TRIM, 9, .2); shrub(m, x, y, 2.6, [[.12, .95], [.42, 1.35], [.36, 1.7], [.02, 2.05]], 90, hex('#4b6b38'), x, .13); }
    for (const [x, c, c2, s] of [[15.1, '#e9ecef', '#2c56a8', 'LIBRE'], [17, '#3c8f78', '#e8e4d6', 'BAGONG BUKAS']]) { const y = soil(m, x, 2.9) + .1; m.box(x - .6, x + .6, y + .12, y + 1.95, 2.88, 2.93, hex(c), PAINT, .05, 'fblrtu'); m.box(x - .52, x + .52, y + 1.3, y + 1.85, 2.93, 2.936, hex(c2), PAINT, .05, 'f'); m.box(x - .52, x + .52, y + .3, y + .95, 2.93, 2.936, shade(hex(c2), .8), PAINT, .05, 'f'); text(m, s, x, y + 1.5, 2.94, s.length > 6 ? .1 : .2, hex(c), { t: .2 }); for (const e of [-.45, .45]) m.box(x + e - .03, x + e + .03, y, y + .12, 2.6, 3.2, BLACK, PAINT, .1, 'fblrt'); }
    { const x = 1.2, z = 3.2, y = soil(m, x, z); m.box(x - .03, x + .03, y, y + 2.5, z - .03, z + .03, STEEL, PAINT, .2, 'fblr'); m.box(x - .3, x + .3, y + 1.6, y + 2.45, z + .03, z + .05, YEL, PAINT, .1, 'fblrtu'); text(m, 'BAWAL', x, y + 2.15, z + .055, .13, BLACK, { t: .2 }); text(m, 'PUMASOK', x, y + 1.85, z + .055, .1, BLACK, { t: .2, gap: .8 }); }
    for (let x = 25; x < 38; x += 3) for (let z = 4; z < 7.6; z += 1.2) m.quad(...[[x, z + 1.2], [x + .1, z + 1.2], [x + .1, z], [x, z]].map(([a, b]) => [a, soil(m, a, b) + .035, b]), shade(YEL, .85), PAINT, .4);      // lines between the parking places
    for (const [x, c, s] of [[12.2, '#c4302b', 'SALE'], [28.9, '#e2b32e', 'BUKAS']]) { const y = soil(m, x, 1) + .1; m.box(x - .32, x + .32, y + .15, y + 1.25, 1.1, 1.14, hex(c), PAINT, .1, 'fblrt'); text(m, s, x, y + .85, 1.15, .2, WHITE, { t: .2 }); m.box(x - .25, x + .25, y, y + .15, 1, 1.25, BLACK, PAINT, .1, 'fblrt'); }
  }); yield;
  front(m, FB, WA, () => { for (const x of [10, 20.5, 29, 37.5, 45.5]) post(x, 4.9); gratings(m, [17, 4.1], [31, 4.1]); gratings(m, [31.4, -4], [31.4, 4.3]); });
}

// ==================== the red corner building across P. Nadera Street: bowed balconies, cream fins over two floors, a round corner
const RP = [330, 132.2], RQ = [339.1, 119.1], RN = [323, 127.31], KIOSK = [320.7, 125.7], CRIMSON = hex('#bb2f3a'), FIN = hex('#efe6cf'), MOSSY = hex('#1f7a5a'), CREAM2 = hex('#efe6c4'), SAND = hex('#c9a468');
const bow = (m, x0, x1, y, out = .75) => {                                       // apron of a balcony, bowed in plan, striped cream and green, with boards below
  const n = m.lo ? 3 : 9, c = (x0 + x1) / 2, h = (x1 - x0) / 2, P = (i, k) => { const a = (i / n * 2 - 1) * PI / 2; return [c + sin(a) * (h + k), cos(a) * (out + k)]; };
  for (const [a, b, k, col] of [[-.12, .0, .06, CREAM2], [0, .12, .1, MOSSY], [.12, .22, .06, CREAM2], [.22, .74, 0, CRIMSON], [.74, .84, .06, CREAM2], [.84, .94, .1, MOSSY], [.94, 1.04, .06, CREAM2]]) for (let i = 0; i < n; i++) { const p = P(i, k), q = P(i + 1, k), N = [p, q, q, p].map((_, j) => { const a = ((i + (j === 1 || j === 2)) / n * 2 - 1) * PI / 2; return [sin(a), 0, cos(a)]; }); m.quad([p[0], y + a, p[1]], [q[0], y + a, q[1]], [q[0], y + b, q[1]], [p[0], y + b, p[1]], col, PAINT, .3, N); if (!m.lo && k) { m.quad([p[0], y + b, p[1]], [q[0], y + b, q[1]], [q[0], y + b, 0], [p[0], y + b, 0], col, PAINT, .4); m.quad([q[0], y + a, q[1]], [p[0], y + a, p[1]], [p[0], y + a, 0], [q[0], y + a, 0], shade(SAND, .7), WOOD, .3); } }
};
const fins = (m, x0, x1, y0, y1, n) => { m.quad([x0, y0, .1], [x1, y0, .1], [x1, y1, .1], [x0, y1, .1], SAND, PAINT, .25); m.box(x0 - .05, x1 + .05, y0 - .12, y0, 0, .62, FIN, PAINT, .3, 'flrtu'); m.box(x0 - .05, x1 + .05, y1, y1 + .14, 0, .66, FIN, PAINT, .3, 'flrtu'); for (let i = 0; i < n; i++) { const x = lerp(x0 + .1, x1 - .1, i / (n - 1)); m.box(x - .1, x + .1, y0, y1, .1, .58, FIN, PAINT, .2, m.lo ? 'f' : 'flr'); } };
function* corner(m) {
  const G = 3.3, F1 = 2.8, H = G + F1 * 2, T = H + 1.45, face = (L, bays, fin, corner) => { const y = G; sheet(m, corner[0], corner[1], y - .3, T, 0, CRIMSON, PAINT, .3, 3);
    for (const [a, b] of bays) for (const f of [0, 1]) { glass(m, a + .25, b - .25, y + f * F1 + .95, y + f * F1 + 2.45, .03, 2, { lit: .25, w: .09 }); bow(m, a, b, y + f * F1 + .02); }
    if (fin) fins(m, fin[0], fin[1], y + .1, H - .05, fin[2]); for (const [q, k, c] of [[H + .1, .14, CREAM2], [H + .28, .1, MOSSY], [H + .42, .14, CREAM2], [T - .22, .12, CREAM2], [T - .1, .16, MOSSY]]) m.box(corner[0], corner[1], q, q + .12, 0, k, c, PAINT, .35, 'ftu'); };
  m.in(0, height(...RP) - BASE + .15, 0); yield;
  front(m, RP, RQ, L => {
    face(L, [[1.5, 4.1], [9.6, 12.3], [12.9, 15.6]], [4.5, 9.2, 10], [1.2, L]); m.box(1.2, L, G - .35, G - .05, 0, .5, CREAM2, PAINT, .4, 'flrtu');
    for (const [a, b] of [[1.3, 1.75], [5.6, 6.1], [9.4, 9.9], [12.6, 13.1], [L - .45, L]]) m.box(a, b, -.6, G - .3, -.1, .06, CRIMSON, TRIM, .35, 'flr'); glass(m, 1.75, 5.6, .15, 2.35, -.35, 4, { lit: .7 }); m.box(1.75, 5.6, 2.35, 2.95, -.2, .7, hex('#1d4a36'), PAINT, .2, 'flrtu'); text(m, 'KAPE AT TINAPAY', 3.67, 2.52, .71, .24, WHITE, { t: .18 }); roller(m, 6.1, 9.4, -.1, 2.9, -.2, hex('#1f4a3a')); m.box(9.9, 12.6, -.4, 2.95, -2.2, -2.1, hex('#e6e4dc'), PAINT, .1, 'f'); if (!m.lo) { times(4, i => m.box(10, 12.5, .5 + i * .5, .54 + i * .5, -2.1, -1.8, hex('#cfd2d0'), PAINT, .1, 'ftu')); times(40, i => { const x = 10.05 + (i % 10) * .245, y = .54 + Math.floor(i / 10) * .5; m.box(x, x + .16, y, y + .22 + .14 * rnd(i), -2.05, -1.9, [hex('#c9d4dc'), hex('#d8574a'), hex('#5b8fc4'), hex('#e6cf6a')][i * 7 % 4], PAINT, 0, 'ft'); }); m.box(9.95, 12.5, 0, .95, -.9, -.5, hex('#dfe6ea'), PAINT, .1, 'ft'); } glass(m, 13.1, L - .45, .15, 2.9, -.3, 2, { lit: .6 });
    m.box(8, L - .1, G - .3, G + 1.45, .08, .98, hex('#1d57b0'), PAINT, .15, 'flrtu'); text(m, 'BOTIKA NG BAYAN', 11.9, G + .5, .99, .5, WHITE, { t: .2, d: .04 }); m.box(.1, L, -.8, -.12, -2.2, 0, hex('#b9b5ab'), TRIM, .4, 'f'); m.box(1.2, L, G - .4, G - .35, -2.2, 0, hex('#cfc9ba'), PAINT, .3, 'u');
  }); yield;
  front(m, RN, RP, L => {
    face(L, [[4.1, 6.9]], null, [3.4, L - 1.2]); sheet(m, 0, 3.4, G - .3, T, 0, hex('#7fb59a'), PAINT, .45, 3); m.box(0, L - 1.2, G - .35, G - .05, 0, .5, CREAM2, PAINT, .4, 'flrtu'); m.box(0, L - 1.2, -.6, G - .3, -.4, -.05, CRIMSON, TRIM, .35, 'f'); m.box(.2, 1.9, -.4, 2.8, -.05, .03, hex('#6b4a34'), WOOD, .3, 'flrt'); glass(m, 2.2, 6.8, .1, 2.7, .02, 4, { lit: .7 }); m.box(2.1, 6.9, 2.7, 2.95, -.05, .25, MOSSY, PAINT, .2, 'flrtu');
    const n = m.lo ? 2 : 6, R = 1.2, P = i => { const a = i / n * PI / 2; return [L - R + sin(a) * R, -R + cos(a) * R, sin(a), cos(a)]; }; for (let i = 0; i < n; i++) { const p = P(i), q = P(i + 1), N = [p, q, q, p].map(v => [v[2], 0, v[3]]), at = (y0, y1, k, col, type = PAINT) => m.quad(...[[p, y0], [q, y0], [q, y1], [p, y1]].map(([v, y]) => [v[0] + v[2] * k, y, v[1] + v[3] * k]), col, type, .3, N); at(G - .3, T, 0, CRIMSON); m.age = .6; at(-.4, G - .3, -.1, SMOKE, GLASS); m.age = .3; const w = i / (n - 1), up = H - .7 - .5 * Math.abs(w * 2 - 1) ** 2; if (i && i < n - 1 || m.lo) at(G + .9, up, .02, SMOKE, GLASS); m.age = 0; at(G + .75, G + .9, .05, CREAM2); at(G - .35, G + .55, .12, hex('#1d4a36')); at(H + .1, H + .22, .14, CREAM2); at(H + .28, H + .4, .1, MOSSY); at(T - .22, T, .14, CREAM2); }
  }); yield;
  const B2 = [332.1, 114.21]; front(m, B2, RN, L => sheet(m, 0, L, -.8, T, 0, hex('#8fb59d'), PAINT, .6, 4)); front(m, RQ, B2, L => sheet(m, 0, L, -.8, T, 0, hex('#a9b8a8'), PAINT, .65, 4));
  front(m, RP, RQ, L => { m.quad([0, H + .4, -1], [L, H + .4, 0], [L, H + .4, -8.5], [0, H + .4, -8.5], hex('#9b978d'), TRIM, .5); for (const [a, b, c, d] of [[1.2, L, -.2, 0], [.1, L, -8.5, -8.3]]) m.box(a, b, H + .4, T, c, d, CRIMSON, PAINT, .4, 'fbt'); for (const x of [0, L - .2]) m.box(x, x + .2, H + .4, T, -8.4, -1.2, CRIMSON, PAINT, .4, 'lrt');
    m.box(4, L - 1, H + .4, H + 3.1, -6.9, -2.4, CRIMSON, PAINT, .4, 'fblr'); if (!m.lo) for (const x of [5, 8.6, 12.2]) glass(m, x, x + 2.2, H + 1.2, H + 2.6, -2.37, 2, { lit: .2 }); const y = H + 3.1, S = hex('#4f6f5c'), a = [3.2, y, -1.7], b = [L - .2, y, -1.7], c = [L - .2, y, -7.8], d = [3.2, y, -7.8], e = [7, y + 1.4, -5], f = [L - 4, y + 1.4, -5]; m.quad(a, b, f, e, S, SHEET, .3); m.quad(c, d, e, f, S, SHEET, .3); m.quad(b, c, f, f, S, SHEET, .3); m.quad(d, a, e, e, S, SHEET, .3); m.quad(d, c, b, a, shade(S, .6), PAINT, .2); }); m.out();
}
// the one-storey fruit kiosk in the gap beside the red building: rusty sheet roof, grey roller, yellow posts, melons in front
function* kiosk(m) { m.age = .6; front(m, KIOSK, RP, () => { const y = soil(m, 1.4, .1), Y = hex('#d8b43a'), R = hex('#8a5038'); m.box(.05, 2.75, y - .5, y + 2.6, -3.6, -.02, hex('#b9b2a2'), PAINT, .6, 'fblr'); roller(m, .4, 2.4, y, y + 2.2, 0, hex('#8f9396')); m.twice(() => m.quad([-.05, y + 2.45, 1.3], [2.8, y + 2.45, 1.3], [2.8, y + 3.05, -3.7], [-.05, y + 3.05, -3.7], R, SHEET, .9));
  for (const x of [.08, 2.68]) m.box(x - .05, x + .05, y - .2, y + 2.48, 1.15, 1.25, Y, PAINT, .4, 'fblr'); m.box(.3, 2.5, y, y + .5, .5, 1.1, hex('#7a5a3c'), WOOD, .5, 'fblrt'); if (!m.lo) times(14, i => m.lathe(.48 + i % 7 * .3, y + .5, .66 + (i > 6) * .28, [[0, 0], [.13, .06], [.14, .14], [.07, .25], [0, .27]], hex(['#3f6b35', '#5a8a45', '#c9a83a'][i % 3]), PAINT, 7, .1)); }); }
export function primark() {
  const F = mapAt(FA, FB), N = mapAt(FB, WA), Z = mapAt(WB, FA), G = mapAt(WA, WB), h = (M, x = 0) => { const p = M(0, 1), q = M(x, 0); return Math.atan2(q[0] - p[0], p[1] - q[1]); };
  carpet({ lo: true, o: [0, 0, 0] }, [F(0, 1), F(39, 1), F(39, 10), F(0, 10)]); carpet({ lo: true, o: [0, 0, 0] }, [N(0, 5.4), N(52, 5.4), N(52, .4), N(0, .4)]);                              // no plants on the aprons
  for (const [M, x, z, y] of [[F, 7, .4, 3.6], [F, 20.5, 2, 3.8], [F, 33, .4, 3.6], [N, 10, .4, 3.6], [N, 22, 1.4, 3.2], [N, 36, 1.4, 3.2], [F, 43.2, 0, 9]]) lamps.push([M(x, z)[0], BASE + y, M(x, z)[1]]);
  const put = (M, list) => (W.parked ??= []).push(...list.map(([k, x, z, turn = 0], i) => [k, ...M(x, z), h(M) + turn + .05 * sin(i * 3 + x), rnd(i * 1.7 + x)]));
  put(F, [['car', 25.9, 6], ['auv', 28.9, 6.1], ['car', 31.9, 5.9], ['auv', 34.9, 6], ['car', 5.2, 6.2, .5], ['auv', 9, 6.3, .5], ['tricycle', 37.9, 5.2, PI]]);
  put(N, [['tricycle', 12.4, 2.6, 1.4], ['tricycle', 18.6, 2.4, 1.5], ['tricycle', 33.6, 3, 2.9], ['tricycle', 40.6, .6, 2.9], ['tricycle', 43.4, .5, 2.9], ['tricycle', 46.2, .7, 2.9], ...[15.2, 16.1, 27.4, 28.3, 29.2, 30.1, 32.9, 34.8, 35.7, 36.6, 37.5].map(x => ['motorbike', x, -2.4, .25])]);
  put(Z, [['tricycle', 10.4, .8, PI / 2], ['auv', 14.6, .9, PI / 2], ['tricycle', 18.6, 1, PI / 2]]); put(G, [4.6, 5.4, 6.2, 7, 11.6, 12.4, 13.2].map(x => ['motorbike', x, .95, .3]));
  return sight('primark', [299, BASE, 141, Math.atan2(23, 31.6)], [palad, nadera, backs, roof, signs, corner, kiosk], [things]);
}
