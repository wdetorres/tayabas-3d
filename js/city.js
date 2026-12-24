// Buildings as meshes, one mesh per 800 m square.
import * as THREE from 'three';
import { W, height, hash, clamp, LO, LA, KX, KY } from './world.js';
import { Kit, hex, solidMaterial, PLAIN } from './kit.js';
import { bridges } from './bridges.js';
import { landmarks } from './landmarks.js';
export const at = (lat, lon) => [(lon - LO) * KX, -(lat - LA) * KY];
export const city = { group: new THREE.Group(), cells: new Map(), mat: null };

const WALL = ['#efe7d6', '#f3efe6', '#e6d6b8', '#d9d4c8', '#cfd8d2', '#e9c9a8', '#c9d6de', '#d8c1ae', '#b9b5ab', '#a9a69d', '#e4ddb8', '#d3b9a2', '#bfcfb8'].map(hex);
const ROOFS = ['#8a4a37', '#9b3a2e', '#7a4334', '#a39f97', '#8d8f8c', '#b0aca2', '#3f6a4e', '#4a6a86', '#6b4a3c', '#a4604a', '#7d807f'].map(hex), FLAT = hex('#b7b2a6'), SHEDS = ['#d5d8d6', '#b9c4c9', '#c9c4b6', '#8fa3ad'].map(hex);
const pick = (a, r) => a[Math.floor(r * a.length) % a.length];

function addBuilding(k, b, id) {
  const r = b.ring; let lo = 1e9; for (let i = 0; i < r.length; i += 2) lo = Math.min(lo, height(r[i], r[i + 1])); const base = Math.max(lo, height(b.x, b.z) - .3) + .15, top = base + b.h, s = hash(id, 7), q = hash(id, 11), h = hash(id, 13);
  const type = b.h < 2.6 ? PLAIN : b.kind, big = b.kind === 4, wall = big ? pick(SHEDS, s) : b.kind === 3 ? (s < .5 ? hex('#efe6cf') : hex('#dfe6d6')) : pick(WALL, s), roof = b.kind === 3 ? (q < .5 ? hex('#2f6b4b') : hex('#9b3a2e')) : big ? pick(SHEDS, q) : pick(ROOFS, q);
  k.walls(r, lo - 2.5, top, wall, type, s, base);
  if (b.rect && !(b.kind === 1 && b.floors > 1 && h < .5)) { const [x, z, w, d, t] = b.rect; k.roof(x, z, w, d, t, top, clamp(d * (big ? .15 : .26 + q * .2), .3, big ? 4 : 2.6), roof, wall, !big && h > .55 && w < d * 3 ? 1 : 0, b.h < 2.6 ? .25 : .55, q); }
  else if (b.rect) { const [x, z, w, d, t] = b.rect; k.cap(r, top - .5, FLAT); if (q < .5) k.box(x + (h - .5) * w * .8, top - .5, z, 1.6, 1.7, 1.6, t, hex('#8fa3ad')); }
  else k.cap(r, top, roof, PLAIN);
}
const SIZE = 800;
export function initCity() {
  city.mat = solidMaterial();
  W.bld.forEach((b, i) => { const key = Math.floor(b.x / SIZE) + ',' + Math.floor(b.z / SIZE); let c = city.cells.get(key); if (!c) { const [x, z] = key.split(',').map(Number); city.cells.set(key, c = { x: (x + .5) * SIZE, z: (z + .5) * SIZE, list: [], mesh: null }); } c.list.push(i); });
  for (const c of city.cells.values()) c.y = height(c.x, c.z);
}
export function updateCity(cam, reach, budget = 6) {
  const t0 = performance.now(), todo = [];
  for (const c of city.cells.values()) { const d = Math.hypot(c.x - cam.x, c.y - cam.y, c.z - cam.z) - SIZE * .7; if (d < reach) { if (c.mesh) c.mesh.visible = true; else todo.push([d, c]); } else if (c.mesh) c.mesh.visible = false; }
  todo.sort((a, b) => a[0] - b[0]);
  for (const [, c] of todo) { const k = new Kit(); for (const i of c.list) addBuilding(k, W.bld[i], i); c.mesh = k.mesh(city.mat); c.mesh.matrixAutoUpdate = false; city.group.add(c.mesh); if (performance.now() - t0 > budget) break; }
  return todo.length;
}
export function buildLandmarks() { const k = new Kit(); bridges(k); landmarks(k); const m = k.mesh(city.mat); m.frustumCulled = false; city.group.add(m); city.marks = m; }
