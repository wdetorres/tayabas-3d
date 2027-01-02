// Can everybody use it? In every window and layer: names for a screen reader, controls of 44 px, nothing cut off or lying under something else, contrast of the words in windows, also with text twice as large.
//   PLAYWRIGHT=path/to/playwright-core node tools/check_access.cjs url=http://localhost:8137 size=360x740 text=2 shots=dir only=menu,settings
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright-core'), A = Object.fromEntries(process.argv.slice(2).map(a => a.split(/=(.*)/s).slice(0, 2))), [W, H] = (A.size || '360x740').split('x').map(Number), touch = A.touch !== '0';
(async () => {
  const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=metal'] }), p = await (await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' })).newPage(); let bad = 0;
  try {
    await p.goto((A.url || 'http://localhost:8137') + '/?q=low'); await p.locator('#door-street').waitFor({ timeout: 40000 });
    const check = async name => {
      if (A.only && !A.only.split(',').includes(name)) return;
      if (name !== 'welcome') await p.evaluate(async n => (await import('/tools/check_nav.js')).state(n), name); await p.waitForTimeout(250);
      const out = await p.evaluate(big => {
        const top = [...document.querySelectorAll('dialog[open]')].pop() || document.body, seen = e => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && e.getClientRects().length, out = [], say = e => (e.id ? '#' + e.id : e.className ? '.' + e.className : e.tagName) + ' "' + (e.textContent.trim() || e.getAttribute('aria-label') || '').slice(0, 24) + '"';
        const words = [...top.querySelectorAll('*')].filter(e => seen(e) && !e.closest('svg,canvas,#labels') && e.clientWidth !== 1 && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()));
        if (big > 1) for (const [e, s] of words.filter(e => getComputedStyle(e).textSizeAdjust !== '100%').map(e => [e, parseFloat(getComputedStyle(e).fontSize)])) e.style.fontSize = s * big + 'px'; dispatchEvent(new Event('resize'));
        const lum = c => { const [r, g, b] = c.match(/[\d.]+/g).map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
        for (const e of top.querySelectorAll('button,a[href],input,textarea,select,summary,[tabindex="0"],[role=option]')) {
          if (!seen(e) || e.closest('[aria-hidden=true]') && !e.closest('#pads') || e.id === 'wrong-site' || top === document.body && e.closest('[inert]')) continue; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(), t = getComputedStyle(e);
          const name = e.getAttribute('aria-label') || e.labels?.[0]?.textContent || document.getElementById(e.getAttribute('aria-labelledby'))?.textContent || e.textContent.trim(); if (!name) out.push('no name ' + say(e));
          if (Math.min(r.width, r.height) < 43.5 && t.display !== 'inline') out.push(`small ${say(e)} ${Math.round(r.width)}x${Math.round(r.height)}`);
          if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 && r.bottom < 40 || r.bottom > innerHeight + 1 && r.height < innerHeight) out.push(`outside ${say(e)} ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`);
          else { const x = r.left + r.width / 2, y = Math.min(innerHeight - 2, Math.max(1, r.top + Math.min(r.height / 2, 30))), h = document.elementFromPoint(x, y); if (h && h !== e && !e.contains(h) && !h.contains(e) && !h.closest('#card-walk') && e.tagName !== 'CANVAS') out.push(`covered ${say(e)} by ${say(h)}`); }
        }
        for (const e of words) { if (!e.isConnected || !seen(e)) continue; const t = getComputedStyle(e), r = e.getBoundingClientRect(); if ((t.overflowX !== 'visible' || t.textOverflow === 'ellipsis') && e.scrollWidth > e.clientWidth + 2) out.push(`cut ${say(e)} ${e.scrollWidth}>${e.clientWidth}`); if (r.right > innerWidth + 2 || r.left < -2) if (!e.closest('.heard,#dock') && r.width > 2 && e.id !== 'wrong-site') out.push(`wide ${say(e)} ${Math.round(r.left)}..${Math.round(r.right)}`);
          let q = e, bg; for (; q; q = q.parentElement) { const c = getComputedStyle(q).backgroundColor; if (!/, 0\)|transparent/.test(c)) { bg = c; break; } } if (top !== document.body && bg && !/rgba/.test(bg + t.color)) { const [x, y] = [lum(t.color), lum(bg)].sort((a, b) => b - a), k = (x + .05) / (y + .05); if (k < 4.5) out.push(`contrast ${say(e)} ${k.toFixed(1)}`); } }
        return [...new Set(out)];
      }, +A.text || 1);
      if (A.shots) await p.screenshot({ path: `${A.shots}/${name}-${W}-${A.text || 1}.png` }); bad += out.length; console.log(name, out.length ? '\n  ' + out.join('\n  ') : 'ok');
      await p.evaluate(() => document.querySelectorAll('[style*="font-size"]').forEach(e => e.style.fontSize = ''));
    };
    await check('welcome');
    if (A.only !== 'welcome') {
      await p.locator('#door-map').click();
      await p.locator('#welcome').waitFor({ state: 'detached', timeout: 40000 });
      const names = await p.evaluate(async () => Object.keys((await import('/tools/check_nav.js')).STATES));
      for (const name of names) await check(name);
    }
  } finally { await b.close(); } console.log(bad ? `${bad} to look at` : 'ok');
})().catch(e => { console.error(e.message); process.exit(1); });
