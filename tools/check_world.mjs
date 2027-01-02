// node tools/check_world.mjs : asserts the world model is drivable. Exits non-zero on failure.
import fs from 'fs'; import assert from 'assert';
import * as M from '../js/world.js';
const D = {}; for (const f of ['terrain', 'roads', 'rivers', 'buildings', 'footprints', 'barangays', 'grid-barangay', 'grid-cover', 'houses']) D[f] = JSON.parse(fs.readFileSync(new URL(`../data/${f}.json`, import.meta.url)));
let t = performance.now(); const W = M.build(D); console.log('build', Math.round(performance.now() - t), 'ms;', W.ways.length, 'ways', W.seg.n, 'pieces', W.bld.length, 'buildings');
assert.equal(W.barangays.length, 66); const S = W.seg;
t = performance.now(); for (let i = 0; i < 2e5; i++) M.height(M.hash(i, 1) * 4000 - 2000, M.hash(i, 2) * 4000 - 2000); console.log('height() %s us', ((performance.now() - t) / 200).toFixed(2));
let steps = 0, off = 0, walls = 0, n = 0, worst = 0; const bad = [];
for (let i = 0; i < S.n; i++) {
  const o = W.ways[S.way[i]]; if (o.c >= 7) continue; n++;
  const x = (S.ax[i] + S.bx[i]) / 2, z = (S.az[i] + S.bz[i]) / 2, y = (S.ay[i] + S.by[i]) / 2, s = M.surface(x, z); if (Math.abs(s - y) > .6) { off++; bad.push([o.name || M.CLASS[o.c], Math.round(x), Math.round(z), +(s - y).toFixed(1), o.bridge]); }
  if (M.wall(x, z).d < .6) walls++;
  const e = Math.min(1, 1 / S.len[i]), j = Math.abs(M.surface(x + (S.bx[i] - S.ax[i]) * e, z + (S.bz[i] - S.az[i]) * e) - s); if (j > .5) steps++; worst = Math.max(worst, j);
}
console.log({ pieces: n, surfaceOffRoad: off, bumpsOver50cmPerMetre: steps, worst: +worst.toFixed(2), wallsOnCentreline: walls }); console.log(bad.slice(0, 12));
assert(off / n < .01, 'road surface must match the road'); assert(steps / n < .005, 'road must be smooth'); assert(walls / n < .01, 'streets must be clear of walls');
const r = M.nearestRoad(0, 0, 200); assert(r); console.log('start', r.way.name, r.d.toFixed(1), 'm; barangay', W.barangays[M.barangayAt(0, 0) - 1]?.name, 'y', M.height(0, 0).toFixed(1));
// can you reach everything? flood the street graph from the plaza
const adj = new Map(), key = W.key; for (const o of W.ways) if (o.c < 8) for (let i = 0; i + 3 < o.p.length; i += 3) { const a = key(o.p[i], o.p[i + 1]), b = key(o.p[i + 3], o.p[i + 4]); (adj.get(a) || adj.set(a, []).get(a)).push(b); (adj.get(b) || adj.set(b, []).get(b)).push(a); }
const st = [key(r.way.p[0], r.way.p[1])], seen = new Set(st); while (st.length) for (const b of adj.get(st.pop())) if (!seen.has(b)) { seen.add(b); st.push(b); }
console.log('street points reachable by road from the plaza', (100 * seen.size / adj.size).toFixed(1) + '%'); assert(seen.size / adj.size > .9);
// The River Walk gazebo was once blocked by the solid outline of building 22241.
const gazebo = M.GAZEBO;
for (const [x, z] of gazebo.columns) assert(M.wall(x, z).d < 0, 'gazebo columns must be solid');
for (let x = -6.5; x <= 3.5; x += .25) {
  assert(M.wall(x, gazebo.z).d > .4, 'the gazebo must be open between columns');
  assert(Math.abs(M.surface(x, gazebo.z) - gazebo.y) < .01, 'the gazebo landing must be level');
}
const [ax, az] = gazebo.rail[5], [bx, bz] = gazebo.rail[6];
assert(M.wall((ax + bx) / 2, (az + bz) / 2).d < 0, 'the lookout must stop at the railing');
console.log('ok');
