// Terrain tiles that sharpen near the camera, with roads, rivers and borders painted on.
import * as THREE from 'three';
import { W, ground, height, clamp, smooth, PATH } from './world.js';
import { lit } from './light.js';

export const U = {                                     // shared shader inputs
  uSat: { value: null }, uId: { value: null }, uIn: { value: null }, uNor: { value: null }, uBox: { value: new THREE.Vector4() },
  uP: { value: [] }, uC: { value: [0, 1, 2, 3].map(() => new THREE.Vector3(0, 0, 1)) }, uSel: { value: -1 }, uMap: { value: 1 },
};
const data = (a, w, h, fmt, filter) => { const t = new THREE.DataTexture(a, w, h, fmt); t.minFilter = t.magFilter = filter; t.unpackAlignment = 1; t.needsUpdate = true; return t; };

export function groundTextures(sat) {
  const { ids, dem, dw, dh, px, pz } = W;
  U.uBox.value.set(W.x0, W.z0, W.x1 - W.x0, W.z1 - W.z0);
  sat.wrapS = sat.wrapT = THREE.MirroredRepeatWrapping; sat.flipY = false; sat.colorSpace = THREE.NoColorSpace; sat.generateMipmaps = true; sat.minFilter = THREE.LinearMipmapLinearFilter; sat.anisotropy = 8; sat.needsUpdate = true; U.uSat.value = sat;
  U.uId.value = data(ids.a, ids.w, ids.h, THREE.RedFormat, THREE.NearestFilter);
  U.uIn.value = data(ids.a.map(v => v ? 255 : 0), ids.w, ids.h, THREE.RedFormat, THREE.LinearFilter);
  const n = new Uint8Array(dw * dh * 4);
  for (let j = 0; j < dh; j++) for (let i = 0; i < dw; i++) {
    const a = j * dw, gx = (dem[a + Math.min(i + 1, dw - 1)] - dem[a + Math.max(i - 1, 0)]) / (2 * px), gz = (dem[Math.min(j + 1, dh - 1) * dw + i] - dem[Math.max(j - 1, 0) * dw + i]) / (2 * pz), l = 1 / Math.hypot(gx, 1, gz), k = (a + i) * 4;
    n[k] = 127.5 - 127.5 * gx * l; n[k + 1] = 255 * l; n[k + 2] = 127.5 - 127.5 * gz * l; n[k + 3] = 255;
  }
  U.uNor.value = data(n, dw, dh, THREE.RGBAFormat, THREE.LinearFilter);
}

