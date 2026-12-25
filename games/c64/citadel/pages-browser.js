'use strict';
// Opens Citadel's tabs in Chromium, wide and narrow, brings each widget into view, and checks that it
// drew and that its controls do what their labels say: the aiming rule's sentence follows the
// controls, a switch on the map darkens its forcefields, the sort ends in order, a changed block
// changes the bytes, and a guard walks into a lit forcefield and through a dark one.
const assert = require('assert');
const { start, watchErrors, pageClock } = require('../../../kit/scripts/play_browser.js');
const PAGES = {
  'index.html': ['.cit-shots img'], 'controls.html': ['.cit-tab tr'],
  'how-it-works.html': ['canvas#cit-aim', 'canvas#cit-gun', '#cit-robots tbody tr', 'canvas#cit-build', 'canvas#cit-sort'],
  'discoveries.html': ['canvas#cit-beam', 'canvas#cit-spare'], 'levels.html': ['canvas#cit-map', '#cit-table tbody tr'],
  'graphics.html': ['canvas#cit-cast', 'canvas#cit-dome', 'canvas#cit-load', '#cit-roles tbody tr', 'canvas#cit-share'], 'music.html': ['#cit-tunes button', '#cit-hums button', '#cit-sfx button'],
};
(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const width of [1100, 390]) for (const [file, wants] of Object.entries(PAGES)) {
      const page = await browser.newPage({ viewport: { width, height: 900 } }), errors = []; watchErrors(page, base, errors);
      const clock = await pageClock(page);
      await page.goto(`${base}/c64/citadel/${file}`, { waitUntil: 'load' });
      const text = (id) => page.locator(id).textContent(), picture = (id) => page.locator(id).evaluate((c) => c.toDataURL());
      for (const sel of wants) {
        const loc = page.locator(sel).first(); await loc.waitFor(); await loc.scrollIntoViewIfNeeded();
        if (sel.startsWith('canvas')) assert.ok(await loc.evaluate((c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 60) n++; return n / (d.length / 4); }) > 0.02, `${file}: ${sel} is blank at ${width}`);
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${file} is wider than the window at ${width}`);
      if (file === 'how-it-works.html') {
        assert.match(await text('#cit-aimsay'), /so it fires/);
        await page.click('[data-do=probe]'); assert.match(await text('#cit-aimsay'), /probe is out/); await page.click('[data-do=still]'); assert.match(await text('#cit-aimsay'), /standing still/);
        await page.click('#cit-haz'); assert.match(await text('#cit-aimsay'), /so it fires/);
        await page.selectOption('#cit-who', '33'); assert.match(await text('#cit-aimsay'), /does not have a gun/);
        const before = await text('#cit-bytes'), pic = await picture('#cit-build'); await page.click('#cit-bnext'); assert.notStrictEqual(await text('#cit-bytes'), before); assert.notStrictEqual(await picture('#cit-build'), pic);
        await page.click('#cit-breset'); assert.strictEqual(await text('#cit-bytes'), before);
        await page.locator('#cit-sort').scrollIntoViewIfNeeded(); await clock.hold(); await page.click('#cit-srow'); await page.click('#cit-srun');
        assert.ok(await clock.until(async () => /^Sorted, after 136 looks/.test(await text('#cit-ssay')), 40000, page.locator('#cit-sort')), 'the sort of one row does not finish');
      }
      if (file === 'levels.html') {
        const at = await page.evaluate(async () => { const G = await C64.load('listing.json'), t = CIT.traps(G.ram, 0).find((q) => q.type === 7), r = document.getElementById('cit-map').getBoundingClientRect(); return { x: (t.x * 8 + 16) * r.width / 1024, y: (t.y * 8 + 16) * r.height / 512 }; });
        await page.locator('#cit-map').click({ position: at }); assert.match(await text('#cit-info'), /Switch: it works .* now off/); await page.locator('#cit-map').click({ position: at }); assert.match(await text('#cit-info'), /now on/);
        await page.selectOption('#cit-deal', '3'); assert.match(await text('#cit-info'), /hatches and .* floor guns/);
        await page.click('#cit-next'); assert.strictEqual(await page.locator('#cit-level').inputValue(), '1');
      }
      if (file === 'discoveries.html') {
        await page.locator('#cit-beam').scrollIntoViewIfNeeded(); await clock.hold(); await page.click('#cit-again');
        assert.ok(await clock.until(async () => /walked into the forcefield/.test(await text('#cit-beamsay')), 8000, page.locator('#cit-beam')), 'the guard does not meet the forcefield');
        await page.click('#cit-lit'); assert.ok(await clock.until(async () => /rams it/.test(await text('#cit-beamsay')), 12000, page.locator('#cit-beam')), 'the guard does not get through');
      }
      if (file === 'graphics.html') { await page.click('#cit-domes button:nth-child(5)'); assert.match(await text('#cit-domesay'), /S for switch/); }
      assert.deepStrictEqual(errors, [], `${file}: errors at width ${width}`); await page.close();
    }
    console.log('OK - every Citadel tab draws and its controls do what they say, wide and narrow');
  } finally { await stop(); }
})().catch((e) => { console.error(e.message); process.exit(1); });
