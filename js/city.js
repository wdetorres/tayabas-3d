// Buildings. Every footprint gets a plan from its place and a seed: a town house on the pavement line, a village bungalow, a farm house.
// Walls and roofs of the whole city stay as one mesh per 800 m square; the small parts (gutters, posts, signs, tanks) come and go in 100 m cells around the camera.
import * as THREE from 'three';
import { W, height, hash, clamp, wall, barangayAt, LO, LA, KX, KY } from './world.js';
import { Kit, hex, PLAIN, ROOF, SIGN, METAL, HOUSE, SHOP, CHURCH, SCHOOL, SHED, PLASTER, CONCRETE, BLOCK, BOARDS, PLANKS, SHEET, WOVEN, BLANK, FRONT, OLD, FULL } from './kit.js';
import { solidMaterial, gone } from './facade.js';
import { bridges } from './bridges.js';
import { basilica } from './landmarks/basilica.js';
import { casa, glorietta } from './landmarks/sights-lmtown.js';
import { crossing } from './landmarks/sights-patio.js';
import { primark } from './landmarks/sights-primark.js';
import { rizalPark, oldHall, silungan, sanAgustin, sunYatSen, legaspi, palad } from './landmarks/sights-lmtown2.js';
import { malagonlong, puli, cityhall, labanan } from './landmarks/sights-lmbridges.js';
import { isabel, lakawan, ese, despedidas, princesa, gibanga, mate, bai, baawin, ubli, baguio, rio, malao, putol, asis, urbiztondo, anos, bend } from './landmarks/sights-lmspans.js';
import { cityroad } from './landmarks/sights-lmroads.js';
import { ermita, santuario, mortuario } from './landmarks/sights-chapels.js';
import { alitao, esplanade, mallari, callebudin } from './landmarks/sights-river.js';
import { themePark, kamayan, paraiso } from './landmarks/sights-lmresorts.js';
import { eastCentral, playground, schoolLane, sumilang, recto, hospital, alfamart, station, bakery, substation, pagasa, chapel } from './landmarks/sights-k1.js';
import { market } from './landmarks/sights-mk.js';
import { mainit, graceland, airsummit, candyfarm, terraces, cloudcap } from './landmarks/sights-lmresorts2.js';
import { luisPalad } from './landmarks/sights-school.js';
import { west, K2 } from './landmarks/sights-k2.js';
import { polito, cornerHouse } from './landmarks/sights-po.js';
import { iglesia, westOne, westThree, pttCorner, bdo, lucbanStalls, arches, funeralHouse, fronts } from './landmarks/sights-k3.js';
import { poblacionWest } from './landmarks/sights-p1.js';
import { taaw } from './landmarks/sights-ta.js';
import { tchi } from './landmarks/sights-tchi.js';
import { eastFronts, eastPlaces } from './landmarks/sights-p2.js';
import { ngcp, calumpang, ilasan } from './landmarks/sights-ng.js';
import { isOld, oldPlans, oldShell, oldDetails, HINTS, hinted, words } from './oldhouses.js';
import { isSurveyed, surveyPlans, surveyShell, surveyDetails, surveyFine, hangs, initHouses, flushHouseTexture } from './houses.js';
export { resetHouseTexture } from './houses.js';
import { Q, shed } from './light.js';
export const at = (lat, lon) => [(lon - LO) * KX, -(lat - LA) * KY];
export const TAKEN = new Set([16909, 16910, 16915, 16918, 18111, 21188, 21189, 21190, 22164, 22190, 22206, 22241, 22315, 22322, 21204, 16801, 22640, 17419, 17420, 17421, 22318, 22316, 20720, 21215, 18051, 22034, 22002, 15830, 16965, 21165, 16946, 21205, 22265].concat(K2));   // buildings in the map data that a landmark model replaces
export const city = { group: new THREE.Group(), cells: new Map(), mat: null, far: null };

// ---------- colours, with how often each one is seen
const bag = (...a) => { const c = [], w = []; let s = 0; for (let i = 0; i < a.length; i += 2) { c.push(hex(a[i])); w.push(s += a[i + 1]); } const pick = r => { const v = r * s; let i = 0; while (w[i] <= v && i < w.length - 1) i++; return c[i]; }; pick.all = c; return pick; };
const PAINT = bag('#d8c9a8', 18, '#e0d8c0', 8, '#cfcec5', 12, '#bdbbb0', 8, '#a3c4ae', 8, '#8aae97', 5, '#a3bccb', 7, '#839fb1', 4, '#d9ae8c', 9, '#c1906d', 4, '#cf9e98', 6, '#d2bb74', 6, '#94564c', 2, '#6b8a78', 3, '#6d8596', 3), RAW = bag('#8f8d87', 3, '#7f7d78', 2, '#9b9990', 2), CEMENT = bag('#a5a299', 2, '#93918a', 2, '#b3afa3', 1);
const TIMBER = bag('#8c7a66', 4, '#7a6a58', 4, '#63564a', 2, '#52463c', 2), BOARDPAINT = bag('#d9cfb6', 6, '#cfa9a0', 3, '#a8c4b0', 4, '#d3bd74', 2, '#a7bcc6', 4, '#d6b292', 3, '#8d5146', 2, '#6d8877', 2, '#83604c', 2), MAT = bag('#a8946c', 2, '#94815e', 2, '#7f6f55', 1);
const TOWNROOF = bag('#704144', 14, '#7c4a45', 14, '#8a4a37', 12, '#8f3f33', 5, '#497671', 11, '#3f6a4e', 10, '#4d6c92', 12, '#a39f97', 10, '#c4c5c0', 7, '#76644b', 9, '#71563a', 7, '#5a3a2c', 4), FARMROOF = bag('#a39f97', 24, '#b9b8b0', 14, '#76644b', 14, '#71563a', 11, '#5a3a2c', 5, '#7c4a45', 14, '#497671', 9, '#3f6a4e', 5, '#4d6c92', 6), SKIRT = bag('#76644b', 20, '#71563a', 20, '#5f4433', 12, '#a39f97', 20, '#497671', 7, '#3f6a4e', 6, '#7c4a45', 6, '#8a4a37', 6), SHEDS = bag('#c9cac4', 4, '#a9b0b0', 3, '#8fa3ad', 1, '#7d9a88', 1, '#8f8a80', 2);
for (const [f, ...list] of [[TOWNROOF, '#a39f97', '#c4c5c0', '#76644b', '#71563a', '#5a3a2c'], [FARMROOF, '#a39f97', '#b9b8b0', '#76644b', '#71563a', '#5a3a2c'], [SKIRT, '#76644b', '#71563a', '#5f4433', '#a39f97'], [SHEDS, '#c9cac4', '#a9b0b0', '#8f8a80']]) for (const c of f.all) if (list.some(h => hex(h).join() === c.join())) c.bare = 1;   // sheet without paint shines
const bare = c => c.bare || 0;
const WHITE = hex('#d8d6cc'), STEEL = hex('#8d9090'), DARK = hex('#3b3631'), POST = hex('#7a6f60'), SLAB = hex('#b5b1a6'), LEAF = [hex('#4c6b2f'), hex('#64803a'), hex('#7c4630')], CLOTH = ['#c9c6bd', '#7f9ab0', '#a8504a', '#d6c48e', '#54695a', '#3f4a63', '#caa3a8'].map(hex);

