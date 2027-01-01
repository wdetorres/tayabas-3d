// Run each check in a fresh, disposable browser profile on the local server.
import { inside } from '../js/main.js';
import { PLACES } from '../js/places.js';
import { at } from '../js/city.js';
import { car, dismount, place } from '../js/drive.js';

const m = inside(), P = m.pasada, $ = id => document.getElementById(id);
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const landmark = id => PLACES.find(p => p.id === id);
const street = id => { const p = landmark(id); m.startDrive(...at(...p.at), p); };
const foot = id => dismount(...at(...landmark(id).at), 0);
const step = frames => { for (let i = 0; i < frames; i++) P.step(1 / 60); };

export async function visits() {
  const bad = [], check = (n, reason) => { if (P.afternoon().done.length !== n) bad.push([reason, P.afternoon()]); };
  $('door-tour').click(); await pause(2100); check(0, 'map preview');
  street('basilica'); await pause(350); street('glorietta'); check(0, 'passing');
  P.open(); await pause(2000); check(0, 'paused'); m.closeAll();
  await pause(2100); check(1, 'Patyo curb');
  if (P.afternoon().done[0] !== 'glorietta') bad.push('wrong visit');
  street('basilica'); foot('basilica'); await pause(2100); check(2, 'Simbahan on foot');
  if (P.book.money || P.book.rides || Object.keys(P.book.stamps).length || P.tally()[0] || P.book.paints.length !== 1) bad.push('free visit changed Pasada');
  return { bad };
}

function passenger() {
  const { c } = P.now;
  Object.assign(car, { x: c.x, z: c.z, speed: 0, bump: 0 });
  step(40);
}
function drop() {
  const { s } = P.now;
  Object.assign(car, { x: s.x, z: s.z, speed: 0, bump: 0 });
  step(40);
}
export async function assisted() {
  const bad = [], help = () => { $('menu-open').click(); if ($('ferry').hidden || !$('way-end').hidden) bad.push('driver unavailable or double cancel'); $('ferry').click(); };
  $('door-street').click(); help();
  passenger();
  if (!m.ferry || !P.now.helped || P.now.p.id !== 'basilica') bad.push('lost assistance at pickup');
  await pause(100);
  dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowUp' }));
  dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowUp' }));
  if (m.ferry) bad.push('manual takeover');
  help(); P.now.hits = 5; drop();
  if (P.book.money !== 30 || P.tally()[0] || m.ferry || !/merienda/i.test($('fare-tip').textContent)) bad.push(['assisted payout', P.book.money]);
  step(400); $('menu-open').click(); if (!$('ferry').hidden) bad.push('driver without a goal');
  $('pasada-open').click(); help(); $('menu-open').click(); $('pasada-open').click();
  if (m.ferry || P.on || m.goal) bad.push('driver after cancellation');
  return { bad };
}

const progress = () => $('outing-note');
const next = () => $('outing-next');
const dish = 'Pansit habhab';

export async function journey() {
  const bad = [];
  $('door-street').click(); passenger(); drop();
  const fare = P.book.money;
  await pause(300);
  if (!progress().hidden || document.querySelector('dialog[open]')) bad.push('interrupted fare');
  step(400); await pause(300);
  if (progress().hidden || !progress().textContent.includes('Simbahan · 1/3') || m.deal?.text !== 'Go for pansit habhab') bad.push('first reward');
  progress().click();
  if (!$('book').open || next().textContent !== 'Show me' || !$('book-list').children.length || m.goal) bad.push('missing book or started automatically');
  m.closeAll(); m.offer(); m.act();
  const stall = m.shops.door(dish);
  if (P.book.money !== fare || P.book.tried[dish]) bad.push('spent on directions');
  place(stall.x + Math.sin(stall.h) * 4, stall.z - Math.cos(stall.h) * 4, stall.h + Math.PI / 2);
  m.offer(); m.act(); await pause(350);
  if (P.book.money !== fare - 30 || !car.foot || !car.eating || !progress().hidden || m.goal) bad.push('merienda');
  await pause(5200);
  if (progress().hidden || !progress().textContent.includes('Habhab · 2/3')) bad.push(['food notice', progress().textContent, car.eating]);
  progress().click(); next().click();
  if (!car.foot || m.goal?.p?.id !== 'glorietta' || $('book').open) bad.push('walking directions');
  const curb = m.goal?.s;
  if (curb) { car.x = curb.x; car.z = curb.z; }
  await pause(2200);
  if (!P.afternoon().complete || $('book').open || progress().hidden || !progress().textContent.includes('Afternoon complete')) bad.push(['Patyo arrival', P.afternoon()]);
  return { bad };
}

