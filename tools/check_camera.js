// Run in the page: (await import('/tools/check_camera.js')).run(). A scripted driver takes each vehicle through the hard places of the town; its way is written down at 120 steps a second and then
// shown to the camera of js/drive.js at 30, 60 and 120 pictures a second, so that only the camera is judged. table() gives the same as lines of text, traffic() the time behind other vehicles. Passes when `bad` is empty.
import * as THREE from 'three';
import { W, surface, wall } from '../js/world.js';
import { car, input, view, place, choose, drive, follow, rides } from '../js/drive.js';
import { posts } from '../js/posts.js';
import { city } from '../js/city.js';
import { agents, parked, updateTraffic, fillTraffic, clearTraffic } from '../js/traffic.js';
const deg = 180 / Math.PI, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), STEP = 1 / 120, r2 = v => +v.toFixed(2), pc = (a, k) => { const l = Float64Array.from(a).sort(); return l.length ? l[Math.floor(k * (l.length - 1))] : 0; };
const keys = (k = {}) => { for (const n in input) input[n] = +(k[n] || 0); }, put = (x, z, h, v = 0) => { place(x, z, h); Object.assign(car, { x, z, h, y: surface(x, z), vx: Math.sin(h) * v, vz: -Math.cos(h) * v, vy: 0, w: 0, steer: 0, speed: v }); };
const FIELDS = ['x', 'z', 'y', 'h', 'vx', 'vz', 'vy', 'w', 'steer', 'pitch', 'roll', 'speed', 'bump', 'air', 'ay', 'ax'];

// ---------- the places
const free = o => { let m = 9; for (let i = 3; i < o.p.length; i += 3) { const x = o.p[i - 3], z = o.p[i - 2], X = o.p[i] - x, Z = o.p[i + 1] - z, n = Math.ceil(Math.hypot(X, Z) / 2); for (let k = 0; k <= n; k++) m = Math.min(m, wall(x + X * k / n, z + Z * k / n, 'hard').d); } return m; };
const line = o => { const p = []; for (let i = 0; i < o.p.length; i += 3) p.push([o.p[i], o.p[i + 1]]); return p; }, near = (o, R) => Math.hypot(o.p[0], o.p[1]) < R;
function places() {
  const narrow = W.ways.filter(o => o.c < 7 && !o.bridge && o.len > 60 && o.len < 260 && near(o, 900)).map(o => [free(o), o]).filter(q => q[0] > 1.2).sort((a, b) => a[0] - b[0]).slice(0, 8).map(q => line(q[1]));
  const J = new Map(); for (const o of W.ways) if (o.c < 7) for (let i = 0; i < o.p.length; i += 3) { const k = W.key(o.p[i], o.p[i + 1]); (J.get(k) || J.set(k, []).get(k)).push([o, i / 3]); }
  const arm = (o, i, d) => { const p = []; let L = 0; for (let j = i + d; j >= 0 && j * 3 < o.p.length && L < 30; j += d) { const a = p.at(-1) || [o.p[i * 3], o.p[i * 3 + 1]], b = [o.p[j * 3], o.p[j * 3 + 1]]; L += Math.hypot(a[0] - b[0], a[1] - b[1]); p.push(b); } return L > 18 ? p : null; }, corners = [];
  for (const [, l] of J) { const [o, i] = l[0], x = o.p[i * 3], z = o.p[i * 3 + 1]; if (Math.hypot(x, z) > 700) continue; const arms = l.flatMap(([o, i]) => [arm(o, i, 1), arm(o, i, -1)]).filter(Boolean); for (const a of arms) for (const b of arms) if (a !== b) { const t = Math.abs(wrap(Math.atan2(x - a[0][0], a[0][1] - z) - Math.atan2(b[0][0] - x, z - b[0][1]))); if (t < 1.35 || t > 1.8) continue; const p = [...a.slice().reverse(), [x, z], ...b]; let m = 9; for (let q = 1; q < p.length; q++) for (let u = 0; u <= 1; u += .1) m = Math.min(m, wall(p[q - 1][0] + (p[q][0] - p[q - 1][0]) * u, p[q - 1][1] + (p[q][1] - p[q - 1][1]) * u, 'hard').d); if (m > 1.2) corners.push([m, p]); } }
  const bridges = W.ways.filter(o => o.bridge && o.c < 7 && o.len > 14 && near(o, 5000)).slice(0, 3).map(o => { const p = line(o), run = (a, b) => { const l = Math.hypot(a[0] - b[0], a[1] - b[1]); return [a[0] + (a[0] - b[0]) / l * 14, a[1] + (a[1] - b[1]) / l * 14]; }; return [run(p[0], p[1]), ...p, run(p.at(-1), p.at(-2))]; });
  const steep = o => Math.abs(surface(o.p[0], o.p[1]) - surface(o.p.at(-3), o.p.at(-2))) / o.len, slopes = W.ways.filter(o => o.c < 7 && !o.bridge && o.len > 60 && o.len < 300 && near(o, 3000) && free(o) > 1.2).sort((a, b) => steep(b) - steep(a)).slice(0, 4).map(line);
  return { narrow: narrow.flatMap(p => [p, p.slice().reverse()]), corners: corners.sort((a, b) => a[0] - b[0]).filter((_, i) => i % 3 === 0).slice(0, 12).map(q => q[1]), bridges, slopes: slopes.flatMap(p => [p, p.slice().reverse()]) };
}

