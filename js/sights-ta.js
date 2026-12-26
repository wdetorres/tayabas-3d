// The Taaw monument at the west end of Trece de Agosto Street, with its small plaza and the crossing round it, as in pictures of September and October 2025 and September 2026.
// Frame: 0,0 the middle of the obelisk, z out along the street to the east-south-east (over the plaza to its entrance), x to the houses on the north side. js/world.js lays the lanes and the walls that stop a vehicle in the same axes.
import { W, height } from './world.js';
import { hex } from './kit.js';
import { BLOCK, TRIM, PAINT, GLOW, RUBBLE } from './masonry.js';
import { sight, lerp, rnd, shade, times, soil, bar, tube, skin, oval, text, leaves, shrub, carpet, finer, lamps } from './sights-lmtown.js';

const { sin, cos, PI, max, min, hypot } = Math, TAU = PI * 2, AT = [-28.15, height, -344.05, .3417];
const PURE = hex('#efeee8'), GOLD = hex('#ecd182'), WASH = hex('#b5ab9b'), EDGE = hex('#8f877a'), BLACK = hex('#1c1b1b'), CEMENT = hex('#a19d93'), CREAM = hex('#e6dcc0'), SLATE = hex('#8a857b'), BUFF = hex('#b09f86'), CLAY = hex('#a0695a'), JOINT = hex('#5f3a31'), COPPER = hex('#8e5631'), PLATE = hex('#c9a13c'), LED = [214, 230, 255];
const map = (m, x, z) => { const p = m.world(x, 0, z); return [p[0], p[2]]; };
// square block that narrows upwards: half widths a below, b above
const taper = (m, y0, y1, a, b, col, wear = .04, type = PAINT) => { for (const [x, z] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) { const P = (u, w, y) => [x * w + z * u * w, y, z * w - x * u * w]; m.quad(P(-1, a, y0), P(1, a, y0), P(1, b, y1), P(-1, b, y1), col, type, wear); } };
const chips = (m, fn) => finer(m, 11, 11, fn);                                   // washed-out pebbles of about a centimetre
const cap = (m, y, a, col) => m.box(-a, a, y - .01, y, -a, a, col, TRIM, .2, 't');
const POSTS = [[.57, 1.73], [1.72, .62], [1.72, -.62], [.57, -1.73], [-.57, -1.73], [-1.72, -.62], [-1.72, .62], [-.57, 1.73]];

