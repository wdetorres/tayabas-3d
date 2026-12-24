// Traffic on the real street network, right-hand side: vehicles follow lanes, keep their distance, take turns at junctions and stop for the player.
import { W, hash, clamp, nearestRoad, surface } from './world.js';

// name, share of traffic, length, width, acceleration, how fast compared with the street's usual speed, mass
export const KINDS = [['tricycle', .42, 2.6, 1.45, 1.2, .75, 350], ['motorbike', .24, 2, .7, 2, 1.1, 250], ['car', .16, 4.4, 1.75, 1.5, 1, 1100], ['jeepney', .11, 6.4, 1.9, .9, .85, 3400], ['truck', .07, 7.2, 2.2, .7, .8, 7000]]
  .map(([name, share, len, wide, acc, pace, mass], id) => ({ id, name, share, len, wide, acc, pace, mass }));
const SPEED = [60, 45, 42, 36, 30, 22, 15].map(v => v / 3.6), WANT = [1, 1, .9, .75, .55, .35, .08];   // per road class: usual speed, and how likely a vehicle is there
export const agents = [];
let lanes = [], nodes, byWay, into, seed = 1, clock = 0, late = 0; const REACH = 380, STEP = 1 / 20, R = () => hash(seed++, 9), use = o => o.c < 7 && !(o.c === 6 && o.len < 60);

