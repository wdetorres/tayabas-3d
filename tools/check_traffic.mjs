// node tools/check_traffic.mjs [tricycle|motorcycle|jeepney] : ten minutes of traffic in three places, then a player parked in the lane. Fails on jams, overlaps, bad numbers, sideways sliding, turning on the spot or cars driving into the player.
import fs from 'fs'; import assert from 'assert'; import { asked, SIZES } from './sizes.mjs';
import * as M from '../js/world.js'; import * as T from '../js/traffic.js';
const D = {}; for (const f of ['terrain', 'roads', 'rivers', 'buildings', 'footprints', 'barangays', 'grid-barangay', 'grid-cover', 'houses']) D[f] = JSON.parse(fs.readFileSync(new URL(`../data/${f}.json`, import.meta.url)));
const W = M.build(D); let t0 = performance.now(); T.initTraffic(); console.log('lanes built in', Math.round(performance.now() - t0), 'ms');
const cpu = () => process.cpuUsage().user / 1000;            // own time only, so that other programs do not spoil the measurement
// how deep the outlines of two vehicles lie in each other, along the axis that separates them best
const depth = (a, b) => { const X = b.sx - a.sx, Z = b.sz - a.sz; if (X * X + Z * Z > 64) return 0; let best = 9; for (const h of [a.sh, a.sh + Math.PI / 2, b.sh, b.sh + Math.PI / 2]) { const u = Math.sin(h), v = -Math.cos(h), r = q => Math.abs(u * Math.sin(q.sh) - v * Math.cos(q.sh)) * q.len / 2 + Math.abs(u * Math.cos(q.sh) + v * Math.sin(q.sh)) * q.kind.wide / 2; best = Math.min(best, r(a) + r(b) - Math.abs(X * u + Z * v)); } return best; };
const size = asked(), away = (x, z) => ({ x, z, h: 0, vx: 0, vz: 0, speed: 0, w: 0, size }), dt = 1 / 30;
for (const [place, x, z] of [['plaza', 0, 0], ['Calumpang', -3220, 7300], ['rural', 3986, 2045]]) {
  const real = away(x, z), n = T.wanted(real, false, 1); T.fillTraffic(real, n); let jam = 0, seen = 0, over = 0, speed = 0, worst = 0, cost = 0, bad = 0, slide = 0, all = 0; const axle = new Map();
  for (let k = 0; k < 30 * 600; k++) {
    real.x = x; real.z = z; const a = cpu(); T.updateTraffic(dt, real, n); const c = cpu() - a; cost += c; worst = Math.max(worst, c);
    for (const g of T.agents) { const s = Math.sin(g.sh), e = Math.cos(g.sh), m = g.len * .3, X = g.sx - s * m, Z = g.sz + e * m, o = axle.get(g); all++; if (o && (Math.abs((X - o[0]) * e + (Z - o[1]) * s) / dt > .8 || Math.abs(Math.atan2(Math.sin(g.sh - o[2]), Math.cos(g.sh - o[2]))) / dt > 1.2 + g.v)) slide++; axle.set(g, [X, Z, g.sh]); }   // the rear axle may only roll forward
    if (k % 30 === 0) for (const g of T.agents) { seen++; speed += g.v; if (g.wait > 15) jam++; if (!Number.isFinite(g.sx + g.sz + g.sh + g.y)) bad++; for (const h of T.agents) if (h !== g && depth(g, h) > .1) over++; }
  }
  console.log(place, { wanted: n, running: T.agents.length, kmh: +(speed / seen * 3.6).toFixed(1), waiting: (100 * jam / seen).toFixed(1) + '%', overlapping: (100 * over / seen).toFixed(2) + '%', sliding: (100 * slide / all).toFixed(3) + '%', msPerFrame: +(cost / 18000).toFixed(3), worstMs: +worst.toFixed(1), bad });
  assert(!bad && T.agents.length >= n * .7 && jam / seen < .1 && over / seen < .005 && slide / all < .001 && cost / 18000 < .6);
}
// Puente de Isabel II: the south-east half of the deck is closed (js/traffic.js, PINCH); both directions take turns on the other half
{ const p = W.ways[53].p, [ax, az, bx, bz] = [p[0], p[1], p.at(-3), p.at(-2)], L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, real = away((ax + bx) / 2 + 60 * uz, (az + bz) / 2 - 60 * ux), done = [new Set(), new Set()]; let shut = 0, over = 0, long = 0; const home = { ...real }; T.fillTraffic(real, 24);
  for (let k = 0; k < 30 * 900; k++) { real.x = home.x; real.z = home.z; T.updateTraffic(dt, real, 24); if (k < 900 || k % 6) continue; const on = T.agents.map(g => [g, (g.sx - ax) * ux + (g.sz - az) * uz, (g.sz - az) * ux - (g.sx - ax) * uz]).filter(q => q[1] > -20 && q[1] < L + 20 && Math.abs(q[2]) < 5);
    for (const [g, a, o] of on) { if (a > 2 && a < L - 2) { done[Math.sin(g.sh) * ux - Math.cos(g.sh) * uz > 0 ? 0 : 1].add(g); if (o + g.kind.wide / 2 > .25) shut++; } long = Math.max(long, g.wait); for (const [h] of on) if (h !== g && depth(g, h) > .1) over++; } }
  console.log('Isabel II', { across: done.map(d => d.size), onClosedHalf: shut, overlapping: over, longestWait: Math.round(long) }); assert(!shut && over < 20 && done.every(d => d.size > 8)); }
