// Pasada: fetch a passenger, bring them where they ask, get the fare, a tip for a smooth ride and a stamp of the place. No clock, no accounts: what is earned stays in this browser. Nothing to press: the first passenger is shown the way to, and gets in when one stops. After that people just wait here and there, and one gives a ride or does not.
import { W, wall, surface, street, nearestRoad, barangayAt, clamp } from './world.js';
import { car, input, pad, coat } from './drive.js';
import { PLACES } from './places.js';
import { findWay, point } from './nav.js';
import { placePeople, rider } from './people.js';
import { at } from './city.js';
import { tell, voiceOf, fareVoice, smallTalk, warm } from './talk.js';

export const ZONE = /^(Angeles|Angustias|San Diego|San Isidro|San Roque) Zone/;       // the poblacion: passengers wait only here
const inTown = (x, z) => ZONE.test(W.barangays[barangayAt(x, z) - 1]?.name || ''), any = a => a[Math.floor(Math.random() * a.length)], far = (x, z) => Math.hypot(x - car.x, z - car.z);
export const targets = () => PLACES.filter(p => { const [x, z] = at(...p.at); return Math.hypot(x, z) < 760; });       // the poblacion and the barangays right beside it, where the map is surveyed
const SIGHTS = new Set(['sumilang', 'sunyat', 'sanagustin', 'court', 'baawin', 'ubli', 'mortuario', 'mallari']);
export const stops = () => targets().filter(p => !SIGHTS.has(p.id));       // nobody in town asks for a ruin or a hidden bridge: these are only on the map
export const PAINTS = [['Bare steel', null, 0], ['Red', '#a5161b', 150], ['Blue', '#174f9e', 150], ['Green', '#1d6e3c', 150], ['White', '#e6e4dc', 150], ['Orange', '#cf5a14', 200], ['Teal', '#127a7c', 200], ['Purple', '#5b3a86', 200], ['Black', '#17191d', 200], ['Gold', '#c08a1e', 0]];       // the last one is not for sale: it is for who knows every place by heart
export const fare = L => 15 + 5 * Math.floor(L / 400), tipFor = smooth => Math.round(20 * smooth);       // play money

let book; try { book = JSON.parse(localStorage.getItem('pasada')); } catch {} book = { stamps: {}, rides: 0, money: 0, shirts: [0], shirt: 0, known: {}, lost: 0, paints: [0], paint: 0, bag: '', ...book };       // shirts: which of SHIRTS in js/shops.js are bought, shirt: the one that is worn, bag: what is carried along from a stall
book.money = Math.max(0, Math.floor(Number(book.money)) || 0); if (!Array.isArray(book.shirts)) book.shirts = [0]; if (!Array.isArray(book.paints)) book.paints = [0]; for (const k of ['known', 'stamps']) if (typeof book[k] !== 'object' || !book[k]) book[k] = {}; if (!PAINTS[book.paint]) book.paint = 0; coat(PAINTS[book.paint][1]);       // whatever was kept
let lesson = !book.rides;       // the first ride explains itself
const keep = () => { try { localStorage.setItem('pasada', JSON.stringify(book)); } catch {} };

