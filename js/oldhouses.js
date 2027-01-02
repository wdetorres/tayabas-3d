// The old houses of the poblacion that open pictures show, each written down as it stands and drawn with the walls and roofs of the other houses.
// One line per wall and floor (front f, right r, back b, left l, cut corner x; floors split by |), an item is: kind, from and to in % of the wall seen
// from outside, bottom and top in metres above that floor, then colours, a material, numbers behind a letter and marks.
import { W, height, hash, clamp, wall } from './world.js';
import { roadAt } from './roads.js';
import { hex, PLAIN, ROOF, GLASS, HOUSE, METAL, BLANK, PLASTER, CONCRETE, BLOCK, BOARDS, PLANKS, SHEET, WOVEN, OLDSTONE } from './kit.js';
import { side, gap, street, roadGap, panel, strip, slab, turned, roofOver, pot, cloth, mix } from './city.js';
import { art } from './houses.js';
import { tube } from './street-parts.js';

const MADE = { plaster: PLASTER, concrete: CONCRETE, block: BLOCK, boards: BOARDS, planks: PLANKS, sheet: SHEET, woven: WOVEN, stone: OLDSTONE, tiles: 8, glass: 9, brick: 10, split: 11, chip: 12 };   // the last five only on surveyed walls
const DARK = hex('#2a2521'), WOOD = hex('#5e4c3c'), CAPIZ = hex('#d3ccb8'), IRON = hex('#3a3633'), GREY = hex('#a9a59b'), RED = hex('#b9483a'), PINK = hex('#ee6a80');
const LEAF = ['#5d7f36', '#789645', '#4c6e3a', '#8fa04e'].map(hex), CROTON = ['#8a3a2c', '#b0862f', '#5a7034', '#6a2f33'].map(hex), GOODS = ['#8f8a7d', '#7c4238', '#94794a', '#44586a', '#4f6650', '#9a9484', '#6a4a58', '#a8a294'].map(hex), CLOTH = ['#e4e2da', '#d9d5c8', '#b9c7d6', '#d9b0a8', '#e6dfc6', '#7f93ad', '#c9c6bd', '#a8604f'].map(hex);
export const HOLE = { pane: .1, shell: .08, jal: .1, louv: .08, leaf: .1, open: .6, shop: 1.1, roll: .12, grid: .6, bal: .13, prop: .12, vent: .1, fan: .06, show: .1, fold: .12 }, RECESS = { open: 1, shop: 1, grid: 1 };

export function words(s) {
  const [kind, ...w] = s.trim().split(/\s+/), q = { kind, c: [], v: [] };
  for (const t of w) if (t[0] === '#') q.c.push(hex(t)); else if (t in MADE) q.m = MADE[t]; else if (/^-?[\d.]+$/.test(t)) q.v.push(+t); else if (/^[a-z]-?[\d.]+$/.test(t)) q[t[0]] = +t.slice(1); else q[t] = true;
  return q;
}
// the items of one wall; `at` is how far they stand out of it, a window makes a hole unless it lies in another one
export function items(text, F, Y, h, dip = 0) {
  const all = (text || '').split(';').filter(s => s.trim()).map(words), holes = [];
  for (const q of all) {
    const [a, b, y0 = 0, y1 = y0] = q.v; q.a = a / 100 * F.L; q.b = b / 100 * F.L; q.y0 = Y + y0; q.y1 = Y + y1; q.at = (q.o || 0) / 100; if (dip && q.kind !== 'dormer') q.y1 = Math.min(q.y1, Y + h - dip); if (!(q.kind in HOLE)) continue;
    const host = q.o === undefined && holes.find(p => p.a < q.a + .06 && p.b > q.b - .06 && p.y0 < q.y0 + .06 && p.y1 > q.y1 - .06);
    q.cut = !q.flat && q.o === undefined && !host && y1 <= h + .01 && q.a > -.01 && q.b < F.L + .01; q.deep = RECESS[q.kind] && q.d ? q.d / 100 : HOLE[q.kind];
    q.at = q.cut ? -q.deep : host ? (RECESS[host.kind] ? -.06 : host.at + .04) : q.at + .035; if (q.cut) holes.push(q);
  }
  return all;
}

// ---------- where a house stands
export const isOld = id => id in HOUSES && !W.houses?.[id];                                                            // tools/houses.py puts those that look different by now into data/houses.json
const NEXT = { l: 'x', x: 'f', f: 'r', r: 'b', b: 'l' };                                                                  // the wall to the right of each wall
export function oldPlans(b, id) {
  const [x, z, a, d, t] = b.rect, C = Math.cos(t), D = Math.sin(t);
  return [HOUSES[id]].flat().map((S, part) => {
    const seed = id * 8 + part, name = i => 'frbl'[i - S.at & 3], own = (g, i) => g?.['frbl'.indexOf(name(i))] || 0;
    const grown = (R, f) => { const [e0, e1, e2, e3] = [0, 1, 2, 3].map(f), p = (e1 - e3) / 2, q = (e0 - e2) / 2; return [R[0] + p * C - q * D, R[1] + p * D + q * C, R[2] + (e1 + e3) / 2, R[3] + (e0 + e2) / 2, t]; };
    const walls = ([x, z, a, d], cut) => {
      const P = (u, v) => [x + u * C - v * D, z + u * D + v * C], q = [P(-a, d), P(a, d), P(a, -d), P(-a, -d)], o = {}; for (let i = 0; i < 4; i++) o[name(i)] = Object.assign(side(...q[i], ...q[i + 1 & 3]), { i });
      if (cut) { const { f, l } = o; l.L -= cut; f.L -= cut; f.x += f.tx * cut; f.z += f.tz * cut; o.x = Object.assign(side(l.x + l.tx * l.L, l.z + l.tz * l.L, f.x, f.z), { i: 3 }); }
      for (const F of Object.values(o)) {
        const m = F.L / 2, mx = F.x + F.tx * m, mz = F.z + F.tz * m, g = [height(F.x, F.z), height(F.x + F.tx * F.L, F.z + F.tz * F.L)], w = street(mx, mz), dx = w ? w.x - mx : 0, dz = w ? w.z - mz : 0; F.nb = Math.max(1, Math.round(F.L / 2.8));
        F.free = gap(mx, mz, F.nx, F.nz, id, 1.5); F.g = height(mx + F.nx * .4, mz + F.nz * .4); F.lo = Math.min(F.g, ...g); F.hi = Math.min(Math.max(F.g, ...g), F.g + .8); if (w && F.free > .4 && dx * F.nx + dz * F.nz > .5 * Math.hypot(dx, dz)) { F.road = roadGap(F, w); F.front = true; }
      }
      return o;
    };
    const R = grown(b.rect, i => -own(S.in, i)), R1 = grown(R, i => own(S.out, i)), low = walls(R, S.cut), up = S.out ? walls(R1, S.cut) : low, F = low.f, [roof, r] = [words(S.roof), k => hash(seed, k)], h = S.h.reduce((p, q) => p + q, 0); F.front = true; F.road ??= 4;
    const U = { spec: S, id, seed: seed * 40503 >>> 4 & 16383, kind: HOUSE, zone: 0, floors: S.h.length, x: R[0], z: R[1], R, low, up, walls: Object.values(low), front: F, H: S.h[0], high: h, m: S.m.map(words).map(q => [MADE[q.kind], q.c[0]]), age: S.age ?? .5, parapet: S.par || 0, skirt: 0, porch: 0, form: roof.kind, roof: roof.c[0], trim: roof.c[1], roofAge: clamp((S.age ?? .5) * .9, .1, .9), slope: Math.tan((roof.v[0] || 0) * Math.PI / 180), ridge: roof.side || roof.front ? !!(S.at & 1) === !!roof.side : R1[3] > R1[2], deep: roof.t ? roof.t / 100 : .19 };
    U.share = (roof.f || 0) / 100; if (roof.c[0]) roof.c[0].bare = +(Math.max(...U.roof) - Math.min(...U.roof) < 16); U.gutter = roof.g ? U.trim : null;
    U.lo = Math.min(...U.walls.map(f => f.lo)); U.base = F.hi + .08 + (S.st || 0); U.top = U.base + h;
    // the eaves: a neighbour's wall stops them, and a hip has one height all round, so there the roof moves in instead
    const top4 = Object.values(walls(R1)).sort((p, q) => p.i - q.i), over = i => { const f = top4[i], e = S.over ? own(S.over, i) : roof.v[1] || 0; return f.free < 1.5 ? clamp(f.free * .5, .04, e) : e; }, e = [0, 1, 2, 3].map(over), most = Math.max(...e), round = U.form === 'hip' || U.form === 'both';
    top4.forEach((f, i) => { f.eave = round ? most : e[i]; if (round) up[name(i)].dip = (most - e[i]) * U.slope; });
    [U.m0, U.c0] = U.m[0]; [U.m1, U.c1] = U.m[2] || U.m[U.m.length - 1]; U.upper = R1; U.cover = { ...U, age: worn(U, U.m1, U.c1), R: round ? grown(R1, i => e[i] - most) : R1, walls: top4 };
    mend(U); return U;
  });
}

