// What lies on the ground near the camera: river water, boulders in the river, kerbs in the town centre, bridge meshes.
import * as THREE from 'three';
import { W, height, hash } from './world.js';
import { lit, Q } from './light.js';
import { SURF } from './surfaces.js';
import { roadAt, raised, walkOf, kerbed } from './roads.js';
import { bridgeMeshes } from './bridges.js';
import { boulders, pools } from './sights-river.js';

// ---------- water: a strip along each river, level from bank to bank; the banks cut its edge
const SQ = 800, squares = new Map(); let REACH = 1100;
let ready = false, spans, rocks, rockMat, rockAt = [1e9, 1e9], water;
export function waterMaterial(uMap) {
  const m = Q.low ? new THREE.MeshLambertMaterial({ transparent: true }) : new THREE.MeshStandardMaterial({ roughness: .07, metalness: 0, transparent: true }); if (Q.low) m.defines = { LOW: 1 };
  return lit(m, s => {
    Object.assign(s.uniforms, SURF, { uMap }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 flow; varying vec4 vF; varying vec3 vW;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF=flow; vW=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nprecision highp sampler2DArray; uniform sampler2DArray uCol,uSlope; varying vec4 vF; varying vec3 vW; uniform float uWet,uMap; vec3 gN; float gF; vec2 rip(vec2 p){ return (texture(uSlope,vec3(p,10.),.5).rg-.5)*4.; }`)
      .replace('#include <map_fragment>', `
        vec2 p=vF.xy; float t=uTime, dc=length(vW-cameraPosition), depth=vF.z, fall=vF.w, calm=1.-smoothstep(40.,260.,dc); float fast=.35+min(fall*14.,1.1);
        vec2 g=rip(vec2(p.x/7.-t*fast*.16,p.y/5.))*.55+rip(vec2(p.x/2.9-t*fast*.30,p.y/2.3+t*.02))*.40+rip(vec2(p.x/17.-t*.05,p.y/14.-t*.013))*.6; g*=mix(.03,.05+.13*smoothstep(.006,.08,fall),calm)*(1.+uWet*.8);
        float n=texture(uCol,vec3(p.x/6.-t*fast*.20,p.y/2.6,10.)).w*.7+texture(uCol,vec3(p.x/2.1-t*fast*.55,p.y/1.3,10.)).w*.3, m=texture(uCol,vec3(p.x/23.-t*.02,p.y/9.,10.)).z; gF=smoothstep(.58,1.05,n*.8+m*.2+.20*smoothstep(.02,.08,fall)+.10*smoothstep(.25,.03,depth)+.30*smoothstep(.2,.5,fall))*smoothstep(.015,.06,fall+.010*smoothstep(.2,.02,depth));
        vec3 deep=mix(vec3(.040,.040,.026),vec3(.075,.066,.042),m), shoal=vec3(.115,.094,.060); vec3 k=mix(shoal,deep,1.-exp(-max(depth,0.)*2.4)); k=mix(k,vec3(.40,.40,.36),gF*.7); k=mix(k,vec3(.045,.105,.115),uMap*.8*smoothstep(200.,600.,dc)); k*=mix(vec3(1.),vec3(.36,.50,.44),smoothstep(150.,70.,length(vW.xz-vec2(2768.,1397.)))*(1.-gF)); diffuseColor.rgb=k; diffuseColor.a=max(clamp(1.-exp(-max(depth,0.)*3.2),0.,.97)*.96+.04,gF*.8)*smoothstep(-.02,.05,depth); gN=normalize(vec3(g.x,1.,g.y)); { vec3 v=normalize(vW-cameraPosition), r=reflect(v,gN); r.y=abs(r.y)+.03; gN=normalize(normalize(r)-v); }                  // a wave never mirrors what is under the water`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.20,.10,calm),.7,gF);').replace('#include <normal_fragment_begin>', 'vec3 normal=normalize((viewMatrix*vec4(gN,0.)).xyz); vec3 nonPerturbedNormal=normal;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { vec3 v=normalize(vW-cameraPosition), r=reflect(v,gN); float n1=texture(uCol,vec3(vec2(atan(r.x,r.z)*1.7,.3),10.)).z, wall=1.-smoothstep(-.05,.85,r.y+(n1-.5)*.4); float f=.02+.98*pow(1.-max(dot(-v,gN),0.),5.);   // low on the water one sees the trees on the far bank, not the sky
          #ifndef LOW
            reflectedLight.indirectSpecular*=mix(vec3(1.),vec3(.13,.16,.09),wall*.92*(1.-smoothstep(150.,600.,length(vW-cameraPosition)))); diffuseColor.a=max(diffuseColor.a,f*smoothstep(0.,.1,vF.z));
          #else
            reflectedLight.indirectDiffuse+=f*mix(skyLight(r),vec3(.05,.07,.03)*uHz,wall*.9);
          #endif
          reflectedLight.directSpecular*=1.-.93*uMap; diffuseColor.a*=1.-uMap*smoothstep(250.,600.,dc);                                                // on the map the painted river takes over: the coarse ground there would cut the water into stripes
        }`);
  }, 'water' + (Q.low ? 'low' : ''));
}
function sortWater() {
  for (const r of W.rivers) { const q = r.p, n = q.length / 2; let s = 0; for (let i = 0; i + 1 < n; i++) { const L = Math.hypot(q[2 * i + 2] - q[2 * i], q[2 * i + 3] - q[2 * i + 1]), k = Math.floor((q[2 * i] + q[2 * i + 2]) / 2 / SQ) + ',' + Math.floor((q[2 * i + 1] + q[2 * i + 3]) / 2 / SQ); let c = squares.get(k); if (!c) { const [a, b] = k.split(',').map(Number); squares.set(k, c = { x: (a + .5) * SQ, z: (b + .5) * SQ, list: [], mesh: null }); } c.list.push([r, i, s, L]); s += L; } }
}
function buildWater(c) {
  const pos = [], flow = [], idx = [];
  for (const [r, i, s0, L] of c.list) {
    const q = r.p, n = q.length / 2, P = j => [q[2 * j], q[2 * j + 1]], dir = j => { const a = P(Math.max(j - 1, 0)), b = P(Math.min(j + 1, n - 1)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }, a = P(i), b = P(i + 1), da = dir(i), db = dir(i + 1), w = r.w[i], w1 = r.w[i + 1], big = Math.max(w, w1) > 9, m = Math.max(1, Math.ceil(L / (big ? 2.4 : 7))), A = big ? 33 : 5, fall = Math.max(0, r.y[i] - r.y[i + 1]) / (L || 1);
    for (let k = 0; k <= m; k++) {
      const t = k / m, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; let ux = da[0] + (db[0] - da[0]) * t, uz = da[1] + (db[1] - da[1]) * t; const l = Math.hypot(ux, uz) || 1; ux /= l; uz /= l; const y = r.y[i] + (r.y[i + 1] - r.y[i]) * t, v = pos.length / 3, h = w + (w1 - w) * t + 1.1;
      for (let j = 0; j < A; j++) { const o = (j / (A - 1) * 2 - 1) * h, X = x - uz * o, Z = z + ux * o; pos.push(X, y, Z); flow.push(s0 + L * t, o, y - height(X, Z), fall); if (k && j) idx.push(v + j - 1 - A, v + j - A, v + j - 1, v + j - 1, v + j - A, v + j); }
    }
  }
  for (const q of pools) if (Math.floor(q.x / SQ) * SQ + SQ / 2 === c.x && Math.floor(q.z / SQ) * SQ + SQ / 2 === c.z) { const v = pos.length / 3; pos.push(...q.pos); flow.push(...q.flow); idx.push(...q.idx.map(i => i + v)); }   // dammed water at the weirs
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('flow', new THREE.Float32BufferAttribute(flow, 4)); g.setIndex(idx); g.computeBoundingSphere(); c.mesh = new THREE.Mesh(g, water); c.mesh.receiveShadow = true; c.mesh.renderOrder = 60; c.mesh.matrixAutoUpdate = false;
}

// ---------- boulders: one shape, turned and stretched, laid along the river near the camera
let MANY = 640, NEAR = 70, SEEN = 190;                          // the nearest ones are rounder and cast a shadow
function rockShape(many, detail) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, seen = new Map();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = [x, y, z].map(v => Math.round(v * 100)).join(); let r = seen.get(k); if (r == null) { r = .84 + .16 * Math.sin(x * 2.3 + 1) * Math.cos(z * 2.9) + .10 * Math.sin(y * 4.1 + x * 3.3) + .07 * Math.cos(z * 6.1 + y * 5); seen.set(k, r); } p.setXYZ(i, x * r, y * r * .72, z * r * .88); }
  const sum = new Map(), key = i => [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 200)).join(); g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const k = key(i), s = sum.get(k) || [0, 0, 0]; s[0] += n.getX(i); s[1] += n.getY(i); s[2] += n.getZ(i); sum.set(k, s); } for (let i = 0; i < p.count; i++) { const s = sum.get(key(i)), l = Math.hypot(...s); n.setXYZ(i, s[0] / l, s[1] / l, s[2] / l); }
  g.setAttribute('level', new THREE.InstancedBufferAttribute(new Float32Array(many), 1)); const m = new THREE.InstancedMesh(g, rockMat, many); m.receiveShadow = true; m.castShadow = many === NEAR; m.count = 0; m.frustumCulled = false; return m;
}
function makeRocks() {
  rockMat = lit(Q.low ? new THREE.MeshLambertMaterial() : new THREE.MeshStandardMaterial({ roughness: 1 }), s => {
    Object.assign(s.uniforms, SURF); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float level; varying vec3 vO,vM; varying float vH,vI;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=(instanceMatrix*vec4(position,0.)).xyz; vM=normalize(mat3(instanceMatrix)*normal); vH=(instanceMatrix*vec4(position,1.)).y-level; vI=fract(instanceMatrix[3].x*.37+instanceMatrix[3].z*.71);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray; uniform sampler2DArray uCol,uSlope; uniform float uWet; varying vec3 vO,vM; varying float vH,vI; vec3 gN; float gR;')
      .replace('#include <map_fragment>', `vec3 n=normalize(vM), a=abs(n); vec3 tu=a.y>a.x&&a.y>a.z?vec3(1.,0.,0.):normalize(cross(vec3(0.,1.,0.),n)), tv=cross(n,tu); vec2 q=a.y>a.x&&a.y>a.z?vO.xz:a.x>a.z?vO.zy:vO.xy; q=q/1.7+vI*5.; vec4 c=texture(uCol,vec3(q,9.)), k=texture(uCol,vec3(q*.31,10.)); c.rgb*=c.rgb;
        vec3 b=c.rgb*mix(vec3(.42,.44,.42),vec3(.95,.90,.82),vI*vI); b=mix(b,vec3(.05,.065,.02)*(.6+c.a),smoothstep(.50,.62,k.w*.7+n.y*.2)*.7*step(.35,vI)); float wet=max(uWet,smoothstep(.32,.10,vH+(k.w-.5)*.3)); gR=mix(.82,.45,wet); diffuseColor.rgb=b*mix(1.,.46,wet); vec2 g=(texture(uSlope,vec3(q,9.)).rg-.5)*3.; gN=normalize(n+tu*g.x+tv*g.y);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;').replace('#include <normal_fragment_begin>', 'vec3 normal=normalize((viewMatrix*vec4(gN,0.)).xyz); vec3 nonPerturbedNormal=normal;');
  }, 'rock' + (Q.low ? 'low' : ''));
  rocks = NEAR ? [rockShape(NEAR, 3), rockShape(MANY - NEAR, 1)] : [rockShape(MANY, 1)];
}
const M = new THREE.Matrix4(), QT = new THREE.Quaternion(), EU = new THREE.Euler(), PO = new THREE.Vector3(), SC = new THREE.Vector3();
function layRocks(x0, z0) {
  const B = W.rvB, seen = new Set(), all = []; for (let z = z0 - SEEN; z <= z0 + SEEN; z += 60) for (let x = x0 - SEEN; x <= x0 + SEEN; x += 60) { const c = B.cell(x, z); if (c >= 0) for (let k = B.start[c]; k < B.start[c + 1]; k++) seen.add(B.items[k]); }
  for (const id of seen) {
    const r = W.rv[id], dx = r[2] - r[0], dz = r[3] - r[1], L = Math.hypot(dx, dz) || 1, big = r[4] > 4, n = Math.round(r[4] > 9 ? L * 7 : L * (big ? 1.5 : .8) * (.4 + hash(id >> 2, 3)));
    for (let i = 0; i < n; i++) { const t = hash(id, i * 5), h = hash(id, i * 5 + 1), o = (h < .5 ? -1 : 1) * r[4] * (.25 + .95 * Math.sqrt(Math.abs(h * 2 - 1))), x = r[0] + dx * t - dz / L * o, z = r[1] + dz * t + dx / L * o, d = Math.hypot(x - x0, z - z0); if (d < SEEN) { const q = hash(id, i * 5 + 2), s = (r[4] > 9 ? .34 : big ? .22 : .14) + (big ? 1.05 : .5) * q ** (r[4] > 9 ? 3 : 5) + .25 * hash(id, i * 5 + 3) ** 2; all.push([d / (s + .2), x, z, s, r[6] + (r[7] - r[6]) * t, id * 31 + i]); } }
  }
  boulders.forEach(([x, z, s, y, g], i) => { const d = Math.hypot(x - x0, z - z0); if (d < SEEN) all.push([d / (s + .2), x, z, s, y, 7e6 + i, g]); });
  // none on the road that crosses the river
  all.sort((a, b) => a[0] - b[0]); let m = 0; for (const a of all) if (m < MANY && (a[6] ??= height(a[1], a[2])) < a[4] + .5) all[m++] = a; 
  let at = 0; for (const r of rocks) { const lv = r.geometry.attributes.level, end = Math.min(m, at + r.instanceMatrix.count), from = at; for (let i = at; i < end; i++) { const [, x, z, s, y, k, g] = all[i], a = hash(k, 7), b = hash(k, 8); QT.setFromEuler(EU.set((a - .5) * .5, b * 6.28, (b - .5) * .5)); r.setMatrixAt(i - from, M.compose(PO.set(x, g + s * (.05 + .25 * a), z), QT, SC.set(s, s * (.75 + .5 * b), s * (.8 + .5 * a)))); lv.array[i - from] = y; } r.count = end - from; at = end; r.instanceMatrix.needsUpdate = true; lv.needsUpdate = true; r.visible = r.count > 0; }
}

