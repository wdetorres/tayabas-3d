// The city as numbers: ground height, roads, rivers, buildings, barangays. No drawing here.
// Metres; x east, z south, y up. Origin is the church plaza (14.0256 N, 121.5913 E).
import { unpackHouses } from './housetext.js';
import { level, relandscape, CLEARED, SOLID } from './resort-ground.js';
import { stretches } from './roads.js';
export const LO = 121.5913, LA = 14.0256, KX = 108021.95, KY = 110638.86;
export const CLASS = ['Highway', 'Primary road', 'Secondary road', 'Tertiary road', 'Local road', 'Residential street', 'Service road', 'Farm track', 'Footpath'];
export const PATH = 8;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
export const len = (a, b) => Math.sqrt(a * a + b * b);                                                            // several times faster than Math.hypot, and asked for millions of times while loading
export const hash = (a, b = 0) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
// wall of the substation on the Pagbilao road, 3.7 m behind the shoulder; between the runs stand the guard house and two gates (js/landmarks/sights-ng.js)
export const NGCP = [[[1203.3, 316.8], [1214.4, 325.8], [1232.3, 340.4], [1246.1, 351.0], [1259.6, 361.4], [1273.3, 370.4], [1287.2, 379.5], [1297.7, 385.4], [1313.3, 394.2], [1328.9, 403.1], [1344.7, 412.0], [1360.3, 420.9], [1375.7, 429.6], [1387.0, 435.1], [1398.2, 440.7], [1413.0, 446.7], [1426.1, 452.0], [1443.9, 458.6], [1461.8, 465.3], [1479.3, 468.2]], [[1483.3, 469], [1485.1, 469.6]], [[1492.9, 472.4], [1494.6, 473], [1499.8, 478.7], [1520.8, 485.4], [1542.0, 492.2], [1563.8, 499.2], [1582.4, 506.9], [1601.1, 514.6], [1617.1, 522.7], [1632.9, 530.4], [1648.8, 538.2], [1665.5, 546.8], [1682.1, 555.4], [1698.8, 564.1], [1712, 577.5], [1721.3, 582], [1722.8, 578.5], [1722.5, 573]], [[1727.9, 575], [1728.7, 581.2], [1746.3, 590.4]]];
export const W = { thin: new Map(), low: [] };      // low: roofs over a way, [x, z, x, z, half width, room under it], for the camera of js/drive.js

// ---- buckets: which items touch each 64 m square
const CELL = 64;
export const BAI = [-3717.9, -4099.6], MATE = [4593.7, 2335.3], PUTOL = [-2179.4, 3105.8];
const GONE = [18613, 18173, 37512, 28716, 28717, 10209, 18563, 18564, 18567, 18124, 18125, 18152, 18153, 18155, 18158, 17384, 17449, 17451, 17516, 17354, 17373, 17381, 17382, 17425, 17426];          // houses on the map that stand in the river at Malagonlong, on the Hermano Puli court and in the yard of the city hall: not there in photos; the first is the guard house of the city hall a second time; the last seven lie askew under the college with its second building and court and a tomb of js/landmarks/sights-k2.js
function buckets(n, box) {
  const nx = Math.ceil((W.x1 - W.x0) / CELL), nz = Math.ceil((W.z1 - W.z0) / CELL), count = new Uint32Array(nx * nz + 1);
  const each = (i, f) => {
    const [a, b, c, d] = box(i); if (a > c) return;
    const i0 = clamp(Math.floor((a - W.x0) / CELL), 0, nx - 1), i1 = clamp(Math.floor((c - W.x0) / CELL), 0, nx - 1);
    const j0 = clamp(Math.floor((b - W.z0) / CELL), 0, nz - 1), j1 = clamp(Math.floor((d - W.z0) / CELL), 0, nz - 1);
    for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) f(j * nx + k);
  };
  for (let i = 0; i < n; i++) each(i, c => count[c + 1]++);
  for (let i = 1; i < count.length; i++) count[i] += count[i - 1];
  const at = count.slice(), items = new Uint32Array(count[count.length - 1]);
  for (let i = 0; i < n; i++) each(i, c => items[at[c]++] = i);
  return { nx, nz, start: count, items, cell: (x, z) => { const i = Math.floor((x - W.x0) / CELL), j = Math.floor((z - W.z0) / CELL); return i < 0 || j < 0 || i >= nx || j >= nz ? -1 : j * nx + i; } };
}

const unrle = rows => { const [w, h] = rows[0], out = new Uint8Array(w * h); let p = 0; for (let j = 1; j <= h; j++) { const r = rows[j]; for (let i = 0; i < r.length; i += 2) { out.fill(r[i], p, p + r[i + 1]); p += r[i + 1]; } } return { w, h, a: out }; };
const gridAt = (g, x, z) => { const i = Math.floor((x - W.x0) / (W.x1 - W.x0) * g.w), j = Math.floor((z - W.z0) / (W.z1 - W.z0) * g.h); return i < 0 || j < 0 || i >= g.w || j >= g.h ? 0 : g.a[j * g.w + i]; };