// ---------- parts that any house can use
export const P = (F, u, y, n) => [F.x + F.tx * u + F.nx * n, y, F.z + F.tz * u + F.nz * n], moved = (F, n) => ({ ...F, out: n, x: F.x + F.nx * n, z: F.z + F.nz * n });
export function bar(k, F, u0, y0, u1, y1, n, w, col) { const L = Math.hypot(u1 - u0, y1 - y0) || 1, p = (y1 - y0) / L * w / 2, q = (u1 - u0) / L * w / 2; k.quad(P(F, u0 + p, y0 - q, n), P(F, u1 + p, y1 - q, n), P(F, u1 - p, y1 + q, n), P(F, u0 - p, y0 + q, n), col); }
const frame = (k, F, { a, b, y0, y1 }, n, w, col) => { panel(k, F, a, b, y1 - w, y1, n, col); panel(k, F, a, b, y0, y0 + w, n, col); panel(k, F, a, a + w, y0 + w, y1 - w, n, col); panel(k, F, b - w, b, y0 + w, y1 - w, n, col); };
export const each = (a, b, step, f) => { const n = Math.max(1, Math.round((b - a) / step)); for (let i = 0; i < n; i++) f(a + (b - a) * i / n, a + (b - a) * (i + 1) / n, i); };
// the sides of a hole in a wall, from its front to e metres behind it
export function reveal(k, F, { a, b, y0, y1 }, e, col, floor = col) { k.look(1, .5); panel(k, turned(F, a, 0, 1), 0, e, y0, y1, 0, col); panel(k, turned(F, b, -e, -1), 0, e, y0, y1, 0, col); strip(k, F, a, b, y0, 0, y0 + 1e-4, -e, floor, PLAIN); strip(k, F, a, b, y1, -e, y1 + 1e-4, 0, col, PLAIN); }
// a wall with holes, cut into upright strips so that corners meet and no gap can show
export function pierce(u0, u1, y0, y1, holes, draw) {
  const cuts = [u0, u1, ...holes.flatMap(h => [h.a, h.b])].filter(u => u >= u0 && u <= u1).sort((p, q) => p - q);
  for (let i = 1; i < cuts.length; i++) { const a = cuts[i - 1], b = cuts[i], m = (a + b) / 2; if (b - a < .01) continue; let y = y0; for (const h of holes.filter(h => h.a < m && h.b > m).sort((p, q) => p.y0 - q.y0)) { const top = Math.min(h.y0, y1); if (top > y + .005) draw(a, b, y, top); y = Math.max(y, h.y1); } if (y < y1 - .005) draw(a, b, y, y1); }
}
// sliding window: leaves in a frame, with the small squares of shell pane, glazing bars, glass slats or wooden slats
export function sash(k, F, q, n, col) {
  const { a, b, y0, y1, kind } = q; k.look(1, .4); each(a + .05, b - .05, (b - a - .1) / (q.l || (kind === 'shell' ? Math.round((b - a) / .6) || 1 : 1)), (u, v) => {
    if (kind === 'shell') { each(u, v, .1, s => panel(k, F, s, s + .018, y0, y1, n, col)); each(y0, y1, .1, s => panel(k, F, u, v, s, s + .018, n, col)); }
    else if (kind === 'pane') each(y0, y1, (y1 - y0) / (q.r || 1), (s, e, i) => i && panel(k, F, u, v, s - .015, s + .015, n, col));
    else each(y0 + .04, y1 - .02, kind === 'jal' ? .1 : .085, (s, e) => strip(k, F, u + .02, v - .02, s, n + .03, e, n - .03, kind === 'jal' ? hex('#62635b') : mix(col, DARK, .12), PLAIN));
    panel(k, F, u - .025, u + .025, y0, y1, n + .015, col); panel(k, F, v - .025, v + .025, y0, y1, n + .015, col);
  });
}
export function panelled(k, F, { a, b, y0, y1, l = 1, r = 3 }, n, col) {                                                   // doors and shutters: r fields in each leaf, or upright planks
  const line = mix(col, DARK, .55), field = mix(col, DARK, .22); k.look(1, .5);
  each(a, b, (b - a) / l, (u, v, i) => { if (i) panel(k, F, u - .012, u + .012, y0, y1, n + .012, line); if (r > 1) each(y0 + .04, y1 - .04, (y1 - y0 - .08) / r, (s, e) => { panel(k, F, u + .07, v - .07, s + .05, e - .05, n + .008, line); panel(k, F, u + .09, v - .09, s + .07, e - .06, n + .014, field); }); else { each(u, v, .14, s => panel(k, F, s, s + .01, y0, y1, n + .008, line)); for (const s of [.18, .8]) panel(k, F, u + .02, v - .02, y0 + (y1 - y0) * s, y0 + (y1 - y0) * s + .08, n + .014, field); } });
}
export function balusters(k, F, { a, b, y0, y1, slat, braced }, n, col) {
  k.look(1, .5); const h = y1 - y0; panel(k, F, a, b, y1 - .05, y1, n + .02, col); panel(k, F, a, b, y0, y0 + .04, n + .02, col);
  if (slat && braced) {
    const mid = (a + b) / 2;
    for (const x of [a + .04, mid, b - .04]) panel(k, F, x - .04, x + .04, y0, y1, n + .016, col);
    for (const f of [.13, .48, .84]) panel(k, F, a, b, y0 + h * f, y0 + h * f + .065, n - .025, col);
    for (const x of [a, b]) bar(k, F, x, y0 + h * .48, mid, y1 - .06, n - .04, .075, col);
  }
  each(a, b, slat ? .13 : .12, (u, v) => { const m = (u + v) / 2; if (slat) return panel(k, F, m - .035, m + .035, y0 + .03, y1 - .04, n, col); panel(k, F, m - .036, m + .036, y0 + h * .16, y0 + h * .46, n, col); panel(k, F, m - .017, m + .017, y0 + .03, y1 - .04, n - .006, col); panel(k, F, m - .028, m + .028, y0 + h * .72, y0 + h * .84, n, col); });
}
// iron in front of an opening: upright bars, and cross bars, diamonds or rings; a box stands out from the wall
export function grille(k, F, q, n, col) {
  const { a, b, y0, y1 } = q, e = q.box ? (q.d || 20) / 100 : .025, N = n + e, w = .018, H = y1 - y0, L = b - a; k.look(1, .4); for (const y of [y0, y1 - .03]) panel(k, F, a, b, y, y + .03, N, col); for (const u of [a, b - .03]) panel(k, F, u, u + .03, y0, y1, N, col);
  if (q.dia) for (let s = .2 - H; s < L; s += .2) { const u0 = Math.max(s, 0), u1 = Math.min(s + H, L), v0 = u0 - s, v1 = u1 - s; bar(k, F, a + u0, y0 + v0, a + u1, y0 + v1, N, w, col); bar(k, F, b - u0, y0 + v0, b - u1, y0 + v1, N, w, col); }
  else each(a, b, .13, u => panel(k, F, u, u + w, y0, y1, N, col)); if (q.h) each(y0, y1, .28, y => panel(k, F, a, b, y, y + w, N + .003, col));
  if (q.ring) { const r = Math.min(.13, H * .3); each(a, b, .36, (u, v) => { const m = (u + v) / 2, y = y0 + H * .62; for (let i = 0; i < 9; i++) { const p = i * .698, s = p + .698; bar(k, F, m + Math.cos(p) * r, y + Math.sin(p) * r, m + Math.cos(s) * r, y + Math.sin(s) * r, N + .006, .024, col); } }); }
  if (q.box) { strip(k, F, a, b, y0, N, y0 + 1e-3, n, mix(col, DARK, .3), PLAIN); for (const G of [turned(F, a, n, -1), turned(F, b, N, 1)]) { for (const y of [y0, y0 + H / 2, y1 - .03]) panel(k, G, 0, e, y, y + .03, 0, col); each(0, e, .13, u => panel(k, G, u, u + w, y0, y1, 0, col)); } }
}
export function vents(k, F, { a, b, y0, y1, flat }, n, col) {                                                              // pierced blocks, or a row of small diamonds cut into a board
  const h = y1 - y0; k.look(1, .5); if (flat && h < .5) return each(a, b, h * 1.35, (u, v) => { const m = (u + v) / 2, y = (y0 + y1) / 2, r = h / 2; k.quad(P(F, m, y - r, n), P(F, m + r, y, n), P(F, m, y + r, n), P(F, m - r, y, n), mix(col, DARK, .6)); });
  each(a, b, .2, (u, v) => { panel(k, F, u, u + .05, y0, y1, n, col); each(y0, y1, .2, (s, e) => { bar(k, F, u, s, v, e, n, .03, col); bar(k, F, u, e, v, s, n, .03, col); }); }); each(y0, y1, .2, s => panel(k, F, a, b, s, s + .05, n, col));
}
export const scallops = (k, F, a, b, y, n, col) => each(a, b, .17, (u, v) => { const m = (v - u) * .24; k.quad(P(F, u + m, y - .09, n), P(F, v - m, y - .09, n), P(F, v, y + .01, n), P(F, u, y + .01, n), col); });
// a tin hood or a barrel awning over a window: from y1 on the wall to y0 at its edge
export function hood(k, F, { a, b, y0, y1, at = 0, d = 50, kind, stripe }, col) {
  const e = d / 100, m = kind === 'awn' ? stripe ? 8 : 4 : 1, q = i => { const t = i / m * 1.5708; return m > 1 && !stripe ? [y0 + .1 + (y1 - y0 - .1) * Math.cos(t), at + e * Math.sin(t)] : [y1 + (y0 + .1 - y1) * i / m, at + e * i / m]; };
  for (let i = 0; i < m; i++) { const [p, s] = q(i), [y, n] = q(i + 1), c = stripe && i & 1 ? hex('#ecece4') : col; k.look(+!!col.bare, .5); strip(k, F, a, b, y, n, p, s, c, m > 1 ? PLAIN : ROOF, i); if (m > 1) { k.look(1, .4); k.tri(P(F, a, y1, at), P(F, a, p, s), P(F, a, y, n), c); k.tri(P(F, b, y1, at), P(F, b, y, n), P(F, b, p, s), c); } }
  k.look(1, .5); strip(k, F, a, b, y1 - .03, at, y0 + .06, at + e - .01, mix(col, DARK, .4), PLAIN); if (m > 1) scallops(k, F, a, b, y0 + .1, at + e, col); else panel(k, F, a, b, y0 + .04, y0 + .11, at + e, mix(col, DARK, .35));
}
// a sheet strip roof along some walls, with its board, meeting at the corners it goes round
export function canopy(k, U, text, near) {
  const q = words(text), [y, d, drop] = q.v, high = U.floors > 1 && y > U.H + .1, set = high ? U.up : U.low, Y = U.base + y, col = q.c[0], edge = q.c[1] || mix(col, DARK, .4), deep = q.t ? q.t / 100 : .15; col.bare = +(Math.max(...col) - Math.min(...col) < 16);
  const runs = [...q.kind.matchAll(/([frblx])(?:(-?\d+)-(\d+))?/g)].map(([, s, a = 0, b = 100]) => ({ s, a: +a, b: +b, F: set[s] })).filter(r => r.F);
  for (const { s, a, b, F } of runs) {
    const e = Math.min(d, F.free < 1.5 ? Math.max(.08, F.free - .05) : 9, high || U.sv ? 9 : Math.max(.45, (F.road ?? 9) + .6)), turn = (o, on) => { const c = on && o && F.nx * o.F.nx + F.nz * o.F.nz; return on && o ? e * Math.sqrt((1 - c) / (1 + c)) : F.free < .3 ? 0 : .08; }, mate = (t, end) => runs.find(r => r.s === t && r[end] === (end === 'a' ? 0 : 100)), after = s === 'l' && !set.x ? 'f' : NEXT[s], before = s === 'f' && !set.x ? 'l' : 'lxfrb'['xfrbl'.indexOf(s)];
    const u0 = F.L * a / 100, u1 = F.L * b / 100, l = turn(mate(before, 'b'), a === 0), m = turn(mate(after, 'a'), b === 100), yl = Y - drop, H = Math.hypot(e, drop), A = P(F, u0 - l, yl, e), B = P(F, u1 + m, yl, e), C = P(F, u1, Y, 0), D = P(F, u0, Y, 0), under = p => [p[0], p[1] - .04, p[2]];
    if (!near) { k.look(col.bare, .35 + U.age * .5); k.quad(A, B, C, D, col, ROOF, U.seed * 4 + 1, [[u0 - l, 0], [u1 + m, 0], [u1, H], [u0, H]]); k.look(1, .7); k.quad(under(D), under(C), under(B), under(A), mix(edge, DARK, .35)); panel(k, F, u0 - l, u1 + m, yl - deep, yl + .02, e, edge); if (q.scal) scallops(k, F, u0 - l, u1 + m, yl - deep, e, edge); continue; }
    k.look(1, .6); if (q.g) slab(k, F, u0 - l, u1 + m, yl - .1, yl + .01, e + .005, e + .1, edge, METAL); each(u0, u1, .8, u => strip(k, F, u, u + .05, yl - .1, e - .02, Y - .1, 0, WOOD, PLAIN));
    if (q.strut) {
      const brace = u => {
        for (const x of [u, u + .05]) bar(k, turned(F, x, .02, -1), 0, Y - (q.n ? 1.55 : .75), e * .85, yl - (q.n ? 0 : .06), 0, .07, edge);
      };
      if (q.n) for (let j = 0; j <= q.n; j++) brace(u0 + .1 + (u1 - u0 - .2) * j / q.n);
      else each(u0 + .1, u1 - .1, 1.7, brace);
    }
  }
}
// a small gable over a bay or a window; it runs back into the main roof
export function dormer(k, U, F, { a, b, y0, y1, d, c }) {
  const m = (a + b) / 2, e = d / 100, back = -clamp((y1 - U.top) / (U.slope || .3), .6, 7), H = Math.hypot(m - a, y1 - y0), trim = c[2] || U.trim || WOOD, w = e - .3, o = Math.min(0, w); k.look(c[0].bare, U.roofAge);
  k.quad(P(F, a, y0, back), P(F, a, y0, e), P(F, m, y1, e), P(F, m, y1, back), c[0], ROOF, 1, [[back, 0], [e, 0], [e, H], [back, H]]); k.quad(P(F, b, y0, e), P(F, b, y0, back), P(F, m, y1, back), P(F, m, y1, e), c[0], ROOF, 5, [[e, 0], [back, 0], [back, H], [e, H]]);
  k.look(1, .5); for (const u of [a, b]) { const q = [P(F, u, y0 - .05, o), P(F, u, y0 - .05, e), P(F, m, y1 - .05, e), P(F, m, y1 - .05, o)]; k.quad(...(u === a ? q.reverse() : q), mix(trim, DARK, .25)); } k.tri(P(F, b, y0, back), P(F, a, y0, back), P(F, m, y1, back), U.c1);
  k.look(U.m1 | BLANK, worn(U, U.m1, U.c1), 3, 3, 9); k.tri(P(F, a, y0, w), P(F, b, y0, w), P(F, m, y1 - .02, w), c[1] || U.c1, HOUSE, U.seed * 4, [[a / 3, y0 - U.base], [b / 3, y0 - U.base], [m / 3, y1 - U.base]]); k.look(1, .4); strip(k, F, a, b, y0, w, y0 + 1e-3, o, mix(trim, DARK, .25), PLAIN);
  for (const [u, v] of [[a, m], [m, b]]) { const p = u === a ? y0 : y1, q = u === a ? y1 : y0, h = .2; k.quad(P(F, u, p - h, e + .01), P(F, v, q - h, e + .01), P(F, v, q + .02, e + .01), P(F, u, p + .02, e + .01), trim); }
}
// leaves around one point, s metres high: a round shrub whose leaves lie on its dome, or straps that stand up (spiky) or hang down (s below 0). Lit as if they looked up and out, or half of them would be black
export function bush(k, x, y, z, s, seed, q = {}) {
  const H = Math.abs(s), strap = q.spiky || s < 0, few = q.few ? 1.6 : 1, n = q.few ? strap ? 12 : H > 1 ? 40 : 20 : strap ? 26 : q.big || H > 1 ? 150 : 56; k.look(0, .4);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + seed * 9, v = hash(i, seed * 999 | 0), C = Math.cos(a), S = Math.sin(a), t = (i + .5) / n, up = strap ? t : 1.35 * t - .35, out = Math.sqrt(1 - up * up), c = q.pink && i % 3 === 0 ? PINK : q.c?.[0] ? mix(q.c[i % q.c.length], DARK, v * .15) : mix((q.croton ? CROTON : LEAF)[i % 4], [116, 140, 60], v * .6);
    if (strap) { const e = H * (.3 + .35 * v), d = s * (.55 + .45 * t), w = (.03 + .02 * H) * few, at = (r, h, o) => [x + C * r + S * o, y + h, z + S * r - C * o]; k.quad(at(.02, 0, 0), at(e * .5, d * .6, w), at(e, d, 0), at(e * .5, d * .6, -w), mix(c, DARK, .4)); }
    else {
      const R = H * (.2 + .3 * hash(i, 7) + .07 * Math.sin(a * 2 + t * 9 + seed)), l = (.05 + .045 * Math.min(H, 1.1)) * (1 + v * .6) * few, g = v * 6.3, at = (o, h, lift) => { const m = Math.cos(g) * o - Math.sin(g) * h, b = Math.sin(g) * o + Math.cos(g) * h, r = out * (R + lift) - up * b; return [x + C * r - S * m, Math.max(y, y + H * .45 + up * (R * 1.15 + lift) + out * b), z + S * r + C * m]; };
      k.quad(at(-l, 0, 0), at(0, -l * .45, l * .5), at(l, 0, l * .9), at(0, l * .45, l * .5), c);
    }
    for (let m = k.n - 4; m < k.n; m++) { k.N[m * 4] = C * 70 * out; k.N[m * 4 + 1] = 75 + 50 * Math.max(0, up); k.N[m * 4 + 2] = S * 70 * out; }
  }
}
function tree(k, [x, y, z], seed, few) {
  const n = few ? 18 : 26, bark = hex('#6b5f50'), a0 = hash(seed, 5) * 6.3, X = x + Math.cos(a0) * .25, Z = z + Math.sin(a0) * .25, fork = y + (few ? 3.75 : 2); k.look(1, .7); tube(k, [[x, y - .3, z], [x * .6 + X * .4, (y + fork) / 2, z * .6 + Z * .4], [X, fork, Z]], .12, bark, 6);
  for (let i = 0; i < n; i++) { const a = a0 + i * 2.4, r = 1.75 * Math.sqrt((i + .3) / n), p = [X + Math.cos(a) * r, fork + 1 + 1.5 * (1 - r * r / 3.6) + .5 * hash(i, seed + 1), Z + Math.sin(a) * r]; if (i % 3 === 1) { k.look(1, .7); tube(k, [[X, fork - .15, Z], [(X * 2 + p[0]) / 3, fork + .6, (Z * 2 + p[2]) / 3], [p[0], p[1] + .5, p[2]]], .045, bark, 5); } bush(k, ...p, few ? 1.9 : 1.4, hash(i, seed + 2), { few }); }
}

