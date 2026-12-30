// On foot. The one that walks is the same `car` everything else looks at (map, way, traffic, people), only small; what was ridden waits as car.left. js/drive.js lets off and on, js/people.js draws the figure.
import * as THREE from 'three';
import { car, input, pad, view, gamepad, rails, sight, dismount, near2 } from './drive.js';
import { W, wall, surface, river, nearestRoad, street, PATH, clamp, smooth } from './world.js';
import { agents, parked } from './traffic.js';
import { people } from './people.js';
import { stepPuffs } from './jeepney.js';
import { props, updateProps } from './props.js';
import { posts } from './posts.js';

const WALK = 1.75, RUN = 3.7, R = .27, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), still = matchMedia('(prefers-reduced-motion: reduce)');
// a vehicle as an oblong: how deep the point is in it with r around, and the shortest way out
function inBox(x, z, g, r) {
  const s = Math.sin(g.h), c = Math.cos(g.h), X = x - g.x, Z = z - g.z, f = X * s - Z * c, l = X * c + Z * s, F = g.front + r, B = g.back + r, H = g.half + r; if (f > F || f < -B || Math.abs(l) > H) return null;
  const e = l < 0 ? -1 : 1, q = [[F - f, s, -c], [B + f, -s, c], [H - l * e, c * e, s * e]].sort((a, b) => a[0] - b[0])[0]; return [q[1] * q[0], q[2] * q[0]];
}
const box = g => ({ x: g.sx ?? g.x, z: g.sz ?? g.z, h: g.sh ?? g.h, front: g.len / 2, back: g.len / 2, half: g.kind.wide / 2 }), left = () => ({ ...car.left, ...car.left.size });
const boxes = (x, z, R = 8) => { const l = car.left ? [left()] : []; for (const list of [agents, ...parked.values()]) for (const g of list) if (Math.hypot(g.x - x, g.z - z) < R) l.push(box(g)); return l; };
const dry = (x, z) => { const r = river(x, z); return !r || r.d > 0 || r.y - surface(x, z, car.y + 1) < .5; };

// the nearest free place beside the vehicle, on the side of the footpath if that is free; false when there is none
export function getOff() {
  const s = Math.sin(car.h), c = Math.cos(car.h), { half, front, back } = car.size, list = boxes(car.x, car.z, 12);
  for (const [f, l] of [[0, half + .5], [0, -half - .5], [-.8, half + .5], [-.8, -half - .5], [-back - .6, 0], [front + .6, 0]]) { const x = car.x + s * f + c * l, z = car.z - c * f + s * l; if (wall(x, z).d < R + .05 || !dry(x, z) || Math.abs(surface(x, z, car.y + 1) - car.y) > .9 || list.some(g => inBox(x, z, g, R)) || posts(x, z).some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] + R)) continue;
    const a = car.h + view.yaw * (view.mode ? 0 : 1); dismount(x, z, car.h); view.yaw = a; view.tilt = 0; view.fresh = true; return true; }
  return false;
}
let near = [], solid = [], tick = 0;
export function stroll(dt) {
  gamepad(dt); if (!car.foot) return; const fx = input.right - input.left + pad.steer, fy = input.up - input.down + pad.fore, m = Math.min(1, Math.hypot(fx, fy)), fast = input.run || pad.hand, want = m < .08 ? 0 : fast ? RUN * m : m > .999 && !input.stick ? WALK : WALK * Math.min(1, m / .7) + (RUN - WALK) * smooth((m - .75) / .25);       // keys walk and Shift runs; the stick and the thumb do both by how far they are pushed
  if (want) { const to = view.yaw + Math.atan2(fx, fy), d = wrap(to - car.h); car.h += d * (1 - Math.exp(-11 * dt)); car.speed += (want * Math.max(0, Math.cos(d)) - car.speed) * (1 - Math.exp(-8 * dt)); if (view.idle > .6) view.yaw += clamp(fx, -1, 1) * (fy < -.3 ? .3 : 1) * .95 * dt * Math.min(1, car.speed / WALK); }       // the picture comes round to the way one goes
  else car.speed *= Math.exp(-14 * dt); if (!want && car.speed < .03) car.speed = 0; if (car.eating > 0 && !want) car.h += wrap(view.yaw + Math.PI - car.h) * (1 - Math.exp(-8 * dt));      // he turns to the player to eat, so that it can be seen
  if (tick++ % 6 === 0) { car.road = nearestRoad(car.x, car.z, 26, 7); const r = car.road; car.under = r && r.d < r.way.hw + .5 ? r.way.paved ? r.way.c < 3 ? 'asphalt' : 'concrete' : 'dirt' : 'grass'; solid = [...posts(car.x, car.z), ...props.near().filter(p => p.d < 9 && p.slot && p.slot.t < 0).map(p => [p.x, p.z, p.k.r * .8])]; }
  near = boxes(car.x, car.z); const n = Math.max(1, Math.ceil(dt * 90)), h = dt / n, x0 = car.x, z0 = car.z; for (let i = 0; i < n; i++) step(h);
  const g = surface(car.x, car.z, car.y + 1); car.y += (g - car.y) * (1 - Math.exp(-16 * dt)); car.vx = (car.x - x0) / dt; car.vz = (car.z - z0) / dt; const went = Math.hypot(car.vx, car.vz); if (went < car.speed) car.speed += (went - car.speed) * (1 - Math.exp(-10 * dt)); car.travelled += went * dt; car.bump = car.scrape = car.slip = car.splash = car.clatter = car.load = 0; car.brake = false;
  updateProps(dt, car); stepPuffs(dt);
}
function step(dt) {
  const x0 = car.x, z0 = car.z; car.x += Math.sin(car.h) * car.speed * dt; car.z -= Math.cos(car.h) * car.speed * dt; const out = (x, z) => { car.x += x; car.z += z; };
  for (const g of near) { const q = inBox(car.x, car.z, g, R); if (q) out(...q); }
  for (const [x, z, r] of solid) { const X = car.x - x, Z = car.z - z, d = Math.hypot(X, Z); if (d < r + R && d > .001) out(X / d * (r + R - d), Z / d * (r + R - d)); }
  for (const p of people.list) { const X = car.x - p.x, Z = car.z - p.z, d = Math.hypot(X, Z); if (d < .5 && d > .001) out(X / d * (.5 - d) * .5, Z / d * (.5 - d) * .5); }
  for (let i = 0; i < 2; i++) { const q = wall(car.x, car.z); if (q.d < R) out(q.nx * (R - q.d), q.nz * (R - q.d)); } rails(.35, 0);
  const up = surface(car.x, car.z, car.y + 1) - surface(x0, z0, car.y + 1); if (wall(car.x, car.z).d < Math.min(.1, wall(x0, z0).d - .001) || up > .5 || up < -1.2 || !dry(car.x, car.z) && dry(x0, z0) || car.x < W.x0 + 40 || car.x > W.x1 - 40 || car.z < W.z0 + 40 || car.z > W.z1 - 40) { car.x = x0; car.z = z0; car.speed *= .8; }       // squeezed between two things, a drop, deep water, the edge of the map: not that way
}

