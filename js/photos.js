// Photo surfaces. After the first picture the files in tex/ (made by tools/build_tex.py) are fetched a few at a time and drawn
// into two stacks of surface pictures: the ground layers of surfaces.js, and the wall and roof layers kept here. Until a file
// arrives, or if it never does, the code-made surface stays.
import * as THREE from 'three';
import { Q } from './light.js';

export const WALLS = ['plaster', 'moss', 'cement', 'planks', 'iron', 'rust', 'box', 'leaks', 'bark'];     // colour: half the root of photo / mean, so one half changes nothing; leaks: covers
export const WALL = { uWall: { value: null }, uWallN: { value: null } };
export const photos = { left: 0, begun: false };                                                          // files still to come
let R, plan, walls, run = 0;
const stack = { depthBuffer: false, count: 2, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 8, generateMipmaps: true };
export function makeStack(n, layers, opt) {                  // colour + height, and slope, for a number of tiling pictures
  const t = new THREE.WebGLArrayRenderTarget(n, n, layers, { ...stack, ...opt }); for (const p of t.textures) p.wrapR = THREE.ClampToEdgeWrapping; t.textures[1].format = THREE.RGFormat; return t;
}
// ground: the stack of surfaces.js; layers: the names of its layers
export function initPhotos(renderer, ground, layers) {
  if (Q.low) return; R = renderer; walls = makeStack(896, WALLS.length, { anisotropy: 4 }); WALL.uWall.value = walls.textures[0]; WALL.uWallN.value = walls.textures[1];
  plan = [...['asphalt', 'concrete', 'damage', 'dry', 'stone'].map(f => [f, ground, layers.indexOf(f)]), ...WALLS.map((f, i) => [f, walls, i])];
}
function painter(u, main, renderer = R) {                                  // draws one picture into both halves of one layer
  const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: u, vertexShader: 'out vec2 q; void main(){ q=vec2(uv.x,1.-uv.y); gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `precision highp float; in vec2 q; uniform sampler2D uA,uB; uniform float uFlat; layout(location=0) out vec4 oC; layout(location=1) out vec4 oN; void main(){ ${main} }` });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat), scene = new THREE.Scene(), cam = new THREE.Camera(); quad.frustumCulled = false; scene.add(quad);
  return { draw(target, layer) { const old = renderer.getRenderTarget(); renderer.setRenderTarget(target, layer); renderer.render(scene, cam); renderer.setRenderTarget(old); }, end() { mat.dispose(); quad.geometry.dispose(); } };
}
// Each pair of tiles holds colour, then slope and height. Reuse the photo
// uploader so higher resolution photos can still replace individual layers.
export function preparedGround(renderer, target, atlas, count) {
  const u = { uA: { value: atlas }, uFlat: { value: 0 } };
  const copy = painter(u, `
    vec2 st=clamp(vec2(q.x,1.-q.y),vec2(.5/256.),vec2(1.-.5/256.));
    vec2 p=(vec2(mod(uFlat,2.)*2.,floor(uFlat*.5))+st)/vec2(4.,6.);
    vec3 n=texture(uA,p+vec2(.25,0.)).rgb;
    oC=vec4(texture(uA,p).rgb,n.b); oN=vec4(n.rg,0.,1.);`, renderer);
  for (let i = 0; i < count; i++) {
    u.uFlat.value = i;
    for (const t of target.textures) t.mipmapsAutoUpdate = i === count - 1;
    copy.draw(target, i);
  }
  copy.end();
  atlas.dispose();
}
export function clearPhotos() {                              // flat walls and whole asphalt: the look without photos
  if (Q.low) return; const u = { uFlat: { value: 0 } }, p = painter(u, 'oC=vec4(vec3(uFlat),0.); oN=vec4(.5,.5,0.,1.);');
  for (const [f, target, layer] of plan) if (target === walls || f === 'damage') { u.uFlat.value = target === walls && f !== 'leaks' ? .5 : 0; p.draw(target, layer); } p.end();
}
const frame = () => new Promise(requestAnimationFrame);
async function get(url) { const r = await fetch(url, { priority: 'low', signal: AbortSignal.timeout(40000) }); if (!r.ok) throw r.status; return createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); }
export async function loadPhotos() {
  if (Q.low) return; photos.begun = true; const me = ++run, todo = plan.slice(), live = () => me === run; photos.left = todo.length; let turn = Promise.resolve();
  const u = { uA: { value: null }, uB: { value: null } }, p = painter(u, 'vec4 n=texture(uB,q); oC=vec4(texture(uA,q).rgb,n.b); oN=vec4(n.rg,0.,1.);');
  const picture = b => Object.assign(new THREE.Texture(b), { minFilter: THREE.LinearFilter, generateMipmaps: false, needsUpdate: true });
  const put = async (bits, target, layer) => {               // one upload or one drawing per frame
    const t = bits.map(picture); for (const x of t) { await frame(); if (live()) R.initTexture(x); } await frame(); if (live()) { u.uA.value = t[0]; u.uB.value = t[1]; p.draw(target, layer); } for (const x of t) x.dispose();
  };
  const work = async () => { for (let j; live() && (j = todo.shift());) {
    try { const [f, target, layer] = j, bits = await Promise.all([get(`tex/${f}.webp`), get(`tex/${f}_n.jpg`)]), mine = turn.then(() => put(bits, target, layer)); turn = mine.catch(() => {}); await mine; bits.forEach(b => b.close()); } catch (e) { console.debug('no photo', j[0], e); }
    if (live()) photos.left--; } };
  await Promise.all([work(), work(), work()]); p.end();
}
