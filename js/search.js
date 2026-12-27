// Matching for the search box: any order of words, small typing mistakes, Tagalog words. Nothing here knows the page.
const SAME = { st: 'street', kalye: 'street', ave: 'avenue', rd: 'road', blvd: 'boulevard', mt: 'mount', bundok: 'mount', brgy: 'barangay', bgy: 'barangay', brg: 'barangay', i: '1', ii: '2', iii: '3', iv: '4', trese: 'trece', 13: 'trece',
  simbahan: 'church', kapilya: 'chapel', tulay: 'bridge', palengke: 'market', ospital: 'hospital', paaralan: 'school', eskwelahan: 'school', eskuwelahan: 'school', sementeryo: 'cemetery', panaderya: 'bakery', panaderia: 'bakery', parke: 'park', plaza: 'park', pulis: 'police', bumbero: 'fire', bangko: 'bank', museo: 'museum', kainan: 'restaurant' };
const SOFT = new Set(['the', 'of', 'and', 'in', 'de', 'del', 'la', 'las', 'los', 'sa', 'ng', 'na', 'tayabas']);      // they help the order, but nothing is lost over them
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f'’.]/g, '').toLowerCase(), tight = s => plain(s).replace(/[^a-z0-9]/g, '');
const words = s => plain(s).replace(/\b([a-z]) (?=[a-z]\b)/g, '$1').split(/[^a-z0-9]+/).filter(Boolean).map(w => Object.hasOwn(SAME, w) ? SAME[w] : w);      // J. P. Rizal is jp rizal
function slips(q, w) {                                      // mistakes between what was typed and the beginning of a word; two letters that changed places count once
  let old = [], row = Array.from({ length: w.length + 1 }, (_, j) => j);
  for (let i = 1; i <= q.length; i++) { const next = [i]; for (let j = 1; j <= w.length; j++) { next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (q[i - 1] !== w[j - 1])); if (i > 1 && j > 1 && q[i - 1] === w[j - 2] && q[i - 2] === w[j - 1]) next[j] = Math.min(next[j], old[j - 2] + 1); } old = row; row = next; }
  return Math.min(...row);
}
const best = (q, list) => { let r = 999; for (const w of list) r = Math.min(r, w === q ? 0 : w.startsWith(q) ? 2 : q.length > 3 && w[0] === q[0] && slips(q, w) <= (q.length > 7 ? 2 : 1) ? 100 : 999); return r; };
// items: { name, long, also, after, ... }; also holds words that are not shown, after puts an item behind equal ones. Gives a function from what was typed to the items, the best first
export function searcher(items) {
  const all = items.map(f => ({ f, name: words(f.name), long: words(f.long || ''), also: words(f.also || ''), tight: [f.name, f.long || ''].map(tight) }));
  return text => {
    const typed = words(text), t = tight(text), hard = typed.filter(w => !SOFT.has(w)), need = hard.length ? hard : typed, hits = []; if (!typed.length) return [];
    for (const k of all) {
      let score = k.f.after || 0, slip = false, long = false;
      for (const q of need) { const a = best(q, k.name), b = best(q, k.long), c = q.length > 2 || need.length > 1 ? best(q, k.also) + 1 : 999, m = Math.min(a, b, c); if (m > 101) { score = 999; break; } if (m > 99) slip = true; if (b < a && b <= c) long = true; score += m; }
      if (score > 900) { if (t.length < 4 || !k.tight.some(s => s.includes(t))) continue; score = 5 + (k.f.after || 0); slip = false; }      // written without spaces
      if (k.name[0]?.startsWith(typed[0])) score -= .5; for (const q of typed) if (SOFT.has(q) && !k.name.includes(q)) score += .1; hits.push({ f: k.f, score, slip, title: long ? k.f.long : k.f.name });
    }
    const clean = hits.some(h => !h.slip); return hits.filter(h => !clean || !h.slip).sort((a, b) => a.score - b.score);      // guesses only when nothing fits as typed
  };
}
