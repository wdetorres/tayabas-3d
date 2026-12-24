// The landmarks, modelled by hand from outlines, records and photos.
import { W, height } from './world.js';
import { hex, PLAIN, ROOF, STONE, SHOP, CHURCH, SCHOOL } from './kit.js';
import { at } from './city.js';
import { beam, arches } from './bridges.js';
const FLAT = hex('#b7b2a6');
export const turn = bearing => { const b = bearing * Math.PI / 180; return Math.atan2(-Math.cos(b), Math.sin(b)); };   // compass bearing to turn angle of a local x axis
const frame = (x, z, bearing) => { const t = turn(bearing), c = Math.cos(t), s = Math.sin(t); return { t, p: (f, r = 0) => [x + f * c - r * s, z + f * s + r * c] }; };
const middle = r => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [x, z] of r) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z); } return [(a + b) / 2, (c + d) / 2]; };
const lowest = r => Math.min(...r.map(([x, z]) => height(x, z)));
function pediment(k, F, f, y, half, rise, col, type) { for (let i = 0; i < 6; i++) { const a = i / 6, w = half * 2 * Math.sqrt(1 - a * a); k.box(...insert(F.p(f), y + rise * a), 1.1, rise / 6 + .02, w, F.t, col, type); } }
const insert = ([x, z], y) => [x, y, z];

