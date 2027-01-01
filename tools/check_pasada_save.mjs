// node tools/check_pasada_save.mjs
import assert from 'node:assert/strict';
import { openBook } from '../js/pasada-save.js';
import { afternoon } from '../js/journal.js';

const marks = new Map();
let raw = null, blocked = false, full = false, tight = false;
Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() {
  if (blocked) throw Error('Storage disabled');
  return {
    get length() { return marks.size; },
    key: n => [...marks.keys()][n],
    getItem: key => key === 'pasada' ? raw : marks.get(key),
    removeItem: key => marks.delete(key),
    setItem: (key, value) => {
      if (full || tight && marks.size && key === 'pasada') throw Error('Quota exceeded');
      if (key === 'pasada') raw = value;
      else marks.set(key, value);
    }
  };
} });
const tab = () => openBook({
  paints: [0, 1, 2], shirts: [0, 1, 2], parts: [['lights'], ['rails']],
  bags: new Set(['Suman', 'Budin']), goals: ['paint:1', 'lights', 'Suman']
});

for (const input of ['bad JSON', 'null', '123', '[]', '{"money":{"toString":null}}']) {
  raw = input;
  assert.equal(tab().book.money, 0);
}
raw = JSON.stringify({
  money: '155', rides: 3, stamps: { basilica: 1, bad: '4' }, visits: [], known: null, tried: { Suman: 1 },
  bag: {}, want: { id: 'lights' }, parts: ['lights', 'lights', 'wrong'], lost: -4,
  paints: [0, 1, 1, -1, '2', 'constructor'], paint: 2, shirts: [2], shirt: 'length'
});
const old = tab().book;
assert.deepEqual(old.paints, [0, 1]);
assert.deepEqual(old.shirts, [0, 2]);
assert.deepEqual(old.parts, ['lights']);
assert.deepEqual([old.shirt, old.paint, old.lost, old.want, old.bag], [0, 0, 0, '', '']);
assert.deepEqual([old.money, old.rides, old.stamps, old.tried], [155, 3, { basilica: 1 }, { Suman: 1 }]);
assert.equal(afternoon(old).next, 'habhab');

raw = null;
const a = tab(), b = tab(), shared = b.book;
a.book.rides++; a.book.stamps.basilica = 1; a.book.money += 35; a.write();
b.book.visits.glorietta = 1;
assert(b.refresh());
assert.equal(b.book, shared);
b.write();
assert(a.refresh());
assert.equal(a.book.money, 35);
assert.equal(a.book.visits.glorietta, 1);
assert.equal(a.refresh(), false);

// A second award or purchase before the other tab's storage event.
a.book.rides++; a.book.stamps.basilica++; a.book.money += 40; a.write();
b.book.rides++; b.book.stamps.basilica++; b.book.money += 35;
b.refresh(); b.write();
a.refresh();
assert.deepEqual([a.book.rides, a.book.stamps.basilica, a.book.money], [3, 3, 110]);
b.book.money -= 30; b.book.tried['Pansit habhab'] = 1; b.write();
a.refresh();
assert.equal(afternoon(a.book).complete, true);
assert.equal(a.book.money, 80);
a.book.parts.push('lights'); a.book.want = 'paint:1'; a.write();
b.book.bag = 'Suman'; b.book.tried.Suman = 1; b.book.money -= 20;
b.refresh(); b.write();
a.refresh();
assert.deepEqual(a.book, b.book);
assert.deepEqual([a.book.money, a.book.bag, a.book.want, a.book.parts], [60, 'Suman', 'paint:1', ['lights']]);

// A full store must not discard local progress on the next action.
full = true;
a.book.money += 35; a.book.rides++; a.write();
assert.equal(a.refresh(), false);
assert.equal(a.book.money, 95);
full = false;
b.book.visits.casa = 1; b.write();
a.refresh(); a.write();
assert.equal(a.book.money, 95);
assert.equal(a.book.visits.casa, 1);
assert.deepEqual(tab().book, a.book);
const buy = (t, n, id, overlap) => t.transaction(() => {
  t.refresh();
  if (n > t.book.money || t.book.parts.includes(id)) return false;
  overlap?.();
  t.book.money -= n;
  t.book.parts.push(id);
  t.write();
  return true;
});
raw = JSON.stringify({ money: 150 });
const c = tab(), d = tab();
marks.set('pasada:pay:1:abandoned', '1');
assert(buy(c, 120, 'lights', () => {
  assert.equal(buy(d, 100, 'rails'), false);
}));
assert.equal(marks.size, 0);
assert.equal(buy(d, 100, 'rails'), false);
assert.equal(buy(d, 20, 'lights'), false);
assert.equal(buy(d, 20, 'rails'), true);
assert.deepEqual(tab().book.parts, ['lights', 'rails']);
assert.equal(tab().book.money, 10);
assert.throws(() => d.transaction(() => { throw Error('cancel'); }));
assert.equal(marks.size, 0);
tight = true;
d.transaction(() => { d.book.money += 35; d.write(); });
assert.equal(tab().book.money, 45);
tight = false;
blocked = true;
const privateTab = tab();
privateTab.book.money = 35; privateTab.write(); privateTab.refresh();
assert.equal(privateTab.book.money, 35);
assert(buy(privateTab, 20, 'rails'));
const backup = JSON.parse(JSON.stringify(privateTab.backup()));
const restarted = tab();
assert(restarted.recover(backup));
assert.equal(restarted.book.money, 15);
blocked = false;
assert.equal(tab().recover(backup), false);
console.log('ok, malformed and old saves, stale tabs, overlapping payments, blocked storage and quota');
