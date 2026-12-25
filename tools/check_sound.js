// Run in the page: renders 24 s of driving without playing it and reports loudness, so a silent, clipped, flat or broken mix is caught.
export async function run(night = 0, rain = 0, ride = 'tricycle') {
  const { buildSound, updateSound } = await import(`../js/sound.js?check${ride}${night}${rain}`);   // its own copy: the running game keeps updating the shared one with the parked jeepney
  const ctx = new OfflineAudioContext(2, 44100 * 24, 44100), t0 = performance.now(); buildSound(ctx); const made = performance.now() - t0, kinds = ['concrete', 'asphalt', 'dirt', 'gravel', 'grass'];
  for (let t = .128; t < 23.9; t += .064) ctx.suspend(t).then(() => {
    const T = ctx.currentTime, k = T % 6 / 6, v = k < .7 ? k * 24 : (1 - k) * 56;
    updateSound({ ride, rpm: ride === 'jeepney' ? 700 + (v * 420) % 2600 : 1400 + (v * 900) % 6000, load: k < .7 ? .9 : 0, slip: k > .9 ? .9 : 0, speed: v, bump: 0, brake: k > .7, scrape: k > .5 && k < .6 ? .7 : 0, splash: rain && k > .3 && k < .4 ? .6 : 0, clatter: k > .4 && k < .41 ? .6 : 0, sort: Math.floor(T) % 4 }, { road: kinds[Math.min(4, Math.floor(T / 4.8))], wet: rain, trees: .7, night, rain, bell: 200, others: [{ d: Math.abs(24 - T % 6 * 8), side: .5, v: 9, small: 1 }] }, T % 6 > 5.6, .064); ctx.resume();
  });
  const b = await ctx.startRendering(), d = b.getChannelData(0), sec = []; let peak = 0, bad = 0;
  for (let s = 0; s < 24; s++) { let e = 0; for (let i = s * 44100; i < (s + 1) * 44100; i++) { if (!Number.isFinite(d[i])) { bad++; continue; } e += d[i] * d[i]; peak = Math.max(peak, Math.abs(d[i])); } sec.push(Math.round(10 * Math.log10(e / 44100 + 1e-12))); }
  return { ok: !bad && peak < 1 && Math.min(...sec) > -55 && Math.max(...sec) - Math.min(...sec) > 4, peak: +peak.toFixed(2), bad, dbPerSecond: sec.join(' '), buildMs: Math.round(made) };
}
