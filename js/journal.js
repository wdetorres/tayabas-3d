export function meriendaBonus(rides, earned, price) {
  return rides === 0 ? Math.max(0, price - earned) : 0;
}

// Landmarks share their map IDs. Dishes use the exact names recorded by the shops.
export const stops = {
  basilica: { name: 'Simbahan', action: 'Stop by the Simbahan', detail: 'Basilica of St. Michael the Archangel' },
  habhab: { name: 'Habhab', dish: 'Pansit habhab', action: 'Have pansit habhab', detail: 'Merienda on a banana leaf' },
  glorietta: { name: 'Patyo', action: 'Linger at the Patyo', detail: 'Glorietta, an after-school hangout' },
  suman: { name: 'Suman', dish: 'Suman', action: 'Pick up suman', detail: 'Sticky rice wrapped in palm leaves' },
  budin: { name: 'Budin', dish: 'Budin', action: 'Buy budin', detail: 'Cassava cake with a browned top' },
  callebudin: { name: 'Calle Budin', action: 'Visit Calle Budin', detail: 'Cake stalls on Emilio Jacinto Street' },
  yema: { name: 'Yema cake', dish: 'Yema cake', action: 'Buy yema cake', detail: 'Soft sponge with yema and cheese' },
  casa: { name: 'Casa Comunidad', action: 'Visit Casa Comunidad', detail: 'The old town hall, now a museum' },
  alitao: { name: 'Alitao Bridge', action: 'Stop at Alitao Bridge', detail: 'Look for the two stone arches' }
};
export const outings = {
  afternoon: { title: 'An afternoon in Tayabas', short: 'Afternoon', cover: 'glorietta', order: ['basilica', 'habhab', 'glorietta'] },
  food: { title: 'Food trip', short: 'Food trip', cover: 'habhab', order: ['habhab', 'suman', 'budin'] },
  pasalubong: { title: 'Pasalubong', short: 'Pasalubong', cover: 'yema', order: ['callebudin', 'budin', 'yema'] },
  old: { title: 'Old Tayabas', short: 'Old Tayabas', cover: 'casa', order: ['basilica', 'casa', 'alitao'] }
};
const ids = Object.keys(stops);
export const places = new Set(ids.filter(id => !stops[id].dish));

const credited = (book, id) => stops[id].dish ? !!book.tried?.[stops[id].dish]
  : book.stamps?.[id] > 0 || !!book.known?.[id] || book.visits?.[id] === 1;
export const collected = book => ids.filter(id => credited(book, id));

export function progress(book, key) {
  const { order } = outings[key];
  const done = order.filter(id => credited(book, id));
  return { done, total: order.length, next: order.find(id => !done.includes(id)) ?? null, complete: done.length === order.length };
}
export const afternoon = book => progress(book, 'afternoon');

// One stop can finish two outings. Show one message and keep both postcards in the book.
export function newProgress(seen, selected, book, done = collected(book)) {
  const added = done.filter(id => !seen.includes(id));
  if (!added.length) return null;
  let best = null;
  for (const [key, { order }] of Object.entries(outings)) {
    const id = added.find(id => order.includes(id));
    if (!id) continue;
    const state = progress(book, key);
    if (!best || (state.complete && !best.complete) || (state.complete === best.complete && key === selected)) {
      best = { key, added: id, ...state };
    }
  }
  return best;
}

export function visit(book, id) {
  if (!places.has(id) || credited(book, id)) return false;
  if (!book.visits || typeof book.visits !== 'object' || Array.isArray(book.visits)) book.visits = {};
  book.visits[id] = 1;
  return true;
}
