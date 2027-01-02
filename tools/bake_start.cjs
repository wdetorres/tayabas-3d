// Render the game's own procedural materials once for desktops. Use new filenames
// when publishing replacements, as tex/ has a long cache lifetime.
// PLAYWRIGHT=path/to/playwright-core node tools/bake_start.cjs http://localhost:8137/ v1
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright-core');
const { writeFileSync } = require('node:fs');
const [url, version] = process.argv.slice(2);
if (!url || !/^v[0-9]+$/.test(version)) throw new Error('Give a local game URL and a version like v1');

async function bake() {
  const THREE = await import('three');
  const { makeRenderer, initLight, day, bakeSky, SKY_HOURS, Q } = await import('./js/light.js');
  const { drawMasonry } = await import('./js/masonry.js');
  const { makeSurfaces } = await import('./js/surfaces.js');
  Object.assign(Q, { low: true, smooth: false, sky: [1024, 256] });
  const renderer = makeRenderer(document.createElement('canvas')), gl = renderer.getContext();
  initLight(new THREE.Scene(), new THREE.PerspectiveCamera());
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  const ctx = canvas.getContext('2d', { alpha: false });
  function tile(x, y, w, h, pixel) {
    const bits = ctx.createImageData(w, h);
    for (let i = 0; i < w * h; i++) {
      const [r, g, b] = pixel(i);
      bits.data.set([r, g, b, 255], i * 4);
    }
    ctx.putImageData(bits, x, y);
  }
  const save = quality => canvas.toDataURL('image/webp', quality).split(',')[1];
  // One row per sky. Store square-root RGB and transmittance side by side.
  const hours = SKY_HOURS;
  canvas.height = hours.length * 256;
  for (const [row, hour] of hours.entries()) {
    day(hour);
    const target = bakeSky(), bits = new Uint16Array(1024 * 256 * 4);
    renderer.readRenderTargetPixels(target, 0, 0, 1024, 256, bits);
    const get = i => THREE.DataUtils.fromHalfFloat(bits[i]);
    tile(0, row * 256, 1024, 256, i => [0, 1, 2].map(k => Math.sqrt(get(i * 4 + k) / 4) * 255));
    tile(1024, row * 256, 1024, 256, i => Array(3).fill(get(i * 4 + 3) * 255));
  }
  const sky = save(.89);
  // Four independent channels for the stonework, including height and wear.
  canvas.height = 512 * 3;
  for (const [row, target] of drawMasonry(renderer).entries()) {
    const bits = new Uint8Array(512 * 512 * 4);
    renderer.readRenderTargetPixels(target, 0, 0, 512, 512, bits);
    for (let k = 0; k < 4; k++) tile(k * 512, row * 512, 512, 512, i => Array(3).fill(bits[i * 4 + k]));
  }
  const stone = save(.86);
  // For every ground layer store colour, then XY slope and height, like the photos.
  const ground = makeSurfaces(renderer), n = ground.width / 2;  // the first mip keeps the fine detail averaged
  canvas.width = 4 * n;
  canvas.height = 6 * n;
  const framebuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, framebuffer);
  function layer(texture, i) {
    const handle = renderer.properties.get(texture).__webglTexture;
    gl.framebufferTextureLayer(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, handle, 1, i);
    if (gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Incomplete ground layer');
    const pixels = new Uint8Array(n * n * 4);
    gl.readPixels(0, 0, n, n, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    if (gl.getError()) throw new Error('Cannot read surface pixels');
    return pixels;
  }
  for (let i = 0; i < 11; i++) {
    const col = layer(ground.textures[0], i), slope = layer(ground.textures[1], i);
    const x = i % 2 * 2 * n, y = (i >> 1) * n;
    tile(x, y, n, n, j => col.subarray(j * 4, j * 4 + 3));
    tile(x + n, y, n, n, j => [slope[j * 4], slope[j * 4 + 1], col[j * 4 + 3]]);
  }
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
  gl.deleteFramebuffer(framebuffer);
  renderer.dispose();
  return { sky, stone, ground: save(.92) };
}
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=metal'] });
  try {
    const page = await browser.newPage();
    page.on('console', m => { if (m.type() === 'error') console.error(m.text().slice(0, 400)); });
    await page.goto(url);
    const textures = await page.evaluate(bake);
    for (const [name, data] of Object.entries(textures)) {
      const path = 'tex/' + name + '-' + version + '.webp';
      writeFileSync(path, Buffer.from(data, 'base64'), { flag: 'wx' });
      console.log(path);
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
