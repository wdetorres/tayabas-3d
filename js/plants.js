// Plants made in code: a sheet of leaf pictures, tree models at two levels of detail, and pictures of whole trees for
// the distance. The two picture sheets live only on the graphics card, so drawPlants() paints them again after a lost context.
import * as THREE from 'three';
import { hash, clamp } from './world.js';
import { lit, Q } from './light.js';
import { WALL } from './photos.js';

let seed = 1, turn = 0; const from = s => { seed = s; turn = 0; }, rnd = (a = 0, b = 1) => a + (b - a) * hash(seed, turn++);
const { sin, cos, PI, hypot, min, max, sqrt, floor } = Math, mix = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, GOLD = 2.39996;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lin = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);

// ---------- the leaf sheet: every leaf is a small bent shape, drawn flat from above into one picture for colour and one for slope
const SHEET = [2048, 1536];
const REG = { mangoA: [0, 0, 512, 512], mangoB: [512, 0, 512, 512], roundA: [1024, 0, 512, 512], roundB: [1536, 0, 512, 512], fine: [0, 512, 512, 512], bamboo: [512, 512, 512, 512], vine: [1024, 512, 512, 512], croton: [1536, 512, 512, 512],
  frond: [0, 1024, 1024, 256], banana: [0, 1280, 1024, 256], fingers: [1024, 1024, 192, 512], grassA: [1216, 1024, 320, 256], grassB: [1216, 1280, 320, 256], fern: [1536, 1024, 512, 160], strap: [1536, 1184, 512, 96], taro: [1536, 1280, 256, 256], weed: [1792, 1280, 256, 256] };
