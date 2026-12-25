// The smaller old bridges of Tayabas, each with its own face. js/bridges.js still lays the road deck; walls, arches, rails and plants are built here.
// Local axes of every bridge: X along its road, Z across, 0 = middle of the deck. S.y(x) = deck height, S.w = outer edge of the rails, S.g(x, z) = ground.
import { W, BAI, MATE, height } from './world.js';
import { hex } from './kit.js';
import { Mason, opening, rim, BLOCK, LIME, TRIM, PAINT, DARK } from './masonry.js';
import { along } from './verge.js';
import { planted } from './sights-chapels.js';
import { sight, lerp, rnd, shrub, ivy, strip, vault, arc, bar, post, COBBLE, soil, joined } from './sights-lmbridges.js';

const SPOT = { isabel: [-1114, 1748], lakawan: [3986, 1965], ese: [-828, -1226], despedidas: [-2187, -2544], princesa: [-2052, -4396], gibanga: [-4609, 6337], mate: MATE, bai: BAI };
const mid = o => [(o.p[0] + o.p.at(-3)) / 2, (o.p[1] + o.p.at(-2)) / 2], near = (o, [x, z]) => o.bridge && Math.hypot(mid(o)[0] - x, mid(o)[1] - z) < 3;
export const ownFace = o => Object.values(SPOT).some(s => near(o, s));       // js/bridges.js leaves these faces to this file
const frame = name => span(W.ways.find(o => near(o, SPOT[name])));
function span(o) { const p = o.p, [x, z] = mid(o), a = p[2], b = p.at(-1), L = Math.hypot(p.at(-3) - p[0], p.at(-2) - p[1]), ux = (p.at(-3) - p[0]) / L, uz = (p.at(-2) - p[1]) / L, y = (a + b) / 2 + .03; return { at: [x, y, z, Math.atan2(ux, -uz)], L, w: o.hw + .45, y: x => (b - a) / L * x, g: (u, v) => height(x + ux * u - uz * v, z + uz * u + ux * v) - y }; }

const WHITE = hex('#e4e0d4'), MOSSY = hex('#6f6a50'), INK = hex('#24231f'), GREY = hex('#a29e93'), NEW = hex('#dcd8cc');
// f(e) for both sides of the bridge: in side e the plane z = S.w faces out, and x there means e * x along the bridge
const both = (m, f) => { for (const e of [1, -1]) { if (e < 0) m.in(0, 0, 0, Math.PI); f(e); if (e < 0) m.out(); } };
// side wall from x0 to x1 (along the bridge) in the plane z; list = openings [centre, width, crown, foot, rise]
const face = (m, S, e, x0, x1, z, y0, y1, col, type, wear, list = []) => m.wall(Math.min(e * x0, e * x1), Math.max(e * x0, e * x1), x => y0(e * x), x => y1(e * x), z, col, type, { wear, holes: list.map(h => hole(e, h, m)) });
const hole = (e, [c, w, top, foot, rise = w / 2], m) => opening(e * c, foot, w, top - foot, 0, { rise, n: m.lo ? 8 : 18, fill: m.lo ? [DARK, [40, 42, 34], 0] : null });
const low = (S, e, z = S.w) => x => Math.min(S.g(x, e * z), S.g(x, e * (z + 1.2))) - 1;
// a bar that follows the slope of the deck
function rail(m, S, x0, x1, z0, z1, h0, h1, col, type = PAINT, wear = .3) { const a = S.y(x0), b = S.y(x1), P = (x, y, z) => [x, y, z], q = (...v) => m.quad(...v, col, type, wear); q(P(x0, a + h0, z1), P(x1, b + h0, z1), P(x1, b + h1, z1), P(x0, a + h1, z1)); q(P(x1, b + h0, z0), P(x0, a + h0, z0), P(x0, a + h1, z0), P(x1, b + h1, z0)); q(P(x0, a + h1, z1), P(x1, b + h1, z1), P(x1, b + h1, z0), P(x0, a + h1, z0)); q(P(x0, a + h0, z0), P(x1, b + h0, z0), P(x1, b + h0, z1), P(x0, a + h0, z1)); q(P(x0, a + h0, z0), P(x0, a + h0, z1), P(x0, a + h1, z1), P(x0, a + h1, z0)); q(P(x1, b + h0, z1), P(x1, b + h0, z0), P(x1, b + h1, z0), P(x1, b + h1, z1)); }
// solid parapet: the side towards the road and the worn top; the outer side belongs to the wall
function parapet(m, S, l, h, t, col, top, wear = .7) { both(m, e => { m.wall(-l, l, x => S.y(e * x) - .1, x => S.y(e * x) + h, -S.w + t, col, BLOCK, { wear }); strip(m, -l, l, S.w - t, S.w, x => S.y(e * x) + h, top, TRIM, 1, .9); for (const x of [-l, l]) m.box(x - .3, x + .3, S.y(e * x) - 1.5, S.y(e * x) + h + .12, S.w - t - .06, S.w + .06, col, BLOCK, wear, 'fblrt'); }); }
// ferns and bushes over a wall face: [x, y, size] in side e
const plants = (m, S, e, z, list, seed) => { for (const [i, [x, y, r, droop = .8]] of list.entries()) shrub(m, e * x, y, z + r * .25, r, seed + i, Math.round(120 + 90 * r), { droop }); };
const ferns = (m, e, z, x0, x1, y0, y1, n, seed) => { for (let i = 0; i < n; i++) m.fern(e * lerp(x0, x1, rnd(i, seed)), lerp(y0, y1, rnd(i, seed + 1)), z + .03, .3 + .45 * rnd(i, seed + 2), i + seed); };
const rings = (m, e, z, list, col, len = .42, w = .5) => { if (!m.lo) for (const h of list) m.stones(rim(hole(e, h, m)).slice(1, -1), z, len, w, .05, col, .03, .5); };
const barrel = (m, S, [c, w, top, foot, rise = w / 2], z, col, type, jamb, wear = .4) => { if (!m.lo) vault(m, arc(c - w / 2, c + w / 2, foot, top, 18, rise), -z, z, col, type, wear, jamb); };

