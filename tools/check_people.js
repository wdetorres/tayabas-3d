// Runs in the page: node tools/shot.mjs out views=street eval="return (await import('/tools/check_people.js')).default()"
// The jeepney gives up on a blocked lane after four seconds.
// A pretend jeepney, or another vehicle of js/garage.js, drives through town for some minutes, often along the kerb, and every person is measured at every step.
import { W, wall, surface, hash } from '../js/world.js';
import { people, updatePeople } from '../js/people.js';
import { GARAGE } from '../js/garage.js';
export default function check(minutes = 6, count = 60, ride = 'tricycle') {
  const size = GARAGE[ride].size, { half, ring } = size, R = ride === 'jeepney' ? 1.02 : half + .06, along = [ring[0], (ring[0] + ring[1]) / 2, ring[1]];
  const car = { x: 0, y: 0, z: 0, h: 0, vx: 0, vz: 0, speed: 0, size }, dt = 1 / 60, bad = [], say = (k, p, v) => { const b = bad.find(b => b[0] === k); if (b) { b[1]++; if (b[2].length < 12) b[2].push([+p.x.toFixed(1), +p.z.toFixed(1), v]); } else bad.push([k, 1, [[+p.x.toFixed(1), +p.z.toFixed(1), v]]]); };
  const roads = W.ways.filter(o => o.c < 7 && !o.bridge && o.len > 160 && Math.hypot(o.p[0], o.p[1]) < 1500); let step = 0, most = 0, sum = 0, start = 0, nearest = 9, hops = 0, runs = 0, slow = 0, slide = 0, slid = 0, stuck = 0, blocked = 0, times = [], poles = 0, pairs = 0, all = 0, close = 0;
  for (let r = 0; step < minutes * 3600; r++) {
    const o = roads[Math.floor(hash(r, 5) * roads.length)], fast = [8.3, 5, 11, 3][r & 3], aim = [0, .8, -1, 1][(r >> 2) & 3] * (o.hw + .5); let s = 3, i = 0, off = aim; car.speed = fast; const before = new Map();
    while (s < o.len - 4 && step < minutes * 3600) {
      const S = W.seg; let k = o.first; while (k < o.first + o.p.length / 3 - 2 && S.s[k] + S.len[k] < s) k++; const t = s - S.s[k], dx = (S.bx[k] - S.ax[k]) / S.len[k], dz = (S.bz[k] - S.az[k]) / S.len[k], v0 = car.speed;
      const cramped = wall(S.ax[k] + dx * t - dz * off, S.az[k] + dz * t + dx * off).d < 1.15; off += (cramped ? -Math.sign(off) : Math.sign(aim - off)) * 2 * dt;      // over the kerb wherever the walls leave room
      car.h = Math.atan2(dx, -dz); car.x = S.ax[k] + dx * t - dz * off; car.z = S.az[k] + dz * t + dx * off; car.y = surface(car.x, car.z); car.speed = Math.min(fast, v0 + 3 * dt); car.vx = dx * car.speed; car.vz = dz * car.speed; const was = car.speed;
      const t0 = performance.now(); updatePeople(dt, car, 0, count); const ms = performance.now() - t0; sum += ms; if (i > 2) times.push(ms); if (i <= 2) start = Math.max(start, ms); step++; i++; car.speed = Math.hypot(car.vx, car.vz); if (car.speed < was * .99) slow++; s += car.speed * dt; stuck = car.speed < .3 ? stuck + 1 : 0; if (stuck > 240) { blocked++; s += 9; stuck = 0; i = 0; } most = Math.max(most, people.list.length);
      for (const p of people.list) {
        const X = p.x - car.x, Z = p.z - car.z, a = X * dx + Z * dz, l = -X * dz + Z * dx; for (const c of along) { const d = Math.hypot(a - c, l) - R; if (d < nearest) nearest = d; if (d < .15 && i > 60) say('struck', p, [+d.toFixed(2), +a.toFixed(1), +l.toFixed(1), +car.speed.toFixed(1), +p.hop.toFixed(1), !!p.run, +p.alarm.toFixed(1), +wall(p.x, p.z).d.toFixed(2)]); }
        if (p.hop > 0) { if (!p.hopped) hops++; p.hopped = true; } else p.hopped = false; if (p.run) { if (!p.ran) runs++; p.ran = true; } else p.ran = false;
        const q = before.get(p); if (q) { const d = Math.hypot(p.x - q[0], p.z - q[1]); if (d > .30) say('jump', p, +d.toFixed(2)); if (!p.still && !p.run && !(p.hop > 0) && !(p.alarm > 0) && p.v > .5) { const g = p.t - q[2] + (p.t < q[2] ? 1 : 0), L = p.len * p.size * p.girth; slide += Math.abs(g * 2 * L - d); slid += d; } }
        before.set(p, [p.x, p.z, p.t]); all++; if (Math.hypot(X, Z) < 40) close++;
        if (step % 20 === 0) { const w = wall(p.x, p.z).d; if (w < .15) say('in a wall', p, +w.toFixed(2)); if (!(Math.abs(p.y - surface(p.x, p.z, p.y + 1)) < .35)) say('off the ground', p, p.y - surface(p.x, p.z, p.y + 1)); if (p.o && p.o.c > 0 && p.o.c < 7 && p.o.paved && p.o.len > 60) { const o = p.o, k = Math.round(p.s / 42), L = W.seg; let j = o.first; while (j < o.first + o.p.length / 3 - 2 && L.s[j] + L.len[j] < k * 42) j++; const u = (k * 42 - L.s[j]) / L.len[j], e = (o.id & 1 ? 1 : -1) * (o.hw + 1.3) / L.len[j], X = L.bx[j] - L.ax[j], Z = L.bz[j] - L.az[j]; if (k && k * 42 < o.len && Math.hypot(L.ax[j] + X * u - Z * e - p.x, L.az[j] + Z * u + X * e - p.z) < .28) poles++; } for (const q of people.list) if (q !== p && Math.hypot(q.x - p.x, q.z - p.z) < .3 && p.far < 90) pairs++; }
      }
    }
  }
  times.sort((a, b) => a - b); return { bad, most, people: +(all / step).toFixed(1), within40m: +(close / step).toFixed(1), ms: +(sum / step).toFixed(3), slowest: [.99, .999, 1].map(q => +times[Math.floor(q * (times.length - 1))].toFixed(1)), start: +start.toFixed(1), nearest: +nearest.toFixed(2), hops, runs, slow, blocked, slide: +(slide / slid).toFixed(3), overlaps: pairs, poles, checks: step };
}
