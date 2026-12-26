// Runs inside the page, faster than real time: the driver of "Ride there" on ways between landmarks of the town, with traffic. It has to arrive, to stop there, and to stay off the walls.
//   node tools/shot.mjs out views=town time=0 limit=200 "eval=return (await import('/tools/check_ride.js')).run()"
import { inside } from '../js/main.js'; import { PLACES } from '../js/places.js'; import { at } from '../js/city.js'; import { car, drive, choose } from '../js/drive.js'; import { updateTraffic, wanted, fillTraffic } from '../js/traffic.js';
export function run(n = 24, reach = 1100, budget = 55000, ride = 'tricycle') {
  const M = inside(), near = PLACES.filter(p => Math.hypot(...at(...p.at)) < reach), out = { rides: 0, km: 0, seconds: 0, touches: 0, bad: [] }, t0 = performance.now(), dt = 1 / 60; let seed = 11; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  M.enter(); choose(ride);
  for (let i = 0; i < n && performance.now() - t0 < budget; i++) {
    const a = near[i % near.length], b = near[(i + 1 + Math.floor(R() * (near.length - 1))) % near.length]; M.startDrive(...at(...a.at), a); const [x, z] = at(...b.at); M.lead({ x, z, look: b, name: b.short }); if (!M.goal) { out.bad.push(`${a.id} to ${b.id}: no way`); continue; }
    M.ride(true); fillTraffic(car, wanted(car, false, false)); const L = M.way.L; let t = 0, was = false, touches = 0, still = 0, longest = 0, where = null; const late = 40 + L / 2.2;
    for (; t < late && (M.ferry || Math.abs(car.speed) > .5); t += dt) { car.bump = Math.max(car.bump, updateTraffic(dt, car, wanted(car, false, false))); M.chauffeur(); drive(dt); out.km += Math.abs(car.speed) * dt / 1000; if (M.goal) M.guide(1e7 + t * 1000); const rub = car.scrape > .05 || car.bump > .2; if (rub && !was) { touches++; where ||= [car.x | 0, car.z | 0]; } was = rub; still = Math.abs(car.speed) < .3 ? still + dt : 0; longest = Math.max(longest, still); }
    out.rides++; out.seconds += t; out.touches += touches; if (M.goal) out.bad.push(`${a.id} to ${b.id}: not there after ${t | 0} s, ${M.way.L - M.way.at | 0} of ${L | 0} m left at ${car.x | 0}, ${car.z | 0}, stood ${longest | 0} s`); else if (touches > 3) out.bad.push(`${a.id} to ${b.id}: ${touches} touches, first at ${where}`); M.lead(null); M.ride(false);
  }
  out.km = +out.km.toFixed(1); out.kmh = +(out.km / out.seconds * 3600).toFixed(1); out.seconds |= 0; return out;
}
