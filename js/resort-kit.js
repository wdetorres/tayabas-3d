// What the resorts are made of: rock, thatch, bamboo, leaves, clear and milky water, and rounded figures (Gaia, dinosaur, rock arch).
// Wild is a Mason with natural surfaces: same axes, same calls, other `type` numbers. A Site shows its far version at once and
// builds the near one a few milliseconds per frame when the viewer comes close; it is thrown away again further off.
import * as THREE from 'three';
import { height, hash, W } from './world.js';
import { Q, lit } from './light.js';
import { SURF } from './surfaces.js';
import { hex } from './kit.js';
import { waterMaterial } from './extras.js';
import { Mason, opening, chamfer, LIME, BLOCK, WOOD, SHEET, DARK, PAINT, PAVE, TRIM, GLOW } from './masonry.js';
import { grow } from './resort-ground.js';

export const ROCK = 0, THATCH = 1, SHINGLE = 2, BAMBOO = 3, SCALE = 4, LEAF = 5, TILE = 6, PEBBLE = 7, SKIN = 8, LAWN = 9;
export const lamps = [];                                                     // lamp heads [x, y, z] in world metres, for lampLight()
export const lerp = (a, b, t) => a + (b - a) * t, pick = (l, k) => l[Math.floor(k * l.length) % l.length], shade = (c, k) => c.map(v => Math.min(255, v * k));

