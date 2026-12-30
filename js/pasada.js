// Pasada: fetch a passenger, bring them where they ask, get the fare, a tip for a smooth ride and a stamp of the place. No clock, no accounts: what is earned stays in this browser.
import { W, wall, surface, street, nearestRoad, barangayAt, clamp } from './world.js';
import { car } from './drive.js';
import { PLACES } from './places.js';
import { findWay } from './nav.js';
import { placePeople, rider } from './people.js';
import { at } from './city.js';

export const ZONE = /^(Angeles|Angustias|San Diego|San Isidro|San Roque) Zone/;       // the poblacion: passengers wait only here
const inTown = (x, z) => ZONE.test(W.barangays[barangayAt(x, z) - 1]?.name || ''), any = a => a[Math.floor(Math.random() * a.length)], far = (x, z) => Math.hypot(x - car.x, z - car.z);
export const targets = () => PLACES.filter(p => { const [x, z] = at(...p.at); return Math.hypot(x, z) < 760; });       // the poblacion and the barangays right beside it, where the map is surveyed
const CALLS = { market: 'palengke', cityhall: 'bagong munisipyo', basilica: 'simbahan' }, THE = new Set(['glorietta', 'sanagustin', 'court', 'oldhall', 'sunyat', 'esplanade', 'firestation', 'taaw', 'justice', 'market', 'colegio', 'sumilang', 'mortuario', 'basilica', 'mallari']), OPEN = new Set(['callebudin', 'esplanade', 'rizal', 'glorietta', 'market', 'taaw']);
const ask = (p, local) => { const c = CALLS[p.id] || p.short, n = (THE.has(p.id) ? 'the ' : '') + p.short; return any(local ? [`Sa ${c} po.`, `Pahatid po sa ${c}.`, `Hanggang sa ${c} lang po.`, ...p.group[0] === 'Bridges' || OPEN.has(p.id) ? [] : [`Sa tapat po ng ${c}.`]] : [`Could you take me to ${n}?`, `I would like to see ${n}.`, `To ${n}, please.`]); };
export const fare = L => 15 + 5 * Math.floor(L / 400), tipFor = (smooth, helped) => Math.round(20 * smooth * (helped ? .5 : 1));       // play money

let book; try { book = JSON.parse(localStorage.getItem('pasada')); } catch {} book = { stamps: {}, rides: 0, money: 0, ...book };
const keep = () => { try { localStorage.setItem('pasada', JSON.stringify(book)); } catch {} };

// a spot at the edge of a street of the poblacion where somebody can stand, not too far to fetch
function corner(reach) {
  const all = W.ways.filter(o => o.c >= 3 && o.c < 6 && o.hw > 1.8 && !o.bridge && o.len > 30 && street(o));
  for (let n = 0; n < 900; n++) {
    const o = any(all), i = Math.floor(Math.random() * (o.p.length / 3 - 1)) * 3, x = (o.p[i] + o.p[i + 3]) / 2, z = (o.p[i + 1] + o.p[i + 4]) / 2, d = far(x, z); if (d < 50 || d > reach || !inTown(x, z)) continue;
    const l = Math.hypot(o.p[i + 3] - o.p[i], o.p[i + 4] - o.p[i + 1]) || 1, e = Math.random() < .5 ? 1 : -1, nx = -(o.p[i + 4] - o.p[i + 1]) / l * e, nz = (o.p[i + 3] - o.p[i]) / l * e, X = x + nx * (o.hw + .3), Z = z + nz * (o.hw + .3); if (wall(X, Z).d < .45 || Math.abs(surface(X, Z) - surface(x, z)) > .5 || nearestRoad(X, Z, 9, 7, street)?.way !== o) continue;
    const w = findWay(car.x, car.z, x, z, car.h); if (w && w.L < reach * 2) return { x, z, X, Z, h: Math.atan2(-nx, nz) };
  }
}

