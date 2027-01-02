// Writes into index.html the list of every file the page needs to start, so that the browser fetches them all at once instead of finding each one inside another.
//   node tools/preload.mjs          after adding or removing a file in js/;  with "check" it only says whether the list is right
import { readFileSync as read, writeFileSync } from 'node:fs';
const root = new URL('../', import.meta.url), file = f => new URL(f, root), page = read(file('index.html'), 'utf8'), map = JSON.parse(page.match(/<script type="importmap">(.*?)<\/script>/)[1]).imports, seen = new Set();
const find = (from, by) => from in map ? map[from] : from.startsWith('three/addons/') ? map['three/addons/'] + from.slice(13) : (u => map[u] || u)(new URL(from, by).href);
async function walk(url) {
  if (seen.has(url)) return; seen.add(url); const text = url.startsWith('file:') ? read(new URL(url), 'utf8') : await (await fetch(url)).text();
  await Promise.all([...text.matchAll(/^(?:import\b[^'";(]*|export\s*[*{][^'";]*from\s*)['"]([^'"]+)['"]/gm)].map(([, from]) => walk(find(from, url))));
}
await walk(file('js/main.js').href);
const main = read(file('js/main.js'), 'utf8'), list = n => main.match(new RegExp(`\\b${n} = \\[([^\\]]+)\\]`))[1].match(/[\w-]+/g), data = list('FILES').map(f => `<link rel="preload" as="fetch" crossorigin href="data/${f}.${list('PACKED').includes(f) ? 'bin' : 'json'}">`), code = [...seen].map(u => u.replace(root.href, '')).sort().map(f => `<link rel="modulepreload" href="${f}">`);
const lines = [...code, ...data], next = page.replace(/<!-- preload -->[^]*<!-- \/preload -->/, () => `<!-- preload -->\n${lines.join('\n')}\n<!-- /preload -->`);
if (!next.includes(lines[0])) throw new Error('index.html has no <!-- preload --> marks');
if (process.argv[2] !== 'check') writeFileSync(file('index.html'), next); else if (next !== page) { console.log('index.html is out of date: run node tools/preload.mjs'); process.exit(1); } console.log(`ok, ${lines.length} files`);