// ---------- the parts that every highway bridge has today
// white posts with two rails in the plane s * z; `ends` metres of solid panel with black and white slanting stripes close them
function twoBars(m, S, s, l, z, n, ends = 0) {
  const a = Math.min(s * z, s * (z - .18)), b = Math.max(s * z, s * (z - .18)), k = l - ends; for (const [u, v] of [[.4, .56], [.76, .94]]) rail(m, S, -k, k, a, b, u, v, NEW);
  for (let i = 0; i <= n; i++) { const x = lerp(-k, k, i / n); m.box(x - .13, x + .13, S.y(x) - .05, S.y(x) + 1.02, a - .03, b + .03, NEW, PAINT, .25, 'fblrt'); }
  if (ends) for (const e of [-1, 1]) {
    const x0 = Math.min(e * l, e * k), x1 = x0 + ends, y = S.y(e * l), c = v => Math.max(x0, Math.min(x1, v)); m.box(x0, x1, y - .1, y + .95, a, b, NEW, PAINT, .3, 'fblrt'); if (m.lo) continue;
    for (const [z, f] of [[b + .004, 1], [a - .004, -1]]) for (let u = x0 - .5; u < x1; u += .5) { const q = [[c(u), y + .1, z], [c(u + .25), y + .1, z], [c(u + .8), y + .93, z], [c(u + .55), y + .93, z]]; m.quad(...(f > 0 ? q : [q[1], q[0], q[3], q[2]]), INK, PAINT, .3); }
  }
}
// raised footpath inside the rail, w wide, with a kerb in worn black and white, or `plain`
function path(m, S, s, l, z, w, plain) {
  const a = Math.min(s * z, s * (z - w)), b = Math.max(s * z, s * (z - w)), e = s * (z - w) - s * .004, n = m.lo || plain ? 0 : Math.round(l * 2); rail(m, S, -l, l, a, b, -.05, .17, hex('#aca89d'), LIME, .5);
  for (let i = 0; i < n; i += 2) { const p = -l + i, q = [[p, S.y(p) + .01, e], [p + 1, S.y(p + 1) + .01, e], [p + 1, S.y(p + 1) + .165, e], [p, S.y(p) + .165, e]]; m.quad(...(s < 0 ? q : [q[1], q[0], q[3], q[2]]), hex('#4a4842'), PAINT, .6); }
}
// f() with X along the road beside street `id`, s metres from its start, `off` metres outside its right (e = 1) or left edge, y on the ground
function beside(m, S, id, s, e, off, f) { const o = W.ways[id], [x, z, dx, dz] = along(o, s), w = e * (o.hw + off), X = x - dz * w - S.at[0], Z = z + dx * w - S.at[2], a = S.at[3]; m.in(X * Math.sin(a) - Z * Math.cos(a), height(X + S.at[0], Z + S.at[2]) - S.at[1], X * Math.cos(a) + Z * Math.sin(a), Math.atan2(dx, -dz) - a); f(); m.out(); }
// loose concrete blocks set in a row along the edge of a road: length, height, step
const blocks = (m, S, id, s0, s1, e, off, [L, h, step], seed) => { for (let s = s0, i = 0; s < s1; s += step, i++) beside(m, S, id, s, e, off + .12 * rnd(i, seed), () => { const l = L * (.8 + .3 * rnd(i, seed + 1)) / 2, k = h * (.85 + .3 * rnd(i, seed + 2)), t = .12 * rnd(i, seed + 3) - .06; m.in(0, 0, 0, t); m.box(-l, l, -.3, k, -.26, .26, GREY.map(v => v * (.86 + .3 * rnd(i, seed + 4))), LIME, .8, 'fblrt'); m.out(); }); };
// street lamp of the barangay: a thin painted pipe with one head on a short arm over the road
const lampPost = (m, S, id, s, e, off, h, col) => beside(m, S, id, s, e, off, () => { bar(m, [0, -.3, 0], [0, h, 0], .05, col, PAINT, 7, .4); bar(m, [0, h - .1, 0], [0, h + .25, -e * 1.1], .03, col, PAINT, 5, .3); m.box(-.12, .12, h + .16, h + .3, -e * 1.35 - .22, -e * 1.35 + .22, hex('#d5d3c8'), PAINT, .3, 'fblrtu'); });
const flag = (m, x, y, z, col, h = 1.9) => { bar(m, [x, y - .2, z], [x, y + h, z], .018, hex('#b9a273'), PAINT, 4, .4); const c = hex(col), q = [[x, y + h - .05, z], [x + .55, y + h - .5, z + .06], [x + .05, y + h - 1.05, z + .02]]; m.quad(q[0], q[1], q[1], q[2], c, PAINT, .1); m.quad(q[2], q[1], q[1], q[0], c, PAINT, .1); };

// ---------- Isabel II: a long solid wall of river cobbles with squared blocks on top, one big arch over the Iyam and a small one near the town end
const ISA = S => [[18.5, 5.8, S.y(18.5) - 1.5, -9.6], [-34.6, 3.2, S.y(-34.6) - 1.4, -4.6]];
function* isaStone(m, S) {
  m.age = .75; m.ground = S.at[1] - 8; m.damp = 5; const l = S.L / 2 + 3.5, a = S.y, H = ISA(S);
  for (const e of [1, -1]) { if (e < 0) m.in(0, 0, 0, Math.PI); face(m, S, e, -l, l, S.w, x => a(x) - 1.25, x => a(x) - .5, hex('#8b826e'), BLOCK, .55); face(m, S, e, -l, l, S.w, x => a(x) - .5, x => a(x) + .72, hex('#5d5647'), BLOCK, .7); if (e < 0) m.out(); yield; }
  for (const s of [-1, 1]) for (const [h, d, c] of [[-1.3, .1, '#8b826e'], [-.52, .09, '#6d6554'], [-.06, .09, '#6d6554']]) rail(m, S, -l, l, s * S.w - (s < 0 ? d : 0), s * S.w + (s > 0 ? d : 0), h, h + .1, hex(c), TRIM, .7);
  parapet(m, S, l, .72, .5, hex('#6d6653'), MOSSY); both(m, e => rings(m, e, S.w, H, hex('#7d7461'), .5, .62)); yield; for (const h of H) { barrel(m, S, h, S.w, hex('#6f6857'), BLOCK, hex('#8f8169')); yield; }
  for (const [x, z] of [[24, 1], [13, -1]]) { if (z < 0) m.in(0, 0, 0, Math.PI); const g = S.g(x, z * S.w) - 1; m.buttress(z * x, g, S.w, 2.4, a(x) - 1.6 - g, 2.2, hex('#7c7360'), BLOCK, .6); if (z < 0) m.out(); }
}
function* isaCobble(m, S) { m.ground = S.at[1] - 8; m.damp = 3; const l = S.L / 2 + 3.5; for (const e of [1, -1]) { if (e < 0) m.in(0, 0, 0, Math.PI); face(m, S, e, -l, l, S.w, low(S, e), x => S.y(x) - 1.25, hex('#8a8474'), COBBLE, .45, ISA(S)); if (e < 0) m.out(); yield; } }
function* isaSmall(m, S) { for (const e of [1, -1]) { if (e < 0) m.in(0, 0, 0, Math.PI); ferns(m, e, S.w, -30, 34, S.y(0) - 3, S.y(0) + .4, 34, 11 + e); plants(m, S, e, S.w, [[22.6, -3.2, .9], [14.4, -2.6, .7], [30, -2.4, 1.1], [-31, 0, .8], [4, -4, 1], [-14, -3.4, .9], [-24, -2.6, .7]], 21 + e * 9); for (let i = 0; i < 26; i++) { const x = lerp(-36, 36, rnd(i, 7 + e)); m.fern(e * x, S.y(x) + .7, S.w - .25, .25 + .3 * rnd(i, 8), i); } if (e < 0) m.out(); yield; } }

