// Runs inside the page: drives a short scene with exact 60 Hz frames and lays every so many of them side by side over the page, so one screenshot shows the movement.
//   node tools/shot.mjs out size=2560x1440 motion=1 views=street eval="return (await import('/tools/film.js')).film('stop')"
import { car, input, view, place, drive } from '../js/drive.js';
import { W, surface, wall, nearestRoad } from '../js/world.js';
const K = (t, k) => [t, k], fast = (v, h = car.h) => { car.vx = Math.sin(h) * v; car.vz = -Math.cos(h) * v; car.speed = v; car.gear = v > 14 ? 4 : v > 9 ? 3 : v > 5 ? 2 : 1; };
// where it starts [x, z, heading], what is set up there, the keys from which second on, seconds before the first picture
export const SCENES = {
  start: { at: [57, -127, 3.77], keys: [K(0, {}), K(.1, { up: 1 })] },
  stop: { at: 'road', set: () => fast(16), keys: [K(0, { up: 1 }), K(.5, { down: 1 })], every: .1 },
  corner: { at: 'road', set: () => fast(13), keys: [K(0, { up: .5 }), K(.3, { up: .5, right: 1 }), K(1.5, { up: 1 })], every: .15 },
  hand: { at: 'road', set: () => fast(15), keys: [K(0, { up: 1 }), K(.4, { right: 1, hand: 1 }), K(1.5, { right: 1, up: 1 }), K(2, { up: 1 })], every: .15 },
  jump: { at: 'road', set: () => { fast(16); car.y += 1.2; car.vy = 2; }, keys: [K(0, { up: 1 })], every: .1 },
  scrape: { at: [350.7, -6.8, .72], exact: 1, set: () => fast(11), keys: [K(0, { up: 1, right: .5 })], wait: .15, every: .05 },
  props: { at: [6.2, -171.9, 2.226], exact: 1, set: () => fast(9), keys: [K(0, { up: 1 }), K(2.2, { down: 1 })], wait: .4, every: .13 },
  ford: { at: [682.3, 457.1, -1.07], exact: 1, set: () => fast(8), keys: [K(0, { up: 1 })], wait: .5, every: .15 },
};
const flat = () => { let best = null; for (const o of W.ways) if (o.c < 3 && !o.bridge && o.hw > 3.2) for (let i = 0; i + 9 < o.p.length; i += 3) { const [x, y, z] = [o.p[i], o.p[i + 1], o.p[i + 2]]; void z; const r = nearestRoad(x, y, 5, 3); if (!r) continue; let far = 0; for (let d = 0; d < 260; d += 10) { const q = nearestRoad(x + r.dx * d, y + r.dz * d, 12, 3); if (!q || q.d > 1.2 || Math.abs(surface(x + r.dx * d, y + r.dz * d) - surface(x, y)) > 3) break; far = d; } if (!best || far + o.hw * 4 > best.s) best = { s: far + o.hw * 4, x, z: y, h: Math.atan2(r.dx, -r.dz), hw: o.hw, far }; } return best; };
let road;
export async function film(name, opt = {}) {
  const s = { every: .12, wait: 0, ...(typeof name === 'string' ? SCENES[name] : name), ...opt }, n = opt.n || 16, cols = opt.cols || 4, cv = document.getElementById('view'); document.getElementById('film')?.remove();
  if (s.at === 'road') { road ||= flat(); place(road.x, road.z, road.h); } else if (Array.isArray(s.at)) { place(...s.at); if (s.exact) { car.x = s.at[0]; car.z = s.at[1]; car.h = s.at[2]; car.y = surface(car.x, car.z); } }
  view.mode = opt.cam || 0; view.fresh = true; let next, now = performance.now() + 50; const real = window.requestAnimationFrame; await new Promise(r => setTimeout(r, 0)); window.requestAnimationFrame = f => { next = f; return 0; }; await new Promise(r => setTimeout(r, 120));
  const sheet = document.createElement('canvas'), g = sheet.getContext('2d'), w = innerWidth / cols, h = innerHeight / Math.ceil(n / cols), log = []; sheet.id = 'film'; sheet.width = innerWidth; sheet.height = innerHeight; sheet.style.cssText = 'position:fixed;inset:0;z-index:99;width:100vw;height:100vh';
  const step = () => { now += 1000 / 60; const f = next; next = null; f(now); }; for (let i = 0; i < 90; i++) step(); s.set?.(); view.fresh = true; let t = 0, k = 0;
  while (k < n) { const keys = s.keys.filter(q => q[0] <= t + 1e-6).at(-1)[1]; for (const i in input) input[i] = keys[i] || 0; s.each?.(t); step(); t += 1 / 60; if (t >= s.wait + k * s.every) { const b = opt.crop || 1, W0 = cv.width, H0 = cv.height; g.drawImage(cv, W0 * (1 - b) / 2, H0 * (1 - b) * (opt.low ?? .62), W0 * b, H0 * b, (k % cols) * w, Math.floor(k / cols) * h, w - 3, h - 3); g.fillStyle = '#fff'; g.font = '20px sans-serif'; g.fillText(`${(t).toFixed(2)} s  ${(car.speed * 3.6).toFixed(0)} km/h`, (k % cols) * w + 8, Math.floor(k / cols) * h + 24); log.push([+car.x.toFixed(1), +car.z.toFixed(1), +car.h.toFixed(2), +car.speed.toFixed(1), +car.pitch.toFixed(3), +car.roll.toFixed(3), +car.scrape.toFixed(2), car.under]); k++; } }
  for (const i in input) input[i] = 0; document.body.append(sheet); window.requestAnimationFrame = real; for (;;) { const at = await new Promise(real); if (at > now) { next?.(at); break; } }      // the game's own clock may only go forward
  return opt.log ? log : [road && [Math.round(road.x), Math.round(road.z), +road.h.toFixed(2), road.far, road.hw], log.at(0), log.at(-1)];
}
