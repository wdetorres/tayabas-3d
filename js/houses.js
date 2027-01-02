// The houses of the poblacion as they were seen from the street, one entry a house in data/houses.json (grammar: js/oldhouses.js, more kinds below).
// Openings, painted bands and flat signs are no geometry: they go into one table that the wall shader of js/facade.js reads, so a window has the same
// place, size and colour from any distance. What stands out of a wall is built: roofs, canopies, balconies and awnings always, bars and small things near the camera.
import * as THREE from 'three';
import { W, height, hash, clamp, wall, len, limitsOf } from './world.js';
import { hex, PLAIN, ROOF, GLASS, SIGN, METAL, HOUSE, SHOP, BLANK, PLASTER, BLOCK } from './kit.js';
import { side, gap, street, roadGap, panel, strip, slab, turned, roofOver, mix, cloth, tank, dish, stubs, peak, TAKEN } from './city.js';
import { words, items, HOLE, P, moved, turnBack, each, reveal, pierce, grille, balusters, vents, hood, dormer, solid, fittings, canopy, yards, mend, bush, isOld, underside } from './oldhouses.js';

const DARK = hex('#2a2521'), SLAB = hex('#b5b1a6'), WHITE = hex('#d8d6cc'), STEEL = hex('#8d9090'), LEFT = 1000, SKIN = 9, GOODS = ['#8f8a7d', '#7c4238', '#94794a', '#44586a', '#4f6650', '#a8a294'].map(hex);
export const isSurveyed = id => !!W.houses && id in W.houses;

// ---------- the table: two texels an item, lists start at even numbers so that 16 bits reach 131072 items
export const TABLE = { value: null };
const STRIDE = 2048 * 4;                       // words per row of the RGBA32UI texture
let rows, used, uploaded, seen, progressive;
const KD = { band: 0, trim: 1, pane: 2, shell: 3, jal: 4, louv: 5, leaf: 6, open: 7, shop: 8, roll: 9, fold: 10, show: 11, vent: 12, sign: 13, cloth: 14, prop: 15, grid: 7, gate: 7, fan: 2 };
const INKS = ['#efece0', '#262421', '#b02c24', '#efca45', '#24428a', '#1c6f3f', '#d0b184', '#5a3a26'].map(hex), bits = c => c[0] << 16 | c[1] << 8 | c[2], cm = v => clamp(Math.round(v * 100) + LEFT, 0, 65535);
const light = c => c[0] * .3 + c[1] * .6 + c[2] * .1, far2 = (a, b) => a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0), inkOf = (c, on) => c ? INKS.reduce((p, q, i) => far2(q, c) < far2(INKS[p], c) ? i : p, 0) : light(on) > 120 ? 1 : 0;
const barsOf = q => q.dia || q.lattice || q.block ? 2 : q.ring || q.scroll ? 3 : q.level ? 4 : q.mesh ? 5 : q.solid || q.m === 9 ? 7 : q.slat || q.turned || q.kind === 'bal' && !q.iron ? 6 : q.h ? 1 : 0;
function row(q, U, F, Y, wall) {
  let kd = KD[q.kind], c = q.c[0], [c1, c2] = q.c, w = q.b - q.a, l = q.l, r = q.r, gk = q.bars, gc = q.barc; const h = q.y1 - q.y0, head = q.round || q.kind === 'fan' ? 1 : q.point ? 2 : 0;
  if (q.kind === 'grid' || q.kind === 'gate') { if (q.solid) kd = 10; else { gk = barsOf(q); gc = c; c = c2 || DARK; } }
  c ??= kd === 13 ? WHITE : kd === 9 || kd === 10 ? hex('#9a9c98') : kd === 6 || kd === 15 ? hex('#6a4a36') : kd < 2 ? wall : hex('#cfccc2'); l ??= Math.max(1, Math.round(w / (kd === 2 ? .95 : kd === 6 ? 1 : .65))); r ??= kd === 6 ? 3 : 1;
  const deep = q.d && kd > 6 && kd < 9 ? q.d / 100 : kd === 7 ? .3 : kd === 8 ? .22 : HOLE[q.kind] || 0, art = kd === 13 ? nameOf(U, F, q) | (h > w * 2.2 ? 1 : 0) << 16 | inkOf(c2, c) << 17 : kd === 8 || kd === 11 || kd === 7 && w > 1.2 && h > 1.6 && (U.sv.k === 'shop' || U.sv.k === 'market') ? (INSIDE[U.sv.n] ?? (U.sv.n ? 11 : U.sv.k === 'shop' && hash(U.id, 77) < .6 ? 1 : 8)) << 16 : 0;
  return [cm(q.a) - LEFT | cm(q.b) - LEFT << 16, cm(q.y0 - U.base) | cm(q.y1 - U.base) << 16,
    kd | (q.m ?? U.now) << 5 | Math.min(l, 15) << 9 | Math.min(r, 15) << 13 | head << 17 | (q.cur ? 1 << 19 : 0) | (gk === undefined ? 0 : gk << 20 | 1 << 23) | (q.boxed ? 1 << 24 : 0) | (c2 && kd !== 13 ? 1 << 25 : 0) | (q.see || q.net ? 1 << 26 : 0) | (q.wood || q.stripe ? 1 << 27 : 0) | (kd === 0 && (q.p ?? 0) > 1 && q.b - q.a > .5 ? 1 << 28 : 0),
    bits(c) | Math.min(255, Math.round(deep * 100)) << 24, c2 ? bits(c2) : 0, gc ? bits(gc) : 0, cm((q.g0 ?? q.y0) - U.base) | cm((q.g1 ?? q.y1) - U.base) << 16, art | clamp(Math.round((q.y0 - Y) / .02), 0, 255) << 8].map(v => v >>> 0);
}
function store(list) {
  const key = list.join(), old = seen.get(key); if (old !== undefined) return old;
  if (used / 8 & 1) used += 8;
  const at = used / 8; seen.set(key, at);
  for (const v of list) { rows.set(v, used); used += 8; }
  return at;
}
// Preallocate the addressable range on phones. Once a mesh refers to a row it
// must stay put, including after its plan is evicted or the GL context is lost.
export function resetHouseTexture() {
  uploaded = 0;
  const t = TABLE.value; t.clearUpdateRanges(); t.needsUpdate = true;
}
export function flushHouseTexture() {
  if (!progressive || TABLE.items === used / 8) return;
  TABLE.items = used / 8;
  const t = TABLE.value; t.clearUpdateRanges();
  // Three uploads a range as a single scanline. Do a full upload the first
  // time and after a restore, even if the camera has moved in the meantime.
  if (uploaded) for (let i = uploaded; i < used;) {
    const n = Math.min(STRIDE - i % STRIDE, used - i); t.addUpdateRange(i, n); i += n;
  }
  t.needsUpdate = true;
}

// ---------- signs: invented names of the right trade, numbered as in BOARDS of js/facade.js
const TRADE = { food: [5, 29, 51, 33, 42, 16], bakery: [2, 25], store: [0, 26, 39, 23], drugs: [6], hardware: [1, 48, 43], salon: [4, 12], phone: [19], clothes: [17, 49, 15], office: [53], clinic: [27, 52], dental: [27], bank: [40], gas: [18], school: [14, 55], parts: [10, 24, 32, 3], laundry: [50], water: [7], rice: [9, 18], pawn: [40], fish: [34], meat: [34, 42], fruit: [22], print: [38, 14], photo: [38], gym: [41], hotel: [20], church: [55] };
const INSIDE = { store: 1, hardware: 2, food: 3, fruit: 4, clothes: 5, laundry: 5, parts: 6, gas: 6, rice: 9, fish: 10, meat: 10, bakery: 12, drugs: 7, phone: 7, photo: 7, print: 7 };       // what stands in an open shop, see store() in js/facade.js; every other trade has a bare room with a counter
const nameOf = (U, F, q) => { const l = TRADE[U.sv?.n] || TRADE.store; return l[Math.floor(hash(U.id, Math.round(q.a * 10) + F.i) * l.length)]; };

