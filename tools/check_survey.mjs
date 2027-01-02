// node tools/check_survey.mjs <three build folder> : draws every surveyed house of data/houses.json and asserts that its items lie on their walls, that nothing hangs into a carriageway below 4.2 m, and that it stays cheap.
import { registerHooks } from 'node:module'; import { pathToFileURL } from 'node:url'; import fs from 'node:fs'; import assert from 'node:assert';
const lib = pathToFileURL(process.argv[2] + '/three.module.js').href, empty = 'data:text/javascript,export class SunLight{};export class GTAOPass{};export class UnrealBloomPass{}';
registerHooks({ resolve: (s, c, next) => s === 'three' ? { url: lib, shortCircuit: true } : s.startsWith('three/addons') ? { url: empty, shortCircuit: true } : next(s, c) });
const g = new Proxy({}, { get: (t, k) => k in t ? t[k] : k === 'measureText' ? () => ({ width: 10 }) : () => g, set: (t, k, v) => (t[k] = v, true) }); globalThis.document = { createElement: () => ({ getContext: () => g }) };
const D = {}; for (const f of ['terrain', 'roads', 'rivers', 'buildings', 'footprints', 'barangays', 'grid-barangay', 'grid-cover', 'houses']) D[f] = JSON.parse(fs.readFileSync(new URL(`../data/${f}.json`, import.meta.url)));
// The signed offsets of a gate beside a house must survive the range separator.
const { unpackHouses } = await import('../js/housetext.js');
const gate = unpackHouses({ grammar: 2, houses: { 1: ['@0 h3/yf .4|gate -80--5,5-20 0 2 #bbb'] }, add: [] });
assert.deepEqual(gate.houses[1][0].y, ['f .4 | gate -80 -5 0 2 #bbbbbb; gate 5 20 0 2 #bbbbbb']);
const M = await import('../js/world.js'), W = M.build(D), C = await import('../js/city.js'), { Kit } = await import('../js/kit.js'), O = await import('../js/oldhouses.js'), H = await import('../js/houses.js');
let t = performance.now(); C.initCity(); const start = performance.now() - t; assert(H.TABLE.value.image.width === 2048 && H.TABLE.items < 131072, 'the table is full');
// Street fittings can request surveyed walls even where a custom model is drawn.
for (const id of C.TAKEN) {
  const b = W.bld[id];
  if (!b || b.gone || !W.houses[id] || O.isOld(id)) continue;
  for (const U of C.plans(b, id)) for (const F of [...U.lows, ...U.ups]) {
    for (const s of F.sheet || []) if (s) assert(s.at + s.n <= H.TABLE.items, `${id} references an item outside the house texture`);
  }
}
const top = l => l.sort((a, b) => b[0] - a[0]).slice(0, 12), road = [], off = [], shell = [], near = [], slow = []; let houses = 0, parts = 0, items = 0, sum = [0, 0, 0], late = 0;
for (const id in W.houses) {
  const b = W.bld[id]; assert(b, `${id} is no building`); if (O.isOld(+id) || C.TAKEN.has(+id) || b.gone) { late++; continue; } houses++; const a = performance.now(); const n = [0, 0, 0];
  for (const U of C.plans(b, +id)) { parts++;
    for (const [fl, set] of U.hs.map((_, i) => [i, i ? U.ups : U.lows])) for (const F of set) for (const q of F.sheet[fl].all) { items++; const s = F.sheet[fl]; if (!(q.a >= -.02 && q.b <= F.L + .02 && q.b > q.a && q.y0 > s.Y - 3.5 && q.y1 < s.top + 6 && isFinite(q.y0 + q.y1))) off.push([q.b - F.L, id, F.key + fl, q.kind, +q.a.toFixed(2), +q.b.toFixed(2), +F.L.toFixed(2), +(q.y0 - s.Y).toFixed(2), +(q.y1 - s.Y).toFixed(2)]); }
    for (const [i, draw] of [C.shell, C.details, H.surveyFine].entries()) { const k = new Kit(4096); draw(k, U); n[i] += k.n / 2; let worst = null;
      for (let j = 0; j < k.n; j++) { const x = k.P[j * 3], y = k.P[j * 3 + 1], z = k.P[j * 3 + 2]; assert(isFinite(x + y + z), `${id}: no number`); if (y - M.height(x, z) > 4.2) continue; const d = H.kerb(x, z); if (d < -.02 && (!worst || d < worst[0])) worst = [d, x, y - M.height(x, z), z]; }
      if (worst) road.push([-worst[0], id, ['shell', 'details', 'fine'][i], ...worst.slice(1).map(v => +v.toFixed(1))]); } }
  shell.push([n[0], id]); near.push([n[1] + n[2], id]); n.forEach((v, i) => sum[i] += v); slow.push([+(performance.now() - a).toFixed(1), id]);
}
console.log({ initCity: Math.round(start), houses, parts, items, table: H.TABLE.items, otherDrawing: late, shellTriangles: Math.round(sum[0] / houses), nearTriangles: Math.round(sum[1] / houses), fineTriangles: Math.round(sum[2] / houses) });
console.log('shell', top(shell).join(' '), '\nnear', top(near).join(' '), '\nms', top(slow).join(' ')); console.log('in the road', road.length, top(road)); console.log('off the wall', off.length, off.slice(0, 12));
assert.equal(off.length, 0, 'items off their wall'); assert(road.length === 0 || road[0][0] < .15, 'something hangs into the road'); assert(sum[0] / houses < 400 && sum[1] / houses < 300 && sum[2] / houses < 600, 'too many triangles'); console.log('ok');