// ---------- how crowded a place is, and the free space next to a wall
const GRID = 48; let crowd, box;                                                                                        // buildings per 48 m square; x z a b cos sin of every rectangle
function census() {
  const w = Math.ceil((W.x1 - W.x0) / GRID), h = Math.ceil((W.z1 - W.z0) / GRID), a = new Uint8Array(w * h), n = W.bld.length; box = new Float32Array(n * 6);
  W.bld.forEach((b, i) => { const k = Math.floor((b.z - W.z0) / GRID) * w + Math.floor((b.x - W.x0) / GRID); if (i < W.mapped) a[k]++; const r = b.rect; if (r) box.set([r[0], r[1], r[2], r[3], Math.cos(r[4]), Math.sin(r[4])], i * 6); });
  crowd = (x, z) => { const i = Math.floor((x - W.x0) / GRID - .5), j = Math.floor((z - W.z0) / GRID - .5); let s = 0; for (let q = 0; q < 4; q++) { const u = i + (q & 1), v = j + (q >> 1); if (u >= 0 && v >= 0 && u < w && v < h) s += a[v * w + u]; } return s; };   // within about 50 m
}
// does a roof, a canopy or a balcony of a house hang over this spot? Then no post can stand there
export function under(x, z, r = .3) {
  const B = W.bldB, c = B.cell(x, z), hit = (F, d, a = 0, b = F.L) => { const X = x - F.x, Z = z - F.z, u = X * F.tx + Z * F.tz, n = X * F.nx + Z * F.nz; return d > .1 && u > a - r && u < b + r && n > -.5 && n < d + r; };
  if (c >= 0) for (let k = B.start[c]; k < B.start[c + 1]; k++) { const i = B.items[k], b = W.bld[i], q = b?.rect; if (!b || TAKEN.has(i) || b.gone || q && Math.hypot(x - q[0], z - q[1]) > Math.hypot(q[2], q[3]) + 5) continue;
    if (plans(b, i).some(U => U.sv ? hangs(U, hit) : U.walls.some(F => hit(F, Math.max(U.skirt || 0, U.porch || 0, Math.min(U.over || 0, F.free < 1.5 ? .4 : 9), ...(U.spec?.c || []).map(c => words(c).v[1])))))) return true; }
  return false;
}
// does a garden wall stand within r metres of this point?
export function fenced(x, z, r) {
  const B = W.bldB, cell = B.cell(x, z); if (cell < 0) return false;
  for (let k = B.start[cell]; k < B.start[cell + 1]; k++) { const i = B.items[k], b = W.bld[i], q = b?.rect; if (!b || !isSurveyed(i) || TAKEN.has(i) || b.gone || q && Math.hypot(x - q[0], z - q[1]) > Math.hypot(q[2], q[3]) + 9) continue;
    if (plans(b, i).some(U => U.sv && U.fences.some(([a, b, c, d, w]) => { const X = c - a, Z = d - b, t = clamp(((x - a) * X + (z - b) * Z) / (X * X + Z * Z), 0, 1); return Math.hypot(x - a - X * t, z - b - Z * t) < r + w; }))) return true; }
  return false;
}
// is there a door in the wall of the nearest house within r metres to the left or right of this point?
export function atDoor(x, z, r) {
  const i = wall(x, z, false).i; if (i < 0 || i >= W.bld.length || TAKEN.has(i) || W.bld[i].gone) return false;
  return plans(W.bld[i], i).some(U => U.sv && U.lows.some(F => { const X = x - F.x, Z = z - F.z, u = X * F.tx + Z * F.tz, n = X * F.nx + Z * F.nz; return n > 0 && n < 3 && F.sheet[0].all.some(q => (q.kind === 'leaf' || q.kind === 'louv') && u > q.a - r && u < q.b + r); }));
}
// metres from a point to the next building in one direction, up to `most`
export function gap(x, z, nx, nz, self, most) {
  const B = W.bldB, c = B.cell(x, z); let best = most; if (c < 0) return best;
  for (let k = B.start[c]; k < B.start[c + 1]; k++) {
    const i = B.items[k], o = i * 6; if (i === self || i * 6 >= box.length || !box[o + 2]) continue; const dx = x - box[o], dz = z - box[o + 1], a = box[o + 2], b = box[o + 3]; if (Math.abs(dx) + Math.abs(dz) > (a + b) * 1.42 + most) continue;
    const C = box[o + 4], S = box[o + 5], u = dx * C + dz * S, v = dz * C - dx * S, du = nx * C + nz * S, dv = nz * C - nx * S; let t0 = -.6, t1 = best;   // the ray against the turned rectangle
    if (Math.abs(du) < 1e-4) { if (Math.abs(u) > a) continue; } else { const p = (-a - u) / du, q = (a - u) / du; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); }
    if (Math.abs(dv) < 1e-4) { if (Math.abs(v) > b) continue; } else { const p = (-b - v) / dv, q = (b - v) / dv; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); }
    if (t0 < t1) best = Math.max(0, t0);
  }
  return best;
}

// the nearest street, sure to be found up to 24 m away: that is how far the road squares of world.js overlap, so one square is enough
export function street(x, z, not) {
  const S = W.seg, B = W.segB, c = B.cell(x, z); if (c < 0) return null; let best = 2025, hit = -1, hx = 0, hz = 0;
  for (let k = B.start[c]; k < B.start[c + 1]; k++) { const s = B.items[k], o = W.ways[S.way[s]]; if (o.c > 6 || o === not) continue; const ax = S.ax[s], az = S.az[s], dx = S.bx[s] - ax, dz = S.bz[s] - az, L = S.len[s]; let t = ((x - ax) * dx + (z - az) * dz) / (L * L); t = t < 0 ? 0 : t > 1 ? 1 : t; const px = ax + t * dx, pz = az + t * dz, d = (x - px) ** 2 + (z - pz) ** 2; if (d < best) { best = d; hit = s; hx = px; hz = pz; } }
  return hit < 0 ? null : { way: W.ways[S.way[hit]], seg: hit, d: Math.sqrt(best), x: hx, z: hz };
}

// ---------- the plan of one building
// a wall: its left end seen from outside, the direction to the right (T) and out of the wall (N)
export const side = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az) || 1e-3, tx = (bx - ax) / L, tz = (bz - az) / L; return { x: ax, z: az, tx, tz, nx: -tz, nz: tx, L, front: false, blank: false, free: 0, lo: 0, i: 0, nb: 1, door: 63 }; };
// its middle lies under the roof of a bigger building
function inside(b, id) {
  const B = W.bldB, c = B.cell(b.x, b.z); let s = 0; for (let k = B.start[c]; k < B.start[c + 1]; k++) { const o = B.items[k] * 6, dx = b.x - box[o], dz = b.z - box[o + 1]; if (o === id * 6 || !(Math.abs(dx * box[o + 4] + dz * box[o + 5]) < box[o + 2] && Math.abs(dz * box[o + 4] - dx * box[o + 5]) < box[o + 3])) continue;
    if (!s) for (let r = b.ring, i = 0, j = r.length - 2; i < r.length; j = i, i += 2) s += r[j] * r[i + 1] - r[i] * r[j + 1]; if (Math.abs(s) / 8 < box[o + 2] * box[o + 3]) return true; }
  return false;
}
const TOWN = () => W.town ??= W.barangays.map(b => b.name.includes('Zone'));
export function plans(b, id) {
  if (isOld(id)) return oldPlans(b, id);
  if (b.gone) return []; if (isSurveyed(id)) return surveyPlans(b, id);
  if (inside(b, id)) return [];                                                                                           // a roof would stick out of the other one
  const n = crowd(b.x, b.z), town = TOWN()[barangayAt(b.x, b.z) - 1], zone = town && n > 13 ? 0 : n > 13 ? 1 : n > 4 ? 2 : 3, road = street(b.x, b.z), R = b.rect, out = [];
  if (R && zone < 2 && b.kind < 2 && R[2] > 6.8 && !(id in HINTS)) {                                                                        // one long footprint in town is a row of houses under different roofs
    const [x, z, a, d, t] = R, m = Math.max(2, Math.round(2 * a / (6 + 3 * hash(id, 40)))), c = Math.cos(t), s = Math.sin(t); let u = -a;
    for (let i = 0; i < m; i++) { const e = i === m - 1 ? a : -a + 2 * a * (i + 1 + (hash(id, 50 + i) - .5) * .4) / m, h = (e - u) / 2, p = u + h; out.push(plan(b, id, i, zone, n, road, [x + p * c, z + p * s, h, d, t], i > 0, i < m - 1)); u = e; }
  } else out.push(plan(b, id, 0, zone, n, road, R, false, false));
  return out;
}
function plan(b, id, part, zone, n, road, R, joinL, joinR) {
  const seed = id * 8 + part, r = k => hash(seed, k); let kind = b.kind, floors = b.floors, main = road && road.way.c < 4 && road.d < 22;
  const area = R ? R[2] * R[3] * 4 : 99, hut = b.h < 2.6 || area < 13; if (kind < 2 && floors === 1 && zone === 0 && area > 26 && r(1) < .62) floors = 2; if (kind < 2 && floors === 2 && zone === 0 && area > 60 && r(1) > .93) floors = 3;
  if (kind === SHOP && b.x * b.x + b.z * b.z < 6e5 && r(2) > (main ? .75 : .48)) kind = HOUSE;                             // the data calls everything around the plaza a shop; people live there too
  if (kind === HOUSE && !hut && road && road.d - road.way.hw < 9 && (main || zone === 0) && r(2) < (zone === 0 ? .30 : .10)) kind = SHOP;
  if (id in HINTS) { floors = +HINTS[id][0]; kind = HINTS[id].endsWith('shop') ? SHOP : HOUSE; }
  const U = { id, seed: seed * 40503 >>> 4 & 16383, kind, zone, floors, main, hut, x: b.x, z: b.z, R, walls: [], H: hut ? 2.35 : kind === CHURCH ? Math.max(b.h, 3.6) : kind === SHED ? 9 : 2.72 + .46 * r(3) + (kind === SCHOOL ? .3 : 0) }; U.high = kind === CHURCH ? U.H : kind === SHED ? Math.max(b.h, 3.4) + r(3) * 1.4 : floors * U.H + (r(4) - .5) * .3;
  // walls, and which of them look at a street
  if (R) { const [x, z, a, d, t] = R, c = Math.cos(t), s = Math.sin(t), P = (u, v) => [x + u * c - v * s, z + u * s + v * c], q = [P(-a, d), P(a, d), P(a, -d), P(-a, -d)]; for (let i = 0; i < 4; i++) U.walls.push(side(...q[i], ...q[(i + 1) % 4])); U.x = x; U.z = z; }
  else { const g = b.ring, m = g.length; let s = 0; for (let i = 0, j = m - 2; i < m; j = i, i += 2) s += g[j] * g[i + 1] - g[i] * g[j + 1]; for (let n = 0; n < m; n += 2) { const i = s > 0 ? m - 2 - n : n, j = (i + 2) % m; U.walls.push(s > 0 ? side(g[j], g[j + 1], g[i], g[i + 1]) : side(g[i], g[i + 1], g[j], g[j + 1])); } }   // each wall starts where the last one ended
  let lo = 1e9, hi = -1e9, front = null, best = .35; const long = F => kind === CHURCH && R && F.L > 2 * Math.min(R[2], R[3]) + .5;   // a chapel has its door under the gable
  const at = U.walls.map(F => height(F.x, F.z)); const near = road && (part ? street(U.x, U.z) || road : road);
  for (const [i, F] of U.walls.entries()) {
    F.i = i & 3; const mx = F.x + F.tx * F.L / 2, mz = F.z + F.tz * F.L / 2; const g0 = at[i], g1 = at[(i + 1) % at.length]; F.g = (g0 + g1) / 2; F.lo = Math.min(g0, g1); lo = Math.min(lo, F.lo); hi = Math.max(hi, F.g);
    F.free = zone === 3 ? 1.5 : R && (joinL && i === 3 || joinR && i === 1) ? 0 : gap(mx, mz, F.nx, F.nz, id, 1.5);
    if (near) { const dx = near.x - mx, dz = near.z - mz, D = Math.hypot(dx, dz) || 1, f = (dx * F.nx + dz * F.nz) / D * (long(F) ? .3 : F.L > 2.4 ? 1 : .5); if (f > .3 && F.free > .4) F.road = roadGap(F, near); if (f > best && F.free > .4) { best = f; front = F; } }
  }
  if (zone === 0 && near && kind < 2 && floors > 1) { const o = street(U.x, U.z, near.way); if (o && o.d < 24) for (const F of U.walls) if (F !== front && F.free > 1.4) { const mx = F.x + F.tx * F.L / 2, mz = F.z + F.tz * F.L / 2, dx = o.x - mx, dz = o.z - mz; if (dx * F.nx + dz * F.nz > .75 * Math.hypot(dx, dz)) { F.front = true; F.road = roadGap(F, o); } } }   // a corner house has two fronts
  if (!front) front = U.walls.reduce((p, q) => q.free * 20 + (long(q) ? 0 : q.L) > p.free * 20 + (long(p) ? 0 : p.L) ? q : p); front.front = true; U.front = front;
  for (const F of U.walls) if (F.front) { const i = U.walls.indexOf(F), g0 = at[i], g1 = at[(i + 1) % at.length]; F.g = height(F.x + F.tx * F.L / 2 + F.nx * .4, F.z + F.tz * F.L / 2 + F.nz * .4); F.lo = Math.min(F.g, g0, g1); F.hi = Math.min(Math.max(F.g, g0, g1), F.g + .8); lo = Math.min(lo, F.lo); hi = Math.max(hi, F.g); } if (front.road === undefined) front.road = near ? 4 : 9;
  U.base = Math.max(front.hi + (kind === SHOP ? .06 : .1 + .12 * r(5)), hi - (kind === SHOP ? 2.2 : hi - lo < 1.6 ? .22 : 1.3)); U.top = U.base + U.high; U.stilts = zone > 1 && kind === HOUSE && R && hi - lo > .9 && U.base - lo < 2.8 && r(6) < .45; U.lo = lo;
  dress(U, r); if (id in HINTS) hinted(U);
  const bw = kind === SCHOOL ? 3.2 : kind === CHURCH ? 3.6 : kind === SHED ? 4 : 2.45 + .85 * r(7);
  for (const F of U.walls) {
    F.nb = Math.max(1, Math.round(F.L / bw)); F.blank = F.free < .5 || F.L < 1.5 || kind === SHED && !F.front || !F.front && F.g > U.base + .55 || !F.front && zone < 2 && hash(seed, 20 + F.i) < .38; if (hut && F.L < 2) F.blank = true;
    if (F === front && kind === CHURCH) { F.nb |= 1; F.door = F.nb >> 1; } else if (F === front) F.door = kind === SHOP ? (F.nb > 2 ? (r(8) < .5 ? 0 : F.nb - 1) : 63) : Math.floor(r(8) * F.nb); else if (!F.blank && F.nb > 1 && r(9) < .3 && F.i === (front.i + 2 & 3)) F.door = Math.floor(r(10) * F.nb);
  }
  return U;
}
export function roadGap(F, o) { const d = u => { const S = W.seg, s = o.seg, x = F.x + F.tx * u, z = F.z + F.tz * u, ex = S.bx[s] - S.ax[s], ez = S.bz[s] - S.az[s], t = clamp(((x - S.ax[s]) * ex + (z - S.az[s]) * ez) / (S.len[s] ** 2), 0, 1); return Math.hypot(x - S.ax[s] - ex * t, z - S.az[s] - ez * t); }; return Math.min(d(0), d(F.L / 2), d(F.L)) - o.way.hw; }