// ---------- where the walls stand. Outlines are lists of [u, v, key]: u to the right along the main front, v into the house; the key names the wall that starts there
function clip(o, a, b, c, key) {                              // keeps a u + b v <= c
  const out = [], d = o.map(p => p[0] * a + p[1] * b - c); if (d.every(v => v <= 1e-6)) return o;
  o.forEach((p, i) => { const j = (i + 1) % o.length, q = o[j]; if (d[i] <= 0) out.push(p); if (d[i] <= 0 !== d[j] <= 0) { const t = d[i] / (d[i] - d[j]); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, d[i] <= 0 ? key : p[2], d[i] <= 0]); } }); return out;
}
function push(o, by) {                                        // every wall moves out by its own number of metres
  const n = o.length, m = o.map((p, i) => { const q = o[(i + 1) % n], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, a = (q[1] - p[1]) / L, b = (p[0] - q[0]) / L; return [a, b, a * p[0] + b * p[1] + (by[i] || 0)]; });
  return o.map((p, i) => { const [a, b, c] = m[(i + n - 1) % n], [d, e, f] = m[i], D = a * e - b * d; return Math.abs(D) < .05 ? [p[0] + d * (by[i] || 0), p[1] + e * (by[i] || 0), ...p.slice(2)] : [(c * e - b * f) / D, (a * f - c * d) / D, ...p.slice(2)]; });
}
// metres from a point to the nearest carriageway, negative inside it
export function kerb(x, z) { const S = W.seg, B = W.segB, c = B.cell(x, z); let best = 24; if (c >= 0) for (let k = B.start[c]; k < B.start[c + 1]; k++) { const s = B.items[k], o = W.ways[S.way[s]]; if (o.c > 6) continue; const ax = S.ax[s], az = S.az[s], dx = S.bx[s] - ax, dz = S.bz[s] - az, m = best + o.hw; if (x < ax - m && x < ax + dx - m || x > ax + m && x > ax + dx + m || z < az - m && z < az + dz - m || z > az + m && z > az + dz + m) continue; const t = clamp(((x - ax) * dx + (z - az) * dz) / (S.len[s] ** 2), 0, 1); best = Math.min(best, len(x - ax - t * dx, z - az - t * dz) - o.hw); } return best; }
const free = (F, a = 0, b = F.L) => { let m = 9; for (let i = 0, n = Math.max(2, Math.ceil((b - a) / 2)); i <= n; i++) { const u = a + (b - a) * i / n; m = Math.min(m, kerb(F.x + F.tx * u, F.z + F.tz * u)); } return m - .06; };
// how far a wall must move so that it touches the house next door: gaps under .9 m are closed, overlaps up to 1.2 m shared
function meet(F, id) {
  const m = F.L / 2, x = F.x + F.tx * m - F.nx * 1.2, z = F.z + F.tz * m - F.nz * 1.2, B = W.bldB, c = B.cell(x, z); let best = null; if (c < 0) return 0;
  for (let k = B.start[c]; k < B.start[c + 1]; k++) {
    const j = B.items[k], r = W.bld[j]?.rect; if (j === id || !r) continue; const C = Math.cos(r[4]), S = Math.sin(r[4]), dx = x - r[0], dz = z - r[1], u = dx * C + dz * S, v = dz * C - dx * S, du = F.nx * C + F.nz * S, dv = F.nz * C - F.nx * S;
    const [p, q, dp, dq, a, b] = Math.abs(du) > Math.abs(dv) ? [u, v, du, dv, r[2], r[3]] : [v, u, dv, du, r[3], r[2]]; if (Math.abs(dp) < .95) continue; const t = (-a * Math.sign(dp) - p) / dp; if (t < 0 || t > 2.1 || Math.abs(q + dq * t) > b) continue; if (!best || t < best.t) best = { t, j };
  }
  return best ? (best.t - 1.2) * (isSurveyed(best.j) && !isOld(best.j) && !TAKEN.has(best.j) ? .5 : 1) : 0;
}

// the outline from the air holds the eaves: where the walls stand further in, the outline that stops the jeepney moves in with them
function corners(b) {
  if (b.rect) { const [x, z, a, d, t] = b.rect, C = Math.cos(t), D = Math.sin(t); return [[-a, d], [a, d], [a, -d], [-a, -d]].map(([u, v]) => [x + u * C - v * D, z + u * D + v * C]); }
  const g = b.ring, m = g.length, V = []; let s = 0; for (let i = 0, j = m - 2; i < m; j = i, i += 2) s += g[j] * g[i + 1] - g[i] * g[j + 1]; for (let n = 0; n < m; n += 2) { const i = s > 0 ? m - 2 - n : n, k = s > 0 ? (i + 2) % m : i; V.push([g[k], g[k + 1], k]); } return V;
}
function settle(b, parts, id) {
  const by = [0, 1, 2, 3].map(i => Math.min(...parts.map(S => S.in?.[i] || 0))), at = +(parts[0].at || 'f0').slice(1) || 0; if (!b.rect) by.fill(0, 1); if (!by.some(v => v > 0)) return;
  if (b.rect) {
    const r = b.rect, [f, e, k, l] = [0, 1, 2, 3].map(i => by[(i - at + 4) % 4]), C = Math.cos(r[4]), D = Math.sin(r[4]), u = (l - e) / 2, v = (k - f) / 2; r[0] += u * C - v * D; r[1] += u * D + v * C; r[2] -= (l + e) / 2; r[3] -= (f + k) / 2;
    const q = corners(b); [3, 2, 1, 0].forEach((j, i) => { b.ring[2 * i] = q[j][0]; b.ring[2 * i + 1] = q[j][1]; });
  } else { const V = corners(b); for (const [x, z, k] of push(V, V.map((_, i) => i === at ? by[0] : 0))) { b.ring[k] = x; b.ring[k + 1] = z; } }
  limitsOf(id);
  for (const S of parts) if (S.in) S.in = S.in.map((v, i) => v - by[i]);
}
const made = new Map(), DEEP = ['open', 'shop', 'grid', 'gate'], LEVEL = [...DEEP, 'leaf', 'louv', 'roll', 'fold', 'iron', 'stall'];
export function surveyPlans(b, id) {
  let l = made.get(id);
  if (!l) {
    l = W.houses[id].map((S, part, all) => plan(b, id, S, part, all));
    // Shells keep their own vertices. Keep only a neighbourhood of plans for
    // close-up work, shop fronts and door/fence queries on memory-limited phones.
    if (progressive && made.size >= 1024) made.delete(made.keys().next().value);
    made.set(id, l);
  } else if (progressive) { made.delete(id); made.set(id, l); }     // asked for again: it stays longest, or a street would work out its own houses anew
  return l;
}
function plan(b, id, S, part, all) {
  // the whole footprint, seen from its main front
  let V = corners(b).map(p => p.slice(0, 2)); const at = +(S.at || all[0].at || 'f0').slice(1) || 0; V = V.map((_, i) => V[(i + at) % V.length]); const A = side(...V[0], ...V[1]), far = (u, v) => [A.x + A.tx * u - A.nx * v, A.z + A.tz * u - A.nz * v];
  let o = V.map(([x, z]) => [(x - A.x) * A.tx + (z - A.z) * A.tz, -(x - A.x) * A.nx - (z - A.z) * A.nz]); const L = A.L, D = Math.max(...o.map(p => p[1]));
  if (b.rect) o.forEach((p, i) => p.push('frbl'[i])); else { const best = {}; o.forEach((p, i) => { const q = o[(i + 1) % o.length], a = q[0] - p[0], c = q[1] - p[1], l = Math.hypot(a, c), k = c / l > .7 ? 'r' : c / l < -.7 ? 'l' : a < 0 ? 'b' : ''; p.push(''); if (i && k && l > (best[k]?.l || 0)) best[k] = { l, p }; }); o[0][2] = 'f'; for (const k in best) best[k].p[2] = k; }
  if (S.s) { if (S.s[0] > 0) o = clip(o, -1, 0, -L * S.s[0] / 100, 'l'); if (S.s[1] < 100) o = clip(o, 1, 0, L * S.s[1] / 100, 'r'); } if (S.d) { if (S.d[0] > 0) o = clip(o, 0, -1, -D * S.d[0] / 100, 'f'); if (S.d[1] < 100) o = clip(o, 0, 1, D * S.d[1] / 100, 'b'); }
  const own = (g, k) => g?.['frbl'.indexOf(k)] || 0, wallsOf = o => o.map((p, i) => Object.assign(side(...far(p[0], p[1]), ...far(...o[(i + 1) % o.length].slice(0, 2))), { key: p[2], i: i & 3, inner: !!p[3] })), index = o.findIndex(p => p[2] === 'f'); o = o.map((_, i) => o[(i + index) % o.length]);
  o = push(o, o.map(p => -own(S.in, p[2]))); o = push(o, wallsOf(o).map((F, i) => (F.inner || F.key === 'f' || own(S.in, F.key) > .3 ? 0 : meet(F, id)) - clamp(.06 - free(F), 0, F.inner ? 0 : 2)));
  for (const [k, c] of [['x', S.cut?.[0]], ['z', S.cut?.[1]]]) if (c > .2) { const i = k === 'x' ? 0 : 1, n = o.length, p = o[i], q = o[(i + n - 1) % n], r = o[(i + 1) % n], to = (e, m) => { const l = Math.hypot(e[0] - p[0], e[1] - p[1]) || 1; return [p[0] + (e[0] - p[0]) * Math.min(m / l, .8), p[1] + (e[1] - p[1]) * Math.min(m / l, .8)]; }; const a = [...to(q, c), k], d = [...to(r, c), p[2], p[3]]; if (i) o.splice(i, 1, a, d); else { o[0] = d; o.push(a); } }
  const low = wallsOf(o), F = low[0], measure = walls => { for (const F of walls) { const m = F.L / 2, mx = F.x + F.tx * m, mz = F.z + F.tz * m, g = [height(F.x, F.z), height(F.x + F.tx * F.L, F.z + F.tz * F.L)], w = street(mx, mz), dx = w ? w.x - mx : 0, dz = w ? w.z - mz : 0; F.nb = Math.max(1, Math.round(F.L / 2.8)); F.free = F.inner ? 0 : gap(mx + F.nx * .1, mz + F.nz * .1, F.nx, F.nz, id, 1.5); F.g = height(mx + F.nx * .4, mz + F.nz * .4); F.lo = Math.min(F.g, ...g); F.hi = Math.min(Math.max(F.g, ...g), F.g + .8); F.clear = free(F); if (w && F.free > .4 && dx * F.nx + dz * F.nz > .5 * Math.hypot(dx, dz)) { F.road = roadGap(F, w); F.front = true; } } return walls; };
  measure(low); F.front = true; F.road ??= 4;
  const hs = S.h?.length ? S.h : [2.9], floors = hs.length, h = hs.reduce((p, q) => p + q, 0), M = (S.m?.length ? S.m : ['plaster #cfcabd']).map(words).map(q => [WORD[q.kind] ?? 0, q.c[0] || hex('#cfcabd')]), base = F.hi + (S.k === 'shop' ? .05 : .1) + (S.st || 0), wide = S.out && floors > 1;
  const up = wide ? measure(wallsOf(push(o, o.map((p, i) => { const e = own(S.out, p[2]) || (p[2] === 'x' ? Math.max(own(S.out, 'f'), own(S.out, 'l')) * .7 : p[2] === 'z' ? Math.max(own(S.out, 'f'), own(S.out, 'r')) * .7 : 0); return low[i].inner ? 0 : Math.min(e, low[i].free < 1.5 ? low[i].free : 9, base + hs[0] - low[i].g > 4.4 ? 9 : Math.max(0, low[i].clear - .1)); })))) : low;
  const seed = (id * 8 + part) * 40503 >>> 4 & 16383, roof = words(S.roof || ['gable side #704144', 'gable side #76644b', 'hip #4d6c92', 'gable side #8a4a37'][seed & 3]), age = S.age ?? .5, keyed = l => Object.fromEntries(l.filter(F => F.key).map(F => [F.key, F]));
  const U = { sv: S, spec: { c: [], y: S.y }, id, part, seed, kind: S.k === 'shop' || S.k === 'market' ? SHOP : HOUSE, zone: 0, floors, low: keyed(low), up: keyed(up), lows: low, ups: up, walls: low, front: F, H: hs[0], hs, m: M, age, base, high: h, top: base + h, skirt: 0, porch: 0, parapet: 0, hut: false, lo: Math.min(...low.map(f => f.lo)), roofer: roof, extras: (S.x || []).map(words), trim: S.t && hex(S.t), roofAge: clamp(age * .9, .1, .95), over: .5 };
  const plain = m => m > 7 ? m === 10 || m === 11 ? BLOCK : PLASTER : m; [U.m0, U.c0] = M[0]; [U.m1, U.c1] = M[Math.min(floors + 1, M.length) - 1]; U.m1 = plain(U.m1); U.x = low.reduce((s, f) => s + f.x, 0) / low.length; U.z = low.reduce((s, f) => s + f.z, 0) / low.length; U.depth = Math.max(...o.map(p => p[1])) - Math.min(...o.map(p => p[1]));
  roofPlan(U, S, roof, up, far); sheets(U, S); lists(U, S); corner(U); mend(U); U.fences = fences(U); return U;
}
const WORD = { plaster: 0, concrete: 1, block: 2, boards: 3, planks: 4, sheet: 5, woven: 6, stone: 7, tiles: 8, glass: 9, brick: 10, split: 11, chip: 12 };