export function landmarks(k) {
  const fp = W.footprints, ring = r => r.flat();
  { // basilica: the real key-shaped outline, nave roof, crossing dome, one tower on the facade's right
    const r = fp.basilica, y = lowest(r), s = hex('#cfc5a5'), dk = hex('#4a4a42'), red = hex('#7a1f1f'), rf = hex('#7a3b32'), F = frame(-36.4, -28.3, 126), C = frame(-99.4, -73, 126);
    k.walls(ring(r), y - 2, y + 13.5, s, CHURCH, .9, y, 5.2); k.cap(ring(r), y + 13.5, rf);
    const mid = F.p(-38.5); k.roof(mid[0], mid[1], 38.5, 8.6, F.t, y + 13.5, 5, rf, s, 0, .3); k.roof(-99.4, -73, 23, 8.6, F.t, y + 13.5, 5, rf, s, 1, .3); k.roof(-99.4, -73, 25, 8.2, F.t + Math.PI / 2, y + 13.5, 4.8, rf, s, 1, .3);
    k.cyl(-99.4, -73, y + 15, y + 21, 7.6, 7.6, s, 16); k.cyl(-99.4, -73, y + 20.6, y + 21.3, 8.2, 8.2, dk, 16); k.dome(-99.4, -73, y + 21.3, 7.7, 5.6, rf); k.cyl(-99.4, -73, y + 26.6, y + 28.6, 1.3, 1.3, s, 8); k.cyl(-99.4, -73, y + 28.6, y + 30, 1.5, 0, rf, 8);
    const q = (f, w, h0, h, d, c, t = PLAIN) => k.box(...insert(F.p(f, w), y + h0), d, h, 0, F.t, c, t), B = (f, side, h0, d, h, w, c, t = PLAIN) => k.box(...insert(F.p(f, side), y + h0), d, h, w, F.t, c, t);
    B(.2, 0, -1.5, 1.6, 17.5, 17.2, s, STONE); for (const h of [6, 11.2, 15.8]) B(.5, 0, h, 1.7, .55, 18, dk); pediment(k, F, .2, y + 16.3, 7.6, 5.4, s, STONE);
    B(1.06, 0, 0, .12, 4.4, 2.8, red); for (const e of [-5, 0, 5]) { B(1.06, e, 7.3, .12, 2.6, 1.5, red); if (e) B(1.06, e, 1.4, .12, 2.6, 1.3, dk); B(1.06, e, 12.6, .12, 2, 1.1, dk); } B(1.06, 0, 17.3, .12, 2.2, 1.2, dk); B(.2, 0, 21.5, .25, 2, .25, dk); B(.2, 0, 22.6, .25, .25, 1.2, dk);
    const T = -12.6; B(-5, T, -1.5, 12, 9, 8.4, s, STONE); B(-3.6, T, 7.5, 8.2, 6, 7.8, s, STONE); B(-3.6, T, 13.5, 7.2, 6.3, 7, s, STONE); for (const h of [7.3, 13.3, 19.6]) B(-3.6, T, h, 8.7, .45, 8.4, dk);
    B(1.05, T, 2, .12, 2.6, 1.4, red); B(.55, T, 9, .12, 2.6, 1.4, red); for (const e of [-1.7, 1.7]) { B(.05, T + e, 14.6, .15, 3.6, 1.6, hex('#23211d')); B(-3.6 + e, T - 3.55, 14.6, 1.6, 3.6, .15, hex('#23211d')); } const tp = F.p(-3.6, T); k.roof(tp[0], tp[1], 3.6, 3.6, F.t, y + 20, 5.6, hex('#b9b4a3'), s, 1, .5); k.box(tp[0], y + 25.4, tp[1], .2, 2, .2, 0, dk);
  }
  { // casa comunidad: stone below, wide wooden storey above
    const r = fp.casa, y = lowest(r), F = frame(...middle(r), 40), M = middle(r); k.walls(ring(r), y - 2, y + 4.6, hex('#a89a7c'), STONE); k.box(M[0], y + 4.5, M[1], 34.6, .5, 28.4, F.t, hex('#6e3b2a')); k.box(M[0], y + 5, M[1], 34.2, 3.6, 28, F.t, hex('#efe6d2'));
    for (const e of [-1, 1]) for (let i = 0; i < 5; i++) { const f = -13.4 + i * 6.7; k.box(...insert(F.p(f, e * 14.05), y + 5.8), 3.6, 2.1, .16, F.t, hex('#8fb8b2')); k.box(...insert(F.p(f, e * 14.5), y + 7.9), 4, .16, 1, F.t, hex('#5fa9a8')); k.box(...insert(F.p(f, e * 14.05), y + 5.2), 3.6, .6, .2, F.t, hex('#5fa9a8')); for (const g of [-1, 1]) k.box(...insert(F.p(f + g * 1.4, e * 14.42), y + 1.6), 1, 1.5, .2, F.t, hex('#6b2e22')); }
    for (const e of [-1, 1]) for (let i = 0; i < 4; i++) { const f = -10 + i * 6.7; k.box(...insert(F.p(e * 17.15, f), y + 5.8), .16, 2.1, 3.4, F.t, hex('#8fb8b2')); k.box(...insert(F.p(e * 17.6, f), y + 7.9), 1, .16, 3.8, F.t, hex('#5fa9a8')); }
    k.roof(M[0], M[1], 17.1, 14, F.t, y + 8.6, 4.6, hex('#4a4038'), hex('#efe6d2'), 1, 1.2);
  }
  { // old city hall
    const r = fp.oldhall, y = lowest(r), M = middle(r), F = frame(M[0], M[1], 38); k.walls(ring(r), y - 2, y + 9, hex('#eadfd2'), SHOP, .9, y); k.cap(ring(r), y + 8.6, FLAT); k.box(...insert(F.p(-4), y + 8.6), 15, 3, 15, F.t, hex('#8d877c'), PLAIN); k.box(...insert(F.p(13, 0), y + 4.4), 2.4, .35, 17.5, F.t, hex('#eadfd2')); k.box(...insert(F.p(13.4, 0), y + 8.2), 1.8, 1.6, 17.8, F.t, hex('#eadfd2')); k.box(...insert(F.p(13.6, 0), y + 9.8), 1.2, .8, 7, F.t, hex('#a85a50'));
    for (let i = 0; i < 6; i++) { const e = -8.3 + i * 3.32; k.box(...insert(F.p(14, e), y - .5), .9, 4.9, .9, F.t, hex('#77766f'), STONE); k.cyl(...F.p(14, e), y + 4.7, y + 8.2, .2, .2, hex('#e3b183'), 7); }
  }
  { // plaza: Rizal monument, four gazebos, flagpole
    const [x, z] = at(14.02527, 121.59274), y = height(x, z); k.box(x, y - .4, z, 7, .8, 7, turn(38), hex('#c9c3b2')); k.box(x, y + .4, z, 5, .5, 5, turn(38), hex('#2f4a3c')); k.box(x, y + .9, z, 2.6, 3.6, 2.6, turn(38), hex('#e6a92b')); k.box(x, y + 4.5, z, 3, .3, 3, turn(38), hex('#2f4a3c')); k.box(x, y + 4.8, z, 1.7, .9, 1.7, turn(38), hex('#e6a92b')); figure(k, x, y + 5.7, z, hex('#b07a45'), 2.3);
    for (const [a, b] of [[14.02497, 121.59282], [14.02525, 121.59304], [14.02527, 121.59245], [14.02553, 121.59267]]) { const [u, v] = at(a, b), g = height(u, v); k.cyl(u, v, g - .5, g + .3, 2.6, 2.6, hex('#c9c3b2'), 12); for (let i = 0; i < 6; i++) k.cyl(u + Math.cos(i * 1.047) * 2.2, v + Math.sin(i * 1.047) * 2.2, g + .3, g + 2.9, .11, .11, hex('#efe9dc'), 6); k.cyl(u, v, g + 2.9, g + 4.4, 3.1, 0, hex('#9b3a2e'), 12, ROOF); }
    const [u, v] = at(14.0252, 121.59268); k.cyl(u, v, height(u, v), height(u, v) + 11, .09, .06, hex('#dcdcdc'), 6);
    const b = middle(fp.bandstand), g = height(...b); k.cyl(...b, g - .4, g + .7, 3.9, 3.9, hex('#cfc5a5'), 8); for (let i = 0; i < 8; i++) k.cyl(b[0] + Math.cos(i * .785 + .39) * 3.4, b[1] + Math.sin(i * .785 + .39) * 3.4, g + .7, g + 3.7, .14, .14, hex('#efe9dc'), 6); k.cyl(...b, g + 3.7, g + 5.6, 4.4, .1, hex('#7a3b32'), 8, ROOF);
  }
  { // santuario: bare stone chapel, scrolled front facing north-west
    const r = fp.santuario, y = lowest(r), M = middle(r), F = frame(M[0], M[1], 315), s = hex('#a79c82'), red = hex('#7a2a22'); k.walls(ring(r), y - 2, y + 7.6, s, STONE); k.roof(M[0], M[1], 13.6, 6.5, F.t, y + 7.6, 3.6, hex('#8c3b32'), s, 0, .35); const B = (f, e, h0, d, h, w, c, t = PLAIN) => k.box(...insert(F.p(f, e), y + h0), d, h, w, F.t, c, t);
    B(14.2, 0, -1.5, 1.1, 10.6, 13.8, s, STONE); B(14.4, 0, 4.7, 1.2, .4, 14.2, hex('#45433b')); B(14.4, 0, 8.9, 1.2, .4, 14.2, hex('#45433b')); pediment(k, F, 14.2, y + 9.2, 5.2, 3.6, s, STONE); B(14.8, 0, 0, .12, 3.6, 2.2, red); for (const e of [-4, 0, 4]) B(14.8, e, 5.7, .12, 1.9, 1.1, red); for (const e of [-4.4, 4.4]) B(14.8, e, 1.2, .12, 2, 1, hex('#45433b')); B(14.2, 0, 12.8, .2, 1.6, .2, hex('#45433b')); B(14.2, 0, 13.6, .2, .2, 1, hex('#45433b'));
  }
  { // ermita: lilac walls, yellow pilasters, scrolled gable to the south-east
    const r = fp.ermita, y = lowest(r), M = middle(r), F = frame(M[0], M[1], 135), s = hex('#cfc6d6'), yl = hex('#e2b93b'), bl = hex('#6fb7d6'); k.walls(ring(r), y - 2, y + 6.4, s, CHURCH, .9, y, 4.5); k.cap(ring(r), y + 6.4, hex('#8c3b32')); k.roof(M[0], M[1], 14.5, 7, F.t, y + 6.4, 3.6, hex('#8c3b32'), s, 0, .4); const B = (f, e, h0, d, h, w, c) => k.box(...insert(F.p(f, e), y + h0), d, h, w, F.t, c);
    B(16.4, 0, -1.5, .9, 8.2, 14.8, s); pediment(k, F, 16.4, y + 6.7, 6.2, 4.2, s, PLAIN); B(16.6, 0, 6.4, 1, .4, 15.2, yl); for (const e of [-6.6, -2.4, 2.4, 6.6]) B(16.9, e, 0, .3, 6.4, .7, yl); B(16.95, 0, 0, .12, 4, 2.4, hex('#5e1f1a')); for (const e of [-4.5, 4.5]) B(16.95, e, 1.8, .12, 2.2, 1.4, bl); for (const e of [-2.6, 0, 2.6]) B(16.95, e, 7.3, .12, 1.9, 1.3, bl);
  }
  { // new city hall: real outline, plain assumed walls
    const r = fp.cityhall, y = height(...middle(r)), M = middle(r), F = frame(M[0], M[1], 30); k.walls(ring(r), y - 6, y + 13.5, hex('#ece8df'), SCHOOL, .3, y, 4.2); k.cap(ring(r), y + 12.9, hex('#a9a69d')); k.box(M[0], y + 12.9, M[1], 22, 3.6, 40, F.t, hex('#d9d5ca'));
    k.box(...insert(F.p(29, 0), y - .3), 8, .9, 30, F.t, hex('#c9c3b2')); for (let i = 0; i < 7; i++) k.cyl(...F.p(31, -13.2 + i * 4.4), y, y + 12, .55, .55, hex('#f3efe6'), 10); k.box(...insert(F.p(30, 0), y + 12), 8, 1.6, 31, F.t, hex('#ece8df'));
  }
  { const [x, z] = at(13.96317, 121.56567), y = height(x, z), g = hex('#b9b4a3'); k.box(x, y - .4, z, 6, .9, 6, .5, g, STONE); k.box(x, y + .5, z, 2.4, 3, 2.4, .5, g, STONE); figure(k, x, y + 3.5, z, hex('#6b6a5e'), 2.6); }
  { // malagonlong: deck between the mapped ends, five openings with the recorded widths
    const a = W.old[0], b = W.old[1], s = hex('#8c8578'), P = [[a[0], a[2], a[1]], [(a[0] + b[0]) / 2, (a[2] + b[2]) / 2 + .6, (a[1] + b[1]) / 2], [b[0], b[2], b[1]]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), w = [5.5, 5, 4.75, 4.55, 2.75], gap = 3.6, tot = w.reduce((q, v) => q + v * 2, 0) + gap * 4; let c = (L - tot) / 2 + 4; const list = w.map(h => { const o = [c + h, h]; c += h * 2 + gap; return o; });
    arches(k, P, 3.1, list, s, 1.3); beam(k, P, -3.1, -2.65, -.1, 1, s, STONE); beam(k, P, 2.65, 3.1, -.1, 1, s, STONE); beam(k, P, -2.7, 2.7, -.4, 0, hex('#9a937f'), STONE);
    const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, t = Math.atan2(dz, dx); for (let i = 0; i < 6; i++) { const m = i ? (i < 5 ? (list[i - 1][0] + list[i - 1][1] + list[i][0] - list[i][1]) / 2 : list[4][0] + list[4][1] + 2) : list[0][0] - list[0][1] - 2; for (const e of [-1, 1]) { const x = a[0] + dx * m - dz * e * 3.9, z = a[1] + dz * m + dx * e * 3.9, y = a[2] + (b[2] - a[2]) * m / L + .5, g = Math.min(height(x, z), y - 2) - 1; k.box(x, g, z, 3, y - g, 1.7, t, s, STONE); k.box(x, y, z, 3.2, .8, 1.9, t, s, STONE); } }
    for (const m of [3, L - 3]) for (const e of [-1.5, 0, 1.5]) k.cyl(a[0] + dx * m - dz * e, a[1] + dz * m + dx * e, a[2] + (b[2] - a[2]) * m / L, a[2] + (b[2] - a[2]) * m / L + 1.1, .16, .16, hex('#c2362b'), 8);
  }
}
function figure(k, x, y, z, c, h) { const u = h / 2.3; k.cyl(x, z, y, y + 1.1 * u, .42 * u, .36 * u, c, 8); k.cyl(x, z, y + 1.1 * u, y + 1.75 * u, .36 * u, .44 * u, c, 8); k.cyl(x, z, y + 1.75 * u, y + 1.9 * u, .15 * u, .15 * u, c, 6); k.dome(x, z, y + 2.02 * u, .21 * u, .26 * u, c, 8); k.cyl(x, z, y + 1.88 * u, y + 2.02 * u, .12 * u, .21 * u, c, 8); }
