// Runs in the page while driving: music starts by itself, is softer under speech, stops at the switch for good, never plays twice at once, and every piece can be read.
//   node tools/shot.mjs out views=town time=0 q=low limit=60 "eval=return (await import('/tools/check_music.js')).run()"
export async function run() {
  const bad = [], on = [], gains = [], real = AudioContext, wait = s => new Promise(r => setTimeout(r, s * 1000)), until = async (f, s) => { for (let i = 0; i < s * 20 && !f(); i++) await wait(.05); return f(); };
  globalThis.AudioContext = class extends real { createBufferSource() { const s = super.createBufferSource(), start = s.start.bind(s), stop = s.stop.bind(s); s.start = (...a) => { if (s.buffer?.duration > 90 && !s.loop) { on.push(s); s.addEventListener('ended', () => on.splice(on.indexOf(s), 1)); } start(...a); }; s.stop = stop; return s; } createGain() { const g = super.createGain(); gains.push(g); return g; } };
  const had = localStorage.getItem('music'); localStorage.removeItem('music'); const m = await import('../js/sound.js?music'), car = { ride: 'tricycle', rpm: 1500, speed: 0 }, at = { road: 'asphalt', trees: 0, night: 0, rain: 0, bell: 1e4, others: [] };      // its own copy: the game's goes on beside it
  m.startSound(); const beat = setInterval(() => m.updateSound(car, at, 0, .05), 50);
  try {
    if (!await until(() => on.length === 1, 20)) bad.push('does not start');
    await wait(3); const loud = gains.map(g => g.gain.value); m.speak('poch_ride', 0, 1.5); await m.warm('poch_ride'); await wait(.9); const soft = gains.slice(0, loud.length).map(g => g.gain.value), k = loud.findIndex((v, i) => Math.abs(v - .32) < .03 && soft[i] < .16); if (k < 0) bad.push('not softer under speech');
    await wait(4); if (k >= 0 && gains[k].gain.value < .28) bad.push('does not come back after speech');
    m.setMusic(false); await wait(.5); if (on.length) bad.push('switch does not stop it'); if (localStorage.getItem('music') !== 'off') bad.push('choice not kept');
    for (let i = 0; i < 3; i++) { m.setMusic(true); await wait(.12); m.setMusic(false); } m.setMusic(true); await wait(4); if (on.length !== 1) bad.push(`${on.length} at once after quick switching`);
    const all = {}; for (const n of ['harana', 'umaga', 'kundiman', 'gabi']) { const r = await fetch(`data/music/${n}.mp3`); all[n] = r.ok ? Math.round((await new OfflineAudioContext(1, 1, 24000).decodeAudioData(await r.arrayBuffer())).duration) : bad.push([n, r.status]); }
    return { bad, all };
  } finally { clearInterval(beat); m.setMusic(false); m.stopSound(); globalThis.AudioContext = real; if (had === null) localStorage.removeItem('music'); else localStorage.setItem('music', had); }
}