const SPOTS = [[-1.05, 1.85], [1.05, 1.85]];                                      // two small white floodlights on the lower step, as on 3 September 2025
function* obelisk(m) {
  m.age = .15; m.ground = -.2; chips(m, () => { for (const [r, a, b] of [[2.1, -.6, .17], [1.425, .17, .35]]) { m.box(-r, r, a, b, -r, r, EDGE, TRIM, .35, 'fblr'); m.box(-r, r, b - .01, b, -r, r, WASH, RUBBLE, 0, 't'); } }); if (!m.lo) for (const [a, y] of [[2.1, .17], [1.425, .35]]) for (const k of [-1, 1]) { m.box(-a, a, y, y + .004, k > 0 ? a - .06 : -a, k > 0 ? a : .06 - a, shade(WASH, .9), TRIM, .3, 't'); m.box(k > 0 ? a - .06 : -a, k > 0 ? a : .06 - a, y, y + .004, -a, a, shade(WASH, .9), TRIM, .3, 't'); }
  m.flood = SPOTS.map(([x, z]) => [...m.world(x, .55, z), 1.5]); m.in(0, .35, 0); m.age = 0; m.ground = -1; taper(m, 0, .19, .66, .66, GOLD); taper(m, .19, .23, .66, .63, GOLD); taper(m, .23, .99, .63, .63, PURE);
  for (const t of m.lo ? [0, PI / 2, PI, -PI / 2] : [0, PI / 2, PI, -PI / 2]) { m.in(0, 0, 0, t); m.box(-.515, .515, .38, .84, .63, .634, shade(PURE, .93), PAINT, .1, 'f'); if (!m.lo) for (const [a, b, c, d] of [[-.555, .555, .84, .88], [-.555, .555, .34, .38], [-.555, -.515, .38, .84], [.515, .555, .38, .84]]) m.box(a, b, c, d, .63, .655, GOLD, PAINT, .1, 'flrtu'); m.out(); }
  // cornice, block, the hollow curve up to the shaft
  for (const [a, b, y0, y1, c] of [[.63, .66, .99, 1.03, GOLD], [.66, .71, 1.03, 1.08, GOLD], [.715, .715, 1.08, 1.16, GOLD]]) taper(m, y0, y1, a, b, c); cap(m, 1.16, .715, GOLD); taper(m, 1.16, 1.34, .585, .585, PURE); cap(m, 1.34, .585, PURE);
  const n = m.lo ? 1 : 5, w = i => .56 - .18 * sin(i / n * PI / 2); for (let i = 0; i < n; i++) taper(m, 1.34 + .16 * (1 - cos(i / n * PI / 2)), 1.34 + .16 * (1 - cos((i + 1) / n * PI / 2)), w(i), w(i + 1), PURE);
  taper(m, 1.5, 1.56, .395, .395, GOLD); cap(m, 1.56, .395, GOLD); taper(m, 1.56, 3.05, .36, .265, PURE); taper(m, 3.05, 3.09, .265, .3, GOLD); taper(m, 3.09, 3.17, .3, .3, GOLD); cap(m, 3.17, .3, GOLD); taper(m, 3.17, 3.43, .25, .002, PURE); m.out(); m.flood = null; yield;
  for (const [x, z] of POSTS) m.lathe(x, .17, z, [[.12, 0], [.12, .05], [.105, .07], [.105, .84], [.09, .92], [.05, .96], [.005, .97]], PURE, PAINT, m.lo ? 6 : 14, .12); if (m.lo) return;
  for (const [x, z] of SPOTS) { m.lathe(x, .17, z, [[.055, 0], [.055, .02], [.02, .04], [.02, .1]], PURE, PAINT, 8, 0); tube(m, [[x, .27, z + .06, .035], [x * .97, .31, z, .055], [x * .94, .36, z - .08, .06]], PURE, { n: 8 }); m.age = 1; m.quad([x * .94 + .05, .33, z - .085], [x * .94 - .05, .33, z - .085], [x * .94 - .05, .42, z - .075], [x * .94 + .05, .42, z - .075], LED, GLOW, 0); m.age = 0; }
  // heavy chains, each link turned against the next one
  POSTS.forEach((a, i) => { const b = POSTS[(i + 1) % 8], L = hypot(b[0] - a[0], b[1] - a[1]) - .2, k = Math.round(L * 1.09 / .085), P = t => { const u = lerp(.1, L + .1, t) / (L + .2); return [lerp(a[0], b[0], u), .92 - .2 * 4 * t * (1 - t), lerp(a[1], b[1], u)]; }; for (let j = 0; j < k; j++) j % 2 ? bar(m, P(j / k), P((j + 1.3) / k), .055, BLACK, PAINT, .1, .02) : bar(m, P(j / k), P((j + 1.3) / k), .02, BLACK, PAINT, .1, .055); });
}
// ---------- the plaza: x -2.95..2.75, z 6.4..15.4; its floor goes with the ground, evenly between the corners
const X0 = -2.95, X1 = 2.75, Z0 = 6.4, Z1 = 15.4, BZ = 10.57;
const floorOf = m => { const c = [[X0, Z0], [X1, Z0], [X1, Z1], [X0, Z1]].map(p => soil(m, ...p)); return (x, z) => { const u = (x - X0) / (X1 - X0), v = (z - Z0) / (Z1 - Z0); return lerp(lerp(c[0], c[1], u), lerp(c[3], c[2], u), v) + .1; }; };
function* plaza(m) {
  const y = floorOf(m), Q = (a, b, c, d, col, up = 0, type = TRIM, wear = .3) => m.quad([a, y(a, d) + up, d], [b, y(b, d) + up, d], [b, y(b, c) + up, c], [a, y(a, c) + up, c], col, type, wear); m.age = .2; m.ground = -1e9;
  // the walls, with the side their lamps shine to; at night the lamps wash over the floor
  const a = X0 + .15, b = X1 - .15, c = Z0 + .15, d = Z1 - .15, SIDES = [[[a, c], [b, c], hex('#6e6d6a'), BLOCK, [0, 1]], [[b, c], [b, d], CREAM, TRIM, [-1, 0]], [[a, d], [a, c], CREAM, TRIM, [1, 0]], [[a, d], [-1.1, d], CREAM, TRIM, [0, -1]], [[.9, d], [b, d], CREAM, TRIM, [0, -1]]];
  const LIT = SIDES.flatMap(([p, q, , , n]) => { const k = Math.round(hypot(q[0] - p[0], q[1] - p[1]) / 1.15); return times(k, i => [lerp(p[0], q[0], (i + .5) / k) + n[0] * .15, lerp(p[1], q[1], (i + .5) / k) + n[1] * .15, ...n]); });
  m.flood = LIT.map(([x, z, u, w]) => [...m.world(x + u * .1, y(x, z) + .34, z + w * .1), .75]); { const n = m.lo ? 2 : 10, k = m.lo ? 3 : 16, X = i => lerp(X0 + .1, X1 - .1, i / n), Z = j => lerp(Z0 + .1, Z1 - .1, j / k); for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) Q(X(i), X(i + 1), Z(j), Z(j + 1), CLAY); } m.flood = null;
  m.quad([X0 + .1, y(X0, Z1) - .5, Z1 - .1], [X1 - .1, y(X1, Z1) - .5, Z1 - .1], [X1 - .1, y(X1, Z1), Z1 - .1], [X0 + .1, y(X0, Z1), Z1 - .1], CEMENT, TRIM, .5);
  if (!m.lo) { // stamped cobbles laid like fish scales, a border of slabs along the walls
    const r = .3, ok = (x, z) => x > X0 + .72 && x < X1 - .72 && z > Z0 + .72 && z < Z1 - .35 && !(Math.abs(x) < 1.02 && Math.abs(z - BZ) < 1.02), seg = (a, b, w) => { const l = hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [-(b[1] - a[1]) / l * w, (b[0] - a[0]) / l * w], p = [[a[0] + n[0], a[1] + n[1]], [a[0] - n[0], a[1] - n[1]], [b[0] - n[0], b[1] - n[1]], [b[0] + n[0], b[1] + n[1]]].reverse().map(([x, z]) => [x, y(x, z) + .006, z]); m.quad(...p, JOINT, PAINT, .1); };
    for (let j = 0; j < 30; j++) for (let i = 0; i < 12; i++) { const cx = X0 + .7 + (i + (j % 2) / 2) * r * 2, cz = Z0 + .7 + j * r; for (const [q, w] of [[r, .014], [r * .62, .009]]) for (let k = 0; k < 6; k++) { const P = t => [cx + cos(t) * q, cz + sin(t) * q], a = P(k * PI / 6), b = P((k + 1) * PI / 6); if (ok(...a) && ok(...b)) seg(a, b, w); } }
    for (const [a, b, c, d] of [[X0 + .3, X0 + .7, Z0 + .3, Z1 - .3], [X1 - .7, X1 - .3, Z0 + .3, Z1 - .3], [X0 + .7, X1 - .7, Z0 + .3, Z0 + .7]]) { Q(a, b, c, d, shade(CLAY, .82), .005); if (d - c > 1) for (let z = c; z < d; z += .6) seg([a, z], [b, z], .008); else for (let x = a; x < b; x += .6) seg([x, c], [x, d], .008); }
    chips(m, () => Q(-1, 1, BZ - 1, BZ + 1, SLATE, .01, RUBBLE, 0)); yield;
  }
  // low walls: cream, the one towards the obelisk faced with dark split stone; warm lamps let into the inner faces
  m.flood = LIT.map(([x, z, u, w]) => [...m.world(x + u * .22, y(x, z) + .3, z + w * .22), .5]);
  for (const [p, q, col, type] of SIDES) { const k = m.lo ? 1 : 2 * Math.round(hypot(q[0] - p[0], q[1] - p[1]) / 1.15), P = (i, h) => { const x = lerp(p[0], q[0], i / k), z = lerp(p[1], q[1], i / k); return [x, y(x, z) + h, z]; }, g = (h, t) => { for (let i = 0; i < k; i++) bar(m, P(i, h), P(i + 1, h), .3 + t, h > .45 ? CREAM : col, h > .45 ? TRIM : type, .3, h > .45 ? .07 : .95); }; type === BLOCK ? finer(m, 2.6, 3.2, () => g(.01, 0)) : g(.01, 0); g(.52, .06); } m.flood = null;
  m.age = .5; for (const [x, z, u, w] of LIT) { const v = y(x, z) + .3, e = m.lo ? .1 : .06, f = u ? .012 : e, g = w ? .012 : e; m.box(x - f, x + f, v, v + .09, z - g, z + g, [255, 206, 140], GLOW, 0, 'fblr'); } m.age = .2;
  for (const [x, z] of [[a, c], [b, c], [a, d], [b, d], [-1.1, d], [.9, d]]) { const v = y(x, z); m.box(x - .19, x + .19, v - .5, v + .6, z - .19, z + .19, CREAM, TRIM, .15, 'fblrt'); if (!m.lo) m.box(x - .22, x + .22, v + .6, v + .66, z - .22, z + .22, CREAM, TRIM, .3, 'fblrtu'); }
}
const LAMPS = [[-.16, .54, .3, [40, 215, 90]], [.22, .54, .3, [235, 45, 35]], [-.55, -.3, .3, [40, 215, 120]], [-.55, .12, .3, [40, 120, 235]], [.55, .28, .3, [60, 80, 255]], [1.15, .1, 0, [70, 90, 255]], [0, 1.6, 0, [235, 45, 35]]];      // x, z, height, colour; the last two lie in the floor
function* bust(m) {
  const v = floorOf(m)(0, BZ); m.in(0, v, BZ); m.age = .05; m.ground = -.2; m.flood = LAMPS.map(([x, z, h]) => [...m.world(x, h + .06, z), .8]); chips(m, () => { m.box(-.675, .675, -.2, .3, -.675, .675, BUFF, TRIM, .3, 'fblr'); m.box(-.675, .675, .29, .3, -.675, .675, SLATE, RUBBLE, 0, 't'); }); m.box(-.375, .375, .3, 1.56, -.375, .375, PURE, PAINT, .06, 'fblrt'); m.flood = null; m.in(0, .05, 0);
  m.box(-.25, .25, .55, 1.35, .375, .39, PLATE, PAINT, .05, 'flrt'); if (!m.lo) { const D = shade(PLATE, .45); for (const [a, b, c, d] of [[-.235, .235, 1.325, 1.335], [-.235, .235, .565, .575], [-.235, -.225, .575, 1.325], [.225, .235, .575, 1.325]]) m.box(a, b, c, d, .39, .392, D, PAINT, 0, 'f');
    m.slab(times(14, i => [sin(i * PI / 7) * .05, 1.255 + cos(i * PI / 7) * .05]), .39, .394, D, PAINT, 0); ['BANTAYOG NG', 'MGA BAYANI', 'NG TAAW'].forEach((s, i) => text(m, s, 0, 1.13 - i * .062, .391, .042, D, { t: .17, d: .001 })); text(m, '(TAAW MONUMENT)', 0, .955, .391, .025, D, { t: .17, d: .001 }); for (let i = 0; i < 9; i++) m.box(-.19, .19 - .1 * rnd(i + 3), .9 - i * .034, .907 - i * .034, .39, .391, D, PAINT, 0, 'f'); } m.out();
  // plain bronze bust of ours, coat and tie, no likeness
  if (m.lo) { m.box(-.26, .26, 1.56, 1.86, -.13, .13, COPPER, PAINT, .1, 'fblrt'); m.box(-.1, .1, 1.86, 2.2, -.1, .12, COPPER, PAINT, .1, 'fblrt'); } else {
    const o = { type: PAINT, wear: .12 }, P = (list, f) => list.map(([y, a, b, z = 0]) => oval(y, 0, z, a, b, 22, f)); m.box(-.17, .17, 1.56, 1.62, -.12, .12, shade(COPPER, .8), PAINT, .1, 'fblrt');
    skin(m, P([[1.62, .14, .1], [1.66, .2, .125], [1.74, .265, .14], [1.83, .285, .135], [1.89, .265, .12], [1.93, .2, .105], [1.96, .1, .085], [1.975, .075, .078, .005], [2.03, .066, .07, .012]]), COPPER, o);
    skin(m, P([[2.0, .045, .05, .035], [2.03, .078, .086, .025], [2.08, .094, .108, .02], [2.14, .102, .118, .015], [2.2, .104, .12, .01], [2.26, .094, .108, .004], [2.3, .068, .08], [2.32, .03, .036], [2.322, .003, .003]]), COPPER, o); skin(m, P([[2.17, .109, .11, -.012], [2.22, .11, .122, -.004], [2.275, .098, .114, -.002], [2.315, .068, .08], [2.336, .02, .026], [2.338, .002, .002]]), shade(COPPER, .62), o);
    const C = shade(COPPER, .7); tube(m, [[0, 2.17, .124, .007], [0, 2.13, .142, .014], [0, 2.118, .138, .013], [0, 2.112, .124, .004]], COPPER, { n: 6 }); for (const k of [-1, 1]) { tube(m, [[k * .102, 2.17, .005, .01], [k * .114, 2.14, 0, .02], [k * .102, 2.1, .008, .008]], COPPER, { n: 6 }); tube(m, [[k * .018, 2.178, .121, .005], [k * .045, 2.183, .112, .008], [k * .068, 2.174, .094, .004]], C, { n: 5 }); for (const [q, c] of [[0, shade(COPPER, 1.25)], [1, C]]) { const e = q ? .016 : 0, L = [[k * .008, 1.7, .148 - e], [k * (.1 + e), 1.8, .148 - e], [k * (.125 + e), 1.88, .128 - e], [k * .062, 1.965, .092 - e]]; m.quad(...(k > 0 ? L : [L[1], L[0], L[3], L[2]]), c, PAINT, .1); } } m.box(-.03, .03, 2.075, 2.082, .1, .13, C, PAINT, 0, 'f'); m.slab([[-.022, 1.76], [0, 1.73], [.022, 1.76], [.014, 1.92], [-.014, 1.92]], .12, .152, C, PAINT, .1);
  }
  // round coloured lamps let into the slab
  for (const [x, z, h, c] of LAMPS) { if (!m.lo) m.lathe(x, h, z, [[.06, 0], [.06, .025], [.045, .03]], hex('#b9bcbd'), PAINT, 10, 0); m.flood = [[...m.world(x, h + .2, z), 1]]; m.lathe(x, h, z, [[.044, .03], [.03, .042], [.002, .044]], c, PAINT, m.lo ? 5 : 10, 0); } m.flood = null; m.out(); yield;
}
// ---------- round it: cement up to the houses, poles with their wires, a shrub in old tyres
function* ground(m) { m.age = .35; m.ground = -1e9; for (const R of [[[-6.4, -14], [5, -17], [6.8, -6], [6.8, 14.4], [6.4, 26], [-6.6, 26], [-7.6, 13], [-7.6, 1]]]) carpet(m, R.map(p => map(m, ...p)), CEMENT, { type: TRIM, wear: .3, step: 1.1, up: .035 }); if (m.lo) return;
  // joints of the slabs and the cracks between them
  const line = (a, b, w, c) => { const l = hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], k = Math.ceil(l / 1.1); for (let i = 0; i < k; i++) { const P = (t, s) => { const x = lerp(a[0], b[0], t) - u[1] * w * s, z = lerp(a[1], b[1], t) + u[0] * w * s; return [x, soil(m, x, z) + .041, z]; }; m.quad(P(i / k, 1), P((i + 1) / k, 1), P((i + 1) / k, -1), P(i / k, -1), c, PAINT, .1); } }, J = hex('#6d6a62');
  for (const x of [-5, -2.6, 2.6, 5.6]) line([x, -12.5], [x, 25.5], .013, J); for (let z = -12; z < 26; z += 3.3) line([-6.3, z], [6.3, z], .011, J);
  for (let i = 0; i < 16; i++) { let x = -5.5 + 11 * rnd(i + 2), z = -11 + 35 * rnd(i * 3 + 7), t = rnd(i + 60) * TAU; for (let k = 0; k < 7; k++) { t += (rnd(i * 9 + k) - .5) * 1.3; const q = [max(-6.2, min(6.2, x + cos(t) * .5)), z + sin(t) * .5]; line([x, z], q, .006, shade(J, .85)); [x, z] = q; } } yield; }