let wild;
function wildMaterial() {
  if (wild) return wild; const M = Q.low ? THREE.MeshLambertMaterial : THREE.MeshStandardMaterial;
  return wild = lit(new M({ side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }), s => {
    Object.assign(s.uniforms, SURF);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 tint, face; varying vec4 vC, vFc; varying vec3 vWn, vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvC=tint; vFc=face; vWn=normal; vW=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray; uniform sampler2DArray uCol,uSlope; varying vec4 vC,vFc; varying vec3 vWn,vW; uniform float uWet; vec2 bump=vec2(0.); float ruf=.9;
      vec4 mk(vec2 p,float m){ return texture(uCol,vec3(p/m,10.)); } float h1(float a){ return fract(sin(a*91.7+3.1)*437.58); } float h2(vec2 a){ return fract(sin(dot(a,vec2(12.9,78.2)))*437.58); }
      float bar(float x,float p,float w){ float f=fwidth(x)/p, d=abs(fract(x/p)-.5)*p; return (1.-smoothstep(w,w+fwidth(x)+.002,d))*(1.-smoothstep(.25,.7,f)); }
      vec3 tri(float L,float m){ vec3 a=abs(vWn); a*=a; a*=a; a/=a.x+a.y+a.z; vec3 p=vW/m; return texture(uCol,vec3(p.zy,L)).rgb*a.x+texture(uCol,vec3(p.xz,L)).rgb*a.y+texture(uCol,vec3(p.xy,L)).rgb*a.z; }`)
      .replace('#include <color_fragment>', `{
        float ty=floor(vFc.z+.02), wear=vC.a, moss=vFc.w, up=smoothstep(.3,.9,vWn.y); vec2 q=vFc.xy, side=abs(vWn.y)>.75?vW.xz:vec2(dot(vW.xz,normalize(vec2(vWn.z,-vWn.x)+1e-5)),vW.y); vec3 k=vC.rgb;
        vec4 n1=mk(side,5.), n2=mk(side.yx+3.7,19.); float fin=n1.w, blo=n2.z, near=1.-smoothstep(.02,.09,fwidth(side.x)+fwidth(side.y));
        if(ty<.5||ty>6.5&&ty<7.5){ float L=ty<.5?9.:2., m=ty<.5?1.9:1.3; vec3 mean=textureLod(uCol,vec3(.5,.5,L),12.).rgb; k*=mix(vec3(1.),tri(L,m)/mean,.95)*(.82+.36*blo); bump=(texture(uSlope,vec3(side/m,L)).rg-.5)*2.6;
          float ms=smoothstep(.52,.80,moss*.55+blo*.45+fin*.25+up*wear*.55-.12); k=mix(k,mix(vec3(.17,.22,.08),vec3(.40,.47,.18),fin*fin*1.3),ms*step(ty,.5)*.85); }
        else if(ty<1.5){ float s=mk(vec2(q.x*26.,q.y*1.3),16.).w, t=mk(vec2(q.x*9.,q.y*.8)+5.,16.).w, l=fract(q.y/.34+.35*(t-.5)); k*=(.50+.62*s+.42*t)*(.80+.4*blo); k*=1.-.38*smoothstep(.72,1.,l)*near; k=mix(k,vec3(.30,.34,.17)*(.6+.8*s),.55*smoothstep(.55,.75,blo*.6+moss*.2+fin*.3)*wear); bump=vec2((s-.5)*1.5,-.35*l)*near; ruf=1.; }
        else if(ty<2.5){ float r=q.y/.27, j=floor(r), x=q.x/.21+h1(j)*7., i=floor(x), id=h2(vec2(i,j)), f=fract(r), e=min(fract(x),1.-fract(x)); k*=mix(1.,.70+.55*id,near)*(.80+.4*blo); k*=1.-near*(.5*smoothstep(.09,.02,e)*.8+.45*smoothstep(.16,.0,f)); k*=.9+.2*mk(vec2(q.x*9.,q.y*1.5),16.).w; k=mix(k,vec3(.25,.29,.13),.45*wear*smoothstep(.6,.8,blo*.7+fin*.35)); bump=vec2((id-.5)*.5,-.35)*near; }
        else if(ty<3.5){ float p=.085, u=q.x/p, i=floor(u), s=fract(u)-.5, a=near*step(.0011,abs(q.x)), id=h1(i+floor(vW.x+vW.z)*step(abs(q.x),.001)); k*=mix(1.,(1.12-1.9*s*s)*(.80+.36*id),a); float nd=fract(q.y/.42+id*3.); k*=1.-.45*smoothstep(.035,.0,abs(nd-.5))*near; k*=.84+.3*mk(vec2(q.x*8.,q.y*.6),16.).w; k=mix(k,vec3(.42,.43,.38),wear*.55*smoothstep(.45,.8,blo+.3*(id-.5))); bump=vec2(s*2.2*a,0.); ruf=.55; }
        else if(ty<4.5){ vec2 g=q/vec2(.62,.70); float best=0.,tone=.5,mid=0.,rim=0.; for(int r=1;r>=0;r--){ float j=floor(g.y)+float(r), x=g.x+.5*mod(j,2.)+.22*(h1(j)-.5), i=floor(x), id=h2(vec2(i,j)); vec2 c=vec2(fract(x)-.5,j+.98-g.y); float t=c.y/(1.38+.2*id), w=.60*sqrt(max(sin(3.1416*clamp(t*.92+.08,0.,1.)),0.))*(1.-.35*t), e=w-abs(c.x); if(best<.5&&t<1.&&e>0.){ best=1.; tone=id; mid=smoothstep(.045,.0,abs(c.x)); rim=smoothstep(.10,.0,e)+.6*smoothstep(.35,.0,t); } }
          vec3 y=k*vec3(1.35,1.22,.72); k=mix(k*.45,mix(k*.74,y,tone),mix(.62,best,near)); k*=1.-.42*rim*near; k+=.10*mid*near*vC.rgb; k*=.86+.28*blo; bump=vec2(0.,-.55*rim)*near; ruf=.62; }
        else if(ty<5.5){ k*=.80+.4*fin; k*=1.+.16*smoothstep(.10,.0,abs(q.x))-.10*smoothstep(.5,1.,abs(q.x)); ruf=.6; }
        else if(ty<6.5){ vec2 c=floor(q/.12); float g=max(bar(q.x+.06,.12,.006),bar(q.y+.06,.12,.006)); k*=mix(1.,.86+.24*h2(c),near); k=mix(k,k*.8+.12,g); vec4 cw=mk(vW.xz*.7+uTime*.05,9.); vec2 cp=vW.xz+(cw.zw-.5)*1.6; float ca=mk(cp+vec2(uTime*.11,uTime*.07),3.1).x*mk(cp.yx-vec2(uTime*.09,uTime*.12),4.3).x; k*=.95+.22*smoothstep(.30,.0,ca)*(.5+.8*cw.z)*(1.-uWet)*(1.-smoothstep(.02,.07,fwidth(vW.x)+fwidth(vW.z))); ruf=.4; }
        else if(ty<8.5){ k*=.95+.09*fin+.05*(blo-.5); k=mix(k,k*vec3(.62,.62,.56),wear*.6*smoothstep(.45,.8,mk(vec2(side.x*3.,side.y*.3),16.).w)); ruf=.52; }
        else { vec3 mean=textureLod(uCol,vec3(.5,.5,4.),12.).rgb; k*=texture(uCol,vec3(vW.xz/1.8,4.)).rgb/mean*(.8+.4*blo); bump=(texture(uSlope,vec3(vW.xz/1.8,4.)).rg-.5)*2.; ruf=.95; }
        #ifdef STANDARD
          ruf=mix(ruf,ruf*.45,uWet*(ty>.5&&ty<1.5?.2:.8));
        #endif
        k*=1.-.26*uWet*step(ty,3.5); diffuseColor.rgb=pow(max(k,0.),vec3(2.2))*.82; }`);
    if (!Q.low) s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=ruf;')
      .replace('#include <normal_fragment_maps>', `{ vec3 n=normalize(vWn), t=abs(n.y)>.75?vec3(1.,0.,0.):normalize(vec3(n.z,0.,-n.x)), u=cross(n,t); if(abs(n.y)>.75) u=vec3(0.,0.,1.); normal=normalize((viewMatrix*vec4(normalize(n-t*bump.x-u*bump.y),0.)).xyz)*(gl_FrontFacing?1.:-1.); }`);
  }, 'wild');
}

export class Wild extends Mason {
  mesh() { const m = new THREE.Mesh(this.geometry(), wildMaterial()); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; return m; }
  // finished points (local) with their normals and colours, sharing corners: P, N, C flat lists, I = corner numbers; uv in metres
  raw(P, N, C, I, type, wear = .2, uv = null) {
    const n = P.length / 3, need = (this.nv + n) * 7; if (need > this.F.length) { const L = Math.max(need, this.F.length * 2), f = new Float32Array(L), e = new Uint8Array(Math.ceil(L / 7) * 8); f.set(this.F); e.set(this.B.subarray(0, this.nv * 8)); this.F = f; this.B = e; } if (this.ni + I.length > this.I.length) { const i = new Uint32Array(Math.max(this.ni + I.length, this.I.length * 2)); i.set(this.I); this.I = i; }
    const { F, B, s, c, o } = this, k = this.nv; for (let j = 0; j < n; j++) {
      const a = P[j * 3], b = P[j * 3 + 1], d = P[j * 3 + 2], u = N[j * 3], v = N[j * 3 + 1], w = N[j * 3 + 2], i = (k + j) * 7, e = (k + j) * 8; F[i] = o[0] + a * s + d * c; F[i + 1] = o[1] + b; F[i + 2] = o[2] - a * c + d * s; F[i + 3] = uv ? uv[j * 2] : a; F[i + 4] = uv ? uv[j * 2 + 1] : b; F[i + 5] = type; F[i + 6] = Math.min(1, Math.max(0, 1 - (F[i + 1] - this.ground) / this.damp));
      B[e] = (u * s + w * c) * 127; B[e + 1] = v * 127; B[e + 2] = (-u * c + w * s) * 127; B[e + 3] = 0; B[e + 4] = C[j * 3]; B[e + 5] = C[j * 3 + 1]; B[e + 6] = C[j * 3 + 2]; B[e + 7] = wear * 255;
    }
    for (let j = 0; j < I.length; j++) this.I[this.ni + j] = I[j] + k; this.nv += n; this.ni += I.length;
  }
  // round bar along points [[x, y, z], ...]; r = one radius or a function of 0..1
  tube(pts, r, col, type = SKIN, n = 8, wear = .2) {
    if (this.lo) n = 3; const R = typeof r === 'function' ? r : () => r, P = [], N = [], C = [], I = [], uv = [], m = pts.length; let v = 0, ref = [0, 0, 1];
    for (let i = 0; i < m; i++) {
      const a = pts[Math.max(i - 1, 0)], b = pts[Math.min(i + 1, m - 1)], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1; d.forEach((q, k) => d[k] = q / l); if (Math.abs(d[0] * ref[0] + d[1] * ref[1] + d[2] * ref[2]) > .95) ref = [1, 0, 0]; if (i) v += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]);
      let u = [d[1] * ref[2] - d[2] * ref[1], d[2] * ref[0] - d[0] * ref[2], d[0] * ref[1] - d[1] * ref[0]]; const q = Math.hypot(...u); u = u.map(x => x / q); const w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], rr = R(i / (m - 1)); ref = w.map(v => -v);
      for (let j = 0; j <= n; j++) { const a2 = j / n * 6.28319, cs = Math.cos(a2), sn = Math.sin(a2), t = [0, 1, 2].map(k => u[k] * cs + w[k] * sn); P.push(pts[i][0] + t[0] * rr, pts[i][1] + t[1] * rr, pts[i][2] + t[2] * rr); N.push(...t); C.push(...(typeof col === 'function' ? col(i / (m - 1)) : col)); uv.push(type === BAMBOO ? 0 : a2 * Math.max(rr, .1), v); if (i && j) { const k = i * (n + 1) + j; I.push(k - n - 1, k, k - 1, k - n - 2, k - n - 1, k - 1); } }
    } this.raw(P, N, C, I, type, wear, uv);
  }
  // roof or mound over a plan ring [[x, z], ...]: every step of prof [share of the ring, height] is one band, seen flat on each side
  loft(ring, prof, y, col, type = THATCH, { wear = .5, round = false, fringe = 0 } = {}) {
    if (this.lo && prof.length > 3) prof = [prof[0], prof[prof.length >> 1], prof.at(-1)]; const n = ring.length, cx = ring.reduce((a, p) => a + p[0], 0) / n, cz = ring.reduce((a, p) => a + p[1], 0) / n, at = (i, k) => { const p = ring[i % n]; return [cx + (p[0] - cx) * prof[k][0], y + prof[k][1], cz + (p[1] - cz) * prof[k][0]]; };
    let run = 0; for (let i = 0; i < n; i++) { let v = 0; const w = Math.hypot(ring[(i + 1) % n][0] - ring[i][0], ring[(i + 1) % n][1] - ring[i][1]); for (let k = 0; k + 1 < prof.length; k++) { const a = at(i, k), b = at(i + 1, k), c = at(i + 1, k + 1), d = at(i, k + 1), l = Math.hypot((a[0] + b[0] - c[0] - d[0]) / 2, a[1] - d[1], (a[2] + b[2] - c[2] - d[2]) / 2), u0 = w * (1 - prof[k][0]) / 2, u1 = w * (1 - prof[k + 1][0]) / 2, up = l && Math.hypot(a[0] - cx, a[2] - cz) - Math.hypot(d[0] - cx, d[2] - cz), N = round && [a, b, c, d].map((p, j) => { const e = Math.hypot(p[0] - cx, p[2] - cz) || 1, q = [a, b, b, a][j], f = Math.hypot(q[0] - cx, q[2] - cz) || 1, h = (d[1] - a[1]) / l; return [(q[0] - cx) / f * h, up / l, (q[2] - cz) / f * h]; });
      this.quad(a, b, c, d, col, type, wear, N, [[run + u0, v], [run + w - u0, v], [run + w - u1, v + l], [run + u1, v + l]]); v += l; }
      if (fringe && !this.lo) { const a = at(i, 0), b = at(i + 1, 0), m = Math.ceil(w / .22); for (let j = 0; j < m; j++) { const p = j / m, q = (j + 1.25) / m, h = fringe * (.4 + hash(i * 97 + j, n + (cx | 0))), P = (t, f) => [lerp(a[0], b[0], t), a[1] - f, lerp(a[2], b[2], t)]; this.quad(P(p, h), P(q, h * .8), P(q, -.03), P(p, -.03), shade(col, .8 + .3 * hash(j, i)), type, .2, null, [[p * w, .1], [q * w, .1], [q * w, .3], [p * w, .3]]); } } run += w; }
  }
  // one leaf from p towards direction d (unit), `side` = its flat side; bends down by `sag`
  leaf(p, d, side, len, wid, col, sag = .25) {
    if (side[2] * d[0] - side[0] * d[2] < 0) side = side.map(v => -v); const P = (t, e) => [p[0] + d[0] * len * t + side[0] * e, p[1] + d[1] * len * t + side[1] * e - sag * len * t * t, p[2] + d[2] * len * t + side[2] * e], w = wid / 2, c = shade(col, 1.12), n = [side[1] * d[2] - side[2] * d[1], side[2] * d[0] - side[0] * d[2], side[0] * d[1] - side[1] * d[0]], N = [n, n, n, n];
    this.quad(P(0, -w * .25), P(0, w * .25), P(.42, w), P(.42, -w), col, LEAF, .1, N, [[-.3, 0], [.3, 0], [1, .4], [-1, .4]]); this.quad(P(.42, -w), P(.42, w), P(1, w * .06), P(1, -w * .06), c, LEAF, .1, N, [[-1, .4], [1, .4], [.1, 1], [-.1, 1]]);
  }
  // rounded boulder
  rock(x, y, z, rx, ry, rz, seed = 1, col = [140, 134, 120], wear = .7) {
    const n = this.lo ? 5 : 11, m = this.lo ? 3 : 7, P = [], N = [], C = [], I = [], f = (i, j) => { const a = i / n * 6.28319, b = (j / m - .5) * 3.1416, u = [Math.cos(b) * Math.sin(a), Math.sin(b), Math.cos(b) * Math.cos(a)], k = .80 + .42 * lump(u[0] * 1.5 + seed * 7.3, u[1] * 1.5 + seed, u[2] * 1.5) + .12 * lump(u[0] * 4, u[1] * 4 + seed * 3, u[2] * 4); return [x + u[0] * rx * k, y + u[1] * ry * k, z + u[2] * rz * k]; };
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const p = f(i, j), a = f(i + .4, Math.min(j, m - .3)), b = f(i, Math.min(j + .4, m)), q = f(i, Math.max(j - .4, 0)), u = [a[0] - p[0], a[1] - p[1], a[2] - p[2]], v = [b[0] - q[0], b[1] - q[1], b[2] - q[2]], c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...c); P.push(...p); N.push(...(l > 1e-5 && j && j < m ? c.map(q => q / l) : [0, j ? 1 : -1, 0])); C.push(...col); if (i && j) { const k = j * (n + 1) + i; I.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1); } }
    this.raw(P, N, C, I, ROCK, wear);
  }
  // flat ground cover inside a plan ring of world metres, following the ground
  spread(ring, y, col, type) { const r = []; for (let i = 0; i < ring.length; i += 2) r.push(new THREE.Vector2(ring[i], ring[i + 1])); const was = this.o; this.at(0, 0, 0, Math.PI / 2); for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(r, [])) { const s = (r[b].x - r[a].x) * (r[c].y - r[a].y) - (r[c].x - r[a].x) * (r[b].y - r[a].y), q = (s > 0 ? [a, c, b] : [a, b, c]).map(i => [r[i].x, y, r[i].y]); this.quad(q[0], q[1], q[2], q[2], col, type, .2, [[0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]]); } this.at(...was); }
}

// ---------- rounded figures: distance functions (negative inside), melted together, then meshed
const fract = v => v - Math.floor(v), h3 = (x, y, z) => fract(Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453);
export const lump = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); w *= w * (3 - 2 * w); const f = c => lerp(lerp(h3(i, j, c), h3(i + 1, j, c), u), lerp(h3(i, j + 1, c), h3(i + 1, j + 1, c), u), v); return lerp(f(k), f(k + 1), w); };
export const ell = (cx, cy, cz, rx, ry = rx, rz = rx) => (x, y, z) => { const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k = Math.sqrt(a * a + b * b + c * c), g = Math.sqrt(a * a / rx / rx + b * b / ry / ry + c * c / rz / rz); return g < 1e-6 ? -Math.min(rx, ry, rz) : k * (k - 1) / g; };
export const limb = (a, b, r0, r1 = r0) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = dx * dx + dy * dy + dz * dz; return (x, y, z) => { const p = x - a[0], q = y - a[1], r = z - a[2], t = Math.min(1, Math.max(0, (p * dx + q * dy + r * dz) / L)); return Math.hypot(p - t * dx, q - t * dy, r - t * dz) - r0 - (r1 - r0) * t; }; };
export const melt = (k, ...f) => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) { const e = f[i](x, y, z), h = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - h * h * k / 4; } return d; };
export const carve = (k, f, g) => (x, y, z) => { const d = f(x, y, z), e = -g(x, y, z), h = Math.max(k - Math.abs(d - e), 0) / k; return Math.max(d, e) + h * h * k / 4; };
export const both = f => [f(1), f(-1)];                                  // the same limb on the right and on the left
// surface net of field f in box [x0, x1, y0, y1, z0, z1] with cells of h metres; paint(x, y, z, normal) gives the colour. Yields so that it can run over many frames; returns the points.
export function* figure(w, f, [x0, x1, y0, y1, z0, z1], h, paint, type, { wear = .1, uv = (x, y, z) => [x, y] } = {}) {
  const nx = Math.ceil((x1 - x0) / h) + 1, ny = Math.ceil((y1 - y0) / h) + 1, nz = Math.ceil((z1 - z0) / h) + 1, V = new Float32Array(nx * ny * nz), at = (i, j, k) => (k * ny + j) * nx + i, id = new Int32Array(nx * ny * nz).fill(-1), P = [], N = [], C = [], I = [], T = [];
  for (let k = 0; k < nz; k++) { for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[at(i, j, k)] = f(x0 + i * h, y0 + j * h, z0 + k * h); if (k % 2) yield; }
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], e = h * .3;
  for (let k = 0; k + 1 < nz; k++) { for (let j = 0; j + 1 < ny; j++) for (let i = 0; i + 1 < nx; i++) {
    let m = 0; const v = []; for (let c = 0; c < 8; c++) { v[c] = V[at(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; if (v[c] < 0) m++; } if (!m || m === 8) continue;
    let a = 0, b = 0, d = 0, n = 0; for (const [p, q] of E) if (v[p] < 0 !== v[q] < 0) { const t = v[p] / (v[p] - v[q]); a += lerp(p & 1, q & 1, t); b += lerp(p >> 1 & 1, q >> 1 & 1, t); d += lerp(p >> 2, q >> 2, t); n++; }
    const x = x0 + (i + a / n) * h, y = y0 + (j + b / n) * h, z = z0 + (k + d / n) * h; let gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e); const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
    id[at(i, j, k)] = P.length / 3; P.push(x, y, z); N.push(gx, gy, gz); C.push(...paint(x, y, z, [gx, gy, gz])); T.push(...uv(x, y, z));
  } if (k % 3 === 0) yield; }
  const face = (a, b, c, d, flip) => { const q = [id[a], id[b], id[c], id[d]]; if (Math.min(...q) < 0) return; flip ? I.push(q[0], q[1], q[2], q[0], q[2], q[3]) : I.push(q[2], q[1], q[0], q[3], q[2], q[0]); };
  for (let k = 1; k + 1 < nz; k++) for (let j = 1; j + 1 < ny; j++) for (let i = 1; i + 1 < nx; i++) { const v = V[at(i, j, k)] < 0;
    if (v !== V[at(i + 1, j, k)] < 0) face(at(i, j - 1, k - 1), at(i, j, k - 1), at(i, j, k), at(i, j - 1, k), v); if (v !== V[at(i, j + 1, k)] < 0) face(at(i - 1, j, k - 1), at(i - 1, j, k), at(i, j, k), at(i, j, k - 1), v); if (v !== V[at(i, j, k + 1)] < 0) face(at(i - 1, j - 1, k), at(i, j - 1, k), at(i, j, k), at(i - 1, j, k), v); }
  w.raw(P, N, C, I, type, wear, T); return { P, N };
}

// ---------- water: 1 clear blue pool, 2 milky fish pond, 3 dark lagoon
let still;
function stillWater() {
  if (still) return still; still = waterMaterial({ value: 0 }); const base = still.onBeforeCompile;                                  // the river shader without current, in other colours
  still.onBeforeCompile = (s, r) => { base(s, r); const swap = (a, b) => { if (!s.fragmentShader.includes(a)) throw new Error('river shader changed: ' + a); s.fragmentShader = s.fragmentShader.replace(a, b); };
    swap('fall=vF.w', 'kind=-vF.w, fall=0.'); swap('diffuseColor.rgb=k;', 'k=mix(mix(vec3(.012,.30,.40),vec3(.01,.20,.34),m),mix(vec3(.105,.135,.070),vec3(.070,.100,.052),m),step(1.5,kind)); if(kind>2.5) k=mix(vec3(.040,.062,.045),vec3(.060,.080,.050),m); diffuseColor.rgb=k;');
    swap('diffuseColor.a=max(clamp(1.-exp(-max(depth,0.)*3.2),0.,.97)*.96+.04,gF*.8)*smoothstep(-.02,.05,depth);', 'diffuseColor.a=(kind<1.5?.40:clamp(1.-exp(-max(depth,0.)*6.),0.,.97))*smoothstep(-.02,.05,depth); g*=kind<1.5?1.5:.55;');
    swap('wall*.92', 'wall*(kind<1.5?.35:.45)'); if (Q.low) swap('wall*.9)', 'wall*(kind<1.5?.3:.45))'); };
  still.customProgramCacheKey = () => 'still' + Q.low; return still;
}
export class Water {
  constructor(lo) { this.lo = lo; this.P = []; this.F = []; this.I = []; }
  // sheet over a ring at height y; ponds follow the ground, so the edge fades out on the bank
  add(ring, y, kind) {
    const put = (r, d) => { const k = this.P.length / 3; for (let i = 0; i < r.length; i += 2) { this.P.push(r[i], y, r[i + 1]); this.F.push(r[i], r[i + 1], d ?? Math.max(-.1, y - height(r[i], r[i + 1])), -kind); } return k; }, cap = (r, k) => { const v = []; for (let i = 0; i < r.length; i += 2) v.push(new THREE.Vector2(r[i], r[i + 1])); for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(v, [])) { const s = (v[b].x - v[a].x) * (v[c].y - v[a].y) - (v[c].x - v[a].x) * (v[b].y - v[a].y); s > 0 ? this.I.push(k + a, k + c, k + b) : this.I.push(k + a, k + b, k + c); } };
    if (kind < 2 || this.lo) { cap(ring, put(ring, 1.4)); return; }
    const L = [1.5, .3, -1.2], n = ring.length / 2, k = L.map((d, i) => put(grow(ring, d), i === 2 ? 1.1 : undefined)); for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) { const e = (i + 1) % n; this.I.push(k[j] + i, k[j + 1] + i, k[j + 1] + e, k[j] + i, k[j + 1] + e, k[j] + e); } cap(grow(ring, -1.2), k[2]);
  }
  mesh() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('flow', new THREE.Float32BufferAttribute(this.F, 4)); g.setIndex(this.I); const m = new THREE.Mesh(g, stillWater()); m.material.side = THREE.DoubleSide; m.renderOrder = 60; m.receiveShadow = true; m.matrixAutoUpdate = false; return m; }
  get nv() { return this.P.length; }
}

// ---------- a place: parts are generators (m, w, q) = (Mason, Wild, Water), run once coarse and once fine
const jobs = []; let busy = false;
function work() { const t = performance.now(); while (jobs.length && performance.now() - t < 4) if (jobs[0].next().done) jobs.shift(); if (jobs.length) requestAnimationFrame(work); else busy = false; }
export class Site extends THREE.Object3D {                                     // no Group: the renderer asks a group for its order and never calls update
  constructor(name, x, z, parts, { show = 230, reach = 1000 } = {}) { super(); Object.assign(this, { name, x, z, y: height(x, z), parts, show: Q.low ? 60 : show, reach, isLOD: true, autoUpdate: true, near: null, far: null, lit: [] }); }
  *make(lo, group) { const B = [new Mason(lo), new Wild(lo), new Water(lo)]; for (const f of this.parts) { yield* f(...B); yield; } for (const b of B) if (b.nv) { group.add(b.mesh()); yield; } }
  *start(lo, g) { const was = lamps.length; yield* this.make(lo, g); g.ready = true; if (lo) this.lit = lamps.slice(was); if ((lo ? this.far : this.near) === g) this.add(g); else this.drop(g); }
  drop(g) { g.traverse(o => o.geometry?.dispose()); this.remove(g); if (this.far === null) { for (const p of this.lit) lamps.splice(lamps.indexOf(p), 1); this.lit = []; } }
  // called by the renderer for every picture, like a THREE.LOD: nothing exists until somebody comes near, and nothing stays when he has gone
  update(camera) {
    const e = camera.matrixWorld.elements, d = Math.hypot(e[12] - this.x, e[13] - this.y, e[14] - this.z), run = lo => { const g = new THREE.Group(); jobs.push(this.start(lo, g)); if (!busy) { busy = true; requestAnimationFrame(work); } return g; };
    if (!this.far && d < this.reach + 200) this.far = run(true); else if (this.far?.ready && d > this.reach + 500) { const g = this.far; this.far = null; this.drop(g); }
    if (!this.near && d < this.show + 160) this.near = run(false); else if (this.near?.ready && d > this.show + 500) { const g = this.near; this.near = null; this.drop(g); }
    const on = !!this.near?.ready && d < this.show * (this.near.visible ? 1.06 : 1); if (this.near) this.near.visible = on; if (this.far) this.far.visible = !on && d < this.reach;
  }
}
export const building = () => jobs.length;

// ---------- things every resort has
const IRON = hex('#2c2c2a'), WHITE = hex('#ece9df'), BASE = hex('#9a958a'), STONE = hex('#a29a8a');
export const soil = (m, x, z) => { const p = m.world(x, 0, z); return height(p[0], p[2]) - m.o[1]; };                                                            // ground below a local point
export function post(m, x, z, h = 3.4, col = IRON, globe = true) { const y = soil(m, x, z); if (m.lo) lamps.push(m.world(x, y + h, z)); else if (Q.low) return; m.lathe(x, y - .2, z, [[.14, 0], [.12, .5], [.05, .7], [.04, h]], col, PAINT, 7, .3); if (m.lo) return; const a = m.age; m.age = .8; globe ? m.lathe(x, y + h - .05, z, [[.05, 0], [.17, .08], [.2, .2], [.15, .34], [.02, .4]], hex('#f4efe0'), GLOW, 9, 0) : m.box(x - .35, x + .35, y + h, y + h + .06, z - .1, z + .1, hex('#f4efe0'), GLOW, 0, 'fblru'); m.age = a; }
const GLYPH = { A: '0003 0314 1423 2320 0222', B: '0004 0414 1424 2422 2202 2220 2000', C: '2404 0400 0020', D: '0004 0414 1423 2321 2110 1000', E: '2404 0400 0020 0212', F: '2404 0400 0212', G: '2404 0400 0020 2022 2212', H: '0004 2024 0222', I: '1014', J: '2420 2000 0001', K: '0004 0224 0220', L: '0400 0020', M: '0004 0412 1224 2420', N: '0004 0420 2024', O: '0004 0424 2420 2000', P: '0004 0424 2422 2202', R: '0004 0424 2422 2202 1220', S: '2404 0402 0222 2220 2000', T: '0424 1410', U: '0400 0020 2024', V: '0410 1024', W: '0400 0012 1220 2024', Y: '0412 2412 1210', Z: '0424 2400 0020' };
// raised capitals centred on x with their foot at y, h high, standing d proud of the plane z; col = one colour or one per letter. rise(x) lifts and tilts them along an arch
export function words(m, s, x, y, z, h, col, d = .06, { gap = .34, fat = .09, rise = null } = {}) {
  if (m.lo) return; const w = h * .52, adv = w + h * gap, x0 = x - (s.length - 1) * adv / 2; for (let i = 0; i < s.length; i++) { const G = GLYPH[s[i]]; if (!G) continue; const c = x0 + i * adv, dy = rise ? rise(c) : 0, t = rise ? Math.atan2(rise(c + .05) - rise(c - .05), .1) : 0, C = Math.cos(t), S = Math.sin(t), k = Array.isArray(col[0]) ? col[i % col.length] : col, P = g => { const u = (+g[0] - 1) * w / 2, v = +g[1] / 4 * h; return [c + u * C - v * S, y + dy + u * S + v * C]; };
    for (const q of G.split(' ')) { const a = P(q.slice(0, 2)), b = P(q.slice(2)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, f = h * fat, ux = (b[0] - a[0]) / l * f, uy = (b[1] - a[1]) / l * f; m.slab([[a[0] - ux + uy, a[1] - uy - ux], [b[0] + ux + uy, b[1] + uy - ux], [b[0] + ux - uy, b[1] + uy + ux], [a[0] - ux - uy, a[1] - uy + ux]], z, z + d, k, PAINT, 0); } }
}
// paved path along world points, laid on the ground
const LOOK = { stone: [PAVE, hex('#b9b3a4')], brick: [PAVE, hex('#a08670')], pebble: [null, hex('#a49a88')], deck: [null, hex('#a98d5e')], concrete: [LIME, hex('#a09b90')], drive: [LIME, hex('#a09b90')], asphalt: [LIME, hex('#6b6862')] };
export function path(m, w, [hw, kind, ...p]) {
  const [type, col] = LOOK[kind], b = type === null ? w : m, L = []; b.at(0, 0, 0, Math.PI / 2); for (let i = 0; i + 3 < p.length; i += 2) { const l = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]), n = Math.max(1, Math.round(l / (m.lo ? 8 : 1.4))); for (let k = 0; k < n; k++) L.push([lerp(p[i], p[i + 2], k / n), lerp(p[i + 1], p[i + 3], k / n)]); } L.push(p.slice(-2));
  const N = L.map((_, i) => { const a = L[Math.max(i - 1, 0)], c = L[Math.min(i + 1, L.length - 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return [-(c[1] - a[1]) / l, (c[0] - a[0]) / l]; }), g0 = b.ground, P = (i, o, up = kind === 'concrete' ? .11 : .07) => { const x = L[i][0] + N[i][0] * o, z = L[i][1] + N[i][1] * o; return [x, height(x, z) + up, z]; }, up = [[0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]];
  b.ground = -999; const K = m.lo ? 1 : Math.max(2, Math.round(hw * 1.4)); for (let i = 0; i + 1 < L.length; i++) for (let k = 0; k < K; k++) { const a = (k / K * 2 - 1) * hw, c = ((k + 1) / K * 2 - 1) * hw; const q = [P(i, c), P(i + 1, c), P(i + 1, a), P(i, a)]; b.quad(...q, col, type === null ? PEBBLE : type, .35, up, type === LIME ? q.map(v => [v[0] * .85, v[2] * .85]) : null); }
  b.ground = g0; if (m.lo || kind === 'concrete' || kind === 'asphalt') return; for (const e of [-1, 1]) m.sweep(L.map((_, i) => { const q = P(i, e * hw, 0); return [q[0], q[2], q[1]]; }), [[.07, -.25], [.07, .13], [-.07, .13], [-.07, -.25]], 0, BASE, TRIM, { wear: .5 });
}
// the concrete shoulders of a highway between two values of z
export function shoulder(m, w, id, z0, z1, sides = [-1, 1]) { const o = W.ways[id], P = []; for (let i = 0; i < o.p.length; i += 3) P.push([o.p[i], o.p[i + 1]]); if (P[0][1] > P[P.length - 1][1]) P.reverse(); const at = z => { const i = Math.max(1, P.findIndex(p => p[1] >= z)), a = P[i - 1], b = P[i], t = (z - a[1]) / (b[1] - a[1]), l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [lerp(a[0], b[0], t), z, (b[1] - a[1]) / l, (a[0] - b[0]) / l]; }; const L = [z0, ...P.map(p => p[1]).filter(z => z > z0 && z < z1), z1].map(at); for (const e of sides) path(m, w, [1.25, 'concrete', ...L.flatMap(([x, z, nx, nz]) => [x + nx * e * (o.hw + 1.15), z + nz * e * (o.hw + 1.15)])]); }
// swimming pool of js/resort-ground.js: tiled basin, rim, paved deck, water, ladder
export function pool(m, w, q, p, deck = hex('#b5ada0')) {
  let { ring, y } = p; const n = ring.length / 2; if (ring.reduce((a, v, i) => i % 2 ? a : a + v * ring[(i + 3) % (2 * n)] - ring[(i + 2) % (2 * n)] * ring[i + 1], 0) < 0) ring = Array.from({ length: n }, (_, i) => [ring[(n - 1 - i) * 2], ring[(n - 1 - i) * 2 + 1]]).flat();
   q.add(ring, y - .16, 1); m.at(0, 0, 0, Math.PI / 2); w.at(0, 0, 0, Math.PI / 2); m.ground = y - 9; if (m.lo) { w.spread(ring, y - 1, hex('#9fd3dc'), TILE); return; }
  w.spread(ring, y - 1.5, hex('#a9dde3'), TILE); const inner = grow(ring, p.pebble ? .7 : .38), out = grow(ring, p.deck), mid = grow(ring, p.deck * .55), R = (r, i, h) => [r[i % n * 2], h, r[i % n * 2 + 1]], up = Array(4).fill([0, 1, 0]); let run = 0;
  for (let i = 0; i < n; i++) { const a = i, b = i + 1, l = Math.hypot(ring[b % n * 2] - ring[a * 2], ring[b % n * 2 + 1] - ring[a * 2 + 1]), face = (r, s, h0, h1, brush, c, t, wr = .2) => brush.quad(R(r, a, h0), R(r, b, h0), R(s, b, h1), R(s, a, h1), c, t, wr, h0 === h1 ? up : null, h0 === h1 ? null : [[run, 0], [run + l, 0], [run + l, h1 - h0], [run, h1 - h0]]);
    face(ring, ring, y - 1.5, y - .3, w, hex('#a9dde3'), TILE); face(ring, ring, y - .3, y + .02, w, hex(p.pebble ? '#7c5f49' : '#2f6fae'), p.pebble ? PEBBLE : TILE); face(ring, inner, y + .02, y + .02, w, hex(p.pebble ? '#8a6c55' : '#d9d4c6'), p.pebble ? PEBBLE : SKIN, .4); face(inner, mid, y, y, m, deck, PAVE, .25); face(mid, out, y, y, m, deck, PAVE, .4); face(out, out, y, y - .5, m, deck, TRIM, .6); run += l; }
  if (!Q.low) for (const i of [0, n >> 1]) { const a = R(ring, i, y), c = R(ring, i + 1, y), t = .35, x = lerp(a[0], c[0], t), z = lerp(a[2], c[2], t), l = Math.hypot(c[0] - a[0], c[2] - a[2]), ux = (c[0] - a[0]) / l, uz = (c[2] - a[2]) / l, g = grow(ring, 1), ox = g[i * 2] - ring[i * 2], oz = g[i * 2 + 1] - ring[i * 2 + 1], o = Math.hypot(ox, oz); for (const e of [-.25, .25]) w.tube([[-.35, -.9], [-.35, .55], [-.1, .85], [.35, .8], [.5, 0]].map(([d, h]) => [x + ux * e + ox / o * d, y + h, z + uz * e + oz / o * d]), .025, hex('#c9ced0'), SKIN, 6, 0); }
}
export const loft = (brush, ...a) => Wild.prototype.loft.apply(brush, a);                                                                                       // the same shape in stone or paint
export const square = (a, b = a) => [[-a, b], [a, b], [a, -b], [-a, -b]], ngon = (r, n) => Array.from({ length: n }, (_, i) => { const a = (i + .5) / n * 6.28319; return [-Math.sin(a) * r, -Math.cos(a) * r]; });
// open pavilion on posts: plan ring of posts, floor height, eave height, roof; opts.roof = [type, colour, profile]
export function pavilion(m, w, ring, { floor = .3, eave = 2.7, over = 1.18, roof = [SHINGLE, hex('#7a6a5a'), [[1, 0], [.5, 1.1], [.05, 2.1]]], posts = hex('#d8cdb4'), r = .14, wood = false, rail = null, base = hex('#a59d8d'), depth = .8, stilts = false, open = 0, fringe = 0, round = false } = {}) {
  const n = ring.length, big = ring.map(p => [p[0] * over, p[1] * over]); loft(m, ring.map(p => [p[0] * 1.06, p[1] * 1.06]), [[1, stilts ? floor - .28 : -depth], [1, floor], [0, floor]], 0, base, stilts ? TRIM : PAVE, { wear: .5 }); if (stilts) for (const a of ring) m.box(a[0] - .17, a[0] + .17, -depth, floor - .2, a[1] - .17, a[1] + .17, base, TRIM, .7, 'fblr');
  for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!m.lo || n < 5) wood ? w.tube([[a[0], floor - .1, a[1]], [a[0], eave + .1, a[1]]], r, posts, BAMBOO, 6) : m.lathe(a[0], floor, a[1], [[r * 1.4, 0], [r * 1.4, .18], [r, .26], [r * .92, eave - floor - .12], [r * 1.35, eave - floor]], posts, TRIM, 9, .4);
    m.along(a, b, () => m.box(0, L, eave - .22, eave, -.08, .08, wood ? hex('#6b5138') : posts, wood ? 3 : TRIM, .3, 'fbu')); if (rail && i !== open && !m.lo) m.along(a, b, () => { rail === 'iron' ? m.railing(r, L - r, floor + .06, 0, .95, Math.round(L / .28), IRON, .03) : m.railing(r, L - r, floor + .06, 0, .85, Math.round(L / .3), rail, .045); }); }
  if (!roof) return; w.loft(big, roof[2], eave - .12, roof[1], roof[0], { fringe, round }); if (!m.lo) { w.loft(big, [[1, -.16], [1, .02]], eave - .12, shade(roof[1], .7), SKIN); w.loft(big, [[1, -.16], [.05, roof[2].at(-1)[1] * .8]], eave - .14, hex('#6f5a43'), BAMBOO, { wear: .1 }); }
}
// fan of a traveller's palm: paddle leaves in one flat fan on a short trunk
export function ravenala(w, x, y, z, h, turn, seed = 1) {
  if (Q.low) return; w.in(x, y, z, turn); w.tube([[0, -.2, 0], [0, h * .35, 0]], .16, hex('#8a7a5c'), ROCK, 7); const n = w.lo ? 7 : 19; for (let i = 0; i < n; i++) { const a = (i / (n - 1) - .5) * 2.7, S = Math.sin(a), C = Math.cos(a), l = h * (.40 + .06 * hash(i, seed)), p = [S * .15, h * .33, 0], q = [p[0] + S * l, p[1] + C * l, .05 * Math.sin(i * 5)], g = [70 + 34 * hash(i, seed + 3), 108 + 34 * hash(i, seed + 5), 42]; w.tube([p, q], t => .05 - .025 * t, [128, 148, 78], SKIN, 4); w.leaf(q, [S, C, 0], [C * .85, -S * .85, .5 * (i % 2 ? 1 : -1)], h * .46, h * .17, g, .15 + .25 * Math.abs(S)); } w.out();
}
// hut on a raft or on short posts: dark timber, yellow split-bamboo lower wall, shaggy domed thatch. (a, b) = half size of the floor, front along +z
export function hut(m, w, a, b, { floor = .35, eave = 2.1, raft = true, wall = hex('#c9a94e'), thatch = hex('#8f8779'), net = hex('#77886a'), over = .5, rise = 2.1 } = {}) {
  const dark = hex('#54402c'), pole = hex('#a89a72'), A = a + .5, B = b + .45, lo = w.lo; if (raft && !lo) for (let i = 0, n = Math.round(A * 2 / .17); i <= n; i++) { const x = -A + i * A * 2 / n; w.tube([[x, .02, -B - .12 * hash(i, 1)], [x, .06, B + .15 * hash(i, 2)]], .085, shade(pole, .72 + .4 * hash(i, 3)), BAMBOO, 5, .6); } else if (raft) w.box(-A, A, -.1, .14, -B, B, pole, BAMBOO, .6, 'fblrt');
  w.box(-a, a, floor - .1, floor, -b, b, hex('#9b8156'), BAMBOO, .5, 'fblrt'); for (const x of [-a, a]) for (const z of [-b, b]) w.tube([[x, raft ? 0 : -.8, z], [x, eave + .25, z]], .075, dark, SKIN, 6, .5);
  if (!lo) for (const [p, q, open] of [[[-a, b], [a, b], 1], [[a, b], [a, -b], 0], [[a, -b], [-a, -b], 0], [[-a, -b], [-a, b], 0]]) w.along(p, q, L => { const run = (x0, x1) => { w.box(x0, x1, floor, floor + .5, -.03, .03, wall, BAMBOO, .3, 'fb'); for (const y of [.52, .68, .84]) w.box(x0, x1, floor + y, floor + y + .06, -.035, .035, dark, SKIN, .4, 'fbt'); for (let i = 0, n = Math.round((x1 - x0) / .32); i <= n; i++) w.box(lerp(x0, x1, i / n) - .02, lerp(x0, x1, i / n) + .02, floor + .5, floor + .86, -.03, .03, dark, SKIN, .4, 'fblr'); }; if (open) { run(0, L * .34); run(L * .66, L); } else run(0, L); w.box(0, L, eave - .1, eave + .02, -.05, .05, dark, SKIN, .4, 'fbu'); });
  const R = [[-a - over, b + over], [0, b + over + .1], [a + over, b + over], [a + over + .1, 0], [a + over, -b - over], [0, -b - over - .1], [-a - over, -b - over], [-a - over - .1, 0]], P = [[1, 0], [.9, .42], [.74, .9], [.55, 1.32], [.34, 1.7], [.12, 2], [0, 2.1]].map(([k, h]) => [k, h / 2.1 * rise]); w.loft(R, P, eave - .15, thatch, THATCH, { round: true, fringe: .3 }); if (!lo) { w.loft(R, [[.985, -.12], [.08, rise * .8]], eave - .12, hex('#6b5a43'), BAMBOO); if (net) w.loft(R, P.slice(2).map(([k, h]) => [k * 1.02, h + .05]), eave - .15, net, THATCH, { round: true, wear: 1 }); }
  if (!lo) { w.box(-.45, .45, floor + .62, floor + .68, -a * .5, a * .5, hex('#a8834f'), SKIN, .3, 'fblrt'); w.box(-.08, .08, floor, floor + .62, -.3, .3, dark, SKIN, .3, 'fblr'); for (const e of [-1, 1]) w.box(e * (a - .5) - .17, e * (a - .5) + .17, floor + .36, floor + .42, -b * .75, b * .75, hex('#a8834f'), SKIN, .3, 'fblrt'); }
}
// closed low building with a hipped sheet or tile roof; walls are taken from the four sides of the plan
export function hall(m, a, b, H, { col = WHITE, roof = hex('#7a4a38'), rise = 2.6, over = 1, bay = 3.4, win = [1.5, 1.3, 1], door = 0, glass = hex('#46525a'), fascia = [.26, hex('#e4e1d6')], foot = .9, wear = .3 } = {}) {
  for (const [p, q] of [[[-a, b], [a, b]], [[a, b], [a, -b]], [[a, -b], [-a, -b]], [[-a, -b], [-a, b]]]) m.along(p, q, L => { const n = Math.max(1, Math.round(L / bay)); m.wall(0, L, -foot, H, 0, col, LIME, { wear, holes: Array.from({ length: n }, (_, i) => { const x = L * (i + .5) / n; return p[1] === b && q[1] === b && i === (n >> 1) + door ? opening(x, 0, 1.6, 2.3, .22, { rise: 0, fill: [DARK, glass, .6] }) : opening(x, win[2], win[0], win[1], .16, { rise: 0, fill: [DARK, glass, .6] }); }) }); });
  const k = Math.max(0, a - b), l = Math.max(0, b - a); m.hip(chamfer(-a, a, -b, b, 0), H, a >= b ? [-k, 0] : [0, -l], a >= b ? [k, 0] : [0, l], H + rise, roof, { over, fascia, soffit: hex('#cfcabd') });
}
// underside of a roof over the plan a, b with its ridge from -k, -l to k, l
export function ceiling(m, a, b, y, k, l, top, col) { if (m.lo) return; const C = [[-1, 1], [1, 1], [1, -1], [-1, -1]]; for (let i = 0; i < 4; i++) { const [s, t] = C[i], [u, v] = C[(i + 1) % 4]; m.quad([u * a, y, v * b], [s * a, y, t * b], [s * k, top, t * l], [u * k, top, v * l], col, SHEET, .2); } }
// open hall on posts under a hipped sheet roof, tables inside; walls = height of a half wall
export function shed(m, w, x, z, yaw, a, b, { eave = 2.9, rise = b * .5, roof = hex('#7c5c48'), posts = hex('#6d4c36'), r = .1, over = .8, floor = .22, base, depth = 1.1, step = 3.6, seats = true, rail = null } = {}) {
  m.at(x, 0, z, yaw); m.at(x, Math.max(...square(a, b).map(p => soil(m, ...p)), soil(m, 0, 0)) - .05, z, yaw); w.at(...m.o); m.ground = m.o[1];
  const S = square(a, b), ring = S.flatMap((p, i) => { const q = S[(i + 1) % 4], n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / step)); return Array.from({ length: n }, (_, j) => [lerp(p[0], q[0], j / n), lerp(p[1], q[1], j / n)]); }); pavilion(m, w, ring, { floor, eave, posts, r, base, depth, rail, open: -1, roof: null });
  const k = Math.max(0, a - b), l = Math.max(0, b - a); m.hip(chamfer(-a, a, -b, b, 0), eave, a >= b ? [-k, 0] : [0, -l], a >= b ? [k, 0] : [0, l], eave + rise, roof, { over, fascia: [.18, shade(roof, .55)], soffit: shade(roof, .6) }); ceiling(m, a, b, eave - .03, k, l, eave + rise - .06, shade(roof, .62)); if (seats && !m.lo) tables(m, a, b, floor);
}
export function tables(m, a, b, y) { const nx = Math.max(1, Math.floor((a * 2 - 1) / 3)), nz = Math.max(1, Math.floor((b * 2 - 1) / 3)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = (i - (nx - 1) / 2) * 3, z = (j - (nz - 1) / 2) * 3; m.box(x - .8, x + .8, y + .7, y + .76, z - .42, z + .42, hex('#7a5638'), WOOD, .2, 'fblrt'); m.box(x - .1, x + .1, y, y + .7, z - .1, z + .1, hex('#4a3626'), WOOD, .2, 'fblr'); for (const e of [-1, 1]) m.box(x - .75, x + .75, y + .4, y + .45, z + e * .8 - .16, z + e * .8 + .16, hex('#7a5638'), WOOD, .2, 'fblrt'); } }
// white two-storey hotel wing: rooms behind bands of balcony on the front (and on the back when both)
export function wing(m, a, b, { roof = hex('#4a4340'), both = true, H = 3.1, col = hex('#e9e7e0'), floors = 2, rail = col, arch = false } = {}) {
  const top = (H + .1) * floors, rooms = Math.round(a * 2 / 3.7), D = 1.6, f = b - D; for (const e of both ? [0, 1] : [0]) { m.in(0, 0, 0, e * Math.PI); for (let i = 0; i < floors; i++) { const y = i * (H + .1); m.wall(-a, a, y ? y : -1, y + H, f, col, LIME, { wear: .22, holes: Array.from({ length: rooms }, (_, i) => { const x = -a + (i + .5) * a * 2 / rooms; return [opening(x - .75, y + .02, .95, 2.15, .12, { rise: 0, fill: [WOOD, hex('#6e5238'), .05] }), opening(x + .7, y + .9, 1.3, 1.25, .12, { rise: 0, fill: [DARK, hex('#4a5a60'), .5] })]; }).flat() });
      m.box(-a - .1, a + .1, y - (y ? .16 : 1), y + .02, f, b + .1, hex('#bdb8ac'), PAVE, .3, 'flrtu'); if (arch) { m.wall(-a, a, y ? y : -1, y + H, b, col, LIME, { wear: .2, holes: Array.from({ length: rooms }, (_, i) => opening(-a + (i + .5) * a * 2 / rooms, y + .02, 2.6, 2.75, .3, { rise: 1.05, fill: null })) }); if (y) m.railing(-a, a, y + .02, b - .1, .95, m.lo ? 2 : rooms * 6, IRON, .025); else m.box(-a - .05, a + .05, -1, .32, b, b + .07, hex('#8c4a38'), BLOCK, .3, 'ftlr'); } else if (y) { m.box(-a, a, y + .02, y + .95, b - .06, b + .08, rail, LIME, .45, 'fbt'); m.box(-a - .05, a + .05, y + .95, y + 1.03, b - .1, b + .12, hex('#7a6d63'), PAINT, .3, 'fbtu'); } }
    if (!m.lo && !arch) for (let i = 0; i <= rooms; i++) { const x = Math.min(a - .15, Math.max(-a + .15, -a + i * a * 2 / rooms)); m.box(x - .15, x + .15, -.8, top, b - .3, b, col, LIME, .4, 'fblr'); if (i && i < rooms && !Q.low) m.box(x - .05, x + .05, H + .1, top, f, b - .3, col, LIME, .3, 'lr'); } m.out(); }
  for (const e of [-1, 1]) { const z0 = both ? -f : -b; m.along(e > 0 ? [a, f] : [-a, z0], e > 0 ? [a, z0] : [-a, f], L => m.wall(0, L, -1, top, 0, col, LIME, { wear: .4, holes: Array.from({ length: floors - 1 }, (_, i) => opening(L / 2, (i + 1) * H + 1, 1.2, 1.2, .14, { rise: 0, fill: [DARK, hex('#4a5a60'), .5] })) })); } if (!both) m.along([a, -b], [-a, -b], L => m.wall(0, L, -1, top, 0, col, LIME, { wear: .4 }));
  m.hip(chamfer(-a, a, -b, b, 0), top, [-a + b, 0], [a - b, 0], top + 2.9, roof, { over: .8, fascia: [.3, hex('#e4e1d6')], soffit: hex('#d6d2c6') });
}
// umbrella with a coloured cover
export function parasol(w, x, y, z, r, h, cols, seed = 0) { w.tube([[x, y - .1, z], [x, y + h + .1, z]], .035, hex('#d8d6ce'), SKIN, 5, 0); const n = w.lo ? 6 : 8; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + seed, b = (i + 1) / n * 6.283 + seed, P = (t, k, d) => [x + Math.sin(t) * r * k, y + h - d, z + Math.cos(t) * r * k], c = cols[i % cols.length]; w.quad(P(a, 1, r * .42), P(b, 1, r * .42), P(b, .55, r * .13), P(a, .55, r * .13), c, SKIN, .1); w.quad(P(a, .55, r * .13), P(b, .55, r * .13), P(b, 0, 0), P(a, 0, 0), c, SKIN, .1); w.quad(P(a, 1, r * .42 + .14), P(b, 1, r * .42 + .14), P(b, 1, r * .42), P(a, 1, r * .42), c, SKIN, .1); } }
// rough stone wall between two world points, following the ground
export function fence(m, w, p, q, h, col = STONE, type = BLOCK, back = true) { m.at(0, 0, 0, Math.PI / 2); m.damp = h; m.along(p, q, L => { const ya = height(...p), yb = height(...q), f = x => lerp(ya, yb, x / L) + h; m.ground = Math.min(ya, yb); m.wall(0, L, m.ground - .6, f, .13, col, type, { wear: .75 }); m.sweep([[0, f(0)], [L, f(L)]], [[-.05, -.33], [-.05, .19], [.11, .19], [.11, -.33]], 0, shade(col, 1.05), TRIM, { face: true, wear: .8 }); if (back) { m.in(L, 0, -.13, Math.PI); m.wall(0, L, m.ground - .6, x => f(L - x), 0, col, type, { wear: .75 }); m.out(); } for (const x of [0, L]) m.box(x - .24, x + .24, m.ground - .6, f(x) + .28, -.26, .26, col, type, .7, 'fblrt'); }); }
// round pavilion on the water: two open floors, skirt roof, low twelve-sided cone, a stair round the outside and a footbridge of `out` metres
const sweepOf = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n)), CREAM = hex('#ddd3bb'), CURL = hex('#2b2826'), PIPE = hex('#6d4c36');
export function* rotunda(m, w, x0, Y, z0, { K = 1, col = hex('#655a50'), turn = 0, out = 7 } = {}) {
    const lo = m.lo; m.at(x0, Y, z0, turn); w.at(...m.o); m.ground = Y; m.age = .2; const n = 12, r = 6.1 * K, P = ngon(r, n), F1 = .65, F2 = 3.75, E = 6.55; loft(m, ngon(r + .5, n), [[.96, -1.4], [1, F1], [0, F1]], 0, hex('#a89d8a'), PAVE, { wear: .6 }); loft(m, ngon(r + .35, n), [[.9, F2 - .3], [1, F2 - .3], [1, F2], [0, F2]], 0, CREAM, PAVE, { wear: .3 });
    for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; m.lathe(a[0], F1, a[1], [[.26, 0], [.26, .3], [.19, .4], [.17, 2.6], [.28, 2.86]], CREAM, TRIM, lo ? 5 : 11, .4); m.lathe(a[0], F2, a[1], [[.2, 0], [.16, .3], [.15, 2.4], [.24, 2.75]], CREAM, TRIM, lo ? 5 : 10, .3); m.along(a, b, L => { m.box(0, L, F2 - .55, F2 - .28, -.12, .12, CREAM, TRIM, .4, 'fbu'); m.box(0, L, E - .3, E, -.12, .12, CREAM, TRIM, .3, 'fbu'); if (lo) return; for (const y of [F1, F2]) { if (y === F1 && (i === 11 || i === 5) || y === F2 && i === 2) continue; for (const h of [.12, .92]) w.tube([[0, 0, 0], [0, 0, 0]].map((_, k) => { const p = [lerp(a[0], b[0], k), lerp(a[1], b[1], k)]; return [p[0], y + h, p[1]]; }), .028, CURL, SKIN, 5, 0); if (Q.low) continue; for (let j = 0; j < 4; j++) { const s = (j + .5) / 4, c = [lerp(a[0], b[0], s), lerp(a[1], b[1], s)], u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], e = j % 2 ? 1 : -1; w.tube(sweepOf(12, t => { const g = t * 11 - 5.5, k = .17 * (1 - .13 * Math.abs(g)), v = (g > 0 ? 1 : -1) * (.2 - .0 * g); const x = Math.sin(g) * k * e, h = v + Math.cos(g) * k * (g > 0 ? -1 : 1); return [c[0] + u[0] * x, y + .52 + h, c[1] + u[1] * x]; }), .016, CURL, SKIN, 4, 0); } } }); }
    w.loft(ngon(8.3 * K, n), [[1, 0], [.86, .42], [.735, 1.05]], F2 - .95, col, SHINGLE, { wear: .6 }); w.loft(ngon(8.4 * K, n), [[1, 0], [.8, .85], [.55, 1.75], [.3, 2.55], [.13, 3.05]], E - .45, col, SHINGLE, { wear: .6 }); w.loft(ngon(1.5 * K, n), [[.72, -.5], [.72, 0], [1, -.06], [.5, .5], [0, 1]], E + 2.75, shade(col, .9), SHINGLE, { wear: .6 }); if (!lo) { w.loft(ngon(8.3 * K, n), [[1, -.02], [.1, 2.5]], E - .48, hex('#8a7257'), BAMBOO); w.loft(ngon(8.2 * K, n), [[1, -.02], [.74, .7]], F2 - .96, hex('#8a7257'), BAMBOO); for (const [R, y] of [[8.42 * K, E - .45], [8.32 * K, F2 - .95]]) w.loft(ngon(R, n), [[1, -.14], [1, .02]], y, hex('#4d3e31'), SKIN); }
    yield; { const k = lo ? 5 : 17, S = i => { const t = i / k, a = lerp(1.0, 2.05, t); return [Math.sin(a), Math.cos(a), lerp(F1, F2, t)]; }; for (let i = 0; i < k; i++) { const [s0, c0] = S(i), [s1, c1, y] = S(i + 1), T = (s, c, R, h) => [s * R, h, c * R], ri = 6.7 * K, ro = 8 * K; m.quad(T(s0, c0, ro, y), T(s1, c1, ro, y), T(s1, c1, ri, y), T(s0, c0, ri, y), CREAM, PAVE, .3); m.quad(T(s0, c0, ro, y - .3), T(s1, c1, ro, y - .3), T(s1, c1, ro, y), T(s0, c0, ro, y), CREAM, TRIM, .4); m.quad(T(s0, c0, ri, y - .25), T(s0, c0, ro, y - .25), T(s0, c0, ro, y), T(s0, c0, ri, y), CREAM, TRIM, .4); } if (!lo) { w.tube(sweepOf(12, t => { const [s, c, y] = S(t * k); return [s * 7.95 * K, y + .95, c * 7.95 * K]; }), .03, CURL, SKIN, 5, 0); for (let i = 0; i <= 12; i++) { const [s, c, y] = S(i / 12 * k); w.tube([[s * 7.95 * K, y, c * 7.95 * K], [s * 7.95 * K, y + .95, c * 7.95 * K]], .018, CURL, SKIN, 4, 0); } } }
    m.box(-1.2, 1.2, F1 - .3, F1 + .02, 6 * K, 6 * K + out, hex('#a89d8a'), PAVE, .5, 'fblrtu'); if (!lo) { for (const e of [-1, 1]) { for (const h of [.5, .95]) w.tube([[e * 1.15, F1 + h, 6.4 * K], [e * 1.15, F1 + h, 6 * K + out]], .03, PIPE, SKIN, 6, .3); for (let i = 0; i <= 4; i++) { const z = lerp(6.6 * K, 6 * K + out - .2, i / 4); w.tube([[e * 1.15, -1.2, z], [e * 1.15, F1 + .95, z]], .035, PIPE, SKIN, 6, .3); } } for (const y of [F1, F2]) tables(m, 3.6 * K, 3.6 * K, y); } yield;
}
