// The landmarks, modelled by hand from outlines, records and photos.
import { W, height } from './world.js';
import { hex, PLAIN, STONE, SCHOOL } from './kit.js';
import { at } from './city.js';
import { beam, arches } from './bridges.js';
export const turn = bearing => { const b = bearing * Math.PI / 180; return Math.atan2(-Math.cos(b), Math.sin(b)); };   // compass bearing to turn angle of a local x axis
const frame = (x, z, bearing) => { const t = turn(bearing), c = Math.cos(t), s = Math.sin(t); return { t, p: (f, r = 0) => [x + f * c - r * s, z + f * s + r * c] }; };
const middle = r => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [x, z] of r) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z); } return [(a + b) / 2, (c + d) / 2]; };
const lowest = r => Math.min(...r.map(([x, z]) => height(x, z)));
const insert = ([x, z], y) => [x, y, z];

export function landmarks(k) {
  const fp = W.footprints, ring = r => r.flat();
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
