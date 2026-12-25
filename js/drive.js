// How the jeepney moves and where its camera sits: 3.4 tonnes on springs, four tyres with limited grip, a real gearbox.
import * as THREE from 'three';
import { W, surface, coverAt, nearestRoad, wall, clamp, smooth, PATH } from './world.js';
import { AIR } from './light.js';
import { BODY, makeJeepney, makePuffs, puff, stepPuffs } from './jeepney.js';
export const car = { x: 0, z: 0, y: 0, h: 0, vx: 0, vz: 0, vy: 0, w: 0, steer: 0, pitch: 0, roll: 0, wp: 0, wr: 0, speed: 0, road: null, bump: 0, body: null, travelled: 0, rpm: 700, gear: 1, load: 0, slip: 0, shift: 0, air: 0, brake: false };
export const input = { up: 0, down: 0, left: 0, right: 0, hand: 0 };
let J, pool;

export function buildCar() {
  J = makeJeepney(); const g = new THREE.Group(); g.rotation.order = 'YXZ'; g.add(J.group);
  pool = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 9.6), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, vertexShader: 'varying vec2 q; void main(){ q=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 q; vec2 hid(vec2 p,vec2 w,float h){ vec2 a=w-p, b=w+p; return .5*(a/sqrt(a*a+h*h)+b/sqrt(b*b+h*h)); } void main(){ vec2 b=hid(q,vec2(.92,3.35),.36), t=hid(abs(q-vec2(0.,.7))-vec2(.75,1.95),vec2(.11,.17),.07), e=smoothstep(vec2(2.2,4.8),vec2(1.3,4.),abs(q)); gl_FragColor=vec4(0.,0.,0.,(1.-(1.-b.x*b.y)*(1.-.95*t.x*t.y))*e.x*e.y); }' }));   // how much sky the floor hides from each spot of road, and the tyres right beside them
  pool.rotation.x = -Math.PI / 2; g.add(pool, makePuffs()); car.body = g; return g;
}

// ---------- numbers: mass and size, springs, engine, grip
const M = 3400, IZ = 13900, IP = 14000, IR = 2300, HCG = 1, A = BODY.af, B = BODY.ar, TW = BODY.tw, SB = .6, RW = BODY.rw, G = 9.81, TRAVEL = .11;                                   // SB: half spring base, leaf springs sit inside the wheels
const TORQUE = [[600, 130], [1200, 175], [2000, 200], [2800, 190], [3500, 165], [3900, 0]], BOOST = 1.95, GEARS = [5, 2.9, 1.75, 1.12, .82], BACK = 4.9, FINAL = 4.3;
const GRIP = { asphalt: .92, concrete: .95, dirt: .62, gravel: .55, grass: .48 }, WET = { asphalt: .8, concrete: .82, dirt: .68, gravel: .86, grass: .7 }, ROUGH = { asphalt: .004, concrete: .007, dirt: .022, gravel: .028, grass: .028 }, LOOSE = { asphalt: 0, concrete: 0, dirt: .35, gravel: .5, grass: 1 };
const spring = (m, f) => { const k = m * (2 * Math.PI * f) ** 2; return [k, .76 * Math.sqrt(k * m), m * G / k]; }, FRONT = spring(M * B / (A + B) / 2, 1.55), REAR = spring(M * A / (A + B) / 2, 1.75);     // stiffness, damping, how far it sags at rest
const WHEELS = [[A, -1, ...FRONT], [A, 1, ...FRONT], [-B, -1, ...REAR], [-B, 1, ...REAR]], HUBS = [1.2, -2.2], PROBES = [...[1.85, 1.05, .25, -.6, -1.45, -2.3, -3.05].map(e => [e, 0, .9]), ...[2.5, -3.7].flatMap(e => [-.62, -.21, .21, .62].map(u => [e, u, .36]))].map(([e, u, R]) => { const hub = e < -1 ? 1 : 0; return [e, u, R, hub, Math.hypot(e - HUBS[hub], u) + R + .15]; });                             // circles along the body against walls: forward, right, radius
const bumps = (x, z) => Math.sin(x * 3.1 + Math.sin(z * 1.7) * 1.3) * Math.sin(z * 2.7 + Math.sin(x * 1.3) * 1.1), torque = r => { for (let i = 1; i < TORQUE.length; i++) if (r < TORQUE[i][0]) { const [a, b] = TORQUE[i - 1], [c, d] = TORQUE[i]; return b + (d - b) * clamp((r - a) / (c - a), 0, 1); } return 0; };
const squash = [0, 0, 0, 0], ground = [0, 0, 0, 0]; const pad = { steer: 0, gas: 0, hand: 0 }; let fresh = true, under = 'asphalt';

