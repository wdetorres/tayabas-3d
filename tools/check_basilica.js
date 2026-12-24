// Self-check of the basilica and its kit, run in the page:
//   node tools/shot.mjs /tmp/x views=basilica "eval=return (await import('/tools/check_basilica.js')).check()"
import { Mason, masonryMaterial, opening, chamfer, cornice } from '../js/masonry.js'; import { city } from '../js/city.js';
const wait = ms => new Promise(r => setTimeout(r, ms)), tris = o => { let n = 0; o.traverse(m => { if (m.isMesh) n += m.geometry.index.count / 3; }); return n; };
export async function check() {
  const lod = city.group.getObjectByName('basilica'), bad = []; for (let i = 0; i < 100 && lod.levels.length < 2; i++) await wait(50);
  const [near, far] = lod.levels, n = tris(near.object), f = tris(far.object); if (n > 180000) bad.push(`near ${n} triangles`); if (f > 6000) bad.push(`far ${f} triangles`); if (far.distance < 100) bad.push('far version starts at ' + far.distance);
  lod.traverse(m => { if (!m.isMesh) return; if (m.material !== masonryMaterial()) bad.push('second material'); const p = m.geometry.attributes.position, q = m.geometry.attributes.normal; let e = 0; for (let i = 0; i < p.count; i++) { const l = Math.hypot(q.getX(i), q.getY(i), q.getZ(i)); if (!(Math.abs(p.getY(i) - 210) < 60) || l < .9 || l > 1.1) e++; } if (e) bad.push(e + ' broken corners'); });
  // every face of an opening, a ledge and a closed cornice looks away from the stone
  const m = new Mason(), N = i => [0, 1, 2].map(k => new Int8Array(m.B.buffer)[i * 32 + k] / 127), P = i => [0, 1, 2].map(k => (m.F[i * 28 + k] + m.F[i * 28 + 14 + k]) / 2); m.at(0, 0, 0, Math.PI / 2);
  m.wall(-2, 2, 0, 4, 0, [9, 9, 9], 0, { holes: [opening(0, 1, 1, 2, .5, { fill: null })] }); for (let i = 0; i < m.nv / 4; i++) { const p = P(i), q = N(i); if (p[2] < -.1 && q[0] * (0 - p[0]) + q[1] * (2 - p[1]) < 0) { bad.push('reveal faces the wrong way'); break; } }
  m.nv = m.ni = 0; m.sweep(chamfer(-3, 3, -3, 3, 1), cornice(1, 1), 0, [9, 9, 9], 2, { closed: true }); for (let i = 0; i < m.nv / 4; i++) { const p = P(i), q = N(i), up = p[1] > .8; if (up ? q[1] < 0 : q[0] * p[0] + q[2] * p[2] < -.05 && q[1] >= 0) { bad.push('cornice faces the wrong way'); break; } }
  return { near: n, far: f, meshes: near.object.children.length, ok: !bad.length, bad };
}