// ---------- kerbs: along the zero line of the road distance in the town centre, a raised strip and the walk behind it
const KS = 64, kerbs = new Map(); let kerbJob = null;
function* buildKerb(c, road) {
  const n = 53, s = KS / n, x0 = c.i * KS, z0 = c.j * KS, F = [], own = o => o.bridge || o.c === 8;                          // paths and decks have no kerb
  for (let j = 0; j <= n; j++) { for (let i = 0; i <= n; i++) F.push(roadAt(W, x0 + i * s, z0 + j * s, own)); if (j % 3 === 0) yield; }
  const D = (i, j) => F[j * (n + 1) + i]?.d ?? 9, pos = [], nb = [], idx = [], put = (p, o, y, a) => { pos.push(p.x + p.nx * o, p.y + y, p.z + p.nz * o); nb.push(...a); }, spot = (x, z) => { const e = .15, a = roadAt(W, x + e, z, own)?.d ?? 9, b = roadAt(W, x - e, z, own)?.d ?? 9, f = roadAt(W, x, z + e, own)?.d ?? 9, g = roadAt(W, x, z - e, own)?.d ?? 9, l = Math.hypot(a - b, f - g) || 1; return { x, z, nx: (a - b) / l, nz: (f - g) / l, y: height(x, z) }; };
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const v = [D(i, j), D(i + 1, j), D(i + 1, j + 1), D(i, j + 1)], w = F[j * (n + 1) + i]?.way; if (!w || W.flush?.some(([x, z, r]) => Math.hypot(x0 + i * s - x, z0 + j * s - z) < r)) continue; const cut = [], C = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
      for (let e = 0; e < 4; e++) { const a = v[e], b = v[(e + 1) % 4]; if (a < 0 !== b < 0) { const t = a / (a - b), A = C[e], B = C[(e + 1) % 4]; cut.push([x0 + (A[0] + (B[0] - A[0]) * t) * s, z0 + (A[1] + (B[1] - A[1]) * t) * s]); } }
      for (let e = 0; e + 1 < cut.length; e += 2) {
        let a = spot(...cut[e]), b = spot(...cut[e + 1]); if ((b.x - a.x) * a.nz - (b.z - a.z) * a.nx > 0) [a, b] = [b, a]; const k = pos.length / 3, low = hash(Math.round(a.x / 5), Math.round(a.z / 5)) < .16 ? .035 : .13, o = roadAt(W, (a.x + b.x) / 2 + a.nx * .1, (a.z + b.z) / 2 + a.nz * .1, own), U = [0, 127, 0, 126]; if (!o || !raised(o.edge)) continue; const wide = walkOf(o.edge);                     // 126 tells the shader that this is the kerb itself
        for (const p of [a, b]) { const f = [p.nx * -100, 70, p.nz * -100, 126], g = [p.nx * 100, 70, p.nz * 100, 126]; put(p, 0, -.06, f); put(p, .012, low - .012, f); put(p, .03, low, U); put(p, wide - .01, low - .01, U); put(p, wide, low - .02, g); put(p, wide + .01, -.3, g); }
        for (let q = 0; q < 5; q++) idx.push(k + q, k + 6 + q, k + q + 1, k + q + 1, k + 6 + q, k + 7 + q);
      }
    }
    if (j % 3 === 0) yield;
  }
  if (idx.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('nb', new THREE.BufferAttribute(new Int8Array(nb.map(v => Math.round(v))), 4, true)); g.setIndex(idx); g.computeBoundingSphere(); c.mesh = new THREE.Mesh(g, road); c.mesh.receiveShadow = true; c.mesh.matrixAutoUpdate = false; c.mesh.renderOrder = 4; }
  c.done = true;
}