export async function interruptions() {
  const bad = [];
  $('door-map').click(); P.open(); next().click();
  if ($('card').hidden || $('card-way').hidden || m.goal) bad.push('map directions');
  P.start(true); const goal = m.goal; P.open();
  if (next().textContent !== 'Resume') bad.push('lesson disrupted');
  next().click(); if (!goal || goal !== m.goal || !P.on) bad.push('lesson lost');
  passenger(); drop(); m.offer(); m.act();
  const s = m.shops.door(dish), before = P.book.money;
  P.open(); if (next().textContent !== 'Resume') bad.push('errand displaced'); next().click();
  s.shut = true; m.offer(); s.shut = false;
  if (P.book.money !== before || P.book.tried[dish]) bad.push('closed stall credited');
  P.start(); passenger(); const ride = m.goal;
  P.open(); next().click();
  if (m.goal !== ride || !ride || P.now?.is !== 'ride' || !progress().hidden) bad.push('another passenger');
  P.quit(); P.book.money = 0; P.open(); next().click();
  if (!$('food').open || m.goal || P.book.tried[dish]) bad.push('insufficient funds');
  m.closeAll(); P.book.money = 30;
  m.shops.offer(s).run();
  if (P.afternoon().next !== 'glorietta' || P.book.money) bad.push('ordinary purchase');
  return { bad };
}

export async function merienda() {
  const bad = [];
  $('door-street').click(); passenger(); drop(); m.offer(); m.act();
  const stall = m.shops.door(dish);
  if (m.goal) {
    $('menu-open').click(); $('ferry').click();
    const { drive } = await import('../js/drive.js');
    const start = performance.now();
    for (let n = 0; n < 60 * 180 && (m.goal || Math.abs(car.speed) > .3); n++) {
      m.chauffeur(); drive(1 / 60); P.step(1 / 60);
      if (n % 5 === 0) m.guide(start + n * 1000 / 60);
    }
  }
  m.offer();
  if (m.goal || m.deal?.text !== dish) bad.push(['arrived out of reach', Math.hypot(car.x - stall.x, car.z - stall.z), stall.x, stall.z]);
  return { bad };
}

export async function postcard() {
  const bad = [], B = P.book;
  if (performance.getEntriesByType('resource').some(e => /afternoon\.jpg/.test(e.name))) bad.push('loaded early');
  $('door-street').click(); passenger();
  const goal = m.goal, ride = P.now, before = [car.x, car.z, B.money];
  let calls = 0;
  const sharing = supported => {
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => supported });
    Object.defineProperty(navigator, 'share', { configurable: true, value: async () => { calls++; throw new DOMException('', 'AbortError'); } });
  };
  const show = async () => {
    P.open();
    if (next().textContent !== 'View postcard') throw Error('missing postcard');
    next().click();
    for (let n = 0; n < 100 && !$('souvenir').getAttribute('src'); n++) await pause(60);
    await $('souvenir').decode();
    if (!$('postcard').open || !$('save-card').href) bad.push('no postcard');
  };
  sharing(false);
  for (const last of ['glorietta', 'habhab', 'basilica']) {
    B.visits = {}; B.tried = {}; B.stamps = {};
    const earn = id => id === 'habhab' ? (B.tried[dish] = 1) : P.visit(id);
    for (const id of ['basilica', 'habhab', 'glorietta']) if (id !== last) earn(id);
    if (P.afternoon().complete) bad.push('too soon');
    earn(last); P.keep(); await show();
    if (!$('share-card').hidden || $('souvenir').naturalWidth !== 1080 || $('souvenir').naturalHeight !== 1350) bad.push('size or unsupported share');
    $('keep-going').click(); await pause(80);
    if ($('postcard').open || $('souvenir').getAttribute('src')) bad.push('close');
  }
  sharing(true); await show();
  if (calls || $('share-card').hidden) bad.push('unexpected share state');
  $('share-card').click(); await pause(50);
  if (calls !== 1 || !$('postcard').open || !$('save-card').href) bad.push('cancelled share');
  $('keep-going').click();
  const proto = HTMLCanvasElement.prototype, save = proto.toBlob;
  try {
    proto.toBlob = cb => cb(null);
    await show();
    if (!$('souvenir').src.endsWith('/data/afternoon.jpg')) bad.push('export fallback');
  } finally { proto.toBlob = save; $('keep-going').click(); }
  if (!P.afternoon().complete || P.now !== ride || m.goal !== goal || B.money !== before[2] || Math.hypot(car.x - before[0], car.z - before[1]) > 1) bad.push('trip changed');
  return { bad };
}

export async function withoutGraphics() {
  const bad = [];
  street('glorietta');
  P.visit('basilica'); P.visit('glorietta'); P.book.tried[dish] = 1;
  P.open();
  const get = m.renderer.getContext;
  try {
    m.renderer.getContext = () => ({ isContextLost: () => true });
    next().click();
  } finally { m.renderer.getContext = get; }
  for (let n = 0; n < 100 && !$('souvenir').getAttribute('src'); n++) await pause(60);
  await $('souvenir').decode();
  if (!performance.getEntriesByType('resource').some(e => /afternoon\.jpg/.test(e.name)) || !P.afternoon().complete) bad.push('missing fallback');
  $('keep-going').click();
  P.open(); next().click(); $('keep-going').click();
  await pause(400);
  if ($('souvenir').getAttribute('src')) bad.push('late result');
  return { bad };
}

