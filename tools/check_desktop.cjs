// PLAYWRIGHT=path/to/playwright-core node tools/check_desktop.cjs [url]
// Both desktop presets must use prepared surfaces and sky, even when changing the time.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright-core');
const url = process.argv[2] || 'http://localhost:8137/';

async function desktop(browser, light) {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
  await page.addInitScript(() => {
    window.generation = [];
    window.contexts = new Set();
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      const context = get.call(this, type, ...args);
      if (type === 'webgl2' && context) window.contexts.add(context);
      return context;
    };
    const gl = WebGL2RenderingContext.prototype, source = gl.shaderSource;
    gl.shaderSource = function (s, code) {
      for (const [name, pattern] of [['clouds', /\bdens\(vec3/], ['masonry', /\bblk\(vec2/], ['ground', /\bpcg\(uvec4/]]) {
        if (pattern.test(code)) window.generation.push(name);
      }
      return source.call(this, s, code);
    };
  });
  try {
    const link = new URL(url);
    if (light) link.searchParams.set('debug', '1');
    await page.goto(link.href);
    await page.locator('#light-graphics').setChecked(light);
    await page.locator('#door-street').click();
    await page.locator('#mini-open').waitFor({ timeout: 60000 });
    const firstView = await page.evaluate(async () => (await import('./js/ground.js')).U.uMap.value);
    assert.equal(firstView, 0, 'started by drawing the aerial map');
    if (light) {
      await page.waitForFunction(() => document.getElementById('start-report')?.textContent.includes('5–8 s'), null, { timeout: 12000 });
      await page.locator('#menu-open').click();
      await page.locator('#settings-open').click();
      const report = page.locator('#start-report');
      assert(await report.isVisible());
      assert.match(await report.innerText(), /Light.*[0-9]+ fps.*[0-9]+ fps/s);
      console.log(await report.innerText());
    } else assert.equal(await page.locator('#start-report').isVisible(), false);
    await page.evaluate(async () => {
      const { day, skyBusy } = await import('./js/light.js');
      const frame = () => new Promise(requestAnimationFrame);
      for (const hour of ['night', 'overcast', 'afternoon']) {
        day(hour);
        do { await frame(); } while (skyBusy());
      }
    });
    assert.deepEqual(await page.evaluate(() => window.generation), [], 'compiled the expensive texture generators');
    assert.equal(await page.evaluate(() => window.contexts.size), 1, 'opened a second graphics context');
    assert.deepEqual(errors, []);
    await page.reload();
    await page.locator('#door-street').waitFor();
    assert.equal(await page.locator('#last-load').isVisible(), false, 'finished startup left an interruption notice');
    console.log('ok', light ? 'light' : 'automatic', 'street and weather');
  } finally { await page.close(); }
}

async function interrupted(browser) {
  const page = await browser.newPage();
  try {
    await page.goto(url);
    await page.route('**/js/main.js*', route => route.abort());
    await page.locator('#door-street').click();
    await page.locator('#retry').waitFor({ timeout: 10000 });
    await page.reload();
    await page.locator('#last-load').waitFor({ timeout: 3000 });
    assert.match(await page.locator('#last-load').textContent(), /game files/i);
    assert(await page.locator('#door-street').isVisible());
    console.log('ok, a stopped load shows the last stage without restarting');
  } finally { await page.close(); }
}

(async () => {
  const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=metal'] });
  try { await desktop(b, true); await desktop(b, false); await interrupted(b); }
  finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
