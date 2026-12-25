// How the jeepney moves and where its camera sits: 3.4 tonnes on springs, four tyres with limited grip, a real gearbox.
import * as THREE from 'three';
import { W, surface, river, coverAt, nearestRoad, wall, clamp, smooth, PATH } from './world.js';
import { AIR, Q } from './light.js';
import { BODY, makeJeepney, makePuffs, puff, bit, stepPuffs } from './jeepney.js';
import { posts } from './posts.js';
import { makeMarks, mark, showMarks } from './marks.js';
import { makeProps, updateProps } from './props.js';
export const car = { x: 0, z: 0, y: 0, h: 0, vx: 0, vz: 0, vy: 0, w: 0, steer: 0, pitch: 0, roll: 0, wp: 0, wr: 0, speed: 0, road: null, bump: 0, body: null, travelled: 0, rpm: 700, gear: 1, load: 0, slip: 0, shift: 0, air: 0, brake: false, under: 'asphalt', skid: [0, 0], ax: 0, ay: 0, scrape: 0, rub: [0, 0, 0, 0], splash: 0, clatter: 0, sort: 0 };       // rub: where it scrapes [x, z, metres ahead], and whether that strikes sparks
export const input = { up: 0, down: 0, left: 0, right: 0, hand: 0, back: 0 };       // 0 to 1; back: look behind
let J, pool;

export function buildCar() {
  J = makeJeepney(); const g = new THREE.Group(); g.rotation.order = 'YXZ'; g.add(J.group);
  pool = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 9.6), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, vertexShader: 'varying vec2 q; void main(){ q=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 q; vec2 hid(vec2 p,vec2 w,float h){ vec2 a=w-p, b=w+p; return .5*(a/sqrt(a*a+h*h)+b/sqrt(b*b+h*h)); } void main(){ vec2 b=hid(q,vec2(.92,3.35),.36), t=hid(abs(q-vec2(0.,.7))-vec2(.75,1.95),vec2(.11,.17),.07), e=smoothstep(vec2(2.2,4.8),vec2(1.3,4.),abs(q)); gl_FragColor=vec4(0.,0.,0.,(1.-(1.-b.x*b.y)*(1.-.95*t.x*t.y))*e.x*e.y); }' }));   // how much sky the floor hides from each spot of road, and the tyres right beside them
  pool.rotation.x = -Math.PI / 2; g.add(pool); car.body = g; const all = new THREE.Group(); all.add(g, makePuffs(), makeMarks(), makeProps()); return all;
}

// ---------- numbers: mass and size, springs, engine, grip
const M = 3400, IZ = 13900, IP = 14000, IR = 2300, HCG = 1, A = BODY.af, B = BODY.ar, TW = BODY.tw, SB = .6, RW = BODY.rw, G = 9.81, TRAVEL = .11;                                   // SB: half spring base, leaf springs sit inside the wheels
const TORQUE = [[600, 130], [1200, 175], [2000, 200], [2800, 190], [3500, 165], [3900, 0]], BOOST = [1.6, 1.8, 1.75, 1.7, 1.35], GEARS = [5, 2.9, 1.75, 1.12, .82], BACK = 4.9, FINAL = 4.3;
const GRIP = { asphalt: .92, concrete: .95, dirt: .62, gravel: .55, grass: .48 }, WET = { asphalt: .66, concrete: .68, dirt: .68, gravel: .86, grass: .7 }, ROUGH = { asphalt: .004, concrete: .007, dirt: .022, gravel: .028, grass: .028 }, LOOSE = { asphalt: 0, concrete: 0, dirt: .35, gravel: .5, grass: 1 };
const spring = (m, f) => { const k = m * (2 * Math.PI * f) ** 2; return [k, .45 * Math.sqrt(k * m), m * G / k]; }, FRONT = spring(M * B / (A + B) / 2, 1.55), REAR = spring(M * A / (A + B) / 2, 1.75);     // stiffness, damping, how far it sags at rest
const WHEELS = [[A, -1, ...FRONT], [A, 1, ...FRONT], [-B, -1, ...REAR], [-B, 1, ...REAR]], HUBS = [1.2, -2.2], PROBES = [...[1.85, 1.05, .25, -.6, -1.45, -2.3, -3.05].map(e => [e, 0, .9]), ...[2.5, -3.7].flatMap(e => [-.62, -.21, .21, .62].map(u => [e, u, .36]))].map(([e, u, R]) => { const hub = e < -1 ? 1 : 0; return [e, u, R, hub, Math.hypot(e - HUBS[hub], u) + R + .15]; });                             // circles along the body against walls: forward, right, radius
const bumps = (x, z) => Math.sin(x * 3.1 + Math.sin(z * 1.7) * 1.3) * Math.sin(z * 2.7 + Math.sin(x * 1.3) * 1.1), torque = r => { for (let i = 1; i < TORQUE.length; i++) if (r < TORQUE[i][0]) { const [a, b] = TORQUE[i - 1], [c, d] = TORQUE[i]; return b + (d - b) * clamp((r - a) / (c - a), 0, 1); } return 0; };
const squash = [0, 0, 0, 0], ground = [0, 0, 0, 0]; export const pad = { steer: 0, gas: 0, hand: 0, back: 0, horn: 0, press: null }; let fresh = true, under = 'asphalt', water = -1e9;

