// Every sound but the voices and the music is made in code: the engine of each vehicle, tyres, wind, horn, birds, crickets, rain, the church bell and passing traffic.
import { at as file } from './files.js';
let A = null, out, S = {}, muted = false, birdAt = 0, bellAt = 0, jointAt = 0, pace = 0, seed = 7;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// turning speeds that are rendered, cylinders, note of the exhaust pipe and of the bang, how loud; two notes of the horn; how much wind, tyres and rain on the roof are heard
const VOICE = {
  jeepney: { rpm: [750, 1500, 2800], cyl: [1, .93, 1.05, .97], pipe: 118, bang: 62, turns: 8, loud: 1, horn: [392, 494], wind: 1, tyre: 1, roof: 1 },
  tricycle: { rpm: [1400, 3200, 6200], cyl: [1], pipe: 172, bang: 104, turns: 16, loud: .9, horn: [431, 437], wind: 1.3, tyre: .7, roof: .8 },
  motorcycle: { rpm: [1400, 3400, 7000], cyl: [1], pipe: 205, bang: 118, turns: 16, loud: .85, horn: [498, 505], wind: 1.8, tyre: .5, roof: 0 },
};
const RATE = 24000, TAU = Math.PI * 2;
function engine(rpm, load, { cyl, pipe, turns, bang = 62 } = VOICE.jeepney) {   // whole crank cycles, so the loop has no seam; uneven cylinders give the lumpy idle
  const T = 120 / rpm, n = Math.round(T * turns * RATE), o = new Float32Array(n), N = cyl.length; let peak = 0;
  for (let c = 0; c < turns; c++) for (let k = 0; k < N; k++) {
    const s0 = Math.floor((c + k / N + (cyl[k] - 1) * .05) * T * RATE), a = cyl[k] * (.55 + .45 * load) * (1 + .12 * (rnd() - .5)), len = Math.floor(Math.min(.09, T) * RATE); let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / RATE; lp += (rnd() * 2 - 1 - lp) * .45;
      o[(s0 + i + n) % n] += a * (Math.sin(TAU * bang * t * (1 - 1.6 * t)) * Math.exp(-t * 38) + Math.sin(TAU * pipe * t) * Math.exp(-t * 30) * .5 + (Math.sin(TAU * 1450 * t) * .5 + lp) * Math.exp(-t * 420) * (.55 - .25 * load));
    }
  }
  const whine = Math.round(rpm / 60 * 11 * T * turns) / (T * turns);
  for (let i = 0; i < n; i++) { o[i] += .03 * Math.sin(TAU * whine * i / RATE); peak = Math.max(peak, Math.abs(o[i])); }
  for (let i = 0; i < n; i++) o[i] *= .8 / peak; return o;
}
function noise(seconds, brown) {                             // the end is blended into the start, so the loop has no click
  const n = Math.floor(seconds * RATE), f = 2400, o = new Float32Array(n + f); let b = 0;
  for (let i = 0; i < n + f; i++) { const w = rnd() * 2 - 1; b += (w - b) * .06; o[i] = brown ? b * 3.2 : w * .5; }
  for (let i = 0; i < f; i++) o[i] = o[i] * (i / f) + o[n + i] * (1 - i / f); return o.subarray(0, n);
}
const buffer = data => { const b = new AudioBuffer({ length: data.length, sampleRate: RATE }); b.copyToChannel(data, 0); return b; };
const gain = (v, to = out) => { const g = A.createGain(); g.gain.value = v; g.connect(to); return g; };
const filter = (type, f, q, to) => { const n = A.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(to); return n; };
const play = (buf, to, off = 0) => { const s = A.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(to); s.start(0, off); return s; };
const glide = (p, v, t = .05) => p.setTargetAtTime(v, A.currentTime, t);