// once per frame; returns how much is still to be built
export function updateExtras(terrain, cam, frame, budget) {
  if (!ready) { ready = true; if (Q.low) [MANY, NEAR, SEEN, REACH] = [120, 0, 70, 900]; water = waterMaterial(terrain.map); sortWater(); makeRocks(); spans = bridgeMeshes(terrain.mat); terrain.group.add(...rocks, ...spans); }
  const t0 = performance.now(), left = () => performance.now() - t0 < budget; let todo = 0;
  for (const m of spans) { const s = m.userData.at; m.visible = !s || Math.hypot(s.x - cam.x, s.z - cam.z) < REACH + s.r && cam.y - s.y < 900; }
  for (const c of squares.values()) { const d = Math.hypot(c.x - cam.x, c.z - cam.z, cam.y * .5) - SQ * .7; if (d < REACH) { if (c.mesh) c.mesh.visible = true; else if (left()) { buildWater(c); terrain.group.add(c.mesh); } else todo++; } else if (c.mesh) { c.mesh.visible = false; if (d > REACH * 2) { terrain.group.remove(c.mesh); c.mesh.geometry.dispose(); c.mesh = null; } } }
  if (Math.hypot(cam.x - rockAt[0], cam.z - rockAt[1]) > 25) { rockAt = [cam.x, cam.z]; layRocks(cam.x, cam.z); }
  if (!Q.low) {
    const near = cam.y < 420 && kerbed(cam.x, cam.z, 1100), i0 = Math.floor(cam.x / KS), j0 = Math.floor(cam.z / KS); if (kerbJob) { while (left()) if (kerbJob.next().done) { if (kerbJob.c.mesh) terrain.group.add(kerbJob.c.mesh); kerbJob = null; break; } }
    for (const [k, c] of kerbs) if (c.mesh) { const d = Math.max(Math.abs(c.i - i0), Math.abs(c.j - j0)); c.mesh.visible = near && d < 3; if (d > 7) { terrain.group.remove(c.mesh); c.mesh.geometry.dispose(); kerbs.delete(k); } }
    if (near) for (let r = 0; r < 3; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const k = (i0 + i) + ',' + (j0 + j); if (!kerbs.has(k)) { todo++; if (!kerbJob) { const c = { i: i0 + i, j: j0 + j }; kerbs.set(k, c); kerbJob = buildKerb(c, terrain.mat); kerbJob.c = c; } } }
  }
  return todo + (kerbJob ? 1 : 0);
}
