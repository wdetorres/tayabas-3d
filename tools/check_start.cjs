// PLAYWRIGHT=path/to/playwright-core node tools/check_start.cjs [url]
// A fresh link must be safe to open even when the browser struggles with WebGL.
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright-core');
const assert = require('node:assert/strict');
const url = process.argv[2] || 'http://localhost:8137/';

async function check(browser, entry, phone = false) {
  const page = await browser.newPage({
    viewport: phone ? { width: 360, height: 740 } : { width: 1366, height: 768 },
    hasTouch: phone, isMobile: phone, reducedMotion: 'reduce'
  });
  try {
    const errors = [], assets = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', r => {
      if (/\/(js\/|data\/(?!load-)|tex\/|three@)/.test(r.url())) assets.push(r.url());
    });
    await page.addInitScript(() => {
      window.glCalls = 0;
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        if (type.includes('webgl')) window.glCalls++;
        return get.call(this, type, ...args);
      };
    });
    await page.goto(url, { waitUntil: 'networkidle' });
    assert.equal(await page.evaluate(() => window.glCalls), 0, 'WebGL started before a choice');
    assert.deepEqual(assets, [], 'game files downloaded before a choice');
    const light = page.getByRole('checkbox', { name: 'Light graphics' });
    if (!phone) assert(await light.isChecked(), 'desktop should start with Light selected');
    if (entry === 'map') await light.uncheck();
    if (entry === 'tour') await light.check();
    await page.locator('#door-' + entry).click();
    await page.locator('#welcome').waitFor({ state: 'detached', timeout: 60000 });
    await page.locator(({ street: '#mini-open', map: '#find-open', tour: '#card-title' })[entry]).waitFor();
    const result = await page.evaluate(async () => {
      const { Q } = await import('./js/light.js');
      return { light: !Q.smooth, gl: window.glCalls, drawn: document.querySelector('#view').width > 0 };
    });
    assert(result.gl && result.drawn);
    assert.equal(result.light, entry !== 'map');
    assert.deepEqual(errors, []);
    console.log('ok', entry, phone ? 'phone' : 'desktop', result);
  } finally { await page.close(); }
}

// Even Light froze other tabs under SwiftShader. Stop before drawing the city.
async function software() {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader'] });
  try {
    const page = await browser.newPage();
    await page.goto(url);
    await page.locator('#door-street').click();
    await page.locator('#retry:visible, #mini-open:visible').first().waitFor({ timeout: 65000 });
    assert(await page.locator('#retry').isVisible(), 'started drawing with software graphics');
    assert.match(await page.locator('#load-text').innerText(), /hardware acceleration/i);
    console.log('ok, software rendering stopped before the city');
  } finally { await browser.close(); }
}

(async () => {
  await software();
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=metal'] });
  try {
    await check(browser, 'street');
    await check(browser, 'map', true);
    await check(browser, 'tour');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
