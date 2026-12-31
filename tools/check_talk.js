// Runs in the page: everybody has a voice and something to say at every moment, every stop of Pasada can be asked for, no line runs past the end of its file, and people on the street stop, turn and walk on.
//   node tools/shot.mjs out views=town time=0 q=low limit=60 "eval=return (await import('/tools/check_talk.js')).run()"
import { LINES } from '../js/lines.js';
import { voiceOf, fareVoice, warm, tell, smallTalk } from '../js/talk.js';
import { LOOKS } from '../js/figure.js';
import { shops } from '../js/shops.js';
import { targets, stops } from '../js/pasada.js';
import { people, beside, greet, updatePeople } from '../js/people.js';
import { inside } from '../js/main.js';
import { car } from '../js/drive.js';
import { getOff } from '../js/walk.js';
export async function run() {
  const bad = [], has = (v, k) => LINES[v]?.some(l => l[0] === k), m = inside(), files = {};
  for (const l of LOOKS) for (const k of ['any', 'day', 'night', 'rain', 'thanks', 'gift']) if (!has(voiceOf(l.id), k)) bad.push([l.id, k]);
  for (const l of LOOKS) for (const k of ['bump', 'drunk', 'fast', 'lost', 'idle', 'para', 'bye', 'ride']) if (!has(fareVoice(l.id), k)) bad.push([l.id, k]);
  for (const s of shops()) for (const k of [s.shirt ? 'shirt' : 'food', 'poor', 'thanks']) if (!has(voiceOf(s.look), k)) bad.push([s.id, s.look, k]);
  const asked = LINES.paolo_ride.filter(l => l[0].startsWith('to:')).map(l => l[0].slice(3)), town = targets().map(p => p.id); for (const id of asked) if (!town.includes(id)) bad.push(['no such place', id]); for (const p of stops()) for (const v in LINES) if (v.endsWith('_ride')) if (!LINES[v].some(l => l[0] === 'to:' + p.id)) bad.push(['no voice asks for', p.id, v]);
  for (const v in LINES) for (const k of new Set(LINES[v].map(l => l[0]))) { const all = LINES[v].filter(l => l[0] === k).map(l => l[1]), got = new Set(all.map(() => tell(v, k))); if (got.size < new Set(all).size) bad.push([v, k, 'one line again before the others']); }
  for (const l of LOOKS) for (const p of stops()) for (const first of [true, false]) if (!smallTalk(fareVoice(l.id), p.id, first)) bad.push([l.id, p.id, 'nothing to say on the way']);
  for (const v in LINES) { const b = await warm(v); if (!b) { bad.push([v, 'no file']); continue; } files[v] = +b.duration.toFixed(1); const d = b.getChannelData(0), loud = (a, e) => { let t = 0; for (let i = Math.max(0, a * b.sampleRate | 0); i < e * b.sampleRate; i++) t = Math.max(t, Math.abs(d[i] || 0)); return t; };
    for (const [k, words, from, long] of LINES[v]) { if (from + long > b.duration + .05) bad.push([v, words, 'past the end']); if (loud(from, from + long) < .4) bad.push([v, words, 'silent']); if (loud(from + long + .06, from + long + .13) > .05) bad.push([v, words, 'cut off']); if (long / words.length > .2 || long / words.length < .035) bad.push([v, words, long, 'odd length']); } }
  m.hold(true); const walked = getOff(); let met = 0, turned = 0, on = 0; for (let i = 0; i < 240; i++) updatePeople(1 / 60, car, 0, 30);
  for (const p of people.list.filter(p => !p.post && !p.stool).slice(0, 12)) { car.x = p.x + Math.sin(p.h + 2) * 1.6; car.z = p.z - Math.cos(p.h + 2) * 1.6; const x = p.x, z = p.z; p.show = 1; if (!beside(car.x, car.z, 2.1)) continue; met++; greet(p, 3); for (let i = 0; i < 120; i++) updatePeople(1 / 60, car, 0, 18); if (Math.abs(Math.sin(Math.atan2(car.x - p.x, p.z - car.z) - p.h)) < .3 && Math.hypot(p.x - x, p.z - z) < .8) turned++; else if (people.list.includes(p) && !(p.alarm > 0)) bad.push(['did not turn', p.told, +p.x.toFixed(1), +p.z.toFixed(1), +(p.x - x).toFixed(2), +(p.z - z).toFixed(2), p.kind, p.hop]); for (let i = 0; i < 180; i++) updatePeople(1 / 60, car, 0, 18); if (!(p.told > 0) || !people.list.includes(p)) on++; else bad.push(['still listening', p.told, p.alarm, p.gone]); }
  m.hold(false); return { files, there: people.list.length, walked, met, turned, on, bad };
}
