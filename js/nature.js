// Trees, bushes and grass around the viewer. Places come from the satellite land cover (trees only where the map
// shows trees), so they are typical, not surveyed. Every plant is planned once per 64 m square and then shown in one of three ways:
// a full model near the viewer, a light model to 150 m, and one picture that faces the viewer out to nature.reach.
import * as THREE from 'three';
import { W, height, hash, wall, coverAt, clamp, smooth, river, len } from './world.js';
import './kit.js';
import { city, TAKEN } from './city.js';
import { kept, open, leafy, paved as decked, bedded, gap } from './resort-ground.js';
import { lit, Q } from './light.js';
import { U } from './ground.js';
import { planted } from './landmarks/sights-chapels.js';
import { growth, RIPE } from './verge.js';
import { MODELS, LIVE, WIND, corners, buildModels, drawPlants, leafMaterial, leafShadow, farMaterial, farShadow, bladePatch, tuftPatch, weedPatch } from './plants.js';
export const nature = { group: new THREE.Group(), reach: 1500, time: LIVE.uT, near: false };
const C = 64, BLOCK = 12, cells = new Map(), blocks = new Map(), focus = { value: new THREE.Vector4() }, id = (i, j) => (i + 4096) * 8192 + j + 4096;
let farMat, farDepth, near, lows, eye, renderer, R0, R1, LOW, CAST;