// the south-east half of the deck is closed since the wall there gave way: striped posts on feet (W.markers, js/street.js), washed-down earth with weeds and fallen stones; dashes worn away on both edges
function* isaRoad(m, S) {
  const l = S.L / 2; for (const s of [-1, 1]) for (let x = -l + 1; x < l - 1; x += 1.9) if (rnd(x, s) > .3) strip(m, x, x + 1, s * 2.85 - .05, s * 2.85 + .05, x => S.y(x) + .012, hex('#d2cfc4'), PAINT, .55); yield;
  for (let i = 0; i < 26; i++) { const x = lerp(18, 34, rnd(i, 31)), z = lerp(.9, 3.1, rnd(i, 32) ** .6); m.fern(x, S.y(x), z, .12 + .2 * rnd(i, 33), i + 40); }
  for (const [x, z, r] of [[31, 2.9, .24], [27.5, 3, .16], [24, 2.9, .3], [22.6, 2.7, .14], [12, 2.95, .2], [-9, 3, .22], [-21, 2.9, .17], [29.6, 2.4, .12]]) m.lathe(x, S.y(x) - .02, z, [[r, 0], [r * 1.05, r * .5], [r * .7, r * .95], [.01, r * 1.05]], hex('#8b8674'), BLOCK, 7, .5);
  for (const [i, x] of [-6, -5.7, -1, 5, 5.3, 11].entries()) m.lathe(x, S.y(x) + .72, -S.w + .2 + .1 * rnd(i), [[.04, 0], [.04, .15], [.014, .22], [.014, .28]], hex('#3f6b3a'), PAINT, 7, 0);
}
function* isaDirt(m, S) { m.damp = .1; const n = m.lo ? 7 : 16; for (const [cx, cz, rx, rz] of [[25, 3.1, 7, 1.7], [30, 2.6, 4, 1.9], [21, 3.3, 5, .9], [2, 3.4, 11, .7], [-20, 3.4, 8, .5]]) { const P = (t, k) => { const r = k * (1 + .16 * Math.sin(t * 3 + cx) + .1 * Math.sin(t * 7)), x = cx + Math.sin(t) * rx * r; return [x, S.y(x) + .05 + .02 * (1 - k), Math.min(3.34, cz + Math.cos(t) * rz * r)]; }; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832; for (const [u, v, w, W2] of [[0, .6, .95, .7], [.6, 1, .7, .3]]) m.quad(P(a, v), P(b, v), P(b, u), P(a, u), hex('#9a9ea6'), 4, [W2, W2, w, w]); } yield; } }

// ---------- Lakawan: one wide smooth half-round arch high above the water, hidden in vines, between tall retaining walls of river stones
const LAK = [[0, 9, -.95, -7.6]], LAKR = [[-4.9, 1], [4.9, 1]];
function* lakStone(m, S) {
  m.age = .6; m.ground = S.at[1] - 6.8; m.damp = 3.5; const l = 9.5; barrel(m, S, LAK[0], S.w, hex('#a39c8a'), LIME, hex('#8f8776'), .75); yield; both(m, e => { face(m, S, e, -l, l, S.w, x => S.y(x) - .95 < 0 && Math.abs(x) < 6 ? -1.6 : -1.2, x => S.y(x) + .3, hex('#7d7667'), BLOCK, .7, []); rings(m, e, S.w - .02, LAK, hex('#8d8676'), .46, .5); });
  // edge of the road: a low rough kerb of stone on both sides, water pipes along the outside of the north one
  for (const s of [-1, 1]) { const a = Math.min(s * S.w, s * (S.w - .5)), b = Math.max(s * S.w, s * (S.w - .5)); for (let i = 0; i < 9; i++) { const x = lerp(-l, l, i / 9), t = lerp(-l, l, (i + 1) / 9); rail(m, S, x, t, a + .05 * rnd(i, s), b - .05 * rnd(i, s + 3), -.1, .42 + .08 * rnd(i, s + 7), hex('#77705d'), BLOCK, .9); } }
  for (const [z, y, r] of [[-S.w - .16, .16, .075], [-S.w - .34, -.02, .05]]) bar(m, [-12.5, y - .3, z - .2], [12, y, z], r, hex('#a9a184'), PAINT, 8, .6);
  for (const e of [-1, 1]) m.box(e * 4.5 - (e > 0 ? .9 : 0), e * 4.5 + (e < 0 ? .9 : 0), -8, -6.35, -S.w - 1.5, S.w + 1.5, hex('#9b9484'), LIME, .7, 'fblrt');                 // ledges along the water
}
function* lakCobble(m, S) { m.ground = S.at[1] - 6.8; m.damp = 2.5; for (const e of [1, -1]) { if (e < 0) m.in(0, 0, 0, Math.PI); face(m, S, e, -6.7, 6.7, S.w - .01, () => -8.2, () => -.9 - 0, hex('#8d8779'), COBBLE, .4, LAK); for (const s of [-1, 1]) { const H = e * s < 0 && e < 0, A = [s * (H ? 4.8 : 5.6), S.w - .1], B = [s * (H ? 4.7 : 7.6), S.w + (H ? 5.6 : 9.5)]; m.along(...(s < 0 ? [B, A] : [A, B]), L => m.wall(0, L, -8.4, x => lerp(.3, H ? -.4 : -3.6, Math.max(0, (s < 0 ? L - x : x) / L * 1.5 - .5)), 0, hex('#9a9484'), COBBLE, { wear: .35 })); if (H) m.along(B, [12.6, S.w + 5.9], L => m.wall(0, L, -8.4, -.4, 0, hex('#9a9484'), COBBLE, { wear: .35 })); } if (e < 0) m.out(); yield; } }        // H: the wall below the house at the bridge
function* lakSmall(m, S) { for (const e of [1, -1]) { if (e < 0) m.in(0, 0, 0, Math.PI); ivy(m, -6.4, 6.4, .3, 2.4, S.w, 5 + e, 900, [76, 104, 36]); ivy(m, -6.6, -3.6, -.6, 6, S.w, 15 + e, 420, [70, 98, 36]); ivy(m, 3.8, 6.6, -.4, 5, S.w, 25 + e, 360, [80, 106, 40]); plants(m, S, e, S.w + .1, [[-5.6, -2.6, 1.5, 1.6], [-4.6, -.6, 1.1, 1.2], [5.6, -1.4, 1.1, 1.4], [2, .2, .7], [-1.5, .2, .6], [-7, -4.8, 1.3]], 60 + e * 7); ferns(m, e, S.w, -6, 6, -5, 0, 22, 70 + e); if (e < 0) m.out(); yield; } }

