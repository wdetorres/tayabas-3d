// A phone that was only busy for a while must get its speed back: runs the real adapt() of js/main.js against a pretend phone.
//   node tools/check_adapt.mjs
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8'), pick = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error(`not found in js/main.js: ${a}`); return src.slice(i, j); };
const run = slowFor => { const { perf, adapt } = new Function(`const LITE = true, LIGHT = true, Q = { reach: 60, ao: false }, nature = { reach: 330 }, want = '', TIER = 3, mode = 'drive'; let setAO = () => {}, slow = () => {}; ${pick('let lod = 0', 'const beside')} let setRatio = r => { perf.ratio = r; }; ${pick('const ease = k', 'function tick(')}; return { perf, adapt };`)();
  perf.max = perf.ratio = 1.68; let last = 0, frames = 0;
  for (let now = 0; now < 180000; now += 1000 / 60) { const ms = now - last; if (ms < perf.gap || ms < (now < slowFor ? 22 + 18 * (perf.ratio / 1.68) ** 2 : 9)) continue; last = now; adapt(ms, now, false); if (now > 160000) frames++; }
  return frames / 20; };
const back = run(25000), fast = run(0); if (back < 55 || fast < 55) throw new Error(`pictures a second at the end: ${back} after a slow start, ${fast} on a fast phone`);
console.log('ok');