// paint peels, bare brown wood does not
const worn = (U, m, c) => (m === BOARDS || m === PLANKS) && c[0] > c[1] + 4 && c[0] - c[2] > 15 && c[0] < 195 ? Math.min(U.age, .3) : U.age;
// ---------- drawing one item: what stays in the far view, and what is only there near the camera
export function solid(k, U, F, q, wall) {
  const { a, b, y0, y1, at: n, kind, d } = q, c = q.c[0] || WOOD, age = U.age, hid = RECESS[kind];
  if (kind in HOLE) {
    if (q.cut) reveal(k, F, q, q.deep, hid ? mix(q.c[0] || hex('#6a6156'), DARK, .3) : mix(wall, DARK, .2)); k.look(1, .4);
    if (kind === 'fan') { const m = (a + b) / 2, r = (b - a) / 2, h = y1 - y0; for (let i = 0; i < 8; i++) { const p = i * .3927, s = p + .3927, e = f => (t, j) => P(F, m + Math.cos(t) * r * f, y0 + Math.sin(t) * h * f, j); k.tri(P(F, m, y0, .04), e(1)(p, .04), e(1)(s, .04), mix(c, DARK, .45)); k.quad(e(.88)(p, .06), e(1.05)(p, .06), e(1.05)(s, .06), e(.88)(s, .06), c); } return; }
    const back = kind === 'grid' ? q.c[1] || DARK : hid ? q.c[0] ? mix(q.c[0], DARK, .25) : DARK : kind === 'jal' && !q.c[1] ? hex('#3d4442') : kind === 'shell' ? CAPIZ : kind === 'louv' ? mix(c, DARK, .4) : kind === 'leaf' ? c : kind === 'vent' ? q.flat ? null : mix(c, DARK, .7) : kind === 'bal' ? q.cut ? DARK : null : q.c[1] || DARK;
    if (kind === 'roll') { k.look(1, .4); k.quad(P(F, a, y0, n), P(F, b, y0, n), P(F, b, y1, n), P(F, a, y1, n), c, ROOF, U.seed, [[0, 0], [0, b - a], [y1 - y0, b - a], [y1 - y0, 0]]); return; }   // the ribs of a roll-up door lie flat
    if (back) panel(k, F, a, b, y0, y1, n, back, kind === 'pane' && !q.c[1] ? GLASS : PLAIN);
    if (kind === 'prop') { const e = q.big ? .5 : .32, h = y1 - y0, lo = y1 - Math.sqrt(Math.max(.05, h * h - e * e)); k.look(1, age); each(0, 1, .16 / h, (s, t) => { t -= .06 / h; strip(k, F, a, b, y1 + (lo - y1) * t, .03 + e * t, y1 + (lo - y1) * s, .03 + e * s, c, PLAIN); }); }
    if (!hid && kind !== 'leaf' && kind !== 'bal' && kind !== 'vent' && kind !== 'prop') { k.look(1, .4); frame(k, F, q, n + .03, .06, c); each(a, b, (b - a) / (q.l || 1), (u, v, i) => i && panel(k, F, u - .03, u + .03, y0, y1, n + .03, c)); } return;
  }
  if (kind === 'band' || kind === 'bay') { const e = n + (kind === 'bay' ? d / 100 : q.p < 0 ? q.p / 100 : Math.max((q.p ?? 2) / 100, .035)), type = q.m === undefined ? PLAIN : HOUSE; k.look(type ? 1 : q.m | BLANK, type ? age : worn(U, q.m, c), 3, 3, U.high); pierce(a, b, y0, y1, q.holes || [], (u, v, s, t) => panel(k, F, u, v, s, t, e, c, type, U.seed * 4, u / 3, v / 3, s - U.base, t - U.base)); if (e > .06) { const w = e - Math.min(n, 0); for (const G of [turned(F, b, e, 1), turned(F, a, e - w, -1)]) panel(k, G, 0, w, y0, y1, 0, c, type, U.seed * 4, 0, w / 3, y0 - U.base, y1 - U.base); k.look(1, age); strip(k, F, a, b, y1, e, y1 + 1e-3, e - w, c, PLAIN); strip(k, F, a, b, y0, e - w, y0 + 1e-3, e, mix(c, DARK, .3), PLAIN); } }
  else if (kind === 'hood' || kind === 'awn') hood(k, F, q, c);
  else if (kind === 'dormer') dormer(k, U, F, q);
  else if (kind === 'wall') each(a, b, 3, (u, v) => { const g = [u, v].map(s => { const [x, , z] = P(F, s, 0, 0); return height(x, z); }), lo = Math.min(...g) - .3, hi = Math.max(...g) * .5 + Math.min(...g) * .5 + q.v[3]; k.look((q.m ?? PLASTER) | BLANK, .8, 3, 3, 3); for (const [G, s, t] of [[moved(F, .07), u, v], [turnBack(moved(F, -.07)), F.L - v, F.L - u]]) panel(k, G, s, t, lo + (q.v[2] || 0), hi, 0, c, HOUSE, U.seed * 4, s / 3, t / 3, -.3, hi - lo - .3); for (const [s, e] of [[u, -1], [v, 1]]) panel(k, turned(F, s, e * .07, e), 0, .14, lo, hi, 0, c); k.look(1, .8); slab(k, F, u - .02, v + .02, hi, hi + .05, -.1, .1, mix(c, GREY, .5)); });
  else if (kind === 'gate' && q.solid) { k.look(SHEET | BLANK, .6, 3, 3, 3); panel(k, F, a, b, y0, y1, 0, c, HOUSE, 3, a / 3, b / 3); panel(k, turnBack(F), F.L - b, F.L - a, y0, y1, 0, c, HOUSE, 3, a / 3, b / 3); }
  else if (kind === 'tub') { k.look(PLASTER | BLANK, .7, 3, 3, 3); slab(k, F, a, b, y0 - .2, y1, 0, .45, c, HOUSE, 5); k.look(1, .8); strip(k, F, a + .05, b - .05, y1 + .005, .4, y1 + .006, .05, hex('#4a3d30'), PLAIN); }
  else if (kind === 'arch') { k.look(1, .6); const m = (a + b) / 2, r = (b - a) / 2, h = y1 - y0; for (let i = 0; i < 10; i++) { const p = i * .31416, s = p + .31416; bar(k, F, m + Math.cos(p) * r, y0 + Math.sin(p) * h, m + Math.cos(s) * r, y0 + Math.sin(s) * h, .02, (q.d || 55) / 100, c); } }
  else if (kind === 'tent') { k.look(1, .3); strip(k, F, a, b, y1 - .45, .9, y1, -.9, c, PLAIN); panel(k, F, a, b, y1 - .65, y1 - .45, .9, c); }
}
export const turnBack = F => ({ ...F, x: F.x + F.tx * F.L, z: F.z + F.tz * F.L, tx: -F.tx, tz: -F.tz, nx: -F.nx, nz: -F.nz });
// Small trailing plants on a window sill, with the stems and leaves in front of the rail.
function trailingPot(k, F, u, n, y, col, seed, pink) {
  const [x, , z] = P(F, u, 0, n), at = (dx, dy, dz) => P(F, u + dx, y + dy, n + dz);
  k.look(1, .35);
  k.cyl(x, z, y - .08, y + .12, .09, .14, col, 8);
  k.cyl(x, z, y + .1, y + .14, .15, .15, col, 8);
  for (const side of [-1, 1]) {
    const span = .43 + .45 * hash(seed, side), drop = .16 + .6 * hash(seed, side + 10);
    const stem = t => at(side * t * span, .13 + t * (1.25 - (1.25 + drop) * t), t * .26);
    tube(k, [0, .25, .5, .75, 1].map(stem), .009, WOOD, 4);
    for (let j = 1; j <= 22; j++) {
      const [a, b, c] = stem(j / 22), angle = j * 2.4 + seed, dx = .11 * Math.cos(angle), dz = .09 * Math.sin(angle);
      const dy = .22 * hash(seed, j) - .08, tint = pink && j % 7 === 0 ? PINK : LEAF[j % 4];
      k.quad([a, b, c], [a + dx - dz * .4, b + dy, c + dz + dx * .4], [a + dx * 1.6, b + dy - .04, c + dz * 1.6], [a + dx + dz * .4, b + dy, c + dz - dx * .4], tint);
    }
  }
}
export function fittings(k, U, F, q, i) {
  const { a, b, y0, y1, at: n, kind, cut } = q, c = q.c[0] || WOOD, r = j => hash(U.seed + i, 700 + j), m = q.n || 3, along = f => { for (let j = 0; j < m; j++) f(a + (b - a) * (j + .3 + .4 * r(j)) / m, j); };
  if (kind === 'pane' || kind === 'shell' || kind === 'jal' || kind === 'louv') sash(k, F, q, n + .035, c);
  else if (kind === 'leaf') panelled(k, F, q, n, c);
  else if (kind === 'bal') q.iron ? grille(k, F, { ...q, ring: true }, cut ? -.05 : n - .02, c) : balusters(k, F, q, cut ? -.05 : n, c);
  else if (kind === 'iron') { grille(k, F, q, n, c); if (q.yard) each(a, b, 2.2, u => slab(k, F, u, u + .05, y0 - .1, y1 + .04, -.02, .03, c)); }
  else if (kind === 'grid') grille(k, F, q, 0, c);
  else if (kind === 'vent') vents(k, F, q, cut ? -.03 : n, c);
  else if (kind === 'prop') { const e = q.big ? .5 : .32, h = y1 - y0, lo = y1 - Math.sqrt(Math.max(.05, h * h - e * e)); k.look(1, .6); each(a, b, .8, (u, v) => { for (const s of [u, v - .06]) strip(k, F, s, s + .06, lo, e + .045, y1, .045, mix(c, DARK, .15), PLAIN); }); for (const u of [a + .08, b - .12]) bar(k, turned(F, u, 0, -1), 0, y0 + .02, e, lo, 0, .045, c); }
  else if (kind === 'fan') { const M = (a + b) / 2; k.look(1, .4); for (let j = 1; j < 6; j++) { const t = j * .5236; bar(k, F, M, y0, M + Math.cos(t) * (b - a) * .46, y0 + Math.sin(t) * (y1 - y0) * .92, .05, .02, c); } }
  else if (kind === 'shop' && cut) {
    const e = q.deep, w = mix(WOOD, GREY, .3); k.look(1, .6); slab(k, F, a + .1, a + (b - a) * .62, y0, y0 + (q.v[2] ? .12 : .85), -.75, -.4, w); each(y0 + .5, y1 - .2, .42, s => { slab(k, F, a + .08, b - .08, s, s + .03, -e + .02, -e + .3, w); for (let u = a + .1, j = 0; u < b - .2; j++) { const x = .07 + .13 * r(s * 40 + j), h = .1 + .22 * r(s * 60 + j); panel(k, F, u, u + x, s + .03, s + .03 + h, -e + .27, GOODS[Math.floor(r(s * 80 + j) * 8)]); u += x + .02 + .1 * r(s * 90 + j); } });
  }
  else if (kind === 'posts') { k.look(1, .5); for (let j = 0; j <= m; j++) { const u = a + (b - a - .1) * j / m; slab(k, F, u, u + .1, y0, y1, n - .05, n + .05, c); } }
  else if (kind === 'ledge') { const e = q.d / 100; k.look(1, .6); slab(k, F, a, b, y0, y1, n, n + e, c); each(a + .1, b - .1, 1.1, u => bar(k, turned(F, u, n, -1), 0, y0 - e * .9, e * .9, y0, 0, .05, c)); }
  else if (kind === 'pots' && q.trailing) along((u, j) => trailingPot(k, F, u, n, y0, c, U.seed + i * 13 + j, q.pink));
  else if (kind === 'pots') along((u, j) => pot(k, F, u, n + (q.d || 0) / 100 * .7, y0, r(j + 20) * .7));
  else if (kind === 'plant') along((u, j) => { let [x, y, z] = P(F, u, y0, n + .15 + .2 * r(j + 40)); if (U.sv && q.yard) y = height(x, z); if (q.potted) return pot(k, F, u, n + .1, y, r(j + 20) * .7); const s = q.s ? q.s / 100 * (.85 + .3 * r(j + 60)) : (q.big ? 1.5 : .6) * (.7 + .6 * r(j + 60)); if (!q.tall) return bush(k, x, y - .03, z, s, r(j + 80), q); for (const [o, t] of [[0, 1], [.14, .72], [-.12, .5]]) { k.look(1, .6); k.cyl(x + o, z + o * .6, y - .05, y + s * t - .5, .025, .018, WOOD, 5); bush(k, x + o, y + s * t - .7, z + o * .6, .9, r(j + 80) + o, { ...q, spiky: true }); } });
  else if (kind === 'hang') along((u, j) => { const [x, y, z] = P(F, u, y0 - .5, n); k.look(1, .5); k.cyl(x, z, y - .12, y + .06, .07, .1, IRON, 7); panel(k, F, u, u + .01, y, y0, n, IRON); bush(k, x, y + .05, z, .35, r(j + 80), { few: q.few }); bush(k, x, y + .04, z, -.55, r(j + 81), { few: q.few }); });
  else if (kind === 'wash') { k.look(0, .3); panel(k, F, a, b, y0, y0 + .012, n + .25, DARK); along((u, j) => cloth(k, F, u - .2, .3 + .2 * r(j + 50), y0, .45 + .35 * r(j + 60), n + .25, CLOTH[Math.floor(r(j + 70) * 8)], r(j + 90))); }
  else if (kind === 'sign') { k.look(1, .8); slab(k, F, a, b, y0, y1, n, n + .05, IRON); art(k, U, F, q, a + .03, b - .03, y0 + .03, y1 - .03, n + .056, c); }
  else if (kind === 'ac') { k.look(2, .4); slab(k, F, a, b, y0, y1, .02, .42, hex('#d8d6cc'), METAL); }
  else if (kind === 'steps') { const [, , top = 0, climb] = q.v, [x, , z] = P(F, (a + b) / 2, 0, .4), t = q.yard ? y0 + .15 : y0, g = height(x, z), M = climb ? 9 : clamp(Math.ceil((t - g) / .18), 1, 9); k.look(1, .7); for (let j = 0; j < M; j++) climb ? slab(k, F, a, b, y0 + climb * (j + .7) / M, y0 + climb * (j + 1) / M, -.35 - j * .15, -.15 - j * .15, c) : slab(k, F, a, b, g - .3, t - .02 - j * (t - g) / M, 0, .3 * (j + 1), c); }
  else if (kind === 'gate' && !q.solid) { grille(k, F, { ...q, h: true }, 0, c); k.look(1, .5); for (const u of [a - .05, (a + b) / 2, b]) slab(k, F, u, u + .06, y0 - .1, y1 + .05, -.03, .04, c); }
  else if (kind === 'bam' && q.pole) { k.look(1, .6); each(a, b, 1.1, (u, v, j) => { slab(k, F, u, u + .07, y0 - .1, y1 + .3 * r(j), -.03, .04, mix(c, WOOD, .4 * r(j + 5))); for (const h of [.35, .68, 1]) bar(k, F, u - .1, y0 + (y1 - y0) * h - .06 * r(j + 9), v + .1, y0 + (y1 - y0) * h - .06 * r(j + 14), .05, .05, mix(c, WOOD, .3 * r(j + 19))); }); }
  else if (kind === 'bam') { k.look(1, .6); each(a, b, .13, (u, v, j) => panel(k, F, u, u + .08, y0, y1 - .06 * r(j), .02, mix(c, WOOD, .3 * r(j + 5)))); panel(k, F, a, b, y0 + .3, y0 + .35, .03, c); panel(k, F, a, b, y1 - .25, y1 - .2, .03, c); }
  else if (kind === 'rail') { k.look(1, .4); for (const y of [y1 - .06, (y0 + y1) / 2]) slab(k, F, a, b, y, y + .05, -.02, .03, c); each(a, b, 1.3, u => slab(k, F, u, u + .05, y0 - .1, y1, -.02, .03, c)); }
  else if (kind === 'tub') along((u, j) => { const [x, y, z] = P(F, u, y1, .22); bush(k, x, y, z, .5 + .3 * r(j), r(j + 9)); });
  else if (kind === 'tree') tree(k, P(F, a, y0, 0), U.seed + i, q.few);
  else if (kind === 'wall' && q.pierced) { k.look(1, .6); each(a, b, .22, (u, v) => { const [x, , z] = P(F, u, 0, 0), g = height(x, z); each(y0 + .35 * (y1 - y0), y1 - .12, .2, (s, e) => { const p = (u + v) / 2, y = g - q.g + (s + e) / 2, o = .065; k.quad(P(F, p, y - o, .078), P(F, p + o, y, .078), P(F, p, y + o, .078), P(F, p - o, y, .078), DARK); }); }); }
}
// Street corners are round and neighbours stand close: what a yard would put on the carriageway or into the next house is cut off. Two garden walls that lose
// their common corner are joined straight across it, a wall that ends alone turns back to its house. The new pieces are walls of their own in U.bends.
export function mend(U) {
  const far = w => w.c > 6, FENCE = /^(wall|iron|gate|bam|rail)$/, ok = (x, z) => { const n = wall(x, z, false); return (roadAt(W, x, z, far)?.d ?? 9) > .1 && (n.d > -.1 || n.i === U.id); }, ends = [], bends = U.bends = {}; let cut = false;
  const text = (t, a, b, k) => { const [kind, , , ...w] = t.split(/\s+/); return [kind, +a.toFixed(1), +b.toFixed(1), ...w.map(v => /^n\d+$/.test(v) ? 'n' + Math.max(1, Math.round(v.slice(1) * k)) : v)].join(' '); };
  const y = (U.spec.y || []).flatMap(s => {
    const [head, list] = s.split('|'), [key, out] = head.trim().split(/\s+/), E = U.low[key], room = U.sv ? E?.clear - .1 : Math.max(.15, (E?.road ?? 9) - .12); if (!(room > .12) || !list) return s;
    const F = moved(E, Math.min(+out, room)), T = list.split(';').map(t => t.trim()).filter(Boolean), L = F.L, V = T.map(t => words(t).v), at = u => { const p = P(F, u, 0, 0); return [p[0], p[2]]; }, good = u => ok(...at(u));
    const span = V.filter((v, i) => !/^tree/.test(T[i])), a = Math.min(0, ...span.map(v => v[0])) * L / 100, b = Math.max(100, ...span.map(v => v[1] || 0)) * L / 100, n = Math.max(2, Math.ceil((b - a) / .15)), u = i => a + (b - a) * i / n, fine = Array.from({ length: n + 1 }, (_, i) => good(u(i))); if (fine.every(Boolean)) return s;
    cut = true; const runs = []; for (let i = 0, from = -1; i <= n + 1; i++) if (fine[i]) { if (from < 0) from = i; } else { if (from >= 0 && u(i - 1) - u(from) > .3) runs.push([u(from), u(i - 1)]); from = -1; }
    const left = T.flatMap((t, i) => { let [p, q] = V[i]; p *= L / 100; q *= L / 100; if (/^tree/.test(t)) { const to = runs.flatMap(([c, d]) => [clamp(p, c, d)]).sort((c, d) => Math.abs(c - p) - Math.abs(d - p))[0]; return to === undefined ? [] : [t.replace(/^tree\s+\S+/, 'tree ' + (to / L * 100).toFixed(1))]; }
      return runs.flatMap(([c, d]) => { const e = Math.max(c, p), f = Math.min(d, q), k = (f - e) / (q - p); return f - e < (k > .99 ? 0 : .3) ? [] : [text(t, e / L * 100, f / L * 100, k)]; }); });
    const [first, last] = [runs[0], runs[runs.length - 1]], line = end => T.filter((t, i) => FENCE.test(t.split(/\s+/)[0]) && (end ? V[i][1] > 97 : V[i][0] < 3)).map(t => text(t.replace(/^gate/, 'iron'), 0, 100, 1)).join('; ');
    if (runs.length) for (const [end, v, lost] of [[1, last[1], !fine[n]], [0, first[0], !fine[0]]]) if (lost && line(end)) ends.push({ end, at: at(v), E, u: v, out: F.out, list: line(end) });
    return left.length ? `${head}| ${left.join('; ')}` : [];
  });
  if (!cut) return; U.spec = { ...U.spec, y };
  const join = (p, q, list, far, gap = -9) => { const G = side(...p, ...q); if (G.L < .12 || G.L > far) return false; for (let i = 1; i < 24; i++) { const x = p[0] + (q[0] - p[0]) * i / 24, z = p[1] + (q[1] - p[1]) * i / 24; if (!ok(x, z) || wall(x, z, false).d < gap) return false; } const id = 'k' + Object.keys(bends).length; bends[id] = Object.assign(G, { clear: 1, road: 9 }); y.push(`${id} 0 | ${list}`); return true; };
  for (const e of ends.filter(e => e.end)) { const m = ends.filter(q => !q.end && !q.done && q.E !== e.E).map(q => [Math.hypot(q.at[0] - e.at[0], q.at[1] - e.at[1]), q]).sort((a, b) => a[0] - b[0])[0]?.[1]; if (m && join(e.at, m.at, e.list, 6, .15)) e.done = m.done = true; }
  for (const e of ends) if (!e.done && e.out > .35 && e.u > 0 && e.u < e.E.L) { const p = P(e.E, e.u, 0, 0), h = [p[0], p[2]]; e.end ? join(e.at, h, e.list, 9) : join(h, e.at, e.list, 9); }
}
export function yards(k, U, near) {
  for (const [j, s] of (U.spec.y || []).entries()) {
    const [head, list] = s.split('|'), [key, out] = head.trim().split(' '), E = U.low[key] ?? U.bends?.[key], room = U.sv ? E?.clear - .1 : Math.max(.15, (E.road ?? 9) - .12), fenced = U.sv && /plant/.test(list) ? U.spec.y.map(t => t.trim().split(/\s+/)).filter(([w, d], i) => w === key && +d >= +out && /\|[^|]*\b(wall|iron|gate|bam) /.test(U.spec.y[i])).map(([, d]) => Math.min(+d, room)) : null, stop = fenced ? Math.min(E?.clear, ...fenced) : 0, F = E && moved(E, stop ? Math.min(+out, Math.max(.02, stop - .55)) : Math.min(+out, room)); if (!(room > .12)) continue;
    items(list, F, 0, -1).forEach((q, i) => { const [x, , z] = P(F, (q.a + q.b) / 2, 0, 0); q.g = height(x, z); q.y0 += q.g; q.y1 += q.g; q.yard = true; if (U.sv) { if (near && near === 'fine' === ['iron', 'gate', 'bam', 'rail'].includes(q.kind)) return; q.few = true; if (q.kind === 'plant') { q.s = Math.min(q.s || (q.big ? 140 : 70), (stop - F.out - .3) * 150); if (q.s < 20) return; q.potted = !q.big && !fenced.length; } } if (q.kind === 'tree') { const [x, , z] = P(F, q.a, 0, 0); q.y0 = height(x, z); } near ? fittings(k, U, F, q, 50 + j * 20 + i) : solid(k, U, F, q); });
  }
}
// a gable towards the street of any outline: skew lists its points from left to right, [% of the front, metres above the wall]
function crooked(k, U, near) {
  const { f, r, l, b } = U.up, L = f.L, T = U.top, col = U.roof, o = words(U.spec.roof).v[1], pts = U.spec.skew.map(([p, h]) => [L * p / 100, T + h]), n0 = o, n1 = -r.L - .2, over = (F, [u, y], [v, z], s) => { const e = Math.min(o, F.free < 1.5 ? F.free * .5 + .04 : o); return [u - s * e, y - (z - y) / Math.abs(v - u) * e]; };
  const edge = [...pts], N = pts.length - 1; edge[0] = over(l, pts[0], pts[1], 1); edge[N] = over(r, pts[N], pts[N - 1], -1);
  if (near) { k.look(1, .5); const rake = (p, q) => { const d = v => [v[0], v[1] - U.deep, v[2]], u = v => [v[0], v[1] + .02, v[2]]; k.quad(d(p), d(q), u(q), u(p), U.trim); }, at = (i, n) => P(f, ...edge[i], n); for (let i = 0; i < N; i++) rake(at(i, n0), at(i + 1, n0)); rake(at(0, n1), at(0, n0)); rake(at(N, n0), at(N, n1)); return; }
  k.look(col.bare, U.roofAge); for (let i = 0, w = 0; i < N; i++) { const [u, y] = edge[i], [v, z] = edge[i + 1], e = w + Math.hypot(v - u, z - y); k.quad(P(f, u, y, n1), P(f, u, y, n0), P(f, v, z, n0), P(f, v, z, n1), col, ROOF, U.seed * 4, z > y ? [[0, w], [n0 - n1, w], [n0 - n1, e], [0, e]] : [[0, -w], [n0 - n1, -w], [n0 - n1, -e], [0, -e]]); w = e; }
  k.look(U.m1 | BLANK, worn(U, U.m1, U.c1), 3, 3, U.high + 2); const v = q => q - U.base, tall = (F, p, q, h0, h1) => k.quad(P(F, p, T, 0), P(F, q, T, 0), P(F, q, h1, 0), P(F, p, h0, 0), U.c1, HOUSE, U.seed * 4, [[p / 3, v(T)], [q / 3, v(T)], [q / 3, v(h1)], [p / 3, v(h0)]]);
  for (let i = 0; i < N; i++) { const [u, y] = pts[i], [w, z] = pts[i + 1]; tall(f, u, w, y, z); tall(b, L - w, L - u, z, y); } if (pts[0][1] > T) tall(l, 0, l.L, pts[0][1], pts[0][1]); if (pts[N][1] > T) tall(r, 0, r.L, pts[N][1], pts[N][1]);
}

