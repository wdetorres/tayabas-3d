// How the player's vehicle moves and where its camera sits: a weight on springs, tyres with limited grip, a real gearbox. The numbers of each vehicle are in garage.js.
import * as THREE from 'three';
import { W, surface, river, coverAt, nearestRoad, street, wall, clamp, smooth, PATH } from './world.js';
import { AIR, Q } from './light.js';
import { makePuffs, puff, bit, stepPuffs } from './jeepney.js';
import { GARAGE, G } from './garage.js';
import { posts } from './posts.js';
import { makeMarks, mark, showMarks } from './marks.js';
import { makeProps, updateProps } from './props.js';
import { agents, parked } from './traffic.js';
export const car = { x: 0, z: 0, y: 0, h: 0, vx: 0, vz: 0, vy: 0, w: 0, turn: 0, steer: 0, pitch: 0, roll: 0, wp: 0, wr: 0, speed: 0, road: null, bump: 0, body: null, travelled: 0, rpm: 700, gear: 1, load: 0, slip: 0, shift: 0, air: 0, brake: false, under: 'asphalt', skid: [0, 0, 0], ax: 0, ay: 0, scrape: 0, rub: [0, 0, 0, 0], splash: 0, aid: 0, clatter: 0, sort: 0, ride: '', size: null, foot: false, left: null, shirt: null, ghost: false };       // turn: where the handlebar is, -1 to 1 of what this speed allows. aid: 1 when it starts to back out by itself, 2 when it was put back on the street. rub: where it scrapes [x, z, metres ahead], and whether that strikes sparks
export const input = { up: 0, down: 0, left: 0, right: 0, hand: 0, back: 0, run: 0, stick: 0 };       // 0 to 1; back: look behind; run and stick (a thumb steers) are for walking
export const rides = Object.keys(GARAGE);
let V, J, pool; const models = {}, SHADE = { uBody: { value: new THREE.Vector4() }, uTyre: { value: [0, 0, 0, 0].map(() => new THREE.Vector2()) }, uFall: { value: new THREE.Vector4() } };       // uFall: where the shadow of a point .16 m up falls [right, ahead], the tyre's radius, how dark

export function buildCar() {
  const g = new THREE.Group(); g.rotation.order = 'YXZ';
  pool = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, uniforms: SHADE, vertexShader: 'uniform vec4 uBody; varying vec2 q; void main(){ q=position.xy*(uBody.xy+vec2(1.28,1.45)); gl_Position=projectionMatrix*modelViewMatrix*vec4(q,0.,1.); }', fragmentShader: 'uniform vec4 uBody,uFall; uniform vec2 uTyre[4]; varying vec2 q; vec2 hid(vec2 p,vec2 w,float h){ vec2 a=w-p, b=w+p; return .5*(a/sqrt(a*a+h*h)+b/sqrt(b*b+h*h)); } void main(){ vec2 b=hid(q,uBody.xy,uBody.w), e=smoothstep(uBody.xy+vec2(1.28,1.45),uBody.xy+vec2(.38,.65),abs(q)); float free=1.-uBody.z*b.x*b.y; for(int i=0;i<4;i++){ vec2 t=hid(q-uTyre[i],vec2(.11,.17),.07); free*=1.-.95*t.x*t.y; float dark=0.; for(int j=0;j<6;j++){ float u=float(j)/5.; vec2 e=abs(q-uTyre[i]-uFall.xy*u); dark=max(dark,smoothstep(.075,.03,e.x)*smoothstep(.04,-.04,e.y-sqrt(uFall.z*.32*u))); } free=min(free,1.-uFall.w*dark); } gl_FragColor=vec4(0.,0.,0.,(1.-free)*e.x*e.y); }' }));   // how much sky the floor hides from each spot of road, and the tyres right beside them; then the first bit of each tyre's shadow, which the shadow picture loses
  pool.rotation.x = -Math.PI / 2; pool.frustumCulled = false; g.add(pool); car.body = g; dress(); const all = new THREE.Group(); all.add(g, makePuffs(), makeMarks(), makeProps()); return all;
}
// the drawn model of the chosen vehicle; built the first time it is chosen. ponytail: that first time the picture stands still for a moment; build it in idle time if that annoys
function dress() {
  const m = models[car.ride] ||= V.make(); m.rest ??= m.hull.position.y; if (J) car.body.remove(J.group); J = m; J.shirt?.(car.shirt); J.man?.(!car.foot); car.body.add(J.group); const [w, l, off, h, dark] = V.shade; SHADE.uBody.value.set(w, l, dark, h);
  SHADE.uTyre.value.forEach((q, i) => { const w = V.wheels[i]; w ? q.set(w.x, w.f + off) : q.set(99, 99); });
}
export const wear = hex => { car.shirt = hex; J?.shirt?.(hex); };       // the colour of the rider's shirt, null for his own
// off it and on again (js/walk.js): what was ridden stays where it stands, as car.left
const ME = { front: .25, back: .25, half: .25, mass: 75, twist: 0, behind: .5, line: [0, 0], ring: [0, 0] };
export function dismount(x, z, h) { car.left = { x: car.x, z: car.z, y: car.y, h: car.h, speed: 0, vx: 0, vz: 0, size: car.size, ride: car.ride }; sync(0); Object.assign(car, { x, z, h, foot: true, size: ME, vx: 0, vz: 0, w: 0, speed: 0, steer: 0, turn: 0 }); J.man?.(false); }
const seated = () => { Object.assign(car, { foot: false, left: null, ghost: false, size: V.size }); J.man?.(true); };
export function mount() { const l = car.left; if (!l) return; seated(); Object.assign(car, { x: l.x, z: l.z, y: l.y, h: l.h, vx: 0, vz: 0, vy: 0, w: 0, speed: 0, wp: 0, wr: 0, air: 0, bump: 0 }); settle(); for (const k in input) input[k] = 0; view.yaw = view.tilt = 0; }
const settle = () => { fresh = true; trail.length = 0; out = wedged = tried = pent = foot = swerve = solidly = 0; stand(); view.fresh = true; sync(0); };
export function choose(name) {
  if (car.left) mount();
  V = GARAGE[name]; Object.assign(car, { ride: name, size: V.size, gear: 1, shift: 0, rpm: V.idle, turn: 0, steer: 0, wr: 0, wp: 0, roll: 0, skid: [0, 0, 0] }); ground.fill(0); squash.fill(0); fresh = true; if (!pool) return;
  dress(); trail.length = out = wedged = tried = pent = foot = swerve = solidly = 0; for (let i = 0; i < 40; i++) rails(); const q = room(); if (!q) { place(car.x, car.z, car.h); return; }
  car.x = q[0]; car.z = q[1]; stand(); sync(0);         // ponytail: other vehicles are not looked at; one that stands closer than the new nose is pushed off in a single frame
}
// the nearest spot, seen from here and with the same heading, where no wall is inside the vehicle
const SPOTS = []; for (let f = -12; f < 13; f++) for (let u = -7; u < 8; u++) SPOTS.push([f * .25, u * .25]); SPOTS.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
function room() {
  const s = Math.sin(car.h), c = Math.cos(car.h), at = (e, u) => [car.x + s * e + c * u, car.z - c * e + s * u], free = (e, u) => wall(...at(e, u), 'hard').d, fits = (f, u, less) => V.probes.every(([e, q, R]) => free(e + f, q + u) > R - less);
  for (const [f, u] of SPOTS) if (fits(f, u, .02) && [.25, .5, .75].every(k => free(f * k, u * k) > .1)) return at(f, u); return fits(0, 0, .3) && at(0, 0);
}

