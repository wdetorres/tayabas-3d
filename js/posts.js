// What the jeepney cannot drive through besides walls: tree trunks, bamboo and the poles of js/street.js near a spot, [x, z, radius, 0 where metal strikes no sparks] each.
import { W } from './world.js';
import { stems } from './nature.js';
export function posts(x, z) { const all = new Set(); for (const [a, b] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) for (const q of W.thin.get(W.bldB.cell(x + a, z + b)) || []) if (q[0] === q[2] && q[1] === q[3]) all.add(q); return [...stems(x, z), ...[...all].map(q => [q[0], q[1], q[4]])]; }
