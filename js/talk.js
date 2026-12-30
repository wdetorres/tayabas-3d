// What the people of the town say, in the Tagalog of Tayabas, and with whose voice. The words and the recordings: tools/voices.json, tools/voices.py.
import { LINES } from './lines.js';
import { AIR, NOW } from './light.js';
import { warm, speak } from './sound.js';

const VOICE = { tee: 'poch', jeans: 'poch', boy: 'poch', cap: 'paolo', big: 'paolo', polo: 'lolo', duster: 'loleng', skirt: 'trisha', capri: 'trisha', bob: 'trisha', girl: 'bea', long: 'bea' }, WOMEN = new Set(['duster', 'skirt', 'capri', 'bob', 'girl', 'long']);       // for each look of js/figure.js
export const voiceOf = look => VOICE[look], fareVoice = look => WOMEN.has(look) ? 'trisha' : 'paolo';       // only these two know the places
const last = {};
// one of the lines for these moments, not the one said last: it is heard, and the words come back for the screen
export function tell(voice, ...when) {
  const fit = LINES[voice].filter(l => when.includes(l[0])); if (!fit.length) return ''; const l = fit.length > 1 ? fit.filter(l => l !== last[voice]) : fit, q = last[voice] = l[Math.floor(Math.random() * l.length)]; speak(voice, q[2], q[3]); return q[1];
}
// small talk that fits the hour and the weather
export const chat = (voice, bridge, waits) => { const now = AIR.uWet.value > .4 ? 'rain' : AIR.uNight.value > .5 ? 'night' : 'day'; return tell(voice, 'any', now, now === 'day' && NOW.gloom < .5 && 'sun', bridge && 'bridge', waits && 'wait'); };
export { warm };