// what stands along the road at both ends: rows of concrete blocks, cloth flags, two lamps, a blank board, a split bamboo fence. Places from Street View
function* lakRoad(m, S) {
  const A = 1390, B = 1391, n = W.ways[A].len; for (const [e, s0, s1, off, k] of [[-1, 4, 32, 1.1, 1], [1, 3.6, 36, 1.7, 2]]) blocks(m, S, B, s0, s1, e, off, [1.05, .5, 1.45], 40 + k); blocks(m, S, A, 8, n - 2.5, 1, 1.5, [2, .42, 2.15], 46); blocks(m, S, A, n - 6, n - 2, -1, 1.2, [1, .75, 2.1], 48); yield;
  for (const [i, c] of ['#c8262b', '#d98ab8', '#2f8a4c', '#2d4aa0', '#e0b52e', '#c9558f'].entries()) beside(m, S, B, 4.6 + i * 3.6, 1, 1.1, () => flag(m, 0, 0, 0, c, 2.1)); lampPost(m, S, B, 7, 1, 1, 5.4, hex('#9a4a36')); lampPost(m, S, A, n - 10, 1, 1, 6, hex('#9da1a0'));
  beside(m, S, B, 7, -1, 3, () => { for (const z of [-.9, .9]) bar(m, [0, -1, z], [0, 3.3, z], .04, hex('#5d5348'), PAINT, 6, .5); m.box(-.03, .03, 1.75, 3.35, -1, 1, hex('#dcdedb'), PAINT, .25, 'fblrtu'); });
  for (let s = 5, i = 0; s < n - 9; s += .5, i++) beside(m, S, A, s, -1, 1.5, () => { const h = 1.35 + .2 * rnd(i, 50); m.box(-.23, .23, .1, h, -.02, .02, hex('#b59d62').map(v => v * (.8 + .35 * rnd(i, 51))), PAINT, .5, 'fblrt'); if (i % 5 === 0) m.box(-.05, .05, -.3, 1.7, -.07, .05, hex('#7d6a44'), PAINT, .5, 'fblrt'); });
}

// ---------- la Ese: a blackened concrete deck of the 1930s with turned balusters; the old stone arch stands further in; a great mossy water pipe loops past
const ESE = [[-5.2, 5, -1.75, -5]];
function* eseStone(m, S) {
  m.age = .9; m.ground = S.at[1] - 3.6; m.damp = 2.4; const l = S.L / 2, z = S.w - 1.3, C = hex('#8c8470'); both(m, e => { face(m, S, e, -l - 1, l + 1, z, low(S, e, z), () => -.5, hex('#5f5a4c'), BLOCK, .75, ESE); rings(m, e, z, ESE, hex('#6f6959'), .4, .5); }); barrel(m, S, ESE[0], z, hex('#5a5547'), BLOCK, hex('#6d6552'), .6); yield;
  both(m, e => { rail(m, S, -l - 1, l + 1, S.w - .55, S.w + .02, -.32, .02, C, LIME, .9); m.box(-l, l, -1.05, -.3, S.w - .75, S.w - .35, hex('#7a7363'), LIME, .95, 'fblru'); if (!m.lo) for (let x = -l + .5; x < l; x += .85) m.box(x - .1, x + .1, -.62, -.32, S.w - .35, S.w - .02, C, LIME, .8, 'flru');            // row of small brackets
    for (let i = 0; i <= 4; i++) { const x = lerp(-l, l, i / 4); m.box(x - .55, x + .55, 0, .92, S.w - .32, S.w, C, LIME, .85, 'fblrt'); m.box(x - .62, x + .62, .92, 1.04, S.w - .38, S.w + .06, C, LIME, 1, 'fblrtu'); if (i < 4) { const a = x + .55, b = x + S.L / 4 - .55; m.box(a, b, 0, .14, S.w - .28, S.w - .04, C, LIME, .9, 'fbt'); m.box(a, b, .78, .92, S.w - .28, S.w - .04, C, LIME, .9, 'fbtu'); const n = Math.round((b - a) / .27); if (m.lo) m.box(a, b, .14, .78, S.w - .2, S.w - .12, C.map(v => v * .7), LIME, .9, 'fb'); for (let k = 0; k < n; k++) m.baluster(lerp(a, b, (k + .5) / n), .14, S.w - .16, .64, .075, C, LIME, 6); } }
    for (const x of [-l + .4, l - .4]) { const s = Math.sign(x), g = Math.min(S.g(e * x, e * S.w), -3) - .8, A = [[x - .7, g], [x + .7, g], [x + .5 + s * .3, -.95], [x - .5 + s * .3, -.95]]; m.slab([[x - .75 - s * .9, g], [x + .75 - s * .9, g], A[2], A[3]], S.w - 1.35, S.w - .12, hex('#9a927e'), LIME, .8, true); } }); yield;       // flared concrete abutments
  for (const x of [-l * .33, l * .33]) if (!m.lo) m.box(x - .2, x + .2, -1.1, -.3, -S.w + .4, S.w - .4, hex('#7a7363'), LIME, .8, 'flru'); m.quad([-l, -.31, -S.w + .3], [l, -.31, -S.w + .3], [l, -.31, S.w - .3], [-l, -.31, S.w - .3], hex('#6f6959'), LIME, .8);
  // the water pipe: down the bank, across the bed, up in a tall loop to deck level
  const p = hex('#8a8359'), q = -S.w - 1.5, y = Math.min(S.g(-1.8, q), S.g(-6, q)) + .7, P = [[8.6, .1, q - .6], [3.6, y + .5, q], [1.6, y, q], [-7.2, y - .1, q - .3], [-8.1, y + .25, q - .3], [-8.4, y + 1, q - .3], [-8.2, -.55, q - .1], [-8.5, .15, q], [-9.2, .45, q + .1], [-10, .25, q + .3], [-10.4, -.3, q + .5], [-12.4, -.5, q + .7]]; for (let i = 0; i + 1 < P.length; i++) { bar(m, P[i], P[i + 1], .27, p, LIME, m.lo ? 6 : 14, .85); if (!m.lo) { const d = P[i].map((v, k) => P[i + 1][k] - v), L = Math.hypot(...d); if (L > 1.5) bar(m, P[i], P[i].map((v, k) => v + d[k] / L * .12), .32, hex('#6d6748'), LIME, 14, .8); } }
}
function* eseCobble(m, S) { m.ground = S.at[1] - 3.6; m.damp = 2; for (const e of [1, -1]) { if (e < 0) m.in(0, 0, 0, Math.PI); for (const s of [-1, 1]) { const A = [s * S.L / 2, S.w - .2], B = [s * (S.L / 2 + 2), S.w + 7]; m.along(...(s < 0 ? [B, A] : [A, B]), L => m.wall(0, L, -5, x => lerp(-.1, -1.4, (s < 0 ? L - x : x) / L), 0, hex('#969080'), COBBLE, { wear: .4 })); } if (e < 0) m.out(); } yield; }
function* eseSmall(m, S) { for (const e of [1, -1]) { if (e < 0) m.in(0, 0, 0, Math.PI); ivy(m, -11, 11, .1, 1.5, S.w, 105 + e, 420, [96, 112, 44]); ivy(m, 3, 11.5, 0, 3.4, S.w - .1, 115 + e, 380, [84, 108, 40]); plants(m, S, e, S.w, [[8.6, -2, 1.5, 1.4], [10.8, -.8, 1.2, 1], [-10.6, -.9, 1.1, 1.2], [-1.2, -.2, .55, .9], [5, -3, 1]], 120 + e * 8); ferns(m, e, S.w - 1.3, -11, 8, -2.6, -.8, 16, 130 + e); if (e < 0) m.out(); yield; } }

