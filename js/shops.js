// Where the pasada money goes: something to eat, or a shirt. The shops are the ones that were seen from the street, at their real doors (trade n in data/houses.json), and a few landmarks. Prices are play money.
import { W, wall, nearestRoad, street, surface, hash } from './world.js';
import { surveyPlans, kerb } from './houses.js';
import { P } from './oldhouses.js';
import { car } from './drive.js';
import { tell, voiceOf, warm } from './talk.js';
import { LOOKS } from './figure.js';

export const SHIRTS = [['Orange shirt', '#d8601a'], ['Red shirt', '#b3202a'], ['Blue shirt', '#2458a6'], ['Green shirt', '#2f7a4c'], ['White shirt', '#e9e7df'], ['Black shirt', '#23262d'], ['Yellow shirt', '#e0ab2b'], ['Pink shirt', '#d98a94'], ['Purple shirt', '#65468a']];       // the first is the one everybody starts with
const DISHES = { food: [['Lugaw', 35], ['Pansit habhab', 30], ['Tapsilog', 85], ['Halo-halo', 60], ['Mami', 50], ['Barbecue', 25], ['Goto', 45]], bakery: [['Pandesal', 10], ['Budin', 45], ['Ensaymada', 20]] };
const KNOWN = { 21321: ['Lugaw', 35], 20836: ['Burger', 45], 22109: ['Pansit Lucban', 95], 20700: ['Budin', 45], 20697: ['Suman', 20], 22105: ['Yema cake', 100], 20956: ['Burger', 45] }, SELLERS = { food: ['duster', 'polo', 'bob', 'big'], bakery: ['duster', 'capri'], clothes: ['skirt', 'long'] };
// landmarks that sell: x, z of the counter, trade, dish and price
const SPOTS = [[90.7, 26, 'bakery', 'Pandesal', 10], [-157.6, -260.6, 'food', 'Kape', 70], [310, -24.4, 'bakery', 'Budin', 45], [338, 185.5, 'food', 'Buko', 40], [296, 141, 'clothes'], [226, -66, 'food', 'Ice cream', 25]];
export const TAKE = new Set(['Budin', 'Suman', 'Yema cake']);       // bought to take along, and to give to somebody; everything else is eaten at the door
const INSIDE = [60.557, -125.436];      // the seller of the red pansit habhab stand, behind the counter
const FAR = 760, OPENINGS = ['shop', 'open', 'fold', 'grid', 'leaf'];      // a front with nothing but shutters was closed when it was seen

// one can walk there: nothing stands between the street and the door
const open = (x, z) => { const r = nearestRoad(x, z, 22, 7, street); if (!r) return false; const d = Math.hypot(r.x - x, r.z - z), n = Math.ceil(d / .4); for (let i = 0; i < n; i++) if (wall(x + (r.x - x) * i / n, z + (r.z - z) * i / n).d < .22) return false; return true; };
const COLD = new Set(['Halo-halo', 'Ice cream', 'Buko', 'Ensaymada']);
const sells = (id, trade, dish, price) => { const pick = l => l[Math.floor(hash(id, 41) * l.length)]; if (trade === 'clothes') { const shirt = 1 + Math.floor(hash(id, 43) * (SHIRTS.length - 1)); return { trade, shirt, dish: SHIRTS[shirt][0], price: 120 + 20 * (shirt % 4), look: pick(SELLERS.clothes) }; } const [a, b] = dish ? [dish, price] : pick(DISHES[trade]); return { trade, dish: a, price: b, look: pick(SELLERS[trade]) }; };
let all; export const listed = () => (all || []).filter(s => !s.shut);                // without looking them up; shut: a fence or a stall of the street, which is built later, stands before the door
export function shops() {
  if (all) return all; all = [];
  const add = (id, x, z, h, what) => { if (Math.hypot(x, z) < FAR && open(x, z) && !all.some(s => Math.hypot(s.x - x, s.z - z) < 3)) all.push({ id, x, z, h, ...what }); };
  SPOTS.forEach(([x, z, ...what], i) => { const r = nearestRoad(x, z, 40, 7, street); if (!r) return; const d = Math.hypot(x - r.x, z - r.z) || 1, dx = (x - r.x) / d, dz = (z - r.z) / d; let k = 0; while (k < d && wall(r.x + dx * k, r.z + dz * k).d > .55) k += .2; k = Math.max(0, k - .2); add('s' + i, r.x + dx * k, r.z + dz * k, Math.atan2(-dx, dz), sells(900 + i, ...what)); });
  KNOWN[W.bld.findIndex((b, i) => b.rect && Math.hypot(b.rect[0] - 61.2, b.rect[1] + 125.9) < 3 && W.houses[i]?.some(S => S.n === 'food'))] = ['Pansit habhab', 30];      // the red stall: found by its place, because the numbers of added houses change; it stands at the edge of the road, and so do its customers
  for (const id in W.houses) {
    const b = W.bld[id]; if (!b || b.gone || !W.houses[id].some(S => S.n in SELLERS)) continue;
    surveyPlans(b, +id).forEach((U, part) => {
      if (!(U.sv.n in SELLERS) || U.sv.state) return; let best = null;
      for (const F of U.lows) if (F.front) for (const q of F.sheet?.[0]?.all || []) if (OPENINGS.includes(q.kind) && q.y0 < U.base + 1.2) { const w = q.b - q.a - OPENINGS.indexOf(q.kind) * .3; if (!best || w > best.w) best = { F, w, u: (q.a + q.b) / 2 }; }
      if (!best) return; const { F, u } = best; for (const n of [.6, .9, 1.4, 2]) { const [x, , z] = P(F, u, 0, n); if (wall(x, z).d < .32) continue; if (kerb(x, z) > (KNOWN[id] ? -.5 : -.1)) add(+id + part / 10, x, z, Math.atan2(F.nx, -F.nz), sells(+id + part, U.sv.n, ...(!part && KNOWN[id] || []))); break; }
    });
  }
  return all;
}

