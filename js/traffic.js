// Traffic on the real street network, right-hand side: vehicles follow lanes, keep their distance, take turns at junctions and stop for the player.
import { W, hash, clamp, nearestRoad, street, surface, wall } from './world.js';

// no jeepneys: no jeepney route runs in Tayabas. Name, share of traffic, length, width, acceleration, how fast compared with the street's usual speed, mass
export const KINDS = [['tricycle', .46, 2.1, 1.5, 1.2, .75, 350], ['motorbike', .29, 2, .7, 2, 1.1, 250], ['car', .12, 4.3, 1.75, 1.5, 1, 1100], ['truck', .06, 6.1, 2, .7, .8, 6000], ['auv', .07, 4.45, 1.78, 1.4, .95, 1700]]
  .map(([name, share, len, wide, acc, pace, mass], id) => ({ id, name, share, len, wide, acc, pace, mass }));
const SPEED = [60, 45, 42, 36, 30, 22, 15].map(v => v / 3.6), WANT = [1, 1, .9, .75, .55, .35, .08];   // per road class: usual speed, and how likely a vehicle is there
const PINCH = { 53: -1.55 }, SHIFT = 16;                      // Puente de Isabel II: half of the deck is closed, both directions take turns on the other half. Metres from the middle of the street to its right; metres on which they change over to it
export const agents = [], parked = new Map();                // parked: group name -> vehicles that stand still (filled by vehicles.js)
let lanes = [], nodes, byWay, into, seed = 1, clock = 0, late = 0, at = [0, 0], reach = 380; const STEP = 1 / 20, R = () => hash(seed++, 9), use = o => o.c < 7 && !(o.c === 6 && o.len < 60) && street(o);

