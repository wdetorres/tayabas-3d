// Terrain tiles that sharpen near the camera, and the material that covers them: roads, verges, yards, fields, river banks.
// Near the camera the shader reads exact road distances (roads.js) and detailed surfaces (surfaces.js); far away it shows
// the satellite picture with the streets painted on.
import * as THREE from 'three';
import { W, ground, height, river, wall, smooth, clamp, barangayAt, PATH } from './world.js';
import { lit, Q, shed } from './light.js';
import { redrawSurfaces, SURF, TILE } from './surfaces.js';
import { FIELD, LOOP, fieldCells, paving } from './roads.js';
import { updateExtras } from './extras.js';
import { gap } from './resort-ground.js';
import { SHOULDER, along } from './verge.js';
import { photos, loadPhotos } from './photos.js';

const v3s = n => Array.from({ length: n }, () => new THREE.Vector3(1e9, 1e9, 1));
export const U = {                                     // shared shader inputs
  uSat: { value: null }, uId: { value: null }, uNor: { value: null }, uBox: { value: new THREE.Vector4() }, uP: { value: [] }, uC: { value: v3s(2) }, uSel: { value: -1 }, uMap: { value: 1 },
  uF: { value: [] }, uFc: { value: v3s(2) }, uFw: { value: new THREE.Vector2() }, uQ: { value: null }, uOrg: { value: new THREE.Vector2() }, ...SURF,
};
const data = (a, w, h, fmt, filter, type) => { const t = new THREE.DataTexture(a, w, h, fmt, type); t.minFilter = t.magFilter = filter; t.unpackAlignment = 1; t.needsUpdate = true; return t; };

export function satellite(image, once) {                   // once: a light version lets go of the picture when the graphics chip has it
  U.uSat.value?.dispose(); const sat = U.uSat.value = new THREE.Texture(image); if (once) sat.onUpdate = () => image.close(); sat.wrapS = sat.wrapT = THREE.MirroredRepeatWrapping; sat.flipY = false; sat.colorSpace = THREE.NoColorSpace; sat.generateMipmaps = true; sat.minFilter = THREE.LinearMipmapLinearFilter; sat.anisotropy = 8; sat.needsUpdate = true;
}
export function groundTextures() {
  const { ids, cover, dem, dw, dh, px, pz } = W;
  U.uBox.value.set(W.x0, W.z0, W.x1 - W.x0, W.z1 - W.z0);
  const c = new Uint8Array(ids.a.length * 4); for (let i = 0, k = 0; i < ids.a.length; i++, k += 4) { const v = cover.a[i]; c[k] = ids.a[i]; c[k + 1] = v === 1 ? 255 : 0; c[k + 2] = v === 3 ? 255 : 0; c[k + 3] = v === 4 ? 255 : 0; }
  U.uId.value = data(c, ids.w, ids.h, THREE.RGBAFormat, THREE.LinearFilter);                             // barangay number, trees, crops, buildings
  for (let i = 0, k = 0; i < ids.a.length; i++, k += 4) if (cover.a[i] === 6 && !ids.a[i]) c[k] = 240;             // the bay: a number no barangay has
  const n = new Uint8Array(dw * dh * 4);
  for (let j = 0; j < dh; j++) for (let i = 0; i < dw; i++) {
    const a = j * dw, gx = (dem[a + Math.min(i + 1, dw - 1)] - dem[a + Math.max(i - 1, 0)]) / (2 * px), gz = (dem[Math.min(j + 1, dh - 1) * dw + i] - dem[Math.max(j - 1, 0) * dw + i]) / (2 * pz), l = 1 / Math.hypot(gx, 1, gz), k = (a + i) * 4;
    n[k] = 127.5 - 127.5 * gx * l; n[k + 1] = 255 * l; n[k + 2] = 127.5 - 127.5 * gz * l; n[k + 3] = ids.a[Math.floor((j + .5) / dh * ids.h) * ids.w + Math.floor((i + .5) / dw * ids.w)] ? 255 : 0;   // slope, and inside the city or not
  }
  U.uNor.value = data(n, dw, dh, THREE.RGBAFormat, THREE.LinearFilter); if (Q.low) for (const t of [U.uId.value, U.uNor.value]) t.onUpdate = () => { t.image.data = null; };
}