// ---------- the driver: sees late, presses whole keys. Every scene gives the ways it drove as lists of the vehicle's state
let tape = null; const step = () => { drive(STEP); tape.push(FIELDS.map(f => car[f]).concat(input.back)); };
function follows(path, top) {
  const [a, b] = path; put(...a, Math.atan2(b[0] - a[0], a[1] - b[1])); tape = []; let k = 1, side = 0, still = 0, back = 0; const seen = [];
  for (let f = 0; f < 45 * 120; f++) {
    seen.push([car.x, car.z, car.h, car.speed]); const [x, z, h, v] = seen[Math.max(0, seen.length - 26)], p = path[k - 1], q = path[k], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, u = ((car.x - p[0]) * (q[0] - p[0]) + (car.z - p[1]) * (q[1] - p[1])) / L; if (u > L - .8) { if (++k >= path.length) break; continue; }
    if (back > 0) back -= STEP; else if (f % 12 === 0) { let far = Math.max(0, u) + 3.5 + Math.abs(v) * .9, j = k, l = L; while (far > l && j < path.length - 1) { far -= l; j++; l = Math.hypot(path[j][0] - path[j - 1][0], path[j][1] - path[j - 1][1]) || 1; } const c = path[j - 1], d = path[j], r = Math.min(1, far / l), e = wrap(Math.atan2(c[0] + (d[0] - c[0]) * r - x, z - c[1] - (d[1] - c[1]) * r) - h), aim = Math.max(2, top / (1 + Math.abs(e) * 3)); side = Math.abs(e) > (side ? .03 : .08) ? Math.sign(e) : 0; keys({ left: side < 0, right: side > 0, up: v < aim, down: v > aim + 1.5 }); if (still > 1) { still = 0; back = 1.6; keys({ down: 1, left: side > 0, right: side < 0 }); } }
    step(); still = Math.abs(car.speed) < .4 ? still + STEP : 0;
  }
  keys(); return tape;
}
const plays = (at, list) => { put(...at); tape = []; for (const [seconds, k] of list) { keys(k); for (let i = 0; i < seconds * 120; i++) step(); } keys(); return tape; };
function scenes(P) {
  const mid = (p, f = .5) => { const i = Math.max(1, Math.floor(p.length * f)), [a, b] = [p[i - 1], p[i]], h = Math.atan2(b[0] - a[0], a[1] - b[1]); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, h]; }, wide = [57, -127, 3.77];
  const uturn = p => { const at = mid(p); put(...at); tape = []; let dir = 1, still = 0; for (let f = 0; f < 25 * 120 && Math.abs(wrap(car.h - at[2])) < 2.7; f++) { keys(dir > 0 ? { up: car.speed < 3, right: 1 } : { down: car.speed > -2, left: 1 }); step(); still = Math.abs(car.speed) < .35 ? still + STEP : 0; if (still > .6) { dir = -dir; still = -.4; } } keys(); return tape; };
  return { straight: () => P.narrow.slice(0, 6).map(p => follows(p, 9)), narrow: () => P.narrow.map(p => follows(p, 6.5)), corners: () => P.corners.map(p => follows(p, 7)), uturns: () => P.narrow.slice(0, 8).filter((_, i) => i % 2 === 0).map(uturn), bridges: () => P.bridges.map(p => follows(p, 12)), slopes: () => P.slopes.map(p => follows(p, 10)),
    reverse: () => [wide, mid(P.narrow[0]), mid(P.narrow[4])].map(at => plays(at, [[2, { up: 1 }], [1, { down: 1 }], [4, { down: 1 }], [2, { down: 1, left: 1 }], [1.5, { up: 1 }]])),
    crash: () => [0, 2, 4].map(i => { const at = mid(P.narrow[i]); return plays([at[0], at[1], at[2] + .5, 9], [[2.5, { up: 1 }], [2, { down: 1 }]]); }),
    stop: () => [0, 4, 8].map(i => { const at = mid(P.narrow[i]); return plays(at, [[1.2, { up: 1, right: 1 }], [1.5, { up: 1, left: 1 }], [1.2, { hand: 1 }], [2, {}]]); }),
    weave: () => [wide, [-254, 115, 1]].map(at => { put(...at); tape = []; for (let i = 0; i < 20 * 120; i++) { const a = Math.sin(i / 94) + .6 * Math.sin(i / 38 + 1); keys({ up: 1, left: a < -.55, right: a > .55 }); step(); } keys(); return tape; }) };
}

