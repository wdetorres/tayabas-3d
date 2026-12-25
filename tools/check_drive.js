// Run in the page, with the vehicle that is chosen there: (await import('/tools/check_drive.js')).run(). An autopilot follows real streets and reports where driving breaks.
// soak() is the full test before a release (about 3,576 routes, some minutes); passes when `ok` is true.
// "stuck" means the autopilot, which cannot reverse, wedged itself against a wall; "trapped" means backing out did not work either.
import { W, surface, wall, nearestRoad, barangayAt, hash } from '../js/world.js';
import { car, input, place, drive } from '../js/drive.js';
import { AIR } from '../js/light.js';
import { plan, solids, lightNear } from '../js/street.js';
import { parked, updateTraffic } from '../js/traffic.js';
// the poles, garden walls and parked vehicles of the whole map, which the page itself only keeps near the player; returns how to take them away again
export function furnish() { const all = []; for (let i = Math.floor(W.x0 / 64); i < (W.x0 + W.bldB.nx * 64) / 64; i++) for (let j = Math.floor(W.z0 / 64); j < (W.z0 + W.bldB.nz * 64) / 64; j++) { const g = plan(i, j); let r; do r = g.next(); while (!r.done); all.push(...r.value.solids.filter(q => !q.soft)); } solids(all, true); return () => solids(all, false); }
import { props } from '../js/props.js';
import { people } from '../js/people.js';
export function run(routes = 150, seconds = 40, seed = 1, top = 7) {
  const joins = new Map(); for (const o of W.ways) if (o.c < 7) for (let i = 0; i < o.p.length; i += 3) { const k = W.key(o.p[i], o.p[i + 1]); (joins.get(k) || joins.set(k, []).get(k)).push([o, i / 3]); }
  const town = W.ways.filter(o => o.c < 7 && o.len > 40 && barangayAt(o.p[0], o.p[1])), out = { routes: 0, km: 0, stuck: [], trapped: [], sunk: [], floating: [], inWall: [], nan: 0, fastest: 0, offRoad: 0, steps: 0 };
  for (let n = 0; n < routes; n++) {
    let o = town[Math.floor(hash(n, seed) * town.length)], dir = 1, i = 0; const path = [];          // a random drive that keeps choosing the next street
    for (let g = 0; g < 400 && path.length < 260; g++) { path.push([o.p[i * 3], o.p[i * 3 + 1], o.hw]); const j = i + dir, end = j < 0 || j * 3 >= o.p.length; const opts = joins.get(W.key(o.p[i * 3], o.p[i * 3 + 1])).filter(([q]) => q !== o); if (opts.length && (end || hash(n * 97 + g, seed) < .25)) { const [q, k] = opts[Math.floor(hash(g, n) * opts.length)]; o = q; dir = k === 0 ? 1 : (k + 1) * 3 >= q.p.length ? -1 : hash(g, 3) < .5 ? 1 : -1; i = k + dir; if (i < 0 || i * 3 >= o.p.length) break; } else if (end) break; else i = j; }
    if (path.length < 4) continue; place(path[0][0], path[0][1], Math.atan2(path[1][0] - path[0][0], -(path[1][1] - path[0][1]))); car.h = Math.atan2(path[1][0] - path[0][0], -(path[1][1] - path[0][1])); out.routes++; let at = 0, slow = 0, x0 = car.x, z0 = car.z;
    for (let t = 0; t < seconds * 30; t++) {
      while (at < path.length - 1 && Math.hypot(path[at][0] - car.x, path[at][1] - car.z) < 3.4 + Math.abs(car.speed) * .3) at++; if (at >= path.length - 1) break;
      const a = Math.atan2(path[at][0] - car.x, -(path[at][1] - car.z)) - car.h, e = Math.atan2(Math.sin(a), Math.cos(a)), aim = Math.max(2, top / (1 + Math.abs(e) * 5)); input.left = e < 0 ? Math.min(1, -e * 3) : 0; input.right = e > 0 ? Math.min(1, e * 3) : 0; input.up = car.speed < aim ? 1 : 0; input.down = car.speed > aim + 3 ? 1 : 0;
      drive(1 / 30); out.steps++; out.km += Math.abs(car.speed) / 30000; out.fastest = Math.max(out.fastest, car.speed); if (!(car.x + car.z + car.y + car.speed + car.h > -1e9)) { out.nan++; break; }
      const g = surface(car.x, car.z, car.y + 1.2), here = [Math.round(car.x), Math.round(car.z), o.name || 'unnamed']; if (car.y < g - .3) out.sunk.push(here); if (car.y > g + 1.2 && !car.air) out.floating.push([...here, +(car.y - g).toFixed(1)]); if (wall(car.x, car.z, 'hard').d < -.2) out.inWall.push(here); if (car.road && car.road.d > car.road.way.hw + 2 || !car.road) out.offRoad++;
      slow = Math.abs(car.speed) < .6 ? slow + 1 : 0; if (slow > 90) { out.stuck.push([Math.round(car.x), Math.round(car.z), nearestRoad(car.x, car.z)?.way.name || 'unnamed', +wall(car.x, car.z).d.toFixed(1), +(nearestRoad(car.x, car.z, 60, 6)?.d ?? 99).toFixed(1), at + '/' + path.length, +car.speed.toFixed(2)]); const X = car.x, Z = car.z; Object.assign(input, { up: 0, down: 1, left: 0, right: 0 }); for (let q = 0; q < 75; q++) drive(1 / 30); if (Math.hypot(car.x - X, car.z - Z) < 2) out.trapped.push([Math.round(X), Math.round(Z)]); break; }
    }
  }
  for (const k in input) input[k] = 0; const brief = a => ({ n: a.length, first: a.filter((v, i) => !i || Math.hypot(v[0] - a[i - 1][0], v[1] - a[i - 1][1]) > 30).slice(0, 14) });
  return { ...out, km: +out.km.toFixed(1), fastest: Math.round(out.fastest * 3.6) + ' km/h', offRoad: (out.offRoad / out.steps * 100).toFixed(1) + '%', stuck: brief(out.stuck), trapped: brief(out.trapped), sunk: brief(out.sunk), floating: brief(out.floating), inWall: brief(out.inWall) };
}
// the narrowest streets of the centre, both ways, with keys that are only on or off, as on a keyboard: compare the vehicles with it
export function lanes(count = 24, top = 6.5, reach = 700) {
  const free = o => { const d = []; for (let i = 3; i < o.p.length; i += 3) { const x = o.p[i - 3], z = o.p[i - 2], X = o.p[i] - x, Z = o.p[i + 1] - z, n = Math.ceil(Math.hypot(X, Z) / 2); for (let k = 0; k <= n; k++) d.push(wall(x + X * k / n, z + Z * k / n, 'hard').d); } return Math.min(...d); };
  const list = W.ways.filter(o => o.c < 7 && !o.bridge && o.len > 60 && o.len < 400 && Math.hypot(o.p[0], o.p[1]) < reach).map(o => [free(o), o]).filter(q => q[0] > 1).sort((a, b) => a[0] - b[0]).slice(0, count), out = { streets: list.length, metres: 0, seconds: 0, stuck: 0, touches: 0, touching: 0, width: list.length && [list[0][0] * 2, list.at(-1)[0] * 2].map(v => +v.toFixed(1)) };
  for (const [, o] of list) for (const dir of [1, -1]) {
    const path = []; for (let i = 0; i < o.p.length; i += 3) path.push([o.p[i], o.p[i + 1]]); if (dir < 0) path.reverse(); const h = Math.atan2(path[1][0] - path[0][0], path[0][1] - path[1][1]); place(...path[0], h); Object.assign(car, { x: path[0][0], z: path[0][1], h }); let at = 1, still = 0, was = false, side = 0;
    for (let t = 0; t < 120 * 60; t++) {
      const [x0, z0] = path[at - 1], [x1, z1] = path[at], L = Math.hypot(x1 - x0, z1 - z0) || 1, u = ((car.x - x0) * (x1 - x0) + (car.z - z0) * (z1 - z0)) / L; if (u > L - .5) { if (++at >= path.length) break; continue; }
      let far = u + 2 + Math.abs(car.speed) * .55, k = at, a = path[k - 1], b = path[k], l = L; while (far > l && k < path.length - 1) { far -= l; k++; a = path[k - 1]; b = path[k]; l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; } const r = Math.min(1, far / l), e = Math.atan2(a[0] + (b[0] - a[0]) * r - car.x, car.z - a[1] - (b[1] - a[1]) * r) - car.h, turn = Math.atan2(Math.sin(e), Math.cos(e)), v = Math.max(2, top / (1 + Math.abs(turn) * 3));
      side = Math.abs(turn) > (side ? .02 : .06) ? Math.sign(turn) : 0; Object.assign(input, { left: side < 0 ? 1 : 0, right: side > 0 ? 1 : 0, up: car.speed < v ? 1 : 0, down: car.speed > v + 1.5 ? 1 : 0, hand: 0 }); drive(1 / 60); out.seconds += 1 / 60; out.metres += Math.abs(car.speed) / 60;
      const rubs = car.scrape > .05 || car.bump > .2; if (rubs && !was) out.touches++; if (rubs) out.touching += 1 / 60; was = rubs; still = Math.abs(car.speed) < .5 ? still + 1 : 0; if (still > 180) { out.stuck++; break; }
    }
  }
  for (const k in input) input[k] = 0; for (const k of ['metres', 'seconds', 'touching']) out[k] = Math.round(out[k]); out.kmh = +(out.metres / out.seconds * 3.6).toFixed(1); return out;
}
// how deep the bumpers go into a wall when somebody holds the pedal down with any lock: [front, rear] in metres
export function bumpers(tries) {
  const ways = W.ways.filter(o => o.c < 7 && o.len > 40 && barangayAt(o.p[0], o.p[1])), deep = [0, 0];
  for (let n = 0; n < tries; n++) {
    const o = ways[Math.floor(hash(n, 8) * ways.length)], back = n & 1, turn = (n >> 1) % 3; place(o.p[0], o.p[1], hash(n, 9) * 6.28); Object.assign(input, { up: back ? 0 : 1, down: back ? 1 : 0, left: turn === 1 ? 1 : 0, right: turn === 2 ? 1 : 0, hand: 0 });
    for (let f = 0; f < 480; f++) { drive(1 / 60); const s = Math.sin(car.h), c = Math.cos(car.h); const { front, back, half } = car.size; [[front, 0], [-back, 1]].forEach(([e, i]) => { for (let q = -3; q < 4; q++) { const u = q * half * .31; deep[i] = Math.max(deep[i], -wall(car.x + s * e + c * u, car.z - c * e + s * u, 'hard').d); } }); }
  }
  for (const k in input) input[k] = 0; return deep.map(d => +d.toFixed(2));
}
// random keys held for a minute from random streets, then an attempt to drive away
function monkey(tries) {
  const ways = W.ways.filter(o => o.c < 7 && o.len > 40), t = { minutes: tries, sunk: 0, inWall: 0, nan: 0, trapped: 0, fastest: 0 };
  for (let n = 0; n < tries; n++) {
    const o = ways[Math.floor(hash(n, 77) * ways.length)]; place(o.p[0], o.p[1]);
    for (let k = 0; k < 60; k++) { for (const [q, p] of [['up', .75], ['down', .2], ['left', .3], ['right', .3], ['hand', .12]]) input[q] = hash(n * 61 + k, q.length * 7 + q.charCodeAt(0)) < p ? 1 : 0; for (let f = 0; f < 60; f++) { drive(1 / 60); if (car.y < surface(car.x, car.z, car.y + 1.2) - .3) t.sunk++; if (wall(car.x, car.z, 'hard').d < -.2) t.inWall++; if (!(car.x + car.y + car.z + car.h + car.pitch + car.roll > -1e9)) t.nan++; t.fastest = Math.max(t.fastest, Math.abs(car.speed) * 3.6); } }
    const X = car.x, Z = car.z; let out = false; for (const p of [{ down: 1 }, { up: 1 }, { down: 1, left: 1 }, { up: 1, right: 1 }, { down: 1, right: 1 }, { up: 1, left: 1 }]) { for (const q in input) input[q] = p[q] || 0; for (let f = 0; f < 180; f++) drive(1 / 60); if (Math.hypot(car.x - X, car.z - Z) > 4) { out = true; break; } } if (!out) t.trapped++;
  }
  for (const k in input) input[k] = 0; t.fastest = Math.round(t.fastest); return t;
}
function cost(tries = 200) {                             // one 60 Hz frame of driving, nothing else; the middle of many tries because other programs get in the way
  const ways = W.ways.filter(o => o.c < 7 && o.len > 40), all = []; for (let n = 0; n < tries; n++) { const o = ways[Math.floor(hash(n, 31) * ways.length)]; place(o.p[0], o.p[1]); input.up = 1; input.left = n % 3 ? 0 : 1; const t0 = performance.now(); for (let f = 0; f < 120; f++) drive(1 / 60); all.push((performance.now() - t0) / 120); }
  input.up = input.left = 0; return +all.sort((a, b) => a - b)[tries >> 1].toFixed(4);
}
// drives into the light things in front of the shops: how far they end up from their place, how close they come to anybody, whether they lie still
export function knocks(speed = 9, spots = [[57, -127], [6, -172], [330, 13], [120, -60], [-60, -150]]) {
  const far = [], out = { knocked: 0, awake: 0, inWall: 0, onSomebody: 0 };
  for (const [X, Z] of spots) { place(X, Z); for (let i = 0; i < 90; i++) drive(1 / 60); for (const p of props.near().slice(0, 14)) {
    place(X, Z); for (let i = 0; i < 40; i++) drive(1 / 60); const o = p.slot, r = nearestRoad(p.x, p.z, 12, 7); if (!o || !r) continue; const h = Math.atan2(r.dx, -r.dz), s = Math.sin(h), c = Math.cos(h), w = wall(p.x, p.z), x = p.x + w.nx * .8 - s * 6, z = p.z + w.nz * .8 + c * 6; if (wall(x, z).d < 1 || wall(x + s * 3, z - c * 3).d < 1) continue;
    Object.assign(car, { x, z, h, y: surface(x, z), vx: s * speed, vz: -c * speed, vy: 0, w: 0 }); input.up = .5; for (let i = 0; i < 270; i++) { if (i === 60) { input.up = 0; input.down = 1; } drive(1 / 60); if (car.speed < .3) input.down = 0; if (o.t >= 0 && o.at === p) for (const q of people.list) if (Math.hypot(q.x - o.x, q.z - o.z) < .3) out.onSomebody++; }
    input.up = input.down = 0; if (o.t < 0 || o.at !== p) continue; out.knocked++; far.push(Math.hypot(o.x - p.x, o.z - p.z)); if (o.t < 90) out.awake++; if (wall(o.x, o.z).d < 0) out.inWall++;
  } }
  far.sort((a, b) => a - b); return { ...out, middle: +(far[far.length >> 1] || 0).toFixed(1), farthest: +(far.at(-1) || 0).toFixed(1) };
}
// drives at the things of the street layer and at parked vehicles around the player: each must give way. Run it some seconds after the page has loaded
export function scatter(speed = 8) {
  const X0 = car.x, Z0 = car.z, { front, back, half, mass } = car.size, all = []; for (const [i, j] of [[-30, -30], [30, -30], [-30, 30], [30, 30], [0, 0]]) for (const p of lightNear(X0 + i, Z0 + j)) for (const q of p.c.loose) if (!all.includes(q)) all.push(q); const out = { light: 0, stayed: [], parked: 0, stoppedBy: [], inWall: 0 };
  const run = (x, z, r0) => { const r = nearestRoad(x, z, 12, 7), w = wall(x, z, false); if (!r) return 0; const h = Math.atan2(r.dx, -r.dz), s = Math.sin(h), c = Math.cos(h), k = Math.max(.35, half + .2 - w.d), X = x + w.nx * k, Z = z + w.nz * k; for (let u = -9; u < 5; u++) for (const e of [-half, 0, half]) if (wall(X + s * u + c * e, Z - c * u + s * e, 'hard').d < .1) return 0; const X1 = X - s * 5.5, Z1 = Z + c * 5.5; if ([...parked.values()].flat().some(g => Math.hypot(g.x - X1, g.z - Z1) < 4.5)) return 0; Object.assign(car, { x: X - s * 5.5, z: Z + c * 5.5, h, vx: s * speed, vz: -c * speed, vy: 0, w: 0, y: surface(X - s * 5.5, Z + c * 5.5) }); input.up = .6; let lost = 0, met = false; for (let i = 0; i < 50; i++) { drive(1 / 60); const v = Math.hypot(car.vx, car.vz), S = Math.sin(car.h), K = Math.cos(car.h), f = (x - car.x) * S - (z - car.z) * K, l = (x - car.x) * K + (z - car.z) * S; met ||= f < front - .1 && f > .1 - back && Math.abs(l) < half - .05 + r0; updateTraffic(1 / 60, car, 0); lost += v - Math.hypot(car.vx, car.vz); } input.up = 0; return met && [lost / speed]; };       // only what the vehicle itself cost: a pole behind it may stop it
  for (const p of all) { if (p.gone || Math.hypot(p.x - X0, p.z - Z0) > 60) continue; if (!run(p.x, p.z, 0)) continue; out.light++; if (!p.gone) out.stayed.push([p.kin, Math.round(p.x), Math.round(p.z)]); }
  for (const g of [...parked.values()].flat()) { if (Math.hypot(g.x - X0, g.z - Z0) > 60) continue; const at = [Math.round(g.x), Math.round(g.z)], low = run(g.x, g.z, .3); if (!low) continue; out.parked++; if (low[0] > Math.max(g.kind.mass < 700 ? .4 : .9, 1.1 * g.kind.mass / (g.kind.mass + mass) + .15)) out.stoppedBy.push([g.kind.name, +low[0].toFixed(2), ...at, +wall(g.x, g.z, 'hard').d.toFixed(2)]); if (wall(g.x, g.z, false).d < 0) out.inWall++; }
  place(X0, Z0); return out;
}
export function soak(seeds = 6, routes = 150) {
  const clear = furnish();
  const rain = AIR.uWet.value, out = { runs: [], routes: 0, sunk: 0, inWall: 0, nan: 0, trapped: 0, stuck: 0, floating: 0 };
  for (const wet of [0, 1]) for (const top of [7, 16]) { AIR.uWet.value = wet; const t = { wet, top, km: 0, stuck: 0, trapped: 0, where: [] }; for (let s = 1; s <= seeds; s++) { const r = run(routes, 40, s, top); out.routes += r.routes; out.nan += r.nan; for (const k of ['sunk', 'inWall', 'trapped', 'stuck', 'floating']) out[k] += r[k].n; t.km += r.km; t.stuck += r.stuck.n; t.trapped += r.trapped.n; t.where.push(...r.trapped.first); (out.walls ||= []).push(...r.inWall.first); } t.km = Math.round(t.km); out.runs.push(t); }
  out.msPerFrame = cost(); AIR.uWet.value = 0; out.bumpers = bumpers(300); AIR.uWet.value = .5; out.monkey = monkey(seeds * 10); AIR.uWet.value = rain; clear();
  const m = out.monkey; out.ok = !(out.sunk + out.inWall + out.nan + m.sunk + m.inWall + m.nan) && out.trapped <= 2 && Math.max(...out.bumpers) <= .15 && out.msPerFrame <= .05; return out;
}
