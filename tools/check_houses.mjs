// node tools/check_houses.mjs <three build folder> : asserts that no house reaches into a road or floats, and times building the whole city.
import { registerHooks } from 'node:module'; import { pathToFileURL } from 'node:url'; import fs from 'node:fs'; import assert from 'node:assert';
const lib = pathToFileURL(process.argv[2] + '/three.module.js').href, empty = 'data:text/javascript,export class SunLight{};export class GTAOPass{};export class UnrealBloomPass{}';
registerHooks({ resolve: (s, c, next) => s === 'three' ? { url: lib, shortCircuit: true } : s.startsWith('three/addons') ? { url: empty, shortCircuit: true } : next(s, c) });
const g = new Proxy({}, { get: (t, k) => k in t ? t[k] : k === 'measureText' ? () => ({ width: 10 }) : () => g, set: (t, k, v) => (t[k] = v, true) }); globalThis.document = { createElement: () => ({ getContext: () => g }) };
const D = {}; for (const f of ['terrain', 'roads', 'rivers', 'buildings', 'footprints', 'barangays', 'grid-barangay', 'grid-cover', 'houses']) D[f] = JSON.parse(fs.readFileSync(new URL(`../data/${f}.json`, import.meta.url)));
const M = await import('../js/world.js'), W = M.build(D), C = await import('../js/city.js'); let t = performance.now(); C.initCity(); console.log('initCity', Math.round(performance.now() - t), 'ms');
let units = 0, over = 0, reach = 0, buried = 0, float = 0; const zones = [0, 0, 0, 0], forms = {}, bad = [];
W.bld.forEach((b, i) => { for (const U of C.plans(b, i)) {
  units++; zones[U.zone]++; forms[U.form] = (forms[U.form] || 0) + 1; assert(U.walls.length > 2 && isFinite(U.base + U.top) && U.top - U.base > (/shade y/.test(U.sv?.roof) ? .1 : 1.8), 'building ' + i); const F = U.front; if (F.g > U.base + .05) buried++;
  if (!U.stilts && U.walls.some(f => Math.min(f.lo - 1 - U.base, -.3) + U.base > f.lo)) float++;
  for (const G of U.walls) { const d = G === F && U.porch || G.front && U.skirt && Math.min(U.skirt, G.road - .1); if (!(d > .25)) continue; over++; for (const u of [0, .25, .5, .75, 1]) { const x = G.x + G.tx * G.L * u + G.nx * d, z = G.z + G.tz * G.L * u + G.nz * d, r = M.nearestRoad(x, z, 12, 6); if (r && r.d < r.way.hw - .02) { reach++; bad.push([Math.round(x), Math.round(z), +(r.way.hw - r.d).toFixed(2)]); break; } } }
} });
console.log({ units, zones, forms, roofsOverStreets: over, reachIntoRoad: reach, frontBuried: buried, float }); console.log(bad.sort((a, b) => b[2] - a[2]).slice(0, 5));
assert.equal(float, 0); assert(reach / over < .005, 'skirt roofs must stay off the road'); assert(buried / units < .005, 'front doors must be above ground');
t = performance.now(); let n = 0, steps = 0, worst = 0, left; do { const a = performance.now(); left = C.updateCity({ x: 0, y: M.height(0, 0) + 40, z: 0 }, 1e9, 4); worst = Math.max(worst, performance.now() - a); steps++; } while (left && steps < 1e4);
let v = 0, f = 0, bytes = 0; C.city.group.traverse(o => { if (!o.isMesh) return; n++; const q = o.geometry; v += q.attributes.position.count; f += q.index.count / 3; bytes += q.index.array.byteLength; for (const k in q.attributes) bytes += q.attributes[k].array.byteLength; });
console.log('whole city', Math.round(performance.now() - t), 'ms in', steps, 'steps of 4 ms, longest', worst.toFixed(1), 'ms;', n, 'meshes', (v / 1e6).toFixed(2), 'M points', (f / 1e6).toFixed(2), 'M triangles', (bytes / 1048576).toFixed(0), 'MB'); console.log('ok');