const SHAPE = {
  lance: t => sin(PI * t ** .8) ** .9 * (1 - .15 * t), oval: t => sin(PI * t ** .85) ** .7, strap: t => min(1, .55 + t * 3) * (1 - t ** 4) ** .8, heart: t => (t < .12 ? .62 + 3 * t : 1) * (1 - ((t - .12) / .88 > 0 ? (t - .12) / .88 : 0) ** 1.7), twig: t => 1 - .6 * t, tear: t => .9 + .12 * sin(t * 9), slip: t => min(1, .6 + t * 4) * (1 - t) ** .55,
};
class Sheet {
  constructor() { this.p = []; this.n = []; this.c = []; this.q = []; this.i = []; }
  // one leaf from its stalk outwards. bend turns it in the picture, droop out of it, fold lifts the two halves
  leaf(x, y, z, dir, len, wid, col, shape = 'lance', { bend = 0, roll = 0, pitch = 0, droop = 0, fold = .4, seg = shape === 'heart' ? 10 : 6, kind = 1, shade = 1 } = {}) {
    const w = SHAPE[shape], h = len / seg, v = rnd();
    for (let j = 0; j <= seg; j++) {
      const t = j / seg, a = dir + bend * t, b = pitch - droop * t, T = [sin(a) * cos(b), cos(a) * cos(b), sin(b)], S = [cos(a), -sin(a), 0], U = cross(S, T), W = max(w(clamp(t, .001, .999)) * wid / 2, .4), k = this.p.length / 3;
      for (const e of [-1, 1]) {
        const r = roll + e * fold, D = [S[0] * cos(r) + U[0] * sin(r) * e, S[1] * cos(r) + U[1] * sin(r) * e, S[2] * cos(r) + U[2] * sin(r) * e].map(q => q * e), n = unit(cross(T, D).map(q => -q * e));
        for (const s of [0, 1]) { this.p.push(x + D[0] * W * s, y + D[1] * W * s, z * 40 + (D[2] * W * s) * .02); this.n.push(...n); this.c.push(...col); this.q.push(t, s * e, kind + v * .9, shade); }
      }
      if (j) for (const e of [0, 2]) { const a = k - 4 + e, b = k + e; this.i.push(a, a + 1, b, b, a + 1, b + 1); }
      x += T[0] * h; y += T[1] * h;
    }
  }
}
// leaves in rosettes at the tips of many twigs, dark ones behind and bright ones in front
function spray(S, name, { tips, leaves, len, wid, shape, cols, down = 0, spread = 2.2, reach = .74, fold = .4, droop = .5, twig = '#5b4a38', rare }) {
  const [X, Y, W, H] = REG[name], R = W / 2 - 8, cx = X + W / 2, cy = Y + H / 2, C = cols.map(lin), br = lin(twig);
  for (let i = 0; i < tips; i++) {
    const L = i / tips, a = i * 3.5801 + rnd(-.3, .3), r = R * reach * sqrt((i * .7549 + .13) % 1), tx = cx + cos(a) * r, ty = cy + sin(a) * r, z = L + rnd(0, .1), out = Math.atan2(cos(a), sin(a)), shade = mix(.42, 1, L ** .8);
    S.leaf(cx + (tx - cx) * .15, cy + (ty - cy) * .15, z - .05, out, r * .85, 5, br, 'twig', { kind: 0, seg: 3, shade });
    for (let j = 0; j < leaves; j++) {
      let d = out + (j / (leaves - 1) - .5) * 2 * spread + rnd(-.25, .25); d += Math.atan2(sin(PI - d), cos(PI - d)) * down; const l = len * rnd(.72, 1.12), b = len * rnd(0, .75), bx = tx - cos(a) * b, by = ty - sin(a) * b, ex = bx + sin(d) * l - cx, ey = by + cos(d) * l - cy, q = hypot(ex, ey), k = q > R ? max(.35, 1 - (q - R) / l) : 1, c = rare && rnd() < rare[1] ? lin(rare[0]) : C[floor(rnd(0, C.length))], g = rnd(.82, 1.2);
      S.leaf(bx, by, z + j * .002, d, l * k, wid * rnd(.85, 1.15) * sqrt(k), c.map(v => v * g), shape, { bend: rnd(-.35, .35), roll: rnd(-.5, .5), pitch: rnd(.1, .5), droop: droop + rnd(0, .5), fold, shade: shade * rnd(.85, 1.05) });
    }
  }
}
function leafSheet() {
  const S = new Sheet(); from(11);
  const mango = ['#46602a', '#3d5526', '#55702f', '#334a20', '#64803a'], round = ['#5d7d35', '#4d6d2c', '#6f8f40', '#40602a'];
  spray(S, 'mangoA', { tips: 44, leaves: 8, len: 62, wid: 15, shape: 'lance', cols: mango, down: .34, rare: ['#8f8a44', .05] }); spray(S, 'mangoB', { tips: 35, leaves: 8, len: 70, wid: 17, shape: 'lance', cols: mango, down: .42, spread: 2.5, rare: ['#96703f', .05] });
  spray(S, 'roundA', { tips: 58, leaves: 7, len: 42, wid: 21, shape: 'oval', cols: round, down: .16, rare: ['#a39a45', .03] }); spray(S, 'roundB', { tips: 42, leaves: 7, len: 54, wid: 27, shape: 'oval', cols: round, down: .22, rare: ['#93803c', .03] });
  spray(S, 'bamboo', { tips: 42, leaves: 6, len: 84, wid: 11, shape: 'lance', cols: ['#6f8042', '#7f8e4c', '#5f7038', '#8d9656'], down: .55, spread: 1.4, twig: '#8a8a4a', rare: ['#b9a468', .08] });
  spray(S, 'vine', { tips: 26, leaves: 3, len: 82, wid: 78, shape: 'heart', cols: ['#5a8034', '#4b7029', '#6d9440', '#3f6124'], down: .2, spread: 1.6, fold: .22, rare: ['#9aa24c', .05] });
  spray(S, 'croton', { tips: 20, leaves: 8, len: 104, wid: 32, shape: 'lance', cols: ['#a89a34', '#5e7a30', '#c0a238', '#8c4a2c', '#7d8a34', '#a6562e'], down: .1, twig: '#6a5a42' });
  { // acacia: feathers of many small leaflets
    const [X, Y, W] = REG.fine, c = ['#4c6a2c', '#5b7a34', '#3e5a26', '#6d8840'].map(lin);
    for (let i = 0; i < 74; i++) { const L = i / 74, a = i * 3.5801, r = (W / 2 - 60) * sqrt((i * .7549 + .02) % 1), d = Math.atan2(cos(a), sin(a)) + rnd(-1.1, 1.1), x = X + W / 2 + cos(a) * r, y = Y + W / 2 + sin(a) * r, n = 9, l = rnd(48, 66), shade = mix(.45, 1, L), g = c[i % 4].map(v => v * rnd(.8, 1.2));
      S.leaf(x, y, L, d, l, 3, lin('#6a6a3c'), 'twig', { kind: 0, seg: 2, shade }); for (let j = 1; j <= n; j++) for (const e of [-1, 1]) S.leaf(x + sin(d) * l * j / n, y + cos(d) * l * j / n, L + .002 * j, d + e * 1.15, 17 * (1 - .35 * j / n), 8, g, 'oval', { seg: 2, roll: rnd(-.5, .5), shade, fold: .2 }); }
  }
  const leaflet = ['#5d6f46', '#536540', '#67784c', '#738058'].map(lin);
  { const [X, Y, W, H] = REG.fingers; for (let i = 0; i < 7; i++) for (const k of [0, 1]) S.leaf(X + 14 + (W - 28) * (i + k * .5) / 6.5, Y + 2, k * .5 + i * .01, rnd(-.05, .05), H * rnd(.7, .985), k ? 21 : 23, leaflet[floor(rnd(0, 4))].map(v => v * rnd(.85, 1.15)), 'slip', { kind: 2, seg: 8, roll: rnd(-.6, .6), bend: rnd(-.09, .09), fold: .5, shade: k ? 1 : .6 }); }
  { // a whole half frond for the light palms: leaflets hang together in bunches with notches between, so the edge stays ragged when small
    const [X, Y, W, H] = REG.frond, n = 78; let end = 0, lean = 0, long = 1; for (let i = 0; i < n; i++) { if (i >= end) { end = i + floor(rnd(3, 8)); lean = rnd(-.10, .10); long = rnd(.72, 1.02); }
      const t = i / n, l = (H - 6) * (.45 + .55 * sin(PI * min(1, t * .95 + .16)) ** .7) * (t > .85 ? 1 - (t - .85) * 3.6 : 1) * long * rnd(.86, 1), a = clamp(mix(.3, 1.02, t) + lean + (end - i - 2) * .035 + rnd(-.03, .03), .08, 1.25); S.leaf(X + 4 + t * (W - 60), Y + 3, t * .4 + (i & 1) * .5, a, min(l / cos(a) * .98, (W - 8 - t * (W - 60)) / sin(a)), 11.5, leaflet[i % 4].map(v => v * rnd(.75, 1.2)), 'slip', { kind: 2, seg: 5, bend: rnd(-.05, .15), roll: rnd(-.5, .5), shade: (i & 1) ? 1 : .66 }); }
    S.leaf(X, Y + 5, 1.1, PI / 2, W - 14, 13, lin('#8d8f52'), 'twig', { kind: 0, seg: 3 }); }
  { // banana leaf: a blade torn into strips along its cross veins
    const [X, Y, W, H] = REG.banana, my = Y + H / 2, c = ['#6f8f48', '#7c9a52', '#64823f'].map(lin); let x = X + 34;
    while (x < X + W - 16) { const w = rnd(9, 34), t = (x - X) / W, gap = rnd() < .32 ? rnd(2, 9) : -1; for (const e of [-1, 1]) { const l = (H / 2 - 7) * sin(PI * min(1, t ** .75 * .98 + .015)) ** .55 * rnd(.86, 1); S.leaf(x + w / 2, my, .4 + rnd(0, .1), PI / 2 - e * (PI / 2 - rnd(.1, .22)), l, w - gap, c[floor(rnd(0, 3))].map(v => v * rnd(.88, 1.12)), 'tear', { kind: 3, seg: 5, bend: e * rnd(-.02, .1), roll: rnd(-.3, .3), fold: .06, droop: rnd(0, .5), shade: rnd(.88, 1.05) }); } x += w; }
    S.leaf(X + 1, my, .9, PI / 2, W - 20, 17, lin('#a9b768'), 'twig', { kind: 0, seg: 4, fold: .7 });
  }
  { const [X, Y, W, H] = REG.fern, c = ['#5f8636', '#527830', '#6f9640'].map(lin); for (let i = 0; i < 27; i++) for (const e of [-1, 1]) { const t = i / 27; S.leaf(X + 14 + t * (W - 40), Y + H / 2, .4 + (i & 1) * .1, PI / 2 - e * 1.32, (H / 2 - 5) * (1 - t ** 1.6) * min(1, .55 + t * 3), 17 * (1 - t * .5), c[i % 3], 'lance', { bend: e * .12, roll: rnd(-.3, .3), shade: rnd(.8, 1.05), seg: 5 }); } S.leaf(X, Y + H / 2, .9, PI / 2, W - 16, 6, lin('#5e5a30'), 'twig', { kind: 0, seg: 2 }); }
  { const [X, Y, W, H] = REG.strap; S.leaf(X + 2, Y + H / 2, .5, PI / 2, W - 6, H - 8, lin('#6f8a3e'), 'strap', { kind: 2, seg: 10, fold: .5 }); }
  { const [X, Y, W, H] = REG.taro; S.leaf(X + W / 2, Y + 60, .5, 0, H - 68, W - 12, lin('#5d8a38'), 'heart', { seg: 14, fold: .3, droop: .7, pitch: .2 }); S.leaf(X + W / 2, Y + 2, .4, 0, 76, 9, lin('#7c9a52'), 'twig', { kind: 0, seg: 2 }); }
  { const [X, Y, W, H] = REG.weed, c = ['#64883a', '#557832', '#77984a'].map(lin); for (let i = 0; i < 9; i++) { const d = (i / 8 - .5) * 1.5 + rnd(-.1, .1), h = rnd(95, 215); S.leaf(X + W / 2 + rnd(-14, 14), Y + 2, i * .1, d, h, 5, lin('#6b7a40'), 'twig', { kind: 0, seg: 3 }); for (let j = 1; j < 7; j++) { const t = j / 6, x = X + W / 2 + sin(d) * h * t, y = Y + 2 + cos(d) * h * t, k = min(1, (118 - Math.abs(x - X - W / 2)) / 52, (Y + H - 4 - y) / 42 + .3); if (k > .2) for (const e of [-1, 1]) S.leaf(x, y, i * .1 + .02, d + e * rnd(.8, 1.5), 48 * k * rnd(.7, 1.1), 19 * k, c[(i + j) % 3], 'oval', { seg: 4, shade: mix(.6, 1, i / 9), roll: rnd(-.5, .5) }); } } }
  for (const [name, n, w, cols] of [['grassA', 62, 7.5, ['#5f7434', '#53682c', '#6f8040', '#8a8a4c']], ['grassB', 36, 9, ['#64783a', '#76853f', '#87894a', '#586c30']]]) {
    const [X, Y, W, H] = REG[name], c = cols.map(lin); for (let i = 0; i < n; i++) { const q = rnd(-1, 1), x = X + W * (.5 + .15 * q), k = i / n, l = (H - 8) * rnd(.45, 1) * (name === 'grassB' ? 1 : .96), d = q * rnd(.1, .62), b = rnd(-.55, .55), end = x + sin(d + b * .6) * l, sq = end < X + 6 || end > X + W - 6 ? .4 : 1; S.leaf(x, Y + 1 + 9 * q * q, k, d * sq, l, w * rnd(.7, 1.2), c[floor(rnd(0, 4))].map(v => v * rnd(.8, 1.2)), 'strap', { kind: 2, seg: 7, bend: b * sq, roll: rnd(-.7, .7), shade: mix(.55, 1.05, k) });
      if (name === 'grassB' && i % 5 === 0) { const e = clamp(end, X + 20, X + W - 20), y = Y + l * .9; for (let j = 0; j < 6; j++) S.leaf(e + rnd(-2, 2), min(y + j * 4, Y + H - 40), .98, rnd(-.35, .35), 32, 2.4, lin('#918a5c'), 'strap', { kind: 0, seg: 2 }); } }
  }
  const g = new THREE.BufferGeometry(), F = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); F('position', S.p, 3); F('normal', S.n, 3); F('col', S.c, 3); F('leaf', S.q, 4); g.setIndex(S.i); return g;
}
const inkMaterial = slope => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uSlope: { value: slope } }, vertexShader: 'attribute vec3 col; attribute vec4 leaf; varying vec3 c,n; varying vec4 q; void main(){ c=col; q=leaf; n=normal; gl_Position=projectionMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec3 c,n; varying vec4 q; uniform float uSlope; float h(vec2 p){ return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5); }
    float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
    void main(){ float k=floor(q.z), r=fract(q.z)*50., t=q.x, s=q.y, a=abs(s); vec3 o=c, m=normalize(n); if(m.z<0.) m=-m;
      if(k==1.){ float v=abs(fract(t*8.-a*1.6)-.5)*2., mid=1.-smoothstep(.02,.10,a); o*=(.80+.4*vn(vec2(t*7.+r,s*3.)))*(1.-.16*smoothstep(.72,1.,v)); o=mix(o,o*1.5+vec3(.02,.025,.0),mid*.7); o=mix(o,vec3(.16,.11,.04),.55*smoothstep(.80,1.,vn(vec2(t*5.+r,s*2.+r)))*smoothstep(.4,1.,max(a,t))); m.xy+=.35*vec2(0.,1.)*(v-.5)*(1.-a); }
      else if(k==2.){ o*=.82+.36*vn(vec2(t*4.+r,s*5.+r)); o=mix(o,o*1.35+.01,1.-smoothstep(.04,.2,a)); o=mix(o,vec3(.22,.17,.07),.6*smoothstep(.86,1.,t)*step(.35,fract(r*.37))); }
      else if(k==3.){ o*=.86+.22*vn(vec2(s*26.+r,t*2.)); o=mix(o,vec3(.20,.13,.05),smoothstep(.86,1.02,t+.12*vn(vec2(s*4.+r,2.)))*.85); }
      else o*=.7+.6*vn(vec2(t*22.+r,s*2.));
      m=normalize(m); gl_FragColor=uSlope>.5?vec4(m.xy*.5+.5,k>0.?1.:0.,1.):vec4(sqrt(max(o*q.w*mix(.78,1.,smoothstep(0.,.25,t)),0.)),1.); }` });

// ---------- plant models. Leaves are cards that show a part of the sheet; stems carry their bark kind in uv.x (2 and up) and metres in uv.y
const BARK = { palm: 2, wood: 3, cane: 4, stem: 5, green: 6, nut: 7 };
class Plant {
  constructor() { this.p = []; this.n = []; this.u = []; this.a = []; this.t = []; this.i = []; this.H = 1; }
  v(p, n, u, v, ao, sway, phase, tint) { const k = this.p.length / 3; this.p.push(...p); this.n.push(n[0] * 127, n[1] * 127, n[2] * 127, 0); this.u.push(u, v); this.a.push(255 * clamp(p[1] / this.H, 0, 1) ** 2, 255 * clamp(sway, 0, 1), 255 * (phase % 1), 0); this.t.push(...tint.map(q => clamp(q * 128, 0, 255)), 255 * clamp(ao, 0, 1)); return k; }
  uv(name, u, v) { const [x, y, w, h] = REG[name]; return [(x + 2 + u * (w - 4)) / SHEET[0], (y + 1 + v * (h - 2)) / SHEET[1]]; }
  tube(pts, r, sides, bark, tint, { ao = 1, ao1 = ao, sway = 0, phase = 0 } = {}) {
    let len = 0, base = 0; const n = pts.length; let S = [1, 0, 0];
    for (let j = 0; j < n; j++) {
      const T = unit(add(pts[min(j + 1, n - 1)], pts[max(j - 1, 0)], -1)); S = unit(add(S, T, -dot(S, T))); const B = cross(T, S), t = j / (n - 1); if (j) len += hypot(...add(pts[j], pts[j - 1], -1));
      for (let i = 0; i <= sides; i++) { const a = i / sides * 2 * PI, d = add(S.map(q => q * cos(a)), B, sin(a)), k = this.v(add(pts[j], d, r[j] ?? mix(r[0], r[1], t)), d, BARK[bark] + .98 * i / sides, len, mix(ao, ao1, t), sway * t, phase, tint); if (!i) base = k; if (j && i) this.i.push(k - 1, k, k - sides - 2, k, k - sides - 1, k - sides - 2); }
    }
  }
  // a flat or folded leaf card around c. nrm is the soft crown normal used for light, not the card's own
  card(c, N, up, w, h, reg, nrm, ao, sway, phase, tint, fold = 0, mirror = false) {
    const R = unit(cross(up, N)), U = cross(N, R), m = fold ? [0, .5, 1] : [0, 1], k = this.p.length / 3;
    for (const v of [0, 1]) for (const u of m) this.v(add(add(add(c, R, (u - .5) * w), U, (v - .5) * h), N, u === .5 ? fold * w : 0), nrm, ...this.uv(reg, mirror ? 1 - u : u, v), ao, sway, phase, tint);
    for (let j = 0; j < m.length - 1; j++) this.i.push(k + j, k + j + 1, k + j + m.length, k + j + 1, k + j + 1 + m.length, k + j + m.length);
  }
  // a strip of card pieces: rows of points, each row with the same number of points across
  strip(rows, nrm, ao, sway, phase, tint, uv) { let q = 0; rows.forEach((row, j) => row.forEach((p, i) => { const k = this.v(p, nrm(j, i), ...uv(j, i), ao(j, i), sway(j), phase, tint); q = row.length; if (j && i) this.i.push(k - 1, k, k - q - 1, k, k - q, k - q - 1); })); }
  geometry() {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.n), 4, true)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('aux', new THREE.BufferAttribute(new Uint8Array(this.a), 4, true)); g.setAttribute('tint', new THREE.BufferAttribute(new Uint8Array(this.t), 4, true)); g.setIndex(new THREE.BufferAttribute(new (this.p.length > 196605 ? Uint32Array : Uint16Array)(this.i), 1)); g.instanceCount = 0; return g;
  }
}
const Y = [0, 1, 0];
// a leaf that starts at p in direction az, el and is pulled down by its weight
function arc(p, az, el, droop, len, seg, side = 0) { const o = []; for (let j = 0; j <= seg; j++) { const t = j / seg, e = el - droop * t ** 1.25, a = az + side * t, T = [cos(a) * cos(e), sin(e), sin(a) * cos(e)], S = [-sin(a), 0, cos(a)]; o.push({ p, T, S, U: cross(S, T).map(q => -q), t }); p = add(p, T, len / seg); } return o; }

function frond(B, near, p, az, el, droop, len, { tint, ao = 1, hang = .3, phase = rnd(), side = rnd(-.25, .25), ragged = 0 }) {
  const A = arc(p, az, el, droop, len, near ? 11 : 5, side), at = t => { const f = t * (A.length - 1), i = min(floor(f), A.length - 2), k = f - i, m = q => A[i][q].map((v, j) => mix(v, A[i + 1][q][j], k)); return { p: m('p'), T: m('T'), S: m('S'), U: m('U') }; };
  const prof = t => .45 + .55 * sin(PI * min(1, t * .95 + .16)) ** .7 * (t > .85 ? 1 - (t - .85) * 2.6 : 1), tip = (q, e, t, k) => { const f = mix(.28, 1.05, t), h = hang * k; return unit(add(add(add([0, 0, 0], q.S, e * cos(f)), q.T, sin(f)), add(q.U.map(v => v * (.38 - k * .3)), Y, -h))); };
  const nr = (q, e) => unit(add(add(q.U.map(v => v * (q.U[1] < 0 ? -.75 : .75)), Y, .35), q.S, e * .55));
  if (near) {
    B.tube(A.map(q => q.p), [.034, .006], 3, 'green', [1.25 * tint[0], 1.05 * tint[1], .9 * tint[2]], { ao, sway: .9, phase });
    const n = 17; for (let j = 0; j < n; j++) for (const e of [-1, 1]) {
      const t = .1 + .9 * (j + .5) / n; if (ragged && rnd() < ragged) continue; const q = at(t - .5 * .9 / n), r = at(min(1, t + .5 * .9 / n)), L = 1.12 * prof(t) * len / 5 * rnd(.9, 1.08), N = nr(q, e), h = rnd(-.12, .12), d1 = [tip(q, e, t, .7 + h), tip(r, e, t, .7 + h)], d2 = [tip(q, e, t, 2.1 + h), tip(r, e, t, 2.1 + h)], m = [add(q.p, d1[0], L * .5), add(r.p, d1[1], L * .5)];
      B.strip([[q.p, r.p], m, [add(m[0], d2[0], L * .5), add(m[1], d2[1], L * .5)]], (a) => a === 2 ? unit(add(N, d2[0], .35)) : N, a => ao * mix(.62, 1, t * .5 + a * .25), a => .35 + .5 * t + a * .08, phase, tint, (a, b) => B.uv('fingers', e > 0 ? b : 1 - b, a / 2));
    }
  } else for (const e of [-1, 1]) B.strip(A.map(q => { const L = 1.16 * len / 5; return [q.p, add(q.p, tip(q, e, q.t * .3, 1.35), L * cos(mix(.3, 1.02, q.t)) * 1.25)]; }), j => nr(A[j], e), (j, i) => ao * mix(.62, 1, A[j].t * .5 + i * .5), j => .9 * A[j].t, phase, tint, (j, i) => B.uv('frond', A[j].t, i));
}
function palm(near, o) {
  const B = new Plant(), H = o.H; B.H = H + 3; from(o.seed); const sh = o.lean * .5, P = t => [o.lean * (1.25 * t - .25 * t * t) * (1 - o.bow * (1 - t)) - sh, t * H - .4 * (1 - t), o.wave * sin(PI * t * 1.3)], n = near ? 14 : 5, R = t => (.125 + .05 * (1 - t) + .16 * (1 - t) ** 14 + (t > .96 ? .05 : 0)) * o.r;
  const T = Array.from({ length: n + 1 }, (_, i) => i / n); B.tube(T.map(P), T.map(R), near ? 9 : 5, 'palm', [1.05, 1, .95], { ao: .75, ao1: .8 }); const top = P(1);
  for (let i = 0; i < o.N; i++) {                                          // youngest leaves stand up, the oldest hang below the crown
    from(o.seed + 101 * (i + 1)); const u = i / (o.N - 1), y = rnd(), old = u > .86, a = i * GOLD + rnd(-.18, .18), len = o.L * (.74 + .26 * sin(PI * min(1, u * 1.15 + .22))) * rnd(.93, 1.06), tint = old && y < .7 ? [1.22, .98, .95] : u < .2 ? [1.05, 1.1, .85] : [mix(.86, 1.08, y), mix(.9, 1.06, y), mix(.95, 1.02, y)];
    frond(B, near, add(top, [cos(a) * .12, .1 - u * .28, sin(a) * .12]), a, mix(1.42, -.42, u ** .92) + rnd(-.1, .1), mix(.75, 1.35, u) + rnd(-.1, .25), len, { tint, ao: mix(1, .74, u), hang: mix(.28, .75, u) });
  }
  for (let i = 0; i < o.dead; i++) { from(o.seed + 7001 + i * 31); const a = i * 2.1 + rnd(0, .8); frond(B, near, add(top, [cos(a) * .16, -.35, sin(a) * .16]), a, rnd(-.95, -.7), rnd(.55, .75), o.L * rnd(.75, .95), { tint: [1.12, .72, .95].map(v => v * rnd(.8, 1.05)), ao: .8, hang: 1.4, ragged: .22, side: 0 }); }
  if (near) for (let i = 0; i < o.nuts; i++) { from(o.seed + 9001 + i * 7); const a = i * 1.9 + rnd(0, .5), c = add(top, [cos(a) * rnd(.22, .36), -.32 - rnd(0, .34), sin(a) * rnd(.22, .36)]), r = rnd(.10, .14), t = rnd() < .6 ? [.8, 1, .5] : [1.5, 1, .45]; B.tube([-1, -.6, 0, .6, 1].map(k => add(c, [0, k * r * 1.25, 0])), [.004, .75 * r, r, .72 * r, .004], 6, 'nut', t, { ao: .62 }); }
  return B;
}
// broadleaf crown: clumps of leaf cards on limbs. flat widens it to an umbrella, taper draws the top in to a point
function broad(near, o) {
  o = { ...o, r: o.r * 1.2 };
  const B = new Plant(), C = [0, o.cy, 0], [rx, ry] = o.R; B.H = o.cy + ry; from(o.seed); const h0 = o.h0, wob = rnd(0, 6), limbs = [], fork = [cos(wob) * .25, h0, sin(wob) * .25], neck = [cos(wob) * .2, h0 * .82, sin(wob) * .18], tw = o.tint || [1, 1, 1];
  B.tube(near ? [[0, -.5, 0], [cos(wob) * .05, .25, sin(wob) * .05], [cos(wob) * .13, h0 * .5, sin(wob) * .1], neck, fork, add(fork, Y, .1)] : [[0, -.5, 0], fork], near ? [o.r * 1.75, o.r * 1.18, o.r, o.r * .98, o.r * .7, .01] : [o.r * 1.25, o.r * .6], near ? 9 : 5, 'wood', [1, 1, 1], { ao: .85, ao1: .55 });
  for (let i = 0; i < o.limbs; i++) { const a = wob + i * 2 * PI / o.limbs + rnd(-.35, .35), k = rnd(.42, .62), e = [cos(a) * rx * k, o.cy + ry * rnd(-.25, .3) * (o.flat ? .4 : 1), sin(a) * rx * k], m = add(fork.map((v, j) => mix(v, e[j], .45)), Y, -(e[1] - h0) * (o.flat ? .02 : .12)); limbs.push(e); B.tube(near ? [neck.map((v, j) => j === 1 ? h0 * (.62 + .07 * (i % 3)) : v), add(fork, add(m, fork, -1), .3), m, e] : [neck, e], near ? [o.r * .7, o.r * .6, o.r * .42, o.r * .2] : [o.r * .6, o.r * .2], near ? 6 : 3, 'wood', [1, 1, 1], { ao: .6, ao1: .42, sway: .15, phase: i * .17 }); }
  for (let i = 0; i < o.clumps; i++) {
    from(o.seed + 13 * (i + 1)); if (rnd() < .13) continue; /* a gap to see the sky through */ const y = mix(o.low ?? -.55, .96, (i + .5) / o.clumps), a = i * GOLD + rnd(-.3, .3), q = sqrt(max(0, 1 - y * y)), k = rnd(.56, .94), d = [cos(a) * q, y, sin(a) * q], n0 = 1 - (o.taper || 0) * y, c = [C[0] + d[0] * rx * k * n0, C[1] + d[1] * ry * k, C[2] + d[2] * rx * k * n0], cr = o.cr * rnd(.62, 1.2), ph = rnd(), hue = rnd(.86, 1.14), tint = [tw[0] * hue * rnd(.94, 1.08), tw[1] * hue, tw[2] * hue * rnd(.85, 1.1)];
    if (near || o.flat) { let L = limbs[0]; for (const e of limbs) if (hypot(...add(e, c, -1)) < hypot(...add(L, c, -1))) L = e; B.tube(near ? [L, add([0, 1, 2].map(j => mix(L[j], c[j], .5)), [rnd(-.3, .3), rnd(-.1, .3), rnd(-.3, .3)]), c] : [L, c], [o.r * .2, .025], near ? 4 : 3, 'wood', [.95, .95, .95], { ao: .5, ao1: .6, sway: .3, phase: ph }); }
    const n = near ? o.cards : o.far, big = near ? 1 : o.grow;
    for (let j = 0; j < n; j++) {
      const v = 1 - 2 * (j + .5) / n, b = j * GOLD + ph * 6 + rnd(-.3, .3), w = sqrt(1 - v * v); let e = [cos(b) * w, v, sin(b) * w]; const f = dot(e, d); if (f < -.25) e = unit(add(e, d, -f * 1.5)); const s = o.size * big * rnd(.8, 1.2), r = cr * rnd(.62, 1.02) * (near ? 1 : .8), p = add(c, [e[0] * r, e[1] * r * (o.squash ?? .85), e[2] * r]);
      const rel = [(p[0] - C[0]) / rx, (p[1] - C[1]) / ry, (p[2] - C[2]) / rx], deep = hypot(...rel), N = unit(add(e, [rnd(-1, 1), rnd(-.6, 1), rnd(-1, 1)], .55)), nrm = unit(add(add(e.map(q => q * .6), unit([rel[0] / rx, rel[1] / ry, rel[2] / rx]), .7), Y, .22)), ao = mix(.26, 1, ss(.38, 1.02, deep)) * mix(.62, 1, e[1] * .5 + .5) * mix(.74, 1, dot(e, d) * .5 + .5);
      B.card(p, N, unit(add(Y, [rnd(-.7, .7), 0, rnd(-.7, .7)])), s, s, o.reg[(i + j) % o.reg.length], nrm, ao, .35 + .4 * deep, ph + j * .03, tint, near ? .14 : 0, j & 1);
    }
  }
  return B;
}
function banana(near, o) {
  const B = new Plant(); B.H = 5.2; from(o.seed);
  for (let s = 0; s < o.stems; s++) {
    from(o.seed + s * 71); const a0 = s * 2.2 + rnd(0, .6), k = s ? rnd(.45, .85) : 1, q = s ? rnd(.55, 1) : .1, b = [cos(a0) * q, 0, sin(a0) * q], h = o.h * k, le = [cos(a0) * .1, 0, sin(a0) * .1], top = add(add(b, Y, h), le, h); B.tube([add(b, Y, -.3), add(add(b, Y, h * .5), le, h * .4), top], [.16 * k + .02, .07], near ? 7 : 4, 'stem', [1, 1, 1], { ao: .55, ao1: .8 });
    const n = s ? 7 : 9; for (let i = 0; i < n + 3; i++) {
      const dead = i >= n, u = i / (n - 1), a = i * GOLD + a0 + rnd(-.3, .3), len = (dead ? 1.5 : 2.35) * mix(.75, 1, k) * rnd(.85, 1.1) * (u < .15 ? .75 : 1), W = (dead ? .2 : .36) * mix(.8, 1, k), A = arc(add(top, Y, dead ? -.2 : -.12 * u), a, dead ? rnd(-1.2, -.9) : mix(1.4, .35, u) + rnd(-.12, .12), dead ? .4 : mix(.7, 1.75, u) + rnd(-.1, .2), len, near ? 9 : 5, rnd(-.2, .2)), ph = rnd(), y = rnd(.85, 1.12), tint = dead ? [1.3, .74, .9] : [y * (u > .85 ? 1.25 : .95), y, y * .9];
      B.strip(A.map(q => [-1, 0, 1].map(e => add(add(q.p, q.S, e * W), q.U, (e ? W : 0) * (dead ? -.6 : mix(.42, -.25, q.t))))), (j, i) => unit(add(add(A[j].U.map(v => v * (A[j].U[1] < 0 ? -.8 : .8)), Y, .3), A[j].S, (i - 1) * .45)), (j) => (dead ? .6 : mix(.65, 1, A[j].t)), j => .25 + .6 * A[j].t, ph, tint, (j, i) => B.uv('banana', A[j].t, i / 2));
    }
  }
  return B;
}
function bamboo(near, o) {
  const B = new Plant(); B.H = o.H; from(o.seed);
  for (let i = 0; i < o.n; i++) {
    from(o.seed + i * 17); const a = i * GOLD + rnd(-.3, .3), q = sqrt((i + .5) / o.n), b = [cos(a) * q * o.r, -.2, sin(a) * q * o.r], h = o.H * rnd(.72, 1.05) * (1 - .12 * q), A = arc(b, a + rnd(-.5, .5), 1.54 - .16 * q, mix(.75, 1.9, q) * rnd(.8, 1.2), h * 1.08, near ? 8 : 4), y = rnd(), tint = [mix(.85, 1.25, y), mix(.95, 1.05, y), mix(.7, .9, y)], ph = rnd();
    if (near || i % 2 === 0) B.tube(A.map(q => q.p), [near ? .05 : .07, .012], 3, 'cane', tint, { ao: .5, ao1: .85, sway: .5, phase: ph });
    const n = near ? 11 : 4; for (let j = 0; j < n; j++) { const t = mix(.3, 1, (j + rnd()) / n), f = t * (A.length - 1), k = min(floor(f), A.length - 2), p = A[k].p.map((v, m) => mix(v, A[k + 1].p[m], f - k)), g = rnd(0, 6.28), s = (near ? 1.5 : 2.5) * rnd(.8, 1.2) * mix(1.1, .8, t), e = [cos(g), .25, sin(g)], out = unit([p[0], (p[1] - o.H * .55) * .5, p[2]]); B.card(add(p, e, .3 * s * .5), unit(add(e, [rnd(-.5, .5), rnd(-.2, .6), rnd(-.5, .5)])), Y, s, s, 'bamboo', unit(add(out, add(e, Y, .5), .5)), mix(.5, 1, ss(.2, .9, t)) * mix(.75, 1, q), .3 + .7 * t, ph, [y * .15 + .76, .92, .86], near ? .12 : 0, j & 1); }
  }
  return B;
}
// low plants: a heap of cards, leaning outwards from the ground
function shrub(near, o) {
  const B = new Plant(); B.H = o.h * 1.4; from(o.seed); const n = near ? o.n : Math.ceil(o.n * .4), big = near ? 1 : 1.5;
  if (near) for (let i = 0; i < 5; i++) { const a = i * 1.3 + rnd(), k = rnd(.3, .6); B.tube([[0, -.2, 0], [cos(a) * o.r * k * .5, o.h * .45, sin(a) * o.r * k * .5], [cos(a) * o.r * k, o.h * .85, sin(a) * o.r * k]], [.035, .012], 3, 'wood', [.9, .9, .85], { ao: .4, ao1: .6 }); }
  for (let i = 0; i < n; i++) { const u = (i + .5) / n, y = u ** .8, a = i * GOLD + rnd(-.3, .3), q = sqrt(max(.02, 1 - y * y * .92)) * rnd(.6, 1), e = [cos(a) * q, y, sin(a) * q], p = [e[0] * o.r, .12 * o.h + y * o.h * .8, e[2] * o.r], s = o.size * big * rnd(.8, 1.25), hue = rnd(.82, 1.15), deep = hypot(e[0], e[1] * .9, e[2]); B.card(p, unit(add(e, [rnd(-.6, .6), rnd(0, .8), rnd(-.6, .6)], .7)), unit(add(Y, [rnd(-.5, .5), 0, rnd(-.5, .5)])), s, s, o.reg[i % o.reg.length], unit(add(e, Y, .45)), mix(.4, 1, ss(.3, 1, deep)) * mix(.55, 1, ss(0, .5, y)), .15 + .4 * y, rnd(), o.tint.map(v => v * hue), near ? .16 : 0, i & 1); }
  return B;
}
// strap-leaved plants: talahib grass, cordyline and other rosettes
function straps(near, o) {
  const B = new Plant(); B.H = o.h * 1.5; from(o.seed); const n = near ? o.n : Math.ceil(o.n * .45);
  for (let i = 0; i < n; i++) { const a = i * GOLD + rnd(-.3, .3), m = o.stems ? i % o.stems : 0, b = o.stems ? [cos(m * 2.2) * .22, 0, sin(m * 2.2) * .22] : [cos(a) * rnd(.02, o.base), 0, sin(a) * rnd(.02, o.base)], y0 = o.stems ? o.h * (.45 + .16 * m) + rnd(-.12, .1) : -.05, L = o.len * rnd(.65, 1.1), A = arc([b[0], y0, b[2]], a, rnd(...o.el), rnd(...o.droop), L, near ? 5 : 3), w = o.w * (near ? .5 : .85), t = o.tint.map(v => v * rnd(.8, 1.2)), ph = rnd(); B.strip(A.map(q => [-1, 1].map(e => add(q.p, q.S, e * w))), j => unit(add(add(A[j].U.map(v => v * (A[j].U[1] < 0 ? -1 : 1)), Y, .6), [cos(a), 0, sin(a)], .4)), j => mix(.45, 1, A[j].t ** .5), j => A[j].t * .9, ph, t, (j, i) => B.uv('strap', A[j].t, i)); }
  if (o.stems && near) for (let m = 0; m < o.stems; m++) B.tube([[cos(m * 2.2) * .2, -.1, sin(m * 2.2) * .2], [cos(m * 2.2) * .22, o.h * (.45 + .16 * m), sin(m * 2.2) * .22]], [.03, .02], 4, 'wood', [.9, .85, .8], { ao: .6 });
  return B;
}
// name, builder, options, picture row (small garden plants have none: they fade out before the distance pictures begin)
const M = (name, f, o, pic = true) => ({ name, f, o, pic });
export const MODELS = [
  M('palmLow', palm, { seed: 101, H: 2.6, lean: .5, bow: .3, wave: .1, r: 1.35, L: 5, N: 19, dead: 1, nuts: 0 }), M('palmMid', palm, { seed: 202, H: 11.5, lean: 2.2, bow: .55, wave: .25, r: 1, L: 5.1, N: 24, dead: 2, nuts: 11 }), M('palmTall', palm, { seed: 303, H: 17, lean: 3.1, bow: .75, wave: -.4, r: 1, L: 4.7, N: 25, dead: 3, nuts: 9 }), M('palmHigh', palm, { seed: 404, H: 21, lean: 1.6, bow: .3, wave: .6, r: .95, L: 4.4, N: 23, dead: 2, nuts: 8 }),
  M('mangoA', broad, { seed: 501, R: [5, 4.1], cy: 6.1, h0: 2.2, r: .30, limbs: 5, clumps: 34, cr: 1.45, cards: 17, far: 6, grow: 1.6, size: 1.5, reg: ['mangoA', 'mangoB'] }), M('mangoB', broad, { seed: 602, R: [4.1, 4.4], cy: 6.9, h0: 2.8, r: .26, limbs: 4, clumps: 30, cr: 1.4, cards: 17, far: 6, grow: 1.6, size: 1.45, reg: ['mangoB', 'mangoA', 'mangoA'], tint: [.95, .92, .95] }), M('mangoC', broad, { seed: 703, R: [6, 4.4], cy: 7.2, h0: 2.6, r: .36, limbs: 6, clumps: 40, cr: 1.55, cards: 17, far: 6, grow: 1.6, size: 1.6, reg: ['mangoA'], tint: [1.12, 1.06, .9] }),
  M('roundA', broad, { seed: 804, R: [3, 3.9], cy: 6.2, h0: 1.9, r: .18, limbs: 4, clumps: 24, cr: 1.12, cards: 15, far: 5, grow: 1.65, size: 1.25, reg: ['roundA'] }), M('roundB', broad, { seed: 905, R: [3.7, 3.4], cy: 5.6, h0: 2.1, r: .2, limbs: 5, clumps: 25, cr: 1.2, cards: 15, far: 5, grow: 1.65, size: 1.35, reg: ['roundB', 'roundA'], tint: [1.02, 1, .9] }), M('roundC', broad, { seed: 1006, R: [3.1, 5.6], cy: 9.6, h0: 4.4, r: .22, limbs: 4, clumps: 27, cr: 1.15, cards: 15, far: 5, grow: 1.7, size: 1.3, reg: ['roundB'], tint: [.86, .92, .95], low: -.8 }),
  M('acaciaA', broad, { seed: 1107, R: [9, 2.7], cy: 11, h0: 4.2, r: .42, limbs: 6, clumps: 46, cr: 1.9, cards: 14, far: 5, grow: 1.6, size: 1.9, reg: ['fine'], flat: true, low: -.2, squash: .5 }), M('acaciaB', broad, { seed: 1208, R: [6.6, 3.2], cy: 12.4, h0: 6, r: .32, limbs: 5, clumps: 36, cr: 1.6, cards: 14, far: 5, grow: 1.65, size: 1.75, reg: ['fine'], flat: true, low: -.35, squash: .6, tint: [1.1, 1.05, .9] }),
  M('bambooA', bamboo, { seed: 1309, H: 11.5, n: 34, r: 1.1 }), M('bambooB', bamboo, { seed: 1410, H: 9, n: 26, r: .8 }),
  M('bananaA', banana, { seed: 1511, stems: 4, h: 2.7 }), M('shrubA', shrub, { seed: 1612, r: 1.3, h: 1.7, n: 58, size: .85, reg: ['vine', 'roundB', 'roundA'], tint: [1.05, 1.05, .9] }),
  M('bananaB', banana, { seed: 1713, stems: 2, h: 3.4 }, 14), M('shrubB', shrub, { seed: 1814, r: 1.7, h: 1.2, n: 60, size: .8, reg: ['roundA', 'fine', 'vine'], tint: [1.12, 1.08, .8] }, 15), M('shrubC', shrub, { seed: 1915, r: 1, h: 2.5, n: 62, size: .8, reg: ['roundB', 'mangoB'], tint: [1, 1, .9] }, 15),
  M('talahib', straps, { seed: 2016, h: 2.1, len: 2.4, base: .35, n: 74, w: .035, el: [1.05, 1.5], droop: [.5, 1.7], tint: [1.08, 1, .85] }, -1), M('croton', shrub, { seed: 2117, r: .5, h: .95, n: 34, size: .5, reg: ['croton'], tint: [1, 1, 1] }, -1), M('cordyline', straps, { seed: 2218, h: 1.3, len: .7, stems: 3, n: 48, w: .075, el: [.2, 1.45], droop: [.3, 1.1], tint: [1.75, .42, 1.1] }, -1),
  M('mast', broad, { seed: 2319, R: [.8, 4.3], cy: 4.8, h0: 1.4, r: .11, limbs: 3, clumps: 30, cr: .55, cards: 11, far: 5, grow: 1.6, size: .8, reg: ['mangoB', 'roundA'], tint: [.86, .95, .9], low: -.95, taper: .75, squash: 1.2 }, -1),   // the drooping Indian mast tree of car parks and drives
];
const PICS = 16;
export async function buildModels(rest) {
  for (const [i, m] of MODELS.entries()) { if (rest) await rest();
    m.id = i; m.row = m.pic === true ? i : m.pic; const a = m.f(true, m.o), b = m.f(false, m.o); m.g = [a.geometry(), b.geometry()]; m.tris = [a.i.length / 3, b.i.length / 3];
    let w = 0, lo = 0, hi = 0; for (let k = 0; k < a.p.length; k += 3) { w = max(w, hypot(a.p[k], a.p[k + 2])); lo = min(lo, a.p[k + 1]); hi = max(hi, a.p[k + 1]); } m.w = w; m.top = hi; m.box = [w * 1.03, (hi - .3) / 2, (hi + .3) / 2 * 1.03];   // half width, middle, half height of the picture
  }
}

// ---------- ground plants, laid out in square patches. root = place in the patch and two random numbers
const patch = (g, root) => { g.setAttribute('root', new THREE.Float32BufferAttribute(root, 4)); return g; };
export function bladePatch(size, per) {
  const p = [], root = [], idx = [], n = size * size * per, litter = size * size * 9; let at; from(31); for (let i = 0; i < n + litter; i++) { const k = p.length / 3, dead = i >= n; if (!dead && i % 9 === 0) at = [rnd(.15, size - .15), rnd(.15, size - .15), rnd()]; const r = dead ? [rnd(0, size), rnd(0, size), rnd(), rnd()] : [at[0] + rnd(-.09, .09), at[1] + rnd(-.09, .09), rnd(), at[2]], v = dead ? [[0, 0], [1, .45], [-1, .45], [0, 1]] : [[-1, 0], [1, 0], [-.8, .5], [.8, .5], [0, 1]]; for (const [x, y] of v) { p.push(x, y, dead ? 1 : 0); root.push(...r); } idx.push(...(dead ? [0, 1, 2, 1, 3, 2] : [0, 1, 2, 1, 3, 2, 2, 3, 4]).map(q => q + k)); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(p.length), 3, true)); g.setIndex(idx); return patch(g, root);
}
export function tuftPatch(size, per) {
  const B = new Plant(), root = []; from(37); for (let i = 0; i < size * size * per; i++) { const k = rnd(), reg = k < .62 ? 'grassA' : k < .8 ? 'grassB' : 'weed', r = [rnd(0, size), rnd(0, size), rnd(), rnd()], q = [0, 1, 2, 3].map(j => { root.push(...r); return B.v([(j & 1) - .5, j >> 1, 0], Y, ...B.uv(reg, j & 1, j >> 1), 1, 0, 0, [1, 1, 1]); }); B.i.push(q[0], q[1], q[2], q[1], q[3], q[2]); }
  return patch(B.geometry(), root);
}
export function weedPatch(size, n) {                         // ferns, taro, tall grass, young shrubs and herbs
  const B = new Plant(), root = []; B.H = 1.6; from(41); const spots = Array.from({ length: n }, () => [rnd(0, size), rnd(0, size), rnd(), rnd()]);
  spots.forEach((r, s) => { from(4100 + s * 57); const k = s % 7, at0 = B.p.length / 3;
    if (k < 2) for (let i = 0; i < 9; i++) { const a = i * GOLD + rnd(-.3, .3), A = arc([0, 0, 0], a, rnd(.7, 1.25), rnd(.9, 1.6), rnd(.55, .85), 4), t = [rnd(.85, 1.1), rnd(.95, 1.1), .9]; B.strip(A.map(q => [-1, 1].map(e => add(q.p, q.S, e * .13))), j => unit(add(A[j].U.map(v => v * (A[j].U[1] < 0 ? -1 : 1)), Y, .8)), j => mix(.45, 1, A[j].t), j => A[j].t * .7, rnd(), t, (j, i) => B.uv('fern', A[j].t, i)); }
    else if (k === 2) for (let i = 0; i < 6; i++) { const a = i * GOLD, h = rnd(.35, .8), c = [cos(a) * h * .55, h, sin(a) * h * .55], w = rnd(.34, .52); B.tube([[0, 0, 0], c], [.014, .008], 3, 'green', [.8, 1, .7], { ao: .6, sway: .4 }); B.card(add(c, [cos(a) * w * .3, -.06, sin(a) * w * .3]), unit([cos(a) * .75, .65, sin(a) * .75]), [-cos(a), .35, -sin(a)], w, -w, 'taro', unit([cos(a) * .4, 1, sin(a) * .4]), .95, .5, rnd(), [rnd(.85, 1.15), 1, .9], .1); }
    else if (k === 3) for (let i = 0; i < 17; i++) { const a = i * GOLD, A = arc([cos(a) * .06, 0, sin(a) * .06], a, rnd(1, 1.5), rnd(.4, 1.6), rnd(.8, 1.5), 4), t = [1, .95, .8].map(v => v * rnd(.8, 1.2)); B.strip(A.map(q => [-1, 1].map(e => add(q.p, q.S, e * .016))), () => unit([cos(a) * .5, 1, sin(a) * .5]), j => mix(.4, 1, A[j].t), j => A[j].t, rnd(), t, (j, i) => B.uv('strap', A[j].t, i)); }
    else for (let i = 0, m = k < 5 ? 11 : 7; i < m; i++) { const u = (i + .5) / m, a = i * GOLD, q = sqrt(1 - u * u * .8) * .34, e = [cos(a), u * 1.4, sin(a)], z = k < 5 ? rnd(.42, .6) : rnd(.4, .55); B.card(k < 5 ? [e[0] * q, .14 + u * .5, e[2] * q] : [e[0] * .16, z * .46, e[2] * .16], unit(add(e, [rnd(-.4, .4), rnd(0, .4), rnd(-.4, .4)])), Y, z, z, k < 5 ? (i & 1 ? 'vine' : 'roundA') : 'weed', unit(add(e, Y, .6)), mix(.5, 1, u), .4, rnd(), [rnd(.9, 1.15), 1.05, .85], .1, i & 1); }
    for (let v = at0; v < B.p.length / 3; v++) root.push(...r); });
  return patch(B.geometry(), root);
}

// ---------- shader parts shared by the models and by the painter of the distance pictures
const PLANTS = { ...WALL, uLeaf: { value: null }, uSlope: { value: null }, uPic: { value: null }, uPicN: { value: null } };
const SURFACE = `uniform sampler2D uLeaf,uSlope;
float ph(vec2 p){ return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5); } float pn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(ph(i),ph(i+vec2(1,0)),f.x),mix(ph(i+vec2(0,1)),ph(i+1.),f.x),f.y); }
// colour and cover of a leaf card or a stem; b = slope of the surface, leaf = 1 on leaves
vec4 plant(vec2 u, vec3 tint, out vec2 b, out float leaf){ vec4 k=texture2D(uLeaf,u), s=texture2D(uSlope,u); vec2 q=u*vec2(${SHEET}), dx=dFdx(q), dy=dFdy(q); float mip=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));
  if(u.x<1.5){ float w=max(fwidth(k.a),1e-3), a=clamp((k.a*(1.+mip*.22)-.5)/w+.5,0.,1.); vec3 c=k.rgb/max(k.a,.02); b=(s.xy/max(s.a,.05)*2.-1.)/(1.+mip*.35); leaf=clamp(s.z/max(s.a,.05),0.,1.); c*=c; return vec4(mix(vec3(dot(c,vec3(.3,.6,.1))),c,.86)*tint*.9,a); }
  float t=floor(u.x), v=u.y, r=fract(u.x)*6.2832; vec3 c; b=vec2(0.); leaf=0.; float far=clamp(fwidth(v)*9.,0.,1.);
  if(t<2.5){ float y=v*7.+.12*sin(r)+.25*pn(vec2(r*1.1,v*2.6))+1.2*pn(vec2(3.,v*2.6)); float g=fract(y); c=mix(vec3(.245,.225,.185),vec3(.135,.12,.10),pn(vec2(r*2.,v*3.))); c*=(.80+.3*pn(vec2(r*7.,v*1.1)))*(.86+.24*pn(vec2(r*2.6,v*21.)))*(.88+.24*ph(vec2(floor(y),3.))); c*=mix(mix(mix(.6,.95,ph(vec2(floor(y),7.))),1.06,smoothstep(0.,.28,g)),.98,far); c=mix(c,vec3(.33,.34,.29),.45*smoothstep(.62,.8,pn(vec2(r*1.3+4.,v*1.1)))); c=mix(c,vec3(.10,.115,.05),.45*smoothstep(1.6,0.,v)); b.y=(1.-far)*(g<.2?.8:-.12);
    #ifdef BARK
      if(far<1.){ vec2 z=vec2(1.02,.8), X=dFdx(u)*z, Y=dFdy(u)*z; vec3 p=vec3(fract(u.x)*z.x,v*z.y,8.); vec4 w=textureGrad(uWall,p,X,Y); float m=w.a*(1.-far); c=mix(c,mix(c,vec3(.185,.165,.135),.6)*4.*w.rgb*w.rgb,m); b=mix(b,b*.5+(textureGrad(uWallN,p,X,Y).rg-.5)*4.,m); }
    #endif
  }
  else if(t<3.5){ float f=pn(vec2(r*3.2+pn(vec2(v*2.,1.)),v*2.6)), g=pn(vec2(r*8.,v*9.)); c=mix(vec3(.075,.06,.045),vec3(.23,.195,.15),smoothstep(.25,.75,f*.7+g*.3)); c=mix(c,vec3(.085,.105,.045),.6*smoothstep(.5,.8,pn(vec2(r+7.,v*.9)))); b=(1.-far)*vec2(f-.5,g-.5)*1.4; }
  else if(t<4.5){ float g=fract(v/.42); c=vec3(.21,.22,.075)*(.75+.5*pn(vec2(r,v*1.5))); c*=mix(1.-.55*smoothstep(.93,.97,g)*(1.-smoothstep(.985,1.,g)),.97,far); c=mix(c,vec3(.30,.29,.2),.5*(1.-smoothstep(0.,.07,g))*(1.-far)); }
  else if(t<5.5){ c=mix(vec3(.17,.19,.07),vec3(.14,.09,.045),smoothstep(.35,.7,pn(vec2(r*2.,v*1.2))))*(.7+.5*pn(vec2(r*7.,v*3.))); }
  else if(t<6.5) c=vec3(.20,.19,.075); else c=vec3(.13,.13,.05)*(.75+.5*pn(vec2(r,v*9.)));
  return vec4(c*tint,1.); }`;

// ---------- pictures of whole trees: 8 sides by 3 heights of view, colour and cover in one sheet, slope and shade in another at half size
const FRAME = { n: 8, tilt: [.05, .56, 1.15], size: 120 };
const cam = new THREE.OrthographicCamera(), scene = new THREE.Scene(), one = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); one.frustumCulled = false; scene.add(one);
let sheets;
function setup() {
  const px = Q.low ? .5 : 1, F = FRAME.size = Q.low ? 64 : 120, rt = (w, h, anisotropy) => new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy });
  sheets = { leaf: rt(SHEET[0] * px, SHEET[1] * px, 8), slope: rt(SHEET[0] * px / 2, SHEET[1] * px / 2, 8), pic: rt(F * 8, F * 3 * PICS, 4), picN: rt(F * 4, F * 3 * PICS / 2, 4) };
  PLANTS.uLeaf.value = sheets.leaf.texture; PLANTS.uSlope.value = sheets.slope.texture; PLANTS.uPic.value = sheets.pic.texture; PLANTS.uPicN.value = sheets.picN.texture;
  const u = { ...PLANTS, uPicC: { value: null }, uPicS: { value: null } };
  sheets.shoot = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: u, vertexShader: 'in vec4 aux,tint; out vec2 vU; out vec4 vC; out vec3 vN,vP; void main(){ vU=uv; vC=vec4(tint.rgb*2.,tint.a); vN=normal; vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: `#define texture2D texture\nin vec2 vU; in vec4 vC; in vec3 vN,vP; layout(location=0) out vec4 A; layout(location=1) out vec4 B; ${SURFACE}
      void main(){ vec2 b; float leaf; vec4 k=plant(vU,vC.rgb,b,leaf); if(k.a<.45) discard; vec3 N=normalize(vN), p=dFdx(vP), q=dFdy(vP); vec2 s=dFdx(vU), t=dFdy(vU); float d=sign(s.x*t.y-s.y*t.x); vec3 T=normalize(p*t.y-q*s.y)*d, U=normalize(q*s.x-p*t.x)*d; N=normalize(N+(T*b.x+U*b.y)*.45); A=vec4(sqrt(k.rgb),1.); B=vec4(N*.5+.5,vC.a); }` });
  sheets.join = ['gl_FragColor=texture2D(uPicC,q);', `vec2 h=.5/vec2(textureSize(uPicC,0)); vec4 s=vec4(0.); float a=0.; for(int i=0;i<16;i++){ vec2 c=q+h*(vec2(i&3,i>>2)*2.-3.); float w=texture2D(uPicC,c).a; s+=texture2D(uPicS,c)*w; a+=w; } gl_FragColor=a>0.?s/a:vec4(.5,.9,.5,.7);`]
    .map(f => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: u, vertexShader: 'varying vec2 q; void main(){ q=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `varying vec2 q; uniform sampler2D uPicC,uPicS; void main(){ ${f} }` }));
}
const frameDir = (k, r) => { const a = k / FRAME.n * 2 * PI, e = FRAME.tilt[r]; return [cos(a) * cos(e), sin(e), sin(a) * cos(e)]; };
const halfHigh = (m, e) => m.box[2] * cos(e) + m.box[0] * sin(e) * .9;                                    // how tall a tree's picture is when seen from height angle e
export async function drawPlants(r, rest) {
  if (!sheets) setup(); if (rest) await rest(); const keep = [r.getRenderTarget(), r.autoClear, r.getClearColor(new THREE.Color()), r.getClearAlpha()], { leaf, slope, pic, picN, shoot, join } = sheets, ink = leafSheet(), quad = one.geometry, u = shoot.uniforms; r.setClearColor(0, 0); r.autoClear = true;
  Object.assign(cam, { left: 0, right: SHEET[0], top: SHEET[1], bottom: 0, near: -100, far: 100 }); cam.position.set(0, 0, 0); cam.quaternion.identity(); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  for (const [t, k] of [[leaf, 0], [slope, 1]]) {           // painted smooth-edged on a scratch target, then copied: its four-sample buffers would hold 125 MB for good
    const big = new THREE.WebGLRenderTarget(t.width, t.height, { samples: 4 }); one.geometry = ink; one.material = inkMaterial(k); r.setRenderTarget(big); r.render(scene, cam); one.material.dispose();
    one.geometry = quad; one.material = join[0]; u.uPicC.value = big.texture; r.setRenderTarget(t); r.render(scene, cam); big.dispose();
  }
  ink.dispose();
  const F = FRAME.size, S = F * 2, tmp = new THREE.WebGLRenderTarget(S * 8, S * 3, { count: 2 }); tmp.scissorTest = true;
  pic.texture.generateMipmaps = picN.texture.generateMipmaps = false; r.autoClear = false;
  for (const m of MODELS) if (m.pic === true) { if (rest) await rest();
    const g = m.g[0]; g.instanceCount = 1; one.geometry = g; one.material = shoot; tmp.viewport.set(0, 0, S * 8, S * 3); tmp.scissor.copy(tmp.viewport); r.setRenderTarget(tmp); r.clear();
    for (let j = 0; j < 3; j++) for (let k = 0; k < 8; k++) {
      const d = frameDir(k, j), h = halfHigh(m, FRAME.tilt[j]); Object.assign(cam, { left: -m.box[0], right: m.box[0], top: h, bottom: -h, near: 1, far: 200 }); cam.position.set(d[0] * 100, m.box[1] + d[1] * 100, d[2] * 100); cam.up.set(0, 1, 0); cam.lookAt(0, m.box[1], 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      tmp.viewport.set(k * S, j * S, S, S); tmp.scissor.copy(tmp.viewport); r.setRenderTarget(tmp); r.render(scene, cam);
    }
    g.instanceCount = 0; one.geometry = quad; u.uPicC.value = tmp.textures[0]; u.uPicS.value = tmp.textures[1]; const last = m.row === PICS - 1;
    for (const [t, k] of [[pic, 0], [picN, 1]]) { one.material = join[k]; t.texture.generateMipmaps = last; t.viewport.set(0, m.row * F * 3 / (k + 1), t.width, F * 3 / (k + 1)); r.setRenderTarget(t); r.render(scene, cam); }
  }
  for (const t of [pic, picN]) t.viewport.set(0, 0, t.width, t.height); one.geometry = quad; tmp.dispose(); r.setRenderTarget(keep[0]); r.autoClear = keep[1]; r.setClearColor(keep[2], keep[3]);
}

// ---------- materials. One surface for every plant; only the way it is placed in the world differs
export const LIVE = { uEye: { value: new THREE.Vector3() }, uT: { value: 0 } };                      // uEye: the viewer, also while shadows are drawn
const LEAFY = `${Q.low ? '' : '#define BARK\nuniform sampler2DArray uWall,uWallN;'}\nvarying vec2 vU; varying vec4 vC; varying float vF;\n${SURFACE}\nfloat grain(){ return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); }`;
// sunlight on leaves: soft around the crown, glowing when the sun is behind them, a faint waxy shine
const LEAFLIGHT = `#include <lights_lambert_pars_fragment>
  float gLeaf=0.,gAo=1.,gSun=1.; uniform float uWet;
  void RE_Leaf(const in IncidentLight l,const in vec3 P,const in vec3 N,const in vec3 V,const in vec3 cN,const in LambertMaterial m,inout ReflectedLight o){
    float nl=dot(N,l.direction), back=max(-dot(V,l.direction),0.); vec3 K=l.color*gSun*RECIPROCAL_PI, thru=m.diffuseColor*vec3(1.08,1.3,.62)+vec3(.005,.009,0.);
    o.directDiffuse+=K*(m.diffuseColor*mix(max(nl,0.),clamp((nl+.25)/1.25,0.,1.),gLeaf)+gLeaf*thru*(.22*clamp(.6-nl*.6,0.,1.)+.85*back*back*back*back));
    float s=max(dot(N,normalize(l.direction+V)),0.); s*=s; s*=s; s*=s; o.directDiffuse+=K*gLeaf*(s*s*.022+uWet*s*s*.05); }
  #undef RE_Direct
  #define RE_Direct RE_Leaf
  #define SUNLIT true`;
