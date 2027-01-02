// Runs in the page: plays Pasada with the autopilot. Every passenger must be reachable, board, arrive and pay; the stamps must be kept.
//   node tools/shot.mjs out views=town time=0 q=low limit=100 "eval=return (await import('/tools/check_pasada.js')).run(12)"
import { inside } from '../js/main.js';
import { car, input, drive, place, choose } from '../js/drive.js';
import { shops } from '../js/shops.js';
import { targets, stops, fare, tipFor, ZONE, PAINTS } from '../js/pasada.js';
import { point } from '../js/nav.js';
import { at } from '../js/city.js';
import { LOOKS } from '../js/figure.js';
// every door can be bought at: the price goes down, never below nothing, a shirt is worn and all of it is kept
export function buys() {
  const m = inside(), P = m.pasada, B = P.book, bad = [], was = JSON.stringify(B), list = shops(), kept = () => JSON.parse(localStorage.getItem('pasada'));
  for (const s of list) {
    B.bag = car.bag = ''; if (!m.shops.near(s.x, s.z, 9)) bad.push(['not found', s.id]); B.money = 1000; const o = m.shops.offer(s); if (o.price) { if (!(o.price > 0) || !o.run() || B.money !== 1000 - o.price || kept().money !== B.money) bad.push(['price', s.id]); } else o.run(); if (s.shirt && (B.shirt !== s.shirt || kept().shirt !== s.shirt)) bad.push(['shirt', s.id]);
    if (s.shirt) { m.shops.offer(s).run(); if (B.shirt) bad.push(['own shirt', s.id]); } else { B.money = o.price - 1; m.shops.offer(s).run(); if (B.money !== o.price - 1) bad.push(['too poor', s.id]); }
  }
  if (new Set(B.shirts).size !== B.shirts.length) bad.push('a shirt twice'); Object.assign(B, JSON.parse(was)); car.bag = !!B.bag; car.eating = 0; P.keep(); return { shops: list.length, bad };
}
// things to take along: what is bought at the known stalls, one bag at a time, who can be given it and who cannot
export function gives() {
  const m = inside(), P = m.pasada, B = P.book, S = m.shops, bad = [], was = JSON.stringify(B), kept = () => JSON.parse(localStorage.getItem('pasada')), of = id => shops().find(s => id === 'red stall' ? Math.hypot(s.x - 61.2, s.z + 125.9) < 6 && s.dish === 'Pansit habhab' : `${s.id}` === `${id}`);
  for (const [id, dish, price] of [['s2', 'Budin', 45], [20700, 'Budin', 45], [20697, 'Suman', 20], [22105, 'Yema cake', 100], ['red stall', 'Pansit habhab', 30]]) {
    const s = of(id); if (!s || s.dish !== dish || s.price !== price) { bad.push(['door', id, s?.dish, s?.price]); continue; } B.bag = car.bag = ''; car.eating = 0; B.money = price; const take = dish !== 'Pansit habhab'; if (take !== !!S.stall(s.x, s.z)) bad.push(['from the seat', id]); S.offer(s).run();
    if (B.money || (take ? kept().bag !== dish || !car.bag || car.eating : B.bag || !car.eating)) bad.push(['bought', id]); if (take && (S.near(s.x, s.z, .5) === s || S.stall(s.x, s.z))) bad.push(['a second bag', id]); B.bag = car.bag = ''; B.money = price - 1; if (S.stall(s.x, s.z)) bad.push(['cannot pay', id]); S.offer(s).run(); if (B.bag || B.money !== price - 1) bad.push(['too poor', id]);
  }
  const one = (look, more) => ({ look: LOOKS.findIndex(l => l.id === look), kind: 'stand', still: true, told: 9, wait: 0, ...more }), no = (why, p) => { B.bag = 'Budin'; if (S.give(p)) bad.push(['gives to', why]); };
  no('a boy', one('boy')); no('a girl', one('girl')); no('one who sits', one('polo', { stool: [0, 0] })); no('a seller', one('duster', { post: { seller: true } })); no('one with a bag', one('duster', { bag: true })); no('nobody', null);
  { const s = of('s2'), e = document.getElementById('act'), x = car.x, z = car.z, had = car.foot; car.eating = 0; B.bag = car.bag = ''; B.money = 45; car.foot ||= true; car.left ||= { x: 1e6, z: 0, h: 0, size: { back: 1, front: 1, half: 1 } }; car.x = s.x; car.z = s.z; m.offer(); e.click(); if (B.bag !== 'Budin') bad.push(['the button does not buy', e.textContent]); car.x = x; car.z = z; if (!had) { car.foot = false; car.left = null; } B.bag = 'Budin'; }
  const p = one('duster'), g = S.give(p); if (g?.text !== 'Give budin') bad.push(['offer', g?.text]); g?.run(); if (!p.bag || B.bag || car.bag || kept().bag || S.give(p)) bad.push('given');
  Object.assign(B, JSON.parse(was)); car.bag = !!B.bag; car.eating = 0; P.keep(); return { bad };
}
export async function run(trips = 12, only) {       // only: the id of the one place every passenger shall ask for
  const m = inside(), P = m.pasada, out = { places: targets().length, fetched: [], done: [], bad: [] }, was = localStorage.getItem('pasada'); if (fare(0) !== 15 || fare(1000) !== 25 || tipFor(1) !== 20 || tipFor(.5) !== 10 || !ZONE.test('Angustias Zone II')) out.bad.push('fare');
  m.enter(); m.hold(null); P.start(); let clock = performance.now();
  for (let n = 0; n < trips; n++) {
    for (let t = 0; only && P.now?.p?.id !== only && t < 400; t++) P.start();
    let c = null;
    let k = 0; const trail = [], id = () => P.now?.p?.id, rides = P.book.rides; for (; k < 60 * 400 && P.book.rides === rides; k++) {
      if (P.now?.c && P.now.is === 'fetch' && P.now.c !== c) { c = P.now.c; out.fetched.push(Math.round(c.L)); if (c.L > 220) out.bad.push(['far to fetch', c.L | 0, car.x | 0, car.z | 0]); }      // nobody rides across town for a passenger
      if (P.now?.is === 'fetch' && !P.now.led) { if (m.goal) out.bad.push('led without asking'); P.start(); }      // nobody leads to the next one: ask for it, as in the menu
      if (m.goal && !m.ferry) m.ride(true); if (m.ferry) m.chauffeur(); else { for (const q in input) input[q] = 0; if (car.speed > .3) input.down = 1; } drive(1 / 60); P.step(1 / 60); clock += 1000 / 60; if (k % 5 === 0) m.guide(clock); if (k % 1200 === 0) trail.push([P.now?.is, car.x | 0, car.z | 0, +car.speed.toFixed(1), !!m.goal, !!m.ferry]);
      if (!m.goal && Math.abs(car.speed) < .3 && k % 600 === 599) out.bad.push(['waits', P.now.is, id(), car.x | 0, car.z | 0]);
    }
    if (P.book.rides === rides) { out.bad.push(['not done', P.now.is, id(), car.x | 0, car.z | 0, trail]); break; } out.done.push([document.getElementById('fare-say').textContent, Math.round(k / 60), document.getElementById('fare-note').textContent]);        // the next one comes by itself
  }
  if ((JSON.parse(localStorage.getItem('pasada'))?.rides || 0) !== P.book.rides) out.bad.push('not kept'); P.end(); if (P.now || m.goal) out.bad.push('did not end'); if (was) localStorage.setItem('pasada', was); else localStorage.removeItem('pasada'); return out;
}
// the first Start: somebody waits straight ahead, every step is said once, and who drives past is left alone
export function first() {
  const m = inside(), P = m.pasada, bad = [], help = () => document.getElementById('help').textContent, step = (n = 1) => { for (let i = 0; i < n; i++) P.step(1 / 60); }; if (!P.start || P.book.rides) return { bad: ['run it in a fresh browser'] };
  document.getElementById('door-street').click(); if (P.now.p.id !== 'basilica') bad.push('first destination'); const c = P.now.c, was = [car.x, car.z]; if (c.L > 60 || m.way.turns.length) bad.push(['not straight ahead', c.L]); step(); if (!/to go/.test(help())) bad.push(help()); if (!P.learning) bad.push('no lesson');
  car.speed = 5; step(); if (!/passenger/.test(help())) bad.push(help()); car.x += c.L + 90; step(600); if (P.on || m.goal || !/look around/.test(help())) bad.push(['still led', help()]);       // driven on
  car.speed = 0; [car.x, car.z] = was; P.start(true); const s = P.now.c; car.bump = 0; car.x = s.x; car.z = s.z; step(40); if (P.now.is !== 'ride') bad.push('nobody gets in'); step(7 * 60); if (!/Going to/.test(help())) bad.push(help()); if (P.now.L > 700) bad.push(['long first ride', P.now.L]);
  const e = P.now.s, intro = !['basilica', 'glorietta'].includes(P.now.p.id); car.x = e.x; car.z = e.z; step(40); if (P.now.is !== 'paid') bad.push('nobody pays'); step(7 * 60); if (/pasada/.test(help()) !== intro || P.now?.is !== 'fetch' || P.on || P.learning || m.goal) bad.push(['the end', help()]);
  const n = P.now.c; car.x = n.X; car.z = n.Z; step(60); if (P.now.is !== 'fetch' || !P.hail) bad.push('gets in without being asked'); m.offer(); if (m.deal?.text !== 'Give a ride') bad.push(['no button', m.deal?.text]); m.act(); if (P.now.is !== 'ride') bad.push('the button does nothing'); P.end(); localStorage.removeItem('pasada'); return { bad };
}
// by heart: the way goes out after some metres, comes back for who stands still or goes wrong, and only who needed no help knows the place
export function heart() {
  const m = inside(), P = m.pasada, B = P.book, bad = [], was = localStorage.getItem('pasada'), old = JSON.stringify(B); m.enter(); m.hold(null); let clock = performance.now();
  const step = n => { for (let i = 0; i < n; i++) { P.step(1 / 60); clock += 1000 / 60; if (i % 5 === 0) m.guide(clock); } }, go = s => { const w = m.way, [x, z] = point(w, Math.min(w.L, s)); car.x = x; car.z = z; car.speed = 5; car.bump = 0; step(5); };
  const ride = () => { P.end(); P.start(); const c = P.now.c; car.x = c.x; car.z = c.z; car.speed = 0; car.bump = 0; step(40); if (P.now?.is !== 'ride') bad.push('nobody gets in'); return P.now; }, end = () => { const e = P.now.s; car.x = e.x; car.z = e.z; car.speed = 0; step(40); if (P.now.is !== 'paid') bad.push(['nobody pays', P.now.is]); };
  if (!B.rides) { ride(); end(); P.end(); }       // the lesson keeps its line
  Object.assign(B, { rides: 5, known: {}, stamps: {}, lost: 0, money: 0, told: 1, paints: [0], paint: 0, parts: [], tried: {}, want: '' });
  let n = ride(), id = n.p.id; if (m.goal.dark) bad.push('dark at once'); go(m.way.L * .5); if (!m.goal.dark || !document.getElementById('guide').hidden) bad.push('still lit'); go(m.way.L * .7); if (n.helped) bad.push('help without need'); const L = n.L; end(); if (!B.known[id] || B.money !== fare(L) + 40) bad.push(['not known', B.money]);
  n = ride(); id = n.p.id; go(m.way.L * .5); car.speed = 0; if (Math.hypot(car.x - n.s.x, car.z - n.s.z) > 40) { step(7 * 60); if (!n.helped || m.goal.dark) bad.push('no help for who stands'); if (!document.getElementById('help').textContent.includes(n.p.short)) bad.push('no name for who stands'); end(); if (B.known[id] || !B.stamps[id]) bad.push('known with help'); }
  n = ride(); const who = n.look; go(m.way.L * .5); go(m.way.at); { const back = at(...stops().map(p => [Math.hypot(at(...p.at)[0] - n.s.x, at(...p.at)[1] - n.s.z), p]).sort((a, b) => b[0] - a[0])[0][1].at); m.startDrive(...back); car.speed = 5; step(400); if (!n.helped) bad.push('no help for who is wrong'); if (n.look !== who) bad.push(['somebody else gets out', n.look]); } P.end(); step(5); if (P.now?.is !== 'fetch') bad.push('nobody waits after an end');
  B.lost = 2; n = ride(); if (!B.stamps[n.p.id]) { go(m.way.L * .6); if (m.goal.dark) bad.push('dark for who needs the line'); } P.end();
  P.start(); { const p = P.now.p, c = P.now.c; stops().forEach(q => { B.known[q.id] = 1; }); delete B.known[p.id]; B.lost = 0; B.stamps[p.id] = 1; car.x = c.x; car.z = c.z; car.speed = 0; step(40); go(m.way.L * .5); const last = P.now; end(); if (!B.paints.includes(PAINTS.length - 1) || !/Gold/.test(document.getElementById('fare-heart').textContent)) bad.push(['no gold', last && [last.p.id, last.dark, last.helped, last.L | 0, last.all | 0]]); } P.end();
  B.money = 200; P.mine(); const b = document.querySelectorAll('#mine-list button'); b[1].click(); document.getElementById('mine-buy').click(); if (B.money !== 50 || B.paint !== 1 || car.coat !== PAINTS[1][1]) bad.push(['paint', B.money, B.paint]); P.mine(); document.querySelectorAll('#mine-list button')[2].click(); document.getElementById('mine-buy').click(); if (B.money !== 50 || B.paint !== 1) bad.push('too poor'); m.closeAll();
  for (const k in B) delete B[k]; Object.assign(B, JSON.parse(old)); P.keep(); P.end(); if (was) localStorage.setItem('pasada', was); else localStorage.removeItem('pasada'); return { bad };
}
// what money is for: it shows one goal, the first fares reach it, the button leads there and buys it, parts are seen and bring more, and a goal can be picked
export async function money() {
  const m = inside(), P = m.pasada, B = P.book, bad = [], was = localStorage.getItem('pasada'), old = JSON.stringify(B), $ = id => document.getElementById(id), step = n => { for (let i = 0; i < n; i++) P.step(1 / 60); }, goal = () => $('money').querySelector('span').textContent, ride = () => { P.end(); P.start(); const c = P.now.c; car.x = c.x; car.z = c.z; car.speed = 0; car.bump = 0; step(40); const e = P.now.s; car.x = e.x; car.z = e.z; step(40); if (P.now?.is !== 'paid') bad.push('nobody pays'); };
  m.enter(); m.hold(null); Object.assign(B, { rides: 5, money: 0, known: {}, stamps: {}, bag: '', paints: [0], paint: 0, parts: [], tried: {}, want: '' }); car.eating = 0; step(1); if ($('money').hidden || !/habhab ₱30/.test(goal())) bad.push(['no goal', goal()]);
  ride(); if (B.money < 35) bad.push(['one ride is not enough for the first', B.money]); step(60); if ($('money').querySelector('strong').textContent !== `₱${B.money}`) bad.push('the sum does not follow'); m.offer(); if (m.deal?.text !== 'Go for pansit habhab') bad.push(['not offered', m.deal?.text]); else m.act();
  const s = m.shops.door('Pansit habhab'), had = B.money; if (Math.hypot(s.x - car.x, s.z - car.z) > 14 && !m.goal) bad.push('not led'); m.lead(null); place(s.x + Math.sin(s.h) * 4, s.z - Math.cos(s.h) * 4, s.h + Math.PI / 2); m.offer(); if (m.deal?.text !== 'Pansit habhab' || m.deal.price !== 30) bad.push(['no button at the door', m.deal?.text]); else m.act(); if (B.money !== had - 30 || !B.tried['Pansit habhab'] || !car.foot || !(car.eating > 0)) bad.push(['not eaten', B.money, car.foot, car.eating]);
  step(1); if (!/^Budin/.test(goal())) bad.push(['next', goal()]); $('mount').click(); car.eating = 0; P.go({ id: 'Budin', taste: true }); { const b = m.shops.door('Budin'); m.lead(null); car.x = b.x + Math.sin(b.h) * 4; car.z = b.z - Math.cos(b.h) * 4; B.money = 45; m.offer(); m.act(); if (B.bag !== 'Budin' || B.money || car.foot || m.goal) bad.push(['budin', B.bag, B.money, car.foot]); }
  Object.assign(B, { paints: [0, 1], tried: { Budin: 1, 'Pansit habhab': 1, Suman: 1 }, bag: '', money: 249 }); if (P.wish().id !== 'flaps') bad.push(['flaps', P.wish()]); B.parts = ['flaps']; if (P.wish().id !== 'lights' || P.wish().ready) bad.push(['lights', P.wish()]); ride(); m.offer(); if (!/lights/.test(m.deal?.text) || m.deal.price !== 250) bad.push(['part not offered', m.deal?.text]); else { const h = B.money; m.act(); if (B.money !== h - 250 || !car.parts.includes('lights') || /lights/.test(m.deal?.text)) bad.push('not fitted'); }
  B.known = {}; B.money = 0; ride();
  const label = $('fare-tip').textContent, all = +$('fare-note').textContent.match(/^\+₱(\d+)$/)?.[1];
  if (!label.includes('₱20 tip') || !label.includes('₱10 upgrades') || all !== B.money) bad.push(['parts mixed into tip', label, all, B.money]);
  { P.end(); P.start(); const c = P.now.c; place(c.x, c.z, car.h); step(40); B.money = 100; P.go({ id: 'Yema cake', taste: true }); if (P.now?.is !== 'ride' || P.wish().id !== 'Yema cake') bad.push('the passenger is thrown out'); B.want = ''; P.end(); }
  B.money = 10; P.food(); const pick = [...document.querySelectorAll('#food-list button')].find(b => /Yema/.test(b.textContent)); pick.click(); if (B.want !== 'Yema cake' || P.wish().id !== 'Yema cake' || !$('food').open || B.money !== 10) bad.push('not picked'); m.closeAll(); Object.assign(B, { tried: { 'Pansit habhab': 1, Budin: 1, Suman: 1, 'Yema cake': 1 }, parts: ['flaps', 'lights', 'rails'] }); if (P.wish()) bad.push('never done');
  // the workshop: what is tapped is on the tricycle at once, costs nothing until it is bought, comes off again when the window closes, and can be saved for
  { const tap = id => document.querySelector(`#mine [data-id="${id}"]`).click(), buy = $('mine-buy'); Object.assign(B, { money: 160, parts: [], paints: [0], paint: 0, want: '' }); m.closeAll(); P.mine(); tap('paint:2'); if (car.coat !== PAINTS[2][1] || B.money !== 160 || B.paint || buy.hidden) bad.push(['tried on', car.coat, B.money]); m.closeAll(); await new Promise(r => setTimeout(r, 60)); if (car.coat !== null) bad.push(['stays without paying', car.coat]);
    P.mine(); tap('lights'); if (!car.parts.includes('lights') || B.parts.length || !/Save up/.test(buy.textContent)) bad.push(['too dear', buy.textContent]); buy.click(); if (B.want !== 'lights' || B.money !== 160 || !buy.disabled) bad.push(['not saved for', B.want]); tap('paint:2'); buy.click(); if (B.money !== 10 || B.paint !== 2 || !buy.hidden) bad.push(['not bought', B.money]); tap('paint:9'); if (!buy.hidden) bad.push('gold is for sale'); m.closeAll(); await new Promise(r => setTimeout(r, 60)); if (car.coat !== PAINTS[2][1] || car.parts.length) bad.push(['not kept', car.coat, car.parts]); } Object.assign(B, { parts: ['flaps', 'lights', 'rails'], want: '' });
  step(1); if (goal()) bad.push('a goal after the last');
  P.end(); for (const k in B) delete B[k]; Object.assign(B, JSON.parse(old)); P.keep(); if (was) localStorage.setItem('pasada', was); else localStorage.removeItem('pasada'); return { bad };
}
// from every place one brings somebody to, the next passenger waits close by, and looking for one is not felt
export function near() {
  const m = inside(), P = m.pasada, bad = []; m.enter(); m.hold(null); P.start(); let most = 0, ms = 0;
  for (const p of stops()) { m.startDrive(...at(...p.at), p); for (let i = 0; i < 6; i++) { P.end(); const t = performance.now(); P.start(); ms = Math.max(ms, performance.now() - t); const L = P.now.c?.L ?? 1e4; most = Math.max(most, L); if (L > 160) bad.push([p.id, Math.round(L)]); } } P.end(); return { most: Math.round(most), ms: Math.round(ms), bad };
}
// on the way a passenger is silent, unless the driver hits something hard: not for speed, a stop, a wrong turn, a light touch, or a push while one stands
export async function says() {
  const { LINES } = await import('../js/lines.js'), m = inside(), P = m.pasada, B = P.book, bad = [], heard = [], was = localStorage.getItem('pasada'), old = JSON.stringify(B); m.enter(); m.hold(null);
  const text = () => document.getElementById('fare-say').textContent, shown = () => P.now?.is === 'ride' && !document.getElementById('fare').hidden, step = n => { for (let i = 0; i < n; i++) P.step(1 / 60); }, hit = (b, v) => { car.speed = v; step(60); car.bump = b; step(1); car.bump = 0; const now = shown() && text(); step(230); return now; };
  const kind = t => LINES[P.now.who].filter(l => l[1] === t).map(l => l[0]);
  for (const voice of Object.keys(LINES).filter(id => id.endsWith('_ride'))) {
    P.end(); P.start(); const c = P.now.c; car.x = c.x; car.z = c.z; car.speed = 0; car.bump = 0; step(40); if (P.now?.is !== 'ride') { bad.push('nobody gets in'); continue; } step(420); if (shown()) bad.push(['still talking', text()]);
    P.now.who = voice;
    const quiet = (what, t) => { if (t || shown()) bad.push([what, t || text()]); };
    car.speed = 14; for (let i = 0; i < 6; i++) { step(60); quiet('speed'); } car.speed = 0; for (let i = 0; i < 9; i++) { step(60); quiet('standing'); } quiet('light touch', hit(.3, 6)); quiet('pushed while standing', hit(.7, 0));
    for (const [b, v, ...kinds] of [[.6, 5, 'bump'], [.8, 12, 'bump', 'fast'], [.6, 6, 'drunk']]) { const t = hit(b, v); heard.push(t); if (!t || !kind(t).some(k => kinds.includes(k))) bad.push([kinds[0], t]); }
    for (let i = 4; i <= 8; i++) quiet('repeated complaint on hit ' + i, hit(.75, 6));
  }
  for (let i = 1; i < heard.length; i++) if (heard[i] === heard[i - 1]) bad.push(['twice', heard[i]]);
  P.end(); for (const k in B) delete B[k]; Object.assign(B, JSON.parse(old)); P.keep(); if (was) localStorage.setItem('pasada', was); else localStorage.removeItem('pasada'); return { said: heard.length, different: new Set(heard).size, heard, bad };
}

