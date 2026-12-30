// Runs in the page: plays Pasada with the autopilot. Every passenger must be reachable, board, arrive and pay; the stamps must be kept.
//   node tools/shot.mjs out views=town time=0 q=low limit=100 "eval=return (await import('/tools/check_pasada.js')).run(12)"
import { inside } from '../js/main.js';
import { car, input, drive } from '../js/drive.js';
import { targets, fare, tipFor, ZONE } from '../js/pasada.js';
export async function run(trips = 12) {
  const m = inside(), P = m.pasada, out = { places: targets().length, done: [], bad: [] }, was = localStorage.getItem('pasada'); if (fare(0) !== 15 || fare(1000) !== 25 || tipFor(1) !== 20 || tipFor(.5, true) !== 5 || !ZONE.test('Angustias Zone II')) out.bad.push('fare');
  m.enter(); m.hold(null); P.start(); let clock = performance.now(); const press = name => [...document.querySelectorAll('#fare-go button')].find(b => b.textContent === name)?.click();
  for (let n = 0; n < trips; n++) {
    let k = 0; const id = () => P.now?.p?.id, rides = P.book.rides; for (; k < 60 * 400 && P.book.rides === rides; k++) {
      if (P.now.is === 'ask') press('Show the way'); if (m.goal && !m.ferry) m.ride(true); if (m.ferry) m.chauffeur(); else { for (const q in input) input[q] = 0; if (car.speed > .3) input.down = 1; } drive(1 / 60); P.step(1 / 60); clock += 1000 / 60; if (k % 5 === 0) m.guide(clock);
      if (!m.goal && Math.abs(car.speed) < .3 && k % 600 === 599) out.bad.push(['waits', P.now.is, id(), car.x | 0, car.z | 0]);
    }
    if (P.book.rides === rides) { out.bad.push(['not done', P.now.is, id(), car.x | 0, car.z | 0]); break; } out.done.push([document.getElementById('fare-say').textContent, Math.round(k / 60), document.getElementById('fare-note').textContent.match(/tip ₱\d+/)?.[0]]); press('Next passenger');
  }
  if ((JSON.parse(localStorage.getItem('pasada'))?.rides || 0) !== P.book.rides) out.bad.push('not kept'); P.end(); if (document.body.classList.contains('pasada') || m.goal) out.bad.push('did not end'); if (was) localStorage.setItem('pasada', was); else localStorage.removeItem('pasada'); return out;
}
