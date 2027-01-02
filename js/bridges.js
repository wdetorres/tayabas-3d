// Bridges: decks that carry the real road surface, concrete rails and piers, and the old stone ones with arches,
// full-height piers, stains, moss and plants. They have their own mesh and material.
import * as THREE from 'three';
import { W, height, river, hash } from './world.js';
import { hex, PLAIN, STONE } from './kit.js';
import { SPANS } from './places.js';
import { at } from './city.js';
import { ownFace } from './landmarks/sights-lmspans.js';
import { lit, Q, shed } from './light.js';
import { SURF } from './surfaces.js';

const parts = [], decks = [], CEMENT = 0, BLOCK = 1, RING = 2;                 // f: metres along, metres up, kind, water level
let G, wet = -999;                                                                                          // G = the bridge being built
const begin = () => parts.push(G = { p: [], n: [], f: [], c: [], i: [], bush: [] });
// four corners, clockwise seen from outside
function quad(a, b, c, d, col, kind, uv) {
  let x = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), y = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), z = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const l = 127 / (Math.hypot(x, y, z) || 1), k = G.p.length / 3; [a, b, c, d].forEach((q, j) => { G.p.push(...q); G.n.push(-x * l, -y * l, -z * l, 0); G.c.push(...col, 255); G.f.push(...(uv ? uv[j] : [q[0] * .7 + q[2] * .7, q[1]]), kind, wet); }); G.i.push(k, k + 2, k + 1, k, k + 3, k + 2);
}
const side = (path, i, o) => { const a = path[Math.max(i - 1, 0)], b = path[Math.min(i + 1, path.length - 1)], L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return [path[i][0] - (b[2] - a[2]) / L * o, path[i][2] + (b[0] - a[0]) / L * o]; };
// a bar with a square section that follows a path of [x, y, z]; o = sideways offsets, h = heights above the path
export function beam(_, path, o0, o1, h0, h1, col, type = PLAIN) {
  const kind = type === STONE ? BLOCK : CEMENT, at = (i, o, h) => { const [x, z] = side(path, i, o); return [x, path[i][1] + h, z]; }; let s = 0;
  for (let i = 0; i + 1 < path.length; i++) {
    const L = Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][2] - path[i][2]), e = s + L, y = path[i][1], uv = [[s, y + h0], [e, y + h0], [e, y + h1], [s, y + h1]], j = i + 1, top = [[s, o0], [e, o0], [e, o1], [s, o1]];
    quad(at(j, o1, h0), at(i, o1, h0), at(i, o1, h1), at(j, o1, h1), col, kind, [uv[1], uv[0], uv[3], uv[2]]); quad(at(i, o0, h0), at(j, o0, h0), at(j, o0, h1), at(i, o0, h1), col, kind, uv);
    quad(at(i, o0, h1), at(j, o0, h1), at(j, o1, h1), at(i, o1, h1), col, kind, top); quad(at(i, o1, h0), at(j, o1, h0), at(j, o0, h0), at(i, o0, h0), col, kind, [top[3], top[2], top[1], top[0]]); s = e;
  }
  for (const [i, e] of [[0, 0], [path.length - 1, 1]]) { const q = [at(i, o0, h0), at(i, o1, h0), at(i, o1, h1), at(i, o0, h1)], y = path[i][1], uv = [[o0, y + h0], [o1, y + h0], [o1, y + h1], [o0, y + h1]]; e ? quad(...q, col, kind, uv) : quad(q[1], q[0], q[3], q[2], col, kind, [uv[1], uv[0], uv[3], uv[2]]); }
}
const dense = (path, step) => { const out = []; for (let i = 0; i + 1 < path.length; i++) { const a = path[i], b = path[i + 1], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / step)); for (let j = 0; j < n; j++) out.push(a.map((v, q) => v + (b[q] - v) * j / n)); } out.push(path[path.length - 1]); return out; };
// an upright block with this outline (clockwise seen from above)
function post(ring, y0, y1, col, kind) { let s = 0; const n = ring.length; for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], col, kind, [[s, y0], [s + L, y0], [s + L, y1], [s, y1]]); s += L; } for (let i = 1; i + 1 < n; i++) quad([ring[0][0], y1, ring[0][1]], [ring[i][0], y1, ring[i][1]], [ring[i + 1][0], y1, ring[i + 1][1]], [ring[i + 1][0], y1, ring[i + 1][1]], col, kind, [[0, 0], [1, 0], [1, 1], [1, 1]].map((_, j) => { const q = ring[[0, i, i + 1, i + 1][j]]; return [q[0], q[1]]; })); }
// stone side walls with round openings; arches = [[centre, half width], ...] in metres along the path
export function arches(_, path, hw, list, col, crown = 1) {
  const p = dense(path, .7), n = p.length, S = [0]; for (let i = 1; i < n; i++) S.push(S[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][2] - p[i - 1][2])); const mid = p[n >> 1], r0 = river(mid[0], mid[2]); wet = r0 ? r0.y : -999;
  const on = m => { let i = 0; while (i < n - 2 && S[i + 1] < m) i++; const t = Math.min(1, Math.max(0, (m - S[i]) / (S[i + 1] - S[i] || 1))), [ax, az] = side(p, i, 0), [bx, bz] = side(p, i, 1); return { x: p[i][0] + (p[i + 1][0] - p[i][0]) * t, y: p[i][1] + (p[i + 1][1] - p[i][1]) * t, z: p[i][2] + (p[i + 1][2] - p[i][2]) * t, nx: bx - ax, nz: bz - az }; };
  const shape = list.map(([c, w]) => { const q = on(c); let g = 1e9; for (const o of [-hw, 0, hw]) g = Math.min(g, height(q.x + q.nx * o, q.z + q.nz * o) - 1.2); const top = q.y - crown; return { c, w, top, r: Math.max(.6, Math.min(w * 1.02, top - g)), g }; });
  const low = (i, o) => { const [x, z] = side(p, i, o), g = Math.min(height(x, z) - 1.2, p[i][1] - .9); for (const a of shape) { const u = (S[i] - a.c) / a.w; if (Math.abs(u) < 1) return Math.max(Math.min(g, a.g), a.top - a.r + a.r * Math.sqrt(1 - u * u)); } return g; };
  for (let i = 0; i + 1 < n; i++) {
    const q = o => { const [x, z] = side(p, i, o), [X, Z] = side(p, i + 1, o); return { a: [x, low(i, o), z], b: [X, low(i + 1, o), Z], c: [X, p[i + 1][1], Z], d: [x, p[i][1], z] }; }, l = q(-hw), r = q(hw), uv = e => [[S[i], e.a[1]], [S[i + 1], e.b[1]], [S[i + 1], e.c[1]], [S[i], e.d[1]]];
    quad(l.a, l.b, l.c, l.d, col, BLOCK, uv(l)); const u = uv(r); quad(r.b, r.a, r.d, r.c, col, BLOCK, [u[1], u[0], u[3], u[2]]);
    const v0 = S[i] * .4 + l.a[1], v1 = S[i + 1] * .4 + l.b[1]; quad(l.b, l.a, r.a, r.b, col.map(v => v * .8), BLOCK, [[-hw, v1], [-hw, v0], [hw, v0], [hw, v1]]);                     // the underside, stones laid across
  }
  for (const a of shape) for (const e of [-1, 1]) for (let k = 0, m = 18; k < m; k++) {                                // the ring of wedge stones around each opening stands a little proud
    const P = (t, d) => { const q = on(a.c + Math.cos(t) * (a.w + d)), o = e * (hw + .09); return [q.x + q.nx * o, a.top - a.r + Math.sin(t) * (a.r + d), q.z + q.nz * o]; }, t0 = k / m * Math.PI, t1 = (k + 1) / m * Math.PI, R = (a.w + a.r) / 2, uv = [[t0 * R, 0], [t1 * R, 0], [t1 * R, .55], [t0 * R, .55]], q = [P(t0, 0), P(t1, 0), P(t1, .55), P(t0, .55)];
    e < 0 ? quad(q[1], q[0], q[3], q[2], col, RING, [uv[1], uv[0], uv[3], uv[2]]) : quad(...q, col, RING, uv); const I = P(t0, 0), J = P(t1, 0), b = v => { const [x, y, z] = v, c = on(a.c); return [x - c.nx * e * .2, y, z - c.nz * e * .2]; }; e > 0 ? quad(b(I), b(J), J, I, col, RING, uv) : quad(I, J, b(J), b(I), col, RING, uv);
  }
  // piers from the river bed to the top of the parapet, pointed against the current
  const at = []; for (let i = 0; i + 1 < list.length; i++) at.push([(list[i][0] + list[i][1] + list[i + 1][0] - list[i + 1][1]) / 2, (list[i + 1][0] - list[i + 1][1] - list[i][0] - list[i][1]) / 2]); if (list.length > 3) { at.unshift([list[0][0] - list[0][1] - 2, 1.75]); at.push([list[list.length - 1][0] + list[list.length - 1][1] + 2, 1.75]); }
  for (const [m, w0] of at) for (const e of [-1, 1]) {
    const q = on(m), w = Math.min(Math.max(w0 + .02, .8), 1.82), tx = -q.nz * -1, tz = q.nx * -1, P = (u, v) => [q.x + tx * u + q.nx * e * v, q.z + tz * u + q.nz * e * v], out = list.length > 3 ? 1.75 : 1, ring = g => { const k = w + g, r = [P(-k, hw - .3), P(-k, hw + out + g * .6), P(-k * .5, hw + out + 1 + g), P(k * .5, hw + out + 1 + g), P(k, hw + out + g * .6), P(k, hw - .3)]; return e > 0 ? r.reverse() : r; };
    let g = 1e9; for (const [x, z] of ring(0)) g = Math.min(g, height(x, z)); const top = q.y + 1.32; post(ring(0), g - 1, top, col, BLOCK); post(ring(.32), g - 1, Math.max(g, wet) + .55, col.map(v => v * .8), BLOCK); post(ring(.09), top - .22, top + .06, col, BLOCK);
    if (list.length > 3) for (let k = 0; k < 3; k++) { const r = hash(Math.round(m * 7) + k, e + 5), [x, z] = P((r - .5) * w * 1.5, hw + out * hash(k, Math.round(m)) + .5); G.bush.push([x, top + .05, z, .5 + r * .7]); }
  }
  if (list.length > 3) for (let i = 4; i < n - 4; i += 3) for (const e of [-1, 1]) { const r = hash(i, e + 40); if (r > .34) continue; const [x, z] = side(p, i, e * (hw + .05)); G.bush.push([x, p[i][1] + (r < .12 ? -r * 14 - .2 : .95), z, .22 + r * 1.1]); }
}
// the road that goes on from one end of a bridge, as [x, y, z] from the deck outwards; it begins on the deck, so that a bend leaves no gap, and dives under the ground at its far end. The ground of phones has bigger cells, so there it is longer
function approach(o, e) {
  const n = o.p.length, k = e ? n - 3 : 0, q = e ? n - 6 : 3, far = o.id === 2658 ? 17 : Q.low ? 11 : 4.5, key = W.key(o.p[k], o.p[k + 1]), dir = (a, i, j) => { const x = a[j] - a[i], z = a[j + 1] - a[i + 1], l = Math.hypot(x, z) || 1; return [x / l, z / l]; }, d = dir(o.p, q, k); let best = null, most = 0;
  for (const r of W.ways) { if (r === o || r.c > 7) continue; const m = r.p.length; for (const [i, step] of [[0, 3], [m - 3, -3]]) if (W.key(r.p[i], r.p[i + 1]) === key) { const v = dir(r.p, i, i + step), c = v[0] * d[0] + v[1] * d[1]; if (c > most) { most = c; best = [r, i, step]; } } }
  if (!best) return null; const [r, i, step] = best, P = r.p, back = Math.min(2, o.len / 3), out = [[P[i] - d[0] * back, o.p[k + 2] + (o.p[q + 2] - o.p[k + 2]) * back / Math.hypot(o.p[q] - o.p[k], o.p[q + 1] - o.p[k + 1]) + .03, P[i + 1] - d[1] * back], [P[i], o.p[k + 2] + .03, P[i + 1]]]; let left = far;
  for (let j = i; left > 0 && P[j + step] !== undefined; j += step) { const L = Math.hypot(P[j + step] - P[j], P[j + step + 1] - P[j + 1]), t = Math.min(1, left / (L || 1)), up = left > L ? .03 : -.05; if (L) out.push([P[j] + (P[j + step] - P[j]) * t, P[j + 2] + (P[j + step + 2] - P[j + 2]) * t + up, P[j + 1] + (P[j + step + 1] - P[j + 1]) * t]); left -= L; }
  const z = out.at(-1), y = out.at(-2), L = Math.hypot(z[0] - y[0], z[2] - y[2]); if (L > 1) out.splice(-1, 0, y.map((v, a) => v + (z[a] - v) * (1 - .8 / L) + (a === 1 ? .08 * (1 - .8 / L) : 0))); return out;
}
export async function bridges(rest) {
  const span = SPANS.map(([a, b, n, c, edge, e = c]) => [...at(a, b), n, hex(c), edge, hex(e)]), grey = hex('#a9a59a'), rail = hex('#d9d7ce'), ink = hex('#2e2d2b');
  for (const o of W.ways) {
    if (!o.bridge || o.c > 7) continue; if (rest) await rest(); const path = []; for (let i = 0; i < o.p.length; i += 3) path.push([o.p[i], o.p[i + 2] + .03, o.p[i + 1]]);
    const mid = path[path.length >> 1], end = path[path.length - 1], h = span.find(s => Math.hypot((path[0][0] + end[0]) / 2 - s[0], (path[0][2] + end[2]) / 2 - s[1]) < 10), w = o.hw + .45, r = river(mid[0], mid[2]); wet = r ? r.y : -999; decks.push([path, w, o.snug || o.id === 2746 ? 2.4 : .5]); for (const e of [0, 1]) { const way = approach(o, e); if (way) decks.push([way, w + (Q.low && o.snug ? 1.4 : .3), 0]); }          // the drawn ground sinks a cell or two before the deck begins: a slab along the road covers that
    if (ownFace(o) || h === span[0]) continue; begin();                      // the Alitao Bridge has its own stone and concrete too, in js/landmarks/sights-river.js
    if (h) { const w1 = o.len / (h[2] * 2.9); arches(0, path, w, Array.from({ length: h[2] }, (_, i) => [o.len * (i + 1) / (h[2] + 1), Math.min(w1, 7)]), h[3], .8); for (const e of [-1, 1]) {
        const o = [e * (w - .22) - .22, e * (w - .22) + .22]; if (h[4] === 'wall') beam(0, path, o[0] + .08, o[1] - .08, -.1, 1, h[5]); else beam(0, path, ...o, -.1, h[4] ? .62 : .95, h[5], STONE);
        if (h[4] === 'posts') dense(path, 2.4).forEach((q, i, p) => { const [x, z] = side(p, i, e * (w - .22)), P = r => [[x - r, z + r], [x - r, z - r], [x + r, z - r], [x + r, z + r]]; post(P(.27), q[1], q[1] + .85, h[5], BLOCK); post(P(.33), q[1] + .85, q[1] + .95, grey, CEMENT); });
      } }
    else {
      beam(0, path, -w, w, -.9, -.02, grey); for (const e of [-1, 1]) { const a = Math.min(e * w, e * (w - .32)), b = Math.max(e * w, e * (w - .32)); beam(0, path, a, b, -.3, .2, rail); beam(0, path, e * (w - .16) - .1, e * (w - .16) + .1, .78, .95, rail); beam(0, path, e * (w - .16) - .06, e * (w - .16) + .06, .46, .58, rail); }
      const p = dense(path, 2.1); p.forEach((q, i) => { for (const e of [-1, 1]) { const [x, z] = side(p, i, e * (w - .16)), a = p[Math.max(i - 1, 0)], b = p[Math.min(i + 1, p.length - 1)], L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, ux = (b[0] - a[0]) / L * .13, uz = (b[2] - a[2]) / L * .13; post([[x - ux - uz, z - uz + ux], [x - ux + uz, z - uz - ux], [x + ux + uz, z + uz - ux], [x + ux - uz, z + uz + ux]], q[1] + .15, q[1] + 1.05, rail, CEMENT); } });
      if (o.c < 4) { const a = path[0], b = end, L = o.len, P = s => a.map((v, i) => v + (b[i] - v) * s / L); for (const e of [-1, 1]) for (let k = 0; k < 10; k++) for (const s of [k * .5, L - k * .5 - .5]) beam(0, [P(s), P(s + .5)], e * (w - .16) - .12, e * (w - .16) + .12, .18, .97, k & 1 ? rail : ink); }       // black and white warning bands at both ends of a highway bridge
      for (let i = 1, m = Math.floor(o.len / 16); i <= m; i++) { const q = p[Math.round(p.length * i / (m + 1))], g = height(q[0], q[2]) - 2; if (q[1] - g > 2.5) { const j = Math.round(p.length * i / (m + 1)), [ax, az] = side(p, j, 1 - w), [bx, bz] = side(p, j, w - 1), nx = (bx - ax) / (2 * w - 2) * .6, nz = (bz - az) / (2 * w - 2) * .6; post([[ax + nz, az - nx], [bx + nz, bz - nx], [bx - nz, bz + nx], [ax - nz, az + nx]], q[1] - 1.75, q[1] - .85, grey, CEMENT); post(Array.from({ length: 14 }, (_, k) => [q[0] + Math.cos(k / 14 * 6.2832) * .75, q[2] + Math.sin(k / 14 * 6.2832) * .75]), g, q[1] - 1.7, grey, CEMENT); } }
    }
  }
}