// g: the pasada (its book, purse and the one line of speech), wear(colour) and turnTo(person, seconds)
export function setupShops({ pasada, wear, turnTo }) {
  const { book } = pasada; let sellers = new Map(), wait = 0; const dress = () => wear(book.shirt ? SHIRTS[book.shirt][1] : null), any = a => a[Math.floor(Math.random() * a.length)]; dress();
  car.bag = !!book.bag;
  // the nearest door within reach, and what the button there says and does. One bag at a time: with a full hand the stalls of things to take along are passed over
  const near = (x, z, reach, only = () => true) => { let best = null, least = reach; for (const s of listed()) { if (book.bag && TAKE.has(s.dish) || !only(s)) continue; const d = Math.hypot(s.x - x, s.z - z); if (d < least) { least = d; best = s; } } return best; };
  function offer(s) {
    const change = n => { book.shirt = n; pasada.keep(); dress(); };
    if (s.shirt && book.shirts.includes(s.shirt)) {
      const n = book.shirt === s.shirt ? 0 : s.shirt;
      return { text: `Wear ${SHIRTS[n][0].toLowerCase()}`, dot: SHIRTS[n][1], run: () => {
        pasada.refresh();
        if (book.shirts.includes(n)) change(n);
      } };
    }
    return { text: s.dish, price: s.price, dot: s.shirt && SHIRTS[s.shirt][1], run: () => {
      pasada.refresh();
      if (s.shirt && book.shirts.includes(s.shirt)) return change(s.shirt);
      const take = TAKE.has(s.dish) && !book.bag;
      const bought = pasada.spend(s.price, () => {
        if (s.shirt && book.shirts.includes(s.shirt) || take && book.bag) return false;
        if (s.shirt) { book.shirts.push(s.shirt); book.shirt = s.shirt; }
        else { book.tried[s.dish] = 1; if (take) book.bag = s.dish; }
      });
      if (!bought) { if (book.money < s.price) pasada.say(tell(voiceOf(s.look), 'poor'), 3); return; }
      if (take) { car.bag = true; pasada.say(tell(voiceOf(s.look), 'thanks'), 3); }
      else {
        if (s.shirt) dress();
        else { car.eating = 5; car.eats = s.dish; }
        pasada.say(tell(voiceOf(s.look), s.shirt ? 'shirt' : 'food', !s.shirt && !COLD.has(s.dish) && 'hot', 'thanks'), 3);
      }
      return s;
    } };
  }
  // from the seat: a stall of things to take along, when one has stopped beside it and can pay
  const stall = (x, z) => { const s = near(x, z, 5.5, s => TAKE.has(s.dish) && s.price <= book.money); return s && offer(s); };
  const door = (dish, id) => { shops(); let best = null, least = 1e9; for (const s of listed()) { const d = Math.hypot(s.x - car.x, s.z - car.z); if (s.dish === dish && (id === undefined || s.id === id) && d < least) { least = d; best = s; } } return best; };       // the nearest that sells it
  // what is in the bag is given to a grown-up who stands or walks there. No reward: it is a kindness, and only for those who can say thank you
  function give(p) {
    if (!book.bag || !p || p.bag || p.stool || p.post && !p.post.voice) return null; const { id } = LOOKS[p.look], voice = p.post?.voice || voiceOf(id); if (id === 'boy' || id === 'girl') return null;
    const gift = book.bag;
    return { text: `Give ${gift.toLowerCase()}`, run: () => {
      pasada.refresh();
      if (book.bag !== gift || p.bag) return;
      p.bag = true; book.bag = ''; car.bag = false; pasada.keep(); turnTo(p, 5); pasada.say(tell(voice, 'gift'), 4);
    } };
  }
  // somebody stands at the three nearest doors
  function step(dt, x, z, placePeople) {
    if ((wait -= dt) > 0) return; wait = .5; for (const s of shops()) if (Math.hypot(s.x - x, s.z - z) < 40) s.shut = wall(s.x, s.z).d < .2 || !open(s.x, s.z); const on = listed().map(s => [Math.hypot(s.x - x, s.z - z), s]).filter(q => q[0] < 70).sort((a, b) => a[0] - b[0]).slice(0, 3).map(q => q[1]);
    for (const [s, away] of sellers) if (!on.includes(s)) { away(); sellers.delete(s); } for (const s of on) if (!sellers.has(s)) sellers.set(s, placePeople([{ ...(s.dish === 'Pansit habhab' && Math.hypot(s.x - INSIDE[0], s.z - INSIDE[1]) < 3 ? { x: INSIDE[0], z: INSIDE[1], y: surface(s.x, s.z) + .5 } : { x: s.x, z: s.z }), h: s.h, look: s.look, pose: any(['stand', 'hips', 'behind']), seller: true }]));
    if (!car.foot && (pasada.on || Math.abs(car.speed) > 5)) return; const s = near(x, z, 14, car.foot ? undefined : s => TAKE.has(s.dish) || s.dish === 'Pansit habhab'); if (s) warm(voiceOf(s.look));
  }
  const close = () => { for (const away of sellers.values()) away(); sellers.clear(); wait = 0; };
  return { near, offer, stall, door, takes: s => TAKE.has(s.dish) && !book.bag,       /* with a full hand he eats it there */ give, step, close };
}
