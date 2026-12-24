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
    const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L;                  // arches() builds the piers
    for (const m of [3, L - 3]) for (const e of [-1.5, 0, 1.5]) k.cyl(a[0] + dx * m - dz * e, a[1] + dz * m + dx * e, a[2] + (b[2] - a[2]) * m / L, a[2] + (b[2] - a[2]) * m / L + 1.1, .16, .16, hex('#c2362b'), 8);
  }
}
function figure(k, x, y, z, c, h) { const u = h / 2.3; k.cyl(x, z, y, y + 1.1 * u, .42 * u, .36 * u, c, 8); k.cyl(x, z, y + 1.1 * u, y + 1.75 * u, .36 * u, .44 * u, c, 8); k.cyl(x, z, y + 1.75 * u, y + 1.9 * u, .15 * u, .15 * u, c, 6); k.dome(x, z, y + 2.02 * u, .21 * u, .26 * u, c, 8); k.cyl(x, z, y + 1.88 * u, y + 2.02 * u, .12 * u, .21 * u, c, 8); }