// ---------- the camera: behind the shoulders, at the height of the eyes; the walker stays in the middle, a house in the way only brings it nearer
const P = new THREE.Vector3(), at = { x: 0, y: 0, z: 0, a: 0, el: 0, arm: 3 };
export function trail(cam, dt) {
  const now = view.fresh, upright = smooth((1 - cam.aspect) * 2), k = w => now ? 1 : 1 - Math.exp(-w * dt), full = 3.3 + .5 * upright; view.idle += dt; at.x += (car.x - at.x) * k(16); at.z += (car.z - at.z) * k(16); at.y += (car.y - at.y) * k(9); at.a = now ? view.yaw : at.a + wrap(view.yaw - at.a) * k(20); at.el += (clamp(.16 + view.tilt, -.3, 1.15) - at.el) * k(20);
  const flat = Math.cos(at.el), [, soft, over] = sight(at.x, at.z, at.a, full * flat, near2(at.x, at.z, 14)), free = Math.max(.35, soft) / flat, s = Math.sin(at.a), c = Math.cos(at.a); at.arm += (free - at.arm) * (free < at.arm ? k(18) : k(2.5)); const L = at.arm * flat, short = 1 - at.arm / full, X = at.x - s * L, Z = at.z + c * L;
  P.set(X, Math.max(at.y + 1.5 + at.arm * Math.sin(at.el) + .35 * short + over * .5, surface(X, Z, at.y + 1.5) + .3), Z); view.p.copy(P); const dx = at.x - X, dy = at.y + 1.32 + .2 * short - P.y, dz = at.z - Z, l = Math.hypot(dx, dy, dz) || 1; view.look.set(P.x + dx / l * 20, P.y + dy / l * 20, P.z + dz / l * 20); cam.position.copy(P); cam.lookAt(view.look);
  car.ghost = at.arm < .85; view.fresh = false; const fov = Math.min(56 + upright * 10, 2 * Math.atan(Math.tan(76 * Math.PI / 360) / cam.aspect) * 180 / Math.PI); if (Math.abs(cam.fov - fov) > .02 || cam.near !== .2) { cam.fov = fov; cam.near = .2; cam.far = 32000; cam.updateProjectionMatrix(); }
}