export function place(x, z, want) {                     // park on the nearest street, right-hand side, facing along it
  const r = nearestRoad(x, z, 70, 7) || nearestRoad(x, z, 3000, 7); if (!r) return false; let { dx, dz } = r; if (r.way.one === -1 || (r.way.one !== 1 && want != null && dx * Math.sin(want) - dz * Math.cos(want) < 0)) { dx = -dx; dz = -dz; }
  const o = r.way.one ? 0 : Math.min(r.way.hw * .5, 1.9); car.x = r.x - dz * o; car.z = r.z + dx * o; if (wall(car.x, car.z).d < 1.3) { car.x = r.x; car.z = r.z; }
  Object.assign(car, { h: Math.atan2(dx, -dz), road: r, vx: 0, vz: 0, vy: 0, w: 0, steer: 0, wp: 0, wr: 0, gear: 1, rpm: 700, shift: 0, air: 0, scrape: 0, y: surface(car.x, car.z) }); fresh = true; trail.length = 0; out = wedged = tried = 0; look();
  car.pitch = (ground[0] + ground[1] - ground[2] - ground[3]) / 2 / (A + B); car.roll = (ground[1] + ground[3] - ground[0] - ground[2]) / 4 / TW; car.y = ((ground[0] + ground[1]) * B + (ground[2] + ground[3]) * A) / 2 / (A + B); view.fresh = true; sync(0); return true;
}
function look(rough = 0, climb = 1e9) { const s = Math.sin(car.h), c = Math.cos(car.h); WHEELS.forEach(([f, e], i) => { const x = car.x + s * f + c * e * TW, z = car.z - c * f + s * e * TW; const d = surface(x, z, car.y + 1.2) + (rough ? rough * bumps(x, z) : 0) - ground[i]; ground[i] += clamp(d, -climb * (1 + Math.max(0, -d - .3) * 40), climb); }); }       // kerbs are climbed bit by bit; over a drop nothing holds it up
function kind() { const r = car.road; if (r && r.d < r.way.hw + .5) return r.way.paved ? r.way.c < 3 ? 'asphalt' : 'concrete' : 'dirt'; return r && r.d < r.way.hw + 1.3 ? 'gravel' : 'grass'; }

