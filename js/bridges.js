// Bridges: plain concrete decks with rails, and the old stone ones with arches.
import { W, height } from './world.js';
import { hex, PLAIN, STONE } from './kit.js';
import { SPANS } from './places.js';
import { at } from './city.js';
// a bar with a square section that follows a path of [x, y, z]; o = sideways offsets, h = heights above the path
export function beam(k, path, o0, o1, h0, h1, col, type = PLAIN) {
  let s = 0; const at = (i, o, h) => { const a = path[Math.max(i - 1, 0)], b = path[Math.min(i + 1, path.length - 1)], L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return [path[i][0] - (b[2] - a[2]) / L * o, path[i][1] + h, path[i][2] + (b[0] - a[0]) / L * o]; };
  for (let i = 0; i + 1 < path.length; i++) {
    const L = Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][2] - path[i][2]), e = s + L, uv = [[s, h0], [e, h0], [e, h1], [s, h1]], j = i + 1;
    k.quad(at(j, o1, h0), at(i, o1, h0), at(i, o1, h1), at(j, o1, h1), col, type, 0, [uv[1], uv[0], uv[3], uv[2]]); k.quad(at(i, o0, h0), at(j, o0, h0), at(j, o0, h1), at(i, o0, h1), col, type, 0, uv);
    k.quad(at(i, o0, h1), at(j, o0, h1), at(j, o1, h1), at(i, o1, h1), col); k.quad(at(i, o1, h0), at(j, o1, h0), at(j, o0, h0), at(i, o0, h0), col); s = e;
  }
}
const dense = (path, step) => { const out = []; for (let i = 0; i + 1 < path.length; i++) { const a = path[i], b = path[i + 1], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / step)); for (let j = 0; j < n; j++) out.push(a.map((v, q) => v + (b[q] - v) * j / n)); } out.push(path[path.length - 1]); return out; };
// stone side walls with round openings; arches = [[centre, half width], ...] in metres along the path
export function arches(k, path, hw, list, col, crown = 1) {
  const p = dense(path, .7), n = p.length, S = [0]; for (let i = 1; i < n; i++) S.push(S[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][2] - p[i - 1][2]));
  const side = (i, o) => { const a = p[Math.max(i - 1, 0)], b = p[Math.min(i + 1, n - 1)], L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return [p[i][0] - (b[2] - a[2]) / L * o, p[i][2] + (b[0] - a[0]) / L * o]; };
  const low = (i, o) => { const [x, z] = side(i, o), g = height(x, z) - 1.2; for (const [c, w] of list) { const u = (S[i] - c) / w; if (Math.abs(u) < 1) { const cy = p[i][1] - crown, r = Math.min(w * 1.1, cy - g); return Math.max(g, cy - r + r * Math.sqrt(1 - u * u)); } } return Math.min(g, p[i][1] - .9); };
  for (let i = 0; i + 1 < n; i++) {
    const q = o => { const [x, z] = side(i, o), [X, Z] = side(i + 1, o); return { a: [x, low(i, o), z], b: [X, low(i + 1, o), Z], c: [X, p[i + 1][1], Z], d: [x, p[i][1], z] }; }, l = q(-hw), r = q(hw), uv = e => [[S[i], e.a[1]], [S[i + 1], e.b[1]], [S[i + 1], e.c[1]], [S[i], e.d[1]]];
    k.quad(l.a, l.b, l.c, l.d, col, STONE, 0, uv(l)); const u = uv(r); k.quad(r.b, r.a, r.d, r.c, col, STONE, 0, [u[1], u[0], u[3], u[2]]); k.quad(l.b, l.a, r.a, r.b, col.map(v => v * .7), STONE);
  }
}
export function bridges(k) {
  const span = SPANS.map(([a, b, n, c]) => [...at(a, b), n, hex(c)]), grey = hex('#b9b6ad'), rail = hex('#d9d5ca');
  for (const o of W.ways) {
    if (!o.bridge || o.c > 7) continue; const path = []; for (let i = 0; i < o.p.length; i += 3) path.push([o.p[i], o.p[i + 2] + .03, o.p[i + 1]]);
    const mid = path[path.length >> 1], end = path[path.length - 1], h = span.find(s => Math.hypot((path[0][0] + end[0]) / 2 - s[0], (path[0][2] + end[2]) / 2 - s[1]) < 10), w = o.hw + .45;
    if (h) { const w1 = o.len / (h[2] * 2.9); arches(k, path, w, Array.from({ length: h[2] }, (_, i) => [o.len * (i + 1) / (h[2] + 1), Math.min(w1, 7)]), h[3], .8); beam(k, path, -w, -w + .45, -.1, .95, h[3], STONE); beam(k, path, w - .45, w, -.1, .95, h[3], STONE); beam(k, path, -w + .4, w - .4, -.4, 0, hex('#8f8c84')); }
    else {
      beam(k, path, -w, w, -.9, 0, o.c < 3 ? hex('#6d6d6e') : hex('#a8a59c')); for (const e of [-1, 1]) { beam(k, path, e * w - .12, e * w + .12, -.3, .35, rail); beam(k, path, e * w - .07, e * w + .07, .75, .9, rail); }
      const p = dense(path, 2.2); for (const [i, q] of p.entries()) if (i % 1 === 0) { const a = p[Math.max(i - 1, 0)], b = p[Math.min(i + 1, p.length - 1)], L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, nx = -(b[2] - a[2]) / L, nz = (b[0] - a[0]) / L; for (const e of [-1, 1]) k.box(q[0] + nx * w * e, q[1], q[2] + nz * w * e, .22, .95, .22, 0, rail); }
      for (let i = 1, m = Math.floor(o.len / 16); i <= m; i++) { const q = p[Math.round(p.length * i / (m + 1))]; const g = height(q[0], q[2]) - 2; if (q[1] - g > 2.5) k.cyl(q[0], q[2], g, q[1] - .8, .7, .7, grey, 8); }
    }
  }
}
