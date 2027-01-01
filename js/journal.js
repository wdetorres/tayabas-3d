export function meriendaBonus(rides, earned, price) {
  return rides === 0 ? Math.max(0, price - earned) : 0;
}

// One collection, with the same evidence as the Places and Food sheets.
const order = ['basilica', 'habhab', 'glorietta'];
const credited = (book, id) => id === 'habhab' ? !!book.tried?.['Pansit habhab']
  : book.stamps?.[id] > 0 || !!book.known?.[id] || book.visits?.[id] === 1;

export function afternoon(book) {
  const done = order.filter(id => credited(book, id));
  return { done, total: order.length, next: order.find(id => !done.includes(id)) ?? null, complete: done.length === order.length };
}

export function visit(book, id) {
  if ((id !== 'basilica' && id !== 'glorietta') || credited(book, id)) return false;
  if (!book.visits || typeof book.visits !== 'object' || Array.isArray(book.visits)) book.visits = {};
  book.visits[id] = 1;
  return true;
}
