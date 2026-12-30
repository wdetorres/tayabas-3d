// Walks the town without hands: gets off at many streets, walks to the nearest shop doors and back, and looks for what may not happen: inside a wall or a vehicle, stuck, a lost tricycle.
import { inside } from '../js/main.js';
import { car, input, view, mount } from '../js/drive.js';
import { getOff, stroll } from '../js/walk.js';
import { updateTraffic, fillTraffic, agents } from '../js/traffic.js';
import { shops } from '../js/shops.js';
import { W, wall, nearestRoad, street, surface } from '../js/world.js';
const keys = o => { for (const k in input) input[k] = 0; Object.assign(input, o); };
function walkTo(x, z, near, seconds, bad, run = 1) {        // straight there, round whatever stands in the way; gives up after a while
  let best = 1e9, slow = 0, aside = 0, e = 1; for (let t = 0; t < seconds * 60; t++) { const d = Math.hypot(x - car.x, z - car.z); if (d < near) { keys({}); return true; } if (d < best - .02) { best = d; slow = 0; } else if (aside <= 0 && ++slow > 20) { aside = 50 + 20 * Math.floor(t / 300); e = -e; slow = 0; best = 1e9; } aside--; view.yaw = Math.atan2(x - car.x, car.z - z) + (aside > 0 ? e * 1.5 : 0); view.idle = 0; keys({ up: 1, run }); stroll(1 / 60); const w = wall(car.x, car.z).d; if (w < .1) { bad.push(['in a wall', +w.toFixed(2), Math.round(car.x), Math.round(car.z)]); return false; } if (Math.abs(car.y - surface(car.x, car.z, car.y + 1)) > .6) bad.push(['in the air', Math.round(car.x), Math.round(car.z)]); }
  keys({}); return false;
}
// every door from the street before it, on foot; part of parts
export function doors(part = 0, parts = 1) {
  const m = inside(), bad = [], far = [], list = shops().filter((s, i) => i % parts === part); m.enter();
  for (const s of list) {
    const r = nearestRoad(s.x, s.z, 22, 7, street); m.startDrive(s.x, s.z, null); if (!getOff()) { bad.push(['no room to get off', s.id]); continue; } const l = { ...car.left };
    car.x = r.x; car.z = r.z; car.y = surface(r.x, r.z); const ok = walkTo(s.x, s.z, 1.6, 25, bad); if (!ok) far.push([s.id, +Math.hypot(s.x - car.x, s.z - car.z).toFixed(1)]); mount(); if (car.foot || car.left || Math.hypot(car.x - l.x, car.z - l.z) > .01 || !car.size.line[1]) bad.push(['tricycle lost', s.id]);
  }
  return { doors: list.length, bad, notReached: far };
}
// along the streets of the town, a minute's run each
export function streets(part = 0, parts = 1) {
  const m = inside(), bad = [], stuck = [], all = W.ways.filter(o => street(o) && o.len > 60 && Math.hypot(o.p[0], o.p[1]) < 700).filter((o, i) => i % 3 === 0).filter((o, i) => i % parts === part); m.enter(); let metres = 0;
  for (const o of all) { const n = o.p.length - 3; m.startDrive(o.p[0], o.p[1], null); if (!getOff()) { bad.push(['no room to get off', o.id]); continue; } car.x = o.p[0]; car.z = o.p[1]; car.y = surface(car.x, car.z); let ok = true; for (let i = 3; i <= n && ok; i += 3) { ok = walkTo(o.p[i], o.p[i + 1], 2.5, 60, bad); if (!ok) stuck.push([o.id, o.name, Math.round(car.x), Math.round(car.z)]); } metres += o.len; mount(); }
  return { streets: all.length, metres: Math.round(metres), bad: bad.slice(0, 20), stuck };
}
// traffic and somebody who got off in the middle of it: nobody drives through the tricycle or the walker, and it still gets by
export function traffic(spots = [[-60, -160], [109, -124], [97, 9], [300, 20], [-160, -110], [230, 150]], off = true) {       // off: false for the same without getting off, to compare
  const m = inside(), out = []; m.enter();
  for (const [x, z] of spots) {
    m.startDrive(x, z, null); if (off) getOff(); fillTraffic(car, 60); let hits = 0, struck = 0, passed = new Set(), worst = 0; const l = car.left || car, deep = (o, g) => { const s = Math.sin(g.h), c = Math.cos(g.h), X = o.x - g.x, Z = o.z - g.z; return Math.min(g.len / 2 + .2 - Math.abs(X * s - Z * c), g.kind.wide / 2 + (o === car ? .15 : .5) - Math.abs(X * c + Z * s)); };
    for (let t = 0; t < 60 * 90; t++) { updateTraffic(1 / 60, car, 60); keys({}); if (off) stroll(1 / 60); for (const g of agents) { const d = deep(l, g); if (d > 0) { hits++; worst = Math.max(worst, d); } if (deep(car, g) > .05) struck++; if (Math.hypot(g.x - l.x, g.z - l.z) < 5) passed.add(g); } }
    out.push({ x, z, passed: passed.size, hits, worst: +worst.toFixed(2), struck, jam: agents.filter(g => g.wait > 20 && Math.hypot(g.x - l.x, g.z - l.z) < 40).length }); mount();
  }
  return out;
}