export async function routes() {
  const bad = [];
  $('door-street').click(); P.quit();
  const hail = P.hails;
  P.open(); next().click();
  const route = m.goal;
  if (!route || !hail) throw Error('missing route fixture');
  car.x = hail.X + hail.L + 70; step(1);
  if (m.goal !== route) bad.push('background hail erased directions');
  m.lead(null); P.end(); street('basilica');
  P.visit('basilica'); P.book.money = 30;
  P.open(); next().click();
  const stall = m.shops.door(dish);
  if (m.goal?.food) {
    car.x = m.goal.s.x; car.z = m.goal.s.z;
    m.guide(performance.now());
  }
  if (m.goal || Math.hypot(car.x - stall.x, car.z - stall.z) > 14) throw Error('failed to arrive at a stall');
  m.offer(); P.open();
  if (next().textContent !== 'Resume') bad.push('cannot stay to buy');
  m.closeAll(); car.x = stall.x + 40; m.offer(); P.open();
  if (next().textContent !== 'Show me' || P.book.money !== 30 || P.book.tried[dish]) bad.push('abandoned errand blocks help');
  return { bad };
}

export async function stopShort() {
  const bad = [];
  $('door-street').click(); passenger(); drop();
  P.book.tried[dish] = 1;
  await pause(8200);
  if (P.afternoon().complete || P.on) bad.push('one paid stop counted twice');
  P.open(); next().click();
  if (m.goal?.p?.id !== 'glorietta') throw Error('no Patyo directions');
  const { point } = await import('../js/nav.js');
  [car.x, car.z] = point(m.way, m.way.L - 10);
  await pause(2250);
  if (!P.afternoon().complete || m.goal || progress().hidden || !progress().textContent.includes('View postcard')) bad.push(['qualified visit lost', P.afternoon(), !!m.goal, progress().hidden]);
  return { bad };
}

// A new fare should be discoverable on the street without learning the menu.
export async function findPassenger() {
  const bad = [], button = $('find-passenger');
  const check = (ok, message) => { if (!ok) bad.push(message); };
  $('door-street').click();
  if (!button) return { bad: ['no passenger shortcut'] };
  m.offer(); check(button.hidden, 'during the lesson');
  passenger(); m.offer(); check(button.hidden, 'already aboard');
  drop(); m.offer(); check(button.hidden, 'during payment');
  step(400); m.offer();
  const c = P.hails, balance = P.book.money, here = [car.x, car.z];
  check(!button.hidden && !m.goal && m.deal?.text === 'Go for pansit habhab', 'missing invitation or displaced merienda');
  button.click(); m.offer();
  check(button.hidden && P.now.led && P.now.c === c && m.goal?.x === c.X && m.goal.z === c.Z && m.way, 'switched passenger or no directions');
  check(Math.hypot(car.x - here[0], car.z - here[1]) < 2 && P.book.money === balance && !P.treat, 'moved, spent money or kept old offer');
  Object.assign(car, { x: c.x, z: c.z, speed: 3, bump: 0 }); step(2);
  check(P.now.is === 'fetch' && $('pads').classList.contains('stop') && /stop/i.test($('help').textContent), 'no arrival cue');
  car.speed = 0; step(40); m.offer();
  check(P.now.is === 'ride' && !$('pads').classList.contains('stop') && button.hidden && !P.now.helped, 'boarding or by-heart rules changed');
  drop(); step(400); m.offer(); check(!button.hidden, 'no next fare');
  const next = P.hails;
  Object.assign(car, { x: next.x, z: next.z, speed: 0 }); step(40); m.offer();
  check(button.hidden && !P.on && m.deal?.text === 'Give a ride', 'double offer at curb');
  P.go({ id: dish, taste: true }); m.offer();
  const way = m.goal; button.click();
  check(button.hidden && way === m.goal && !P.on, 'interrupted errand');
  return { bad };
}

export async function afterMerienda() {
  const bad = [];
  $('door-street').click(); passenger(); drop(); m.offer(); m.act();
  const s = m.shops.door(dish);
  place(s.x + Math.sin(s.h) * 4, s.z - Math.cos(s.h) * 4, s.h + Math.PI / 2);
  m.offer(); m.act(); m.offer();
  if (!car.foot || !$('find-passenger').hidden) bad.push('interrupted eating');
  await pause(5700);
  if ($('find-passenger').hidden || !car.foot || m.goal) bad.push('no choice after merienda');
  $('find-passenger').click();
  if (car.foot || !P.now?.led || !m.way || m.goal?.name !== 'Passenger') bad.push('not guided back in tricycle');
  return { bad };
}

export function easyPickup() {
  const bad = [];
  $('door-street').click(); passenger(); drop(); step(400); m.offer();
  $('find-passenger').click();
  for (let i = 0; i < 15; i++) m.offer();
  if (m.deal?.text !== 'Drive for me' || m.ferry) return { bad: ['no optional driver at pickup'] };
  m.act();
  if (!m.ferry || m.deal) bad.push('driver did not take over');
  passenger();
  if (!m.ferry || P.now.is !== 'ride' || !P.now.helped) bad.push('assisted boarding');
  drop(); step(400); m.offer();
  if (m.ferry || P.tally()[0] || $('find-passenger').hidden) bad.push('assistance or invitation after fare');
  return { bad };
}
