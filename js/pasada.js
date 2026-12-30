// Pasada: fetch a passenger, bring them where they ask, get the fare, a tip for a smooth ride and a stamp of the place. No clock, no accounts: what is earned stays in this browser. Nothing to press: stop beside the passenger, follow the way, stop at the place, and the next one waits.
import { W, wall, surface, street, nearestRoad, barangayAt, clamp } from './world.js';
import { car } from './drive.js';
import { PLACES } from './places.js';
import { findWay } from './nav.js';
import { placePeople, rider } from './people.js';
import { at } from './city.js';

export const ZONE = /^(Angeles|Angustias|San Diego|San Isidro|San Roque) Zone/;       // the poblacion: passengers wait only here
const inTown = (x, z) => ZONE.test(W.barangays[barangayAt(x, z) - 1]?.name || ''), any = a => a[Math.floor(Math.random() * a.length)], far = (x, z) => Math.hypot(x - car.x, z - car.z);
export const targets = () => PLACES.filter(p => { const [x, z] = at(...p.at); return Math.hypot(x, z) < 760; });       // the poblacion and the barangays right beside it, where the map is surveyed
const SIGHTS = new Set(['sumilang', 'sunyat', 'sanagustin', 'court', 'baawin', 'ubli', 'mortuario', 'mallari']), stops = () => targets().filter(p => !SIGHTS.has(p.id));       // nobody in town asks for a ruin or a hidden bridge: these are only on the map
// what people of the town call a place
const CALLS = { market: 'palengke', cityhall: 'bagong munisipyo', oldhall: 'lumang munisipyo', basilica: 'simbahan', casa: 'Casa', ermita: 'Ermita', santuario: 'Santuario', alitao: 'Alitao', esplanade: 'esplanade', taaw: 'Taaw', dizon: 'Dizon', tagpo: 'Tagpo', primark: 'Primark', luispalad: 'Luis Palad', eastcentral: 'East Central', westcentral1: 'West Central', colegio: 'Colegio', bdo: 'BDO', pttcorner: '7-Eleven', firestation: 'fire station', glorietta: 'glorietta' }, OPEN = new Set(['callebudin', 'esplanade', 'rizal', 'glorietta', 'market', 'taaw', 'alitao']);
const ask = p => { const c = CALLS[p.id] || p.short; return any([`Sa ${c} po.`, `Pahatid po sa ${c}.`, `Hanggang sa ${c} lang po.`, ...OPEN.has(p.id) ? [] : [`Sa tapat po ng ${c}.`]]); };
export const fare = L => 15 + 5 * Math.floor(L / 400), tipFor = smooth => Math.round(20 * smooth);       // play money

let book; try { book = JSON.parse(localStorage.getItem('pasada')); } catch {} book = { stamps: {}, rides: 0, money: 0, shirts: [0], shirt: 0, ...book };       // shirts: which of SHIRTS in js/shops.js are bought, shirt: the one that is worn
book.money = Math.max(0, Math.floor(Number(book.money)) || 0); if (!Array.isArray(book.shirts)) book.shirts = [0];       // whatever was kept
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

