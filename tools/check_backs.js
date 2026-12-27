// In the page: walls that are drawn on one side only and are seen from behind. Looks round from every street of the poblacion and lists where a back would have to stand nearer than what is seen.
//   node tools/shot.mjs out views=town time=0 q=low limit=170 "eval=return (await import('/tools/check_backs.js')).run(0, 3)"       part 0 of 3
import * as THREE from 'three'; import { inside } from '../js/main.js'; import { W, surface, wall } from '../js/world.js'; import { VIEWS, go } from './shots.js';
const VS = 'varying vec3 p; void main() { vec4 q = vec4(position, 1.); \n#ifdef USE_INSTANCING\n q = instanceMatrix * q; \n#endif\n q = modelMatrix * q; p = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }', FS = 'varying vec3 p; uniform float back; void main() { vec3 n = normalize(cross(dFdx(p), dFdy(p))); gl_FragColor = vec4(length(p - cameraPosition), back > .5 && !gl_FrontFacing && abs(n.y) < .3 ? 1. : 0., 0., 1.); }';
const mat = (side, back) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, side, uniforms: { back: { value: back } } }), w = 120, h = 68;
export async function run(part = 0, parts = 1, every = 36, only) {
  const M = inside(), A = mat(THREE.FrontSide, 0), B = mat(THREE.DoubleSide, 1), D = mat(THREE.DoubleSide, 0), T = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType }), a = new Float32Array(w * h * 4), b = a.slice(), cam = new THREE.PerspectiveCamera(80, w / h, .3, 300), stops = [], seen = new Set(), out = [];
  for (const o of W.ways) if (o.c < 8) for (let i = 0; i + 3 < o.p.length; i += 3) { const [x, z, , u, v] = o.p.slice(i, i + 5), n = Math.ceil(Math.hypot(u - x, v - z) / every); for (let k = 0; k < n; k++) stops.push([x + (u - x) * k / n, z + (v - z) * k / n]); }
  for (const X of [-38, -26, -14, -2, 10]) for (const Z of [8, 20]) stops.push([-36.4 + X * .5878 + Z * .809, -28.3 - X * .809 + Z * .5878]);
  const list = only || stops.filter(([x, z]) => { if (Math.hypot(x - 60, z - 30) > 520 || wall(x, z).d < .8) return false; const k = `${Math.round(x / every)},${Math.round(z / every)}`; return seen.has(k) ? false : seen.add(k); }).filter((_, i) => i % parts === part);
  for (const [x, z] of list) {
    VIEWS.back_ = { drive: [x, z, 0], eye: [x, z, 1.9], look: [x + 10, z, 1.9], fov: 80 }; await go('back_', {}); const swap = [];
    M.scene.updateMatrixWorld(); M.scene.traverseVisible(o => { if ((o.isMesh || o.isSprite || o.isPoints || o.isLine) && !Array.isArray(o.material)) swap.push([o, o.material, o.visible]); }); const y = surface(x, z) + 1.9;
    const draw = m => { for (const [o, k] of swap) { if (!o.isMesh || k.transparent) o.visible = false; else o.material = k.side === THREE.DoubleSide ? D : m; } M.renderer.setRenderTarget(T); M.renderer.clear(); M.renderer.render(M.scene, cam); };
    for (let q = 0; q < 6; q++) { cam.position.set(x, y, z); cam.lookAt(x + Math.sin(q * Math.PI / 3), y + .12, z + Math.cos(q * Math.PI / 3)); cam.updateMatrixWorld(); draw(A); M.renderer.readRenderTargetPixels(T, 0, 0, w, h, a); draw(B); M.renderer.readRenderTargetPixels(T, 0, 0, w, h, b);
      let n = 0, sx = 0, sz = 0; for (let i = 0; i < w * h; i++) { const d = b[i * 4], f = a[i * 4] || 1e3; if (b[i * 4 + 1] > .5 && d > 2 && d < 60 && f - d > .6) { n++; const v = new THREE.Vector3((i % w + .5) / w * 2 - 1, (Math.floor(i / w) + .5) / h * 2 - 1, .5).unproject(cam).sub(cam.position).normalize(); sx += x + v.x * d; sz += z + v.z * d; } }
      if (n > w * h * .012) out.push([+(100 * n / (w * h)).toFixed(1), Math.round(x), Math.round(z), Math.round(sx / n), Math.round(sz / n)]); }
    for (const [o, k, v] of swap) { o.material = k; o.visible = v; } M.renderer.setRenderTarget(null);
  }
  return { stops: list.length, seen: out.sort((p, q) => q[0] - p[0]).slice(0, 40), count: out.length };
}
