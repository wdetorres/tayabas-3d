// Runs in the page: drives EVERY street of the town centre and the barangays beside it, both ways, with poles, parked vehicles and garden walls in place. A street fails when the autopilot is stuck, rubs along a wall or meets a step.
//   node tools/shot.mjs out views=town time=0 q=low limit=200 "eval=return (await import('/tools/check_town.js')).run(0, 3)"
// run(part, parts): only every n-th street, to share the work between browsers.
import { W, surface, wall, street, barangayAt, nearestRoad } from '../js/world.js';
import { car, input, place, drive, choose } from '../js/drive.js';
import { furnish } from './check_drive.js';
import { ZONE } from '../js/pasada.js';
const town = (x, z) => ZONE.test(W.barangays[barangayAt(x, z) - 1]?.name || ''), near = (x, z, r = 350) => { for (let a = 0; a < 6.28; a += .52) if (town(x + Math.sin(a) * r, z + Math.cos(a) * r)) return true; return town(x, z); };
export const ways = () => W.ways.filter(o => o.c < 8 && street(o) && o.len > 12 && near(o.p[Math.floor(o.p.length / 6) * 3], o.p[Math.floor(o.p.length / 6) * 3 + 1]));
const points = o => { const q = []; for (let i = 0; i < o.p.length; i += 3) q.push([o.p[i], o.p[i + 1]]); return q; };
function go(path, top, seconds) {                            // the autopilot along a line of points
  const h = Math.atan2(path[1][0] - path[0][0], path[0][1] - path[1][1]), out = { km: 0, rub: 0, first: null, stuck: null }; place(...path[0], h); Object.assign(car, { x: path[0][0], z: path[0][1], h, vx: 0, vz: 0, w: 0 }); let at = 1, still = 0;
  for (let t = 0; t < 60 * seconds; t++) {
    const [x0, z0] = path[at - 1], [x1, z1] = path[at], L = Math.hypot(x1 - x0, z1 - z0) || 1, u = ((car.x - x0) * (x1 - x0) + (car.z - z0) * (z1 - z0)) / L; if (u > L - 1) { if (++at >= path.length) break; continue; }
    let far = u + 2 + Math.abs(car.speed) * .55, k = at, a = path[k - 1], b = path[k], l = L; while (far > l && k < path.length - 1) { far -= l; k++; a = path[k - 1]; b = path[k]; l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; } const r = Math.min(1, far / l), e = Math.atan2(a[0] + (b[0] - a[0]) * r - car.x, car.z - a[1] - (b[1] - a[1]) * r) - car.h, turn = Math.atan2(Math.sin(e), Math.cos(e)), v = Math.max(2, top / (1 + Math.abs(turn) * 3));
    Object.assign(input, { left: turn < 0 ? Math.min(1, -turn * 3) : 0, right: turn > 0 ? Math.min(1, turn * 3) : 0, up: car.speed < v ? 1 : 0, down: car.speed > v + 1.5 ? 1 : 0, hand: 0 }); drive(1 / 60); out.km += Math.abs(car.speed) / 60000;
    if (car.scrape > .05 || car.bump > .2) { out.rub++; out.first ||= [car.x | 0, car.z | 0]; } still = Math.abs(car.speed) < .4 ? still + 1 : 0; if (still > 150) { out.stuck = [car.x | 0, car.z | 0, at + '/' + path.length, +wall(car.x, car.z).d.toFixed(2)]; break; }
  }
  return out;
}
// every turn from one street into another at every junction, and ends of streets that stop just short of another street or hang on nothing
export function turns(part = 0, parts = 1, ride = 'tricycle', top = 6) {
  const all = ways(), ids = new Set(all.map(o => o.id)), joins = new Map(), out = { junctions: 0, turns: 0, stuck: [], rubs: [], gaps: [], alone: [] }, undo = furnish(); choose(ride);
  for (const o of W.ways) if (o.c < 8 && street(o)) for (let i = 0; i < o.p.length; i += 3) { const k = W.key(o.p[i], o.p[i + 1]); (joins.get(k) || joins.set(k, []).get(k)).push([o, i / 3]); }
  const arm = (o, i, d) => { const q = [[o.p[i * 3], o.p[i * 3 + 1]]]; let L = 0; for (let j = i + d; j >= 0 && j * 3 < o.p.length && L < 14; j += d) { const e = [o.p[j * 3], o.p[j * 3 + 1]]; L += Math.hypot(e[0] - q.at(-1)[0], e[1] - q.at(-1)[1]); q.push(e); } return L > 4 ? q : null; };
  let n = 0; for (const [, list] of joins) {
    if (!list.some(([o]) => ids.has(o.id))) continue; const arms = list.flatMap(([o, i]) => [[o, arm(o, i, 1)], [o, arm(o, i, -1)]]).filter(a => a[1]); if (arms.length < 3 || n++ % parts !== part) continue; out.junctions++;
    for (const [o, a] of arms) for (const [q, b] of arms) if (a !== b) { const d = Math.atan2(a[1][0] - a[0][0], a[1][1] - a[0][1]) - Math.atan2(b[1][0] - b[0][0], b[1][1] - b[0][1]); if (Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < .6) continue; const r = go([...a.slice(1).reverse(), ...b], top, 25); out.turns++; const id = [o.id, q.id, q.name || o.name || '', a[0][0] | 0, a[0][1] | 0]; if (r.stuck) out.stuck.push([...id, ...r.stuck]); else if (r.rub > 6) out.rubs.push([...id, r.rub, ...r.first]); }
  }
  if (!part) {
    const key = (o, e) => e ? W.key(o.p.at(-3), o.p.at(-2)) : W.key(o.p[0], o.p[1]); for (const o of all) for (const e of [0, 1]) { if (joins.get(key(o, e)).length > 1) continue; const x = e ? o.p.at(-3) : o.p[0], z = e ? o.p.at(-2) : o.p[1], r = nearestRoad(x, z, 14, 7, q => q.id !== o.id); if (r && !points(o).some(([a, b]) => joins.get(W.key(a, b)).some(([q]) => q.id === r.way.id))) out.gaps.push([o.id, o.name || '', o.c, Math.round(o.len), x | 0, z | 0, 'to', r.way.id, +r.d.toFixed(1)]); }
    const seen = new Set(), todo = [nearestRoad(0, 0, 200).way]; seen.add(todo[0].id); while (todo.length) { const o = todo.pop(); for (let i = 0; i < o.p.length; i += 3) for (const [q] of joins.get(W.key(o.p[i], o.p[i + 1])) || []) if (!seen.has(q.id)) { seen.add(q.id); todo.push(q); } } for (const o of all) if (!seen.has(o.id)) out.alone.push([o.id, o.name || '', o.c, Math.round(o.len), o.p[0] | 0, o.p[1] | 0]);
  }
  undo(); for (const k in input) input[k] = 0; return out;
}
export function run(part = 0, parts = 1, ride = 'tricycle', top = 6.5) {
  const all = ways(), list = all.filter((_, i) => i % parts === part), out = { streets: list.length, km: 0, stuck: [], rubs: [], steps: [], tight: [] }; choose(ride); const undo = furnish();
  for (const o of list) {
    let free = 99, spot = null; for (let i = 3; i < o.p.length; i += 3) { const x = o.p[i - 3], z = o.p[i - 2], X = o.p[i] - x, Z = o.p[i + 1] - z, n = Math.max(1, Math.ceil(Math.hypot(X, Z))); let y0 = null; for (let k = 0; k <= n; k++) { const q = x + X * k / n, r = z + Z * k / n, d = wall(q, r).d, y = surface(q, r, o.p[i - 1] + 2); if (d < free) { free = d; spot = [q | 0, r | 0]; } if (y0 !== null && Math.abs(y - y0) > .45) out.steps.push([o.id, q | 0, r | 0, +(y - y0).toFixed(2)]); y0 = y; } }
    const id = [o.id, o.name || W.barangays[barangayAt(o.p[0], o.p[1]) - 1]?.name || '', o.c, Math.round(o.len)]; if (free < 1.15) out.tight.push([...id, +free.toFixed(2), ...spot]);
    for (const dir of [1, -1]) {
      const path = points(o); if (dir < 0) path.reverse(); const r = go(path, top, 20 + o.len / 1.5); out.km += r.km; if (r.stuck) out.stuck.push([...id, dir, ...r.stuck]); if (r.rub > 6) out.rubs.push([...id, dir, r.rub, ...r.first]);
    }
  }
  undo(); for (const k in input) input[k] = 0; out.km = +out.km.toFixed(1); return out;
}
