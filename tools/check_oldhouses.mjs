// node tools/check_oldhouses.mjs <three build folder> : builds every photographed house alone; asserts parts that stay near their footprint, and the triangle budget.
import { registerHooks } from 'node:module'; import { pathToFileURL } from 'node:url'; import fs from 'node:fs'; import assert from 'node:assert';
const lib = pathToFileURL(process.argv[2] + '/three.module.js').href, empty = 'data:text/javascript,export class SunLight{};export class GTAOPass{};export class UnrealBloomPass{}';
registerHooks({ resolve: (s, c, next) => s === 'three' ? { url: lib, shortCircuit: true } : s.startsWith('three/addons') ? { url: empty, shortCircuit: true } : next(s, c) });
const g = new Proxy({}, { get: (t, k) => k in t ? t[k] : k === 'measureText' ? () => ({ width: 10 }) : () => g, set: (t, k, v) => (t[k] = v, true) }); globalThis.document = { createElement: () => ({ getContext: () => g }) };
const D = {}; for (const f of ['terrain', 'roads', 'rivers', 'buildings', 'footprints', 'barangays', 'grid-barangay', 'grid-cover', 'houses']) D[f] = JSON.parse(fs.readFileSync(new URL(`../data/${f}.json`, import.meta.url)));
const M = await import('../js/world.js'), W = M.build(D), C = await import('../js/city.js'); C.initCity();
const { Kit } = await import('../js/kit.js'), O = await import('../js/oldhouses.js'); let houses = 0, all = 0;
W.bld.forEach((b, id) => { if (!O.isOld(id)) return; assert(b.rect, `${id} has no footprint`); if (id !== 21267) houses++; // 21267 is drawn as part of 21268
  for (const U of C.plans(b, id)) { const k = new Kit(4096); O.oldShell(k, U); O.oldDetails(k, U); all += k.n / 2; const far = Math.hypot(b.rect[2], b.rect[3]) + 12; assert(k.n > 40, `${id} is almost empty`);
    for (let i = 0; i < k.n; i++) { const d = Math.hypot(k.P[i * 3] - b.rect[0], k.P[i * 3 + 2] - b.rect[1]), y = k.P[i * 3 + 1] - U.base; assert(d < far && y > -9 && y < 16, `${id}: a corner at ${d.toFixed(1)} m, ${y.toFixed(1)} m up`); } } });
for (const id in O.HINTS) assert(W.bld[id] && !O.isOld(+id), `hint ${id}`); assert(all < 350000, `${all} triangles`);
console.log(houses, 'houses', Math.round(all), 'triangles\nok');