// one material: joints and block shapes are drawn from the place on the wall, grain and moss from the surface pictures
function stoneMaterial() {
  return lit(Q.low ? new THREE.MeshLambertMaterial() : new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }), s => {
    Object.assign(s.uniforms, SURF);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 face,tint; varying vec4 vF; varying vec3 vT,vP,vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF=face; vT=tint.rgb; vP=position; vM=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nprecision highp sampler2DArray; uniform sampler2DArray uCol,uSlope; uniform float uWet; varying vec4 vF; varying vec3 vT,vP,vM; vec3 gN; float gR;
      float hh(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } vec4 mk(vec2 p){ return texture(uCol,vec3(p,10.)); }`)
      .replace('#include <map_fragment>', `
        vec3 n=normalize(vM), tu=normalize(abs(n.y)>.8?vec3(1.,0.,0.):cross(vec3(0.,1.,0.),n)), tv=cross(n,tu); bool flat_=abs(n.y)>.8, up_=n.y>.8; vec2 q=up_?vP.xz:vF.xy; float px=length(fwidth(q))+1e-4, kind=floor(vF.z+.5), layer=kind<.5?1.:9.;
        vec4 nz=mk(q/14.), nf=mk(q/2.7); vec4 c=texture(uCol,vec3(q/2.,layer)); c.rgb*=c.rgb; vec2 g=(texture(uSlope,vec3(q/2.,layer)).rg-.5)*4.*vec2(dot(tu,flat_?vec3(1.,0.,0.):cross(vec3(0.,1.,0.),n)),1.); vec3 k; gR=.9; float near=1.-smoothstep(.01,.06,px);
        if(kind<.5){ k=c.rgb*pow(vT/vec3(.68,.66,.62),vec3(2.2))*1.05; }
        else { vec2 b,sz; float id; if(kind>1.5){ sz=vec2(.34,.6); b=vec2(fract(q.x/sz.x),q.y/sz.y); id=hh(vec2(floor(q.x/sz.x),7.)); } else { sz=vec2(.66,.33); q.y+=(nz.w-.5)*.06; q.y+=.10*sin(q.y*1.9+2.)+.05*sin(q.y*5.3); float r=floor(q.y/sz.y); sz.x=mix(.40,.92,hh(vec2(mod(r,89.),5.))); float j=q.x/sz.x+hh(vec2(mod(r,97.),3.))*.9+.16*sin(q.x*2.3+r); b=vec2(fract(j),fract(q.y/sz.y)); id=hh(mod(vec2(floor(j),r),251.)); }
          vec2 e=min(b,1.-b)*sz; float rag=(nf.w-.5)*.030, jd=min(e.x,e.y)+rag, mort=1.-smoothstep(.008,.008+max(px,.012),jd), lip=smoothstep(.07,.0,jd)*(1.-mort);
          k=c.rgb*pow(vT/vec3(.55,.52,.46),vec3(2.2))*(.55+.95*id*id+.12); k*=mix(vec3(1.),mix(vec3(1.18,1.02,.80),vec3(.86,.95,.98),hh(vec2(id*91.,2.))),.6); k=mix(k,vec3(.040,.037,.030)*(1.+nf.z),mort*mix(.45,.85,near));
          g*=1.+.5*id; vec2 dir=e.x<e.y?vec2(b.x<.5?-1.:1.,0.):vec2(0.,b.y<.5?-1.:1.); g+=dir*lip*.75*near; g+=(vec2(hh(vec2(id,1.)),hh(vec2(id,2.)))-.5)*.22; }
        // black water stains that run down from the top, moss low down and in the damp, ferns' roots along ledges
        float run=smoothstep(.46,.66,mk(vec2(q.x/5.,q.y/55.+.3)).w*.65+nz.w*.35), old=kind<.5?.55:1.; k*=mix(1.,.26,run*old*(up_?.3:.85)); k*=mix(1.,.34,smoothstep(.44,.68,nz.z*.6+nf.w*.4)*old); if(n.y<-.3) k*=.62;
        float h=vP.y-vF.w, moss=smoothstep(.52,.74,nz.z*.55+nf.w*.45+.18*smoothstep(3.,.3,h)+(up_?.14:0.)-(kind<.5?.10:0.)); vec4 gr=texture(uCol,vec3(q/2.,up_?4.:9.)); vec3 mc=mix(vec3(.022,.028,.010),vec3(.058,.068,.026),nf.w); if(up_&&kind>.5) mc=mix(mc,gr.rgb*gr.rgb,.75); k=mix(k,mc*(.6+.8*c.a),moss*(n.y<-.3?.2:.8));
        float soak=max(uWet*.8,smoothstep(.7,.1,h+(nf.w-.5)*.5)); k*=mix(1.,.5,soak); gR=mix(.92,.55,soak); diffuseColor.rgb=k; gN=normalize(n+(tu*g.x+tv*g.y)*mix(.25,1.,near));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;').replace('#include <normal_fragment_begin>', 'vec3 normal=normalize((viewMatrix*vec4(gN,0.)).xyz); vec3 nonPerturbedNormal=normal;');
  }, 'stone' + (Q.low ? 'low' : ''));
}
// shrubs and ferns that root in the masonry: arching leaves
function bushes(list) {
  const p = [], n = [], c = [], i = []; for (let k = 0; k < 46; k++) { const a = hash(k, 1) * 6.283, e = .25 + hash(k, 2) * 1.15, L = .55 + .6 * hash(k, 3), w = .05 + .07 * hash(k, 4), dx = Math.cos(a), dz = Math.sin(a); for (let j = 0; j < 4; j++) { const t = j / 3, r = L * t * Math.cos(e) * (1 + .25 * t), y = L * (t * Math.sin(e) - .55 * t * t * Math.cos(e)), W = w * Math.sin(3.1416 * Math.min(1, t * .85 + .12)); for (const s of [-1, 1]) { p.push(dx * r - dz * W * s, y, dz * r + dx * W * s); n.push(dx * .4, .85, dz * .4); const v = .8 + .9 * t + .5 * (hash(k, 5) - .5); c.push(.085 * v, .125 * v, .036 * v); } if (j) { const b = k * 8 + j * 2; i.push(b - 2, b - 1, b, b, b - 1, b + 1); } } }
  const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', p], ['normal', n], ['color', c]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); g.setIndex(i); const m = new THREE.InstancedMesh(g, lit(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), null, 'bush'), list.length), M = new THREE.Matrix4(), E = new THREE.Euler();
  list.forEach(([x, y, z, s], k) => m.setMatrixAt(k, M.makeRotationFromEuler(E.set(0, hash(k, 9) * 6.28, 0)).scale(new THREE.Vector3(s, s, s)).setPosition(x, y, z))); m.castShadow = m.receiveShadow = true; return m;
}
// the finished meshes; road = the ground material, so a deck wears the same road as the land on both sides
export function bridgeMeshes(road) {
  const out = [], stone = stoneMaterial(); for (const G of parts) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(G.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(G.n), 4, true)); g.setAttribute('tint', new THREE.BufferAttribute(new Uint8Array(G.c), 4, true)); g.setAttribute('face', new THREE.Float32BufferAttribute(G.f, 4)); g.setIndex(G.i); g.computeBoundingSphere(); shed(g);
    const m = new THREE.Mesh(g, stone), { center: c, radius: r } = g.boundingSphere; m.castShadow = m.receiveShadow = true; m.userData.at = { x: c.x, y: c.y, z: c.z, r }; m.matrixAutoUpdate = false; if (G.bush.length) m.add(bushes(G.bush)); out.push(m);
  }
  const p = [], nb = [], ix = []; for (const [path, w, out] of decks) { const q = dense(path, 5), a = q[0], b = q[1], y = q[q.length - 1], z = q[q.length - 2], far = (u, v) => { const L = Math.hypot(u[0] - v[0], u[2] - v[2]) || 1; return [u[0] + (u[0] - v[0]) / L * out, u[1], u[2] + (u[2] - v[2]) / L * out]; }; q[0] = far(a, b); q[q.length - 1] = far(y, z); q.forEach((v, i) => { const k = p.length / 3; for (const o of [-w + .3, w - .3]) { const [X, Z] = side(q, i, o); p.push(X, v[1] + .015, Z); nb.push(0, 127, 0, -127); } if (i) ix.push(k - 2, k - 1, k, k, k - 1, k + 1); }); }
  const d = new THREE.BufferGeometry(); d.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); d.setAttribute('nb', new THREE.BufferAttribute(new Int8Array(nb), 4, true)); d.setIndex(ix); const e = new THREE.Mesh(d, road); e.receiveShadow = true; e.frustumCulled = false; e.renderOrder = 4; out.push(e); parts.length = decks.length = 0; G = null; return out;
}