// ---------- what grows where
const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = smooth(x - i), g = smooth(z - j), a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * f + (c - a) * g + (a - b - c + d) * f * g; };
// metres from a point to the nearest road edge, and to the nearest river's water
export function roadGap(x, z, bridges = true) {
  const S = W.seg, B = W.segB, c = B.cell(x, z); if (c < 0) return -9; let best = 40; const [O, E] = W.old, ex = E[0] - O[0], ez = E[1] - O[1], u = clamp(((x - O[0]) * ex + (z - O[1]) * ez) / (ex * ex + ez * ez), 0, 1); if (bridges) best = Math.min(best, Math.hypot(x - O[0] - u * ex, z - O[1] - u * ez) - 5);
  for (let q = B.start[c]; q < B.start[c + 1]; q++) { const s = B.items[q], o = W.ways[S.way[s]]; if (o.bridge && !bridges) continue; const X = S.ax[s], Z = S.az[s], dx = S.bx[s] - X, dz = S.bz[s] - Z, m = best + o.hw; if (x < X - m && x < X + dx - m || x > X + m && x > X + dx + m || z < Z - m && z < Z + dz - m || z > Z + m && z > Z + dz + m) continue; const t = clamp(((x - S.ax[s]) * dx + (z - S.az[s]) * dz) / (S.len[s] ** 2), 0, 1), d = len(x - X - t * dx, z - Z - t * dz) - o.hw; if (d < best) best = d; } return best;
}
export function riverGap(x, z) { const r = river(x, z); return !r ? 40 : r.d < 1.5 && height(x, z) < r.y + .1 ? Math.min(r.d, 0) : Math.min(r.d, 40); }   // low ground at the edge is under water too
const TURN = .35, cs = Math.cos(TURN), sn = Math.sin(TURN);
// the points of one city-wide staggered planting grid that fall in square i, j, shaken by up to jit
function rows(i, j, step, salt, jit, f) {
  const x0 = i * C, z0 = j * C, u = (x0 + C / 2) * cs + (z0 + C / 2) * sn, v = -(x0 + C / 2) * sn + (z0 + C / 2) * cs, sv = step * .866, r = 46 + jit;
  for (let b = Math.floor((v - r) / sv); b <= (v + r) / sv; b++) for (let a = Math.floor((u - r) / step); a <= (u + r) / step; a++) {
    const h = Math.imul(a, 7919) + Math.imul(b, 104729) + salt, U = (a + (b & 1) * .5) * step, V = b * sv, gx = U * cs - V * sn, gz = U * sn + V * cs, k = typeof jit === 'number' ? jit : 0, wild = f.wild ? f.wild(gx, gz) : 1, x = gx + (hash(h, 1) - .5) * 2 * k * wild, z = gz + (hash(h, 2) - .5) * 2 * k * wild;
    if (x >= x0 && x < x0 + C && z >= z0 && z < z0 + C) f(x, z, h);
  }
}
// is the point in one of these rings [x, z, ...]? Asked for every tuft of grass, so only the rings of its own square of 64 m are measured; the lists only grow
const ringMap = new WeakMap();
export function within(list, x, z) {
  if (!list) return false; let q = ringMap.get(list);
  if (q?.n !== list.length) { q = { n: list.length, m: new Map() }; ringMap.set(list, q); for (const r of list) { const X = r.filter((_, i) => !(i % 2)), Z = r.filter((_, i) => i % 2), at = v => Math.floor(v / 64); for (let i = at(Math.min(...X)); i <= at(Math.max(...X)); i++) for (let j = at(Math.min(...Z)); j <= at(Math.max(...Z)); j++) { const k = i * 4096 + j; (q.m.get(k) || q.m.set(k, []).get(k)).push(r); } } }
  return !!q.m.get(Math.floor(x / 64) * 4096 + Math.floor(z / 64))?.some(r => gap(r, x, z) < 0);
}
// crop land is cut into rice fields with low grass banks between them: 7 to 10 = rice from young to ripe, 2 = bank or resting field
const FA = .5, fc = Math.cos(FA), fs = Math.sin(FA);
function crop(x, z) { const n = vn(x / 70, z / 70 + 5) * 9, u = (x * fc + z * fs + n) / 44, v = (z * fc - x * fs - n) / 29, i = Math.floor(u), j = Math.floor(v), q = hash(i * 7 + 3, j), du = Math.min(u - i, 1 - u + i) * 44, dv = Math.min(v - j, 1 - v + j) * 29; return q < .16 || du < .75 || dv < .75 ? 2 : within(RIPE, x, z) ? 10 : 7 + Math.floor(hash(i, j * 5 + 1) ** 1.3 * 3.99); }
// what the land is for the plants: satellite cover, but fields split into paddies, and the town centre paved (5) or mown (11)
const patio = (x, z) => Math.hypot(x + 12, z + 14) < 33;                                                 // in front of the basilica: a mown lawn, without trees or utility poles
const rice = (x, z) => within(W.rice, x, z);                                              // W.rice: rice fields seen from the street that the satellite picture takes for woods
export function land(x, z) { const g = patio(x, z) ? 2 : rice(x, z) ? 3 : coverAt(x, z); return g === 3 ? crop(x, z) : (g === 4 || g === 2) && (x * x + z * z < 5e5 || kept(x, z)) ? (g === 4 ? 5 : 11) : g; }
const pick = (r, ...w) => { for (const [i, p] of w) if ((r -= p) < 0) return i; return w[0][0]; };
const GAP = [2.4, 1.7, 1.5, 1.5, 2.6, 2.4, 2.8, 2, 2.2, 1.8, 2.4, 2.2, 2.4, 2.2], ROOM = [3.4, 1.5, 1.2, 1.2, 4.2, 3.6, 5, 2.9, 3.2, 3, 5, 4, 2.4, 2];   // free ground a trunk needs beside a road, and beside a wall
const marks = new Set(), paved = new Set(), spot = (x, z) => (x >> 1) * 65536 + (z >> 1);                            // where the landmarks stand: some of them, like the kiosks of the plaza, are not in wall()
export const onMark = (x, z, r) => { if (patio(x, z)) return true; for (let j = -r; j <= r; j += 2) for (let i = -r; i <= r; i += 2) if (marks.has(spot(x + i, z + j))) return true; return false; };
function bed(out, i, j, tree) { for (const [k, [m, s, x, z]] of bedded(i, j).entries()) if (m < 14 === tree) out.push(x, height(x, z) - .1, z, s, hash(k, x | 0) * 6.2832, hash(k, z | 0), .95, m); }   // gardens of the resorts
// the plants [x, z, ...] of a list that stand in square i, j: there are tens of thousands, and every square asks
const squared = new WeakMap(), NONE = [], inSquare = (list, i, j) => { let q = squared.get(list); if (q?.n !== list.length) { q = { n: list.length, m: new Map() }; squared.set(list, q); for (const p of list) { const k = id(Math.floor(p[0] / C), Math.floor(p[1] / C)); (q.m.get(k) || q.m.set(k, []).get(k)).push(p); } } return q.m.get(id(i, j)) || NONE; };
const sown = (out, i, j, trees) => { for (const [x, z, m, s, tone] of inSquare(planted, i, j)) if (m < 14 === trees) { const h = x * 37 + z * 11 | 0; out.push(x, height(x, z) - .06, z, s, hash(h, 7) * 6.2832, tone ?? hash(h, 8), .95, m); } };   // the gardens of the landmarks
// W.bed: ground [x, z, ...] without wild grass and herbs either, a river bed. W.clear: ground [x, z, ...] whose trees and bushes are known: only what the landmarks and the survey put there stands on it
export const cleared = (x, z) => within(W.clear, x, z) || rice(x, z);
const grove = (x, z) => smooth(vn(x / 230 + 31, z / 230) * 2.2 - .55);
function tall(i, j) {
  const known = [-1, 0, 1].flatMap(v => [-1, 0, 1].flatMap(u => inSquare(W.planted || NONE, i + u, j + v))).filter(p => p[0] > i * C - 14 && p[0] < i * C + C + 14 && p[1] > j * C - 14 && p[1] < j * C + C + 14), out = [], f = (x, z, h) => {
    const r = hash(h, 3), q = hash(h, 4), t = hash(h, 5), c = coverAt(x, z), lawn = c === 2 && land(x, z) === 11, y0 = W.dem[clamp(Math.floor((z - W.z0) / W.pz), 0, W.dh - 1) * W.dw + clamp(Math.floor((x - W.x0) / W.px), 0, W.dw - 1)], high = smooth((y0 - 430) / 330), town = c === 4 ? smooth(1 - (Math.hypot(x, z) - 500) / 700) : 0;
    let p = [0, .97, .05, .02, mix(.26, .09, town), .04, 0][c]; if (c > 3 && r > p) return; const river = riverGap(x, z); if (river < 1.3 || patio(x, z) || open(x, z)) return; if (c === 1) p -= .5 * smooth(vn(x / 90, z / 90 + 57) * 5 - 3.7) * (1 - high); else if (river < 9 && c < 4) p = .8;
    else if (lawn) p = .1; else if (c === 2 || c === 3) for (const [a, b] of [[13, 0], [-13, 0], [0, 13], [0, -13]]) if (coverAt(x + a, z + b) === 1) { p = .5; break; }                             // tree lines along the edges of the fields
    if (r > p || cleared(x, z)) return; const g = grove(x, z), coco = (c === 1 ? mix(.24, .86, g) : c === 4 ? .34 : .55) * (1 - high) * (river < 9 ? .4 : 1) * (leafy(x, z) ? .12 : 1);
    const m = q < coco ? pick(t, [1, .36], [2, .33], [3, .17], [0, .14]) : river < 10 && t < .5 ? 12 + (h & 1) : pick(t, [4, .17], [5, .15], [6, .12], [7, .15], [8, .15], [9, .13], [10, high ? .02 : .035], [11, .035], [12, high ? 0 : .04], [13, high ? 0 : .025]);
    const s = (m < 4 ? .84 : .74) + .42 * hash(h, 6) + high * .2; if (roadGap(x, z) < GAP[m] + (leafy(x, z) ? 4 : 0) || wall(x, z, false).d < ROOM[m] * s || onMark(x, z, ROOM[m] * s + 1.5) || decked(x, z) < ROOM[m] * s || known.some(p => Math.hypot(p[0] - x, p[1] - z) < 14)) return; out.push(x, height(x, z) - .1, z, s, hash(h, 7) * 6.2832, hash(h, 8), c === 1 ? .55 : .9, m);
  };
  for (const [x, z, m, s] of inSquare(W.planted || NONE, i, j)) if (m < 14) out.push(x, height(x, z) - .1, z, s, hash(x | 0, z | 0) * 6.2832, hash(z | 0, x | 0), .95, m);   // trees that landmarks know by place
  f.wild = (x, z) => 1 - .8 * grove(x, z); rows(i, j, 8.4, 11, 3.6, f); sown(out, i, j, true); bed(out, i, j, true); return new Float32Array(out);
}
// what grows below the trees and beside houses; only needed close by
function short(i, j) {
  const out = [], put = (x, z, h, m, s, shade) => out.push(x, height(x, z) - .06, z, s, hash(h, 7) * 6.2832, hash(h, 8), shade, m);
  rows(i, j, 4.1, 77, 2, (x, z, h) => {
    const c = land(x, z), r = hash(h, 3), t = hash(h, 4), road = roadGap(x, z); if (c > 6 && c < 11 || road < 1.7 || riverGap(x, z) < .3 || paved.has(spot(x, z)) || cleared(x, z)) return; const side = road < 11 ? 1 - Math.abs(road - 4.5) / 9 : 0, clump = vn(x / 19, z / 19 + 9), w = c ? wall(x, z, false).d : 9; if (w < .7 || onMark(x, z, 2) || decked(x, z) < 1 || wall(x, z, 'hard').d < .15) return; if (open(x, z)) { if (r < .1 && clump > .45) put(x, z, h, 19, .4 + .35 * hash(h, 6), .95); return; }
    if (w < 3.4 && c !== 1 || w < 2.2) { if (r < (c === 5 ? .1 : .34)) put(x, z, h, pick(t, [20, .3], [21, .3], [17, .14], [18, .1], [15, .1], [14, .06]), .75 + .4 * hash(h, 6), .9); return; }
    if (r > [0, .34 + .6 * side, .06 + .4 * side, .015 + .25 * side, .10, .03, 0][c] || c === 11) return; const m = clump > .62 && road > 2.6 && w > 2.4 && hash(h, 9) < .62 ? (h & 1 ? 14 : 16) : pick(t, [15, .24], [17, .28], [18, .2], [19, c === 1 ? .1 : .4], [0, 0]);
    put(x, z, h, m, (m === 14 || m === 16 ? .8 : .62) + .55 * hash(h, 6), c === 1 ? .6 : .95);
  });
  sown(out, i, j, false); bed(out, i, j, false); return new Float32Array(out);
}
const mix = (a, b, t) => a + (b - a) * t;
// for js/street.js: the trees of a square, 8 numbers each, and a way to plant hedges there and to clear the spots [x, z, r] where something else stands
const cellAt = (i, j) => { const k = id(i, j); let c = cells.get(k); if (!c) cells.set(k, c = { i, j }); return c; }, prune = c => { if (c.l && c.no) for (let k = 0; k < c.l.length; k += 8) if (c.no.some(q => Math.hypot(c.l[k] - q[0], c.l[k + 2] - q[1]) < q[2] + .35)) c.l[k + 3] = 0; };
export const trunks = (i, j) => cellAt(i, j).t ??= tall(i, j);
export function plant(i, j, list, no) { const c = cellAt(i, j); c.s = new Float32Array(list); c.no = no; for (const q of no || []) if (q[2] > 2.5) mow(q); prune(c); stale = true; }
export const plantsAt = (i, j) => { const c = { t: tall(i, j), l: short(i, j), no: cells.get(id(i, j))?.no }; prune(c); return c; };                    // everything planned for one square, for tools/check_nature.js
// tree trunks and bamboo clumps within 6 m, [x, z, radius, 0]: what the jeepney runs into. Only squares that are planted already, so nothing unseen is solid. The foot of a palm stands beside its spot, see palm() in plants.js
function squares(x, z, f) { for (let j = Math.floor((z - 6) / C); j <= Math.floor((z + 6) / C); j++) for (let i = Math.floor((x - 6) / C); i <= Math.floor((x + 6) / C); i++) { const c = cells.get(id(i, j)); if (c) f(c); } }
export function stems(x, z) {
  const out = []; squares(x, z, ({ t }) => { if (t) for (let k = 0; k < t.length; k += 8) { const X = t[k] - x, Z = t[k + 2] - z, m = t[k + 7]; if (X * X + Z * Z > 50) continue; const o = MODELS[m].o, s = t[k + 3], d = (o.lean || 0) * -.44 * s; out.push([t[k] + Math.cos(t[k + 4]) * d, t[k + 2] + Math.sin(t[k + 4]) * d, (m < 4 ? .21 : m < 12 ? 1.1 : .8) * o.r * s, 0]); } }); return out;
}
// has js/street.js something standing within r metres of this spot? Undefined until it has filled that square
export const filled = (x, z, r) => cells.get(id(Math.floor(x / C), Math.floor(z / C)))?.no?.some(q => Math.hypot(x - q[0], z - q[1]) < q[2] + r);

