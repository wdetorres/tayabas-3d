// How people look and how they bend. Each outfit is shaped once at load from soft-joined round pieces, at three levels of detail.
// Metres for a body of 1.64 m that faces -z with its right hand at +x; the arms are modelled 23 degrees out so sleeves do not melt into the shirt.
import * as THREE from 'three';
import { hash, clamp, smooth } from './world.js';
import { lit, Q, AIR } from './light.js';

const AL = .4, DX = Math.sin(AL), DY = -Math.cos(AL), HIP = .865, KNEE = .465, ANK = .08, SHY = 1.318, UP = .275, FORE = .245, TAU = Math.PI * 2;
export const BONES = 18, COLS = 64, MAX = 64;                 // one row of the body picture per person: 18 bones of 3 texels, then colours, then how solid they are and where they stand
const mix = (a, b, t) => a + (b - a) * t, hypot = Math.hypot, keyed = (k, x) => { let i = 0; while (i < k.length - 2 && x > k[i + 1][0]) i++; const [a, u] = k[i], [b, v] = k[i + 1]; return mix(u, v, smooth(clamp((x - a) / (b - a), 0, 1))); };
const SKIN = 0, FACE = 1, TOP = 2, SLEEVE = 3, LOW = 4, HAIR = 5, SOLE = 6, HAND = 7, FOOT = 8, SHOE = 9, CAP = 10, PROP = 16; // PROP + k is drawn only when bit k of the person's set is on
export const HAS = { umbrella: 1, bag: 2, phone: 4, stool: 8, leaf: 16 };

// f woman, fat, loose shirt, hem heights of shirt and trousers, sleeve length, skirt hem, hair style, shoes, old
export const LOOKS = [
  { id: 'tee', f: 0, fat: .12, loose: .014, hem: .80, sleeve: .19, leg: .47, wide: .024, hair: 'short', tops: 'tee', lows: 'jersey' },
  { id: 'cap', f: 0, fat: .30, loose: .012, hem: .81, sleeve: .18, leg: .45, wide: .014, hair: 'cap', tops: 'tee', lows: 'shorts' },
  { id: 'big', f: 0, fat: .95, loose: .012, hem: .79, sleeve: .20, leg: .46, wide: .016, hair: 'short', tops: 'tee', lows: 'shorts' },
  { id: 'polo', f: 0, fat: .45, loose: .010, hem: .82, sleeve: .20, leg: .075, wide: .010, hair: 'short', old: 1, tops: 'polo', lows: 'slacks' },
  { id: 'jeans', f: 0, fat: .05, loose: .010, hem: .81, sleeve: .17, leg: .075, wide: 0, hair: 'short', shoe: 1, tops: 'tee', lows: 'jeans' },
  { id: 'boy', f: 0, fat: 0, loose: .010, hem: .83, sleeve: .19, leg: .075, wide: .006, hair: 'short', shoe: 1, tops: 'white', lows: 'uniform' },
  { id: 'girl', f: 1, fat: .02, loose: .004, hem: .86, sleeve: .15, leg: .5, skirt: .42, hair: 'tail', shoe: 1, tops: 'white', lows: 'uniform' },
  { id: 'long', f: 1, fat: .12, loose: .002, hem: .84, sleeve: .13, leg: .075, wide: -.012, hair: 'long', tops: 'plain', lows: 'jeans' },
  { id: 'skirt', f: 1, fat: .35, loose: .004, hem: .86, sleeve: .16, leg: .5, skirt: .44, hair: 'long', tops: 'blouse', lows: 'skirt' },
  { id: 'duster', f: 1, fat: .75, loose: .012, hem: .80, sleeve: .17, leg: .5, skirt: .30, hair: 'bun', old: 1, tops: 'floral', lows: 'same' },
  { id: 'capri', f: 1, fat: .28, loose: .008, hem: .81, sleeve: .17, leg: .30, wide: -.006, hair: 'tail', tops: 'tee', lows: 'shorts' },
  { id: 'bob', f: 1, fat: .85, loose: .008, hem: .79, sleeve: .18, leg: .22, wide: 0, hair: 'bob', tops: 'tee', lows: 'leggings' },
];

// ---------- soft-joined pieces: [a, b, radius at a, radius at b, softness, depth over width, extra half width], right half only
const piece = (ax, ay, az, bx, by, bz, ra, rb = ra, k = .03, fz = 1, w = 0) => { const x = bx - ax, y = by - ay, z = bz - az; return [ax, ay, az, x, y, z, ra, rb - ra, k, 1 / fz, w, 1 / (x * x + y * y + z * z || 1), Math.min(1, fz)]; };
function far(L, x, y, z) {                                  // rough distance to the joined surface, negative inside
  let d = 9; if (x < 0) x = -x;
  for (let i = 0; i < L.length; i++) {
    const q = L[i], X = (x > q[10] ? x - q[10] : 0) - q[0], Y = y - q[1], Z = z - q[2]; let t = (X * q[3] + Y * q[4] + Z * q[5]) * q[11]; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const u = X - t * q[3], v = Y - t * q[4], w = (Z - t * q[5]) * q[9], e = (Math.sqrt(u * u + v * v + w * w) - q[6] - t * q[7]) * q[12], h = q[8] - Math.abs(d - e); d = Math.min(d, e); if (h > 0) d -= h * h / (4 * q[8]);
  }
  return d;
}
function hit(L, o, d, r) { for (let i = 0; i < 16; i++) { const e = far(L, o[0] + d[0] * r, o[1] + d[1] * r, o[2] + d[2] * r); r = Math.max(.01, r - e * .95); if (Math.abs(e) < 6e-4) break; } return [o[0] + d[0] * r, o[1] + d[1] * r, o[2] + d[2] * r]; }   // from outside to the skin
function slope(L, p, e = .004) {
  const a = far(L, p[0] + e, p[1] - e, p[2] - e), b = far(L, p[0] - e, p[1] - e, p[2] + e), c = far(L, p[0] - e, p[1] + e, p[2] - e), d = far(L, p[0] + e, p[1] + e, p[2] + e), x = a - b - c + d, y = c + d - a - b, z = b + d - a - c, l = hypot(x, y, z) || 1; return [x / l, y / l, z / l];
}
function shape(v) {
  const { f, fat } = v, g = v.loose, sx = .172 - .022 * f + .008 * fat, hx = .084 + .003 * f, m = (1 - .14 * f) * (1 + .15 * fat), P = piece, A = s => [sx + DX * s, SHY + DY * s, .004], S = A(0), E = A(UP), H = A(UP + FORE), T = A(v.sleeve), belly = .055 * fat * (1 - .3 * f);
  const torso = [
    P(0, 1.27, .006, 0, 1.13, 0, .106 - .012 * f + g + .012 * fat, .103 - .016 * f + g + .03 * fat, .05, .95, .060 - .010 * f), P(0, 1.10, -.004 - belly * .3, 0, .95, -.006 - belly * .5, .100 - .012 * f + g + belly * .8, .104 - .004 * f + g + belly * .8, .06, .96, .052),
    P(0, .94, .004, 0, .76, .004, .102 + .008 * f + g * 1.3 + .02 * fat, .108 + .006 * f + g * 1.5 + .022 * fat, .05, .98, .060 + .004 * f), P(.045, 1.412, .022, sx - .012, 1.327, .008, .038, .044 + .5 * g, .035), P(0, 1.31, .042, 0, 1.22, .046, .058 + g, .062 + g, .05, 1, .055),
    f ? P(.066, 1.205, -.052, .062, 1.19, -.054, .058 + g * .6 + .012 * fat, .056 + .012 * fat, .05) : P(.068, 1.245, -.046, .062, 1.22, -.046, .062 + g * .6 + .010 * fat, .06, .06)];
  if (fat > .2) torso.push(P(0, 1.03, -.05 - belly * .5, 0, .99, -.055 - belly * .6, .05 + belly, .05 + belly, .07, 1, .02));
  const sleeve = [P(...S, ...T, (.045 + g * .6) * m, (.054 + g * 1.5) * m, .03)], arm = [P(...S, ...A(.09), .048 * m, .044 * m), P(...A(.05), ...A(.23), .0405 * m, .037 * m, .02), P(...E, ...A(UP + .08), .0355 * m, .0365 * m, .02), P(...A(UP + .06), ...H, .036 * m, .0235 * m, .02, .86)];
  const leg = [P(hx, .84, 0, hx, .50, 0, .076 + .012 * fat, .050 + .006 * fat), P(hx, .475, -.008, hx, .455, -.006, .047 + .004 * fat, .045 + .004 * fat, .02), P(hx, .39, .016, hx, .28, .014, .043 + .006 * fat, .042 + .005 * fat, .03), P(hx, .44, 0, hx, .07, .004, .041 + .003 * fat, .0315 + .002 * fat, .02)].map(q => { if (f) { q[6] *= .94; q[7] *= .94; } return q; });
  const seat = [P(0, .95, .002, 0, .86, .002, .098 + .01 * f + .022 * fat, .100 + .01 * f + .02 * fat, .04, .98, .055 + .006 * f), P(.068, .88, .045, .066, .86, .042, .072 + .006 * f + .01 * fat, .072, .05)], w = v.wide || 0;
  const low = v.skirt ? [P(0, .98, 0, 0, .80, .002, .096 + .02 * fat, .118 + .02 * fat, .05, .95, .055), P(0, .82, .002, 0, v.skirt - .1, .006, .112 + .02 * fat, .150 + .02 * fat, .06, .9, .062), P(.066, .88, .045, .066, .86, .042, .072 + .01 * fat, .072, .05)]
    : [...seat, P(hx, .86, .004, hx + .004, .50, .002, .080 + .012 * fat + w * .5, .060 + .008 * fat + w, .035), P(hx + .004, .50, .002, hx + .004, Math.min(v.leg, .45), .005, .060 + .008 * fat + w, v.leg < .2 ? .046 + w + .004 * (1 - f) : .058 + w, .03)];
  const jaw = .004 * (1 - f), head = [                      // broad nose, full lips, soft brow
    P(0, 1.562, .004, 0, 1.560, .026, .0735, .0735, .02, 1, .003), P(0, 1.565, -.022, 0, 1.55, -.018, .064, .062, .03, 1, .006), P(0, 1.505, -.026, 0, 1.462, -.046, .050 + jaw, .030 + jaw, .035, 1, .012 + jaw), P(0, 1.440, -.064, 0, 1.438, -.062, .0165 + jaw * .5, .016, .02, 1, .006 + jaw),
    P(.036, 1.509, -.050, .046, 1.514, -.034, .026, .024, .025), P(.014, 1.552, -.082, .046, 1.549, -.062, .0085 + jaw * .5, .010, .018), P(0, 1.538, -.083, 0, 1.507, -.099, .0062, .0098, .013), P(.0115, 1.501, -.0885, .0125, 1.5015, -.084, .0075, .0065, .009),
    P(0, 1.4775, -.0855, .017, 1.4735, -.076, .0066, .004, .008), P(0, 1.4650, -.0845, .015, 1.4675, -.076, .0070, .004, .008), P(.031, 1.531, -.0655, .031, 1.531, -.063, .0140, .0135, .006)];
  const neck = [P(0, 1.35, .024, 0, 1.47, .010, .056 - .008 * f + .006 * fat, .050 - .008 * f + .008 * fat, .03), P(.02, 1.36, .018, sx - .03, 1.315, .008, .05, .038, .04)];
  const all = [...torso, ...sleeve, ...arm, ...low, ...leg, ...head, ...neck];
  return { sx, hx, m, A, torso, sleeve, arm, leg, low, head, neck, all, trunk: [...torso, ...sleeve] };
}

