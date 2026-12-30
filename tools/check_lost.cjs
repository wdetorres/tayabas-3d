// The browser takes the 3D picture away: the map must come back by itself, at the same place and lighter; the second time it must say so, also after the message is closed.
//   PLAYWRIGHT=path/to/playwright-core node tools/check_lost.cjs [http://localhost:8137]
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright-core'), url = process.argv[2] || 'http://localhost:8137';
(async () => {
  const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=metal'] }), p = await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage(), ok = (v, why) => { if (!v) throw new Error(why); };
  const lose = () => p.evaluate(() => document.getElementById('view').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()), state = () => p.evaluate(async () => { const { car } = await import('/js/drive.js'); return { x: car.x, z: car.z, light: sessionStorage.getItem('light'), street: document.body.dataset.layer }; });
  try {
    await p.goto(url); await p.locator('#door-map').tap({ timeout: 40000 }); await p.locator('#to-street').tap(); await p.waitForTimeout(1500); const was = await state();
    await Promise.all([p.waitForEvent('load', { timeout: 9000 }), lose()]); await p.waitForFunction(() => document.body.dataset.layer === 'street' && !document.getElementById('loader'), null, { timeout: 30000 }); await p.waitForTimeout(500);
    const is = await state(); ok(is.light === '2', 'not the lighter version'); ok(Math.hypot(is.x - was.x, is.z - was.z) < 8, `came back somewhere else ${JSON.stringify([was, is])}`);
    await lose(); await p.locator('#lost').waitFor({ state: 'visible', timeout: 6000 }); await p.keyboard.press('Escape'); await p.locator('#lost').waitFor({ state: 'hidden' }); await p.locator('#lost').waitFor({ state: 'visible', timeout: 6000 });
    await Promise.all([p.waitForEvent('load', { timeout: 9000 }), p.locator('#lost-again').tap()]); console.log('ok, came back by itself at the same place');
  } finally { await b.close(); }
})().catch(e => { console.error(e.message); process.exit(1); });
