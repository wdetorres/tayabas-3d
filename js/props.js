// Light things in front of shops and houses that tumble when the player's vehicle touches them: chairs, water jugs, crates, pots, bins, baskets, boards, cones.
// Their places come from the map alone. All of them are one drawing: every corner knows whose it is and the shader moves it.
import { NOSHED } from './verge.js';
import * as THREE from 'three';
import { W, hash, wall, surface, clamp, smooth } from './world.js';
import { lit, Q } from './light.js';
import { hex } from './kit.js';
import { roadGap, onMark, filled } from './nature.js';
import { paved } from './resort-ground.js';
import { posts } from './posts.js';
import { clearFront, lightNear, lift } from './street.js';
import { parked } from './traffic.js';
import { people } from './people.js';
const C = 32, FAR = 62, KIN = [], slots = [], cells = new Map(); let pose, mesh, near = [], ask = 0, few = 1;       // few: 2 on phones, half as many, with fewer sides

// ---------- shapes, standing on their middle: corners, normals, colour and roughness
class Shape {
  constructor(who) { this.p = []; this.n = []; this.c = []; this.i = []; this.who = who; }
  ink(col, rough = .5) { this.col = [...hex(col), rough * 255]; return this; }
  v(x, y, z, a, b, c) { this.p.push(x, y, z); this.n.push(a, b, c); this.c.push(...this.col); return this.p.length / 3 - 1; }
  quad(a, b, c, d) { const u = b.map((q, i) => q - a[i]), w = d.map((q, i) => q - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1, k = [a, b, c, d].map(q => this.v(...q, n[0] / l, n[1] / l, n[2] / l)); this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]); return this; }
  // box with its middle at x, y, z; lean moves the top sideways and back
  box(x, y, z, w, h, d, lx = 0, lz = 0) { const q = (a, b, c) => [x + a * w / 2 + b * lx, y + b * h / 2, z + c * d / 2 + b * lz]; for (const e of [-1, 1]) { this.quad(q(e, -1, e), q(e, -1, -e), q(e, 1, -e), q(e, 1, e)); this.quad(q(-e, -1, e), q(e, -1, e), q(e, 1, e), q(-e, 1, e)); this.quad(q(-1, e, e), q(1, e, e), q(1, e, -e), q(-1, e, -e)); } return this; }
  // round thing from [radius, height] pairs, bottom to top
  turn(prof, n = 12, x = 0, z = 0) {
    n = Math.ceil(n / few); const at = []; prof.forEach(([r, y], j) => { const a = prof[Math.max(0, j - 1)], b = prof[Math.min(prof.length - 1, j + 1)], u = b[1] - a[1], w = a[0] - b[0], l = Math.hypot(u, w) || 1; at.push(this.p.length / 3); for (let i = 0; i <= n; i++) { const t = i / n * 6.2832, c = Math.cos(t), s = Math.sin(t); this.v(x + r * c, y, z + r * s, c * u / l, w / l, s * u / l); } });
    for (let j = 0; j + 1 < prof.length; j++) for (let i = 0; i < n; i++) { const a = at[j] + i, b = at[j + 1] + i; this.i.push(a, b, b + 1, a, b + 1, a + 1); } return this;
  }
}
// name, how many, reach across, half height, share of a jeepney's speed it costs, a light vehicle loses more, sound: 0 plastic, 1 wood, 2 clay; then its shape by number
const PLASTIC = ['#c9d2d6', '#b4372f', '#2f6f4e', '#d8d2c4', '#2f5f9a'], pick = (a, i) => a[i % a.length];
const LIST = [
  ['chair', 14, .29, .41, .01, 0, (s, i) => { s.ink(pick(PLASTIC, i), .42); s.box(0, 0, 0, .44, .03, .42); for (const x of [-1, 1]) { s.box(x * .2, -.205, .17, .045, .41, .045, x * .015, 0).box(x * .2, -.205, -.18, .045, .41, .045, x * .015, 0).box(x * .215, .2, 0, .045, .03, .4).box(x * .215, .1, .17, .035, .2, .035); s.box(x * .2, .2, -.21, .04, .4, .035, 0, -.03); } s.box(0, .37, -.235, .42, .08, .03, 0, -.008); for (const x of [-.1, 0, .1]) s.box(x, .19, -.215, .055, .3, .02, 0, -.024); }],
  ['jug', 9, .15, .25, .02, 0, (s, i) => { s.ink(pick(['#6fa6c4', '#7fb1c9', '#5e98ba'], i), .18); s.turn([[0, -.25], [.13, -.25], [.14, -.22], [.14, -.05], [.128, -.03], [.14, -.01], [.14, .1], [.1, .17], [.04, .2], [.035, .24], [0, .24]]); s.ink('#2456a0', .5).turn([[.042, .2], [.042, .25], [0, .25]], 8); }],
  ['crate', 8, .25, .16, .02, 1, (s, i) => { s.ink(pick(['#9a7a4e', '#b5302a', '#8d6f47', '#2f5f9a'], i), .75); const w = .46, d = .34; for (const y of [-.11, 0, .11]) { s.box(0, y, d / 2, w, .075, .014).box(0, y, -d / 2, w, .075, .014).box(w / 2, y, 0, .014, .075, d).box(-w / 2, y, 0, .014, .075, d); } for (const x of [-1, 1]) for (const z of [-1, 1]) s.box(x * (w / 2 - .02), 0, z * (d / 2 - .02), .03, .32, .03); s.box(0, -.14, 0, w - .02, .015, d - .02); }],
  ['pot', 12, .19, .3, .02, 2, (s, i) => { s.ink(pick(['#a4583a', '#8f8b82', '#c8c4b8', '#96503a'], i), .85).turn([[0, -.3], [.11, -.3], [.165, -.03], [.18, -.02], [.18, .02], [.15, .02], [.14, -.02], [0, -.02]], 10); const g = [['#4f7a33', '#6a9440', '#3f6a2c'], ['#7a2f4a', '#4f7a33', '#9a3f55'], ['#5c8a3a', '#86a84a', '#4a7a30']][i % 3]; for (let j = 0; j < 15 / few; j++) { const a = j * 2.4, up = .12 + .2 * hash(i, j), r = .1 + .11 * hash(j, i), w = .035 + .03 * hash(j, i + 9), c = Math.cos(a), t = Math.sin(a), y = -.02, L = (u, h, e) => [c * u - t * e, y + h, t * u + c * e]; s.ink(g[j % 3], .7); for (const k of [1, -1]) s.quad(L(.01, 0, 0), L(r * .55, up * .8, -w * k), L(r, up * (j % 2 ? 1 : .8), 0), L(r * .55, up * .8, w * k)); } }],
  ['bin', 6, .24, .36, .03, 0, (s, i) => { s.ink(pick(['#3b5a86', '#4c5a4e', '#8b3a30'], i), .5).turn([[0, -.36], [.19, -.36], [.225, .26], [.24, .26], [.24, .3], [0, .34]], 14); s.ink('#22262a', .6).box(0, .345, 0, .12, .03, .04); }],
  ['basket', 5, .24, .15, .02, 1, (s, i) => { s.ink('#a8854e', .9).turn([[0, -.15], [.15, -.15], [.225, .06], [.24, .06], [.24, .09], [.2, .08], [.19, .02], [0, .02]], 14); for (let j = 0; j < 10 / few; j++) { const a = j * 2.4, r = .05 + .012 * j; s.ink(pick([['#c98f22', '#d9a62e'], ['#5f8f33', '#7aa23c'], ['#c8452e', '#d06a2a']][i % 3], j), .5); const x = Math.cos(a) * r, z = Math.sin(a) * r, y = .1 - r * .25; s.turn([[0, y - .045], [.032, y - .03], [.045, y], [.032, y + .03], [0, y + .045]], 7, x, z); } }],
  ['board', 3, .28, .42, .02, 1, (s, i) => { for (const e of [1, -1]) { const q = (x, y, o) => [x, y, e * (.18 - (y + .42) * .19 + o)], f = (x0, x1, y0, y1, o) => e > 0 ? s.quad(q(x0, y0, o), q(x1, y0, o), q(x1, y1, o), q(x0, y1, o)) : s.quad(q(x1, y0, o), q(x0, y0, o), q(x0, y1, o), q(x1, y1, o)); s.ink(pick(['#8f2f26', '#2f5d49', '#7a5a34'], i), .7); f(-.27, .27, -.42, .42, 0); s.quad(q(.27, -.42, -.02), q(-.27, -.42, -.02), q(-.27, .42, -.02), q(.27, .42, -.02)); s.ink('#e6e0d0', .8); f(-.23, .23, -.3, .38, .004); s.ink('#3a3a3c', .8); for (let j = 0; j < 5; j++) f(-.18, -.18 + .2 + .16 * hash(i, j), .24 - j * .12, .29 - j * .12, .008); } }],
  ['cone', 3, .2, .34, .01, 0, s => { s.ink('#d9531e', .5).box(0, -.325, 0, .36, .03, .36).turn([[.14, -.31], [.1, -.08]], 12); s.ink('#e8e6de', .4).turn([[.1, -.08], [.066, .1]], 12); s.ink('#d9531e', .5).turn([[.066, .1], [.025, .33], [0, .34]], 12); }],
  ['sack', 6, .27, .32, .05, 1, (s, i) => { s.ink(pick(['#d8d2c0', '#c9b48c', '#b9a27a', '#dfe2e0'], i), .95).turn([[0, -.32], [.19, -.32], [.265, -.25], [.275, -.12], [.25, .06], [.17, .18], [.06, .235], [.1, .29], [0, .31]], 10); }],
  ['gas', 3, .15, .29, .03, 1, (s, i) => { s.ink(pick(['#c9572c', '#4f7f9a', '#8d9090'], i), .5).turn([[0, -.29], [.12, -.29], [.15, -.21], [.155, .07], [.12, .17], [.04, .21], [.09, .22], [.09, .29], [0, .23]], 10); }],
  ['marker', 4, .17, .5, .02, 0, s => { s.ink('#1c1c1e', .7).turn([[0, -.5], [.17, -.5], [.17, -.43], [.05, -.41]], 10); for (let i = 0; i < 6; i++) s.ink(i % 2 ? '#1c1c1e' : '#d8a92a', .5).turn([[.045, -.42 + i * .155], [.045, -.265 + i * .155]], 8); }],
].map(([name, count, r, half, cost, sound, f], id) => ({ id, name, count, r, half, cost, sound, f }));