export async function initTraffic(rest) {                              // each street is cut at its junctions into one lane per direction
  const deg = new Map(), key = W.key; lanes = []; nodes = new Map(); byWay = new Map(); into = new Map();
  for (const o of W.ways) if (use(o)) for (let i = 0; i < o.p.length; i += 3) { const k = key(o.p[i], o.p[i + 1]); deg.set(k, (deg.get(k) || 0) + (i && i + 3 < o.p.length ? 2 : 1)); }
  const node = (x, z) => { const k = key(x, z); let n = nodes.get(k); if (!n) nodes.set(k, n = { x, z, out: [], deg: deg.get(k), hold: null }); return n; }, push = (m, k, v) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); };
  const lane = (o, p, a, b) => {
    const n = p.length / 3, s = new Float32Array(n); for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.hypot(p[i * 3] - p[i * 3 - 3], p[i * 3 + 1] - p[i * 3 - 2]); if (s[n - 1] < .5) return;
    const d = i => { const x = p[i * 3] - p[i * 3 - 3], z = p[i * 3 + 1] - p[i * 3 - 2], q = Math.hypot(x, z) || 1; return [x / q, z / q]; }, N = new Float32Array(n * 2), turn = new Float32Array(n), slow = [];   // N: which way is right at every point, mitred so that the lane has no gaps at its corners
    for (let i = 0; i < n; i++) { const [x, z] = d(Math.max(i, 1)), [u, w] = d(Math.min(i + 1, n - 1)), t = x * u + z * w, m = 1 / Math.max(1 + t, .6); N[i * 2] = -(z + w) * m; N[i * 2 + 1] = (x + u) * m; turn[i] = Math.acos(clamp(t, -1, 1)); }
    for (let i = 1; i < n - 1; i++) { let t = 0; for (let j = i; j < n - 1 && s[j] < s[i] + 8; j++) t += turn[j]; if (t > .15) slow.push([s[i], Math.sqrt(24 / t)]); }   // how fast a corner can be taken
    const l = { o, p, s, N, slow, bends: [new Map(), new Map()], L: s[n - 1], a, b, off: o.one ? Math.min(o.hw * .3, 1.2) : Math.min(o.hw * .5, 1.9), v0: SPEED[o.c], cars: [] }; lanes.push(l); a.out.push(l); push(byWay, o.id, l); push(into, b, l);
  };
  for (const o of W.ways) if (use(o)) for (let i = 3, from = 0; i < o.p.length; i += 3) {
    if (deg.get(key(o.p[i], o.p[i + 1])) === 2 && i + 3 < o.p.length) continue;
    const f = Array.from(o.p.slice(from, i + 3)), back = []; for (let q = f.length - 3; q >= 0; q -= 3) back.push(f[q], f[q + 1], f[q + 2]); const A = node(f[0], f[1]), B = node(o.p[i], o.p[i + 1]); if (o.one !== -1) lane(o, f, A, B); if (o.one !== 1) lane(o, back, B, A); from = i;
  }
  if (rest) await rest();
  for (const l of lanes) l.back = l.b.out.find(m => m.b === l.a && m.o === l.o);
  for (const l of lanes) if (PINCH[l.o.id]) { l.off = PINCH[l.o.id] * (l.a.x === l.o.p[0] && l.a.z === l.o.p[1] ? 1 : -1); for (const m of into.get(l.a)) if (m.o !== l.o) m.end = l.off; for (const m of l.b.out) if (m.o !== l.o) m.start = l.off; }
  for (const l of lanes) l.next = l.b.out.filter(m => !(m.b === l.a && m.o === l.o)).map(m => { const [a, b] = dir(l, true), [c, d] = dir(m), t = a * c + b * d; return [m, (t < -.7 ? .02 : 1 + t) * (t < .4 && wall(l.b.x, l.b.z).d < 2.6 ? .02 : 1) * [3, 3, 2.5, 2, 1.4, .8, .3][m.o.c]]; });
  if (rest) await rest();
  for (const l of lanes) { l.room = l.next.length ? 1e9 : wall(l.b.x, l.b.z).d; for (const [s, v] of l.slow) if (v < 6) { const [x, z] = on(l, s, 0, []); l.room = Math.min(l.room, wall(x, z).d); } }   // free space where it has to turn: too little for a long vehicle, and it keeps out
}
const dir = (l, end) => { const p = l.p, i = end ? p.length - 6 : 0, x = p[i + 3] - p[i], z = p[i + 4] - p[i + 1], q = Math.hypot(x, z) || 1; return [x / q, z / q]; };
const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, offAt = (l, s) => l.off + (l.end === undefined ? 0 : (l.end - l.off) * ease((s - l.L + SHIFT) / SHIFT)) + (l.start === undefined ? 0 : (l.start - l.off) * ease(1 - s / SHIFT));
// before the narrow place m: free when nobody comes the other way, and after a while those who wait there go first
function mayEnter(g, m, car) {
  if (g.deck === m) return true; const [x, z] = dir(m), X = car.x - (m.a.x + m.b.x) / 2, Z = car.z - (m.a.z + m.b.z) / 2; if (Math.hypot(X, Z) < m.L / 2 + SHIFT && x * Math.sin(car.h) - z * Math.cos(car.h) < 0) return false;
  let same = false, wait = 0; for (const q of agents) { if (q.deck === m.back) return false; if (q.deck === m) same = true; else if (q.nx === m.back && q.l !== m) wait = Math.max(wait, q.wait); } return !(same && wait > 8);
}
// the point s metres along a lane, off metres to the right of the middle of the street, and which way the lane runs there
function on(l, s, off, out) {
  let i = 1; while (i < l.s.length - 1 && l.s[i] < s) i++;
  const p = l.p, N = l.N, j = i * 3, k = i * 2, t = (s - l.s[i - 1]) / ((l.s[i] - l.s[i - 1]) || 1), x = p[j] - p[j - 3], z = p[j + 1] - p[j - 2], q = Math.hypot(x, z) || 1, u = clamp(t, 0, 1);
  out[0] = p[j - 3] + x * t + (N[k - 2] + (N[k] - N[k - 2]) * u) * off; out[1] = p[j - 2] + z * t + (N[k - 1] + (N[k + 1] - N[k - 1]) * u) * off; out[2] = x / q; out[3] = z / q; return out;
}
function bend(l, m, len) {                                   // the curve from r metres before a junction to r metres behind it, wider for long vehicles
  const big = len > 5 ? 1 : 0; let c = l.bends[big].get(m); if (c) return c; const [x, z] = dir(l, true), [u, w] = dir(m), t = clamp(x * u + z * w, -1, 1), r = Math.min(t < -.9 ? 2.5 : .5 + (4 + big + l.off) * Math.tan(Math.acos(t) / 2), 10, l.L * .48, m.L * .48);
  const A = on(l, l.L - r, offAt(l, l.L - r), []), B = on(m, r, offAt(m, r), []), a = Math.acos(clamp(A[2] * B[2] + A[3] * B[3], -1, 1)), k = Math.hypot(B[0] - A[0], B[1] - A[1]) / (3 * Math.cos(a / 4) ** 2);
  l.bends[big].set(m, c = { r, t, p: [A[0], A[1], A[0] + A[2] * k, A[1] + A[3] * k, B[0] - B[2] * k, B[1] - B[3] * k, B[0], B[1]] }); return c;
}
function pt(g, s, out, left = 0) {                           // the point of its way s metres along the lane of g, running on into the next lane and back into the last one; left moves it toward the other side
  let a = g.l, b = g.nx, c = null; if (s > a.L && b) { s -= a.L; c = a; a = b; b = null; } else if (s < a.L * .5 && g.was) c = g.was;
  const e = b && bend(a, b, g.len), f = c && bend(c, a, g.len), h = e && s > a.L - e.r ? e : f && s < f.r ? f : null; if (!h) return on(a, s, offAt(a, s) - left, out);
  const u = clamp(h === e ? (s - a.L + e.r) / (2 * e.r) : .5 + s / (2 * f.r), 0, 1), v = 1 - u, p = h.p, x = v * v * (p[2] - p[0]) + 2 * u * v * (p[4] - p[2]) + u * u * (p[6] - p[4]), z = v * v * (p[3] - p[1]) + 2 * u * v * (p[5] - p[3]) + u * u * (p[7] - p[5]), q = Math.hypot(x, z) || 1;
  out[2] = x / q; out[3] = z / q; for (const i of [0, 1]) out[i] = v * v * v * p[i] + 3 * v * v * u * p[i + 2] + 3 * v * u * u * p[i + 4] + u * u * u * p[i + 6]; out[0] += out[3] * left; out[1] -= out[2] * left; return out;
}
function choose(l, len) {                                   // long ones stay out of streets that end, all of them out of turns that are too tight; nobody joins a standing queue if there is another way; at a dead end everybody turns round
  const w = n => n[0].room < len * .8 || !n[0].next.length && len > 5 || n[0].cars[0]?.wait > 5 ? n[1] * .01 : n[1]; let t = 0; for (const n of l.next) t += w(n); t *= R(); for (const n of l.next) if ((t -= w(n)) <= 0) return n[0]; return l.next[0]?.[0] || l.b.out[0] || null;
}
const limit = (car, x, z) => reach + Math.max(0, (x * Math.sin(car.h) - z * Math.cos(car.h)) / (Math.hypot(x, z) || 1)) * 120;   // they come and go farther away in front of the player than behind
const kind = () => { let k = R(); for (const q of KINDS) if ((k -= q.share) <= 0) return q; return KINDS[0]; };
function spawn(car, first) {                                // more of them in the street the player looks along
  for (let tries = 0; tries < 8; tries++) {
    const ahead = R() < .4, a = ahead ? car.h - Math.PI / 2 + (R() - .5) * .5 : R() * 6.283, far = limit(car, Math.cos(a), Math.sin(a)), r = first ? (ahead ? R() : Math.sqrt(R())) * far : far * (.86 + .13 * R()), x = car.x + Math.cos(a) * r, z = car.z + Math.sin(a) * r, h = nearestRoad(x, z, 60, 6, use); if (!h || R() > WANT[h.way.c] + (ahead ? .4 : 0)) continue;
    let l = null, s = 0, best = 1e9; for (const m of byWay.get(h.way.id) || []) for (let i = 1; i < m.s.length; i++) { const x = m.p[i * 3 - 3], z = m.p[i * 3 - 2], u = m.p[i * 3] - x, w = m.p[i * 3 + 1] - z, t = clamp(((h.x - x) * u + (h.z - z) * w) / (u * u + w * w || 1), 0, 1), d = Math.hypot(h.x - x - u * t, h.z - z - w * t) + R() * .5; if (d < best) { best = d; l = m; s = m.s[i - 1] + (m.s[i] - m.s[i - 1]) * t; } }
    if (!l || s < 7 || l.L - s < (l.end === undefined ? 12 : 30) || PINCH[l.o.id] || agents.some(q => Math.hypot(q.x - h.x, q.z - h.z) < (q.l === l ? 14 : 9)) || Math.hypot(h.x - car.x, h.z - car.z) < 40 || car.left && Math.hypot(h.x - car.left.x, h.z - car.left.z) < 14) continue;
    let k = kind(); if (l.room < k.len * .8 || (l.o.hw < 2 || !l.next.length) && k.len > 5) k = KINDS[0]; if (l.room < k.len * .8) continue; const [X, Z, dx, dz] = on(l, s, l.off, []), y = surface(X, Z), g = { l, s, was: null, v: Math.min(l.v0 * .6, 5), nx: choose(l, k.len), kind: k, len: k.len, pace: k.pace * (.85 + .3 * R()), wait: 0, honk: 0, hold: null, t: 0, look: R(), x: X, z: Z, h: Math.atan2(dx, -dz), x0: X, z0: Z, h0: Math.atan2(dx, -dz), y, y0: y, y1: y, pitch: 0, p0: 0, p1: 0, px: 0, pz: 0, spin: 0, stun: 0, pass: 0, out: 0 };
    // A sheet can pause play before the first simulation step.
    g.sx = g.x; g.sz = g.z; g.sh = g.h;
    l.cars.push(g); agents.push(g); return true;
  }
  return false;
}
const free = g => { if (g.hold) g.hold.hold = null; g.hold = null; };
function drop(g) { g.l.cars.splice(g.l.cars.indexOf(g), 1); free(g); agents.splice(agents.indexOf(g), 1); }
export function clearTraffic() { while (agents.length) drop(agents[0]); }
// Intelligent Driver Model: how hard to speed up or brake for a gap ahead that closes at dv
const idm = (v, v0, a, gap, dv) => { const s = 2 + Math.max(0, v * 1.1 + v * dv / (2 * Math.sqrt(a * 2))); return a * (1 - (v / v0) ** 4 - (s / Math.max(gap, .5)) ** 2); };
const P = [0, 0, 0, 0], F = [0, 0, 0, 0];
const distance2 = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
function step(dt, car) {
  clock += dt;
  // Most lanes have at most one vehicle. Sort occupied queues once per simulation step.
  for (const { l } of agents) if (l.cars.length > 1 && l.sorted !== clock) {
    l.cars.sort((a, b) => a.s - b.s);
    l.sorted = clock;
  }
  const S0 = Math.sin(car.h), C0 = Math.cos(car.h), all = car.left ? [car, car.left] : [car];       // on foot there are two to look out for: the walker, and what waits at the roadside
  for (const g of agents.slice()) {
    const l = g.l, left = l.L - g.s; let gap = 1e3, dv = 0; const f = l.cars[l.cars.indexOf(g) + 1], v0 = l.v0 * g.pace;
    if (f) { gap = f.s - g.s - (f.len + g.len) / 2; dv = g.v - f.v; } else if (g.nx?.cars[0]) { const q = g.nx.cars[0]; gap = left + q.s - (q.len + g.len) / 2; dv = g.v - q.v; }
    let ac = idm(g.v, v0, g.kind.acc, gap, dv);
    const calm = (vt, d) => { if (g.v > vt) ac = Math.min(ac, -(g.v * g.v - vt * vt) / (2 * Math.max(d, 1))); }; for (const [at, v] of l.slow) if (at > g.s - 3 && at < g.s + 40) calm(v, at - g.s - 2);
    if (g.nx && left < 40) { const { t, r } = bend(l, g.nx, g.len); if (t < .97) calm(t > .9 ? 9 : t > .3 ? 5.5 : t > -.5 ? 3.4 : 2.2, left - r); }
    if (g.nx && PINCH[g.nx.o.id] && left < 60) { if (mayEnter(g, g.nx, car)) { if (left < SHIFT + 6 + g.v * g.v / 4) g.deck = g.nx; } else ac = Math.min(ac, idm(g.v, v0, g.kind.acc, Math.max(left - SHIFT - g.len / 2, .3), g.v)); }
    else if (g.deck && g.l !== g.deck && g.s > SHIFT) g.deck = null;
    if (l.b.deg > 2 && left < Math.max(8, g.v * g.v / 3 + 5) && g.hold !== l.b) {                                  // one vehicle at a time holds a junction, and small roads wait for big ones
      if (g.wait > 5 && g.nx?.cars[0]?.wait > 5) g.nx = choose(l, g.len); const n = l.b, q = g.nx?.cars[0], h = n.hold, wide = h && h.len > 5 && (h.l.b === n ? h.nx : h.l) === l.back; let ok = !h && !g.shut && !g.honk && !(q && q.v < 1 && q.s - q.len / 2 < g.len + 1);   // nobody drives into a junction whose exit is full
      if (ok && g.len > 5 && g.wait < 6 && g.nx?.back && bend(l, g.nx, g.len).t < .8) for (const q of g.nx.back.cars) if (g.nx.back.L - q.s < 14) ok = false;   // a long one needs the whole width to turn in
      if (ok && g.wait < 6) for (const m of into.get(n)) if (m !== l && m.o.c < l.o.c) for (const q of m.cars) if ((m.L - q.s) / Math.max(q.v, 2) < 3.2) ok = false; if (Math.hypot(car.x - n.x, car.z - n.z) < 10 && Math.abs(car.speed) > .5) ok = false;
      if (ok && left < Math.max(6, g.v * 1.2 + 4)) { free(g); n.hold = g; g.hold = n; g.t = clock; } else if (!ok) ac = Math.min(ac, idm(g.v, v0, g.kind.acc, Math.max(left - g.len / 2 - (wide ? 10 : 4), .3), g.v));
    }
    const sg = Math.sin(g.h), cg = Math.cos(g.h); if (distance2(g, car) < 45 * 45 || car.left && distance2(g, car.left) < 45 * 45) {                                                                // the player counts as the vehicle in front when standing in the path
      let hit = 0, who = car; search: for (let q = g.len / 2; q < g.len / 2 + 7 + g.v * 2.6; q += car.foot ? .75 : 1.5) { pt(g, g.s + q, P, g.pass); for (const o of all) { const X = P[0] - o.x, Z = P[1] - o.z, S = Math.sin(o.h), C = Math.cos(o.h), me = o.size; if (Math.abs(X * S - Z * C) < (me.front + me.back) / 2 + .2 + g.kind.wide * .5 && Math.abs(X * C + Z * S) < me.half + .25 + g.kind.wide * .5) { hit = q; who = o; break search; } } } if (!hit && g.pass && car.left) who = car.left;
      // Leave turning room when the player has parked in a one-way street.
      const parkedHere = l.o.one && car.left && (who === car.left || distance2(who, car.left) < 36);
      if (hit) { ac = Math.min(ac, idm(g.v, v0, g.kind.acc, hit - g.len / 2 + (parkedHere ? -.6 : .6), g.v - Math.max(0, who.speed * Math.cos(who.h - g.h)))); g.honk = g.v < .3 ? g.honk + dt : 0; } else g.honk = 0;
      const facing = Math.cos(who.h - g.h);
      if (g.honk > (facing < 0 ? .8 : 3) && Math.abs(who.speed) < 1.5 && !g.pass) {
        // A one-way street has no opposing lane. Measure space on either side from the lane,
        // not a turning vehicle's heading. Keep the walker and their vehicle clear together.
        const w = g.kind.wide / 2, one = parkedHere && g.s + hit + g.len < l.L;
        if (one) on(l, g.s + hit, l.off, P);
        let right = .01, over = 0;
        for (const o of all) if (o === who || distance2(o, who) < 36) {
          const side = one ? (o.z - P[1]) * P[2] - (o.x - P[0]) * P[3] : (o.x - g.x) * cg + (o.z - g.z) * sg - g.out;
          const size = o.size, half = one ? Math.abs(Math.sin(o.h) * P[2] - Math.cos(o.h) * P[3]) * size.half +
            Math.abs(Math.cos(o.h) * P[2] + Math.sin(o.h) * P[3]) * Math.max(size.front, size.back) : size.half;
          right = Math.max(right, side + half + .4 + w);
          over = Math.max(over, half + (one ? .4 : .5) + w - side);
        }
        const left = l.o.one && !one ? 0 : l.o.hw + l.off - w - .15;
        if (l.o.hw - l.off - w + .25 > right) g.pass = -right; else if (left > over && over > 0 && !agents.some(q => { const X = q.x - g.x, Z = q.z - g.z, a = X * sg - Z * cg; return q !== g && a > -4 && a < 28 && Math.abs(X * cg + Z * sg) < 6 && (q.pass || Math.cos(q.h - g.h) < 0); })) g.pass = over; g.passed = 0;
        if (g.honk > 1.5 && facing < 0 && !g.back && g.s > 8) g.back = 5;                    // nose to nose: it rolls back a little first, as people do here
      }
      if (g.pass) { g.v = Math.min(g.v, 4); if ((g.passed += g.v * dt) > g.len + 17) g.pass = 0; }
      const X1 = g.x - car.x, Z1 = g.z - car.z, a = X1 * S0 - Z1 * C0; if (a > 0 && a < 32 && Math.abs(X1 * C0 + Z1 * S0) < 4) { g.tail = !car.foot && facing > .6 && a < 13 && car.speed > g.v - 1 ? (g.tail || 0) + dt : 0; if (car.horn || g.tail > 2.5) g.room = 3; } else g.tail = 0;       // the horn, or a player who stays close behind: it makes room
    }
    else g.pass = 0;
    g.shut = false; let aside = g.room > 0 ? Math.min(1.1, Math.max(0, l.o.hw - l.off - g.kind.wide / 2)) : 0; if (g.room > 0) { g.room -= dt; if (!g.pass && g.v > 3.5 && Math.cos(car.h - g.h) > .6) ac = Math.min(ac, -.7); } for (const q of agents) {                                          // whoever is right in front counts too, whatever lane it is in
      const X = q.x - g.x, Z = q.z - g.z;
      if (q === g || q === f || X * X + Z * Z > (q.pass ? 925 : 169)) continue; // 5 m to either side and 30 or 12 m ahead
      const a = X * sg - Z * cg; if (a < .3 || a > (q.pass ? 30 : 12) || Math.abs(X * cg + Z * sg) > 5) continue; const d = q.h - g.h, c = Math.cos(d);
      if (q.pass > 0 && c < -.5) { ac = Math.min(ac, idm(g.v, v0, g.kind.acc, Math.max(a - (g.len + q.len) / 2 - 1, .3), g.v + q.v)); continue; }   // the one that comes round the player on this side goes first
      if (c < -.7) aside = Math.max(aside, Math.min(.8, ((g.kind.wide + q.kind.wide) / 2 + .4 + X * cg + Z * sg) / 2));   // both keep right to let each other pass
      const e = Math.abs(Math.sin(d)), room = a - g.len / 2 - Math.abs(c) * q.len / 2 - e * q.kind.wide / 2;
      if (c < -.5 || room > 1 + g.v || Math.abs(X * cg + Z * sg) > g.kind.wide / 2 + e * q.len / 2 + Math.abs(c) * q.kind.wide / 2 + .1 || (Z * Math.cos(q.h) - X * Math.sin(q.h) > .3 && g.look < q.look)) continue; ac = Math.min(ac, idm(g.v, v0, g.kind.acc, Math.max(room, .3), g.v - q.v * c)); g.shut = g.v < .3;
    }
    if ((g.shut || g.honk) && g.hold === l.b) free(g);                                             // it cannot use its turn, so somebody else may
    g.out += ((g.pass || -aside) - g.out) * (1 - Math.exp(-1.6 * dt)); if (g.stun > 0) { g.stun -= dt; ac = -6; } if (g.back > 0) { ac = -9; const q = l.cars[l.cars.indexOf(g) - 1]; if (g.s < 4 || q && g.s - q.s < (g.len + q.len) / 2 + 1.5 || blocked(g, -sg * .4, cg * .4) || agents.some(q => { const X = q.x - g.x, Z = q.z - g.z, a = X * sg - Z * cg; return q !== g && a < 0 && a > -(g.len + q.len) / 2 - 1.2 && Math.abs(X * cg + Z * sg) < 1.8; })) g.back = -9; }
    const was = g.v, roll = g.back > 0 && was < .1 ? 1.5 * dt : 0; if (roll || g.back < 0) g.back = roll ? Math.max(0, g.back - roll) || -9 : Math.min(0, g.back + dt); g.v = Math.max(0, g.v + Math.max(ac, -8.5) * dt); g.s += (g.v + was) / 2 * dt - roll; g.brake = ac < -.8; g.wait = g.v < .3 ? g.wait + dt : 0;
    if (g.s >= l.L) { const to = g.nx || l.b.out[0]; if (!to) { drop(g); continue; } l.cars.splice(l.cars.indexOf(g), 1); g.s -= l.L; g.was = l; g.l = to; to.cars.push(g); g.nx = choose(to, g.len); }
    if (g.hold && g.hold !== g.l.b && (g.s > g.len / 2 + 2.5 || clock - g.t > 9)) free(g);
    // it steers like a real one: the rear axle rolls where it points, toward a spot on its way some metres ahead, so nothing slides sideways or turns on the spot
    const m = g.len * .3, d = (g.v + was) / 2 * dt - roll; pt(g, g.s + .6 + g.v * .22, F, g.out); let X = g.x - Math.sin(g.h) * m, Z = g.z + Math.cos(g.h) * m; const tx = F[0] - X, tz = F[1] - Z, turn = Math.atan2(tx, -tz) - g.h, si = Math.sin(turn), most = 1 / (g.nx && left < 9 && bend(l, g.nx, g.len).t < -.5 || g.was && g.s < 9 && bend(g.was, g.l, g.len).t < -.5 ? 1.8 : g.len * .75), k = clamp(Math.cos(turn) < 0 ? Math.sign(si) * 9 : 2 * si / Math.max(Math.hypot(tx, tz), 1), -most, most) * Math.max(0, d);
    const shove = Math.hypot(g.px, g.pz); if (shove) {     // shoved: the tyres stop it at 7 m/s², a wall lets it slide along, the next vehicle takes half of it
      const slow = Math.max(0, 1 - 7 * dt / shove); bounce(g, dt);
      if (shove > .5) for (const q of agents) { const X = q.x - g.x, Z = q.z - g.z; if (q !== g && X * g.px + Z * g.pz > 0 && Math.hypot(X, Z) < (g.len + q.len) * .42) { q.px += g.px * .5; q.pz += g.pz * .5; g.px *= .4; g.pz *= .4; q.stun = Math.max(q.stun, 2); q.v = 0; } }
      g.px *= slow; g.pz *= slow; pt(g, g.s, P, g.out); const a = Math.atan2(P[2], -P[3]) - g.h - g.spin * dt; if (Math.abs(Math.sin(a)) > .64 && g.spin * a < 0 || g.spin && blocked(g, 0, 0, g.spin * dt)) g.spin = 0; g.spin *= Math.exp(-3 * dt);
    } else g.spin = 0;
    g.x0 = g.x; g.z0 = g.z; g.h0 = g.h; X += Math.sin(g.h + k / 2) * d + g.px * dt; Z += g.pz * dt - Math.cos(g.h + k / 2) * d; g.h += k + g.spin * dt; g.x = X + Math.sin(g.h) * m; g.z = Z - Math.cos(g.h) * m;
    if (shove) g.hurt = clock; if (clock - g.hurt < 15) { const w = blocked(g, 0, 0, 1e-9); if (w && w.d < 0) { g.x -= w.nx * w.d; g.z -= w.nz * w.d; } }           // on its way back to its lane after a bump it slides along a house corner instead of cutting it
    pt(g, g.s, P, g.out); g.s += clamp(((g.x - P[0]) * P[2] + (g.z - P[1]) * P[3]) * .35, -.6 * d, .6);            // a curve is longer or shorter than the lanes it joins; it always gets on, or it would circle around a spot it can't reach
    const sx = Math.sin(g.h) * g.len * .35, cx = Math.cos(g.h) * g.len * .35, f1 = surface(g.x + sx, g.z - cx, g.y + 1.5), b1 = surface(g.x - sx, g.z + cx, g.y + 1.5); g.y0 = g.y1; g.p0 = g.p1; g.y1 = (f1 + b1) / 2; g.p1 = Math.atan2(f1 - b1, g.len * .7);
    const X1 = g.x - car.x, Z1 = g.z - car.z, away = Math.hypot(X1, Z1), back = X1 * S0 - Z1 * C0 < -25; if (away > limit(car, X1, Z1) * 1.04 || g.wait > (back ? 12 : 45) && (back || away > 150)) drop(g);   // jams dissolve behind the player's back or far away, never in plain view
  }
}
const bounce = (g, dt) => { const w = blocked(g, g.px * dt, g.pz * dt); if (w) { const k = (g.px * w.nx + g.pz * w.nz) * 1.2; g.px -= w.nx * k; g.pz -= w.nz * k; g.spin = 0; } };
// a parked one that was shoved slides to a stop, a motorbike falls on its side. ponytail: the traffic does not see it lying in its lane; its square brings it back when the player returns
function slide(g, dt) {
  bounce(g, dt); if (g.spin && blocked(g, 0, 0, g.spin * dt)) g.spin = 0; const v = Math.hypot(g.px, g.pz), slow = v ? Math.max(0, 1 - 7 * dt / v) : 0; g.x = g.sx += g.px * dt; g.z = g.sz += g.pz * dt; g.h = g.sh += g.spin * dt; g.px *= slow; g.pz *= slow; g.spin *= v < .05 ? 0 : Math.exp(-3 * dt);
  if (g.kind.name === 'motorbike' && (v > 1.5 || g.down)) { g.down = true; g.tilt = Math.min(1.35, g.tilt + dt * (.6 + g.tilt * 5)); } g.y = surface(g.x, g.z, g.y + 1) + (g.down ? .2 * Math.sin(g.tilt) : 0); g.slides = v > .05 || g.spin || g.down && g.tilt < 1.35;
}
// bumping into the player: both are pushed apart by weight, and the other one stops for a moment; nothing breaks
const blocked = (g, u, w, turn = 0) => { const s = Math.sin(g.h + turn), c = Math.cos(g.h + turn); for (const e of [-.5, 0, .5]) for (const f of [-.5, .5]) { const a = e * g.len, b = f * g.kind.wide, q = wall(g.x + s * a + c * b + u, g.z - c * a + s * b + w, 'hard'); if (turn ? q.d < .02 : q.d < .1 && q.nx * u + q.nz * w < 0) return q; } };   // the wall that its outline would be pushed into
function touch(car) {
  const s = Math.sin(car.h), c = Math.cos(car.h), { half, line, mass, twist } = car.size; let hard = 0;
  for (const list of [agents, ...parked.values()]) for (const g of list) {
    const X = g.x - car.x, Z = g.z - car.z; if (X * X + Z * Z > 64) continue; const sg = Math.sin(g.h), cg = Math.cos(g.h), f = clamp(X * s - Z * c, ...line), nx = car.x + s * f, nz = car.z - c * f, q = clamp((nx - g.x) * sg - (nz - g.z) * cg, -Math.max(0, g.len / 2 - g.kind.wide / 2), Math.max(0, g.len / 2 - g.kind.wide / 2)), dx = g.x + sg * q - nx, dz = g.z - cg * q - nz, d = Math.hypot(dx, dz) || 1, over = half + g.kind.wide / 2 - d; if (over <= 0) continue;
    const ux = dx / d, uz = dz / d, fixed = !!blocked(g, ux * Math.max(.1, over), uz * Math.max(.1, over)), w = fixed ? 1 : g.kind.mass / (g.kind.mass + mass), rel = car.vx * ux + car.vz * uz - (g.v * (sg * ux - cg * uz) + g.px * ux + g.pz * uz); { const e = over * (1 - w); g.x += ux * e; g.x0 += ux * e; g.z += uz * e; g.z0 += uz * e; if (g.still) { g.sx = g.x; g.sz = g.z; g.slides = true; } } car.x -= ux * over * w; car.z -= uz * over * w;
    if (rel > 0) {
      const J = rel * w * 1.1, K = fixed ? 0 : rel * (1 - w) * 1.1; car.vx -= ux * J; car.vz -= uz * J; car.w = (car.w || 0) - J * f * (c * ux + s * uz) * twist; if (rel > 1) { if (g.v) { g.px += sg * g.v; g.pz -= cg * g.v; g.v = 0; } g.stun = 3; g.spin = clamp(g.spin + K * q * (cg * ux + sg * uz) * 12 / (g.len ** 2 + g.kind.wide ** 2), -2.6, 2.6); } g.px += ux * K; g.pz += uz * K;
      if (rel > 1) hard = Math.max(hard, Math.min(1, rel / 9));
    }
  }
  return hard;
}
// how many are out depends on how built-up the place is and on the hour
export function wanted(car, low, busy) { let n = 0; const B = W.bldB; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const c = B.cell(car.x + i * 64, car.z + j * 64); if (c >= 0) n += B.start[c + 1] - B.start[c]; } return Math.round((n >= 125 ? (low ? 18 : 60) : n >= 35 ? (low ? 8 : 24) : low ? 3 : 8) * busy); }
const near = count => { reach = count > 30 ? 205 : count > 20 ? 260 : count > 10 ? 170 : 380; };   // closer together in town, and where there are few of them, as on a phone, so that some are in sight
// returns how hard the player was hit, 0 to 1; g.sx, sz, sh, y and pitch are smoothed between two steps, to draw
export function updateTraffic(dt, car, count) {
  near(count);
  if ((car.x - at[0]) ** 2 + (car.z - at[1]) ** 2 > 90 * 90) fillTraffic(car, count); at[0] = car.x; at[1] = car.z;   // the player was put somewhere else
  while (agents.length > count + 6) drop(agents.reduce((a, b) => distance2(a, car) > distance2(b, car) ? a : b));
  if (agents.length < count) spawn(car, !clock); late = Math.min(late + dt, STEP * 3); while (late >= STEP) { late -= STEP; step(STEP, car); } const hard = car.foot ? 0 : touch(car), t = late / STEP; for (const l of parked.values()) for (const g of l) if (g.slides) slide(g, dt);
  for (const g of agents) { g.sx = g.x0 + (g.x - g.x0) * t; g.sz = g.z0 + (g.z - g.z0) * t; g.sh = g.h0 + Math.atan2(Math.sin(g.h - g.h0), Math.cos(g.h - g.h0)) * t; g.y = g.y0 + (g.y1 - g.y0) * t; g.pitch = g.p0 + (g.p1 - g.p0) * t; }
  return hard;
}
export const fillTraffic = (car, count) => { at = [car.x, car.z]; near(count); clearTraffic(); for (let i = 0; i < count * 3 && agents.length < count; i++) spawn(car, true); };
// Sound only uses the closest four. Keep their order without sorting or allocating a row for every vehicle.
export function nearest(car, n) {
  const close = [];
  for (const g of agents) {
    const d = distance2(car, g);
    let i = close.length;
    while (i && close[i - 1].d > d) i--;
    if (i >= n) continue;
    if (close.length === n) close.pop();
    close.splice(i, 0, { g, d });
  }
  const s = Math.sin(car.h), c = Math.cos(car.h);
  return close.map(({ g, d }) => {
    const r = Math.sqrt(d);
    return { d: r, side: ((g.x - car.x) * c + (g.z - car.z) * s) / Math.max(r, 1), v: g.v, small: g.kind.id < 2 };
  });
}
