// Run in the page: (await import('/tools/check_drive.js')).run(). An autopilot follows real streets and reports where driving breaks.
// soak() is the full test before a release (about 3,576 routes, some minutes); passes when `ok` is true.
// "stuck" means the autopilot, which cannot reverse, wedged itself against a wall; "trapped" means backing out did not work either.
import { W, surface, wall, nearestRoad, barangayAt, hash } from '../js/world.js';
import { car, input, place, drive } from '../js/drive.js';
import { AIR } from '../js/light.js';
import { BODY } from '../js/jeepney.js';
import { plan, solids } from '../js/street.js';
// the poles, garden walls and parked vehicles of the whole map, which the page itself only keeps near the player; returns how to take them away again
export function furnish() { const all = []; for (let i = Math.floor(W.x0 / 64); i < (W.x0 + W.bldB.nx * 64) / 64; i++) for (let j = Math.floor(W.z0 / 64); j < (W.z0 + W.bldB.nz * 64) / 64; j++) { const g = plan(i, j); let r; do r = g.next(); while (!r.done); all.push(...r.value.solids); } solids(all, true); return () => solids(all, false); }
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
      const g = surface(car.x, car.z, car.y + 1.2), here = [Math.round(car.x), Math.round(car.z), o.name || 'unnamed']; if (car.y < g - .3) out.sunk.push(here); if (car.y > g + 1.2 && !car.air) out.floating.push([...here, +(car.y - g).toFixed(1)]); if (wall(car.x, car.z).d < -.2) out.inWall.push(here); if (car.road && car.road.d > car.road.way.hw + 2 || !car.road) out.offRoad++;
      slow = Math.abs(car.speed) < .6 ? slow + 1 : 0; if (slow > 90) { out.stuck.push([Math.round(car.x), Math.round(car.z), nearestRoad(car.x, car.z)?.way.name || 'unnamed', +wall(car.x, car.z).d.toFixed(1), +(nearestRoad(car.x, car.z, 60, 6)?.d ?? 99).toFixed(1), at + '/' + path.length, +car.speed.toFixed(2)]); const X = car.x, Z = car.z; Object.assign(input, { up: 0, down: 1, left: 0, right: 0 }); for (let q = 0; q < 75; q++) drive(1 / 30); if (Math.hypot(car.x - X, car.z - Z) < 2) out.trapped.push([Math.round(X), Math.round(Z)]); break; }
    }
  }
  for (const k in input) input[k] = 0; const brief = a => ({ n: a.length, first: a.filter((v, i) => !i || Math.hypot(v[0] - a[i - 1][0], v[1] - a[i - 1][1]) > 30).slice(0, 14) });
  return { ...out, km: +out.km.toFixed(1), fastest: Math.round(out.fastest * 3.6) + ' km/h', offRoad: (out.offRoad / out.steps * 100).toFixed(1) + '%', stuck: brief(out.stuck), trapped: brief(out.trapped), sunk: brief(out.sunk), floating: brief(out.floating), inWall: brief(out.inWall) };
}
// how deep the bumpers go into a wall when somebody holds the pedal down with any lock: [front, rear] in metres
function bumpers(tries) {
  const ways = W.ways.filter(o => o.c < 7 && o.len > 40 && barangayAt(o.p[0], o.p[1])), deep = [0, 0];
  for (let n = 0; n < tries; n++) {
    const o = ways[Math.floor(hash(n, 8) * ways.length)], back = n & 1, turn = (n >> 1) % 3; place(o.p[0], o.p[1], hash(n, 9) * 6.28); Object.assign(input, { up: back ? 0 : 1, down: back ? 1 : 0, left: turn === 1 ? 1 : 0, right: turn === 2 ? 1 : 0, hand: 0 });
    for (let f = 0; f < 480; f++) { drive(1 / 60); const s = Math.sin(car.h), c = Math.cos(car.h); [[BODY.front, 0], [-BODY.back, 1]].forEach(([e, i]) => { for (let u = -.84; u < .9; u += .28) deep[i] = Math.max(deep[i], -wall(car.x + s * e + c * u, car.z - c * e + s * u).d); }); }
  }
  for (const k in input) input[k] = 0; return deep.map(d => +d.toFixed(2));
}
// random keys held for a minute from random streets, then an attempt to drive away
function monkey(tries) {
  const ways = W.ways.filter(o => o.c < 7 && o.len > 40), t = { minutes: tries, sunk: 0, inWall: 0, nan: 0, trapped: 0, fastest: 0 };
  for (let n = 0; n < tries; n++) {
    const o = ways[Math.floor(hash(n, 77) * ways.length)]; place(o.p[0], o.p[1]);
    for (let k = 0; k < 60; k++) { for (const [q, p] of [['up', .75], ['down', .2], ['left', .3], ['right', .3], ['hand', .12]]) input[q] = hash(n * 61 + k, q.length * 7 + q.charCodeAt(0)) < p ? 1 : 0; for (let f = 0; f < 60; f++) { drive(1 / 60); if (car.y < surface(car.x, car.z, car.y + 1.2) - .3) t.sunk++; if (wall(car.x, car.z).d < -.2) t.inWall++; if (!(car.x + car.y + car.z + car.h + car.pitch + car.roll > -1e9)) t.nan++; t.fastest = Math.max(t.fastest, Math.abs(car.speed) * 3.6); } }
    const X = car.x, Z = car.z; let out = false; for (const p of [{ down: 1 }, { up: 1 }, { down: 1, left: 1 }, { up: 1, right: 1 }, { down: 1, right: 1 }, { up: 1, left: 1 }]) { for (const q in input) input[q] = p[q] || 0; for (let f = 0; f < 180; f++) drive(1 / 60); if (Math.hypot(car.x - X, car.z - Z) > 4) { out = true; break; } } if (!out) t.trapped++;
  }
  for (const k in input) input[k] = 0; t.fastest = Math.round(t.fastest); return t;
}
function cost(tries = 200) {                             // one 60 Hz frame of driving, nothing else; the middle of many tries because other programs get in the way
  const ways = W.ways.filter(o => o.c < 7 && o.len > 40), all = []; for (let n = 0; n < tries; n++) { const o = ways[Math.floor(hash(n, 31) * ways.length)]; place(o.p[0], o.p[1]); input.up = 1; input.left = n % 3 ? 0 : 1; const t0 = performance.now(); for (let f = 0; f < 120; f++) drive(1 / 60); all.push((performance.now() - t0) / 120); }
  input.up = input.left = 0; return +all.sort((a, b) => a - b)[tries >> 1].toFixed(4);
}
export function soak(seeds = 6, routes = 150) {
  const clear = furnish();
  const rain = AIR.uWet.value, out = { runs: [], routes: 0, sunk: 0, inWall: 0, nan: 0, trapped: 0, stuck: 0, floating: 0 };
  for (const wet of [0, 1]) for (const top of [7, 16]) { AIR.uWet.value = wet; const t = { wet, top, km: 0, stuck: 0, trapped: 0, where: [] }; for (let s = 1; s <= seeds; s++) { const r = run(routes, 40, s, top); out.routes += r.routes; out.nan += r.nan; for (const k of ['sunk', 'inWall', 'trapped', 'stuck', 'floating']) out[k] += r[k].n; t.km += r.km; t.stuck += r.stuck.n; t.trapped += r.trapped.n; t.where.push(...r.trapped.first); } t.km = Math.round(t.km); out.runs.push(t); }
  out.msPerFrame = cost(); AIR.uWet.value = 0; out.bumpers = bumpers(300); AIR.uWet.value = .5; out.monkey = monkey(seeds * 10); AIR.uWet.value = rain; clear();
  const m = out.monkey; out.ok = !(out.sunk + out.inWall + out.nan + m.sunk + m.inWall + m.nan) && out.trapped <= 2 && Math.max(...out.bumpers) <= .15 && out.msPerFrame <= .05; return out;
}
