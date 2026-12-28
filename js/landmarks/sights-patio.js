// What stands before the basilica's gate to the town: a timber pergola under a vine along the car park, the wall and net behind it, an advertising mast; and just inside the gate the old iron fence with its notice band.
// Measured in street views of May 2024 (js/landmarks/basilica.js has the axes; here X = 46 m to the right of the church door, Z = 12 m out). Carts, tents and motorcycles round it are in js/street.js, STANDS.
import { height } from '../world.js';
import { hex } from '../kit.js';
import { Q } from '../light.js';
import { TRIM, WOOD, PAINT, LIME, SHEET } from '../masonry.js';
import { plant } from './sights-chapels.js';
import { sight, local, carpet, lerp, rnd, shade, soil, bar, leaves } from './sights-lmtown.js';

const R0 = 46, O0 = 12, AT = [-36.4 + R0 * .5878 + O0 * .809, -28.3 - R0 * .809 + O0 * .5878], TIMBER = hex('#9a5f3c'), P = [[-11.4, 1.5], [-4, 1.8]], TOP = 2.95;
// two rows of thick posts, beams along, sticks across; standing n bays wide at the line p to q
const rack = (m, p, q, n) => m.along(p, q, l => { const y = x => soil(m, x, 0), H = i => y(l * i / n) + TOP, log = (a, b, r, k) => bar(m, a, b, r, shade(TIMBER, .8 + .4 * rnd(k)), WOOD, .5);
  for (let i = 0; i <= n; i++) for (const z of [0, -1.9]) { const x = l * i / n; log([x, y(x) - .4, z], [x, H(i), z], .13, i * 3 + z); if (!m.lo && i < n) log([x + .1, H(i) - .75, z], [x + .8, H(i) - .05, z], .06, i + 9); }
  for (let i = 0; i < n; i++) for (const z of [0, -1.9]) log([l * i / n - .15, H(i) + .1, z], [l * (i + 1) / n + .15, H(i + 1) + .1, z], .11, i * 7 + z);
  if (!m.lo) for (let i = 0; i <= n * 3; i++) { const x = l * i / n / 3, h = lerp(H(Math.floor(i / 3)), H(Math.min(n, Math.ceil(i / 3))), i % 3 / 3) + .24; log([x, h, -2.5], [x + .1 * (rnd(i) - .5), h, .6], .055, i + 40); }
});
function* pergola(m) {
  m.age = .2; m.ground = -1e9; carpet(m, [[-12.6, -3], [-1.2, -2.8], [-1.2, 3.4], [-12.6, 3.2]].map(([x, z]) => { const p = m.world(x, 0, z); return [p[0], p[2]]; }), hex('#8d8a82'), { type: TRIM, wear: .4 }); const [p, q] = P; rack(m, p, q, 4); rack(m, [8.6, 2.4], [12.4, 2.6], 1); m.along(p, q, l => { const y = x => soil(m, x, 0), n = 4;
    // low yellow wall with a green net on it behind
    for (let i = 0; i < n; i++) { const a = l * i / n, b = l * (i + 1) / n, v = y((a + b) / 2), net = shade(hex('#3f7350'), .85 + .3 * rnd(i + 3)); m.box(a, b, v - .4, v + 1.15, -2.35, -2.2, hex('#c9a53a'), LIME, .7, 'fbt'); m.twice(() => m.quad([a, v + 1.15, -2.25], [b, v + 1.15, -2.25], [b, v + 2.6, -2.25], [a, v + 2.6, -2.25], net, PAINT, .5)); }
  }); yield;
  // the vine: broad leaves on top, thick at the church end, hanging over the front beam here and there
  m.along(p, q, l => { const y = x => soil(m, x, 0) + TOP; leaves(m, Q.low ? 300 : 900, (i, r) => { const x = Math.min(l, Math.pow(r(1), 1.25) * l), k = 1.6 + .9 * Math.sin(x * .9 + 1); return [[x, y(x) + .3 + .45 * r(3) * k, lerp(-2.6, .7, r(2))], [0, 1, .2], .16 + .12 * r(4)]; }, hex('#54763a'), 5); leaves(m, Q.low ? 80 : 220, (i, r) => { const x = r(1) * l, d = Math.max(0, Math.sin(x * 1.7) + .35 * Math.sin(x * 4.1)); return [[x, y(x) + .3 - r(2) * 1.1 * d, .62 + .1 * r(3)], [0, .2, 1], .1 + .07 * r(4)]; }, hex('#5f8440'), 9); if (m.lo) m.box(0, l, y(l / 2) + .2, y(l / 2) + .5, -2.6, .7, hex('#4c6a35'), PAINT, 0, 'flrtu'); });
  { // rusty lattice mast with a tall pink panel of rows of cards, both sides
    const x = -9.4, z = -2.9, y = soil(m, x, z), h = 13.6, rust = hex('#6b4a38'), w = .42; m.age = .3; for (const [i, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) bar(m, [x + i * w, y - .4, z + k * w], [x + i * w, y + h, z + k * w], .045, rust, PAINT, .4); if (!m.lo) for (let i = 0; i < 13; i++) for (const [a, b] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) { const s = i % 2 ? [a, b] : [b, a]; bar(m, [x + s[0][0] * w, y + i * 1.04, z + s[0][1] * w], [x + s[1][0] * w, y + (i + 1) * 1.04, z + s[1][1] * w], .022, rust); }
    m.in(x, y + 5.4, z + .55, .35); m.box(-2.3, 2.3, 0, 8.2, -.06, .06, hex('#cf6f8a'), PAINT, .3, 'fblrtu'); if (!m.lo) { for (const e of [-1, 1]) { m.in(0, 0, 0, e < 0 ? Math.PI : 0); m.box(-1.9, 1.9, 7.2, 7.8, .06, .066, hex('#f1e6e6'), PAINT, .2, 'f'); for (let i = 0; i < 20; i++) { const a = -2.1 + (i % 4) * 1.06, b = .5 + (i >> 2) * 1.32; m.box(a, a + .96, b, b + 1.2, .06, .066, hex(['#f0e8e4', '#efd3d6', '#d9e4e6', '#e9e2c6', '#eab9c4'][Math.floor(rnd(i + 3) * 4.99)]), PAINT, .2, 'f'); for (let k = 0; k < 3; k++) m.box(a + .1, a + .4 + .45 * rnd(i * 3 + k), b + .2 + k * .2, b + .28 + k * .2, .066, .07, hex(k ? '#7d6a78' : '#b03a5c'), PAINT, .2, 'f'); } m.out(); } } m.out(); }
  yield; { // the little gate beside the shelter: two yellow posts and a stone pillar under a low roof of grey tiles, its plastered end to the street
    const x = 5.6, z = 2.6, y = soil(m, x, z); m.age = .3; for (const k of [-1, 1]) { m.box(x + k * .95 - .13, x + k * .95 + .13, y - .3, y + 2.35, z + .85, z + 1.11, hex('#d9b32e'), PAINT, .4, 'fblr'); m.box(x + k * .95 - .17, x + k * .95 + .17, y - .3, y + 2.35, z - 1.2, z - .86, hex('#77736a'), LIME, .8, 'fblr'); } m.box(x - 1.25, x + 1.25, y + 2.35, y + 2.55, z - 1.3, z + 1.25, hex('#8d897e'), LIME, .7, 'fblru');
    for (const [k, e] of [[-1, 0], [1, 1]]) { const Q4 = [[x + k * 1.65, y + 2.45, z + 1.45], [x + k * 1.65, y + 2.45, z - 1.5], [x, y + 3.35, z - 1.5], [x, y + 3.35, z + 1.45]]; m.twice(() => m.quad(...(e ? Q4 : [Q4[1], Q4[0], Q4[3], Q4[2]]), hex('#7d8a80'), SHEET, .7)); } m.slab([[x - 1.25, y + 2.55], [x + 1.25, y + 2.55], [x, y + 3.25]], z + 1.1, z + 1.25, hex('#a19c90'), LIME, .8); }
  { const x = 10.4, z = 2.9, y = soil(m, x, z); m.box(x - 1.5, x + 1.5, y + 3.35, y + 4.2, z + .5, z + .56, hex('#c98294'), PAINT, .3, 'fblrtu'); if (!m.lo) for (let i = 0; i < 3; i++) m.box(x - 1.3, x + .9 + .4 * rnd(i), y + 3.96 - i * .22, y + 4.06 - i * .22, z + .56, z + .565, hex('#f3ece6'), PAINT, .2, 'f'); }
  // the garden wall towards S. Reyes Street: agaves and small shrubs in its strip of earth, creepers hanging over the top
  // drawn here, not planted: js/nature.js clears its plants this close to a wall
  const G = (u, o) => local(m, 21.05 + 6.42 * u + .819 * o, -80.75 - 9.17 * u + .573 * o); if (!m.lo) for (let i = 0; i < 16; i++) { const [x, z] = G((i + .5) / 16, .3), y = soil(m, x, z) + .12, s = .42 + .3 * rnd(i), c = shade(hex(['#6f8f5a', '#5c7d43', '#7d8c4a', '#7a4a3c'][i % 4]), .85 + .3 * rnd(i + 40)); for (let k = 0; k < 11; k++) { const a = k * 2.4 + i, r = s * (.35 + .5 * rnd(i * 11 + k)), h = s * (1.35 - .9 * r / s), e = [Math.cos(a), Math.sin(a)], w = .035, up = [e[0] * .4, .8, e[1] * .4]; m.quad([x, y, z], [x + e[0] * r * .5 - e[1] * w, y + h * .7, z + e[1] * r * .5 + e[0] * w], [x + e[0] * r, y + h, z + e[1] * r], [x + e[0] * r * .5 + e[1] * w, y + h * .7, z + e[1] * r * .5 - e[0] * w], shade(c, .8 + .4 * rnd(k)), PAINT, 0, [up, up, up, up]); } }
  yield; leaves(m, Q.low ? 400 : 2000, (i, r) => { const u = r(1), k = Math.max(0, Math.sin(u * 17) + .35), v = r(2) * r(2) * 1.35 * k, [x, z] = G(u, .03 + .14 * r(3)); return [[x, soil(m, x, z) + 2.4 - v, z], [.4, .5, .4], k ? .05 + .05 * r(4) : .001]; }, hex('#4c6e35'), 9);
  plant(m, 19.3, -2, 5, .95); plant(m, 16.9, 3, 8, .8);
}
// inside the gate: low stone wall, rusty bars, a grey band of old notice boards on top
function* inner(m) {
  const a = [25.6 - R0, 25.7 - O0], b = [15.9 - R0, 24.6 - O0]; m.age = .5; m.ground = -1e9; m.along(b, a, l => { const y = x => soil(m, x, 0), v = Math.max(y(0), y(l)); m.box(0, l, v - .8, v + .9, -.2, .2, hex('#7f7a6d'), LIME, .95, 'fblrt'); for (let x = .2; x < l; x += 2.3) m.box(x - .05, x + .05, v + .9, v + 3.3, -.05, .05, hex('#5d4a3e'), PAINT, .6, 'fblr'); if (!m.lo) for (let x = .3; x < l; x += .17) m.box(x - .011, x + .011, v + .9, v + 2.05, -.011, .011, hex('#6a4a38'), PAINT, .5, 'fblr'); m.box(0, l, v + 2.05, v + 3.2, -.03, .03, hex('#8d9091'), PAINT, .7, 'fblrtu');
    if (!m.lo) for (let i = 0; i < 4; i++) m.box(.6 + i * 2.3, 2.3 + i * 2.3, v + 2.3, v + 2.9, .03, .034, hex(['#b9b7ae', '#a9a59a', '#c4bfb0', '#a5a8a8'][i]), PAINT, .6, 'f'); }); yield;
}
// the small lime-green sheet box at the far side of the garden lot on S. Reyes Street
function* box(m) { const x = 89.4, z = 17.2, y = soil(m, x, z), G = hex('#8fbf3a'); m.age = .1; m.box(x - .75, x + .75, y - .2, y + 1.7, z - .6, z + .6, G, PAINT, .35, 'fblr'); m.box(x - .85, x + .85, y + 1.7, y + 1.78, z - .75, z + .75, hex('#8d9091'), PAINT, .5, 'fblrtu'); if (!m.lo) for (const e of [-.36, .36]) m.box(x + e - .26, x + e + .26, y + .85, y + 1.45, -.612 + z, -.6 + z, hex('#20241c'), PAINT, 0, 'b'); }
export const crossing = () => sight('crossing', [AT[0], height(...AT), AT[1], .6283], [pergola, inner, box]);