// ---------- near plants: every frame the ones in view are sorted into full and light models; a third set only casts shadows
const uCast = { value: new THREE.Vector4() }, sharp = s => s.right < 160;                  // is this the finer of the sun's two shadow maps?
const DYN = (n, usage = THREE.DynamicDrawUsage) => { const b = new THREE.InstancedInterleavedBuffer(new Float32Array(n * 8), 8); b.setUsage(usage); return b; };
const plants = (g, b) => { g.setAttribute('aI', new THREE.InterleavedBufferAttribute(b, 4, 0)); g.setAttribute('aJ', new THREE.InterleavedBufferAttribute(b, 4, 4)); return g; };
const share = g => { const o = new THREE.InstancedBufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(g.index); o.instanceCount = 0; return o; };
function mesh(g, m, n, order, cast) { const b = DYN(n), o = new THREE.Mesh(plants(share(g), b), m); o.frustumCulled = false; o.matrixAutoUpdate = false; o.receiveShadow = true; o.castShadow = !!cast; o.a = b.array; o.n = 0; o.max = n; o.b = b; o.renderOrder = order; nature.group.add(o); if (cast) { o.customDepthMaterial = cast; o.onBeforeShadow = (r, q, c, s) => { o.geometry.instanceCount = sharp(s) ? o.n : 0; }; o.onAfterShadow = () => { o.geometry.instanceCount = 0; }; } return o; }
const store = (o, a, k, big = 1) => { if (o.n < o.max) { const t = o.a, q = o.n++ * 8; for (let i = 0; i < 8; i++) t[q + i] = a[k + i]; t[q + 3] *= big; } };
const TWIN = { 3: 2, 5: 4, 6: 4, 8: 7, 11: 10, 13: 12 };                                      // these cast the shadow of a look-alike at their own height: six drawings fewer
const flush = o => { o.b.clearUpdateRanges(); if (o.n) { o.b.addUpdateRange(0, o.n * 8); o.b.needsUpdate = true; } };
const steps = Array.from({ length: 40 }, () => []);                                            // plants by distance, 5 m a step: drawn front to back, hidden leaves cost far less
const frustum = new THREE.Frustum(), M = new THREE.Matrix4(), ball = new THREE.Sphere();
function sortNear(camera) {
  frustum.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const e = LIVE.uEye.value.copy(camera.position); for (const m of near) for (const o of m) if (o) o.n = 0;
  const ci = Math.floor(e.x / C), cj = Math.floor(e.z / C), n = Math.ceil(R1 * 1.07 / C);
  for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const c = cells.get(id(ci + i, cj + j)); if (c) for (const a of [c.t, c.l, c.s]) if (a) for (let k = 0; k < a.length; k += 8) {
    const dx = a[k] - e.x, dy = a[k + 1] + 4 - e.y, dz = a[k + 2] - e.z, m = a[k + 7], small = m > 13, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d > R1 * 1.07 || small && d > LOW * 1.07) continue;
    const o = MODELS[m], like = small && o.row >= 0 ? o.row : m; const twin = TWIN[like] ?? like; if (d < CAST && near[twin][2]) store(near[twin][2], a, k, MODELS[like].top / MODELS[twin].top); const s = a[k + 3], r = Math.max(o.w, o.top * .5) * s + 1; ball.center.set(a[k], a[k + 1] + o.top * .5 * s, a[k + 2]); ball.radius = r * 1.15; if (!frustum.intersectsSphere(ball)) continue;
    steps[Math.min(39, d / 5 | 0)].push(a, k, d);
  } }
  for (const s of steps) { for (let i = 0; i < s.length; i += 3) { const a = s[i], k = s[i + 1], d = s[i + 2], m = a[k + 7], o = MODELS[m], like = m > 13 && o.row >= 0 ? o.row : m; if (near[m][0] && (d < R0 * 1.07 || o.row < 0)) store(near[m][0], a, k); if (d > R0 * .74 && o.row >= 0) store(near[like][1], a, k); } s.length = 0; }
  for (const m of near) for (const o of m) if (o) { flush(o); if (!o.castShadow) { o.geometry.instanceCount = o.n; o.visible = o.n > 0; } }
}