// ---------- paint: four square pictures of the streets, each covering more ground than the last
export const paint = { levels: [], ext: [120, 620, 4200, 0] };
export function initPaint(renderer, res) {
  paint.ext[3] = Math.max(W.x1 - W.x0, W.z1 - W.z0) * 1.01; paint.r = renderer;
  for (let i = 0; i < 4; i++) {
    const rt = new THREE.WebGLRenderTarget(res, res, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: renderer.capabilities.getMaxAnisotropy() });
    paint.levels.push({ rt, x: 1e9, z: 1e9, ext: paint.ext[i], res }); U.uP.value.push(rt.texture);
  }
  const pos = [], off = [], dat = [], cut = [], idx = [];
  const v = (x, z, ox, oz, side, hw, c, s, pv, a, b) => { pos.push(x, 0, z); off.push(ox, oz, side); dat.push(hw, c, s, pv); cut.push(a, b); return pos.length / 3 - 1; };
  const disc = (x, z, hw, c, pv) => { const m = v(x, z, 0, 0, 0, hw, c, 0, pv, 0, 0); for (let i = 0; i < 10; i++) { const t = i / 10 * 6.2832; v(x, z, Math.cos(t), Math.sin(t), 0, hw, c, 0, pv, 0, 0); idx.push(m, m + 1 + i, m + 1 + (i + 1) % 10); } };
  const strip = (p, st, hw, c, pv, junction) => {
    let s = 0; const n = p.length / st;
    for (let i = 0; i < n; i++) {                            // round joints at the ends and wherever the line turns
      if (i && i < n - 1) { const a = p[i * st] - p[i * st - st], b = p[i * st + 1] - p[i * st - st + 1], e = p[i * st + st] - p[i * st], f = p[i * st + st + 1] - p[i * st + 1]; if (a * e + b * f > .9996 * Math.hypot(a, b) * Math.hypot(e, f)) continue; }
      disc(p[i * st], p[i * st + 1], hw, c, pv);
    }
    for (let i = 0; i + 1 < n; i++) {
      const x = p[i * st], z = p[i * st + 1], X = p[i * st + st], Z = p[i * st + st + 1], L = Math.hypot(X - x, Z - z) || .01, nx = -(Z - z) / L, nz = (X - x) / L, ja = junction && junction(x, z), jb = junction && junction(X, Z);
      const a = v(x, z, nx, nz, 1, hw, c, s, pv, ja ? 0 : 99, jb ? L : 99); v(x, z, -nx, -nz, -1, hw, c, s, pv, ja ? 0 : 99, jb ? L : 99); s += L;
      v(X, Z, nx, nz, 1, hw, c, s, pv, ja ? L : 99, jb ? 0 : 99); v(X, Z, -nx, -nz, -1, hw, c, s, pv, ja ? L : 99, jb ? 0 : 99); idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  };
  for (const r of W.rivers) strip(r.p, 2, r.hw, 20 + r.kind, 1);
  const J = (x, z) => (W.deg.get(W.key(x, z)) || 0) > 2, order = W.ways.slice().sort((a, b) => b.c - a.c);
  for (const o of order) if (o.c === PATH) strip(o.p, 3, o.hw, 8, o.paved);
  for (const o of order) if (o.c !== PATH && !o.bridge) strip(o.p, 3, o.hw + .7, 30, o.paved);                  // dusty shoulder
  for (const o of order) if (o.c !== PATH) strip(o.p, 3, o.hw, o.c + (o.bridge ? 40 : 0), o.paved, J);
  for (const b of W.barangays) for (const r of b.rings) strip(r, 2, 0, 50, 1);
  const g = new THREE.BufferGeometry(), F = (n, a, k) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), k)); F('position', pos, 3); F('off', off, 3); F('dat', dat, 4); F('cut', cut, 2); g.setIndex(idx);
  paint.mat = new THREE.ShaderMaterial({
    uniforms: { c: { value: new THREE.Vector3() }, texel: { value: 1 }, uMap: U.uMap, lvl: { value: 0 } }, depthTest: false, depthWrite: false, transparent: true, premultipliedAlpha: true, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 off; attribute vec4 dat; attribute vec2 cut; uniform vec3 c; uniform float texel,uMap,lvl; varying vec3 q; varying vec4 d; varying vec2 j;
      void main(){ float k=dat.y, w=dat.x, m=0.; if(k<4.) m=mix(1.15,1.7,uMap); else if(k<7.) m=.62; else if(k<9.) m=.45; else if(k>19.&&k<21.) m=.9; else if(k>20.&&k<30.) m=.5; if(k>=40.&&k<50.) m=k<44.?1.4:.62;
        if(k>49.) w=max(1.1*texel*uMap, uMap*1.); if(lvl>2.5 && (k==30.|| (k>4.5&&k<9.))) w=k==30.?0.:w*.8; else w=max(w,m*texel);
        vec2 p=position.xz+off.xy*w; q=vec3(off.z*w,dat.z,w); d=dat; j=cut; gl_Position=vec4((p-c.xy)/c.z*2.,0.,1.); }`,
    fragmentShader: `precision highp float; varying vec3 q; varying vec4 d; varying vec2 j; uniform float texel,uMap,lvl;
      void main(){ float k=floor(d.y+.5), a=1.; vec3 c; float x=abs(q.x), aa=max(texel,.06);
        if(k>49.){ if(uMap<.5) discard; c=vec3(1.,.97,.86); a=.62; }
        else if(k>39.){ if(lvl<1.5) discard; c=vec3(.62,.61,.58); }
        else if(k==30.){ c=vec3(.56,.49,.38); a=.75; }
        else if(k>19.){ c=vec3(.23,.36,.34); a=.9; }
        else { bool asph=k<3.; c = d.w<.5 ? vec3(.62,.51,.37) : asph ? vec3(.36,.36,.37) : vec3(.66,.645,.605);
          if(k==8.){ c=vec3(.70,.64,.52); a=.85; }
          if(uMap>.5 && lvl>1.5 && k<4.) c=k<2.?vec3(1.,.86,.52):vec3(.98,.95,.86);
          if(texel<.9 && min(j.x,j.y)>7. && d.w>.5){
            float edge=smoothstep(aa,0.,abs(x-(q.z-.35))-.07), mid=smoothstep(aa,0.,x-.07);
            if(k<4.) c=mix(c,vec3(.93),edge*.85);
            if(k<3.) c=mix(c,vec3(.96,.80,.28),mid*(k<2.?1.:step(fract(q.y/9.),.45)));
            else if(k<5.&&q.z>2.3) c=mix(c,vec3(.93),mid*step(fract(q.y/9.),.4)*.8); }
          if(!asph && d.w>.5 && k<7. && texel<.5) c*=1.-.10*smoothstep(aa,0.,abs(fract(q.y/4.5)-.5)*4.5-.03);     // slab joints in concrete
        }
        gl_FragColor=vec4(c*a,a); }`,
  });
  paint.scene = new THREE.Scene(); const m = new THREE.Mesh(g, paint.mat); m.frustumCulled = false; paint.scene.add(m); paint.cam = new THREE.Camera();
}
// redraw whichever pictures the viewer has moved off; at most one per frame unless forced
export function updatePaint(x, z, force, view = 0) {
  for (let i = 0; i < 4; i++) {
    const l = paint.levels[i], cx = i === 3 ? (W.x0 + W.x1) / 2 : x, cz = i === 3 ? (W.z0 + W.z1) / 2 : z;
    if (!force && i < 2 && paint.ext[i + 1] / l.res < view * .0009) continue;                      // the next picture is already finer than the screen
    if (!force && Math.max(Math.abs(cx - l.x), Math.abs(cz - l.z)) < l.ext * .14) continue;
    const t = l.ext / l.res; l.x = Math.round(cx / t) * t; l.z = Math.round(cz / t) * t;
    const u = paint.mat.uniforms; u.c.value.set(l.x, l.z, l.ext); u.texel.value = t; u.lvl.value = i;
    const old = paint.r.getRenderTarget(), col = paint.r.getClearColor(new THREE.Color()), al = paint.r.getClearAlpha(); paint.r.setRenderTarget(l.rt); paint.r.setClearColor(0, 0); paint.r.clear(); paint.r.render(paint.scene, paint.cam); paint.r.setRenderTarget(old); paint.r.setClearColor(col, al);
    U.uC.value[i].set(l.x, l.z, l.ext); if (!force) return;
  }
}

// ---------- ground material
export const NOISE = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);i=mod(i,256.);vec2 j=mod(i+1.,256.);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(vec2(j.x,i.y)),f.x),mix(h21(vec2(i.x,j.y)),h21(j),f.x),f.y);}`;
export function groundMaterial() {
  return lit(new THREE.MeshLambertMaterial(), s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform sampler2D uSat,uId,uIn,uNor,uP[4]; uniform vec3 uC[4]; uniform vec4 uBox; uniform float uSel,uMap;\n${NOISE}
      vec4 lay(sampler2D t,vec3 c,vec4 under){ vec2 u=(vW.xz-c.xy)/c.z+.5; vec4 s=texture2D(t,u); vec2 e=abs(u-.5); return mix(under,s,1.-smoothstep(.44,.49,max(e.x,e.y))); }`)
      .replace('#include <map_fragment>', `
        vec2 suv=(vW.xz-uBox.xy)/uBox.zw; vec3 alb=texture2D(uSat,suv).rgb; float dc=length(vW-cameraPosition);
        float fine=1.-smoothstep(60.,900.,dc), n1=vn(vW.xz*.09), n2=vn(vW.xz*.9), n3=vn(vW.xz*5.);
        float built=smoothstep(-.03,.05,alb.r-alb.g)*(1.-smoothstep(90.,700.,dc));                     // up close, town ground is yards and grass, not the average colour of roofs
        alb=mix(alb,mix(vec3(.43,.49,.29),vec3(.60,.555,.45),smoothstep(.30,.62,n1*.7+n2*.3))*(.72+.5*dot(alb,vec3(.33))),built*.8);
        alb*=1.+fine*((n1-.5)*.30+(n2-.5)*.18+(n3-.5)*.16*(1.-smoothstep(15.,120.,dc)));
        float inn=texture2D(uIn,suv).r; float g=dot(alb,vec3(.3,.6,.1)); alb=mix(alb,mix(vec3(g),alb,.62)*.80+.03,uMap*(1.-smoothstep(.35,.65,inn)));
        if(uSel>0.){ vec2 sz=vec2(textureSize(uId,0)), q=suv*sz-.5, b=floor(q), f=q-b; float w=0.;                  // blend the four nearest cells so the edge is not a staircase
          for(int i=0;i<4;i++){ vec2 o=vec2(float(i&1),float(i>>1)), k=mix(1.-f,f,o); w+=k.x*k.y*(1.-step(.5,abs(texture2D(uId,(b+o+.5)/sz).r*255.-uSel))); }
          alb=mix(alb*.62,alb*1.25+vec3(.10,.07,0.),smoothstep(.4,.6,w)); }
        vec4 pt=texture2D(uP[3],(vW.xz-uC[3].xy)/uC[3].z+.5); vec2 oo=abs(suv-.5); pt*=step(max(oo.x,oo.y),.5); pt=lay(uP[2],uC[2],pt); pt=lay(uP[1],uC[1],pt); pt=lay(uP[0],uC[0],pt);
        pt.rgb*=1.+fine*(n3-.5)*.16+fine*(n2-.5)*.10; alb=alb*(1.-pt.a)+pt.rgb;
        diffuseColor.rgb=pow(max(alb,0.),vec3(2.2))*.7;`)
      .replace('#include <normal_fragment_begin>', `vec3 nw=texture2D(uNor,suv).xyz*vec3(2.,1.,2.)-vec3(1.,0.,1.); if(max(oo.x,oo.y)>.5) nw=vec3(0.,1.,0.); nw=normalize(vec3(nw.x*(1.-pt.a*.8),nw.y,nw.z*(1.-pt.a*.8))); vec3 normal=normalize((viewMatrix*vec4(nw,0.)).xyz); vec3 nonPerturbedNormal=normal;`);
  }, 'ground');
}

// ---------- tiles
const N = 32, GX = 8, GZ = 5, DEEP = 5;
export const terrain = { group: new THREE.Group(), queue: [], built: 0, detail: 1.55 };
let index;
function tile(lv, i, j) { const sx = (W.x1 - W.x0) / GX / 2 ** lv, sz = (W.z1 - W.z0) / GZ / 2 ** lv; return { lv, i, j, sx, sz, x: W.x0 + i * sx, z: W.z0 + j * sz, y0: 0, y1: 400, mesh: null, kids: null, seen: 0, queued: false }; }
function make(t) {
  const n = N + 3, p = new Float32Array(n * n * 3), cs = t.sx / N, f = cs < 32 ? height : ground; let lo = 1e9, hi = -1e9, k = 0;
  for (let b = -1; b <= N + 1; b++) for (let a = -1; a <= N + 1; a++) {
    const ca = a < 0 ? 0 : a > N ? N : a, cb = b < 0 ? 0 : b > N ? N : b, x = t.x + ca / N * t.sx, z = t.z + cb / N * t.sz; let y = f(x, z); if (y < lo) lo = y; if (y > hi) hi = y;
    if (a !== ca || b !== cb) y -= cs * .7 + 1.5; p[k++] = x; p[k++] = y; p[k++] = z;           // hanging edge hides seams between sizes
  }
  if (!index) { const q = []; for (let b = 0; b < n - 1; b++) for (let a = 0; a < n - 1; a++) { const v = b * n + a; q.push(v, v + n, v + 1, v + 1, v + n, v + n + 1); } index = new THREE.BufferAttribute(new Uint16Array(q), 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(index);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(t.x + t.sx / 2, (lo + hi) / 2, t.z + t.sz / 2), Math.hypot(t.sx, t.sz, hi - lo + cs * 2) / 2 + 2);
  t.y0 = lo; t.y1 = hi; t.mesh = new THREE.Mesh(g, terrain.mat); t.mesh.receiveShadow = true; t.mesh.renderOrder = 5; t.mesh.matrixAutoUpdate = false; t.mesh.visible = false; terrain.group.add(t.mesh); terrain.built++;
}
export function initTerrain() {
  terrain.mat = groundMaterial(); terrain.roots = []; for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) { const t = tile(0, i, j); make(t); terrain.roots.push(t); }
  // land beyond the mapped area: the edge mirrored outwards and flattened, so the city sits in a landscape and not on a cut block
  const { x0, x1, z0, z1 } = W, line = (a, b, n) => { const o = []; for (let i = 22; i > 0; i--) o.push(a - 250 * i ** 1.72); for (let i = 0; i <= n; i++) o.push(a + (b - a) * i / n); for (let i = 1; i <= 22; i++) o.push(b + 250 * i ** 1.72); return o; }, X = line(x0, x1, 144), Z = line(z0, z1, 84), fold = (v, a, b) => { const L = b - a, u = Math.abs(((v - a) % (2 * L) + 2 * L) % (2 * L)); return a + (u > L ? 2 * L - u : u); };
  const pos = [], idx = []; for (const z of Z) for (const x of X) { const out = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)), g = ground(fold(x, x0, x1), fold(z, z0, z1)); pos.push(x, g + (90 - g) * smooth(out / 9000) - (out ? 0 : 1), z); }
  for (let j = 0; j + 1 < Z.length; j++) for (let i = 0; i + 1 < X.length; i++) { if (X[i] >= x0 - 1 && X[i + 1] <= x1 + 1 && Z[j] >= z0 - 1 && Z[j + 1] <= z1 + 1) continue; const a = j * X.length + i; idx.push(a, a + X.length, a + 1, a + 1, a + X.length, a + X.length + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  terrain.sides = new THREE.Mesh(g, terrain.mat); terrain.sides.frustumCulled = false; terrain.group.add(terrain.sides);
}
export function updateTerrain(cam, frame, budget = 5) {
  const t0 = performance.now(), want = [];
  const dist = t => { const x = Math.max(t.x - cam.x, 0, cam.x - t.x - t.sx), z = Math.max(t.z - cam.z, 0, cam.z - t.z - t.sz), y = Math.max(t.y0 - cam.y, 0, cam.y - t.y1); return Math.hypot(x, y, z); };
  const hide = t => { if (t.mesh) t.mesh.visible = false; if (t.kids) t.kids.forEach(hide); };
  const visit = t => {
    t.seen = frame; const d = dist(t);
    if (t.lv < DEEP && d < t.sx * terrain.detail) {
      if (!t.kids) t.kids = [0, 1, 2, 3].map(k => tile(t.lv + 1, t.i * 2 + (k & 1), t.j * 2 + (k >> 1)));
      t.kids.forEach(k => k.seen = frame);
      if (t.kids.every(k => k.mesh)) { t.mesh.visible = false; t.kids.forEach(visit); return; }
      for (const k of t.kids) if (!k.mesh) want.push([d / t.sx, k]);
    }
    t.mesh.visible = true; if (t.kids) t.kids.forEach(hide);
  };
  terrain.roots.forEach(visit); want.sort((a, b) => a[0] - b[0]);
  for (const [, k] of want) { make(k); if (performance.now() - t0 > budget) break; }
  if (frame % 240 === 0) { const prune = t => { if (!t.kids) return; if (t.kids.every(k => frame - k.seen > 900 && !k.kids)) { t.kids.forEach(k => { if (k.mesh) { terrain.group.remove(k.mesh); k.mesh.geometry.dispose(); terrain.built--; } }); t.kids = null; } else t.kids.forEach(prune); }; terrain.roots.forEach(prune); }
  terrain.pending = want.length; return want.length;
}