// ---------- a whole house, in the two layers of city.js
const floorsOf = (U, f) => { let y = U.base; U.spec.h.forEach((h, fl) => { for (const [key, F] of Object.entries(fl ? U.up : U.low)) f(F, key, fl, y, h); y += h; }); };
export function underside(k, U, from, so) { const end = k.n; k.look(1, U.age * .7); for (let i = from; i < end;) { if (k.F[i * 4 + 2] !== ROOF) { i++; continue; } k.quad(...[3, 2, 1, 0].map(j => [k.P[(i + j) * 3], k.P[(i + j) * 3 + 1] - .06, k.P[(i + j) * 3 + 2]]), so); i += 4; } }   // boards under the eaves
export function oldShell(k, U) {
  const { spec: S } = U, last = U.floors - 1, roof0 = () => { const from = k.n; if (S.skew) crooked(k, U, false); else if (U.form !== 'none') roofOver(k, U.cover, false); return from; };
  floorsOf(U, (F, key, fl, y, h) => {
    const text = S[key]?.split('|')[fl], own = S[key] !== undefined, [m, col] = U.m[fl], dip = fl === last && F.dip || 0, list = items(text, F, y, h, dip), top = y + h + (fl === last ? U.parapet - dip : 0), foot = fl ? y : Math.min(F.lo - 1, U.base - .3), sid = U.seed * 4 + F.i, blank = own || F.free < .5 || F.L < 1.5;
    k.look(m | (blank ? BLANK : 0), worn(U, m, col), blank ? 3 : F.L / F.nb, blank ? 3 : U.H, U.high); const w = blank ? 3 : F.L / F.nb;
    pierce(0, F.L, foot, top, list.filter(q => q.cut), (u, v, s, t) => panel(k, F, u, v, s, t, 0, col, HOUSE + 16 * 63, sid, u / w, v / w, s - U.base, t - U.base));
    list.forEach((q, i) => { if (q.kind === 'band') q.holes = list.slice(i + 1).filter(p => p.cut); solid(k, U, F, q, col); });
  });
  if (U.floors > 1 && S.out) { const ring = w => ['l', 'x', 'f', 'r', 'b'].filter(s => w[s]).flatMap(s => [w[s].x, w[s].z]), y = U.base + U.H; k.look(1, .8); k.cap(ring(U.low), y - .01, GREY); k.cap(ring(U.up), y - .02, mix(S.so ? hex(S.so) : WOOD, DARK, .3)); }
  const from = roof0(); underside(k, U, from, S.so ? hex(S.so) : mix(U.trim || WOOD, WOOD, .5));
  for (const c of S.c || []) canopy(k, U, c, false); yards(k, U, false);
}
export function oldDetails(k, U) {
  const { spec: S } = U; if (S.skew) crooked(k, U, true); else if (U.form !== 'none') roofOver(k, U.cover, true);
  floorsOf(U, (F, key, fl, y, h) => items(S[key]?.split('|')[fl], F, y, h, fl === U.floors - 1 && F.dip || 0).forEach((q, i) => fittings(k, U, F, q, i + fl * 40)));
  for (const c of S.c || []) canopy(k, U, c, true); yards(k, U, true);
  if (/scal/.test(S.roof)) { k.look(1, .4); for (const f of U.cover.walls) if (f.front) scallops(k, f, -f.eave, f.L + f.eave, U.top - f.eave * U.slope - U.deep, f.eave + .03, U.trim); }
}