// Same route length, with and without help. Check actual pesos, including a
// reload after the third warning and impacts while a passenger is talking.
export function crashes() {
  const m = inside(), P = m.pasada, B = P.book, bad = [], $ = id => document.getElementById(id);
  const step = n => { for (let i = 0; i < n; i++) P.step(1 / 60); };
  const stop = s => { Object.assign(car, { x: s.x, z: s.z, speed: 0, bump: 0, scrape: 0 }); step(40); };
  const hit = () => { car.speed = 6; step(3); car.bump = .18; step(1); car.bump = .75; step(5); car.bump = 0; step(1); };
  m.enter(); m.hold(null);
  if (P.now || localStorage.getItem('pasada')) return { bad: ['run crashes in a fresh browser'] };
  const checks = [];
  for (const [count, heart, parts, expected, scrape = 0] of [
    [0, false, 0, 20], [1, false, 0, 15], [2, false, 0, 10], [3, false, 0, 5],
    [4, false, 0, 0], [0, true, 3, 40], [1, true, 3, 30], [8, true, 3, 0], [0, false, 0, 16, 60]
  ]) {
    P.end();
    Object.assign(B, { rides: 6, money: 100, told: 1, parts: ['flaps', 'lights', 'rails'].slice(0, parts) });
    P.keep(); P.start(); stop(P.now.c);
    Object.assign(P.now, { open: true, dark: heart, helped: !heart, L: 500 });
    // A parked shove is free. A second of scraping while moving costs ₱4.
    car.bump = .7; step(3); car.bump = 0; step(2);
    if (scrape) { car.speed = 6; car.scrape = .2; step(scrape); car.scrape = 0; }
    for (let i = 0; i < count; i++) {
      if (i === 3 && count === 8) {
        const trip = JSON.parse(JSON.stringify(P.snapshot())); P.end();
        if (!P.restore(trip)) return { bad: [...bad, 'could not resume'] };
      }
      hit();
      if (i >= 3 && !$('fare').hidden && count === 8) bad.push('warning repeated after recovery');
    }
    if (P.now.hits !== count) bad.push(['wrong impact count', count, P.now.hits]);
    stop(P.now.s);
    const paid = fare(500) + parts * 5 + expected, label = $('fare-tip').textContent;
    if (B.money !== 100 + paid || JSON.parse(localStorage.pasada).money !== B.money || $('fare-note').textContent !== `+₱${paid}`)
      bad.push(['wrong payout', count, heart, paid, B.money - 100]);
    if (!label.includes(expected ? `₱${expected} tip` : 'No tip') || (count && /smooth ride/i.test(label)))
      bad.push(['wrong receipt', count, heart, label]);
    checks.push([count, B.money - 100]);
  }
  P.end(); localStorage.removeItem('pasada'); P.refresh();
  return { bad, checks };
}