export function build(D) { for (const _ of raise(D)); return W; }
export function* raise(D) {                                // in steps, so that the page can breathe between them
  // ground
  // the elevation data has the basilica itself in it, as a hill 6 m high: inside its block the ground follows the streets round it, which climb 1 in 27 towards the back
  // the grounds of the new city hall are graded nearly level, which the 25 m grid does not know: local metres u along the front, v out of it (HALL in js/landmarks/sights-lmbridges.js)
  const yard = (x, z, y) => { if (Math.hypot(x + 455, z - 1110) > 190) return y; const a = x + 489.4, b = z - 1091.25, u = -.866 * a - .5 * b, v = .5 * a - .866 * b, d = Math.hypot(Math.max(0, -158 - u, u - 84), Math.max(0, -60 - v, v - (u < -30 ? 36 : 52))); return y + (188.6 + .006 * u - .045 * Math.max(0, -60 - u) - y) * (1 - smooth(d / 24)); };
  // the grid also has the roof of the mall in it: P. Nadera Street and General Luna Street beside it lie about 1 and 2 m above the forecourt, not 2 and 3.5
  const block = (x, z, y) => {
    // All three local corrections are in the centre or at City Hall. Most of the elevation grid is countryside.
    if (x < -650 || x > 360 || z < -210 || z > 1300) return y;
    y = yard(x, z, y) - 2.2 * (1 - smooth(Math.hypot(x - 276, z - 116) / 80)); const a = x + 36.4, b = z + 28.3, X = a * .5878 - b * .809, Z = a * .809 + b * .5878; return Math.abs(X) < 62 && Z > -135 && Z < 45 ? Math.min(y, 199.15 - .037 * Math.min(Z, 0)) : y; };
  const [w, h, x0, z0, px, pz] = D.terrain[0], dem = new Float32Array(w * h), run = new Int32Array(w);                 // each number: how much the step from its left neighbour differs from the same step one row up (tools/build_data.py)
  for (let j = 0; j < h; j++) { let v = 0; const r = D.terrain[j + 1]; for (let i = 0; i < w; i++) { v += run[i] += r[i]; dem[j * w + i] = block(x0 + (i + .5) * px, z0 + (j + .5) * pz, v / 10); } }
  Object.assign(W, { dem, dw: w, dh: h, x0, z0, px, pz, x1: x0 + w * px, z1: z0 + h * pz });
  yield; W.ids = unrle(D['grid-barangay']); W.cover = unrle(D['grid-cover']); relandscape(W.cover, W.x0, W.z0, (W.x1 - W.x0) / W.cover.w, (W.z1 - W.z0) / W.cover.h);
  for (const [x, z] of [[152, 18], [146, 28], [164, 26], [138, 38], [156, 38], [174, 38], [150, 48], [166, 52]]) W.cover.a[Math.floor((z - W.z0) / (W.z1 - W.z0) * W.cover.h) * W.cover.w + Math.floor((x - W.x0) / (W.x1 - W.x0) * W.cover.w)] = 4;   // Rizal Park is bare earth and worn concrete; the satellite grid calls it woodland
  for (let a = -32; a < 11; a += 4) for (let b = 25; b < 54; b += 4) { const x = -36.4 + a * .5878 + b * .809, z = -28.3 - a * .809 + b * .5878; W.cover.a[Math.floor((z - W.z0) / (W.z1 - W.z0) * W.cover.h) * W.cover.w + Math.floor((x - W.x0) / (W.x1 - W.x0) * W.cover.w)] = 2; }   // and so is the lawn of the basilica's patio; the two ways across it (`walk` below) are garden paths
  W.barangays = D.barangays; W.footprints = D.footprints;

  // roads: one row per street, split into straight pieces. Quezon Avenue is mapped with four lanes and has two
  // the others as they were seen: the lanes that are narrower than the map says, and the streets that are wider, as far as the houses beside them leave room
  const HALF = { 60: 7.2, 996: 1.9, 158: 1.75, 910: 7.2, 64: 4.6, 2047: 5.4, 2118: 4.6, 122: 1.25, 279: 2.25, 306: 2.4, 809: 2.4, 810: 2.25, 834: 2.4, 1089: 1.5, 1112: 1.5, 1117: 2.2, 1440: 1.5, 1441: 2.25, 1442: 2, 1443: 2, 1444: 2, 1445: 2, 1450: 2.25, 1705: 2, 2441: 1.75, 2520: 1.6, 2552: 2, 2651: 2.1, 2690: 1.25,
    290: 5.4, 1479: 6.2, 2591: 6.2, 2232: 6.6, 1484: 1.3, 1494: 6.6, 124: 5.2, 1391: 3, 55: 3.35, 110: 3.7, 118: 2.7, 125: 2.7, 134: 2.7, 258: 2.7, 259: 2.7, 262: 2.7, 297: 2.65, 907: 2.7, 1607: 3.2, 2138: 9, 2139: 9, 2558: 9, 1501: 3.7, 1343: 7.6, 2380: 7.6, 2381: 7.6};   // 2138, 2139, 2558: the ring at the end of the Sariaya road is one open field of concrete
  const names = D.roads[0]; let n = 0; yield;
  W.ways = D.roads.slice(1).map((r, id) => {
    let x = 0, z = 0, y = 0, s = 0, p = []; const cuts = stretches(id).map(q => q.to);
    for (let i = 6; i < r.length; i += 3) {
      x += r[i]; z += r[i + 1]; y += r[i + 2]; const b = [x / 10, z / 10, block(x / 10, z / 10, y / 10)], a = p.slice(-3), L = i > 6 ? Math.hypot(b[0] - a[0], b[1] - a[1]) : 0;
      for (const c of cuts) if (c > s + 1 && c < s + L - 1) { const t = (c - s) / L; p.push(...a.map((v, k) => v + (b[k] - v) * t)); }                                       // a corner where the pavement changes
      p.push(...b); s += L;
    }
    p = new Float32Array(p);
    const walk = id === 2563 || id === 2564, way = { id, c: walk ? 8 : r[0], name: names[r[1]], hw: walk ? .75 : HALF[id] ?? r[2] / 20, one: r[3], bridge: r[4], paved: r[5], p, first: n, len: 0 }; n += p.length / 3 - 1; return way;
  });
  const CITY = W.ways.length > 2700; if (CITY) {                                                                 // tools/feel.mjs builds a small test ground without these roads
  for (let i = 2; i < 24; i += 3) W.ways[1352].p[i] = Math.max(W.ways[1352].p[i], 100.9);                 // the lane to the south end of the old Malagonlong bridge: the elevation grid has the bank 3 m too low there
  { const p = W.ways[288].p; for (let i = 0; i < p.length; i += 3) if (p[i] > -223 && p[i] < -170 && p[i + 1] > 268) p[i + 2] = Math.min(p[i + 2], ground(p[i], p[i + 1]) + .1); }                    // the end of Juan Luna Street runs down to the college yard, not over a bank
  { const o = W.ways[2650], walk = [45.6, 213.6, 33.4, 205.6, 18.9, 191.85, -5.8, 167.15, -17.8, 156.15, -39.15, 137.25, -61.6, 111.2]; o.hw = 2.4; o.p = new Float32Array(walk.flatMap((v, i) => i % 2 ? [] : [v, walk[i + 1], ground(v, walk[i + 1])])); }      // the riverside walk of the esplanade lies 2.5 m beside the map's line, through the green tunnel (PROM in js/landmarks/sights-river.js)
  W.ways[2556].p.set([445.2, 354.1], 3); W.ways[2556].p.set([458.7, 336.2], 6);                                                                    // the drive of East Central School goes through its gate
  W.ways[285].p.set([-533, 709.8], 9); for (const [i, x, z] of [[0, -533, 709.8], [1, -517, 719.3], [2, -503, 727.7], [3, -489, 735.5]]) W.ways[1082].p.set([x, z], i * 3);          // Ilayang Nangka Road leaves the Sariaya road 4 m south-west of the map's line, past the barangay outpost (street view)
  // three old bridges that the map leaves out (Bai, Mate and, last so that no number changes, Putol): the road is cut there into road, bridge and road
  const cut = (id, [X, Z], half) => {
    const o = W.ways[id], p = Array.from(o.p); let i = 0, best = 1e9; for (let j = 0; j + 3 < p.length; j += 3) { const d = Math.hypot((p[j] + p[j + 3]) / 2 - X, (p[j + 1] + p[j + 4]) / 2 - Z); if (d < best) { best = d; i = j; } }
    const a = p.slice(i, i + 3), b = p.slice(i + 3, i + 6), L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = ((X - a[0]) * (b[0] - a[0]) + (Z - a[1]) * (b[1] - a[1])) / L / L, cut = s => a.map((v, j) => v + (b[j] - v) * (t + s * half / L)), A = cut(-1), B = cut(1);
    o.p = new Float32Array([...p.slice(0, i + 3), ...A]); for (const [q, bridge] of [[[...A, ...B], 1], [[...B, ...p.slice(i + 3)], 0]]) W.ways.push({ ...o, id: W.ways.length, bridge, p: new Float32Array(q) });
  }; cut(158, BAI, 6.5); cut(1391, MATE, 6);
  for (const [id, s] of [[59, 160], [160, -170], [40, 150]]) {                                                       // both approaches of the Princesa bridge and the north-east one of the Gibanga bridge: the highway is much wider there than the map says
    const o = W.ways[id], p = Array.from(o.p); let i = 0, L = 0, left = Math.abs(s); if (s < 0) for (let a = 0, b = p.length - 3; a < b; a += 3, b -= 3) for (let k = 0; k < 3; k++) [p[a + k], p[b + k]] = [p[b + k], p[a + k]];
    for (; i + 6 < p.length && (L = Math.hypot(p[i + 3] - p[i], p[i + 4] - p[i + 1])) < left; i += 3) left -= L; const t = left / Math.hypot(p[i + 3] - p[i], p[i + 4] - p[i + 1]), m = [0, 1, 2].map(k => p[i + k] + (p[i + 3 + k] - p[i + k]) * t), turn = q => { const r = []; for (let k = s < 0 ? q.length - 3 : 0; k >= 0 && k < q.length; k += s < 0 ? -3 : 3) r.push(q[k], q[k + 1], q[k + 2]); return new Float32Array(r); };
    W.ways.push({ ...o, id: W.ways.length, hw: 5.9, p: turn([...p.slice(0, i + 3), ...m]) }); o.p = turn([...m, ...p.slice(i + 3)]);
  }
  // the drives of the city hall, laid where the satellite picture shows them: way in, front drive, lane under the porch, round the back. [u, v] of `yard`
  { const w = W.ways, main = w[2630].p, i = 3 * [...Array(main.length / 3).keys()].reduce((a, b) => Math.hypot(main[3 * b] + 633.4, main[3 * b + 1] - 1166) < Math.hypot(main[3 * a] + 633.4, main[3 * a + 1] - 1166) ? b : a); main[i] = -626; main[i + 1] = 1169.3; const gate = [...main.slice(i, i + 3)], far = [...w[2644].p.slice(-3)];
    const at = q => q.length > 2 ? q : (([x, z]) => [x, z, ground(x, z)])([-489.4 - .866 * q[0] + .5 * q[1], 1091.25 - .5 * q[0] - .866 * q[1]]), lay = (id, hw, pts, c = 6) => { const o = w[id] || (w[id] = { ...w[2635], id }); o.hw = hw; o.c = c; o.p = new Float32Array(pts.flatMap(at)); }, J = [50, 11.5], E = [-60, 14.4], N = [-58.5, 1], R = [-58.5, -50], G = [73, -52], A = [78.3, -127], B = [77.4, -119], id = w.length;
    lay(2636, 4.4, [gate, A], 3); lay(2637, 4.4, [A, B], 3); lay(2635, 4.4, [B, [74.1, -95], [73, -65], G, [72.6, -30], [69, -11], [61, 3], J], 3); lay(id, 4, [J, [40, 14], [0, 14.4], E], 3); lay(2644, 3.2, [E, [-80, 17.4], [-150, 17.4], [-196, 17.4], [-205, 11], far], 3);
    lay(2643, 2.4, [J, [43, 6.4], [36, 5.6], [0, 5.6], [-46, 5.6], [-54, 4.4], N]); lay(id + 1, 3, [N, E]); lay(2638, 3, [G, [60, -52.5], [0, -52.5], [-48, -52.5], R, [-58.5, -25], N]); }
    cut(48, PUTOL, 4);
  }
  if (CITY) {                                                                    // the lanes round the Taaw monument (js/landmarks/sights-ta.js), after the satellite picture: the street runs north of it, a narrow lane south, one goes off to the south-west. [x, z] in its axes
    const at = ([x, z]) => { const X = -28.15 + .335 * x + .942 * z, Z = -344.05 - .942 * x + .335 * z; return [X, Z, ground(X, Z)]; }, here = (x, z) => [x, z, ground(x, z)], a = W.ways[125], b = W.ways[2687], E = [2.4, 20.5], F = [4.2, 14.2], G = [-3.7, -14], line = (...q) => new Float32Array(q.flat());
    a.p = line(at(E), here(2, -333.6), here(12, -327.6), [...a.p.slice(9)]); b.p = line([...b.p.slice(0, 6)], ...[[.6, -14.5], [2.7, -7], [4.2, -.5], [4.5, 6.5], F, E].map(at)); b.c = 5; b.hw = 1.75;
    W.ways.push({ ...a, id: W.ways.length, c: 6, hw: 1.2, p: line(here(2, -333.6), here(-6.5, -333.9), ...[[-3.4, 18], [-4.6, 15.2], [-4.2, 13], [-4.2, 6], [-3.65, 3.2], [-3.6, -1.5], [-3.4, -7], G].map(at), [...b.p.slice(3, 6)]) }); W.ways.push({ ...b, id: W.ways.length, hw: 1.1, name: '', p: line(at(G), here(-46.3, -342), here(-48.4, -337), here(-48.8, -332.6), here(-50.6, -329.4), here(-52.6, -325.6), here(-56.2, -317.8)) });
  }
  if (CITY) W.ways[2681].bridge = 0;                                 // A. Mabini Street is plain concrete here; the gully below it is covered
  if (CITY) for (const { p } of W.ways) for (let i = 0; i < p.length; i += 3) if (Math.hypot(p[i] + 99.4, p[i + 1] - 7.7) < 7) p[i + 1] -= 3.8;     // the soldier's island before the convent lies nearer to the convent wall than the map says (satellite, street view)
  n = 0; for (const o of W.ways) { o.first = n; n += o.p.length / 3 - 1; }
  yield;
  // old bridges over gullies that the 25 m elevation grid smooths away: metres from the deck down to the water
  if (CITY) for (const [x, z, h] of [[-1114, 1748, 8.2], [3986, 1965, 8], [-828, -1226, 4.3], [-2187, -2544, 9.4], [...BAI, 7.8], [...MATE, 6.4], [-449, 531.6, 6], [-378.4, 385.6, 5.8], [-692.2, 1075.7, 5.4], [-799.9, 1374.5, 3.4], [-1399.1, 1958.2, 5.4], [-1674.8, 2233.9, 8.6], [...PUTOL, 2.9], [-3016.9, 4407.7, 18], [-4609.2, 6337.2, 9.2], [-2052.4, -4396.1, 10.4], [1264.8, .5, 1.9]]) W.ways.find(o => o.bridge && Math.hypot((o.p[0] + o.p.at(-3)) / 2 - x, (o.p[1] + o.p.at(-2)) / 2 - z) < 3).dig = h;
  if (CITY) W.ways[58].stub = 1;                                             // the old deck of Ese ends beside the highway: ground carries on there
  // a main-road bridge is as wide as the road that meets it, or the outer lane would run off the end of the deck
  const wide = new Map(), end = (o, i) => Math.round(o.p[i] * 10) + ',' + Math.round(o.p[i + 1] * 10), ends = o => [end(o, 0), end(o, o.p.length - 3)];
  for (const o of W.ways) if (!o.bridge && o.c < PATH) for (const e of ends(o)) wide.set(e, Math.max(o.hw, wide.get(e) || 0));
  for (const o of W.ways) if (o.bridge && o.c < 4) o.hw = Math.max(o.hw, ...ends(o).map(e => wide.get(e) || 0));
  const S = W.seg = { n, ax: new Float32Array(n), az: new Float32Array(n), ay: new Float32Array(n), bx: new Float32Array(n), bz: new Float32Array(n), by: new Float32Array(n), len: new Float32Array(n), s: new Float32Array(n), way: new Uint32Array(n) };
  for (const o of W.ways) for (let i = 0, k = o.first; i + 3 < o.p.length; i += 3, k++) {
    const p = o.p; S.ax[k] = p[i]; S.az[k] = p[i + 1]; S.ay[k] = p[i + 2]; S.bx[k] = p[i + 3]; S.bz[k] = p[i + 4]; S.by[k] = p[i + 5];
    S.len[k] = Math.max(Math.hypot(p[i + 3] - p[i], p[i + 4] - p[i + 1]), .01); S.s[k] = o.len; o.len += S.len[k]; S.way[k] = o.id;
  }
  const segBox = (A, m) => i => [Math.min(A.ax[i], A.bx[i]) - m, Math.min(A.az[i], A.bz[i]) - m, Math.max(A.ax[i], A.bx[i]) + m, Math.max(A.az[i], A.bz[i]) + m];
  yield; W.segB = buckets(n, segBox(S, 24)); yield;

  // how many street pieces meet at each point: more than two is a junction
  const key = (x, z) => Math.round(x * 10) * 400000 + Math.round(z * 10); W.deg = new Map(); W.key = key;
  for (const o of W.ways) if (o.c < PATH) for (let i = 0; i < o.p.length; i += 3) { const k = key(o.p[i], o.p[i + 1]); W.deg.set(k, (W.deg.get(k) || 0) + (i && i + 3 < o.p.length ? 2 : 1)); }

  // rivers
  const R = []; W.rivers = D.rivers.map(r => ({ kind: r[0], name: r[1], hw: r[2] / 2, p: r.slice(3) })).filter((r, i) => !CITY || i !== 177 && i !== 178); if (CITY) { W.rivers[176].p.splice(0, 2); for (const i of [142, 150, 156, 166, 167]) W.rivers[i].hw = 1.6; W.rivers[5].hw = 4; W.rivers[16].hw = 4; }      // covered and built over between A. Mabini Street and Luis Palad Street
  for (const [name, x, z, q] of [['Bai Creek', ...BAI, [-120, -14, -80, -16, -45, -3, -14, 13, 0, 0, 12, -12, 34, -19, 60, -14, 100, -20, 150, -24]], ['Mate River', ...MATE, [-36, 118, -36, 60, -24, 24, 0, 0, 24, -34, 62, -70, 92, -104, 130, -128]], ['', ...PUTOL, [-36, -21, -11, -11, -3.4, -5.2, 0, 0, 12, 4, 30, 3, 62, 14, 100, 40, 135, 88]]]) W.rivers.push({ kind: 1, name, hw: name ? name === 'Mate River' ? 3 : 2.4 : .7, p: q.map((v, i) => v + (i % 2 ? z : x)) });      // their streams, laid along the valley lines of the elevation grid
  const under = W.rivers.find(r => r.name === 'Puente de Baguio'); if (under) under.p = under.p.slice(0, -6);                                                                     // under the highway and the lot at the city hall it runs covered
  // under the small old bridges of the town road the creek runs straight through the arch, in a trench 18 m long with upright sides (r.deep; walled in js/landmarks/sights-lmspans.js)
  // [river, way, where along the bridge, then points further off that lead it between the houses: metres along the road and to its right]
  if (CITY) for (const [i, id, o, ...far] of [[142, 307, 0, [-2.04, 9.26]], [150, 2590, 0, [-5.8, -22], [-5.5, -16], [-3, -12.6], [1.2, 14], [2.2, 21], [2.4, 29.5], [1, 34], [1, 41]], [156, 2592, 0], [166, 2642, 0], [167, 2647, 0, [-8.3, -19.7], [-6, -16], [-3.4, -12.8], [1.3, 11.5], [3, 26], [4, 42]]]) {
    const r = W.rivers[i], b = W.ways[id].p, x = (b[0] + b.at(-3)) / 2, z = (b[1] + b.at(-2)) / 2, L = Math.hypot(b.at(-3) - b[0], b.at(-2) - b[1]), u = (b.at(-3) - b[0]) / L, v = (b.at(-2) - b[1]) / L, P = []; for (let k = 0; k < r.p.length; k += 2) P.push([r.p[k], r.p[k + 1]]);
    const off = q => (q[1] - z) * u - (q[0] - x) * v, k = P.findIndex((q, k) => k && off(q) * off(P[k - 1]) <= 0 && Math.hypot(q[0] - x, q[1] - z) < 60), reach = e => Math.max(11, ...far.filter(f => f[1] * e > 0).map(f => Math.abs(f[1]) + 1)), free = q => Math.abs(off(q)) > reach(off(q));
    W.ways[id].snug = true; (W.flush ??= []).push([x, z, W.ways[id].hw + 1.8]); const Q = [...far, [o, -9], [o, 9]].sort((a, b) => a[1] - b[1]); if (off(P[k - 1]) > off(P[k])) Q.reverse(); const head = P.slice(0, k).filter(free);
    r.deep = head.length + Q.findIndex(q => Math.abs(q[1]) === 9); r.p = [...head, ...Q.map(([a, c]) => [x + u * a - v * c, z + v * a + u * c]), ...P.slice(k).filter(free)].flat();
  }
  if (CITY) { const r = W.rivers.find(r => r.name === 'Iyam River' && r.p.some((v, i) => v === -1096 && r.p[i + 1] === 1764)); if (r) r.p.splice(r.p.findIndex((v, i) => v === -1096 && r.p[i + 1] === 1764), 2, -1100.9, 1723.0, -1102.4, 1733.6, -1099.8, 1743.8, -1099.3, 1751.9, -1096, 1764); }      // the bend at the arch of Isabel II, after the satellite picture
  if (CITY) { const at = r => r.p.findIndex((v, i) => v === 3970 && r.p[i + 1] === 1977), r = W.rivers.find(r => at(r) > 0); if (r) r.p.splice(at(r), 0, 3990.9, 1959.1, 3985.8, 1965.5, 3981, 1971.9); }      // the map draws the stream 3 m beside the arch of Lakawan
  if (CITY) { const r = W.rivers[163], i = r.p.findIndex((v, k) => v === 1241 && r.p[k + 1] === 12); r.p.splice(i, 4, 1233, 11.6, 1245, 6, 1256.4, -.8, 1264.8, .5, 1272.5, 4.6, 1284, -1.5); }      // the stream of Mateuna runs close beside the lane before it goes under the small bridge (Street View)
  yield; levels(); yield; if (CITY) { const al = W.rivers.find(r => r.name === 'Alitao'), n0 = al.p.findIndex((v, i) => !(i % 2) && Math.hypot(v + 170.1, al.p[i + 1] + 7) < 3);      // the river at the Alitao Bridge: a level pool behind the small dam, 1.2 m down over it, 1 m down over the lip under the bridge
    const L = [[.2, -113.9, 2.85], [.2, -97, 2.74], [4, -66.1, 2.7], [4, -65.1, 1.08], [4.5, -44, .585], [2, -8, .02], [1.6, 2.85, -.095], [1.6, 3.3, -1.5], [.2, 28.9, -1.62]], k = n0 / 2; al.p.splice(2 * k - 4, 8, ...L.flatMap(([X, Z]) => [-128.6 + .7071 * (X + Z), 37.7 + .7071 * (Z - X)])); al.y.splice(k - 2, 4, ...L.map(q => 194.73 + q[2])); al.y[k - 3] = Math.min(al.y[k - 3], 199.2); al.wide = al.y.map((_, i) => i === k + 2 ? 12 : i === k + 3 ? 9.5 : al.hw); }
  for (const r of W.rivers) { ford(r); if (CITY) { sill(r); course(r); } for (let i = 0; i + 3 < r.p.length; i += 2) { const w = (r.w[i / 2] + r.w[i / 2 + 1]) / 2; R.push([r.p[i], r.p[i + 1], r.p[i + 2], r.p[i + 3], w, r.kind ? .45 : w > 9 ? .62 : 1.1, r.y[i / 2], r.y[i / 2 + 1], i / 2 === r.deep]); } }
  yield; W.rv = R; W.rvB = buckets(R.length, i => { const r = R[i], m = r[4] + 15; return [Math.min(r[0], r[2]) - m, Math.min(r[1], r[3]) - m, Math.max(r[0], r[2]) + m, Math.max(r[1], r[3]) + m]; });

  // buildings: every footprint as a ring of corners
  const add = (kind, h, floors, ring, rect) => W.bld.push({ kind, h, floors, ring, rect, x: 0, z: 0 });
  W.bld = []; yield;
  for (const r of D.buildings) {
    if (r.length === 8) {
      const x = r[3] / 10, z = r[4] / 10, a = r[5] / 20, b = r[6] / 20, t = r[7] * Math.PI / 180, c = Math.cos(t), s = Math.sin(t);
      add(r[0], r[1] / 10, r[2], [x - a * c + b * s, z - a * s - b * c, x + a * c + b * s, z + a * s - b * c, x + a * c - b * s, z + a * s + b * c, x - a * c - b * s, z - a * s + b * c], [x, z, a, b, t]);
    } else { const q = []; let x = 0, z = 0; for (let i = 3; i < r.length; i += 2) { x += r[i]; z += r[i + 1]; q.push(x / 10, z / 10); } add(r[0], r[1] / 10, r[2], q, null); }
  }
  // the street survey (data/houses.json): buildings that the map lacks come last, so no number changes; one that is gone keeps its number but has no walls
  yield; const survey = unpackHouses(D.houses); yield; W.mapped = W.bld.length; W.houses = survey && { ...survey.houses }; W.planted = (survey?.trees || []).filter(([x, z]) => !(river(x, z)?.d < .8));
  for (const q of survey?.add || []) { let ring = q.ring, rect = null; if (q.rect) { const [x, z, a, b, deg] = q.rect, t = deg * Math.PI / 180, c = Math.cos(t), s = Math.sin(t); rect = [x, z, a, b, t]; ring = [[-a, -b], [a, -b], [a, b], [-a, b]].flatMap(([u, v]) => [x + u * c - v * s, z + u * s + v * c]); } W.houses[W.bld.length] = q.parts; add(0, 2.8 * (q.parts[0].h?.length || 1), q.parts[0].h?.length || 1, ring, rect); }
  // the old Malagonlong bridge is closed to vehicles: its deck line, and one solid block from end to end
  const A = [2744.5, 1331.1], Z = [2765.1, 1436.6], ux = (Z[0] - A[0]) / 107.5, uz = (Z[1] - A[1]) / 107.5; W.old = [[...A, 0], [...Z, 0]];
  const bar = m => { const x = A[0] + ux * m, z = A[1] + uz * m; return [x + uz * 3.2, z - ux * 3.2, x + uz * 3.2 + ux * .5, z - ux * 3.2 + uz * .5, x - uz * 3.2 + ux * .5, z + ux * 3.2 + uz * .5, x - uz * 3.2, z + ux * 3.2]; };
  // what stands in the basilica's patio, as boxes in the church's own axes: terrace and steps, convento terrace, bandstand, two statues, patio wall, piers of the two gates and of the way out to the street (PATIO in js/landmarks/basilica.js), then the walls of the church block (BOUNDS there); the school beside it stands where its model does; 18111 is a hut that is gone: its place takes one of the walls, 22241 is now the open River Walk gazebo; at 21215 stand the low stalls beside the San Agustin ruin
  const box = ([a, b, c, d]) => [[a, c], [b, c], [b, d], [a, d]].flatMap(([x, z]) => [-36.4 + x * .5878 + z * .809, -28.3 - x * .809 + z * .5878]), line = ([a, b, c, d]) => { const l = Math.hypot(c - a, d - b) / .22, u = (d - b) / l, v = (c - a) / l; return [[a + u, b - v], [c + u, d - v], [c - u, d + v], [a - u, b + v]].flatMap(([x, z]) => [-36.4 + x * .5878 + z * .809, -28.3 - x * .809 + z * .5878]); }, patio = [[-8.2, 18.4, -1, 14.9], [-46.2, -8.2, -1, 2.9], [-14, -8.2, -1, 3.4], [-13.9, -3.9, 27.4, 36.8], [.9, 4.3, 46.1, 49.5], [-22.6, -21, 47.5, 49.1], [15.4, 16, 23.7, 57.7], [-33.8, -33.2, 25.7, 57.7], [4.6, 10, 29, 33.6], [-45.9, -44.9, 17.1, 21.05], [-45.9, -44.9, 24.75, 28.7], [25.3, 26.3, 16, 19.95], [25.3, 26.3, 23.65, 27.6], [23.4, 25.9, 15.5, 17.1], [-47.2, -45.9, 31.2, 33.6], [-47, -46, 35.4, 37.2], [-15.1, -13.9, 64.3, 65.5], [-4.5, -3.3, 64.3, 65.5]].map(box)
    .concat([[-45.2, 28.8, -46.9, 64.9], [-46.9, 64.9, -14.6, 64.9], [-14.6, 64.9, -10.8, 64.9], [-8, 64.9, -3.9, 64.9], [-3.9, 64.9, 13.8, 64.6], [-46.6, .9, -46.9, 16.8], [41.4, -134.9, 2.6, -141.6], [61.2, 14.6, 63.6, -2], [63.6, -2, 67, -23.2], [67, -23.2, 70, -42], [70, -42, 72.9, -60.8], [72.9, -60.8, 75.9, -79.7]].map(line));
  // the town square (js/landmarks/sights-lmtown*.js): monument, gazebos, flagpole, statue, pool as squares [x, z, half size]; walls as [x, z, x, z]; the public hall, the ruin and the school as rings
  const square = [[155.66, 36.5, 1.3], [167.6, 62.9, 2.2], [184.4, 37.1, 2.2], [128.5, 33.4, 2.2], [148.7, 8.4, 2.2], [149, 45.4, 1.1], [144.4, 81.4, 1], [146.2, 66.2, .5], [113.6, 58.6, 2.2]].map(([x, z, r]) => [x - r, z - r, x + r, z - r, x + r, z + r, x - r, z + r]).concat([[89.4, 61.1, 104.3, 43.1, 100.7, 40.1, 85.8, 58.1]])
    .concat([[147.9, 4.6, 138.7, 15.9], [136.1, 19.1, 124.4, 33.3], [188.3, 36.9, 147.9, 4.6], [167.2, 66.75, 188.3, 36.9], [124.4, 33.3, 143.5, 48.2], [148.2, 51.9, 167.2, 66.75], [124.2, 38.5, 127, 40.7], [158.3, 65.1, 155.5, 62.9], [115.3, 48.7, 106, 57.8], [156.2, 74.8, 149.7, 69.7], [152.2, 77.4, 156.2, 74.8], [46.1, -20.8, 20, -41.4], [38.3, -16, 33, -10], [33, -10, 20.5, -5.2], [20, -41.4, 1.4, -33.1], [146.6, -62.5, 143.8, -59.4], [142.4, -57.9, 129.6, -43.7], [160.4, -51.7, 158, -53.6], [156.5, -54.8, 146.6, -62.5], [158.5, -25, 172.9, -42.8], [268.7, -59.1, 262.5, -50.9], [258.1, -62.1, 259.6, -63.3], [199.4, -22.3, 197.6, -24.4]].map(([a, b, c, d]) => { const l = Math.hypot(c - a, d - b) * 5, u = (d - b) / l, v = (c - a) / l; return [a + u, b - v, c + u, d - v, c - u, d + v, a - u, b + v]; }),
      [[91.4, 73.7, 104.9, 58.7, 133, 80, 121, 96], [65.8, -20, 76.25, -11.53, 77.65, -13.23, 67.2, -21.7], [146.8, -61, 158.8, -50.5, 146.3, -32.3, 133.8, -46.9], [120.5, 45.5, 118.1, 43.7, 114.3, 47.6, 116.7, 49.5]]);
  const MALL = q => q.flatMap(([x, z]) => [296.6 + x * .5885 + z * .8085, 173.1 - x * .8085 + z * .5885]);         // walls of the mall behind its walks (js/landmarks/sights-primark.js), x along the front, z out of it
  W.solid = W.bld.map((b, i) => [22164, 22190, 22206, 22241, 22315].includes(i) ? [] : i === 16915 ? box([24.5, 33, -41.5, 14.8]) : i === 18111 ? [-93.42, -5.64, -93.18, -5.96, -80.18, 3.44, -80.42, 3.76] : i === 22034 ? MALL([[0, 0], [.3, 0], [.3, -4], [34.6, -4], [34.6, -48.5], [39.3, -48.5], [39.1, -52], [0, -52]]) : i === 22265 ? [42.66, 49.06, 39.50, 52.66, 39.08, 52.29, 33.02, 59.19, 38.25, 63.78, 47.47, 53.29] : i === 21205 ? [101.47, -12.60, 89.70, 1.42, 94.83, 5.73, 106.60, -8.29] : i === 21215 ? [75.2, -9.5, 80.4, -5.3, 83.5, -9.2, 78.4, -13.4] : b.ring).concat(square, Object.entries(D.footprints).filter(([k]) => k !== 'bandstand').map(([, r]) => r.flat()), [[...bar(3).slice(0, 2), ...bar(104).slice(2, 6), ...bar(3).slice(6)]], patio);
  // walls, gates, stalls and islands of js/landmarks/sights-chapels.js and js/landmarks/sights-river.js, as boxes [x0, x1, z0, z1] or outlines in the axes of each place
  const boxes = (ox, oz, yaw, list) => W.solid.push(...list.map(q => q.length > 4 ? q : [q[0], q[2], q[1], q[2], q[1], q[3], q[0], q[3]]).map(q => q.map((_, i) => { const x = q[i & ~1], z = q[i | 1]; return i & 1 ? oz - x * Math.cos(yaw) + z * Math.sin(yaw) : ox + x * Math.sin(yaw) + z * Math.cos(yaw); })));
  // Walk straight through the gazebo. Only its columns and the railing on the river side are solid.
  boxes(0, 0, Math.PI / 2, GAZEBO.columns.map(([x, z]) => [x - .16, x + .16, z - .16, z + .16]));
  for (const edge of [GAZEBO.rail, RIVER_WALK_BANK]) for (let i = 1; i < edge.length; i++) {
    const [x, z] = edge[i - 1], p = edge[i], dx = p[0] - x, dz = p[1] - z;
    if (edge === RIVER_WALK_BANK && (i === 4 || i === 5)) continue; // the gazebo projects out over the bank
    boxes(x, z, Math.atan2(dx, -dz), [[0, Math.hypot(dx, dz), -.09, .09]]);
  }
  boxes(39.6, 226, Math.PI / 2 + 2.36, [[-2.3, 2.3, -3.2, 0]]);  // white shelter opposite the vine tunnel
  boxes(-99.7, -184.7, Math.PI / 4, [[-8.7, 11.7, 8.2, 8.6], [-8.7, -8.3, -1.9, 8.4], [11.3, 11.7, -20, 8.4], [11.3, -20, 11.7, -20, 11, -36.4, 10.6, -36], [10.8, -36, 10.8, -36.4, -8, -33.6, -8, -33.2]]); boxes(508, 467.8, -Math.PI * .75, [[-17.4, -49, -16.4, -49, -18.5, 10.3, -19.5, 10.3], [-19.5, 15.7, -18.5, 15.7, -21, 106.2, -22, 106.2], [-20, -19, 10.3, 15.7], [-2.6, 2.6, 14.4, 19.6]]);
  boxes(445.2, 354.1, .6458, [[5, 38.3, 2.7, 3.72], [1.5, 37.5, -9.15, -9], ...Array.from({ length: 6 }, (_, i) => [7.4 + i * 6, 10.4 + i * 6, 6.28, 6.42]), [18.4, 21.6, 10, 13.2]]);      // East Central School: planter, green wall, notice boards and the ring of the play corner
  boxes(-592.066, 345.576, .3082, [[-2.45, -2, 3, 202], [2, 2.45, 3, 202], [-59, 196.2, -42.2, 199.2, -42.2, 199.6, -59, 196.6], [-41, 196.6, -13.2, 200.3, -13.2, 203.4, -41, 199.7], [-13, -2.15, 203.1, 204.1], [2.15, 9.2, 203.1, 204.1], [-.3, .3, 203.8, 204.2]]); boxes(-592.03, 345.43, .244, [[-26.9, -6.7, -2, -.1], [6.7, 28.1, -2, -.1], [-26.9, -25, 0, 23], [26.2, 28.1, 0, 23.6], [-27.4, -22.8, -8.6, -2.3], [-14.6, -8.4, -12.5, -5]]);
  boxes(-128.6, 37.7, Math.PI / 4, [Array.from({ length: 24 }, (_, i) => { const a = (i >> 1) * Math.PI / 6; return i & 1 ? -3.04 + 2.8 * Math.cos(a) : 44.62 + 2.8 * Math.sin(a); }), [-14.6, -9.8, 5.2, 9.4], [-21.6, -15.2, -5.6, -5], [-38.5, -28.7, -5.6, -5], [-25.1, -23.4, -5.6, -5], [-57.8, -38.5, -4.9, -4.4]]);
  for (const [x, z, a] of [[-11.01, 162.94, -.526], [-28.06, 141.77, -.951], [-52.4, 124.16, -.951]]) boxes(x, z, a, [[-2.35, 2.35, -.95, .95]]); boxes(32.27, 193.94, -.829, [[.34, -1.36, 10.44, 1.13, 9.76, 3.85, -.34, 1.36]]); boxes(118.6, 28.7, .6807, [[-1.7, -1.3, .3, .7], [21.95, 22.4, -.25, .2]]);
  boxes(296.6, 173.1, .6293, [...[.45, 6.5, 13.1, 20.1, 27.2, 33.4, 38.5].map(x => [x - .25, x + .25, -1.2, -.7]), ...[7.6, 13.9, 20.3, 26.8, 33.3, 39.8, 46.4].map(x => [37.85, 38.3, -x - .22, -x + .22]), [39.3, 44.1, -1.05, 1.05], [3.3, 4.5, 1.6, 2.8], [42.8, 53.5, 18.2, 18.45], [53.8, 54.6, 17.4, 18.2], [-10.7, -9.7, -50.1, -49.1], [14.5, 17.6, 2.6, 3.2], [1.1, 1.3, 3.1, 3.3], [14.1, 14.4, 2.3, 2.9], [26.3, 26.9, 2.3, 2.9], [9.8, 16.4, 24.7, 26.7], [68, 69.2, 16.9, 18.7], [71.3, 72.5, 16.9, 18.7]]);          // its columns, the feet of its signs, boards and planters, and across the street the frame of posters, the steel pole, the white minibus and the tables of the eatery
  boxes(188.56, -148.37, 2.1642, [[1.9, 4.15, .45, 1.55], [6.54, 6.66, 1.39, 1.5], [0, .16, 0, 1.15], [8.82, 8.98, 0, 1.15]]); boxes(181.99, -152.37, 2.1642, [[0, 6.51, .1, 1.45]]); boxes(195.78, -143.02, 2.1642, [[.6, 9.2, .95, 1.15], [2.7, 7.2, 1.15, 1.75], [.9, 1, 1.5, 1.6], [7.25, 7.35, 1.5, 1.6]]); boxes(127.17, -128.96, 2.1817, [[0, 1.95, .9, 2.1], [2.3, 3.4, .75, 1.15], [3.95, 5.35, .85, 1.4], [-.55, -.1, 1, 1.4], [-.89, -.55, .68, 1.02]]); boxes(382.377, 60.661, .6283, [[-3.1, 0, -11.6, 1.1], [0, 8, 1, 1.45], [-2.9, -2.3, 1.05, 1.65], [-2.2, -.9, 1.1, 1.75]]);          // stall, porch, fence and sacks, then the bakery's fruit stand and pole, then the garden of the vine house, of js/landmarks/sights-regidor.js
  boxes(96.79, 24.72, -.8907, [[-.05, 8.3, 0, .9], [2.45, 4.25, .93, 1.67], [-.79, -.45, .18, .52], [-1.42, -1.08, .78, 1.12]]);          // step, planter, pole and lamp of the bakery on J. P. Rizal Street, dizon() there
  boxes(-152.5, -256.8, Math.atan2(-.8, .6), [[-3.1, -8, -3.1, -2.2, -3.3, -2.2, -3.3, -8], [-3.11, -2.25, -.61, 1.9, -.79, 2, -3.29, -2.15], [-.68, 1.85, .57, 2.15, .53, 2.35, -.72, 2.05], [.57, 2.15, 1.77, 2.4, 1.73, 2.6, .53, 2.35], [1.76, 2.4, 5.86, 2.87, 5.84, 3.07, 1.74, 2.6], [5.85, 2.87, 9.65, 2.9, 9.65, 3.1, 5.85, 3.07], [9.65, 11.5, 2.92, 3.08], [13.24, 13.56, -7.9, 3.15], [9.1, 13.3, -7.9, -2.95], [10.8, 12.95, -2.4, -1.6], [12.8, 13.24, .35, .75], [9.5, 10.7, -2.8, -1.95], [-1.55, -1.15, 2.05, 2.45], [-2.9, -2.6, -3.45, -3.15]]);          // fence, far wall, back room, counter and pole of the cafe on White Street, tagpo() there
  boxes(644.52, 584.88, Math.atan2(-.79, .61), [[-2, 10.9, -14, 0], [-8.6, -.5, 4.25, 4.55], [-.5, 7.2, 4.25, 4.55], [7.2, 10.1, 4.1, 4.35], [6.5, 7.1, 4.1, 4.7], [10.1, 10.7, 4.1, 4.7], [-11.5, -8.6, 4.3, 4.5]]); boxes(622.39, 559.96, Math.atan2(-.79, .61), [[-10.2, 3.6, -16.5, -4.4], [-1.8, 2.45, -4.6, 0], [-4.7, -.7, -2, -.2, -2, .15, -4.7, -.35], [-11.6, -3.3, -4.7, -.7, -4.7, -.35, -11.6, -3], [2.6, 5, -.2, -.05], [5.5, 9.6, -.55, -.1], [5.5, 5.8, 1, 1.3], [9.3, 9.6, 1, 1.3]]); boxes(607, 546, Math.atan2(-.79, .61), [[.1, 3, .35, .55], [3.75, 5.05, -.55, -.4], [5.27, 23.5, -1.65, -1.35], [11.5, 14.5, -.5, 2.5]]);          // the two houses, fences, the waiting shed and the corner lot of js/landmarks/sights-tchi.js
  boxes(656.85, -8.84, Math.atan2(.897, -.442), [[-.3, .3, -.3, .3], [8.5, 9.1, -.3, .3]]);          // the posts of the iron arch at way 854
  boxes(18, -249.2, Math.atan2(-.84, .54), [[-1, 1, -.5, .5]]); boxes(35.9, 44, Math.atan2(-.731, .682), [[-.22, .22, -.22, .22]]);          // the planter and the foot of the road signs of js/landmarks/sights-p1.js
  boxes(304.42, -25.5, -2.4674, [[5.1, 9.7, 4.2, 4.9], [-1.2, 1.9, 3.2, 4.4], [-19.7, -13.2, -4.4, -2.6], [-12.2, -2.1, -4.4, -2.6], [-1.9, 4.5, -4.4, -2.6], [6.5, 7.9, -3.9, -3.1], [12.1, 25.5, 3.9, 4.2], [25.2, 25.5, 4.2, 14]]);
  // what stands around the Hermano Puli statue and the city hall (js/landmarks/sights-lmbridges.js): fence and sign; porch columns, planters, sign wall, terrace of the plaza, panels, letters, guard house, car shelter, walls round the grounds
  const bank = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = (b[1] - a[1]) / L * .2, v = (b[0] - a[0]) / L * .2; return [a[0] - u, a[1] + v, b[0] - u, b[1] + v, b[0] + u, b[1] - v, a[0] + u, a[1] - v]; }, oct = (x, z, r) => Array.from({ length: 8 }, (_, i) => [x + Math.sin(i * .7854 - .3927) * r, z + Math.cos(i * .7854 - .3927) * r]).flat();
  // round the Alitao Bridge (js/landmarks/sights-river.js): walls of the parking bay and the convent, the buttress, the low wall of the lane, the terrace, the hut and the river wall of the drive on the other bank
  const banks = P => P.slice(1).map((q, i) => bank(P[i], q)), E = Z => { const X = quay(Z) - .4; return [-128.6 + .7071 * (X + Z), 37.7 + .7071 * (Z - X)]; };
  boxes(0, 0, Math.PI / 2, [...banks([[-152, -49.5], [-143, -43.5], [-131.5, -35.5], [-121.5, -29], [-114.5, -25.5], [-110.7, -21], [-107.8, -14.5], [-93.3, -5.8]]), ...banks([[-80.3, 3.6], [-74.4, 8]]), [-75.1, 8.97, -72.51, 10.85, -65.94, 14.39, -65.19, 13.2, -65.12, 7.32, -70.87, 3.15], ...banks(LANE.slice(0, 8)), [-81.5, 36, -89.5, 27.9, -101.4, 39.5, -86.4, 54.7, -67.4, 36.1, -74.3, 29.1], [-100.4, 26.4, -96.6, 25.4, -95.8, 28.4, -99.6, 29.4], ...banks([[-180, 11.5], [-175, 15], E(-43), E(-33), E(-22), E(-12.5)])]);
  // the college, its second building and its covered court, the walls of the police station, West Central School IV, the second niche wall and Lovely Paradise (js/landmarks/sights-k2.js)
  boxes(-185.2, 340, -.8797, [[-34.5, -8.4, -17.5, -2.8], [-8.4, 10.2, -17.5, 0], [-4.6, .2, 2.9, 3.9], [9.95, 10.85, 2.8, 3.6], [-8.6, -6.8, .8, 2.6]]); boxes(-165.8, 341.4, -1.7453, [[-6.1, 8.9, -9.6, 0], [-8.9, -6.1, -9.6, -4.2]]); boxes(-203, 329, .7172, [.35, 5.2, 10.05, 14.9, 19.75, 24.6].flatMap((x, i) => (i % 5 ? [-.35, -20.05] : [-.35, -5.3, -10.2, -15.1, -20.05]).map(z => [x - .2, x + .2, z - .2, z + .2])).concat([[-2.6, 26.6, -34.4, -20.75], [26.5, 30, -21.8, -17.4]]));
  boxes(-254.2, -301.6, 2.2971, [[-32, 15, -.2, 0]]); boxes(-663.3, 590.7, 2.0344, [[-25.2, 25.2, -2.4, 2.4]]); boxes(-628.2, 591, -1.117, [...[[-1.55, 1.95], [1.55, 1.95], [-1.55, -1.95], [1.55, -1.95]].map(([x, z]) => [x - .24, x + .24, z - .24, z + .24]), [-.5, .5, -.9, .9]]); boxes(-614.6, 595.9, 2.0768, [[-4.1, 4.1, -1.7, 1.7]]); boxes(-705.6, 637.1, 2.3859, [[0, 9.3, -12.5, 0]]); boxes(-243.2, -456.9, -0.5411, [[.1, 6.2, 0, 1.7]]); boxes(146.3, 95.6, 0.6597, [[-.25, 5.4, -4.9, 0]]); boxes(-456.6, 588, -2.7576, [[-4.95, -3.45, -.5, .5], [3.45, 4.95, -.5, .5]]); boxes(-471.3, 591.7, -2.7227, [[0, 5.5, -15, 0], [7, 10.6, -3.6, -.2], [11.2, 17, -5, -1], [18.4, 24.6, -5.4, -1], [27.3, 30.7, -3.6, -1.9], [32, 35.4, -2.3, -2], [35.4, 40.8, -6.2, -2.5]]); boxes(-448.1, 550.5, -2.7227, [[27.4, 30.4, -13, -3]]); boxes(-142.25, -216.24, 0.4992, [[-.2, .2, -.2, .2], [8.12, 8.52, -.2, .2]]); boxes(-600, 589.7, 2.0768, [[-2.4, 2.4, -2.4, 2.4]]);
  boxes(0, 0, Math.PI / 2, [...banks([[-774.8, 592], [-776.3, 591.4], [-767.8, 557.2], [-748.4, 567.1], [-741.6, 569.6], [-737.2, 572], [-743.2, 600]]), bank([-752.6, 610.4], [-735.4, 623.4]), ...banks([[-490.2, 630.8], [-484.5, 618.1], [-474.6, 597.6]]), ...banks([[-466.2, 577.2], [-454.9, 583.2]])]);
  boxes(3985.8, 1965.5, 2.2143, [...banks([[-25, 8.2], [-13, 6.8], [-8, 5.5]]), [6, 15, 7.2, 7.6]]);          // edges of the walls at Lakawan
  boxes(-2766.9, 6911.8, -1.7977, [oct(0, 0, 7.2), [34.4, 39.2, 83, 85]]);
  boxes(-489.4, 1091.25, -1.0472, [...[-6.9, -2.55, 2.55, 6.9].map(x => [x - .66, x + .66, 7.8, 9.1]), [14.5, 41, 9, 10.4], [-51, -20, 9, 10.4], [58.4, 61.4, -42, -32], oct(.3, 32.4, 8.6), bank([32.6, 23], [23.2, 35]), [-17.5, -7.4, 25.2, 26], [74.3, 76.5, -110.8, -107.2], [-150, -82, -29.1, -28.7],
    ...[[[69.5, -6], [66, 12], [45.8, 32.4], [27.8, 53.5], [0, 51.5], [-20.6, 33.3], [-99, 39]], [[-235, -31], [-156.9, -32], [-100, -39.5], [-56.8, -43.8]], [[91.7, -128], [87.1, -68]]].flatMap(q => q.slice(1).map((p, i) => bank(q[i], p)))]);
  // js/landmarks/sights-k1.js: outlines [x0, x1, z0, z1] in the axes of a front from map point p (its left end) to q; pump islands, sign islands, stalls, walls of the mansion ruin, porch, gates, yards
  const lots = (p, q, ...B) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), u = (q[0] - p[0]) / l, v = (q[1] - p[1]) / l; W.solid.push(...B.map(([a, b, c, d]) => [[a, c], [b, c], [b, d], [a, d]].flatMap(([x, z]) => [p[0] + u * x - v * z, p[1] + v * x + u * z]))); };
  lots([337.9, 290.2], [332.1, 285.6], ...[-3, -9.3, -15.5, -21.8].map(z => [1.1, 6.3, z - .55, z + .55]), [-1, 6.7, 2, 6.5]); lots([366.8, 311.5], [359.5, 305.7], [1.4, 7.9, -4.95, -3.85], [1.4, 7.9, -14.15, -13.05], [-.7, -.3, 2, 3.5]); lots([344.8, 291.5], [334, 306.5], [0, 18.5, 0, 1.46]); lots([382.9, 332.8], [373.9, 325.3], [1, 9, 0, .8]); lots([388.6, 339.3], [382.2, 335.4], [0, 7.5, -4.2, 0]);
  lots([-490.3, 630.5], [-497.7, 646.3], [0, 17.4, -11.6, -2.6], [0, .15, -2.6, 0], [13.2, 17.4, -2.6, 0], ...[4.6, 7.4, 10.3].map(x => [x - .06, x + .06, -.1, .02])); lots([-644.9, 878.2], [-644.36, 877.36], [-5.25, -3.4, -.6, .6], [3.4, 5.25, -.6, .6], [-17, -5.25, -.1, .1], [5.25, 19, -.1, .1]); lots([-526, 705.7], [-527.45, 708.21], [0, 2.9, -2.9, 0]);      // the workshop at the cemetery lane, the brick gate and the barangay outpost on the Sariaya road (js/landmarks/sights-k2.js)
  lots([345.7, 173.65], [328.1, 195.4], [1.6, 26.4, -52.1, -2.2], [0, 28, -.95, -.2], [-.06, .2, -8.3, 0], [27.8, 28.06, -8.3, 0], [28.1, 31.3, -4, -.6], [.5, 4, 1.2, 2], [4.8, 8.6, 1.2, 2], [0, 28, -53.7, -52.1]); lots([387.5, 207.4], [345.7, 173.65], [38.5, 46.2, 0, 2.05], [20.7, 27.2, 0, 1.4], [32.2, 36.2, .6, 1.5], [27.7, 31.8, .6, 1.5], [14.3, 18.4, .6, 1.5], [9.8, 13.9, .6, 1.5], [5.4, 9.4, .6, 1.5], [.9, 5, .6, 1.5], [56.6, 58.2, 5.7, 6.5], [53.4, 55.8, 1.55, 1.65], [57.9, 59.3, .9, 1.5]);
  lots([328.1, 195.4], [369.9, 229.15], [7.5, 15.2, -1.5, 0], [26.5, 33, -1.5, 0], [17.5, 21.4, .6, 1.5], [21.9, 26, .6, 1.5], [35.3, 39.4, .6, 1.5], [39.8, 43.9, .6, 1.5], [44.3, 48.3, .6, 1.5], [48.7, 52.8, .6, 1.5], [1.2, 4.6, 1.4, 4], [44.4, 47.4, 3.4, 4.1], [49.4, 53.2, 2.2, 4.4]); lots([358.65, 174.85], [380.05, 191.75], ...[0, 1, 2, 3, 4, 5, 6].flatMap(i => [-1.65, -8.1, -14.6].map(z => [.78 + i * 4.21, 1.22 + i * 4.21, z - .22, z + .22])), ...[-5, -11.4].flatMap(z => [3.4, 8, 12.5, 17, 21.5, 25].map(x => [x - 1.5, x + 1.5, z - .5, z + .5])), [16.4, 17.9, .4, 1.05], [24.9, 27, .4, 1.05], [1.6, 4.6, -2.7, -2.05], [10, 13, -2.7, -2.05], [18.4, 21.4, -2.7, -2.05]); lots([316.95, 183.78], [320.19, 185.93], [-.1, 4.89, -3.1, 1]); for (const [p, q] of [[[346.4, 132.2], [344.9, 133.9]], [[346, 136.4], [344.1, 137.3]], [[343.9, 136.4], [342.6, 138]], [[333.6, 150.7], [332.6, 152.5]], [[335.6, 151.3], [333.9, 153.2]]]) lots(p, q, [0, Math.hypot(p[0] - q[0], p[1] - q[1]), -.05, .05]); for (const [x, z, r] of [[345.9, 132.6, .4], [313.7, 183.6, .15], [326.7, 193, .16]]) lots([x, z], [x + 1, z], [-r, r, -r, r]);      // the public market (js/landmarks/sights-mk.js)
  lots([366.04, 113.85], [358.33, 123.04], [0, 12, -18, .3], [12, 14.5, -4, .3], [-1.2, 15.2, 1.2, 4.6]); lots([639.2, 539.3], [661.7, 561.1], [9.4, 10, 4.2, 4.8], [14.7, 15.3, 4.2, 4.8], [-4.8, -4.4, 4.6, 5]); lots([665.4, 563.6], [680.1, 576], [.6, 9.4, 0, 1.6]); lots([639.2, 539.3], [680.1, 576], [52.6, 55, 12.5, 12.7], [29.5, 36, 9.6, 11.55], [33, 33.4, 8.2, 8.6]); lots([482.5, 134.6], [470, 138.1], [0, 13, -1.7, .1]); lots([662.9, 601.1], [654.3, 594.1], [.4, 1, 1.3, 1.9]); lots([672.6, 606.9], [664.6, 600.3], [0, 10.3, -.2, .5]);
  lots([948.8, 108.3], [956.2, 112.7], [2, 6.6, -3.55, -2.45], [2, 6.6, -10.55, -9.45]); lots([943.1, 111.6], [953.1, 118.3], [0, 12, -1.2, 1.2]); lots([987.8, 76.4], [994.8, 80.2], [0, 8, -5.3, 5.3], [0, 8, -10.8, -8.4]); lots([987.4, 65.4], [991.2, 58.4], [0, 8, -4.5, 4.5]); lots([981, 89.1], [988.2, 92.9], [0, 8, -1.1, 1.1]); lots([995, 59.7], [1002.2, 63.5], [0, 8, -1.1, 1.1]); lots([881.1, 80.3], [886.9, 84.9], [7.6, 12.9, -.12, .12], [-1.5, -1.1, -.6, 5.4]); W.solid.push(...banks([[446.9, 358.1], [479.1, 392]]), ...banks([[438.8, 347.6], [442.8, 352.5]]), ...banks([[446.2, 357], [446.4, 357.3]]), ...banks([[949.9, 82], [981.6, 94.9]]), ...banks([[842.8, 66.7], [875.8, 78.5], [934.6, 6.7], [905, -15.6], [842.8, 66.7]]), ...banks([[572, 775.6], [599, 801], [589, 824]]), Array.from({ length: 24 }, (_, i) => { const a = ((i >> 1) + .5) * Math.PI / 6; return i & 1 ? 529 + 20 * Math.sin(a) : 309 + 20 * Math.cos(a); }));
  // gates, fences, pumps, pylons and stalls of js/landmarks/sights-k3.js: chapel on the Lucban road, West Central III, filling station, bank, fiesta arches, then in map axes the stalls, the plant racks of West Central I and the forecourt of Mi Casa
  boxes(-581.1, -969.2, Math.atan2(-.765, .643), [[-19.9, 6.3, 7.25, 7.75], [9.2, 11.4, 7.4, 7.6], [11.4, 19.2, 7.2, 7.8], [19.2, 20.4, 7.5, 11.4], [14.3, 18.5, 2.8, 7], [-7.9, 7.2, -.5, 4], [-10.2, -4.7, 11.7, 12.2], [21.4, 42.5, 16.5, 16.7], oct(16.3, 10.6, 1.25)]);
  boxes(-9.6, -481.6, Math.atan2(.66, .75), [[-3, 3, .25, .75], [-2.95, .65, -17.6, -.1, -17.6, -.45, -2.95, .3], [3.2, 7.5, .8, 1.65]]); boxes(33.8, -170.3, Math.atan2(-12.4, 9.4), [[-.75, 0, -8.4, -4.1], [4.9, 9.7, 0, 1.6]]);
  boxes(216.7, -59.3, Math.atan2(.8, -.6), [[1.75, 2.85, -16.4, -8.4], [-2, -1.1, -18, -17.3], [2.1, 8.8, -3.1, -1.2], [22.8, 24.2, -4.9, -3.2], [22.4, 23.6, -9.7, -7.5], [24.4, 28, -13.4, -3.4], [28, 33.6, -13.4, -6.5], [30.5, 34.1, -6.5, -6.05], [28.6, 34.7, -6.1, -3.9]]);
  for (const [x, z] of [[219.9, 116.3], [213.4, 111.5], [205, 105.4]]) boxes(x, z, Math.atan2(.593, .805), [[-4.3, -3.4, -.45, .45], [3.4, 4.3, -.45, .45]]);
  boxes(0, 0, Math.PI / 2, [[-434.8, -874.5, -431.2, -868.1, -426.8, -870.5, -430.4, -876.9], [-431.2, -868.1, -425.2, -857.3, -418.6, -842.4, -413.9, -830.6, -411, -831.8, -415.7, -843.6, -422.3, -858.7, -428.3, -869.6], bank([-438.8, -881.6], [-434.8, -874.5]), bank([-130.7, -133.4], [-146.5, -118]), bank([-14.8, -97.1], [-41.7, -124]), bank([80.5, -64.8], [78.8, -62.5]), bank([76.4, -59.3], [73.8, -55.8]), bank([73.8, -55.8], [65.9, -45.3])]);
  boxes(-28.15, -344.05, .3417, [[-2.1, 2.1, -2.1, 2.1], [2.45, 2.75, 6.4, 15.4], [-2.95, -2.65, 6.4, 15.4], [-2.95, 2.75, 6.4, 6.7], [-2.95, -.9, 15.05, 15.45], [.7, 2.75, 15.05, 15.45], [-.68, .68, 9.9, 11.25], [5.25, 5.45, -6.15, -5.95], [-5.4, -5.2, -5.6, -5.4], [5.95, 6.15, 14, 14.2], [-2.1, -1.4, -5.45, -3.05]]);      // the Taaw monument, its plaza, three poles and the shrub in tyres
  boxes(0, 0, Math.PI / 2, banks([[49.28, 52.75], [44.85, 48.85], [43.38, 48.86], [41.65, 49.12], [40.79, 49.71], [32.84, 58.76]]));      // fence of the corner house of js/landmarks/sights-po.js
  boxes(6518.4, -1749.9, Math.atan2(-.669, .743), [[-.4, 8.1, .8, 3.3]]); boxes(6544.15, -1748.8, Math.atan2(.777, .629), [[0, 7, 0, 2.5], [-1, -.8, 3.8, 4]]);      // porches of the lugawan and the chapel at Palale Kanluran (js/landmarks/sights-regidor.js)
  // js/landmarks/sights-ng.js: wall of the substation (its two gates stand back from the road), then the chapel at Calumpang with its yard, then San Roque at Ilasan
  if (CITY) { for (const P of NGCP) boxes(0, 0, Math.PI / 2, banks(P));
  boxes(-4543.2, 6251.6, .98, [[-6, 6, -24.5, 2.6], [-26, 8.1, 28.1, 28.7], [12.3, 13.1, 28, 28.8], [13.4, 16.8, 23.6, 27.3], [13.3, 13.7, -5, 23.4], [-21, 6.4, 16.1, 16.9], [-21, 6.4, 22.1, 22.9]]); boxes(4520, -4124.4, .84, [[-11.5, 11.5, -2.4, 0], [-11.5, -2.4, 11.5, -2.4, 6.9, -26.8, -6.9, -26.8], ...[-8.6, -5.4, -2.2, 2.2, 5.4, 8.6].map(x => [x - .2, x + .2, .6 + 3.3 * (1 - (x / 9.4) ** 2) - .2, .6 + 3.3 * (1 - (x / 9.4) ** 2) + .2])]); }
  yield; for (const b of W.bld) { let x = 0, z = 0; for (let i = 0; i < b.ring.length; i += 2) { x += b.ring[i]; z += b.ring[i + 1]; } b.x = 2 * x / b.ring.length; b.z = 2 * z / b.ring.length; }
  for (const i of [...GONE, ...(survey?.gone || [])]) if (W.bld[i]) { W.bld[i].gone = true; W.bld[i].lot = W.bld[i].ring; W.bld[i].ring = W.solid[i] = []; W.bld[i].rect = null; }
  if (CITY) for (const i of CLEARED) Object.assign(W.bld[i], { gone: true, ring: W.solid[i] = [], rect: null }); W.solid.push(...SOLID);   // the resorts bring their own buildings
  yield; W.box = new Float64Array(W.solid.length * 4); W.solid.forEach((_, i) => limitsOf(i)); W.bldB = buckets(W.solid.length, i => { const [a, b, c, d] = W.box.subarray(i * 4, i * 4 + 4); return [a - 3, b - 3, c + 3, d + 3]; });
  for (const e of W.old) e[2] = height(e[0], e[1]);
  return W;
}