// ---------- patches of skin and cloth
const pick = (a, n) => n >= a.length ? a : Array.from({ length: n }, (_, i) => a[Math.round(i * (a.length - 1) / (n - 1))]);
const swap = b => b >= 4 && b < 7 || b >= 10 && b < 13 ? b + 3 : b;
// nu points around, nv rows; at(u, row) gives [point, normal or null, shade or null]; two: the same again for the left side
function patch(M, nu, rows, reg, at, wt, tex, o = {}) {
  if (!nu) return; const C = M.ctx, n = nu + 1, pts = []; for (const r of rows) for (let i = 0; i < n; i++) pts.push(at(i / nu, r, i, nu));
  if (!pts[0][1]) for (let j = 0; j < rows.length; j++) for (let i = 0; i < n; i++) {    // normals from the neighbours; around a tube the last column meets the first
    const a = pts[j * n + (i ? i - 1 : o.open ? 0 : nu - 1)][0], b = pts[j * n + (i < nu ? i + 1 : o.open ? nu : 1)][0], c = pts[Math.max(j - 1, 0) * n + i][0], d = pts[Math.min(j + 1, rows.length - 1) * n + i][0], x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], X = d[0] - c[0], Y = d[1] - c[1], Z = d[2] - c[2];
    let N = [y * Z - z * Y, z * X - x * Z, x * Y - y * X]; const l = hypot(...N); const q = pts[j * n + i]; q[3] = l > 1e-9 ? N.map(t => t / l) : null;
  }
  if (!pts[0][1]) { const c = [0, 1, 2].map(k => pts.reduce((s, q) => s + q[0][k], 0) / pts.length); let out = 0; for (const q of pts) if (q[3]) out += q[3].reduce((s, t, k) => s + t * (q[0][k] - c[k]), 0); const e = o.flip ? -1 : out < 0 ? -1 : 1; for (const q of pts) q[1] = q[3] ? q[3].map(t => t * e) : (h => h.map(t => t / (hypot(...h) || 1)))(q[0].map((t, k) => t - c[k])); }
  const first = M.data.length / 12, quads = []; let turn = 0;
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < nu; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; quads.push([a, c, b], [b, c, d]); }
  for (const [a, b, c] of quads) { const p = pts[a][0], q = pts[b][0], r = pts[c][0], N = pts[a][1]; turn += ((q[1] - p[1]) * (r[2] - p[2]) - (q[2] - p[2]) * (r[1] - p[1])) * N[0] + ((q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2])) * N[1] + ((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])) * N[2]; }
  const put = s => pts.forEach(([p, N, shade], i) => {
    const w = wt(p, rows[i / n | 0]), t = tex(p, i % n / nu, rows[i / n | 0]), b = w.map((q, k) => k & 1 ? q : s < 0 ? swap(q) : q); let ao = shade;
    if (ao == null) { let q = 0; for (const [h, e] of [[.022, .45], [.065, .35], [.15, .25]]) q += Math.max(0, h - far(C.all, p[0] + N[0] * h, p[1] + N[1] * h, p[2] + N[2] * h)) / h * e; ao = pts[i][2] = clamp(1 - q * .95, .08, 1); }
    M.data.push(p[0] * s, p[1], p[2], b[0] + b[2] * 32 + b[4] * 1024 + Math.round(clamp(t[2] ?? 0, 0, 1) * 255) * 32768, N[0] * s, N[1], N[2], reg + Math.min(ao, .996), t[0], t[1], b[1], b[3]);
  });
  put(1); if (M.index) for (const [a, b, c] of quads) turn > 0 ? M.index.push(first + a, first + b, first + c) : M.index.push(first + a, first + c, first + b);
  if (o.two) { const k = M.data.length / 12; put(-1); if (M.index) for (const [a, b, c] of quads) turn > 0 ? M.index.push(k + a, k + c, k + b) : M.index.push(k + a, k + b, k + c); }
}
const LEVEL = [   // points around and rows for each part: near, middle, far
  { torso: [14, 11], sleeve: [9, 7], arm: [8, 6], hand: [8, 6], thumb: [5, 3], low: [14, 7], cloth: [10, 7], leg: [8, 6], foot: [8, 6], sole: [8, 3], neck: [10, 4], head: [18, 16], ear: [5, 3], hair: [14, 9], extra: [8, 6], dome: [8, 4], stick: [4, 2], bag: [6, 5], phone: [4, 4], stool: [8, 3], leaf: [8, 5] },
  { torso: [7, 4], sleeve: [4, 3], arm: [4, 3], hand: [4, 2], low: [6, 3], cloth: [5, 3], leg: [4, 2], foot: [4, 3], neck: [4, 2], head: [7, 5], hair: [7, 4], extra: [4, 3], dome: [8, 2], stick: [3, 2], bag: [4, 3], stool: [4, 2] },
  { torso: [4, 3], arm: [3, 2], low: [4, 2], cloth: [3, 2], leg: [3, 2], head: [4, 3], hair: [4, 2], dome: [6, 2], bag: [3, 2] },
];
const WALK = { short: [[0, .56], [.45, .54], [.8, .30], [1.1, .10], [1.3, -.16], [1.55, -.02], [1.8, -.28], [2.4, -.62], [3.15, -.70]], bob: [[0, .40], [.7, .30], [1, .02], [1.3, -.7], [1.7, -.9], [3.15, -.95]], long: [[0, .42], [.6, .34], [1, .08], [1.4, -.3], [3.15, -.5]], tail: [[0, .54], [.5, .44], [.9, .10], [1.25, -.16], [1.7, -.36], [2.4, -.62], [3.15, -.72]], cap: [[0, .20], [1.6, .10], [3.15, .02]] }; WALK.bun = WALK.tail;   // where the hair ends, by angle from the front
function body(M, v, lv) {
  const C = M.ctx = v.C ||= shape(v), N = LEVEL[lv], { sx, hx, A } = C, dir = (u, el) => { const a = (u - .5) * TAU, c = Math.cos(el); return [Math.sin(a) * c, Math.sin(el), -Math.cos(a) * c]; }, part = (name, list) => N[name] ? [N[name][0], pick(list, N[name][1])] : [0, []];
  const along = p => (Math.abs(p[0]) - sx) * DX + (p[1] - SHY) * DY, on = (L, near) => (o, d, r) => { const p = hit(L, o, d, r); return [p, slope(near || L, p)]; };
  const raise = p => { const x = Math.abs(p[0]) - sx, y = p[1] - SHY; const a = x * DX + y * DY; return smooth((a + .062) / .125) * Math.max(smooth((y * DX - x * DY + .125) / .065), smooth((a - .05) / .06)); };   // how much of a point turns with the arm
  const wTorso = p => { const y = p[1], a = y > 1.18 ? raise(p) * smooth((y - 1.18) / .09) : 0; if (a > 0) return [p[0] > 0 ? 4 : 7, a, 2, 1 - a, 0]; if (v.skirt && y < .36) { const r = smooth(.5 + p[0] / .16); return [11, r, 14, 1 - r, 0]; } if (y < .92) { const t = (v.skirt ? 1 : .5) * smooth((.93 - y) / .2), r = smooth(.5 + p[0] / .16); return [10, t * r, 13, t * (1 - r), 0]; } const c = smooth((y - 1.0) / .18); return [2, c, 0, (1 - c) * (1 - smooth((y - .9) / .14)), 1]; };
  const wArm = p => { const s = along(p), a = raise(p), e = smooth((s - UP + .06) / .12), h = smooth((s - UP - FORE + .03) / .05); return h > 0 ? [6, h, 5, 1 - h, 5] : [5, a * e, 4, a * (1 - e), 2]; };
  const wLeg = p => { const y = p[1], s = smooth((KNEE + .05 - y) / .1), f = smooth((.115 - y) / .05), t = smooth((.93 - y) / .13); return f > 0 ? [12, f, 11, 1 - f, 11] : [11, s, 10, (1 - s) * t, 0]; }, wHead = p => { const h = smooth((p[1] - 1.39) / .06); return [3, h, 2, 1 - h, 2]; };
  const inner = (c, d) => d < -.01 ? Math.min(.14, (c - .003) / -d) : .14, old = v.old || 0, wave = (u, y) => .004 * Math.sin(u * TAU * 5 + v.fat * 9) + .003 * Math.sin(u * TAU * 9 + 2 + y * 8);
  // shirt: from the neck hole over the shoulders, then straight down to a hem that is folded in (near only)
  { const h = v.hem, o = on(C.torso, C.trunk), R = [['n', 0], ['s', .98], ['s', .62], ['s', .28], ['y', 1.225], ['y', 1.15], ['y', 1.06], ['y', .97], ['y', .89], ['y', h], ['in', h + .012]];
    const [nu, rows] = part('torso', lv ? R.slice(0, -1) : R); patch(M, nu, rows, TOP, (u, [k, y]) => {
      if (k === 'n') { const a = (u - .5) * TAU, c = -Math.cos(a), p = [Math.sin(a) * .066, 1.408 + .018 * c, .016 + c * .060]; return [p, slope(C.torso, p)]; } if (k === 's') return o([0, 1.25, .004], dir(u, y), .32);
      const r = o([0, y, 0], dir(u, 0), .34), l = hypot(r[0][0], r[0][2]), t = y < 1 ? hit(C.low, [0, y, 0], dir(u, 0), .34) : [0, 0, 0], q = (k === 'in' ? .93 : 1 + wave(u, y) * smooth((1.1 - y) / .3) / .12) * Math.max(1, (hypot(t[0], t[2]) + .010) / l); return [[r[0][0] * q, y, r[0][2] * q], k === 'in' ? r[1].map(t => -t) : r[1], k === 'in' ? .15 : null]; }, wTorso, (p, u, [k, y]) => [u, p[1], k === 'n' ? 1 : k === 's' ? .3 : smooth((1.2 - p[1]) / .25) * .6 + .25]); }
  const ring = (s, u) => { const a = (u - .5) * TAU, c = Math.cos(a), t = Math.sin(a), q = A(s); return [q, [t * -DY, t * DX, -c]]; };   // rows around the arm, front in the middle
  { const s = v.sleeve, [nu, rows] = part('sleeve', lv ? [-.05, .03, s] : [-.05, -.015, .03, .075, s * .72, s, s - .012]); patch(M, nu, rows, SLEEVE, (u, r, i, n) => { const inn = lv < 1 && r === s - .012, [o, d] = ring(inn ? s : r, u); let [p, q] = on(C.sleeve, C.trunk)(o, d, .10); const c = A(inn ? s : r), w = inn ? .86 : r < -.04 ? .3 : r < 0 ? .86 : 1 + wave(u, r * 9) * 6 * smooth(r / s); p = p.map((t, j) => c[j] + (t - c[j]) * w); return [p, inn ? q.map(t => -t) : q, inn ? .15 : null]; }, wArm, (p, u, r) => [u, 1.5 - r, .5], { two: 1 }); }
  { const e = UP + FORE, [nu, rows] = part('arm', [v.sleeve - .035, UP - .045, UP, UP + .05, UP + .15, e]); patch(M, nu, N.sleeve ? rows : [-.02, e + .13], N.sleeve ? SKIN : SLEEVE, (u, s) => { const [o, d] = ring(Math.min(s, e), u), r = on(C.arm)(o, d, .12); r[2] = .35 + .62 * smooth((s - v.sleeve + .01) / .06); if (s > e) r[0] = r[0].map((t, j) => t + (j ? DY : DX) * (j < 2) * (s - e)); if (s === e) r[0] = r[0].map((t, j) => o[j] + (t - o[j]) * (j < 2 ? .80 : 1.12)); return r; }, wArm, (p, u, s) => [u, s, 0], { two: 1 }); }
  // hand: flat, a little curled, palm toward the thigh; the thumb points forward
  { const e = UP + FORE, m = .86 + C.m * .12, pal = [-Math.cos(AL), -Math.sin(AL), 0], H = [[-.020, .018, .015], [.022, .0285, .0185], [.062, .0385, .0155], [.092, .039, .0125], [.122, .036, .0105], [.150, .028, .0085], [.164, .012, .004]].map(q => q.map(t => t * m));
    const [nu, rows] = part('hand', H); patch(M, nu, rows, HAND, (u, [s, w, t]) => { const a = (u - .5) * TAU, c = Math.cos(a), b = Math.sin(a), q = A(e + s - Math.max(0, s - .08) ** 2 * 1.8), k = 2.4 * Math.max(0, s - .03) ** 2, x = Math.sign(b) * Math.abs(b) ** .8 * t - k; return [[q[0] - pal[0] * x, q[1] - pal[1] * x, q[2] - .003 - c * w], null, .94]; }, () => [6, 1, 6, 0, 6], (p, u, [s]) => [u, s / m / .164, 0], { two: 1 });
    const [tu, tr] = part('thumb', [[.012, .013], [.045, .011], [.078, .005]].map(q => q.map(t => t * m))); patch(M, tu, tr, HAND, (u, [s, r]) => { const a = u * TAU, q = A(e + s * .85 + .008), z = -.020 - s * .42; return [[q[0] - DY * Math.cos(a) * r + pal[0] * .008, q[1] + DX * Math.cos(a) * r + pal[1] * .008, q[2] + z - Math.sin(a) * r], null, .92]; }, () => [6, 1, 6, 0, 6], (p, u) => [u, .1, 0], { two: 1 }); }
  // hips, or a skirt all the way down
  { const s = v.skirt, R = s ? [.99, .88, mix(.88, s, .3), mix(.88, s, .55), mix(.88, s, .8), s, -s] : [.99, .92, .86, .82, .79, .76, .735], [nu, rows] = part('low', lv && s ? R.slice(0, -1) : R); patch(M, nu, rows, LOW, (u, y) => { const inn = y < 0, Y = Math.abs(y), k = s ? 0 : clamp((.85 - Y) / .10, 0, 1); let [p, n] = on(C.low)([0, Y, 0], dir(u, 0), .4); const pl = s ? 1 + smooth((.9 - Y) / .4) * (v.lows === 'uniform' ? .035 * Math.sin(u * TAU * 12) : .05 * Math.sin(u * TAU * 5 + 1) + .02 * Math.sin(u * TAU * 8)) : 1, q = inn ? pl * .93 : pl; return [[p[0] * q * (1 - .2 * k), Y, p[2] * q * (1 - k) ** 1.3], inn ? n.map(t => -t) : n, inn ? .12 : null]; }, wTorso, (p, u) => [u, p[1], .35]); }
  { const e = v.leg, R = v.skirt ? [.6, .6, .6, .6, .6, .6, .6] : [.83, mix(.83, e, .22), mix(.83, e, .45), mix(.83, e, .64), mix(.83, e, .82), e, -e], [nu, rows] = part('cloth', lv ? R.slice(0, -1) : R); patch(M, nu, rows, LOW, (u, y) => { if (v.skirt) return [[hx, .6, 0], [0, 1, 0], 0]; const Y = Math.abs(y), inn = y < 0, a = (u - .5) * TAU, d = [Math.sin(a), 0, -Math.cos(a)], c = hx + .004 * smooth((.8 - Y) / .3); let [p, n] = on(C.low.slice(2), C.low)([c, Y, .004], d, inner(c, d[0])); if (p[0] < .003) p = [.003, Y, .004 + d[2] * inner(c, d[0])]; const q = inn ? .88 : 1 + wave(u, Y * 6) * 5 * smooth((.7 - Y) / .3); return [[c + (p[0] - c) * q, Y, p[2] * q], inn ? n.map(t => -t) : n, inn ? .12 : null]; }, wLeg, (p, u) => [u, p[1], .3 + .5 * Math.exp(-(((p[1] - KNEE) / .1) ** 2)) + .4 * smooth((.2 - p[1]) / .1)], { two: 1 }); }
  { const e = v.skirt ? v.skirt + .22 : v.leg + .05, R = [e, mix(e, .07, .2), mix(e, .07, .4), mix(e, .07, .6), mix(e, .07, .8), .055], [nu, rows] = part('leg', R); patch(M, nu, rows, SKIN, (u, y) => { const a = (u - .5) * TAU; return [...on(C.leg)([hx, y, .004], [Math.sin(a), 0, -Math.cos(a)], inner(hx, Math.sin(a))), .25 + .72 * smooth(((v.skirt || v.leg) - y + .02) / (v.skirt ? .2 : .1))].map((t, k) => k || v.skirt || y < v.leg ? t : [hx + (t[0] - hx) * .75, y, t[2] * .75]); }, wLeg, (p, u) => [u, p[1], 0], { two: 1 }); }
  // foot on a slipper, or a shoe
  { const s = v.shoe ? 1.1 : 1, F = [[.056, .008, .012, .030], [.045, .026, .020, .070], [.012, .030, .018, .098], [-.045, .032, .018, .072], [-.095, .040, .018, .046], [-.142, .041, .018, .034], [-.172, .028, .020, .027]], [nu, rows] = part('foot', F); patch(M, nu, rows, v.shoe ? SHOE : FOOT, (u, [z, w, y0, y1]) => { const a = (u - .5) * TAU, c = Math.cos(a), b = Math.sin(a), h = (y1 - y0) / 2; return [[hx + .006 * smooth(-z / .1) + b * w * s * (1 - .3 * Math.max(0, c) * (y1 > .06 ? 1 : 0)), (y0 + h) + c * h * (v.shoe ? 1.08 : 1), z * (v.shoe ? 1.05 : 1)], null, .55 + .4 * smooth(c + .6)]; }, () => [12, 1, 12, 0, 12], (p, u, [z]) => [(p[0] - hx) / .04, (.056 - z) / .228, 0], { two: 1 });
    const [su, sr] = part('sole', [[0, 1], [.018, 1.02], [.0185, .1]]); patch(M, su, sr, SOLE, (u, [y, k], i, n) => { const a = (u + .5 / n) * TAU, o = t => Math.sign(t) * Math.abs(t) ** .75, c = o(Math.cos(a)), b = o(Math.sin(a)), w = c > 0 ? .046 : .033, l = c > 0 ? .182 : .064; return [[hx + .005 + b * k * w * (1 - .12 * Math.max(0, c)), y, -.004 - c * k * l], null, y ? .75 : .3]; }, () => [12, 1, 12, 0, 12], (p, u) => [u, p[1], 0], { two: 1 }); }
  { const [nu, rows] = part('neck', [1.36, 1.405, 1.45, 1.50]); patch(M, nu, rows, SKIN, (u, y) => { const r = on(C.neck.slice(0, 1))([0, y, .02], dir(u, 0), .1); return y < 1.38 ? [[r[0][0] * 1.12, y, r[0][2] * (r[0][2] > 0 ? .8 : 1.2)], r[1]] : (k => [[r[0][0] * k, y, .02 + (r[0][2] - .02) * k], r[1]])(y > 1.47 ? .75 : .9); }, wHead, (p, u) => [u, p[1], 0]); }
  // head: rows go through chin, lips, nose and eyes, and the columns are closer together in front
  const line = WALK[v.hair === 'cap' ? 'short' : v.hair], phi = u => { const t = (u - .5) * 2; return Math.PI * (Math.abs(t) * .42 + .58 * Math.abs(t) ** 2.6) * Math.sign(t); }, skull = C.head.slice(0, 2);
  { const jawed = [...C.head, C.neck[0]], R = [[1.385, 0], [1.418, 0], [1.436, -.12], [1.451, 0], [1.4635, 0], [1.4710, 0], [1.4785, 0], [1.4905, 0], [1.501, 0], [1.516, 0], [1.532, 0], [1.549, 0], [1.571, .06], [1.585, .36], [1.59, .85], [1.59, 1.57]], [nu, rows] = part('head', lv ? R.slice(1) : R); patch(M, nu, rows, FACE, (u, [y, el]) => { const a = lv ? (u - .5) * TAU : phi(u), c = Math.cos(el); const r = on(y < 1.47 ? jawed : C.head, jawed)([0, y, -.004], [Math.sin(a) * c, Math.sin(el), -Math.cos(a) * c], .17); return r; }, wHead, p => { const a = Math.atan2(Math.abs(p[0]), .012 - p[2]), el = Math.atan2(p[1] - 1.557, hypot(p[0], p[2] - .012)); return [p[0] / .17 + .5, (p[1] - 1.42) / .17, smooth((el - keyed(line, a) + .16) / .2)]; }); }
  { const [nu, rows] = part('ear', [[-.012, .3], [.002, 1], [.009, .55]]); patch(M, nu, rows, SKIN, (u, [x, k]) => { const a = u * TAU, y = Math.sin(a) * .030 * k, z = Math.cos(a) * .017 * k; return [[.076 + x + y * .08 + z * .35, 1.519 + y, .014 + z - y * .2], null, k > .9 ? .85 : .55]; }, wHead, (p, u) => [u, 0, 0], { two: 1 }); }
  // hair: a shell over the skull that ends at the hairline; long hair falls on over the back
  { const cap = v.hair === 'cap', L = cap ? WALK.cap : WALK[v.hair], th = (a, el) => cap ? .017 : v.hair === 'short' ? (old ? .008 : mix(.005, .021, smooth((el - .05) / .9)) + .003 * Math.sin(a * 5 + v.fat * 9)) : v.hair === 'tail' || v.hair === 'bun' ? .014 : .018, end = v.hair === 'long' ? a => a > 1.15 ? mix(1.5, 1.20 + .045 * smooth((a - 1.8) / 1.3) + .008 * Math.sin(a * 7), smooth((a - 1.15) / .42)) : 0 : v.hair === 'bob' ? a => a > 1.0 ? mix(1.5, 1.415, smooth((a - 1) / .4)) : 0 : () => 0;
    const [nu, rows] = part('hair', (cap || v.hair === 'long' || v.hair === 'bob' ? [1, .86, .7, .52, .34, .18, .06, 0, -1] : [1, .86, .7, .54, .4, .27, .16, .07, 0]).map(t => [t])); patch(M, nu, rows, cap ? CAP : HAIR, (u, [t]) => {
      const a = (u - .5) * TAU, b = Math.abs(a), e1 = keyed(L, b), yEnd = end(b), fall = yEnd > 0, s = 1 - Math.max(t, 0); let el, y = 0, w = 1;
      if (fall) { const k = .5; el = mix(1.57, -.1, Math.min(1, s / k)); y = s > k ? mix(1.545, yEnd, (s - k) / (1 - k)) : 0; if (t < 0) w = .8; } else { el = mix(1.57, e1, s ** .9); w = t < 0 ? -1 : 1; }
      if (y) { const q = smooth((1.50 - y) / .16), rx = mix(.090, .094, q) * w, rz = mix(.100, .062, q) * w, zc = mix(.010, .052, q); return [[Math.sin(a) * rx, y, zc - Math.cos(a) * rz], null, null]; }
      const c = Math.cos(el), d = [Math.sin(a) * c, Math.sin(el), -Math.cos(a) * c], p = hit(skull, [0, 1.557, .012], d, .16), h = w < 0 ? -.006 : th(b, el) * (cap ? 1 : smooth(t / .2 + .05)) + (cap ? 0 : .0015 * Math.sin(a * 6 + el * 5)); return [p.map((q, i) => q + d[i] * h), null, t < 0 ? .3 : null]; }, wHead, (p, u, [t]) => [u * 2, t, 0]); }
  { const h = v.hair, B = h === 'cap' ? [[0, .02, 0], [.02, .8, 0], [.045, 1, 0], [.07, .9, 0], [.092, .55, 0], [.1, .05, 0]] : h === 'bun' ? [[0, .1], [.012, .7], [.03, 1], [.05, .95], [.066, .6], [.074, .05]] : [[0, .5], [.02, .9], [.06, 1], [.12, .85], [.18, .55], [.23, .08]], [nu, rows] = part('extra', B); patch(M, nu, rows, h === 'cap' ? CAP : HAIR, (u, [s, r]) => {
      const a = u * TAU, c = Math.cos(a), b = Math.sin(a); if (h === 'cap') return [[c * .074 * Math.sqrt(1 - (s / .1) ** 2 * .75), 1.592 - s * .28 + b * .005 * r - c * c * .010, -.062 - s], null, .9]; if (h === 'bun') return [[c * .036 * r, 1.575 + b * .034 * r, .088 + s], null, .9]; if (h !== 'tail') return [[0, 1.55, .03], [0, 1, 0], 1];
      const q = s / .23; return [[c * .026 * r, 1.590 - q * q * .20 - q * .02 + b * .022 * r * (1 - q), .100 + .055 * Math.sin(q * 2.2) + b * .020 * r * q], null, .9]; }, wHead, (p, u, [s]) => [u, s * 3, 0]); }
  // things carried: they hang from bones of their own, so they stay upright
  { const one = b => () => [b, 1, b, 0, b], R = [[0, .02], [.2, .62], [.55, .93], [1, 1]], [nu, rows] = part('dome', R); patch(M, nu, rows, PROP, (u, [r]) => { const a = u * TAU, k = r * .50; return [[Math.cos(a) * k, .86 - r * r * .17 - r * .02, Math.sin(a) * k], null, 1]; }, one(16), (p, u, [r]) => [u * 8, r, 0]);
    const [su, sr] = part('stick', [-.06, .85]); patch(M, su, sr, PROP, (u, y) => { const a = u * TAU, r = y < 0 ? .009 : .005; return [[Math.cos(a) * r, y, Math.sin(a) * r], null, .9]; }, one(16), () => [0, 9, 0]);
    const [bu, br] = part('bag', [[0, .012, .012], [.10, .075, .030], [.17, .105, .055], [.30, .095, .060], [.325, .02, .02]]); patch(M, bu, br, PROP + 1, (u, [y, w, d]) => { const a = u * TAU, c = Math.cos(a), b = Math.sin(a), s = p => Math.sign(p) * Math.abs(p) ** .7; return [[s(b) * d + .005 * Math.sin(a * 3 + y * 30), -y, s(c) * w], null, .9]; }, one(17), (p, u, [y]) => [u, y, 0]);
    const e = UP + FORE + .085, c = A(e), [pu, pr] = part('phone', [[-.074, .02], [-.072, 1], [.072, 1], [.074, .02]]); patch(M, pu, pr, PROP + 2, (u, [s, r]) => { const a = (u + .125) * TAU, x = .030 + Math.cos(a) * .006 * r, z = Math.sin(a) * .05 * r; return [[c[0] + DX * s - Math.cos(AL) * x, c[1] + DY * s - Math.sin(AL) * x, c[2] + z], null, 1]; }, one(6), (p, u, [s]) => [u, s, 0]);
    const [tu, tr] = part('stool', [[0, 1.32], [.425, 1], [.43, .05]]); patch(M, tu, tr, PROP + 3, (u, [y, r]) => { const a = u * TAU, k = .15 * r * (Math.abs(Math.cos(a)) > .5 && Math.abs(Math.sin(a)) > .5 ? 1.12 : 1); return [[Math.cos(a) * k, y, Math.sin(a) * k], null, y ? .95 : .5]; }, one(16), (p, u, [y, r]) => [u, r < .5 ? 9 : y, 0]);
    const [lu, lr] = part('leaf', [0, .25, .5, .75, 1]); patch(M, lu, lr, PROP + 4, (u, s) => { const a = Math.abs(u - .5) * 2, m = (s - .5) * 2, noodles = (1 - m * m) * (1 - a ** 4) * .035; return [[(u - .5) * .27, 1.44 + .03 * m * m + noodles - .02 * a - .095 * s, -.105 - .12 * s * (1 - .45 * a ** 3)], null, 1]; }, one(3), (p, u, s) => [u, s, 0], { open: true }); }      // pansit habhab on a piece of banana leaf, held to the mouth
}

