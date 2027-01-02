// The window "Something wrong?": a still of the picture, the spot in it that is meant, and a few words. api/report.js keeps them; the picture itself stays here, the place of the eye is enough to see the same again.
const $ = id => document.getElementById(id), KINDS = [['looks', 'Looks different'], ['missing', 'Something missing'], ['extra', 'Should not be there'], ['name', 'Wrong name'], ['broken', 'Broken or strange']];
export const canReport = /^tayabas\.app$|(^|\.)wilsondetorres\.com$|^tayabas-3d[\w-]*\.vercel\.app$|^localhost$/.test(location.hostname);      // elsewhere nobody listens
let now, spot, kind, id, sent, busy = false;

export function setupReport(look, show) {                   // look: takes the still, see snapshot() in js/main.js; show: opens a window
  for (const b of [$('wrong'), $('card-wrong'), $('menu-wrong')]) b.hidden = !canReport; if (!canReport) return;
  for (const [k, name] of KINDS) { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: name, onclick: () => busy || choose(kind === k ? null : k) }); b.dataset.k = k; $('wrong-kinds').append(b); } choose(null);
  $('wrong-shot').onclick = e => { const r = e.target.getBoundingClientRect(); point((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); };
  $('wrong-shot').onkeydown = e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault(); const [x, y] = spot?.at ? [spot.at[0], (spot.at[1] - now.cut[0]) / now.cut[1]] : [.5, .5], to = v => Math.max(.02, Math.min(.98, v)); point(to(x + d[0] * .05), to(y + d[1] * .07)); };
  $('wrong-text').oninput = () => warn(''); $('wrong-form').onsubmit = send; $('wrong-done').onclick = () => $('report').close();
  const take = card => { now = look(card); draw(); spot = now.spot; mark(spot?.at); tell(); $('wrong-fresh').hidden = true; }; let last; $('wrong-fresh').onclick = () => { if (!busy) take(last); $('wrong-shot').focus(); };
  return card => { last = card; if (!busy) { $('wrong-form').hidden = false; $('wrong-thanks').hidden = true; warn(''); if (now && $('wrong-text').value.trim()) $('wrong-fresh').hidden = false; else take(card); } show('report'); };      // words that were not sent keep the picture and the spot they are about
}
const choose = k => { kind = k; for (const b of $('wrong-kinds').children) b.setAttribute('aria-pressed', b.dataset.k === k); };
const warn = t => { $('wrong-warn').textContent = t; $('wrong-text').setAttribute('aria-invalid', !!t && !$('wrong-text').value.trim()); };
const tell = () => { $('wrong-place').textContent = spot ? spot.name : now.near; };
function draw() {                                            // on an upright phone only the middle of the picture, or it would be too small to point in
  const { canvas: c, spot } = now, C = $('wrong-shot'), w = c.width, h = Math.min(c.height, w * .62), y = Math.max(0, Math.min(c.height - h, (spot?.at?.[1] ?? (now.view.street ? .4 : .5)) * c.height - h / 2)); now.cut = [y / c.height, h / c.height];
  C.width = 760; C.height = Math.round(760 * h / w); C.getContext('2d').drawImage(c, 0, y, w, h, 0, 0, C.width, C.height);
}
function mark(at) { const m = $('wrong-mark'), y = at && (at[1] - now.cut[0]) / now.cut[1]; m.hidden = !at || at[0] < 0 || at[0] > 1 || y < 0 || y > 1; if (!m.hidden) { m.style.left = at[0] * 100 + '%'; m.style.top = y * 100 + '%'; } }
function point(x, y) { if (busy) return; const at = [x, now.cut[0] + y * now.cut[1]], hit = now.hit(...at); spot = hit ? { ...hit, at } : { name: 'The sky, or something far away', at }; mark(at); tell(); }
async function send(e) {
  e.preventDefault(); if (busy) return; const text = $('wrong-text').value.trim(); if (text.length < 3) { warn('Please write a few words about what is wrong.'); return $('wrong-text').focus(); }
  const { x = spot ? null : now.x, z = spot ? null : now.z, house = null } = spot || {}, note = { kind, text, place: $('wrong-place').textContent, x, z, house, view: now.view, website: $('wrong-site').value }, same = JSON.stringify(note);
  if (same !== sent) { sent = same; id = crypto.randomUUID(); } busy = $('wrong-text').readOnly = true; $('wrong-send').textContent = 'Sending'; warn(''); let ok = false, status = 0;      // the same note again after a bad connection keeps its number and is kept once; a changed one is a new one
  try { const r = await fetch('/api/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(15000), body: JSON.stringify({ id, ...note }) }); ok = r.ok; status = r.status; } catch {}
  busy = $('wrong-text').readOnly = false; $('wrong-send').textContent = 'Send'; if (!ok) return warn(status === 429 ? 'Many notes came in just now. Your words are still here, please try again later.' : 'It did not go through. Your words are still here, please try again.');
  sent = null; $('wrong-text').value = ''; choose(null); $('wrong-form').hidden = true; $('wrong-thanks').hidden = false; $('report').scrollTop = 0; $('wrong-thanks').focus();
}