let swerve = 0, solidly = 0;
function step(dt) {
  const s = Math.sin(car.h), c = Math.cos(car.h); let vl = car.vx * s - car.vz * c, vs = car.vx * c + car.vz * s; const fast = Math.abs(vl), wet = AIR.uWet.value, grip = GRIP[under] * (1 - (1 - WET[under]) * wet);
  // springs: each wheel looks at the ground under it
  look(fast > .5 ? ROUGH[under] : 0, (fast * .45 + .4) * dt); let F = 0, turnP = 0, turnR = 0; const N = [0, 0, 0, 0];
  for (let i = 0; i < 4; i++) {
    const [f, e, k, damp, rest] = WHEELS[i], x = rest + ground[i] - (car.y + car.pitch * f + car.roll * e * TW), v = fresh ? 0 : clamp((x - squash[i]) / dt, -2.5, 2.5); squash[i] = x;
    N[i] = x > 0 ? clamp(k * x + damp * v + (x > rest + TRAVEL ? k * (v > 0 ? 9 : 1.5) * (x - rest - TRAVEL) : 0), 0, M * G * 1.6) : 0; F += N[i]; turnP += N[i] * f; turnR += N[i] * e * SB;
  }
  fresh = false; const down = F > M * G * .12; if (down && car.air > .1 && car.vy < -1) car.bump = Math.max(car.bump, Math.min(1, -car.vy / 6)); car.air = down ? 0 : car.air + dt;
  // steering: full lock when slow, only what the tyres can use when fast
  const hand = input.hand || pad.hand, dir = clamp(input.right - input.left + pad.steer, -1, 1), lim = Math.min(.66, (Math.atan((A + B) * grip * G * .95 / Math.max(vl * vl, 1)) + .035) * (hand ? 2.2 : 1)), want = dir * lim, rate = (dir && Math.sign(want) === Math.sign(car.steer || want) ? 2.5 : 3.6) / (1 + fast * .035); car.steer += clamp(want - car.steer, -rate * dt, rate * dt);
  // engine and gearbox
  const gas = clamp(input.up - input.down + pad.gas, -1, 1), reverse = vl < .4 && gas < 0 || vl < -.3 && gas <= 0, ratio = (reverse ? BACK : GEARS[car.gear - 1]) * FINAL, wr = fast / RW * ratio * 9.549;
  if (car.shift > 0) car.shift -= dt; else if (!reverse) { if (wr > 3100 && car.gear < 5 && gas > 0) { car.gear++; car.shift = .28; } else if (wr < 1450 && car.gear > 1) { car.gear--; car.shift = .18; } }
  const braking = gas < 0 && vl > .4 || gas > 0 && vl < -.4, pull = braking ? 0 : Math.abs(gas); car.brake = braking || !!hand; car.load += (pull * (car.shift > 0 ? .1 : 1) - car.load) * (1 - Math.exp(-9 * dt));
  const spin = Math.max(wr, 700 + pull * 900); car.rpm += (clamp(car.shift > 0 ? spin * .86 : spin, 650, 3950) - car.rpm) * (1 - Math.exp(-14 * dt));
  let push = pull && car.shift <= 0 ? torque(Math.max(car.rpm, 900)) * BOOST[reverse ? 0 : car.gear - 1] * ratio * .88 / RW * pull * (reverse ? -1 : 1) : 0; if (reverse && vl < -5.5) push = 0; if (!pull && fast > 1) push = -Math.sign(vl) * M * .45;
  // tyres: sideways force grows with the slip angle, then lets go; what pulls or brakes is missing for turning
  const along = [0, 0], across = [0, 0], cs = Math.cos(car.steer), sn = Math.sin(car.steer); let slip = 0;
  for (let a = 0; a < 2; a++) {
    const f = a ? -B : A, load = a ? N[2] + N[3] : N[0] + N[1], vy = vs + car.w * f, u = a ? vl : vl * cs + vy * sn, v = a ? vy : vy * cs - vl * sn, cap = grip * load * (a ? 1.06 : 1); let X = a ? push : 0; if (braking) X -= Math.sign(vl) * M * 7.4 * Math.abs(gas) * (a ? .42 : .58);
    const lock = a && hand && fast > .2, want = Math.abs(X) / (cap || 1); if (lock) X = -Math.sign(vl) * cap * .6; const crawl = a && pull ? (1 - smooth((fast - 2) / 4)) * M * G * .62 : 0, most = Math.max(cap, crawl), lost = Math.abs(X) > most; X = clamp(X, -most, most);            // crawl: help out of ditches at walking pace
    const angle = Math.atan2(v, Math.max(Math.abs(u), 1.2)), stop = M * (a ? A : B) / (A + B) * Math.abs(v) / dt * .35, Y = clamp(-cap * Math.sin(1.35 * Math.atan(8 * angle)) * Math.sqrt(Math.max(1 - (X / (cap || 1)) ** 2, .12)) * (lock ? .03 : 1), -stop, stop);   // never more than stops the slide: no jitter when slow
    car.skid[a] = down ? Math.max(lock && fast > 1 ? 1 : 0, Math.abs(v) > .8 ? smooth((Math.abs(angle) - .14) / .16) : 0, fast > 2 && (braking || a) ? smooth((want - .85) / .2) : 0) : 0; slip = Math.max(slip, Math.abs(v) > .8 ? Math.min(1, Math.abs(angle) / .2) : 0, lost || lock && fast > 1 ? 1 : 0); along[a] = a ? X : X * cs - Y * sn; across[a] = a ? Y : Y * cs + X * sn;
  }
  car.slip += (slip - car.slip) * (1 - Math.exp(-12 * dt)); const slopeP = (ground[0] + ground[1] - ground[2] - ground[3]) / 2 / (A + B), slopeR = (ground[1] + ground[3] - ground[0] - ground[2]) / 4 / TW, off = LOOSE[under], ax = (along[0] + along[1]) / M, ay = (across[0] + across[1]) / M; car.ax += (ax - car.ax) * Math.min(1, dt * 25); car.ay += (ay - car.ay) * Math.min(1, dt * 25);
  vl += (ax - (down ? G * slopeP : 0)) * dt; vl -= Math.sign(vl) * Math.min(Math.abs(vl), (down ? .14 + off * (.6 + fast * .045) + 5.9e-4 * vl * vl : 0) * dt); if (water > car.y) vl *= Math.exp(-Math.min(1, water - car.y) * 1.6 * dt); vs += (ay - (down ? G * slopeR * .35 : 0)) * dt; car.w = (car.w + (A * across[0] - B * across[1]) / IZ * dt) * Math.exp(-(down && !hand ? .9 : .1) * dt);
  if (!gas && Math.abs(vl) < .35) { vl = 0; vs *= Math.exp(-20 * dt); car.w *= Math.exp(-20 * dt); } if (hand && !gas && Math.abs(vl) < .4) vl = 0; car.h += car.w * dt;
  const S = Math.sin(car.h), K = Math.cos(car.h); car.vx = s * vl + c * vs; car.vz = -c * vl + s * vs; const X = car.x + car.vx * dt, Z = car.z + car.vz * dt; car.x = clamp(X, W.x0 + 40, W.x1 - 40); car.z = clamp(Z, W.z0 + 40, W.z1 - 40); if (car.x !== X) car.vx = 0; if (car.z !== Z) car.vz = 0;
  // the body rides on the springs
  car.vy += (F / M - G) * dt; car.y += car.vy * dt; car.wp = (car.wp + (turnP + M * ax * HCG) / IP * dt) * Math.exp(-(down ? .3 : 1.5) * dt); car.pitch += car.wp * dt; car.wr = (car.wr + (turnR + M * ay * (HCG - .35)) / IR * dt) * Math.exp(-2 * dt); car.roll += car.wr * dt;
  if (Math.abs(car.pitch - slopeP) > .16 && (N[0] + N[1]) * (N[2] + N[3])) { car.pitch = slopeP + clamp(car.pitch - slopeP, -.16, .16); car.wp = 0; } if (Math.abs(car.roll - slopeR) > .13 && (N[0] + N[2]) * (N[1] + N[3])) { car.roll = slopeR + clamp(car.roll - slopeR, -.13, .13); car.wr = 0; } car.pitch = clamp(car.pitch, -.7, .7); car.roll = clamp(car.roll, -.5, .5);
  const room = HUBS.map(e => Math.min(3, wall(car.x + S * e, car.z - K * e, 'hard').d));                                       // 3 m is as far as wall() is sure about
  let veer = 0; const hit = (e, u, deep, nx, nz, hard = 1) => { solidly = .5;         // something solid stops, turns and scrapes the body at the point e ahead, u to the right
    const out = Math.min(deep, .4), arm = e * (K * nx + S * nz) + u * (K * nz - S * nx), n = car.vx * nx + car.vz * nz + car.w * arm, part = Math.abs(e) > 2.4 ? 1 / (1 + arm * arm * M / IZ) : 1; car.x += nx * out * part; car.z += nz * out * part; if (part < 1) car.h += out * part * arm * M / IZ;
    const along = Math.abs(car.vx * -nz + car.vz * nx + car.w * (e * (K * -nz + S * nx) + u * (K * nx + S * nz))); if (along > 1.5 && along / 11 > car.scrape) { car.scrape = Math.min(1, along / 11); car.rub = [car.x + S * e + K * u - nx * .3, car.z - K * e + S * u - nz * .3, e, hard]; }
    if (n < 0) { const j = -n * 1.12 / (1 + arm * arm * M / IZ); car.vx += j * nx; car.vz += j * nz; car.w += j * arm * M / IZ; const rub = car.vx * -nz + car.vz * nx, f = -Math.sign(rub) * Math.min(Math.abs(rub), .3 * j); if (fast > 3 && n < -.4) { car.vx += f * -nz; car.vz += f * nx; } if (n < -1.5) car.bump = Math.max(car.bump, Math.min(1, -n / 9)); }
    const way = e < 0 ? -1 : 1, into = -way * (S * nx - K * nz), side = K * nx + S * nz; if (way * gas > 0 && into > 0 && fast < 4) veer += way * Math.sign(Math.abs(side) > .08 ? side : car.steer || 1) * into * 1.7;
  };
  for (const [e, u, R, hub, reach] of PROBES) { if (room[hub] > reach) continue; const x = car.x + S * e + K * u, z = car.z - K * e + S * u, q = wall(x, z, 'hard'); if (q.d >= R) continue; let { nx, nz } = q;
    if (e > 0 && Math.abs(u) > .5 && q.d > .05 && (S * nx - K * nz) * e < -1.2) { const t = u < 0 ? 1 : -1, free = wall(x + K * t * .55, z + S * t * .55, 'hard').d; if (free > R && free > q.d + .55 * t * (K * nx + S * nz) + .04) { nx = nx * .3 + K * t; nz = nz * .3 + S * t; const l = Math.hypot(nx, nz); nx /= l; nz /= l; } }      // only a front corner catches on a house that stands out a little: glance off
    hit(e, u, R - q.d, nx, nz);
  }
  for (const [x, z, r, hard] of solid) {                      // trunks and poles: the nearest point of the body box
    const X = x - car.x, Z = z - car.z, f = X * S - Z * K, l = X * K + Z * S, e = clamp(f, -BODY.back, BODY.front), u = clamp(l, -BODY.half, BODY.half), d = Math.hypot(f - e, l - u); if (d >= r) continue; let a = e - f, b = u - l, deep = r - d;
    if (d < .001) { const out = [[BODY.front - f, -1, 0], [f + BODY.back, 1, 0], [BODY.half - l, 0, -1], [l + BODY.half, 0, 1]].sort((p, q) => p[0] - q[0])[0]; deep = out[0] + r; a = out[1]; b = out[2]; } else { a /= d; b /= d; } hit(e, u, deep, S * a + K * b, -K * a + S * b, hard);
  }
  swerve += (clamp(veer, -1.7, 1.7) - swerve) * Math.min(1, dt * 7); car.h += swerve * dt;                // swing the nose along the wall so nobody gets wedged; eased, or it trembles between two things
  rails(); const low = surface(car.x, car.z, car.y + 1.2) - .2; if (car.y < low) { car.y = low; if (car.vy < 0) car.vy *= -.2; }
}
function rails() {                                      // parapets keep the jeepney on a bridge deck
  const B = W.segB, S = W.seg, c = B.cell(car.x, car.z); if (c < 0) return;
  for (let k = B.start[c]; k < B.start[c + 1]; k++) { const i = B.items[k], o = W.ways[S.way[i]]; if (!o.bridge || o.c === PATH) continue; const L = S.len[i], dx = (S.bx[i] - S.ax[i]) / L, dz = (S.bz[i] - S.az[i]) / L, u = (car.x - S.ax[i]) * dx + (car.z - S.az[i]) * dz; if (u < 0 || u > L) continue; const o2 = (car.x - S.ax[i]) * -dz + (car.z - S.az[i]) * dx, m = Math.max(.3, o.hw - .85 - 1.5 * Math.abs(Math.sin(car.h) * dz + Math.cos(car.h) * dx)), y = S.ay[i] + (S.by[i] - S.ay[i]) * u / L; if (Math.abs(o2) < m || Math.abs(o2) > o.hw + .6 || Math.abs(car.y - y) > 1.6) continue; const e = Math.sign(o2), p = Math.min(Math.abs(o2) - m, .05); car.x += dz * e * p; car.z -= dx * e * p; const v = car.vx * -dz * e + car.vz * dx * e; if (v > 0) { car.vx += dz * e * v; car.vz -= dx * e * v; if (v > 1.5) car.bump = .3; } }
}
const held = {}; let buzz = 0;
function gamepad(dt) {                                  // left stick steers, triggers are the pedals, A handbrake, B or left stick press horn, right stick looks around and pressed looks behind, Y view, Select back to the road
  let p; try { p = [...navigator.getGamepads()].find(q => q?.connected); } catch {}                       // some pages may not use controllers
  const axis = i => { const a = p?.axes[i] || 0; return Math.abs(a) < .12 ? 0 : Math.sign(a) * ((Math.abs(a) - .12) / .88) ** 1.6; }, on = i => p?.buttons[i]?.pressed ? 1 : 0;
  pad.steer = axis(0); pad.gas = p ? p.buttons[7].value - p.buttons[6].value : 0; pad.hand = on(0); pad.back = on(11); pad.horn = on(1) || on(10); if (!p) return;
  for (const [i, what] of [[3, 'view'], [8, 'road']]) { if (on(i) && !held[i]) pad.press?.(what); held[i] = on(i); }
  const x = axis(2), y = axis(3), q = 1 - Math.exp(-9 * dt); if (x || y) { view.yaw += (x * 2.6 - view.yaw) * q; view.tilt += ((y < 0 ? y * .25 : y * .9) - view.tilt) * q; view.idle = 0; }
  const strong = Math.min(1, car.bump), weak = Math.min(1, car.slip * .4 + car.scrape * .6); buzz -= dt; if (buzz <= 0 && !still.matches && strong + weak > .12) { buzz = .1; p.vibrationActuator?.playEffect?.('dual-rumble', { duration: 120, strongMagnitude: strong, weakMagnitude: weak })?.catch?.(() => {}); }
}
// wedged: a pedal held for 2.5 s without getting anywhere (8 s when nothing solid is in the way, only traffic), and the jeepney eases back the way it came; if that way is shut too it is put on the street
const trail = [], from = { x: 0, z: 0 }; let out = 0, wedged = 0, tried = 0;
function ease(dt) {
  const last = trail.at(-1); if (!last) { out = 0; return; } const dx = last[0] - car.x, dz = last[1] - car.z, d = Math.hypot(dx, dz), go = Math.min(d, 2.6 * dt), k = d > .01 ? go / d : 1; car.x += dx * k; car.z += dz * k; car.h += clamp(Math.atan2(Math.sin(last[2] - car.h), Math.cos(last[2] - car.h)) * k, -1.2 * dt, 1.2 * dt); car.vx = dx * k / dt; car.vz = dz * k / dt; car.w = 0; out -= go; if (d < .06) trail.pop(); if (out <= 0) car.vx = car.vz = out = 0;
}
function unwedge(dt) {
  const moved = Math.hypot(car.x - from.x, car.z - from.z) > 1; if (moved) tried = 0;
  if (moved || Math.abs(input.up - input.down + pad.gas) < .3 || input.hand || pad.hand) { from.x = car.x; from.z = car.z; wedged = 0; } else if (!out && (wedged += solidly > 0 ? dt : dt * .3) > 2.5) { wedged = 0; if (trail.length && !tried) { out = 4; tried = 1; } else place(car.x, car.z, car.h); }
  const t = trail.at(-1); if (!out && car.scrape < .05 && !car.air && (!t || Math.hypot(t[0] - car.x, t[1] - car.z) > .5) && wall(car.x, car.z).d > 1) { trail.push([car.x, car.z, car.h]); if (trail.length > 40) trail.shift(); } solidly -= dt;
}
let solid = [], tick = 0;                                           // equal steps that fill the frame exactly, so motion is even on any screen
export function drive(dt) {
  gamepad(dt); const n = Math.ceil(dt * 120); for (let i = 0; i < n; i++) { if (tick++ % 6 === 0) { car.road = nearestRoad(car.x, car.z, 26, 7); under = kind(); car.under = under; solid = posts(car.x, car.z); const r = river(car.x, car.z); water = r && r.d < 3 ? r.y : -1e9; } step(dt / n); if (out) ease(dt / n); } car.speed = car.vx * Math.sin(car.h) - car.vz * Math.cos(car.h); car.travelled += Math.abs(car.speed) * dt; unwedge(dt);
  car.clatter = 0; updateProps(dt, car); if (J) sync(dt); car.bump *= Math.exp(-6 * dt); car.scrape *= Math.exp(-14 * dt);
}