// materials, colours, age and roof
function dress(U, r) {
  const { zone, kind, floors, hut } = U, a = r(11), fresh = r(12) < .2; U.age = fresh ? .06 + .14 * r(13) : .36 + .6 * r(13); U.old = false; U.full = false; U.split = floors > 1 ? U.H : 0; let m0 = PLASTER, c0 = PAINT(r(14)), m1, c1;
  const block = () => { const q = r(15); if (q < .2) { m0 = BLOCK; c0 = RAW(r(14)); } else if (q < .3) c0 = CEMENT(r(14)); else if (q < .45) m0 = CONCRETE; }, wood = k => { const bareWood = r(16 + k) < .5; return [r(18 + k) < .55 ? BOARDS : PLANKS, bareWood ? TIMBER(r(20 + k)) : BOARDPAINT(r(20 + k))]; };
  if (kind === SCHOOL) { c0 = r(14) < .5 ? hex('#e6dcc0') : r(14) < .75 ? hex('#cfdcc8') : hex('#dcd9cd'); }
  else if (kind === CHURCH) { c0 = r(14) < .6 ? hex('#ded8c8') : PAINT(r(14)); }
  else if (kind === SHED) { m0 = r(15) < .55 ? SHEET : BLOCK; c0 = m0 === SHEET ? SHEDS(r(14)) : RAW(r(14)); if (m0 === BLOCK) { U.split = 1.6 + r(16); m1 = SHEET; c1 = SHEDS(r(17)); } else if (r(17) < .5) { U.split = 1.1; m1 = m0; c1 = c0; m0 = BLOCK; c0 = RAW(r(18)); } }
  else if (floors > 1) {
    const old = zone === 0 ? .52 : zone === 1 ? .34 : .28;
    if (a < old && floors < 3) { block(); [m1, c1] = wood(0); U.old = true; U.full = r(24) < .7; if (!fresh) U.age = Math.max(U.age, .5); }
    else if (a < old + .32) { block(); m1 = r(25) < .22 ? BLOCK : PLASTER; c1 = m1 === BLOCK ? RAW(r(26)) : r(27) < .45 ? c0 : PAINT(r(26)); if (m0 === BLOCK && m1 === BLOCK && r(28) < .5) { m0 = PLASTER; c0 = PAINT(r(14)); } }
    else { m0 = m1 = CONCRETE; c1 = c0; U.full = true; if (r(27) < .4) c1 = PAINT(r(26)); U.age *= .8; }
  } else {
    const timber = [.28, .2, .27, .34][zone], half = [.06, .1, .12, .12][zone], weave = zone === 3 ? .13 : zone === 2 ? .04 : 0, tin = zone > 1 ? .06 : .03;
    if (a < timber) { [m0, c0] = wood(0); U.old = r(24) < .5; } else if (a < timber + half) { block(); if (m0 === PLASTER && r(16) < .5) { m0 = BLOCK; c0 = RAW(r(14)); } [m1, c1] = r(17) < .3 && zone > 1 ? [WOVEN, MAT(r(18))] : wood(1); U.split = 1 + .3 * r(19); } else if (a < timber + half + weave) { m0 = WOVEN; c0 = MAT(r(14)); } else if (a < timber + half + weave + tin || hut && r(19) < .5) { m0 = SHEET; c0 = SHEDS(r(14)); } else block();
    if (m0 !== PLASTER && m0 !== CONCRETE && !fresh) U.age = Math.max(U.age, .55);
  }
  U.m0 = m0; U.c0 = c0; U.m1 = m1 ?? m0; U.c1 = c1 ?? c0; if (m1 === undefined) U.split = 0;
  // roof
  const q = r(30); U.roofAge = r(31) < .24 ? .1 + .15 * r(32) : .38 + .52 * r(32); U.roof = kind === SHED ? SHEDS(r(33)) : kind === SCHOOL ? (r(33) < .5 ? hex('#3f6a4e') : hex('#7c4a45')) : (zone < 2 ? TOWNROOF : zone === 2 ? (r(29) < .5 ? TOWNROOF : FARMROOF) : FARMROOF)(r(33)); U.slope = Math.tan((kind === SHED ? 9 + 6 * r(34) : hut ? 9 + 8 * r(34) : 15 + 10 * r(34)) * Math.PI / 180);
  const flat = kind < 2 && floors > 1 && !U.old && (floors > 2 ? .5 : zone === 3 ? .04 : .15); U.raw = kind === HOUSE && floors > 1 && !U.old && zone < 3 && r(35) < .07;
  U.form = U.raw || q < flat ? 'deck' : hut || q > .93 && kind === HOUSE && !U.old ? 'shed' : kind === SHED || kind === CHURCH ? 'gable' : r(36) < .45 ? 'gable' : r(36) < .80 ? 'hip' : 'both'; if (!U.R && U.form !== 'deck') U.form = (U.apex = peak(U.walls)) ? 'tent' : 'deck'; if (U.raw) { U.m1 = BLOCK; U.c1 = RAW(r(26)); U.split = U.H; }
  U.over = hut ? .3 : kind === SHED ? .5 : .55 + .55 * r(37); U.parapet = kind === SHOP && U.form !== 'deck' && !U.old && r(38) < .42 && U.R ? .7 + .5 * r(39) : U.form === 'deck' ? .75 + .3 * r(39) : 0;
  // skirt roof over the ground floor, or a porch on a single storey
  const F = U.front, clear = Math.min(F.road - .12, F.free < 1.5 ? F.free * .8 : 9); U.skirt = 0; U.porch = 0; U.skirtColor = SKIRT(r(41)); U.skirtAge = .45 + .5 * r(42);
  if (kind < 2 && floors > 1 && !U.raw && r(43) < (U.old ? .95 : zone === 0 ? .7 : .35)) { const d = Math.min(.8 + .45 * r(44), clear); if (d > .27) U.skirt = d; } else if (kind < 2 && floors === 1 && !hut && F.L > 3.4 && r(43) < (kind === SHOP ? .6 : zone > 1 ? .5 : .3)) { const d = Math.min(1.3 + 1.2 * r(44), clear - .25); if (d > .8) U.porch = d; }
  if (U.skirt || U.porch) for (const G of U.walls) if (G.front) for (const u of [0, .5, 1]) { const o = street(G.x + G.tx * G.L * u + G.nx, G.z + G.tz * G.L * u + G.nz); if (o && o.d - o.way.hw < .35 + (U.porch || U.skirt) && roadGap(G, o) < Math.max(U.porch, U.skirt) + .1) { U.skirt = U.porch = 0; return; } }   // another road is closer than the one it faces
}