export function place(x, z, want) {                     // park on the nearest street, right-hand side, facing along it
  const r = nearestRoad(x, z, 70, 7) || nearestRoad(x, z, 3000, 7); if (!r) return false; let { dx, dz } = r; if (r.way.one === -1 || (r.way.one !== 1 && want != null && dx * Math.sin(want) - dz * Math.cos(want) < 0)) { dx = -dx; dz = -dz; }
  const o = r.way.one ? 0 : Math.min(r.way.hw * .5, 1.9); car.x = r.x - dz * o; car.z = r.z + dx * o; if (wall(car.x, car.z).d < 1.3) { car.x = r.x; car.z = r.z; }
  Object.assign(car, { h: Math.atan2(dx, -dz), road: r, vx: 0, vz: 0, vy: 0, w: 0, steer: 0, wp: 0, wr: 0, gear: 1, rpm: 700, shift: 0, air: 0, y: surface(car.x, car.z) }); fresh = true; look();
  car.pitch = (ground[0] + ground[1] - ground[2] - ground[3]) / 2 / (A + B); car.roll = (ground[1] + ground[3] - ground[0] - ground[2]) / 4 / TW; car.y = ((ground[0] + ground[1]) * B + (ground[2] + ground[3]) * A) / 2 / (A + B); view.fresh = true; sync(0); return true;
}
function look(rough = 0) { const s = Math.sin(car.h), c = Math.cos(car.h); WHEELS.forEach(([f, e], i) => { const x = car.x + s * f + c * e * TW, z = car.z - c * f + s * e * TW; ground[i] = surface(x, z, car.y + 1.2) + (rough ? rough * bumps(x, z) : 0); }); }
function kind() { const r = car.road; if (r && r.d < r.way.hw + .5) return r.way.paved ? r.way.c < 3 ? 'asphalt' : 'concrete' : 'dirt'; return r && r.d < r.way.hw + 1.3 ? 'gravel' : 'grass'; }

