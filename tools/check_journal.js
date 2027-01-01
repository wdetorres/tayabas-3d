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