// ---------- far plants: blocks of 768 m, one drawing each, made once when the viewer comes near
const QUAD = new THREE.InstancedBufferGeometry(); QUAD.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); QUAD.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(12), 3)); QUAD.setIndex([0, 1, 2, 0, 2, 3]);
function farMesh(b, n) { const o = new THREE.Mesh(plants(share(QUAD), b), farMat); o.geometry.instanceCount = n; o.customDepthMaterial = farDepth; o.castShadow = o.receiveShadow = true; o.renderOrder = 4; o.onBeforeShadow = (r, q, c, s) => { const d = sharp(s) ? CAST : 24; uCast.value.set(d - .5, d, 1e8, 1e9); farDepth.uniformsNeedUpdate = true; }; o.matrixAutoUpdate = false; nature.group.add(o); return o; }
function finish(b) {
  let n = 0; for (const c of b.cells) n += c.t.length; const buf = DYN(n / 8, THREE.StaticDrawUsage); let at = 0, lo = 1e9, hi = -1e9; for (const c of b.cells) { buf.array.set(c.t, at); at += c.t.length; } for (let k = 1; k < n; k += 8) { lo = Math.min(lo, buf.array[k]); hi = Math.max(hi, buf.array[k]); }
  b.cells = null; b.mesh = farMesh(buf, n / 8); const s = BLOCK * C; if (n) b.mesh.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3((b.i + .5) * s, (lo + hi) / 2 + 10, (b.j + .5) * s), Math.hypot(s * .72, (hi - lo) / 2 + 14)); else b.mesh.visible = false;
}

// ---------- grass: patches of blades and tufts that are laid out anew around the viewer every frame. Height of the ground, free
// space and land cover come from one small table of numbers that slides along with the viewer
const N = 256, TX = 1.25, table = new Uint16Array(N * N * 4), field = { ox: 1e9, oz: 1e9, todo: [], tex: null };
const mown = [];                                            // floors on open land, the waiting sheds of js/street.js: no grass or rice comes through them
function mow(q) {
  if (mown.some(m => m[0] === q[0] && m[1] === q[1])) return; mown.push(q); if (mown.length > 12) mown.shift();
  const n = Math.ceil(q[2] / TX) + 1, a = Math.round(q[0] / TX), b = Math.round(q[1] / TX); for (let j = b - n; j <= b + n; j++) for (let i = a - n; i <= a + n; i++) if (i >= field.ox && j >= field.oz && i < field.ox + N && j < field.oz + N) sample(i, j); if (field.tex) field.tex.needsUpdate = true; for (const r of rings) r.seen.clear();
}
function sample(i, j) {
  const x = i * TX, z = j * TX, k = ((j & N - 1) * N + (i & N - 1)) * 4; if (within(W.lush, x, z)) { const y = height(x, z), e = y - (river(x, z)?.y ?? y - 1); table[k] = clamp((y + 50) * 28, 0, 65535); table[k + 1] = (clamp(e * 2.5 - .3, -5, 40) + 5) * 100; table[k + 2] = 1400; table[k + 3] = 12; return; }      // W.lush: a river island and its banks, full of grass wherever they stand out of the water
  const c = marks.has(spot(x, z)) ? 6 : land(x, z), road = roadGap(x, z, false), free = paved.has(spot(x, z)) || within(W.bed, x, z) ? -1 : Math.min(road, riverGap(x, z) - .2, wall(x, z, false).d - .1, decked(x, z), ...mown.map(q => Math.hypot(x - q[0], z - q[1]) - q[2]));
  table[k] = clamp((height(x, z) + 50) * 28, 0, 65535); table[k + 1] = (clamp(free, -5, 40) + 5) * 100; table[k + 2] = (clamp(road, -5, 40) + 5) * 100; table[k + 3] = c;
}
function slide(x, z, budget) {
  const t0 = performance.now(), ox = Math.round(x / TX) - N / 2, oz = Math.round(z / TX) - N / 2; let did = false;
  if (Math.abs(ox - field.ox) > 60 || Math.abs(oz - field.oz) > 60) { Object.assign(field, { ox, oz }); for (let k = 1; k < table.length; k += 4) table[k] = 0; field.todo = Array.from({ length: N }, (_, j) => j).sort((a, b) => Math.abs(b - N / 2) - Math.abs(a - N / 2)); did = true; }
  while (performance.now() - t0 < budget) {
    if (field.todo.length) { const j = field.oz + field.todo.pop(); for (let i = 0; i < N; i++) sample(field.ox + i, j); }
    else if (field.ox !== ox) { const s = Math.sign(ox - field.ox), i = s > 0 ? field.ox + N : field.ox - 1; for (let j = 0; j < N; j++) sample(i, field.oz + j); field.ox += s; }
    else if (field.oz !== oz) { const s = Math.sign(oz - field.oz), j = s > 0 ? field.oz + N : field.oz - 1; for (let i = 0; i < N; i++) sample(field.ox + i, j); field.oz += s; }
    else break; did = true;
  }
  if (did) field.tex.needsUpdate = true; return field.todo.length;
}
const FIELD = `uniform highp usampler2D uField; vec4 spot(ivec2 i){ uvec4 q=texelFetch(uField,i&${N - 1},0); return vec4(float(q.r)/28.-50.,float(q.g)*.01-5.,float(q.b)*.01-5.,float(q.a)); }
  vec4 field(vec2 w){ vec2 g=w/${TX}, b=floor(g), f=g-b; ivec2 i=ivec2(b); vec4 a=spot(i), c=spot(i+ivec2(1,0)), d=spot(i+ivec2(0,1)), e=spot(i+1), r=mix(mix(a,c,f.x),mix(d,e,f.x),f.y); r.w=f.x<.5?(f.y<.5?a.w:d.w):(f.y<.5?c.w:e.w); return r; }
  float h1(vec2 p){ return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5); } float vn1(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y); }`;