export function initTraffic() {                              // each street is cut at its junctions into one lane per direction
  const deg = new Map(), key = W.key; lanes = []; nodes = new Map(); byWay = new Map(); into = new Map();
  for (const o of W.ways) if (use(o)) for (let i = 0; i < o.p.length; i += 3) { const k = key(o.p[i], o.p[i + 1]); deg.set(k, (deg.get(k) || 0) + (i && i + 3 < o.p.length ? 2 : 1)); }
  const node = (x, z) => { const k = key(x, z); let n = nodes.get(k); if (!n) nodes.set(k, n = { x, z, out: [], deg: deg.get(k), hold: null }); return n; }, push = (m, k, v) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); };
  const lane = (o, p, a, b) => {
    const n = p.length / 3, s = new Float32Array(n); for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.hypot(p[i * 3] - p[i * 3 - 3], p[i * 3 + 1] - p[i * 3 - 2]); if (s[n - 1] < .5) return;
    const l = { o, p, s, L: s[n - 1], a, b, off: o.one ? Math.min(o.hw * .3, 1.2) : Math.min(o.hw * .5, 1.9), v0: SPEED[o.c], cars: [], nx: null }; lanes.push(l); a.out.push(l); push(byWay, o.id, l); push(into, b, l);
  };
  for (const o of W.ways) if (use(o)) for (let i = 3, from = 0; i < o.p.length; i += 3) {
    if (deg.get(key(o.p[i], o.p[i + 1])) === 2 && i + 3 < o.p.length) continue;
    const f = Array.from(o.p.slice(from, i + 3)), back = []; for (let q = f.length - 3; q >= 0; q -= 3) back.push(f[q], f[q + 1], f[q + 2]); const A = node(f[0], f[1]), B = node(o.p[i], o.p[i + 1]); if (o.one !== -1) lane(o, f, A, B); if (o.one !== 1) lane(o, back, B, A); from = i;
  }
  for (const l of lanes) l.next = l.b.out.filter(m => !(m.b === l.a && m.o === l.o)).map(m => { const [a, b] = dir(l, true), [c, d] = dir(m), t = a * c + b * d; return [m, (t < -.7 ? .02 : 1 + t) * [3, 3, 2.5, 2, 1.4, .8, .3][m.o.c]]; });
}
const dir = (l, end) => { const p = l.p, i = end ? p.length - 6 : 0, x = p[i + 3] - p[i], z = p[i + 4] - p[i + 1], q = Math.hypot(x, z) || 1; return [x / q, z / q]; };
function pt(l, s, out, left = 0) {                           // the point s metres along the lane, running on into the next one; left moves it toward the other side
  while (s > l.L && l.nx) { s -= l.L; l = l.nx; } s = clamp(s, 0, l.L); let i = 1; while (i < l.s.length - 1 && l.s[i] < s) i++;
  const p = l.p, j = i * 3, t = (s - l.s[i - 1]) / ((l.s[i] - l.s[i - 1]) || 1), x = p[j] - p[j - 3], z = p[j + 1] - p[j - 2], q = Math.hypot(x, z) || 1; const off = l.off - left; out[0] = p[j - 3] + x * t - z / q * off; out[1] = p[j - 2] + z * t + x / q * off; return out;
}
function choose(l) { let t = 0; for (const n of l.next) t += n[1]; t *= R(); for (const n of l.next) if ((t -= n[1]) <= 0) return n[0]; return l.next[0]?.[0] || null; }
const kind = () => { let k = R(); for (const q of KINDS) if ((k -= q.share) <= 0) return q; return KINDS[0]; };
function spawn(car, first) {
  for (let tries = 0; tries < 8; tries++) {
    const a = R() * 6.283, r = first ? Math.sqrt(R()) * REACH : REACH * (.8 + .18 * R()), x = car.x + Math.cos(a) * r, z = car.z + Math.sin(a) * r, h = nearestRoad(x, z, 60, 6, use); if (!h || R() > WANT[h.way.c]) continue;
    let l = null, s = 0, best = 1e9; for (const m of byWay.get(h.way.id) || []) for (let i = 1; i < m.s.length; i++) { const d = Math.hypot(m.p[i * 3] - h.x, m.p[i * 3 + 1] - h.z) + R() * 3; if (d < best) { best = d; l = m; s = m.s[i]; } }
    if (!l || l.cars.some(q => Math.abs(q.s - s) < 14) || Math.hypot(h.x - car.x, h.z - car.z) < 40) continue;
    let k = kind(); if (l.o.hw < 2 && k.len > 5) k = KINDS[0]; const [X, Z] = dir(l), g = { l, s, v: l.v0 * .6, nx: choose(l), kind: k, len: k.len, pace: k.pace * (.85 + .3 * R()), wait: 0, honk: 0, hold: null, t: 0, look: R(), x: h.x, z: h.z, h: Math.atan2(X, -Z), y: surface(h.x, h.z), pitch: 0, px: 0, pz: 0, stun: 0, pass: 0, out: 0 };
    l.cars.push(g); agents.push(g); return true;
  }
  return false;
}
function drop(g) { g.l.cars.splice(g.l.cars.indexOf(g), 1); if (g.hold) g.hold.hold = null; agents.splice(agents.indexOf(g), 1); }
export function clearTraffic() { while (agents.length) drop(agents[0]); }
// Intelligent Driver Model: how hard to speed up or brake for a gap ahead that closes at dv
const idm = (v, v0, a, gap, dv) => { const s = 2 + Math.max(0, v * 1.1 + v * dv / (2 * Math.sqrt(a * 2))); return a * (1 - (v / v0) ** 4 - (s / Math.max(gap, .5)) ** 2); };
const P = [0, 0], F = [0, 0];
function step(dt, car) {
  clock += dt; for (const l of new Set(agents.map(g => g.l))) l.cars.sort((a, b) => a.s - b.s); const S0 = Math.sin(car.h), C0 = Math.cos(car.h);
  for (const g of agents.slice()) {
    const l = g.l, left = l.L - g.s; l.nx = g.nx; let gap = 1e3, dv = 0; const f = l.cars[l.cars.indexOf(g) + 1], v0 = l.v0 * g.pace;
    if (f) { gap = f.s - g.s - (f.len + g.len) / 2; dv = g.v - f.v; } else if (g.nx?.cars[0]) { const q = g.nx.cars[0]; gap = left + q.s - (q.len + g.len) / 2; dv = g.v - q.v; }
    let ac = idm(g.v, v0, g.kind.acc, gap, dv);
    if (g.nx && left < 30 && l.b.deg > 2) { const [a, b] = dir(l, true), [c, e] = dir(g.nx), t = a * c + b * e, vt = t > .9 ? v0 : t > .3 ? 5.5 : 3.4; if (g.v > vt) ac = Math.min(ac, -(g.v * g.v - vt * vt) / (2 * Math.max(left, 2))); }
    if (l.b.deg > 2 && left < Math.max(8, g.v * g.v / 3 + 5) && g.hold !== l.b) {                                  // one vehicle at a time holds a junction, and small roads wait for big ones
      const n = l.b; let ok = !n.hold; if (ok && g.wait < 6) for (const m of into.get(n)) if (m !== l && m.o.c < l.o.c) for (const q of m.cars) if ((m.L - q.s) / Math.max(q.v, 2) < 3.2) ok = false; if (Math.hypot(car.x - n.x, car.z - n.z) < 10 && Math.abs(car.speed) > .5) ok = false;
      if (ok && left < Math.max(6, g.v * 1.2 + 4)) { if (g.hold) g.hold.hold = null; n.hold = g; g.hold = n; g.t = clock; } else if (!ok) ac = Math.min(ac, idm(g.v, v0, g.kind.acc, Math.max(left - g.len / 2 - 3, .3), g.v));
    }
    if (Math.hypot(car.x - g.x, car.z - g.z) < 45) {                                                                // the player counts as the vehicle in front when standing in the path
      let hit = 0; for (let q = g.len / 2; q < g.len / 2 + 7 + g.v * 2.6; q += 1.5) { pt(l, g.s + q, P, g.pass); const X = P[0] - car.x, Z = P[1] - car.z; if (Math.abs(X * S0 - Z * C0) < 3.6 + g.kind.wide * .5 && Math.abs(X * C0 + Z * S0) < 1.15 + g.kind.wide * .5) { hit = q; break; } }
      if (hit) { ac = Math.min(ac, idm(g.v, v0, g.kind.acc, hit - g.len / 2 + .6, g.v - Math.max(0, car.speed * Math.cos(car.h - g.h)))); g.honk = g.v < .3 ? g.honk + dt : 0; } else g.honk = 0;
      const room = l.o.one ? 0 : l.o.hw + l.off - g.kind.wide / 2 - .15;                                              // a parked player is passed on the left when the other lane is clear
      if (g.honk > 3 && Math.abs(car.speed) < 1 && room > 1.6 + g.kind.wide / 2 && !agents.some(q => q !== g && (q.pass > 0 || Math.cos(q.h - g.h) < 0) && Math.hypot(q.x - g.x, q.z - g.z) < 45)) { g.pass = Math.min(room, 1.6 + g.kind.wide / 2 + .5); g.passed = 0; }
      if (g.pass) { g.v = Math.min(g.v, 4); if ((g.passed += g.v * dt) > g.len + 17) g.pass = 0; }
    }
    else g.pass = 0;
    g.out += (g.pass - g.out) * (1 - Math.exp(-1.6 * dt)); if (g.stun > 0) { g.stun -= dt; ac = -6; } const v1 = Math.max(0, g.v + Math.max(ac, -8.5) * dt); g.s += (g.v + v1) / 2 * dt; g.brake = ac < -.8; g.v = v1; g.wait = g.v < .3 ? g.wait + dt : 0;
    if (g.s >= l.L) { const to = g.nx || l.b.out[0]; if (!to) { drop(g); continue; } l.cars.splice(l.cars.indexOf(g), 1); g.s -= l.L; g.l = to; to.cars.push(g); g.nx = choose(to); }
    if (g.hold && g.hold !== g.l.b && (g.s > g.len / 2 + 2.5 || clock - g.t > 9)) { g.hold.hold = null; g.hold = null; }
    g.l.nx = g.nx; pt(g.l, Math.max(g.s - g.len * .3, 0), P, g.out); pt(g.l, g.s + g.len * .3, F, g.out); const e = Math.exp(-9 * dt), k = Math.exp(-.8 * dt); g.px *= k; g.pz *= k; g.x0 = g.x; g.z0 = g.z; g.h0 = g.h; g.x += ((P[0] + F[0]) / 2 + g.px - g.x) * (1 - e); g.z += ((P[1] + F[1]) / 2 + g.pz - g.z) * (1 - e);
    if (Math.hypot(F[0] - P[0], F[1] - P[1]) > .3) { const to = Math.atan2(F[0] - P[0], P[1] - F[1]), d = Math.atan2(Math.sin(to - g.h), Math.cos(to - g.h)); g.h += d * (1 - Math.exp(-7 * dt)); }
    if (Math.hypot(g.x - car.x, g.z - car.z) > REACH * 1.05 || g.wait > 45) drop(g);
  }
}
// bumping into the player: both are pushed apart by weight, the other one stops for a moment; nobody tips over or breaks
function touch(car) {
  const s = Math.sin(car.h), c = Math.cos(car.h); let hard = 0;
  for (const g of agents) {
    const X = g.x - car.x, Z = g.z - car.z; if (X * X + Z * Z > 64) continue; const sg = Math.sin(g.h), cg = Math.cos(g.h), f = clamp(X * s - Z * c, -2.5, 2.5), nx = car.x + s * f, nz = car.z - c * f, q = clamp((nx - g.x) * sg - (nz - g.z) * cg, -Math.max(0, g.len / 2 - g.kind.wide / 2), Math.max(0, g.len / 2 - g.kind.wide / 2)), dx = g.x + sg * q - nx, dz = g.z - cg * q - nz, d = Math.hypot(dx, dz) || 1, over = .9 + g.kind.wide / 2 - d; if (over <= 0) continue;
    const ux = dx / d, uz = dz / d, w = g.kind.mass / (g.kind.mass + 3400), rel = car.vx * ux + car.vz * uz - g.v * (sg * ux - cg * uz); g.px += ux * over * (1 - w) * 1.02; g.pz += uz * over * (1 - w) * 1.02; g.x += ux * over * (1 - w); g.z += uz * over * (1 - w); car.x -= ux * over * w; car.z -= uz * over * w;
    if (rel > 0) { car.vx -= ux * rel * w * 1.1; car.vz -= uz * rel * w * 1.1; g.px += ux * rel * (1 - w) * .12; g.pz += uz * rel * (1 - w) * .12; if (rel > 1) { g.stun = 3; g.v = 0; hard = Math.max(hard, Math.min(1, rel / 9)); } }
  }
  return hard;
}
// how many are out depends on how built-up the place is and on the hour
export function wanted(car, low, busy) { let n = 0; const B = W.bldB; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const c = B.cell(car.x + i * 64, car.z + j * 64); if (c >= 0) n += B.start[c + 1] - B.start[c]; } return Math.round((n >= 125 ? (low ? 18 : 60) : n >= 35 ? (low ? 8 : 24) : low ? 3 : 8) * busy); }
// returns how hard the player was hit, 0 to 1; g.sx, sz, sh are the smoothed positions to draw
export function updateTraffic(dt, car, count) {
  while (agents.length > count + 6) drop(agents.reduce((a, b) => Math.hypot(a.x - car.x, a.z - car.z) > Math.hypot(b.x - car.x, b.z - car.z) ? a : b));
  if (agents.length < count) spawn(car, !clock); late = Math.min(late + dt, STEP * 3); while (late >= STEP) { late -= STEP; step(STEP, car); } const hard = touch(car), t = late / STEP;
  for (const g of agents) { const a = g.x0 === undefined ? 1 : t; g.sx = g.x0 === undefined ? g.x : g.x0 + (g.x - g.x0) * a; g.sz = g.x0 === undefined ? g.z : g.z0 + (g.z - g.z0) * a; g.sh = g.h0 === undefined ? g.h : g.h0 + Math.atan2(Math.sin(g.h - g.h0), Math.cos(g.h - g.h0)) * a; const s = Math.sin(g.sh) * g.len * .35, c = Math.cos(g.sh) * g.len * .35, f = surface(g.sx + s, g.sz - c, g.y + 1.5), b = surface(g.sx - s, g.sz + c, g.y + 1.5); g.y = (f + b) / 2; g.pitch = Math.atan2(f - b, g.len * .7); }
  return hard;
}
export const fillTraffic = (car, count) => { clearTraffic(); for (let i = 0; i < count * 3 && agents.length < count; i++) spawn(car, true); };
export const nearest = (car, n) => agents.map(g => ({ g, d: Math.hypot(g.x - car.x, g.z - car.z) })).sort((a, b) => a.d - b.d).slice(0, n).map(({ g, d }) => ({ d, side: ((g.x - car.x) * Math.cos(car.h) + (g.z - car.z) * Math.sin(car.h)) / Math.max(d, 1), v: g.v, small: g.kind.id < 2 }));