function step(dt) {
  const s = Math.sin(car.h), c = Math.cos(car.h); let vl = car.vx * s - car.vz * c, vs = car.vx * c + car.vz * s; const fast = Math.abs(vl), wet = AIR.uWet.value, grip = GRIP[under] * (1 - (1 - WET[under]) * wet);
  // springs: each wheel looks at the ground under it
  look(fast > .5 ? ROUGH[under] : 0); let F = 0, turnP = 0, turnR = 0; const N = [0, 0, 0, 0];
  for (let i = 0; i < 4; i++) {
    const [f, e, k, damp, rest] = WHEELS[i], x = rest + ground[i] - (car.y + car.pitch * f + car.roll * e * TW), v = fresh ? 0 : clamp((x - squash[i]) / dt, -2.5, 2.5); squash[i] = x;
    N[i] = x > 0 ? clamp(k * x + damp * v + (x > rest + TRAVEL ? k * 5 * (x - rest - TRAVEL) : 0), 0, M * G * 1.2) : 0; F += N[i]; turnP += N[i] * f; turnR += N[i] * e * SB;
  }
  fresh = false; const down = F > M * G * .12; car.air = down ? 0 : car.air + dt;
  // steering: full lock when slow, only what the tyres can use when fast
  const hand = input.hand || pad.hand, dir = clamp(input.right - input.left + pad.steer, -1, 1), lim = Math.min(.66, (Math.atan((A + B) * grip * G * .95 / Math.max(vl * vl, 1)) + .035) * (hand ? 1.6 : 1)), want = dir * lim, rate = (dir && Math.sign(want) === Math.sign(car.steer || want) ? 1.9 : 3.6) / (1 + fast * .035); car.steer += clamp(want - car.steer, -rate * dt, rate * dt);
  // engine and gearbox
  const gas = clamp(input.up - input.down + pad.gas, -1, 1), reverse = vl < .4 && gas < 0 || vl < -.3 && gas <= 0, ratio = (reverse ? BACK : GEARS[car.gear - 1]) * FINAL, wr = fast / RW * ratio * 9.549;
  if (car.shift > 0) car.shift -= dt; else if (!reverse) { if (wr > 3100 && car.gear < 5 && gas > 0) { car.gear++; car.shift = .28; } else if (wr < 1450 && car.gear > 1) { car.gear--; car.shift = .18; } }
  const braking = gas < 0 && vl > .4 || gas > 0 && vl < -.4, pull = braking ? 0 : Math.abs(gas); car.brake = braking || !!hand; car.load += (pull * (car.shift > 0 ? .1 : 1) - car.load) * (1 - Math.exp(-9 * dt));
  const spin = Math.max(wr, 700 + pull * 900); car.rpm += (clamp(car.shift > 0 ? spin * .86 : spin, 650, 3950) - car.rpm) * (1 - Math.exp(-14 * dt));
  let push = pull && car.shift <= 0 ? torque(Math.max(car.rpm, 900)) * BOOST * ratio * .88 / RW * pull * (reverse ? -1 : 1) : 0; if (reverse && vl < -5.5) push = 0; if (!pull && fast > 1) push = -Math.sign(vl) * M * .45;
  // tyres: sideways force grows with the slip angle, then lets go; what pulls or brakes is missing for turning
  const along = [0, 0], across = [0, 0], cs = Math.cos(car.steer), sn = Math.sin(car.steer); let slip = 0;
  for (let a = 0; a < 2; a++) {
    const f = a ? -B : A, load = a ? N[2] + N[3] : N[0] + N[1], vy = vs + car.w * f, u = a ? vl : vl * cs + vy * sn, v = a ? vy : vy * cs - vl * sn, cap = grip * load * (a ? 1.06 : 1); let X = a ? push : 0; if (braking) X -= Math.sign(vl) * M * 8.2 * Math.abs(gas) * (a ? .42 : .58);
    const lock = a && hand && fast > .2; if (lock) X = -Math.sign(vl) * cap * .75; const crawl = a && pull ? (1 - smooth((fast - 2) / 4)) * M * G * .62 : 0, most = Math.max(cap, crawl), lost = Math.abs(X) > most; X = clamp(X, -most, most);            // crawl: help out of ditches at walking pace
    const angle = Math.atan2(v, Math.max(Math.abs(u), 1.2)), stop = M * (a ? A : B) / (A + B) * Math.abs(v) / dt * .35, Y = clamp(-cap * Math.sin(1.35 * Math.atan(8 * angle)) * Math.sqrt(Math.max(1 - (X / (cap || 1)) ** 2, .12)) * (lock ? .36 : 1), -stop, stop);   // never more than stops the slide: no jitter when slow
    slip = Math.max(slip, Math.abs(v) > .8 ? Math.min(1, Math.abs(angle) / .2) : 0, lost || lock && fast > 1 ? 1 : 0); along[a] = a ? X : X * cs - Y * sn; across[a] = a ? Y : Y * cs + X * sn;
  }
  car.slip += (slip - car.slip) * (1 - Math.exp(-12 * dt)); const slopeP = (ground[0] + ground[1] - ground[2] - ground[3]) / 2 / (A + B), slopeR = (ground[1] + ground[3] - ground[0] - ground[2]) / 4 / TW, off = LOOSE[under], ax = (along[0] + along[1]) / M, ay = (across[0] + across[1]) / M;
  vl += (ax - (down ? G * slopeP * .6 : 0)) * dt; vl -= Math.sign(vl) * Math.min(Math.abs(vl), (down ? .14 + off * (.6 + fast * .12) + 5.9e-4 * vl * vl : 0) * dt); vs += (ay - (down ? G * slopeR * .35 : 0)) * dt; car.w = (car.w + (A * across[0] - B * across[1]) / IZ * dt) * Math.exp(-(down ? .9 : .1) * dt);
  if (!gas && Math.abs(vl) < .35) { vl = 0; vs *= Math.exp(-20 * dt); car.w *= Math.exp(-20 * dt); } if (hand && !gas && Math.abs(vl) < .4) vl = 0; car.h += car.w * dt;
  const S = Math.sin(car.h), K = Math.cos(car.h); car.vx = S * vl + K * vs; car.vz = -K * vl + S * vs; const X = car.x + car.vx * dt, Z = car.z + car.vz * dt; car.x = clamp(X, W.x0 + 40, W.x1 - 40); car.z = clamp(Z, W.z0 + 40, W.z1 - 40); if (car.x !== X) car.vx = 0; if (car.z !== Z) car.vz = 0;
  // the body rides on the springs
  car.vy += (F / M - G) * dt; car.y += car.vy * dt; car.wp = (car.wp + (turnP + M * ax * HCG) / IP * dt) * Math.exp(-1.2 * dt); car.pitch += car.wp * dt; car.wr = (car.wr + (turnR + M * ay * (HCG - .35)) / IR * dt) * Math.exp(-2 * dt); car.roll += car.wr * dt;
  if (Math.abs(car.pitch - slopeP) > .16) { car.pitch = slopeP + clamp(car.pitch - slopeP, -.16, .16); car.wp = 0; } if (Math.abs(car.roll - slopeR) > .13) { car.roll = slopeR + clamp(car.roll - slopeR, -.13, .13); car.wr = 0; }
  const room = HUBS.map(e => Math.min(3, wall(car.x + S * e, car.z - K * e).d));                                       // 3 m is as far as wall() is sure about
  for (const [e, u, R, hub, reach] of PROBES) {         // walls stop, turn and scrape the body
    if (room[hub] > reach) continue; const q = wall(car.x + S * e + K * u, car.z - K * e + S * u); if (q.d >= R) continue; const out = Math.min(R - q.d, .4), arm = e * (K * q.nx + S * q.nz) + u * (K * q.nz - S * q.nx), n = car.vx * q.nx + car.vz * q.nz + car.w * arm, part = Math.abs(e) > 2.4 ? 1 / (1 + arm * arm * M / IZ) : 1; car.x += q.nx * out * part; car.z += q.nz * out * part; if (part < 1) car.h += out * part * arm * M / IZ;
    if (n < 0) { const j = -n * 1.12 / (1 + arm * arm * M / IZ); car.vx += j * q.nx; car.vz += j * q.nz; car.w += j * arm * M / IZ; if (n < -1.5) car.bump = Math.max(car.bump, Math.min(1, -n / 9)); }
    const way = e < 0 ? -1 : 1, into = -way * (S * q.nx - K * q.nz), side = K * q.nx + S * q.nz; if (way * gas > 0 && into > 0 && fast < 4) car.h += way * Math.sign(Math.abs(side) > .08 ? side : car.steer || 1) * into * 1.7 * dt;   // swing the nose along the wall so nobody gets wedged
  }
  rails(); const low = surface(car.x, car.z, car.y + 1.2) - .16; if (car.y < low) { car.y = low; if (car.vy < 0) car.vy = 0; }
}
function rails() {                                      // parapets keep the jeepney on a bridge deck
  const B = W.segB, S = W.seg, c = B.cell(car.x, car.z); if (c < 0) return;
  for (let k = B.start[c]; k < B.start[c + 1]; k++) { const i = B.items[k], o = W.ways[S.way[i]]; if (!o.bridge || o.c === PATH) continue; const L = S.len[i], dx = (S.bx[i] - S.ax[i]) / L, dz = (S.bz[i] - S.az[i]) / L, u = (car.x - S.ax[i]) * dx + (car.z - S.az[i]) * dz; if (u < 0 || u > L) continue; const o2 = (car.x - S.ax[i]) * -dz + (car.z - S.az[i]) * dx, m = o.hw - .85, y = S.ay[i] + (S.by[i] - S.ay[i]) * u / L; if (Math.abs(o2) < m || Math.abs(o2) > o.hw + .6 || Math.abs(car.y - y) > 1.6) continue; const e = Math.sign(o2), p = Math.abs(o2) - m; car.x += dz * e * p; car.z -= dx * e * p; const v = car.vx * -dz * e + car.vz * dx * e; if (v > 0) { car.vx += dz * e * v; car.vz -= dx * e * v; if (v > 1.5) car.bump = .3; } }
}
function gamepad() { try { const p = [...navigator.getGamepads()].find(q => q?.connected), a = p ? p.axes[0] : 0; pad.steer = Math.abs(a) < .12 ? 0 : Math.sign(a) * ((Math.abs(a) - .12) / .88) ** 1.6; pad.gas = p ? p.buttons[7].value - p.buttons[6].value : 0; pad.hand = p?.buttons[0].pressed ? 1 : 0; } catch { pad.steer = pad.gas = pad.hand = 0; } }   // some pages may not use controllers
let tick = 0;                                           // equal steps that fill the frame exactly, so motion is even on any screen
export function drive(dt) { gamepad(); const n = Math.ceil(dt * 120); for (let i = 0; i < n; i++) { if (tick++ % 6 === 0) { car.road = nearestRoad(car.x, car.z, 26, 7); under = kind(); } step(dt / n); } car.speed = car.vx * Math.sin(car.h) - car.vz * Math.cos(car.h); car.travelled += Math.abs(car.speed) * dt; car.bump *= Math.exp(-6 * dt); if (J) sync(dt); }

