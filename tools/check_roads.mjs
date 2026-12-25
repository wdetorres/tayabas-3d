// Checks js/roads.js without a browser: streets are inside themselves, lines stop at junctions, no cell overflows.
//   node tools/check_roads.mjs
import fs from 'node:fs'; import assert from 'node:assert'; import * as M from '../js/world.js'; import { fieldCells, pieces, roadAt } from '../js/roads.js';
const D = {}; for (const f of ['terrain', 'roads', 'rivers', 'buildings', 'footprints', 'barangays', 'grid-barangay', 'grid-cover', 'houses']) D[f] = JSON.parse(fs.readFileSync(new URL(`../data/${f}.json`, import.meta.url)));
const W = M.build(D), S = W.seg; pieces(W); let n = 0, off = 0, lined = 0;
for (let i = 0; i < S.n; i += 7) { const o = W.ways[S.way[i]], x = (S.ax[i] + S.bx[i]) / 2, z = (S.az[i] + S.bz[i]) / 2, q = roadAt(W, x, z); if (!q) continue; n++; if (q.d > -o.hw * .95) off++; }
assert(n > 4000 && off === 0, `${off} of ${n} street middles are not inside their street`);
const meet = new Map(); for (const o of W.ways) if (o.c < 7) for (let i = 0; i < o.p.length; i += 3) { const k = M.W.key(o.p[i], o.p[i + 1]); meet.set(k, (meet.get(k) || new Set()).add(o)); }
let seen = 0; for (const o of W.ways) if (o.c < 7) for (let i = 3; i + 3 < o.p.length; i += 3) { const x = o.p[i], z = o.p[i + 1], s = meet.get(M.W.key(x, z)); if (s.size < 2 || [...s].some(w => w.bridge || w !== o && w.c > o.c + 1 && o.c < 4)) continue;   // a small side street only breaks the edge line
  seen++; const q = roadAt(W, x, z); if (q?.lines > .5) lined++; }
assert(lined <= seen * .1, `${lined} of ${seen} crossings have lines painted through them`);
const out = new Float32Array(1024 * 144 * 4); let most = 0, used = 0, slow = 0; for (const [x, z, size, cells] of [[-80, -140, 160, 32], [-500, -560, 1000, 72], [-900, -900, 1800, 72], [-1600, -1600, 3200, 72], [-887, 111, 1000, 72]]) { const t = performance.now(); used = Math.max(used, fieldCells(W, x, z, size, cells, out)); slow = Math.max(slow, performance.now() - t); for (let i = 0; i < cells * cells; i++) most = Math.max(most, out[i * 4 + 1]); }
assert(used < out.length / 4 && most < 40, 'the list of street pieces is full'); console.log({ streets: n, crossings: seen, lined, most, used, room: out.length / 4, ms: +slow.toFixed(1) }, 'ok');
