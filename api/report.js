// Takes a correction from the window "Something wrong?" (js/report.js) and keeps it in the database. Nothing can be read back here: tools/reports.mjs does that.
import { neon } from '@neondatabase/serverless';
import { createHmac } from 'node:crypto';

const KINDS = ['looks', 'missing', 'extra', 'name', 'broken'];
const HOUR = 20, DAY = 60, ALL = 1000;                       // how many from one sender in an hour and a day, and from everybody in a day. Phones of one network often share an address, so not too few
const answer = (status, error) => Response.json(error ? { error } : { ok: true }, { status, headers: { 'Cache-Control': 'no-store' } });

const words = (v, most) => typeof v === 'string' ? v.normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}\s]+/gu, ' ').trim().slice(0, most) : '';      // no control characters: they could play tricks in the terminal where the list is read
const number = (v, most) => typeof v === 'number' && Math.abs(v) <= most ? Math.round(v * 100) / 100 : null, three = v => Array.isArray(v) && v.length === 3 && v.every(n => number(n, 1e5) !== null) ? v.map(n => number(n, 1e5)) : null;
export function clean(b) {                                   // only known fields, each of the right kind and size
  if (!b || typeof b !== 'object' || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(b.id)) return null;
  const text = words(b.text, 600); if (text.length < 3) return null; const v = b.view || {}, x = number(b.x, 5e4), z = number(b.z, 5e4), spot = x !== null && z !== null;
  return { id: b.id, kind: KINDS.includes(b.kind) ? b.kind : null, text, place: words(b.place, 160), x: spot ? x : null, z: spot ? z : null, house: Number.isInteger(b.house) && b.house >= 0 && b.house < 1e6 ? b.house : null, view: { street: v.street === true, hour: words(v.hour, 20), eye: three(v.eye), look: three(v.look), fov: number(v.fov, 180), lost: v.lost === true, light: number(v.light, 2) } };
}

export async function POST(request) {
  const h = request.headers, from = h.get('origin'); let host; try { host = new URL(from).host; } catch {}
  if (!host || host !== h.get('host') || !h.get('content-type')?.startsWith('application/json')) return answer(403, 'not from the map');
  if (+h.get('content-length') > 4096) return answer(413, 'too long'); const raw = await request.text(); if (raw.length > 4096) return answer(413, 'too long');
  let b; try { b = JSON.parse(raw); } catch { return answer(400, 'not readable'); }
  if (b?.website) return answer(200);                        // a field no person sees: only a robot fills it in
  const r = clean(b); if (!r) return answer(400, 'not complete');
  try {
    const url = process.env.DATABASE_URL, sql = neon(url), day = new Date().toISOString().slice(0, 10), sender = createHmac('sha256', url).update(`${day} ${h.get('x-real-ip')}`).digest('hex').slice(0, 24);      // no address is kept, only a mark that changes every day and is wiped by the next report or reading after it. The log gets no message: one of a broken address would hold the password
    const [, added, known] = await sql.transaction([
      sql`update reports set sender = null where sender is not null and at < now() - interval '1 day'`,
      sql`insert into reports (id, kind, text, place, x, z, house, view, sender)
        select ${r.id}::uuid, ${r.kind}::text, ${r.text}::text, ${r.place}::text, ${r.x}::real, ${r.z}::real, ${r.house}::int, ${JSON.stringify(r.view)}::jsonb, ${sender}::text
        from (select count(*) filter (where sender = ${sender} and at > now() - interval '1 hour') h, count(*) filter (where sender = ${sender}) d, count(*) a from reports where at > now() - interval '1 day') n
        where h < ${HOUR} and d < ${DAY} and a < ${ALL} on conflict (id) do nothing returning id`,
      sql`select 1 from reports where id = ${r.id}::uuid`]);
    return added.length || known.length ? answer(200) : answer(429, 'too many');      // known: the same one sent twice after a bad connection
  } catch (e) { console.error('report not kept:', e.code || e.name); return answer(503, 'not kept'); }
}
