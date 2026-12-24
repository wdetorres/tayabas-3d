// node tools/check_traffic.mjs : ten minutes of traffic in three places, then a player parked in the lane. Fails on jams, overlaps, bad numbers or cars driving into the player.
import fs from 'fs'; import assert from 'assert';
import * as M from '../js/world.js'; import * as T from '../js/traffic.js';
const D = {}; for (const f of ['terrain', 'roads', 'rivers', 'buildings', 'footprints', 'barangays', 'grid-barangay', 'grid-cover']) D[f] = JSON.parse(fs.readFileSync(new URL(`../data/${f}.json`, import.meta.url)));
const W = M.build(D); let t0 = performance.now(); T.initTraffic(); console.log('lanes built in', Math.round(performance.now() - t0), 'ms');
const away = (x, z) => ({ x, z, h: 0, vx: 0, vz: 0, speed: 0 }), dt = 1 / 30;
for (const [place, x, z] of [['plaza', 0, 0], ['Calumpang', -3200, 7300], ['rural', 3986, 2045]]) {
  const real = away(x, z), n = T.wanted(real, false, 1); T.fillTraffic(real, n); let jam = 0, seen = 0, over = 0, speed = 0, worst = 0, cost = 0, bad = 0;
  for (let k = 0; k < 30 * 600; k++) {
    real.x = x; real.z = z; const a = performance.now(); T.updateTraffic(dt, real, n); const c = performance.now() - a; cost += c; worst = Math.max(worst, c);
    if (k % 30 === 0) for (const g of T.agents) { seen++; speed += g.v; if (g.wait > 15) jam++; if (!Number.isFinite(g.sx + g.sz + g.sh + g.y)) bad++; for (const h of T.agents) if (h !== g && Math.hypot(h.x - g.x, h.z - g.z) < Math.min(g.len, h.len) * .45) over++; }
  }
  console.log(place, { wanted: n, running: T.agents.length, kmh: +(speed / seen * 3.6).toFixed(1), waiting: (100 * jam / seen).toFixed(1) + '%', overlapping: (100 * over / seen).toFixed(2) + '%', msPerFrame: +(cost / 18000).toFixed(3), worstMs: +worst.toFixed(1), bad });
  assert(!bad && T.agents.length >= n * .7 && jam / seen < .1 && over / seen < .03 && cost / 18000 < .6);
}
// a parked player: traffic must queue behind, not drive through
let hit = 0, frames = 0, stuck = 0, all = 0; const street = W.ways.filter(o => o.c < 6 && !o.one && o.len > 60 && Math.hypot(o.p[0], o.p[1]) < 700);
for (let t = 0; t < 40; t++) {
  const o = street[Math.floor(M.hash(t, 3) * street.length)], i = Math.floor(o.p.length / 6) * 3 || 3, dx = o.p[i] - o.p[i - 3], dz = o.p[i + 1] - o.p[i - 2], q = Math.hypot(dx, dz), off = Math.min(o.hw * .5, 1.9), car = away(o.p[i] - dz / q * off, o.p[i + 1] + dx / q * off); car.h = Math.atan2(dx, -dz); T.fillTraffic(car, 50);
  for (let k = 0; k < 30 * 40; k++) { const x = car.x, z = car.z; T.updateTraffic(dt, car, 50); frames++; if (k > 600 && k % 30 === 0) for (const g of T.agents) { all++; if (g.wait > 20) stuck++; } if (Math.hypot(car.x - x, car.z - z) > .01) hit++; car.x = x; car.z = z; }
}
console.log('frames in which a parked player was pushed', (100 * hit / frames).toFixed(2) + '%; vehicles stuck behind', (100 * stuck / all).toFixed(1) + '%'); assert(hit / frames < .03 && stuck / all < .12); console.log('ok');