// ---------- pictures: faces and shirt prints drawn in a canvas; folds, weave and hair strands as numbers
function painted() {
  const c = document.createElement('canvas'), S = 256; c.width = S * 4; c.height = S * 2; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'lighter'; const X = x => x / .17 * S, soft = (x, y, r, col, a, sy = 1) => { g.save(); g.translate(x, y); g.scale(1, sy); const q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(-r, -r, 2 * r, 2 * r); g.restore(); };
  // red: dark lines and shade, green: lips and blush, blue: white of the eye
  for (let k = 0; k < 4; k++) {
    const f = k & 1, old = k > 1; g.save(); g.beginPath(); g.rect(k * S, 0, S, S); g.clip(); g.translate(k * S + S / 2, 0); const Y = y => (1.59 - y) / .17 * S;
    for (const e of [-1, 1]) {
      g.save(); g.scale(e, 1); const x = X(.0315), y = Y(1.5315); soft(x, y, 32, '255,0,0', .20, .62); soft(x - 16, y + 2, 16, '255,0,0', .16);
      g.save(); g.beginPath(); g.moveTo(x - 20, y + 3); g.quadraticCurveTo(x - 6, y - 10, x + 8, y - 7); g.quadraticCurveTo(x + 17, y - 5, x + 21, y + 1); g.quadraticCurveTo(x + 4, y + 10, x - 20, y + 3); g.clip(); g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgb(20,0,235)'; g.fillRect(x - 24, y - 14, 50, 30); g.fillStyle = 'rgb(225,0,40)'; g.beginPath(); g.arc(x, y - 1, 8.6, 0, 7); g.fill(); g.fillStyle = 'rgb(255,0,0)'; g.beginPath(); g.arc(x, y - 1, 4, 0, 7); g.fill(); g.fillStyle = 'rgb(0,0,255)'; g.beginPath(); g.arc(x + 3 * e, y - 4, 1.8, 0, 7); g.fill(); g.restore();
      g.lineCap = 'round'; g.strokeStyle = `rgba(255,0,0,${f ? 1 : .85})`; g.lineWidth = f ? 4 : 3; g.beginPath(); g.moveTo(x - 20, y + 3); g.quadraticCurveTo(x - 6, y - 11, x + 8, y - 8); g.quadraticCurveTo(x + 17, y - 6, x + (f ? 25 : 22), y + (f ? -2 : 1)); g.stroke(); g.strokeStyle = 'rgba(255,0,0,.4)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 18, y + 5); g.quadraticCurveTo(x + 4, y + 11, x + 21, y + 1); g.stroke(); g.strokeStyle = 'rgba(255,0,0,.35)'; g.beginPath(); g.moveTo(x - 15, y - 7); g.quadraticCurveTo(x, y - 17, x + 21, y - 6); g.stroke();
      g.strokeStyle = `rgba(255,0,0,${old ? .4 : .75})`; const by = y - (f ? 25 : 23); for (let i = 0; i < 26; i++) { const t = i / 25, bx = x - 21 + t * 45, h = (f ? 3.5 : 5.5) * Math.sin(Math.PI * Math.min(1, t * .75 + .28)); g.lineWidth = 1.7; g.beginPath(); g.moveTo(bx, by - 5 * Math.sin(t * 2.4) + h); g.lineTo(bx + 5, by - 5 * Math.sin(t * 2.4 + .2) - h); g.stroke(); }
      soft(X(.0105), Y(1.4965), 8, '255,0,0', .95, .6); soft(X(.018), Y(1.500), 9, '255,0,0', .4); g.strokeStyle = `rgba(255,0,0,${old ? .42 : .16})`; g.lineWidth = 5; g.beginPath(); g.moveTo(X(.020), Y(1.505)); g.quadraticCurveTo(X(.034), Y(1.49), X(.033), Y(1.468)); g.stroke(); soft(X(.05), Y(1.505), 40, '0,255,0', f ? .22 : .12);
      if (old) { g.lineWidth = 2; g.strokeStyle = 'rgba(255,0,0,.30)'; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(x + 24, y - 4 + i * 4); g.lineTo(x + 38, y - 10 + i * 8); g.stroke(); } g.beginPath(); g.moveTo(x - 14, y + 14); g.quadraticCurveTo(x + 4, y + 22, x + 22, y + 12); g.stroke(); }
      g.restore();
    }
    const m = Y(1.4705), w = X(.0245); g.fillStyle = 'rgba(0,255,0,.95)'; g.beginPath(); g.moveTo(-w, m); g.quadraticCurveTo(-w * .45, m - 13, -w * .16, m - 12); g.quadraticCurveTo(0, m - 9, w * .16, m - 12); g.quadraticCurveTo(w * .45, m - 13, w, m); g.quadraticCurveTo(w * .4, m + 16, 0, m + 16); g.quadraticCurveTo(-w * .4, m + 16, -w, m); g.fill(); g.strokeStyle = 'rgba(255,0,0,.72)'; g.lineWidth = 3; g.beginPath(); g.moveTo(-w - 2, m + 1); g.quadraticCurveTo(-w * .4, m - 1, 0, m + 1.5); g.quadraticCurveTo(w * .4, m - 1, w + 2, m + 1); g.stroke(); soft(0, Y(1.4530), 22, '255,0,0', .32, .45); soft(0, Y(1.487), 7, '255,0,0', .2, 1.6);
    if (!f) { for (let i = 0; i < 900; i++) { const a = hash(i, k * 7 + 1) * 6.28, r = .55 + .5 * hash(i, k * 7 + 2), x = Math.cos(a) * w * 1.25 * r, y = m + 4 + Math.sin(a) * 26 * r + (Math.sin(a) > 0 ? 8 : -3); if (Math.abs(y - m) < 14 && Math.abs(x) < w) continue; g.fillStyle = `rgba(255,0,0,${old ? .16 : .11})`; g.fillRect(x, y, 2, 2); } }
    if (old) { g.strokeStyle = 'rgba(255,0,0,.20)'; g.lineWidth = 2; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-50, 14 + i * 10); g.quadraticCurveTo(0, 6 + i * 10, 50, 14 + i * 10); g.stroke(); } } g.restore();
  }
  g.globalCompositeOperation = 'source-over'; g.textAlign = 'center'; g.textBaseline = 'middle';                 // prints: invented, red is ink one, green ink two
  g.save(); g.translate(128, 384); g.fillStyle = '#f00'; g.font = '900 52px sans-serif'; g.fillText('TAYABAS', 0, -28, 210); g.fillStyle = '#0f0'; g.font = '700 30px sans-serif'; g.fillText('QUEZON', 0, 18, 200); g.fillRect(-92, 42, 184, 7); g.restore();
  g.save(); g.translate(384, 384); g.fillStyle = '#f00'; g.font = '900 170px sans-serif'; g.fillText('07', 0, 8, 220); g.restore();
  g.save(); g.translate(640, 384); g.fillStyle = '#0f0'; g.beginPath(); g.arc(0, 0, 84, 0, 7); g.fill(); g.strokeStyle = g.fillStyle = '#000'; g.lineWidth = 9; g.beginPath(); g.moveTo(-8, 80); g.quadraticCurveTo(-18, 20, 12, -28); g.stroke(); for (let i = 0; i < 8; i++) { const a = -2.9 + i * .37 * 1.05; g.beginPath(); g.moveTo(12, -28); g.quadraticCurveTo(12 + Math.cos(a) * 34, -44 + Math.sin(a) * 30, 12 + Math.cos(a) * 66, -14 + Math.sin(a) * 44); g.stroke(); } g.restore();
  g.save(); g.translate(896, 384); g.fillStyle = '#f00'; for (let i = 0; i < 5; i++) g.fillRect(-90 + i * 12, -60 + i * 26, 180 - i * 24, 14); g.fillStyle = '#0f0'; g.beginPath(); g.moveTo(-60, -76); g.lineTo(0, -108); g.lineTo(60, -76); g.fill(); g.restore();
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}
function folds() {                                          // red: folds, green: weave, blue: strands, alpha: blotches
  const n = 256, d = new Uint8Array(n * n * 4), rnd = Float32Array.from({ length: 4096 }, (_, i) => hash(i, 71)), noise = (x, y, px, py, s) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), q = (p, r) => rnd[((p % px + px) % px) + ((r % py + py) % py) * 67 + s * 521 & 4095]; return mix(mix(q(i, j), q(i + 1, j), a), mix(q(i, j + 1), q(i + 1, j + 1), a), b); };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = i / n, y = j / n, wx = noise(x * 4, y * 4, 4, 4, 1) - .5, wy = noise(x * 4, y * 4, 4, 4, 2) - .5, k = (j * n + i) * 4;
    d[k] = 255 * clamp(noise(x * 7 + wx * 2.4, y * 2 + wy, 7, 2, 3) * .5 + noise(x * 14 + wx * 3, y * 5 + wy * 2, 14, 5, 4) * .3 + noise(x * 5 + wy, y * 9 + wx * 4, 5, 9, 5) * .2, 0, 1); d[k + 1] = 255 * (.5 + (hash(i, j) - .5) * .5 + ((i & 1) ^ (j & 1) ? .2 : -.2)); d[k + 2] = 255 * clamp(noise(x * 64, y * 3, 64, 3, 6) * .6 + noise(x * 24, y * 2, 24, 2, 7) * .4, 0, 1); d[k + 3] = 255 * (noise(x * 5, y * 5, 5, 5, 8) * .6 + noise(x * 13, y * 13, 13, 13, 9) * .4);
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

