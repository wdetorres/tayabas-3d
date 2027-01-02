// Makes data/terrain.bin and data/buildings.bin, which the page reads (js/files.js), out of the .json files of the same name, and reads them back to compare every number.
//   node tools/pack.mjs          after a change to data/terrain.json or data/buildings.json;  with "check" it only says whether the .bin files are right
import { readFileSync as read, writeFileSync, existsSync } from 'node:fs'; import assert from 'node:assert';
import { TOP, HALF, size, guess, rough, building, FIRST, unpack } from '../js/files.js';
const file = f => new URL(`../data/${f}`, import.meta.url), json = f => JSON.parse(read(file(f + '.json')));
function writer() {
  let low = 0, range = 0xFFFFFFFF, held = 0, kept = 1; const P = new Uint16Array(1 << 16).fill(HALF), out = [];
  const shift = () => { if (low < 0xFF000000 || low >= 2 ** 32) { const c = low >= 2 ** 32 ? 1 : 0; out.push((held + c) & 255); while (--kept) out.push((255 + c) & 255); held = Math.floor(low / TOP) & 255; } kept++; low = (low % TOP) * 256; };
  const more = () => { while (range < TOP) { range = (range << 8) >>> 0; shift(); } };
  const bit = (k, v) => { const p = P[k], r = (range >>> 12) * p; if (!v) { range = r; P[k] = p + ((4096 - p) >> 5); } else { low += r; range -= r; P[k] = p - (p >> 5); } more(); };
  const flat = v => { range >>>= 1; if (v) low += range; more(); };
  return { end: () => { for (let i = 0; i < 5; i++) shift(); return out; }, number(c, x) { assert(Number.isInteger(x) && c < 256 && size(x) < 23, `cannot write ${x}`); c *= 256; const n = size(x), a = Math.abs(x); for (let i = 0; i < n; i++) bit(c + i, 1); if (n < 22) bit(c + n, 0); if (!n) return x; bit(c + 24 + n, x < 0); let v = 1; for (let i = 1; i < n; i++) { const q = a >> (n - 1 - i) & 1; if (i < 4) bit(c + 48 + n * 8 + v, q); else flat(q); v = v * 2 + q; } return x; } };
}
const MAKE = {
  buildings(rows, { number }) { let was = FIRST(); for (const r of rows) was = building(number, was, r); return { buildings: rows.length }; },
  terrain(rows, { number }) {
    const [w, h] = rows[0], W = w + 3, d = new Int32Array(W * (h + 2)), e = new Int32Array(d.length), run = new Int32Array(w);
    for (let j = 0; j < h; j++) { let v = 0, k = (j + 2) * W + 2; for (let i = 0; i < w; i++, k++) { v += run[i] += rows[j + 1][i]; d[k] = v; number(rough(e, k, W), e[k] = v - guess(d, k, W)); } }
    return { terrain: rows[0] };
  },
};
let bad = 0;
for (const f in MAKE) {
  const rows = json(f), w = writer(), head = Buffer.from(JSON.stringify(MAKE[f](rows, w))), n = Buffer.alloc(4); n.writeUInt32BE(head.length); const made = Buffer.concat([n, head, Buffer.from(w.end())]);
  const t = performance.now(), back = await unpack(new Uint8Array(made).buffer), ms = performance.now() - t; assert.equal(back.length, rows.length); rows.forEach((r, i) => { assert.equal(back[i].length, r.length); for (let k = 0; k < r.length; k++) assert(back[i][k] === r[k], `${f} ${i} ${k}`); });
  const at = file(f + '.bin'), same = existsSync(at) && made.equals(read(at)); if (process.argv[2] !== 'check') writeFileSync(at, made); else if (!same) { bad++; console.log(`data/${f}.bin is out of date: run node tools/pack.mjs`); }
  console.log(f, made.length, 'bytes, the same numbers, read in', Math.round(ms), 'ms');
}
process.exit(bad ? 1 : 0);