// a spot at the edge of a street where somebody can stand: least to reach metres to ride, ahead: without turning round, bends: corners on the way
const near = (() => { let all; return (x, z) => (all ||= stops().map(p => at(...p.at))).some(p => Math.hypot(p[0] - x, p[1] - z) < 150); })();      // also round the places outside the poblacion, so that nobody rides back empty
function corner(least, reach, ahead, bends = 99) {
  const all = []; for (const o of W.ways) if (o.c >= 3 && o.c < 6 && o.hw > 1.8 && !o.bridge && o.len > 30 && street(o)) for (let i = 0; i + 3 < o.p.length; i += 3) { const l = Math.hypot(o.p[i + 3] - o.p[i], o.p[i + 4] - o.p[i + 1]); if (l > 3 && far((o.p[i] + o.p[i + 3]) / 2, (o.p[i + 1] + o.p[i + 4]) / 2) < reach + l / 2) all.push([o, i, l]); }
  for (let n = 0; all.length && n < 260; n++) {
    const [o, i, l] = any(all), t = .1 + .8 * Math.random(), x = o.p[i] + (o.p[i + 3] - o.p[i]) * t, z = o.p[i + 1] + (o.p[i + 4] - o.p[i + 1]) * t, d = far(x, z); if (d < least * .7 || d > reach || !inTown(x, z) && !near(x, z)) continue;
    const w = findWay(car.x, car.z, x, z, car.h); if (!w || w.L < least || w.L > reach || w.turns.length > bends) continue; const [, , ax, az] = point(w, 3); if (ahead && ax * Math.sin(car.h) - az * Math.cos(car.h) < 0) continue;
    const [, , dx, dz] = point(w, w.L); for (const e of [1, -1]) { const nx = -dz * e, nz = dx * e, X = x + nx * (o.hw + .3), Z = z + nz * (o.hw + .3); if (wall(X, Z).d < .45 || Math.abs(surface(X, Z) - surface(x, z)) > .5 || nearestRoad(X, Z, 9, 7, street)?.way !== o) continue; return { x, z, X, Z, h: Math.atan2(-nx, nz), L: w.L }; }      // on the right-hand side if there is room
  }
}

