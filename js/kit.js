// A small box of building blocks. Everything solid in the city is made from these.
import * as THREE from 'three';
import { lit } from './light.js';
export const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export const PLAIN = -1, ROOF = -2, STONE = -3, GLASS = -4, HOUSE = 0, SHOP = 1, CHURCH = 2, SCHOOL = 3, SHED = 4;

export class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; this.f = []; this.i = []; }
  // four corners, anticlockwise seen from outside; uv in metres (or window bays) for the wall pattern
  quad(a, b, c, d, col, type = PLAIN, seed = 0, uv = null) {
    let x = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), y = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), z = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const l = 127 / (Math.hypot(x, y, z) || 1), k = this.p.length / 3; x *= l; y *= l; z *= l;
    for (const [j, q] of [a, b, c, d].entries()) { this.p.push(q[0], q[1], q[2]); this.n.push(x, y, z); this.c.push(col[0], col[1], col[2]); this.f.push(uv ? uv[j][0] : q[0] * .7 + q[2] * .7, uv ? uv[j][1] : q[1], type, seed); }
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  tri(a, b, c, col, type = PLAIN, seed = 0) { this.quad(a, b, c, c, col, type, seed); this.i.length -= 3; }
  // walls around a ring of [x,z,...]; u counts window bays so windows never get cut at corners
  walls(r, y0, y1, col, type = PLAIN, seed = 0, base = y0, bay = 3.1) {
    let s = 0; const n = r.length; for (let i = 0, j = n - 2; i < n; j = i, i += 2) s += r[j] * r[i + 1] - r[i] * r[j + 1]; const e = s > 0 ? 1 : -1;
    for (let k = 0; k < n; k += 2) {
      let a = [r[k], r[k + 1]], b = [r[(k + 2) % n], r[(k + 3) % n]]; if (e < 0) [a, b] = [b, a]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .05) continue;
      const m = type >= 0 ? Math.max(1, Math.round(L / bay)) : L, sd = type >= 0 ? (seed + k * .137) % 1 : seed;
      this.quad([b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], col, L < 1.4 && type >= 0 ? PLAIN : type, sd, [[m, y0 - base], [0, y0 - base], [0, y1 - base], [m, y1 - base]]);
    }
  }
  cap(r, y, col, type = PLAIN) {
    const pts = []; for (let i = 0; i < r.length; i += 2) pts.push(new THREE.Vector2(r[i], r[i + 1]));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(pts, [])) { const A = pts[a], B = pts[b], C = pts[c], up = (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x) < 0; const q = up ? [A, B, C] : [A, C, B]; this.tri([q[0].x, y, q[0].y], [q[1].x, y, q[1].y], [q[2].x, y, q[2].y], col, type); }
  }
  // pitched roof over a rectangle (half sizes a >= b); hip=1 slopes all four sides
  roof(x, z, a, b, t, y, rise, col, wallCol, hip = 0, over = .55, seed = 0) {
    const c = Math.cos(t), s = Math.sin(t), A = a + over, B = b + over, ye = y - rise * over / b, yr = y + rise, r = hip ? Math.max(A - B, .05) : A, P = (u, v, h) => [x + u * c - v * s, h, z + u * s + v * c], w = (u, v) => [u, v];
    const L = Math.hypot(B, rise);
    this.quad(P(-A, B, ye), P(A, B, ye), P(r, 0, yr), P(-r, 0, yr), col, ROOF, seed, [w(-A, 0), w(A, 0), w(r, L), w(-r, L)]); this.quad(P(A, -B, ye), P(-A, -B, ye), P(-r, 0, yr), P(r, 0, yr), col, ROOF, seed, [w(A, 0), w(-A, 0), w(-r, L), w(r, L)]);
    if (hip) { this.quad(P(A, B, ye), P(A, -B, ye), P(r, 0, yr), P(r, 0, yr), col, ROOF, seed, [w(B, 0), w(-B, 0), w(0, L), w(0, L)]); this.quad(P(-A, -B, ye), P(-A, B, ye), P(-r, 0, yr), P(-r, 0, yr), col, ROOF, seed, [w(-B, 0), w(B, 0), w(0, L), w(0, L)]); }
    else { this.tri(P(a, b, y), P(a, -b, y), P(a, 0, yr - .05), wallCol); this.tri(P(-a, -b, y), P(-a, b, y), P(-a, 0, yr - .05), wallCol); }
  }
  // box centred on x,z sitting on y; w along the turned x axis, d across it
  box(x, y, z, w, h, d, t, col, type = PLAIN, seed = 0) {
    const c = Math.cos(t), s = Math.sin(t), P = (u, v) => [x + u * c - v * s, z + u * s + v * c], r = [...P(-w / 2, -d / 2), ...P(w / 2, -d / 2), ...P(w / 2, d / 2), ...P(-w / 2, d / 2)];
    this.walls(r, y, y + h, col, type, seed); this.quad([r[0], y + h, r[1]], [r[6], y + h, r[7]], [r[4], y + h, r[5]], [r[2], y + h, r[3]], col, type === STONE ? STONE : PLAIN);
  }
  // upright round thing: column, cone (r1 = 0) or drum
  cyl(x, z, y0, y1, r0, r1, col, n = 12, type = PLAIN) {
    for (let i = 0; i < n; i++) { const a = i / n * 6.28319, b = (i + 1) / n * 6.28319, q = (r, t, y) => [x + Math.cos(t) * r, y, z + Math.sin(t) * r]; this.quad(q(r0, b, y0), q(r0, a, y0), q(r1, a, y1), q(r1, b, y1), col, type); if (r1 > .02) this.tri([x, y1, z], q(r1, b, y1), q(r1, a, y1), col, type); }
  }
  dome(x, z, y, r, h, col, n = 16) { for (let j = 0, m = 5; j < m; j++) { const a = j / m * 1.5708, b = (j + 1) / m * 1.5708; for (let i = 0; i < n; i++) { const s = i / n * 6.28319, e = (i + 1) / n * 6.28319, q = (t, u) => [x + Math.cos(t) * Math.cos(u) * r, y + Math.sin(u) * h, z + Math.sin(t) * Math.cos(u) * r]; this.quad(q(e, a), q(s, a), q(s, b), q(e, b), col, ROOF); } } }
  geometry() {
    const g = new THREE.BufferGeometry(), big = this.p.length / 3 > 65535; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.n), 3, true));
    g.setAttribute('tint', new THREE.BufferAttribute(new Uint8Array(this.c), 3, true)); g.setAttribute('face', new THREE.BufferAttribute(new Float32Array(this.f), 4)); g.setIndex(new THREE.BufferAttribute(big ? new Uint32Array(this.i) : new Uint16Array(this.i), 1)); return g;
  }
  mesh(mat) { const m = new THREE.Mesh(this.geometry(), mat); m.castShadow = m.receiveShadow = true; return m; }
}