// a point that every wall looks at from inside, and the length of all walls; nothing for outlines like a U, which have no such point
export function peak(walls) {
  let x = 0, z = 0, s = 0; for (const f of walls) { x += (f.x + f.tx * f.L / 2) * f.L; z += (f.z + f.tz * f.L / 2) * f.L; s += f.L; } x /= s; z /= s;
  for (let i = 0; i < 40; i++) { let far = 0; for (const f of walls) { const h = (x - f.x) * f.nx + (z - f.z) * f.nz + .8; if (h > .01) { x -= f.nx * h; z -= f.nz * h; far = Math.max(far, h); } } if (far < .4) return [x, z, s]; }
}

// ---------- drawing with walls
const put = (k, F, u, n, y, a, b, X, Y, Z, col, type, seed) => k.put(F.x + F.tx * u + F.nx * n, y, F.z + F.tz * u + F.nz * n, a, b, X, Y, Z, col, type, seed);
export function panel(k, F, u0, u1, y0, y1, n, col, type = PLAIN, seed = 0, q0 = u0, q1 = u1, v0 = 0, v1 = y1 - y0) { if (k.n + 4 > k.room) k.grow(k.room * 2); const X = F.nx * 127, Z = F.nz * 127; put(k, F, u0, n, y0, q0, v0, X, 0, Z, col, type, seed); put(k, F, u1, n, y0, q1, v0, X, 0, Z, col, type, seed); put(k, F, u1, n, y1, q1, v1, X, 0, Z, col, type, seed); put(k, F, u0, n, y1, q0, v1, X, 0, Z, col, type, seed); k.tie(); }
// a strip that slopes from its low edge (y0, n0) to its high edge (y1, n1)
export function strip(k, F, u0, u1, y0, n0, y1, n1, col, type = ROOF, seed = 0) { if (k.n + 4 > k.room) k.grow(k.room * 2); const L = Math.hypot(y1 - y0, n1 - n0) || 1, c = (y1 - y0) / L * 127, Y = (n0 - n1) / L * 127, X = F.nx * c, Z = F.nz * c; put(k, F, u0, n0, y0, u0, 0, X, Y, Z, col, type, seed); put(k, F, u1, n0, y0, u1, 0, X, Y, Z, col, type, seed); put(k, F, u1, n1, y1, u1, L, X, Y, Z, col, type, seed); put(k, F, u0, n1, y1, u0, L, X, Y, Z, col, type, seed); k.tie(); }
export const turned = (F, u, n, s) => { const x = F.x + F.tx * u + F.nx * n, z = F.z + F.tz * u + F.nz * n; return s > 0 ? { x, z, tx: -F.nx, tz: -F.nz, nx: F.tx, nz: F.tz } : { x, z, tx: F.nx, tz: F.nz, nx: -F.tx, nz: -F.tz }; };   // the side of something that stands out from a wall; s > 0 looks to the right
export function slab(k, F, u0, u1, y0, y1, n0, n1, col, type = PLAIN, seed = 0) {
  panel(k, F, u0, u1, y0, y1, n1, col, type, seed); const d = n1 - n0; panel(k, turned(F, u1, n1, 1), 0, d, y0, y1, 0, col, type, seed); panel(k, turned(F, u0, n0, -1), 0, d, y0, y1, 0, col, type, seed);
  strip(k, F, u0, u1, y1, n1, y1 + 1e-4, n0, col, type, seed); strip(k, F, u0, u1, y0, n0, y0 + 1e-4, n1, col, type, seed);
}
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// ---------- walls and roofs: always there
export function shell(k, U) {
  if (U.sv) return surveyShell(k, U); if (U.spec) return oldShell(k, U);
  const st = (U.old ? OLD : 0) | (U.full ? FULL : 0), eave = U.top - U.base, cut = U.split && U.split < eave ? U.split : eave;
  for (const F of U.walls) {
    const s = st | (F.blank ? BLANK : 0) | (F.front ? FRONT : 0), sid = U.seed * 4 + F.i, type = U.kind + 16 * F.door, foot = U.stilts ? -.25 : Math.min(F.lo - 1 - U.base, -.3), par = U.parapet && U.form === 'deck' ? U.parapet : 0;
    k.look(U.m0 | s, U.age, F.L / F.nb, U.H, eave); panel(k, F, 0, F.L, U.base + foot, U.base + cut, 0, U.c0, type, sid, 0, F.nb, foot, cut);
    if (cut < eave || par) { k.look(U.m1 | s, U.age, F.L / F.nb, U.H, eave); panel(k, F, 0, F.L, U.base + cut, U.top + par, 0, U.c1, type, sid, 0, F.nb, cut, eave + par); }
  }
  if (U.kind === CHURCH && U.R) { const f = U.front, x = f.x + f.tx * f.L / 2 - f.nx * .15, z = f.z + f.tz * f.L / 2 - f.nz * .15, t = Math.atan2(f.tz, f.tx), y = U.top - .3, h = Math.min(U.R[2], U.R[3]) * U.slope + 1.5; k.look(1, .5); k.box(x, y, z, .12, h, .12, t, WHITE); k.box(x, y + h - .62, z, .72, .12, .12, t, WHITE); }
  if (U.stilts) { const [x, z, a, b, t] = U.R, c = Math.cos(t), s = Math.sin(t); k.look(1, .8); for (let i = 0; i < 6; i++) { const u = (i % 3 - 1) * (a - .12), v = (i < 3 ? -1 : 1) * (b - .12), px = x + u * c - v * s, pz = z + u * s + v * c; k.box(px, U.lo - .8, pz, .16, U.base - U.lo + .6, .16, t, POST); } }
  roofOver(k, U, false); const F = U.front;
  if (U.parapet && U.form !== 'deck') { k.look(PLASTER | BLANK, U.age, 3, 3, U.top - U.base + U.parapet); const h = U.parapet, y = U.top - .02, sd = U.seed * 4; for (const [e, q] of [[0, .45], [.16, .75], [.32, 1]]) { const a = F.L * e, b = F.L * (1 - e); panel(k, F, a, b, y, y + h * q, .06, U.c1, HOUSE, sd, a / 3, b / 3, y - U.base, y + h * q - U.base); panel(k, turned(F, b, .06, 1), 0, .2, y, y + h * q, 0, U.c1, HOUSE, sd); panel(k, turned(F, a, -.14, -1), 0, .2, y, y + h * q, 0, U.c1, HOUSE, sd); strip(k, F, a, b, y + h * q, .06, y + h * q + .01, -.14, SLAB, PLAIN); panel(k, turnBack(F), F.L - b, F.L - a, y - .6, y + h * q, .14, U.c1, HOUSE, sd); } }
  k.look(bare(U.skirtColor), U.skirtAge);
  if (U.skirt) for (const G of U.walls) if (G.front) { const d = Math.min(U.skirt, G.road - .1), y = U.base + U.H - .04; if (d > .25) { const l = G === F && G.free > 0 ? sideRoom(U, G, -1) : 0, m = sideRoom(U, G, 1); strip(k, G, -l, G.L + m, y - d * .30, d, y, .0, U.skirtColor, ROOF, U.seed * 4 + 1); } }
  if (U.porch) { const y = U.top - .12 - U.porch * .2; strip(k, F, .1, F.L - .1, y - .02, U.porch, U.top - .1, 0, U.skirtColor, ROOF, U.seed * 4 + 1); }
}
const turnBack = F => ({ x: F.x + F.tx * F.L, z: F.z + F.tz * F.L, tx: -F.tx, tz: -F.tz, nx: -F.nx, nz: -F.nz });
const sideRoom = (U, F, s) => { const o = U.walls[(U.walls.indexOf(F) + (s > 0 ? 1 : U.walls.length - 1)) % U.walls.length]; return Math.min(.2, o.free * .4); };   // how far a strip may pass the end of its wall
// trims: false draws the sheets, true only the boards and gutters along their edges
export function roofOver(k, U, trims) {
  const eave = f => f.eave ?? clamp(Math.min(f.free < 1.5 ? f.free * .45 : 9, f.road === undefined ? 9 : f.road + .1, U.over, f.front && U.parapet ? .04 : f === U.front && U.porch ? .12 : 9), .04, 1.2), wall = (a, b, c, h) => { k.look(U.m1 | BLANK, U.age, 3, 3, U.top - U.base + h); const L = Math.hypot(a[0] - b[0], a[2] - b[2]) / 3, y = U.top - U.base; k.tri(a, b, c, U.c1, HOUSE, U.seed * 4, [[0, y], [L, y], [L / 2, y + h]]); }, sheet = () => k.look(bare(U.roof), U.roofAge), sd = U.seed * 4 + 3, y = U.top, col = U.roof;
  const edge = (a, b, h, gut) => { if (U.deep) h = U.deep; const c = U.trim ?? (U.kind === SHED || U.zone > 1 && hash(U.seed, 46) < .4 ? POST : mix(U.zone < 2 ? WHITE : POST, U.c1, .4)), dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L, P = (p, o, d) => [p[0] + nx * o, p[1] - d, p[2] + nz * o], g = .11; if (L < .3) return; k.look(1, U.roofAge); const [o, d] = U.spec ? [.006, -.012] : [-.03, .012]; k.quad(P(a, o, h), P(b, o, h), P(b, o, d), P(a, o, d), c, PLAIN); if (gut) { k.look(0, U.roofAge); k.quad(P(a, g, .13), P(b, g, .13), P(b, g, .02), P(a, g, .02), gut, METAL, 0, [[0, 0], [L, 0], [L, .11], [0, .11]]); k.quad(P(a, -.02, .15), P(b, -.02, .15), P(b, g, .13), P(a, g, .13), gut, METAL, 0, [[0, 0], [L, 0], [L, .11], [0, .11]]); k.quad(P(a, g, .05), P(b, g, .05), P(b, -.02, .05), P(a, -.02, .05), DARK); } };
  if (U.form === 'deck') { if (trims) return; k.look(1, .9); const r = U.R ? U.walls.flatMap(f => [f.x, f.z]) : W.bld[U.id].ring; k.cap(r, U.top + .02, hex('#8f8c84')); return; }
  if (U.form === 'tent') {                                                                                               // odd outlines: every wall carries a slope to one point
    const [x, z, s] = U.apex, rise = clamp(s * .125 * U.slope, .5, 3.5); sheet();
    const N = U.walls.length, out = U.walls.map((f, i) => { const p = U.walls[(i + N - 1) % N], c = 1 + f.nx * p.nx + f.nz * p.nz, o = .4 / Math.max(c, .5); return [f.x + (f.nx + p.nx) * o, y - .1, f.z + (f.nz + p.nz) * o]; });
    U.walls.forEach((f, i) => { const a = out[i], b = out[(i + 1) % N], h = (x - f.x) * f.nx + (z - f.z) * f.nz; if (trims) edge(a, b, .17, null); else k.tri(a, b, [x, y + rise, z], col, ROOF, sd, [[0, 0], [f.L, 0], [(x - f.x) * f.tx + (z - f.z) * f.tz, Math.hypot(h, rise)]]); }); return;
  }
  // the ridge runs along the row in terraces, else along the longer side
  let [x, z, a, b, t] = U.R, w = U.walls; const row = U.parapet || U.zone < 2 && (w[1].free < .4 || w[3].free < .4), swap = U.ridge ?? (row ? U.front.i & 1 : b > a !== (hash(U.seed, 47) < .12 && Math.min(a, b) / Math.max(a, b) > .7)); if (swap) { [a, b] = [b, a]; t += Math.PI / 2; w = [w[3], w[0], w[1], w[2]]; }
  const [oF, oR, oB, oL] = w.map(eave), c = Math.cos(t), s = Math.sin(t), P = (p, q, h) => [x + p * c - q * s, h, z + p * s + q * c], g = U.slope, form = U.form === 'shed' ? 'shed' : U.form !== 'gable' && (U.spec || Math.min(oF, oR, oB, oL) > .2 && a > b * .7) ? U.form : 'gable', gutter = U.gutter !== undefined ? U.gutter : U.kind !== SHED && !U.hut && U.zone < 3 && hash(U.seed, 48) < .55 ? (hash(U.seed, 49) < .5 ? WHITE : mix(col, STEEL, .5)) : null, S = Math.hypot(1, g);
  sheet();
  if (form === 'shed') { const e = U.front.i === (swap ? 3 : 0) ? 1 : -1, hi = y + 2 * b * g * .8, G = g * .8, m = Math.hypot(1, G); const lo_ = [P(-a - oL, e * (b + (e > 0 ? oF : oB)), y - oF * G), P(a + oR, e * (b + (e > 0 ? oF : oB)), y - oF * G), P(a + oR, -e * (b + .15), hi + .15 * G), P(-a - oL, -e * (b + .15), hi + .15 * G)];
    if (trims) { e > 0 ? edge(lo_[0], lo_[1], .13, null) : edge(lo_[1], lo_[0], .13, null); return; } const L = (2 * b + .15 + oF) * m; e > 0 ? k.quad(...lo_, col, ROOF, sd, [[-a, 0], [a, 0], [a, L], [-a, L]]) : k.quad(lo_[1], lo_[0], lo_[3], lo_[2], col, ROOF, sd, [[a, 0], [-a, 0], [-a, L], [a, L]]);
    k.look(U.m1 | BLANK, U.age, 3, 3, U.top - U.base + 2 * b * G); const v = y - U.base; wall(P(a, b, y), P(a, -b, y), P(a, -e * b, hi), 2 * b * G); wall(P(-a, -b, y), P(-a, b, y), P(-a, -e * b, hi), 2 * b * G); const A = P(e * a, -e * b, y), B = P(-e * a, -e * b, y); k.quad(A, B, [B[0], hi, B[2]], [A[0], hi, A[2]], U.c1, HOUSE, sd, [[0, v], [a / 1.5, v], [a / 1.5, v + hi - y], [0, v + hi - y]]); return; }
  const yr = y + b * g, yF = y - oF * g, yB = y - oB * g;
  if (form === 'gable') {
    if (trims) { if (oF > .13) edge(P(-a - oL, b + oF, yF), P(a + oR, b + oF, yF), .17, gutter); if (oB > .13) edge(P(a + oR, -b - oB, yB), P(-a - oL, -b - oB, yB), .17, gutter); if (oR > .1) { edge(P(a + oR, b + oF, yF), P(a + oR, 0, yr), .19); edge(P(a + oR, 0, yr), P(a + oR, -b - oB, yB), .19); } if (oL > .1) { edge(P(-a - oL, -b - oB, yB), P(-a - oL, 0, yr), .19); edge(P(-a - oL, 0, yr), P(-a - oL, b + oF, yF), .19); } cap(P(-a - oL, 0, yr), P(a + oR, 0, yr)); return; }
    k.quad(P(-a - oL, b + oF, yF), P(a + oR, b + oF, yF), P(a + oR, 0, yr), P(-a - oL, 0, yr), col, ROOF, sd, [[-a - oL, 0], [a + oR, 0], [a + oR, (b + oF) * S], [-a - oL, (b + oF) * S]]); k.quad(P(a + oR, -b - oB, yB), P(-a - oL, -b - oB, yB), P(-a - oL, 0, yr), P(a + oR, 0, yr), col, ROOF, sd + 4, [[a + oR, 0], [-a - oL, 0], [-a - oL, (b + oB) * S], [a + oR, (b + oB) * S]]);
    wall(P(a, b, y), P(a, -b, y), P(a, 0, yr - .03), b * g); wall(P(-a, -b, y), P(-a, b, y), P(-a, 0, yr - .03), b * g); return;
  }
  // hip, or hip with a small gable at the top of each end
  const o = Math.min(oF, oR, oB, oL), A = a + o, B = b + o, ye = y - o * g, f = form === 'hip' ? Math.min(1, a / b) : U.share || Math.min(.62, a / b * .8), ym = ye + B * f * g, r = A - B * f, h = B * (1 - f); 
  if (trims) { for (const [p, q] of [[P(-A, B, ye), P(A, B, ye)], [P(A, B, ye), P(A, -B, ye)], [P(A, -B, ye), P(-A, -B, ye)], [P(-A, -B, ye), P(-A, B, ye)]]) edge(p, q, .17, gutter); cap(P(-r, 0, ye + B * g), P(r, 0, ye + B * g)); for (const e of [-1, 1]) for (const q of [-1, 1]) cap(P(e * A, q * B, ye), P(e * r, q * h, ym)); if (U.spec && h > .1) for (const e of [-1, 1]) { const m = P(e * r, 0, ye + B * g); edge(P(e * r, e * h, ym), m); edge(m, P(e * r, -e * h, ym)); } return; }
  for (const e of [1, -1]) {
    k.quad(P(-A * e, B * e, ye), P(A * e, B * e, ye), P(r * e, h * e, ym), P(-r * e, h * e, ym), col, ROOF, sd, [[-A, 0], [A, 0], [r, B * f * S], [-r, B * f * S]]); k.quad(P(A * e, B * e, ye), P(A * e, -B * e, ye), P(r * e, -h * e, ym), P(r * e, h * e, ym), col, ROOF, sd + 4, [[-B, 0], [B, 0], [h, B * f * S], [-h, B * f * S]]);
    if (h > .02) { k.quad(P(-r * e, h * e, ym), P(r * e, h * e, ym), P(r * e, 0, ye + B * g), P(-r * e, 0, ye + B * g), col, ROOF, sd, [[-r, B * f * S], [r, B * f * S], [r, B * S], [-r, B * S]]); }
  }
  if (h > .02) for (const e of [1, -1]) wall(P((r - .12) * e, h * e, ym), P((r - .12) * e, -h * e, ym), P((r - .12) * e, 0, ye + B * g - .03), h * g);
  function cap(p, q) { const dx = q[0] - p[0], dz = q[2] - p[2], L = Math.hypot(dx, dz); if (L < .3) return; if (U.spec) { const t = .15 / L, to = (a, b) => a.map((v, i) => v + (b[i] - v) * t); [p, q] = [to(p, q), to(q, p)]; } k.look(bare(col), U.roofAge); const nx = -dz / L * .17, nz = dx / L * .17, up = .035, c = mix(col, STEEL, .15); for (const e of [1, -1]) { const A = [p[0] + nx * e, p[1] - .03, p[2] + nz * e], B = [q[0] + nx * e, q[1] - .03, q[2] + nz * e], C = [q[0], q[1] + up, q[2]], D = [p[0], p[1] + up, p[2]]; e > 0 ? k.quad(A, B, C, D, c, METAL, 0, [[0, 0], [L, 0], [L, .17], [0, .17]]) : k.quad(B, A, D, C, c, METAL, 0, [[L, 0], [0, 0], [0, .17], [L, .17]]); } }
}

