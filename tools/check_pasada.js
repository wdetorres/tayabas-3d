// Runs in the page: plays Pasada with the autopilot. Every passenger must be reachable, board, arrive and pay; the stamps must be kept.
//   node tools/shot.mjs out views=town time=0 q=low limit=100 "eval=return (await import('/tools/check_pasada.js')).run(12)"
import { inside } from '../js/main.js';
import { car, input, drive } from '../js/drive.js';
import { shops } from '../js/shops.js';
import { targets, fare, tipFor, ZONE } from '../js/pasada.js';
// every door can be bought at: the price goes down, never below nothing, a shirt is worn and all of it is kept
export function buys() {
  const m = inside(), P = m.pasada, B = P.book, bad = [], was = JSON.stringify(B), list = shops(), kept = () => JSON.parse(localStorage.getItem('pasada'));
  for (const s of list) {
    if (!m.shops.near(s.x, s.z, 9)) bad.push(['not found', s.id]); B.money = 1000; const o = m.shops.offer(s); if (o.price) { if (!(o.price > 0) || !o.run() || B.money !== 1000 - o.price || kept().money !== B.money) bad.push(['price', s.id]); } else o.run(); if (s.shirt && (B.shirt !== s.shirt || kept().shirt !== s.shirt)) bad.push(['shirt', s.id]);
    if (s.shirt) { m.shops.offer(s).run(); if (B.shirt) bad.push(['own shirt', s.id]); } else { B.money = o.price - 1; m.shops.offer(s).run(); if (B.money !== o.price - 1) bad.push(['too poor', s.id]); }
  }
  if (new Set(B.shirts).size !== B.shirts.length) bad.push('a shirt twice'); Object.assign(B, JSON.parse(was)); P.keep(); return { shops: list.length, bad };
}
export async function run(trips = 12, only) {       // only: the id of the one place every passenger shall ask for
  const m = inside(), P = m.pasada, out = { places: targets().length, done: [], bad: [] }, was = localStorage.getItem('pasada'); if (fare(0) !== 15 || fare(1000) !== 25 || tipFor(1) !== 20 || tipFor(.5) !== 10 || !ZONE.test('Angustias Zone II')) out.bad.push('fare');
  m.enter(); m.hold(null); P.start(); let clock = performance.now();
  for (let n = 0; n < trips; n++) {
    for (let t = 0; only && P.now?.p?.id !== only && t < 400; t++) P.start();
    let k = 0; const id = () => P.now?.p?.id, rides = P.book.rides; for (; k < 60 * 400 && P.book.rides === rides; k++) {
      if (m.goal && !m.ferry) m.ride(true); if (m.ferry) m.chauffeur(); else { for (const q in input) input[q] = 0; if (car.speed > .3) input.down = 1; } drive(1 / 60); P.step(1 / 60); clock += 1000 / 60; if (k % 5 === 0) m.guide(clock);
      if (!m.goal && Math.abs(car.speed) < .3 && k % 600 === 599) out.bad.push(['waits', P.now.is, id(), car.x | 0, car.z | 0]);
    }
    if (P.book.rides === rides) { out.bad.push(['not done', P.now.is, id(), car.x | 0, car.z | 0]); break; } out.done.push([document.getElementById('fare-say').textContent, Math.round(k / 60), document.getElementById('fare-note').textContent]);        // the next one comes by itself
  }
  if ((JSON.parse(localStorage.getItem('pasada'))?.rides || 0) !== P.book.rides) out.bad.push('not kept'); P.end(); if (P.now || m.goal) out.bad.push('did not end'); if (was) localStorage.setItem('pasada', was); else localStorage.removeItem('pasada'); return out;
}
