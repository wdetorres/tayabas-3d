// Coconut palms, broadleaf trees and power lines around the viewer. Positions are generated from the
// satellite land cover (trees only where the map shows trees), so they are typical, not surveyed.
import * as THREE from 'three';
import { W, height, hash, wall, coverAt, clamp } from './world.js';
import { Kit, hex } from './kit.js';
import { lit } from './light.js';
export const nature = { group: new THREE.Group(), reach: 620, focus: { value: new THREE.Vector4() }, time: { value: 0 }, dens: 18, near: false };
const C = 64, cells = new Map(); let palms, trees, bushes, poles, wires, MAX, last = '';

function palm() {
  const k = new Kit(), t = hex('#8d7f69'), f = [hex('#4f7a34'), hex('#5f8a3a'), hex('#6d9440')]; let x = 0, z = 0;
  for (let i = 0; i < 4; i++) { const r = .19 - i * .025, y = i * 2.6, X = x + .12 * (i + 1) * .8; for (let j = 0; j < 5; j++) { const a = j * 1.2566, b = (j + 1) * 1.2566, q = (cx, R, h, u) => [cx + Math.cos(u) * R, h, z + Math.sin(u) * R]; k.quad(q(x, r, y, b), q(x, r, y, a), q(X, r - .025, y + 2.6, a), q(X, r - .025, y + 2.6, b), t); } x = X; }
  const top = 10.4; for (let i = 0; i < 11; i++) { const a = i * 2.39996, dr = .3 + (i % 4) * .22, L = 3.9 - (i % 3) * .35, c = f[i % 3], q = (r, w, y) => [x + Math.cos(a) * r - Math.sin(a) * w, top + y, z + Math.sin(a) * r + Math.cos(a) * w]; const y1 = .9 - dr * .8, y2 = .4 - dr * 3.2; for (const e of [-1, 1]) { k.quad(q(0, 0, 0), q(L * .5, 0, y1), q(L * .5, .62 * e, y1 - .34), q(L * .12, .3 * e, -.02), c); k.quad(q(L * .5, 0, y1), q(L, 0, y2), q(L, .06 * e, y2 - .05), q(L * .5, .62 * e, y1 - .34), c); } }
  k.dome(x, z, top - .55, .42, .35, hex('#7f8a3c'), 6); return k.geometry();
}
function broad() {
  const k = new Kit(), g = [hex('#3f6a2f'), hex('#4c7836'), hex('#38602c')]; k.cyl(0, 0, 0, 3.4, .28, .18, hex('#6e5d49'), 6);
  for (const [i, [x, y, z, r]] of [[0, 4.6, 0, 2.7], [1.5, 3.9, .7, 1.9], [-1.4, 4.1, .5, 2], [.2, 6.1, -.4, 2], [-.3, 4, -1.6, 1.8]].entries()) { const ico = new THREE.IcosahedronGeometry(r, i ? 0 : 1).attributes.position; for (let j = 0; j < ico.count; j += 3) { const v = n => { const a = ico.getX(j + n), b = ico.getY(j + n), c = ico.getZ(j + n), s = .86 + .28 * hash(Math.round(a * 50) + i * 99, Math.round(b * 50) * 7 + Math.round(c * 50)); return [x + a * s, y + b * s * .85, z + c * s]; }; k.tri(v(0), v(1), v(2), g[i % 3]); } }
  return k.geometry();
}
function bush() { const k = new Kit(), c = [hex('#6f9a3e'), hex('#7ea548')]; for (let i = 0; i < 8; i++) { const a = i * .785, q = (r, w, y) => [Math.cos(a) * r - Math.sin(a) * w, y, Math.sin(a) * r + Math.cos(a) * w]; k.quad(q(.1, -.12, .2), q(.1, .12, .2), q(.9, .34, 2.2), q(.9, -.34, 2.2), c[i & 1]); k.quad(q(.9, -.34, 2.2), q(.9, .34, 2.2), q(1.8, .05, 1.7), q(1.8, -.05, 1.7), c[i & 1]); } return k.geometry(); }
function pole() { const k = new Kit(), g = hex('#aaa79e'); k.cyl(0, 0, -1, 8.4, .16, .1, g, 6); k.box(0, 7.7, 0, 1.7, .1, .1, 0, g); k.box(0, 6.4, .16, .4, .6, .34, 0, hex('#8b8f90')); return k.geometry(); }