const sag = (m, a, b, d, r = .011) => { if (!m.lo) tube(m, times(9, i => { const t = i / 8; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - d * 4 * t * (1 - t), lerp(a[2], b[2], t), r]; }), BLACK, { n: 3 }); };
const MAST = [[5.35, -6.05, 8.6, 1], [-5.3, -5.5, 7.4, 0], [6.05, 14.1, 8.6, 1]];
function* poles(m) {
  for (const [x, z, h, lit] of MAST) { const y = soil(m, x, z), k = x > 0 ? -1 : 1; m.in(x, y, z); m.age = .3; m.ground = 0; m.lathe(0, 0, 0, [[.14, -.4], [.11, h * .6], [.085, h]], lit ? hex('#8e8d88') : hex('#4d443b'), TRIM, m.lo ? 6 : 10, .4); if (lit) for (let i = 0; i < 4; i++) m.lathe(0, .1 + i * .3, 0, [[.146, 0], [.144, .3]], i % 2 ? BLACK : hex('#d8b52c'), PAINT, m.lo ? 6 : 10, .3);
    bar(m, [0, h - .5, -.8], [0, h - .5, .8], .09, hex('#6b6258')); if (!m.lo) for (const q of [-.7, -.25, .25, .7]) m.lathe(0, h - .45, q, [[.02, 0], [.045, .05], [.045, .12], [.01, .14]], hex('#c9c6bb'), PAINT, 6, .1);
    if (lit) { const e = [k * 1.5, h - 1.55, 0]; tube(m, [[0, h - 2.1, 0, .03], [k * .5, h - 1.7, 0, .028], [k * 1.2, h - 1.55, 0, .025]], hex('#a5a8a8'), { n: 6 }); m.box(e[0] - .32, e[0] + .32, e[1] - .02, e[1] + .06, -.12, .12, hex('#c4c7c7'), PAINT, .1, 'fblrt'); m.age = 1; m.box(e[0] - .28, e[0] + .28, e[1] - .035, e[1] - .02, -.1, .1, LED, GLOW, 0, 'fblru'); if (m.lo) lamps.push(m.world(e[0], e[1] - .1, 0)); } m.out(); }
  yield; const top = (i, q, dy = 0) => { const [x, z, h] = MAST[i]; return [x, soil(m, x, z) + h - .32 + dy, z + q]; }; for (const q of [-.7, -.25, .25, .7]) { sag(m, top(0, q), top(2, q), .55 + .2 * rnd(q)); sag(m, top(1, q), top(0, q), .3); } for (let i = 0; i < 5; i++) { sag(m, top(0, 0, -1 - i * .13), top(2, 0, -1.1 - i * .1), .7 + .35 * rnd(i), .016); sag(m, top(0, 0, -1.1), [6.8, soil(m, 6, -10 + i * 5) + 5.2 + rnd(i), -11 + i * 5.2], .3, .009); sag(m, top(1, 0, -.8), [-6.5 - 1.5 * rnd(i), soil(m, -7, 0) + 3.4 + rnd(i + 4), -12 + i * 5], .35, .009); }
}
function* shrubs(m) {
  for (const [x, z, s] of [[-1.75, -3.35, 1], [-1.7, -4.25, 1.08], [-1.8, -5.15, .95]]) { const y = soil(m, x, z); m.age = .3; for (let i = 0; i < 2; i++) m.lathe(x + .03 * i, y + i * .2, z, [[.2, 0], [.31, .03], [.34, .1], [.31, .17], [.2, .2]], hex('#262626'), PAINT, m.lo ? 7 : 14, .5); if (m.lo) { m.lathe(x, y + .4, z, [[.2, 0], [.7, .7], [.5, 1.2], [.1, 1.4]], hex('#4a6b35'), PAINT, 6, 0); continue; }
    for (let i = 0; i < 6; i++) { const t = i * 1.05 + s * 9; tube(m, [[x + sin(t) * .06, y + .35, z + cos(t) * .06, .02], [x + sin(t) * .2, y + .8, z + cos(t) * .2, .016], [x + sin(t) * .42, y + 1.2, z + cos(t) * .42, .01]], hex('#5a4a38'), { n: 4 }); }
    shrub(m, x, y, z, [[.12, .92], [.55, 1], [.72 * s, 1.25], [.6 * s, 1.6], [.32, 1.82 * s], [.03, 1.9 * s]], 420, hex('#5b8a3a'), 7 + z, .08); leaves(m, 40, (i, r) => { const t = r(1) * TAU, h = 1.1 + .7 * r(2), R = .74 * s - .5 * max(0, h - 1.3); return [[x + sin(t) * R, y + h, z + cos(t) * R], [sin(t), .4, cos(t)], .03]; }, hex('#f2efe6'), 31 + z); }
  for (const [x, z] of POTS) m.lathe(x, soil(m, x, z), z, [[.13, 0], [.19, .26], [.21, .28], [.21, .32], [.16, .3]], hex(rnd(z * 3) < .5 ? '#8a4f38' : '#3b3a38'), TRIM, m.lo ? 5 : 10, .4);
}
const POTS = [[6.35, -4.9], [6.45, -4.1], [6.3, -3.4], [6.45, -2.6], [6.35, -1.9], [6.45, -1.1], [6.35, 5.9], [6.4, 6.6]];      // potted crotons and cordylines along the houses north of it (pictures of 2021 and 2024)
// flowers and candles of 3 September at the foot of the pedestal
function* flowers(m) {
  if (m.lo) return; const y = .35; for (const [x, c, s] of [[-.32, '#f0ece2', 3], [.34, '#e3b93a', 11]]) { m.in(x, y + .02, .98); const P = (t, r, k = 0) => [sin(t) * r, .33 + cos(t) * r, -.12 * (cos(t) * r + .33) / .33 + k]; tube(m, times(15, i => [...P(i * TAU / 14, .24), .05]), hex('#3f6130'), { n: 6 }); leaves(m, 150, (i, r) => { const t = r(1) * TAU, k = r(2) * TAU; return [P(t, .24 + .07 * cos(k), .07 * sin(k)), [sin(t) * cos(k), .2 + cos(t) * cos(k), sin(k) + .4], .035]; }, hex('#54803c'), s); leaves(m, 60, (i, r) => { const t = r(1) * TAU; return [P(t, .2 + .08 * r(2), .07), [sin(t) * .3, .4, 1], .032]; }, hex(c), s + 40); m.out(); }
  for (let i = 0; i < 7; i++) { const x = -.6 + i * .2 + .05 * rnd(i), z = 1.22 + .1 * rnd(i + 9), h = .06 + .07 * rnd(i + 20); m.age = 0; m.lathe(x, y, z, [[.018, 0], [.016, h]], i % 3 ? PURE : hex('#b33a34'), PAINT, 6, 0); m.age = 1; m.lathe(x, y + h, z, [[.004, 0], [.01, .015], [.001, .045]], [255, 196, 96], GLOW, 5, 0); }
}
export function taaw() {
  const at = [AT[0], height(AT[0], AT[2]), AT[2], AT[3]], P = (x, z) => [AT[0] + .335 * x + .942 * z, AT[2] - .942 * x + .335 * z], E = Math.atan2(.942, -.335);      // E: heading of a vehicle that looks down the street to the east
  (W.parked ??= []).push(...[['tricycle', -.6, -7, .1, .3], ['tricycle', -1, -9.7, -.08, .7], ['motorbike', .35, -5, 1.3, .2], ['motorbike', .4, -4.1, 1.45, .6], ['tricycle', -3.7, 24.8, .12, .4], ['tricycle', -5, 31.6, .1, .8]].map(([k, x, z, t, s]) => [k, ...P(x, z), E + t, s]));
  (W.clear ??= []).push([[-7, -12], [6, -17], [6.8, 26], [-7, 26]].flatMap(p => P(...p))); (W.planted ??= []).push([-43.4, -338.4, 8, .8], [-44.6, -331.8, 5, .75], [-42.3, -320.6, 8, 1], [-48.4, -353.2, 17, .9], [-51.6, -353, 15, .8], ...POTS.map(([x, z], i) => [...P(x, z), ...[[15, .42], [21, 1], [20, .8], [15, .5]][i % 4]]));
  return sight('taaw', at, [ground, obelisk, plaza, bust, poles], [shrubs, flowers]);
}