// the highway bridge of today, laid by js/bridges.js: its footpaths, and cloth flags tied to the rail on the river side of the town
function* eseNew(m, S) { const N = span(W.ways[1494]), l = N.L / 2, dx = N.at[0] - S.at[0], dz = N.at[2] - S.at[2], a = S.at[3]; m.in(dx * Math.sin(a) - dz * Math.cos(a), N.at[1] - S.at[1], dx * Math.cos(a) + dz * Math.sin(a), N.at[3] - a); for (const s of [-1, 1]) path(m, N, s, l, N.w - .32, .8, 1); for (const [i, c] of ['#c4426b', '#c8302a', '#dba92c', '#d8603a', '#b8407e', '#c8302a', '#dba92c'].entries()) flag(m, -l + 3 + i * 4, N.y(-l + 3 + i * 4) + .5, -N.w - .02, c, 1.5); m.out(); yield; }

// ---------- las Despedidas: a deep concrete girder with a two-bar railing over one old plastered arch between cobble walls
const DES = [[-5.6, 4.6, -2.75, -7]];
function* desStone(m, S) {
  m.age = .22; m.ground = S.at[1] - 6; m.damp = 3; const l = S.L / 2, C = hex('#c2bdae'); both(m, e => { for (const h of DES) { face(m, S, e, h[0] - 3.5, h[0] + 3.5, S.w - .3, low(S, e), x => -2.15 + S.y(x) * .5, hex('#9b9078'), LIME, .45, DES); rings(m, e, S.w - .28, DES, hex('#a79c84'), .5, .4); } }); barrel(m, S, DES[0], S.w - .3, hex('#8f8570'), LIME, hex('#7d745f'), .6); yield;
  for (const s of [-1, 1]) { const Z = (a, b) => [Math.min(s * a, s * b), Math.max(s * a, s * b)]; rail(m, S, -l, l, ...Z(S.w, S.w - .5), -1.55, -.28, C, LIME, .36); rail(m, S, -l - .5, l + .5, ...Z(S.w + .14, S.w - .3), -.28, .16, hex('#cfcabb'), LIME, .33); twoBars(m, S, s, l + .4, S.w - .04, 13, 2.4); path(m, S, s, l + .4, S.w - .2, .85); for (let i = 1; i < 14; i += 3) { const x = lerp(-l, l, i / 14) + .8; bar(m, [x, S.y(x) - .9, s * (S.w - .1)], [x, S.y(x) - 1.02, s * (S.w + .32)], .06, hex('#5d5a50'), PAINT, 8, .5); } }
  for (const z of [-1.4, 1.4]) rail(m, S, -l, l, z - .25, z + .25, -1.5, -.28, C.map(v => v * .8), LIME, .36); m.quad([-l, S.y(-l) - .29, -S.w], [l, S.y(l) - .29, -S.w], [l, S.y(l) - .29, S.w], [-l, S.y(-l) - .29, S.w], C.map(v => v * .7), LIME, .3); for (const e of [-1, 1]) m.box(e * l - .8, e * l + .8, S.y(e * l) - 6, S.y(e * l) - .3, -S.w + .1, S.w - .1, C, LIME, .42, 'fblr');
}
function* desCobble(m, S) { m.ground = S.at[1] - 6; m.damp = 2.5; const l = S.L / 2; for (const e of [1, -1]) { if (e < 0) m.in(0, 0, 0, Math.PI); for (const [a, b] of [[-l - 1, DES[0][0] - 3.3], [DES[0][0] + 3.3, l + 1]]) face(m, S, e, a, b, S.w - .22, low(S, e), x => S.y(x) * .8 - 2.05 + (a > 0 ? .12 : 0), hex('#8d8674'), COBBLE, .35); if (e < 0) m.out(); yield; } }
function* desSmall(m, S) { for (const e of [1, -1]) { if (e < 0) m.in(0, 0, 0, Math.PI); ivy(m, -4.4, 3.4, -2, 3.2, S.w - .2, 205 + e, 520, [88, 112, 42]); plants(m, S, e, S.w - .2, [[-2.2, -3, 1.5, 1.6], [.4, -3.6, 1.6, 1], [-8.8, -2.6, .6], [6, -3.6, 1.2], [12, -1.8, 1], [-13, -2.4, 1]], 210 + e * 8); ferns(m, e, S.w - .2, -15, 14, -4, -2, 18, 220 + e); if (e < 0) m.out(); yield; } }

// the bend at the town end: a steel guard rail on the outer side, the chevron on its red post
function* desRoad(m, S) {
  const id = 124, n = W.ways[id].len; for (const [e, k, t] of [[-1, 159, 26]]) for (let s = 1; s < n - .5 + t; s += 2) { const far = s > n - .5, i = far ? k : id, u = far ? s - n + .5 : n - s; if (u < .3) continue; beside(m, S, i, u, far ? e : -e, .55, () => { bar(m, [0, -.4, 0], [0, .72, 0], .06, hex('#c9c6bb'), PAINT, 6, .4); m.box(-1.02, 1.02, .42, .72, -.03, .03, hex('#c4c3ba'), PAINT, .45, 'fbtu'); m.box(-1.02, 1.02, .55, .59, -.055, .055, hex('#a5a49b'), PAINT, .45, 'fbtu'); }); } yield;
  beside(m, S, 130, .4, -1, .9, () => { bar(m, [0, -.6, 0], [0, 2.7, 0], .05, hex('#b8352a'), PAINT, 7, .3); m.box(.05, .09, 1.75, 2.65, -.42, .42, NEW, PAINT, .1, 'fblrtu'); const q = [[.25, 1.8], [-.05, 1.8], [-.3, 2.2], [-.05, 2.6], [.25, 2.6], [0, 2.2]].map(([z, y]) => [.096, y, z]); m.quad(q[0], q[1], q[2], q[5], hex('#b8261f'), PAINT, 0); m.quad(q[5], q[2], q[3], q[4], hex('#b8261f'), PAINT, 0); });
}