// ---------- drawing
const GET = `attribute float who; uniform highp sampler2D uShape,uBody; uniform int uSize; vec4 shp(int i){ return texelFetch(uShape,ivec2(i&2047,i>>11),0); }`;
const BEND = `int who_=int(who+.5); vec4 c0=texelFetch(uBody,ivec2(54,who_),0),c1=texelFetch(uBody,ivec2(55,who_),0),c2=texelFetch(uBody,ivec2(56,who_),0); int at_=(int(c0.w)*uSize+int(position.x+.5))*3; vec4 sA=shp(at_),sB=shp(at_+1),sC=shp(at_+2); int b_=int(sA.w); float extra_=float(b_>>15)/255., reg_=floor(sB.w);
  ivec3 bi=ivec3(b_&31,(b_>>5)&31,(b_>>10)&31)*3; vec3 wt=vec3(sC.zw,1.-sC.z-sC.w); vec4 r0=vec4(0.),r1=r0,r2=r0; for(int i=0;i<3;i++){ r0+=wt[i]*texelFetch(uBody,ivec2(bi[i],who_),0); r1+=wt[i]*texelFetch(uBody,ivec2(bi[i]+1,who_),0); r2+=wt[i]*texelFetch(uBody,ivec2(bi[i]+2,who_),0); }
  vec3 posed=vec3(dot(r0,vec4(sA.xyz,1.)),dot(r1,vec4(sA.xyz,1.)),dot(r2,vec4(sA.xyz,1.))); if(reg_>15.5&&((int(c2.w)>>int(reg_-15.5))&1)==0) posed=vec3(0.);`;