const PATCH = `attribute vec2 aO; attribute vec4 root; uniform vec4 uRing; uniform vec3 uEye; uniform float uT; varying vec2 vU; varying vec4 vC; varying float vF;\n${FIELD}\n${WIND}`;
// what a patch plant does with that table: land = how willing the ground is, verge = 0 at the cut edge of a road, 1 beyond it
const GROUND = `vec2 w=aO+root.xy; vec4 f=field(w); float r=root.z, q=root.w, n=vn1(w*.16), dE=distance(uEye,vec3(w.x,f.x,w.y)), verge=smoothstep(.9,2.6,f.z); bool pad=f.w>6.5&&f.w<10.5; float age=f.w-7.; bool lush=f.w>11.5; if(f.w>10.5&&!lush) verge=0.; float sere=lush?.06:f.w>10.5?.55:.45*smoothstep(.62,.30,n)*verge; vec3 cr=normalize(vec3(uEye.z-w.y,0.,w.x-uEye.x)+1e-5);
  float land=f.w<.5?0.:f.w<1.5?mix(.12,.95,smoothstep(.22,.62,n)):f.w<2.5?1.:f.w<3.5||f.w>6.5?1.:f.w<4.5?.7*smoothstep(.40,.66,n):f.w<5.5?.06:0.; if(f.z<4.&&(f.w<3.5||pad)) land=max(land,.95*(1.-smoothstep(2.4,4.,f.z))); land*=smoothstep(.05,1.1,f.y+.35*r); if(!pad&&verge<1.) land*=mix(smoothstep(.36,.66,vn1(w*1.6+9.)),1.,verge); float low=f.w>3.5&&f.w<5.5?.45:1.;
  if(pad){ mat2 fr=mat2(${fc.toFixed(5)},${(-fs).toFixed(5)},${fs.toFixed(5)},${fc.toFixed(5)}); vec2 g=fr*w; g.x=(floor(g.x/.44)+.5+(r-.5)*.24)*.44; w=g*fr; }`;
const GREEN = `vec3 green(float n,float r,bool pad,float age,float dry){ vec3 c=mix(vec3(.054,.068,.024),vec3(.112,.128,.046),n*.55+r*.45); if(fract(r*17.)<.15+dry) c=vec3(.19,.168,.080)*(.7+.6*fract(r*29.)); return pad?mix(mix(vec3(.066,.118,.018),vec3(.048,.082,.016),min(age*.5,1.)),vec3(.165,.135,.042),step(2.5,age))*(.75+.5*r):c; }`;
const BLADE = `${GROUND} float kind=position.z, t=position.y, a=r*47., tallness=(pad?.20+.17*min(age,2.)+.12*r:mix(.10+.15*r,mix(.13,.40,n)*(.55+.9*r),verge)*low)*(1.-smoothstep(uRing.x*(.45+.4*r),uRing.x*(.6+.4*r),dE)); vec3 di=vec3(cos(a),0.,sin(a)), si=normalize(mix(vec3(-di.z,0.,di.x),cr,.6)), transformed=vec3(0.), objectNormal=vec3(0.,1.,0.);
  if(kind<.5){ if(q<land&&tallness>.01){ 
      float b=(.15+.45*fract(r*9.))*t*t; transformed=vec3(w.x,f.x-.03,w.y)+tallness*(di*b+vec3(0.,t*(1.-.35*b),0.)+vec3(.8,0.,.6)*t*t*(.10*sin(uT*1.6+w.x*.3+w.y*.2)+.05*sin(uT*3.7+r*40.)))+si*position.x*(.0028+.0022*r)*(1.+dE*.17)*(1.-.5*t); objectNormal=normalize(vec3(di.x*.45,1.,di.z*.45)+si*position.x*.4); } vC=vec4(green(n,r,pad,age,sere)*(.68+.55*t),mix(.7,1.,t)); }
  else { if(f.w==1.&&q<.9*smoothstep(.75,.45,n)+.35*(1.-verge)&&f.y>-.4*r&&dE<uRing.x*(.6+.4*r)){ vec3 s2=vec3(-di.z,0.,di.x); float z=.022+.033*fract(r*31.); transformed=vec3(w.x,f.x+.012+.02*q,w.y)+(di*(t-.5)*2.2+s2*position.x*.55+vec3(0.,(t-.5)*(q-.5)*.9,0.))*z; } vC=vec4(mix(vec3(.10,.06,.028),vec3(.20,.135,.065),fract(r*53.))*(fract(r*7.)<.2?.5:1.),.8); }`;
