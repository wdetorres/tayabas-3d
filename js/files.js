// Where the files of the page are, and how the two packed ones are read.
// On the live site every file of js/ and the large ones of data/ carry a mark made from what is in them (tools/stamp.mjs), so a browser keeps them for good and still never mixes old with new. The list of marks is the import map of the page; without it (local, or an older browser) the plain name does.
export const at = f => { try { return import.meta.resolve(new URL('../' + f, import.meta.url).href); } catch { return f; } };

// Reads data/terrain.bin and data/buildings.bin, which tools/pack.mjs makes out of the .json files of the same name: the same numbers to the last one, in a good third less.
// Every number is written as yes-or-no questions; a question nearly always answered the same way costs next to nothing (an adaptive binary range coder, as in LZMA).
export const TOP = 2 ** 24, HALF = 2048, size = v => 32 - Math.clz32(Math.abs(v));
// heights: what the ones around it let expect, in 1/1024, and how rough it was just before, which says what set of questions fits
export const guess = (d, i, w) => (1212 * d[i - 1] + 203 * d[i - w] - 172 * d[i - w - 1] + 322 * d[i - w + 1] - 373 * d[i - 2] - 168 * d[i - 2 * w] + 512) >> 10;
const ROUGH = Uint8Array.from({ length: 4096 }, (_, s) => Math.min(21, Math.floor(2.5 * Math.log2(1 + s)))), A = Math.abs;
export const rough = (e, i, w) => ROUGH[Math.min(4095, 2 * A(e[i - 1]) + 2 * A(e[i - w]) + A(e[i - w + 1]) + A(e[i - w - 1]))];
// buildings: kind, barangay, source, corner, and either a box or a line of steps. n(set, value) writes the value or, when reading, gives it; was: the one before
export function building(n, was, r) {
  const o = [], l = o.length = n(0, r?.length); let a, b; o[0] = n(1 + Math.min(was[0], 5), r?.[0]); o[1] = was[1] + n(7, r && r[1] - was[1]); o[2] = was[2] + n(8, r && r[2] - was[2]);
  o[3] = was[3] + (a = n(9 + Math.min(size(was.a), 15), r && r[3] - was[3])); o[4] = was[4] + (b = n(25 + Math.min(size(a), 15), r && r[4] - was[4])); o.a = b;
  if (l === 8) { o[5] = n(41, r?.[5]); o[6] = n(42 + Math.min(size(o[5]), 9), r?.[6]); o[7] = n(52, r?.[7]); } else for (let i = 5; i < l; i++) o[i] = n((i & 1 ? 60 : 76) + (i > 5 ? Math.min(size(o[i - 1]), 15) : 15), r?.[i]);
  return o;
}
export const FIRST = () => Object.assign([0, 0, 0, 0, 0], { a: 0 });

function reader(b, at) {
  let range = 0xFFFFFFFF, code = 0; const P = new Uint16Array(1 << 16).fill(HALF); for (let i = 0; i < 5; i++) code = (code * 256 + b[at++]) % 2 ** 32;
  const more = () => { while (range < TOP) { range = (range << 8) >>> 0; code = ((code << 8) | b[at++]) >>> 0; } };
  const bit = k => { const p = P[k], r = (range >>> 12) * p; let v = 0; if (code < r) { range = r; P[k] = p + ((4096 - p) >> 5); } else { code -= r; range -= r; P[k] = p - (p >> 5); v = 1; } if (range < TOP) more(); return v; };
  const flat = () => { range >>>= 1; const v = +(code >= range); if (v) code -= range; if (range < TOP) more(); return v; };
  return c => {                                              // how many digits, the sign, the three digits after the first, and the rest as they are
    c *= 256; let n = 0, v = 1; while (n < 22 && bit(c + n)) n++; if (!n) return 0; const s = bit(c + 24 + n);
    for (let i = 1; i < n; i++) v = v * 2 + (i < 4 ? bit(c + 48 + n * 8 + v) : flat()); return s ? -v : v;
  };
}
// rest: lets the page breathe between two pieces of work
export async function unpack(buffer, rest) {
  const b = new Uint8Array(buffer), at = 4 + new DataView(buffer).getUint32(0), head = JSON.parse(new TextDecoder().decode(b.subarray(4, at))), n = reader(b, at), out = [];
  if (head.buildings) { for (let i = 0, was = FIRST(); i < head.buildings; i++) { out.push(was = building(n, was)); if (!(i & 511)) await rest?.(); } for (const o of out) delete o.a; return out; }
  const [w, h] = head.terrain, W = w + 3, d = new Int32Array(W * (h + 2)), e = new Int32Array(d.length); out.push(head.terrain);      // two empty columns and rows before, one column after
  for (let j = 0; j < h; j++) {
    const r = new Int32Array(w); let k = (j + 2) * W + 2; for (let i = 0; i < w; i++, k++) d[k] = guess(d, k, W) + (e[k] = n(rough(e, k, W)));
    k -= w; for (let i = 0; i < w; i++, k++) r[i] = d[k] - d[k - 1] - (j ? d[k - W] - d[k - W - 1] : 0); out.push(r); if (!(j & 15)) await rest?.();      // as in the .json: how much the step from the left differs from the same step one row up
  }
  return out;
}