// g: what the game needs of main.js: $, lead(goal), stop(x, z, look), tip(text, seconds), show(dialog), closeAll(), goal(), face(x, z), place(p) for its card on the map, turn() to face the way begin() to go down to the street, press(k) to light up a control, idle() when no tip is on the screen, flag(c) for a mark over who waits, left() for the metres to go or null, dark(on) to hide the way, blocked() when a vehicle stands right ahead, tricycle() to change to it, street() when one drives there, led() when the way is seen all the same (big map, or it drives by itself), ahead() to look forward again and keys() for the names of go and stop
export function setupPasada(g) {
  const { $ } = g, el = $('fare'); let now = null, recent = [], away = null;      // now: { is: 'fetch' | 'ride' | 'paid', ... }
  let left = 0; const hush = () => { el.hidden = true; el.classList.remove('paid'); }, say = (words, s, note = '') => { hush(); $('fare-say').textContent = words; $('fare-note').textContent = note; $('fare-heart').textContent = ''; el.hidden = false; left = s; };      // one line, and for how many seconds
  let gone = 0; const purse = () => { $('money').textContent = `₱${book.money}`; $('money').classList.add('on'); clearTimeout(gone); gone = setTimeout(() => $('money').classList.remove('on'), 5000); };
  const off = soft => { away?.(soft); away = null; };      // soft: they fade, as others do who leave
  let told = ''; const coach = (k, text, key = '') => { if (!lesson || told === k && !g.idle()) return; told = k; g.tip(text, 60); g.press(key); };
  function fetch(led) {                                       // led: the way to the passenger is shown; otherwise somebody waits near and that is all
    hush(); told = ''; const c = lesson && (corner(26, 60, true, 0) || corner(26, 60, true, 0) || corner(26, 75, true, 0)) || corner(35, 120, true, 1) || corner(30, 150, true) || corner(30, 150) || corner(30, 220) || corner(30, 450) || corner(30, 2200); if (!c) { if (led) g.tip('Drive into the town: passengers wait there.', 5); now = { is: 'fetch', led, c: null, wait: led ? 4 : 10 }; return g.lead(null); }
    const all = stops().map(p => { const [x, z] = at(...p.at), s = g.stop(x, z, p), w = s && Math.hypot(s.x - c.x, s.z - c.z) > 150 && !recent.includes(p.id) && findWay(c.x, c.z, s.x, s.z); return w && w.L < 1900 && { p, s, L: w.L }; }).filter(Boolean), short = all.filter(q => q.L < 700), fresh = book.rides < 2 && short.length ? short : all.filter(q => !book.known[q.p.id]), q = any(fresh.length && Math.random() < .8 ? fresh : all);
    const look = any(['tee', 'polo', 'duster', 'cap', 'jeans', 'long', 'capri', 'bob']), who = fareVoice(look); warm(who); off(true); away = placePeople([{ x: c.X, z: c.Z, h: c.h, look, voice: voiceOf(look), pose: 'phone' }]); now = { is: 'fetch', led, c, ...q, look, who };
    if (led) g.lead({ x: c.X, z: c.Z, name: 'Passenger', quiet: true, up: 2.1 }); else { g.lead(null); g.flag(c); }
  }
  function board() {
    const { p, look, who } = now; off(); g.flag(null); rider(look); recent = [p.id, ...recent].slice(0, 5); g.press(''); g.tip('', 0); Object.assign(now, { is: 'ride', open: lesson || book.lost > 1 && !book.stamps[p.id], dark: false, helped: false, best: 1e9, idle: 0, near: false, still: 0, hit: true, hits: 0, rough: 0, talks: 0, quick: 0 }); guide(); g.turn(); say(tell(who, 'to:' + p.id) || `Sa ${p.short} po.`, 6);
  }
  function guide() { const [x, z] = at(...now.p.at); g.lead({ x, z, look: now.p, name: now.p.short, quiet: true, dark: now.dark }); }
  // the way is shown for the first metres only, and the rest one knows. Who stands still, goes wrong or looks at the map gets it back, and the passenger says the place again: nobody can be lost or fail
  function memory(dt) {
    const left = g.left(); if (left === null || now.open || now.helped) return; if (g.led()) return hint(); now.all ??= left;
    if (!now.dark) { if (left < now.all - Math.min(60, now.all * .35)) { now.dark = true; now.best = left; g.dark(true); if (!book.told) { now.tell = true; say(tell(now.who, 'to:' + now.p.id) || `Sa ${now.p.short} po.`, 5); } } return; }
    now.best = Math.min(now.best, left); now.idle = Math.abs(car.speed) < .6 && !now.near && !input.up && !(pad.gas > .1) ? now.idle + (g.blocked() ? 0 : dt) : 0; if (now.tell && spoken()) { now.tell = false; book.told = 1; keep(); g.tip('Now from memory, for a bigger tip. Lost? Just stop.', 8); }
    if (now.idle > 6 || left > now.best + 100 && astray(dt)) { hint(); say(tell(now.who, now.idle > 6 ? 'idle' : 'lost'), 5, now.p.short); }
  }
  const spoken = () => left <= 0;                         // the line of speech is gone
  const astray = dt => { if ((now.check = (now.check || 0) - dt) > 0) return false; now.check = 1; const w = findWay(car.x, car.z, now.s.x, now.s.z); return !w || w.L > now.best + 100; };       // not when one only has to turn round
  // small talk once or twice, and a word about the speed: never over another line, nor right before the stop
  function gossip(dt, v) {
    const left = g.left(); now.quick = v > 11.5 ? now.quick + dt : 0; if (left === null || now.near) return; now.far ??= left; if (!spoken()) return;
    if (now.quick > 2.5 && !(now.fast > 0)) { now.fast = 30; return say(tell(now.who, 'fast'), 4); } now.fast = (now.fast || 0) - dt;
    if (left > 80 && left < now.far * [.62, .3, 0][now.talks]) say(smallTalk(now.who, now.p.id, !now.talks++), 5);
  }
  const hint = () => { if (now?.is !== 'ride') return; now.helped = true; now.dark = false; g.dark(false); };
  function pay() {
    const { p, L, hits, rough } = now, heart = !!now.dark && !now.helped, first = heart && !book.known[p.id], smooth = clamp(1 - hits * .25 - rough * .2, 0, 1), f = fare(L), t = tipFor(smooth) + (heart ? 20 : 0); rider(null); if (heart) book.known[p.id] = 1; if (!lesson) book.lost = heart ? 0 : book.lost + 1; g.lead(null); book.stamps[p.id] = (book.stamps[p.id] || 0) + 1; book.rides++; book.money += f + t; keep();
    const s = Math.sin(car.h), c = -Math.cos(car.h); for (const e of [1.9, -1.9]) { const x = car.x - c * e, z = car.z + s * e; if (wall(x, z).d < .4) continue; const [a, b] = at(...p.at); off(); away = placePeople([{ x, z, h: Math.atan2(a - x, z - b), look: now.look, voice: voiceOf(now.look) }]); break; }      // gets out and looks at the place
    const bye = tell(now.who, 'bye', smooth === 1 && 'bye:good'); now = { is: 'paid', x: car.x, z: car.z, first: lesson }; lesson = false; g.press(''); g.tip('', 0); purse(); g.face(...at(...p.at)); const [have, all] = tally(), done = first && have === all; if (done && !book.paints.includes(PAINTS.length - 1)) { book.paints.push(PAINTS.length - 1); keep(); } say(bye, done ? 10 : 6, `+₱${f + t}`); $('fare-heart').textContent = done ? `You know all ${all} by heart. Gold paint is yours.` : first ? `${p.short} by heart, ${have} of ${all}` : ''; el.classList.add('paid');
  }
  const spend = n => { if (book.money < n) { purse(); return false; } book.money -= n; keep(); purse(); return true; };
  function step(dt) {                                        // once per frame while driving
    const v = Math.abs(car.speed); if (left > 0 && (left -= dt) <= 0) { hush(); if (now?.is === 'paid') return next(); } if (!now) { if (g.street() && !g.goal()) fetch(false); return; }      // whatever ended it: people wait again
    if (car.foot && now.is !== 'paid') { if (now.led && now.c && now.is === 'fetch' && far(now.c.X, now.c.Z) > now.c.L + 60) leave(); return; }
    if (now.is === 'fetch') {
      if (!now.c) { if ((now.wait -= dt) < 0) fetch(now.led); return; } const d = far(now.c.X, now.c.Z), [go, stop] = g.keys(); now.still = d < 15 && v < 1.2 && car.bump < .12 ? (now.still || 0) + dt : 0; if (now.led && now.still > .4) return board();      // stopped, not run into something
      if (d > now.c.L + 60) return now.led && lesson ? leave() : fetch(now.led); if (!now.led) return;
      if (d < 14) coach('stop', `Somebody needs a ride. ${stop} to stop.`, 'down'); else if (v > 2 || told && told !== 'go') coach('way', 'Follow the line to the <b>passenger</b>.'); else coach('go', `Hold ${go} to go.`, 'up'); if (d > 40 && !g.goal()) g.lead({ x: now.c.X, z: now.c.Z, name: 'Passenger', quiet: true, up: 2.1 });
    } else if (now.is === 'ride') {
      memory(dt); gossip(dt, v);
      if (car.bump > .25 && !now.hit) { now.hits++; say(tell(now.who, now.hits > 2 ? 'drunk' : 'bump'), 3); } now.hit = car.bump > .12; if (car.scrape > .05) now.rough += dt;
      const [x, z] = at(...now.p.at), d = Math.min(far(now.s.x, now.s.z), far(x, z) - clamp(now.p.d * .15, 6, 22)), near = d < 22; if (near && !now.near) { say(tell(now.who, 'para'), 5); if (lesson) g.press('down'); } now.near = near || now.near && d < 30; now.still = now.near && v < 1.2 && car.bump < .12 ? now.still + dt : 0; if (now.still > .4) return pay();  if (!now.near && left <= 0) coach('take', `Going to <b>${now.p.short}</b>. Follow the line.`);
      if (!g.goal() && d > 45) guide();
    } else if (far(now.x, now.z) > 12) next();
  }
  const leave = () => { g.press(''); fetch(false); g.tip('Just look around. Passengers wait here and there.', 6); };
  function next() { const first = now.first, rich = !book.offered && book.money >= PAINTS[1][2]; fetch(false); if (rich) { book.offered = 1; keep(); g.tip('Enough for new paint: Menu, <b>My tricycle</b>.', 8); } g.ahead(); if (first) g.tip('That is <b>pasada</b>: rides for a fare. Give another any time, or just look around.', 9); }
  function start(free) { const led = lesson || free !== true; if (now) end(); g.begin(); if (led) g.tip('Stop beside the <b>passenger</b>.', 5); fetch(led); if (book.money) purse(); g.turn(); }
  function end() { if (!now) return; now = null; off(); g.flag(null); rider(null); hush(); g.tip('', 0); g.press(''); g.lead(null); $('money').classList.remove('on'); }
  const quit = () => { end(); if (g.street()) fetch(false); };      // from the menu: people wait again, as after a fare
  const busy = () => !!now && (now.is !== 'fetch' || now.led);       // somebody rides or is being fetched; not when people only wait around
  // the places as small pictures, the visited ones first; data/visited.jpg holds them in the order of targets(), see tools/placepics.js
  const tally = () => { const all = stops(); return [all.filter(p => book.known[p.id]).length, all.length]; };       // by heart, of all
  function pictures(to) {
    const on = targets(), all = stops().map(p => ({ p, i: on.indexOf(p), got: !!book.stamps[p.id] + !!book.known[p.id] })); all.sort((a, b) => b.got - a.got || a.i - b.i);
    to.replaceChildren(...all.map(({ p, i, got }) => { const e = document.createElement('li'), t = Object.assign(document.createElement('button'), { type: 'button', onclick: () => { g.closeAll(); g.place(p); } }), b = document.createElement('i'); b.className = got ? got > 1 ? 'got heart' : 'got' : ''; if (got) b.style.backgroundPosition = `${i % 6 * 20}% ${Math.floor(i / 6) * 100 / (Math.ceil(on.length / 6) - 1)}%`; t.append(b, p.short, Object.assign(document.createElement('span'), { className: 'heard', textContent: got > 1 ? ', by heart' : got ? ', visited' : ', not yet' })); e.append(t); return e; }));
  }
  function open() {
    g.closeAll(); const [have, all] = tally(); $('book-sum').textContent = have === all ? `All ${all} by heart` : `${have} of ${all} by heart. Bring a passenger without the yellow line and the picture gets its colour.`; pictures($('book-list'));
    const on = busy(); $('book-go').textContent = now?.is === 'ride' ? 'End this ride' : on ? 'End Pasada' : 'Start Pasada'; $('book-go').className = on ? '' : 'go'; $('book-go').onclick = () => { g.closeAll(); on ? quit() : start(); }; g.show('book');
  }
  // his tricycle: a colour is bought once and can be changed any time
  function mine() {
    book.offered = 1; keep(); g.closeAll(); $('mine-money').textContent = `₱${book.money}`;
    $('mine-list').replaceChildren(...PAINTS.map(([name, hex, price], i) => { const has = book.paints.includes(i), on = book.paint === i, gold = !has && !price, e = document.createElement('li'), b = Object.assign(document.createElement('button'), { type: 'button', disabled: gold || !has && book.money < price, onclick: () => { if (!has) { if (!spend(price)) return; book.paints.push(i); } book.paint = i; keep(); coat(hex); g.closeAll(); if (now?.is !== 'ride') g.tricycle(); } }), d = document.createElement('i'); d.style.background = hex || 'linear-gradient(135deg,#8f9496,#e4e7e8 45%,#9aa0a2)'; b.setAttribute('aria-pressed', on); b.append(d, name, Object.assign(document.createElement('small'), { textContent: on ? 'On' : has ? '' : gold ? 'All by heart' : `₱${price}` })); e.append(b); return e; })); g.show('mine');
  }
  return { mine, hint, quit, get hails() { return now?.is === 'fetch' && !now.led ? now.c : null; }, get learning() { return lesson && busy(); }, get on() { return busy(); }, get hail() { return now?.is === 'fetch' && !now.led && now.still > .4; }, take: board, start, end, open, step, tally, say, spend, keep, get now() { return now; }, get busy() { return left > 0; }, book };
}
