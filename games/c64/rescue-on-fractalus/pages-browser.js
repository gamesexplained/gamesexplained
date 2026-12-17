'use strict';
// Drives Rescue on Fractalus's pages in Chromium and checks what each widget shows, wide and narrow.
// How it works: the landscape map opens on seed $100E with the numbers the game's own routine gives
// it (test_landscape.js holds the port to the routine): 141 valley points, 8 digs over the side
// edge, two networks of valleys on the map as flown, no plain; level 1 lowers points into a plain;
// Watch it dig starts from an empty map and digs; New mission changes the seed. The levels table has
// its 13 rows, level 99 with 20 pilots. The Overview and Discoveries load their pictures. No errors.
const assert = require('assert');
const { start, watchErrors } = require('../../../kit/scripts/play_browser.js');

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const width of [1100, 380]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const errors = [];
      watchErrors(page, base, errors);
      await page.goto(`${base}/c64/rescue-on-fractalus/how-it-works.html`, { waitUntil: 'load' });
      const map = page.locator('#rf-map');
      await map.scrollIntoViewIfNeeded();
      const data = () => map.evaluate((cv) => Object.assign({}, cv.dataset));
      let d = await data();
      assert.deepStrictEqual([d.seed, d.valley, d.edges, d.networks, d.flat], ['4110', '141', '8', '2', '0'], 'seed $100E as the game makes it');
      const painted = await map.evaluate((cv) => { const p = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 3; i < p.length; i += 4) if (p[i]) n++; return n; });
      assert(painted > 100000, 'the map is drawn');
      await page.selectOption('#rf-level', '1');
      d = await data();
      assert(+d.flat > 0, 'level 1 lowers high points into a plain');
      assert.equal(d.seed, '4110', 'the level keeps the seed');
      await page.click('#rf-play');
      await page.waitForTimeout(400);
      d = await data();
      assert(+d.step > 0 && +d.step < 150, `Watch it dig is part way through (step ${d.step})`);
      await page.click('#rf-play');
      await page.click('#rf-new');
      d = await data();
      assert.notEqual(d.seed, '4110', 'New mission picks another seed');
      const rows = await page.locator('#rf-levels tbody tr').count();
      assert.equal(rows, 13, 'the levels table has 13 rows');
      const last = await page.locator('#rf-levels tbody tr[data-level="99"] td').nth(1).textContent();
      assert.equal(last.trim(), '20', 'level 99 has 20 pilots to rescue');
      for (const p of ['index.html', 'discoveries.html', 'how-it-works.html']) {
        await page.goto(`${base}/c64/rescue-on-fractalus/${p}`, { waitUntil: 'load' });
        for (const img of await page.locator('main img').all()) {
          await img.scrollIntoViewIfNeeded();
          const ok = await img.evaluate((el) => el.complete && el.naturalWidth > 0);
          assert(ok, `${p}: a picture loads`);
        }
      }
      assert.deepStrictEqual(errors, [], `console errors at width ${width}`);
      await page.close();
    }
    console.log('OK - the landscape map, the levels table and the pictures, wide and narrow');
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
