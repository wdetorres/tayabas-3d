// Where the roads are, to the centimetre: distance to the road edge with rounded corners, place across and along the
// road, and whether painted lines are allowed there. Pure functions over the numbers in world.js; no imports, so a
// worker can use this file. FIELD is the same thing for the graphics card.
export const LOOP = 72, REACH = 8;                                                                        // metres after which "along" starts again; how far outside a road counts
const lot = n => { n = Math.imul(n ^ n >>> 15, 0x2c1b3c6d); n = Math.imul(n ^ n >>> 12, 0x297a2d39); return ((n ^ n >>> 15) >>> 0) / 4294967296; };
const lerp = (a, b, t) => a + (b - a) * t, clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v, ease = v => { v = clamp01(v); return v * v * (3 - 2 * v); };

// What the streets of the town are made of, as they were seen from the street, by number: one entry per stretch, "surface left right metre where it ends" (the last one goes on to the end).
// surface: c concrete, p concrete patched with asphalt, s asphalt between concrete gutters, a asphalt, g gravel and earth; with 1 behind it painted lines, 5: white ones also in bends.
// each side: e earth or grass, a concrete level with the road, and raised: c concrete, r painted red, b brick, h hexagon pavers, k only a low kerb with plants behind; then the paint on its kerb: y yellow, g light green, k yellow and black
const STREETS = {
  6: 's1 a a 60|a c cy 125|a cy by', 21: 's a a', 54: 'c a a', 55: 's a a', 56: 'c c c', 57: 'p c c', 61: 'a a c 130|a a c', 62: 'a1 a a 75|a1 a c 109|a1 hg c', 63: 'a1 cg hy', 64: 'p1 c c 100|a1 c a 196|a1 hy hy 250|a1 h hy', 89: 'p c c 60|p cy cy 110|p c c', 93: 'p c c 60|c a a 165|a e c 210|a a a 258|g e e',
  109: 'a cg cg 88|a a c 136|a1 a c', 110: 'a1 c c 55|a1 c c 90|a1 cy c 112|a1 c a', 111: 'a1 a c', 112: 'p a a 125|c ry ry 270|c ry cy 285|c cy cy', 118: 'c a a 40|p a a', 125: 'c a a 20|c c k 60|c a a', 127: 'p a e', 132: 'c a a 60|c cy a 95|c a ry 110|c a a', 134: 'p c a 42|c e e 92|c a a 305|c c a 345|c a a', 135: 'c a a 215|c c a 300|c a c', 140: 'c e e 125|g e e', 141: 'c e a 126|c a a',
  253: 'p a a', 258: 'a c c', 259: 'c cy cy 62|c c c 120|c c c 215|c a a', 262: 'p e a 40|c a a', 263: 'p a c 45|c c c', 272: 'a a c', 275: 'c cg a 12|c c a 60|c a a 100|c c a 163|c a a', 279: 'p e e 60|c a a 190|c e e', 285: 'c e e 112|c e c 186|c e a', 284: 'c e e 95|p cy c 115|p cy cy 140|p cy c 190|c c c 352|c cg c', 288: 'c a a 105|c a c 125|c a a', 292: 'c k k 80|c a a', 295: 'c e a', 297: 'c a a 362|p a a', 298: 'c c e', 304: 'c c c 80|c a a', 309: 'c c a 166|c a a',
  996: 'c e e', 94: 'a1 a a 600|a1 a e 720|a1 e e', 1501: 'a1 a a', 1487: 'a1 a a 395|a1 e e', 1343: 'c1 c c',
  807: 'c c c 65|c c cy 113|c by cy 155|c a c', 809: 'c a c 55|c c a 125|c cy cy 137|c c a 190|c h a', 810: 'c e e', 817: 'c k a 53|c kg a 80|c a a', 831: 'p kg a 65|c kg a 155|c e e', 834: 'p e a', 836: 'c k k', 839: 'c k k', 840: 'c k k', 889: 'c c a 93|c e a', 890: 'c a a 88|p c c 150|c e a', 891: 'c a a 45|c hy a 88|c a a 170|p a a', 905: 'c a c', 907: 'c k a',
  1001: 'c k k', 1009: 'c a a', 1016: 'c a a', 1017: 'c a a', 1018: 'c k k', 1028: 'c a a 75|c e e', 1029: 'c a a 125|c k k', 1048: 'c e e 56|g e e', 1089: 'g e e', 1098: 'g e e', 347: 'g e e', 1094: 'g e e', 1484: 'g e e', 1485: 'g e e', 1112: 'c e e 128|g e e', 1117: 'g e e', 1162: 'p a a', 1226: 'p a a', 1233: 's a a 60|s a a', 1263: 'c a e', 1264: 'p a a', 1299: 'c5 a e 72|c5 a a 128|c5 a e', 1298: 'c c a 40|c cy a 52|c a a', 1317: 'c e e 50|c a a', 1325: 'c a a', 1348: 'p a a', 1349: 'a a a', 1439: 'c a r 48|p a a', 1449: 'c cy a 20|c ry a', 1450: 'c a a', 1500: 'a1 e e 955|s1 a a 1195|a1 a a 1213|a1 c a 1242|a1 a a', 1600: 'c a cg', 1604: 'c a a', 1605: 'c k a', 1606: 'c a a', 1607: 'a a a', 1608: 'c k a',
  290: 'c1 c c', 1479: 'c1 c c', 2591: 'c1 c c', 1497: 'a1 e e 1380|c1 c c', 2138: 'c a a', 2139: 'c a a', 2558: 'c a a', 2554: 'c5 c c', 2555: 'c5 c c', 138: 'c e e 25|g e e', 52: 'c3 e e', 1171: 'c e e', 53: 'a3 e e', 60: 'c3 e e', 633: 'c e e', 910: 'c2 e e', 124: 'c3 a a', 130: 'c3 e e', 154: 'c3 a a', 1390: 'c e e', 1391: 'c e e', 2646: 'a3 e e', 70: 'c3 e e', 369: 'a3 e e', 2657: 'c e e', 2658: 'c e e', 2739: 'c e e', 2740: 'c e e', 2741: 'c1 a a', 2232: 'c2 c c', 908: 'a1 e e 1105|s1 c a', 159: 'c3 a a 26|a1 a a', 2742: 's1 a a', 2743: 's1 a a',
  2592: 'c1 e e', 2746: 'c1 e e', 48: 'a1 e e 550|c1 e e', 2747: 'c1 e e 40|a1 e e 945|p3 e e',
  46: 'c3 e e 60|a1 e e', 47: 'c3 e e', 2230: 'a1 e e 225|c3 e e', 50: 'p3 e e', 51: 'p3 e e', 2647: 'p3 e e',
  2047: 's1 a cy 112|s1 e cy 160|s1 e c', 2520: 'c e e', 2552: 'c e a', 2589: 'c e e', 2590: 'c e e', 2651: 'a a a', 2659: 'g e e', 2680: 'p a a 10|p a r 30|p a a', 2687: 'g e e 22|c a a', 2690: 'p a a', 2635: 'c a a', 2636: 'c a a', 2637: 'c a a', 2638: 'c a a', 2643: 'c a a', 2644: 'c a a',
};
const EDGES = 'eacrbhk', PAINTS = ' ygk', TARS = { c: 0, s: 1, a: 2, p: 3, g: 0 }, edge = t => EDGES.indexOf(t[0]) + 8 * (t[1] ? PAINTS.indexOf(t[1]) : 0), PAVED = edge('a'), table = {};
export const stretches = id => table[id] ??= (STREETS[id] || '').split('|').filter(Boolean).map(t => { const [s, l, r, to] = t.split(' '); return { bare: s[0] === 'g', tar: TARS[s[0]], lines: +(s[1] || 0) % 4, plain: s[1] === '5', left: edge(l), right: edge(r), to: +(to ?? 1e9) }; });
// for the point s metres along a street: tar 0 none, 1 a strip over wider concrete, 2 full width, 3 patches; lines 0 none, 1 white, 2 white with a double yellow middle, 3 none on a main road; left and right as above, kind + 8 * paint
export function paving(o, x, z, s = 0) {
  const far = Math.hypot(x, z + 60), main = o.c < 3, q = stretches(o.id).find(q => s < q.to), side = o.paved && o.c < 7 && !o.bridge && far < 480 ? PAVED : 0;
  if (q) return { ...q, lines: q.lines || (main ? 3 : 0) };
  const tar = !o.paved || o.c > 6 || far < 900 && o.c !== 1 ? 0 : main || o.c === 3 && lot(o.id) < .5 ? 2 : 0;
  return { tar, left: side, right: side, lines: !o.paved || o.hw < 2.7 || !main && o.c !== 3 ? 0 : far < 900 && o.c !== 1 ? main ? 3 : 0 : 1 };
}
export const raised = e => (e & 7) > 1, walkOf = e => (e & 7) < 2 ? 0 : (e & 7) === 6 ? .16 : 1.45;      // how wide the raised part of a side is
export const kerbed = (x, z, m) => Math.hypot(x, z + 60) < m || Math.hypot(x + 690, z - 1090) < 330 || Math.hypot(x - 2475, z - 1560) < 400 || Math.hypot(x + 785, z + 1190) < 60 || Math.hypot(x + 4662, z - 6368) < 60;   // the centre, the highway at the city hall, the bypass in Mateuna, at the bridge of la Ese and before that of Gibanga
// one record of 12 numbers per street piece, ready for the field
export function pieces(W) {
  if (W.pieces) return W.pieces; const S = W.seg, P = W.pieces = new Float32Array(S.n * 12), ways = new Map(), ends = (o, e) => W.key(o.p[e ? o.p.length - 3 : 0], o.p[e ? o.p.length - 2 : 1]);
  for (const o of W.ways) for (let i = 0; i < o.p.length; i += 3) { const k = W.key(o.p[i], o.p[i + 1]); (ways.get(k) || ways.set(k, []).get(k)).push(o); }
  for (const o of W.ways) {
    const n = o.p.length / 3 - 1, cap = e => { const k = ends(o, e), near = ways.get(k); if (near.length < 3 && !near.some(w => w !== o && ends(w, 0) !== k && ends(w, 1) !== k)) return 1; let w = 0; for (const q of near) if (q !== o) w = Math.max(w, q.hw); return w ? Math.max(1, o.hw / w) : 1; };   // a wide street ending on a narrow one must not stick out behind it
    const c0 = cap(0), c1 = cap(1), stop = e => { const k = ends(o, e); return ways.get(k).some(w => w !== o && ends(w, 0) !== k && ends(w, 1) !== k); }, s0 = stop(0), s1 = stop(1);
    for (let i = 0; i < n; i++) {
      const k = o.first + i, pave = paving(o, S.ax[k], S.az[k], S.s[k] + S.len[k] / 2); let turn = 0;
      if (pave.lines === 1 && !pave.plain && o.c < 2) for (const j of [-2, -1, 0, 1]) { const a = k + j, b = a + 1; if (a < o.first || b >= o.first + n) continue; turn += Math.abs(Math.atan2((S.bx[a] - S.ax[a]) * (S.bz[b] - S.az[b]) - (S.bz[a] - S.az[a]) * (S.bx[b] - S.ax[b]), (S.bx[a] - S.ax[a]) * (S.bx[b] - S.ax[b]) + (S.bz[a] - S.az[a]) * (S.bz[b] - S.az[b]))); }
      const lines = pave.lines === 1 && (turn > .22 || o.bridge && o.c < 2 && !pave.plain) ? 2 : pave.lines;
      P.set([S.ax[k], S.az[k], S.bx[k], S.bz[k], o.hw, S.s[k] % LOOP, o.c + 16 * pave.tar + 64 * (o.paved && !pave.bare ? 1 : 0) + 128 * lines + 512 * (o.bridge ? 1 : 0) + 1024 * pave.right + 65536 * pave.left, lot(o.id) * .5 + (s0 && i === 0 || s1 && i === n - 1 ? .5 : 0), i ? 1 : c0, i < n - 1 ? 1 : c1, o.id, 0], k * 12);
    }
  }
  return P;
}
// a corner is rounded by the square of the narrower street: tight between the houses of the old town, wide on the highway
// the same sum the graphics card does, for one point: {d: metres outside the edge, o: across, s: along, lines: 0..1, way, edge: what lies on this side}
export function roadAt(W, x, z, skip) {
  const P = pieces(W), B = W.segB, len = (a, b) => Math.sqrt(a * a + b * b), c = B.cell(x, z), near = []; if (c < 0) return null; let own = null, m = 99;
  for (let i = B.start[c]; i < B.start[c + 1]; i++) {
    const k = B.items[i] * 12, hw = P[k + 4], out = hw + REACH; if (x < P[k] - out && x < P[k + 2] - out || x > P[k] + out && x > P[k + 2] + out || z < P[k + 1] - out && z < P[k + 3] - out || z > P[k + 1] + out && z > P[k + 3] + out) continue; if (skip && skip(W.ways[P[k + 10]])) continue; const dx = P[k + 2] - P[k], dz = P[k + 3] - P[k + 1], l = len(dx, dz) || .01, ux = dx / l, uz = dz / l, qx = x - P[k], qz = z - P[k + 1], a = qx * ux + qz * uz, lat = qx * uz - qz * ux, past = a < 0 ? -a : a > l ? a - l : 0;
    const dist = len(lat, past * (a < 0 ? P[k + 8] : P[k + 9])), d = dist - hw; if (d > REACH) continue; const e = { d, ux, uz, hw, past, c: P[k + 6] & 15, code: P[k + 6], way: P[k + 10], o: lat < 0 ? -dist : dist, s: P[k + 5] + (a < 0 ? 0 : a > l ? l : a), key: Math.max(d, 0) * 100 + past * 20 + (P[k + 6] & 15) * 10 + P[k + 7] * 8 + dist * .01 };
    near.push(e); if (d < m) m = d; if (!own || e.key < own.key) own = e;
  }
  if (!own) return null; let r = m, lines = 1;
  for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) { const a = near[i], b = near[j], k = Math.min(7, .2 * Math.min(a.hw, b.hw) ** 2) * Math.abs(a.ux * b.uz - a.uz * b.ux) * (1 - ease(a.past / 2.4)) * (1 - ease(b.past / 2.4)), h = k - Math.abs(a.d - b.d); if (k > .3 && h > 0) r = Math.min(r, Math.min(a.d, b.d) - h * h / (4 * k)); }
  for (const b of near) if (b.way !== own.way && Math.abs(own.ux * b.uz - own.uz * b.ux) > .35) lines = Math.min(lines, ease((Math.max(b.d, b.c > own.c + 1 && own.c < 4 ? -own.d - 1 : -9) - .2) / .8));
  return { d: r, o: own.o, s: own.s, lines, way: W.ways[own.way], ux: own.ux, uz: own.uz, edge: own.code >> (own.o < 0 ? 10 : 16) & 63 };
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
  void main(){ vec2 p=uAt.xy+vUv*uAt.z; ivec2 g=ivec2(vUv*float(uN)); vec4 q=px(g.y*uN+g.x); int at=int(q.x), n=int(q.y), N=0; float m=99., best=1e9; vec2 U[12]; vec4 K[12]; float C[12], R[12], gap=99.; vec2 G[12]; int T[12], tar=0; bool mix_=false; vec2 u=vec2(1.,0.); float across=0., along=0., cls=9., way=-1., deep=0.; int kind=0;
    for(int i=0;i<n;i++){ vec4 a=px(at+i*3), b=px(at+i*3+1), c=px(at+i*3+2); vec2 e=a.zw-a.xy; float l=max(length(e),.01); e/=l; vec2 v=p-a.xy; float t=dot(v,e), lat=v.x*e.y-v.y*e.x, past=max(max(-t,t-l),0.), r=length(vec2(lat,past*(t<0.?c.x:c.y))), d=r-b.x; if(d>${REACH}.) continue;
      int k=int(b.z+.5); float cl=float(k&15), key=max(d,0.)*100.+past*20.+cl*10.+b.w*8.+r*.01; if(key<best){ best=key; u=e; across=lat<0.?-r:r; along=b.y+clamp(t,0.,l); cls=cl; way=c.z; kind=k; deep=d; } m=min(m,d); if(N<12){ U[N]=e; K[N]=vec4(d,max(-t,t-l),b.x,c.z); C[N]=cl; R[N]=key; T[N]=(k>>4)&3; vec2 z=past>0.?(t<0.?-e:e):vec2(0.); float s=t<0.?c.x:c.y; G[N]=(d>0.?100.:0.)*(lat*vec2(e.y,-e.x)+past*s*s*z)/max(r,.01)+20.*z; N++; } }
    // metres to where asphalt meets concrete: how far the best placed piece of the own kind still wins against every piece of the other
    tar=(kind>>4)&3; for(int i=0;i<N;i++) mix_=mix_||T[i]!=tar; if(mix_){ gap=0.; for(int i=0;i<N;i++) if(T[i]==tar){ float own=99., still=K[i].x>0.||K[i].y>0.?0.:1.; for(int j=0;j<N;j++) if(T[j]!=tar){ float D=R[j]-R[i]; if(D<=0.){ own=0.; break; }
      own=min(own,min(D*.01-min(K[i].x,0.),D*.05-min(K[i].y,0.))); if(still<.5||D<100.*max(K[j].x,0.)+20.*max(K[j].y,0.)) own=min(own,D/max(length(G[j]-G[i]),1.)); } gap=max(gap,own); } }
    float r=m, vis=1.; for(int i=0;i<N;i++){ for(int j=i+1;j<N;j++){ float s=abs(U[i].x*U[j].y-U[i].y*U[j].x), k=min(7.,.2*min(K[i].z,K[j].z)*min(K[i].z,K[j].z))*s*(1.-smoothstep(0.,2.4,K[i].y))*(1.-smoothstep(0.,2.4,K[j].y)), h=k-abs(K[i].x-K[j].x); if(k>.3&&h>0.) r=min(r,min(K[i].x,K[j].x)-h*h/(4.*k)); }
      if(K[i].w!=way&&abs(u.x*U[i].y-u.y*U[i].x)>.35) vis=min(vis,smoothstep(.2,1.,max(K[i].x,C[i]>cls+1.&&cls<4.?-deep-1.:-9.))); }
    float w=along/${LOOP}.*6.2831853; o0=vec4(min(r,${REACH}.),across,vec2(cos(w),sin(w))*(.25+.75*vis)); o1=vec4((float(tar)*64.+floor(min(gap/(2.*dFdx(p.x)),1.)*63.+.5))/255.,float(((kind>>6)&1)*64+((kind>>(across<0.?10:16))&63))/255.,vec4(0.,.5,1.,.3)[(kind>>7)&3],float((kind>>9)&1)); }`;
