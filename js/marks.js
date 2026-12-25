// Black lines that sliding tyres leave on the street: one ring of short pieces, so the oldest go first, in one drawing.
import * as THREE from 'three';
const MAX = 1024, P = new Float32Array(MAX * 12), INK = new Float32Array(MAX * 12), U = { uNext: { value: 0 }, uMax: { value: MAX } }, last = [null, null, null, null]; let mesh, next = 0, from = 0, count = 0, run = 0;
export function makeMarks() {
  const g = new THREE.BufferGeometry(), I = new Uint16Array(MAX * 6); for (let i = 0; i < MAX; i++) I.set([0, 1, 2, 2, 1, 3].map(q => q + i * 4), i * 6);
  g.setIndex(new THREE.BufferAttribute(I, 1)); for (const [n, a] of [['position', P], ['ink', INK]]) g.setAttribute(n, new THREE.BufferAttribute(a, 3).setUsage(THREE.DynamicDrawUsage));
  mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, uniforms: U,
    vertexShader: 'attribute vec3 ink; uniform float uNext,uMax; varying vec3 q; void main(){ q=ink; vec4 p=modelViewMatrix*vec4(position,1.); float age=mod(uNext-1.-floor(float(gl_VertexID)/4.),uMax)/uMax; q.y*=(1.-smoothstep(.8,1.,age))*(1.-smoothstep(70.,150.,length(p.xyz))); gl_Position=projectionMatrix*p; }',      // ink: across, how dark, metres along
    fragmentShader: 'varying vec3 q; float h(float x){ return fract(sin(x*91.7)*4375.5); } void main(){ float r=q.x*3.5+3.5, rib=smoothstep(.0,.25,abs(fract(r)-.5)), grit=.72+.28*h(floor(r)+floor(q.z*14.)*13.); gl_FragColor=vec4(vec3(.012),q.y*.62*smoothstep(1.,.72,abs(q.x))*mix(.55,1.,rib)*grit); }' }));
  mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 1; return mesh;
}
function quad(a, b) {                                   // from one edge of the track to the next: [left xyz, right xyz, dark, metres]
  const o = mesh.position, k = next * 12; [a, b].forEach((e, i) => { for (const j of [0, 1]) { const q = k + (i * 2 + j) * 3; P[q] = e[j * 3] - o.x; P[q + 1] = e[j * 3 + 1] - o.y; P[q + 2] = e[j * 3 + 2] - o.z; INK[q] = j * 2 - 1; INK[q + 1] = e[6]; INK[q + 2] = e[7]; } }); next = (next + 1) % MAX; count++;
}
// wheel i, half as wide as given, touches the road at x, y, z and slides this hard, 0 to 1
export function mark(i, half, x, y, z, dark) {
  const l = last[i]; if (dark < .08) { if (l) { if (l.edge) { l.edge[6] = 0; quad(l.before, l.edge); } last[i] = null; } return; }      // the end fades out
  if (!l) { if (Math.hypot(x - mesh.position.x, z - mesh.position.z) > 600) { mesh.position.set(Math.round(x), Math.round(y), Math.round(z)); mesh.updateMatrixWorld(); INK.fill(0); count = MAX; } last[i] = { x, y, z, edge: null, before: null, run: run++ % 100 }; return; }
  const dx = x - l.x, dz = z - l.z, d = Math.hypot(dx, dz); if (d > 4) { last[i] = null; return; } if (d < .22) return; const w = half / d, e = [x - dz * w, y + .02, z + dx * w, x + dz * w, y + .02, z - dx * w, Math.min(1, dark), l.run + d];
  if (l.edge) { if (l.before) quad(l.before, l.edge); l.before = l.edge; } else l.before = [l.x - dz * w, l.y + .02, l.z + dx * w, l.x + dz * w, l.y + .02, l.z - dx * w, 0, l.run]; l.edge = e; l.x = x; l.y = y; l.z = z; l.run += d;
}
export function showMarks() {                           // only the pieces that are new go to the graphics card
  if (!count) return; mesh.visible = true; U.uNext.value = next; for (const n of ['position', 'ink']) { const a = mesh.geometry.attributes[n]; a.clearUpdateRanges(); if (count < MAX) { const k = Math.min(count, next); if (k) a.addUpdateRange((next - k) * 12, k * 12); if (count > k) a.addUpdateRange((MAX - count + k) * 12, (count - k) * 12); } a.needsUpdate = true; } count = 0;
}