// ---------- small parts, only near the camera
// where openings() in facade.js puts a window, worked out with the same numbers: [middle, half width, bottom, top] in metres on the wall
function windowAt(U, F, b, fl) {
  if (F.blank || b === F.door && !fl || U.kind > 1) return null; const sid = U.seed * 4 + F.i, id = b + fl * 64; if (U.kind === SHOP && !fl && F.front && hash(sid, id + 99) < .80) return null; const bw = F.L / F.nb, B = k => hash(U.seed, k); if (hash(sid, id) > (U.full ? .96 : F.front ? (b & 1 ? .85 : 2) : .60)) return null;
  const up = U.old && fl, hx = up ? bw * .5 - .16 - .25 * B(111) : Math.min(.42 + .42 * B(111) + .16 * (hash(sid, id + 4096) - .5), bw * .5 - .22), hy = up ? .52 + .12 * B(112) : .42 + .22 * B(112), sill = .92 + .12 * B(113) + fl * U.H; return [(b + .5) * bw + (U.old ? 0 : (B(113) - .5) * .3), hx, sill, sill + hy * 2];
}
const sign = (k, F, u, w, y, h, n, i, square) => { const a = square ? i / 8 : i % 4 / 4, b = square ? 0 : 1 - (Math.floor(i / 4) + 1) / 16; panel(k, F, u, u + w, y, y + h, n, WHITE, SIGN, Math.floor(F.x * 7 + F.z * 13 + u * 5) & 65535, a + .002, a + (square ? .125 : .25) - .002, b + .0015, b + (square ? .125 : .0625) - .0015); };
// which painted name: numbered along 8 m squares so that the same one never comes back within 60 m
const shopName = (U, i) => ((Math.floor(U.x / 8) + 21 * Math.floor(U.z / 8) + i * 13) % 56 + 56) % 56;
export function pot(k, F, u, n, y, s) {
  const c = s < .4 ? hex('#8a5238') : s < .7 ? hex('#a9a69c') : hex('#3f4a48'), h = .2 + s * .16, w = .1 + s * .05; k.look(1, .6); const leaf = LEAF[Math.floor(s * 37) % 3], x = F.x + F.tx * u + F.nx * n, z = F.z + F.tz * u + F.nz * n, H = .3 + s * .55; k.cyl(x, z, y - .1, y + h, w * .75, w, c, 8); k.cyl(x, z, y + h - .04, y + h - .03, w, .01, DARK, 8);
  k.look(0); const wide = s * 13 % 1 < .5 ? .036 : .085; for (let i = 0; i < 12; i++) { const a = i * 2.4 + s * 20, C = Math.cos(a), S = Math.sin(a), r = .16 + .2 * ((i * 7 + 3) % 5) / 5, t = y + h + H * (.55 + .45 * ((i * 3) % 7) / 7), g = mix(leaf, [30, 44, 22], ((i * 5) % 7) / 9); k.quad([x + S * .03, y + h, z - C * .03], [x - S * .03, y + h, z + C * .03], [x + C * r - S * wide, t, z + S * r + C * wide], [x + C * r + S * wide, t, z + S * r - C * wide], g); k.tri([x + C * r + S * wide, t, z + S * r - C * wide], [x + C * r - S * wide, t, z + S * r + C * wide], [x + C * r * 1.9, t - .06 + .1 * (i & 1), z + S * r * 1.9], g); }
}
// a shirt, a pair of trousers or a towel on a line
export function cloth(k, F, u, w, y, h, n, col, t) {
  const P = (a, b) => [F.x + F.tx * (u + a * w) + F.nx * (n + b * .07), y - b * h, F.z + F.tz * (u + a * w) + F.nz * (n + b * .07)], q = (...p) => k.quad(...p.map(v => P(...v)), col);
  if (t < .45) { q([.22, 1], [.80, .97], [.80, .02], [.20, .02]); q([0, .36], [.11, .46], [.24, .28], [.20, .02]); q([.89, .46], [1, .36], [.80, .02], [.76, .28]); }
  else if (t < .7) { q([.24, .32], [.78, .32], [.76, .02], [.26, .02]); q([.20, 1], [.42, .98], [.50, .32], [.24, .32]); q([.60, .98], [.82, 1], [.78, .32], [.52, .32]); }
  else q([.02, .96], [.97, 1], [1, .01], [0, .01]);
}
// a steel water tank on its stand, a dish, and the posts and bars an unfinished house shows on its roof
export function tank(k, X, Z, y, t, R, h, col) { k.look(1, .8); for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.box(X + e * R * .7, y - .1, Z + f * R * .7, .06, .95, .06, t, STEEL); k.box(X, y + .8, Z, R * 2, .06, R * 2, t, DARK); k.look(1, .15); k.cyl(X, Z, y + .86, y + .86 + h, R, R, col, 14, METAL); k.cyl(X, Z, y + .86 + h, y + 1.02 + h, R, .12, col, 14, METAL); }
export function dish(k, F, u, y, a) { const x = F.x + F.tx * u - F.nx * .2, z = F.z + F.tz * u - F.nz * .2; k.look(1, .6); k.box(x, y - .9, z, .06, .9, .06, 0, STEEL); const C = Math.cos(a), S = Math.sin(a); let p = null; for (let i = 0; i <= 10; i++) { const v = i * .628, e = Math.cos(v) * .33, f = Math.sin(v) * .33, q = [x + S * e + C * (.12 + f * .5), y + f * .86, z - C * e + S * (.12 + f * .5)]; if (p) k.tri([x, y, z], p, q, hex('#9da1a0'), METAL); p = q; } }
export function stubs(k, U) { k.look(1, .8); for (const f of U.walls) for (let i = 0, m = Math.max(1, Math.round(f.L / 3)); i < m; i++) { const u = .15 + i * f.L / m, y = U.top + U.parapet; slab(k, f, u - .12, u + .14, y - .1, y + .3, -.26, 0, hex('#8f8c84')); for (const [e, g] of [[-.07, -.05], [.08, -.05], [-.07, -.2], [.08, -.2]]) { const v = y + .75 + .4 * hash(U.seed + i, 400 + (e > 0)); panel(k, f, u + e, u + e + .018, y + .25, v, g, hex('#5a3a2c')); } } }
export function details(k, U) {
  if (U.sv) return surveyDetails(k, U); if (U.spec) return oldDetails(k, U);
  const r = i => hash(U.seed, 300 + i), F = U.front, y0 = U.base, { H, floors, zone } = U, masonry = m => m === PLASTER || m === CONCRETE || m === BLOCK, clear = Math.min(F.road, F.free < 1.5 ? F.free : 9), wood = r(0) < .6 ? DARK : hex('#5e5347');
  roofOver(k, U, true);
  let ledge = 0, ledgeY = 0;                                                                                              // what a sign can stand on
  if (U.skirt) for (const G of U.walls) if (G.front) {
    const d = Math.min(U.skirt, G.road - .1), y = y0 + H - .04, lowY = y - d * .30; if (d <= .25) continue; if (G === F) { ledge = d; ledgeY = lowY; } k.look(1, .8); panel(k, G, -.05, G.L + .05, lowY - .09, lowY - .004, d - .04, wood, PLAIN);
    const n = Math.max(2, Math.round(G.L / (1.7 + r(1)))), posts = r(2) < .3 && G.free > 1.4; for (let i = 0; i <= n; i++) { const u = .05 + (G.L - .16) * i / n; if (posts && i % 2 === 0) { const g = height(G.x + G.tx * u + G.nx * d, G.z + G.tz * u + G.nz * d) - .15; slab(k, G, u, u + .07, g, lowY - .02, d - .14, d - .07, wood); } else { strip(k, G, u, u + .05, lowY - .52, .02, lowY - .04, d - .08, wood, PLAIN); panel(k, turned(G, u, 0, -1), 0, d - .06, lowY - .07, lowY - .02, 0, wood, PLAIN); } }
  }
  if (U.porch) {
    const d = U.porch, y = U.top - .14 - d * .2, n = Math.max(1, Math.round((F.L - .4) / 2.7)), w = masonry(U.m0) ? .09 + .05 * r(3) : .05, c = masonry(U.m0) ? mix(U.c0, WHITE, .4) : wood, rail = r(4) < .5 && U.kind !== SHOP; ledge = d; ledgeY = y; k.look(1, .7); slab(k, F, .1, F.L - .1, F.lo - .4, y0 - .03, 0, d - .1, SLAB); panel(k, F, .1, F.L - .1, y - .13, y, d - .05, wood, PLAIN);
    for (let i = 0; i <= n; i++) { const u = .2 + (F.L - .4) * i / n; slab(k, F, u - w, u + w, Math.min(F.lo, y0) - .3, y - .03, d - .2 - w, d - .2 + w, c); if (rail && i < n) { const v = u + (F.L - .4) / n, door = (F.door + .5) * F.L / F.nb; if (door < u || door > v) { if (w > .08) slab(k, F, u + w, v - w, y0 - .03, y0 + .72, d - .26, d - .14, c); else { for (const h of [.14, .74]) slab(k, F, u, v, y0 + h, y0 + h + .05, d - .22, d - .18, c); for (let q = u + .2; q < v - .05; q += .2) panel(k, F, q, q + .035, y0 + .16, y0 + .76, d - .2, c); } } } }
  }
  // openings: hoods, air conditioners, steps
  const hood = masonry(U.m1) && r(5) < .55, visor = U.old && floors > 1 && r(6) < .45, cool = zone < 2 ? .14 : .03;
  for (const G of U.walls) {
    const bw = G.L / G.nb; if (G.free > .45) for (let fl = 0; fl < floors; fl++) for (let b = 0; b < G.nb; b++) {
      const w = windowAt(U, G, b, fl); if (!w || y0 + w[2] < G.lo + .3) continue; const [u, hx, a, z] = w, under = G.front && fl === 0 && (U.skirt || U.porch), s = hash(U.seed * 4 + G.i, id_(b, fl)); if (hood && !under && !(U.old && fl)) { k.look(1, U.age); const o = Math.min(.42, G.free * .5); slab(k, G, u - hx - .14, u + hx + .14, y0 + z + .07, y0 + z + .14, 0, o, mix(U.c1, SLAB, .5)); }
      if (s < cool && G.free > .8 && !(G === F && (!fl || U.kind === SHOP || fl === 1 && !U.old && !U.skirt))) { k.look(2, .2 + .5 * r(7)); const m = u + (r(8) - .5) * hx; slab(k, G, m - .33, m + .33, y0 + a - .50, y0 + a - .08, .02, .42, WHITE, METAL); k.look(1, .8); slab(k, G, m - .3, m + .3, y0 + a - .56, y0 + a - .51, 0, .4, STEEL); }
    }
    if (G.door < 63) { const u = (G.door + .5) * bw, g = height(G.x + G.tx * u + G.nx * .4, G.z + G.tz * u + G.nz * .4), d = y0 - g; if (!(G === F && U.porch) && G.road !== undefined ? G.road > .5 : G.free > .6) { k.look(1, .8); for (let i = 0, m = clamp(Math.ceil(d / .2), 1, 5); i < m; i++) { const o = Math.min(.32 * (i + 1), Math.max(.2, G === F ? clear - .1 : 9)); slab(k, G, u - .62, u + .62, g - .3, y0 - .02 - i * d / m, 0, o, SLAB); } } }
  }
  if (visor && F.free > .5) { const o = Math.min(.5, clear * .6), y = y0 + H + .92 + .12 * hash(U.seed, 113) + 1.04 + .24 * hash(U.seed, 112) + .2; if (o > .2 && y < U.top) { k.look(bare(U.skirtColor), U.skirtAge); strip(k, F, .05, F.L - .05, y - .14, o, y, 0, U.skirtColor, ROOF, U.seed * 4 + 2); k.look(1, .7); for (let u = .2; u < F.L; u += 1.6) strip(k, F, u, u + .04, y - .4, 0, y - .15, o - .05, wood, PLAIN); } }
  // signs
  if (U.kind === SHOP) {
    const n = Math.max(1, Math.min(4, Math.floor(F.L / (3.1 + r(10))))), step = F.L / n; for (let i = 0; i < n; i++) {
      if (i && r(11 + i) < .3) continue; const w = Math.min(step - .25, 2.2 + 1.5 * r(15 + i)), h = w / 4 * (.85 + .3 * r(19 + i)), u = i * step + (step - w) * (.2 + .6 * r(23 + i)), top = U.parapet && floors < 2, y = top ? U.top + .02 : ledge ? ledgeY + .03 : Math.min(y0 + 2.6, floors > 1 ? y0 + H - h - .18 : U.top - h - .1), o = top ? .07 : ledge ? ledge - .08 : .03, id = shopName(U, i);
      k.look(1, .9); slab(k, F, u, u + w, y, y + h, o, o + .05, POST); if (ledge && !top) for (const e of [.2, .8]) strip(k, F, u + w * e, u + w * e + .03, y, Math.max(o - .6, .02), y + h * .8, o, wood, PLAIN); k.look(0, .1 + .85 * r(31 + i)); sign(k, F, u, w, y, h, o + .054, id);
    }
    if (r(35) < .4 && clear > 1.15 && floors > 1) { const s = .6 + .25 * r(36), u = r(37) < .5 ? .25 : F.L - .3, y = y0 + H + .25 + r(38) * .6, i = Math.floor(r(39) * 8) % 8; k.look(0, .3 + .5 * r(40)); for (const e of [1, -1]) sign(k, turned(F, u + e * .03, e > 0 ? s + .15 : .15, e), 0, s, y, s, 0, i, true); k.look(1, .9); slab(k, F, u - .02, u + .02, y + s, y + s + .03, 0, s + .2, DARK); slab(k, F, u - .02, u + .02, y - .03, y, 0, s + .2, DARK); }
    if (!ledge && floors > 1 && r(41) < .45) { const w = Math.min(F.L * .7, 1.6 + 1.4 * r(42)), u = (F.L - w) * r(43), y = y0 + H + .14 + (U.skirt ? .1 : 0); k.look(0, .2 + .6 * r(44)); sign(k, F, u, w, y, w / 4 * 1.05, .05, shopName(U, 4)); }
    if (!U.skirt && !U.porch && !U.parapet && clear > 1 && r(46) < .6) { const d = Math.min(1.1, clear - .15), y = y0 + 2.58, c = pickCloth(r(47)); k.look(0, .5); strip(k, F, .15, F.L - .15, y - d * .36, d, y, .02, c, PLAIN); panel(k, F, .15, F.L - .15, y - d * .36 - .16, y - d * .36, d, mix(c, WHITE, .35), PLAIN); }
  } else if (r(41) < .03 && zone < 3) { k.look(0, .5); sign(k, F, .3, 1.2, y0 + 1.9, .3, .03, 20); }
  // balcony, or washing hung out to dry
  let line = 0; if (floors > 1 && !U.old && !U.skirt && clear > 1.1 && r(50) < .55) {
    const d = Math.min(1.1, clear - .15), a = r(51) < .5 ? .05 : F.L * .4, b = F.L - .05, y = y0 + H, c = r(52) < .5 ? WHITE : r(52) < .8 ? DARK : hex('#4c6a5e'); line = d - .2; k.look(1, U.age); slab(k, F, a, b, y - .14, y - .01, 0, d, SLAB); k.look(0, .4); for (const [v, w] of [[y + .88, .05], [y + .10, .03]]) { slab(k, F, a, b, v, v + w, d - .07, d - .03, c); for (const [e, u] of [[-1, a], [1, b]]) panel(k, turned(F, u, e > 0 ? d - .05 : 0, e), 0, d - .05, v, v + w, 0, c); }
    if (r(53) < .4) panel(k, F, a, b, y + .02, y + .86, d - .05, mix(U.c0, WHITE, .3), PLAIN); else for (let u = a + .06; u < b; u += .125) panel(k, F, u, u + .018, y + .12, y + .9, d - .05, c);
  }
  if (r(54) < (zone < 3 ? .2 : .1) && (line || U.porch || floors > 1 && U.old && clear > .6)) { const n = line || (U.porch ? U.porch - .5 : .3), y = line ? y0 + H + 1.75 : U.porch ? U.top - .5 : y0 + H + 1.1, m = 3 + Math.floor(r(55) * 5); let u = F.L * .15 + r(56); k.look(0, .3); panel(k, F, F.L * .1, F.L * .95, y, y + .012, n, DARK); for (let i = 0; i < m && u < F.L * .9; i++) { const w = .3 + .4 * r(57 + i), h = .4 + .5 * r(65 + i); cloth(k, F, u, w, y, h, n, pickCloth(r(73 + i)), r(89 + i)); u += w + .08 + .2 * r(81 + i); } }
  // pipes, meter, tank, dish, plants
  if (U.kind < 2 && (zone < 2 || r(90) < .3)) { k.look(0, .5); if (r(91) < .6 && F.free > .4) { const u = r(92) < .5 ? .06 : F.L - .13; slab(k, F, u, u + .07, F.lo - .1, U.top - .05, .02, .09, WHITE); } if (r(93) < .6 ) { const u = clamp(Math.floor(r(94) * F.nb) * F.L / F.nb - .1, .16, F.L - .4), y = y0 + 1.55; slab(k, F, u, u + .2, y, y + .3, 0, .13, STEEL, METAL); panel(k, F, u + .08, u + .11, y + .3, Math.min(U.top, y0 + H - .1), .02, DARK); } }
  if (r(95) < .13 && U.R && zone < 3 && !U.hut) { const [x, z, a, b, t] = U.R, c = Math.cos(t), s = Math.sin(t), p = a * (r(96) - .5), q = -b * .45, X = x + p * c - q * s, Z = z + p * s + q * c, y = U.top + (U.form === 'deck' ? 0 : b * U.slope * .4), R = .42 + .13 * r(97), h = 1.3 + .5 * r(98); tank(k, X, Z, y, t, R, h, r(99) < .7 ? hex('#c8cbcc') : hex('#3f6f8f')); }
  if (r(100) < .16 && !U.hut && U.kind < 2) { dish(k, F, F.L * (.2 + .6 * r(101)), U.top + .8, r(102) * 6.28); }
  if (U.kind < 2 && F.free > .6 && (F.road ?? 9) > .7) for (let i = 0, m = Math.floor(r(110) * r(111) * 7); i < m; i++) { const u = F.L * r(112 + i), n = U.porch ? U.porch + .1 : .2, x = F.x + F.tx * u + F.nx * n, z = F.z + F.tz * u + F.nz * n; if (Math.abs(u - (F.door + .5) * F.L / F.nb) > .6 && n < clear) pot(k, F, u, n, height(x, z), r(120 + i)); }
  if (U.raw) { stubs(k, U); }
}
const id_ = (b, fl) => 9000 + b + fl * 64, pickCloth = v => CLOTH[Math.floor(v * CLOTH.length) % CLOTH.length];

