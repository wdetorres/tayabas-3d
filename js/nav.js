// Finding the way on the real street network, and the small map drawn from it while driving. Nothing here knows the page.
import { listed } from './shops.js';
import { W, nearestRoad, clamp, street } from './world.js';
import { PLACES } from './places.js';
import { at } from './city.js';

// ---------- the network: junctions, and the stretches of street between them, both ways
const PACE = [60, 45, 42, 36, 30, 22, 15, 10].map(v => v / 3.6), open = o => o.c < 8 && street(o);      // usual speed per class of road
let nodes = null, parts, main, rings;                              // parts: way number -> its stretches; main: the ways that hang together, about 96 in 100
const bend = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), face = (S, i) => Math.atan2(S.bx[i] - S.ax[i], S.az[i] - S.bz[i]);
function graph() {
  nodes = []; parts = new Map(); main = new Set(); rings = new Set(); const by = new Map(), node = (x, z) => { const k = W.key(x, z); let n = by.get(k); if (!n) { by.set(k, n = { i: nodes.length, x, z, out: [], part: 0 }); nodes.push(n); } return n; };
  for (const o of W.ways) if (open(o)) { const p = o.p, list = []; parts.set(o.id, list); if (o.one === 1) { let t = 0; for (let i = o.first + 1; i < o.first + p.length / 3 - 1; i++) t += bend(face(W.seg, i - 1), face(W.seg, i)); if (t < -1.5 && o.len < -t * (t < -4 ? 40 : 20)) rings.add(o); }      // a roundabout, or a part of one: one way, round to the left
   for (let i = 3, from = 0; i < p.length; i += 3) {
    if (W.deg.get(W.key(p[i], p[i + 1])) === 2 && i + 3 < p.length) continue; const a = node(p[from], p[from + 1]), b = node(p[i], p[i + 1]), s0 = W.seg.s[o.first + from / 3], s1 = i + 3 < p.length ? W.seg.s[o.first + i / 3] : o.len, pace = (o.paved ? 1 : 1.4) * (o.hw < 1.5 ? 1.5 : 1) / PACE[o.c], e = { o, a, b, s0, s1, cost: [pace * (o.one === 1 ? 5 : 1), pace * (o.one === -1 ? 5 : 1)] };       // seconds per metre [against, along]. One-way signs do not bind the player, but the way shown keeps to them where it can
    a.out.push({ e, to: b, way: 1 }); b.out.push({ e, to: a, way: -1 }); list.push(e); from = i;
  } }
  const ends = o => [W.key(o.p[0], o.p[1]), W.key(o.p.at(-3), o.p.at(-2))], knots = new Set([...rings].flatMap(ends)); for (const o of W.ways) if (o.one === 1 && o.len < 60 && ends(o).every(k => knots.has(k))) rings.add(o);      // and the short pieces between two such parts
  const size = [0]; for (const n of nodes) if (!n.part) { let sum = 0; const todo = [n]; n.part = size.length; while (todo.length) for (const { to, e } of todo.pop().out) { sum += e.s1 - e.s0; if (!to.part) { to.part = n.part; todo.push(to); } } size.push(sum); }
  const big = size.indexOf(Math.max(...size)); for (const [id, l] of parts) if (l[0]?.a.part === big) main.add(id);
}
const spot = (x, z) => { let r = null; for (const reach of [60, 300, 1500]) if (r = nearestRoad(x, z, reach, 7, o => main.has(o.id))) break; if (!r) return null; r.s = W.seg.s[r.seg] + r.t * W.seg.len[r.seg]; r.e = parts.get(r.way.id).find(e => r.s <= e.s1 + .01); return r; };
function lay(o, s, t, out) {                                // the points of a way from s to t metres along it, forward or back
  const p = o.p, S = W.seg.s, n = p.length / 3, put = q => { let i = 1; while (i < n - 1 && S[o.first + i] < q) i++; const a = S[o.first + i - 1], u = clamp((q - a) / W.seg.len[o.first + i - 1], 0, 1), j = i * 3; out.push(p[j - 3] + (p[j] - p[j - 3]) * u, p[j - 2] + (p[j + 1] - p[j - 2]) * u); }, mid = [];
  for (let i = 1; i < n - 1; i++) if (S[o.first + i] > Math.min(s, t) + .05 && S[o.first + i] < Math.max(s, t) - .05) mid.push(i * 3); if (t < s) mid.reverse(); put(s); for (const j of mid) out.push(p[j], p[j + 1]); put(t);
}
// the quickest way from [x, z] (h: which way one faces there) to [X, Z]: { x, z, s: its points and metres to them, L, time, turns: [{ s, a, name }] }, or null
export function findWay(x, z, X, Z, h) {
  if (!nodes) graph(); const A = spot(x, z), B = spot(X, Z); if (!A || !B) return null;
  const cost = new Float64Array(nodes.length).fill(1e18), came = [], heap = [], ahead = n => Math.hypot(n.x - B.x, n.z - B.z) / PACE[0], leg = (e, way, m) => m * e.cost[way > 0 ? 1 : 0], turn = way => h !== undefined && (A.dx * Math.sin(h) - A.dz * Math.cos(h)) * way < -.2 ? 15 : 0;        // turning round costs 15 s, now or at the next corner (u)
  const push = (f, n) => { let i = heap.length; heap.push(null); while (i) { const j = i - 1 >> 1; if (heap[j][0] <= f) break; heap[i] = heap[j]; i = j; } heap[i] = [f, n]; }, pop = () => { const top = heap[0], q = heap.pop(), n = heap.length; if (n) { let i = 0; for (;;) { let j = i * 2 + 1; if (j >= n) break; if (j + 1 < n && heap[j + 1][0] < heap[j][0]) j++; if (heap[j][0] >= q[0]) break; heap[i] = heap[j]; i = j; } heap[i] = q; } return top; };
  const go = (n, c, link, from) => { if (c < cost[n.i]) { cost[n.i] = c; came[n.i] = { link, from }; push(c + ahead(n), n); } };
  go(A.e.b, leg(A.e, 1, A.e.s1 - A.s) + turn(1), { e: A.e, way: 1 }, null); go(A.e.a, leg(A.e, -1, A.s - A.e.s0) + turn(-1), { e: A.e, way: -1 }, null);
  let best = 1e18, end = null, way = 1; const last = (n, c, w) => { if (c < best) { best = c; end = n; way = w; } }; if (A.e === B.e) { const w = B.s >= A.s ? 1 : -1; last(null, leg(A.e, w, Math.abs(B.s - A.s)) + turn(w), w); }
  while (heap.length) { const [f, n] = pop(); if (f >= best) break; const c = cost[n.i], u = e => e === came[n.i].link.e ? 15 : 0; if (f > c + ahead(n) + 1e-9) continue; if (n === B.e.a) last(n, c + u(B.e) + leg(B.e, 1, B.s - B.e.s0), 1); if (n === B.e.b) last(n, c + u(B.e) + leg(B.e, -1, B.e.s1 - B.s), -1); for (const l of n.out) go(l.to, c + u(l.e) + leg(l.e, l.way, l.e.s1 - l.e.s0), l, n); }
  if (best > 1e17) return null; const steps = []; if (!end) steps.push([A.e, A.s, B.s]); else { steps.push([B.e, way > 0 ? B.e.s0 : B.e.s1, B.s, end]); for (let n = end; n;) { const { link: { e, way }, from } = came[n.i]; steps.push([e, !from ? A.s : way > 0 ? e.s0 : e.s1, way > 0 ? e.s1 : e.s0, from]); n = from; } steps.reverse(); }
  const r = { x: [], z: [], s: [], L: 0, time: best, turns: [], i: 0, at: 0, off: 0 }, joints = []; let was, ring = null;
  for (const [e, s, t, n] of steps) { if (r.s.length) joints.push({ s: r.L, n, e, was }); was = e; if (Math.abs(t - s) < .01 && r.s.length) continue; const q = []; lay(e.o, s, t, q); for (let i = 0; i < q.length; i += 2) { const k = r.s.length, d = k ? Math.hypot(q[i] - r.x[k - 1], q[i + 1] - r.z[k - 1]) : 0; if (k && d < .02) continue; r.L += d; r.x.push(q[i]); r.z.push(q[i + 1]); r.s.push(r.L); } }
  const chord = (s, t) => { const [a, b] = point(r, s), [c, d] = point(r, t); return Math.atan2(c - a, b - d); }, leaves = l => { const q = [], s = l.way > 0 ? l.e.s0 : l.e.s1, t = l.way > 0 ? Math.min(l.e.s1, s + 9) : Math.max(l.e.s0, s - 9); lay(l.e.o, s, t, q); return Math.atan2(q.at(-2) - q[0], q[1] - q.at(-1)); };
  for (const { s, n, e, was } of joints) { const on = rings.has(e.o), name = e.o.name; if (on && rings.has(was.o)) continue; if (on) { ring = { s, ring: true }; continue; } if (ring) { r.turns.push({ ...ring, e: s, a: bend(chord(ring.s - 12, ring.s), chord(s, s + 12)), name }); ring = null; continue; }      // once round a roundabout is one turn, from s to e
    if (n.out.length < 3 || s < 1 || s > r.L - 1) continue; const from = chord(s - 9, s), a = bend(from, chord(s, s + 9)); if (Math.abs(a) > .6) r.turns.push({ s, a, name }); else if (Math.abs(a) > .2 && n.out.some(l => l.e !== e && l.e !== was && l.e.o.c <= e.o.c + 1 && Math.abs(bend(from, leaves(l))) < Math.abs(a) - .1)) r.turns.push({ s, a, name, soft: true }); }      // soft: a fork where another street goes straighter on
  return r;
}
export function point(r, s) { let i = 1; while (i < r.s.length - 1 && r.s[i] < s) i++; if (r.s.length < 2) return [r.x[0], r.z[0], 0, 0]; const L = r.s[i] - r.s[i - 1] || 1, u = clamp((s - r.s[i - 1]) / L, 0, 1), X = r.x[i] - r.x[i - 1], Z = r.z[i] - r.z[i - 1]; return [r.x[i - 1] + X * u, r.z[i - 1] + Z * u, X / L, Z / L]; }
export function keepUp(r, x, z) {                           // how far along the way one is now (r.at), and how far beside it (r.off)
  if (r.s.length < 2) { r.off = Math.hypot(x - r.x[0], z - r.z[0]); return r; }      // one stands on the goal already
  let best = 1e9; const i0 = Math.max(0, r.i - 3); for (let i = i0; i < r.s.length - 1 && (i < r.i + 12 || r.s[i] < r.at + 150); i++) { const X = r.x[i + 1] - r.x[i], Z = r.z[i + 1] - r.z[i], t = clamp(((x - r.x[i]) * X + (z - r.z[i]) * Z) / (X * X + Z * Z || 1), 0, 1), d = Math.hypot(x - r.x[i] - X * t, z - r.z[i] - Z * t); if (d < best - .01) { best = d; r.i = i; r.at = r.s[i] + Math.hypot(X, Z) * t; } } r.off = best; return r;
}

