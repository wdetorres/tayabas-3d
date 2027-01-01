import assert from 'node:assert/strict';
import { afternoon, visit, meriendaBonus, outings, progress, newProgress } from '../js/journal.js';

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
for (const [rides, fare, total] of [[0,15,30],[0,29,30],[0,35,35],[1,15,15]]) {
  assert.equal(fare + meriendaBonus(rides, fare, 30), total);
}
console.log('ok, progress in any order, old saves and merienda');

assert.deepEqual(Object.keys(outings), ['afternoon', 'food', 'pasalubong', 'old']);
const returning = { stamps: { basilica: 1, casa: 2 }, tried: { 'Pansit habhab': 1, Budin: 1 }, want: 'paint:2', money: 18 };
const original = structuredClone(returning);
assert.deepEqual(progress(returning, 'food'), { done: ['habhab','budin'], total: 3, next: 'suman', complete: false });
assert.equal(progress(returning, 'pasalubong').next, 'callebudin');
assert.equal(progress(returning, 'old').next, 'alitao');
assert.equal(visit(returning, 'suman'), false);
assert.equal(visit(returning, 'casa'), false);
assert.deepEqual(original, returning);
assert.equal(visit(returning, 'callebudin'), true);
assert.equal(visit(returning, 'alitao'), true);
assert.equal(visit(returning, 'alitao'), false);
assert.equal(progress(returning, 'old').complete, true);
assert.equal(progress(returning, 'pasalubong').next, 'yema');
returning.tried.Suman = returning.tried['Yema cake'] = 1;
for (const key of ['food','old','pasalubong']) assert.equal(progress(returning, key).complete, true);
assert.equal(afternoon(returning).complete, false);
assert.equal(progress({ visits: { habhab: 1, budin: 1, suman: 1 }, money: 250 }, 'food').done.length, 0);
assert.equal(progress({ tried: { Budin: 1 } }, 'pasalubong').done.length, 1);
assert.equal(newProgress(['basilica'], 'afternoon', { visits: { basilica: 1 } }), null);
assert.equal(newProgress([], 'afternoon', { visits: { basilica: 1 } }).key, 'afternoon');
assert.equal(newProgress([], 'old', { stamps: { basilica: 1 } }).key, 'old');
assert.equal(newProgress(['callebudin','yema'], 'food', { visits: { callebudin: 1 }, tried: { Budin: 1, 'Yema cake': 1 } }).key, 'pasalubong');
const together = { visits: { callebudin: 1 }, tried: { Budin: 1, 'Yema cake': 1, 'Pansit habhab': 1 } };
assert.equal(newProgress(['budin', 'yema'], 'afternoon', together).key, 'pasalubong');
console.log('ok, shared purchases, old fares, independent completion and one notice');
