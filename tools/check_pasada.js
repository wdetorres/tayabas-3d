// Runs in the page: plays Pasada with the autopilot. Every passenger must be reachable, board, arrive and pay; the stamps must be kept.
//   node tools/shot.mjs out views=town time=0 q=low limit=100 "eval=return (await import('/tools/check_pasada.js')).run(12)"
import { inside } from '../js/main.js';
import { car, input, drive } from '../js/drive.js';
import { shops } from '../js/shops.js';
import { targets, stops, fare, tipFor, ZONE } from '../js/pasada.js';
import { at } from '../js/city.js';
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
  const m = inside(), P = m.pasada, out = { places: targets().length, fetched: [], done: [], bad: [] }, was = localStorage.getItem('pasada'); if (fare(0) !== 15 || fare(1000) !== 25 || tipFor(1) !== 20 || tipFor(.5) !== 10 || !ZONE.test('Angustias Zone II')) out.bad.push('fare');
  m.enter(); m.hold(null); P.start(); let clock = performance.now();
  for (let n = 0; n < trips; n++) {
    for (let t = 0; only && P.now?.p?.id !== only && t < 400; t++) P.start();
    let c = null;
    let k = 0; const id = () => P.now?.p?.id, rides = P.book.rides; for (; k < 60 * 400 && P.book.rides === rides; k++) {
      if (P.now?.c && P.now.is === 'fetch' && P.now.c !== c) { c = P.now.c; out.fetched.push(Math.round(c.L)); if (c.L > 220) out.bad.push(['far to fetch', c.L | 0, car.x | 0, car.z | 0]); }      // nobody rides across town for a passenger
      if (P.now?.is === 'fetch' && !P.now.led) { if (m.goal) out.bad.push('led without asking'); P.start(); }      // nobody leads to the next one: ask for it, as in the menu
      if (m.goal && !m.ferry) m.ride(true); if (m.ferry) m.chauffeur(); else { for (const q in input) input[q] = 0; if (car.speed > .3) input.down = 1; } drive(1 / 60); P.step(1 / 60); clock += 1000 / 60; if (k % 5 === 0) m.guide(clock);
      if (!m.goal && Math.abs(car.speed) < .3 && k % 600 === 599) out.bad.push(['waits', P.now.is, id(), car.x | 0, car.z | 0]);
    }
    if (P.book.rides === rides) { out.bad.push(['not done', P.now.is, id(), car.x | 0, car.z | 0]); break; } out.done.push([document.getElementById('fare-say').textContent, Math.round(k / 60), document.getElementById('fare-note').textContent]);        // the next one comes by itself
  }
  if ((JSON.parse(localStorage.getItem('pasada'))?.rides || 0) !== P.book.rides) out.bad.push('not kept'); P.end(); if (P.now || m.goal) out.bad.push('did not end'); if (was) localStorage.setItem('pasada', was); else localStorage.removeItem('pasada'); return out;
}
// the first Start: somebody waits straight ahead, every step is said once, and who drives past is left alone
export function first() {
  const m = inside(), P = m.pasada, bad = [], help = () => document.getElementById('help').textContent, step = (n = 1) => { for (let i = 0; i < n; i++) P.step(1 / 60); }; if (!P.start || P.book.rides) return { bad: ['run it in a fresh browser'] };
  m.enter(); m.hold(null); P.start(true); const c = P.now.c, was = [car.x, car.z]; if (c.L > 60 || m.way.turns.length) bad.push(['not straight ahead', c.L]); step(); if (!/to go/.test(help())) bad.push(help()); if (!P.learning) bad.push('no lesson');
  car.speed = 5; step(); if (!/passenger/.test(help())) bad.push(help()); car.x += c.L + 90; step(); if (P.on || m.goal || !/look around/.test(help())) bad.push(['still led', help()]);       // driven on
  car.speed = 0; [car.x, car.z] = was; P.start(true); const s = P.now.c; car.bump = 0; car.x = s.x; car.z = s.z; step(40); if (P.now.is !== 'ride') bad.push('nobody gets in'); step(7 * 60); if (!/Going to/.test(help())) bad.push(help()); if (P.now.L > 700) bad.push(['long first ride', P.now.L]);
  const e = P.now.s; car.x = e.x; car.z = e.z; step(40); if (P.now.is !== 'paid') bad.push('nobody pays'); step(7 * 60); if (!/pasada/.test(help()) || P.now?.is !== 'fetch' || P.on || P.learning || m.goal) bad.push(['the end', help()]);
  const n = P.now.c; car.x = n.X; car.z = n.Z; step(60); if (P.now.is !== 'fetch' || !P.hail) bad.push('gets in without being asked'); m.offer(); if (m.deal?.text !== 'Give a ride') bad.push(['no button', m.deal?.text]); m.act(); if (P.now.is !== 'ride') bad.push('the button does nothing'); P.end(); localStorage.removeItem('pasada'); return { bad };
}
// from every place one brings somebody to, the next passenger waits close by, and looking for one is not felt
export function near() {
  const m = inside(), P = m.pasada, bad = []; m.enter(); m.hold(null); P.start(); let most = 0, ms = 0;
  for (const p of stops()) { m.startDrive(...at(...p.at), p); for (let i = 0; i < 6; i++) { P.end(); const t = performance.now(); P.start(); ms = Math.max(ms, performance.now() - t); const L = P.now.c?.L ?? 1e4; most = Math.max(most, L); if (L > 160) bad.push([p.id, Math.round(L)]); } } P.end(); return { most: Math.round(most), ms: Math.round(ms), bad };
}
