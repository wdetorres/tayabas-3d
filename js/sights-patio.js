// What stands before the basilica's gate to the town: a timber pergola under a vine along the car park, the wall and net behind it, an advertising mast; and just inside the gate the old iron fence with its notice band.
// Measured in street views of May 2024 (js/basilica.js has the axes; here X = 46 m to the right of the church door, Z = 12 m out). Carts, tents and motorcycles round it are in js/street.js, STANDS.
import { height } from './world.js';
import { hex } from './kit.js';
import { Q } from './light.js';
import { TRIM, WOOD, PAINT, LIME } from './masonry.js';
import { plant } from './sights-chapels.js';
import { sight, lerp, rnd, shade, soil, bar, leaves } from './sights-lmtown.js';

const R0 = 46, O0 = 12, AT = [-36.4 + R0 * .5878 + O0 * .809, -28.3 - R0 * .809 + O0 * .5878], TIMBER = hex('#9a5f3c'), P = [[-14.2, 1.3], [14, 2.8]], TOP = 3.05;
function* pergola(m) {
  m.age = .2; m.ground = -1e9; const [p, q] = P; let L = 0; m.along(p, q, l => { L = l; const y = x => soil(m, x, 0), n = 8, H = i => y(l * i / n) + TOP, log = (a, b, r, k) => bar(m, a, b, r, shade(TIMBER, .8 + .4 * rnd(k)), WOOD, .5);
    for (let i = 0; i <= n; i++) for (const z of [0, -1.9]) { const x = l * i / n; log([x, y(x) - .4, z], [x, H(i), z], .12, i * 3 + z); if (!m.lo && i < n) log([x + .1, H(i) - .75, z], [x + .8, H(i) - .05, z], .06, i + 9); }
    for (let i = 0; i < n; i++) for (const z of [0, -1.9]) log([l * i / n - .15, H(i) + .1, z], [l * (i + 1) / n + .15, H(i + 1) + .1, z], .11, i * 7 + z);
    if (!m.lo) for (let i = 0; i <= n * 3; i++) { const x = l * i / n / 3, h = lerp(H(Math.floor(i / 3)), H(Math.min(n, Math.ceil(i / 3))), i % 3 / 3) + .24; log([x, h, -2.5], [x + .1 * (rnd(i) - .5), h, .6], .055, i + 40); }
    // low yellow wall with a green net on it behind the town end, dark shade cloth behind the rest
    for (let i = 0; i < n; i++) { const a = l * i / n, b = l * (i + 1) / n, v = y((a + b) / 2), net = shade(hex('#3f7350'), .85 + .3 * rnd(i + 3)); m.box(a, b, v - .4, v + 1.15, -2.35, -2.2, hex(i > 2 ? '#c9ac52' : '#8f8b7f'), LIME, .7, 'fbt'); m.twice(() => m.quad([a, v + 1.15, -2.25], [b, v + 1.15, -2.25], [b, v + 2.6, -2.25], [a, v + 2.6, -2.25], net, PAINT, .5)); }
  }); yield;
  // the vine: broad leaves on top, thick at the church end, hanging over the front beam here and there
  m.along(p, q, l => { const y = x => soil(m, x, 0) + TOP; leaves(m, Q.low ? 450 : 1500, (i, r) => { const x = Math.min(l, Math.pow(r(1), 1.25) * l), k = .55 + .45 * Math.sin(x * .9 + 1); return [[x, y(x) + .3 + .35 * r(3) * k, lerp(-2.6, .7, r(2))], [0, 1, .2], .12 + .1 * r(4)]; }, hex('#54763a'), 5); leaves(m, Q.low ? 150 : 420, (i, r) => { const x = r(1) * l, d = Math.max(0, Math.sin(x * 1.7) + .35 * Math.sin(x * 4.1)); return [[x, y(x) + .3 - r(2) * 1.1 * d, .62 + .1 * r(3)], [0, .2, 1], .1 + .07 * r(4)]; }, hex('#5f8440'), 9); if (m.lo) m.box(0, l, y(l / 2) + .2, y(l / 2) + .5, -2.6, .7, hex('#4c6a35'), PAINT, 0, 'flrtu'); });
  { // rusty lattice mast with a faded pink panel, both sides
    const x = -11.6, z = -2.9, y = soil(m, x, z), h = 13.6, rust = hex('#6b4a38'), w = .42; m.age = .3; for (const [i, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) bar(m, [x + i * w, y - .4, z + k * w], [x + i * w, y + h, z + k * w], .045, rust, PAINT, .4); if (!m.lo) for (let i = 0; i < 13; i++) for (const [a, b] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) { const s = i % 2 ? [a, b] : [b, a]; bar(m, [x + s[0][0] * w, y + i * 1.04, z + s[0][1] * w], [x + s[1][0] * w, y + (i + 1) * 1.04, z + s[1][1] * w], .022, rust); }
    m.in(x, y + 8.4, z + .55, .5); m.box(-2.6, 2.6, 0, 5, -.06, .06, hex('#c78c9b'), PAINT, .35, 'fblrtu'); if (!m.lo) { for (const e of [-1, 1]) { m.in(0, 0, 0, e < 0 ? Math.PI : 0); m.box(-2.4, 2.4, 3.9, 4.75, .06, .066, hex('#efe3e2'), PAINT, .3, 'f'); for (let i = 0; i < 8; i++) for (const a of [-2.3, .15]) m.box(a, a + 1.3 + .8 * rnd(i + a), .5 + i * .4, .64 + i * .4, .06, .066, hex('#8c4560'), PAINT, .2, 'f'); m.out(); } } m.out(); }
  { const x = -3.2, z = 1.6, y = soil(m, x, z); m.box(x - 1.5, x + 1.5, y + 3.35, y + 4.2, z + .5, z + .56, hex('#c98294'), PAINT, .3, 'fblrtu'); if (!m.lo) for (let i = 0; i < 3; i++) m.box(x - 1.3, x + .9 + .4 * rnd(i), y + 3.96 - i * .22, y + 4.06 - i * .22, z + .56, z + .565, hex('#f3ece6'), PAINT, .2, 'f'); }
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
