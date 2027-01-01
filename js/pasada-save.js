// Keep the same object for the shops, journal and passenger game, even after
// another tab changes the save. Only read storage on actions or tab changes.
const count = n => Number.isSafeInteger(n) && n > 0 ? n : 0;
const unique = (list, valid, initial = []) =>
  [...new Set(initial.concat(Array.isArray(list) ? list.filter(valid) : []))];
const records = (obj, value) => {
  const result = {};
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
    for (const [id, n] of Object.entries(obj)) {
      const valid = value(n);
      if (id && !(id in Object.prototype) && valid) result[id] = valid;
    }
  }
  return result;
};
const flags = obj => records(obj, n => n === true || n === 1 ? 1 : 0);

export function openBook({ paints, shirts, parts, goals, bags }) {
  const index = list => n => Number.isInteger(n) && n >= 0 && n < list.length;
  function decode(raw) {
    let b;
    try { b = JSON.parse(raw); } catch {}
    b ||= {};
    const money = typeof b.money === 'string' ? Number(b.money) : b.money;
    const ownedPaints = unique(b.paints, index(paints), [0]);
    const ownedShirts = unique(b.shirts, index(shirts), [0]);
    return {
      stamps: records(b.stamps, count), rides: count(b.rides), money: Number.isFinite(money) ? count(Math.floor(money)) : 0,
      known: flags(b.known), visits: flags(b.visits), lost: count(b.lost), told: b.told === 1 ? 1 : 0,
      tried: flags(b.tried), want: goals.includes(b.want) ? b.want : '', bag: bags.has(b.bag) ? b.bag : '',
      recovered: unique(b.recovered, id => typeof id === 'string' && id.length <= 48).slice(-8),
      parts: unique(b.parts, id => parts.some(p => p[0] === id)),
      paints: ownedPaints, paint: ownedPaints.includes(b.paint) ? b.paint : 0,
      shirts: ownedShirts, shirt: ownedShirts.includes(b.shirt) ? b.shirt : 0
    };
  }
  const read = () => { try { return localStorage.getItem('pasada'); } catch { return undefined; } };
  let saved = read(), pending = false;
  const book = decode(saved);
  function refresh() {
    const raw = read();
    if (raw === undefined || raw === saved) return false;
    const latest = decode(raw);
    // Keep any local changes still waiting to be written (e.g. a quota error).
    // The baseline is what this tab saw, so a fare is added only once.
    const base = decode(saved);
    for (const key of ['money', 'rides']) latest[key] = Math.max(0, latest[key] + (book[key] - base[key]));
    for (const [id, n] of Object.entries(book.stamps)) {
      const delta = n - (base.stamps[id] || 0);
      if (delta > 0) latest.stamps[id] = (latest.stamps[id] || 0) + delta;
    }
    for (const key of ['visits', 'tried', 'known']) {
      for (const id of Object.keys(book[key])) if (!base[key][id]) latest[key][id] = 1;
    }
    for (const key of ['shirts', 'paints', 'parts', 'recovered']) {
      for (const id of book[key]) if (!base[key].includes(id) && !latest[key].includes(id)) latest[key].push(id);
    }
    for (const key of ['want', 'bag', 'paint', 'shirt', 'told', 'lost']) {
      if (book[key] !== base[key]) latest[key] = book[key];
    }
    saved = raw;
    Object.assign(book, latest);
    return true;
  }
  function write() {
    try {
      const raw = JSON.stringify(book);
      localStorage.setItem('pasada', raw);
      saved = raw;
      pending = false;
    } catch { pending = true; } // Storage can be disabled or full. Keep playing in this tab.
  }
  // Don't wait on a competing purchase or fare. Each action announces itself
  // with a different key before reading the balance. A colliding buyer can
  // tap again and a stopped ride will retry payment on its next frame.
  // This is best-effort across processes: localStorage has no transactions.
  function transaction(action) {
    const now = Date.now(), prefix = 'pasada:pay:', token = prefix + now + ':' + Math.random();
    let store, occupied = false;
    try {
      store = localStorage;
      if (store.key && store.removeItem) store.setItem(token, '1');
      for (let i = store.length - 1; i >= 0; i--) {
        const key = store.key(i);
        if (!key?.startsWith(prefix) || key === token) continue;
        const age = now - Number(key.split(':')[2]);
        if (Math.abs(age) < 5000) occupied = true;
        else store.removeItem(key); // a tab closed during payment
      }
    } catch {} // With storage disabled this is a single-tab game.
    try { return !occupied && action(); }
    finally {
      try { store?.removeItem(token); } catch {}
      // The marker can use up the last bytes of the quota. Retry once without it.
      if (!occupied && pending) { refresh(); write(); }
    }
  }

  // Only carry unsaved progress through a graphics reload if persistent
  // storage failed. Never replace a newer save with a recovery snapshot.
  const backup = () => pending ? { base: saved, current: JSON.stringify(book) } : undefined;
  function recover(copy) {
    if (pending || !copy || copy.base !== saved || typeof copy.current !== 'string') return false;
    let current;
    try { current = JSON.parse(copy.current); } catch { return false; }
    if (!Number.isSafeInteger(current?.money) || !Number.isSafeInteger(current?.rides)) return false;
    Object.assign(book, decode(copy.current));
    pending = true;
    return true;
  }
  return { book, refresh, write, transaction, backup, recover };
}