// ---------- numbers: grip, and which tyre stands where
const GRIP = { asphalt: .92, concrete: .95, dirt: .62, gravel: .55, grass: .48 }, WET = { asphalt: .61, concrete: .63, dirt: .68, gravel: .86, grass: .7 }, ROUGH = { asphalt: .004, concrete: .007, dirt: .022, gravel: .028, grass: .028 }, LOOSE = { asphalt: 0, concrete: 0, dirt: .35, gravel: .5, grass: 1 };
const bumps = (x, z) => Math.sin(x * 3.1 + Math.sin(z * 1.7) * 1.3) * Math.sin(z * 2.7 + Math.sin(x * 1.3) * 1.1), torque = r => { const T = V.torque; for (let i = 1; i < T.length; i++) if (r < T[i][0]) { const [a, b] = T[i - 1], [c, d] = T[i]; return b + (d - b) * clamp((r - a) / (c - a), 0, 1); } return 0; };
const squash = [0, 0, 0, 0], ground = [0, 0, 0, 0]; export const pad = { steer: 0, fore: 0, gas: 0, hand: 0, back: 0, horn: 0, press: null }; let fresh = true, under = 'asphalt', water = -1e9;

// nothing hard inside the vehicle at this spot, nor in the metres before its nose
function vacant(x, z, h, ahead) {
  const s = Math.sin(h), c = Math.cos(h), at = (e, u) => [x + s * e + c * u, z - c * e + s * u], hits = (X, Z, long, wide, far) => { const a = (X - x) * s - (Z - z) * c, b = (X - x) * c + (Z - z) * s; return a > -V.back - long && a < V.front + far + long && Math.abs(b) < V.half + wide; };
  if (V.probes.some(([e, u, R]) => wall(...at(e, u), 'hard').d < R + .08)) return false; for (let e = V.front; e < V.front + ahead; e += .8) if (wall(...at(e, 0), 'hard').d < V.half) return false;
  for (const e of [0, V.front + ahead]) if (posts(...at(e, 0)).some(q => hits(q[0], q[1], q[2], q[2], ahead))) return false;
  return !agents.some(g => hits(g.x, g.z, g.len / 2 + .5, g.kind.wide / 2 + .1, 1)) && ![...parked.values()].some(l => l.some(g => hits(g.x, g.z, g.len / 2 + .3, g.kind.wide / 2 + .1, ahead)));
}
const HOPS = [0]; for (let i = 5; i < 45; i += 5) HOPS.push(i, -i);
export function place(x, z, want, on = street) {                     // park on the nearest street, right-hand side, facing along it; a few metres on or back where that is not free
  let r = nearestRoad(x, z, 70, 7, on) || nearestRoad(x, z, 3000, 7, on); if (!r) return false; let { dx, dz } = r; if (r.way.one === -1 || (r.way.one !== 1 && want != null && dx * Math.sin(want) - dz * Math.cos(want) < 0)) { dx = -dx; dz = -dz; }
  if (car.left) seated(); const o = r.way.one ? 0 : Math.min(r.way.hw * .5, 1.9); car.x = r.x - dz * o; car.z = r.z + dx * o; if (wall(car.x, car.z).d < V.size.half + .4) { car.x = r.x; car.z = r.z; }
  search: for (const ahead of [8, 0]) for (const hop of HOPS) {
    const q = hop ? nearestRoad(r.x + dx * hop, r.z + dz * hop, 4, 7, on) : r; if (!q) continue; const w = q.way.one === 1 || (q.way.one !== -1 && q.dx * dx + q.dz * dz >= 0) ? 1 : -1, a = q.dx * w, b = q.dz * w, h = Math.atan2(a, -b), side = q.way.one ? 0 : Math.min(q.way.hw * .5, 1.9);
    for (const u of side ? [side, 0, -side] : [0]) if (vacant(q.x - b * u, q.z + a * u, h, ahead)) { car.x = q.x - b * u; car.z = q.z + a * u; r = q; dx = a; dz = b; break search; }
  }
  Object.assign(car, { h: Math.atan2(dx, -dz), road: r, vx: 0, vz: 0, vy: 0, w: 0, speed: 0, turn: 0, steer: 0, wp: 0, wr: 0, gear: 1, rpm: V.idle, shift: 0, air: 0, scrape: 0, y: surface(car.x, car.z) }); settle(); return true;
}
function stand() { look(); car.pitch = V.pitch(ground); car.roll = V.roll(ground); car.y = V.mid(ground); }
function look(rough = 0, climb = 1e9) { const s = Math.sin(car.h), c = Math.cos(car.h); V.wheels.forEach(({ f, x: e }, i) => { const x = car.x + s * f + c * e, z = car.z - c * f + s * e; const d = surface(x, z, car.y + 1.2) + (rough ? rough * bumps(x, z) : 0) - ground[i]; ground[i] += clamp(d, -climb * (1 + Math.max(0, -d - .3) * 40), climb); }); }       // kerbs are climbed bit by bit; over a drop nothing holds it up
function kind() { const r = car.road; if (r && r.d < r.way.hw + .5) return r.way.paved ? r.way.c < 3 ? 'asphalt' : 'concrete' : 'dirt'; return r && r.d < r.way.hw + 1.3 ? 'gravel' : 'grass'; }

