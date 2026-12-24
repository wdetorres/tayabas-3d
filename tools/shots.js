// Runs inside the page. Puts the camera at a fixed view, waits until everything near it is built,
// draws one frame and measures it. Used by tools/shot.mjs.
const deg = Math.PI / 180;
export const VIEWS = {
  street: { drive: [57, -127, 3.77], sun: [38.6, 136] },
  basilica: { drive: [13, 7, 0], eye: [13, 7, 1.65], look: [-36, -28, 12], fov: 50, sun: [40.8, 71] },
  rural: { drive: [3986, 1965, 4.71], sun: [16.1, 240] },
  river: { drive: [2714, 1413, 0], eye: [2714, 1413, 1.65], lookAt: [2755, 94, 1384], fov: 45, day: 'overcast' },
  banahaw: { drive: [3077, 1584, 294 * deg], sun: [18, 290.5] },
  town: { map: { x: 0, z: 0, d: 650, el: 32 * deg, from: 160 * deg }, sun: [36.1, 255.8] },
  city: { map: { x: 2300, z: 1300, d: 25500, el: 42 * deg, from: 160 * deg } },
  baguio: { drive: [-387, 611, 0] }, calumpang: { drive: [-3566, 5248, 0] }, forest: { drive: [4496, 4158, 0] }, paddy: { drive: [4883, -3598, 0] },
  plaza: { drive: [57, -127, 3.77] }, night: { drive: [57, -127, 3.77], day: 'night' }, rain: { drive: [57, -127, 3.77], day: 'rain' },
};
const frame = () => new Promise(r => requestAnimationFrame(r)), wait = ms => new Promise(r => setTimeout(r, ms));
const main = await import('../js/main.js'), drive = await import('../js/drive.js'), W = await import('../js/world.js');
export async function ready() { for (let i = 0; i < 400; i++) { const m = main.inside(); if (m.renderer && m.controls && !document.getElementById('loader')) return true; await wait(150); } throw new Error('the map did not finish loading'); }
export async function go(name, opt = {}) {
  await ready(); const v = typeof name === 'string' ? VIEWS[name] : name, m = main.inside();
  if (m.day) { m.day(opt.day || v.day || 'afternoon'); if (v.sun && !opt.day) m.day({ el: v.sun[0], az: v.sun[1] }); }
  if (v.drive) { const [x, z, h] = v.drive; if (document.getElementById('map-ui').hidden) drive.place(x, z, h); else m.startDrive(x, z, null, h); drive.view.mode = opt.cam || 0; drive.view.fresh = true; }
  else { if (!document.getElementById('drive-ui').hidden) m.leaveDrive(); m.setPose(v.map); m.controls.update(); }
  let calm = 0; const t0 = performance.now(); while (calm < 40 && performance.now() - t0 < 25000) { await frame(); m.controls.dispatchEvent({ type: 'change' }); calm = performance.now() - t0 < 1500 || (m.busy && m.busy()) ? 0 : calm + 1; }
  document.getElementById('labels').style.visibility = opt.ui ? '' : 'hidden'; for (const id of ['drive-ui', 'map-ui']) document.getElementById(id).style.visibility = opt.ui ? '' : 'hidden';
  m.still = null; if (v.eye) { const [x, z, up] = v.eye, y = W.height(x, z) + up, L = v.lookAt || [v.look[0], y - up + v.look[2], v.look[1]]; m.hold({ p: [x, y, z], look: L, fov: v.fov }); } else if (m.hold) m.hold(null);
  for (let i = 0; i < 4; i++) { m.controls.dispatchEvent({ type: 'change' }); await frame(); }
  return true;
}
// brightness spread of the last frame and the cost of drawing it again and again
export async function measure(n = 60) {
  const m = main.inside(), r = m.renderer, gl = r.getContext(), px = new Uint8Array(4), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, draw = m.draw || (() => r.render(m.scene, m.camera));
  r.info.autoReset = false; r.info.reset(); draw(); const calls = r.info.render.calls, tris = r.info.render.triangles; r.info.autoReset = true;
  const a = new Uint8Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a); const L = []; for (let i = 0; i < a.length; i += 4 * 37) L.push(.2126 * a[i] + .7152 * a[i + 1] + .0722 * a[i + 2]); L.sort((p, q) => p - q); const pc = q => Math.round(L[Math.floor(q * (L.length - 1))]);
  const sync = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }; draw(); sync(); let js = 0; const t = performance.now(); for (let i = 0; i < n; i++) { const s = performance.now(); draw(); js += performance.now() - s; }
  sync(); const all = (performance.now() - t) / n;   // the queue is drained once, so this is throughput
  return { size: `${w}x${h}`, ms: +all.toFixed(2), js: +(js / n).toFixed(2), calls, mtris: +(tris / 1e6).toFixed(2), p5: pc(.05), p50: pc(.5), p95: pc(.95), textures: r.info.memory.textures, geometries: r.info.memory.geometries, programs: r.info.programs.length };
}