// ---------- paint: two square pictures of the streets for the distance, and two squares of road distances for close by
export const paint = { levels: [], near: [], ext: [4200, 0] };
const RIVER = '.17,.25,.23';                                // rivers on the map
const LIST = 1024;
export async function initPaint(renderer, res, rest) {
  paint.ext[1] = Math.max(W.x1 - W.x0, W.z1 - W.z0) * 1.01; paint.r = renderer;
  for (let i = 0; i < 2; i++) {
    const rt = new THREE.WebGLRenderTarget(res, res, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: renderer.capabilities.getMaxAnisotropy() });
    paint.levels.push({ rt, x: 1e9, z: 1e9, ext: paint.ext[i], res }); U.uP.value.push(rt.texture);
  }
  // one row per straight piece and per round joint, in the order they cover each other; the graphics chip makes the corners. A fan round point 0: a joint uses all of it, a piece two of its triangles
  const seg = [], run = [], dat = [], ROUND = Q.low ? 5 : 10, STRAIGHT = Q.low ? .998 : .9996;
  const put = (x, z, X, Z, s, hw, c, pv, round) => { seg.push(x, z, X, Z); run.push(s); dat.push(hw * 64, c, pv ? 1 : 0, round); }, disc = (x, z, hw, c, pv) => put(x, z, x, z, 0, hw, c, pv, 1);
  const strip = (p, st, hw, c, pv) => {
    let s = 0; const n = p.length / st;
    for (let i = 0; i < n; i++) {                            // round joints at the ends and wherever the line turns
      if (i && i < n - 1) { const a = p[i * st] - p[i * st - st], b = p[i * st + 1] - p[i * st - st + 1], e = p[i * st + st] - p[i * st], f = p[i * st + st + 1] - p[i * st + 1]; if (a * e + b * f > STRAIGHT * Math.hypot(a, b) * Math.hypot(e, f)) continue; }
      disc(p[i * st], p[i * st + 1], hw, c, pv);
    }
    for (let i = 0; i + 1 < n; i++) {
      const x = p[i * st], z = p[i * st + 1], X = p[i * st + st], Z = p[i * st + st + 1], L = Math.hypot(X - x, Z - z) || .01;
      put(x, z, X, Z, s, hw, c, pv, 0); s += L;
    }
  };
  for (const r of W.rivers) strip(r.p, 2, r.hw, 20 + r.kind, 1); if (rest) await rest();
  const order = W.ways.slice().sort((a, b) => b.c - a.c);
  for (const o of order) if (o.c === PATH) strip(o.p, 3, o.hw, 8, o.paved);
  for (const o of order) if (o.c !== PATH && !o.bridge) strip(o.p, 3, o.hw + .7, 30, o.paved);                  // dusty shoulder
  if (rest) await rest();
  for (const o of order) if (o.c !== PATH) strip(o.p, 3, o.hw, o.c + (o.bridge ? 40 : 0), o.paved);
  for (const b of W.barangays) for (const r of b.rings) for (let i = 0; i + 3 < r.length; i += 2) {              // the city's own border is the stronger line: nothing of the city lies on its other side
    const [x, z, X, Z] = r.slice(i, i + 4), L = Math.hypot(X - x, Z - z) || 1, a = (Z - z) / L * 45, e = (x - X) / L * 45, mx = (x + X) / 2, mz = (z + Z) / 2; strip([x, z, X, Z], 2, 0, barangayAt(mx + a, mz + e) && barangayAt(mx - a, mz - e) ? 50 : 51, 1);
  }
  if (rest) await rest();
  const g = new THREE.InstancedBufferGeometry(), fan = [0, 0, 0], idx = []; for (let i = 0; i < ROUND; i++) { const t = i / ROUND * 6.2832; fan.push(i + 1, Math.cos(t), Math.sin(t)); idx.push(0, 1 + i, 1 + (i + 1) % ROUND); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(fan, 3)); for (const [n, a, k] of [['seg', new Float32Array(seg), 4], ['run', new Float32Array(run), 1], ['dat', new Uint16Array(dat), 4]]) g.setAttribute(n, new THREE.InstancedBufferAttribute(a, k)); g.setIndex(idx); g.instanceCount = run.length; shed(g);
  paint.mat = new THREE.ShaderMaterial({
    uniforms: { c: { value: new THREE.Vector3() }, texel: { value: 1 }, uMap: U.uMap, lvl: { value: 0 }, mask: { value: 0 } }, depthTest: false, depthWrite: false, transparent: true, premultipliedAlpha: true, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 seg,dat; attribute float run; uniform vec3 c; uniform float texel,uMap,lvl; varying vec4 d; varying float s;
      void main(){ float i=position.x, side=i>0.?1.:0., L=length(seg.zw-seg.xy); vec2 n=position.yz, at=seg.xy; s=run; if(dat.w<.5){ side=i==1.||i==2.?-1.:1.; n=vec2(seg.y-seg.w,seg.z-seg.x)/max(L,.01)*side; if(i==2.||i==3.){ at=seg.zw; s+=L; } } s/=texel; float k=dat.y, w=dat.x/64., m=0.; if(k<4.) m=1.15; else if(k<7.) m=mix(.62,.5,uMap); else if(k<9.) m=mix(.45,.3,uMap); else if(k>19.&&k<21.) m=mix(.9,.7,uMap); else if(k>20.&&k<30.) m=.5; if(k>=40.&&k<50.) m=k<44.?1.4:.62;
        if(k>49.) w=uMap*texel*(k>50.5?1.7:1.1); if(lvl>.5 && (k==30.|| (k>4.5&&k<9.))) w=k==30.?0.:w*.8; else w=max(w,m*texel);
        vec2 p=at+n*w; d=vec4(w,k,side,dat.z); gl_Position=vec4((p-c.xy)/c.z*2.,0.,1.); }`,
    fragmentShader: `precision highp float; varying vec4 d; varying float s; uniform float uMap,mask;
      void main(){ float k=floor(d.y+.5), a=1.; if(k==50.&&fract(s/11.)>.55) discard; vec3 c; if(mask>.5){ if(k==30.) discard; gl_FragColor=k>49.?vec4((1.-abs(d.z))*(k>50.5?1.:.4),0.,0.,0.):k>19.&&k<30.?vec4(0.,1.,0.,0.):vec4(0.,0.,0.,1.); return; }
        if(k>49.){ if(uMap<.5) discard; c=vec3(1.); a=(k>50.5?1.:.30)*(1.-abs(d.z)); }          // d.z runs from one side of the line to the other
        else if(k>39.) c=vec3(.62,.61,.58);
        else if(k==30.){ c=vec3(.47,.44,.34); a=.6; }
        else if(k>19.){ c=mix(vec3(.35,.36,.29),vec3(${RIVER}),uMap); a=.9; }
        else { c = d.w<.5 ? vec3(.62,.51,.37) : k<3. ? vec3(.46,.46,.455) : vec3(.63,.615,.575);
          if(k==8.){ c=vec3(.70,.64,.52); a=.85; }
          if(uMap>.5 && k<4.) c=k<2.?vec3(.86,.75,.54):vec3(.70,.67,.60); }
        gl_FragColor=vec4(c*a,a); }`,
  });
  paint.scene = new THREE.Scene(); const m = new THREE.Mesh(g, paint.mat); m.frustumCulled = false; paint.scene.add(m); paint.cam = new THREE.Camera();
  // the two squares of road distances sit side by side in one target
  const n = Q.low ? 512 : 768, rt = paint.field = new THREE.WebGLRenderTarget(n * 2, n, { count: 2, type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); rt.textures[1].type = THREE.UnsignedByteType; U.uF.value = rt.textures;
  paint.mask = new THREE.WebGLRenderTarget(n, n, { format: THREE.RGFormat, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 4 }); U.uQ.value = paint.mask.texture;
  paint.near = [32, 72].map((cells, i) => { const list = new Float32Array(LIST * (i ? 144 : 24) * 4); return { x: 1e9, z: 1e9, ext: 0, cells, list, tex: data(list, LIST, list.length / 4 / LIST, THREE.RGBAFormat, THREE.NearestFilter, THREE.FloatType) }; });
  paint.fmat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { uList: { value: null }, uAt: { value: new THREE.Vector3() }, uN: { value: 0 } }, vertexShader: 'out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: FIELD });
  paint.fscene = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), paint.fmat); q.frustumCulled = false; paint.fscene.add(q);
  const a = new THREE.Mesh(await aprons(rest), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, uniforms: { uAt: paint.fmat.uniforms.uAt }, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneFactor, blendEquationAlpha: THREE.MaxEquation,       // only the last number of the second picture changes
    vertexShader: 'uniform vec3 uAt; out float h; void main(){ h=position.y; gl_Position=vec4((position.xz-uAt.xy)/uAt.z*2.-1.,0.,1.); }', fragmentShader: 'precision highp float; in float h; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; void main(){ o0=vec4(0.,0.,0.,-9.); o1=vec4(0.,0.,0.,h*.5); }' })); a.frustumCulled = false; a.renderOrder = 1; paint.fscene.add(a);
}
// the concrete between the streets of the town and the first wall, gate or garden wall; at an empty lot only a strip that frays out. W.apron: the same for the grass, as points
async function aprons(rest) {
  const S = W.seg, pos = [], idx = []; W.apron = [];
  const reach = (x, z, nx, nz) => {
    let m = .1, w, by = 0, most = 7; for (let i = 0; i < 12 && m < most; i++) { w = wall(x + nx * m, z + nz * m, false); if (w.d < .05) break; if (W.houses?.[w.i]?.some(S => S.x?.includes('paved'))) most = 14; if (w.d < 1) by = Math.min(m, 3); m += w.d; } if (m >= most) return by;       // past the corner of a house: along its side
    const S = W.houses?.[w.i]?.[0], r = W.bld[w.i]?.rect, k = +(S?.at || 'f0').slice(1), t = r && r[4] - k * Math.PI / 2, away = r && nz * Math.cos(t) - nx * Math.sin(t) > -.6;                    // the fence is at the front of the house, not along its other sides
    const yard = most > 7 || away ? [] : (S?.y || []).map(t => t.split('|')).filter(([h, l]) => h[0] === 'f' && /wall|iron|gate|bam/.test(l)).map(([h]) => +h.slice(2)); if (yard.length) return Math.max(.4, m - Math.max(...yard)) + .2; let q = m; while (q < m + 3 && wall(x + nx * (q + 1), z + nz * (q + 1), false).d < 0) q += 1; return Math.max(.4, q) + .2; };       // under the house too: many ground floors stand back behind posts
  for (const o of W.ways) if (o.c < PATH && !o.bridge && Math.hypot(o.p[0], o.p[1] + 60) < 1500) for (const e of [1, -1]) { if (rest) await rest();
    const run = []; for (let k = o.first, end = k + o.p.length / 3 - 1; k < end; k++) {
      const L = S.len[k], nx = -(S.bz[k] - S.az[k]) / L * e, nz = (S.bx[k] - S.ax[k]) / L * e, side = paving(o, S.ax[k], S.az[k], S.s[k] + L / 2)[e > 0 ? 'right' : 'left'] & 7, n = Math.max(1, Math.round(L / 1.5));
      for (let i = 0; i <= n; i++) { const x = S.ax[k] + (S.bx[k] - S.ax[k]) * i / n + nx * o.hw, z = S.az[k] + (S.bz[k] - S.az[k]) * i / n + nz * o.hw; run.push(side && side < 6 ? [x, z, nx, nz, reach(x, z, nx, nz)] : null); }
    }
    let last = -1; run.forEach((q, i) => {
      if (!q) { last = -1; return; } let far = q[4]; const open = !far; if (open) { const near = [run[i - 2], run[i - 1], run[i + 1], run[i + 2]].map(r => r?.[4] || 0), a = Math.max(near[0], near[1]), b = Math.max(near[2], near[3]); far = a && b ? Math.min(a, b) : 2.4; }       // a gap between two houses is paved like the fronts beside it
      const v = pos.length / 3; pos.push(q[0] - q[2] * .3, 1, q[1] - q[3] * .3, q[0] + q[2] * far, open && far === 2.4 ? 0 : 1, q[1] + q[3] * far); if (last >= 0) idx.push(last, last + 1, v, v, last + 1, v + 1); last = v;
      for (let m = .5; m < far - (open ? 1 : .4); m += 1.5) W.apron.push([q[0] + q[2] * m, q[1] + q[3] * m]);
    });
  }
  for (const i in W.houses) if (W.houses[i].some(S => S.n === 'gas' && S.roof.includes('shade y'))) {                  // the whole yard round the pumps
    const [x, z, a, d, t] = W.bld[i].rect, C = Math.cos(t), D = Math.sin(t), at = (u, v) => [x + u * C - v * D, z + u * D + v * C], A = a + 9, B = d + 9, v = pos.length / 3; for (const [e, f] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const p = at(e * A, f * B); pos.push(p[0], 1, p[1]); } idx.push(v, v + 1, v + 2, v + 2, v + 1, v + 3);
    for (let u = -A; u <= A; u += 1.5) for (let w = -B; w <= B; w += 1.5) W.apron.push(at(u, w));
  }
  for (const i in W.houses) for (const S of W.houses[i]) { const far = +S.x?.find(x => /^paved \d/.test(x))?.slice(6); if (!far) continue;      // a deep forecourt: "paved 21" is concrete 21 m out from the front
    const [x, z, a, d, t] = W.bld[i].rect, k = +(S.at || W.houses[i][0].at || 'f0').slice(1), q = t - k * Math.PI / 2, C = Math.cos(q), D = Math.sin(q), A = k % 2 ? d : a, B = k % 2 ? a : d, at = (u, w) => [x + u * C - w * D, z + u * D + w * C], v = pos.length / 3; for (const [u, w] of [[-A, B], [A, B], [-A, B + far], [A, B + far]]) { const p = at(u, w); pos.push(p[0], 1, p[1]); } idx.push(v, v + 1, v + 2, v + 2, v + 1, v + 3);
    for (let u = -A; u <= A; u += 1.5) for (let w = B + .5; w <= B + far; w += 1.5) (W.bare ??= []).push(at(u, w));
  }
  for (const [x, z, u, w] of [[-1, 0, 46, 10], [39, -52, 5.6, 52], [15, 17.5, 66, 32], [-8, 17, 23, 26], [28.5, -123.9, 18.1, 5.3]]) {                // the forecourts of the mall, the yard of the terminal and the corner of Nadera and Jacinto Street: corner, length and depth along the front of the mall (js/landmarks/sights-primark.js)
    const at = (a, b) => [296.6 + (x + a) * .5885 + (z + b) * .8085, 173.1 - (x + a) * .8085 + (z + b) * .5885], v = pos.length / 3; for (const [a, b] of [[0, 0], [u, 0], [0, w], [u, w]]) { const p = at(a, b); pos.push(p[0], 1, p[1]); } idx.push(v, v + 1, v + 2, v + 2, v + 1, v + 3); for (let a = 0; a <= u; a += 1.5) for (let b = .5; b <= w; b += 1.5) (W.bare ??= []).push(at(a, b));
  }
  for (const id in SHOULDER) for (const t of SHOULDER[id].split('|')) {      // the concrete shoulders of the highway; a fifth word: bare earth, a dirt track
    const o = W.ways[id], [side, a, b, far, soil] = t.split(' '), e = side === 'R' ? 1 : -1, y = soil ? 1.4 : 1; let last = -1;
    for (let s = +a; s <= Math.min(+b, o.len - .1); s += 1.5) { const [x, z, dx, dz] = along(o, s), nx = -dz * e, nz = dx * e, v = pos.length / 3; for (const m of [-.3, +far]) pos.push(x + nx * (o.hw + m), y, z + nz * (o.hw + m)); if (last >= 0) idx.push(last, last + 1, v, v, last + 1, v + 1); last = v; for (let m = .4; m < far; m += 1) (W.bare ??= []).push([x + nx * (o.hw + m), z + nz * (o.hw + m)]); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}
const fade = (v, a, b) => 1 - smooth((v - a) / (b - a));
function draw(rt, l, t, lvl) {
  const r = paint.r, old = r.getRenderTarget(), u = paint.mat.uniforms, col = r.getClearColor(new THREE.Color()), al = r.getClearAlpha(); u.c.value.set(l.x, l.z, l.ext); u.texel.value = t; u.lvl.value = lvl;
  r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(); r.render(paint.scene, paint.cam); r.setRenderTarget(old); r.setClearColor(col, al);
}
// redraw whichever pictures the viewer has moved off; at most one per frame unless forced
export function updatePaint(x, z, force, view = 60) {
  const r = paint.r, old = r.getRenderTarget(); U.uFw.value.set(fade(view, 300, 500), fade(view, 2000, 2800));
  for (let i = 0; i < 2; i++) {
    const l = paint.near[i], n = paint.field.height, ext = i ? (view < 420 ? 1000 : view < 1000 ? 1800 : 3200) : 160, t = ext / n;
    if (!force && (view > [500, 2800][i] || l.ext === ext && Math.max(Math.abs(x - l.x), Math.abs(z - l.z)) < ext * .13)) continue;
    l.x = Math.round(x / t) * t; l.z = Math.round(z / t) * t; l.ext = ext; fieldCells(W, l.x - ext / 2, l.z - ext / 2, ext, l.cells, l.list); l.tex.needsUpdate = true;
    const u = paint.fmat.uniforms, f = paint.field; u.uList.value = l.tex; u.uAt.value.set(l.x - ext / 2, l.z - ext / 2, ext); u.uN.value = l.cells; f.viewport.set(i * n, 0, n, n); f.scissorTest = true; f.scissor.set(i * n, 0, n, n); r.setRenderTarget(f); r.render(paint.fscene, paint.cam); r.setRenderTarget(old);
    U.uFc.value[i].set(l.x, l.z, ext); if (i) { U.uOrg.value.set(Math.floor(l.x / 720) * 720, Math.floor(l.z / 720) * 720); if (U.uMap.value) { paint.mat.uniforms.mask.value = 1; draw(paint.mask, l, t, 0); paint.mat.uniforms.mask.value = 0; } } if (!force) return;
  }
  for (let i = 0; i < 2; i++) {
    const l = paint.levels[i], cx = i ? (W.x0 + W.x1) / 2 : x, cz = i ? (W.z0 + W.z1) / 2 : z, ext = i || view < 1900 ? paint.ext[i] : view < 5000 ? 9000 : 18000; if (!force && l.ext === ext && Math.max(Math.abs(cx - l.x), Math.abs(cz - l.z)) < l.ext * .14) continue;
    l.ext = ext; const t = ext / l.res; l.x = Math.round(cx / t) * t; l.z = Math.round(cz / t) * t;
    draw(l.rt, l, t, i);
    U.uC.value[i].set(l.x, l.z, l.ext); if (!force) return;
  }
}
export function redrawGround(x, z) { redrawSurfaces(); updatePaint(x, z, true); }                                  // after a lost graphics context

// ---------- ground material
export const NOISE = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);i=mod(i,256.);vec2 j=mod(i+1.,256.);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(vec2(j.x,i.y)),f.x),mix(h21(vec2(i.x,j.y)),h21(j),f.x),f.y);}`;
const PARS = `
uniform float uNight;varying vec3 vW; varying vec2 vP; varying vec4 vN; precision highp sampler2DArray;
  uniform sampler2D uSat,uId,uNor,uQ,uP[2],uF[2]; uniform sampler2DArray uCol,uSlope; uniform vec3 uC[2],uFc[2]; uniform vec4 uBox; uniform vec2 uFw; uniform float uSel,uMap,uWet;
  const float TI[10]=float[10](${TILE.slice(0, 10).map(v => (1 / v).toFixed(5)).join()});
  ${NOISE}
  vec4 lay(sampler2D t,vec3 c,vec4 under){ vec2 u=(vW.xz-c.xy)/c.z+.5; vec4 s=texture2D(t,u); vec2 e=abs(u-.5); return mix(under,s,1.-smoothstep(.44,.49,max(e.x,e.y))); }
  vec2 gQ;                                                                                                 // where the pictures are read: from above, or from the side on kerb faces and cliffs
  vec4 marks(float size){ return texture(uCol,vec3(gQ/size,10.)); }                                         // cracks, small cracks, soft noise, blotches
  // one surface; every patch of ground reads the picture from another place and turned another way, so it never repeats in rows
  vec4 tap(float l,vec2 dx,vec2 dy,float pick,out vec2 g){ float s=TI[int(l)]; vec2 p=gQ*s; dx*=s; dy*=s; float k=pick*12.+l*.37, i=floor(k), f=smoothstep(.43,.57,fract(k)); vec4 c=vec4(0.); g=vec2(0.);
    #ifdef LOW
      return texture(uCol,vec3(p,l));
    #endif
    for(int q=0;q<2;q++){ float w=q==0?1.-f:f, id=i+float(q), a=mod(id,4.); if(w<.01) continue; vec2 e=a<.5?vec2(1.,0.):a<1.5?vec2(0.,1.):a<2.5?vec2(-1.,0.):vec2(0.,-1.), n=vec2(-e.y,e.x); vec3 u=vec3(dot(p,e),dot(p,n),l); u.xy+=fract(id*vec2(.371,.713)); vec2 X=vec2(dot(dx,e),dot(dx,n)), Y=vec2(dot(dy,e),dot(dy,n));
      c+=w*textureGrad(uCol,u,X,Y); vec2 m=(textureGrad(uSlope,u,X,Y).rg-.5)*4.; g+=w*(e*m.x+n*m.y); }
    return c; }
  float line(float x,float w,float px){ return clamp((w*.5-abs(x))/px+.5,0.,1.)*min(1.,w/px); }              // a painted line that thins out instead of flickering
  vec2 drops(vec2 p,float t){ vec2 g=vec2(0.); for(int k=0;k<2;k++){ p=p*1.7+3.1; vec2 c=floor(p*4.),f=fract(p*4.)-.5; float r=h21(mod(c,199.)+float(k)*7.), a=fract(t*1.6+r*9.), l=length(f); g+=f/max(l,.02)*sin((l-a*.5)*50.)*smoothstep(.09,0.,abs(l-a*.5))*(1.-a); } return g; }
  vec3 gN; float gR,gS,gP;`;
const MAIN = `
  vec2 suv=(vW.xz-uBox.xy)/uBox.zw, oo=abs(suv-.5); float past=max(oo.x,oo.y)-.5; vec3 sat=texture2D(uSat,suv,14.*max(past,0.)).rgb; vec4 cv=texture2D(uId,suv), nt=texture2D(uNor,suv); float dc=length(vW-cameraPosition), out_=step(.5,max(oo.x,oo.y)), px=length(fwidth(vW.xz));
  float fine=1.-smoothstep(70.,330.,dc), deck=step(vN.w,-.5); gR=1.; gS=.35; gP=0.;
  vec3 nb=nt.xyz*vec3(2.,1.,2.)-vec3(1.,0.,1.); if(out_>.5) nb=vec3(0.,1.,0.); nb=normalize(length(vN.xyz)>.4?mix(nb,vN.xyz,1.-smoothstep(150.,300.,dc)):nb); gQ=nb.y>.62?vP:abs(nb.x)>abs(nb.z)?vec2(vP.y,vW.y):vec2(vP.x,vW.y);
  // the satellite picture: town colours near the ground are yards and grass, not the average of roofs
  float n1=vn(vW.xz*.09), n2=vn(vW.xz*.9), built=smoothstep(-.03,.05,sat.r-sat.g)*(1.-smoothstep(90.,700.,dc)); vec3 alb=mix(sat,mix(vec3(.43,.49,.29),vec3(.60,.555,.45),smoothstep(.30,.62,n1*.7+n2*.3-.3*max(0.,1.-cv.g-cv.b-cv.a)))*(.72+.5*dot(sat,vec3(.33))),built*.8);
  float mid=1.-smoothstep(60.,900.,dc); alb*=1.+mid*((n1-.5)*.30+(n2-.5)*.18);
  // the map: crowns on the woods and grain on the fields where the satellite picture is too coarse, open water, and the land beyond the city a little quieter
  float sea=smoothstep(.80,.92,cv.r)*(1.-out_)+out_*smoothstep(.45,.55,vN.x*3.); vec2 lean=vec2(0.);
  if(uMap>.5){ alb=max(alb+(sat-texture2D(uSat,suv,2.2).rgb)*.7*(1.-smoothstep(6.,20.,px))*(1.-out_),.0); float wood=smoothstep(.35,.75,cv.g)*(1.-out_)*(1.-sea), k1=(1.-out_)*(1.-sea)*(1.-smoothstep(2.5,7.,px))*smoothstep(500.,1100.,dc); alb*=1.+.22*(vn(vW.xz*.03)-.5)*(1.-smoothstep(8.,25.,px))+(1.-wood)*.20*(vn(vW.xz*.23)-.5)*(1.-smoothstep(1.5,4.,px));
    if(k1>.01){ vec2 p=vW.xz/8.5+vec2(vn(vW.xz*.05),vn(vW.xz*.05+9.))*.6, i=floor(p), f=p-i; float best=9., id=0.; vec2 g=vec2(0.); for(int b=-1;b<2;b++) for(int a=-1;a<2;a++){ vec2 n=vec2(float(a),float(b)), c=mod(i+n,256.); float r=h21(c+3.); vec2 v=f-n-.12-.76*vec2(r,h21(c+71.)); float d=dot(v,v)/(.30+.45*fract(r*7.)); if(d<best){ best=d; g=v; id=r; } }
      k1*=mix(step(.86,id)*step(best,.8),1.,wood); float t=1.-min(best,1.); lean=g*k1*1.15; alb*=mix(1.,(.42+.72*sqrt(t))*mix(.80,1.18,id),k1); alb=mix(alb,vec3(.20,.33,.19),k1*(1.-wood)*.8); alb.r*=1.+k1*.22*(fract(id*5.)-.4); }
    if(out_>.5) alb=mix(alb,vec3(.30,.45,.28)*(.90+.12*vn(vW.xz*.0009)+.08*vn(vW.xz*.004)),max(smoothstep(.03,.42,past+.14*(vn(vW.xz*.0004)-.5)),max(smoothstep(.02,.06,alb.b-alb.r),step(13000.,min(vW.x,vW.z+4000.))))); float g=dot(alb,vec3(.3,.6,.1)); alb=mix(alb,mix(vec3(g),alb,.72)*.94,1.-smoothstep(.35,.65,nt.a*(1.-out_))); alb=mix(alb,vec3(.13,.25,.265)+.12*(sat-.5)*(1.-out_),sea); }
  if(uSel>0.){ ivec2 sz=textureSize(uId,0); vec2 q=suv*vec2(sz)-.5, b=floor(q), f=q-b; float w=0.;                  // blend the four nearest cells so the edge is not a staircase
    for(int i=0;i<4;i++){ vec2 o=vec2(float(i&1),float(i>>1)), k=mix(1.-f,f,o); w+=k.x*k.y*(1.-step(.5,abs(texelFetch(uId,clamp(ivec2(b+o),ivec2(0),sz-1),0).r*255.-uSel))); } alb=mix(alb*.62,alb*1.25+vec3(.10,.07,0.),smoothstep(.4,.6,w)); }
  vec3 col=pow(max(alb,0.),vec3(2.2))*(.7+.3*uMap*smoothstep(3.,18.,px));
  // road distances: metres outside the edge, metres across, the way along, and what the road is made of
  vec2 fa=(vW.xz-uFc[0].xy)/uFc[0].z, fb=(vW.xz-uFc[1].xy)/uFc[1].z; float wa=uFw.x*(1.-smoothstep(.44,.49,max(abs(fa.x),abs(fa.y)))), wb=uFw.y*(1.-smoothstep(.43,.49,max(abs(fb.x),abs(fb.y)))); vec4 f0=vec4(9.,0.,1.,0.), f1=vec4(0.); vec2 fu=vec2(0.);
  if(wb>0.){ vec2 u=vec2(clamp(fb.x+.5,.001,.999)*.5+.5,fb.y+.5); f0=texture2D(uF[0],u); f1=texture2D(uF[1],u); fu=u; if(wa>0.){ u=vec2(clamp(fa.x+.5,.001,.999)*.5,fa.y+.5); f0=mix(f0,texture2D(uF[0],u),wa); f1=mix(f1,texture2D(uF[1],u),wa); if(wa>.5) fu=u; }
    ivec2 sz=textureSize(uF[1],0); vec2 q=fu*vec2(sz)-.5+(vn(vW.xz*4.)-.5)*.02*float(sz.x)/(wa>.5?uFc[0].z:uFc[1].z), b=floor(q), f=q-b; f1.xy=texelFetch(uF[1],ivec2(fu*vec2(sz)),0).xy; int m=int(f1.x*255.+.5)>>6, m2=m; float s=0.;       // codes must not be blended; every point also knows how far the seam between asphalt and concrete is, and those are, or it is a staircase
    for(int i=0;i<4;i++){ vec2 o=vec2(float(i&1),float(i>>1)), k=mix(1.-f,f,o); int c=int(texelFetch(uF[1],clamp(ivec2(b+o),ivec2(0),sz-1),0).x*255.+.5); float q=k.x*k.y*(float(c&63)+.5); if(c>>6==m) s+=q; else { s-=q; m2=c>>6; } } f1.x=vec4(0.,.5,1.,.38)[s<0.?m2:m]; }
  // streets painted on, for the distance
  vec4 pt=vec4(0.); if(wb<1.){ pt=texture2D(uP[1],(vW.xz-uC[1].xy)/uC[1].z+.5)*(1.-out_); pt=lay(uP[0],uC[0],pt)*(1.-wb); } col=mix(col,pow(max(pt.rgb/max(pt.a,.01),0.),vec3(2.2))*.7,pt.a);
  float d=f0.x, o=f0.y, sl=length(f0.zw), vis=clamp((sl-.25)/.75,0.,1.), hw=max(abs(o)-d,.5); if(deck<.5) d=mix(d,9.,step(.75,f1.a)); if(wb>0.) d-=uMap*max(0.,1.1*px-hw);
  int code=int(f1.g*255.+.5); float paved=float(code>>6), tar=f1.r, road=0., ap=0., kind=float(code&7), ink=float((code>>3)&7), rais=step(1.5,kind)*step(kind,6.5), wide=kind>5.5?.16:1.45;            // what lies beside the road on this side, see roads.js
  vec2 dx=dFdx(gQ), dy=dFdy(gQ); vec2 grad=vec2(0.); vec2 oo_=vec2(dFdx(o),dFdy(o)), ss_=f0.z*vec2(dFdx(f0.w),dFdy(f0.w))-f0.w*vec2(dFdx(f0.z),dFdy(f0.z)); float px_o=max(fwidth(o),1e-4), cs=length(vec2(length(dFdx(f0.zw)),length(dFdy(f0.zw))))/max(sl,.01)*${(LOOP / 6.2831853).toFixed(4)};
  float up=vN.w*3.*(1.-deck)+deck*9.;                                                                       // metres above the river next to it
  if(length(vN.xyz)<.4) up=9.;
  if(fine>.003||d<.5||f1.a>.2){
    vec4 nz=marks(90.), nf=marks(12.); float q1=nz.z,q2=nz.w,q3=nf.z,q4=nf.w; float w[9]; for(int i=0;i<9;i++) w[i]=0.;
    // ---- open ground: every surface bids for the spot, the highest two are mixed by the height of their stones and blades
    float tr=cv.g, cr=cv.b, bu=cv.a, gr=max(0.,1.-tr-cr-bu), yel=smoothstep(-.02,.09,sat.r-sat.g)*(1.-.8*gr*built), flat_=smoothstep(.985,.997,nb.y), wet=0.;
    w[3]=.32+gr*.30+bu*.45+yel*.30+(q1-.5)*1.8+(q4-.5)*.5; w[4]=.62+gr*.15+tr*.12-yel*.25-bu*.1+(.5-q1)*1.5+(q3-.5)*.9; w[7]=-.08+tr*.80+(q2-.5)*.7-(q3-.5)*.7; w[5]=.02+bu*.50+yel*.30+(q3-.5)*1.3+(q1-.5)*.6; w[2]=-.12+bu*.50+(q4-.5)*.6+(q2-.5)*.4;
    float steep=smoothstep(.97,.86,nb.y); w[4]+=steep*1.0; w[3]-=steep*.3; w[2]-=steep*.8; w[5]-=steep*.9; float bund=9.; vec3 dye=vec3(1.); float macro=.45;
    if(cr>.3&&flat_>.1){                                                                                  // rice land: small plots with raised banks between them
      vec2 v=vW.xz+vec2(vn(vW.xz*.021+7.),vn(vW.xz*.021+31.))*14.; v=vec2(v.x*.94+v.y*.34,v.y*.94-v.x*.34); float r=floor(v.y/19.), sh=h21(vec2(r,3.)), cx=v.x/(24.+14.*sh)+sh*7., c0=floor(cx); vec2 b=vec2(abs(fract(cx)-.5),abs(fract(v.y/19.)-.5)); float dxb=(.5-b.x)*(24.+14.*sh), dyb=(.5-b.y)*19.; bund=min(dxb,dyb); float id=h21(vec2(c0,r)), k=smoothstep(.3,.6,cr)*flat_*smoothstep(2.,4.,d);
      float ed=bund-.30-.22*q4; float in_=smoothstep(-.05,.10,ed); float kind=id<.36?0.:id<.70?1.:id<.88?2.:3.; for(int i=2;i<8;i++) w[i]=mix(w[i],0.,k);
      w[4]+=k*(1.-in_)*(.9+.5*(.5-q1)); w[5]+=k*(1.-in_)*(.55+(q3-.5)); w[6]+=k*in_*step(kind,.5)*3.; w[4]+=k*in_*step(.5,kind)*step(kind,1.5)*3.; w[3]+=k*in_*step(1.5,kind)*step(kind,2.5)*2.4; w[5]+=k*in_*step(1.5,kind)*(1.6+q3*1.2); wet=k*in_*step(kind,.5);
      if(kind>.5&&kind<1.5) dye=mix(dye,vec3(1.05,1.18,.80),k*in_); macro=mix(macro,.25,k); vec2 dir=dxb<dyb?vec2(.94,.34)*sign(fract(cx)-.5):vec2(-.34,.94)*sign(fract(v.y/19.)-.5); float ramp=smoothstep(.0,.25,bund)*smoothstep(.75,.4,bund); grad+=dir*ramp*-.75*k; }
    if(up<3.){ float b=1.-smoothstep(.5,1.6,up+(q3-.5)*1.6); float cob=1.-smoothstep(45.,75.,min(length(vW.xz-vec2(2757.,1397.)),min(length(vW.xz-vec2(-1105.,1743.)),length(vW.xz-vec2(3986.,1965.))))); b=mix(b,1.-smoothstep(.55,1.05,up+(q3-.5)*.7),cob); w[8]+=b*mix(1.7*smoothstep(.25,.55,q2+.12),4.,cob); w[5]+=(1.-cob)*1.5*(1.-smoothstep(.1,.8,up+(q3-.5)))*(1.-smoothstep(.35,.65,q2)); for(int i=2;i<8;i++) if(i!=5) w[i]-=b*1.2; }
    // ---- beside the road: dust and gravel, then a trodden verge
    float strip=step(.44,tar)*step(tar,.75), soft=paved>.5?mix(.13,.03,max(step(.5,kind),smoothstep(.12,.25,f1.a))):.8, e=d+((q4-.5)*1.1+(q3-.5)*.8)*soft; if(d<5.){
      float sh=(1.-smoothstep(-.15,.45,e-.35-1.3*q2))*(1.-.7*rais); w[2]+=sh*2.2*smoothstep(.2,.7,q4+.3); w[5]+=sh*1.4; float vg=(1.-smoothstep(1.5,4.5,d))*(1.-sh); w[3]+=vg*.25*q2; w[4]+=vg*.30*(1.-bu); }
    float top=-9.; for(int i=0;i<9;i++) top=max(top,w[i]); for(int i=0;i<9;i++) w[i]=max(0.,1.-(top-w[i])/.42);
    // ---- the road itself
    float walk=rais*step(-.02,d)*(1.-smoothstep(wide-.03,wide+.02,d)); float body=paved>.5?smoothstep(.04,-.04,e):smoothstep(.35,-.35,e); if(kind>.5&&paved>.5) body=max(smoothstep(.02,-.02,d),walk); if(deck>.5) body=1.; road=body*paved;
    float sw=min(hw-.45,3.3), am=tar>.75?1.:strip>.5?smoothstep(.04,-.04,abs(o)-sw+(q4-.5)*.05+(q3-.5)*.12):tar>.3?step(.87,h21(vec2(floor((atan(f0.w,f0.z)*${(LOOP / 6.2831853).toFixed(5)}+(q4-.5)*.06)/4.5),step(0.,o+(q3-.5)*.05)+floor(hw*3.+.37))+5.))*step(.96,vis):0.; if(d>-.02) am=0.; if(deck>.5&&d>-.1) am=0.;
    float lane=hw>2.35?abs(o)-hw*.5:abs(o), track=exp(-pow((abs(lane)-.78)/.24,2.)), oil=exp(-lane*lane/.09);
    if(paved>.5) for(int i=2;i<9;i++) w[i]*=1.-body; w[0]=body*paved*am; w[1]=body*paved*(1.-am);
    if(paved>.5&&kind<.5&&deck<.5){ float sp=body*smoothstep(-1.1,.05,d+(q4-.5)*1.4-.35*track)*.62; w[2]+=sp; }                  // dirt washed onto the edge
    if(paved<.5){ float mid2=exp(-o*o/(.05+.35*q4))*smoothstep(.42,.62,q2*.6+q4*.4)*step(hw,3.2); for(int i=2;i<9;i++) w[i]*=1.-body; w[5]+=body*(.75+.4*(q3-.5)); w[2]+=body*(.45+.5*track+(q4-.5)); w[3]+=body*mid2*1.1; }
    float by=0.; if(deck<.5&&f1.a>.02&&f1.a<.75){ vec2 px1=1./vec2(textureSize(uF[1],0)); by=max(max(textureLod(uF[1],fu+vec2(px1.x,0.),0.).a,textureLod(uF[1],fu-vec2(px1.x,0.),0.).a),max(textureLod(uF[1],fu+vec2(0.,px1.y),0.).a,textureLod(uF[1],fu-vec2(0.,px1.y),0.).a)); }          // next to a bridge the values between 0 and its 1 are no forecourt
    if(deck<.5&&f1.a<.75&&by<.75){ ap=smoothstep(.17,.25,f1.a+(q4-.5)*.14+(q3-.5)*.10)*(1.-body)*step(3.,up); for(int i=2;i<9;i++) w[i]*=1.-ap; float dirt=ap*smoothstep(.58,.66,f1.a); w[1]=max(w[1],ap-dirt); w[5]+=max(dirt,ap*.75*smoothstep(.56,.80,q4*.6+q2*.4)); w[3]+=dirt*smoothstep(.45,.7,q2*.6+q4*.4); }
    int A=0,B=1; float wA=-1.,wB=-1.; for(int i=0;i<9;i++){ if(w[i]>wA){ B=A; wB=wA; A=i; wA=w[i]; } else if(w[i]>wB){ B=i; wB=w[i]; } }
    vec2 gA,gB=vec2(0.); float lA=float(A), t=0.; vec3 mean=textureLod(uCol,vec3(.5,.5,lA),12.).rgb; vec4 a=vec4(mean,.5); gA=vec2(0.); float crisp=1.-smoothstep(110.,150.,dc); if(crisp>0.) a=mix(a,tap(lA,dx,dy,q1,gA),crisp); a.rgb*=a.rgb; mean*=mean; vec4 c=a; vec2 g=gA;
    if(wB>.02){ vec4 b=tap(float(B),dx,dy,q1,gB); b.rgb*=b.rgb; float far=smoothstep(.004,.05,px)*(1.-road), k=mix(.15,.9,far), x=(wB-wA)/(wA+wB)+(b.a-a.a)*.75; t=smoothstep(-k,k,x); if(wB<.25) t*=wB*4.; c=mix(a,b,t); g=mix(gA,gB,t); }
    if(t>.01){ vec3 m=textureLod(uCol,vec3(.5,.5,float(B)),12.).rgb; mean=mix(mean,m*m,t); }
    #define HAS(i) ((A==i?1.-t:0.)+(B==i?t:0.))
    float veg=HAS(3)+HAS(4)+HAS(7), pave=HAS(0)+HAS(1); gR=mix(.96,.86,pave); gS=mix(1.,.30,veg); 
    vec3 tint=clamp(col/max(mean,.004),.35,2.4); tint=mix(vec3(dot(tint,vec3(.33))),tint,.8); c.rgb*=dye*mix(vec3(1.),tint,macro*(1.-pave)); c.rgb*=1.+(q1-.5)*.5*(1.-pave)+(q2-.5)*.22;
    if(road>.01){
      float isA=HAS(0), isC=HAS(1), hole=0., r3=(marks(3.).w-.5), h=c.a; vec4 ck=marks(16.);
      c.rgb*=1.+isA*(-.10*track-.30*oil*smoothstep(.35,.7,q4)+(q1-.5)*.5+r3*.12)+isC*(-.10*step(d,0.)-.27*track*step(d,0.)*(.6+.8*q4)-.20*oil*smoothstep(.25,.65,q4)+(q2-.5)*.30+r3*.10);
      // drips where engines stand and wait: thick at some corners and stops, a few everywhere
      if(d<0.&&dc<60.){ vec2 u=vW.xz*.83, i=floor(u); float r=h21(mod(i,251.)+3.), many=.07+.34*smoothstep(.56,.70,marks(45.).z), R=.05+.17*fract(r*57.); vec2 at=fract(u)-.5-(vec2(fract(r*131.),fract(r*311.))-.5)*.5; float l=length(at)+(q4-.5)*.2+r3*.16, k=step(r,many)*(1.-smoothstep(R*.55,R+px,l))*(1.-smoothstep(40.,60.,dc)); c.rgb*=1.-(.30+.30*fract(r*17.))*k; } gR-=.10*track*isA+.05*oil;
      if(d<.0){ float s=atan(f0.w,f0.z)*${(LOOP / 6.2831853).toFixed(5)}, pn=max(px_o,.004), ps=max(cs,.004), old=smoothstep(.40,.62,q2);
        // slabs: every 4.5 m, split down the middle on wide roads; some slabs differ, a few are broken
        float js=(abs(fract(s/4.5)-.5)-.5)*-4.5, jo=hw>1.9?abs(o):9., rag=(r3+.1)*.010; float jt=max(line(js+rag,.024,ps),line(jo+rag,.016,pn)); vec2 sid=vec2(floor(s/4.5),step(0.,o)+floor(hw*3.)); float r=h21(sid+17.); c.rgb*=1.+isC*(r-.5)*.24*vis; jt*=vis; jt=max(jt,smoothstep(.05,.0,min(js,jo))*.30*smoothstep(.4,.8,q4)); c.rgb*=1.-isC*.72*jt; g*=1.-isC*jt;
        // cracks: long ones, and nets of small ones where the road is tired
        float big=line(max(0.,ck.r*.25+r3*.006-.004),.008,max(px,.004))*smoothstep(.50,.62,marks(45.).z+(.08+.10*step(.86,r))*isC), net=line(ck.g/16.,.0042,max(px,.003))*smoothstep(.55,.69,nz.w*.6+q3*.55)*isA; c.rgb*=1.-.62*max(big,net*.85);
        // square repairs in the asphalt
        float ps8=s/8.+step(0.,o)*.37, pid=h21(vec2(floor(ps8),step(0.,o)+floor(hw*7.))), pw=.6+pid*2.2; vec2 pq=vec2((fract(ps8)-.5)*8.,abs(o)-hw*.5); vec2 pe=abs(pq)-vec2(pw,.42+.5*fract(pid*7.)); float pd=max(pe.x,pe.y)+r3*.03, lone=max(isA,isC)*smoothstep(.975,1.,vis)*step(pid,.17), pat=lone*clamp(-pd/max(px,.01)+.5,0.,1.); c.rgb=mix(c.rgb,isA>.5?c.rgb*.58:pid<.07?vec3(.055)*(.7+.6*h):c.rgb*1.16,pat); c.rgb*=1.-.35*lone*line(pd,.05,max(px,.01));
        // broken places from a photo: ravelled patches along the wheel tracks and the edge, more of them on back streets
        #ifndef LOW
          { float sd=step(0.,o), q=s/4.5+sd*.5, id=h21(vec2(floor(q),sd+floor(hw*7.)+5.)), r5=fract(id*37.), Z=2.4+1.6*fract(id*91.), pl=floor(fract(id*53.)*4.), u=(fract(q)-.5)*4.5/Z+.5, v=(abs(o)-(strip>.5?max(.5,r5<.55?hw*.5-.78:sw-.85):r5<.55?hw*.5+.78:hw-.45))/Z;
            if(id<(f1.b>.25?.11:.16)&&isA>.05&&abs(u-.5)<.5&&abs(v)<.115){ vec3 at=vec3(u,1.-(pl<.5?.12:pl<1.5?.37:pl<2.5?.61:.875)+v,11.); vec2 e1=vec2(ss_.x*${(LOOP / 6.2831853).toFixed(4)}/max(sl*sl,.01),oo_.x*(sd*2.-1.))/Z, e2=vec2(ss_.y*${(LOOP / 6.2831853).toFixed(4)}/max(sl*sl,.01),oo_.y*(sd*2.-1.))/Z; vec4 D=textureGrad(uCol,at,e1,e2); hole=D.a*isA*(1.-pat)*smoothstep(.975,1.,vis);
              vec2 G=(textureGrad(uSlope,at,e1,e2).rg-.5)*4., X=dx, Y=dy, O=normalize(vec2(oo_.x*Y.y-oo_.y*X.y,oo_.y*X.x-oo_.x*Y.x)*sign(X.x*Y.y-X.y*Y.x)+1e-6)*(o<0.?-1.:1.), L=normalize(vec2(ss_.x*Y.y-ss_.y*X.y,ss_.y*X.x-ss_.x*Y.x)*sign(X.x*Y.y-X.y*Y.x)+1e-6); c.rgb=mix(c.rgb,D.rgb*D.rgb*mix(vec3(1.15),vec3(.80,.70,.58),step(.6,fract(id*71.))*smoothstep(.3,.7,q4)),hole); g=mix(g,L*G.x+O*G.y,hole); h=mix(h,.15,hole); } }
        #endif
        // paint, worn thin where wheels and grit rub it
        if(f1.b>.4){ float wear=smoothstep(.12,.70,h*.95+(q4-.5)*.8+r3*1.1+.12), edge=line(d+.30,.11,pn)*(1.-strip), dash=clamp((1.5-abs(fract(s/9.)-.5)*9.)/ps+.5,0.,1.), four=step(5.6,abs(o)-d)*(1.-strip), mid3=max(line(o,.12,pn)*max(dash,four*step(f1.b,.75)),line(abs(o)-(abs(o)-d)*.5,.11,pn)*dash*four), dbl=f1.b>.75?max(line(o-.19,.11,pn),line(o+.19,.11,pn)):0.; vec3 white=vec3(.52,.52,.49), yel2=vec3(.55,.30,.05); float k=vis*wear*.92; c.rgb=mix(c.rgb,white*(.75+.5*h),max(vis*mix(wear,1.,.65)*.92*edge,k*mid3)); c.rgb=mix(c.rgb,yel2*(.75+.5*h),k*dbl); gR=mix(gR,.6,k*max(max(edge,mid3),dbl)); g*=1.-.5*k*max(max(edge,mid3),dbl); }
        if(strip>.5){ float lip=abs(o)-sw+(q4-.5)*.05+(q3-.5)*.12; c.rgb*=1.-.45*line(lip,.03,pn); } if(rais>.5){ float k=smoothstep(-.55,-.03,d); c.rgb=mix(c.rgb,vec3(.085,.072,.050)*(.7+.6*h),k*(.30+.50*smoothstep(.36,.64,q4+r3*.3)));
          if(k>0.&&px<.05){ vec2 u=vW.xz*7.5, i=floor(u); float r=h21(mod(i,509.)+1.), a=r*39.; vec2 v=fract(u)-.5-(vec2(fract(r*91.),fract(r*173.))-.5)*.35; v=vec2(v.x*cos(a)+v.y*sin(a),(v.y*cos(a)-v.x*sin(a))*2.3); float lf=step(r,.30*k*smoothstep(.40,.60,q3*.5+q4*.5))*(1.-smoothstep(.26,.32+px*7.5,length(v)))*(1.-smoothstep(.02,.05,px)); c.rgb=mix(c.rgb,mix(vec3(.13,.075,.03),vec3(.20,.17,.05),fract(r*47.)),lf); } }
      } else if(walk>.5){ float kerb=kind>5.5?1.:1.-smoothstep(.15,.16,d), ks=atan(f0.w,f0.z)*${(LOOP / 6.2831853).toFixed(5)}, pw=max(px,.004), rub=smoothstep(.16,.42,q4+r3*.2+.12*q2);
        vec3 stone=c.rgb; float gap=line((abs(fract(dot(vW.xz,vec2(.83,.55))/1.2)-.5)-.5)*1.2,.014,pw)*.5;
        if(kind>4.5&&kind<5.5){ vec2 p=vec2(ks,d)*4.2, r=vec2(1.,1.7320508), a=mod(p,r)-r*.5, b=mod(p-r*.5,r)-r*.5, m=dot(a,a)<dot(b,b)?a:b, k=abs(m); gap=.6*line((.5-max(k.x*.5+k.y*.8660254,k.x))/4.2,.012,pw); stone=c.rgb*(.72+.24*h21(floor(p-m+.5)+9.)); }     // six-sided pavers
        else if(kind>3.5){ vec2 p=vec2(ks/.21,d/.105); p.x+=.5*mod(floor(p.y),2.); vec2 k=abs(fract(p)-.5); gap=.55*max(line((.5-k.x)*.21,.010,pw),line((.5-k.y)*.105,.010,pw)); stone=vec3(.225,.095,.060)*(.55+.55*h+.35*h21(floor(p)+3.)); }
        else if(kind>2.5) stone=mix(c.rgb,vec3(.250,.062,.038)*(.55+.9*h),rub*.88);
        c.rgb=mix(stone*(1.-gap)*mix(.9,1.,step(kind,2.5)),c.rgb,kerb);
        #ifdef LOW
          float face=1.;
        #else
          float face=max(step(abs(vN.w-.992),.001),smoothstep(120.,170.,dc));                              // where the kerb is built, only its own faces are painted, not the ground under it
        #endif
        vec3 kp=ink<1.5?vec3(.45,.27,.04):ink<2.5?vec3(.20,.36,.20):mix(vec3(.46,.29,.03),vec3(.022),smoothstep(-.03,.03,abs(fract(ks)-.5)-.25)); c.rgb=mix(c.rgb,kp,kerb*step(.5,ink)*face*rub*.88); c.rgb*=1.-.35*line(d-.16,.02,pw); }
    }
    if(ap>.01&&d>0.){                                                                                       // every front has its own pour of concrete, with its own age, joints and stains
      float f=atan(f0.w,f0.z)*${(LOOP / 6.2831853).toFixed(5)}/6.+step(0.,o)*.5, id=h21(vec2(floor(f+.18*sin(f*2.1)),step(0.,o)+floor(hw*7.)+31.)), pw=max(px,.004), j=abs(fract(f+.18*sin(f*2.1))-.5), r3=marks(3.).w-.5;
      float jt=max(line((.5-j)*6.,.03,max(cs,.004)),step(.35,id)*max(line((abs(fract(f*3.)-.5)-.5)*2.,.012,max(cs,.004)),line(d-1.5-.8*id,.012,pw))); jt=max(jt,line(d+r3*.03,.05,pw)*(1.-rais)); c.rgb*=1.+ap*HAS(1)*((id-.5)*.34+(q2-.5)*.30+r3*.14-.10-.38*smoothstep(.50,.74,q3*.5+q2*.5)-.55*jt); c.rgb=mix(c.rgb,vec3(.060,.066,.036)*(.7+.6*c.a),ap*HAS(1)*.55*smoothstep(.56,.74,q2*.6+q4*.4)*(.4+.6*fract(id*13.))); }
    c.rgb=mix(c.rgb,f1.b>.25?vec3(.56,.45,.24):vec3(.40,.39,.35),road*uMap*.6*smoothstep(.4,1.4,px));      // streets stand out on the map
    if(paved>.5&&kind<.5&&deck<.5) c.rgb*=1.-.45*smoothstep(.10,.0,e)*step(.01,e);                         // the slab is a hand higher than the dust beside it
    // ---- water on the ground: film, puddles in the tracks and low places, flooded plots, wet river edge
    float bank=1.-smoothstep(.0,.45,up+(q4-.5)*.25), soak=max(uWet*mix(1.,.55,veg),bank), low=q2*.55+q4*.40+track*.14*paved*step(d,0.)+smoothstep(-.5,-.05,d)*step(d,0.)*.10-c.a*.14, pud=uWet*(1.-veg)*(1.-walk)*smoothstep(.58,.66,low+.10*(1.-road))*step(.97,nb.y+.02);
    float pool=wet*smoothstep(.44,.36,c.a)*HAS(6); pud=max(pud,pool); gP=pud*fine; c.rgb*=mix(1.,.56,soak); gR=mix(gR,gR*.42,soak*(1.-veg*.6)); c.rgb=mix(c.rgb,c.rgb*mix(.45,.72,pool),pud); gR=mix(gR,.035,pud); gS=mix(gS,1.,max(pud,soak*.6)); g*=1.-pud; if(pud>.1&&uWet>.6) g+=drops(vP,uTime)*.10*pud*(1.-smoothstep(6.,22.,dc)); 
    grad+=g*(1.-.35*pave); float keep=max(fine,max(road,ap)); col=mix(col,c.rgb,keep); gR=mix(1.,gR,keep); gS=mix(.35,gS,keep); grad*=keep; nb=normalize(mix(nb,vec3(0.,1.,0.),pud*.9));
  }
  if(uMap>.5&&wb>0.){ vec2 k=texture2D(uQ,fb+.5).rg*wb; col=mix(col,pow(vec3(${RIVER}),vec3(2.2))*.7,k.g*.95); sea=max(sea,k.g); col=mix(col,vec3(.70,.65,.50),k.r*.9*smoothstep(1.6,3.5,px)*(1.-.7*k.g)); }   // rivers and barangay borders
  sea=max(sea,uMap*(1.-wb)*smoothstep(.03,.06,pt.b-pt.r));
  if(uMap*uNight>.01){ float c=26.*exp2(max(0.,ceil(log2(max(px,1.)*3.2/26.)))); vec2 p=vW.xz/c, i=mod(floor(p),512.), q=(fract(p)-.18-.64*vec2(h21(i),h21(i+37.)))*c; float r=max(4.,px*.8); totalEmissiveRadiance+=uNight*vec3(1.,.60,.27)*smoothstep(1.6,4.,px)*(step(h21(i+11.),cv.a*.7)*(.25+1.3*pow(h21(i+53.),3.))*exp(-dot(q,q)/(r*r))+cv.a*.028)*(1.-sea)*(1.-out_); }      // the lamps of the towns, too small to be drawn one by one
  if(uMap>.5){ grad=mix(grad,vec2(0.),sea); grad+=lean*(1.-sea); gR=mix(gR,.22,sea); gS=mix(gS,1.,sea); nb=normalize(mix(nb,vec3(0.,1.,0.),sea));
    #ifdef LOW
      gP=max(gP,sea);
    #endif
  }
  if(deck>.5) nb=vec3(0.,1.,0.);
  gN=normalize(nb+vec3(grad.x,0.,grad.y)); diffuseColor.rgb=col;`;
export function groundMaterial() {
  const m = Q.low ? new THREE.MeshLambertMaterial() : new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }); if (Q.low) m.defines = { LOW: 1 };
  return lit(m, s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 nb; uniform vec2 uOrg; varying vec3 vW; varying vec2 vP; varying vec4 vN;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal=length(nb.xyz)>.4?normalize(nb.xyz):vec3(0.,1.,0.);').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position; vP=position.xz-uOrg; vN=nb;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + PARS).replace('#include <map_fragment>', MAIN).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;')
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize((viewMatrix*vec4(gN,0.)).xyz); vec3 nonPerturbedNormal=normal;').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n#ifndef LOW\nreflectedLight.indirectSpecular*=gS; reflectedLight.directSpecular*=gS;\n#else\nif(gP>.01){ vec3 v=normalize(vW-cameraPosition); reflectedLight.indirectDiffuse+=gP*(.02+.98*pow(1.-max(dot(-v,gN),0.),5.))*skyLight(reflect(v,gN)); }\n#endif');
  }, 'ground' + (Q.low ? 'low' : ''));
}