// ---------- la Princesa: the arch fell in the war. Today four lanes of concrete between white rails with striped ends; the broken stone abutments still stand below
function* priStone(m, S) {
  m.age = .16; m.ground = S.at[1] - 8; m.damp = 3; const l = S.L / 2, C = hex('#b7b2a3'), R = hex('#dedace'); for (const s of [-1, 1]) { const Z = (a, b) => [Math.min(s * a, s * b), Math.max(s * a, s * b)]; rail(m, S, -l, l, ...Z(S.w, S.w - .45), -1.35, -.25, C, LIME, .36); rail(m, S, -l - .4, l + .4, ...Z(S.w + .06, S.w - .3), -.25, .2, hex('#c9c4b6'), LIME, .3); twoBars(m, S, s, l + .4, S.w - .02, 19, 2.6); path(m, S, s, l + .4, S.w - .2, .7); }
  m.quad([-l, S.y(-l) - .26, -S.w], [l, S.y(l) - .26, -S.w], [l, S.y(l) - .26, S.w], [-l, S.y(-l) - .26, S.w], C.map(v => v * .7), LIME, .3); for (const z of [-5, -1.7, 1.7, 5]) rail(m, S, -l, l, z - .22, z + .22, -1.3, -.25, C.map(v => v * .8), LIME, .3); yield;
  for (const x of [-9.5, 14.6]) { const g = Math.min(S.g(x, 0), S.g(x, 6), S.g(x, -6)) - 1.5; m.box(x - .5, x + .5, S.y(x) - 2.1, S.y(x) - 1.3, -S.w + .3, S.w - .3, C, LIME, .36, 'fblrtu'); for (const z of [-5, 0, 5]) m.box(x - .45, x + .45, g, S.y(x) - 2.1, z - .45, z + .45, C, LIME, .36, 'fblr'); }
  // broken old abutments on both banks, with the first stones of the lost arch
  const O = hex('#7b7360'); m.age = .8; for (const [x, w, h, d] of [[-3.4, 4.4, -3.6, 1], [14.8, 4, -1.4, -1]]) { const g = Math.min(S.g(x, 0), S.g(x + d * 2, 3), S.g(x + d * 2, -3)) - 2, a = x - w / 2, b = x + w / 2; m.box(a, b, g, h, -3, 3, O, BLOCK, .75, 'fblrt'); for (const [u, v, z] of [[.3, .5, -1.6], [-.8, .8, .6], [.9, .35, 1.9]]) m.box(x + u - .8, x + u + .8, h, h + v, z - .9, z + .9, O, BLOCK, .85, 'fblrt'); for (let k = 0; k < 3; k++) { const e = d > 0 ? b : a; m.box(e + (d > 0 ? 0 : -.35 - k * .3), e + (d > 0 ? .35 + k * .3 : 0), h - 1.6 + k * .5, h - 1.1 + k * .5, -2.6, 2.6, O, BLOCK, .7, 'fblrtu'); } } yield;
}
// lane lines on the deck, the ground of both approaches carries on without them; tall poles stand at the ends
function* priLines(m, S) { const l = S.L / 2; for (const z of [-3.55, 3.55]) for (let x = -l + 1; x < l - 2; x += 4.5) strip(m, x, x + 2, z - .06, z + .06, x => S.y(x) + .012, hex('#d2cfc4'), PAINT, .5); yield; }
function* priSmall(m, S) { for (const [x, y, z, r] of [[-3.6, -2.8, 2.4, 1.3], [-2, -3.2, -2.6, 1.1], [14.8, -.8, 2.6, 1.2], [13.4, -1.2, -2.8, 1.3], [-6, -4, 4.4, 1.4], [17.5, .2, 4.8, 1.2]]) shrub(m, x, y, z, r, x * 7 + z, 220, { droop: 1 }); yield; m.in(0, 0, 0, Math.PI); ivy(m, 1.4, 5.4, -3.6, 4, 3, 301, 260); m.out(); ivy(m, -5.4, -1.4, -3.6, 4, 3, 302, 260); ivy(m, 13, 16.6, -1.4, 4, 3, 303, 220); }

// ---------- Gibanga: a wide highway deck with a steel panel truss under its edge; below it the thin brick arch, its plaster half fallen
const GAP = 3.75, GIB = [[13.2, 5.8, -2.15, -5.6]];
function* gibStone(m, S) {
  m.age = .16; m.ground = S.at[1] - 4.2; m.damp = 1.8; const l = S.L / 2, C = hex('#b9b3a3'), z = S.w - 1.1, BRICK = hex('#b0744c'), PL = hex('#b3a68c'); both(m, e => { face(m, S, e, -l - 1, 9.4, z, low(S, e, z), () => -1.3, PL, LIME, .45); face(m, S, e, 9.4, 17, z, low(S, e, z), () => -1.3, hex('#a08763'), LIME, .48, GIB); face(m, S, e, 17, l + 1, z, low(S, e, z), () => -1.3, PL, LIME, .42);
    if (!m.lo) { const P = rim(hole(e, GIB[0], m)).slice(1, -1); m.stones(P, z, .075, .44, .05, BRICK, .012, .35); m.stones(P.map(([x, y]) => { const c = e * GIB[0][0], b = GIB[0][2] - 2.9, r = 1 + .46 / 2.9; return y > b ? [c + (x - c) * r, b + (y - b) * r] : [c + (x - c) * r, y]; }), z, .075, .3, .03, hex('#9c6440'), .012, .45); } }); barrel(m, S, GIB[0], z, hex('#a99a7c'), LIME, BRICK, .6); yield;
  // the middle road runs between low concrete beams on short posts, the lanes outside them are for tricycles and people
  for (const s of [-1, 1]) { rail(m, S, -l, l, s * GAP - .14, s * GAP + .14, .34, .62, hex('#c9c5b9'), PAINT, .45); rail(m, S, -l, l, s * GAP - .2, s * GAP + .2, -.05, .1, hex('#b1ac9f'), LIME, .55); for (let i = 0; i <= 18; i++) { const x = lerp(-l, l, i / 18); m.box(x - .15, x + .15, S.y(x), S.y(x) + .34, s * GAP - .12, s * GAP + .12, hex('#bdb8ab'), LIME, .5, 'fblr'); } }
  for (const s of [-1, 1]) { const Z = (a, b) => [Math.min(s * a, s * b), Math.max(s * a, s * b)]; rail(m, S, -l, l, ...Z(S.w + .1, S.w - .7), -.3, .2, hex('#cbc6b8'), LIME, .3); rail(m, S, -l, l, ...Z(S.w - .02, S.w - .8), -.62, -.3, C, LIME, .39); rail(m, S, -l, l, ...Z(S.w - .16, S.w - .8), -.9, -.62, C.map(v => v * .92), LIME, .45); twoBars(m, S, s, l + .3, S.w - .02, 18, 2.4);
    // steel panels: two chords and crossed bars, brown with rust
    const T = hex('#6b5a48'), q = s * (S.w - .5); for (const h of [-1.0, -2.0]) m.box(4.5, l - .3, h - .06, h + .06, q - .06, q + .06, T, PAINT, .6, 'fblrtu'); if (!m.lo) for (let x = 4.6; x < l - 1.6; x += 1.55) { bar(m, [x, -1.95, q], [x + 1.55, -1.05, q], .035, T, PAINT, 5, .5); bar(m, [x, -1.05, q + .05], [x + 1.55, -1.95, q + .05], .035, T, PAINT, 5, .5); m.box(x - .04, x + .04, -2, -1, q - .05, q + .05, T, PAINT, .25, 'fblr'); m.box(x + .66, x + .9, -1.62, -1.38, q - .06, q + .08, hex('#8a7a62'), PAINT, .25, 'fb'); }
    if (!m.lo) for (let i = 0; i < 9; i++) { const f = t => [lerp(3, l + 2, t), -2.5 - 1.6 * Math.sin(t * 3.1), s * (S.w + .3)]; bar(m, f(i / 9), f((i + 1) / 9), .035, INK, PAINT, 6); } }
  m.quad([-l, S.y(-l) - .85, -S.w + .7], [l, S.y(l) - .85, -S.w + .7], [l, S.y(l) - .85, S.w - .7], [-l, S.y(-l) - .85, S.w - .7], C.map(v => v * .6), LIME, .36); for (const z of [-4, -1.4, 1.4, 4]) rail(m, S, -l, l, z - .2, z + .2, -1.35, -.8, T0, PAINT, .6);
}
const T0 = hex('#5d5144');
function* gibSmall(m, S) { for (const e of [1, -1]) { if (e < 0) m.in(0, 0, 0, Math.PI); plants(m, S, e, S.w - .8, [[8.6, -3.4, 1.2, 1], [19.5, -2.2, 1.4, 1.2], [2, -3.4, 1.2], [-6, -3.2, 1.2], [-14, -2.2, 1.3], [21, -1.4, 1]], 410 + e * 8); ferns(m, e, S.w - 1.05, 8, 12, -4, -2, 12, 420 + e); for (let k = 0; k < 6; k++) m.fern(e * (9.6 + k * .3), -2.6 - k * .22, S.w - .9, .8 + .3 * rnd(k, 5), k + 430); if (e < 0) m.out(); yield; } }

