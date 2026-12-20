'use strict';
// Drives the Carrier Command pages other than Play in Chromium, at a desktop and a phone width,
// and checks that each widget draws and answers: the tape load and the repairs on How it
// works, the language menu on Discoveries and the starts on the Map. The Play tab has its own
// checks in port/test/.
const assert = require('assert');
const { start, watchErrors } = require('../../../kit/scripts/play_browser.js');

const pixels = async (page, sel) => {
  await page.locator(sel).scrollIntoViewIfNeeded(); await page.waitForTimeout(300);
  return page.locator(sel).evaluate(cv => Array.from(cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data));
};
const lit = px => { let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] + px[i + 1] + px[i + 2] > 120) n++; return n; };

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const width of [1280, 390]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const errors = [];
      watchErrors(page, base, errors);
      const go = async p => { await page.goto(`${base}/spectrum/carrier-command/${p}`, { waitUntil: 'load' }); await page.waitForTimeout(800); };

      // How it works: the tape load comes first, and draws the 128's screen and its border stripes
      // once Load is pressed
      await go('how-it-works.html');
      assert.strictEqual(await page.locator('main section').first().getAttribute('id'), 'tape-load', 'the tape load is the first section of How it works');
      assert.strictEqual(await page.locator('#tl-cv').count(), 1, 'one tape load on How it works');
      assert.strictEqual(await page.locator('#tl-snd').getAttribute('aria-pressed'), 'false', 'the tape load\'s sound starts off');
      await page.locator('#tl-go').click();
      await page.waitForTimeout(3000);
      assert(lit(await pixels(page, '#tl-cv')) > 2000, `the tape load draws the screen (${width} px)`);

      // How it works: the repairs start damaged, and one repair names the system it mended
      await page.locator('#cc-rep-one').click();
      assert.match(await page.locator('#cc-rep-stat').textContent(), /^Repair 1, about/, 'one repair is made');
      assert.match(await page.locator('#cc-rep-order').textContent(), /^The repair so far: /, 'the order of the repairs shows');

      // Discoveries: the language menu, then a question for each language
      await go('discoveries.html');
      const menu = lit(await pixels(page, '#cc-lang-screen'));
      assert(menu > 500, 'the menu draws');
      await page.keyboard.press('2');
      await page.waitForTimeout(200);
      assert(lit(await pixels(page, '#cc-lang-screen')) > 500, 'the French question draws');

      // Map: each start colours the islands, names both carriers' starts and fills the table's column
      await go('levels.html');
      assert.match(await page.locator('#cc-map-cap').textContent(), /Vulcan, and the Omega beside Nemesis/);
      await page.locator('#cc-games button[data-g="13"]').click();
      assert.match(await page.locator('#cc-map-cap').textContent(), /beside Vattland, island 14, and the Omega beside Fulcrum or Outcrop/);
      assert.strictEqual(await page.locator('#cc-isl thead th:last-child').textContent(), 'Action game, 13');
      assert.strictEqual(await page.locator('#cc-isl tbody tr:nth-child(14) td:last-child').textContent(), 'yours');
      assert.strictEqual(await page.locator('#cc-isl tbody tr:nth-child(15) td:last-child').textContent(), 'the enemy\'s');

      await go('graphics.html');
      assert(lit(await pixels(page, '#cc-pic')) > 5000, 'the loading picture draws');

      assert.deepStrictEqual(errors, [], `no errors at ${width} px`);
      await page.close();
    }
    console.log('ok: the tape load first on How it works, the repairs, the language menu, the Map\'s starts and the loading picture at 1280 and 390 px');
  } finally { await stop(); }
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
