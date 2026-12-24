// The jeepney: how it looks, how it moves, and where its camera sits.
import * as THREE from 'three';
import { W, surface, height, nearestRoad, wall, clamp, smooth, PATH } from './world.js';
import { Kit, hex, GLASS } from './kit.js';
export const car = { x: 0, z: 0, y: 0, h: 0, vx: 0, vz: 0, vy: 0, steer: 0, pitch: 0, roll: 0, speed: 0, road: null, on: false, bump: 0, body: null, wheels: [], travelled: 0 };
export const input = { up: 0, down: 0, left: 0, right: 0, hand: 0 };

export function buildCar(mat) {
  const k = new Kit(), red = hex('#c7372b'), st = hex('#d5d9da'), yl = hex('#f0bd3a'), bl = hex('#2b5f97'), dk = hex('#26272a'), wh = hex('#f4f1e8'), gl = GLASS;
  const b = (x, y, z, w, h, d, c, t) => k.box(x, y, z, w, h, d, 0, c, t);
  b(0, .55, .55, 1.86, .35, 5.2, dk); b(0, .8, 1.05, 1.96, .82, 3.9, red); b(0, .98, 1.05, 2, .1, 3.92, yl); b(0, 1.3, 1.05, 2, .07, 3.92, st); b(0, 1.42, 1.05, 1.99, .07, 3.92, bl);     // body and stripes
  b(0, 2.28, .72, 2.06, .1, 4.7, st); b(0, 2.38, .72, 1.8, .07, 4.3, red); for (const e of [-.86, .86]) { b(e, 2.45, 1.1, .05, .2, 3.3, st); for (let i = 0; i < 6; i++) b(e * 1.1, 1.62, -.8 + i * .72, .07, .68, .07, st); b(e, 1.62, 1.05, .03, .13, 3.7, st); }
  b(0, 1.62, -1.02, 1.8, .66, .06, dk, gl); b(0, 1.55, -.98, 1.9, .07, .1, st); b(0, 2.2, -1.22, 2.04, .32, .5, yl); b(0, 2.26, -1.49, 1.7, .2, .04, red); b(0, 1.58, 3, 1.3, .06, .06, st);
  b(0, .74, -1.78, 1.36, .82, 1.5, red); b(0, 1.56, -1.78, 1.2, .06, 1.46, st); b(0, .78, -2.56, 1.24, .74, .1, st); for (let i = 0; i < 6; i++) b(-.46 + i * .184, .84, -2.63, .07, .6, .05, dk);  // bonnet and grille
  for (const e of [-1, 1]) { b(e * .84, .78, -1.92, .36, .34, 1.35, st); k.cyl(e * .74, -2.42, 1.14, 1.42, .16, .16, wh, 10); b(e * .74, 1.2, -2.6, .2, .18, .05, yl); b(e * 1.08, 1.72, -1.1, .14, .24, .05, st); b(e * .8, .86, 3.01, .22, .16, .04, hex('#e33a2c')); }
  b(0, .5, -2.72, 1.96, .17, .12, st); b(0, .48, 3.12, 1.9, .15, .14, st); b(0, 1.65, -2.38, .07, .13, .24, st); b(0, 1.615, 1.1, 1.84, .02, 3.6, dk); b(0, 2.02, 3.02, 1.9, .26, .06, yl); b(0, 2.08, 3.06, 1.5, .14, .03, red); b(0, 1.02, 3.02, .74, .62, .05, dk);
  const g = new THREE.Group(); g.rotation.order = 'YXZ'; g.add(k.mesh(mat)); car.wheels = [];
  for (const [x, z] of [[-.86, -1.95], [.86, -1.95], [-.88, 2.05], [.88, 2.05]]) { const w = new Kit(); w.cyl(0, 0, -.14, .14, .43, .43, dk, 16); w.cyl(0, 0, -.16, .16, .22, .22, st, 10); w.box(0, -.17, 0, .5, .34, .06, 0, dk); const m = w.mesh(mat), h = new THREE.Group(), s = new THREE.Group(); m.rotation.z = Math.PI / 2; s.add(m); h.add(s); h.position.set(x, .43, z); g.add(h); car.wheels.push({ hub: h, spin: s, x, z, front: z < 0 }); }
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 6.9), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, vertexShader: 'varying vec2 q; void main(){ q=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 q; void main(){ vec2 e=smoothstep(1.,.45,abs(q)); gl_FragColor=vec4(0.,0.,0.,.72*e.x*e.y); }' }));   // soft dark patch where the sky cannot reach under the body
  pool.rotation.x = -Math.PI / 2; pool.position.set(0, .035, .2); g.add(pool); car.body = g; return g;
}
export function place(x, z, want) {                     // park on the nearest street, right-hand side, facing along it
  const r = nearestRoad(x, z, 70, 7) || nearestRoad(x, z, 3000, 7); if (!r) return false; let { dx, dz } = r; if (r.way.one === -1 || (r.way.one !== 1 && want != null && dx * Math.sin(want) - dz * Math.cos(want) < 0)) { dx = -dx; dz = -dz; }
  const o = r.way.one ? 0 : Math.min(r.way.hw * .5, 1.9); car.x = r.x - dz * o; car.z = r.z + dx * o; if (wall(car.x, car.z).d < 1.3) { car.x = r.x; car.z = r.z; }
  car.h = Math.atan2(dx, -dz); car.vx = car.vz = car.vy = car.steer = car.pitch = car.roll = 0; car.y = surface(car.x, car.z); car.road = r; view.fresh = true; sync(0); return true;
}
function step(dt) {
  const s = Math.sin(car.h), c = Math.cos(car.h), fx = s, fz = -c, rx = c, rz = s; let vl = car.vx * fx + car.vz * fz, vs = car.vx * rx + car.vz * rz;
  const hw = car.road ? car.road.way.hw : 0, off = car.road ? smooth((car.road.d - hw - .4) / 2.5) : 1, gas = input.up - input.down;
  if (gas > 0) vl += (vl < -.3 ? 10 : 5.6 * (1 - Math.min(1, vl / 28) ** 2)) * gas * (1 - off * .35) * dt; else if (gas < 0) vl += (vl > .3 ? -10.5 : vl > -6 ? -3.6 : 0) * -gas * dt;
  vl -= Math.sign(vl) * Math.min(Math.abs(vl), (.35 + .0016 * vl * vl + off * (1.2 + Math.abs(vl) * .32) + (input.hand ? 7 : 0) + (gas ? 0 : .55)) * dt); vl -= 9.8 * Math.sin(car.pitch) * .55 * dt; if (!gas && Math.abs(vl) < .35) vl = 0;
  vs *= Math.exp(-(input.hand ? 1.7 : off > .5 ? 4.5 : 9) * dt);
  const lim = .66 / (1 + Math.abs(vl) * .155), want = (input.right - input.left) * lim; car.steer += clamp(want - car.steer, -(want ? 1.5 : 2.6) * dt, (want ? 1.5 : 2.6) * dt); car.h += vl * Math.tan(car.steer) / 4 * dt * (input.hand ? 1.35 : 1);
  const S = Math.sin(car.h), K = Math.cos(car.h); car.vx = S * vl + K * vs; car.vz = -K * vl + S * vs; const X = car.x + car.vx * dt, Z = car.z + car.vz * dt; car.x = clamp(X, W.x0 + 40, W.x1 - 40); car.z = clamp(Z, W.z0 + 40, W.z1 - 40); if (car.x !== X) car.vx = 0; if (car.z !== Z) car.vz = 0;
  for (const e of [-1.75, .1, 1.95]) {                  // three circles along the body against every wall
const q = wall(car.x + S * e, car.z - K * e); if (q.d >= 1.02) continue; const push = Math.min(1.02 - q.d, .4), n = car.vx * q.nx + car.vz * q.nz; car.x += q.nx * push; car.z += q.nz * push;
    if (n < 0) { car.vx -= n * 1.12 * q.nx; car.vz -= n * 1.12 * q.nz; if (n < -2) car.bump = Math.min(1, -n / 9); }
    const way = e < 0 ? -1 : 1, into = -way * (S * q.nx - K * q.nz), side = K * q.nx + S * q.nz; if (way * gas > 0 && into > 0) car.h += way * Math.sign(Math.abs(side) > .08 ? side : car.steer || 1) * into * 1.7 * dt;   // swing the nose along the wall so nobody gets wedged
  }
  rails();
  const g = surface(car.x, car.z, car.y + 1.2); if (car.y > g + .25) { car.vy -= 9.8 * dt; car.y = Math.max(g, car.y + car.vy * dt); } else { const y0 = car.y; car.y += (g - car.y) * (1 - Math.exp(-26 * dt)); if (car.y < g - .35) car.y = g - .35; car.vy = clamp((car.y - y0) / dt, -12, 3); }
}
function rails() {                                      // parapets keep the jeepney on a bridge deck
  const B = W.segB, S = W.seg, c = B.cell(car.x, car.z); if (c < 0) return;
  for (let k = B.start[c]; k < B.start[c + 1]; k++) { const i = B.items[k], o = W.ways[S.way[i]]; if (!o.bridge || o.c === PATH) continue; const L = S.len[i], dx = (S.bx[i] - S.ax[i]) / L, dz = (S.bz[i] - S.az[i]) / L, u = (car.x - S.ax[i]) * dx + (car.z - S.az[i]) * dz; if (u < 0 || u > L) continue; const o2 = (car.x - S.ax[i]) * -dz + (car.z - S.az[i]) * dx, m = o.hw - .85, y = S.ay[i] + (S.by[i] - S.ay[i]) * u / L; if (Math.abs(o2) < m || Math.abs(o2) > o.hw + .6 || Math.abs(car.y - y) > 1.6) continue; const e = Math.sign(o2), p = Math.abs(o2) - m; car.x += dz * e * p; car.z -= dx * e * p; const v = car.vx * -dz * e + car.vz * dx * e; if (v > 0) { car.vx += dz * e * v; car.vz -= dx * e * v; if (v > 1.5) car.bump = .3; } }
}
let tick = 0;                                           // equal steps that fill the frame exactly, so motion is even on any screen
export function drive(dt) { const n = Math.ceil(dt * 120); for (let i = 0; i < n; i++) { if (tick++ % 6 === 0) car.road = nearestRoad(car.x, car.z, 26, 7); step(dt / n); } sync(dt); }
function sync(dt) {
  const s = Math.sin(car.h), c = Math.cos(car.h), Y = (f, r) => surface(car.x + s * f + c * r, car.z - c * f + s * r, car.y + 1.2), a = Y(1.95, -.8), b = Y(1.95, .8), d = Y(-2.05, -.8), e = Y(-2.05, .8), q = dt ? 1 - Math.exp(-14 * dt) : 1;
  car.pitch += (Math.atan2((a + b - d - e) / 2, 4) - car.pitch) * q; car.roll += (Math.atan2((b + e - a - d) / 2, 1.6) - car.roll) * q; const vl = car.vx * s - car.vz * c, lean = clamp(car.steer * vl * .035, -.06, .06); car.speed = vl; car.travelled += Math.abs(vl) * dt; car.bump *= Math.exp(-6 * dt);
  const g = car.body; g.position.set(car.x, car.y + .02 + Math.sin(performance.now() * .05) * car.bump * .06, car.z); g.rotation.set(car.pitch, -car.h, car.roll + lean); for (const w of car.wheels) { w.spin.rotation.x -= vl * dt / .43; if (w.front) w.hub.rotation.y = -car.steer; }
}
// ---------- cameras
export const view = { mode: 0, yaw: 0, tilt: 0, fresh: true, p: new THREE.Vector3(), look: new THREE.Vector3(), idle: 9, h: 0 }; export const VIEWS = ['Behind', 'Driver', 'High'];
const still = matchMedia('(prefers-reduced-motion: reduce)'); let was = 0, brake = 0, shake = 0;
export function follow(cam, dt) {
  view.idle += dt; if (view.idle > 1.6 && Math.abs(car.speed) > 2) { view.yaw *= Math.exp(-3 * dt); view.tilt *= Math.exp(-3 * dt); } if (view.fresh) { view.h = car.h; was = car.speed; brake = 0; } let dh = car.h - view.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); view.h += dh * (view.fresh ? 1 : 1 - Math.exp(-dt / .25));
  const a = view.h + view.yaw, s = Math.sin(a), c = Math.cos(a), k = Math.min(1, Math.abs(car.speed) / 27.8), ease = t => view.fresh ? 1 : 1 - Math.exp(-dt / t); if (dt > 0) brake += (clamp((was - car.speed) / dt, -6, 11) - brake) * ease(.18); was = car.speed; let wide = 72 + 6 * k;
  if (view.mode === 1) { const S = Math.sin(car.h), K = Math.cos(car.h); view.p.set(car.x + S * 1.12 - K * .36, car.y + 1.9, car.z - K * 1.12 - S * .36); const A = car.h + view.yaw; view.look.set(view.p.x + Math.sin(A) * 20, view.p.y + Math.sin(car.pitch - view.tilt) * 20 - .8, view.p.z - Math.cos(A) * 20); wide = 75; }
  else {
    const high = view.mode === 2, D = high ? 34 : 9.4 + 1.8 * k, H = high ? 30 : 3.25 + .3 * k + view.tilt * 8; let d = D; if (!high) while (d > 5 && wall(car.x - s * d, car.z + c * d).d < .5) d -= .4;
    const x = car.x - s * d, z = car.z + c * d, y = Math.max(car.y + H, surface(x, z, car.y + H) + 1.1), q = ease(high ? .05 : .045); view.p.x += (x - view.p.x) * q; view.p.z += (z - view.p.z) * q; view.p.y += (y - view.p.y) * ease(.12); const l = high ? 14 : 9; view.look.set(car.x + s * l, car.y + (high ? 0 : 1.45) + Math.sin(car.pitch) * 5, car.z - c * l);
  }
  cam.position.copy(view.p); cam.lookAt(view.look); cam.rotateX(-brake * .0019);
  if (!still.matches && view.mode < 2) { shake += dt * (6 + k * 26); const w = (.0009 * k + car.bump * .006); cam.rotateX(Math.sin(shake * 1.7) * w); cam.rotateZ(Math.sin(shake * 1.13 + 2) * w * .7); }
  view.fresh = false; const fov = Math.min(62, 2 * Math.atan(Math.tan(wide * Math.PI / 360) / cam.aspect) * 180 / Math.PI), near = view.mode === 1 ? .2 : 1; if (Math.abs(cam.fov - fov) > .02 || cam.near !== near || cam.far !== 32000) { cam.fov = fov; cam.near = near; cam.far = 32000; cam.updateProjectionMatrix(); }
}