// ---------- what the camera makes of it
const size = v => ({ jeepney: 2.7, truck: 2.9, auv: 1.9, car: 1.5 })[v] || 1.75, cam = new THREE.PerspectiveCamera(60, 16 / 9, 1, 32000), P = new THREE.Vector3(), T = new THREE.Vector3();
// the drawn houses themselves, triangle by triangle, in squares of 2 m: outlines know nothing of eaves, awnings and signs
// garden and plaza walls are drawn from 1 to 3 m high, so their triangles decide, not the 3 m that an outline without a height gets
const slim = new Map(), garden = i => { if (i < W.bld.length) return false; if (!slim.has(i)) { const r = W.solid[i]; let A = 0, L = 0; for (let k = 0, j = r.length - 2; k < r.length; j = k, k += 2) { A += r[j] * r[k + 1] - r[k] * r[j + 1]; L += Math.hypot(r[k] - r[j], r[k + 1] - r[j + 1]); } slim.set(i, Math.abs(A) / L < .6); } return slim.get(i); };
let drawn; const TRI = new THREE.Triangle(), HIT = new THREE.Vector3(), BEAM = new THREE.Ray(), key = (x, z) => Math.floor(x / 2) * 8192 + Math.floor(z / 2);
function index() { if (drawn) return; drawn = new Map(); const near = (o, f) => { f(o); for (const c of o.levels ? [(o.levels.find(l => l.object.children.length || l.object.isMesh) || o.levels[0]).object] : o.children) near(c, f); }; near(city.group, o => { if (!o.isMesh) return; o.updateWorldMatrix(true, false); const { index: I, attributes: { position: B } } = o.geometry, A = new THREE.BufferAttribute(new Float32Array(B.count * 3), 3); for (let i = 0; i < B.count; i++) { HIT.fromBufferAttribute(B, i).applyMatrix4(o.matrixWorld); A.setXYZ(i, HIT.x, HIT.y, HIT.z); } const X = i => A.getX(i), Z = i => A.getZ(i); for (let i = 0, n = I ? I.count : A.count; i < n; i += 3) { const [a, b, c] = [0, 1, 2].map(k => I ? I.getX(i + k) : i + k), x0 = Math.min(X(a), X(b), X(c)), x1 = Math.max(X(a), X(b), X(c)), z0 = Math.min(Z(a), Z(b), Z(c)), z1 = Math.max(Z(a), Z(b), Z(c)); if (x0 < -1400 || x1 > 1400 || z0 < -1400 || z1 > 1400) continue; for (let x = Math.floor(x0 / 2); x <= x1 / 2; x++) for (let z = Math.floor(z0 / 2); z <= z1 / 2; z++) { const k = x * 8192 + z; (drawn.get(k) || drawn.set(k, []).get(k)).push([A, a, b, c]); } } }); }
const faces = function* (x, z) { for (const [A, a, b, c] of drawn.get(key(x, z)) || []) { TRI.a.fromBufferAttribute(A, a); TRI.b.fromBufferAttribute(A, b); TRI.c.fromBufferAttribute(A, c); yield TRI; } };
const touches = (p, r) => { for (const t of faces(p.x, p.z)) if (t.closestPointToPoint(p, HIT).distanceTo(p) < r) return true; return false; };
function covered(p) { P2.set(car.x, car.y + 1.1, car.z); const L = p.distanceTo(P2); BEAM.origin.copy(p); BEAM.direction.copy(P2).sub(p).divideScalar(L); const seen = new Set(); for (let d = 0; d < L; d += .5) { const x = p.x + BEAM.direction.x * d, z = p.z + BEAM.direction.z * d, k = key(x, z); if (seen.has(k)) continue; seen.add(k); for (const t of faces(x, z)) if (BEAM.intersectTriangle(t.a, t.b, t.c, false, HIT) && HIT.distanceTo(p) < L - .2) return true; } return false; } const P2 = new THREE.Vector3();
const inBox = (g, x, z, r = 0) => { const X = x - g.sx, Z = z - g.sz, s = Math.sin(g.sh), c = Math.cos(g.sh); return Math.abs(X * s - Z * c) < g.len / 2 + r && Math.abs(X * c + Z * s) < g.kind.wide / 2 + r; };
// why the camera should not be where it is, or nothing
function inside(p, others) {
  const g = surface(p.x, p.z, p.y); if (p.y < g + .15) return 'ground'; const w = wall(p.x, p.z, false), top = w.i >= 0 && w.i < W.bld.length ? W.bld[w.i].h || 3 : 3; if (w.d < .05 && p.y < g + top + .3 && (!garden(w.i) || touches(p, .12))) return 'wall';
  if (posts(p.x, p.z).some(q => Math.hypot(q[0] - p.x, q[1] - p.z) < q[2] + .05)) return 'post'; const o = others?.find(o => p.y < o.y + size(o.kind.name) && inBox(o, p.x, p.z)); return o && 'vehicle';
}
function hidden(p, others) { const x = car.x, z = car.z, y = car.y + 1.1, d = Math.hypot(p.x - x, p.z - z), n = Math.max(2, Math.ceil(d / .25)); let asked = false; for (let i = 1; i < n; i++) { const t = i / n, X = x + (p.x - x) * t, Z = z + (p.z - z) * t, Y = y + (p.y - y) * t; const w = wall(X, Z, false); if (w.d < 0 && Y < surface(X, Z) + 3 && !(garden(w.i) && asked)) { if (!garden(w.i) || covered(p)) return true; asked = true; } if (others?.some(o => Y < o.y + size(o.kind.name) - .1 && inBox(o, X, Z))) return true; } return false; }
const fresh = () => ({ acc: [], turn: [], self: [], dist: [], sx: [], sy: [], off: 0, cut: 0, veil: 0, tried: 0, hid: 0, longest: 0, in: {}, n: 0, pumps: 0, secs: 0 });
function watch(o, dt) {               // o collects; call once per picture after follow()
  let v0, q0, w0, t = 0, dark = 0, ext, way = 0, skip = 0, p0; const straight = [], q = new THREE.Quaternion();
  return (others, cut) => {
    cam.updateMatrixWorld(); const p = cam.position, d = p.distanceTo(P.set(car.x, car.y + 1, car.z)); o.n++; o.secs += dt; t += dt; if (cut) { v0 = w0 = p0 = null; ext = d; way = 0; }
    straight.push([car.h, car.speed, t]); while (t - straight[0][2] > 1.2) straight.shift(); const calm = t > 1.3 && car.speed > 3 && straight.every(s => Math.abs(wrap(s[0] - car.h)) < .035 && s[1] > 2);
    if (p0) { const v = p.clone().sub(p0).divideScalar(dt); q.copy(q0).invert().premultiply(cam.quaternion); if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w); const w = T.set(q.x, q.y, q.z).multiplyScalar(2 / dt * deg).clone(); if (v0) { o.acc.push(v.distanceTo(v0) / dt); o.turn.push(w.distanceTo(w0) / dt); } if (calm) { o.self.push(Math.abs(w.y)); } v0 = v; w0 = w; }
    p0 = p.clone(); q0 = cam.quaternion.clone(); o.dist.push(d); if (way >= 0 ? d > ext : d < ext) ext = d; else if (Math.abs(d - ext) > 1) { way = d > ext ? 1 : -1; ext = d; o.pumps++; }
    const s = P.clone().project(cam); o.sx.push(Math.abs(s.x)); o.sy.push(s.y); if (Math.abs(s.x) > 1 || Math.abs(s.y) > 1 || s.z > 1) o.off++; if (hidden(p, others)) { o.hid++; dark += dt; o.longest = Math.max(o.longest, dark); } else dark = 0; if (o.n % 6 === 0) { o.tried++; if (touches(p, .12)) o.cut++; if (covered(p)) o.veil++; } const why = inside(p, others); if (why) o.in[why] = (o.in[why] || 0) + 1;
  };
}
const sum = o => ({ secs: Math.round(o.secs), acc99: Math.round(pc(o.acc, .99)), accMax: Math.round(pc(o.acc, 1)), turn99: Math.round(pc(o.turn, .99)), turnMax: Math.round(pc(o.turn, 1)), self: r2(Math.sqrt(o.self.reduce((a, b) => a + b * b, 0) / (o.self.length || 1))), pumps: r2(o.pumps / o.secs * 60), dist: [.05, .5, .95].map(k => r2(pc(o.dist, k))), side: r2(pc(o.sx, .95)), height: [.05, .95].map(k => r2(pc(o.sy, k))), off: r2(o.off / o.n * 100), hidden: r2(o.hid / o.n * 100), veiled: r2(o.veil / o.tried * 100), cuts: r2(o.cut / o.tried * 100), longest: r2(o.longest), inside: Object.fromEntries(Object.entries(o.in).map(([k, v]) => [k, r2(v / o.n * 100)])) });
const join = l => l.reduce((a, b) => { for (const k in a) if (Array.isArray(a[k])) a[k] = a[k].concat(b[k]); else if (k === 'in') for (const q in b.in) a.in[q] = (a.in[q] || 0) + b.in[q]; else a[k] = k === 'longest' ? Math.max(a[k], b[k]) : a[k] + b[k]; return a; }, fresh());
function replay(tapes, rate, o, keep) { const jump = 120 / rate, watching = o && watch(o, 1 / rate); let first = true, was = 0; for (const t of tapes) { first = true; for (let i = 0; i < t.length; i += jump) { FIELDS.forEach((f, k) => { car[f] = t[i][k]; }); input.back = t[i][FIELDS.length]; const last = t[i - jump]; if (last && Math.hypot(t[i][0] - last[0], t[i][1] - last[1]) > .8) first = true; if (first) view.fresh = true; follow(cam, 1 / rate); watching?.(null, first || input.back !== was); was = input.back; if (keep && i % 4 === 0) keep.push([cam.position.x, cam.position.y, cam.position.z, ...cam.quaternion.toArray(), first ? 1 : 0]); first = false; } } input.back = 0; }