// g: what the game needs of main.js: $, lead(goal), stop(x, z, look), tip(text, seconds), show(dialog), closeAll(), goal(), face(x, z), place(p) for its card on the map, turn() to face the way and begin() to go down to the street
export function setupPasada(g) {
  const { $ } = g, el = $('fare'); let now = null, recent = [], away = null;      // now: { is: 'fetch' | 'ride' | 'paid', ... }
  let left = 0; const hush = () => { el.hidden = true; el.classList.remove('paid'); }, say = (words, s, note = '') => { hush(); $('fare-say').textContent = words; $('fare-note').textContent = note; el.hidden = false; left = s; };      // one line, and for how many seconds
  let gone = 0; const purse = () => { $('money').textContent = `₱${book.money}`; $('money').classList.add('on'); clearTimeout(gone); gone = setTimeout(() => $('money').classList.remove('on'), 5000); };
  const off = () => { away?.(); away = null; };
  function fetch() {
    hush(); const c = corner(320) || corner(1100); if (!c) { g.tip('Drive into the town: passengers wait there.', 5); now = { is: 'fetch', c: null, wait: 4 }; return g.lead(null); }
    const all = stops().map(p => { const [x, z] = at(...p.at), s = g.stop(x, z, p), w = s && Math.hypot(s.x - c.x, s.z - c.z) > 150 && !recent.includes(p.id) && findWay(c.x, c.z, s.x, s.z); return w && w.L < 1900 && { p, s, L: w.L }; }).filter(Boolean), fresh = all.filter(q => !book.stamps[q.p.id]), q = any(fresh.length && Math.random() < .8 ? fresh : all);
    const local = q.p.group[0] === 'Daily life' || Math.random() < .5; off(); away = placePeople([{ x: c.X, z: c.Z, h: c.h, look: any(local ? ['tee', 'polo', 'duster', 'skirt', 'girl', 'cap'] : ['jeans', 'long', 'capri', 'bob']), pose: 'phone' }]); now = { is: 'fetch', c, ...q, local };
    g.lead({ x: c.X, z: c.Z, name: 'Passenger', quiet: true, up: 2.1 });
  }
  function board() {
    const { p, L, local } = now; off(); rider(local ? 'polo' : 'long'); recent = [p.id, ...recent].slice(0, 5); Object.assign(now, { is: 'ride', hits: 0, rough: 0 }); guide(); g.turn(); say(ask(p), 6);
  }
  function guide() { const [x, z] = at(...now.p.at); g.lead({ x, z, look: now.p, name: now.p.short, quiet: true }); }
  function pay() {
    const { p, L, hits, rough } = now, smooth = clamp(1 - hits * .25 - rough * .2, 0, 1), f = fare(L), t = tipFor(smooth); rider(null); g.lead(null); book.stamps[p.id] = (book.stamps[p.id] || 0) + 1; book.rides++; book.money += f + t; keep();
    const s = Math.sin(car.h), c = -Math.cos(car.h); for (const e of [1.9, -1.9]) { const x = car.x - c * e, z = car.z + s * e; if (wall(x, z).d < .4) continue; const [a, b] = at(...p.at); off(); away = placePeople([{ x, z, h: Math.atan2(a - x, z - b), look: now.local ? 'polo' : 'long' }]); break; }      // gets out and looks at the place
    now = { is: 'paid', x: car.x, z: car.z }; purse(); g.face(...at(...p.at)); say(p.short, 6, `+₱${f + t}`); el.classList.add('paid');
  }
  const spend = n => { if (book.money < n) { purse(); return false; } book.money -= n; keep(); purse(); return true; };
  function step(dt) {                                        // once per frame while driving
    const v = Math.abs(car.speed); if (left > 0 && (left -= dt) <= 0) { hush(); if (now?.is === 'paid') return fetch(); } if (!now || car.foot && now.is !== 'paid') return;
    if (now.is === 'fetch') {
      if (!now.c) { if ((now.wait -= dt) < 0) fetch(); return; } const d = far(now.c.X, now.c.Z); if (d < 9 && v < .7) return board(); if (d > 40 && !g.goal()) g.lead({ x: now.c.X, z: now.c.Z, name: 'Passenger', quiet: true, up: 2.1 });
    } else if (now.is === 'ride') {
      if (car.bump > .25 && !now.hit) { now.hits++; say(any(['Dahan-dahan po!', 'Aray! Ingat po.']), 3); } now.hit = car.bump > .12; if (car.scrape > .05) now.rough += dt;
      const [x, z] = at(...now.p.at), d = Math.min(far(now.s.x, now.s.z), far(x, z) - clamp(now.p.d * .15, 6, 22)), near = d < 16; if (near && !now.near) say('Para po!', 5); now.near = near || now.near && d < 24; if (near && v < .7) return pay();
      if (!g.goal() && d > 45) guide();
    } else if (far(now.x, now.z) > 12) fetch();
  }
  function start() { if (now) end(); g.begin(); g.tip('Stop beside the <b>passenger</b>.', 5); fetch(); if (book.money) purse(); g.turn(); }
  function end() { if (!now) return; now = null; off(); rider(null); hush(); g.tip('', 0); g.lead(null); $('money').classList.remove('on'); }
  // the places as small pictures, the visited ones first; data/visited.jpg holds them in the order of targets(), see tools/placepics.js
  const tally = () => { const all = stops(); return [all.filter(p => book.stamps[p.id]).length, all.length]; };
  function pictures(to) {
    const on = targets(), all = stops().map(p => ({ p, i: on.indexOf(p), got: !!book.stamps[p.id] })); all.sort((a, b) => b.got - a.got || a.i - b.i);
    to.replaceChildren(...all.map(({ p, i, got }) => { const e = document.createElement('li'), t = Object.assign(document.createElement('button'), { type: 'button', onclick: () => { g.closeAll(); g.place(p); } }), b = document.createElement('i'); b.className = got ? 'got' : ''; if (got) b.style.backgroundPosition = `${i % 6 * 20}% ${Math.floor(i / 6) * 100 / (Math.ceil(on.length / 6) - 1)}%`; t.append(b, p.short, Object.assign(document.createElement('span'), { className: 'heard', textContent: got ? ', visited' : ', not yet' })); e.append(t); return e; }));
  }
  function open() {
    g.closeAll(); const [have, all] = tally(); $('book-sum').textContent = `${have} of ${all} visited`; pictures($('book-list'));
    $('book-go').textContent = now ? 'End Pasada' : 'Start Pasada'; $('book-go').className = now ? '' : 'go'; $('book-go').onclick = () => { g.closeAll(); now ? end() : start(); }; g.show('book');
  }
  return { start, end, open, step, tally, say, spend, keep, get now() { return now; }, book };
}