// a parked player: traffic must queue behind, not drive through
let hit = 0, frames = 0, stuck = 0, all = 0; const street = W.ways.filter(o => o.c < 6 && !o.one && o.len > 60 && Math.hypot(o.p[0], o.p[1]) < 700);
for (let t = 0; t < 40; t++) {
  const o = street[Math.floor(M.hash(t, 3) * street.length)], i = Math.floor(o.p.length / 6) * 3 || 3, dx = o.p[i] - o.p[i - 3], dz = o.p[i + 1] - o.p[i - 2], q = Math.hypot(dx, dz), off = Math.min(o.hw * .5, 1.9), car = away(o.p[i] - dz / q * off, o.p[i + 1] + dx / q * off); car.h = Math.atan2(dx, -dz); T.fillTraffic(car, 50);
  for (let k = 0; k < 30 * 40; k++) { const x = car.x, z = car.z; T.updateTraffic(dt, car, 50); frames++; if (k > 600 && k % 30 === 0) for (const g of T.agents) { all++; if (g.wait > 20) stuck++; } if (Math.hypot(car.x - x, car.z - z) > .01) hit++; car.x = x; car.z = z; }
}
console.log('frames in which a parked player was pushed', (100 * hit / frames).toFixed(2) + '%; vehicles stuck behind', (100 * stuck / all).toFixed(1) + '%'); assert(hit / frames < .03 && stuck / all < .12);
// nose to nose: the player stands a little over the middle, facing the traffic, in streets of 6 m and more; whoever comes must get by, and one who follows and sounds the horn is given room
{ let met = 0, long = 0, room = 0, tried = 0; for (let t = 0; t < 90; t++) {
  const o = street[Math.floor(M.hash(t, 5) * street.length)], i = Math.floor(o.p.length / 6) * 3 || 3, dx = o.p[i] - o.p[i - 3], dz = o.p[i + 1] - o.p[i - 2], q = Math.hypot(dx, dz), car = away(o.p[i] + dz / q * .2, o.p[i + 1] - dx / q * .2); if (o.hw < 3) continue; car.h = Math.atan2(dx, -dz); T.fillTraffic(car, 50);
  const seen = new Map(); for (let k = 0; k < 30 * 60; k++) { const { x, z } = car; T.updateTraffic(dt, car, 50); car.x = x; car.z = z; for (const g of T.agents) if (Math.hypot(g.x - x, g.z - z) < 9 && Math.cos(g.h - car.h) < -.8) seen.set(g, Math.max(seen.get(g) || 0, g.honk)); } for (const w of seen.values()) { met++; if (w > 15) long++; }
  T.fillTraffic(car, 50); for (let k = 0; k < 300; k++) T.updateTraffic(dt, car, 50); const g = T.agents.filter(g => Math.hypot(g.x - car.x, g.z - car.z) < 70 && g.v > 5 && !g.pass && g.l.L - g.s > 60 && g.l.o.hw - g.l.off - g.kind.wide / 2 > .5)[0]; if (!g) continue; tried++; car.horn = 1; const was = g.out; let most = 0; for (let k = 0; k < 90; k++) { const s = Math.sin(g.h), c = Math.cos(g.h); Object.assign(car, { x: g.x - s * 11, z: g.z + c * 11, h: g.h, vx: s * g.v, vz: -c * g.v, speed: g.v }); T.updateTraffic(dt, car, 50); most = Math.max(most, was - g.out); } if (most > .25) room++; }
console.log(`nose to nose: ${met} met, ${long} kept waiting over 15 s; made room for the horn: ${room} of ${tried}`); assert(long / met < .2 && room / tried > .6); }
// One-way General Luna Street. Dismount on the right and stay beside the parked tricycle.
// Let traffic go round on the left, with room for both full outlines throughout the turn.
if (size === SIZES.tricycle) {
  const r = M.nearestRoad(230, 150, 25, 7, M.street), h = Math.atan2(r.dx, -r.dz);
  assert(r.way.one && r.way.name === 'General Luna Street');
  const parked = { ...away(r.x, r.z), h };
  const walker = { ...away(r.x - r.dz * (size.half + .5), r.z + r.dx * (size.half + .5)),
    h, left: parked, foot: true, size: { front: .25, back: .25, half: .25 } };
  const outlines = [parked, walker].map(o => ({ sx: o.x, sz: o.z, sh: o.h,
    len: Math.max(o.size.front, o.size.back) * 2, kind: { wide: o.size.half * 2 } }));
  for (const count of [T.wanted(parked, true, 1), 60]) {
    let longest = 0, overlap = 0;
    const passed = new Set();
    for (let attempt = 0; attempt < 5; attempt++) {
      T.fillTraffic(walker, count);
      const nearest = T.agents.map(g => Math.hypot(g.x - walker.x, g.z - walker.z)).sort((a, b) => a - b).slice(0, 4);
      const audible = T.nearest(walker, 4);
      assert(audible.length === nearest.length && audible.every((g, i) => Math.abs(g.d - nearest[i]) < 1e-8));
      for (let k = 0; k < 90 * 30; k++) {
        T.updateTraffic(dt, walker, count);
        for (const g of T.agents) {
          const d = Math.hypot(g.sx - parked.x, g.sz - parked.z);
          if (d > 40) continue;
          // The 40 m radius also includes a queue on J. P. Rizal Street.
          if (g.l.o === r.way) longest = Math.max(longest, g.wait);
          if (d < 8) for (const o of outlines) overlap = Math.max(overlap, depth(g, o));
          if (d < 5 && (g.sx - parked.x) * r.dx + (g.sz - parked.z) * r.dz > 0) passed.add(g);
        }
      }
    }
    console.log('General Luna', { count, passed: passed.size, longest: +longest.toFixed(2), overlap });
    assert(passed.size > 0 && longest > 0 && longest < 20 && !overlap);
  }
}
console.log('ok');
