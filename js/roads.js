// Where the roads are, to the centimetre: distance to the road edge with rounded corners, place across and along the
// road, and whether painted lines are allowed there. Pure functions over the numbers in world.js; no imports, so a
// worker can use this file. FIELD is the same thing for the graphics card.
export const LOOP = 72, REACH = 8;                                                                        // metres after which "along" starts again; how far outside a road counts
const lot = n => { n = Math.imul(n ^ n >>> 15, 0x2c1b3c6d); n = Math.imul(n ^ n >>> 12, 0x297a2d39); return ((n ^ n >>> 15) >>> 0) / 4294967296; };
const lerp = (a, b, t) => a + (b - a) * t, clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v, ease = v => { v = clamp01(v); return v * v * (3 - 2 * v); };

// what a street is made of: asphalt 0 none, 1 a strip over wider concrete, 2 full width, 3 none but with the raised walk of a town street (1 has it too); lines 0 none, 1 white, 2 white with a double yellow middle, 3 none on a main road
// the streets of the town that have asphalt, and those of them with lines, as they were seen from the street; all others are bare concrete
const TAR = new Set([6, 54, 61, 62, 63, 64, 110, 111, 253, 295, 831, 905, 1162, 1500, 1607, 2047, 2651, 2680]), LINES = new Set([6, 61, 62, 63, 64, 110, 111, 905, 1500, 2047]);
const WALKS = new Set([57, 62, 63, 64, 109, 110, 284, 304, 905, 1233, 1349, 2047]);                         // main roads with a pavement; other main roads have none
export function paving(o, x, z) {
  const town = Math.hypot(x, z + 60) < 900, main = o.c < 3, bare = town && o.c !== 1 && !TAR.has(o.id), tar = !o.paved || o.c > 6 ? 0 : main ? bare ? WALKS.has(o.id) ? 3 : 0 : town && WALKS.has(o.id) ? 1 : 2 : town && o.c < 6 && o.hw >= 2.4 ? bare ? 3 : 1 : o.c === 3 && lot(o.id) < .5 ? 2 : 0;
  return { tar, walk: tar === 1 || tar === 3, lines: !o.paved || o.hw < 2.7 || !main && o.c !== 3 ? 0 : town && o.c !== 1 && !LINES.has(o.id) ? main ? 3 : 0 : 1, town };
}
// one record of 12 numbers per street piece, ready for the field
export function pieces(W) {
  if (W.pieces) return W.pieces; const S = W.seg, P = W.pieces = new Float32Array(S.n * 12), ways = new Map(), ends = (o, e) => W.key(o.p[e ? o.p.length - 3 : 0], o.p[e ? o.p.length - 2 : 1]);
  for (const o of W.ways) for (let i = 0; i < o.p.length; i += 3) { const k = W.key(o.p[i], o.p[i + 1]); (ways.get(k) || ways.set(k, []).get(k)).push(o); }
  for (const o of W.ways) {
    const n = o.p.length / 3 - 1, cap = e => { const k = ends(o, e), near = ways.get(k); if (near.length < 3 && !near.some(w => w !== o && ends(w, 0) !== k && ends(w, 1) !== k)) return 1; let w = 0; for (const q of near) if (q !== o) w = Math.max(w, q.hw); return w ? Math.max(1, o.hw / w) : 1; };   // a wide street ending on a narrow one must not stick out behind it
    const c0 = cap(0), c1 = cap(1), stop = e => { const k = ends(o, e); return ways.get(k).some(w => w !== o && ends(w, 0) !== k && ends(w, 1) !== k); }, s0 = stop(0), s1 = stop(1);
    for (let i = 0; i < n; i++) {
      const k = o.first + i, pave = paving(o, S.ax[k], S.az[k]); let turn = 0;
      if (pave.lines === 1 && o.c < 2) for (const j of [-2, -1, 0, 1]) { const a = k + j, b = a + 1; if (a < o.first || b >= o.first + n) continue; turn += Math.abs(Math.atan2((S.bx[a] - S.ax[a]) * (S.bz[b] - S.az[b]) - (S.bz[a] - S.az[a]) * (S.bx[b] - S.ax[b]), (S.bx[a] - S.ax[a]) * (S.bx[b] - S.ax[b]) + (S.bz[a] - S.az[a]) * (S.bz[b] - S.az[b]))); }
      const lines = pave.lines === 1 && (turn > .22 || o.bridge && o.c < 2) ? 2 : pave.lines;
      P.set([S.ax[k], S.az[k], S.bx[k], S.bz[k], o.hw, S.s[k] % LOOP, o.c + 16 * pave.tar + 64 * (o.paved ? 1 : 0) + 128 * lines + 512 * (o.bridge ? 1 : 0), lot(o.id) * .5 + (s0 && i === 0 || s1 && i === n - 1 ? .5 : 0), i ? 1 : c0, i < n - 1 ? 1 : c1, o.id, 0], k * 12);
    }
  }
  return P;
}
// the same sum the graphics card does, for one point: {d: metres outside the edge, o: across, s: along, lines: 0..1, way}
export function roadAt(W, x, z, skip) {
  const P = pieces(W), B = W.segB, c = B.cell(x, z), near = []; if (c < 0) return null; let own = null, m = 99;
  for (let i = B.start[c]; i < B.start[c + 1]; i++) {
    const k = B.items[i] * 12, hw = P[k + 4]; if (skip && skip(W.ways[P[k + 10]])) continue; const dx = P[k + 2] - P[k], dz = P[k + 3] - P[k + 1], l = Math.hypot(dx, dz) || .01, ux = dx / l, uz = dz / l, qx = x - P[k], qz = z - P[k + 1], a = qx * ux + qz * uz, lat = qx * uz - qz * ux, past = a < 0 ? -a : a > l ? a - l : 0;
    const dist = Math.hypot(lat, past * (a < 0 ? P[k + 8] : P[k + 9])), d = dist - hw; if (d > REACH) continue; const e = { d, ux, uz, hw, past, c: P[k + 6] & 15, way: P[k + 10], o: lat < 0 ? -dist : dist, s: P[k + 5] + (a < 0 ? 0 : a > l ? l : a), key: Math.max(d, 0) * 100 + past * 20 + (P[k + 6] & 15) * 10 + P[k + 7] * 8 + dist * .01 };
    near.push(e); if (d < m) m = d; if (!own || e.key < own.key) own = e;
  }
  if (!own) return null; let r = m, lines = 1;
  for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) { const a = near[i], b = near[j], k = Math.min(7, 1.5 + 1.3 * Math.min(a.hw, b.hw)) * Math.abs(a.ux * b.uz - a.uz * b.ux) * (1 - ease(a.past / 2.4)) * (1 - ease(b.past / 2.4)), h = k - Math.abs(a.d - b.d); if (k > .3 && h > 0) r = Math.min(r, Math.min(a.d, b.d) - h * h / (4 * k)); }
  for (const b of near) if (b.way !== own.way && Math.abs(own.ux * b.uz - own.uz * b.ux) > .35) lines = Math.min(lines, ease((Math.max(b.d, b.c > own.c + 1 && own.c < 4 ? -own.d - 1 : -9) - .2) / .8));
  return { d: r, o: own.o, s: own.s, lines, way: W.ways[own.way], ux: own.ux, uz: own.uz };
}
// for one square of the map: which pieces reach which of its n x n cells, packed for the graphics card (4 numbers a pixel)
export function fieldCells(W, x0, z0, size, n, out) {
  const P = pieces(W), B = W.segB, C = 64, seen = new Set(), step = size / n, lists = Array.from({ length: n * n }, () => []);
  for (let z = z0 - 24; z < z0 + size + 24 + C; z += C) for (let x = x0 - 24; x < x0 + size + 24 + C; x += C) { const c = B.cell(x, z); if (c >= 0) for (let i = B.start[c]; i < B.start[c + 1]; i++) seen.add(B.items[i]); }
  for (const s of seen) {
    const k = s * 12, m = P[k + 4] + REACH, ax = P[k], az = P[k + 1], bx = P[k + 2], bz = P[k + 3], l = Math.hypot(bx - ax, bz - az) || .01, far = m + step * .708;
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - m - x0) / step)), i1 = Math.min(n - 1, Math.floor((Math.max(ax, bx) + m - x0) / step)), j0 = Math.max(0, Math.floor((Math.min(az, bz) - m - z0) / step)), j1 = Math.min(n - 1, Math.floor((Math.max(az, bz) + m - z0) / step));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = x0 + (i + .5) * step - ax, z = z0 + (j + .5) * step - az, t = clamp01((x * (bx - ax) + z * (bz - az)) / (l * l)); if (Math.hypot(x - t * (bx - ax), z - t * (bz - az)) < far) lists[j * n + i].push(k); }
  }
  let at = n * n; const max = out.length / 4;
  lists.forEach((q, c) => { const fit = Math.min(q.length, 40, Math.floor((max - at) / 3)); out[c * 4] = at; out[c * 4 + 1] = fit; for (let i = 0; i < fit; i++, at += 3) for (let v = 0; v < 12; v++) out[at * 4 + v] = P[q[i] + v]; });
  return at;                                                                                                // pixels used
}
export const FIELD = `precision highp float; precision highp int; in vec2 vUv; uniform sampler2D uList; uniform vec3 uAt; uniform int uN; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
  vec4 px(int i){ int w=textureSize(uList,0).x; return texelFetch(uList,ivec2(i%w,i/w),0); }
  void main(){ vec2 p=uAt.xy+vUv*uAt.z; ivec2 g=ivec2(vUv*float(uN)); vec4 q=px(g.y*uN+g.x); int at=int(q.x), n=int(q.y), N=0; float m=99., best=1e9; vec2 U[12]; vec4 K[12]; float C[12]; vec2 u=vec2(1.,0.); float across=0., along=0., cls=9., way=-1., deep=0.; int kind=0;
    for(int i=0;i<n;i++){ vec4 a=px(at+i*3), b=px(at+i*3+1), c=px(at+i*3+2); vec2 e=a.zw-a.xy; float l=max(length(e),.01); e/=l; vec2 v=p-a.xy; float t=dot(v,e), lat=v.x*e.y-v.y*e.x, past=max(max(-t,t-l),0.), r=length(vec2(lat,past*(t<0.?c.x:c.y))), d=r-b.x; if(d>${REACH}.) continue;
      int k=int(b.z+.5); float cl=float(k&15), key=max(d,0.)*100.+past*20.+cl*10.+b.w*8.+r*.01; if(key<best){ best=key; u=e; across=lat<0.?-r:r; along=b.y+clamp(t,0.,l); cls=cl; way=c.z; kind=k; deep=d; } m=min(m,d); if(N<12){ U[N]=e; K[N]=vec4(d,past,b.x,c.z); C[N]=cl; N++; } }
    float r=m, vis=1.; for(int i=0;i<N;i++){ for(int j=i+1;j<N;j++){ float s=abs(U[i].x*U[j].y-U[i].y*U[j].x), k=min(7.,1.5+1.3*min(K[i].z,K[j].z))*s*(1.-smoothstep(0.,2.4,K[i].y))*(1.-smoothstep(0.,2.4,K[j].y)), h=k-abs(K[i].x-K[j].x); if(k>.3&&h>0.) r=min(r,min(K[i].x,K[j].x)-h*h/(4.*k)); }
      if(K[i].w!=way&&abs(u.x*U[i].y-u.y*U[i].x)>.35) vis=min(vis,smoothstep(.2,1.,max(K[i].x,C[i]>cls+1.&&cls<4.?-deep-1.:-9.))); }
    float w=along/${LOOP}.*6.2831853; o0=vec4(min(r,${REACH}.),across,vec2(cos(w),sin(w))*(.25+.75*vis)); o1=vec4(vec4(0.,.5,1.,.38)[(kind>>4)&3],float((kind>>6)&1),vec4(0.,.5,1.,.3)[(kind>>7)&3],float((kind>>9)&1)); }`;