// Haze, cloud shade and (far) sun shade are worked out once per corner of a leaf card instead of for every pixel: with leaves
// lying five deep that is half the cost. The text comes from the shared chunks, so the plants keep the same air as the ground
const C = THREE.ShaderChunk, HAZE = C.opaque_fragment.match(/#ifdef USE_FOG\n\{([\s\S]*)gl_FragColor\.rgb=mix\((.*),max\(gl_FragColor\.rgb,0\.\),(.*?)\);\s*\}\n#endif/), CLOUD = C.lights_fragment_begin.match(/if\(uAir\.w>0\.[^{]*\)\{[^}]*\}/)?.[0], SUNSHADE = /getSunShadow\([^;]*\) : 1\.0/;
const tap = () => C.shadowmap_pars_fragment.replace(/float phi = [^;]*;/g, '').replace(/shadow = \(\s*texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( 0[\s\S]*?\* 0\.2;/, 'shadow = texture( shadowMap, shadowCoord.xyz );');
export function corners(s, shade, clouds) {
  if (!HAZE || !CLOUD || !SUNSHADE.test(C.lights_fragment_begin)) { s.vertexShader = put(s.vertexShader, '#include <common>', '#include <common>\nuniform vec3 uSun;'); return; }   // the shared text changed: stay with the slower way
  let f = C.lights_fragment_begin.replace(CLOUD, clouds ? 'directLight.color*=vShade;' : ''), v = `vHaze=vec4(0.); { ${HAZE[1]} vHaze=vec4(${HAZE[2]},${HAZE[3]}); } vShade=1.;`, head = `varying vec4 vHaze; varying float vShade;\n${C.fog_pars_fragment.replace('uniform vec3 fogColor;', '').replace('varying vec3 vAir;', '')}`;
  if (clouds) v += CLOUD.replaceAll('directLight.color', 'vShade').replaceAll('geometryPosition', 'mvPosition.xyz');
  if (shade) { f = f.replace(SUNSHADE, 'vShade : 1.0'); v += '\n#if NUM_SUN_LIGHT_SHADOWS > 0\nvShade*=getSunShadow(sunShadowMap[0],sunLightShadows[0],0);\n#endif'; s.vertexShader = put(s.vertexShader, '#include <shadowmap_pars_vertex>', tap().replaceAll('uniform sampler2DShadow', 'uniform highp sampler2DShadow')); }
  else s.fragmentShader = put(s.fragmentShader, '#include <shadowmap_pars_fragment>', tap());                    // one look at the shadow map instead of five: a leaf is too small to show the softer edge
  s.vertexShader = put(s.vertexShader, '#include <common>', '#include <common>\n' + head, '#include <fog_vertex>', '#include <fog_vertex>\n' + v);
  s.fragmentShader = put(s.fragmentShader, '#include <common>', '#include <common>\nvarying vec4 vHaze; varying float vShade;', '#include <lights_fragment_begin>', f, '#include <opaque_fragment>', 'gl_FragColor=vec4(mix(vHaze.rgb,max(rich(outgoingLight),0.),vHaze.a),diffuseColor.a);');
}
const AMBIENT = 'geometryNormal=normalize(mix(geometryNormal,viewMatrix[1].xyz,.45*gLeaf));\n#include <lights_fragment_maps>', SHADE = '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse*=gAo*(1.+.028*gLeaf/max(diffuseColor.rgb,.012));';   // under a crown leaves are lit from above through themselves, and all of them mirror a little sky
export const WIND = `vec3 blow(vec3 p,vec3 o,vec3 a,float s){ float g=.45+.55*sin(uT*.31+o.x*.011+o.z*.017)*sin(uT*.13+o.z*.006), w=uT*1.25+o.x*.07+o.z*.05, f=a.z*6.2832+o.x*3.; p.xz+=vec2(.8,.6)*a.x*s*(.10+.34*g*(1.+.5*sin(w))); return p+vec3(sin(uT*1.9+f),.6*sin(uT*2.6+f*1.7),cos(uT*1.6+f))*a.y*s*(.03+.09*max(g,0.)); }`;
const TREE = `attribute vec4 aI,aJ,aux,tint; uniform vec4 uFade; uniform vec3 uEye; uniform float uT; varying vec2 vU; varying vec4 vC; varying float vF;\n${WIND}
  vec3 hue(float r){ float q=fract(r*7.3); return mix(vec3(.80,.90,.86),vec3(1.20,1.08,.86),r)*(.80+.40*q); }`;
const STAND = `float cT=cos(aJ.x), sT=sin(aJ.x); mat3 spin=mat3(cT,0.,sT,0.,1.,0.,-sT,0.,cT); vec3 at=aI.xyz;
  vec3 transformed=blow(spin*position*aI.w,at,aux.xyz,aI.w); transformed.xz+=(vec2(fract(aJ.y*13.7),fract(aJ.y*31.1))-.5)*.10*transformed.y; float hi=transformed.y; transformed+=at;
  float dE=distance(uEye,at+vec3(0.,4.,0.))*(.94+.12*fract(aJ.y*57.)); vF=smoothstep(uFade.x,uFade.y,dE)*(1.-smoothstep(uFade.z,uFade.w,dE));
  vU=uv; vC=vec4(tint.rgb*2.*(uv.x<1.5?hue(aJ.y):vec3(.9+.2*aJ.y)),tint.a*mix(aJ.z,1.,smoothstep(0.,9.,hi)));`;
const LEAFCUT = `vec2 bp; float lf; vec4 pk=plant(vU,vC.rgb,bp,lf); if(vF<1.) pk.a*=clamp(vF+(grain()-.5)*.3*step(.001,vF),0.,1.); if(vU.x<1.5) pk.a*=clamp(smoothstep(.8,2.6,length(vViewPosition))*1.6-grain()*.6,0.,1.); if(pk.a<.03) discard; diffuseColor=pk; gLeaf=lf; gAo=vC.a; diffuseColor.rgb*=1.-.3*uWet;`;
const LEAFNORMAL = `vec3 normal=normalize(vNormal); { vec3 p=dFdx(-vViewPosition), q=dFdy(-vViewPosition); vec2 s=dFdx(vU), t=dFdy(vU); float d=sign(s.x*t.y-s.y*t.x); normal=normalize(normal+(normalize(p*t.y-q*s.y+1e-9)*bp.x+normalize(q*s.x-p*t.x+1e-9)*bp.y)*d*.62); } vec3 nonPerturbedNormal=normal;`;
const uni = (s, u) => Object.assign(s.uniforms, PLANTS, LIVE, u), put = (t, ...e) => { for (let i = 0; i < e.length; i += 2) { if (!t.includes(e[i])) throw new Error('three.js changed: ' + e[i]); t = t.replace(e[i], e[i + 1]); } return t; };
// place: shader text that sets transformed, objectNormal is made by turn
export function leafMaterial(key, u, shade, head = TREE, place = STAND, turn = 'float cN=cos(aJ.x), sN=sin(aJ.x); vec3 objectNormal=vec3(cN*normal.x-sN*normal.z,normal.y,sN*normal.x+cN*normal.z);') {
  return lit(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, alphaToCoverage: true }), s => {
    uni(s, u); s.vertexShader = put(s.vertexShader, '#include <common>', '#include <common>\n' + head, '#include <beginnormal_vertex>', turn, '#include <begin_vertex>', place);
    s.vertexShader = put(s.vertexShader, '#include <shadowmap_vertex>', '#include <shadowmap_vertex>\n#if defined(USE_SHADOWMAP)&&NUM_SUN_LIGHT_SHADOWS>0\nvSunShadowWorldNormal=uSun;\n#endif');   // a leaf must step out of its own shade whichever way it faces
    s.fragmentShader = put(s.fragmentShader, '#include <common>', '#include <common>\n' + LEAFY, '#include <lights_lambert_pars_fragment>', LEAFLIGHT, '#include <color_fragment>', LEAFCUT, '#include <normal_fragment_begin>', LEAFNORMAL, '#include <lights_fragment_maps>', AMBIENT, '#include <lights_fragment_end>', SHADE); corners(s, shade);
  }, key + (shade ? 1 : 0));
}
export function leafShadow(u) {
  const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); m.onBeforeCompile = s => { uni(s, u); s.vertexShader = put(s.vertexShader, '#include <common>', '#include <common>\n' + TREE, '#include <begin_vertex>', STAND); s.fragmentShader = put(s.fragmentShader, '#include <common>', '#include <common>\nvarying vec2 vU; uniform sampler2D uLeaf;', '#include <map_fragment>', 'if(vU.x<1.5&&texture2D(uLeaf,vU).a<.42) discard;'); }; m.customProgramCacheKey = () => 'leafshadow'; return m;
}