export function makeProps() {
  few = Q.low ? 2 : 1; const P = [], N = [], T = [], who = [], I = []; for (const k of LIST) { KIN[k.id] = []; for (let i = 0; i < k.count / few; i++) { const s = new Shape(slots.length), n = P.length / 3; k.f(s, i); P.push(...s.p); N.push(...s.n); T.push(...s.c); for (let j = 0; j < s.p.length / 3; j++) who.push(slots.length); for (const q of s.i) I.push(q + n); const o = { k, i: slots.length, at: null }; slots.push(o); KIN[k.id].push(o); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(N.map(v => v * 127)), 3, true)); g.setAttribute('tint', new THREE.BufferAttribute(new Uint8Array(T), 4, true)); g.setAttribute('who', new THREE.BufferAttribute(new Uint8Array(who), 1)); g.setIndex(I);
  pose = new Float32Array(slots.length * 8); const uPose = { value: pose }, HEAD = `attribute float who; uniform vec4 uPose[${slots.length * 2}]; vec3 spin(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }`, PLACE = 'int who2=int(who+.5)*2; vec4 stand=uPose[who2]; vec3 transformed=stand.xyz+spin(uPose[who2+1],position)*stand.w;';
  const m = lit(new (Q.low ? THREE.MeshLambertMaterial : THREE.MeshStandardMaterial)({ side: THREE.DoubleSide }), s => {
    s.uniforms.uPose = uPose; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}\nattribute vec4 tint; varying vec4 vT;`).replace('#include <beginnormal_vertex>', 'vec3 objectNormal=spin(uPose[int(who+.5)*2+1],normal);').replace('#include <begin_vertex>', PLACE + ' vT=tint;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vT; uniform float uWet;').replace('#include <color_fragment>', 'diffuseColor.rgb=pow(vT.rgb,vec3(2.2))*(1.-.15*uWet);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vT.a*(1.-.45*uWet);');
  }, 'props'), d = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); d.onBeforeCompile = s => { s.uniforms.uPose = uPose; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <begin_vertex>', PLACE); }; d.customProgramCacheKey = () => 'props shade';
  mesh = new THREE.Mesh(g, m); mesh.customDepthMaterial = d; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.visible = false; mesh.onBeforeShadow = (r, o, c, s) => g.setDrawRange(0, s.right < 160 ? Infinity : 0); mesh.onAfterShadow = () => g.setDrawRange(0, Infinity); return mesh;       // only the finer shadow map can show them
}

// ---------- where they stand: against walls beside the street, with room to walk between them and the kerb
function plan(i, j) {
  const out = [], S = W.seg, B = W.segB, x0 = i * C, z0 = j * C, c = B.cell(x0 + C / 2, z0 + C / 2); if (c < 0) return out; const seen = new Set();
  for (let q = B.start[c]; q < B.start[c + 1]; q++) {
    const s = B.items[q], o = W.ways[S.way[s]]; if (seen.has(s) || o.bridge || o.c > 6 || NOSHED.has(o.id)) continue; seen.add(s); const L = S.len[s], dx = (S.bx[s] - S.ax[s]) / L, dz = (S.bz[s] - S.az[s]) / L;
    for (let k = Math.ceil(S.s[s] / 1.3); k * 1.3 < S.s[s] + L; k++) for (const e of [-1, 1]) {
      if (clearFront(o.id, e, k * 1.3)) continue;
      const h = o.id * 9176 + k * 2 + (e + 1) / 2, group = hash(o.id * 31 + e, Math.floor(k / 5)); if (hash(h, 71) > (group < .42 ? .62 : .06)) continue; const t = k * 1.3 - S.s[s], x = S.ax[s] + dx * t - dz * e * (o.hw + 1.3), z = S.az[s] + dz * t + dx * e * (o.hw + 1.3); if (x < x0 || z < z0 || x >= x0 + C || z >= z0 + C) continue;
      const w = wall(x, z); if (w.d > 4 || w.d < -.5) continue; const kin = LIST[Math.floor(hash(o.id + 7 * e, Math.floor(k / 5) + 40 + (hash(h, 72) < .35 ? k : 0)) * 40) % 23 % 8], gap = kin.r + .06 + .25 * hash(h, 73), X = x - w.nx * (w.d - gap), Z = z - w.nz * (w.d - gap), g = surface(X, Z);
      if (wall(X, Z).d < kin.r || paved(X, Z) < 1 || roadGap(X, Z) < .75 + kin.r || Math.abs(surface(X + .5, Z) - g) + Math.abs(surface(X, Z + .5) - g) > .16 || onMark(X, Z, 1) || filled(X, Z, kin.r + .1) !== false || out.some(p => Math.hypot(p.x - X, p.z - Z) < p.k.r + kin.r + .03) || posts(X, Z).some(p => Math.hypot(p[0] - X, p[1] - Z) < p[2] + kin.r + .3)) continue;
      const a = Math.atan2(w.nx, w.nz) + (kin.id === 6 ? 0 : (hash(h, 74) - .5) * (kin.id === 0 ? .7 : 6)); out.push({ k: kin, x: X, z: Z, y: g + kin.half, q: [0, Math.sin(a / 2), 0, Math.cos(a / 2)], slot: null });
    }
  }
  return out;
}
const free = o => { if (o.at) o.at.slot = null; o.at = null; pose[o.i * 8 + 3] = 0; };
function stand(o, p) { o.at = p; p.slot = o; Object.assign(o, { x: p.x, y: p.y, z: p.z, q: [...p.q], vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, t: -1, r: p.k.r, half: p.k.half }); }       // t: seconds since it was touched, -1 = where it belongs
const last = { x: 1e9, z: 0, settle: 0 };
function gather(car) {
  if (Math.hypot(car.x - last.x, car.z - last.z) > 20) last.settle = 30; last.settle--; last.x = car.x; last.z = car.z; const s = Math.sin(car.h), c = Math.cos(car.h), plain = (x, z, d) => last.settle < 0 && d < FAR - 9 && (x - car.x) * s - (z - car.z) * c > 0;       // in plain view nothing comes or goes, except just after a jump to another place
  const i = Math.floor(car.x / C), j = Math.floor(car.z / C); let made = false; near = []; for (const [d, a, b] of RING) { const k = (i + a + 4096) * 8192 + j + b + 4096; let c = cells.get(k); if (!c) { if (made || filled((i + a + .5) * C, (j + b + .5) * C, 0) === undefined) continue; made = true; cells.set(k, c = plan(i + a, j + b)); } for (const p of c) { const d = Math.hypot(p.x - car.x, p.z - car.z); if (d < FAR) { p.d = d; near.push(p); } } }
  if (cells.size > 400) cells.clear(); near.sort((a, b) => a.d - b.d); for (const o of slots) if (o.at && Math.hypot(o.x - car.x, o.z - car.z) > FAR + 4) free(o);
  for (const p of near) if (!p.slot && !plain(p.x, p.z, p.d)) { let o = KIN[p.k.id].find(o => !o.at); if (!o) { let far = p.d + 12; for (const q of KIN[p.k.id]) { const d = Math.hypot(q.x - car.x, q.z - car.z); if (d > far && !plain(q.x, q.z, d)) { far = d; o = q; } } if (!o) continue; free(o); } if (parkedNear(p)) continue; stand(o, p); }
}
const RING = []; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) RING.push([Math.hypot(i, j), i, j]); RING.sort((a, b) => a[0] - b[0]);
const parkedNear = p => { for (const l of parked.values()) for (const g of l) if (Math.hypot(g.x - p.x, g.z - p.z) < g.len / 2 + .6) return true; return people.list.some(q => q.still && Math.hypot(q.x - p.x, q.z - p.z) < p.k.r + .4); };

// ---------- knocked about: thrown ahead and aside, it tumbles, bounces once or twice and lies still
const up = o => { const [x, , z] = o.q; return 1 - 2 * (x * x + z * z); };
function touch(o, car, s, c) {
  const me = car.size, X = o.x - car.x, Z = o.z - car.z, f = X * s - Z * c, l = X * c + Z * s, F = me.front + o.r, B = -me.back - o.r, H = me.half + o.r, mid = me.half * 2 / 3; if (f > F || f < B || Math.abs(l) > H || o.y > car.y + 1.9 || o.y < car.y - 1.2) return;
  const tight = e => wall(o.x + c * e * (H - l * e), o.z + s * e * (H - l * e)).d < o.r;
  const first = o.t < 0 || o.t > .5; if (first) { o.e = l < 0 ? -1 : 1; if (Math.abs(l) < mid && tight(o.e)) o.e *= -1; }       // off to the nearer side
  const v = car.vx * s - car.vz * c, e = o.e, rubs = l * e > mid && tight(e); if (rubs && !first) return;                        // between the vehicle and a wall it just gets rubbed past
  const front = v >= 0 ? F - f : f - B, side = rubs ? 0 : H - l * e, hits = !rubs && front < Math.max(.5, Math.abs(v) / 40) && front < side + .6, fast = Math.hypot(car.vx, car.vz), go = Math.min(1.1, 5.6 / (fast || 1));
  if (hits) { const k = (v >= 0 ? 1 : -1) * (front + .01); o.x += s * k; o.z -= c * k; } o.x += c * e * (hits ? 0 : side); o.z += s * e * (hits ? 0 : side);
  if (fast < .3) { o.t = Math.max(o.t, 1.9); return; }
  const out = e * (1.4 + Math.min(fast, 14) * .33); o.vx = car.vx * (hits ? 1.02 : go) + c * out; o.vz = car.vz * (hits ? 1.02 : go) + s * out;       // on the bumper it goes along until it has slid off to the side
  if (first) { const j = Math.random; o.vy = .8 + j() * .9 + Math.min(fast, 12) * .05; const w = Math.min(fast, 9) / (o.half + .1) * .55; o.wx = -c * -w * (v < 0 ? -1 : 1) + (j() - .5) * 3; o.wz = -s * -w * (v < 0 ? -1 : 1) + (j() - .5) * 3; o.wy = (j() - .5) * 7; const lost = Math.min(.4, o.k.cost * Math.sqrt(3400 / me.mass)); car.vx *= 1 - lost; car.vz *= 1 - lost; const loud = clamp(fast / 10, .15, 1); if (loud > car.clatter) { car.clatter = loud; car.sort = o.k.sound; } car.bump = Math.max(car.bump, .07 + loud * .1); }
  o.t = 0;
}
function tumble(o, dt, car) {
  o.t += dt; o.vy -= 9.81 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; const u = up(o), low = Math.abs(u) * o.half + Math.sqrt(Math.max(0, 1 - u * u)) * o.r, g = surface(o.x, o.z, o.y + .5) + low, away = Math.max(0, Math.hypot(o.x - o.at.x, o.z - o.at.z) - .8), slow = Math.exp(-away * 2.2 * dt); o.vx *= slow; o.vz *= slow; const v = Math.hypot(o.vx, o.vz);       // the farther from its place the harder it is held, so that it ends beside the street
  if (o.y < g) {
    o.y = g; o.vy = o.vy < -.9 ? o.vy * -.3 : 0; const k = Math.max(0, 1 - 7.5 * dt / (v || 1)); o.vx *= k; o.vz *= k; const e = 1 - Math.exp(-9 * dt), roll = Math.abs(u) > .8 ? .25 : .9; o.wx += (o.vz / low * roll - o.wx) * e; o.wz += (-o.vx / low * roll - o.wz) * e; o.wy *= 1 - e * .5;
    if (v < 1.6) { const y = [2 * (o.q[0] * o.q[1] - o.q[2] * o.q[3]), u, 2 * (o.q[1] * o.q[2] + o.q[0] * o.q[3])], flat = Math.hypot(y[0], y[2]) || 1, to = Math.abs(u) > .72 ? [0, Math.sign(u), 0] : [y[0] / flat, 0, y[2] / flat]; o.wx += (y[1] * to[2] - y[2] * to[1]) * 60 * dt; o.wz += (y[0] * to[1] - y[1] * to[0]) * 60 * dt; }        // it comes to lie on its side or stand
  }
  const a = Math.hypot(o.vx, o.vz), w = wall(o.x, o.z); if (w.d < o.r) { o.x += w.nx * (o.r - w.d); o.z += w.nz * (o.r - w.d); const n = o.vx * w.nx + o.vz * w.nz; if (n < 0) { o.vx -= w.nx * n * 1.3; o.vz -= w.nz * n * 1.3; } }
  if (a > .3) for (const p of people.list) { const x = o.x - p.x, z = o.z - p.z, d = Math.hypot(x, z), r = o.r + .4; if (d < r && d > .01) { o.x += x / d * (r - d); o.z += z / d * (r - d); const n = (o.vx * x + o.vz * z) / d; if (n < 0) { o.vx -= x / d * n; o.vz -= z / d * n; } } }                              // never against anybody's legs
  const [x, y, z, q] = o.q, h = dt / 2; o.q = [x + h * (o.wx * q + o.wy * z - o.wz * y), y + h * (o.wy * q + o.wz * x - o.wx * z), z + h * (o.wz * q + o.wx * y - o.wy * x), q - h * (o.wx * x + o.wy * y + o.wz * z)]; const l = Math.hypot(...o.q); o.q = o.q.map(v => v / l);
  if (o.t > 2 && a < .15 && Math.hypot(o.wx, o.wy, o.wz) < .6) o.t = 90; if (o.t > 4 && o.t < 90) o.t = 90;                                  // asleep
}
// what js/street.js has drawn there becomes one of ours at the moment the bumper reaches it
function take(car, s, c) {
  const { front, back, half } = car.size;
  for (const p of lightNear(car.x, car.z)) {
    const k = LIST.find(k => k.name === p.kin), X = p.x - car.x, Z = p.z - car.z, f = X * s - Z * c, l = X * c + Z * s; if (f > front + k.r || f < -back - k.r || Math.abs(l) > half + k.r || p.y > car.y + 1.9 || p.y < car.y - 1.2) continue;
    const o = KIN[k.id].find(o => !o.at) || KIN[k.id].reduce((a, b) => Math.hypot(a.x - car.x, a.z - car.z) > Math.hypot(b.x - car.x, b.z - car.z) ? a : b); free(o); stand(o, { k, x: p.x, y: p.y + k.half, z: p.z, q: [0, Math.sin(p.a / 2), 0, Math.cos(p.a / 2)] }); lift(p);
  }
}
export function updateProps(dt, car) {
  if (Math.hypot(car.x - mesh.position.x, car.z - mesh.position.z) > 400) { mesh.position.set(Math.round(car.x), Math.round(car.y), Math.round(car.z)); mesh.updateMatrixWorld(); }
  if ((ask -= dt) < 0) { ask = .1; gather(car); } const s = Math.sin(car.h), c = Math.cos(car.h); let any = false; if (!car.foot) take(car, s, c);
  for (const o of slots) {
    if (!o.at) continue; const d = Math.hypot(o.x - car.x, o.z - car.z); if (d < 7 && !car.foot) touch(o, car, s, c); if (o.t >= 0 && o.t < 90) tumble(o, dt, car); any = true;
    const k = o.i * 8; pose[k] = o.x - mesh.position.x; pose[k + 1] = o.y - mesh.position.y; pose[k + 2] = o.z - mesh.position.z; pose[k + 3] = smooth((FAR - d) / 9); for (let i = 0; i < 4; i++) pose[k + 4 + i] = o.q[i];
  }
  mesh.visible = any;
}
export const props = { slots, near: () => near };             // for tools/check_drive.js
