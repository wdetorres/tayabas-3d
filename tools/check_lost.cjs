// The browser takes the 3D picture away: the map must come back by itself, at the same place and lighter; the second time it must say so, also after the message is closed.
//   PLAYWRIGHT=path/to/playwright-core node tools/check_lost.cjs [http://localhost:8137]
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright-core'), url = process.argv[2] || 'http://localhost:8137';
(async () => {
  const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=metal'] }), p = await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage(), ok = (v, why) => { if (!v) throw new Error(why); };
  const lose = () => p.evaluate(() => document.getElementById('view').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()), state = () => p.evaluate(async () => { const { car } = await import('/js/drive.js'); const m = (await import('/js/main.js')).inside(); return { trip: m.pasada.now?.is, to: m.goal?.p?.id, driver: m.ferry, x: car.x, z: car.z, light: sessionStorage.getItem('light'), street: document.body.dataset.layer }; });
  try {
    await p.goto(url); await p.locator('#door-street').tap({ timeout: 40000 });
    await p.locator('#act').tap();
    await p.locator('#fare:not([hidden])').waitFor({ timeout: 30000 });
    const was = await state(); ok(was.driver && was.to === 'basilica', 'first driver missing ' + JSON.stringify(was));
    // A connection failure during the automatic reboot must not consume the trip.
    await p.route('**/data/terrain.bin*', r => r.abort());
    await Promise.all([p.waitForEvent('load', { timeout: 20000 }), lose()]);
    await p.locator('#retry:visible').waitFor();
    await p.unroute('**/data/terrain.bin*');
    await p.locator('#retry').tap();
    await p.waitForFunction(() => document.body.dataset.layer === 'street' && !document.getElementById('loader'), null, { timeout: 30000 }); await p.waitForTimeout(500);
    const is = await state(); ok(is.trip === 'ride' && is.to === was.to && is.driver, `lost passenger or driver ${JSON.stringify([was, is])}`); ok(is.light === '2', 'not the lighter version'); ok(Math.hypot(is.x - was.x, is.z - was.z) < 8, `came back somewhere else ${JSON.stringify([was, is])}`);
    await lose(); await p.locator('#lost').waitFor({ state: 'visible', timeout: 6000 }); await p.keyboard.press('Escape'); await p.locator('#lost').waitFor({ state: 'hidden' }); await p.locator('#lost').waitFor({ state: 'visible', timeout: 6000 });
    await Promise.all([p.waitForEvent('load', { timeout: 20000 }), p.locator('#lost-again').tap()]); 
    // A light version without signal: no reload into an error page; it opens again when the signal is back.
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), o = await c.newPage(); await o.goto(url + (url.endsWith('/') ? '' : '/') + '?q=light'); await o.locator('#door-street').tap({ timeout: 40000 }); await o.locator('#mini-open').waitFor({ timeout: 40000 }); await o.waitForTimeout(1500); await c.setOffline(true);
    const drop = () => o.evaluate(async () => { const x = document.getElementById('view').getContext('webgl2').getExtension('WEBGL_lose_context'); x.loseContext(); await new Promise(r => setTimeout(r, 300)); x.restoreContext(); });
    await drop(); await o.locator('#lost').waitFor({ state: 'visible', timeout: 9000 }); await o.locator('#lost-again').tap(); await o.waitForTimeout(1000); ok(await o.locator('#lost').isVisible(), 'without signal the message goes away');
    await Promise.all([o.waitForEvent('load', { timeout: 20000 }), c.setOffline(false)]); await o.waitForFunction(() => document.body.dataset.layer === 'street' && !document.getElementById('loader'), null, { timeout: 40000 });
    console.log('ok, came back by itself at the same place, and waited for the signal');
  } finally { await b.close(); }
})().catch(e => { console.error(e.message); process.exit(1); });
