// Pasada: fetch a passenger, bring them where they ask, get the fare, a tip for a smooth ride and a stamp of the place. No clock, no accounts: what is earned stays in this browser. Nothing to press: the first passenger is shown the way to, and gets in when one stops. After that people just wait here and there, and one gives a ride or does not.
import { W, wall, surface, street, nearestRoad, barangayAt, clamp } from './world.js';
import { car, input, pad, coat, fit, wear } from './drive.js';
import { PLACES } from './places.js';
import { findWay, point } from './nav.js';
import { placePeople, rider } from './people.js';
import { at } from './city.js';
import { tell, voiceOf, fareVoice, warm } from './talk.js';
import { afternoon, visit, meriendaBonus, progress, outings, stops as items } from './journal.js';
import { openBook } from './pasada-save.js';
import { SHIRTS, TAKE } from './shops.js';
import { coin } from './sound.js';

export const ZONE = /^(Angeles|Angustias|San Diego|San Isidro|San Roque) Zone/;       // the poblacion: passengers wait only here
const inTown = (x, z) => ZONE.test(W.barangays[barangayAt(x, z) - 1]?.name || ''), any = a => a[Math.floor(Math.random() * a.length)], far = (x, z) => Math.hypot(x - car.x, z - car.z);
export const targets = () => PLACES.filter(p => { const [x, z] = at(...p.at); return Math.hypot(x, z) < 760; });       // the poblacion and the barangays right beside it, where the map is surveyed
const SIGHTS = new Set(['sumilang', 'sunyat', 'sanagustin', 'court', 'baawin', 'ubli', 'mortuario', 'mallari']);
export const stops = () => targets().filter(p => !SIGHTS.has(p.id));       // nobody in town asks for a ruin or a hidden bridge: these are only on the map
export const PAINTS = [['Bare steel', null, 0], ['Red', '#a5161b', 150], ['Blue', '#174f9e', 150], ['Green', '#1d6e3c', 150], ['White', '#e6e4dc', 150], ['Orange', '#cf5a14', 200], ['Teal', '#127a7c', 200], ['Purple', '#5b3a86', 200], ['Black', '#17191d', 200], ['Gold', '#c08a1e', 0]];       // the last one is not for sale: it is for who knows every place by heart
// what the money is for, one thing after the other: the food of the town and the tricycle in turn. Every part makes each ride bring more
export const PARTS = [['flaps', 'Mud flaps', 120], ['lights', 'Colour lights', 250], ['rails', 'Chrome rails', 350]], TASTES = [['Pansit habhab', 30], ['Budin', 45], ['Suman', 20], ['Yema cake', 100]], MORE = 5;
const LADDER = ['Pansit habhab', 'Budin', 'flaps', 'Suman', 'paint', 'lights', 'Yema cake', 'rails'];
const PICS = [...TASTES.map(t => t[0]), ...PARTS.map(p => p[0])], picture = (e, id) => { const i = PICS.indexOf(id), paint = i < 0 && PAINTS[+id.split(':')[1] || 1]; e.className = 'pic'; e.style.background = paint ? paint[1] : ''; e.style.backgroundPosition = paint ? '' : `${i % 4 * 100 / 3}% ${(i >> 2) * 100}%`; return e; };       // data/goods.jpg: four dishes, then the parts, see tools/foodpics.html and tools/partpics.js
export const fare = L => 15 + 5 * Math.floor(L / 400), tipFor = (smooth, heart = false) => Math.round((heart ? 40 : 20) * smooth);       // play money

const save = openBook({
  paints: PAINTS, shirts: SHIRTS, parts: PARTS, bags: TAKE,
  goals: LADDER.concat(PAINTS.slice(1, -1).map((_, i) => 'paint:' + (i + 1)))
});
const { book } = save;
coat(PAINTS[book.paint][1]); fit(book.parts);
let lesson = !book.rides;       // the first ride explains itself
const LOOKS = ['tee', 'polo', 'duster', 'cap', 'jeans', 'long', 'capri', 'bob'];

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