// the slow part, worked out piece by piece while the map is still flying in: the loops that need no click to exist
const LOOPS = {}, MAKE = { hiss: () => noise(3.1), rumble: () => noise(4.3, true), small: () => engine(2600, 1, { cyl: [1, .94], pipe: 210, turns: 12 }), big: () => engine(1500, 1) }, loop = k => LOOPS[k] ||= buffer(MAKE[k]());      // small, big: passing traffic
for (const ride in VOICE) for (const rpm of VOICE[ride].rpm) for (const load of [0, 1]) MAKE[ride + rpm + load] = () => engine(rpm, load, VOICE[ride]);
export function tune() { const k = Object.keys(MAKE).find(k => !LOOPS[k]); if (k && globalThis.AudioBuffer) { loop(k); setTimeout(tune, 120); } }
export function buildSound(ctx) {
  A = ctx; S = {}; birdAt = bellAt = 0; const press = A.createDynamicsCompressor(); press.threshold.value = -18; press.ratio.value = 4; press.connect(A.destination);
  out = A.createGain(); out.gain.value = muted ? 0 : .7; out.connect(press); const hiss = loop('hiss'), rumble = loop('rumble');
  S.tone = filter('lowpass', 1200, .5, gain(.36)); S.body = filter('peaking', 145, 1.1, S.tone); S.body.gain.value = 6; S.engine = [];
  S.tyre = gain(0); S.tyreBand = filter('bandpass', 900, .7, S.tyre); play(hiss, S.tyreBand); S.skid = gain(0); S.squeal = [[1180, 16, 0], [1710, 20, 1]].map(([f, q, off]) => { const n = filter('bandpass', f, q, S.skid); play(hiss, n, off); return [n, f]; });
  S.scrape = gain(0); S.grind = play(hiss, filter('bandpass', 2300, 3, S.scrape), .8); play(hiss, filter('bandpass', 3700, 9, S.scrape), 1.9); play(rumble, filter('bandpass', 260, 1.2, S.scrape), .3); S.splash = gain(0); play(hiss, filter('bandpass', 1500, .5, S.splash), 2.2);
  S.brake = gain(0); for (const f of [2130, 2690]) { const o = A.createOscillator(); o.frequency.value = f; o.connect(S.brake); o.start(); }
  S.wind = gain(0); S.windLow = filter('lowpass', 300, .4, S.wind); play(rumble, S.windLow); S.air = gain(.02); play(rumble, filter('lowpass', 420, .3, S.air), 2);
  S.rain = gain(0); play(hiss, filter('highpass', 1700, .3, filter('lowpass', 7000, .3, S.rain)), 1.4); S.roof = gain(0); play(hiss, filter('bandpass', 2600, 1.6, S.roof), .6); S.weir = gain(0); play(hiss, filter('bandpass', 950, .35, S.weir), .9); play(rumble, filter('lowpass', 520, .4, S.weir), 1.1);
  const c = new Float32Array(RATE * 2); for (let i = 0; i < c.length; i++) { const t = i / RATE, p = t * 5 % 1; c[i] = p < .42 ? Math.sin(TAU * 4600 * t) * Math.sin(p / .42 * Math.PI) * (.5 + .5 * Math.sin(TAU * 40 * t)) * .3 : 0; } S.crickets = gain(0); play(buffer(c), S.crickets);
  S.music = gain(0);
  S.horn = gain(0); S.notes = [0, 1].map(() => { const o = A.createOscillator(); o.type = 'sawtooth'; o.connect(filter('lowpass', 2400, 1.2, S.horn)); o.start(); return o; });
  const small = loop('small'), big = loop('big');                         // passing traffic: the nearest four vehicles each get a voice
  S.voices = Array.from({ length: 4 }, () => { const pan = A.createStereoPanner(), g = gain(0, pan), f = filter('lowpass', 1800, .4, g), a = gain(0, f), b = gain(0, f); pan.connect(out); return { pan, g, a, b, sa: play(small, a, rnd() * .3), sb: play(big, b, rnd() * .3) }; });
}
function start(ride) {                                       // another vehicle: its engine takes over
  const k = VOICE[ride], old = S.engine; S.ride = ride; for (const e of old) { glide(e.g.gain, 0, .02); e.s.stop(A.currentTime + .2); e.s.onended = () => e.g.disconnect(); }
  S.engine = k.rpm.flatMap(rpm => [0, 1].map(load => { const g = gain(0, S.body); return { rpm, load, g, s: play(loop(ride + rpm + load), g) }; })); S.notes.forEach((o, i) => { o.frequency.value = k.horn[i]; });
}
function chirp(near) {                                       // a short run of rising or falling whistles
  let t = A.currentTime + .02; const p = A.createStereoPanner(), base = 2500 + rnd() * 2300, n = 1 + Math.floor(rnd() * 5), up = rnd() < .5 ? 1.25 : .78, vol = (.012 + .03 * rnd()) * near, len = .05 + rnd() * .11; p.pan.value = rnd() * 1.8 - .9; p.connect(out);
  for (let i = 0; i < n; i++, t += len * (1.3 + rnd() * .5)) {
    const o = A.createOscillator(), g = gain(0, p); o.frequency.setValueAtTime(base * (1 + rnd() * .08), t); o.frequency.exponentialRampToValueAtTime(base * up, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + len * .25); g.gain.linearRampToValueAtTime(0, t + len); o.connect(g); o.start(t); o.stop(t + len + .02); if (i === n - 1) o.onended = () => p.disconnect();
  }
}
function bell(d) {                                           // the strike arrives later the farther you are
  const t = A.currentTime + d / 343, v = .16 / (1 + d / 120), f = filter('lowpass', clamp(5000 - d * 6, 700, 5000), .3, out);
  for (const [k, a, s] of [[.5, .5, 7], [1, 1, 5], [1.2, .6, 3.6], [1.5, .35, 2.8], [2, .5, 2.2], [2.67, .25, 1.4]]) { const o = A.createOscillator(), g = gain(0, f); o.frequency.value = 208 * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a, t + .006); g.gain.exponentialRampToValueAtTime(1e-4, t + s); o.connect(g); o.start(t); o.stop(t + s + .1); if (k === .5) o.onended = () => f.disconnect(); }
}
function thump(v) { const o = A.createOscillator(), g = gain(0), t = A.currentTime; o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(38, t + .12); g.gain.setValueAtTime(clamp(v, .001, .5), t); g.gain.exponentialRampToValueAtTime(1e-4, t + .16); o.connect(g); o.start(t); o.stop(t + .18); o.onended = () => g.disconnect(); }
const RING = [[420, 910, 1500, .05], [310, 560, 1250, .04], [900, 2300, 3900, .03], [240, 780, 2050, .12]];       // plastic, wood, clay, tin: three notes and how long they last
function clatter(v, sort) { let t = A.currentTime; const pan = gain(1); for (let i = 0, n = 3 + rnd() * 3; i < n; i++, v *= .68, t += .04 + rnd() * .12) RING[sort].slice(0, 3).forEach((f, k) => { const o = A.createOscillator(), g = gain(0, pan), long = RING[sort][3] * (1 + rnd()); o.type = 'triangle'; o.frequency.value = f * (.88 + rnd() * .24); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v * .16 / (k + 1), t + .002); g.gain.exponentialRampToValueAtTime(1e-4, t + long); o.connect(g); o.start(t); o.stop(t + long + .02); if (!k && i + 1 >= n) o.onended = () => pan.disconnect(); }); }
const TYRE = { asphalt: [900, .8], concrete: [700, 1], dirt: [420, 1.5], gravel: [1250, 1.7], grass: [330, 1.1] };
// car: ride, rpm, load, slip, speed, bump, and scrape, splash, clatter (0 to 1) with sort. at: road is asphalt, concrete, dirt, gravel or grass; trees, night, rain and wet run from 0 to 1; bell is metres to the church; others is [{ d, side, v, small }], nearest first
export function updateSound(car, at, horn, dt) {
  if (!A) return; if (S.ride !== car.ride) start(car.ride); const { rpm: RPM, loud, wind, tyre, roof } = VOICE[car.ride], now = A.currentTime, v = Math.abs(car.speed), rpm = clamp(car.rpm || RPM[0], RPM[0] * .87, RPM[2] * 1.4), load = clamp(car.load || 0, 0, 1), L = Math.log(rpm), [hz, q] = TYRE[at.road], slip = car.slip || 0, hard = at.road === 'asphalt' || at.road === 'concrete', wet = at.wet || 0, slide = clamp((slip - .45) / .55, 0, 1) * clamp(v / 4 - .3, 0, 1);
  for (const e of S.engine) { const i = RPM.indexOf(e.rpm), l = Math.log(e.rpm), w = L < l ? (i ? (L - Math.log(RPM[i - 1])) / (l - Math.log(RPM[i - 1])) : 1) : i < 2 ? (Math.log(RPM[i + 1]) - L) / (Math.log(RPM[i + 1]) - l) : 1; glide(e.s.playbackRate, rpm / e.rpm, .04); glide(e.g.gain, Math.sin(clamp(w, 0, 1) * Math.PI / 2) * Math.sqrt(e.load ? load : 1 - load) * (.62 + .38 * load) * loud * (car.foot ? 0 : 1), car.foot ? .15 : .04); }
  if (car.foot) { if ((pace += v * dt) > .5 + v * .13) { pace = 0; thump(.035 + v * .008); } }
  glide(S.tone.frequency, 850 + 2500 * load + rpm * .12, .06); glide(S.tyreBand.frequency, hz + v * 14 + wet * 1500, .2); glide(S.tyre.gain, car.foot ? 0 : Math.min(.5, (v / 22) ** 1.3 * .2 * q * (1 + wet) * (1 + (hard ? 0 : slide * 1.5))) * tyre, .08);
  glide(S.skid.gain, hard ? slide * .75 * (1 - .8 * wet) : 0, .05); for (const [n, f] of S.squeal) glide(n.frequency, f * (.78 + .22 * slide + v * .004), .08);
  glide(S.scrape.gain, (car.scrape || 0) * .5, .03); glide(S.grind.playbackRate, .6 + v * .05, .06); glide(S.splash.gain, (car.splash || 0) * .4, .06); glide(S.brake.gain, car.brake && hard && v > .3 && v < 5 ? .006 * (1 - wet) * Math.sin(v / 5 * Math.PI) : 0, .05); if (car.clatter > 0) clatter(car.clatter, car.sort); if (car.bump > .45 && now > (S.hit || 0)) clatter(car.bump * .8, 3); glide(S.wind.gain, Math.min(.5, (v / 26) ** 2 * .4 * wind), .2); glide(S.windLow.frequency, 250 + 35 * v, .2);
  glide(S.rain.gain, at.rain * .11, .5); glide(S.roof.gain, at.rain * .035 * roof, .5); glide(S.weir.gain, .16 * (at.weir || 0), .5); glide(S.crickets.gain, at.night * (.015 + .05 * at.trees) * (1 - at.rain), 1); glide(S.air.gain, .015 + .05 * at.trees, 1); glide(S.horn.gain, horn ? .16 : 0, .012);
  if (!car.foot && at.road === 'concrete' && v > 2 && (jointAt += v * dt) > 4.5) { jointAt = 0; thump(.02 + v * .004); } if (car.bump > .25 && now > (S.hit || 0)) { S.hit = now + .12; thump(car.bump * .35); }
  if (now > birdAt) { birdAt = now + (.35 + rnd() * 3.2) / (.25 + at.trees); if (at.night < .3 && at.rain < .5 && at.trees > .05) chirp(.4 + .6 * at.trees); }
  if (at.bell < 700 && now > bellAt) { bellAt = now + 240; bell(at.bell); }
  const level = car.foot ? .2 : .32 + Math.min(.16, v * .012); glide(S.music.gain, mouth ? level * .35 : level, mouth ? .15 : .9); if (music && !muted && !song && now > songAt) sing(at.night > .5);      // about 12 dB under the engine, softer while somebody speaks
  S.voices.forEach((o, i) => { const c = at.others[i]; if (!c) return glide(o.g.gain, 0, .2); glide(o.g.gain, .34 / (1 + (c.d / 7) ** 1.6), .1); glide(o.pan.pan, clamp(c.side, -.9, .9), .1); glide(o.a.gain, c.small ? 1 : 0, .1); glide(o.b.gain, c.small ? 0 : 1, .1); glide(o.sa.playbackRate, .55 + c.v / 13, .15); glide(o.sb.playbackRate, .55 + c.v / 16, .15); });
}
// two bright notes when money comes in
export function coin() { if (!A || muted) return; const t = A.currentTime; for (const [f, at] of [[1319, 0], [1760, .09]]) { const o = A.createOscillator(), g = gain(0), s = t + at; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(.09, s + .005); g.gain.exponentialRampToValueAtTime(1e-4, s + .4); o.connect(g); o.start(s); o.stop(s + .42); o.onended = () => g.disconnect(); } }
// music: one quiet piece, then a minute of only the town. By day and at night it is another set; a piece is fetched when it is its turn and dropped when it ends
const SONGS = [['harana', 'umaga'], ['kundiman', 'gabi']], PAUSE = 60;
let music = true, song = null, songAt = Infinity, turns = 0;
try { music = localStorage.getItem('music') !== 'off'; } catch {}
async function sing(night) {
  const list = SONGS[+night], name = list[turns % list.length], mine = ++turns; songAt = Infinity;
  const b = await fetch(file(`data/music/${name}.mp3`), { priority: 'low' }).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => new OfflineAudioContext(1, 1, RATE).decodeAudioData(b)).catch(() => null);
  if (!music || song || mine !== turns) return; if (!b) { songAt = A.currentTime + PAUSE; return; }      // switched off, or off and on again, while it was loading
  const s = song = A.createBufferSource(); s.buffer = b; s.connect(S.music); s.onended = () => { s.disconnect(); if (song === s) { song = null; songAt = A.currentTime + PAUSE; } }; s.start();
}
export const hasMusic = () => music;
export function setMusic(on) {
  music = on; try { localStorage.setItem('music', on ? 'on' : 'off'); } catch {}
  if (!on) { const s = song; song = null; songAt = Infinity; try { s?.stop(); } catch {} } else if (A && !song) songAt = A.currentTime;
}
// people speaking, one at a time: the file of a voice is fetched once somebody with that voice is near. Words that arrive too late are left out, they are on the screen
// Decoded speech is much larger than the recording. Keep recent speakers and let the
// browser cache hold the rest. A playing source keeps its own buffer until it ends.
const SAID = new Map();
let voiceLimit = 12;
export const limitVoices = count => { voiceLimit = count; };
let mouth = null, turn = 0;
export function warm(voice) {
  if (muted) return null;
  let pack = SAID.get(voice);
  if (pack) SAID.delete(voice);
  else pack = fetch(file(`data/voices/${voice}.mp3`), { priority: 'high' })
    .then(r => r.ok ? r.arrayBuffer() : Promise.reject())
    .then(b => new OfflineAudioContext(1, 1, RATE).decodeAudioData(b))
    .catch(() => { setTimeout(() => { if (SAID.get(voice) === pack) SAID.delete(voice); }, 30000); });
  SAID.set(voice, pack);
  if (SAID.size > voiceLimit) SAID.delete(SAID.keys().next().value);
  return pack;
}
const hush = () => { turn++; try { mouth?.stop(); } catch {} mouth = null; };
export async function speak(voice, from, long) {
  hush(); const mine = turn, t = performance.now(), b = await warm(voice); if (!b || !A || mine !== turn || performance.now() - t > 1200) return;
  const s = mouth = A.createBufferSource(), g = gain(.95); s.buffer = b; s.connect(g); s.onended = () => { g.disconnect(); if (mouth === s) mouth = null; }; s.start(0, from, long);
}
// browsers allow sound only after a click, so this is called from one. An iPhone on silent mutes a page that does not say it plays media
export function startSound() { try { if (!A) { if (navigator.audioSession) navigator.audioSession.type = 'playback'; buildSound(window.rideAudio || new AudioContext()); delete window.rideAudio; if (music) songAt = 6; } A.resume().catch(() => {}); } catch { A = null; } }
export const silent = () => A?.state !== 'running';
export const stopSound = () => { hush(); A?.suspend().catch(() => {}); };
export const mute = (on = !muted) => { muted = on; if (A) glide(out.gain, on ? 0 : .7, .03); return muted; };
