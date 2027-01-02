// Vercel runs this on its own copy before every release (buildCommand in vercel.json), so nobody has to think of it and nothing of it is in the repository. It writes index.html only:
// every file of js/, the map data, the music, the voices and the ground pictures are asked for as name?v=<mark>, the mark being made from what is in the file.
// vercel.json lets browsers keep an address with a mark for a month. index.html itself is asked for anew each time, so a new release is seen at once, and a file that did not change is not sent again.
import { readFileSync as read, writeFileSync, readdirSync } from 'node:fs'; import { createHash } from 'node:crypto';
const root = new URL('../', import.meta.url), at = f => new URL(f, root), walk = d => readdirSync(at(d + '/'), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]);
const files = [...walk('js'), ...walk('data').filter(f => /\/(music|voices)\/|satellite|\.(json|bin)$/.test(f))], marked = new Map([...files, 'style.css'].map(f => [f, `${f}?v=${createHash('sha256').update(read(at(f))).digest('hex').slice(0, 10)}`]));
let page = read(at('index.html'), 'utf8'); if (/\?v=/.test(page)) throw new Error('index.html already has marks: they belong to the release, not to the repository');
page = page.replace(/<script type="importmap">(.*?)<\/script>/, (_, map) => { const m = JSON.parse(map); for (const f of files) m.imports['./' + f] = './' + marked.get(f); return `<script type="importmap">${JSON.stringify(m)}</script>`; });
let n = 0; page = page.replace(/(<(?:link|script)\b[^>]*?(?:href|src)=")([^":?]+)"/g, (all, tag, f) => marked.has(f) ? (n++, `${tag}${marked.get(f)}"`) : all);
if (n < 60 || !page.includes("import('./js/main.js')") || !page.includes(`href="${marked.get('js/main.js')}"`) || !page.includes(`"./js/main.js":"./${marked.get('js/main.js')}"`)) throw new Error('the marks did not get into index.html');
writeFileSync(at('index.html'), page); console.log(`${marked.size} files marked, ${n} places in index.html`);