// g: what the game needs of main.js: $, lead(goal), stop(x, z, look), tip(text, seconds), show(dialog), closeAll(), goal(), face(x, z), turn() to face the way and begin() to go down to the street
export function setupPasada(g) {
  const { $ } = g, el = $('fare'); let now = null, recent = [], away = null;      // now: { is: 'fetch' | 'ask' | 'ride' | 'paid', ... }
  const say = (quote, note, buttons = [], more = '') => { $('fare-who').hidden = true; $('fare-say').textContent = quote; $('fare-note').textContent = note; $('fare-more').textContent = more; $('fare-more').hidden = !more; $('fare-go').replaceChildren(...buttons.map(([name, f, first]) => Object.assign(document.createElement('button'), { type: 'button', textContent: name, className: first ? 'go' : '', onclick: () => { f(); $('view').focus({ preventScroll: true }); } }))); el.hidden = false; };
  const talk = (...a) => { say(...a); $('fare-who').hidden = false; }, purse = () => { const on = now?.p && now.is !== 'fetch' && now.is !== 'paid'; $('money-fare').hidden = !on; if (on) $('money-fare').lastElementChild.textContent = `₱${fare(now.L)}`; $('money-all').lastElementChild.textContent = `₱${book.money}`; };
  const hush = () => { el.hidden = true; el.classList.remove('paid'); }, off = () => { away?.(); away = null; };
  function fetch() {
    hush(); const c = corner(320) || corner(1100); if (!c) { g.tip('Drive into the town: passengers wait there.', 5); now = { is: 'fetch', c: null, wait: 4 }; return g.lead(null); }
    const all = targets().map(p => { const [x, z] = at(...p.at), s = g.stop(x, z, p), w = s && Math.hypot(s.x - c.x, s.z - c.z) > 150 && !recent.includes(p.id) && findWay(c.x, c.z, s.x, s.z); return w && w.L < 1900 && { p, s, L: w.L }; }).filter(Boolean), fresh = all.filter(q => !book.stamps[q.p.id]), q = any(fresh.length && Math.random() < .8 ? fresh : all);
    const local = q.p.group[0] === 'Daily life' || Math.random() < .5; off(); away = placePeople([{ x: c.X, z: c.Z, h: c.h, look: any(local ? ['tee', 'polo', 'duster', 'skirt', 'girl', 'cap'] : ['jeans', 'long', 'capri', 'bob']), pose: 'phone' }]); now = { is: 'fetch', c, ...q, local };
    g.lead({ x: c.X, z: c.Z, name: 'Passenger', quiet: true, up: 2.1 });
  }
  function board() {
    const { p, L, local } = now; off(); g.lead(null); rider(local ? 'polo' : 'long'); recent = [p.id, ...recent].slice(0, 5); Object.assign(now, { is: 'ask', x: car.x, z: car.z, hits: 0, rough: 0, helped: false, told: false, quote: ask(p, local) });
    talk(now.quote, '', [['I know the way', () => go(false), true], ['Show me', () => go(true)]]); purse();
  }
  function go(help) { now.is = 'ride'; if (help) guide(); else quiet(); }
  function guide() { now.helped = true; const [x, z] = at(...now.p.at); g.lead({ x, z, look: now.p, name: now.p.short, quiet: true }); quiet(); }
  const quiet = () => now.helped ? hush() : say('', '', [['Show the way', guide]]);
  function pay() {
    const { p, L, hits, rough, helped } = now, smooth = clamp(1 - hits * .25 - rough * .2, 0, 1), f = fare(L), t = tipFor(smooth, helped), fresh = !book.stamps[p.id]; rider(null); g.lead(null); book.stamps[p.id] = (book.stamps[p.id] || 0) + 1; book.rides++; book.money += f + t; keep();
    const s = Math.sin(car.h), c = -Math.cos(car.h); for (const e of [1.9, -1.9]) { const x = car.x - c * e, z = car.z + s * e; if (wall(x, z).d < .4) continue; const [a, b] = at(...p.at); off(); away = placePeople([{ x, z, h: Math.atan2(a - x, z - b), look: now.local ? 'polo' : 'long' }]); break; }      // gets out and looks at the place
    const have = targets().filter(q => book.stamps[q.id]).length; now = { is: 'paid', x: car.x, z: car.z }; purse(); el.classList.add('paid'); g.face(...at(...p.at));
    say(p.short, `Fare ₱${f}, tip ₱${t}. ${smooth > .95 ? 'A smooth ride.' : hits ? 'Mind the bumps next time.' : 'A little rough.'}${fresh ? ` Places: ${have} of ${targets().length}.` : ''}`, [['Next passenger', fetch, true], ['Places', open]], p.fact);
  }
  function step(dt) {                                        // once per frame while driving
    if (!now) return; const v = Math.abs(car.speed);
    if (now.is === 'fetch') {
      if (!now.c) { if ((now.wait -= dt) < 0) fetch(); return; } const d = far(now.c.X, now.c.Z); if (d < 9 && v < .7) return board(); if (d > 40 && !g.goal()) g.lead({ x: now.c.X, z: now.c.Z, name: 'Passenger', quiet: true, up: 2.1 });
    } else if (now.is === 'ask') { if (far(now.x, now.z) > 14) go(false); } else if (now.is === 'ride') {
      if (car.bump > .25 && !now.hit) { now.hits++; now.pause = 3; talk(any(['Dahan-dahan po!', 'Aray! Ingat po.']), 'Careful, please.'); } now.hit = car.bump > .12; if (car.scrape > .05) now.rough += dt; if (now.pause > 0 && (now.pause -= dt) <= 0) quiet();
      const [x, z] = at(...now.p.at), d = Math.min(far(now.s.x, now.s.z), far(x, z) - clamp(now.p.d * .15, 6, 22)), near = d < 16; if (near && !now.near) talk('Para po!', `This is ${now.p.short}. Stop here.`); if (!near && now.near && d > 24) quiet(); now.near = near || now.near && d < 24; if (near && v < .7) return pay();
      if (now.helped && !g.goal() && d > 45) guide(); if (!now.told && !now.near && !(now.pause > 0) && v > 2 && d < now.L * .5) { now.told = true; now.pause = 9; talk(now.p.fact.split(/(?<=[a-z\d]\.) /)[0], ''); }
    } else if (far(now.x, now.z) > 12) fetch();
  }
  function start() { if (now) end(); document.body.classList.add('pasada'); g.begin(); g.tip('Follow the arrow and stop beside your passenger. The money is play money.', 7); fetch(); purse(); g.turn(); }
  function end() { if (!now) return; now = null; off(); rider(null); hush(); g.lead(null); document.body.classList.remove('pasada'); }
  // the places as small pictures, the visited ones first; data/visited.jpg holds them in the order of targets(), see tools/placepics.js
  const tally = () => { const all = targets(); return [all.filter(p => book.stamps[p.id]).length, all.length]; };
  function pictures(to, tag, most = 99) {
    const all = targets().map((p, i) => ({ p, i, got: !!book.stamps[p.id] })); all.sort((a, b) => b.got - a.got || a.i - b.i);
    to.replaceChildren(...all.slice(0, most).map(({ p, i, got }) => { const e = document.createElement(tag), b = document.createElement('i'); b.className = got ? 'got' : ''; if (got) b.style.backgroundPosition = `${i % 6 * 20}% ${Math.floor(i / 6) * 100 / (Math.ceil(all.length / 6) - 1)}%`; e.append(b); if (tag === 'li') e.append(p.short, Object.assign(document.createElement('span'), { className: 'heard', textContent: got ? ', visited' : ', not yet' })); return e; }));
  }
  function open() {
    g.closeAll(); const [have, all] = tally(); $('book-sum').textContent = `${have} of ${all}. ${book.rides} passenger${book.rides === 1 ? '' : 's'}, ₱${book.money} of play money.`; pictures($('book-list'), 'li');
    $('book-go').textContent = now ? 'End Pasada' : 'Start Pasada'; $('book-go').onclick = () => { g.closeAll(); now ? end() : start(); }; g.show('book');
  }
  return { start, end, open, step, tally, pictures, get now() { return now; }, get to() { return now?.is === 'ride' || now?.is === 'ask' ? now.p.short : ''; }, book };
}