let swerve = 0, solidly = 0, firm = 0, foot = 0, rest = 0, idle = 0;               // idle: seconds since the handlebar was let go. foot: how far the pedal is down, -1 to 1. rest: it stands a moment between braking and going back. firm: the pull to one side that the rider has already countered at the handlebar
function step(dt) {
  const s = Math.sin(car.h), c = Math.cos(car.h); const { M, IZ, wheels, brake, lock: full, hands } = V; let vl = car.vx * s - car.vz * c, vs = car.vx * c + car.vz * s; const fast = Math.abs(vl), wet = AIR.uWet.value, grip = GRIP[under] * (1 - (1 - WET[under]) * wet);
  // springs: each wheel looks at the ground under it
  look(fast > .5 ? ROUGH[under] : 0, (fast * .45 + .4) * dt); let F = 0, turnP = 0, turnR = 0; const N = [0, 0, 0, 0];
  for (let i = 0; i < wheels.length; i++) {
    const { f, x: e, arm, spring: [k, damp, rest] } = wheels[i], x = rest + ground[i] - (car.y + car.pitch * f + car.roll * e), v = fresh ? 0 : clamp((x - squash[i]) / dt, -2.5, 5); squash[i] = x;
    N[i] = x > 0 ? clamp(k * x + damp * v * (v > 1.5 ? V.soak : 1) + (x > rest + V.travel ? k * (v > 0 ? 9 : 1.5) * (x - rest - V.travel) : 0), 0, M * G * V.most) : 0; F += N[i]; turnP += N[i] * f; turnR += N[i] * arm;
  }
  fresh = false; const down = F > M * G * .12; if (down && car.air > .1 && car.vy < -1) car.bump = Math.max(car.bump, Math.min(1, -car.vy / 6)); car.air = down ? 0 : car.air + dt;
  // steering: full lock when slow, only what the tyres can use when fast
  const hand = input.hand || pad.hand, dir = clamp(input.right - input.left + pad.steer, -1, 1), hold = V.hold * (1 + V.town * (1 - smooth((fast - 5) / 9))), less = vl > 0 && foot < 0 ? 1 + foot * .32 : 1, lim = Math.min(full, Math.atan((V.A + V.B) * grip * G * hold * less / Math.max(vl * vl, 1)) * (hand ? V.slide : 1)), rate = dir * car.turn < 0 || Math.abs(dir) < Math.abs(car.turn) ? hands[1] : hands[0] * (.55 + 1 * Math.abs(car.turn)); car.turn += clamp((dir - car.turn) * 14, -rate, rate) * dt; const aim = car.turn * lim; car.steer = car.turn * Math.min(full, lim + .035);
  // engine and gearbox
  const ask = clamp((input.down && vl > .4 ? 0 : input.up) - input.down + pad.gas, -1, 1); if (ask * foot < 0) foot = 0; const press = Math.abs(ask) < Math.abs(foot) ? 12 : ask < 0 && vl > .4 ? V.press : 7; foot += clamp(ask - foot, -press * dt, press * dt); rest = foot < 0 && vl > .4 ? .32 : rest - dt; const gas = foot < 0 && rest > 0 && vl <= .4 ? 0 : foot, reverse = vl < .4 && gas < 0 || vl < -.3 && gas <= 0, ratio = (reverse ? V.reverse : V.gears[car.gear - 1]) * V.final, wr = fast / V.RW * ratio * 9.549;
  if (car.shift > 0) car.shift -= dt; else if (!reverse) { if (wr > V.up && car.gear < V.gears.length && gas > 0) { car.gear++; car.shift = V.shift[0]; } else if (wr < V.down && car.gear > 1) { car.gear--; car.shift = V.shift[1]; } }
  const braking = gas < 0 && vl > .4 || gas > 0 && vl < -.4, pull = braking ? 0 : Math.abs(gas); car.brake = braking || !!hand || ask < 0 && !gas; car.load += (pull * (car.shift > 0 ? .1 : 1) - car.load) * (1 - Math.exp(-9 * dt));
  const spin = Math.max(wr, V.idle + pull * V.clutch); car.rpm += (clamp(car.shift > 0 ? spin * .86 : spin, ...V.revs) - car.rpm) * (1 - Math.exp(-14 * dt));
  let push = pull && car.shift <= 0 ? torque(Math.max(car.rpm, V.idle + 200)) * V.boost[reverse ? 0 : car.gear - 1] * ratio * .88 / V.RW * pull * (reverse ? -1 : 1) : 0; if (reverse && vl < -V.astern) push = 0; if (!pull && fast > 1) push = -Math.sign(vl) * M * V.drag;
  // tyres (spare: what braking may take of their grip, so that a bend is held on the brakes): sideways force grows with the slip angle, then lets go; what pulls or brakes is missing for turning
  let ahead = 0, aside = 0, twist = 0; const spare = Math.sqrt(1 - Math.min(.85, (car.turn * hold * less) ** 2 * 1.4)), cs = Math.cos(car.steer), sn = Math.sin(car.steer); let slip = 0;
  for (let a = 0; a < V.axles.length; a++) {
    const { f, x: side, on, share } = V.axles[a]; let load = 0; for (const i of on) load += N[i]; const vy = vs + car.w * f, go = vl - car.w * side, u = a ? go : go * cs + vy * sn, v = a ? vy : vy * cs - go * sn, cap = grip * load * (a ? 1.06 : 1); let X = a === 1 ? push : 0; if (braking) X -= Math.sign(vl) * M * brake[0] * Math.abs(gas) * (brake[a + 1] || 0);
    const lock = a === 1 && hand && fast > .2, want = Math.abs(X) / (cap || 1); if (braking) { const most = cap * spare ** (a + 1); X = clamp(X, -most, most); }; if (lock) X = -Math.sign(vl) * cap * V.grab; const crawl = a === 1 && pull ? (1 - smooth((fast - 2) / 4)) * M * G * .62 : 0, most = Math.max(cap, crawl), lost = Math.abs(X) > most; X = clamp(X, -most, most);            // crawl: help out of ditches at walking pace
    const angle = Math.atan2(v, Math.max(Math.abs(u), 1.2)), stop = share * Math.abs(v) / dt * .35, Y = clamp(-cap * (hand || solidly > 0 ? 1 : V.bite) * Math.sin(1.35 * Math.atan(8 * angle)) * Math.sqrt(Math.max(1 - (X / (cap || 1)) ** 2, .12)) * (lock ? V.locked : 1), -stop, stop);   // never more than stops the slide: no jitter when slow
    car.skid[a] = down ? Math.max(lock && fast > 1 ? 1 : 0, Math.abs(v) > .8 ? smooth((Math.abs(angle) - .14) / .16) : 0, fast > 2 && (braking || a) ? smooth((want - (braking ? .85 : 1.05)) / .2) : 0) : 0; slip = Math.max(slip, Math.abs(v) > .8 ? Math.min(1, Math.abs(angle) / .2) : 0, lost || lock && fast > 1 ? 1 : 0); const F = a ? X : X * cs - Y * sn, D = a ? Y : Y * cs + X * sn; ahead += F; aside += D; twist += f * D;
  }
  firm += (ahead - firm) * dt * 2; car.slip += (slip - car.slip) * (1 - Math.exp(-12 * dt)); const slopeP = V.pitch(ground), slopeR = V.roll(ground), off = LOOSE[under], ax = ahead / M, ay = aside / M; car.ax += (ax - car.ax) * Math.min(1, dt * 25); car.ay += (ay - car.ay) * Math.min(1, dt * 25);
  vl += (ax - (down ? G * slopeP : 0)) * dt; vl -= Math.sign(vl) * Math.min(Math.abs(vl), (down ? .14 + off * (.6 + fast * .045) + V.air * vl * vl : 0) * dt); if (down && !hand && !braking && vl > 7) vl -= Math.abs(car.turn) ** 2 * V.scrub * smooth((vl - 7) / 5) * dt; if (water > car.y) vl *= Math.exp(-Math.min(1, water - car.y) * V.wade * dt); vs += (ay - (down ? G * slopeR * .35 : 0)) * dt; car.w = (car.w + (twist + V.tug[ahead < firm ? 1 : 0] * (ahead - firm)) / IZ * dt) * Math.exp(-V.spin[down && !hand ? 0 : 1] * dt);
  let lane = 0; const road = car.road; idle = dir ? 0 : idle + dt; if (idle > .5 && vl > 3 && road && road.d < road.way.hw) { const a = Math.atan2(s * road.dz + c * road.dx, s * road.dx - c * road.dz), e = Math.abs(a) > Math.PI / 2 ? a - Math.sign(a) * Math.PI : a; if (Math.abs(e) < .35) lane = clamp(e, -.12, .12) * smooth(idle - .5); }      // hands off, it comes round gently to the way the street runs
  if (down && !hand && solidly <= 0 && fast > 1.5) car.w += (vl * Math.tan(aim) / (V.A + V.B) + lane + (Math.abs(vs) > fast * .12 ? Math.sign(vl) * Math.atan(vs / fast) * (braking ? 3 : 1.6) : 0) - car.w) * (1 - Math.exp(-V.keep * (1 - off * .6) * dt));             // the rider's own balance: the nose follows the handlebar, and out of a slide it follows the way
  if (!gas && Math.abs(vl) < .35) { vl = 0; vs *= Math.exp(-20 * dt); car.w *= Math.exp(-20 * dt); } if (hand && !gas && Math.abs(vl) < .4) vl = 0; car.h += car.w * dt;
  const S = Math.sin(car.h), K = Math.cos(car.h); car.vx = s * vl + c * vs; car.vz = -c * vl + s * vs; const X = car.x + car.vx * dt, Z = car.z + car.vz * dt; car.x = clamp(X, W.x0 + 40, W.x1 - 40); car.z = clamp(Z, W.z0 + 40, W.z1 - 40); if (car.x !== X) car.vx = 0; if (car.z !== Z) car.vz = 0; if (Math.hypot(car.x - X, car.z - Z) > 12) view.fresh = true;
  // the body rides on the springs
  car.vy += (F / M - G) * dt; car.y += car.vy * dt; car.wp = (car.wp + (turnP + M * ax * V.HCG) / V.IP * dt) * Math.exp(-(down ? .3 : 1.5) * dt); car.pitch += car.wp * dt;
  if (V.bank) { const w = solidly > 0 ? car.w : vl * Math.tan(aim) / (V.A + V.B), to = vl > 0 ? -clamp(Math.atan(vl * w / G), -V.bank, V.bank) * smooth(vl / 3) : 0; car.wr += ((to - car.roll) * 140 - car.wr * 21) * dt; } else car.wr = (car.wr + (turnR + M * ay * V.lever) / V.IR * dt) * Math.exp(-2 * dt); car.roll += car.wr * dt;
  const [tipP, tipR] = V.tilt, both = wheels.length === 4 ? [(N[0] + N[1]) * (N[2] + N[3]), (N[0] + N[2]) * (N[1] + N[3])] : [N[0] * N[1], down && tipR]; if (Math.abs(car.pitch - slopeP) > tipP && both[0]) { car.pitch = slopeP + clamp(car.pitch - slopeP, -tipP, tipP); car.wp = 0; } if (Math.abs(car.roll - slopeR) > tipR && both[1]) { car.roll = slopeR + clamp(car.roll - slopeR, -tipR, tipR); car.wr = 0; } car.pitch = clamp(car.pitch, -.7, .7); car.roll = clamp(car.roll, -.7, .7);
  const room = V.hubs.map(e => Math.min(3, wall(car.x + S * e, car.z - K * e, 'hard').d));                                       // 3 m is as far as wall() is sure about
  let veer = 0; const swing = Math.min(2, V.knock), rub = Math.exp(-V.rubs * dt), hit = (e, u, deep, nx, nz, hard = 1) => { solidly = .5;         // something solid stops, turns and scrapes the body at the point e ahead, u to the right
    const out = Math.min(deep, .4), arm = e * (K * nx + S * nz) + u * (K * nz - S * nx), n = car.vx * nx + car.vz * nz + car.w * arm, way = e < 0 ? -1 : 1, into = -way * (S * nx - K * nz), turning = way * gas > 0 && into > 0 && fast < 4, part = Math.abs(e) > V.tip && !turning ? 1 / (1 + arm * arm * swing) : 1; car.x += nx * out * part; car.z += nz * out * part; if (part < 1) car.h += out * part * arm * swing;
    const along = Math.abs(car.vx * -nz + car.vz * nx + car.w * (e * (K * -nz + S * nx) + u * (K * nx + S * nz))); if (along > 1.5 && along / 11 > car.scrape) { car.scrape = Math.min(1, along / 11); car.rub = [car.x + S * e + K * u - nx * .3, car.z - K * e + S * u - nz * .3, e, hard]; }
    if (n < 0) { const j = -n * 1.12 / (1 + arm * arm * V.knock); car.vx += j * nx; car.vz += j * nz; car.w = clamp(car.w + j * arm * V.knock, -V.whirl, V.whirl); const by = car.vx * -nz + car.vz * nx, f = -Math.sign(by) * Math.min(Math.abs(by), .3 * j); if (fast > 3 && n < -.4) { car.vx += f * -nz; car.vz += f * nx; } if (n < -1.5) car.bump = Math.max(car.bump, Math.min(1, -n / 9)); }
    if (along > 1.5 && dir * (K * nx + S * nz) < 0) { const lost = (car.vx * -nz + car.vz * nx) * (1 - rub); car.vx += nz * lost; car.vz -= nx * lost; }      // pressed against it by the handlebar
    const side = K * nx + S * nz; if (turning) { const to = Math.sign(Math.abs(side) > .35 ? side : dir || (Math.abs(side) > .08 ? side : 1)); veer += way * to * Math.sqrt(into) * (dir * to < 0 ? .5 : 2); }      // nose to the wall: it swings to the side that is steered to, else to the open one; hardly against the handlebar, or nobody could turn round in a street
  };
  for (const [e, u, R, hub, reach, corner] of V.probes) { if (room[hub] > reach) continue; const x = car.x + S * e + K * u, z = car.z - K * e + S * u, q = wall(x, z, 'hard'); if (q.d >= R) continue; let { nx, nz } = q;
    if (corner && q.d > .05 && S * nx - K * nz < -.48) { const t = u < 0 ? 1 : -1, free = wall(x + K * t * .55, z + S * t * .55, 'hard').d; if (free > R && free > q.d + .55 * t * (K * nx + S * nz) + .04) { nx = nx * .3 + K * t; nz = nz * .3 + S * t; const l = Math.hypot(nx, nz); nx /= l; nz /= l; } }      // only a front corner catches on a house that stands out a little: glance off
    hit(e, u, R - q.d, nx, nz);
  }
  for (const [x, z, r, hard] of solid) {                      // trunks and poles: the nearest point of the body box
    const X = x - car.x, Z = z - car.z, f = X * S - Z * K, l = X * K + Z * S, e = clamp(f, -V.back, V.front), u = clamp(l, -V.half, V.half), d = Math.hypot(f - e, l - u); if (d >= r) continue; let a = e - f, b = u - l, deep = r - d;
    if (d < .001) { const out = [[V.front - f, -1, 0], [f + V.back, 1, 0], [V.half - l, 0, -1], [l + V.half, 0, 1]].sort((p, q) => p[0] - q[0])[0]; deep = out[0] + r; a = out[1]; b = out[2]; } else { a /= d; b /= d; } hit(e, u, deep, S * a + K * b, -K * a + S * b, hard);
  }
  swerve += (clamp(veer, -1.7, 1.7) - swerve) * Math.min(1, dt * (veer * swerve > 0 || !swerve ? 9 : 3.5)); car.h += swerve * dt;                // swing the nose along the wall so nobody gets wedged; eased, or it trembles between two things
  rails(); const low = surface(car.x, car.z, car.y + 1.2) - .2; if (car.y < low) { car.y = low; if (car.vy < 0) car.vy *= -.2; }
}
export function rails(a = V.rail[0], b = V.rail[1]) {                                      // parapets keep it on a bridge deck
  const B = W.segB, S = W.seg, c = B.cell(car.x, car.z); if (c < 0) return;
  for (let k = B.start[c]; k < B.start[c + 1]; k++) { const i = B.items[k], o = W.ways[S.way[i]]; if (!o.bridge || o.c === PATH) continue; const L = S.len[i], dx = (S.bx[i] - S.ax[i]) / L, dz = (S.bz[i] - S.az[i]) / L, u = (car.x - S.ax[i]) * dx + (car.z - S.az[i]) * dz; if (u < 0 || u > L) continue; const o2 = (car.x - S.ax[i]) * -dz + (car.z - S.az[i]) * dx, m = Math.max(.3, o.hw - a - b * Math.abs(Math.sin(car.h) * dz + Math.cos(car.h) * dx)), y = S.ay[i] + (S.by[i] - S.ay[i]) * u / L; if (Math.abs(o2) < m || Math.abs(o2) > o.hw + .6 || Math.abs(car.y - y) > 1.6) continue; const e = Math.sign(o2), p = Math.min(Math.abs(o2) - m, .05); car.x += dz * e * p; car.z -= dx * e * p; const v = car.vx * -dz * e + car.vz * dx * e; if (v > 0) { car.vx += dz * e * v; car.vz -= dx * e * v; if (v > 1.5) car.bump = .3; } }
}
const held = {}; let buzz = 0;
export function gamepad(dt) {                                  // left stick steers, triggers are the pedals, A handbrake, B or left stick press horn, right stick looks around and pressed looks behind, X other vehicle, Y view, Select back to the road
  let p; try { p = [...navigator.getGamepads()].find(q => q?.connected); } catch {}                       // some pages may not use controllers
  const axis = i => { const a = p?.axes[i] || 0; return Math.abs(a) < .12 ? 0 : Math.sign(a) * ((Math.abs(a) - .12) / .88) ** 1.6; }, on = i => p?.buttons[i]?.pressed ? 1 : 0;
  pad.steer = axis(0); pad.fore = -axis(1); pad.gas = p ? p.buttons[7].value - p.buttons[6].value : 0; pad.hand = on(0); pad.back = on(11); pad.horn = on(1) || on(10); if (!p) return;
  for (const [i, what] of [[2, 'ride'], [3, 'view'], [8, 'road']]) { if (on(i) && !held[i]) pad.press?.(what); held[i] = on(i); }
  const x = axis(2), y = axis(3); if (x || y) gaze(x * 2.8 * dt, y * 1.7 * dt);
  const strong = Math.min(1, car.bump), weak = Math.min(1, car.slip * .4 + car.scrape * .6); buzz -= dt; if (buzz <= 0 && !still.matches && strong + weak > .12) { buzz = .1; p.vibrationActuator?.playEffect?.('dual-rumble', { duration: 120, strongMagnitude: strong, weakMagnitude: weak })?.catch?.(() => {}); }
}
// wedged: a pedal held for 2.5 s without getting anywhere (6 s when neither a wall nor water is in the way, only traffic), and it eases back the way it came; if that way is shut too it is put on the street
const trail = [], from = { x: 0, z: 0 }, pen = { x: 0, z: 0 }; let out = 0, wedged = 0, tried = 0, pent = 0;     // pent: seconds of pedal within 4 m of pen since it touched something or was helped there, half as fast while free
function ease(dt) {
  const last = trail.at(-1); if (!last) { out = 0; return; } const dx = last[0] - car.x, dz = last[1] - car.z, d = Math.hypot(dx, dz), go = Math.min(d, 2.6 * dt), k = d > .01 ? go / d : 1; car.x += dx * k; car.z += dz * k; car.h += clamp(Math.atan2(Math.sin(last[2] - car.h), Math.cos(last[2] - car.h)) * k, -1.2 * dt, 1.2 * dt); car.vx = dx * k / dt; car.vz = dz * k / dt; car.w = 0; out -= go; if (d < .06) trail.pop(); if (out <= 0) car.vx = car.vz = out = 0;
}
const rescue = () => { const { x, z } = car; place(x, z, car.h); car.aid = 2; if (Math.hypot(car.x - x, car.z - z) > 12) view.fresh = true; };      // the street may be far: then the picture cuts there
function unwedge(dt) {
  const moved = Math.hypot(car.x - from.x, car.z - from.z) > 1; if (moved) tried = 0; const pedal = Math.abs(input.up - input.down + pad.gas) > .3; if (Math.hypot(car.x - pen.x, car.z - pen.z) > 4) { pen.x = car.x; pen.z = car.z; pent = 0; } else if (pedal && (solidly > 0 || pent) && (pent += solidly > 0 ? dt : dt / 2) > 8) return rescue();
  if (moved || !pedal || input.hand || pad.hand) { from.x = car.x; from.z = car.z; wedged = 0; } else if (!out && (wedged += solidly > 0 || water > car.y ? dt : dt * .4) > 2.5) { wedged = 0; if (trail.length && !tried) { out = 4; tried = car.aid = 1; pent += 4; } else rescue(); }
  const t = trail.at(-1); if (!out && car.scrape < .05 && !car.air && (!t || Math.hypot(t[0] - car.x, t[1] - car.z) > .5) && wall(car.x, car.z).d > V.size.half + .1) { trail.push([car.x, car.z, car.h]); if (trail.length > 40) trail.shift(); } solidly -= dt;
}
let solid = [], tick = 0;                                           // equal steps that fill the frame exactly, so motion is even on any screen
export function drive(dt) {
  gamepad(dt); const n = Math.ceil(dt * 120); for (let i = 0; i < n; i++) { if (tick++ % 6 === 0) { car.road = nearestRoad(car.x, car.z, 26, 7); under = kind(); car.under = under; solid = posts(car.x, car.z); const r = river(car.x, car.z); water = r && r.d < 3 ? r.y : -1e9; } step(dt / n); if (out) ease(dt / n); } car.speed = car.vx * Math.sin(car.h) - car.vz * Math.cos(car.h); car.travelled += Math.abs(car.speed) * dt; unwedge(dt);
  car.clatter = 0; updateProps(dt, car); if (J) sync(dt); car.bump *= Math.exp(-6 * dt); car.scrape *= Math.exp(-14 * dt);
}