const TUFT = `${GROUND} float far=smoothstep(12.,45.,dE), a=r*47., z=(pad?.26+.2*min(age,2.):lush?mix(.42,.95,n)*(.7+.6*r):f.w>10.5?.13:mix(.27,mix(.38,.85,n)*(.7+.6*r),verge)*low)*uRing.z, on=step(q,land*mix(1.,.42,smoothstep(uRing.x*.2,uRing.x*.7,dE)))*smoothstep(uRing.y*(.6+.5*r),uRing.y*(1.1+.5*r),dE)*(1.-smoothstep(uRing.x*(.62+.25*r),uRing.x*(.74+.25*r),dE)); if(pad&&uv.x>.8) on=0.;
  z*=pad?.85+.3*r:1.; vec3 si=normalize(mix(vec3(cos(a),0.,sin(a)),cr,.75*far+.1)), objectNormal=normalize(vec3(cos(a)*.3,1.,sin(a)*.3)); float t=position.y; vec3 transformed=on>0.?vec3(w.x,f.x-.04,w.y)+(si*position.x*1.15*(1.+uRing.z*.25)+vec3(0.,t,0.)+vec3(.8,0.,.6)*t*t*(.07*sin(uT*1.6+w.x*.3+w.y*.2)+.15*(r-.5)))*z*(.4+.6*on):vec3(0.);
  vF=on; vU=uv; vec3 g=green(n,r,pad,age,sere); if(lush) g*=vec3(1.05,1.4,1.); vC=vec4(g*vec3(6.6,6.,11.)*(.76+.24*t),mix(.62,1.,t));`;
const WEED = `${GROUND} float a=r*47., cT=cos(a), sT=sin(a), on=step(q,(f.w==1.?.95:f.w==2.?.4:f.w>10.5?0.:f.w==4.?.3*smoothstep(.45,.6,n):f.w==5.?.02:.1)*verge*smoothstep(.5,1.4,f.y))*(1.-smoothstep(uRing.x*(.7+.2*r),uRing.x*(.8+.2*r),dE)), z=(.7+.75*fract(r*13.))*(.6+.4*on); mat3 spin=mat3(cT,0.,sT,0.,1.,0.,-sT,0.,cT);
  vec3 objectNormal=spin*normal, transformed=on>0.?vec3(w.x,f.x-.04,w.y)+blow(spin*position*z,vec3(w.x,0.,w.y),aux.xyz,z):vec3(0.); vF=on; vU=uv; vC=vec4(tint.rgb*2.*mix(vec3(.75,.85,.8),vec3(1.2,1.1,.85),fract(r*5.)),tint.a*.9);`;
