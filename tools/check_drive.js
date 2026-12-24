// Run in the page: (await import('/tools/check_drive.js')).run(). An autopilot follows real streets and reports where driving breaks.
// "stuck" means the autopilot, which cannot reverse, wedged itself against a wall; "trapped" means backing out did not work either.
import { W, surface, wall, nearestRoad, barangayAt, hash } from '../js/world.js';
import { car, input, place, drive } from '../js/drive.js';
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
      const g = surface(car.x, car.z, car.y + 1.2), here = [Math.round(car.x), Math.round(car.z), o.name || 'unnamed']; if (car.y < g - .3) out.sunk.push(here); if (car.y > g + 1.2) out.floating.push([...here, +(car.y - g).toFixed(1)]); if (wall(car.x, car.z).d < -.2) out.inWall.push(here); if (car.road && car.road.d > car.road.way.hw + 2 || !car.road) out.offRoad++;
      slow = Math.abs(car.speed) < .6 ? slow + 1 : 0; if (slow > 90) { out.stuck.push([Math.round(car.x), Math.round(car.z), nearestRoad(car.x, car.z)?.way.name || 'unnamed', +wall(car.x, car.z).d.toFixed(1), +(nearestRoad(car.x, car.z, 60, 6)?.d ?? 99).toFixed(1), at + '/' + path.length, +car.speed.toFixed(2)]); const X = car.x, Z = car.z; Object.assign(input, { up: 0, down: 1, left: 0, right: 0 }); for (let q = 0; q < 75; q++) drive(1 / 30); if (Math.hypot(car.x - X, car.z - Z) < 2) out.trapped.push([Math.round(X), Math.round(Z)]); break; }
    }
  }
  for (const k in input) input[k] = 0; const brief = a => ({ n: a.length, first: a.filter((v, i) => !i || Math.hypot(v[0] - a[i - 1][0], v[1] - a[i - 1][1]) > 30).slice(0, 14) });
  return { ...out, km: +out.km.toFixed(1), fastest: Math.round(out.fastest * 3.6) + ' km/h', offRoad: (out.offRoad / out.steps * 100).toFixed(1) + '%', stuck: brief(out.stuck), trapped: brief(out.trapped), sunk: brief(out.sunk), floating: brief(out.floating), inWall: brief(out.inWall) };
}