// the roof: a rectangle around the upper walls, how far the sheets pass each wall, and which walls end lower because of the slope
function roofPlan(U, S, q, up, far) {
  const A = U.front, loc = up.map(f => [(f.x - A.x) * A.tx + (f.z - A.z) * A.tz, -(f.x - A.x) * A.nx - (f.z - A.z) * A.nz]), us = loc.map(p => p[0]), vs = loc.map(p => p[1]), [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)]; let area = 0; loc.forEach((p, i) => { const r = loc[(i + 1) % loc.length]; area += p[0] * r[1] - r[0] * p[1]; });
  const at = (u, v) => [A.x + A.tx * u - A.nx * v, A.z + A.tz * u - A.nz * v], [x, z] = at((u0 + u1) / 2, (v0 + v1) / 2), t = Math.atan2(A.tz, A.tx), square = Math.abs(area) / 2 > .9 * (u1 - u0) * (v1 - v0); U.R = [x, z, (u1 - u0) / 2, (v1 - v0) / 2, t];
  let form = q.kind === 'gable' || q.kind === 'both' || q.kind === 'hip' || q.kind === 'shed' || q.kind === 'deck' || q.kind === 'parapet' || q.kind === 'none' ? q.kind : 'gable'; if (S.state === 'ruin' && !S.roof) form = 'none'; if (q.vault) form = 'vault'; if (!square && form !== 'deck' && form !== 'parapet' && form !== 'none') form = (U.apex = peak(up)) ? 'tent' : 'parapet';
  U.form = form; U.roof = q.c[0] || (form === 'deck' ? hex('#8f8c84') : hex('#8f8a80')); U.roof.bare = +(Math.max(...U.roof) - Math.min(...U.roof) < 16); U.wallTop = S.par ?? (form === 'deck' ? .12 : form === 'parapet' ? .5 : 0); const [ang, over = .45] = q.v; U.slope = Math.tan((ang || (form === 'shed' ? 9 : 17)) * Math.PI / 180); U.deep = q.t ? q.t / 100 : .17;
  const q4 = [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)], four = q4.map((p, i) => Object.assign(side(...p, ...q4[(i + 1) & 3]), { i })), like = [up[0], ...'rbl'.split('').map(k => U.up[k])]; four.forEach((f, i) => { const w = like[i]; f.free = w ? w.free : 0; f.road = w?.road; f.front = !i; const e = U.wallTop > .15 ? .05 : over; f.eave = f.free < .5 ? .03 : f.free < 1.5 ? clamp(f.free * .45, .04, e) : U.base + U.high - e * U.slope - .3 - (w?.g ?? 0) > 4.2 ? e : clamp((w?.clear ?? 1) - .02, .04, e); });
  if (square && U.high < 5) for (const i of [0, 1, 2, 3]) for (let k = 0; k < 8; k++) {   // a roof corner that a slanting wall leaves over the road
    const a = four[(i + 3) & 3], b = four[i], u = [u0 - four[3].eave, u1 + four[1].eave], v = [v0 - four[0].eave, v1 + four[2].eave], p = at(u[+(i === 1 || i === 2)], v[+(i > 1)]); if (kerb(p[0], p[1]) > .02 || Math.max(a.eave, b.eave) <= .03) break; for (const f of [a, b]) f.eave = Math.max(.03, f.eave - .1);
  }
  const e = four.map(f => f.eave), most = Math.max(...e), round = form === 'hip' || form === 'both'; U.share = (q.f && form !== 'gable' ? q.f : 0) / 100; const dip = (i, v) => { if (like[i]) like[i].dip = v; };
  if (round) { four.forEach((f, i) => { f.eave = most; dip(i, (most - e[i]) * U.slope); }); const R = U.R, C = Math.cos(t), D = Math.sin(t), g = i => e[i] - most, p = (g(1) - g(3)) / 2, w = (g(0) - g(2)) / 2; U.Rr = [x + p * C - w * D, z + p * D + w * C, R[2] + (g(1) + g(3)) / 2, R[3] + (g(0) + g(2)) / 2, t]; }
  if (form === 'shed') { U.rise = Math.min((v1 - v0) * U.slope, q.f === true && q.slope ? 2.2 : Math.min(1.5, U.hs[U.floors - 1] * .45)); U.down = !(q.slope && q.f === true); if (U.down) for (const i of [1, 2, 3]) dip(i, U.rise); }
  const gut = U.extras.find(v => v.kind === 'gutter'); U.gutter = q.g || gut ? gut?.c[0] || U.trim || WHITE : null; U.ridge = q.front ? true : q.side ? false : U.R[3] > U.R[2] * 1.15; U.many = Math.max(1, Math.min(q.n || 1, 8));
  U.cover = { ...U, R: U.Rr || U.R, walls: four, front: four[0], m1: U.m1 }; if (U.many > 1) U.cover = Array.from({ length: U.many }, (_, i) => { const [x, z, a, b, t] = U.R, w = a / U.many, m = (2 * i + 1) * w - a, C = Math.cos(t), D = Math.sin(t); return { ...U, front: four[0], ridge: true, R: [x + m * C, z + m * D, w, b, t], walls: four.map((f, j) => ({ ...f, eave: j === 1 && i < U.many - 1 || j === 3 && i ? .01 : f.eave })) }; });
  U.cover = [U.cover].flat(); for (const c of U.cover) c.parapet = 0;
}
// sheet roofs and slabs over the pavement: each keeps clear of the carriageway unless it hangs above 4.2 m
function sheets(U, S) {
  U.slabs = []; for (const [i, q] of U.extras.entries()) { if (q.kind !== 'skirt') continue; const text = S.x[i].trim().split(/\s+/).slice(1), [y, d = .9, drop = .25] = q.v, set = U.floors > 1 && y > U.H + .1 ? U.up : U.low;
    const runs = [...text[0].matchAll(/([frblxz])(?:(-?\d+)-(\d+))?/g)].map(([s, k, a = 0, b = 100]) => { const F = set[k]; return F && { s, F, a: F.L * a / 100, b: F.L * b / 100, d: Math.min(d, U.base + y - drop - .2 - F.g > 4.2 ? 9 : free(F, F.L * a / 100 - .1, F.L * b / 100 + .1)) }; }).filter(r => r && r.d > .15), low = U.base + y - drop - .2 - Math.min(...runs.map(r => r.F.g)) < 4.2; let least = Math.min(...runs.map(r => r.d)); while (runs.length > 1 && low && least > .2 && runs.some(({ F, a, b }) => [[a, -1], [b, 1]].some(([u, s]) => { const p = P(F, u + s * least, 0, least); return (s < 0 ? a < .01 : b > F.L - .01) && F.free > .9 && kerb(p[0], p[2]) < .06; }))) least -= .1;
    const join = least > d * .6 || least < Math.min(...runs.map(r => r.d));
    if (q.post) for (const r of runs) U.slabs.push({ ...r, post: true, y0: U.base + y - drop - .1, y1: U.base + y, c: q.c[1] || STEEL });
    if (q.deck) for (const r of runs) U.slabs.push({ ...r, y0: U.base + y - Math.max(.12, Math.min(drop, .3)), y1: U.base + y, c: q.c[0] || SLAB }); else for (const part of join ? [runs] : runs.map(r => [r])) if (part.length) U.spec.c.push([part.map(r => r.s).join(''), y, (join ? least : part[0].d).toFixed(2), ...text.slice(3)].join(' ')); }
}
// everything of a house that hangs out over the ground, as wall, metres, from, to
export const hangs = (U, hit) => U.cover.some(c => c.walls.some(f => hit(f, f.eave))) || U.slabs.some(s => hit(s.F, s.d, s.a, s.b)) || U.spec.c.some(c => runsOf(U, c).some(r => hit(r.F, r.d, r.a, r.b))) || [...U.lows, ...U.ups].some(F => F.sheet.some(s => s.solids.some(q => q.kind !== 'band' && hit(F, q.kind === 'balc' ? reachOf(U, F, q) : (q.d || 50) / 100, q.a, q.b)))) || U.ups !== U.lows && U.ups.some(F => hit(F, .15));
const runsOf = (U, c) => { const q = words(c), set = U.floors > 1 && q.v[0] > U.H + .1 ? U.up : U.low; return [...q.kind.matchAll(/([frblxz])(?:(-?\d+)-(\d+))?/g)].map(([, k, a = 0, b = 100]) => ({ k, F: set[k], a: set[k]?.L * a / 100, b: set[k]?.L * b / 100, d: q.v[1] })).filter(r => r.F); };
// reads the items of every wall and writes them into the table
const spread = s => s.split(';').flatMap(p => { const [first, ...more] = p.split('+'), n = first.trim().split(/\s+/); return [first, ...more.map(m => { const [k, ...rest] = m.trim().split(/\s+/); return [k, ...n.slice(1, 5), ...rest].join(' '); })]; }).join(';');
function lists(U, S) {
  let Y = U.base; U.hs.forEach((h, fl) => { for (const F of fl ? U.ups : U.lows) {
    const [m, col] = U.m[Math.min(fl, U.m.length - 1)], last = fl === U.floors - 1, own = !!F.key && S.w?.[F.key] !== undefined, dip = last && F.dip || 0; U.now = m; let text = own ? S.w[F.key][fl] || '' : '';
    if (!own && F.free > .5 && (S.state === 'works' || !fl && S.k === 'open')) { const n = Math.max(1, Math.round(F.L / 3.2)); text = Array.from({ length: n }, (_, i) => `open ${(i + .06) * 100 / n} ${(i + .94) * 100 / n} 0 ${h - .35} d60`).join(';'); }
    const blank = own || F.free < .5 || F.L < 1.5 || S.k === 'wall' || S.state === 'ruin' || !!text, all = text ? items(spread(text), F, Y, h, dip) : [], band = !fl && S.base ? [{ kind: 'band', a: 0, b: F.L, y0: Y - 3, y1: Y + (S.bh || .5), c: [hex(S.base)], v: [], p: 2 }] : [];
    if (!fl && F.clear > .2) {                                 // on a slope a door moves down to the pavement and an opening is cut down to it
      const same = (p, q) => Math.abs(p.a - q.a) < .1 && Math.abs(p.b - q.b) < .1, low = all.filter(q => LEVEL.includes(q.kind) && q.y0 < Y + .15 && !(q.o < -20) && !all.some(p => p.a < q.b && p.b > q.a && (p.kind === 'steps' || p.o < -20))).map(q => { const [x, , z] = P(F, (q.a + q.b) / 2, 0, .25); return [q, height(x, z) + .04 - q.y0, all.some(p => (p.kind === 'leaf' || p.kind === 'louv') && same(p, q))]; });
      for (const [q, by, door] of low) if (Math.abs(by) > .1 && Math.abs(by) < 1.3) { q.y0 += by; if (door) q.y1 = Math.min(q.y1 + by, Y + h - .1); }
    }
    const top = Y + h + (last ? U.wallTop - dip : 0), rise = u => last && U.form === 'gable' && U.ridge === (F.key === 'f' || F.key === 'b') ? Math.max(0, Math.min(u % (F.L / U.many), F.L / U.many - u % (F.L / U.many)) * U.slope - .12) : 0;
    for (let i = all.length; i--;) {                          // nothing sticks out above the roof: it moves down, in a gable it gets smaller too
      const q = all[i];
      if (q.kind === 'posts' && U.roofer.shade && q.y0 >= U.top && q.y1 <= U.top + U.roofer.y) continue;
      if (!last || q.y1 <= top + .03 || q.kind === 'band' || q.kind === 'sign' || q.kind === 'blade') continue; if (['balc', 'pots', 'rail'].includes(q.kind)) { if (U.form !== 'deck' && U.form !== 'parapet') all.splice(i, 1); continue; }
      const m = (q.a + q.b) / 2, w = (q.b - q.a) / 2; let s = 1; while (s > .4 && q.y1 > top + Math.min(rise(m - w * s), rise(m + w * s))) s -= .1; q.a = m - w * s; q.b = m + w * s; const by = q.y1 - Math.max(top - .05, top + Math.min(rise(q.a), rise(q.b))); if (by > 0) { q.y1 -= by; q.y0 -= by * .6; if (q.y1 - q.y0 < .15) all.splice(i, 1); }
    }
    for (const q of all) if (q.kind === 'sign') for (const c of U.spec.c) {  // a board that a canopy would cut stands on it, or under it where the wall ends
      const y = U.base + words(c).v[0]; if (y > q.y0 + .04 && y < q.y1 - .04 && runsOf(U, c).some(r => r.F === F && r.d > (q.p || 0) / 100 + .1 && r.a < q.b - .1 && r.b > q.a + .1)) { const H = Math.min(q.y1 - q.y0, 1); if (last && y + H > top + .4 && y - q.y0 > .25) q.y1 = y - .05; else { q.y0 = y + .02; q.y1 = y + H; } }
    }
    const G = !fl && F.key && U.floors > 1 && U.up[F.key], next = G && S.w?.[F.key]?.[1] || ''; if (next.includes('balc')) for (const b of items(spread(next), G, Y + h, U.hs[1], 0)) if (b.kind === 'balc' && b.d > 12) {  // and one that a balcony would hide hangs on its front
      const x = G.x - F.x, z = G.z - F.z, l = x * F.tx + z * F.tz + b.a, r = l + b.b - b.a, out = (x * F.nx + z * F.nz) * 100 + b.d;
      for (const q of all) if (q.kind === 'sign' && q.y1 > b.y0 + .04 && q.y0 < b.y1 && Math.min(q.b, r) - Math.max(q.a, l) > .15 && out > (q.p || 6) + 10) { const H = Math.min(q.y1 - q.y0, .9), w = Math.min(q.b - q.a, r - l); q.a = Math.min(Math.max(q.a, l), r - w); q.b = q.a + w; q.y0 = b.y0; q.y1 = b.y0 + H; q.p = out + 9; }
    }
    const deep = all.filter(q => DEEP.includes(q.kind) && q.cut && (q.d >= 90 || all.some(p => p !== q && p.o < -20 && p.a > q.a - .1 && p.b < q.b + .1 && p.y1 < q.y1 + .1))); for (const q of deep) { q.deep = Math.min(Math.max(q.d || 0, ...all.map(p => p.a > q.a - .1 && p.b < q.b + .1 ? -(p.o || 0) : 0), 60) / 100, U.depth * .6); q.back = all.filter(p => p.o < -20 && p.a > q.a - .1 && p.b < q.b + .1); for (const p of q.back) p.inside = q; }
    for (const q of all) if (q.kind === 'balc') q.inset = deep.some(p => q.a > p.a - .2 && q.b < p.b + .2 && q.y1 > p.y0 && q.y0 < p.y1) ? -.04 : .05;
    for (const q of all) if (q.kind === 'iron' || q.kind === 'bal' || q.kind === 'balc' && !(q.d > 0)) { const p = all.find(p => p !== q && KD[p.kind] > 1 && KD[p.kind] < 13 && !deep.includes(p) && !p.inside === !q.inside && Math.abs(p.a - q.a) < .16 && Math.abs(p.b - q.b) < .16 && q.y0 > p.y0 - .2 && q.y1 < p.y1 + .2); if (p) { p.bars = barsOf(q); p.barc = q.c[0] || DARK; p.g0 = q.y0; p.g1 = q.y1; q.merged = true; if (q.box || q.belly) p.boxed = true; } }
    const out = q => q.kind === 'band' && ((q.p ?? 0) >= 8 || q.round), drawn = q => q.kind in KD && !deep.includes(q) && !out(q), over = q => q.y1 > top + .03 && q.kind !== 'band', write = l => ({ at: l.length ? store(l.map(q => row(q, U, F, Y, col))) : 0, n: l.length });
    const main = write([...band, ...all.filter(q => drawn(q) && !q.inside && !over(q))].slice(0, 120)); for (const q of deep) q.list = write(q.back.filter(drawn)); const high = all.filter(q => drawn(q) && over(q)); for (const q of high) q.list = write([q]);
    (F.sheet ??= [])[fl] = { ...main, own: blank || band.length > 0 && F.free < .5, all, deep, high, solids: all.filter(q => out(q) || ['hood', 'awn', 'dormer', 'balc', 'bay'].includes(q.kind)), Y, h, top, m, col };
  } Y += h; });
}
// a garden wall that ends at a corner of the house runs on to the wall of the next side, or turns back to the house: no panel stands alone
function corner(U) {
  const WALLS = /^(wall|iron|bam|rail|gate) /, lines = (U.spec.y || []).map(s => { const [head, list] = s.split('|'), [key, far] = head.trim().split(/\s+/), E = U.low[key]; return { key, E, out: E ? Math.min(+far || 0, E.clear - .1) : 0, q: (list || '').split(';').map(t => t.trim()).filter(t => WALLS.test(t)) }; }).filter(l => l.out > .5), more = [];
  const at = (l, end) => l.q.filter(t => { const v = words(t).v; return end ? v[1] > 97 : v[0] < 3; });
  for (const { key, E, out, q: all } of lines) for (const end of [0, 1]) {
    const q = at({ q: all }, end), i = U.lows.indexOf(E), n = U.lows.length; if (!q.some(t => !(words(t).v[2] > .3)) || U.lows[(i + (end ? 1 : n - 1)) % n].inner) continue;
    const F = moved(E, out), m = lines.find(l => l.key === 'frbl'['frbl'.indexOf(key) + (end ? 1 : 3) & 3] && at(l, 1 - end).length && (l.E.nx * E.tx + l.E.nz * E.tz) * (end ? 1 : -1) > .97), G = m ? { ...moved(F, 0), L: m.out } : turned(F, end ? E.L - .08 : .08, end ? 0 : -out, end ? 1 : -1); G.clear = 1;
    if (m) { const u = end ? E.L : -m.out; G.x += F.tx * u; G.z += F.tz * u; } else { G.L = out; G.house = end; }
    const near = wall(...P(G, G.L / 2, 0, 0).filter((_, j) => j !== 1), false); if (near.d < .1 && near.i !== U.id || m && [0, .5, 1].some(t => kerb(G.x + G.tx * t * G.L, G.z + G.tz * t * G.L) < .12)) continue;
    const id = 'c' + more.length; U.low[id] = G; more.push(`${id} 0 | ` + q.map(t => { const [kind, , , y0, y1, ...w] = t.split(/\s+/); return kind === 'gate' ? `wall 0 100 0 ${Math.min(y1, 1.6)} #${U.c0.map(v => v.toString(16).padStart(2, '0')).join('')}` : [kind, 0, 100, y0, y1, ...w].join(' '); }).join('; '));
  }
  if (more.length) U.spec.y = [...U.spec.y, ...more];
}
// garden walls that stop a car
function fences(U) {
  const out = []; for (const s of U.spec.y || []) { const [head, list] = s.split('|'), [key, far] = head.trim().split(/\s+/), E = U.low[key] ?? U.bends[key]; if (!(E?.clear > .22)) continue; const F = moved(E, Math.min(+far || 0, E.clear - .1)); for (const q of (list || '').split(';').filter(t => t.trim()).map(words)) if (['wall', 'iron', 'gate', 'bam', 'rail'].includes(q.kind) && (q.v[2] || 0) < 1.3) each(Math.max(E.house === 0 ? .25 : 0, q.v[0] / 100 * F.L), Math.min(F.L - (E.house === 1 ? .25 : 0), q.v[1] / 100 * F.L), 1.5, (u, v) => { const a = P(F, u, 0, 0), b = P(F, v, 0, 0); if (v - u > .3) out.push([a[0], a[2], b[0], b[2], .1]); }); } return out;
}