export function run({ mode = 0, only, list = rides } = {}) {
  index(); const Q = places(), out = {}, bad = [], ride0 = car.ride; view.mode = mode; view.yaw = view.tilt = 0;
  for (const ride of list) { choose(ride); const parts = [], res = out[ride] = {}, gaps = { 30: [], 60: [] };
    for (const [name, make] of Object.entries(scenes(Q))) { if (only && !only.includes(name)) continue; const tapes = make(), o = fresh(), at = {}; for (const rate of [120, 30, 60]) { const keep = at[rate] = []; replay(tapes, rate, rate === 60 ? o : null, keep); } for (const r of [30, 60]) at[r].forEach((a, i) => { const b = at[120][i]; if (b) gaps[r].push(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])); }); parts.push(o); res[name] = sum(o); }
    const a = res.all = sum(join(parts)); a.like30 = [.5, .99].map(k => r2(pc(gaps[30], k))); a.like60 = [.5, .99].map(k => r2(pc(gaps[60], k)));
    if (mode === 0) for (const [what, v, most] of [['turns by itself on a straight, deg/s', a.self, 1.5], ['acceleration 99%', a.acc99, 60], ['pumps per minute', a.pumps, 8], ['hidden %', a.hidden, 1], ['out of the picture %', a.off, .1], ['beside the middle of the picture, share of half its width', a.side, .1], ['through eaves, awnings, signs %', a.cuts, .3], ['inside something %', Object.values(a.inside).reduce((x, y) => x + y, 0), .3], ['30 against 120 pictures, m', a.like30[1], .6]]) if (v > most) bad.push(`${ride}: ${what} ${v}, at most ${most}`);
  }
  choose(ride0); view.mode = 0; view.fresh = true; return { bad, ...out };
}
export const table = o => { const { bad, ...r } = run(o); return [...Object.entries(r).flatMap(([ride, l]) => Object.entries(l).map(([n, s]) => `${ride.slice(0, 5)} ${n.padEnd(9)}` + Object.entries(s).map(([k, v]) => `${k} ${typeof v === 'object' ? JSON.stringify(v).replace(/"/g, '') : v}`).join('  '))), 'bad: ' + (bad.join('; ') || 'none')].join('\n'); };
// a drive among others, live: how long they stand in the view, and how the camera takes it
export function traffic(secs = 60, list = rides) {
  index(); const out = {}, Q = places(), ride0 = car.ride; view.mode = 0; for (const ride of list) { choose(ride); const o = fresh(), look = watch(o, 1 / 60); let left = secs * 60, k = 0; while (left > 0 && k < 60) { const p = Q.narrow[k++ % Q.narrow.length], h = Math.atan2(p[1][0] - p[0][0], p[0][1] - p[1][1]); put(...p[0], h); fillTraffic(car, 60); view.fresh = true; let at = 1, first = true; for (let i = 0; i < 1200 && left > 0; i++, left--) { while (at < p.length - 1 && Math.hypot(p[at][0] - car.x, p[at][1] - car.z) < 4) at++; const e = wrap(Math.atan2(p[at][0] - car.x, car.z - p[at][1]) - car.h); if (Math.hypot(p[at][0] - car.x, p[at][1] - car.z) < 4) break; keys({ up: car.speed < 5, left: e < -.06, right: e > .06 }); if (i % 420 > 330) keys({ hand: 1 }); updateTraffic(1 / 60, car, 60); drive(1 / 60); follow(cam, 1 / 60); look(agents.concat(...parked.values()).filter(g => Math.hypot(g.x - car.x, g.z - car.z) < 16), first); first = false; } } keys(); out[ride] = sum(o); }
  clearTraffic(); choose(ride0); view.fresh = true; return out;
}
// the same drives for the eye: film(taped('corners', 2)) of tools/film.js shows drive number 2, from second `from` on
export const taped = (name, i = 0, from = 0) => { const t = scenes(places())[name]()[i]; return { at: [t[0][0], t[0][1], t[0][3]], exact: 1, keys: [[0, {}]], set: () => { view.fresh = true; }, each: s => { const f = t[Math.min(t.length - 1, Math.round((from + s) * 120))]; FIELDS.forEach((k, q) => { car[k] = f[q]; }); } }; };