// ---------- the drawn vehicle: body on its springs, wheels on the road, lamps, dust
let seen = 0, wipe = 0; const near = [6, 6, 0];
function sync(dt) {
  const s = Math.sin(car.h), c = Math.cos(car.h), g = car.body, night = AIR.uNight.value, dim = Math.max(night, AIR.uWet.value * .35), slopeP = (ground[0] + ground[1] - ground[2] - ground[3]) / 2 / (A + B), slopeR = (ground[1] + ground[3] - ground[0] - ground[2]) / 4 / TW, drop = WHEELS.map(([f, e, , , rest], i) => clamp(ground[i] - (car.y + car.pitch * f + car.roll * e * TW), -.12, .1));
  g.position.set(car.x, car.y, car.z); g.rotation.set(car.pitch, -car.h, car.roll); J.hull.rotation.set((car.pitch - slopeP) * .7, 0, (car.roll - slopeR) * .15); J.hull.position.y = .55 + Math.sin(performance.now() * .05) * car.bump * .03 + (dt && car.load > .02 ? Math.sin(performance.now() * .11) * .0012 : 0);      // a little more lean than the numbers say, so it reads on screen
  J.wheels.forEach((w, i) => { w.position.y = RW + drop[i]; if (i < 2 || !(input.hand || pad.hand)) w.rotation.x -= car.speed * dt / RW; if (i < 2) w.rotation.y = -car.steer; }); J.axles.forEach((a, i) => { a.position.y = RW + (drop[i * 2] + drop[i * 2 + 1]) / 2; a.rotation.z = (drop[i * 2 + 1] - drop[i * 2]) / 2 / TW; });
  J.steer.quaternion.copy(J.tilt).multiply(turn.setFromAxisAngle(AXIS, -car.steer * 5)); loose(dt); J.head.rotation.set(-sway.x * .22, -car.steer * .7, -sway.z * .3); J.head.scale.setScalar(view.mode === 1 ? .001 : 1); J.swing.rotation.x = clamp(-car.speed * .012, -.3, .3) + sway.x * .5; J.trim.rotation.set(sway.x, 0, sway.z); J.fringe.rotation.x = sway.x * .8; J.cargo.rotation.set(sway.x * .05, 0, sway.z * .06); J.dials[0].rotation.z = -2.36 - Math.min(125, Math.abs(car.speed) * 3.6) / 120 * 4.71; J.dials[1].rotation.z = -2.36 - car.rpm / 4000 * 4.71; pool.position.set(0, (drop[0] + drop[1] + drop[2] + drop[3]) / 4 + .035, .6);
  J.lamp.set([0, dim * 1.3, car.brake ? 2.8 : dim * .9, dim * 8, dim * 1.2, car.speed < -.3 ? 5 : 0, dim * 4, .04 + dim]); AIR.uBeam.value.set(car.x + s * 2.4, car.y + 1.1, car.z - c * 2.4, g.visible ? night : 0); AIR.uBeamDir.value.set(s * Math.cos(car.pitch), Math.sin(car.pitch) - .03, -c * Math.cos(car.pitch));
  J.spot.set(car.x, car.z, s, -c); if (!dt || (seen += dt) > .15) { seen = 0; let open = 0; for (const e of [0, 1]) { let d = 3; const o = e ? 1 : -1; while (d < 15 && wall(car.x + c * o * d, car.z + s * o * d).d > 1.2) d += 1.6; near[e] = d; if (d >= 15) open += .5; } near[2] = open * ([.0, 1, .9, .8, .35, .4, .4][coverAt(car.x, car.z)] ?? .5); }
  const q = dt ? 1 - Math.exp(-3 * dt) : 1; J.street.x += (near[0] - J.street.x) * q; J.street.y += (near[1] - J.street.y) * q; J.street.z += (near[2] - J.street.z) * q; J.street.w = car.y;
  if (AIR.uWet.value > .3 || wipe % 6.283 > .1) wipe += dt * 4.4; J.wipers.forEach((w, i) => { w.rotation.z = (i ? 1.05 : -1.05) * (1 - Math.cos(wipe)); });                                    // they finish their stroke before they rest
  if (dt) effects(dt, s, c); showMarks();
}
// what hangs or lies loose keeps going when the body does not: one damped pendulum moves it all
const sway = { x: 0, z: 0, vx: 0, vz: 0, was: 0 };
function loose(dt) {
  if (!dt) { Object.assign(sway, { x: 0, z: 0, vx: 0, vz: 0, was: car.speed }); return; } const a = clamp((car.speed - sway.was) / dt, -90, 90); sway.was = car.speed;
  sway.vx = clamp(sway.vx - (40 * (sway.x + car.pitch) + 2.6 * sway.vx + a * 4) * dt, -9, 9); sway.vz = clamp(sway.vz - (40 * (sway.z + car.roll) + 2.6 * sway.vz + car.ay * 4) * dt, -9, 9); sway.x = clamp(sway.x + sway.vx * dt, -.7, .7); sway.z = clamp(sway.z + sway.vz * dt, -.7, .7);
}
// dust, smoke, spray, sparks, leaves and black lines from the tyres
let dust = 0, smoke = 0, burn = 0, spark = 0, leaf = 0; const drops = [0, 0, 0, 0], R = Math.random, some = r => (R() - .5) * 2 * r;
function effects(dt, s, c) {
  const v = Math.abs(car.speed), wet = AIR.uWet.value, soft = LOOSE[under] * (1 - wet), paved = under === 'asphalt' || under === 'concrete', back = -B - .35, few = Q.low ? .4 : 1; let wettest = 0;
  WHEELS.forEach(([f, e], i) => {
    const x = car.x + s * f + c * e * TW, z = car.z - c * f + s * e * TW, y = ground[i], slide = car.skid[i >> 1], ford = water - y > .03 ? Math.min(1, (water - y) * 3 + .3) : 0, pool = wet > .4 && paved && v > 4 && bumps(x * .23, z * .23) > .5 ? .8 : 0;
    mark(i, x, y, z, paved && !car.air && !ford ? slide * (1 - .7 * wet) : 0);
    const throwing = car.air ? 0 : Math.max(ford * Math.min(1, v / 4), pool * Math.min(1, v / 11), wet > .4 && v > 6 && paved ? .16 * Math.min(1, v / 16) : 0); wettest = Math.max(wettest, throwing); drops[i] += dt * throwing * 170 * few;       // a sheet of drops to the side of each wheel
    while (drops[i] > 1) { drops[i]--; const out = e * (1 + R() * 2.6) * (.4 + throwing), up = (.7 + R() * 2.6) * (.45 + throwing * .7), on = R(); bit(1, x + c * e * .1 + some(.12), (ford ? water : y) + .06, z + s * e * .1 + some(.12), car.vx * (.2 + on * .5) + c * out, up, car.vz * (.2 + on * .5) + s * out, .006 + R() * R() * .022 * (.6 + throwing), .45 + R() * .3); if (R() < .07) puff(x + c * out * .1, (ford ? water : y) + .2, z + s * out * .1, car.vx * .4 + c * out * .7, .5, car.vz * .4 + s * out * .7, .2, .9 + throwing * .6, .6, .2 + .3 * throwing, 2); }
  });
  car.splash += (wettest - car.splash) * (1 - Math.exp(-12 * dt)); const mist = wet * smooth((v - 5) / 9);
  const green = under === 'grass' ? .35 : 1; dust += dt * Math.min(30, v * 2.4) * few * green * Math.max(soft, mist * .5, soft && car.slip > .6 ? 1 : 0); while (dust > 1) { dust--; const e = R() < .5 ? -TW : TW; puff(car.x + s * back + c * e, car.y + .18, car.z - c * back + s * e, car.vx * .25 + some(.5), .35 + R() * .5, car.vz * .25 + some(.5), .22, 1.1 + v * .09, 1.2 + R(), (soft > .05 ? .55 * (green + 1) / 2 : .2) * Math.min(1, .3 + v / 9), soft > .05 ? 0 : 2); }
  const rub = paved && !wet ? Math.max(...car.skid) : 0; burn += dt * (rub > .5 && v > 3 ? 26 * rub * few : 0); while (burn > 1) { burn--; const e = R() < .5 ? -TW : TW, f = car.skid[1] >= car.skid[0] ? -B : A; puff(car.x + s * f + c * e, car.y + .12, car.z - c * f + s * e, car.vx * .3 + some(.4), .4 + R() * .4, car.vz * .3 + some(.4), .16, 1.1, .9 + R() * .5, .3 * rub, 2); }      // rubber smoke
  smoke += dt * (3 + car.load * 11) * few; while (smoke > 1) { smoke--; puff(car.x - s * 3.98 + c * .31, car.y + .37, car.z + c * 3.98 + s * .31, car.vx * .5 - s * .7, .25, car.vz * .5 + c * .7, .06, .5, .9, .07 + car.load * .16, 1); }
  if (car.scrape > .1) { const [X, Z, e, hard] = car.rub; spark += dt * car.scrape * 460 * few; while (spark > 1) { spark--; const on = R() * Math.max(0, e + 3.4), x = X - s * on, z = Z + c * on, y = car.y + .35 + R() ** 2 * .9; if (hard) bit(0, x + some(.1), y, z + some(.1), car.vx * R() * .6 + some(1.8), .5 + R() * 2.6, car.vz * R() * .6 + some(1.8), .013 + R() * .013, .22 + R() * .45); if (R() < .06) puff(x, y, z, car.vx * .2 + some(.4), .2, car.vz * .2 + some(.4), .12, .7, .7, .25, 2); } }      // from the touching point back along the side; most stay behind
  leaf += dt * (under === 'grass' && v > 4 && coverAt(car.x, car.z) < 4 ? v * 1.1 * few : 0); while (leaf > 1) { leaf--; const u = some(.9), f = 1.2 + R() * 1.6; bit(2, car.x + s * f + c * u, car.y + .15 + R() * .5, car.z - c * f + s * u, car.vx * .55 + some(1.5), 1 + R() * 2.2, car.vz * .55 + some(1.5), .025 + R() * .03, .7 + R() * .6); }
  stepPuffs(dt);
}
const turn = new THREE.Quaternion(), AXIS = new THREE.Vector3(0, 0, 1);
// ---------- cameras
export const view = { mode: 0, yaw: 0, tilt: 0, fresh: true, p: new THREE.Vector3(), look: new THREE.Vector3(), idle: 9, h: 0, base: 0 }; export const VIEWS = ['Behind', 'Driver', 'High'];
const glide = (o, to, w, dt, now) => { if (now) { o.x = to; o.v = 0; } else { o.v = (o.v + (to - o.x) * w * w * dt) / (1 + w * dt) ** 2; o.x += o.v * dt; } return o.x; }, pushX = { x: 0, v: 0 }, pushZ = { x: 0, v: 0 }, swing = { x: 0, v: 0 }, arm = { x: 12, v: 0 };       // moves there without a jerk at either end
const SWING = [0, .15, -.15, .3, -.3, .45, -.45, .6, -.6, .8, -.8]; let tight = false;
const sight = (a, full, r) => { const s = Math.sin(a), c = Math.cos(a); let d = 1.5; while (d < full) { const q = wall(car.x - s * d, car.z + c * d, false).d; if (q < r) return d; d += Math.max(.4, q - r); } return full; };       // how far back there is room for the camera; it swings to the side where there is more
const still = matchMedia('(prefers-reduced-motion: reduce)'); let was = 0, brake = 0, shake = 0, into = 0, nod = 0, soft = 0, behind = 0, knock = 0, kv = 0, hurt = 0;
export function follow(cam, dt) {
  const calm = still.matches; view.idle += dt; if (view.idle > 1.6 && Math.abs(car.speed) > 2) { view.yaw *= Math.exp(-3 * dt); view.tilt *= Math.exp(-3 * dt); } if (view.fresh) { view.h = car.h; view.base = car.y; was = car.speed; brake = 0; nod = car.pitch; }
  const now = input.back || pad.back ? 1 : 0, cut = now !== behind; behind = now;      // looking behind is a cut, there and back
  const ease = t => view.fresh ? 1 : 1 - Math.exp(-dt / t), turn = Math.atan2(Math.sin(car.h - view.h), Math.cos(car.h - view.h)), k = Math.min(1, Math.abs(car.speed) / 27.8); view.h += turn * ease(.27); if (dt > 0) brake += (clamp((was - car.speed) / dt, -6, 11) - brake) * ease(.18); was = car.speed; into += (clamp(car.w * 120 / Math.max(Math.abs(car.speed) * 2, 12), -6, 6) * (car.speed > 0 ? 1 : 0) - into) * ease(.2); let wide = 72 + 11 * k;
  nod += (car.pitch - nod) * ease(car.air ? .8 : .25); view.base = clamp(view.base + (car.y - view.base) * ease(.22), car.y - .7, car.y + .7); soft += (view.base - soft) * ease(.1);                               // the ground, without its bumps
  if (view.mode === 1) { J.hull.updateWorldMatrix(true, false); J.hull.localToWorld(view.p.set(-.38 + (calm ? 0 : sway.z * .07), 1.23, .06 - (calm ? 0 : sway.x * .09))); const a = car.h + view.yaw + behind * Math.PI; view.look.set(view.p.x + Math.sin(a) * 20, view.p.y + (Math.sin(car.pitch * (behind ? -.8 : .8) - view.tilt) - .105) * 20, view.p.z - Math.cos(a) * 20); wide = 82; }
  else {
    const high = view.mode === 2, home = view.h + view.yaw + behind * Math.PI, full = high ? 34 : 10.3 + 2 * k; let to = 0, least = 1e9; if (!high) for (const o of SWING) { const e = (full - sight(home + o, full, .9)) * .14 + Math.abs(o) + Math.abs(o - swing.x) * .3; if (e < least) { least = e; to = o; } } const jump = view.fresh || cut, a = home + glide(swing, to, 5, dt, jump), s = Math.sin(a), c = Math.cos(a), H = high ? 30 : 3 + .35 * k + view.tilt * 8; let l = 14, d = full;
    if (!high) { const rate = turn / .27 + swing.v; d = sight(a, full, .3); if (Math.abs(rate) > .5) for (const q of [.1, .2, .3]) d = Math.min(d, sight(a + rate * q, full, .3)); d = Math.max(3.2, d); l = clamp((arm.x - 3) * 1.6, 0, 10); } glide(arm, d, d < arm.x ? 13 : 2.5, dt, jump);      // comes in before a house that it is about to swing into, goes back out slowly
    let x = car.x - s * arm.x, z = car.z + c * arm.x; const q = wall(x, z, false), off = high ? 0 : clamp(.95 - q.d, 0, 1.3); const w = off > .5 ? 20 : 10; x += glide(pushX, q.nx * off, w, dt, jump); z += glide(pushZ, q.nz * off, w, dt, jump); tight = q.d < 1.1;       // beside a wall it keeps a step away from it
    const up = view.base + H + (high ? 0 : Math.max(0, 8.5 - arm.x) * .6), low = surface(x, z, jump ? up : view.p.y) + 1.2; view.p.x = x; view.p.z = z; view.p.y = jump ? Math.max(up, low) : Math.max(view.p.y + (Math.max(up, low) - view.p.y) * ease(low > up ? .05 : .1), low - .9);       // no room behind: look down over the roof
    view.look.set(car.x + s * l + c * into, soft + (high ? 0 : 1.7) + nod * (behind ? -5 : 5), car.z - c * l + s * into);
  }
  cam.position.copy(view.p); cam.lookAt(view.look); if (!calm) cam.rotateX(-brake * (behind ? -.0019 : .0019)); if (view.mode === 1 && !calm) cam.rotateZ(car.roll * .6);       // the head goes with the seat, a little less
  if (car.bump > hurt + .08) kv -= (car.bump - hurt) * 1.1; hurt = car.bump; kv -= (170 * knock + 9 * kv) * dt; knock += kv * dt; if (!calm) cam.rotateX(knock);
  if (!calm && view.mode < 2) { shake += dt * (6 + k * 26); const w = (.0009 * k + car.bump * .006); cam.rotateX(Math.sin(shake * 1.7) * w); cam.rotateZ(Math.sin(shake * 1.13 + 2) * w * .7); }
  view.fresh = false; const fov = Math.min(62, 2 * Math.atan(Math.tan(wide * Math.PI / 360) / cam.aspect) * 180 / Math.PI), near = view.mode === 1 ? .15 : tight ? .4 : 1; if (Math.abs(cam.fov - fov) > .02 || cam.near !== near || cam.far !== 32000) { cam.fov = fov; cam.near = near; cam.far = 32000; cam.updateProjectionMatrix(); }
}