// a whole tree as one picture that turns to the viewer
const FAR = `attribute vec4 aI,aJ; uniform vec4 uFade,uFocus,uBox[${PICS}]; uniform vec3 uEye; varying vec4 vP; varying vec4 vK; varying vec3 vC; varying float vF;
  vec3 hue(float r){ float q=fract(r*7.3); return mix(vec3(.80,.90,.86),vec3(1.20,1.08,.86),r)*(.80+.40*q); }`;
const FACE = `vec3 box=uBox[int(aJ.w)].xyz*aI.w, mid=aI.xyz+vec3(0.,box.y,0.), D=isOrthographic?vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z):normalize(cameraPosition-mid);
  float el=asin(clamp(D.y,0.,1.)), side=(atan(D.z,D.x)-aJ.x)*${(FRAME.n / 2 / PI).toFixed(6)}; vec3 Rt=normalize(vec3(D.z,1e-6,-D.x)), Up=cross(D,Rt); float high=box.z*cos(el)+box.x*sin(el)*.9;
  float dE=distance(uEye,aI.xyz+vec3(0.,4.,0.))*(.94+.12*fract(aJ.y*57.)); vF=smoothstep(uFade.x,uFade.y,dE)*(1.-smoothstep(uFade.z,uFade.w,dE))*(1.-smoothstep(uFocus.w*.86,uFocus.w*.98,distance(aI.xz,uFocus.xz)))*uFocus.y;
  vec3 transformed=vF>0.?mid+(Rt*position.x*box.x+Up*position.y*high)*(.6+.4*vF):vec3(0.); vC=hue(aJ.y); float row=el<${FRAME.tilt[1]}?max(el-${FRAME.tilt[0]},0.)/${(FRAME.tilt[1] - FRAME.tilt[0]).toFixed(3)}:1.+(el-${FRAME.tilt[1]})/${(FRAME.tilt[2] - FRAME.tilt[1]).toFixed(3)};
  vP=vec4(position.xy*.5+.5,side,min(row,2.)); vK=vec4(aJ.w,aJ.x,aJ.z,position.y*.5+.5);`;