// ---------- the drawn vehicle: body on its springs, wheels on the road, lamps, dust
let dust = 0, smoke = 0, seen = 0, wipe = 0; const near = [6, 6, 0];
function sync(dt) {
  const s = Math.sin(car.h), c = Math.cos(car.h), g = car.body, night = AIR.uNight.value, dim = Math.max(night, AIR.uWet.value * .35), slopeP = (ground[0] + ground[1] - ground[2] - ground[3]) / 2 / (A + B), slopeR = (ground[1] + ground[3] - ground[0] - ground[2]) / 4 / TW, drop = WHEELS.map(([f, e, , , rest], i) => clamp(ground[i] - (car.y + car.pitch * f + car.roll * e * TW), -.12, .1));
  g.position.set(car.x, car.y, car.z); g.rotation.set(car.pitch, -car.h, car.roll); J.hull.rotation.set((car.pitch - slopeP) * .7, 0, (car.roll - slopeR) * .8); J.hull.position.y = .55 + Math.sin(performance.now() * .05) * car.bump * .03 + (dt && car.load > .02 ? Math.sin(performance.now() * .11) * .0012 : 0);      // a little more lean than the numbers say, so it reads on screen
  J.wheels.forEach((w, i) => { w.position.y = RW + drop[i]; if (i < 2 || !(input.hand || pad.hand)) w.rotation.x -= car.speed * dt / RW; if (i < 2) w.rotation.y = -car.steer; }); J.axles.forEach((a, i) => { a.position.y = RW + (drop[i * 2] + drop[i * 2 + 1]) / 2; a.rotation.z = (drop[i * 2 + 1] - drop[i * 2]) / 2 / TW; });
  J.steer.quaternion.copy(J.tilt).multiply(turn.setFromAxisAngle(AXIS, -car.steer * 5)); J.head.rotation.y = -car.steer * .7; J.head.scale.setScalar(view.mode === 1 ? .001 : 1); J.swing.rotation.x += (clamp(-car.speed * .012, -.3, .3) - J.swing.rotation.x) * (1 - Math.exp(-5 * dt)); J.dials[0].rotation.z = -2.36 - Math.min(125, Math.abs(car.speed) * 3.6) / 120 * 4.71; J.dials[1].rotation.z = -2.36 - car.rpm / 4000 * 4.71; pool.position.set(0, (drop[0] + drop[1] + drop[2] + drop[3]) / 4 + .035, .6);
  J.lamp.set([0, dim * 1.3, car.brake ? 2.8 : dim * .9, dim * 8, dim * 1.2, car.speed < -.3 ? 5 : 0, dim * 4, .04 + dim]); AIR.uBeam.value.set(car.x + s * 2.4, car.y + 1.1, car.z - c * 2.4, g.visible ? night : 0); AIR.uBeamDir.value.set(s * Math.cos(car.pitch), Math.sin(car.pitch) - .03, -c * Math.cos(car.pitch));
  J.spot.set(car.x, car.z, s, -c); if (!dt || (seen += dt) > .15) { seen = 0; let open = 0; for (const e of [0, 1]) { let d = 3; const o = e ? 1 : -1; while (d < 15 && wall(car.x + c * o * d, car.z + s * o * d).d > 1.2) d += 1.6; near[e] = d; if (d >= 15) open += .5; } near[2] = open * ([.0, 1, .9, .8, .35, .4, .4][coverAt(car.x, car.z)] ?? .5); }
  const q = dt ? 1 - Math.exp(-3 * dt) : 1; J.street.x += (near[0] - J.street.x) * q; J.street.y += (near[1] - J.street.y) * q; J.street.z += (near[2] - J.street.z) * q; J.street.w = car.y;
  if (AIR.uWet.value > .3 || wipe % 6.283 > .1) wipe += dt * 4.4; J.wipers.forEach((w, i) => { w.rotation.z = (i ? 1.05 : -1.05) * (1 - Math.cos(wipe)); });                                    // they finish their stroke before they rest
  if (!dt) return; const v = Math.abs(car.speed), loose = LOOSE[under] * (1 - AIR.uWet.value), spray = AIR.uWet.value * smooth((v - 5) / 9), back = -B - .35;
  dust += dt * Math.min(26, v * 2.2) * Math.max(loose, spray * .6, car.slip > .8 && v > 7 ? .5 : 0); while (dust > 1) { dust--; const e = Math.random() < .5 ? -TW : TW, j = Math.random; puff(car.x + s * back + c * e, car.y + .18, car.z - c * back + s * e, car.vx * .25 + j() - .5, .35 + j() * .5, car.vz * .25 + j() - .5, .22, 1 + v * .08, 1.1 + j(), (loose ? .5 : .22) * Math.min(1, .3 + v / 9), loose ? .06 : .55); }
  smoke += dt * (3 + car.load * 11); while (smoke > 1) { smoke--; puff(car.x - s * 3.98 + c * .31, car.y + .37, car.z + c * 3.98 + s * .31, car.vx * .5 - s * .7, .25, car.vz * .5 + c * .7, .06, .5, .9, .07 + car.load * .16, 1); } stepPuffs(dt);
}
const turn = new THREE.Quaternion(), AXIS = new THREE.Vector3(0, 0, 1);
// ---------- cameras
export const view = { mode: 0, yaw: 0, tilt: 0, fresh: true, p: new THREE.Vector3(), look: new THREE.Vector3(), idle: 9, h: 0, base: 0, arm: 12 }; export const VIEWS = ['Behind', 'Driver', 'High'];
const still = matchMedia('(prefers-reduced-motion: reduce)'); let was = 0, brake = 0, shake = 0;
export function follow(cam, dt) {
  view.idle += dt; if (view.idle > 1.6 && Math.abs(car.speed) > 2) { view.yaw *= Math.exp(-3 * dt); view.tilt *= Math.exp(-3 * dt); } if (view.fresh) { view.h = car.h; view.base = car.y; view.arm = 40; was = car.speed; brake = 0; }
  const ease = t => view.fresh ? 1 : 1 - Math.exp(-dt / t), turn = Math.atan2(Math.sin(car.h - view.h), Math.cos(car.h - view.h)), k = Math.min(1, Math.abs(car.speed) / 27.8); view.h += turn * ease(.27); if (dt > 0) brake += (clamp((was - car.speed) / dt, -6, 11) - brake) * ease(.18); was = car.speed; let wide = 72 + 7 * k;
  view.base = clamp(view.base + (car.y - view.base) * ease(.22), car.y - .7, car.y + .7);                               // the ground, without its bumps
  if (view.mode === 1) { J.hull.updateWorldMatrix(true, false); J.hull.localToWorld(view.p.set(-.38, 1.23, .06)); const a = car.h + view.yaw; view.look.set(view.p.x + Math.sin(a) * 20, view.p.y + (Math.sin(car.pitch * .8 - view.tilt) - .105) * 20, view.p.z - Math.cos(a) * 20); wide = 82; }
  else {
    const high = view.mode === 2, a = view.h + view.yaw, s = Math.sin(a), c = Math.cos(a), full = high ? 34 : 11.8 + 1.7 * k, H = high ? 30 : 3.35 + .35 * k + view.tilt * 8; let d = full;
    if (!high) { d = 3.2; while (d < full && wall(car.x - s * (d + .5), car.z + c * (d + .5), false).d > .95) d += .5; d = Math.min(d, full); } view.arm = Math.min(view.arm, full + 2); view.arm = Math.min(view.arm + (d - view.arm) * ease(d < view.arm ? .09 : .8), d + .8);      // comes in quickly before a house, goes back out slowly
    const l = high ? 14 : 10, x = car.x - s * view.arm, z = car.z + c * view.arm, up = view.base + H + (high ? 0 : Math.max(0, 8.5 - view.arm) * .6), low = surface(x, z, up) + 1.2; view.p.x = x; view.p.z = z; view.p.y = view.fresh ? Math.max(up, low) : Math.max(view.p.y + (up - view.p.y) * ease(.1), low);       // no room behind: look down over the roof
    view.look.set(car.x + s * l, view.base + (high ? 0 : 1.7) + Math.sin(car.pitch) * 5, car.z - c * l);
  }
  cam.position.copy(view.p); cam.lookAt(view.look); cam.rotateX(-brake * .0019); if (view.mode === 1) cam.rotateZ(-car.roll * .5);
  if (!still.matches && view.mode < 2) { shake += dt * (6 + k * 26); const w = (.0009 * k + car.bump * .006); cam.rotateX(Math.sin(shake * 1.7) * w); cam.rotateZ(Math.sin(shake * 1.13 + 2) * w * .7); }
  view.fresh = false; const fov = Math.min(62, 2 * Math.atan(Math.tan(wide * Math.PI / 360) / cam.aspect) * 180 / Math.PI), near = view.mode === 1 ? .15 : 1; if (Math.abs(cam.fov - fov) > .02 || cam.near !== near || cam.far !== 32000) { cam.fov = fov; cam.near = near; cam.far = 32000; cam.updateProjectionMatrix(); }
}