// the workshop shows the tricycle wherever it is opened, and only looking takes nothing away: from the map, on the way down, from a motorcycle, on foot beside one, in the Driver view, at night
export async function workshop() {
  const m = inside(), P = m.pasada, B = P.book, bad = [], $ = id => document.getElementById(id), w = t => new Promise(r => setTimeout(r, t)), near = () => { const c = car.left || car; return Math.hypot(m.camera.position.x - c.x, m.camera.position.z - c.z) < 8; };
  const open = async (name, wait = 1500) => { P.mine(); await w(wait); if (!$('mine').open || (car.left || car).ride !== 'tricycle' || !near()) bad.push([name, $('mine').open, (car.left || car).ride, m.camera.position.y]); }, shut = async (name, ride) => { m.closeAll(); await w(400); if ((car.left || car).ride !== ride) bad.push([name + ': ride after closing', (car.left || car).ride]); };
  Object.assign(B, { money: 160, parts: [], paints: [0], paint: 0, want: '' }); await open('from the map', 6000); await shut('from the map', 'tricycle');
  choose('motorcycle'); await w(300); await open('motorcycle'); await shut('motorcycle', 'motorcycle');
  P.mine(); await w(300); document.querySelector('#mine [data-id="paint:1"]').click(); $('mine-buy').click(); if (!/yours/.test(document.querySelector('#mine [data-id="paint:1"]').ariaLabel)) bad.push('still for sale'); await shut('bought', 'tricycle');
  const day = m.renderer.toneMappingExposure; m.day('night'); await w(300); const dark = m.renderer.toneMappingExposure; await open('night'); if (!(m.renderer.toneMappingExposure > dark * 2)) bad.push('dark workshop'); await shut('night', 'tricycle'); if (Math.abs(m.renderer.toneMappingExposure - dark) > .001) bad.push(['night stays bright', dark, m.renderer.toneMappingExposure]);
  return { bad, day };
}

