// In the page: at both ends of every bridge the drawn road must be whole. Rays fall on it from above, from 11 m before the deck to 3 m onto it.
//   node tools/shot.mjs out views=town time=0 q=low eval="return (await import('/tools/check_bridges.js')).run(0,3)"       part 0 of 3
import * as THREE from 'three';
import { W, surface } from '../js/world.js';
import * as main from '../js/main.js';
import { go } from './shots.js';
export async function run(part = 0, parts = 1, far = 7000) {
  const list = W.ways.filter(o => o.bridge && o.c < 8 && Math.hypot(o.p[0], o.p[1]) < far).filter((_, i) => i % parts === part), ray = new THREE.Raycaster(), bad = [], down = new THREE.Vector3(0, -1, 0); let probes = 0;
  for (const o of list) {
    const p = o.p, n = p.length, k = 3 * (n / 6 | 0); await go({ drive: [p[k], p[k + 1], 0] }); const scene = main.inside().scene;
    const near = []; scene.traverseVisible(m => { if (m.isMesh && !m.isInstancedMesh && !m.isSkinnedMesh && m.geometry.attributes.position && m.geometry.attributes.nb) near.push(m); }); let worst = 0, at = null;
    for (const [i, j] of [[0, 3], [n - 3, n - 6]]) {
      const next = W.ways.filter(r => r !== o && !r.bridge && r.c < 8).flatMap(r => [[r, 0, 3], [r, r.p.length - 3, -3]]).filter(([r, q]) => W.key(r.p[q], r.p[q + 1]) === W.key(p[i], p[i + 1])); if (!next.length) continue;
      const L = Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1]), d = [(p[i] - p[j]) / L, (p[i + 1] - p[j + 1]) / L], turn = ([r, q, s]) => { const x = r.p[q + s] - r.p[q], z = r.p[q + s + 1] - r.p[q + 1]; return (x * d[0] + z * d[1]) / Math.hypot(x, z); }, [r, q, s] = next.sort((a, b) => turn(b) - turn(a))[0], M = Math.hypot(r.p[q + s] - r.p[q], r.p[q + s + 1] - r.p[q + 1]), v = [(r.p[q + s] - r.p[q]) / M, (r.p[q + s + 1] - r.p[q + 1]) / M];
      for (let u = -Math.min(3, L); u < Math.min(11, M); u += .5) for (let t = -.95; t < 1; t += .19) {
        const e = u < 0 ? d : v, hw = Math.min(o.hw, r.hw) - .3, x = p[i] + e[0] * u - e[1] * hw * t, z = p[i + 1] + e[1] * u + e[0] * hw * t, y = surface(x, z); ray.set(new THREE.Vector3(x, y + 1.5, z), down); ray.far = 12; probes++;
        const h = ray.intersectObjects(near, false)[0], gap = h ? y - h.point.y : 12; if (gap > worst) { worst = gap; at = [+x.toFixed(1), +z.toFixed(1), +u.toFixed(1)]; }
      }
    }
    if (worst > .25) bad.push([o.id, o.name, +worst.toFixed(2), ...at]);
  }
  return { bridges: list.length, probes, bad };
}