// One material draws every wall: windows, doors, shop fronts, corrugated roofs and stone blocks come from the face values.
export function solidMaterial() {
  return lit(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 tint; attribute vec4 face; varying vec3 vT; varying vec4 vF; varying float vD;').replace('#include <project_vertex>', '#include <project_vertex>\nvT=tint; vF=face; vD=-mvPosition.z;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vT; varying vec4 vF; varying float vD;
      float hh(float a){return fract(sin(a*91.7)*43758.5);} float bx(vec2 p,vec2 c,vec2 r,float s){vec2 d=abs(p-c)-r;return 1.-smoothstep(-s,s,max(d.x,d.y));}`)
      .replace('#include <color_fragment>', `
        vec3 k=vT; float ty=floor(vF.z+.5), near=1.-smoothstep(120.,520.,vD), s=clamp(vD*.0016,.004,.2);
        if(ty>-.5){ float fl=floor(vF.y/3.05), cell=floor(vF.x)+fl*17.+vF.w*311.; vec2 g=vec2(fract(vF.x),fract(vF.y/3.05)); vec3 gl=mix(vec3(.17,.21,.24),vec3(.36,.43,.47),hh(cell)*.7+g.y*.3); float up=step(0.,vF.y);
          k*=1.-.10*smoothstep(.6,0.,vF.y)*up;
          if(ty<.5||ty>1.5&&ty<2.5){ float w=bx(g,vec2(.5,.56),vec2(.23,.20),s), f=bx(g,vec2(.5,.56),vec2(.27,.24),s); bool door=fl<.5&&floor(vF.x)==floor(vF.w*2.6)&&vF.w<.6; if(door){ w=bx(g,vec2(.5,.34),vec2(.17,.35),s); f=w; gl=mix(vec3(.38,.25,.16),vec3(.24,.28,.26),hh(vF.w*7.)); } k=mix(k,mix(vec3(.93,.92,.88),k*.8,step(.5,hh(vF.w*3.))),f*near*up*.8); k=mix(k,gl,w*mix(.35,1.,near)*up); }
          else if(ty<1.5){ if(fl<.5){ float c=hh(floor(vF.x*.5)+vF.w*57.); vec3 sh=c<.25?vec3(.30,.42,.40):c<.5?vec3(.62,.60,.55):c<.7?vec3(.22,.20,.19):vec3(.50,.34,.24); sh*=.88+.12*step(.5,fract(vF.y*7.)); k=mix(k,sh,bx(g,vec2(.5,.38),vec2(.43,.38),s)*mix(.5,1.,near)*up); float d=hh(floor(vF.x*.5)*3.1+vF.w*19.); vec3 sg=d<.2?vec3(.80,.16,.13):d<.4?vec3(.95,.78,.20):d<.55?vec3(.13,.36,.62):d<.7?vec3(.12,.46,.30):vec3(.90,.89,.85); k=mix(k,sg,step(.80,g.y)*step(g.y,.98)*up*step(vF.w,.75)); }
            else { float w=bx(g,vec2(.5,.52),vec2(.34,.25),s); k=mix(k,gl,w*mix(.4,1.,near)); k=mix(k,k*.8,bx(g,vec2(.5,.04),vec2(.5,.03),s)*near); } }
          else if(ty<3.5){ float w=bx(g,vec2(.5,.55),vec2(.42,.19),s); k=mix(k,vec3(.30,.38,.36)*(.8+.4*step(.5,fract(vF.x*4.))),w*mix(.45,1.,near)*up); k=mix(k,k*.72,step(vF.y,.9)*up*.6); }
          else { k*=.93+.07*step(.5,fract(vF.x*5.)); }
        } else if(ty>-2.5&&ty<-1.5){ float r=abs(fract(vF.x*1.5)-.5)*2.; k*=mix(.96,.86+.16*r,near); k*=.90+.12*hh(floor(vF.x/1.1)+vF.w*40.); }
        else if(ty<-2.5&&ty>-3.5){ float row=floor(vF.y/.55); vec2 b=vec2(fract((vF.x+row*.5)/1.1),fract(vF.y/.55)); float jn=smoothstep(.0,.06,min(min(b.x,1.-b.x)*2.,min(b.y,1.-b.y))); float q=hh(floor((vF.x+row*.5)/1.1)*13.+row*7.); k*=mix(.94,(.78+.32*q)*(.72+.28*jn),near); k=mix(k,vec3(.24,.26,.19),.35*smoothstep(.55,.9,hh(floor(vF.x*.35)*5.+floor(vF.y*.4)))); }
        else if(ty<-3.5) k=vec3(.20,.25,.28);
        diffuseColor.rgb=pow(k,vec3(2.2))*.82;`);
  }, 'solid');
}