// ---------- drawing: what is always there
const skin = (k, U, m, age = U.age) => k.look(m, age, (U.seed >> 8) / 31.875 + .005, (U.seed & 255) / 31.875 + .005, U.high + U.wallTop), face = (k, U, F, u0, u1, y0, y1, n, col, list) => panel(k, F, u0, u1, y0, y1, n, col, SKIN + 16 * (list?.n || 0), (list?.at || 0) / 2, u0, u1, y0 - U.base, y1 - U.base);
const boxed = (k, U, F, u0, u1, y0, y1, n, m, col) => { skin(k, U, m); face(k, U, F, u0, u1, y0, y1, n, col); for (const G of [turned(F, u1, n, 1), turned(F, u0, 0, -1)]) face(k, U, G, 0, n, y0, y1, 0, col); k.look(1, U.age); strip(k, F, u0, u1, y1, n, y1 + 1e-3, 0, col, PLAIN); strip(k, F, u0, u1, y0, 0, y0 + 1e-3, n, mix(col, DARK, .3), PLAIN); };
// the line a balcony rail follows, as short walls that look outwards
function rails(F, q, d) {
  let pts;
  if (d <= .1) pts = [[q.a, q.inset], [q.b, q.inset]];
  else if (q.round && q.corner) {   // straight front with just the right-hand return rounded
    const r = Math.min(d * .65, (q.b - q.a) / 2);
    pts = [[q.a, 0], [q.a, d]];
    for (let i = 0; i <= 5; i++) {
      const t = i * Math.PI / 10;
      pts.push([q.b - r + r * Math.sin(t), d - r + r * Math.cos(t)]);
    }
    pts.push([q.b, 0]);
  } else if (q.round) pts = Array.from({ length: 7 }, (_, i) => { const t = Math.PI * (1 - i / 6); return [(q.a + q.b) / 2 + Math.cos(t) * (q.b - q.a) / 2, .02 + d * Math.sin(t) ** .6]; });
  else pts = [[q.a, 0], [q.a, d], [q.b, d], [q.b, 0]];
  return pts.slice(1).map((p, i) => side(...[pts[i], p].flatMap(([u, n]) => { const v = P(F, u, 0, n); return [v[0], v[2]]; }))).filter(G => G.L > .05);
}
const reachOf = (U, F, q) => { const d = (q.d || 0) / 100; return d && q.y0 - .2 - F.g < 4.2 ? Math.min(d, Math.max(0, free(F, q.a, q.b))) : d; };
// A level rail can stand on a low masonry parapet. The slab, parapet and rail
// follow the same outline, including where the kerb limits the projection.
const parapetHeight = q => q.level && q.p > 0 ? Math.min(q.p / 100, q.y1 - q.y0) : 0;
function balcony(k, U, F, q, c) {
  const d = reachOf(U, F, q), slabCol = q.c[1] || U.trim || SLAB;
  const h = parapetHeight(q), solid = h || q.solid || q.m !== undefined && q.m !== 9;
  const walls = q.round || solid ? rails(F, q, d) : null;
  if (d > .1) {
    k.look(1, U.age);
    if (q.round) {
      const end = walls.at(-1), ring = walls.flatMap(f => [f.x, f.z]).concat(end.x + end.tx * end.L, end.z + end.tz * end.L);
      k.cap(ring, q.y0, slabCol);
      k.cap(ring, q.y0 - .12, mix(slabCol, DARK, .2));
      for (const f of walls) panel(k, f, 0, f.L, q.y0 - .12, q.y0, 0, slabCol);
    } else slab(k, F, q.a, q.b, q.y0 - .12, q.y0, 0, d, slabCol);
  }
  if (!solid) return;
  const top = h ? q.y0 + h : q.y1, wall = h ? slabCol : c;
  for (const f of walls) {
    skin(k, U, q.m ?? 0);
    face(k, U, f, 0, f.L, q.y0, top, 0, wall);
    face(k, U, turnBack(moved(f, -.09)), 0, f.L, q.y0, top, 0, wall);
    k.look(1, U.age);
    if (h && q.c[2]) slab(k, f, -.01, f.L + .01, top - .06, top + .02, -.105, .02, q.c[2]);
    else strip(k, f, 0, f.L, top, 0, top + 1e-3, -.09, mix(wall, WHITE, .2), PLAIN);
  }
}
export function surveyShell(k, U) {
  const S = U.sv; for (let fl = 0; fl < U.floors; fl++) for (const F of fl ? U.ups : U.lows) {
    const s = F.sheet[fl], foot = fl ? s.Y : Math.min(F.lo - 1, U.base - .3), { m, col } = s; if (F.L < .05) continue;
    if (s.own) pierce(0, F.L, foot, s.top, s.deep, (a, b, y0, y1) => { skin(k, U, m); face(k, U, F, a, b, y0, y1, 0, col, s); });
    else { const w = F.L / F.nb, p = m > 7 ? m > 9 && m < 12 ? BLOCK : PLASTER : m; k.look(p, U.age, w, U.H, U.high); panel(k, F, 0, F.L, foot, s.top, 0, col, HOUSE + 16 * 63, U.seed * 4 + F.i, 0, F.nb, foot - U.base, s.top - U.base); }
    for (const q of s.deep) { const c = q.c[0] && q.kind !== 'grid' && q.kind !== 'gate' ? q.c[0] : mix(col, DARK, .12); reveal(k, F, q, q.deep, c, hex('#8d8a82')); skin(k, U, PLASTER, U.age * .6); face(k, U, F, q.a, q.b, q.y0, q.y1, -q.deep, c, q.list); }
    for (const q of s.high) { skin(k, U, m); face(k, U, F, q.a, q.b, q.y0, q.y1, .025, col, q.list); }
    for (const q of s.solids) {
      const c = q.c[0] || U.trim || col;
      if (q.kind === 'band') {
        const e = Math.min((q.p ?? 12) / 100, Math.max(.05, F.clear));
        if (q.round && q.b - q.a < 1.2) {
          const p = P(F, (q.a + q.b) / 2, 0, e / 2);
          k.look(q.m ?? 0, U.age, 3, 3, 0);
          k.cyl(p[0], p[2], fl ? q.y0 : q.y0 - .4, q.y1, (q.b - q.a) / 2, (q.b - q.a) / 2, c, 10);
        } else {
          // Carry foundation bands down the slope unless that would cover a lower window.
          const extend = !fl && q.y0 < s.Y + .05 && !s.all.some(p => p.cut && p.y1 < q.y0 && p.a < q.b && p.b > q.a);
          boxed(k, U, F, q.a, q.b, extend ? foot : q.y0, q.y1, e, q.m ?? m, c);
        }
      }
      else if (q.kind === 'balc') balcony(k, U, F, q, c);
      else if (q.kind === 'dormer') { q.c[0] ??= U.roof; dormer(k, U, F, q); } else if (q.kind === 'bay') solid(k, U, F, q, col);
      else { const d = Math.min((q.d || 50) / 100, q.y0 - F.g > 4.2 ? 9 : F.clear); if (d > .12) hood(k, F, { ...q, at: 0, d: d * 100 }, c); }
    }
  }
  if (U.ups !== U.lows) { const ring = w => w.flatMap(f => [f.x, f.z]), y = U.base + U.H; k.look(1, .8); k.cap(ring(U.lows), y - .01, SLAB); k.cap(ring(U.ups), y - .02, S.so ? hex(S.so) : mix(U.c1, DARK, .25)); }
  for (const b of U.slabs) if (!b.post) { k.look(1, U.age); slab(k, b.F, b.a, b.b, b.y0, b.y1, 0, b.d, b.c); }
  const from = k.n; roofs(k, U, false); if (S.so) underside(k, U, from, hex(S.so)); for (const c of U.spec.c) canopy(k, U, c, false); yards(k, U, false);
}
function roofs(k, U, near) {
  const q = U.roofer, { form } = U, ring = U.ups.flatMap(f => [f.x, f.z]), F = U.cover[0].walls[0], [, , a, b] = U.R, trim = U.trim || mix(U.roof, WHITE, .35);
  if (form === 'tent' || form === 'gable' || form === 'hip' || form === 'both') for (const c of U.cover) { if (form === 'tent') c.walls = U.ups; roofOver(k, c, near); }
  else if (near) return near && extrasUp(k, U);
  else if (form === 'deck' || form === 'parapet') { k.look(form === 'deck' ? 1 : U.roof.bare, .9); const c = form === 'deck' ? mix(U.roof, SLAB, .5) : U.roof; k.cap(ring, U.top + .02, c, form === 'deck' ? PLAIN : ROOF);
    if (form === 'deck' && a * b > 40) {                                       // a big slab: poured in fields of 3.6 m with dark joints, wet and black along its edge
      k.look(1, 1); for (const f of U.ups) strip(k, f, 0, f.L, U.top + .021, -.02, U.top + .026, -.55, mix(c, DARK, .4), PLAIN);
      const O = P(F, 0, 0, 0), L = U.ups.map(f => [(f.x - O[0]) * F.tx + (f.z - O[2]) * F.tz, (f.x - O[0]) * F.nx + (f.z - O[2]) * F.nz]);
      for (const i of [0, 1]) for (let v = Math.min(...L.map(p => p[i])) + 3.6, e = Math.max(...L.map(p => p[i])) - 1; v < e; v += 3.6) {
        const cut = L.flatMap((p, j) => { const q = L[(j + 1) % L.length]; return (p[i] < v) !== (q[i] < v) ? [p[1 - i] + (q[1 - i] - p[1 - i]) * (v - p[i]) / (q[i] - p[i])] : []; }).sort((p, q) => p - q);
        for (let j = 0; j + 1 < cut.length; j += 2) { const [u0, u1, n0, n1] = i ? [cut[j], cut[j + 1], v, v + .09] : [v, v + .09, cut[j], cut[j + 1]], y = U.top + .024; k.quad(P(F, u0, y, n1), P(F, u1, y, n1), P(F, u1, y, n0), P(F, u0, y, n0), mix(c, DARK, .3), PLAIN); } }
    } }
  else if (form === 'shed') for (let i = 0; i < U.many; i++) {
    const R = U.cover[i], [fr, r, bk, l] = R.walls, w = 2 * a / U.many, u0 = i * w - (i ? 0 : l.eave), u1 = (i + 1) * w + (i < U.many - 1 ? 0 : r.eave), D = 2 * b, g = U.rise / D, lo = U.down ? U.top - U.rise : U.top, y = n => U.down ? lo + (n + D) * g : lo - n * g, n0 = -D - bk.eave, n1 = fr.eave, S = Math.hypot(1, g), at = (u, n, d = 0) => P(F, u, y(n) + .03 - d, n);
    k.look(U.roof.bare, U.roofAge); k.quad(at(u0, n1), at(u1, n1), at(u1, n0), at(u0, n0), U.roof, ROOF, U.seed * 4 + 3, U.down ? [[u0, (n1 - n0) * S], [u1, (n1 - n0) * S], [u1, 0], [u0, 0]] : [[u0, 0], [u1, 0], [u1, (n1 - n0) * S], [u0, (n1 - n0) * S]]); k.look(1, U.roofAge); k.quad(at(u0, n1, U.deep), at(u1, n1, U.deep), at(u1, n1, -.01), at(u0, n1, -.01), trim); k.quad(at(u1, n0, U.deep), at(u0, n0, U.deep), at(u0, n0, -.01), at(u1, n0, -.01), trim); k.quad(at(u1, n1, U.deep), at(u1, n0, U.deep), at(u1, n0, -.01), at(u1, n1, -.01), trim); k.quad(at(u0, n0, U.deep), at(u0, n1, U.deep), at(u0, n1, -.01), at(u0, n0, -.01), trim);
    if (i) continue; k.look(U.m1 | BLANK, U.age, 3, 3, U.high); const v = p => p[1] - U.base, tri = (p, q, s, L) => k.tri(p, q, s, U.c1, HOUSE, U.seed * 4, [[0, v(p)], [L, v(q)], [s[0] === q[0] && s[2] === q[2] ? L : 0, v(s)]]), W0 = 2 * a, lowEnd = U.down ? -D : 0, hiEnd = U.down ? 0 : -D, pt = (u, n, Y) => P(F, u, Y, n), top = y(hiEnd); U.down ? tri(pt(W0, 0, lo), pt(W0, -D, lo), pt(W0, 0, top), D / 3) : tri(pt(W0, 0, lo), pt(W0, -D, lo), pt(W0, -D, top), D / 3); U.down ? tri(pt(0, -D, lo), pt(0, 0, lo), pt(0, 0, top), D / 3) : tri(pt(0, -D, lo), pt(0, 0, lo), pt(0, -D, top), D / 3);
    if (!U.down) k.quad(pt(W0, -D, lo), pt(0, -D, lo), pt(0, -D, top), pt(W0, -D, top), U.c1, HOUSE, U.seed * 4, [[0, lo - U.base], [W0 / 3, lo - U.base], [W0 / 3, top - U.base], [0, top - U.base]]); }
  else if (form === 'vault') { const n = 8, H = Math.min(a * .7, 2.6), p = i => { const t = Math.PI * i / n; return [a - Math.cos(t) * (a + .3), U.top + Math.sin(t) * H]; }; for (let i = 0; i < n; i++) { const [u, y] = p(i), [v, z] = p(i + 1); k.look(U.roof.bare, U.roofAge); k.quad(P(F, u, y, -2 * b - .3), P(F, u, y, .3), P(F, v, z, .3), P(F, v, z, -2 * b - .3), U.roof, ROOF, U.seed * 4, [[0, i], [2 * b, i], [2 * b, i + 1], [0, i + 1]]); k.look(U.m1 | BLANK, U.age, 3, 3, 9); for (const e of [0, -2 * b]) e ? k.tri(P(F, v, z, e), P(F, u, y, e), P(F, a, U.top, e), U.c1) : k.tri(P(F, u, y, 0), P(F, v, z, 0), P(F, a, U.top, 0), U.c1); } }
  if (near) return extrasUp(k, U);
  if (U.wallTop > .05) for (const f of U.ups) { k.look(1, U.age); panel(k, turnBack(moved(f, -.11)), 0, f.L, U.top - .4, U.top + U.wallTop, 0, mix(U.c1, SLAB, .3)); strip(k, f, 0, f.L, U.top + U.wallTop, .01, U.top + U.wallTop + 2e-3, -.11, mix(U.c1, SLAB, .5), PLAIN); }
  const back = (u, n) => P(F, u, 0, n), t = Math.atan2(F.tz, F.tx); if (q.room && a > 1.4) { const w = Math.min(a, 3.2), d = Math.min(b * .9, 3), p = back(a * (hash(U.seed, 5) < .5 ? .6 : 1.4), -2 * b + d / 2 + .25), c = q.c[1] || U.c1, e = q.c[1] ? U.roof : SLAB; k.box(p[0], U.top, p[2], w, 2.3, d, t, c, HOUSE, U.seed); k.look(1, .7); k.box(p[0], U.top + 2.3, p[2], w + .4, .12, d + .4, t, e); }
  if (q.shade && q.y) { const y = U.top + q.y, f = q.thin ? .12 : Math.min(.9, q.y * .2), o = q.thin ? .04 : .2, e = q.e || 0; k.look(1, .2); slab(k, F, 0, 2 * a, y - f, y, -2 * b, e, q.c[1] || U.roof); for (const u of [.12, .88]) for (const n of [e - (2 * b + e) * .15, e - (2 * b + e) * .85]) slab(k, F, 2 * a * u - o, 2 * a * u + o, U.top, y - f, n - o, n + o, U.c1); }   // a canopy on four posts, as at a petrol station; thin: a sheet roof on steel posts, as over a car park; e6: it reaches 6 m out in front
  else if (q.shade) { const y = U.top + 2.5, c = q.c[1] && !q.room ? q.c[1] : hex('#a9b0b0'); k.look(1, .5); if (q.slat) each(.1, 2 * a - .1, .5, u => slab(k, F, u, u + .07, y - .15, y, -Math.min(2 * b, 9), .3, c)); else k.quad(P(F, .1, y - .2, 0), P(F, 2 * a - .1, y - .2, 0), P(F, 2 * a - .1, y + .2, -Math.min(2 * b, 9)), P(F, .1, y + .2, -Math.min(2 * b, 9)), c, ROOF, U.seed * 4); }
}
// ---------- what is only there near the camera
function extrasUp(k, U) {
  const F = U.cover[0].walls[0], [, , a, b] = U.R, r = i => hash(U.seed, 900 + i), top = n => U.form === 'deck' || U.form === 'parapet' ? U.top : U.top + b * (U.slope || 0) * .3;
  if (U.roofer.shade && !U.roofer.y) { k.look(1, .6); for (const u of [.25, a, 2 * a - .3]) for (const n of [-.25, -Math.min(2 * b, 9) + .3]) slab(k, F, u, u + .07, U.top, U.top + 2.45, n, n + .07, STEEL); }
  if (U.roofer.raw || U.sv.state === 'works') stubs(k, { ...U, walls: U.ups, parapet: U.wallTop });
  for (const q of U.extras) {
    if (q.kind === 'tank') for (let i = 0; i < Math.min(q.n || 1, 3); i++) { const p = P(F, a * (.5 + r(i)), 0, -b * (1.2 + .5 * r(9 + i))); tank(k, p[0], p[2], top() + (q.tower ? 1.6 : 0), Math.atan2(F.tz, F.tx), .48, 1.3, q.c[0] || hex('#c8cbcc')); if (q.tower) { k.look(1, .6); const G = { ...F, x: p[0], z: p[2] }; for (const u of [-.4, .4]) for (const n of [-.4, .4]) slab(k, G, u - .03, u + .03, top() - .3, top() + 1.6, n - .03, n + .03, STEEL); } }
    else if (q.kind === 'dish') dish(k, F, 2 * a * (.2 + .6 * r(20)), U.top + (U.wallTop > .15 ? U.wallTop + .5 : .8), r(21) * 6.28);
    else if (q.kind === 'mast') { const p = P(F, a, 0, -b); k.look(1, .5); k.box(p[0], top(), p[2], .05, 4, .05, 0, STEEL); for (const y of [2.6, 3.2, 3.8]) k.box(p[0], top() + y, p[2], 1.1 - y * .15, .02, .02, r(22) * 3, STEEL); }
    else if (q.kind === 'wash') { const y = U.top + 1.7, n = -Math.min(2 * b * .4, 2.5); k.look(0, .3); panel(k, F, .3, 2 * a - .3, y, y + .012, n, DARK); for (let u = .5, i = 0; u < 2 * a - .8 && i < 12; i++) { const w = .35 + .35 * r(30 + i); cloth(k, F, u, w, y, .5 + .4 * r(50 + i), n, mix(GOODS[i % 6], WHITE, .5), r(70 + i)); u += w + .1 + .2 * r(90 + i); } }
  }
}
function rail(k, U, G, q, c, h) {
  const base = parapetHeight(q);
  if (base) {
    const foot = q.y0 + base;
    k.look(1, U.age);
    each(foot, q.y1, .13, (_, y) => slab(k, G, -.006, G.L + .006, y - .036, y, -.062, -.018, c));
    each(0, G.L, 1.3, u => slab(k, G, u, u + .038, foot, q.y1, -.085, -.045, c));
    return;
  }
  const r = { a: 0, b: G.L, y0: q.y0, y1: q.y1 }, H = q.y1 - q.y0; k.look(1, .4); if (q.bare) return; if (q.m === 9) { panel(k, G, 0, G.L, q.y0 + .06, q.y1 - .05, 0, hex('#8fa3a3'), GLASS); slab(k, G, 0, G.L, q.y1 - .05, q.y1, -.03, .02, c); }
  else if (q.solid || q.m !== undefined) return; else if (q.block) vents(k, G, r, 0, c); else if (q.turned || q.slat) balusters(k, G, { ...r, slat: q.slat }, 0, c);
  else if (q.level) each(q.y0 + .12, q.y1, .13, y => slab(k, G, 0, G.L, y, y + .025, -.012, .012, c)); else if (q.mesh) { for (const y of [q.y0 + .05, q.y1 - .04]) slab(k, G, 0, G.L, y, y + .04, -.02, .02, c); panel(k, G, 0, G.L, q.y0 + .05, q.y1, 0, mix(c, SLAB, .4), PLAIN); }
  else grille(k, G, { ...r, dia: q.lattice || q.dia, ring: q.scroll || q.ring, h: q.h }, 0, c);
  if (q.cage) { each(0, G.L, .13, u => panel(k, G, u, u + .018, q.y1, h - .15, .025, c)); panel(k, G, 0, G.L, h - .18, h - .15, .025, c); } if (H > .3 && !q.m) panel(k, G, 0, .04, q.y0, q.y1, .01, c);
}
function small(k, U, F, q, i, s) {
  if (q.at > .12 && q.y0 - 1.3 - F.g < 4.2) q = { ...q, at: Math.min(q.at, Math.max(.03, free(F, q.a, q.b) - .05)) };   // what stands on a balcony follows its edge
  const { a, b, y0, y1, kind } = q, c = q.c[0] || U.trim || WHITE, r = j => hash(U.seed + i, 700 + j), low = y0 - F.g < 4.8, room = low ? F.clear : 9;
  if (kind === 'band' && q.ribbed && q.p >= 8) {
    const n = Math.min(q.p / 100, Math.max(.05, F.clear)), tint = mix(c, WHITE, .34);
    k.look(1, U.age);
    each(y0, y1, .13, y => slab(k, F, a, b, y, y + .055, n, n + .038, tint));
    return;
  }
  if (kind === 'balc') { for (const G of rails(F, q, reachOf(U, F, q))) rail(k, U, G, q, c, s.Y + s.h); return; }
  if (kind === 'iron' || kind === 'bal') { if (q.box || q.belly) { const d = Math.min(q.d || 22, room * 100); if (d > 4) grille(k, F, { ...q, box: true, d, ring: q.ring || q.scroll, dia: q.dia || q.lattice }, 0, c); } else if (!q.merged) q.slat || q.turned || kind === 'bal' && !q.iron ? balusters(k, F, q, q.at, c) : grille(k, F, { ...q, ring: q.ring || q.scroll, dia: q.dia || q.lattice }, q.inside ? -q.inside.deep : q.at - .03, c); return; }
  if (kind === 'sign') { const e = Math.min(q.p ? q.p / 100 : Math.max(.07, ...s.all.filter(o => o.kind === 'band' && o.p >= 8 && o.p < 35 && o.a > q.a && o.b < q.b && o.y0 < q.y1 && o.y1 > q.y0).map(o => o.p / 100 + .03)), room); if (e < .03 || q.plain) return; k.look(1, .7); slab(k, F, a, b, y0, y1, Math.max(0, e - .08), e, mix(c, DARK, .4)); q.y1 - q.y0 > .1 && art(k, U, F, q, a, b, y0, y1, e + .004, c); return; }
  if (kind === 'blade') { const w = Math.min(b - a, room - .1), G = f => turned(F, a + f * .03, f > 0 ? .1 : .1, f); if (w < .2) return; k.look(1, .7); slab(k, F, a - .03, a + .03, y0, y1, .08, .1 + w, mix(c, DARK, .4)); for (const f of [1, -1]) { const E = turned(F, a + f * .034, f > 0 ? .1 + w : .1, f); art(k, U, E, q, 0, w, y0, y1, 0, c); } return; }
  if (kind === 'pipe') { k.look(0, U.age); slab(k, F, a, Math.max(b, a + .07), y0, y1, .02, .09, c); return; }
  if (kind === 'meter') { each(a, Math.max(b, a + .25), .3, u => { k.look(1, .5); slab(k, F, u, u + .2, y0, Math.max(y1, y0 + .28), 0, .12, STEEL, METAL); }); return; }
  if (kind === 'vine') { const n = Math.min(24, Math.round(Math.max(b - a, 1.2) * (y1 - y0) * 2.4)), stems = Math.ceil((b - a) / 1.6); for (let j = 0; j < n; j++) { const l = j % stems, h = (j / n) ** .8, u = a + (b - a) * (l + .5 + (.25 + .3 * h) * Math.sin(h * 7 + l * 2) + .5 * (r(j) - .5)) / stems, v = y0 + (y1 - y0) * h; if (s.all.some(o => o.kind in HOLE && u > o.a - .05 && u < o.b + .05 && v < o.y1 && v > o.y0 - .3)) continue; const p = P(F, u, v, .02), t = Math.min(.7, room * 1.4); bush(k, p[0], Math.min(p[1], Math.min(s.top, U.top) - t * 1.2) - .2, p[2], t, r(j + 90), { few: true, c: q.c.length ? q.c : undefined }); } return; }
  if (kind === 'stall') { const d = Math.min((q.d || 60) / 100, room - .1); if (d < .2) return; const t = mix(c, WHITE, .3), m = Math.max(1, Math.round((b - a) / 1.4)); k.look(1, .6); slab(k, F, a - .03, b + .03, y1 - .04, y1, .02, d + .04, t); slab(k, F, a, b, y1 - .16, y1 - .04, d - .02, d, c); slab(k, F, a + .04, b - .04, y0 + .22, y0 + .25, .06, d - .04, t);      // a table with a shelf under it, wares on both
    for (let j = 0; j <= m; j++) for (const n of [.05, d - .05]) { const u = a + (b - a - .05) * j / m; slab(k, F, u, u + .05, y0, y1 - .04, n, n + .05, c); }
    for (const [y, top, i] of [[y1, .16, 0], [y0 + .25, .3, 60]]) for (let u = a + .06, j = i; u < b - .15 && j < i + 14; j++) { const w = .1 + .16 * r(j), h = .05 + top * r(j + 20) ** 2; if (r(j + 80) < .8) slab(k, F, u, Math.min(u + w, b), y, y + h, .1 + .1 * r(j + 90), d - .06, mix(GOODS[Math.floor(r(j + 40) * 6)], SLAB, .25)); u += w + .03; } return; }
  if (kind === 'steps') { const p = P(F, (a + b) / 2, 0, .4), g = height(p[0], p[2]), n = clamp(Math.ceil((U.base - g) / .18), 1, 8), e = Math.min(.3, Math.max(.05, (F.clear - .05) / n)); k.look(1, .7); for (let j = 0; j < n; j++) slab(k, F, a, b, g - .3, U.base - .02 - j * (U.base - g) / n, 0, e * (j + 1), q.c[0] || SLAB); return; }
  if (kind === 'trim' && !q.flat) { const e = clamp((q.p || 4) / 100, .02, .12); k.look(1, U.age); for (const [u, v, p, t] of [[a - .1, a, y0, y1], [b, b + .1, y0, y1], [a - .1, b + .1, y1, y1 + .1]]) slab(k, F, u, v, p, t, 0, e, c); return; }
  if (kind === 'pots' && q.at > .3 && y0 - s.Y > .5) { const B = s.all.filter(p => p.kind === 'balc' && p.a < b && p.b > a).sort((p, q) => q.y1 - p.y1)[0]; q = B ? { ...q, y0: B.solid || B.block ? B.y1 : B.y0, at: B.solid || B.block ? q.at - .06 : q.at - .25 } : { ...q, y0: y0 - .22, at: q.at + .1 }; }   // on the floor behind the rail or on the parapet; without a balcony hooked on
  if (kind === 'pots' && room > .4 && q.at < .12 && y0 - s.Y > .4 && !s.all.some(p => p.kind === 'ledge' && p.a < b && p.b > a)) { k.look(1, .6); slab(k, F, a, b, y0 - .05, y0, 0, Math.min(.28, room), DARK); q = { ...q, y0: y0 + .09, at: .14, d: 0 }; }   // pots on a wall stand on a shelf
  if (['posts', 'ledge', 'pots', 'plant', 'hang', 'wash', 'ac', 'rail', 'bam', 'tree'].includes(kind) && room > (kind === 'ac' ? .45 : kind === 'posts' ? q.at + .1 : .4)) fittings(k, U, F, { ...q, few: true, at: q.inside ? Math.max(q.at, -q.inside.deep + .1) : q.at }, i);
}
// a painted name on a board of its own; on a tall one it reads upwards, on a square one it is a band
export function art(k, U, F, q, u0, u1, y0, y1, n, c) {
  const i = nameOf(U, F, q), x = i % 4 / 4 + .002, y = 1 - (Math.floor(i / 4) + 1) / 16 + .00125, up = y1 - y0 > (u1 - u0) * 2.2, W = up ? y1 - y0 : u1 - u0, H = up ? u1 - u0 : y1 - y0, s = Math.min(1, W / 2.2 / H) / 2, a = up ? (u0 + u1) / 2 - s * H : u0, b = up ? (u0 + u1) / 2 + s * H : u1, p = up ? y0 : (y0 + y1) / 2 - s * H, r = up ? y1 : (y0 + y1) / 2 + s * H, uv = [[x, y], [x + .246, y], [x + .246, y + .06], [x, y + .06]];
  if (s < .5) { k.look(1, .4); panel(k, F, u0, u1, y0, y1, n, c); n += .004; } k.look(8 | inkOf(q.c[1], c), .2 + .6 * U.age); k.quad(P(F, a, p, n), P(F, b, p, n), P(F, b, r, n), P(F, a, r, n), c, SIGN, U.seed, up ? [uv[3], uv[0], uv[1], uv[2]] : uv);
}
export function surveyDetails(k, U) {
  const S = U.sv; roofs(k, U, true); if (U.form !== 'deck' && U.form !== 'parapet' && U.form !== 'shed' && U.form !== 'vault' && U.form !== 'none') extrasUp(k, U);
  smalls(k, U, false); for (const b of U.slabs) if (b.post) { k.look(1, .6); each(b.a + .1, b.b - .1, 2.6, (u, v, i) => { for (const w of v > b.b - .2 ? [u, v] : [u]) { const p = P(b.F, w, 0, b.d - .08), g = height(p[0], p[2]) - .1; if (kerb(p[0], p[2]) > .1) slab(k, b.F, w - .04, w + .04, g, b.y0 + .05, b.d - .12, b.d - .04, b.c); } }); }
  for (const c of U.spec.c) canopy(k, U, c, true); yards(k, U, 'far');
  const ac = U.extras.find(q => q.kind === 'ac'); if (ac) { let n = ac.n || 1; for (let fl = U.floors - 1; fl >= 0 && n; fl--) for (const F of fl ? U.ups : U.lows) if (F.free > .6 && F.clear > .5) for (let u = .7, s = F.sheet[fl]; u < F.L - .5 && n; u += 1.1) { const y = s.Y + (fl ? .35 : 2.05); if (s.all.some(q => q.a < u + .4 && q.b > u - .4 && q.y0 < y + .5 && q.y1 > y)) continue; k.look(2, .4); slab(k, F, u - .35, u + .35, y, y + .45, .02, .4, WHITE, METAL); n--; } }
}
const FINE = new Set(['pots', 'plant', 'hang', 'wash', 'vine', 'stall', 'meter', 'steps', 'trim', 'tree', 'ledge']), smalls = (k, U, fine) => { for (let fl = 0; fl < U.floors; fl++) for (const F of fl ? U.ups : U.lows) F.sheet[fl].all.forEach((q, i) => { if (FINE.has(q.kind) === fine) small(k, U, F, q, i + fl * 40, F.sheet[fl]); }); };
export function surveyFine(k, U) {                             // what is only worth its triangles when you stand before the house
  const from = k.n; smalls(k, U, true); yards(k, U, 'fine');
  if (U.sv.state === 'ruin') for (let i = 0; i < 12; i++) { const F = U.ups[i % U.ups.length], u = F.L * hash(U.seed, i), p = P(F, u, 0, i & 1 ? -.6 : -.1); bush(k, p[0], i & 1 ? height(p[0], p[2]) : F.sheet[U.floors - 1].top - .1, p[2], i & 1 ? 1.3 : .6, hash(U.seed, i + 30)); }
  let sx = 0, sz = 0, safe = 0; if (U.lows.some(F => F.road < 1.5)) for (let i = from * 3; i < k.n * 3; i += 3) { const x = k.P[i], z = k.P[i + 2]; if (Math.hypot(x - sx, z - sz) < safe) continue; const d = safe = kerb(sx = x, sz = z); if (d < 0) { k.P[i] -= (kerb(x + .05, z) - d) * 20 * d; k.P[i + 2] -= (kerb(x, z + .05) - d) * 20 * d; } }   // leaves and pots bend back from the traffic
}
export async function initHouses(rest, lazy = false) {
  TABLE.value?.dispose(); made.clear(); seen = new Map(); progressive = lazy;
  rows = new Uint32Array(131072 * 8); used = 0;
  if (W.houses) {
    const ids = Object.keys(W.houses).filter(id => !isOld(+id) && !TAKEN.has(+id) && W.bld[id] && !W.bld[id].gone);
    // All neighbouring footprints must be final before the first plan or collision query.
    for (const id of ids) settle(W.bld[id], W.houses[id], +id);
    if (!progressive) {
      for (const id of ids) { surveyPlans(W.bld[id], +id); if (rest) await rest(); }
      // The street layer also queries plans beneath custom landmarks. Cache
      // them before trimming the texture, without moving their footprints.
      for (const id of TAKEN) if (W.houses[id] && !isOld(id) && W.bld[id] && !W.bld[id].gone) surveyPlans(W.bld[id], id);
    }
  }
  if (!progressive) { rows = rows.slice(0, Math.max(1, Math.ceil(used / STRIDE)) * STRIDE); seen.clear(); }
  TABLE.items = used / 8;
  const t = TABLE.value = new THREE.DataTexture(rows, 2048, rows.length / STRIDE, THREE.RGBAIntegerFormat, THREE.UnsignedIntType);
  t.internalFormat = 'RGBA32UI'; t.onUpdate = () => { uploaded = TABLE.items * 8; }; resetHouseTexture();
}
