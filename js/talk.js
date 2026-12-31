// What the people of the town say, in the Tagalog of Tayabas, and with whose voice. The words and the recordings: tools/voices.json, tools/voices.py.
import { LINES } from './lines.js';
import { AIR, NOW } from './light.js';
import { warm, speak } from './sound.js';

const VOICE = { tee: 'poch', jeans: 'poch', boy: 'poch', cap: 'paolo', big: 'paolo', polo: 'lolo', duster: 'loleng', skirt: 'trisha', capri: 'trisha', bob: 'trisha', girl: 'bea', long: 'bea' }, WOMEN = new Set(['duster', 'skirt', 'capri', 'bob', 'girl', 'long']);       // for each look of js/figure.js
export const voiceOf = look => VOICE[look], fareVoice = look => VOICE[look] + '_ride';       // what is said on a ride lies in files of its own
const said = new Map(); let turn = 0;
// one of the lines for these moments, of those the one that nobody has said for the longest time: it is heard, and the words come back for the screen
export function tell(voice, ...when) {
  const fit = LINES[voice].filter(l => when.includes(l[0])); if (!fit.length) return ''; const ago = l => said.get(l[1]) || 0, old = Math.min(...fit.map(ago)), l = fit.filter(l => ago(l) === old), q = l[Math.floor(Math.random() * l.length)]; said.set(q[1], ++turn); speak(voice, q[2], q[3]); return q[1];
}
const hour = () => AIR.uWet.value > .4 ? 'rain' : AIR.uNight.value > .5 ? 'night' : 'day';
// small talk that fits the hour and the weather
export const chat = (voice, bridge, waits) => { const now = hour(); return tell(voice, 'any', now, now === 'day' && NOW.gloom < .5 && 'sun', bridge && 'bridge', waits && 'wait'); };
// on the way: first why one goes there, later whatever comes to mind
const WHY = { market: 'shop', primark: 'shop', polito: 'shop', pttcorner: 'shop', luispalad: 'school', eastcentral: 'school', colegio: 'school', westcentral1: 'school', westcentral3: 'school', basilica: 'church', ermita: 'church', santuario: 'church', callebudin: 'budin', esplanade: 'walk', rizal: 'walk', glorietta: 'walk', casa: 'walk', tagpo: 'cafe', bdo: 'bank', dizon: 'bread', alitao: 'river' };
export const smallTalk = (voice, place, first) => { const now = hour(), why = WHY[place]; return first && why && !(why === 'school' && AIR.uNight.value > .5) && tell(voice, 'for:' + why) || tell(voice, 'ride', 'ride:' + now); };
export { warm };
