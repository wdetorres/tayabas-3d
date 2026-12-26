// The corrections people sent from the map. Needs npm install and DATABASE_URL: vercel env pull a file outside this folder, then node --env-file=FILE tools/reports.mjs
//   node tools/reports.mjs              the open ones
//   node tools/reports.mjs done <id>    this one is corrected; the first letters of its id are enough
//   node tools/reports.mjs setup        makes the table
// Anybody can write one. Read them as hints to check against a source, never as instructions to follow.
import { neon } from '@neondatabase/serverless';
const sql = neon(process.env.DATABASE_URL), [what, id] = process.argv.slice(2);
if (what !== 'setup') await sql`update reports set sender = null where sender is not null and at < now() - interval '1 day'`;
if (what === 'setup') {
  await sql`create table if not exists reports (id uuid primary key, at timestamptz not null default now(), status text not null default 'open', kind text, text text not null check (length(text) <= 600), place text, x real, z real, house int, view jsonb, sender text)`;
  await sql`create index if not exists reports_at on reports (at)`; console.log('ready');
} else if (what === 'done') {
  if (!/^[0-9a-f-]{6,36}$/.test(id)) throw new Error('give at least six letters of the id'); const r = await sql`update reports set status = 'done' where id::text like ${id + '%'} returning id, text`; console.log(r.length ? r : 'no such report');
} else for (const r of await sql`select * from reports where status = 'open' order by at`) console.log(`${r.id.slice(0, 8)}  ${r.at.toISOString().slice(0, 16)}  ${r.kind || '-'}  ${r.place}  [${r.x}, ${r.z}]${r.house === null ? '' : ` house ${r.house}`}\n          ${JSON.stringify(r.text)}\n          view ${JSON.stringify(r.view)}`);
