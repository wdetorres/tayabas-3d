import assert from 'node:assert/strict';
import { afternoon, visit } from '../js/journal.js';

const empty = { done: [], total: 3, next: 'basilica', complete: false };
assert.deepEqual(afternoon({ money: 800, rides: 50 }), empty);
const legacy = { stamps: { basilica: 1 }, tried: { 'Pansit habhab': 1 }, want: 'rails', known: {} };
const saved = structuredClone(legacy);
assert.deepEqual(afternoon(legacy), { done: ['basilica', 'habhab'], total: 3, next: 'glorietta', complete: false });
assert.equal(visit(legacy, 'basilica'), false);
assert.deepEqual(legacy, saved);
assert.equal(visit(legacy, 'glorietta'), true);
assert.equal(visit(legacy, 'glorietta'), false);
assert.deepEqual(afternoon(legacy), { done: ['basilica', 'habhab', 'glorietta'], total: 3, next: null, complete: true });
assert.deepEqual(legacy, { ...saved, visits: { glorietta: 1 } });
const reverseOrder = { known: { glorietta: 1 } };
assert.equal(visit(reverseOrder, 'habhab'), false);
assert.equal(visit(reverseOrder, 'other'), false);
assert.equal(visit(reverseOrder, 'basilica'), true);
assert.equal(afternoon(reverseOrder).next, 'habhab');
for (const visits of [null, [], 'bad', 42, { basilica: 'no' }]) {
  const book = { visits };
  assert.deepEqual(afternoon(book), empty);
  assert.equal(visit(book, 'basilica'), true);
  assert.equal(afternoon(book).next, 'habhab');
}
console.log('ok, progress in any order and old saves');