// ---------- Mate: low black parapets of old blocks with a square pier at each end, over a deep green gully. The arch is not in any open photo: assumed
const MAT = [[0, 4.6, -1.3, -6.5]];
function* matStone(m, S) {
  m.age = .7; m.ground = S.at[1] - 5.6; m.damp = 5; const l = 7.4, PL = hex('#ddd3b4'), B = hex('#7d7450'); both(m, e => { face(m, S, e, -l, l, S.w, low(S, e), x => S.y(x) - .02, hex('#6f6850'), BLOCK, .75, MAT); rings(m, e, S.w, MAT, hex('#857c62'), .42, .48); }); barrel(m, S, MAT[0], S.w, hex('#6d6651'), BLOCK, hex('#7d7258'), .6); yield;
  for (const [a, b, h] of [[0, .62, .16], [.0, .48, .34]]) rail(m, S, -l, l, S.w - b, S.w, -.05, h, hex('#a79d84'), TRIM, .7);
  // both parapets: two uneven courses, black with moss; a pier of four squared blocks at each end, a step at the foot
  both(m, e => {
    let x = -l; for (let i = 0; x < l - .3; i++) { const w = .55 + .5 * rnd(i, 3 + e), h = .78 + .14 * rnd(i, 4 + e), o = .04 * rnd(i, 5), t = Math.min(l, x + w - .015), y = S.y(e * x); m.box(x, t, y - .1, y + h * .52, S.w - .48, S.w + o, BLACK.map(v => v * (.85 + .4 * rnd(i, 6 + e))), BLOCK, .9, 'fblrt'); m.box(x + .05, Math.min(l, t + .05), y + h * .52, y + h, S.w - .46 + o, S.w - o, BLACK.map(v => v * (.8 + .4 * rnd(i, 7 + e))), BLOCK, 1, 'fblrt'); x += w; }
    for (const x of [-l - .3, l + .3]) for (let k = 0; k < 4; k++) { const y = S.y(e * x) + k * .33, r = .38 - .012 * k + .02 * rnd(k, x + e); m.box(x - r, x + r, y - (k ? 0 : .8), y + .32, S.w - .24 - r, S.w - .24 + r, BLACK.map(v => v * (.95 + .4 * rnd(k, x))), BLOCK, .95, 'fblrt'); }
    rail(m, S, -l, l, S.w - .78, S.w - .46, -.05, .13, hex('#8b8574'), TRIM, .85); }); yield;
}
const BLACK = hex('#76705f');
// rows of concrete blocks along both edges of the road to Pagbilao, a red lamp pipe, a steel post on the town side, the water pipe along the north wall
function* matRoad(m, S) { blocks(m, S, 2740, 3, 44, 1, 1.6, [1.35, .55, 1.75], 60); blocks(m, S, 2740, 3, 30, -1, 1.5, [1.25, .5, 1.6], 66); blocks(m, S, 1391, W.ways[1391].len - 12, W.ways[1391].len - 2, -1, 1.4, [1.1, .5, 1.7], 70); yield; lampPost(m, S, 2740, 8.5, 1, 1.5, 6.4, hex('#a83a30')); bar(m, [-10, -.3, -S.w - .16], [10, -.2, -S.w - .16], .05, hex('#8d8b80'), PAINT, 6); for (let s = 14; s < 40; s += 2) beside(m, S, 2740, s, 1, 11, () => m.box(-1, 1, -.4, 1.15, -.08, .08, hex('#a5a29a'), LIME, .7, 'fblrt')); yield; }
function* matSmall(m, S) { for (const e of [1, -1]) { if (e < 0) m.in(0, 0, 0, Math.PI); ivy(m, -7, 7, .6 * (e < 0) - .1, 2.6, S.w, 505 + e, 560, [70, 104, 34]); plants(m, S, e, S.w + .2, [[-5.6, -.4, 1.2, 1.4], [-3.4, -1, 1, 1.4], [3.8, -.7, 1.2, 1.4], [6, -.2, 1, 1], [.4, -.2, .6, 1], [-7.6, -.6, 1.3], [8, -.8, 1.4]], 510 + e * 8); ferns(m, e, S.w, -7, 7, -3, .1, 22, 520 + e); if (e < 0) m.out(); yield; } }