// Run in a fresh page. Replay JSON as a graphics reload would, with real people and routes.
export function recovery() {
  const m = inside(), P = m.pasada, bad = [];
  if (P.book.rides || P.now) return { bad: ['run in a fresh browser'] };
  const step = n => { for (let i = 0; i < n; i++) P.step(1 / 60); };
  const snapshot = () => JSON.parse(JSON.stringify(P.snapshot()));
  const stopAt = ({ x, z }) => { Object.assign(car, { x, z, speed: 0, bump: 0 }); step(35); };
  document.getElementById('door-street').click();
  const pickup = snapshot(), destination = P.now.p.id, look = P.now.look;
  P.cancelPickup(); choose('motorcycle'); step(60);
  if (P.now || m.goal || P.restore(pickup)) bad.push('pickup on motorcycle');
  choose('tricycle');
  if (!P.restore(pickup) || P.now?.look !== look || P.now?.p.id !== destination || !m.way) return { bad: [...bad, 'pickup lost'] };
  stopAt(P.now.c);
  if (P.now?.is !== 'ride') return { bad: [...bad, 'boarding lost'] };
  P.now.hits = 1;
  const ride = snapshot();
  P.end();
  if (!P.restore(ride) || P.now?.p.id !== destination || P.now?.hits !== 1 || !m.way) return { bad: [...bad, 'ride lost'] };
  stopAt(P.now.s);
  if (P.book.rides !== 1 || P.now?.is !== 'paid') bad.push('fare lost');
  const paid = snapshot(), money = P.book.money;
  P.end();
  if (P.restore(ride) || P.restore(pickup)) bad.push('paid ride restarted');
  if (P.restore(paid)) bad.push('paid ride still active');
  step(60 * 18);
  if (P.book.money !== money || P.book.rides !== 1 || !P.treat?.caption) bad.push('extra fare or no first merienda');
  if (m.shops.door('Budin', 's2')?.id !== 's2' || m.shops.door('Budin', 'missing')) bad.push('wrong door');
  return { bad, destination, money };
}
