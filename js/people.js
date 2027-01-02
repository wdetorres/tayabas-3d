// The people of the town: they walk along both street edges, turn at corners, stop to talk and always get out of the way of the player.
import * as THREE from 'three';
import { W, PATH, hash, clamp, smooth, surface, wall, nearestRoad } from './world.js';
import { Q, AIR } from './light.js';
import { agents } from './traffic.js';
import { clearFront, poleAt } from './street.js';
import { LOOKS, HAS, MAX, POSE, buildFigures, show, dress, bend, walk, idle, stride } from './figure.js';

export const people = { group: new THREE.Group(), list: [] };
const REACH = 150, SAFE = 92, V0 = 1.18, TAU = Math.PI * 2, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), use = o => o.c < PATH && !o.bridge && o.len > 12;
let seed = 1, clock = 0, free = [], corners, busy = [], posts = [], first = true; const R = () => hash(seed++, 23), any = a => a[Math.floor(R() * a.length)];

// ---------- clothes: screen colours, turned into light once
const lin = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2 * .9);
const SKINS = ['#c4936d', '#b98660', '#ab7753', '#9d6a48', '#8d5b40', '#7b4d36', '#d0a37f'].map(lin), DARK = ['#17120f', '#1d1511', '#120f0e', '#2c1c13', '#3c2517'].map(lin), GREY = ['#8f8d88', '#5d5a56', '#b5b2ab'].map(lin);
const TOPS = ['#c8442f', '#e8e4d8', '#2f5f9a', '#1e2126', '#d9a730', '#3f7d58', '#7b8794', '#e7a7a0', '#8a2f3a', '#5aa0b8', '#efefea', '#6b4b83', '#c9c2ae', '#24405e', '#e07b39', '#a7bf9a'].map(lin), LOWS = { jersey: ['#1c1e24', '#7d1f24', '#1f3f78', '#3c3f45', '#e2dfd6'], shorts: ['#9a8a6b', '#6d6a58', '#33404f', '#4d5a45', '#2b2b2d', '#8c7a60'], slacks: ['#3b3f45', '#6e6555', '#22262e', '#54504a'], jeans: ['#33465f', '#26364b', '#4d637c', '#1d2430'], uniform: ['#1f2d4f'], leggings: ['#1c1c20', '#2c3142', '#4a2f3b'], skirt: ['#5a4a3b', '#2c3b4d', '#7a3440', '#3d4a3a', '#93836a'] };
for (const k in LOWS) LOWS[k] = LOWS[k].map(lin); const WHITE = lin('#eceae2'), NAVY = lin('#1f2d4f'), SHOES = ['#17171a', '#d8d6d0', '#2a2622'].map(lin), SLIP = ['#22222a', '#1f4f8a', '#a8342c', '#3a3a36', '#d9c9a0', '#2e7a55'].map(lin);
const PATTERN = { tee: [0, 0, 1, 2, 2, 2, 3, 7], polo: [8, 8, 4, 1], white: [6], plain: [0, 1, 2], blouse: [5, 0, 5, 8], floral: [5] };
function clothe(p, o = {}) {
  const v = LOOKS[p.look], old = v.old || R() < .1, top = v.tops === 'white' ? WHITE : any(TOPS); let second = any(TOPS); if (second === top) second = WHITE;
  p.d = { look: p.look, face: v.f + (old ? 2 : 0), print: Math.floor(R() * 4), seed: p.seed, skin: any(SKINS).map(c => c * (.92 + .16 * R())), hair: v.old ? any(GREY) : any(DARK), top, second: v.tops === 'white' ? NAVY : second, low: v.lows === 'same' ? top : any(LOWS[v.lows]), pattern: any(PATTERN[v.tops]), sole: v.shoe ? any(SHOES) : any(SLIP) };
  Object.assign(p, { size: (v.f ? .915 : .985) + .085 * R(), girth: .95 + .1 * R(), style: { seed: p.seed, swing: .7 + .55 * R(), sway: v.f ? 1.2 + .6 * R() : .5 + .5 * R(), stoop: v.old ? .55 + .45 * R() : .22 * R() ** 2, wide: v.f ? .75 : .95 + .25 * R(), carry: 0 }, shade: R(), bag: o.bag ?? R() < (v.f ? .3 : .1), pace: v.old ? .72 : .88 + .28 * R() }); kit(p);
}
function kit(p, extra = 0) {                                 // what is in the hands: an umbrella in the rain, or against the sun
  const f = LOOKS[p.look].f, umb = !p.post && p.kind !== 'sit' && p.shade < (AIR.uWet.value > .4 ? .8 : AIR.uNight.value > .3 || AIR.uSun.value.y < .3 ? 0 : f ? .12 : .02); p.umb = umb;
  const has = (umb ? HAS.umbrella : 0) | (p.bag && p.kind !== 'sit' ? HAS.bag : 0) | (p.kind === 'phone' && p.still ? HAS.phone : 0) | (p.stool ? HAS.stool : 0) | extra; p.style.carry = has & 3; if (has !== p.has) { p.has = has; dress(p.w, { ...p.d, has }); }
}

