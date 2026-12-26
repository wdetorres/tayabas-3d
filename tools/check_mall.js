// Run in the page: (await import('/tools/check_mall.js')).default(). Drives round the block of the mall, over both forecourts and into the terminal yard with the chosen vehicle; ok when nothing sinks, floats, sticks or lies in a wall.
import { surface, wall } from '../js/world.js';
import { car, input, place, drive } from '../js/drive.js';
const F = (x, z) => [296.6 + x * .5885 + z * .8085, 173.1 - x * .8085 + z * .5885];                               // x along the front of the mall, z out of it
const TOURS = { block: [[-8, 13], [10, 13.6], [28, 13.6], [46, 8], [47, -8], [47, -30], [47, -50], [30, -57], [10, -57], [-4, -56], [-4, -40], [-4, -20], [-4, 0], [-4, 12]], forecourt: [[-4, 13], [14, 9.4], [22, 9.4], [36, 10.4], [46.5, 6]], nadera: [[47, 6], [44, -6], [43.8, -18]], yard: [[24, 13.6], [33, 18], [36, 25], [36, 29]] };
export default function check(top = 5) {
  const out = { ok: true, bad: [] };
  for (const [name, list] of Object.entries(TOURS)) for (const way of name === 'yard' || name === 'nadera' ? [1] : [1, -1]) {
    const P = list.map(p => F(...p)); if (way < 0) P.reverse(); const h = Math.atan2(P[1][0] - P[0][0], -(P[1][1] - P[0][1])); place(...P[0], h); Object.assign(car, { x: P[0][0], z: P[0][1], h, vx: 0, vz: 0, w: 0, y: surface(...P[0]) }); let at = 1, slow = 0, t = 0;
    for (; t < 3600 && at < P.length; t++) {
      while (at < P.length && Math.hypot(P[at][0] - car.x, P[at][1] - car.z) < 3) at++; if (at >= P.length) break;
      const a = Math.atan2(P[at][0] - car.x, -(P[at][1] - car.z)) - car.h, e = Math.atan2(Math.sin(a), Math.cos(a)), aim = Math.max(1.8, top / (1 + Math.abs(e) * 5)); input.left = e < 0 ? Math.min(1, -e * 3) : 0; input.right = e > 0 ? Math.min(1, e * 3) : 0; input.up = car.speed < aim ? 1 : 0; input.down = car.speed > aim + 3 ? 1 : 0; drive(1 / 30);
      const g = surface(car.x, car.z, car.y + 1.2), here = [name, way, Math.round(car.x), Math.round(car.z)]; if (car.y < g - .3) out.bad.push(['sunk', ...here]); if (car.y > g + 1.2 && !car.air) out.bad.push(['floating', ...here]); if (wall(car.x, car.z, 'hard').d < -.2) out.bad.push(['in a wall', ...here]); slow = Math.abs(car.speed) < .5 && t > 60 ? slow + 1 : 0; if (slow > 60) { out.bad.push(['stuck', ...here]); break; }
    }
    if (at < P.length) out.bad.push(['not finished', name, way, at]);
  }
  for (const k in input) input[k] = 0; for (const [n, x, z] of [['pole sign', 3.9, 2.2], ['tower', 42, 0], ['minibus', 13, 25.7], ['bank post', -10.2, -49.6], ['board', 16, 2.9], ['table', 68.6, 17.8]]) if (wall(...F(x, z), false).d > 0) out.bad.push(['not solid', n]); out.ok = !out.bad.length; out.bad = out.bad.slice(0, 20); return out;
}