// ---- half width at every point of a river: the map draws a thin line, but the bed under the four arches of Malagonlong is 55 m wide and shallow
function ford(r) {
  const X = 2757.4, Z = 1402.3, p = [], y = [], q = r.p, far = (x, z) => Math.hypot(x - X, z - Z);
  for (let i = 0; i < r.y.length; i++) { const [a, b, c, d] = [q[2 * i], q[2 * i + 1], q[2 * i + 2], q[2 * i + 3]], L = Math.hypot(c - a, d - b) || 1, t = clamp(((X - a) * (c - a) + (Z - b) * (d - b)) / L / L, 0, 1), n = r.hw > 6 && far(a + (c - a) * t, b + (d - b) * t) < 20 ? Math.ceil(L / 7) : 1; for (let k = 0; k < n; k++) { p.push(k ? a + (c - a) * k / n : a, k ? b + (d - b) * k / n : b); y.push(k ? r.y[i] + (r.y[i + 1] - r.y[i]) * k / n : r.y[i]); } }
  r.p = p; r.y = y; r.w = y.map((_, i) => r.hw > 6 ? r.hw + 20 * smooth((66 - far(p[2 * i], p[2 * i + 1])) / 40) : r.hw);
}
// the low dam that joins the piers of Malagonlong: level across the river in line with the bridge, the pool below it 0.9 m lower
function sill(r) {
  const [X, Z, a] = DUM, s = Math.sin(a), c = Math.cos(a), list = []; for (let i = 0; i < r.y.length; i++) { const dx = r.p[2 * i] - X, dz = r.p[2 * i + 1] - Z, u = dx * s - dz * c, v = dx * c + dz * s; if (Math.abs(u) < 15 && v > -13 && v < 2) list.push(i); } if (!list.length) return;
  const i = list[0], n = list.length, at = [[1.5, 90.15], [-4.2, 90.1], [-4.8, 89.2], [-13, 89.15]]; r.p.splice(2 * i, 2 * n, ...at.flatMap(([v]) => [X - 5 * s + v * c, Z + 5 * c + v * s])); r.y.splice(i, n, ...at.map(q => q[1])); r.w.splice(i, n, ...at.map(() => 27)); for (let k = i + 4; k < r.y.length; k++) r.y[k] = Math.min(r.y[k], 89.15);
}
// two places at Isabel II where the map's line is too coarse, [x, z, water level]: the brook runs through the second arch, not 16 m further on; a straight weir lies 37 m above the bridge
function course(r) {
  const has = (x, z) => { for (let i = 0; i < r.y.length; i++) if (Math.abs(r.p[2 * i] - x) + Math.abs(r.p[2 * i + 1] - z) < .1) return i; return -1; }, put = (i, n, L, w) => { r.p.splice(2 * i, 2 * n, ...L.flatMap(q => [q[0], q[1]])); r.y.splice(i, n, ...L.map(q => q[2])); r.w.splice(i, n, ...L.map(() => w)); };
  const a = has(-1147, 1761), b = has(-1112, 1695); if (a > 0) { put(a, 3, [[-1149.6, 1749.2, 186.93], [-1137.9, 1749.8, 184.73], [-1134.6, 1751.2, 184.28], [-1129.9, 1755.4, 184.18], [-1125.5, 1762.0, 184.13], [-1121.0, 1769.8, 183.73], [-1113.1, 1779.0, 182.93]], 1.5); r.w[a - 1] = 2; for (let k = a + 7; k < r.y.length; k++) { r.w[k] = 2.2; r.y[k] = Math.min(r.y[k], 182.4); } } if (b > 0) { r.y[b - 1] = 186.9; r.y[b] = 183.75; put(b + 1, 0, [[-1109.0, 1700.0, 183.3], [-1108.6, 1700.6, 182.7]], 7); }
}
// ---- water level at every point of a river: below both banks, falling all the way down, and never under the river it runs into
function levels() {
  const gully = W.ways.filter(o => o.dig).map(o => { const x = (o.p[0] + o.p.at(-3)) / 2, z = (o.p[1] + o.p.at(-2)) / 2, far = r => { let d = 1e9; for (let i = 0; i < r.p.length; i += 2) d = Math.min(d, Math.hypot(r.p[i] - x, r.p[i + 1] - z)); return d; }; return { x, z, y: (o.p[2] + o.p.at(-1)) / 2 - o.dig, r: W.rivers.reduce((a, b) => far(b) < far(a) ? b : a) }; });
  const key = (x, z) => Math.round(x) * 1e5 + Math.round(z), at = new Map(), list = W.rivers.slice().sort((a, b) => ground(b.p[0], b.p[1]) - ground(a.p[0], a.p[1]));
  for (const r of list) {
    const p = r.p, n = p.length / 2, low = new Array(n).fill(1e9); r.y = [];
    for (let i = 0; i + 1 < n; i++) {
      const x = p[2 * i], z = p[2 * i + 1], dx = p[2 * i + 2] - x, dz = p[2 * i + 3] - z, L = Math.hypot(dx, dz) || 1, m = Math.max(1, Math.ceil(L / 8));
      for (let k = 0; k <= m; k++) for (const o of [-1, 0, 1]) { const w = o * (r.hw + 2) / L, g = ground(x + dx * k / m - dz * w, z + dz * k / m + dx * w), j = 2 * k < m ? i : i + 1; low[j] = Math.min(low[j], g); }
    }
    for (const q of gully) if (q.r === r) for (let i = 0; i < n; i++) { const d = Math.hypot(p[2 * i] - q.x, p[2 * i + 1] - q.z); if (d < 52) low[i] = Math.min(low[i], q.y + Math.max(0, d - 20) * .05 + (r.kind ? .5 : 1.1)); }
    for (let i = 0; i < n; i++) { const g = low[i] - (r.kind ? .5 : 1.1), k = key(p[2 * i], p[2 * i + 1]), up = i ? r.y[i - 1] + .004 * Math.hypot(p[2 * i] - p[2 * i - 2], p[2 * i + 1] - p[2 * i - 1]) : at.get(k) ?? 1e9; r.y[i] = Math.max(Math.min(g, up), g - 9); if (i === n - 1) at.set(k, Math.min(r.y[i], at.get(k) ?? 1e9)); }
  }
  const mid = new Map(); for (const r of list) for (let i = 1; i + 1 < r.y.length; i++) mid.set(key(r.p[2 * i], r.p[2 * i + 1]), r.y[i]);
  for (const r of list) { const n = r.y.length, end = mid.get(key(r.p[2 * n - 2], r.p[2 * n - 1])); if (end != null) for (let i = 0; i < n; i++) r.y[i] = Math.max(r.y[i], end); }
}
// River Walk at Alitao, in world metres. The landing, roof and collision model share the same plan.
export const RIVER_WALK_BANK = [[-62.2, 106.4], [-34.8, 128.3], [-23.8, 136.6], [-14.4, 142.8], [-5.4, 146.4], [3.6, 147.8],
  [18.6, 152.6], [30, 159], [38, 171], [44, 182.4], [48, 194], [49, 203.9]];