const FRAMEAT = `uniform sampler2D uPic,uPicN; varying vec4 vP; varying vec4 vK; varying vec3 vC; varying float vF;
  float grain(){ return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); }
  vec2 cell(float k,float r){ return (vec2(mod(k,8.),vK.x*3.+r)+clamp(vP.xy,.012,.988))/vec2(8.,${PICS * 3}.); }`;
export function farMaterial(u) {
  return lit(new THREE.MeshLambertMaterial({ alphaToCoverage: true }), s => {
    uni(s, u); s.vertexShader = put(s.vertexShader, '#include <common>', '#include <common>\nuniform sampler2D uSat; uniform vec4 uLand; uniform float uMap;\n' + FAR, '#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);',
      '#include <begin_vertex>', FACE + '\nif(uMap>.5&&vF>0.) vC*=mix(vec3(1.),clamp(pow(textureLod(uSat,(aI.xz-uLand.xy)/uLand.zw,1.).rgb,vec3(2.2))/vec3(.07,.085,.032),vec3(.42,.60,.55),vec3(1.05,1.28,1.3)),smoothstep(200.,1000.,dE));',     // on the map the woods take the colour of the satellite picture, so nothing jumps where the trees end
     
      '#include <project_vertex>', '#include <project_vertex>\n{ vec4 n=projectionMatrix*viewMatrix*vec4(transformed+D*box.x*.6,1.); gl_Position.z=n.z/n.w*gl_Position.w; }');   // stand in front of the ground the crown leans over
    s.fragmentShader = put(s.fragmentShader, '#include <common>', '#include <common>\n' + FRAMEAT, '#include <lights_lambert_pars_fragment>', LEAFLIGHT, '#include <color_fragment>', `
      float g=grain(), r=floor(vP.w), q=smoothstep(.25,.75,fract(vP.w)), k=floor(vP.z), f=smoothstep(.25,.75,fract(vP.z)); vec2 dx=dFdx(vP.xy)/vec2(8.,${PICS * 3}.), dy=dFdy(vP.xy)/vec2(8.,${PICS * 3}.), z=vec2(textureSize(uPic,0));
      vec4 pk=vec4(0.); if(q<1.) pk=(1.-q)*mix(textureGrad(uPic,cell(k,r),dx,dy),textureGrad(uPic,cell(k+1.,r),dx,dy),f); if(q>0.) pk+=q*mix(textureGrad(uPic,cell(k,r+1.),dx,dy),textureGrad(uPic,cell(k+1.,r+1.),dx,dy),f); vec4 pn=textureGrad(uPicN,cell(f<.5?k:k+1.,q<.5?r:r+1.),dx,dy); float mip=max(0.,.5*log2(max(dot(dx*z,dx*z),dot(dy*z,dy*z))));
      float a=clamp((pk.a*(1.+mip*.25)-.42)/max(fwidth(pk.a),.05)+.5,0.,1.); if(vF<1.) a*=clamp(vF+(g-.5)*.3,0.,1.); if(a<.03) discard; vec3 c=pk.rgb/max(pk.a,.02); diffuseColor=vec4(c*c*vC*(1.-.3*uWet),a);
      gLeaf=.65; gAo=pn.a*mix(vK.z,1.,smoothstep(.1,.75,vK.w)); gSun=mix(.28,.80,smoothstep(.35,.95,pn.a))*mix(mix(.35,1.,vK.z),1.,smoothstep(.15,.7,vK.w));`,
      '#include <normal_fragment_begin>', 'vec3 no=pn.xyz*2.-1.; float cT=cos(vK.y), sT=sin(vK.y); vec3 normal=normalize((viewMatrix*vec4(cT*no.x-sT*no.z,no.y,sT*no.x+cT*no.z,0.)).xyz); vec3 nonPerturbedNormal=normal;', '#include <lights_fragment_maps>', AMBIENT, '#include <lights_fragment_end>', SHADE); corners(s, true, true); s.vertexShader = put(s.vertexShader, '#include <shadowmap_vertex>', '#include <shadowmap_vertex>\n#if defined(USE_SHADOWMAP)&&NUM_SUN_LIGHT_SHADOWS>0\nvSunShadowWorldPosition.xyz+=uSun*box.x*1.2;\n#endif');   // out of its own shade
  }, 'far');
}
export function farShadow(u) {
  const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); m.onBeforeCompile = s => { uni(s, u); s.vertexShader = put(s.vertexShader, '#include <common>', '#include <common>\n' + FAR, '#include <begin_vertex>', FACE); s.fragmentShader = put(s.fragmentShader, '#include <common>', '#include <common>\n' + FRAMEAT, '#include <map_fragment>', 'if(vF<.5||texture2D(uPic,cell(floor(vP.z+.5),floor(vP.w+.5))).a<.4) discard;'); }; m.customProgramCacheKey = () => 'farshadow'; return m;
}