let body_, tex, meshes = [], rows = new Float32Array(MAX * COLS * 4), face, fold;
function material(size, shp) {
  const own = s => Object.assign(s.uniforms, { uShape: { value: shp }, uBody: { value: body_ }, uSize: { value: size }, uFace: { value: face }, uFold: { value: fold } });
  const m = lit(Q.low ? new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), s => {
    own(s); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${GET}\nflat varying vec4 vC,vD; flat varying vec4 vE; varying vec4 vQ; varying vec3 vR;`)
      .replace('#include <beginnormal_vertex>', `${BEND}\nvec3 objectNormal=vec3(dot(r0.xyz,sB.xyz),dot(r1.xyz,sB.xyz),dot(r2.xyz,sB.xyz)); vec4 c3=texelFetch(uBody,ivec2(57,who_),0),c4=texelFetch(uBody,ivec2(58,who_),0),c5=texelFetch(uBody,ivec2(59,who_),0);
        vC=vec4(reg_<1.5||reg_>6.5&&reg_<8.5?c0.rgb:reg_<3.5?c1.rgb:reg_<4.5?c2.rgb:reg_<5.5?c3.rgb:reg_<9.5?c5.rgb:c4.rgb,reg_); vD=vec4(reg_<1.5?c3.rgb:reg_>6.5&&reg_<8.5?c5.rgb:c4.rgb,c1.w); vE=vec4(c3.w,c4.w,c5.w,texelFetch(uBody,ivec2(60,who_),0).x); vQ=vec4(sC.xy,fract(sB.w),extra_); vR=sA.xyz;`).replace('#include <begin_vertex>', 'vec3 transformed=posed;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D uFace,uFold; uniform float uWet; flat varying vec4 vC,vD; flat varying vec4 vE; varying vec4 vQ; varying vec3 vR; float rgh=.86, bump=0.; vec2 fuv=vec2(0.); float hh(vec2 p){ return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5); }`)
      .replace('#include <color_fragment>', `if(vE.w<1.&&hh(gl_FragCoord.xy)>=vE.w) discard; vec3 k=vC.rgb; float rg=vC.w, pat=vD.w; vec2 q=vQ.xy; float px=fwidth(vR.y)+fwidth(vR.x);
        if(rg<1.5||rg>6.5&&rg<8.5){ rgh=.55; vec4 n=texture2D(uFold,vR.xy*2.3+vR.z); k*=.90+.20*n.a; k=mix(k,k*vec3(.86,.70,.62),.35*smoothstep(.55,.8,n.a));
          if(rg>.5&&rg<1.5){ if(vR.z<.0){ vec4 t=texture2D(uFace,vec2((clamp(q.x,.01,.99)+vE.y)*.25,.5+.5*clamp(q.y,.01,.985))); k*=mix(vec3(1.),vec3(1.02,.60,.56),t.g*.85); k=mix(k,vec3(.60,.57,.53),t.b*(1.-t.r*.6)); k=mix(k,k*vec3(.10,.07,.06),clamp(t.r,0.,1.)); rgh=mix(rgh,.12,t.b); rgh=mix(rgh,.42,t.g); } float h=vQ.w+(texture2D(uFold,q*vec2(2.,.6)).b-.5)*.5; h=smoothstep(.45,.75,h); k=mix(k,vD.rgb,h*.93); rgh=mix(rgh,.6,h); }
          else if(rg<7.5&&rg>1.5){ float s=abs(fract((q.x<.5?q.x:1.-q.x)*2.*4.)-.5)*2.; float g=smoothstep(.80,1.,s)*smoothstep(.48,.56,q.y)*(1.-smoothstep(.93,.99,q.y)); k*=1.-.55*g; k=mix(k,k*vec3(1.12,.98,.94),smoothstep(.9,1.,q.y)); }
          else if(rg>7.5){ vec2 f=vec2(abs(q.x),q.y); float strap=1.-smoothstep(.0,.015,abs(f.x-(f.y<.72?(.72-f.y)*1.7+.02:9.))-.10); strap*=step(.36,q.y)*step(.03,vR.y); k=mix(k,vD.rgb,strap); float toe=smoothstep(.90,.93,q.y)*smoothstep(.75,1.,abs(fract(q.x*2.5)-.5)*2.); k*=1.-.5*toe; } }
        else if(rg<3.5){ float top=step(rg,2.5), seam=abs(vR.x)-.150; if(vR.y<1.24) seam=mix(1.,-1.,top); float body=1.-smoothstep(-px,px,seam); float a=(q.x-.5)*2.; vec3 c=vD.rgb; rgh=.88;
          if(pat<.5) c=k; else if(pat<1.5) k=mix(k,c,smoothstep(.5-px*9.,.5+px*9.,abs(fract(q.y*9.)-.5)*2.)); else if(pat<2.5){ vec2 u=vec2(.5-vR.x/.23,(vR.y-1.05)/.23); if(top>.5&&vR.z<-.02&&u.x>.01&&u.x<.99&&u.y>.01&&u.y<.99){ vec4 t=texture2D(uFace,vec2((u.x+vE.z)*.25,u.y*.5)); k=mix(k,c,smoothstep(.3,.7,t.r)); k=mix(k,mix(c,vec3(.8),.45),smoothstep(.3,.7,t.g)); } } else if(pat<3.5) k=mix(k,c,1.-body); else if(pat<4.5){ vec2 u=vec2(q.x*(top>.5?1.:.4),q.y)*13.; vec2 w=smoothstep(vec2(.5-px*13.),vec2(.5+px*13.),abs(fract(u)-.5)*2.); k=mix(k,c,(w.x+w.y)*.42); k=mix(k,vec3(.75),.5*smoothstep(.92,.96,max(abs(fract(u.x)-.5),abs(fract(u.y)-.5))*2.)); }
          else if(pat<5.5){ vec2 u=vec2(q.x*(top>.5?1.:.4),q.y)*22.,i=floor(u); vec2 o=vec2(hh(i),hh(i+7.))*.5+.25; float d=length(fract(u)-o)*(1.+.35*sin(atan(fract(u).y-o.y,fract(u).x-o.x)*5.)); k=mix(k,mix(c,vec3(.85,.75,.45),step(.6,hh(i+3.))),1.-smoothstep(.20,.20+px*22.,d)); }
          else if(pat<6.5){ if(top>.5&&abs(vR.x)<.012&&vR.z<0.) k*=.86; if(top>.5&&abs(vR.x-.075)<.035&&abs(vR.y-1.23)<.04&&vR.z<0.) k*=.94; } else if(pat<7.5) k=mix(k,c,top*step(vR.y,1.28)*(1.-smoothstep(.035,.035+px,abs(abs(a)-.5))));
          k*=1.-.22*(1.-smoothstep(.0012,.0016+px,abs(seam)));
          float n=length(vec2(vR.x,vR.z-.016)), fr=abs(atan(vR.x,.016-vR.z));
          if(pat>3.5&&pat<4.5||pat>5.5&&pat<6.5||pat>7.5){ if(top>.5&&vR.z<0.){ float b=length(vec2(vR.x,(fract((vR.y-.9)*11.)-.5)/11.)); if(vR.y>.92&&vR.y<1.37) k=mix(k,vec3(.55),1.-smoothstep(.004,.004+px,b)); k*=1.-.35*(1.-smoothstep(.001,.0015+px,abs(vR.x-.013))); }
            if(vR.y>1.24){ float e=n-.092-.030*exp(-pow((fr-.50)/.27,2.))-9.*step(top,.5); k*=1.-.42*(1.-smoothstep(.0012,.002+px,abs(e)))-.20*step(0.,e)*(1.-smoothstep(0.,.016,e)); k=mix(k,k*.55,step(e,0.)*(1.-smoothstep(.004,.005+px,fr*n-.010*smoothstep(.06,.13,n)))); } }      // a painted collar with its shadow
          else if(vR.y>1.3) k*=1.-top*(.14*(1.-smoothstep(.079,.079+px,n))+.25*(1.-smoothstep(.0008,.0014+px,abs(n-.080))));
          k*=1.-.22*top*smoothstep(.75,1.,vQ.w); fuv=vec2(q.x*1.6+vE.x*7.,q.y*1.3+vE.x*3.); bump=.016*(.35+vQ.w); }
        else if(rg<4.5){ rgh=.9; float w=vE.x; k=mix(k,k*.75,step(px*1.4,.012)*(1.-smoothstep(.001,.003,abs(abs(q.x-.5)-.25)-.002))); fuv=vec2(q.x*1.2+w*5.,q.y*1.5+w); bump=.015*(.3+vQ.w); }
        else if(rg<5.5){ vec4 t=texture2D(uFold,vec2(q.x*1.5,q.y*.25+vE.x)); k*=.55+.9*t.b; rgh=.42+.2*t.b; if(q.y>-.2&&q.y<.26*t.b*t.b) discard; }
        else if(rg<6.5){ rgh=.7; } else if(rg<9.5) { rgh=.45; k*=.9+.2*texture2D(uFold,q).a; }
        else if(rg<10.5){ rgh=.8; k=vC.rgb; fuv=q; bump=.004; }
        else if(rg<16.5){ if(q.y>8.) k=vec3(.08); else { k=mix(vC.rgb,vC.rgb*.75,step(.5,fract(q.x*.5))); k*=.92+.16*abs(fract(q.x)-.5)*2.; if(!gl_FrontFacing) k*=.55; } rgh=.5; }
        else if(rg<17.5){ k=mix(vec3(.62,.60,.55),vC.rgb,step(.5,vE.x)); k*=.75+.4*texture2D(uFold,vec2(q.x,q.y*2.)).r; rgh=.4; fuv=vec2(q.x,q.y*2.); bump=.02; }
        else if(rg<18.5){ k=vec3(.02); rgh=.2; if(q.y<.066&&q.y>-.066&&abs(q.x-.5)<.12) k=vec3(.10,.13,.17); } else if(rg>19.5){ vec2 c=(q-.5)*2.; float n=texture2D(uFold,q*vec2(3.,1.4)).b, on=1.-smoothstep(.62,.78,length(c*vec2(.95,1.1))+(n-.5)*.35); k=mix(vec3(.10,.27,.06)*(.8+.4*step(.5,fract(q.x*14.))),mix(vec3(.30,.14,.03),vec3(.66,.38,.10),n),on); rgh=.5; } else { k=mix(vec3(.75,.12,.08),mix(vec3(.05,.20,.55),vec3(.70,.70,.66),step(.7,vE.x)),step(.35,vE.x)); rgh=.45; if(q.y<8.){ float s=abs(fract(q.x*4.+.5)-.5)*2.; if(q.y<.33&&s<.62) discard; } }
        float cav=1.; if(bump>0.){ vec4 t=texture2D(uFold,fuv); cav=mix(1.,.72+.42*t.r,min(1.,bump*50.)); k*=cav*(.95+.10*t.a)*mix(1.,.86+.28*t.g,1.-smoothstep(.0008,.003,px)); }
        float cloth=step(1.5,rg)*(1.-step(6.5,rg)*step(rg,8.5)); k*=mix(1.,.55,uWet*cloth); rgh=mix(rgh,mix(.32,.45,cloth),uWet*.85); diffuseColor.rgb=k;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rgh;')
      .replace('#include <normal_fragment_maps>', `if(bump>0.){ vec2 dx=dFdx(fuv),dy=dFdy(fuv); float h0=texture2D(uFold,fuv).r,hx=(texture2D(uFold,fuv+dx).r-h0)*bump,hy=(texture2D(uFold,fuv+dy).r-h0)*bump; vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),R1=cross(sy,normal),R2=cross(normal,sx); float det=dot(sx,R1); if(gl_FrontFacing==false) det=-det; normal=normalize(abs(det)*normal-sign(det)*(hx*R1+hy*R2)); }`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=vQ.z; reflectedLight.indirectSpecular*=vQ.z*vQ.z; reflectedLight.directDiffuse*=mix(.45,1.,smoothstep(.1,.6,vQ.z)); reflectedLight.directSpecular*=vQ.z;');
  }, 'people');
  const d = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); d.onBeforeCompile = s => { own(s); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${GET}`).replace('#include <begin_vertex>', `${BEND}\nvec3 transformed=posed;`); }; d.customProgramCacheKey = () => 'people-shadow'; return [m, d];
}
// a soft dark patch where the feet and the body keep the light off the ground, and the first bit of the sun's shadow, which the shadow picture loses there
function patches() {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, -1, 1, 0, 1, -1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3]); const who = new THREE.InstancedBufferAttribute(new Float32Array(MAX), 1); who.setUsage(THREE.DynamicDrawUsage); g.setAttribute('who', who); g.instanceCount = 0;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, uniforms: { uBody: { value: body_ }, uSun: AIR.uSun, uAir: AIR.uAir },
    vertexShader: `attribute float who; uniform highp sampler2D uBody; varying vec2 q; flat varying vec4 F,H; flat varying float S; vec4 at(int i){ return texelFetch(uBody,ivec2(i,int(who+.5)),0); }
      void main(){ vec4 a=at(60),b=at(61),r=vec4(.086,.08,.004,1.),l=vec4(-.086,.08,.004,1.); q=position.xy*.8; S=a.x; F=vec4(dot(at(36),r),dot(at(38),r),dot(at(45),l),dot(at(47),l))-b.xyxy; vec2 up=vec2(dot(at(37),r),dot(at(46),l))-a.y-.08; H=vec4(b.w,-b.z,smoothstep(vec2(.13),vec2(.02),up));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(b.x+q.x,a.y+.015+a.z*dot(q,H.xy),b.y+q.y,1.); }`,
    fragmentShader: `uniform vec3 uSun; uniform vec4 uAir; varying vec2 q; flat varying vec4 F,H; flat varying float S;
      float foot(vec2 f,float on){ vec2 e=q-f, s=-normalize(uSun.xz); float a=max(abs(dot(e,H.xy)-.05)-.07,0.), b=dot(e,vec2(-H.y,H.x)), t=dot(e,s), w=dot(e,vec2(-s.y,s.x)); return on*max(.62*exp(-(a*a+b*b)*260.),.42*uAir.w/.62*exp(-w*w*420.)*smoothstep(-.02,.05,t)*smoothstep(.62,.2,t)); }
      void main(){ float d=dot(q,q), k=(1.-foot(F.xy,H.z))*(1.-foot(F.zw,H.w))*(1.-.30*exp(-d*7.)*smoothstep(.62,.4,d)); gl_FragColor=vec4(0.,0.,0.,(1.-k)*S); }` });
  const q = new THREE.Mesh(g, m); q.frustumCulled = false; return q;
}
export async function buildFigures(rest) {
  face = painted(); if (rest) await rest(); fold = folds(); body_ = new THREE.DataTexture(rows, COLS, MAX, THREE.RGBAFormat, THREE.FloatType); body_.needsUpdate = true;
  meshes = []; for (const lv of LEVEL.keys()) {
    const M = { data: [], index: [] }; let size = 0; for (const [i, v] of LOOKS.entries()) { if (rest) await rest(); body(M, v, lv); if (!i) { size = M.data.length / 12; M.fixed = M.index; M.index = null; } } if (M.data.length !== size * 12 * LOOKS.length) throw new Error('outfits differ in points');
    const W = 2048, H = Math.ceil(M.data.length / 4 / W), a = new Float32Array(W * H * 4); a.set(M.data); const shp = new THREE.DataTexture(a, W, H, THREE.RGBAFormat, THREE.FloatType); shp.needsUpdate = true;
    const g = new THREE.InstancedBufferGeometry(), id = new Float32Array(size * 3); for (let i = 0; i < size; i++) id[i * 3] = i; const nr = new THREE.BufferAttribute(id, 3); g.setAttribute('position', nr); g.setAttribute('normal', nr);   // three.js shades flat when a mesh has no normals
    g.setIndex(M.fixed); const who = new THREE.InstancedBufferAttribute(new Float32Array(MAX), 1); who.setUsage(THREE.DynamicDrawUsage); g.setAttribute('who', who); g.instanceCount = 0;
    const [m, d] = material(size, shp), q = new THREE.Mesh(g, m); q.customDepthMaterial = d; q.frustumCulled = false; q.castShadow = q.receiveShadow = false; meshes.push(q);
  }
  meshes[0].receiveShadow = meshes[1].receiveShadow = true; const mid = meshes[1]; mid.castShadow = true;                        // the middle figures cast the shadows of the near ones too
  mid.onBeforeShadow = () => { mid.geometry.instanceCount = mid.cast; }; mid.onAfterShadow = () => { mid.geometry.instanceCount = mid.shown; }; mid.cast = mid.shown = 0;
  meshes.push(patches()); return meshes;
}
// near, middle and far are lists of row numbers
export function show(near, middle, distant) {
  [near, middle, distant].forEach((l, i) => { const g = meshes[i].geometry, a = g.attributes.who; l.forEach((w, k) => a.array[k] = w); if (i === 1) near.forEach((w, k) => a.array[l.length + k] = w); a.needsUpdate = true; g.instanceCount = l.length; });
  const g = meshes[3].geometry; g.attributes.who.array.set(near.concat(middle)); g.attributes.who.needsUpdate = true; g.instanceCount = near.length + middle.length;
  meshes[1].shown = middle.length; meshes[1].cast = middle.length + near.length; body_.needsUpdate = true;
}
export function dress(w, d) {                               // d: look, face, has, seed and colours as linear [r, g, b]
  const p = (w * COLS + 54) * 4, put = (i, c, x) => { rows[p + i * 4] = c[0]; rows[p + i * 4 + 1] = c[1]; rows[p + i * 4 + 2] = c[2]; rows[p + i * 4 + 3] = x; }; put(0, d.skin, d.look); put(1, d.top, d.pattern); put(2, d.low, d.has); put(3, d.hair, d.seed); put(4, d.second, d.face); put(5, d.sole, d.print);
}