// ---------- the small map: the street ahead is up
let stamp, stampN = 0; const line = (g, r, from = 0) => { g.beginPath(); const [x, z] = point(r, from); g.moveTo(x, z); for (let i = 0; i < r.s.length; i++) if (r.s[i] > from) g.lineTo(r.x[i], r.z[i]); }, pin = (g, r) => { g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = '#f6cb55'; g.fill(); g.strokeStyle = '#0c111c'; g.lineWidth = r * .38; g.stroke(); };
const rest = (g, r, goal, w) => { g.setLineDash([w, w * 2]); g.beginPath(); g.moveTo(r.x.at(-1), r.z.at(-1)); g.lineTo(goal.x, goal.z); g.lineWidth = w; g.stroke(); g.setLineDash([]); };      // from the street to the place itself
// a bowl or a shirt where one can buy it, upright on the turning map, only close by
const BOWL = new Path2D('M-13 -2H13A13 13 0 0 1 -13 -2ZM-5 -7V-13M5 -7V-13'), SHIRT = new Path2D('M-6 -12L-15 -6L-11 1L-8 -1V12H8V-1L11 1L15 -6L6 -12A6 5 0 0 1 -6 -12Z');
const sign = (g, s, h, px) => { g.save(); g.translate(s.x, s.z); g.rotate(h); g.scale(px, px); g.fillStyle = '#fff'; g.strokeStyle = '#0c111c'; g.lineWidth = 7; const p = s.trade === 'clothes' ? SHIRT : BOWL; g.stroke(p); g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke(p); g.fill(p); g.restore(); };
export function drawMini(g, n, tall, me, route, goal, R = 300, waits = null) {  // n, tall: its pixels across and down; R: metres to each side
  const u = n / 380, k = n / 2 / R, mid = tall * .64, S = W.seg, B = W.segB, Q = R * 1.65, put = new Map(), water = new Path2D(); stamp ||= new Uint32Array(S.n); stampN++;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, n, tall); g.fillStyle = 'rgba(12,17,28,.72)'; g.fillRect(0, 0, n, tall); g.translate(n / 2, mid); g.rotate(-me.h); g.scale(k, k); g.translate(-me.x, -me.z); g.lineCap = g.lineJoin = 'round';
  for (let z = me.z - Q; z <= me.z + Q; z += 64) for (let x = me.x - Q; x <= me.x + Q; x += 64) {
    const c = B.cell(x, z); if (c < 0) continue; for (let i = B.start[c]; i < B.start[c + 1]; i++) { const s = B.items[i]; if (stamp[s] === stampN) continue; stamp[s] = stampN; const q = W.ways[S.way[s]].c; let p = put.get(q); if (!p) put.set(q, p = new Path2D()); p.moveTo(S.ax[s], S.az[s]); p.lineTo(S.bx[s], S.bz[s]); }
    for (let i = W.rvB.start[c]; i < W.rvB.start[c + 1]; i++) { const r = W.rv[W.rvB.items[i]]; water.moveTo(r[0], r[1]); water.lineTo(r[2], r[3]); }
  }
  const px = u / k; g.strokeStyle = 'rgba(96,150,178,.75)'; g.lineWidth = 9; g.stroke(water); for (const q of [...put.keys()].sort((a, b) => b - a)) { g.lineWidth = (q < 3 ? 19 : q < 5 ? 14 : q < 7 ? 11 : 5) * px; g.strokeStyle = q < 3 ? '#fff' : q < 7 ? 'rgba(214,214,206,.72)' : 'rgba(180,178,166,.4)'; g.stroke(put.get(q)); }
  g.fillStyle = '#fff'; for (const p of PLACES) { const [x, z] = at(...p.at); if (Math.hypot(x - me.x, z - me.z) < Q) { g.beginPath(); g.arc(x, z, (p.top ? 9 : 6) * px, 0, 7); g.fill(); } }      // landmarks
  for (const s of listed()) if (Math.hypot(s.x - me.x, s.z - me.z) < 40) sign(g, s, me.h, px);
  if (route) { line(g, route, route.at); g.strokeStyle = '#0c111c'; g.lineWidth = 26 * px; g.stroke(); g.strokeStyle = '#f6cb55'; g.lineWidth = 17 * px; g.stroke(); rest(g, route, goal, 9 * px); }
  const edge = (x, y, m) => { const f = Math.min(1, (n / 2 - m) / Math.max(Math.abs(x), 1e-9), (y < 0 ? mid - m : tall - mid - m) / Math.max(Math.abs(y), 1e-9)); return [n / 2 + x * f, mid + y * f]; }, sn = Math.sin(me.h), cs = Math.cos(me.h);      // on the map, or at its edge in that direction
  if (me.left) { const X = (me.left.x - me.x) * k, Z = (me.left.z - me.z) * k; g.setTransform(u, 0, 0, u, ...edge(X * cs + Z * sn, Z * cs - X * sn, 22 * u)); g.fillStyle = '#0c111c'; g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 12, 0, 7); g.fill(); g.stroke(); }      // where the tricycle waits
  if (waits) { const X = (waits.X - me.x) * k, Z = (waits.Z - me.z) * k; g.setTransform(u, 0, 0, u, ...edge(X * cs + Z * sn, Z * cs - X * sn, 26 * u)); g.fillStyle = '#fff'; g.strokeStyle = '#0c111c'; g.lineWidth = 7; g.beginPath(); g.arc(0, 15, 14, Math.PI, 0); g.closePath(); g.moveTo(9, -9); g.arc(0, -9, 9, 0, 7); g.stroke(); g.fill(); }      // somebody who waits for a ride
  if (goal) { const X = (goal.x - me.x) * k, Z = (goal.z - me.z) * k; g.setTransform(u, 0, 0, u, ...edge(X * cs + Z * sn, Z * cs - X * sn, 24 * u)); pin(g, 17); }
  g.setTransform(u, 0, 0, u, n / 2, mid); g.fillStyle = '#fff'; g.strokeStyle = '#0c111c'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, -24); g.lineTo(17, 19); g.lineTo(0, 9); g.lineTo(-17, 19); g.closePath(); g.stroke(); g.fill();
  g.setTransform(u, 0, 0, u, ...edge(-sn * 1e5, -cs * 1e5, 24 * u)); g.fillStyle = '#fff'; g.font = '700 34px Ysabeau, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', 0, 2);
}