// ---------- Bai: one round arch 7 m wide and 7 m high under the old road to Lucban, on the town border. Only its size is recorded; the stonework is modelled on the other bridges
const BAY = [[0, 6.6, -.8, -8.4]];
function* baiStone(m, S) { m.age = .8; m.ground = S.at[1] - 7.8; m.damp = 5; const l = 8; both(m, e => { face(m, S, e, -l, l, S.w, low(S, e), x => S.y(x) + .55 + .08 * Math.sin(x * 1.3) - (x > 3 && x < 5 ? .3 : 0) - .2, hex('#6d6751'), BLOCK, .7, BAY); rings(m, e, S.w, BAY, hex('#857c64'), .46, .6); }); yield; barrel(m, S, BAY[0], S.w, hex('#6a634f'), BLOCK, hex('#7d7359')); parapet(m, S, l, .34, .5, hex('#5d5846'), MOSSY, .95); yield; both(m, e => { for (const s of [-1, 1]) { const A = [s * 5.6, S.w], B = [s * 7.6, S.w + 5]; m.along(...(s < 0 ? [B, A] : [A, B]), L => m.wall(0, L, -9, x => lerp(.1, -3.4, (s < 0 ? L - x : x) / L), 0, hex('#6f6852'), BLOCK, { wear: .75 })); } }); }
// the lane of today is bare wet concrete; two blue water hoses lie along its west edge, a sheet fence follows the east side beyond the bridge
function* baiRoad(m, S) {
  const id = 2738, w = W.ways[id].hw; for (const [o, c, r] of [[.2, '#2f6fae', .035], [.34, '#3b7cb8', .028]]) for (let x = -8; x < 8; x += 2) bar(m, [x, S.y(x) + .05, -w + o + .06 * Math.sin(x)], [x + 2, S.y(x + 2) + .05, -w + o + .06 * Math.sin(x + 2)], r, hex(c), PAINT, 6, .2); yield;
  for (let s = 3, i = 0; s < 40; s += 1.9, i++) beside(m, S, id, s, 1, 1.1, () => { m.box(-.97, .97, .05, 1.75 + .1 * rnd(i, 5), -.02, .02, hex('#8f9a8c').map(v => v * (.85 + .25 * rnd(i, 6))), PAINT, .75, 'fblrt'); if (!m.lo) for (let x = -.9; x < .95; x += .2) m.box(x - .025, x + .025, .05, 1.75, -.045, -.02, hex('#7d887b'), PAINT, .7, 'lrb'); });
  for (let s = 1; s < 30; s += 3) beside(m, S, id, s, -1, .25, () => bar(m, [-1.6, .04, 0], [1.6, .04, .1 * rnd(s)], .035, hex('#2f6fae'), PAINT, 6, .2));
}
function* baiSmall(m, S) { for (const e of [1, -1]) { if (e < 0) m.in(0, 0, 0, Math.PI); ivy(m, -7.6, 7.6, .5, 2.4, S.w, 605 + e, 620, [74, 106, 36]); plants(m, S, e, S.w + .1, [[-6, -.6, 1.3, 1.4], [-4.4, -2.6, 1, 1.2], [5.4, -1.2, 1.3, 1.5], [7, .1, 1], [1.4, .2, .6, 1]], 610 + e * 8); ferns(m, e, S.w, -7, 7, -5, .4, 26, 620 + e); if (e < 0) m.out(); yield; } }

function build(name, size, stone, earth, small, more) { const S = frame(name), f = list => list.length ? [joined(...list.map(g => m => g(m, S)))] : []; return sight(name, S.at, { stone: f(stone), earth: f(earth), small: f(small) }, { size, ...more }); }
const put = (name, list) => { const m = new Mason(true).at(...frame(name).at); for (const [x, z, k, s] of list) { const p = m.world(x, 0, z); planted.push([p[0], p[2], k, s]); } };          // trees that Street View shows, in the bridge's own axes
export function isabel() { const m = new Mason(true).at(...frame('isabel').at); for (let x = -27; x < 24; x += 5.6) { const p = m.world(x, 0, .3); (W.markers ??= []).push([p[0], p[2]]); } return build('isabel', 80, [isaStone], [isaCobble, isaDirt], [isaSmall, isaRoad]); }
export function lakawan() { put('lakawan', [[-3, -12, 0, 1.5], [1, -14, 0, 1.35], [-1.5, -9.5, 5, .62], [9, -8.5, 6, .7], [13, -9, 8, .8], [16, 9, 12, .9], [22, 10, 9, .8], [28, 9.5, 12, .8]]); return build('lakawan', 25, [lakStone, lakRoad], [lakCobble], [lakSmall]); }
export function ese() { return build('ese', 25, [eseStone, eseNew], [eseCobble], [eseSmall]); }
export function despedidas() { put('despedidas', [[-14, -10, 2, .9], [-17, -11.5, 1, .95], [-3, -17, 0, 1.3], [2, -19, 0, 1.2], [-6, -22, 3, .9], [-21, -13, 2, 1]]); return build('despedidas', 35, [desStone, desRoad], [desCobble], [desSmall], { keep: [[-22, 8, -26, -7]] }); }
export function princesa() { return build('princesa', 45, [priStone], [], [priSmall, priLines]); }
// north-east of the bridge the highway passes a filling station on a wide worn concrete yard (js/houses.js has the canopy); trucks rest at its back
const LOT = [36, 73, -62, -5.7];
function* gibLot(m) { m.damp = .15; const [a, b, c, d] = LOT, n = m.lo ? 4 : 10, P = (i, k) => { const z = lerp(c, d, k / n), x = lerp(a + 7 * (1 - k / n), b, i / n); return [x, soil(m, x, z) + .1, z]; }; for (let i = 0; i < n; i++) { for (let k = 0; k < n; k++) m.quad(P(i, k + 1), P(i + 1, k + 1), P(i + 1, k), P(i, k), hex('#a8a39a'), 1, .06 + .12 * rnd(i, k)); yield; } }
export function gibanga() { const S = frame('gibanga'), m = new Mason(true).at(...S.at), l = S.L / 2; for (const [x, z] of [[46, -56], [50, -57], [54.5, -55.5], [59, -57]]) { const p = m.world(x, 0, z); (W.parked ??= []).push(['truck', p[0], p[2], S.at[3] + Math.PI / 2, rnd(x)]); } for (const s of [-1, 1]) { const q = [-1, 0, 1].map(t => m.world(t * l, 0, s * GAP)); for (const i of [0, 1]) (W.beams ??= []).push([q[i][0], q[i][2], q[i + 1][0], q[i + 1][2], .16]); for (const x of [-l - 1.2, l + 1.2]) { const p = m.world(x, 0, s * GAP); (W.markers ??= []).push([p[0], p[2]]); } } return build('gibanga', 75, [gibStone], [gibLot], [gibSmall], { keep: [LOT], pave: [LOT] }); }
export function mate() { put('mate', [[24, 9, 2, .75], [31, 13, 8, .6], [20, 12, 9, .6], [12, -10, 5, .6], [17, -8.5, 6, .5], [22, -11, 8, .8]]); return build('mate', 18, [matStone, matRoad], [], [matSmall], { keep: [[9, 40, 5, 16]] }); }
export function bai() { put('bai', [[-9, -7, 12, 1], [-12, -9, 13, 1.1], [9, -8, 12, 1], [-7, 8, 8, .9]]); return build('bai', 18, [baiStone, baiRoad], [], [baiSmall]); }