const gazeboX = -1.7, gazeboZ = 152.5;
const circle = (r, a) => [gazeboX + r * Math.cos(a), gazeboZ + r * Math.sin(a)];
export const GAZEBO = {
  x: gazeboX, z: gazeboZ, y: 191.54, r: 7.45,
  columns: Array.from({ length: 8 }, (_, i) => circle(2.27, (i + .5) * Math.PI / 4)),
  rail: Array.from({ length: 14 }, (_, i) => circle(7.24, -.86 * Math.PI + i * Math.PI / 12)),
};
// ---- ground height
// smooth (quadratic) surface through the 25 m elevation grid
export function ground(x, z) {
  const { dem, dw, dh } = W; const fx = clamp((x - W.x0) / W.px - .5, 0, dw - 1), fz = clamp((z - W.z0) / W.pz - .5, 0, dh - 1);
  const i = Math.round(fx), j = Math.round(fz), u = fx - i, v = fz - j;
  const u0 = .5 * (.5 - u) ** 2, u1 = .75 - u * u, u2 = .5 * (.5 + u) ** 2, v0 = .5 * (.5 - v) ** 2, v1 = .75 - v * v, v2 = .5 * (.5 + v) ** 2;
  const a = i ? i - 1 : 0, c = i < dw - 1 ? i + 1 : i, J0 = (j ? j - 1 : 0) * dw, J1 = j * dw, J2 = (j < dh - 1 ? j + 1 : j) * dw;
  return v0 * (u0 * dem[J0 + a] + u1 * dem[J0 + i] + u2 * dem[J0 + c]) + v1 * (u0 * dem[J1 + a] + u1 * dem[J1 + i] + u2 * dem[J1 + c]) + v2 * (u0 * dem[J2 + a] + u1 * dem[J2 + i] + u2 * dem[J2 + c]);
}
// ground with river beds cut in and road beds levelled
// cell: the drawn ground asks with the size of its cells, so that the trenches at the old bridges are open wide enough for them; the walls and turf of js/landmarks/sights-lmspans.js close the rest
export function height(x, z, cell = 0) { const y = forecourt(x, z, bed(x, z, cell));
  if (x > -12 && x < 9 && z > 142 && z < 163) {
    const d = Math.hypot(x - GAZEBO.x, z - GAZEBO.z) - GAZEBO.r;
    if (d < 2) return y + (GAZEBO.y - y) * smooth(1 - d / 2);
  }
  return x > 2700 && x < 2815 && z > 1333 && z < 1450 ? dumacaa(x, z, y) : x > -240 && x < -178 && z > 278 && z < 336 ? pad(x, z, y) : x > -206 && x < -61 && z > -50 && z < 66 ? alitao(x, z, y) : x > -1145 && x < -1060 && z > 1690 && z < 1775 ? isabank(x, z, gorge(x, z, y, ISAB)) : x > 3955 && x < 4020 && z > 1935 && z < 1995 ? lakawan(x, z, gorge(x, z, y, LAKA, 2.2 * smooth((.8 * (z - 1965.5) - .6 * (x - 3985.8) - 3.5) / 3))) : x > 123 && x < 189 && z > 4 && z < 67 ? terrace(x, z, y) : x > -52 && x < 26 && z > -26 && z < 48 ? yard(x, z, y) : x > -12 && x < 110 && z > 126 && z < 242 ? stones(x, z, y) : x > 315 && x < 389 && z > 160 && z < 230 ? marketFill(x, z, y) : y; }