// ---------- tiles
const N = 32, GX = 8, GZ = 5, DEEP = 6;
export const terrain = { group: new THREE.Group(), queue: [], built: 0, detail: 1.55 };
let index;
function tile(lv, i, j) { const sx = (W.x1 - W.x0) / GX / 2 ** lv, sz = (W.z1 - W.z0) / GZ / 2 ** lv; return { lv, i, j, sx, sz, x: W.x0 + i * sx, z: W.z0 + j * sz, y0: 0, y1: 400, mesh: null, kids: null, seen: 0, queued: false }; }
function make(t) {
  const n = N + 3, p = new Float32Array(n * n * 3), cs = t.sx / N, ds = t.sz / N, near = cs < 32, f = near ? (x, z) => height(x, z, cs) : ground, H = new Float32Array(n * n), nb = near && new Int8Array(n * n * 4); let lo = 1e9, hi = -1e9, k = 0;
  for (let b = -1; b <= N + 1; b++) for (let a = -1; a <= N + 1; a++) {
    const ca = a < 0 ? 0 : a > N ? N : a, cb = b < 0 ? 0 : b > N ? N : b, x = t.x + ca / N * t.sx, z = t.z + cb / N * t.sz; H[k / 3] = near ? f(t.x + a * cs, t.z + b * ds) : 0; let y = near && a === ca && b === cb ? H[k / 3] : f(x, z); if (near && W.sunk && gap(W.sunk, x, z) < 0) y -= .5; if (y < lo) lo = y; if (y > hi) hi = y;
    if (a !== ca || b !== cb) y -= cs * .7 + 1.5; p[k++] = x; p[k++] = y; p[k++] = z;           // hanging edge hides seams between sizes
  }
  if (near) for (let b = 0, q = 0; b < n; b++) for (let a = 0; a < n; a++, q += 4) {                                      // slope from the neighbours; w = metres above a river close by, over 3
    const A = Math.min(Math.max(a, 1), n - 2), B = Math.min(Math.max(b, 1), n - 2), j = B * n + A, gx = (H[j + 1] - H[j - 1]) / (2 * cs), gz = (H[j + n] - H[j - n]) / (2 * ds), l = 127 / Math.hypot(gx, 1, gz), r = river(t.x + (A - 1) * cs, t.z + (B - 1) * ds); nb[q] = -gx * l; nb[q + 1] = l; nb[q + 2] = -gz * l; nb[q + 3] = r && r.d < 14 ? 127 * Math.min(1, Math.max(0, (H[j] - r.y) / 3)) : 127;
  }
  if (!index) { const q = []; for (let b = 0; b < n - 1; b++) for (let a = 0; a < n - 1; a++) { const v = b * n + a; q.push(v, v + n, v + 1, v + 1, v + n, v + n + 1); } index = new THREE.BufferAttribute(new Uint16Array(q), 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); if (near) g.setAttribute('nb', new THREE.BufferAttribute(nb, 4, true)); g.setIndex(index);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(t.x + t.sx / 2, (lo + hi) / 2, t.z + t.sz / 2), Math.hypot(t.sx, t.sz, hi - lo + cs * 2) / 2 + 2); shed(g, true);
  t.y0 = lo; t.y1 = hi; t.mesh = new THREE.Mesh(g, terrain.mat); t.mesh.receiveShadow = true; t.mesh.renderOrder = 5; t.mesh.matrixAutoUpdate = false; t.mesh.visible = false; terrain.group.add(t.mesh); terrain.built++;
}
export function initTerrain() {
  terrain.mat = groundMaterial(); terrain.map = U.uMap; terrain.roots = []; for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) { const t = tile(0, i, j); make(t); terrain.roots.push(t); }
  // land beyond the mapped area: the edge mirrored outwards and flattened, so the city sits in a landscape and not on a cut block
  const { x0, x1, z0, z1 } = W, line = (a, b, n) => { const o = []; for (let i = 22; i > 0; i--) o.push(a - 250 * i ** 1.72); for (let i = 0; i <= n; i++) o.push(a + (b - a) * i / n); for (let i = 1; i <= 22; i++) o.push(b + 250 * i ** 1.72); return o; }, X = line(x0, x1, 144), Z = line(z0, z1, 84), fold = (v, a, b) => { const L = b - a, u = Math.abs(((v - a) % (2 * L) + 2 * L) % (2 * L)); return a + (u > L ? 2 * L - u : u); };
  // where the land beyond really ends: Tayabas Bay in the south, Lamon Bay past Mauban in the north-east, Laguna de Bay in the north-west, and the island before Pagbilao; coast lines within about a kilometre
  const SOUTH = [[-60000, 34000], [-22000, 24000], [-13100, 18900], [-7700, 16700], [-3400, 15200], [3100, 14200], [7500, 12500], [11500, 9800], [17900, 6600], [21000, 8600], [24000, 11600], [36000, 18000], [90000, 40000]], EAST = [[-70000, 3000], [-18200, 15000], [2700, 35500], [12000, 60000], [40000, 110000]];
  const on = (l, v) => { let i = 0; while (i < l.length - 2 && v > l[i + 1][0]) i++; const [a, b] = l[i], [c, d] = l[i + 1]; return b + (d - b) * clamp((v - a) / (c - a), 0, 1); }, wet = (x, z) => clamp(Math.max(Math.min(z - on(SOUTH, x), Math.hypot((x - 17800) * 1.4, z - 12800) - 3700), x - on(EAST, z) - 900 * Math.sin(z / 2300) - 600 * Math.sin(z / 910), 11000 - Math.hypot((x + 30000) * .6, z + 40000)) / 1500 + .5, 0, 1);
  const pos = [], idx = [], sea = []; for (const z of Z) for (const x of X) { const out = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)), g = ground(fold(x, x0, x1), fold(z, z0, z1)), s = out || g < 3 ? wet(x, z) : 0, y = g + (90 - g) * smooth(out / 9000); sea.push(s * .333, 0, 0, 0); pos.push(x, y * (1 - smooth(s * 2)) - (out ? 0 : 1), z); }
  for (let j = 0; j + 1 < Z.length; j++) for (let i = 0; i + 1 < X.length; i++) { if (X[i] >= x0 - 1 && X[i + 1] <= x1 + 1 && Z[j] >= z0 - 1 && Z[j + 1] <= z1 + 1) continue; const a = j * X.length + i; idx.push(a, a + X.length, a + 1, a + 1, a + X.length, a + X.length + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('nb', new THREE.Float32BufferAttribute(sea, 4)); g.setIndex(idx); g.computeVertexNormals();
  terrain.sides = new THREE.Mesh(g, terrain.mat); terrain.sides.frustumCulled = false; terrain.group.add(terrain.sides);
}
export function updateTerrain(cam, frame, budget = 5) {
  const t0 = performance.now(), want = [];
  const dist = t => { const x = Math.max(t.x - cam.x, 0, cam.x - t.x - t.sx), z = Math.max(t.z - cam.z, 0, cam.z - t.z - t.sz), y = Math.max(t.y0 - cam.y, 0, cam.y - t.y1); return Math.hypot(x, y, z); };
  const hide = t => { if (t.mesh) t.mesh.visible = false; if (t.kids) t.kids.forEach(hide); };
  const visit = t => {
    t.seen = frame; const d = dist(t);
    if (t.lv < (Q.low ? DEEP - 1 : DEEP) && d < t.sx * terrain.detail) {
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
  const more = updateExtras(terrain, cam, frame, Math.max(1, budget - (performance.now() - t0))); if (!photos.begun && frame > 2) loadPhotos(); terrain.pending = want.length + more + photos.left; return terrain.pending;
}