// ---------- poses: 37 numbers per person, then bones. Forward leans and lifts are positive.
export const POSE = 37; const RF = 25, LF = 30;
const PX = 0, PY = 1, PZ = 2, PT = 3, PYAW = 4, PROL = 5, ST = 6, SY = 7, SR = 8, CT = 9, CY = 10, CR = 11, HT = 12, HY = 13, HR = 14, RA = 15, LA_ = 20, KR = 35;
const arms = (q, r, l) => { for (let i = 0; i < 5; i++) { q[RA + i] = r[i]; q[LA_ + i] = l[i]; } }, feet = (q, xr, zr, yr, xl, zl, yl) => { q[RF] = xr; q[RF + 1] = ANK; q[RF + 2] = zr; q[RF + 3] = 0; q[RF + 4] = yr; q[LF] = -xl; q[LF + 1] = ANK; q[LF + 2] = zl; q[LF + 3] = 0; q[LF + 4] = -yl; };
export const stride = v => .60 * Math.sqrt(Math.max(v, .15) / 1.15);   // step length that goes with a speed
const STAND = .62;                                          // part of the cycle a foot stays on the ground
function foot(q, k, p, L, x) {                              // the ground moves back under the standing foot at exactly walking speed, so it cannot slide
  const from = -.50 * L, span = 2 * STAND * L, B = .85; q[k] = x; q[k + 4] = 0;
  const heel = (z, a) => { const c = Math.cos(a), s = Math.sin(a); q[k + 1] = ANK * c + .045 * s; q[k + 2] = z + .045 + ANK * s - .045 * c; q[k + 3] = a; }, ball = (z, b) => { const c = Math.cos(b), s = Math.sin(b); q[k + 1] = ANK * c + .125 * s; q[k + 2] = z - .125 - ANK * s + .125 * c; q[k + 3] = -b; };
  if (p < STAND) { const z = from + p / STAND * span, a = .30 * (1 - smooth(p / .12)), b = B * smooth((p - .36) / .27) ** 1.3; b > 0 ? ball(z, b) : heel(z, a); return; }
  const s = (p - STAND) / (1 - STAND), e = smooth(s); ball(from + span, B); const y0 = q[k + 1], z0 = q[k + 2]; heel(from, .30); const y1 = q[k + 1], z1 = q[k + 2];
  q[k + 1] = mix(y0, y1, e) + .035 * Math.sin(Math.PI * s) * Math.min(1, L / .5); q[k + 2] = mix(z0, z1, mix(s, e, .75)); q[k + 3] = mix(-B, .30, smooth(s * 1.15));
}
// t: phase 0..1 over two steps; s: style {swing, sway, stoop, wide, carry}
export function walk(q, t, L, s) {
  const w = TAU * t, c = Math.cos(w), k = L / .6, x = .068 * s.wide; foot(q, RF, t, L, x); foot(q, LF, (t + .5) % 1, L, -x);
  q[PX] = .018 * Math.cos(w - 1.95); q[PY] = -.030 * k * k + .015 * k * Math.cos(2 * w - 3.9); q[PZ] = 0; q[PT] = .04 + s.stoop * .10; q[PYAW] = .11 * c * k; q[PROL] = .045 * s.sway * Math.cos(w - 1.6); q[ST] = .02 + .16 * s.stoop; q[SY] = -.08 * c * k; q[SR] = -q[PROL] * .7; q[CT] = .02 + .22 * s.stoop; q[CY] = -.13 * c * k; q[CR] = -q[PROL] * .5; q[HT] = -.04 - .30 * s.stoop; q[HY] = .10 * c * k; q[HR] = 0;
  const g = .36 * s.swing * k, r = -g * Math.cos(w - .15), l = -r; arms(q, [r + .02, .09, 0, .24 + .5 * Math.max(0, r) + .1, 0], [l + .02, .09, 0, .24 + .5 * Math.max(0, l) + .1, 0]); q[KR] = q[KR + 1] = .10; over(q, s.carry, w);
}
function over(q, carry, w) {                                // arms that are busy carrying do not swing
  if (carry & 1) arms(q, [-.15, .32, -.30, 2.25, 0], [q[LA_], q[LA_ + 1], 0, q[LA_ + 3], 0]); if (carry & 2) { const l = q[LA_]; q[LA_] = l * .25; q[LA_ + 1] = .16; q[LA_ + 3] = .12; }
  if (carry & 4) { q[RA] = .50; q[RA + 1] = .06; q[RA + 2] = -.42; q[RA + 3] = 1.75; q[RA + 4] = .25; q[HT] += .34; }
}
export const IDLES = ['stand', 'folded', 'hips', 'phone', 'talk', 'listen', 'lean', 'sit', 'behind'];
export function idle(q, kind, t, s, floor = 0) {            // t: seconds, already shifted per person; floor: how high the feet stand when sitting
  const lean = Math.sin(t * .37 + s.seed * 9), m = smooth(lean * 2.2 + .5) * 2 - 1, br = Math.sin(t * 1.5), a = Math.sin(t * .53 + s.seed * 5), b = Math.sin(t * .81 + s.seed * 3), x = .085 * s.wide;
  feet(q, x, .01, .22, x + .02, -.03, .30); q[PX] = .034 * m; q[PY] = -.010; q[PZ] = 0; q[PT] = 0 + s.stoop * .06; q[PYAW] = .06 * m; q[PROL] = .05 * m; q[ST] = .01 + .015 * br * .4 + .16 * s.stoop; q[SY] = 0; q[SR] = -.045 * m; q[CT] = .01 + .012 * br + .2 * s.stoop; q[CY] = .04 * a; q[CR] = -.03 * m; q[HT] = .02 - .28 * s.stoop + .04 * b; q[HY] = .30 * a * a * a; q[HR] = .03 * b; q[KR] = q[KR + 1] = .14;
  arms(q, [.03 + .02 * b, .10, 0, .22, 0], [.02 - .02 * b, .10, 0, .26, 0]);
  if (kind === 'folded') arms(q, [.43, .27, -1.33, 1.84, 0], [.34, .04, -1.33, 1.66, -.2]); else if (kind === 'hips') arms(q, [-.30, 1.02, -1.08, 1.86, .1], [.02, .10, 0, .3, 0]); else if (kind === 'behind') arms(q, [-.31, .47, -1.64, 1.28, 0], [-.41, .38, -1.50, 1.40, -.3]); else if (kind === 'phone') { arms(q, [.22, .24, -.54, 1.85 + .02 * b, 0], [.05, .09, 0, .3, 0]); q[HT] = .40 + .03 * b; q[HY] = -.12; }
  else if (kind === 'talk') { const g = smooth(Math.sin(t * .9 + s.seed * 7) * 1.5 + .4), h = Math.sin(t * 4.3 + 2 * Math.sin(t * 1.7)); arms(q, [.12 + .40 * g + .07 * h * g, .12 + .08 * g, -.25 * g, .3 + 1.05 * g + .18 * h * g, .1], [.05 + .22 * g * smooth(b), .1, -.2 * g, .3 + .7 * g * smooth(b), 0]); q[HT] += .04 * Math.sin(t * 3.1) * g; q[HY] = .10 * a; } else if (kind === 'listen') { arms(q, [.05, .09, 0, .26, 0], [.39, .10, -1.31, 1.70, 0]); q[HT] = .03 + .05 * smooth(Math.sin(t * 1.1) * 3 - 2) * Math.sin(t * 7); q[HY] = .08 * a; }
  else if (kind === 'lean') { q[PZ] = -.10; q[PY] = -.035; q[PT] = -.10; q[ST] = -.06; q[CT] = .06; q[HT] = .10 + .05 * b; feet(q, .09, -.16, .2, .10, .13, .05); q[LF + 1] = .33; q[LF + 3] = -.35; arms(q, [.43, .27, -1.33, 1.84, 0], [.34, .04, -1.33, 1.66, -.2]); q[PX] = .02; q[PROL] = .03; }
  else if (kind === 'sit') { q[PX] = 0; q[PY] = -.375; q[PZ] = .02; q[PT] = -.10; q[PYAW] = q[PROL] = 0; q[ST] = .20 + .01 * br; q[SR] = 0; q[CT] = .14 + .01 * br; q[CR] = 0; q[HT] = -.12 + .06 * b; feet(q, .10, -.42 - floor * .8, .12, .115, -.36 - floor * .8, .2); q[RF + 1] += floor; q[LF + 1] += floor; arms(q, [.54 + floor * .5, .48, -.80, 1.30 + floor * .5, 0], [.48 + floor * .5, .48, -.80, 1.30 + floor * .5, .1]); q[KR] = q[KR + 1] = .12; }
  else if (kind === 'eat') { const g = smooth(Math.sin(t * 2.4) * 1.6 + .3); arms(q, [.45 + .35 * g, .16, -.75, 1.45 + .75 * g, 0], [.42, .16, -.7, 1.5, 0]); q[HT] = .22 - .08 * g; q[HY] = 0; }
  else if (kind === 'habhab') { const g = smooth(Math.sin(t * 2.1) * 1.6); arms(q, [.86 + .05 * g, .20, -.36, 2.08 + .05 * g, 0], [.86 + .05 * g, .20, -.36, 2.08 + .05 * g, 0]); q[HT] = .10 + .13 * g; q[HY] = 0; return; }      // straight from the leaf, no fork
  over(q, s.carry & (kind === 'sit' || kind === 'phone' ? 0 : 3), 0);
}
// ---------- bones: every joint turns about its own point, legs reach for where the feet stand
const G = Array.from({ length: BONES }, () => new Float32Array(12)), R_ = new Float32Array(9), J = [];
for (const [i, v] of LOOKS.entries()) { const s = .172 - .022 * v.f + .008 * v.fat, h = .084 + .003 * v.f; J[i] = [[0, .93, 0], [0, 1.02, .01], [0, 1.16, .012], [0, 1.43, .012], [s, SHY, .004], [s + DX * UP, SHY + DY * UP, .004], [s + DX * (UP + FORE), SHY + DY * (UP + FORE), .004], [-s, SHY, .004], [-s - DX * UP, SHY + DY * UP, .004], [-s - DX * (UP + FORE), SHY + DY * (UP + FORE), .004], [h, HIP, .004], [h, KNEE, .004], [h, ANK, .004], [-h, HIP, .004], [-h, KNEE, .004], [-h, ANK, .004]]; }
function euler(o, x, y, z) { const a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), e = Math.cos(z), f = Math.sin(z); o[0] = c * e + d * b * f; o[1] = -c * f + d * b * e; o[2] = d * a; o[3] = a * f; o[4] = a * e; o[5] = -b; o[6] = -d * e + c * b * f; o[7] = d * f + c * b * e; o[8] = c * a; return o; }   // y, then x, then z
function mul(o, a, b) { for (let i = 0; i < 3; i++) { const x = a[i * 3], y = a[i * 3 + 1], z = a[i * 3 + 2]; o[i * 3] = x * b[0] + y * b[3] + z * b[6]; o[i * 3 + 1] = x * b[1] + y * b[4] + z * b[7]; o[i * 3 + 2] = x * b[2] + y * b[5] + z * b[8]; } return o; }
function child(b, p, j, R) { const g = G[b], h = G[p]; mul(g, h, R); const a = j[b], c = j[p], x = a[0] - c[0], y = a[1] - c[1], z = a[2] - c[2]; for (let i = 0; i < 3; i++) g[9 + i] = h[9 + i] + h[i * 3] * x + h[i * 3 + 1] * y + h[i * 3 + 2] * z; }
const m1 = new Float32Array(9), m2 = new Float32Array(9), m3 = new Float32Array(9), OUT = new Float32Array(9), BACK = new Float32Array(9), OUTL = new Float32Array(9), BACKL = new Float32Array(9); euler(OUT, 0, 0, AL); euler(BACK, 0, 0, -AL); OUTL.set(BACK); BACKL.set(OUT);
function limb(j, a, b, c, q, f, splay, e) {                 // a thigh, b shin, c foot
  const h = G[0], x = j[a][0] - j[0][0], y = j[a][1] - j[0][1], z = j[a][2] - j[0][2], hx = h[9] + h[0] * x + h[1] * y + h[2] * z, hy = h[10] + h[3] * x + h[4] * y + h[5] * z, hz = h[11] + h[6] * x + h[7] * y + h[8] * z, A = HIP - KNEE, B = KNEE - ANK;
  let ux = q[f] - hx, uy = q[f + 1] - hy, uz = q[f + 2] - hz, d = hypot(ux, uy, uz); ux /= d; uy /= d; uz /= d; d = Math.min(d, (A + B) * .9992); const c1 = (A * A + d * d - B * B) / (2 * A * d), s1 = Math.sqrt(Math.max(0, 1 - c1 * c1)), sy = q[f + 4] * .6, k = Math.sin(sy) + splay * e, px = k, pz = -Math.cos(sy), dt = px * ux + pz * uz; let nx = px - ux * dt, ny = -uy * dt, nz = pz - uz * dt; const l = hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
  const kx = hx + A * (ux * c1 + nx * s1), ky = hy + A * (uy * c1 + ny * s1), kz = hz + A * (uz * c1 + nz * s1), ax = hx + ux * d, ay = hy + uy * d, az = hz + uz * d;
  const bone = (o, X, Y, Z, x2, y2, z2, len) => { const yx = (X - x2) / len, yy = (Y - y2) / len, yz = (Z - z2) / len, t = nx * yx + ny * yy + nz * yz; let zx = -(nx - yx * t), zy = -(ny - yy * t), zz = -(nz - yz * t); const m = hypot(zx, zy, zz) || 1; zx /= m; zy /= m; zz /= m; o[0] = yy * zz - yz * zy; o[1] = yx; o[2] = zx; o[3] = yz * zx - yx * zz; o[4] = yy; o[5] = zy; o[6] = yx * zy - yy * zx; o[7] = yz; o[8] = zz; o[9] = X; o[10] = Y; o[11] = Z; };
  bone(G[a], hx, hy, hz, kx, ky, kz, A); bone(G[b], kx, ky, kz, ax, ay, az, B); const g = G[c]; euler(g, q[f + 3], -q[f + 4], 0); g[9] = ax; g[10] = ay; g[11] = az;
}
// writes the bones of person w; at: x, y, z, heading, size and girth, tilt = how the ground rises per metre forward; stool: where it stands
export function bend(w, look, q, x, y, z, h, size, girth, tilt = 0, stool = null, solid = 1, ground = y) {
  const j = J[look], g0 = G[0]; euler(g0, -q[PT], q[PYAW], q[PROL]); g0[9] = q[PX]; g0[10] = .93 + q[PY]; g0[11] = q[PZ];
  child(1, 0, j, euler(R_, -q[ST], q[SY], q[SR])); child(2, 1, j, euler(R_, -q[CT], q[CY], q[CR])); child(3, 2, j, euler(R_, -q[HT], q[HY], q[HR]));
  const skirt = LOOKS[look].skirt && q[PY] < -.3;              // in a skirt one sits with the knees together and the hands on top
  for (let e = 0; e < 2; e++) { const o = RA + e * 5, b = 4 + e * 3, s = e ? -1 : 1, out = e ? OUTL : OUT, back = e ? BACKL : BACK;
    euler(m1, q[o], 0, 0); euler(m2, 0, 0, s * q[o + 1]); mul(m3, m1, m2); euler(m1, 0, -s * q[o + 2], 0); mul(m2, m3, m1); child(b, 2, j, mul(m1, m2, back)); euler(m1, q[o + 3] + (skirt ? .15 : 0), 0, 0); mul(m2, out, m1); child(b + 1, b, j, mul(m3, m2, back)); euler(m1, q[o + 4], 0, 0); mul(m2, out, m1); child(b + 2, b + 1, j, mul(m3, m2, back)); }
  const r0 = q[RF], l0 = q[LF], r1 = q[RF + 1], l1 = q[LF + 1]; q[RF + 1] -= tilt * q[RF + 2]; q[LF + 1] -= tilt * q[LF + 2]; if (skirt) { q[RF] *= .6; q[LF] *= .6; }
  limb(j, 10, 11, 12, q, RF, skirt ? -.16 : q[KR], 1); limb(j, 13, 14, 15, q, LF, skirt ? -.16 : q[KR + 1], -1); q[RF] = r0; q[LF] = l0; q[RF + 1] = r1; q[LF + 1] = l1;
  if (LOOKS[look].skirt) for (const g of [G[10], G[13]]) { const b = smooth((.75 - g[4]) / .5), k = 1 - .58 * b, w = 1 - .4 * b; for (const i of [0, 3, 6]) { g[i] *= w; g[i + 2] *= k; } }      // a skirt lies flat over the thighs of somebody who sits
  const grip = (b, k, tx, ty, tz) => { const a = G[b], g = G[k], s = b > 6 ? -1 : 1, X = s * DX * .075, Y = DY * .075; g[9] = a[9] + a[0] * X + a[1] * Y; g[10] = a[10] + a[3] * X + a[4] * Y; g[11] = a[11] + a[6] * X + a[7] * Y; let ux = tx - g[9], uy = ty - g[10], uz = tz - g[11]; const l = hypot(ux, uy, uz); ux /= l; uy /= l; uz /= l; g[1] = ux; g[4] = uy; g[7] = uz; const a2 = hypot(uy, uz); g[0] = a2; g[3] = -ux * uy / a2; g[6] = -ux * uz / a2; g[2] = 0; g[5] = -uz / a2; g[8] = uy / a2; };
  grip(6, 16, .02, 2.02, -.06); { const a = G[9]; grip(9, 17, a[9] * 1.02, a[10] + 3, a[11] + q[LA_] * .4); }
  const c = Math.cos(h), s = Math.sin(h), a = size * girth, o = w * COLS * 4;
  for (let b = 0; b < BONES; b++) {
    const g = G[b], t = b < 16 ? j[b] : null, tx = g[9] - (t ? g[0] * t[0] + g[1] * t[1] + g[2] * t[2] : 0), ty = g[10] - (t ? g[3] * t[0] + g[4] * t[1] + g[5] * t[2] : 0), tz = g[11] - (t ? g[6] * t[0] + g[7] * t[1] + g[8] * t[2] : 0), k = o + b * 12;
    for (let i = 0; i < 3; i++) { const X = g[i] * a, Z = g[6 + i] * a; rows[k + i] = c * X - s * Z; rows[k + 4 + i] = g[3 + i] * size; rows[k + 8 + i] = s * X + c * Z; } rows[k + 3] = x + c * tx * a - s * tz * a; rows[k + 7] = y + ty * size; rows[k + 11] = z + s * tx * a + c * tz * a;
  }
  const e = o + 60 * 4; rows[e] = solid; rows[e + 1] = ground; rows[e + 2] = tilt / size; rows[e + 4] = x; rows[e + 5] = z; rows[e + 6] = c; rows[e + 7] = s;
  if (stool) { const k = o + 16 * 12, C = Math.cos(stool[3]), S = Math.sin(stool[3]); rows.set([C, 0, -S, stool[0], 0, 1, 0, stool[1], S, 0, C, stool[2]], k); }
}
