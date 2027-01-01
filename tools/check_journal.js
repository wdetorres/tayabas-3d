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