// ---------- where people can go
export async function initPeople(rest) {
  for (const m of await buildFigures(rest)) people.group.add(m); people.group.visible = false; free = Array.from({ length: MAX }, (_, i) => MAX - 1 - i); corners = new Map();
  const mk = W.ways.find(o => o.name === 'Market Avenue'), i = mk && Math.floor(mk.p.length / 6) * 3; busy = [[0, -4], [-60, -40], ...(mk ? [[mk.p[i], mk.p[i + 1]]] : [])];                                                      // plaza, church front, market
  for (const o of W.ways) if (use(o)) for (let i = 0; i < o.p.length; i += 3) { const k = W.key(o.p[i], o.p[i + 1]); if (W.deg.get(k) === 2 && i && i + 3 < o.p.length) continue; const l = corners.get(k); if (l) l.push([o, i / 3]); else corners.set(k, [[o, i / 3]]); }
}
const S0 = { x: 0, z: 0, dx: 0, dz: 0, i: 0 };
function spot(o, s, off, out = S0) {                        // the point s metres along a street and off metres to the right of its middle
  const S = W.seg; let k = o.first; const end = k + o.p.length / 3 - 2; while (k < end && S.s[k] + S.len[k] < s) k++; const t = clamp(s - S.s[k], 0, S.len[k]), dx = (S.bx[k] - S.ax[k]) / S.len[k], dz = (S.bz[k] - S.az[k]) / S.len[k];
  out.x = S.ax[k] + dx * t - dz * off; out.z = S.az[k] + dz * t + dx * off; out.dx = dx; out.dz = dz; out.i = k - o.first; return out;
}
function kerb(x, z) {                                        // how far outside every carriageway a point is
  const S = W.seg, B = W.segB, c = B.cell(x, z); let best = 20; if (c < 0) return best;
  for (let k = B.start[c]; k < B.start[c + 1]; k++) { const i = B.items[k], o = W.ways[S.way[i]]; if (o.c === PATH) continue; const dx = S.bx[i] - S.ax[i], dz = S.bz[i] - S.az[i], t = clamp(((x - S.ax[i]) * dx + (z - S.az[i]) * dz) / (S.len[i] ** 2), 0, 1), d = Math.hypot(x - S.ax[i] - t * dx, z - S.az[i] - t * dz) - o.hw; if (d < best) best = d; }
  return best;
}
const wet = (x, z) => { const B = W.rvB, c = B.cell(x, z); if (c >= 0) for (let k = B.start[c]; k < B.start[c + 1]; k++) { const r = W.rv[B.items[k]], dx = r[2] - r[0], dz = r[3] - r[1], t = clamp(((x - r[0]) * dx + (z - r[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1); if (Math.hypot(x - r[0] - t * dx, z - r[1] - t * dz) < r[4] + 2) return true; } return false; };
function lane(o, s, side, want) {                           // offset that keeps clear of walls; poles stand 1.3 m out, so people stay inside of them
  for (const e of [want, .38, .1, -.3, -.6]) if (e <= want) { const q = spot(o, s, side * (o.hw + e)); if (wall(q.x, q.z).d > .36) return o.hw + e; } return 0;
}
const pole = (o, s) => o.c > 0 && o.c < 7 && o.paved ? poleAt(o, Math.round(s / 42)) : null;
const crowd = (x, z, r) => { let n = 0; const B = W.bldB; for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { const c = B.cell(x + i * 64, z + j * 64); if (c >= 0) n += B.start[c + 1] - B.start[c]; } return n; };
const CLASS = [.03, .4, .7, .8, 1, 1, .45, .12];
// nobody on wheels is close enough to matter for someone who needs a few seconds on the road
function clear(x, z, car) { if (!car.foot && Math.hypot(car.x - x, car.z - z) < 9 + Math.abs(car.speed) * 4) return false; for (const g of agents) if (Math.hypot(g.x - x, g.z - z) < 7 + g.v * 3.5) return false; return true; }

const seen = (car, x, z) => [0, 10].some(b => { const X = car.x - Math.sin(car.h) * b, Z = car.z + Math.cos(car.h) * b, n = Math.ceil(Math.hypot(x - X, z - Z) / 5); for (let i = 1; i < n; i++) if (wall(X + (x - X) * i / n, Z + (z - Z) * i / n).d < 0) return false; return true; });   // no house between them and the jeepney, or the camera behind it

// ---------- coming and going
function person(x, z, h, look) {
  const w = free.pop(); if (w === undefined) return null; const p = { w, look, seed: R(), x, z, h, y: surface(x, z), gy: 0, tilt: 0, went: 0, v: 0, t: R(), q: new Float32Array(POSE), from: new Float32Array(POSE), fade: 0, kind: 'stand', still: false, wait: 0, think: R() * .2, sx: 0, sz: 0, ux: 0, uz: 0, moving: false, len: .6, show: 0, gone: false, gaze: 0, hop: 0, slip: 0, has: -1, alarm: 0, stuck: 0 };
  p.gy = p.y; clothe(p); people.list.push(p); return p;
}
function leave(p) { free.push(p.w); people.list.splice(people.list.indexOf(p), 1); for (const q of people.list) { if (q.lead === p) q.lead = null; if (q.mate === p) { q.mate = null; q.wait = 0; } } if (p.post) p.post.p = null; }
const CAST = { walk: [0, 0, 1, 2, 3, 4, 4, 7, 7, 8, 8, 9, 10, 10, 11], sit: [0, 1, 2, 3, 3, 10, 11, 9], chat: [0, 1, 2, 3, 4, 8, 9, 10, 11] };
const settled = (x, z, o, s, m = .36, free = .55) => { const t = pole(o, s); if (t && Math.hypot(t.x - x, t.z - z) < free) return false; return wall(x, z).d > m && !wet(x, z) && !people.list.some(p => Math.hypot(p.x - x, p.z - z) < .75); };
function rest(p, kind, time) { p.still = true; p.kind = kind; p.wait = time; if (!p.moving) turn(p); kit(p); }
function go(p) { p.still = false; p.was = null; p.kind = 'stand'; p.stool = null; p.mate = null; turn(p); kit(p); }
const turn = p => { p.from.set(p.q); p.fade = 1; };
function chat(cx, cz, at) {
  if (kerb(cx, cz) < .55 || !settled(cx, cz, at.o, at.s, 1, 1.05)) return false; const n = R() < .3 ? 3 : 2, a0 = R() * TAU, t = 25 + R() * 90;
  for (let i = 0; i < n; i++) { const b = a0 + i * TAU / n, p = person(cx + Math.sin(b) * .52, cz - Math.cos(b) * .52, wrap(b + Math.PI + (R() - .5) * .3), any(CAST.chat)); if (!p) break; Object.assign(p, at, { dir: R() < .5 ? 1 : -1 }); rest(p, i ? any(['listen', 'stand', 'hips']) : 'talk', t + R() * 2); p.fade = 0; } return true;
}
function arrive(car, near) {
  const open = busy.find(b => Math.hypot(b[0] - car.x, b[1] - car.z) < REACH - 40); if (open && R() < .15) {                    // on the plaza itself, not only along the streets
    const x = open[0] + (R() - .5) * 70, z = open[1] + (R() - .5) * 70, h = nearestRoad(x, z, 60, PATH - 1, use), d = Math.hypot(x - car.x, z - car.z); if (h && d > (near ? 12 : SAFE) && kerb(x, z) > 2.5) return chat(x, z, { o: h.way, s: W.seg.s[h.seg] + h.t * W.seg.len[h.seg], side: (x - h.x) * -h.dz + (z - h.z) * h.dx > 0 ? 1 : -1, off: h.way.hw + .5 }); }
  for (let tries = near ? 10 : 2; tries--;) {
    const front = Math.atan2(-Math.cos(car.h), Math.sin(car.h)), t = R(), a = t < .5 ? front + (R() - .5) * .5 : near && t < .75 ? front + Math.PI + (R() - .5) * .5 : R() * TAU, r = (near ? 14 : 32) + R() * (REACH - 36), x = car.x + Math.cos(a) * r, z = car.z + Math.sin(a) * r, h = nearestRoad(x, z, 40, PATH - 1, use); if (!h) continue;
    const o = h.way, d = Math.hypot(h.x - car.x, h.z - car.z); if (d < (near ? 12 : 32) || d > REACH) continue; const c = Math.min(1, crowd(h.x, h.z, 1) / 40), star = busy.some(b => Math.hypot(h.x - b[0], h.z - b[1]) < 170) ? 1.7 : 1; if (R() * 1.7 > CLASS[o.c] * (.12 + .88 * c) * star) continue; const plain = seen(car, h.x, h.z); if (plain ? !near && d < SAFE : d < 32 || R() < .8) continue;   // they step in far away or behind a corner
    const side = R() < .5 ? 1 : -1, s = W.seg.s[h.seg] + h.t * W.seg.len[h.seg]; if (s < 4 || s > o.len - 4) continue; const off = lane(o, s, side, .65); if (!off) continue; const q = spot(o, s, side * off), X = q.x, Z = q.z, along = Math.atan2(q.dx, -q.dz), nx = -q.dz * side, nz = q.dx * side; if (!settled(X, Z, o, s)) continue;
    const kind = R(), toRoad = Math.atan2(-nx, nz);
    if (kind < .52 && clearFront(o.id, side, s)) continue; // no stools or standing groups among the front steps and pots
    if (kind < .36 && off > o.hw) {                          // standing or sitting with the back to a wall, facing the street
      let bx = 0, bz = 0, ok = false; for (let e = .3; e < 3.6 && !ok; e += .3) { bx = X + nx * e; bz = Z + nz * e; const g = wall(bx, bz); if (g.d < .62 + .3) { bx += g.nx * (.45 - g.d); bz += g.nz * (.45 - g.d); ok = kerb(bx, bz) > .7 && settled(bx, bz, o, s, .3); if (ok) { const k = any(['sit', 'sit', 'lean', 'phone', 'folded', 'behind', 'stand']), p = person(bx, bz, Math.atan2(g.nx, -g.nz), any(k === 'sit' ? CAST.sit : CAST.chat)); if (!p) return false; if (k === 'lean') { p.x += g.nx * -.13; p.z += g.nz * -.13; } if (k === 'sit') { p.stool = [p.x, p.y, p.z, p.h]; } Object.assign(p, { o, s, side, dir: R() < .5 ? 1 : -1, off }); rest(p, k, 40 + R() * 200); p.fade = 0; return true; } break; } } continue;
    }
    if (kind < .52 && off >= o.hw + .3) {                    // two or three talking
      if (chat(X + nx * .35, Z + nz * .35, { o, s, side, off })) return true; continue;
    }
    const dir = R() < .5 ? 1 : -1, face = dir > 0 ? along : along + Math.PI, team = R(), school = team < .10 && AIR.uNight.value < .3, n = school ? 2 + (R() < .6) : team < .30 ? 2 : 1; let lead = null;
    for (let i = 0; i < n; i++) { const p = person(X - Math.sin(face) * i * .5 , Z + Math.cos(face) * i * .5, face, school ? (R() < .5 ? 5 : 6) : any(CAST.walk)); if (!p) break; Object.assign(p, { o, s, side, dir, off, want: .35 + .4 * R() }); if (lead) { p.lead = lead; p.place = i; p.pace = lead.pace; } else lead = p; go(p); p.fade = 0; p.moving = true; p.v = V0 * p.pace; } return true;
  }
  return false;
}

// ---------- walking
function next(p, k) {                                  // at a corner: go on, or turn into a street that starts here
  const list = corners.get(k); if (!list) return false; const all = [];
  for (const [o, i] of list) for (const dir of [1, -1]) { const s = W.seg.s[o.first + Math.min(i, o.p.length / 3 - 2)] + (i === o.p.length / 3 - 1 ? W.seg.len[o.first + i - 1] : 0), room = dir > 0 ? o.len - s : s; if (room < 9 || (o === p.o && dir !== p.dir) || o.c === 0) continue; for (const side of [1, -1]) { const s1 = s + dir * Math.min(room - 1, p.o.hw + 1.3), off = lane(o, s1, side, p.want || .5); if (!off) continue; const q = spot(o, s1, side * off), d = Math.hypot(q.x - p.x, q.z - p.z); if (d < 26) all.push({ o, dir, side, s: s1, off, x: q.x, z: q.z, d: d + R() * 7 + (o === p.o && side === p.side ? -4 : 0) }); } }
  if (!all.length) return false; all.sort((a, b) => a.d - b.d); const a = all[R() < .78 ? 0 : Math.min(1, all.length - 1)]; p.to = a; return true;
}
const E = { x: 0, z: 0, dx: 0, dz: 0, i: 0 };
function plan(p, car) {                                     // a few times a second: where to put the feet next
  const g = surface(p.x, p.z, p.y + 1), f = surface(p.x + Math.sin(p.h) * .6, p.z - Math.cos(p.h) * .6, p.y + 1); p.gy = g; p.tilt = clamp((f - g) / .6, -.35, .35); p.went = 0;
  p.sx = p.sz = 0; const shy = q => { const x = p.x - q.x, z = p.z - q.z; if (x * x + z * z >= 2.4 * 2.4) return; const d = Math.hypot(x, z), r = p.still ? .46 : q.still ? .8 : .68; if (d < r && d > .01) { p.sx += x / d * (r - d) * 3; p.sz += z / d * (r - d) * 3; } else if (!p.still && d < 2.4) { const s = Math.sin(p.h), c = -Math.cos(p.h), a = -(x * s + z * c), l = -x * -c - z * s; if (a > .3 && Math.abs(l) < .55 && q !== p.lead && q.lead !== p) { const k = (l > 0 ? -1 : 1) * (.55 - Math.abs(l)) * 1.4; p.sx += -c * k; p.sz += s * k; } } }, t = p.o && pole(p.o, p.s);
  for (const q of people.list) if (q !== p) shy(q); if (t) shy(t); if (self) shy(self);
  if (p.umb !== undefined) kit(p); if (p.post || p.alarm > 0) return;
  if (p.still) { p.wait -= .2; if (p.wait <= 0) { if (p.lead && p.lead.still) { p.wait = 1; return; } if (p.o) go(p); } return; }
  if (p.lead) { const l = p.lead, x = l.x + Math.sin(l.h) * 1.3, z = l.z - Math.cos(l.h) * 1.3; p.tuck = people.list.some(q => q !== p && q !== l && q.lead !== l && Math.hypot(q.x - x, q.z - z) < 1.8); if (p.lead.still && Math.hypot(p.lead.x - p.x, p.lead.z - p.z) < 1.5) rest(p, any(['stand', 'listen', 'talk']), 2); return; }
  if (p.to) { const d = Math.hypot(p.to.x - p.x, p.to.z - p.z); if (d < .7) { Object.assign(p, { o: p.to.o, dir: p.to.dir, side: p.to.side, s: p.to.s, off: p.to.off, to: null, held: 0 }); } else if (!p.held && kerb(p.x, p.z) > -.3 && d > 3.2) { p.holding = !clear(p.x, p.z, car); if (!p.holding) p.held = 1; } return; }
  const o = p.o, s = p.s + p.dir * 1.5; p.off = lane(o, clamp(s, 0, o.len), p.side, p.want) || p.off; spot(o, p.s, 0, E);
  const across = q => ((q.z - E.z) * E.dx - (q.x - E.x) * E.dz) * p.side, mine = across(p), lane0 = p.off;                       // around whoever is in the way, always on the street side: a wall may be on the other
  for (const q of people.list) if (q !== p && q.lead !== p) { const a = ((q.x - E.x) * E.dx + (q.z - E.z) * E.dz) * p.dir, meet = !q.still && Math.cos(q.h - p.h) < -.3; if (a < -.5 || a > (meet ? 5 : 2.8)) continue; const b = across(q); if (Math.abs(b - lane0) < .75 && (q.still || (meet ? mine < b || mine === b && p.w < q.w : a > .15 && q.v < p.v + .1))) p.off = Math.max(o.hw - 1.5, Math.min(p.off, b - .78)); }
  const n = o.p.length / 3 - 1; let k = -1, at = 0; for (const i of [E.i, E.i + 1]) { const v = i === n ? o.len : W.seg.s[o.first + i], left = (v - p.s) * p.dir; if (left > 0 && left < o.hw + 3 && corners.has(W.key(o.p[i * 3], o.p[i * 3 + 1]))) { k = i; at = v; } }
  if (k >= 0 && p.last !== at + o.id * 1e5) { p.last = at + o.id * 1e5; const end = k === 0 || k === n; if (end || R() < .45) { if (!next(p, W.key(o.p[k * 3], o.p[k * 3 + 1])) && end) p.dir = -p.dir; return; } }
  if (p.s < 1 && p.dir < 0 || p.s > o.len - 1 && p.dir > 0) { p.dir = -p.dir; return; }
  const luck = R(); if (luck < .0035) { const off = lane(o, p.s, -p.side, p.want); if (off && clear(p.x, p.z, car) && o.hw < 6) { const q = spot(o, clamp(p.s + p.dir * o.hw, 1, o.len - 1), -p.side * off); p.to = { o, dir: p.dir, side: -p.side, s: clamp(p.s + p.dir * o.hw, 1, o.len - 1), off, x: q.x, z: q.z }; p.held = 1; } }
  else if (luck < .008 && p.off > o.hw + .2) rest(p, any(['phone', 'phone', 'stand', 'hips']), 5 + R() * 14);
  else if (luck < .06 && p.off > o.hw + .2) { const q = people.list.find(q => q !== p && !q.still && !q.lead && !q.to && !q.post && q.o === o && q.side === p.side && q.dir !== p.dir && Math.hypot(q.x - p.x, q.z - p.z) < 1.9); if (q && !people.list.some(r => r.lead === p || r.lead === q)) { const t = 9 + R() * 25; rest(p, 'talk', t); rest(q, 'listen', t + 1); p.mate = q; q.mate = p; } }
}
const face = (p, h, dt) => { p.h += clamp(wrap(h - p.h) * 5, -3, 3) * dt; };
function step(p, dt, car) {
  if (p.told > 0) { p.v = Math.max(0, p.v - 5 * dt); if (!p.stool) face(p, Math.atan2(car.x - p.x, p.z - car.z), dt); if (p.v > .02) move(p, dt); if ((p.told -= dt) <= 0 && p.post && !p.stool) p.still = false; return; }      // spoken to; whoever belongs to a spot then turns back to it
  if (p.still) { p.v = Math.max(0, p.v - 3.5 * dt); if (p.was) { face(p, p.was[1], dt); if (Math.abs(wrap(p.was[1] - p.h)) < .1) { turn(p); p.kind = p.was[0]; p.was = null; kit(p); } } else if (p.mate && !p.moving) face(p, Math.atan2(p.mate.x - p.x, p.z - p.mate.z), dt); if (!p.stool && (p.v || p.sx || p.sz || p.ux || p.uz)) move(p, dt); return; }
  let gx, gz, want = V0 * p.pace;
  if (p.post) { const [hx, hz, hh] = p.home, d = Math.hypot(hx - p.x, hz - p.z); if (d < .12) { face(p, hh, dt); p.v = 0; if (Math.abs(wrap(hh - p.h)) < .1) { p.x = hx; p.z = hz; rest(p, p.post.pose, 1e9); if (p.post.stool) { p.stool = [hx, p.y, hz, hh]; kit(p); } } return; } gx = hx; gz = hz; want = Math.min(want, d * 2 + .15); }
  else if (p.lead) { const l = p.lead, s = Math.sin(l.h), c = Math.cos(l.h), e = (p.place & 1 ? 1 : -1) * .68; gx = l.x + c * e; gz = l.z + s * e; if (p.tuck || wall(gx, gz).d < .32 || kerb(gx, gz) < -.2) { gx = l.x - s * .95 * p.place; gz = l.z + c * .95 * p.place; } const a = (gx - p.x) * s - (gz - p.z) * c; want = clamp(l.v + a * 1.3, 0, 2.2); gx += s * 1.6; gz -= c * 1.6; }
  else if (p.to) { gx = p.to.x; gz = p.to.z; if (p.holding) want = 0; } else { const q = spot(p.o, clamp(p.s + p.dir * 1.3, 0, p.o.len), p.side * p.off); gx = q.x; gz = q.z; }
  const h = Math.atan2(gx - p.x, p.z - gz), dh = wrap(h - p.h); if (want > 0) p.h += clamp(dh * 5, -3.2, 3.2) * dt; if (Math.abs(dh) > 1.2) want *= .4; p.v += clamp(want - p.v, -3 * dt, 2 * dt); move(p, dt);
  if (p.v > .3 && Math.abs(dh) > 2.2) p.stuck += dt; else p.stuck = Math.max(0, p.stuck - dt); if (p.stuck > 2 && p.o) { p.stuck = 0; p.to = null; p.dir = -p.dir; }
}
function move(p, dt) {
  const s = Math.sin(p.h), c = -Math.cos(p.h), e = 1 - Math.exp(-7 * dt); p.ux += (p.sx - p.ux) * e; p.uz += (p.sz - p.uz) * e; if (!p.sx && !p.sz && Math.abs(p.ux) + Math.abs(p.uz) < .01) p.ux = p.uz = 0; const dx = (s * p.v + p.ux) * dt, dz = (c * p.v + p.uz) * dt, x0 = p.x, z0 = p.z; p.x += dx; p.z += dz; const q = wall(p.x, p.z); if (q.d < .30) { p.x += q.nx * (.30 - q.d); p.z += q.nz * (.30 - q.d); }
  const go = Math.hypot(p.x - x0, p.z - z0); p.went += (p.x - x0) * s + (p.z - z0) * c; p.pacing = go / Math.max(dt, 1e-4); if (p.o && !p.to && !p.lead) { spot(p.o, p.s, 0, E); p.s = clamp(p.s + (p.x - x0) * E.dx + (p.z - z0) * E.dz, 0, p.o.len); } else if (p.lead) { p.s = p.lead.s; p.o = p.lead.o; p.side = p.lead.side; p.dir = p.lead.dir; }
}

// ---------- getting out of the way: nobody is ever struck
let HALF, FRONT, BACK, R0, R1;                              // the player's vehicle with a margin around it, and the ends of its middle line
function outline({ half, behind, ring }) { HALF = half + .52; [R0, R1] = ring; FRONT = R1 + 1.2; BACK = behind; }
function dodge(p, dt, car) {
  const s = Math.sin(car.h), c = -Math.cos(car.h), X = p.x - car.x, Z = p.z - car.z, v = car.speed, a = X * s + Z * c, l = -X * c + Z * s;     // a: metres ahead of the vehicle, l: metres to its right
  if (p.hop > 0) { const k = Math.exp(-.6 * dt); car.vx *= k; car.vz *= k; return true; } const near = !car.foot && Math.abs(a) < 34 && Math.abs(l) < 12, reach = Math.abs(v) * 1.2 + 1.2, dir = v < 0 ? -1 : 1;
  const close = near && Math.abs(l) < HALF && a < FRONT + Math.max(0, v) * .28 && a > -BACK + Math.min(0, v) * .28; if (!close) p.slip = 0;
  if (p.slip && Math.abs(l) > .4) {                          // between the vehicle and a wall: along its side to the end of it, while it waits
    const k = 1.5 * dt, x0 = p.x, z0 = p.z, in0 = Math.max(deep(car, x0, z0), .02); p.alarm = .5; p.run = null; p.v = 0;
    for (const t of [0, l < 0 ? -.9 : .9]) { let x = x0 + (s * p.slip + c * t) * k, z = z0 + (c * p.slip - s * t) * k; const g = wall(x, z); if (g.d < .17) { x += g.nx * (.17 - g.d); z += g.nz * (.17 - g.d); } const far = Math.hypot(x - x0, z - z0); if (far < k * .4 || wall(x, z).d < .15 || deep(car, x, z) > in0) continue; p.pacing = far / dt; p.v = 1.5; p.x = x; p.z = z; face(p, Math.atan2(x - x0, z0 - z), dt); break; }
    if (!p.v) p.slip = -p.slip; return true;
  }
  if (close) {                                 // too late to walk: a quick hop to the side
    let best = null; for (const e of l < 0 ? [-1, 1] : [1, -1]) for (const [out, on, end] of [[.53, 0], [.53, 1.2], [.28, 0], [.53, -1.2], [.18, 2.4], [.18, -2.4], [1.18, 0], [.08, FRONT + .45, 1], [-HALF / 2, FRONT + 1.45, 1], [.08, -BACK - .25, 1], [-HALF / 2, -BACK - 1.25, 1]]) { const L = e * (HALF + out), A = end ? on * dir : a + on * dir, x = car.x + s * A - c * L, z = car.z + c * A + s * L, g = wall(x, z); if (g.d < .28 || wall((x + p.x) / 2, (z + p.z) / 2).d < .15 || people.list.some(q => q !== p && Math.hypot(q.x - x, q.z - z) < .45)) continue; const cost = Math.abs(L - l) + Math.abs(A - a) * .4 + (e * l < 0 ? 1.6 : 0) + (end || g.d < .9 ? 4 : 0); if (!best || cost < best.cost) best = { x, z, cost, tight: end }; }
    if (!best) { car.vx *= Math.exp(-14 * dt); car.vz *= Math.exp(-14 * dt); const A = v < 0 ? -BACK - 1 : FRONT + 1; best = { x: car.x + s * A - c * l * .6, z: car.z + c * A + s * l * .6 }; }                    // walls on both sides: the vehicle stops
    p.hop = 1; p.jump = [p.x, p.z, best.x, best.z]; p.alarm = 1.6; if (p.still) { p.still = false; p.stool = null; } turn(p); kit(p); if (best.tight) { car.vx *= .2; car.vz *= .2; } return true;
  }
  if (near && v > 1 && Math.abs(l) < HALF + .2 && a > 0 && a < FRONT + v * v / 14 + v * .25 && [-1, 1].every(e => wall(p.x - c * (e * (HALF + .63) - l), p.z + s * (e * (HALF + .63) - l)).d < .3)) { const k = Math.exp(-7 * dt / Math.max(v, 1)); car.vx *= k; car.vz *= k; }      // a lane as narrow as the vehicle: it brakes at 7 m/s² and waits
  let run = null, fast = 3.5; if (near && Math.abs(v) > .8 && Math.abs(l) < HALF + .78 && a * dir > -1 && a * dir < FRONT + reach) run = [l < 0 ? -1 : 1, s, c, -c, s, HALF + 1.03 - Math.abs(l)];
  else for (const g of agents) { const x = p.x - g.x, z = p.z - g.z; if (x * x + z * z > 150) continue; const S = Math.sin(g.h), K = -Math.cos(g.h), A = x * S + z * K, L = -x * K + z * S, m = g.kind.wide / 2 + .5; if (Math.abs(A) < g.len / 2 + .25 && Math.abs(L) < m - .22) { const e = (L < 0 ? -1 : 1) * Math.min(.06, m - .22 - Math.abs(L)); if (wall(p.x - K * e, p.z + S * e).d > .16) { p.x -= K * e; p.z += S * e; } }     // shoulder to shoulder with a vehicle: a small step away
    const push = Math.hypot(g.px, g.pz); if (push > .3) { const S2 = g.px / push, K2 = g.pz / push, A2 = x * S2 + z * K2, L2 = -x * K2 + z * S2, m2 = g.len / 2 + .5; if (A2 > 0 && A2 < g.len / 2 + push * .8 + .6 && Math.abs(L2) < m2) { run = [L2 < 0 ? -1 : 1, S2, K2, -K2, S2, m2 + .25 - Math.abs(L2)]; if (A2 < g.len / 2 + .9) { const k = Math.exp(-14 * dt); g.px *= k; g.pz *= k; } break; } }      // shoved sideways by the vehicle: out of its way, and it never reaches them
    if (g.v > .02 && A > -g.len / 2 && A < g.len / 2 + g.v * 1.1 + .6 && Math.abs(L) < m) { run = [L < 0 ? -1 : 1, S, K, -K, S, m + .25 - Math.abs(L)]; fast = 2.6; if (A > 0 && A < g.len / 2 + g.v * g.v / 10 + 1.2) g.v = Math.max(0, g.v - 9 * dt); break; } }      // drivers brake for them
  if (run) { if (!p.run) { turn(p); p.still = false; p.stool = null; kit(p); } p.run = run; p.alarm = Math.max(p.alarm, .5); }
  if (p.run && p.alarm > 0 && run) {
    let [e, S, K, rx, rz] = p.run, bx = 0, bz = 0, top = -9; for (const t of [0, .5, -.5, 1.0, -1.0]) { const ux = rx * e * Math.cos(t) + S * Math.sin(t), uz = rz * e * Math.cos(t) + K * Math.sin(t), g = Math.min(wall(p.x + ux * .9, p.z + uz * .9).d, 1), sc = Math.cos(t) + (g < .3 ? -2 : 0) - Math.abs(t) * .1; if (sc > top) { top = sc; bx = ux; bz = uz; } }   // straight to the side, or slanting where a wall is in the way
    const dh = wrap(Math.atan2(bx, -bz) - p.h); p.h += clamp(dh * 14, -11, 11) * dt; p.v += (fast - p.v) * (1 - Math.exp(-14 * dt)); const x0 = p.x, z0 = p.z; p.x += bx * p.v * dt; p.z += bz * p.v * dt; const g = wall(p.x, p.z); if (g.d < .28) { p.x += g.nx * (.28 - g.d); p.z += g.nz * (.28 - g.d); } p.pacing = Math.hypot(p.x - x0, p.z - z0) / dt; return true;
  }
  if (p.run) { turn(p); p.run = null; } return false;
}
// how far a point is inside its outline, which is a line with its half width and .46 m around it
const deep = (car, x, z) => { const s = Math.sin(car.h), c = -Math.cos(car.h), X = x - car.x, Z = z - car.z, a = X * s + Z * c, l = -X * c + Z * s; return HALF - .06 - Math.hypot(a - clamp(a, R0, R1), l); };
function hop(p, dt, car) {
  const j = p.jump; p.hop -= dt / (.24 + .05 * Math.hypot(j[2] - j[0], j[3] - j[1])); const t = smooth(1 - Math.max(p.hop, 0)); let x = j[0] + (j[2] - j[0]) * t, z = j[1] + (j[3] - j[1]) * t; const g = wall(x, z); if (g.d < .25) { x += g.nx * (.25 - g.d); z += g.nz * (.25 - g.d); }
  const in1 = deep(car, x, z); if (in1 > 0 && in1 > deep(car, p.x, p.z)) { p.jump = [p.x, p.z, p.x, p.z]; p.slip = (p.x - car.x) * Math.sin(car.h) - (p.z - car.z) * Math.cos(car.h) > (car.speed < -.1 ? R0 + .05 : R1 - .05) ? 1 : -1; } else { p.x = x; p.z = z; }              // never through the vehicle
  p.air = Math.sin(Math.PI * Math.min(1, 1 - Math.max(p.hop, 0))) * .20; if (p.hop <= 0) { p.air = 0; p.hop = 0; p.v = 0; p.gy = surface(p.x, p.z, p.y + 1); p.went = 0; turn(p); }
}
// last word, whatever happened before: nobody stays inside the vehicle, and it stops when they have nowhere to go
function apart(p, car) {
  const out = deep(car, p.x, p.z); if (out <= 0) return; const s = Math.sin(car.h), c = -Math.cos(car.h), e = Math.min(out + .02, .28); let dx = 0, dz = 0, best = out - .01;
  for (const f of [1, .3]) for (const [u, v] of [[0, 1], [0, -1], [1, 0], [-1, 0], [.7, .7], [.7, -.7], [-.7, .7], [-.7, -.7]]) { const x = (s * u - c * v) * e * f, z = (c * u + s * v) * e * f, d = deep(car, p.x + x, p.z + z); if (d < best && wall(p.x + x, p.z + z).d > .16) { best = d; dx = x; dz = z; } }
  if (best > 0 && car.vx * (p.x - car.x) + car.vz * (p.z - car.z) > 0) car.vx = car.vz = 0;      // it can still back away
  p.x += dx; p.z += dz; if (p.hop > 0) p.jump = [p.jump[0] + dx, p.jump[1] + dz, p.jump[2] + dx, p.jump[3] + dz];
}
// after a fright: a look at the vehicle, then back to the walk or the seat
function calm(p, dt, car) { p.alarm -= dt; p.v = Math.max(0, p.v - 8 * dt); if (p.v > .12) move(p, dt); else face(p, Math.atan2(car.x - p.x, p.z - car.z), dt); if (p.alarm <= 0) { p.alarm = 0; p.run = null; if (p.o && !p.to && !p.lead && !p.post) p.off = p.off || p.o.hw + .4; turn(p); } }

function pose(p, dt, car, near) {
  p.fade = Math.max(0, p.fade - dt / .38); const moving = p.v > .12 && !(p.hop > 0), size = p.size; if (moving !== p.moving) { p.moving = moving; if (!(p.hop > 0)) turn(p); }
  // Keep movement, avoidance and stride timing at full rate. On low settings only rebuild
  // distant, non-interactive skeletons at 15 Hz. Stagger the work by person.
  const y = p.gy + p.tilt * p.went; p.y += (y - p.y) * (1 - Math.exp(-14 * dt));
  const distant = Q.low && near >= 60 && !p.post && !p.alarm && !p.fade && p.show === 1 && !p.gone;
  const frame = distant ? Math.floor(clock * 15 + p.seed) : -1;
  const reuse = distant && frame === p.poseFrame;
  p.poseFrame = frame;
  if (moving) { const v = Math.min(p.pacing ?? p.v, p.v * 1.15) / (size * p.girth), L = p.len += (stride(v) - p.len) * (1 - Math.exp(-12 * dt)); p.t = (p.t + v * dt / (2 * L)) % 1; if (reuse) return; walk(p.q, p.t, L, p.style); if (p.run) { p.q[9] += .12; p.q[18] += .7; p.q[23] += .7; } }
  else if (reuse) return;
  else if (p.hop > 0) { idle(p.q, 'stand', clock, p.style); const k = Math.sin(Math.PI * p.hop); p.q[1] += -.06 + .02 * k; p.q[26] += .06 * k; p.q[31] += .10 * k; p.q[15] = .5; p.q[20] = .4; p.q[16] = p.q[21] = .55; p.q[18] = p.q[23] = 1.0; }
  else idle(p.q, p.still ? p.kind : 'stand', clock + p.seed * 60, p.style);
  if (near < 12 && !p.umb && p.kind !== 'phone') { const a = wrap(Math.atan2(car.x - p.x, p.z - car.z) - p.h), k = Math.abs(a) < 1.9 && (p.seed > .35 || p.alarm > 0) && Math.abs(car.speed) > .5 ? clamp(a, -1, 1) : 0; p.gaze += (k - p.gaze) * (1 - Math.exp(-4 * dt)); } else p.gaze *= Math.exp(-4 * dt); p.q[13] = p.q[13] * (1 - Math.abs(p.gaze)) - p.gaze * .85; p.q[10] -= p.gaze * .15;
  if (p.fade > 0) { const k = smooth(p.fade); for (let i = 0; i < POSE; i++) p.q[i] += (p.from[i] - p.q[i]) * k; }
  bend(p.w, p.look, p.q, p.x - people.group.position.x, p.y + (p.air || 0) - people.group.position.y, p.z - people.group.position.z, p.h, size, p.girth, p.tilt * size, p.stool ? [p.stool[0] - people.group.position.x, p.stool[1] - people.group.position.y, p.stool[2] - people.group.position.z, p.stool[3]] : null, p.show, p.y - people.group.position.y);
}

// somebody within reach to talk to, and what they do then: they stop and turn to the player for so many seconds
export const beside = (x, z, reach) => { let best = null; for (const p of people.list) { const d = Math.hypot(p.x - x, p.z - z); if (d < reach && p.show > .5 && !p.gone && !(p.alarm > 0) && !p.post?.seller) { reach = d; best = p; } } return best; };
export function greet(p, s) { if (!p.still) rest(p, 'talk', s); else { if (!p.post) p.wait = Math.max(p.wait, s); if (!p.stool && !(p.told > 0)) { if (!p.post) p.was = [p.kind, p.h]; turn(p); p.kind = 'talk'; kit(p); } } p.told = s; }
// people who belong to a spot, for vendors and waiting passengers: [{x, z, h, pose, look, stool, y}]; look is an index or id in LOOKS. Returns a function that takes them away again
export function placePeople(list) {
  const all = list.map(q => ({ pose: 'stand', ...q, look: typeof q.look === 'string' ? LOOKS.findIndex(l => l.id === q.look) : q.look ?? Math.floor(hash(q.x * 10, q.z * 10) * LOOKS.length), p: null })); posts.push(...all); return soft => { for (const q of all) if (q.p) { if (soft) q.p.gone = true; else leave(q.p); } posts = posts.filter(q => !all.includes(q)); };
}
function guard(car, count) {                                 // only the closest of them are on stage
  const near = posts.map(q => [Math.hypot(q.x - car.x, q.z - car.z), q]).filter(q => q[0] < REACH).sort((a, b) => a[0] - b[0]).slice(0, Math.ceil(count * .6)).map(q => q[1]); for (const q of posts) if (q.p && !near.includes(q)) leave(q.p);
  for (const q of near) if (!q.p) { if (!free.length) { const far = people.list.filter(p => !p.post).sort((a, b) => Math.hypot(b.x - car.x, b.z - car.z) - Math.hypot(a.x - car.x, a.z - car.z))[0]; if (!far) return; leave(far); } const s0 = seed; seed = Math.floor(hash(q.x * 10, q.z * 10) * 1e6); const p = q.p = person(q.x, q.z, q.h || 0, q.look); seed = s0; p.post = q; p.home = [q.x, q.z, q.h || 0]; if (q.y !== undefined) p.gy = p.y = q.y; if (q.stool) p.stool = [q.x, p.y, q.z, q.h || 0]; p.umb = false; rest(p, q.pose, 1e9); p.fade = 0; }
}

// ---------- once per frame while driving. count: how many at most; fewer where fewer people live, at night and in the rain
let sortAt = 0, n = 0, order = [[], [], []];
export function updatePeople(dt, car, night, count) {
  outline((car.left || car).size); if (!car.foot !== !self || self && self.shirt !== car.shirt) walker(car);
  clock += dt; const g = people.group; if (Math.hypot(car.x - g.position.x, car.z - g.position.z) > 400) { g.position.set(Math.round(car.x), Math.round(car.y), Math.round(car.z)); g.updateMatrixWorld(); for (const p of people.list) p.poseFrame = -1; }   // positions are drawn relative to a nearby point, so they do not shake far from the plaza
  if (clock >= sortAt || first) {
    sortAt = clock + .12; n = Math.round(count * clamp((crowd(car.x, car.z, 2) / 130) ** .9, .05, 1) * (1 - .86 * night) * (1 - .4 * AIR.uWet.value)); if (posts.length) guard(car, count);
    for (const p of people.list.slice()) { const d = Math.hypot(p.x - car.x, p.z - car.z), back = (p.x - car.x) * Math.sin(car.h) - (p.z - car.z) * Math.cos(car.h) < 0; if (!p.post && (d > REACH + 12 || d > SAFE + 4 && (people.list.length > n || back && Math.abs(car.speed) > 3 && R() < .1) || d > 35 && R() < .03 && !seen(car, p.x, p.z))) p.gone = true; if (p.gone && p.show <= 0 || d > REACH + 40) leave(p); }
    if (people.list.length < n) { if (first || Math.abs(car.x - (arrive.x ?? 1e9)) + Math.abs(car.z - (arrive.z ?? 1e9)) > 260) { for (let i = 0; i < 170 && people.list.length < n; i++) arrive(car, true); for (const p of people.list) p.show = 1; } } first = false; arrive.x = car.x; arrive.z = car.z;
    const near = Q.low ? 14 : 40, mid = Q.low ? 60 : 90, by = people.list.map(p => (p.far = Math.hypot(p.x - car.x, p.z - car.z), p)).sort((a, b) => a.far - b.far), most = Q.low ? 6 : 24; order = [[], [], []]; by.forEach((p, i) => order[p.far < near && i < most ? 0 : p.far < mid ? 1 : 2].push(p.w));
  }
  if (people.list.length < n) arrive(car, false);                          // one try per frame, so no frame waits for it
  for (const p of people.list) {
    p.show = clamp(p.show + (p.gone ? -1.4 : 1.4) * dt, 0, 1); if (dodge(p, dt, car)) { if (p.hop > 0) hop(p, dt, car); else p.went = 0, p.gy = surface(p.x, p.z, p.y + 1); } else { p.think -= dt; if (p.think <= 0) { p.think += .2; if (p.think < 0) p.think = .2; plan(p, car); } if (p.alarm > 0) calm(p, dt, car); else step(p, dt, car); }
    if (!car.foot) { if (p.far < 12) apart(p, car); } else if (Math.hypot(p.x - car.left.x, p.z - car.left.z) < 5) apart(p, car.left); pose(p, dt, car, p.far ?? 50);
  }
  if (aboard) sidecar(car); if (self) onFoot(dt, car); show(...order);
}
// somebody in the sidecar of the player: rider(look), or rider(null) to let them out
let aboard = null; export function rider(look) { if (aboard) { free.push(aboard.w); aboard = null; } if (!look) return; if (!free.length && people.list.length) leave(people.list.find(p => !p.post) || people.list[0]); const p = person(car0.x, car0.z, 0, LOOKS.findIndex(l => l.id === look)); if (!p) return; people.list.splice(people.list.indexOf(p), 1); p.umb = p.bag = false; p.style.carry = 0; dress(p.w, { ...p.d, has: 0 }); aboard = p; }      // no open umbrella under the roof
// the player on foot: in the shirt that was bought, always the same person
let self = null; function walker(car) {
  if (self) { free.push(self.w); self = null; } if (!car.foot) return; if (!free.length && people.list.length) leave(people.list.find(p => !p.post) || people.list[0]); const s0 = seed; seed = 7; const p = person(car.x, car.z, car.h, LOOKS.findIndex(l => l.id === 'cap')); seed = s0; if (!p) return; people.list.splice(people.list.indexOf(p), 1);
  p.d.top = lin(car.shirt || '#d8601a'); p.d.pattern = 0; p.umb = p.bag = false; p.has = -1; p.shirt = car.shirt; p.shade = 1; p.style.stoop = 0; p.style.carry = 0; p.size = 1; p.girth = 1; dress(p.w, { ...p.d, has: 0 }); p.show = 1; self = p;
}
function onFoot(dt, car) {
  const p = self; p.x = car.x; p.z = car.z; p.h = car.h; p.gy = car.y; p.went = 0; p.v = p.pacing = car.speed; p.run = car.speed > 2.6; p.still = car.eating > 0; const leaf = p.still && car.eats === 'Pansit habhab'; p.bag = !!car.bag && !leaf; p.kind = leaf ? 'habhab' : 'eat'; kit(p, leaf ? HAS.leaf : 0); if (car.eating > 0) car.eating -= dt; p.show = clamp(p.show + (car.ghost ? -6 : 6) * dt, 0, 1); pose(p, dt, car, 50); order[0].includes(p.w) || order[0].push(p.w);
}
const car0 = { x: 0, z: 0 }; function sidecar(car) {
  if (car.ride !== 'tricycle') return; const p = aboard, s = Math.sin(car.h), c = Math.cos(car.h), g = people.group.position; idle(p.q, 'sit', clock, p.style, (FLOOR - SEAT[2]) / p.size);
  bend(p.w, p.look, p.q, car.x + c * SEAT[0] - s * SEAT[1] - g.x, car.y + SEAT[2] - g.y, car.z + s * SEAT[0] + c * SEAT[1] - g.z, car.h, p.size, p.girth); order[0].includes(p.w) || order[0].push(p.w);
}
const SEAT = [.275, .3, .1], FLOOR = .312;                     // right, back, up, from the middle of the vehicle; the floor of the sidecar
export function redrawPeople() { show(...order); }           // every picture here also lives in memory, so three.js sends it again by itself