function material(sway) {
  return lit(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), s => {
    s.uniforms.uF = nature.focus; s.uniforms.uT = nature.time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 tint; varying vec3 vT; uniform vec4 uF; uniform float uT;')
      .replace('#include <begin_vertex>', `vec3 o=instanceMatrix[3].xyz; float grow=1.-smoothstep(uF.w*.82,uF.w*.99,distance(o.xz,uF.xz)); float r=fract(sin(dot(o.xz,vec2(12.9,78.2)))*43758.5); vec3 transformed=position*grow; ${sway ? 'float b=position.y*.012; transformed.x+=sin(uT*1.1+o.x*.05)*b*grow; transformed.z+=cos(uT*.9+o.z*.05)*b*grow;' : ''} vT=tint*(.82+.36*r);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vT;').replace('#include <color_fragment>', 'diffuseColor.rgb=pow(vT,vec3(2.2))*.75;');
  }, 'nature' + sway);
}
function shadowMaterial() {                              // shadows shrink with the trees that cast them
  const m = new THREE.MeshDepthMaterial(); m.onBeforeCompile = s => { s.uniforms.uF = nature.focus; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uF;').replace('#include <begin_vertex>', 'vec3 transformed=position*(1.-smoothstep(uF.w*.82,uF.w*.99,distance(instanceMatrix[3].xz,uF.xz)));'); }; return m;
}
export function initNature(max) {
  MAX = max; const m = material(true), dm = shadowMaterial(), add = (g, n, mt) => { const i = new THREE.InstancedMesh(g, mt, n); i.count = 0; i.frustumCulled = false; i.castShadow = true; i.receiveShadow = false; i.customDepthMaterial = dm; nature.group.add(i);
    i.onBeforeShadow = () => { i.all = i.count; if (nature.near) i.count = Math.min(i.count, i.near); }; i.onAfterShadow = () => { i.count = i.all; }; return i; };   // driving: only the trees near the small shadow box
  palms = add(palm(), max, m); trees = add(broad(), max, m); bushes = add(bush(), max >> 1, m); poles = add(pole(), 900, material(false)); bushes.castShadow = false;
  wires = new THREE.LineSegments(new THREE.BufferGeometry(), lit(new THREE.LineBasicMaterial({ color: 0x1b1b1a, transparent: true, opacity: .6 }), null, 'wire')); wires.frustumCulled = false; nature.group.add(wires);
}
const STEP = 42;
function poleAt(o, k) { let s = k * STEP; if (s > o.len) return null; for (let i = 0, q = o.first; i + 3 < o.p.length; i += 3, q++) { const L = W.seg.len[q]; if (s <= L) { const t = s / L, dx = (o.p[i + 3] - o.p[i]) / L, dz = (o.p[i + 4] - o.p[i + 1]) / L, e = o.id & 1 ? 1 : -1, x = o.p[i] + dx * s - dz * e * (o.hw + 1.3), z = o.p[i + 1] + dz * s + dx * e * (o.hw + 1.3); return { x, z, y: height(x, z), a: Math.atan2(dx, dz) }; } s -= L; } return null; }
function plant(i, j) {
  const out = { p: [], t: [], b: [], k: [], w: [] }, S = W.seg, B = W.segB, x0 = i * C, z0 = j * C;
  const [O, E] = W.old, near = (x, z, m) => {
    const c = B.cell(x, z); if (c < 0) return true; const ex = E[0] - O[0], ez = E[1] - O[1], u = clamp(((x - O[0]) * ex + (z - O[1]) * ez) / (ex * ex + ez * ez), 0, 1); if (Math.hypot(x - O[0] - u * ex, z - O[1] - u * ez) < 7) return true;
    for (let q = B.start[c]; q < B.start[c + 1]; q++) { const s = B.items[q], o = W.ways[S.way[s]], dx = S.bx[s] - S.ax[s], dz = S.bz[s] - S.az[s], t = clamp(((x - S.ax[s]) * dx + (z - S.az[s]) * dz) / (S.len[s] ** 2), 0, 1); if (Math.hypot(x - S.ax[s] - t * dx, z - S.az[s] - t * dz) < o.hw + m) return true; } return false; };
  for (let n = 0; n < nature.dens; n++) {
    const id = Math.imul(i, 7919) + Math.imul(j, 104729), x = x0 + hash(id, n * 5 + 1) * C, z = z0 + hash(id, n * 5 + 2) * C, r = hash(id, n * 5 + 3), q = hash(id, n * 5 + 4), c = coverAt(x, z);
    if (r > [0, .95, .16, .13, .20, .03, 0][c] || near(x, z, 2.4) || wall(x, z).d < 2.6) continue; const y = height(x, z), hi = y > 620;
    const s = hi ? .8 + q * .4 : .72 + q * .55, a = q * 40, e = [x, y - .15, z, s, a]; if (!hi && r < (c === 1 ? .55 : .1)) out.p.push(e); else if (r % .1 < .025 && !hi) out.b.push(e); else out.t.push(e);
  }
  const free = p => wall(p.x, p.z).d >= .4 && !near(p.x, p.z, .6), c = B.cell(x0 + C / 2, z0 + C / 2); if (c >= 0) for (let q = B.start[c]; q < B.start[c + 1]; q++) {
    const s = B.items[q], o = W.ways[S.way[s]]; if (o.c > 6 || o.c < 1 || !o.paved || o.bridge || o.len < 60) continue;
    for (let k = Math.ceil(S.s[s] / STEP); k * STEP < S.s[s] + S.len[s]; k++) { const p = poleAt(o, k); if (!p || p.x < x0 || p.z < z0 || p.x >= x0 + C || p.z >= z0 + C || !free(p)) continue; out.k.push([p.x, p.y, p.z, 1, p.a]); const n = poleAt(o, k + 1); if (n && free(n)) for (const e of [-.8, .8]) { const ax = p.x + Math.cos(p.a) * e, az = p.z - Math.sin(p.a) * e, bx = n.x + Math.cos(n.a) * e, bz = n.z - Math.sin(n.a) * e; let P = [ax, p.y + 7.8, az]; for (let u = 1; u <= 4; u++) { const t = u / 4, Q = [ax + (bx - ax) * t, p.y + (n.y - p.y) * t + 7.8 - 2.4 * t * (1 - t), az + (bz - az) * t]; out.w.push(...P, ...Q); P = Q; } } }
  }
  return out;
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), SC = new THREE.Vector3();
export function updateNature(x, z, on, budget = 4) {
  nature.group.visible = on; if (!on) return 0; nature.focus.value.set(x, 0, z, nature.reach);
  const ci = Math.floor(x / C), cj = Math.floor(z / C), R = Math.ceil(nature.reach / C), t0 = performance.now(), list = []; let missing = 0;
  for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) if (i * i + j * j <= R * R) list.push([i * i + j * j, ci + i, cj + j]); list.sort((a, b) => a[0] - b[0]);
  const have = []; for (const [, i, j] of list) { const k = i + ',' + j; let c = cells.get(k); if (!c) { if (performance.now() - t0 > budget) { missing++; continue; } cells.set(k, c = plant(i, j)); } have.push(c); }
  const sig = ci + ',' + cj + ',' + have.length; if (sig === last) return missing; if (missing && have.length % 24 && last) return missing; last = sig;
  const fill = (mesh, key, cap) => { let n = 0, near = 0; for (const [q, c] of have.entries()) { if (q === 81) near = n; for (const e of c[key]) { if (n >= cap) break; M.compose(V.set(e[0], e[1], e[2]), Q.setFromAxisAngle(UP, e[4]), SC.setScalar(e[3])); mesh.setMatrixAt(n++, M); } } mesh.count = n; mesh.near = have.length > 81 ? near : n; mesh.instanceMatrix.needsUpdate = true; };
  fill(palms, 'p', MAX); fill(trees, 't', MAX); fill(bushes, 'b', MAX >> 1); fill(poles, 'k', 900); const w = have.flatMap(c => c.w); wires.geometry.dispose(); wires.geometry = new THREE.BufferGeometry(); wires.geometry.setAttribute('position', new THREE.Float32BufferAttribute(w, 3));
  if (cells.size > 2600) for (const k of cells.keys()) { const [i, j] = k.split(',').map(Number); if (Math.hypot(i - ci, j - cj) > R * 2) cells.delete(k); }
  return missing;
}
