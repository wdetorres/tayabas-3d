// Runs inside the page: (await import('/tools/check_nature.js')).default(). Asserts that no plant stands on a road, in a house or
// in a river, that woods are full, and that driving at 60 km/h does not hold up frames. Returns the numbers.
import { W, height, hash, wall, coverAt, river as water } from '../js/world.js'; import { nature, updateNature, plantsAt } from '../js/nature.js'; import { inside } from '../js/main.js'; import { city } from '../js/city.js';
const ok = (v, why) => { if (!v) throw new Error(why); };
export default async function check(frames = 1800) {
  const near = (x, z, B, list, half) => { const c = B.cell(x, z); let d = 99; if (c >= 0) for (let q = B.start[c]; q < B.start[c + 1]; q++) { const [ax, az, bx, bz, w] = list(B.items[q]), dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(x - ax - t * dx, z - az - t * dz) - w); } return d; };
  const S = W.seg, road = i => [S.ax[i], S.az[i], S.bx[i], S.bz[i], W.ways[S.way[i]].hw], river = i => W.rv[i]; let plants = 0, trees = 0, woods = 0; const mark = city.marks.geometry.attributes.position, marks = new Set(); for (let i = 0; i < mark.count; i++) marks.add(Math.round(mark.getX(i)) + ' ' + Math.round(mark.getZ(i)));
  for (const [cx, cz] of [[0, 0], [4496, 4158], [4883, -3598], [-3566, 5248], [2714, 1413], [-387, 611]]) for (let j = -5; j < 5; j++) for (let i = -5; i < 5; i++) {
    const I = Math.floor(cx / 64) + i, J = Math.floor(cz / 64) + j, full = coverAt(I * 64 + 32, J * 64 + 32) === 1 && [0, 63].every(a => [0, 63].every(b => coverAt(I * 64 + a, J * 64 + b) === 1)); if (full) woods += .4096;
    const { t, l } = plantsAt(I, J); for (const a of [t, l]) for (let k = 0; k < a.length; k += 8) { const x = a[k], z = a[k + 2]; plants++; ok(near(x, z, W.segB, road) > 0, `plant on a road at ${x} ${z}`); ok(wall(x, z).d > .5, `plant in a house at ${x} ${z}`); ok(near(x, z, W.rvB, river) > 0, `plant in a river at ${x} ${z}`); const w = water(x, z); ok(!w || w.d > 1.1 || height(x, z) > w.y, `plant under water at ${x} ${z}`); ok(!marks.has(Math.round(x) + ' ' + Math.round(z)), `plant in a landmark at ${x} ${z}`); ok(Number.isFinite(a[k + 1]), 'plant without a height'); }
    if (full) trees += t.length / 8;
  }
  ok(trees / woods > 90, 'woods are thin: ' + trees / woods + ' trees a hectare');
  const way = W.ways.filter(o => o.c <= 6 && !o.bridge && o.len > 2500).sort((a, b) => b.len - a.len)[0], P = []; let s = 0;
  for (let k = 0; k + 3 < way.p.length; k += 3) { const x = way.p[k], z = way.p[k + 1], dx = way.p[k + 3] - x, dz = way.p[k + 4] - z, l = Math.hypot(dx, dz); for (; s < l; s += 16.67 / 60) P.push([x + dx * s / l, z + dz * s / l]); s -= l; }
  const m = inside(), cam = m.camera, gl = m.renderer.getContext(), px = new Uint8Array(4), ms = [], own = [], step = i => { const [x, z] = P[i], [X, Z] = P[i + 30], h = Math.hypot(X - x, Z - z) || 1; cam.position.set(x, height(x, z) + 2.4, z); cam.lookAt(X, height(X, Z) + 2.4, Z); cam.updateMatrixWorld(); return [x + (X - x) / h * 180, z + (Z - z) / h * 180]; };
  while (updateNature(...step(0), true, 30, cam)); m.draw(); m.draw();
  for (let i = 1; i < Math.min(P.length - 31, frames); i++) { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const p = step(i), a = performance.now(); updateNature(...p, true, 3, cam); const b = performance.now(); m.draw(); own.push(b - a); ms.push(performance.now() - a); }   // no pause: the page's own loop would plant around the parked car again. Reading a pixel first empties the graphics queue
  const top = v => v.sort((a, b) => a - b) && { mean: +(v.reduce((a, b) => a + b) / v.length).toFixed(2), p99: +v[v.length * .99 | 0].toFixed(1), max: +v[v.length - 1].toFixed(1), over6: v.filter(q => q > 6).length };
  const out = { plants, treesPerHectareInWoods: Math.round(trees / woods), planting: top(own), plantingAndDrawing: top(ms), frames: ms.length }; ok(out.planting.p99 < 6, 'planting holds up frames: ' + JSON.stringify(out)); return out;
}