// the hall of the public market and its forecourt lie on one even slope between the lane and the side street (js/landmarks/sights-mk.js); the coarse ground would dip half a metre under them
function marketFill(x, z, y) { const k = (x - 345.7) * -.629 + (z - 173.65) * .7774, t = (x - 345.7) * .7779 + (z - 173.65) * .6283, e = Math.min(k, 28 - k, t + 19, 54 - t); return e <= 0 ? y : y + Math.max(0, 182.57 - .032 * t - (.27 + .002 * t) * k / 28 - y) * smooth(e / 1.5); }
// the floor of the covered court beside the city college is level (TA, TB in js/landmarks/sights-k2.js); from the street above it a ramp of concrete leads down
function pad(x, z, y) { let d = -99; for (const [a, b, c, e] of [[-209.1, 285.6, -185.9, 309.4], [-185.9, 309.4, -203, 329], [-203, 329, -229.9, 307], [-229.9, 307, -209.1, 285.6]]) d = Math.max(d, ((x - a) * (e - b) - (z - b) * (c - a)) / Math.hypot(c - a, e - b)); return y + (192.2 - y) * smooth(1.1 - d / 6) * smooth((.758 * (z - 269.6) - .652 * (x + 222.1) - 2.7) / 3); }
// Under Malagonlong the river runs shallow over cobbles: bars [X to the town, Z upstream, half sizes, height above the water], upstream as in the photos of 2011 to 2022, downstream as in the drone picture of December 2025: an open pool with one bar on the town bank, and only the south arch full of stones
export const DUM = [2756.7, 1397.4, -.192], BARS = [[-11, 21, 9, 8, .6], [-6, 13.5, 6, 2.6, .2], [25, 21, 6.5, 15, .75], [13.5, 13.5, 3.6, 3.4, .22], [-26, 8, 5, 6, .4], [-27, -5, 2.8, 2.2, 1], [-22.6, -5.4, 2.2, 2, 1.05], [-19.4, -4.2, 1.6, 2, .95], [-23, -10, 5, 3, .1]];
function dumacaa(x, z, y) {
  const s = Math.sin(DUM[2]), c = Math.cos(DUM[2]), X = (x - DUM[0]) * s - (z - DUM[1]) * c, Z = (x - DUM[0]) * c + (z - DUM[1]) * s, dry = smooth((X - 37) / 5) * smooth((58.4 - X) / 3.2) * smooth((15 - Z) / 5) * smooth((Z + 14) / 5); if (dry > 0) return Math.min(y, y + (95 - y) * dry);          // the old side channel under the small fifth arch
  const shore = smooth((X - Math.max(9, 32 + .75 * Z)) / 6) * smooth((40 - X) / 8) * smooth((-8 - Z) / 6) * smooth((Z + 46) / 10); if (shore > 0) y += (89.05 + .95 * smooth((X - 10) / 10) + 1.7 * smooth((X - 25) / 9) + .1 * Math.sin(X * 1.3 + Z * .5) * Math.sin(Z * 1.1) - y) * shore;
  const k = smooth((31 - Math.abs(X + 1)) / 5) * smooth((44 - Math.abs(Z - 2)) / 8) * (1 - shore); if (k <= 0) return y;
  const r = river(x, z); if (!r) return y; let h = -.62 - .5 * smooth((-9 - Z) / 8) * smooth((15 - Math.abs(X - 2)) / 8); for (const [a, b, u, v, t] of BARS) h += Math.max(0, t - h) * smooth(1.6 - 1.6 * Math.hypot((X - a) / u, (Z - b) / v)); h += .09 * Math.sin(X * 1.7 + 2 * Math.sin(Z * .6)) * Math.sin(Z * 1.3 + X * .4);
  return Math.min(y, r.y + 1.2) === y ? y + (r.y + h - y) * k : y;
}
// the rivers under Isabel II and Lakawan are narrower than the map draws them: [middle, half width of the water, reach along the river, height of the banks]
const ISAB = [-1102, 1735, 4.6, 36, 2.3], LAKA = [3986, 1965, 4.8, 34, 1.5];
function gorge(x, z, y, [X, Z, w, far, top], wide = 0) {
  const r = river(x, z), k = smooth((far - Math.hypot(x - X, z - Z)) / 8); if (!r || r.d > 1.5 || k <= 0) return y; const d = r.d + 7 - w - wide + .7 * Math.sin(x * .7 + z * .4) * Math.sin(z * .5 - x * .3);
  return Math.max(y, y + (r.y - .5 + .16 * Math.sin(x * 1.9) * Math.sin(z * 1.6 + x) + .55 * smooth((d + 1.2) / 1.4) + top * smooth((d - .5) / 3) - y) * k);
}
// downstream of Isabel II the bank beside the heavy pier is a low shore, a metre above the water (film of 2023)
function isabank(x, z, y) { const X = -.8344 * (x + 1114.1) + .5511 * (z - 1748.5), Z = -.5511 * (x + 1114.1) - .8344 * (z - 1748.5), k = smooth((X + 29) / 4.5) * smooth((-14 - X) / 3) * smooth((-3.4 - Z) / .5) * smooth((Z + 27) / 8); return k > 0 ? Math.min(y, y + (182.05 + .15 * Math.sin(X * 1.7 + Z) - y) * k) : y; }
// at Lakawan the ground lies low in front of the walls that hold the road (js/landmarks/sights-lmspans.js), but level as far as a metre outside the road; [along the bridge, foot of the wall]
const LAKF = [[-26, .3], [-20, -3], [-12, -6.6], [-7, -8.5], [4, -8.5], [5, -7.5], [8, -6], [13, -3.6], [18, 0]];
function lakawan(x, z, y) {
  const X = .8 * (x - 3985.8) + .6 * (z - 1965.5), Z = .8 * (z - 1965.5) - .6 * (x - 3985.8), a = Math.abs(Z); if (Z < 0 && X < 4.5 || X < -26 || X > 18) return y;
  return y - Math.max(0, y - 112.58 - table(LAKF, X)) * smooth((a - (X > 6.5 ? 5.6 : X > -7 ? 3.5 : 3.8 - .1 * X)) / .5) * smooth(((X < 0 ? 17 : 12) - a) / 5);
}
// Keep the shallows beside the River Walk below the waterline between the exposed boulders.
function stones(x, z, y) { const r = river(x, z); return !r || r.d > 1 ? y : Math.max(y, y + (r.y - .34 + .38 * (.5 + .5 * Math.sin(x * .9 + 2 * Math.sin(z * .4)) * Math.sin(z * .7 + x * .3)) - y) * smooth((Math.hypot((x - 55) / 8.5, (z - 189) / 10) - .8) / .3)); }
// the basilica's garden is level too: behind its walls (js/landmarks/basilica.js) it stands up to a metre above C. M. Recto and A. dela Cruz Street
function yard(x, z, y) { const r = (x + 36.4) * .5878 - (z + 28.3) * .809, o = (x + 36.4) * .809 + (z + 28.3) * .5878, d = Math.min(r + 43.84 + .047 * o, 64.9 - o, 15.7 - r); return d <= 0 || o < 24 || y > 199 ? y : y + (199 - y) * smooth((o - 24) / 8) * (d > 2.2 ? 1 : smooth((d - 1.7) / .5)); }
// the Glorietta's yard lies about 0.7 m above Rizal Street, behind its balustrade and up the steps (patioRail in js/landmarks/sights-lmtown.js); at the corner of the casa it comes down to the street
function forecourt(x, z, y) { if (x < 18 || x > 50 || z < -42 || z > -5 || y > 198.25) return y; const a = x - 20, b = z + 41.4, d = Math.min(-.6195 * a + .785 * b, .4075 * a + .913 * b); return d <= 1.7 ? y : y + (198.25 - y) * smooth((d - 1.7) / .5) * (1 - smooth((.785 * a + .6195 * b - 31) / 3)); }
// Round the Alitao Bridge (js/landmarks/sights-river.js), as street views and satellite pictures of 2024 show it. BACKS: how far to the town side the backs of the houses stand on their river wall, along the river; LANE: the low wall between the lane beside the road and the deep ground under the terrace
export const BACKS = [[-61, 14.4], [-57.5, 17.6], [-48.5, 20.8], [-42, 23.8], [-33, 26], [-26, 27.5], [-19, 26.2], [-11.5, 24.6], [-4, 22]], LANE = [[-113.5, 34], [-109.5, 29.6], [-105, 25.4], [-98, 23.4], [-90, 22.9], [-82, 23.4], [-77.5, 25.6], [-72.5, 30.8], [-66, 37.5], [-62, 42]];
export const RUN = [[[-57.5, -.6], [-46, -1.4], [-28, -4.4], [-20, -5.2], [-10, -4], [-4, -3.2]], [[-57.5, 11.4], [-46, 12.8], [-37, 13.4], [-24, 10.4], [-16, 8.4], [-9, 5.8], [-4, 5]]];   // middle of the wide fast channel and of the small one on the town side, with a green island between them
export const quay = Z => Z < -44 ? -14.5 + (-44 - Z) * .62 : -14.5 - 2.4 * smooth((Z + 44) / 22);            // the wall of the drive on the other bank
export const table = (T, v) => { let i = 1; while (i < T.length - 1 && T[i][0] < v) i++; const [a, b] = T[i - 1], [c, d] = T[i]; return b + (d - b) * clamp((v - a) / (c - a), 0, 1); };
function alitao(x, z, y) {
  if (x > -114) { if (z < 21) return y; let d = 99, up = 1; for (let i = 1; i < LANE.length; i++) { const [a, b] = LANE[i - 1], [c, e] = LANE[i], dx = c - a, dz = e - b, t = clamp(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz), 0, 1), q = Math.hypot(x - a - t * dx, z - b - t * dz); if (q < d) { d = q; up = Math.sign((x - a) * dz - (z - b) * dx); } }
    const e = smooth((-61 - x) / 6); return up > 0 ? y + Math.max(0, 199.1 + .02 * Math.min(40, -64 - x) - .04 * Math.max(0, -104 - x) - y) * e * smooth((9 - d) / 4) : y - Math.max(0, y - 196.8) * e * smooth((d - .1) / 1.2); }
  const X = .7071 * (x + 128.6 - z + 37.7), Z = .7071 * (x + 128.6 + z - 37.7); if (Z < -57.8) return Z < -107.5 || X < -9.4 || X > 17.4 ? y : y + Math.min(0, 194.73 + (Z < -65.9 ? 1.6 : .35) - y) * smooth((X + 9.4) / .7) * smooth((17.4 - X) / .9) * smooth((Z + 107.5) / 12);      // the pool of the small dam and its apron
  if (Z > -4.4 || X < -19 || X > 30) return y;
  const back = table(BACKS, Z), foot = quay(Z), w = .02 + Math.max(0, -8 - Z) * .0157, k = smooth(Z + 59) * smooth((-4.4 - Z) / 2.4), a = X - table(RUN[0], Z) + .6 * Math.sin(Z * .37) + .4 * Math.sin(Z * 1.07 + X * .5), b = X - table(RUN[1], Z) + .5 * Math.sin(Z * .43 + 2) + .35 * Math.sin(Z * 1.21 - X * .5);
  const h = (a < 0 ? .3 + 1.2 * smooth((-a - 2.6) / 5) : b > 0 ? .3 + .6 * smooth((b - 1.2) / 3) + 2.2 * smooth((b - 3) / Math.max(4, back - X + b - 3)) : .42 + .14 * Math.sin(X * .7 + Z * .31)) - .98 * Math.max(smooth(1.15 - Math.abs(a) / 4.4), smooth(1.15 - Math.abs(b) / 2.7), a > 0 && b < 0 ? Math.max(smooth((-46.5 + 1.5 * Math.sin(X * .9) - Z) / 4), smooth((Z + 10.5) / 3)) : 0);
  return y + (194.73 + w + h - y) * k * smooth((X - foot + .9) / .9) * smooth((back + 1.6 - X) / 1.4);
}
// Rizal Park is a level terrace behind its walls (js/landmarks/sights-lmtown2.js); it starts 2 m behind them, or the coarse ground would lean out over the street, and paving covers the gap. The steps from P. Nadera Street are cut into it
const PARK = [[124.4, 33.3], [147.9, 4.6], [188.3, 36.9], [167.2, 66.75]], TOP = 193.7;
function terrace(x, z, y) {
  let d = 9; for (let i = 0; i < 4; i++) { const [a, b] = PARK[i], [c, e] = PARK[(i + 1) % 4]; d = Math.min(d, ((c - a) * (z - b) - (e - b) * (x - a)) / Math.hypot(c - a, e - b)); }
  const u = (x - 188.3) * -.781 + (z - 36.9) * -.625, u2 = (x - 124.4) * .788 + (z - 33.3) * .616; return d <= 0 || y > TOP ? y : y + (TOP - y) * (u > 24.4 && u < 27.6 && d < 5 || u2 > 24 && u2 < 30.4 && (z - 33.3) * .788 - (x - 124.4) * .616 > -5 ? clamp(d / 3.6 - .1, 0, 1) : smooth((d - 1.7) / .5));
}
function bed(x, z, cell) {
  let y = level(x, z, ground(x, z)), c = W.rvB.cell(x, z); if (c < 0) return y;
  const RB = W.rvB; let bed = 1e9, deep = -1, low = 0;
  for (let k = RB.start[c]; k < RB.start[c + 1]; k++) {
    const r = W.rv[RB.items[k]], dx = r[2] - r[0], dz = r[3] - r[1], t = clamp(((x - r[0]) * dx + (z - r[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1), u = len(x - r[0] - t * dx, z - r[1] - t * dz) / r[4];
    const q = r[6] + t * (r[7] - r[6]) + (u < 1 ? r[5] * (u * u * u * u - 1) : r[4] === 1.6 ? .1 + (u - 1) * 2.2 : (u - 1) * r[4] * .8) + (r[4] > 9 ? .8 * Math.sin(x * .21 + z * .13) * Math.sin(x * .08 - z * .29 + 1.3) : 0); if (q < bed) bed = q; if (r[8]) { const L = Math.hypot(dx, dz), s = ((x - r[0]) * dx + (z - r[1]) * dz) / L, more = cell * 1.3; if (s > -more && s < L + more) { deep = Math.abs((x - r[0]) * dz - (z - r[1]) * dx) / L; low = r[6]; } }           // a rounded bed under the water, then banks; gravel bars where the river is wide
  }
  if (deep > (cell ? 2.2 + cell * 1.45 : 2)) bed = 1e9; else if (deep > 1.6) bed = low + .1; const pit = deep >= 0 && bed < 1e9;
  if (bed < y + 1) { const h = 1 - Math.min(1, Math.abs(y - bed)); y = Math.min(y, bed) - h * h * .25; }
  const S = W.seg, B = W.segB; let sw = 0, sy = 0, best = 0, cap = 1e9;
  for (let k = B.start[c]; k < B.start[c + 1]; k++) {
    const i = B.items[k], o = W.ways[S.way[i]]; if (o.c === PATH) continue;
    const X = S.ax[i], Z = S.az[i], dx = S.bx[i] - X, dz = S.bz[i] - Z, far = o.hw + 12; if (x < X - far && x < X + dx - far || x > X + far && x > X + dx + far || z < Z - far && z < Z + dz - far || z > Z + far && z > Z + dz + far) continue; const L = S.len[i], t0 = ((x - S.ax[i]) * dx + (z - S.az[i]) * dz) / (L * L), t = t0 < 0 ? 0 : t0 > 1 ? 1 : t0;
    const d = len(x - X - t * dx, z - Z - t * dz); if (d > far) continue; const yr = S.ay[i] + t * (S.by[i] - S.ay[i]);
    if (o.bridge) {                                   // keep the ground below a bridge deck, except at its two ends
      if (o.dig && t0 > 0 && t0 < 1) cap = Math.min(cap, bed + Math.max(8, o.dig + 1) * (1 - smooth(Math.min(S.s[i] + t * L, o.len - S.s[i] - t * L) / 2.5)));               // an open gully, not only a dip below the deck
      if (o.stub && t0 < 0 && !S.s[i] && d < o.hw + 4) { const w = 1 - smooth((d - o.hw - 1.5) / 2.5); sw += w; sy += w * yr; if (w > best) best = w; }
      if (t0 < -.02 || t0 > 1.02 || d > o.hw + (o.snug ? .2 : 5)) continue; const s = S.s[i] + t * L, e = Math.min(s, o.len - s); cap = Math.min(cap, yr - clamp(o.len * .12, 1.7, 4.6) * smooth(e / Math.min(o.len * .3, 9)) + Math.max(0, d - o.hw - 2)); continue;
    }
    const w = 1 - smooth((d - o.hw - .9) / 10); if (w <= 0 || pit && (d > o.hw + .7 || t0 < 0 || t0 > 1)) continue; const w4 = w * w * w * w; sw += w4; sy += w4 * yr; if (w > best) best = w;
  }
  if (sw > 0) y += (sy / sw - y) * best;
  return y < cap ? y : cap;
}
// nearest river: metres outside its edge (negative in the water) and the height of its water; null when none is near
export function river(x, z) {
  const B = W.rvB, c = B.cell(x, z); let hit = null; if (c < 0) return hit;
  for (let k = B.start[c]; k < B.start[c + 1]; k++) {
    const r = W.rv[B.items[k]], dx = r[2] - r[0], dz = r[3] - r[1], t = clamp(((x - r[0]) * dx + (z - r[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = len(x - r[0] - t * dx, z - r[1] - t * dz) - r[4]; if (!hit || d < hit.d) hit = { d, y: r[6] + t * (r[7] - r[6]) };
  }
  return hit;
}
// what a wheel stands on: the ground, or a bridge deck when the wheel is not underneath it
export function surface(x, z, from = 1e9) {
  let y = height(x, z); const c = W.segB.cell(x, z); if (c < 0) return y; const S = W.seg, B = W.segB;
  for (let k = B.start[c]; k < B.start[c + 1]; k++) {
    const i = B.items[k], o = W.ways[S.way[i]]; if (!o.bridge) continue; const dx = S.bx[i] - S.ax[i], dz = S.bz[i] - S.az[i], L = S.len[i], t = ((x - S.ax[i]) * dx + (z - S.az[i]) * dz) / (L * L);
    if (t < -.5 / L || t > 1 + .5 / L || Math.hypot(x - S.ax[i] - t * dx, z - S.az[i] - t * dz) > o.hw + .4) continue; const d = S.ay[i] + clamp(t, 0, 1) * (S.by[i] - S.ay[i]);   // half a metre of overlap closes the gap where a deck bends
    if (d > y && from > d - .2) y = d;
  }
  return y;
}
// footpaths and yards that count as streets in the map data: no traffic, and no way leads there. A vehicle is set down there only to look at the landmark.
// 139 to the cemetery chapel, 2650 along the river, 2550 and 2551 behind the wall of the Iglesia ni Cristo
const PATHS = new Set([139, 2650, 2550, 2551]); export const street = o => !PATHS.has(o.id);
// nearest street within r metres: {way, seg, t, d, x, z, y, dx, dz}
export function nearestRoad(x, z, r = 60, max = PATH - 1, test) {
  const S = W.seg, B = W.segB, n = Math.ceil(r / CELL); let hit = null, best = r;
  for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
    const c = B.cell(x + i * CELL, z + j * CELL); if (c < 0) continue;
    for (let k = B.start[c]; k < B.start[c + 1]; k++) {
      const s = B.items[k], o = W.ways[S.way[s]]; if (o.c > max || test && !test(o)) continue; const dx = S.bx[s] - S.ax[s], dz = S.bz[s] - S.az[s], L = S.len[s], t = clamp(((x - S.ax[s]) * dx + (z - S.az[s]) * dz) / (L * L), 0, 1), px = S.ax[s] + t * dx, pz = S.az[s] + t * dz, d = Math.hypot(x - px, z - pz);
      if (d < best) { best = d; hit = { way: o, seg: s, t, d, x: px, z: pz, y: S.ay[s] + t * (S.by[s] - S.ay[s]), dx: dx / L, dz: dz / L }; }
    }
  }
  return hit;
}
export const barangayAt = (x, z) => gridAt(W.ids, x, z);         // 0 is outside the city, else index + 1
export const coverAt = (x, z) => gridAt(W.cover, x, z);          // 1 trees 2 grass 3 crops 4 built 5 bare 6 water
// distance from a point to the closest wall; negative inside a building; i is its number in W.solid (map buildings come first). dir points out of the wall.
// thin: also the garden walls, poles and stalls of js/street.js, which exist only near the player; 'hard' leaves out what the jeepney can knock over
// W.box: the outer limits of every outline, so that only the near ones are measured edge by edge; call limitsOf() after moving an outline
export function limitsOf(i) { const r = W.solid[i]; let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let k = 0; k < r.length; k += 2) { a = Math.min(a, r[k]); c = Math.max(c, r[k]); b = Math.min(b, r[k + 1]); d = Math.max(d, r[k + 1]); } W.box.set([a, b, c, d], i * 4); }
export function wall(x, z, thin = true) {
  const B = W.bldB, X = W.box, c = B.cell(x, z), out = { d: 1e9, nx: 0, nz: 0, i: -1 }; if (c < 0) return out;
  for (let k = B.start[c]; k < B.start[c + 1]; k++) {
    const id = B.items[k], e = id * 4, gx = Math.max(X[e] - x, x - X[e + 2], 0), gz = Math.max(X[e + 1] - z, z - X[e + 3], 0), off = gx * gx + gz * gz; if (out.d > 0 ? off >= out.d * out.d : off > 0) continue;
    const r = W.solid[id], n = r.length; let inside = false, d = 1e18, nx = 0, nz = 0;
    for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
      const ax = r[j], az = r[j + 1], bx = r[i], bz = r[i + 1], ex = bx - ax, ez = bz - az; if (az > z !== bz > z && x < ex * (z - az) / ez + ax) inside = !inside;
      const t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1), 0, 1), qx = x - ax - t * ex, qz = z - az - t * ez, q = qx * qx + qz * qz; if (q < d) { d = q; nx = qx; nz = qz; }
    }
    d = Math.hypot(nx, nz); nx /= d || 1; nz /= d || 1; if (inside) { d = -d; nx = -nx; nz = -nz; } if (d < out.d) { out.d = d; out.nx = nx; out.nz = nz; out.i = id; }
  }
  const low = thin && W.thin.get(c); if (low) for (const o of low) { if (o.soft && thin === 'hard') continue; const [ax, az, bx, bz, r] = o, ex = bx - ax, ez = bz - az, t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1), 0, 1), qx = x - ax - t * ex, qz = z - az - t * ez, q = Math.hypot(qx, qz) || 1e-6; if (q - r < out.d) { out.d = q - r; out.nx = qx / q; out.nz = qz / q; out.i = -1; } }
  return out;
}