// ---------- the drawn vehicle: body on its springs, wheels on the road, lamps, dust
let seen = 0, wipe = 0; const near = [6, 6, 0];
function sync(dt) {
  const s = Math.sin(car.h), c = Math.cos(car.h), g = car.body, night = AIR.uNight.value, dim = Math.max(night, AIR.uWet.value * .35), slopeP = V.pitch(ground), slopeR = V.roll(ground), foot = V.wheels, drop = foot.map(({ f, x }, i) => clamp(ground[i] - (car.y + car.pitch * f + car.roll * x), -.12, .1)), front = V.body.lamp;
  g.position.set(car.x, car.y, car.z); g.rotation.set(car.pitch, -car.h, car.roll); J.hull.rotation.set((car.pitch - slopeP) * V.show[0], 0, (car.roll - slopeR) * V.show[1]); J.hull.position.y = J.rest + Math.sin(performance.now() * .05) * car.bump * .03 + (dt && car.load > .02 ? Math.sin(performance.now() * .11) * .0012 : 0);      // a little more lean than the numbers say, so it reads on screen
  J.wheels.forEach((w, i) => { const { r, steers, drives } = foot[i]; w.position.y = r + drop[i]; if (!drives || !(input.hand || pad.hand)) w.rotation.x -= car.speed * dt / r; if (steers) w.rotation.y = -car.steer; }); J.axles?.forEach((a, i) => { a.position.y = V.RW + (drop[i * 2] + drop[i * 2 + 1]) / 2; a.rotation.z = (drop[i * 2 + 1] - drop[i * 2]) / 2 / foot[1].x; }); J.foot?.(1 - smooth((Math.max(car.speed, -.3 * car.speed) - .4) / 1.2));       // backwards he walks it
 
  J.steer.quaternion.copy(J.tilt).multiply(turn.setFromAxisAngle(AXIS, -car.steer * V.turns)); loose(dt); J.head.rotation.set(-sway.x * .22, -car.steer * .7, -sway.z * .3); J.head.scale.setScalar(view.mode === 1 ? .001 : 1); J.chest?.(view.mode !== 1); if (J.swing) { J.swing.rotation.x = clamp(-car.speed * .012, -.3, .3) + sway.x * .5; J.trim.rotation.set(sway.x, 0, sway.z); J.fringe.rotation.x = sway.x * .8; J.cargo.rotation.set(sway.x * .05, 0, sway.z * .06); }
  if (J.dials) { J.dials[0].rotation.z = -2.36 - Math.min(125, Math.abs(car.speed) * 3.6) / 120 * 4.71; J.dials[1].rotation.z = -2.36 - car.rpm / 4000 * 4.71; }
  pool.position.y = drop.reduce((a, b) => a + b) / drop.length + .035; pool.position.z = V.shade[2]; pool.rotation.y = V.bank ? car.roll : 0; const sun = AIR.uSun.value, fall = .16 / Math.max(sun.y, .2); SHADE.uFall.value.set(-(sun.x * c + sun.z * s) * fall, -(sun.x * s - sun.z * c) * fall, V.RW, .24 * AIR.uAir.value.w / .62);
  J.lamp.set([0, dim * 1.3, car.brake ? 2.8 : dim * .9, dim * 8, dim * 1.2, car.speed < -.3 ? 5 : 0, dim * 4, .04 + dim]); AIR.uBeam.value.set(car.x - s * front[2] + c * front[0], car.y + front[1], car.z + c * front[2] + s * front[0], g.visible ? night : 0); AIR.uPair.value = V.pair; AIR.uBeamDir.value.set(s * Math.cos(car.pitch), Math.sin(car.pitch) - .03, -c * Math.cos(car.pitch));
  J.spot.set(car.x, car.z, s, -c); if (!dt || (seen += dt) > .15) { seen = 0; let open = 0; for (const e of [0, 1]) { let d = 3; const o = e ? 1 : -1; while (d < 15 && wall(car.x + c * o * d, car.z + s * o * d).d > 1.2) d += 1.6; near[e] = d; if (d >= 15) open += .5; } near[2] = open * ([.0, 1, .9, .8, .35, .4, .4][coverAt(car.x, car.z)] ?? .5); }
  const q = dt ? 1 - Math.exp(-3 * dt) : 1; J.street.x += (near[0] - J.street.x) * q; J.street.y += (near[1] - J.street.y) * q; J.street.z += (near[2] - J.street.z) * q; J.street.w = car.y;
  if (AIR.uWet.value > .3 || wipe % 6.283 > .1) wipe += dt * 4.4; J.wipers?.forEach((w, i) => { w.rotation.z = (i ? 1.05 : -1.05) * (1 - Math.cos(wipe)); });                                    // they finish their stroke before they rest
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
  const foot = V.wheels, v = Math.abs(car.speed), wet = AIR.uWet.value, soft = LOOSE[under] * (1 - wet), paved = under === 'asphalt' || under === 'concrete', rear = foot.filter(w => w.f < 0), any = () => rear[R() * rear.length | 0], few = Q.low ? .4 : 1; let wettest = 0;
  foot.forEach(({ f, x: u, axle }, i) => {
    const e = Math.sign(u) || (R() < .5 ? -1 : 1), x = car.x + s * f + c * u, z = car.z - c * f + s * u, y = ground[i], slide = car.skid[axle], ford = water - y > .03 ? Math.min(1, (water - y) * 3 + .3) : 0, pool = wet > .4 && paved && v > 4 && bumps(x * .23, z * .23) > .5 ? .8 : 0;
    mark(i, V.track[axle ? 1 : 0], x, y, z, paved && !car.air && !ford ? slide * (1 - .7 * wet) : 0);
    const throwing = car.air ? 0 : Math.max(ford * Math.min(1, v / 4), pool * Math.min(1, v / 11), wet > .4 && v > 6 && paved ? .16 * Math.min(1, v / 16) : 0); wettest = Math.max(wettest, throwing); drops[i] += dt * throwing * 170 * few;       // a sheet of drops to the side of each wheel
    while (drops[i] > 1) { drops[i]--; const out = e * (1 + R() * 2.6) * (.4 + throwing), up = (.7 + R() * 2.6) * (.45 + throwing * .7), on = R(); bit(1, x + c * e * .1 + some(.12), (ford ? water : y) + .06, z + s * e * .1 + some(.12), car.vx * (.2 + on * .5) + c * out, up, car.vz * (.2 + on * .5) + s * out, .006 + R() * R() * .022 * (.6 + throwing), .45 + R() * .3); if (R() < .07) puff(x + c * out * .1, (ford ? water : y) + .2, z + s * out * .1, car.vx * .4 + c * out * .7, .5, car.vz * .4 + s * out * .7, .2, .9 + throwing * .6, .6, .2 + .3 * throwing, 2); }
  });
  car.splash += (wettest - car.splash) * (1 - Math.exp(-12 * dt)); const mist = wet * smooth((v - 5) / 9);
  const green = under === 'grass' ? .35 : 1; dust += dt * Math.min(30, v * 2.4) * few * green * Math.max(soft, mist * .5, soft && car.slip > .6 ? 1 : 0); while (dust > 1) { dust--; const { f, x: e } = any(), back = f - .35; puff(car.x + s * back + c * e, car.y + .18, car.z - c * back + s * e, car.vx * .25 + some(.5), .35 + R() * .5, car.vz * .25 + some(.5), .22, 1.1 + v * .09, 1.2 + R(), (soft > .05 ? .55 * (green + 1) / 2 : .2) * Math.min(1, .3 + v / 9), soft > .05 ? 0 : 2); }
  const rub = paved && !wet ? Math.max(...car.skid) : 0; burn += dt * (rub > .5 && v > 3 ? 26 * rub * few * Math.min(1, V.M / 1500) : 0); while (burn > 1) { burn--; const { f, x: e } = car.skid[1] >= car.skid[0] ? any() : foot[R() * foot.filter(w => w.f > 0).length | 0]; puff(car.x + s * f + c * e, car.y + .12, car.z - c * f + s * e, car.vx * .3 + some(.4), .4 + R() * .4, car.vz * .3 + some(.4), .16, 1.1, .9 + R() * .5, .3 * rub, 2); }      // rubber smoke; a light vehicle makes little
  const [tx, ty, tz] = V.body.tail; smoke += dt * (3 + car.load * 11) * few * V.fume; while (smoke > 1) { smoke--; puff(car.x - s * tz + c * tx, car.y + ty, car.z + c * tz + s * tx, car.vx * .5 - s * .7, .25, car.vz * .5 + c * .7, .06, .5, .9, .07 + car.load * .16, 1); }
  if (car.scrape > .1) { const [X, Z, e, hard] = car.rub; spark += dt * car.scrape * 460 * few; while (spark > 1) { spark--; const on = R() * Math.max(0, e + V.back * .85), x = X - s * on, z = Z + c * on, y = car.y + .35 + R() ** 2 * .9; if (hard) bit(0, x + some(.1), y, z + some(.1), car.vx * R() * .6 + some(1.8), .5 + R() * 2.6, car.vz * R() * .6 + some(1.8), .013 + R() * .013, .22 + R() * .45); if (R() < .06) puff(x, y, z, car.vx * .2 + some(.4), .2, car.vz * .2 + some(.4), .12, .7, .7, .25, 2); } }      // from the touching point back along the side; most stay behind
  leaf += dt * (under === 'grass' && v > 4 && coverAt(car.x, car.z) < 4 ? v * 1.1 * few : 0); while (leaf > 1) { leaf--; const u = some(V.size.half), f = V.front * (.43 + R() * .57); bit(2, car.x + s * f + c * u, car.y + .15 + R() * .5, car.z - c * f + s * u, car.vx * .55 + some(1.5), 1 + R() * 2.2, car.vz * .55 + some(1.5), .025 + R() * .03, .7 + R() * .6); }
  stepPuffs(dt);
}
const turn = new THREE.Quaternion(), AXIS = new THREE.Vector3(0, 0, 1);
// ---------- cameras: a point that trails the vehicle by a moment, so it is always where the vehicle has just been, and the camera on a line behind it. The line turns with the vehicle and with the player's hand, never because of a wall: a house in the way only shortens it
export const VIEWS = ['Near', 'Normal', 'Far', 'Driver', 'High'], view = { mode: 0, step: 1, yaw: 0, tilt: 0, fresh: true, p: new THREE.Vector3(), look: new THREE.Vector3(), idle: 9 };       // mode: 0 behind, at one of three distances (step), 1 driver, 2 high. yaw, tilt: where the player looks, away from straight ahead
export const seat = (n = view.mode ? view.mode + 2 : view.step) => { if (n !== (view.mode ? view.mode + 2 : view.step)) { if (n > 2 || view.mode) { view.fresh = true; view.yaw = view.tilt = 0; } view.mode = Math.max(0, n - 2); if (n < 3) view.step = n; } return n; };       // the place in VIEWS, and how to take another
export const gaze = (x, y) => { const [lo, hi] = [[-.5, 1.2], [-1.1, V.cam.dip > .2 ? .1 : .4], [-.9, .6]][view.mode]; view.yaw += x; view.tilt = clamp(view.tilt + y, lo, hi); view.idle = Math.min(0, view.idle); };       // turns the player's eyes, all the way round and up and down within limits; idle below 0: a finger or button is still down. On a saddle not so far down that the ends of the arms show
const spring = () => ({ x: 0, v: 0 }), glide = (o, to, w, dt, now) => { if (now) { o.x = to; o.v = 0; } else { const e = Math.exp(-w * dt), q = o.x - to, c = o.v + w * q; o.x = to + (q + c * dt) * e; o.v = (o.v - w * c * dt) * e; } return o.x; };       // moves there without a jerk at either end, the same at any number of pictures a second
export const near2 = (x, z, R) => { const l = []; for (const list of [agents, ...parked.values()]) for (const g of list) if (g.kind.mass > 3000 && Math.abs(g.sx - x) < R && Math.abs(g.sz - z) < R) l.push(g); return l; };
// how far a camera can go back from a spot in one direction, and how far it should: a house stops it, and it stays out from under the eaves of that house; a jeepney or a truck, which are higher than the camera, only push it. Beside a wall it may come as close to it as the vehicle itself
let fenced = false; const garden = new Map(), house = (x, z) => {       // how far the next house is; the walls of plazas, yards and gates among the outlines of world.js are no houses, but the picture rises to look over them
  const q = wall(x, z, false), r = q.i < W.mapped ? null : W.solid[q.i]; if (!r) return q.d;
  if (!garden.has(q.i)) { let A = 0, L = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { A += r[j] * r[i + 1] - r[i] * r[j + 1]; L += Math.hypot(r[i] - r[j], r[i + 1] - r[j + 1]); } garden.set(q.i, Math.abs(A) / L < .6); }
  if (!garden.get(q.i)) return q.d; fenced ||= q.d < .35; return Math.max(q.d, 1);
};
export function sight(x, z, a, full, tall) {
  const s = -Math.sin(a), c = Math.cos(a), own = house(x, z), r = clamp(own - .1, .15, .35), near = clamp(own * .6, r, 1); let d = .4, over = 0, good = 0; fenced = false; while (d < 1.6 && house(x + s * d, z + c * d) < r) d += .2; while (d < full) { const q = house(x + s * d, z + c * d); if (q < r) break; if (q >= near) good = d; if (fenced) over ||= 1; d += Math.max(.25, q - r); }
  let soft = d < full ? Math.max(d - .9, Math.min(d, 1)) : full; if (house(x + s * soft, z + c * soft) < near) soft = Math.max(soft * .6, Math.min(soft, good)); for (const g of tall) { const S = Math.sin(g.sh), C = Math.cos(g.sh), X = x - g.sx, Z = z - g.sz; let t0 = 0, t1 = full; for (const [p, v, h] of [[X * S - Z * C, s * S - c * C, g.len / 2 + .3], [X * C + Z * S, s * C + c * S, g.kind.wide / 2 + .3]]) { const k = Math.abs(v) < 1e-6 ? 1e-6 : v, a = (-h - p) / k, b = (h - p) / k; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); } if (t0 > .8 && t1 - t0 > .5) soft = Math.min(soft, t0); }
  return [Math.min(d, full), soft, over];
}
// a low roof over the way (W.low: a line, half its width, how high one can pass under it): how high the picture may be at a spot; the limit rises again beside and before it
const roofed = (x, z) => { let y = 1e9; for (const [ax, az, bx, bz, half, up] of W.low || []) { const X = bx - ax, Z = bz - az, t = clamp(((x - ax) * X + (z - az) * Z) / (X * X + Z * Z), 0, 1); y = Math.min(y, up + Math.max(0, Math.hypot(x - ax - t * X, z - az - t * Z) - half) * .4); } return y; };
const still = matchMedia('(prefers-reduced-motion: reduce)'), DIST = [.72, 1, 1.5], RISE = [.03, .045, .1]; let behind = 0, waited = 0, backs = 0, was = 0, shake = 0, dark = 0, rush = 0, tight = 0, side = 0, turnBy = 0;
const at = { x: spring(), z: spring(), y: spring(), vx: spring(), vz: spring() }, yaw = spring(), hand = [spring(), spring()], arm = spring(), lead = spring(), slope = spring(), pace = spring(), rear = spring(), step0 = spring(), goal = spring(), clear = spring(), head = spring(), lean = spring(), dive = spring(), knock = spring(), jump = spring(), aside = spring(), duck = spring(), aim = spring();
export function follow(cam, dt) {
  const calm = still.matches, C = V.cam, eye = V.body.eye, v = Math.abs(car.speed), tau = Math.PI * 2, half = Math.tan(cam.fov * Math.PI / 360), upright = smooth((1 - cam.aspect) * 2); let now = view.fresh; view.idle += dt;
  if (view.idle > 2 && v > 2) { const n = Math.round(hand[0].x / tau) * tau; hand[0].x -= n; view.yaw = view.tilt = 0; } const own = view.idle > 2 ? 2.6 : 28, X = glide(hand[0], view.yaw, own, dt, now), Y = glide(hand[1], view.tilt, own, dt, now);       // looks ahead again when the player has let go for a while and drives on
  if (now) { yaw.x = car.h; was = car.speed; waited = backs = 0; } yaw.x += Math.round((car.h - yaw.x) / tau) * tau; const off = Math.abs(car.h - yaw.x); glide(yaw, car.h, 4.8 + 5 * smooth(off / .3), dt, now);       // small swings of the handlebar hardly turn it
  const vx = glide(at.vx, car.vx, 6, dt, now), vz = glide(at.vz, car.vz, 6, dt, now), x = glide(at.x, car.x + vx * .15, 9, dt, now), z = glide(at.z, car.z + vz * .15, 9, dt, now), k = glide(pace, Math.min(1, v / C.fast), 1.6, dt, now), tilt = glide(slope, V.pitch(ground), 4, dt, now), y = glide(at.y, car.y + car.speed * Math.sin(tilt) * .28, 6, dt, now);
  glide(dive, dt > 0 ? clamp((was - car.speed) / dt, -6, 11) : 0, 9, dt, now); was = car.speed; glide(knock, car.bump > .25 ? -car.bump * .07 : 0, 16, dt, now); glide(lean, car.roll, 9, dt, now); backs = car.speed < -1.2 ? backs + dt : 0; glide(rear, backs > .4 && !view.mode ? .2 : 0, 2.5, dt, now);       // going back it looks down on the ground around the vehicle
  const most = Math.atan(half * cam.aspect * .44), bend = glide(lead, car.speed > 1 ? clamp(Math.sign(car.w) * Math.max(0, Math.abs(car.w) - .1) * .8, -most, most) : 0, 4, dt, now), turned = input.back || pad.back ? 1 : 0, cut = now || turned !== behind; behind = turned; const round = X + behind * Math.PI; let wide, pitch, a = yaw.x + round;
  if (view.mode === 1) {                                      // the driver's head keeps still while the vehicle works under it; on an upright phone it sits farther back, or the hands are out of the picture
    J.hull.updateWorldMatrix(true, false); J.hull.localToWorld(view.p.set(eye[0] + (calm ? 0 : sway.z * .07), eye[1] - J.rest, eye[2] + (J.chest ? upright * .3 : 0) - (calm ? 0 : sway.x * .09))); view.p.y = glide(head, view.p.y + car.speed * Math.sin(tilt) * .125, 16, dt, now); a = car.h + bend * .5 + round; pitch = tilt * (behind ? -.8 : .8) - C.dip * Math.max(0, Math.cos(Math.min(2, Math.abs(Math.atan2(Math.sin(round), Math.cos(round))) * 1.5))) - Y; wide = C.wide;
  } else {
    const before = view.p.y, high = view.mode === 2, far = glide(step0, high ? Math.hypot(...C.high) / C.arm : DIST[view.step] * (1 + .25 * upright), 6, dt, now), full = C.arm * far + .8 * k, up = (behind ? -1 : 1) * tilt * .8 * Math.cos(X), el = clamp((high ? Math.atan2(C.high[1], C.high[0]) : RISE[0] + (far - DIST[0]) * .09) + rear.x + Y, -.5, 1.35) - up, flat = Math.cos(el), into = behind ? 0 : .4 * (1 - Math.min(1, Math.abs(X))); let room = full * flat, hop = 0; a += bend * into;      // in a bend the camera swings round the vehicle, to see where it goes
    if (!high) {                                              // looks a moment ahead, to come in early and softly; it goes back out late and slowly, or poles, gates and gaps would pump it
      const tall = near2(x, z, full + 12), free = b => sight(x, z, a + b, full * flat, tall)[1] / full / flat;
      if (cut) tight = side = turnBy = 0; else if (view.idle > 2) {      // across a narrow street there is no room behind: the arm turns to the open side, as little as it needs, and back when the vehicle has come round
        if (!side) { const own = car.speed < 2.5 ? free(0) : 1; tight = own < .42 ? tight + dt : 0; if (tight > .2) { const [l, r] = [-1, 1].map(s => Math.max(free(s * .5), free(s), free(s * 1.45))); tight = 0; if (Math.max(l, r) > own + .15) side = Math.abs(l - r) < .15 && Math.abs(car.h - yaw.x) > .05 ? Math.sign(yaw.x - car.h) : l > r ? -1 : 1; } }
        else { const b = Math.abs(turnBy); if (car.speed > 2.5) { turnBy = side * Math.max(0, b - 2.4 * dt); if (!turnBy) side = 0; } else if (free(turnBy) < .5) turnBy = side * Math.min(1.45, b + 2.2 * dt); else if (free(side * Math.max(0, b - .2)) > .56) { turnBy = side * Math.max(0, b - .8 * dt); if (!turnBy) side = 0; } }
      }
      a += glide(aside, turnBy, 5, dt, cut); const rate = yaw.v + hand[0].v + aside.v + lead.v * into, open = t => sight(x + vx * t, z + vz * t, a + rate * t, full * flat, tall), [d0, soft, over] = open(0); hop = over * 1.5; room = soft; for (const t of [.15, .3, .45]) { if (house(x + vx * t, z + vz * t) < .5) break; const [, s, o] = open(t); hop = Math.max(hop, o * 1.5); room = Math.min(room, s + 9 * (t - .15)); } room = Math.max(.4, room) / flat; if (room < goal.x) { goal.x = room; goal.v = 0; waited = 1.6; } else if ((waited -= dt) < 0 || cut) glide(goal, room, 1.1, dt, cut); glide(arm, goal.x, 12, dt, cut); dark = arm.x * flat > d0 ? dark + dt : 0; if (dark > .25 || dark && house(x - Math.sin(a) * arm.x * flat, z + Math.cos(a) * arm.x * flat) < .1) { rush = Math.min(21, Math.max(rush, -arm.v) + 260 * dt); arm.x -= Math.min(rush * dt, Math.max(0, arm.x - Math.max(.4, d0) / flat) * (1 - Math.exp(-22 * dt))); arm.v = Math.min(0, arm.v); } else rush = 0;       // a corner that slips in between for a moment is let pass
    } else { goal.x = glide(arm, full, 6, dt, cut); turnBy = side = 0; glide(aside, 0, 5, dt, true); }
    const L = arm.x * flat, short = 1 - arm.x / full, over = smooth((short - .55) / .4), X0 = x - Math.sin(a) * L, Z0 = z + Math.cos(a) * L, Y0 = y + C.up + C.lift * short + 1.9 * over + arm.x * Math.sin(el) + glide(jump, hop, 5, dt, cut), under = surface(X0, Z0, Math.max(Y0, y + 1)), low = under + (Y0 < y + 2.2 && wall(X0, Z0).d < .3 ? 2 : .55); view.p.set(X0, Y0 + glide(clear, Math.max(0, low - Y0), 10, dt, cut) + glide(duck, high ? 0 : Math.min(0, under + roofed(X0, Z0) - Y0), 10, dt, cut), Z0); if (view.p.y < low - .3) view.p.y = cut ? low - .3 : Math.min(low - .3, Math.max(view.p.y, before + 9 * dt));      // a bridge deck that comes in between is passed, not jumped onto
    pitch = -el + (high ? .33 : -jump.x / full * .85); const down = Math.atan2(view.p.y - Math.min(y, car.y + .3) - 1, Math.max((car.x - X0) * Math.sin(a) - (car.z - Z0) * Math.cos(a), .1)) - Math.atan(half * (.84 - .3 * over)); if (!high && down > -pitch) pitch += (-down - pitch) * (1 - smooth(-Y / .25)); pitch -= .13 * upright; const X1 = car.x - X0, Z1 = car.z - Z0; a += glide(aim, Math.atan2(X1 * Math.cos(a) + Z1 * Math.sin(a), X1 * Math.sin(a) - Z1 * Math.cos(a)) * smooth((Math.hypot(X1, Z1) - 1) / 2), 18, dt, cut); wide = 72 + 10 * k;       // no room behind: from above, over the roof. It looks straight at the vehicle, which so stays in the middle of the picture in every turn
  }
  if (!calm) pitch += knock.x - dive.x * (behind ? -.0019 : .0019); pitch = clamp(pitch, -1.5, 1.5); view.look.set(view.p.x + Math.sin(a) * Math.cos(pitch) * 20, view.p.y + Math.sin(pitch) * 20, view.p.z - Math.cos(a) * Math.cos(pitch) * 20); cam.position.copy(view.p); cam.lookAt(view.look);
  if (!calm && view.mode < 2) { shake += dt * (6 + k * 26); cam.rotateX(Math.sin(shake * 1.7) * .0009 * k); cam.rotateZ(Math.sin(shake * 1.13 + 2) * .0006 * k + (view.mode ? lean.x * C.bank : 0)); }
  view.fresh = false; const fov = Math.min(62 + upright * (view.mode ? 18 : 12), 2 * Math.atan(Math.tan(wide * Math.PI / 360) / cam.aspect) * 180 / Math.PI), near = view.mode === 1 ? C.near : view.mode || wall(view.p.x, view.p.z).d > 1.6 ? 1 : .25; if (Math.abs(cam.fov - fov) > .02 || cam.near !== near || cam.far !== 32000) { cam.fov = fov; cam.near = near; cam.far = 32000; cam.updateProjectionMatrix(); }
}
choose('tricycle');