// g: what the game needs of main.js: $, lead(goal), stop(x, z, look), tip(text, seconds), show(dialog), closeAll(), goal(), face(x, z), place(p) for its card on the map, turn() to face the way begin() to go down to the street, press(k) to light up a control, idle() when no tip is on the screen, flag(c) for a mark over who waits, left() for the metres to go or null, dark(on) to hide the way, stall(dish) for where the nearest is, ring() for the sound of money, down(then) to go to the street first if the map is open, tricycle(true) to borrow it only while the workshop is open, blocked() when a vehicle stands right ahead, tricycle() to change to it, street() when one drives there, led() when the way is seen all the same (big map, or it drives by itself), ahead() to look forward again and keys() for the names of go and stop
const HURT = .42;                                         // a hit at about 14 km/h; a light touch is not worth a word
export function setupPasada(g) {
  const { $ } = g, el = $('fare'); let now = null, recent = [], away = null;      // now: { is: 'fetch' | 'ride' | 'paid', ... }
  function refresh() {
    if (!save.refresh()) return false;
    synced();
    return true;
  }
  function synced() {
    lesson = !book.rides;
    wear(book.shirt ? SHIRTS[book.shirt][1] : null);
    car.bag = !!book.bag;
    if ($('mine').open) look(); else dressed();
    if ($('book').open) { outing(selected); refreshStamps(); }
    if ($('food').open) refreshFood();
    g.synced?.();
  }
  function keep() { refresh(); save.write(); }
  globalThis.addEventListener?.('storage', e => { if (e.key === 'pasada' || e.key === null) refresh(); });
  globalThis.addEventListener?.('pageshow', refresh);
  let left = 0; const hush = () => { left = 0; el.hidden = true; el.classList.remove('paid'); }, say = (words, s, note = '') => { hush(); $('fare-say').textContent = words; $('fare-note').textContent = note; $('fare-heart').textContent = $('fare-tip').textContent = ''; el.hidden = false; left = s; };      // one line, and for how many seconds
  // the money stays on the screen with the one thing it is saved for, and a bar that fills
  const has = id => id === 'paint' ? book.paints.some(i => i && i < PAINTS.length - 1) : id.startsWith('paint:') ? book.paints.includes(+id.slice(6)) : PARTS.some(p => p[0] === id) ? book.parts.includes(id) : !!book.tried[id];
  let savingFor = null; // Only until the outing purchase or cancellation. Keep the player's own goal in book.want.
  function wish() { const id = savingFor && !has(savingFor) ? savingFor : book.want && !has(book.want) ? book.want : LADDER.find(id => !has(id)); if (!id) return null; const part = PARTS.find(p => p[0] === id), taste = TASTES.find(t => t[0] === id), paint = PAINTS[id.split(':')[1]], [name, price] = part ? part.slice(1) : taste || (paint ? [`${paint[0]} paint`, paint[2]] : ['New paint', PAINTS[1][2]]); return { id, paint: paint ? +id.slice(6) : 0, name, price, taste: !!taste, part: !!part, ready: book.money >= price }; }
  let seen = book.money, shown = ''; function purse(dt = 0) {
    seen = !dt || Math.abs(book.money - seen) < 1 ? dt ? book.money : seen : seen + (book.money - seen) * Math.min(1, dt * 5); const w = wish(), n = Math.round(seen), on = !!(book.rides || book.money || now?.is === 'ride'), key = [n, w?.id, book.money, on].join(); if (key === shown) return; shown = key;
    const e = $('money'), bar = e.querySelector('u'); e.hidden = !on; e.classList.toggle('ready', !!w?.ready && n === book.money); e.querySelector('strong').textContent = `₱${n}`; e.querySelector('span').textContent = w ? w.ready ? w.name : `${w.name} ₱${w.price}` : ''; bar.parentNode.hidden = !w; $('money-pic').hidden = !w; if (w) { bar.style.width = `${Math.min(100, 100 * seen / w.price)}%`; picture($('money-pic'), w.id); } e.ariaLabel = `My money: ${book.money} pesos${w ? `. Saving for ${w.name}, ${w.price} pesos` : ''}`;
  }
  // the thing one saved for is within reach: right after the fare the one button of the street offers it, until one drives on
  let treat = null; const go = w => { refresh(); treat = savingFor = null; if (w.taste && now?.is === 'ride') { if (!has(w.id)) { book.want = w.id; keep(); } say('First bring the passenger there.', 3); } else if (w.taste) { end(); g.food(w.id); } else if (w.part) buyPart(w.id); else if (w.paint) buyPaint(w.paint); else mine(); };
  const buyPart = id => { const [, name, price] = PARTS.find(p => p[0] === id); if (book.parts.includes(id) || !spend(price, () => !book.parts.includes(id) && book.parts.push(id))) return; fit(book.parts); g.tricycle(); g.tip(`${name} fitted. ₱${MORE} more for every ride.`, 6); };
  const buyPaint = i => { const [name, hex, price] = PAINTS[i]; if (book.paints.includes(i)) { book.paint = i; keep(); } else if (!price || !spend(price, () => { if (book.paints.includes(i)) return false; book.paints.push(i); book.paint = i; })) return; coat(hex); if (now?.is !== 'ride') g.tricycle(); g.tip(`${name} it is.`, 4); };
  const off = soft => { away?.(soft); away = null; };      // soft: they fade, as others do who leave
  let told = ''; const coach = (k, text, key = '') => { if (!lesson || g.led() || told === k && !g.idle()) return; told = k; g.tip(text, 60); g.press(key); };
  const toPassenger = c => g.lead({ x: c.X, z: c.Z, name: 'Passenger', quiet: true, up: 2.1 });
  function findPassenger() {
    if (busy() || g.goal()) return;
    treat = null;
    g.tip('Follow the yellow line to the <b>passenger</b>.', 6);
    if (now?.c) {
      now.led = true;
      g.flag(null);
      toPassenger(now.c);
    } else fetch(true);
    if (Math.abs(car.speed) < .6) g.turn();
  }
  function retryPickup(led) {
    off(); g.flag(null); g.lead(null);
    now = { is: 'fetch', led, c: null, wait: led ? 4 : 10 };
  }
  function fetch(led, opening = false) {                                       // led: the way to the passenger is shown; otherwise somebody waits near and that is all
    if (car.ride !== 'tricycle') { end(); return; }
    hush(); told = ''; const c = lesson && (corner(26, 60, true, 0) || corner(26, 60, true, 0) || corner(26, 75, true, 0)) || corner(35, 120, true, 1) || corner(30, 150, true) || corner(30, 150) || corner(30, 220) || corner(30, 450) || corner(30, 2200); if (!c) { if (led) g.tip('Drive into the town: passengers wait there.', 5); return retryPickup(led); }
    const all = stops().map(p => { const [x, z] = at(...p.at), s = g.stop(x, z, p), w = s && Math.hypot(s.x - c.x, s.z - c.z) > 150 && !recent.includes(p.id) && findWay(c.x, c.z, s.x, s.z); return w && w.L < 1900 && { p, s, L: w.L }; }).filter(Boolean), short = all.filter(q => q.L < 700), fresh = book.rides < 2 && short.length ? short : all.filter(q => !book.known[q.p.id]), q = opening && short.find(q => q.p.id === 'basilica') || any(fresh.length && Math.random() < .8 ? fresh : all);
    if (!q) { recent = []; return retryPickup(led); }
    waitAtCorner(c, q, any(LOOKS), led);
  }
  function waitAtCorner(c, q, look, led) {
    const who = fareVoice(look); warm(who); off(true); away = placePeople([{ x: c.X, z: c.Z, h: c.h, look, voice: voiceOf(look), pose: 'phone' }]); now = { is: 'fetch', led, c, ...q, look, who };
    if (led) toPassenger(c); else { g.lead(null); g.flag(c); }
  }
  function board(resume) {
    if (now?.is !== 'fetch' || !now.p || car.ride !== 'tricycle') return;
    const { p, look, who } = now; off(); g.flag(null); rider(look); recent = [p.id, ...recent].slice(0, 5); g.press(''); g.tip('', 0); Object.assign(now, { is: 'ride', open: lesson || book.lost > 1 && !book.stamps[p.id], dark: false, helped: g.led(), best: 1e9, idle: 0, near: false, still: 0, hit: false, hits: 0, rough: 0, ouch: false, hurt: 0, pace: 0 });
    if (resume) { Object.assign(now, resume); guide(); return; }
    guide(); g.turn(); say(tell(who, 'to:' + p.id) || `Sa ${p.short} po.`, 6);
  }
  function guide() { const [x, z] = at(...now.p.at); g.lead({ x, z, look: now.p, name: now.p.short, quiet: true, dark: now.dark }); }
  // the way is shown for the first metres only, and the rest one knows. Who stands still, goes wrong or looks at the map gets it back, and the name of the place once more, in writing: nobody can be lost or fail
  function memory(dt) {
    const left = g.left(); if (left === null || now.open || now.helped) return; if (g.led()) return hint(); now.all ??= left;
    if (!now.dark) { if (left < now.all - Math.min(60, now.all * .35)) { now.dark = true; now.best = left; g.dark(true); if (!book.told) now.tell = true; } return; }
    now.best = Math.min(now.best, left); now.idle = Math.abs(car.speed) < .6 && !now.near && !input.up && !(pad.gas > .1) ? now.idle + (g.blocked() ? 0 : dt) : 0; if (now.tell && spoken()) { now.tell = false; book.told = 1; keep(); g.tip('Now from memory, for a bigger tip. Lost? Just stop.', 8); }
    if (now.idle > 6 || left > now.best + 100 && astray(dt)) { hint(); g.tip(`Going to <b>${now.p.short}</b>.`, 5); }
  }
  const spoken = () => left <= 0;                         // the line of speech is gone
  const astray = dt => { if ((now.check = (now.check || 0) - dt) > 0) return false; now.check = 1; const w = findWay(car.x, car.z, now.s.x, now.s.z); return !w || w.L > now.best + 100; };       // not when one only has to turn round
  const hint = () => { if (now?.is !== 'ride') return; now.helped = true; now.dark = false; g.dark(false); };
  function pay() {
    refresh();
    if (now.recoveryId) {
      if (book.recovered.includes(now.recoveryId)) return end();
      book.recovered = book.recovered.slice(-7).concat(now.recoveryId);
    }
    const before = afternoon(book).done.length;
    const { p, L, hits, rough } = now, heart = !!now.dark && !now.helped, first = heart && !book.known[p.id];
    // Knowing the way doubles the potential tip. Parts earn a fixed amount
    // even when the passenger leaves no tip.
    const smooth = clamp(1 - hits * .25 - rough * .2, 0, 1);
    const f = fare(L), t = tipFor(smooth, heart), parts = MORE * book.parts.length;
    const bonus = meriendaBonus(book.rides, f + t + parts, TASTES[0][1]);
    const total = f + t + parts + bonus;
    g.stopDriver(); rider(null); if (heart) book.known[p.id] = 1; if (!lesson) book.lost = heart ? 0 : book.lost + 1; g.lead(null); book.stamps[p.id] = (book.stamps[p.id] || 0) + 1; book.rides++; book.money += total; keep();
    const s = Math.sin(car.h), c = -Math.cos(car.h); for (const e of [1.9, -1.9]) { const x = car.x - c * e, z = car.z + s * e; if (wall(x, z).d < .4) continue; const [a, b] = at(...p.at); off(); away = placePeople([{ x, z, h: Math.atan2(a - x, z - b), look: now.look, voice: voiceOf(now.look) }]); break; }      // gets out and looks at the place
    // No countdown for a first merienda. Driving away or choosing another ride still clears it.
    const w = wish(), state = afternoon(book);
    const firstMeal = lesson && selected === 'afternoon' && p.id === 'basilica' && state.done.length > before &&
      state.next === 'habhab' && w?.id === items.habhab.dish;
    const caption = firstMeal ? `${items[p.id].name} · ${state.done.length}/${state.total}` : '';
    treat = w?.ready ? { x: car.x, z: car.z, t: firstMeal ? Infinity : 15, caption } : null;
    const bye = tell(now.who, 'bye', smooth === 1 && 'bye:good'); now = { is: 'paid', x: car.x, z: car.z, first: lesson && state.done.length === before }; lesson = false; g.press(''); g.tip('', 0); coin(); g.face(...at(...p.at)); const [have, all] = tally(), done = first && have === all; if (done && !book.paints.includes(PAINTS.length - 1)) { book.paints.push(PAINTS.length - 1); keep(); }
    say(bye, done ? 10 : 6, `+₱${total}`);
    const receipt = [`₱${f} fare`, t ? `₱${t} tip` : 'No tip'];
    if (hits) receipt[1] += ` (${hits} ${hits === 1 ? 'hit' : 'hits'})`;
    else if (rough && t < tipFor(1, heart)) receipt[1] += ' (rough ride)';
    if (parts) receipt.push(`₱${parts} upgrades`);
    if (bonus) receipt.push(`₱${bonus} merienda bonus`);
    $('fare-tip').textContent = receipt.join(' · ');
    $('fare-heart').textContent = done ? `You know all ${all} by heart. Gold paint is yours.` : first ? `${p.short} by heart, ${have} of ${all}` : ''; el.classList.add('paid');
  }
  // Check the latest balance and save a purchase with its deduction in one write.
  function spend(n, apply) {
    return save.transaction(() => {
      refresh();
      if (!Number.isSafeInteger(n) || n < 0 || book.money < n || apply?.() === false) return false;
      book.money -= n;
      keep();
      return true;
    });
  }
  function step(dt) {                                        // once per frame while driving
    purse(dt); if (treat && ((treat.t -= dt) < 0 || car.foot || now?.is === 'ride' || far(treat.x, treat.z) > 12)) treat = null; const v = Math.abs(car.speed); if (left > 0 && (left -= dt) <= 0) { hush(); if (now?.is === 'paid') return next(); } if (!now) { if (car.ride === 'tricycle' && g.street() && !g.goal()) fetch(false); return; }      // whatever ended it: people wait again
    if (now.is === 'fetch' && car.ride !== 'tricycle') return cancelPickup();
    if (car.foot && now.is !== 'paid') { if (now.led && now.c && now.is === 'fetch' && far(now.c.X, now.c.Z) > now.c.L + 60) leave(); return; }
    if (now.is === 'fetch') {
      if (!now.c) { if ((now.wait -= dt) < 0) fetch(now.led); return; } const d = far(now.c.X, now.c.Z), [go, stop] = g.keys(); now.still = d < 15 && v < 1.2 && car.bump < .12 ? (now.still || 0) + dt : 0; if (now.led && now.still > .4) return board();      // stopped, not run into something
      if (d > now.c.L + 60) return now.led && lesson ? leave() : fetch(now.led); if (!now.led) return;
      if (!!now.stopping !== (d < 15)) {
        now.stopping = d < 15;
        if (!lesson && !g.led() && now.stopping) {
          g.press('down');
          g.tip('Stop here to pick up the <b>passenger</b>.', 6);
        } else if (!lesson) g.press('');
      }
      if (now.stopping) coach('stop', `Somebody needs a ride. ${stop} to stop.`, 'down'); else if (v > 2 || told && told !== 'go') coach('way', 'Follow the line to the <b>passenger</b>.'); else coach('go', `Hold ${go} to go.`, 'up'); if (d > 40 && !g.goal()) toPassenger(now.c);
    } else if (now.is === 'ride') {
      memory(dt); now.pace = Math.max(v, now.pace - 12 * dt);
      // A bump can build over several frames. Latch each threshold only
      // when crossed, then wait for the impact to subside before counting again.
      if (car.bump <= .12) now.hit = now.ouch = false;
      if (car.bump > .25 && !now.hit) {
        now.hit = true;
        if (now.pace > 1) now.hits++;
      }
      if (car.bump > HURT && !now.ouch) {
        now.ouch = true;
        if (now.pace > 3) {
          now.hurt++;
          // The third warning is the last. Further crashes still reduce the tip.
          if (now.hurt === 3 && spoken()) say(tell(now.who, 'drunk'), 3);
          else if (now.hurt < 3 && spoken()) say(tell(now.who, 'bump', now.pace > 9 && 'fast'), 3);
        }
      }
      if (car.scrape > .05) now.rough += dt;
      const [x, z] = at(...now.p.at), d = Math.min(far(now.s.x, now.s.z), far(x, z) - clamp(now.p.d * .15, 6, 22)), near = d < 22; if (near && !now.near) { say(tell(now.who, 'para'), 5); if (lesson && !g.led()) g.press('down'); } now.near = near || now.near && d < 30; now.still = now.near && v < 1.2 && car.bump < .12 ? now.still + dt : 0; if (now.still > .4) return save.transaction(pay);  if (!now.near && left <= 0) coach('take', `Going to <b>${now.p.short}</b>. Follow the line.`);
      if (!g.goal() && d > 45) guide();
    } else if (far(now.x, now.z) > 12) next();
  }
  const leave = () => { savingFor = null; g.press(''); fetch(false); g.tip('Just look around. Passengers wait here and there.', 6); };
  function next() { const first = now.first; fetch(false); g.ahead(); if (first) g.tip('That is <b>pasada</b>: rides for a fare. Give another any time, or just look around.', 9); }
  function start(free) { refresh(); const led = lesson || free !== true; if (now) end(); g.begin(); if (led) g.tip('Stop beside the <b>passenger</b>.', 5); fetch(led, free === true && lesson && !afternoon(book).done.includes('basilica')); g.turn(); }
  function end() { if (!now) return; g.stopDriver(); now = null; off(); g.flag(null); rider(null); hush(); g.tip('', 0); g.press(''); g.lead(null); treat = null; }
  function cancelPickup() {
    if (now?.is === 'fetch') { savingFor = null; end(); }
  }
  const quit = () => { savingFor = null; end(); if (g.street()) fetch(false); };      // from the menu: people wait again, as after a fare
  const busy = () => !!now && (now.is !== 'fetch' || now.led);       // somebody rides or is being fetched; not when people only wait around
  // the places as small pictures, the visited ones first; data/visited.jpg holds them in the order of targets(), see tools/placepics.js
  const tally = () => { const all = stops(); return [all.filter(p => book.known[p.id]).length, all.length]; };       // by heart, of all
  const tile = (i, n) => `${i % 6 * 20}% ${Math.floor(i / 6) * 100 / (Math.ceil(n / 6) - 1)}%`;
  function pictures(to) {
    const on = targets(), all = stops().map(p => ({ p, i: on.indexOf(p), got: !!book.stamps[p.id] + !!book.known[p.id] })); all.sort((a, b) => b.got - a.got || a.i - b.i);
    to.replaceChildren(...all.map(({ p, i, got }) => { const e = document.createElement('li'), t = Object.assign(document.createElement('button'), { type: 'button', onclick: () => { g.closeAll(); g.place(p); } }), b = document.createElement('i'); b.className = got ? got > 1 ? 'got heart' : 'got' : ''; b.style.backgroundPosition = tile(i, on.length); t.append(b, p.short, Object.assign(document.createElement('span'), { className: 'heard', textContent: got > 1 ? ', by heart' : got ? ', visited' : ', not yet' })); e.append(t); return e; }));
  }
  // Only the open page is session state. Every outing reads the same visits and purchases.
  let selected = 'afternoon';
  function outing(key) {
    if (key !== selected && treat?.caption) treat = null;
    selected = key;
    const { done, total, next } = progress(book, key), button = $('outing-next');
    const places = targets();
    const photo = id => {
      const icon = make('i'), { dish } = items[id];
      if (dish) return picture(icon, dish);
      icon.style.backgroundPosition = tile(places.findIndex(p => p.id === id), places.length);
      return icon;
    };
    $('outing-name').textContent = outings[key].title;
    $('outing-count').textContent = `${done.length}/${total}`;
    $('outing-stops').replaceChildren(...outings[key].order.map(id => {
      const { action, detail, dish } = items[id], got = done.includes(id);
      const row = make('li'), label = make('span', { textContent: action });
      const price = dish && !got && TASTES.find(t => t[0] === dish)[1];
      label.append(make('small', { textContent: price ? `₱${price} · ${detail}` : detail }));
      const tick = make('b', { textContent: got ? '✓' : '' });
      tick.setAttribute('role', 'img');
      tick.setAttribute('aria-label', got ? 'Done' : 'Still to do');
      row.dataset.stop = id;
      row.classList.toggle('done', got);
      row.append(photo(id), label, tick);
      return row;
    }));
    $('other-outings').replaceChildren(...Object.keys(outings).filter(id => id !== key).map(id => {
      const page = outings[id], state = progress(book, id);
      const link = make('button', { type: 'button', onclick: () => {
        outing(id);
        $('book').scrollTop = 0;
        $('outing-title').focus({ preventScroll: true });
      } });
      link.dataset.outing = id;
      link.append(photo(page.cover), page.title, make('span', {
        textContent: state.complete ? 'Postcard' : `${state.done.length}/${state.total}`
      }));
      return link;
    }));
    if (!next) {
      button.textContent = button.ariaLabel = 'View postcard';
      button.className = 'go';
      button.onclick = () => g.postcard(key);
      return;
    }
    const suggest = !busy() && g.canSuggest();
    const item = items[next], price = item.dish && TASTES.find(t => t[0] === item.dish)[1];
    const short = price > book.money && key !== 'afternoon';
    const show = key === 'afternoon' ? 'Show me' : `Show me · ${item.name}`;
    button.textContent = !suggest ? 'Resume' : short ? `Find passenger · ₱${price - book.money} more` : show;
    button.ariaLabel = suggest && (short || key === 'afternoon') ? `${button.textContent} · ${item.action}` : button.textContent;
    button.className = suggest ? 'go' : '';
    button.onclick = () => {
      g.closeAll();
      if (!suggest || busy() || !g.canSuggest()) return;
      savingFor = null;
      if (item.dish) {
        if (short) {
          // Offer the chosen dish after enough fares, without changing a saved workshop goal.
          savingFor = item.dish;
          return g.requestPassenger();
        }
        return book.money < price ? food() : go({ id: item.dish, taste: true });
      }
      suggestPlace(next);
    };
  }
  function suggestPlace(id) {
    if (busy() || !g.canSuggest()) return;
    const p = targets().find(p => p.id === id), [x, z] = at(...p.at);
    // Retire the optional hail so its next refresh cannot clear these directions.
    if (now?.is === 'fetch' && !now.led) end();
    savingFor = null;
    g.suggest({ x, z, look: p, name: items[id].name });
  }
  function refreshStamps() {
    const [have, all] = tally(); $('book-sum').textContent = have === all ? `All ${all} by heart` : `${have} of ${all} by heart`; $('book-how').hidden = have === all; pictures($('book-list'));
  }
  function open(key = selected) {
    refresh(); outing(key); g.closeAll(); refreshStamps();
    const on = busy(); $('book-go').textContent = now?.is === 'ride' ? 'End this ride' : on ? 'End Pasada' : 'Find passenger'; $('book-go').className = on ? '' : 'go'; $('book-go').onclick = () => { g.closeAll(); on ? quit() : g.requestPassenger(); }; g.show('book');
  }
  // what money is for, in two windows. Food: where the nearest stall is, and the way there. Tricycle: the town stays in view, whatever is tapped is on it at once, and it stays only if it is bought
  const make = (tag, more) => Object.assign(document.createElement(tag), more), choose = id => { refresh(); savingFor = null; book.want = id; keep(); shown = ''; purse(); };
  function food() {
    refresh(); g.closeAll(); refreshFood(); g.show('food');
  }
  function refreshFood() {
    $('food-money').textContent = `₱${book.money}`; const w = wish();
    $('food-list').replaceChildren(...TASTES.map(([name, price]) => { const e = make('li'), b = make('button', { type: 'button', onclick: () => { refresh(); if (book.money >= price) { g.closeAll(); go({ id: name, name, taste: true }); } else { choose(name); food(); } } }), t = make('span', { textContent: name }), at = g.stall(name), can = book.money >= price; t.append(make('small', { textContent: at || 'No open stall near here' })); if (w?.id === name) b.setAttribute('aria-current', 'true'); b.append(picture(make('i'), name), t, make('b', { textContent: `₱${price}` }), make('em', { textContent: can ? book.tried[name] ? 'Tasted' : 'Go' : w?.id === name ? 'Saving' : `₱${price - book.money} more` })); if (can && !book.tried[name]) b.classList.add('can'); e.append(b); return e; }));
  }
  let pick = null; const dressed = () => { coat(PAINTS[book.paint][1]); fit(book.parts); };
  function look() {                                          // the tricycle as it would be, and the one button for it
    const paint = pick?.startsWith('paint:') ? +pick.slice(6) : -1, part = PARTS.find(p => p[0] === pick), own = paint >= 0 ? book.paints.includes(paint) : !part || has(pick), [name, price] = paint >= 0 ? [PAINTS[paint][0], PAINTS[paint][2]] : part ? part.slice(1) : ['', 0], gold = paint >= 0 && !own && !price, short = price - book.money;
    coat(PAINTS[paint >= 0 ? paint : book.paint][1]); fit(part && !own ? [...book.parts, pick] : book.parts); $('mine-money').textContent = `₱${book.money}`;
    for (const b of $('mine').querySelectorAll('[data-id]')) { const id = b.dataset.id, on = pick === id; b.setAttribute('aria-pressed', on || paint < 0 && id === `paint:${book.paint}`); b.classList.toggle('own', has(id) || id === 'paint:0'); if (id.startsWith('paint:')) { const [n, , p] = PAINTS[+id.slice(6)]; b.ariaLabel = `${n}${book.paints.includes(+id.slice(6)) ? ', yours' : p ? `, ${p} pesos` : ''}`; } b.querySelector('small')?.replaceChildren(has(id) ? 'Fitted' : `₱${b.dataset.price}`); }
    const buy = $('mine-buy'); $('mine-name').textContent = !pick ? 'Tap a colour or a part to try it' : name; $('mine-note').textContent = !pick ? '' : own ? part ? `Fitted. ₱${MORE} more for every ride` : 'Yours' : gold ? 'For who knows every place by heart' : part ? `₱${MORE} more for every ride` : ''; buy.hidden = !pick || own || gold; buy.classList.toggle('go', short <= 0); buy.textContent = short <= 0 ? `Buy ₱${price}` : wish()?.id === pick ? `₱${short} more` : `Save up ₱${price}`; buy.disabled = short > 0 && wish()?.id === pick;
    buy.onclick = () => {
      refresh();
      if (!pick || has(pick) || gold) return look();
      if (book.money < price) choose(pick);
      else if (spend(price, () => {
        if (has(pick)) return false;
        if (part) book.parts.push(pick);
        else { book.paints.push(paint); book.paint = paint; }
      })) { shown = ''; purse(); g.ring(); }
      look();
      $('mine').querySelector(`[data-id="${pick}"]`).focus();
    };
  }
  function mine() {
    g.closeAll(); if (g.down(mine)) return; g.tricycle(true); pick = null; const tap = id => { refresh(); pick = id; const i = id.startsWith('paint:') ? +id.slice(6) : -1; if (book.paints.includes(i)) { book.paint = i; keep(); } look(); };
    $('mine-list').replaceChildren(...PAINTS.map(([name, hex, price], i) => { const e = make('li'), b = make('button', { type: 'button', title: name, onclick: () => tap(`paint:${i}`) }), d = make('i'); b.dataset.id = `paint:${i}`; b.dataset.price = price; d.style.background = hex || 'linear-gradient(135deg,#8f9496,#e4e7e8 45%,#9aa0a2)'; b.append(d); e.append(b); return e; }));
    $('mine-parts').replaceChildren(...PARTS.map(([id, name, price]) => { const e = make('li'), b = make('button', { type: 'button', onclick: () => tap(id) }); b.dataset.id = id; b.dataset.price = price; b.append(picture(make('i'), id), name, make('small')); e.append(b); return e; }));
    const w = wish(); if (w && (w.part || w.paint)) pick = w.id; look(); g.show('mine');
  }
  const purseOpen = () => wish()?.taste ? food() : mine();        // the money on the screen opens what it is saved for
  // A graphics reload can interrupt either leg. Rebuild the people,
  // destination and road route from current map data on recovery.
  function snapshot() {
    const state = { selected, savingFor, recent, backup: save.backup() };
    if (treat) state.treat = { x: treat.x, z: treat.z, t: treat.t === Infinity ? 'first' : treat.t };
    if (now?.is === 'ride' || now?.is === 'fetch' && now.led && now.c) {
      now.recoveryId ||= Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
      const { is, p, c, L, look, recoveryId, open, dark, helped, best, all, tell, hits, hurt, rough } = now;
      state.passenger = { is, id: p.id, c, L, look, recoveryId, open, dark, helped, best, all, tell, hits, hurt, rough };
    }
    return state;
  }
  function restore(state) {
    if (!state || typeof state !== 'object' || busy()) return false;
    refresh();
    if (save.recover(state.backup)) synced();
    if (typeof state.selected === 'string' && Object.hasOwn(outings, state.selected)) selected = state.selected;
    savingFor = TASTES.some(t => t[0] === state.savingFor) ? state.savingFor : null;
    const stopsNow = stops();
    recent = Array.isArray(state.recent) ? state.recent.filter(id => stopsNow.some(p => p.id === id)).slice(0, 5) : [];
    const t = state.treat;
    if (t && Number.isFinite(t.x) && Number.isFinite(t.z) && far(t.x, t.z) <= 12 && wish()?.ready) {
      const a = afternoon(book), first = t.t === 'first' && a.next === 'habhab' && selected === 'afternoon';
      if (first || Number.isFinite(t.t) && t.t > 0 && t.t <= 15) {
        treat = { x: t.x, z: t.z, t: first ? Infinity : t.t,
          caption: first ? `${items.basilica.name} · ${a.done.length}/${a.total}` : '' };
      }
    }
    const q = state.passenger;
    if (!q || car.ride !== 'tricycle' || !['fetch', 'ride'].includes(q.is) || !LOOKS.includes(q.look) ||
        typeof q.recoveryId !== 'string' || !q.recoveryId || q.recoveryId.length > 48 || book.recovered.includes(q.recoveryId) ||
        !Number.isFinite(q.L) || q.L <= 0 || q.L >= 1900) return false;
    const p = stopsNow.find(p => p.id === q.id), s = p && g.stop(...at(...p.at), p), c = q.c;
    if (!s || !c || ![c.x, c.z, c.X, c.Z, c.h, c.L].every(Number.isFinite) || c.L <= 0 || c.L > 2200 ||
        Math.hypot(c.X - c.x, c.Z - c.z) > 30 || Math.hypot(c.x, c.z) > 2500) return false;
    end();
    const trip = { p, s, L: q.L, recoveryId: q.recoveryId };
    if (q.is === 'fetch') waitAtCorner(c, trip, q.look, true);
    else {
      const nonnegative = (v, fallback = 0) => Number.isFinite(v) && v >= 0 ? v : fallback;
      recent = recent.filter(id => id !== p.id);
      now = { is: 'fetch', ...trip, c, look: q.look, who: fareVoice(q.look) };
      board({ open: !!q.open, dark: !!q.dark && !q.helped, helped: !!q.helped, tell: !!q.tell,
        best: nonnegative(q.best, 1e9), all: nonnegative(q.all, null),
        hits: nonnegative(q.hits), hurt: nonnegative(q.hurt), rough: nonnegative(q.rough) });
    }
    if (g.goal()) return true;
    end();
    return false;
  }
  const record = id => { refresh(); if (!visit(book, id)) return false; keep(); return true; };
  return { get selected() { return selected; }, afternoon: () => afternoon(book), visit: record, mine, food, purseOpen, dressed, get behind() { return pick === 'flaps'; }, hint, quit, wish, go, get treat() { const w = treat && wish(); return w?.ready ? { caption: w.id === items.habhab.dish ? treat.caption : '', text: w.taste ? `Go for ${w.name.toLowerCase()}` : w.part || w.paint ? `Buy ${w.name.toLowerCase()}` : 'Choose a paint', price: w.part || w.paint ? w.price : 0, run: () => go(w) } : null; }, get hails() { return now?.is === 'fetch' && !now.led ? now.c : null; }, get learning() { return lesson && busy(); }, get on() { return busy(); }, get hail() { return now?.is === 'fetch' && !now.led && now.still > .4; }, take: () => board(), cancelPickup, refresh, snapshot, restore, suggestPlace, findPassenger, start, end, open, step, tally, say, spend, keep, get now() { return now; }, get busy() { return left > 0; }, book };
}
