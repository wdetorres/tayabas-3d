// Is anything drawn in an old place? Objects that never move skip the sums for their place (js/city.js, js/main.js); one that does move must not be among them.
//   node tools/shot.mjs out views=street,river,town time=0 "eval=return (await import('/tools/check_still.js')).run()"
import { city } from '/js/city.js';
export function run() {
  let top = city.group, all = 0; const bad = [], off = (a, b) => a.some((v, i) => Math.abs(v - b[i]) > 1e-4), name = o => { while (o && !o.name) o = o.parent; return o?.name || 'no name'; }; while (top.parent) top = top.parent;
  const was = new Map(); top.traverse(o => was.set(o, [...o.matrixWorld.elements])); top.updateMatrixWorld(true);
  top.traverse(o => { all++; if (!o.matrixAutoUpdate && o.position.lengthSq() && off([...o.matrix.elements], o.matrix.clone().compose(o.position, o.quaternion, o.scale).elements) || off(was.get(o), o.matrixWorld.elements)) bad.push(`${name(o)} ${o.type}`); }); return { all, bad: bad.length, first: bad.slice(0, 5) };
}