// ---------- cells
let SIZE = 800; const tier = (size, far, draw) => ({ size, far, draw, cells: new Map(), live: [], mat: null }), small = tier(100, gone, details), fine = tier(64, { value: 90 }, surveyFine), TIERS = [small, fine];   // fine: pots, plants and goods of the surveyed houses
export async function initCity(rest) {                        // with rest it pauses now and then; without, all is done when it returns
  if (Q.low) SIZE = 300;                                   // smaller cells: fewer walls drawn a second time for the shadows
  city.mat = solidMaterial(); city.far = solidMaterial(false, true); gone.value = Q.low ? 55 : 170; fine.far.value = Q.low ? 40 : 90; for (const t of TIERS) t.mat = solidMaterial(true, false, null, t.far); census(); if (rest) await initHouses(rest, Q.low); else initHouses(); const put = (map, size, b, i) => { const x = Math.floor(b.x / size), z = Math.floor(b.z / size), key = size * 1e8 + x * 4096 + z; let c = map.get(key); if (!c) map.set(key, c = { x: (x + .5) * size, z: (z + .5) * size, y: 0, size, list: [], mesh: null, kit: null, i: 0 }); c.list.push(i); };
  W.bld.forEach((b, i) => { if (TAKEN.has(i) || b.gone) return; const far = Math.max(Math.abs(b.x), Math.abs(b.z)); put(city.cells, far < 400 ? Math.min(SIZE, 200) : far < 800 ? Math.min(SIZE, 400) : far < 1600 || Q.low ? SIZE : 1600, b, i); put(small.cells, small.size, b, i); if (isSurveyed(i)) put(fine.cells, fine.size, b, i); });
  for (const m of [city.cells, small.cells, fine.cells]) for (const c of m.values()) c.y = height(c.x, c.z);
  if (rest && Q.low) {
    // Build both blocks along the opening street (DRIVE_FROM in main.js)
    // before the first frame, even while the welcome camera is still far away.
    for (const c of city.cells.values()) if (distance(c, { x: -60, y: c.y, z: -160 }, c.size) < gone.value) {
      while (!work(c, shell, city.mat, performance.now() + 6)) await rest();
    }
    flushHouseTexture();
  }
}
const distance = (c, cam, size) => Math.hypot(Math.max(0, Math.abs(c.x - cam.x) - size / 2), c.y - cam.y, Math.max(0, Math.abs(c.z - cam.z) - size / 2));
// the walls are drawn first as bare depth, a hair farther back: their long shader then runs once a pixel and not for every house behind a house
const DEPTH = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 });
// carries on with a cell where the last frame stopped; true when it is finished
function work(c, draw, mat, end) {
  const k = c.kit ??= new Kit(c.list.length * (draw === shell ? 70 : 500)); while (c.i < c.list.length) { const i = c.list[c.i++]; for (const U of plans(W.bld[i], i)) draw(k, U); if (performance.now() > end) return false; }
  c.mesh = k.mesh(mat, draw === shell && c); shed(c.mesh.geometry); c.kit = null; c.i = 0; c.mesh.updateMatrix(); c.mesh.matrixAutoUpdate = false; if (draw === shell && !Q.low) { c.first = new THREE.Mesh(c.mesh.geometry, DEPTH); c.first.renderOrder = -1; c.mesh.add(c.first); } city.group.add(c.mesh); return true;
}
export function updateCity(cam, reach, budget = 6) {
  for (const s of city.sights || []) for (const o of s.children) if (o.matrixAutoUpdate) still(o);
  const end = performance.now() + budget, todo = [], off = (c, size) => distance(c, cam, size);
  for (const c of city.cells.values()) { const d = off(c, c.size); if (d < reach) { if (c.mesh) { c.mesh.visible = true; c.mesh.material = d > 180 ? city.far : city.mat; if (c.first) c.first.visible = d <= 100; c.mesh.castShadow = d < (Q.low ? 120 : 250); } else todo.push([d, c, false]); } else if (c.mesh) c.mesh.visible = false; }
  for (const t of TIERS) {
    const far = t.far.value, P = t.size, [i0, i1] = [cam.x - far, cam.x + far].map(v => Math.floor(v / P)), [j0, j1] = [cam.z - far, cam.z + far].map(v => Math.floor(v / P));
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const c = t.cells.get(P * 1e8 + i * 4096 + j); if (c && !c.mesh) { const d = off(c, P); if (d < far) todo.push([d, c, t]); } }
    t.live = t.live.filter(c => { const d = off(c, P); c.mesh.castShadow = d < (t === fine ? 25 : 60); if (d < far + 50) return true; city.group.remove(c.mesh); c.mesh.geometry.dispose(); c.mesh = null; return false; });
  }
  todo.sort((a, b) => a[0] - b[0]); let left = todo.length;
  for (const [, c, part] of todo) { if (!work(c, part ? part.draw : shell, part ? part.mat : city.mat, end)) break; if (part) part.live.push(c); left--; if (performance.now() > end) break; }
  flushHouseTexture();
  return left;
}
const SIGHTS = [tchi, basilica, crossing, casa, glorietta, rizalPark, oldHall, silungan, sanAgustin, sunYatSen, legaspi, palad, primark, ermita, santuario, mortuario, alitao, esplanade, mallari, callebudin, malagonlong, puli, cityhall, cityroad, labanan, isabel, lakawan, ese, despedidas, princesa, gibanga, mate, bai, baawin, ubli, baguio, rio, malao, putol, asis, urbiztondo, anos, bend, themePark, kamayan, paraiso, mainit, graceland, airsummit, candyfarm, terraces, cloudcap, luisPalad, eastCentral, playground, schoolLane, market, sumilang, recto, hospital, alfamart, station, bakery, substation, pagasa, chapel, west, iglesia, westOne, westThree, pttCorner, bdo, lucbanStalls, arches, funeralHouse, fronts, polito, cornerHouse, poblacionWest, eastFronts, eastPlaces, taaw, calumpang, ilasan, ngcp];   // each returns a group with its near and far versions
// nothing here moves: its place in the world is worked out once and not for every picture. Near versions are complete when they are added
const still = o => o.traverse(m => { m.updateMatrix(); m.matrixAutoUpdate = false; });
export async function buildLandmarks(rest) { city.sights = []; for (const f of SIGHTS) { city.sights.push(...[f()].flat()); if (rest) await rest(); } city.sights.forEach(still); city.group.add(...city.sights); await bridges(rest); }