const grassMaterial = u => lit(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), s => {
  Object.assign(s.uniforms, LIVE, u); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${PATCH}\n${GREEN}`).replace('#include <beginnormal_vertex>', BLADE).replace('#include <begin_vertex>', '');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vC; uniform float uWet;').replace('#include <color_fragment>', 'diffuseColor.rgb=vC.rgb*(1.-.3*uWet);').replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal), nonPerturbedNormal=normal;')
    .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{ float b=max(dot(-normalize(vViewPosition),(viewMatrix*vec4(uSun,0.)).xyz),0.); reflectedLight.directDiffuse*=1.+1.1*b*b*b; reflectedLight.indirectDiffuse*=vC.a; }'); corners(s, true);
}, 'blade');
let rings = [];
// The table also tells how much can grow in a patch: 0 nothing (streets, roofs, paving), 1 a stray tuft (town yards), 2 anything. The same numbers as land and on in the shaders above; most patches of a town need no drawing
const WILL = [0, 1, 1, 1, .7, .06, 0], WEEDS = [.1, .95, .4, .1, .3, .02, .1], THIN = .1;
function growing({ size, weeds, seen }, ci, cj) {
  const key = (ci + 65536) * 131072 + cj + 65536; let v = seen.get(key); if (v !== undefined) return v; const n = N - 1, at = (i, j) => ((j & n) * N + (i & n)) * 4;
  const i0 = Math.floor(ci * size / TX), j0 = Math.floor(cj * size / TX), i1 = Math.ceil((ci + 1) * size / TX), j1 = Math.ceil((cj + 1) * size / TX); if (i0 <= field.ox || j0 <= field.oz || i1 >= field.ox + n || j1 >= field.oz + n) return 2;
  v = 0; for (let j = j0; j <= j1 && v < 2; j++) for (let i = i0; i <= i1; i++) {
    const k = at(i, j); if (table[k + 1] < 240) continue; const c = table[k + 3], road = table[k + 2] * .01 - 5, will = weeds ? road < .4 || c > 10 ? 0 : WEEDS[c] ?? .1 : c > 11 ? +(size > 5) : c < 4 && road < 5.5 ? 1 : WILL[c] ?? 1; if (will <= (v ? THIN : 0)) continue;
    let free = -5; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) free = Math.max(free, table[at(i + a, j + b) + 1] * .01 - 5); if (free < (weeds ? .5 : -.4)) continue; v = will > THIN ? 2 : 1; if (v > 1) break;
  }
  if (seen.size > 9000) seen.clear(); if (!field.todo.length) seen.set(key, v); return v;   // rows not worked out yet read as covered, and nothing is drawn on them
}
function ring(g, size, R, start, grow, max, make) {
  const u = { uField: { value: field.tex }, uRing: { value: new THREE.Vector4(R, start, grow, 0) } }, mat = make(u), q = g.attributes.root, tris = []; for (let i = 0; i < g.index.count; i += 3) tris.push([g.index.getX(i), g.index.getX(i + 1), g.index.getX(i + 2)]); tris.sort((a, b) => q.getW(a[0]) - q.getW(b[0])); g.setIndex(tris.flat());                     // the most willing plants first, so a thin patch is the start of a full one
  const sets = [0, 1].map(full => { const o = new THREE.Mesh(share(g), mat), b = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2); b.setUsage(THREE.DynamicDrawUsage); o.geometry.setAttribute('aO', b); if (!full) o.geometry.setDrawRange(0, tris.findIndex(t => q.getW(t[0]) > THIN) * 3); o.frustumCulled = false; o.matrixAutoUpdate = false; o.receiveShadow = true; o.renderOrder = 2; nature.group.add(o); return { o, b, n: 0 }; });
  const at = [], k = Math.ceil(R / size); for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) { const near = Math.hypot(Math.max(Math.abs(i) - 1, 0), Math.max(Math.abs(j) - 1, 0)) * size; if (near < R) at.push([i, j, Math.hypot(i, j)]); } at.sort((p, q) => p[2] - q[2]); rings.push({ sets, size, R, at, max, weeds: make.weeds, seen: new Map() });
}
function layRings(up) {
  const e = LIVE.uEye.value; for (const r of rings) {
    const { sets, size, R, at, max } = r; for (const s of sets) s.n = 0; let n = 0; if (up < R) { const ci = Math.floor(e.x / size), cj = Math.floor(e.z / size); for (const [i, j] of at) { if (n >= max) break; const x = (ci + i) * size, z = (cj + j) * size; ball.center.set(x + size / 2, height(x + size / 2, z + size / 2) + .5, z + size / 2); ball.radius = size * .75 + 1; if (!frustum.intersectsSphere(ball)) continue; n++; const how = growing(r, ci + i, cj + j); if (!how) continue; const s = sets[how - 1], k = s.n++ * 2; s.b.array[k] = x; s.b.array[k + 1] = z; } }
    for (const { o, b, n } of sets) { b.clearUpdateRanges(); b.addUpdateRange(0, n * 2); b.needsUpdate = n > 0; o.geometry.instanceCount = n; o.visible = n > 0; }
  }
}

// ---------- the two calls main.js makes
export const housed = (x, z) => { const w = wall(x, z); return w.d < 0 && w.i < W.bld.length && !TAKEN.has(w.i); };                    // inside an ordinary house: garden plants of the landmarks must not stand there
export async function initNature(max, r, rest) {
  const bare = new Map(); for (const q of W.bare || []) { const k = spot(q[0], q[1]); bare.has(k) ? bare.get(k).push(q) : bare.set(k, [q]); }                       // the paved points by square of 2 m: there are tens of thousands
  const onBare = (x, z) => { for (const i of [-2, 0, 2]) for (const j of [-2, 0, 2]) if (bare.get(spot(x + i, z + j))?.some(q => Math.hypot(q[0] - x, q[1] - z) < 1.2)) return true; return false; };
  W.bld.forEach((b, i) => { if (!b.lot) return; const xs = b.lot.filter((_, k) => !(k & 1)), zs = b.lot.filter((_, k) => k & 1), at = (l, s) => { const lo = Math.min(...l); return lo + (Math.max(...l) - lo) * s; };   // where a house was pulled down the lot goes wild
    for (let k = 0; k < 4; k++) { const x = at(xs, hash(i, k)), z = at(zs, hash(k + 40, i)); if (wall(x, z, false).d > 1.3 && roadGap(x, z) > 1.6 && riverGap(x, z) > 2 && !cleared(x, z) && !onBare(x, z)) planted.push([x, z, [18, 15, 18, 17, 14][k % 5], .45 + hash(i, k + 80) * .4]); } });
  planted.push(...growth().filter(([x, z]) => !cleared(x, z)), ...(W.planted || []).filter(p => p[2] > 13));      // bananas and shrubs have no trunk to run into
  for (const list of [planted, W.planted || []]) list.splice(0, list.length, ...list.filter(([x, z]) => !housed(x, z) && roadGap(x, z) > 0));
  if (rest) await rest(); renderer = r; const L = Q.low; for (const o of city.sights) { if (rest) await rest(); o.updateMatrixWorld(true); o.traverse(m => { const P = m.geometry?.attributes.position; if (!P || m.isInstancedMesh) return; const D = P.data || P, a = D.array, e = m.matrixWorld.elements, n = D.stride || P.itemSize; let was; for (let i = P.offset || 0; i < a.length; i += n) { const x = a[i], y = a[i + 1], z = a[i + 2], k = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]), s = spot((e[0] * x + e[4] * y + e[8] * z + e[12]) * k, (e[2] * x + e[6] * y + e[10] * z + e[14]) * k); if (s !== was) marks.add(was = s); } }); } for (const [x, z] of W.bare || []) { marks.add(spot(x, z)); paved.add(spot(x, z)); } for (const [x, z] of W.apron || []) paved.add(spot(x, z)); W.apron = W.bare = null; [R0, R1, LOW, CAST] = L ? [0, 75, 60, 40] : [32, 150, 100, 60]; await buildModels(rest); await drawPlants(r, rest); if (rest) await rest();
  const fade = (a, b, c, d) => ({ uFade: { value: new THREE.Vector4(a, b, c, d) } }), m0 = leafMaterial('plant', fade(-2, -1, R0 * .86, R0)), m1 = leafMaterial('plant', fade(L ? -2 : R0 * .76, L ? -1 : R0 * .86, R1 * .9, R1), true), l0 = leafMaterial('plant', fade(-2, -1, LOW * .5, LOW * .6)), l1 = leafMaterial('plant', fade(L ? -2 : R0 * .76, L ? -1 : R0 * .86, LOW * .88, LOW), true), cast = leafShadow(fade(-2, -1, 1e8, 1e9));
  const uBox = { value: MODELS.filter(m => m.pic === true).map(m => new THREE.Vector4(...m.box, 0)) }; farMat = farMaterial({ ...fade(R1 * .82, R1 * .9, 1e8, 1e9), uFocus: focus, uBox, uSat: U.uSat, uLand: U.uBox, uMap: U.uMap }); farDepth = farShadow({ uFade: uCast, uFocus: focus, uBox });
  near = MODELS.map((m, i) => { const low = i > 13; return [L && m.row >= 0 ? null : mesh(m.g[0], m.row < 0 ? l0 : m0, 96, 1), m.row !== i ? null : mesh(m.g[1], low ? l1 : m1, max >> 3, 3), L || m.row !== i || i in TWIN ? null : mesh(m.g[1], m1, 128, 0, cast)]; });
  lows = L ? null : farMesh(DYN(14000), 0); if (lows) { lows.frustumCulled = false; lows.material = farMaterial({ ...fade(LOW * .8, LOW * .88, 230, 290), uFocus: focus, uBox, uSat: U.uSat, uLand: U.uBox, uMap: U.uMap }); lows.castShadow = false; }
  farMesh(DYN(0), 0).frustumCulled = false;                 // draws nothing, but has the far trees and their shade compiled while loading and not in the middle of a drive
  field.tex = new THREE.DataTexture(table, N, N, THREE.RGBAIntegerFormat, THREE.UnsignedShortType); field.tex.internalFormat = 'RGBA16UI';
  const tufts = u => leafMaterial('tuft', u, true, PATCH + GREEN, '', TUFT), weeds = u => leafMaterial('weed', u, true, PATCH + 'attribute vec4 aux,tint;', '', WEED); weeds.weeds = true;
  if (L) ring(tuftPatch(8, 3), 8, 38, 0, 1.1, 40, tufts); else { ring(bladePatch(4, 190), 4, 23, 0, 1, 70, grassMaterial); ring(tuftPatch(10, 7), 10, 78, 2, 1, 110, tufts); ring(tuftPatch(26, 1.6), 26, 158, 52, 2, 70, tufts); ring(weedPatch(9, 42), 9, 88, 0, 1, 170, weeds); }
}
export function redrawNature() { drawPlants(renderer); field.tex.needsUpdate = true; }
let want = [], due = [], at = '', stale = true;
function plan(ci, cj) {                                    // which blocks and squares are needed, nearest first
  const R = focus.value.w, s = BLOCK * C, x = focus.value.x, z = focus.value.z, bi = Math.floor(x / s), bj = Math.floor(z / s), n = Math.ceil(R / s), near = (i, j) => Math.hypot(Math.max(i * s - x, 0, x - (i + 1) * s), Math.max(j * s - z, 0, z - (j + 1) * s));
  want = []; due = []; for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) if (near(bi + i, bj + j) < R) { const k = id(bi + i, bj + j); if (!blocks.has(k)) blocks.set(k, { i: bi + i, j: bj + j, mesh: null, cells: null }); }
  for (const [k, b] of blocks) { const d = near(b.i, b.j); if (d > R + s) { if (b.mesh) { nature.group.remove(b.mesh); b.mesh.geometry.dispose(); } blocks.delete(k); continue; } if (b.mesh) continue; due.push(b); for (let j = 0; j < BLOCK; j++) for (let i = 0; i < BLOCK; i++) { const I = b.i * BLOCK + i, J = b.j * BLOCK + j; if (!cells.get(id(I, J))?.t) want.push([Math.hypot(I - ci, J - cj), I, J, 't']); } }
  const r = 6, e = eye, ei = Math.floor(e.x / C), ej = Math.floor(e.z / C); for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const h = Math.hypot(i, j); if (h > r) continue; const c = cells.get(id(ei + i, ej + j)); if (!Q.low && h < 5.6 && !c?.l || Q.low && h < 1.6 && !c?.l) want.push([h - 2, ei + i, ej + j, 'l']); if (h < 3.5 && !c?.t) want.push([h - 9, ei + i, ej + j, 't']); }
  want.sort((a, b) => b[0] - a[0]); for (const [k, c] of cells) if (Math.max(Math.abs(c.i - ci), Math.abs(c.j - cj)) > R / C + 24) cells.delete(k);
}
const AROUND = []; for (let j = -10; j <= 10; j++) for (let i = -10; i <= 10; i++) AROUND.push([i, j, Math.hypot(i, j)]); AROUND.sort((a, b) => a[2] - b[2]);
function refresh(ei, ej) {                                 // what is redone when the viewer enters another square: low far plants
  const a = lows?.geometry.attributes.aI.data; if (!a) return; let n = 0; for (const [i, j, d] of AROUND) { const c = cells.get(id(ei + i, ej + j)); if (!c) continue;
    if (d < 5.6) for (const l of [c.l, c.s]) if (l) for (let k = 0; k < l.length; k += 8) { const row = MODELS[l[k + 7]].row; if (row < 0 || n >= 14000 || !l[k + 3]) continue; for (let q = 0; q < 7; q++) a.array[n * 8 + q] = l[k + q]; a.array[n * 8 + 7] = row; n++; } }
  a.clearUpdateRanges(); a.addUpdateRange(0, n * 8); a.needsUpdate = n > 0; lows.geometry.instanceCount = n;
}
export function updateNature(x, z, on, budget = 4, camera) {
  nature.group.visible = on; if (!on) return 0; const t0 = performance.now(), left = () => budget - performance.now() + t0; eye = camera.position; const up = eye.y - height(eye.x, eye.z), R = nature.reach * (nature.near ? 1 : 1 + .2 * clamp(Math.round(up / 180) - 2, 0, 4)); focus.value.set(x, nature.near ? 1 : 1 - smooth((Math.hypot(x - eye.x, up, z - eye.z) - 1800) / 700), z, R);
  const ci = Math.floor(x / C), cj = Math.floor(z / C), here = [ci, cj, Math.floor(eye.x / C), Math.floor(eye.z / C), R].join(); if (here !== at) { at = here; stale = true; plan(ci, cj); }
  const rows = up < 160 ? slide(eye.x, eye.z, budget * .4) : 0;
  if (stale && !want.some(q => q[3] !== 't')) { stale = false; refresh(Math.floor(eye.x / C), Math.floor(eye.z / C)); }      // a frame after the planning, so the two never add up
  while (want.length && left() > 0) { const [h, i, j, what] = want.pop(), c = cellAt(i, j); if (what === 't') c.t ??= tall(i, j); else if (!c.l) { c.l = short(i, j); prune(c); } }
  for (let q = 0; q < due.length && left() > 0; q++) { const b = due[q], list = []; for (let j = 0; j < BLOCK && list; j++) for (let i = 0; i < BLOCK; i++) { const t = cells.get(id(b.i * BLOCK + i, b.j * BLOCK + j)); if (!t?.t) { list.length = 0; j = BLOCK; break; } list.push(t); } if (list.length === BLOCK * BLOCK) { b.cells = list; finish(b); due.splice(q--, 1); } }
  const cast = Math.max(Q.reach, up * 2.1) + 60; for (const b of blocks.values()) if (b.mesh) { const s = b.mesh.geometry.boundingSphere; b.mesh.castShadow = !!s && s.center.distanceTo(eye) < s.radius + cast; }
  sortNear(camera); layRings(up); return want.length + due.length + rows + stale;
}