// ---------- the houses: number in buildings.json, then what the pictures show
export const HOUSES = {
  18120: { at: 3, in: [0, 0, 8, 4.6], h: [2.4, 2.7], m: ['boards #8d8580', 'planks #ccb7bc'], roof: 'both side #6e4a48 25 .8 #b04356 g f35', c: ['f 2.45 1 .25 #8a4a3e #b5bab9 g'], y: ['l 0 | wall 0 100 0 .4 #4a4a40', 'f 0 | wall -52 -4 0 .9 #4a4a42; pots -50 -6 .9 n7; plant -48 -8 .2 n3 spiky big; plant -44 -12 .9 n3 tall s200'],
    f: 'open 3 73 0 2.2 d140; band 30 40 0 2 #4a3a34 p-135; pane 74 99 .85 2.2 l4 r2 #d8d6d0; iron 1 99 .05 1.12 #e2dfd8 ring; posts 3 99 0 2.4 #cfcac2 n5 | pane 1 17 1.05 2.55 l2 r4 #a87f84 #aeb8b8; pane 38 53 1.05 2.45 l2 r4 #a87f84 #aeb8b8; pane 74 87 1.05 2.35 l2 r4 #a87f84 #aeb8b8', l: '| band 0 91 0 2.7 #6a6058 planks; pane 92 99.7 1.05 2.55 l2 r4 #a87f84 #aeb8b8' },
  21209: { at: 2, age: 0.3, in: [.8, .2, 0, 0], h: [2.4, 2.35], m: ['planks #dfc99a', 'boards #f3e6c6'], skew: [[0, 0], [38, .8], [72, 2.3], [100, 1]], roof: 'gable front #8a8f86 19 .8 #3c7a48', so: '#e6dcc4', c: ['fr 2.45 .95 .25 #4a8a52 #9aa09a g'], y: ['f .7 | wall 22 36 0 .7 #b5ada0; wall 52 100 0 .7 #b5ada0; pots 54 98 .7 n9; iron 37 51 0 1 #3f9a90; plant 90 101 0 n2 s170 #b9b548 #93a040; plant 54 84 .7 n5 pink'],
    f: 'open 0 8 .3 2.1; iron 0 8 .3 2.1 #ece4d0 ring; jal 14 24 1.1 2.1; iron 14 24 1.1 2.1 #ece4d0 ring; open 36 51 0 2.1; pane 58 77 1.45 2.05 l3 r2 #6a5844; iron 58 77 1.45 2.05 #ece4d0 h; band 52 60 .9 1.05 #c9b074 p10; band 52 98 1.15 1.2 #c9a86a p10; band 52 98 .75 .8 #c9a86a p10 | pane 3 14 .75 2 l2 r2 #ece4d0; iron 3 14 .7 2.05 #ece4d0 box h d25; pane 26 46 .8 2.25 l3 r3 #6a5844 #b9bdb4; pane 65 89 .95 2.75 l3 r2 #6a5844 flat; iron 65 89 .9 2.8 #ece4d0 box ring d35; pots 67 88 .95 n5 d25; hood 62 92 2.95 3.25 #3c7a48 d75; band 0 100 0 .12 #e6dcc4 p4',
    r: '| pane 7 22 .9 2.3 l2 r2 #6a5844; iron 7 22 .85 2.35 #ece4d0 box ring d30; pane 30 53 .9 2.3 l3 r2 #6a5844; iron 30 53 .85 2.35 #ece4d0 box ring d30; pane 64 87 .9 2.3 l3 r2 #6a5844; iron 64 87 .85 2.35 #ece4d0 box ring d30; pots 32 52 .9 n3 d20' },
  21217: { at: 1, in: [.6, 0, 0, .8], h: [2.45, 3.25], m: ['block #8f8a80', 'boards #6f5e4c', 'sheet #9a9c98'], age: .85, roof: 'gable front #8b7f74 14 .9 #b0a48c', c: ['fl 2.5 .85 .3 #a8604f #a8604f', 'fl 5.05 .85 .22 #8b7f74 #a89880'], y: ['l .7 | wall 0 100 0 1.1 #b3a184 stone; pots 6 94 1.1 n8', 'f .5 | wall 8 100 0 .4 #b3a184 stone; plant 12 96 .3 n6'],
    f: 'band 0 100 1.3 2.45 #7c6a55 boards; prop 6 34 1 2.05 #5e5042; band 53 76 .95 1.95 #a88a62 p2; prop 77 98 1 2.05 #5e5042 | prop 22 55 1 2.25 #6a5a48; prop 66 96 1 2.25 #6a5a48; band 0 100 2.7 3.25 #9a9c98 sheet; band 0 100 0 .15 #5e5042 p5', l: 'open 0 100 1.2 2.4 d60; posts 0 100 1.2 2.45 #6a5a48 n4 | louv 60 89 1 2.2 #6a5a48; band 60 89 .15 .95 #a07f58 planks p2; louv 11 40 1 2.2 #6a5a48; band 11 40 .15 .95 #a07f58 planks p2; band 0 100 2.7 3.25 #5a4c40 boards; band 0 100 0 .15 #5e5042 p5' },
  21266: { at: 1, age: 0.35, in: [.3, 0, 0, 0], h: [2.7, 2.6], m: ['plaster #a5c0c6', 'planks #a5c4c8'], roof: 'gable front #8f8a7c 27 .9 #9dbcc0', c: ['fr 2.75 1 .35 #8f8270 #7a3a34'], y: ['f .8 | tub 63 71 0 .65 #a8a396; tub 96 104 0 .65 #a8a396'],
    f: 'pane 8 24 .85 2.15 l3 r2 #7f979c; iron 8 24 .85 2.15 #6f868c; open 45 63 0 2.3; leaf 45 53 0 2.3 #cfc6b0 flat; iron 45 54 0 2.3 #e6e4dc h; leaf 74 96 0 2.3 #d9cfae l2 r1; iron 74 96 0 2.3 #2f5a3c h; band 0 3 0 2.7 #a5c0c6 p7; band 29 33 0 2.7 #a5c0c6 p7; band 40 43 0 2.7 #a5c0c6 p7; band 67 71 0 2.7 #a5c0c6 p7; band 97 100 0 2.7 #a5c0c6 p7; band 0 44 .72 .82 #b5ced2 p9 | leaf 11 16 .75 1.95 #7a5236 flat p6; pane 16 28 .75 1.95 l2 r4 #e6e8e2; leaf 28 33 .75 1.95 #7a5236 flat p6; hood 12 32 2.1 2.3 #8f9a98 d40; band 47 58 1.25 2.2 #a88a62 p2; sign 36 58 .25 1.15 #eeeeea #3a5f8f; hood 42 62 2.3 2.5 #8f9a98 d40; pane 79 92 .6 2.1 l2 r3 #5a4436; iron 79 92 .6 2.1 #5a4436; louv 43 47 3.35 3.9 #cfdcd8 flat; louv 48 52 3.35 3.95 #cfdcd8 flat; louv 53 57 3.35 3.9 #cfdcd8 flat',
    r: 'band 0 100 0 2.7 #b5ab98 plaster; pane 10 22 .9 2 l2 r2 #5a4a3c; iron 10 22 .9 2 #5a4a3c; pane 36 48 .9 2 l2 r2 #5a4a3c; iron 36 48 .9 2 #5a4a3c; pane 62 74 .9 2 l2 r2 #5a4a3c; iron 62 74 .9 2 #5a4a3c | band 0 100 0 2.6 #d8c9a8 planks; louv 7 13 .9 2 #7fa9c4; louv 31 37 .9 2 #7fa9c4; louv 55 61 .9 2 #7fa9c4' },
  22089: { at: 2, age: 0.22, in: [.3, 0, 0, .3], h: [2.5, 2.6], m: ['plaster #f0cb74', 'boards #f2cf7c', 'boards #f0ece0'], roof: 'gable side #9a6a5c 13 .8 #e8e4da', c: ['l 2.75 .95 .5 #a0402f #a0402f', 'f 2.5 .3 .08 #a0402f #e0c060'], y: ['f .5 | wall 4 9 0 .4 #e6c878; wall 21 74 0 .4 #e6c878', 'l .5 | wall 5 62 0 .4 #e6c878'],
    f: 'leaf 1 8 0 2.2 #3a2c24; leaf 10 20 0 2.3 #a8a8a4; iron 10 20 .6 2.3 #3a3430; pane 22 36 .95 2.15 l3 r1 #3a3430; iron 22 36 .95 2.15 #3a3430; pane 44 63 1 2.1 l3 r1 #3a3430; iron 44 63 1 2.1 #3a3430; open 75 88 1.2 2.1; iron 75 82 1.2 2.1 #3a3430 | band 0 100 0 .28 #a83a30 p6; pane 10 27 .9 2.3 l2 r4 #f0eee4; pane 44 59 .9 2.2 l2 r4 #f0eee4; pane 75 86 1.1 2.1 l2 r2 #f0eee4; hood 73 88 2.15 2.25 #d8d4c4 d40',
    l: 'leaf 8 92 .9 2.3 #f0cb74 l4 r1; band 8 92 .84 .92 #3a332c p5 | louv 13 39 .8 2.15 #f0eee4 l2; hood 10 42 2.2 2.45 #b04a38 d45; louv 65 89 .85 2.2 #f0eee4 l2; hood 62 92 2.3 2.5 #b04a38 d45' },
  16800: { at: 2, in: [.5, 0, 0, 0], h: [2.6, 3.9], m: ['block #c4b9a2', 'plaster #e2d2a8'], age: 0.45, roof: 'hip #c23b3e 11 1 #c8383a t32 scal', so: '#cfc4a8', c: ['f64-100r 5.7 1.15 .3 #8a6a58 #8a6a4c'], y: ['f .4 | plant 44 58 0 n4; plant 60 100 0 n9 croton; plant 62 100 0 n9 big; wall 42 44 0 1.1 #cf4038; wall 58 60 0 1.1 #cf4038; pots 42 60 1.1 n3'],
    f: 'louv 85 95.5 .85 2.3 #7a4a3a l4; iron 85 95.5 .8 2.35 #8a3a34; pots 85 95 .85 n5 d18; awn 83 97 2.08 2.62 #d4553f d110; louv 68 80 .85 2.3 #7a4a3a l5; iron 68 80 .8 2.35 #8a3a34; pots 68 80 .85 n5 d18; awn 66 82 2.08 2.62 #d4553f d110; open 59.5 64.5 0 2.1; iron 59.5 64.5 0 2.1 #b8342e; open 44 57.5 0 2.2; iron 44 57.5 0 2.2 #b8342e h; awn 42 65 2.12 2.65 #d4553f d110; open 2 36 1 2.4 d140 #cfc8b8; open 6 16 0 .9 d140; bay 0 38 .9 1 #cfc8b8 d90; iron 0 32 1 1.8 #a8453c o85 h; steps 33 38 1 0 #b9b1a0; awn 0 40 2.4 2.75 #d4553f d95 | band 0 100 0 .1 #cfc2a0 p10; louv 84.3 94.1 1 3 #7a4a34 l4; iron 84.3 94.1 .95 3.05 #a8453c box h d25; bal 84.3 94.1 .15 .9 #b08a50; fan 85 93.5 3.15 3.65 #a8854a; louv 68.2 79.7 1 3 #7a4a34 l5; iron 68.2 79.7 .95 3.05 #a8453c box h d25; bal 68.2 79.7 .15 .9 #b08a50; fan 69 79 3.15 3.7 #a8854a; band 60 64 .1 3.2 #8a9aa0 p3; band 55.5 59.3 .8 3.2 #b98a44 p2; bay 41.5 55 0 3.8 #cfc3a6 d45; louv 43.8 52.8 .95 2.75 #7a4a34 l4 flat o45; iron 43.8 52.8 .9 2.8 #a8453c box h o45 d22; awn 42.5 54 2.75 3.1 #d4553f d60 o45; fan 44.5 52 3.1 3.6 #a8854a o45; dormer 40.5 56 3.8 5.1 #c23b3e #ddd0b0 d120; louv 23.3 34 1 2.8 #7a4a34 l4; iron 23.3 34 .95 2.85 #a8453c box h d25; bal 23.3 34 .15 .9 #b08a50; awn 22 35.5 2.75 3.1 #d4553f d70; fan 24 33 3.15 3.6 #a8854a; louv 8.5 16.5 1 2.8 #7a4a34 l3; iron 8.5 16.5 .95 2.85 #a8453c box h d25; bal 8.5 16.5 .15 .9 #b08a50; awn 7 18 2.75 3.1 #d4553f d70; fan 9 16 3.15 3.6 #a8854a; band 35 36.5 0 3.7 #cfc3a6 p10; band 65 67 0 3.7 #cfc3a6 p10; band 81 82.5 0 3.7 #cfc3a6 p8; band 96 98 0 3.7 #cfc3a6 p8',
    r: 'leaf 37 49 0 2 #7a4a3a; louv 57 69 .7 2.1 #7a4a3a; hood 30 74 2.15 2.4 #b0483c d60 | band 0 100 0 .1 #cfc2a0 p10; louv 16 41 1 3 #7a4a34 l3; iron 16 41 .95 3.05 #a8453c box h d25; bal 16 41 .15 .9 #b08a50; louv 56 80 1 3 #7a4a34 l3; iron 56 80 .95 3.05 #a8453c box h d25; bal 56 80 .15 .9 #b08a50; band 0 100 3.3 3.9 #6a5a4a planks p2' },
  21122: { at: 1, in: [1.2, 0, 0, .8], h: [2.9, 2.7], m: ['boards #a9d6ba', 'boards #b5e0c6'], age: .2, roof: 'hip #c9ccc6 13 1.15 #e6ebe6 g', so: '#cfe6d8', c: ['fl 2.95 1.05 .12 #3f6a50 #dfe4e0 g'], y: ['f 1.1 | wall 62 98 0 1.15 #d98a6c pierced; steps 36 60 0 0 #c9775c; iron 26 35 0 1.1 #2e3432', 'l .7 | wall 0 100 0 .5 #a5a59c; iron 0 100 .5 1.15 #2e3432; plant 4 98 .3 n12'],
    f: 'pane 1 25 .75 2.5 l3 r3 #e8eae2; iron 1 25 .7 2.55 #f0efe6 h; leaf 37 46.6 0 2.2 #5a3826; pane 54 75 0 2.2 l4 r4 #5a3826; pane 77 98 .8 2.4 l3 r3 #e8eae2; iron 77 98 .75 2.45 #f0efe6 h | pane 1 33 .85 2.2 l4 r1 #5a3826; pane 1 33 2.2 2.5 l6 r1 #5a3826; pane 49 61 .2 2.5 l2 r5 #6a4630; pane 76 94 .8 2 l2 r1 #5a3826; pane 76 94 2 2.3 l3 r1 #5a3826',
    l: 'pane 87.4 99 .75 2.5 l2 r3 #e8eae2; iron 87.4 99 .7 2.55 #f0efe6 h; pane 47.7 63.6 .8 2.4 l3 r3 #e8eae2; iron 47.7 63.6 .75 2.45 #f0efe6 h; pane 27.8 43.7 .8 2.4 l3 r3 #e8eae2; iron 27.8 43.7 .75 2.45 #f0efe6 h; band 0 15 0 5.6 #a9aeaa plaster p6; vent 3 12 1 2 #d8dcd6 o6 | band 15 86 0 2.7 #b5e0c6 planks; vent 3 12 .2 1 #d8dcd6 o6; vent 3 12 1.3 2.1 #d8dcd6 o6; pane 87.4 99 .85 2.2 l2 r1 #5a3826; pane 87.4 99 2.2 2.5 l3 r1 #5a3826; pane 48.3 63.6 .8 2.4 l4 r4 #6a4630; pane 27.8 43.7 .8 2.4 l4 r4 #6a4630; pane 16.5 22 1 2.1 l1 r2 #5a3826; ac 23 27 .6 1' },
  16945: { at: 3, age: 0.2, in: [0, .5, 0, 0], h: [2.7, 2.75], m: ['plaster #d9cdc0', 'boards #e8d3aa'], roof: 'hip #8f5a52 14 .8 #6a4036', so: '#b59a7c', c: ['f22-99 2.65 .95 .3 #8a4232 #7a3a2e'], y: ['f .4 | pots 28 98 0 n4; plant 60 90 0 n1 tall s180', 'r .35 | rail 0 100 0 1 #d9a92c; plant 25 96 0 n11'],
    f: 'leaf 6 24 0 2 #5a2a22; iron 33 52 0 2.2 #d8d4c8 dia; pane 35 50 1 2 l2 r1 #4a3a30; pane 53 78 0 2.2 l2 r1 #3a3a38; iron 79 92 0 2.2 #d8d4c8 dia | vent 3 18 .5 2.4 #dccfae; vent 23 29 .5 2.4 #dccfae; pane 45 84 1 2.35 l4 r4 #4a2c22 #8f9a98; band 45 84 .8 .98 #4a2c22 p2',
    r: 'jal 8 17 .95 2.15; iron 8 17 .95 2.15 #4a3a34; hood 6 19 2.25 2.55 #8a4232 d65; jal 33 42.5 .95 2.15; iron 33 42.5 .95 2.15 #4a3a34; hood 31 45 2.25 2.55 #8a4232 d65; vent 55 70 1.5 2.2 #dcc0ac; vent 80 96 1.5 2.2 #dcc0ac | band 42.5 100 0 2.75 #ecdcb8 plaster p1; shell 7 18 1 2.3 #5a3224 l3; shell 31 42 1 2.2 #5a3224 l3; shell 59 67 1 2.2 #5a3224 l2; open 83 91 1 2.2; band 6 19 .9 1 #5a3224 p4; band 30 43 .9 1 #5a3224 p4' },
  18021: { at: 1, in: [.8, 0, 0, 0], h: [3.9], m: ['plaster #e8e0d0'], age: 0.4, roof: 'hip #8f7d73 30 .35 #8a6a5a', c: ['f 3.9 1.2 .35 #8f7d73 #7a6458 strut'], y: ['f .5 | plant 10 60 0 n4'],
    f: 'leaf 71 89 0 2.5 #8e5a3a l2 r1; leaf 58.5 65 0 1.95 #6a4a3a; pane 58.5 65 1.95 2.4 l1 r1 #6a4a3a; pane 43 58.3 1.25 2.35 l3 r1 #6a4a3a; iron 43 58.3 1.25 2.35 #3a3230; band 43 58.3 0 1.2 #dccfae boards p2; pane 11 32 2.35 2.9 l6 r1 #5a4438; pane 11 32 .7 2.35 l3 r1 #5a4438; iron 11 32 .65 2.4 #2e2a28 box d30',
    r: 'band 0 100 0 3.88 #857d70 plaster; open 13 22 .8 3.1; iron 13 22 .8 3.1 #8a4034; hood 12 23 3.15 3.35 #a8a49a d50; pane 32 41.5 1.4 2.9 l3 r1 #6a4a3a; iron 32 41.5 1.4 2.9 #7a4034 box d28; hood 31 43 2.95 3.2 #a8a49a d70; band 32 41.5 .8 1.35 #a89a84 boards p2; pane 51 61 1.4 2.9 l3 r1 #6a4a3a; iron 51 61 1.4 2.9 #7a4034 box d28; hood 50 62.5 2.95 3.2 #a8a49a d70; band 51 61 .8 1.35 #a89a84 boards p2; pane 71.5 85.5 1.4 2.9 l4 r1 #6a4a3a; iron 71.5 85.5 1.4 2.9 #7a4034 box d28; hood 70 87 2.95 3.2 #a8a49a d70' },
  21262: { at: 3, in: [0, 0, 0, 2.2], h: [2.75, 2.8], m: ['plaster #e8d8ba', 'plaster #eedcbc'], roof: 'gable front #6b4a40 17 1.05 #3f2a26', skew: [[0, .7], [31, 1.57], [64, .55], [100, 0]], so: '#e6dcc6', c: ['f 2.75 .8 .22 #6a3a30 #6a3a30'],
    f: 'leaf 8 23 0 1.5 #45221c l2 r1; open 8 23 1.5 2.55; iron 8 23 1.5 2.55 #4a2c26; leaf 35.5 60 0 2.5 #41251d l4 r5; leaf 73 92 0 2 #45221c l2 r1; band 73 92 2 2.35 #5a4a40 planks p2; band 71 94 1.95 2.05 #5a4030 p14; band 2 6 0 2.6 #ece2d0 p8; band 25 30 0 2.6 #ece2d0 p8; band 62 68 0 2.6 #ece2d0 p8; band 94 99 0 2.6 #ece2d0 p8 | bay 0 29 -.05 2.8 #efe4d0 d25; bay 64 77 0 2.45 #efe4d0 d25; pane 13 22 .75 2.55 l2 r7 #5a2c24 #8a8f8a flat o25; hood 8 27 2.7 3 #efe4d0 d55 o25; pane 38 59 .8 2.5 l5 r5 #5a2c24 #c9c6bc; band 30 100 2.55 2.68 #e6dcc8 p40; pane 68 73 .85 2.35 l1 r5 #5a2c24 #8a8f8a flat o25; pane 79.5 96 .8 2.3 l4 r5 #5a2c24 #c9c6bc', l: '| band 0 100 0 2.8 #a89478 planks' },
  21016: { at: 3, in: [.9, .7, 0, 0], h: [2.6, 3.4], m: ['plaster #cfc4ae', 'planks #735641'], age: .9, roof: 'hip #c9c6c0 31 1 #dcd9d0 scal', so: '#5a4a3c', c: ['f 2.6 1 .3 #a89a90 #a8acaa g', 'r38-72 2.7 1.25 .35 #c23a30 #b8362c', 'fr 5.45 .65 .18 #a8a098 #6a5646'], y: ['f .8 | wall 59 92 0 .7 #9a5a44 block; iron 59 92 .7 2.1 #2e2a28; gate 50 59 0 2.4 #2e2a28; plant 20 48 0 n2 s190; plant 94 102 0 n2 s200 #c9b83a #9aa63c', 'r .6 | wall 5 70 0 .35 #e0c03a stone; plant 2 30 0 n4 big; plant 34 68 0 n4; tub -3 3 0 .8 #e0c03a'],
    f: 'leaf 78 88 0 2 #a8a8a4 l2; pane 62 74 .9 2 l2 r3 #5a3a2c | band 0 100 .82 .95 #6a4c38 p7; shell 81 89 1 2.7 #6a4c38; open 89 97 1 2.7; bal 82 96 .2 .75 #4a3a30 iron; leaf 67 81 1 2.7 #684b37 l3 r2; shell 57 67 1 2.7 #6a4c38; leaf 52 57 1 2.7 #684b37 r2; bal 53 66 .2 .75 #4a3a30 iron; leaf 12 22 1 2.7 #684b37 l2 r2; shell 22 32 1 2.7 #6a4c38; open 32 38 1 2.7; leaf 38 51 1 2.7 #684b37 l3 r2; band 12 51 .1 .75 #9aa09c sheet p2; band 0 100 2.9 3.4 #3a2e26 planks; posts 0 100 0 2.9 #6a4c38 n7',
    r: 'vent 33 39 1.5 1.9 #e0dccf; open 42 56 0 2.2; iron 42 56 0 2.2 #5f8aa8; open 72 89 0 2; band 73 80 0 1.1 #3f7fae p3; band 81 88 0 1.1 #3f7fae p3; iron 73 80 1.1 2 #e8e6de; iron 81 88 1.1 2 #e8e6de | band 0 66 .82 .95 #6a4c38 p7; leaf 1 9 .1 2.7 #684b37 r4; shell 9 19 1 2.7 #6a4c38; bal 10 18 .2 .75 #4a3a30 iron; leaf 19 29 1 2.7 #684b37 l3 r2; pane 29 43 1 2.6 l3 r2 #e4e2da; iron 29 43 .95 2.65 #e8e6de box d25; shell 49 59.5 1 2.6 #6a4c38; bal 50 59 .3 .75 #4a3a30 iron; pots 10 19 1 n3 d15; band 66 100 0 2.9 #dedbd0 plaster; louv 80 87 .9 2.4 #ece9e0; band 0 100 2.9 3.4 #3a2e26 planks; wash 5 20 2.75 n3; wash 45 62 2.7 n4' },
  17978: { at: 2, in: [.6, 0, 0, .5], h: [3.2, 3], m: ['boards #d3d0c4', 'boards #d8d5ca', 'sheet #2f6b4b'], age: 0.4, roof: 'gable front #2f6b4b 30 .9 #2f6b4b', c: ['fl 3.3 1.05 .5 #2f6b4b #2f6b4b', 'f 6.2 .9 .3 #2f6b4b #2f6b4b'], y: ['f .9 | iron 34 100 0 1.1 #2f6b4b dia'],
    f: 'band 0 100 0 1.1 #dfa9a4 plaster p2; band 0 100 0 .2 #9c2b33 p4; open 17.4 30.6 0 2.4; iron 17.4 30.6 0 2.4 #e6dfc8 dia; band 17.4 30.6 2.4 2.8 #5a5044 p2; open 65.5 70.5 1.6 2.5; iron 65.5 70.5 1.6 2.5 #4a443c; open 83.5 88.5 1.6 2.5; iron 83.5 88.5 1.6 2.5 #4a443c | posts 0 100 0 3 #efe6d2 n8; shell 16 24 .95 2.45 #b7a68a l2; shell 58 66 .95 2.45 #b7a68a l2; shell 78 82 .95 2.45 #b7a68a l1; open 82 86 .95 2.45; vent 16 24 2.52 2.8 #d8cdb2; vent 58 66 2.52 2.8 #d8cdb2; vent 78 86 2.52 2.8 #d8cdb2',
    l: 'band 0 100 0 1.1 #dfa9a4 plaster p2; band 0 100 0 .2 #9c2b33 p4; open 69 81 0 2.4; iron 69 81 0 2.4 #e6dfc8 dia; band 69 81 2.4 2.7 #5a5044 p2; shell 27 37 1.2 2.6 #b7a68a l2; iron 27 37 1.2 2.6 #4a443c | posts 0 100 0 3 #efe6d2 n7; shell 75 85 .95 2.45 #b7a68a l2; shell 47 57 .95 2.45 #b7a68a l2; shell 17 27 .95 2.45 #b7a68a l2; vent 75 85 2.52 2.8 #d8cdb2; vent 47 57 2.52 2.8 #d8cdb2; vent 17 27 2.52 2.8 #d8cdb2' },
  21267: [],                                                                                                              // this strip is the street front of 21268 and is drawn there
  21268: { at: 1, in: [-4.2, 0, 0, 0], h: [3.3, 3.4], out: [.4, .4, 0, 0], m: ['block #b9b5aa', 'planks #978069'], age: .9, roof: 'hip #5f5d5b 24 1.1 #8f8c86', so: '#8a8478', c: ['f0-25 2.9 1.2 .05 #8f8d86 #8f8d86', 'fr 6.45 .6 .15 #6a605a #8a8076'], y: ['f .4 | wall 52 100 0 .4 #a8a498; plant 56 96 .3 n5'],
    f: 'roll 0 23 0 2.6 #8f9292; leaf 44.5 51.5 0 2.2 #6a4a3a; iron 44.5 51.5 0 2.2 #3a3431 ring; pane 65.5 78.5 .9 2.5 l2 r3 #6a5a4a; iron 65.5 78.5 .9 2.5 #6a3a34 dia; hood 63 82 2.6 2.85 #9a8a80 d60; wash 57 80 1.75 n8; wash 80 96 1.5 n5; band 0 100 0 .35 #a8a498 p5 | band 0 100 -.3 .05 #d8d3c8 p8; band 0 100 .86 .96 #927a62 p6; band 2 18 .3 2.7 #dcdad2 p2; bay 3 17 .95 2.6 #dcdad2 d15; hood 1 19 2.7 2.95 #8f9292 d60; open 26.5 39.5 1 2.65; hood 25 41 2.7 3 #8a4a3a d75; louv 50.5 58 1 2.75 #8a745c l2; leaf 58 66 1 2.75 #b08a52 l2 r2; louv 66 73.5 1 2.75 #8a745c l1; hood 49 75 2.8 3.1 #8a4a3a d80; bal 30 41 .1 .82 #3a3431 iron; bal 56 78 .1 .82 #3a3431 iron; louv 80 94 1 2.7 #9a8268 l2; pots 27 72 .98 n4 d12; posts 0 100 .05 3.4 #927a62 n9',
    r: '| band 0 100 -.3 .05 #d8d3c8 p8; band 0 100 .86 .96 #927a62 p6; louv 16 27 1 2.7 #8a745c l2; bal 16 27 .1 .82 #3a3431 iron; louv 47 52 1 2.6 #8a745c l1; posts 0 100 .05 3.4 #927a62 n9' },
  20940: { at: 3, out: [-2.3, -.9, 0, -.9], h: [2.8, 2.55], m: ['block #a5583f', 'planks #e9cdb0'], age: 0.3, roof: 'gable side #7d4a40 13 .8 #d8c8b0', so: '#b8a890', c: ['f-22-122 3.05 2.6 .42 #a5333a #a5333a g', 'f 4.85 .75 .18 #7d5a4c #cdbca4'], y: ['f .15 | pots 2 36 0 n7'],
    f: 'open 1 43 0 2.4 #b5b9b5; iron 1 43 0 2.4 #1f1d1c h; band 21.4 22.4 0 2.4 #1f1d1c p4; open 47 98 .9 2.4 d110 #8a4a38; plant 49 96 .85 n9 spiky s130 | shell 14 38 .7 1.85 #5a3a2a l2; iron 14 38 .7 1.85 #1f1d1c; shell 63 87 .7 1.85 #5a3a2a l2; iron 63 87 .7 1.85 #1f1d1c; band 0 100 .6 .68 #c9b090 p6; band 14 38 .05 .58 #f0ece2 p1; bal 14 38 .05 .58 #1f1d1c iron flat; band 63 87 .05 .58 #f0ece2 p1; bal 63 87 .05 .58 #1f1d1c iron flat; band 0 100 2.1 2.55 #a8a298 plaster' },
  20367: { at: 2, in: [1.2, .6, 0, 0], h: [3.35], m: ['plaster #ece6d8', 'planks #dfae9e'], age: .35, roof: 'gable front #8f7f74 16 .9 #a9cdb8 t26 g', so: '#eeeae0', c: ['f 3.4 .5 .2 #8f7f74 #a9cdb8'], y: ['f 1.15 | wall 0 111 0 1 #e3ddcf; iron 0 111 1 1.35 #b5724a ring; plant 10 96 .55 n14 pink s95', 'r 1.15 | wall -14 100 0 1 #e3ddcf; iron -14 100 1 1.35 #b5724a ring; plant 2 12 0 n1 big; plant 78 92 0 n2 big', 'r 1.7 | tub 30 46 0 .5 #2f8a5b'],
    f: 'pane 4 26 .7 2.6 l3 r3 #6a5a4a; iron 4 26 .7 2.6 #d9d6cc box d30; pane 38 52 .7 2.5 l2 r3 #6a5a4a; iron 38 52 .7 2.5 #d9d6cc h; pane 72 90 .6 2.7 l3 r3 #6a5a4a; iron 72 90 .6 2.7 #d9d6cc h; band 0 100 3.05 3.15 #7a4a3a p3; band 28 34 0 3.05 #f2eee4 p6; band 27.5 34.5 2.25 2.4 #7a4a3a p10; band 58 64 0 3.05 #f2eee4 p6; band 57.5 64.5 2.25 2.4 #7a4a3a p10; band 95 100 0 3.05 #f2eee4 p6; band 94.5 100 2.25 2.4 #7a4a3a p10',
    r: 'pane 44 68 .8 2.35 l2 r3 #6a5a4a; iron 44 68 .75 2.6 #d9d6cc ring h; band 0 100 3.05 3.15 #7a4a3a p3; band 0 8 0 3.05 #f2eee4 p6; band 0 9 2.25 2.4 #7a4a3a p10; band 80 89 0 3.05 #f2eee4 p6; band 79 90 2.25 2.4 #7a4a3a p10' },
  18277: { at: 0, in: [0, 3.6, 0, 0], h: [2.8, 3.4], out: [.25, .25, 0, 0], m: ['plaster #f1ece0', 'planks #6b5544'], age: .05, roof: 'hip #5f3a30 24 1.25 #5a332a t24 g', so: '#5a3f28', c: ['fr 5.75 .75 .2 #5f3a30 #5a332a strut'],
    f: 'leaf 1 12 0 2.4 #8a6438 l4; louv 69 79 .7 2.5 #4a3a2c; leaf 89 97 0 2.1 #7a5230 r4; louv 89 97 2.15 2.6 #4a3a2c; plant 27 33 0 n2 spiky s180; plant 52 57 0 n2 | band 0 100 -.32 .03 #7a4f28 p6; band 0 100 .9 1 #7a5430 p6; bal 3 21 .1 .88 #8a6238; bal 25 43 .1 .88 #8a6238; bal 47 64 .1 .88 #8a6238; band 68 97 .1 .88 #94703f p2; band 98.5 100 0 3.4 #7a4f28 p5; louv 4 10 1 2.6 #7a5430 l1; shell 10 20 1 2.6 #7a5430 l3; shell 25 41 1 2.6 #7a5430 l4; open 47 57 1 2.6; band 50 54 1 2.6 #eeeade p-4; louv 57.5 63 1 2.6 #7a5430 l1; shell 72 78 1 2.7 #7a5430 l1; open 78.5 84 1 2.7; shell 84.5 88 1 2.7 #7a5430 l1; leaf 88.5 94 1 2.7 #8f6636; band 0 100 2.72 2.8 #7a5430 p4; pots 3 63 1 n9 d10; pots 72 94 1 n4 d10',
    r: 'open 10 18 1 1.7; pane 10 18 1 1.7 l2 r1 #4a3a2c | band 0 100 -.32 .03 #7a4f28 p6; band 0 100 .9 1 #7a5430 p6; band 1 99 .1 .88 #94703f p2; band 0 1.5 0 3.4 #7a4f28 p5; shell 8 14 1 2.6 #7a5430 l1; open 14.5 24 1 2.6; shell 24.5 30 1 2.6 #7a5430 l1; shell 36 46 1 2.6 #7a5430 l2; leaf 46.5 53 1 2.6 #8f6636; open 61 74 1 2.5; band 63 68 1 2.5 #eeeade p-4; leaf 81 95 1 2.5 #8f6636 l2; band 0 100 2.72 2.8 #7a5430 p4; ledge 8 95 .92 1 #7a5430 d30; pots 9 54 1 n8 d22; pots 60 94 1 n5 d22', y: ['r .5 | wall 0 100 0 2.2 #7a2f33 sheet; wall 34 40 0 2.25 #a9acac sheet; wall 72 78 0 2.25 #a9acac sheet'] },
};
// the houses beside them, as far as the pictures show them: floors, wall and colour below and above, roof, its colour, which way the ridge runs, shop or not
export const HINTS = {
  18113: '2 plaster #8a3a36 plaster #e0b84e hip #8a3a30', 18119: '2 plaster #d9a893 plaster #d9a893', 18121: '1 plaster - plaster - gable #8a5a4a side', 22239: '3 plaster #6fae86 plaster #6fae86 deck', 22307: '2 stone #a9b09a plaster #a9b09a shed #cfcfc6', 21213: '1 plaster #d9917a plaster #d9917a gable #a0503f', 20971: '3 plaster #b9bf6a plaster #c3c77c deck', 22087: '3 plaster #cf8a5a plaster #d98f4e deck',
  21118: '2 plaster - planks #e8d9a0 shed #b8343c', 21057: '2 plaster #c9632c plaster #dd8534 gable #3f7a80 side', 20950: '2 plaster #b9c77a planks #9a7c5c shed #8a857d', 21037: '2 plaster #e0b48c plaster #d98f86 deck', 21026: '1 plaster #ecd2a2 plaster #ecd2a2 gable #5f8a6a front', 22309: '2 plaster #cf7a3c plaster #c9c5ba', 21205: '3 plaster #9a9a96 plaster #e2e0da deck - side shop', 17951: '1 block #dfb0ab block #dfb0ab - #2f6b4b',
  17953: '2 plaster #dfa9a4 plaster #ecd9c4 hip #3a6b4c', 21298: '1 plaster #9d9280 plaster #9d9280 gable #c0504a side', 17968: '1 plaster #d99a78 plaster #d99a78 shed #c04a42', 21030: '2 block #a39c8f boards #9a9088 gable #8a5a4c side', 20595: '2 plaster #a88a5a planks #e0c67e gable #7a6a5c side', 22040: '3 concrete #b0a894 plaster #e0d3ae deck', 20588: '1 boards #6a4334 boards #6a4334 shed #a9a49a',
  20619: '2 plaster #cfc3a6 plaster #e3d7ba gable #a8433f side', 21955: '3 concrete #cdbf9e concrete #c9bda2 deck - side shop', 20620: '2 plaster #a8e0c0 plaster #a8e0c0 shed #d9c79a', 21943: '2 boards #6e4a3e boards #7a6650 gable #8f867a side', 18270: '3 block #8f887c concrete #8a8378 deck',
};
export function hinted(U) {
  const [, m0, c0, m1, c1, form = '-', roof = '-', way] = HINTS[U.id].split(' '), wood = q => MADE[q] === BOARDS || MADE[q] === PLANKS; U.m0 = MADE[m0]; if (c0 !== '-') U.c0 = hex(c0); U.m1 = MADE[m1]; if (c1 !== '-') U.c1 = hex(c1); else U.c1 = U.c0; U.split = U.floors > 1 ? U.H : 0; U.old = wood(m1); U.raw = false;
  if (form !== '-' && U.R) { U.form = form; U.parapet = form === 'deck' ? U.parapet || .8 : 0; } if (roof !== '-') U.roof = hex(roof); if (way && U.R) U.ridge = !!(U.front.i & 1) === (way === 'side');
}
