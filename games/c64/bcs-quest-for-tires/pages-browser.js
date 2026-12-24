'use strict';
// Opens the tabs of B.C.'s Quest for Tires in Chromium, wide and narrow, brings each widget into view,
// and checks that it drew and that its controls do what their labels say: Thor clears a rock by
// himself and crashes when he is left alone, the quickest crossing gets over both rivers and a hop too
// many does not, the six games part at the first jump, the bird stops out of reach on level 3, a row lights its band of the picture, the map
// travels, and the ending runs.
const assert = require('assert');
const { start, watchErrors, pageClock } = require('../../../kit/scripts/play_browser.js');
const PAGES = {
  'index.html': ['.qft-shots img', '.qft-tab tr'], 'controls.html': ['.qft-tab tr', '.qft-one'],
  'how-it-works.html': ['canvas#qft-ride', '.qft-num tbody tr', 'canvas#qft-bank', 'canvas#qft-times', 'canvas#qft-bird'],
  'discoveries.html': ['canvas#qft-road', '.qft-one'], 'levels.html': ['canvas#qft-map', 'canvas#qft-profile', '.qft-scenes canvas', 'canvas#qft-end'],
  'graphics.html': ['.qft-cast canvas', 'canvas#qft-frame', 'canvas#qft-set1', 'canvas#qft-set2'], 'music.html': ['#qft-player button'],
};
(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const width of [1100, 390]) for (const [file, wants] of Object.entries(PAGES)) {
      const page = await browser.newPage({ viewport: { width, height: 900 } }), errors = []; watchErrors(page, base, errors);
      const clock = await pageClock(page);
      await page.goto(`${base}/c64/bcs-quest-for-tires/${file}`, { waitUntil: 'load' });
      const text = (id) => page.locator(id).textContent(), picture = (id) => page.locator(id).evaluate((c) => c.toDataURL());
      const drew = (loc) => loc.evaluate((c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, s = new Set(); for (let i = 0; i < d.length; i += 4) s.add(d[i] << 16 | d[i + 1] << 8 | d[i + 2]); return s.size > 2; });
      for (const sel of wants) {
        const loc = page.locator(sel).first(); await loc.waitFor(); await loc.scrollIntoViewIfNeeded();
        if (sel.startsWith('canvas') || sel.endsWith('canvas')) { let ok = false; for (let i = 0; i < 80 && !ok; i++) { ok = await drew(loc); if (!ok) await page.waitForTimeout(250); } assert.ok(ok, `${file}: ${sel} did not draw`); }
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${file} is wider than the window at ${width}`);
      if (file === 'how-it-works.html') {
        const ride = page.locator('#qft-ride'), bank = page.locator('#qft-bank');
        await ride.scrollIntoViewIfNeeded(); await clock.hold();
        assert.ok(await clock.until(async () => /It scored 10/.test(await text('#qft-ridesay')), 12000, ride), 'he does not clear a rock');
        await page.uncheck('#qft-auto'); assert.ok(await clock.until(async () => /^He rode into|too late|too soon/.test(await text('#qft-ridesay')), 12000, ride), 'he does not crash');
        await page.selectOption('#qft-level', { value: '3' }); assert.strictEqual(await text('#qft-speedv'), '40');
        await bank.scrollIntoViewIfNeeded();
        for (const [w, s] of [['0', '2.2'], ['1', '3.2']]) { await page.selectOption('#qft-which', w); assert.ok(await clock.until(async () => (await text('#qft-banksay')).includes(`Across in ${s} seconds`), 8000, bank), `river ${w} is not crossed`); }
        await page.selectOption('#qft-which', '0'); await page.click('#qft-again');
        assert.match(await text('#qft-banksay'), /on the bank/);
        await page.click('#qft-right'); assert.ok(await clock.until(async () => /dived/.test(await text('#qft-banksay')), 6000, bank), 'the turtle does not dive under him');
      }
      if (file === 'how-it-works.html') {
        const bird = page.locator('#qft-bird'); await bird.scrollIntoViewIfNeeded(); await page.selectOption('#qft-blevel', { value: '2' });
        assert.ok(await clock.until(async () => /cannot reach/.test(await text('#qft-birdsay')), 8000, bird), 'the bird does not stop out of reach');
        await page.locator('#qft-fast').dispatchEvent('pointerdown'); assert.ok(await clock.until(async () => /to the left/.test(await text('#qft-birdsay')), 4000, bird), 'speeding up does not bring it back'); await page.locator('#qft-fast').dispatchEvent('pointerup');
      }
      if (file === 'discoveries.html') {
        const part = (from, to) => page.locator('#qft-road').evaluate((c, [a, z]) => Array.from(c.getContext('2d').getImageData(a, 0, z - a, c.height).data).join(), [from, to]);
        const a = await part(0, 31 * 8), z = await part(32 * 8, 76 * 8); await page.click('#qft-deal');
        assert.strictEqual(await part(0, 31 * 8), a, 'the games differ before the first jump'); assert.notStrictEqual(await part(32 * 8, 76 * 8), z, 'the games are the same after it');
        await page.selectOption('#qft-mode', 'crash'); assert.notStrictEqual(await part(0, 31 * 8), a, 'a crash leaves the road as it was');
      }
      if (file === 'levels.html') {
        await page.locator('[data-to]').nth(2).click(); assert.strictEqual(await text('#qft-where'), 'The forest'); await page.click('#qft-go');
        await page.locator('#qft-at').evaluate((e) => { e.value = 16470; e.dispatchEvent(new Event('input')); }); assert.strictEqual(await text('#qft-where'), 'The second river');
      }
      if (file === 'graphics.html') { const p = await picture('#qft-frame'); await page.locator('#qft-splits tbody tr').nth(6).click(); assert.notStrictEqual(await picture('#qft-frame'), p); await page.click('#qft-whole'); assert.strictEqual(await picture('#qft-frame'), p); }
      assert.deepStrictEqual(errors, [], `${file}: errors at width ${width}`); await page.close();
    }
    console.log("OK - every tab of B.C.'s Quest for Tires draws and its controls do what they say, wide and narrow");
  } finally { await stop(); }
})().catch((e) => { console.error(e.message); process.exit(1); });
