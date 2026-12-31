'use strict';
// Drives the pictures of the camp that move, in Chromium: the hero's day on How it works (#dy-map), the
// rooms by kind on the Map tab (#rm-pick) the solution's route (#so-map), and the
// two moments of play on Discoveries (#ce-cv, #ng-cv). Each must draw, move
// when run and stop at its end, say what it shows, and fit a phone, and the chosen room must stay
// on the screen beside the last of its buttons. Run it after kit/scripts/build.py.
//   node games/spectrum/the-great-escape/pages-browser.js [<site>] [--chromium <path>]
const assert = require('assert'), path = require('path');
const { start, watchErrors, pageClock } = require(path.join(__dirname, '../../../kit/scripts/play_browser.js'));

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const width of [1280, 390]) {
      const page = await (await browser.newContext({ viewport: { width, height: 800 } })).newPage();
      const errors = watchErrors(page, base), clock = await pageClock(page), at = p => `${base}/spectrum/the-great-escape/${p}.html`;
      const look = sel => page.locator(sel).evaluate(c => c.toDataURL());
      const fits = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${page.url()} is wider than ${width}`);

      await page.goto(at('how-it-works'));
      await page.locator('#dy-map').scrollIntoViewIfNeeded();
      await clock.hold();
      const tick = () => page.locator('#dy-tick').evaluate(e => +e.value), map = await look('#dy-map'), from = await tick();
      await page.locator('#dy-play').click();
      assert.ok(await clock.until(async () => await tick() > from + 5, 60000, page.locator('#dy-map')), 'the day does not run');
      assert.notStrictEqual(await look('#dy-map'), map, 'the hero does not move on the camp');
      await page.locator('#dy-play').click();
      const rest = await tick(); await clock.run(3000);
      assert.strictEqual(await tick(), rest, 'the day runs on after Stop');
      await fits();

      await page.goto(at('levels'));
      const rooms = page.locator('#rm-pick button');
      assert.strictEqual(await rooms.count(), 52);
      assert.match(await page.locator('#rm-out').textContent(), /^Room 20\b/);
      const twenty = await look('#rm-cv');
      const last = rooms.last(); await last.evaluate(e => e.scrollIntoView({ block: 'end' })); await last.click();
      assert.notStrictEqual(await look('#rm-cv'), twenty, 'the room does not change');
      await clock.run(500);
      const seen = await page.evaluate(() => { const r = document.querySelector('#rm-cv').getBoundingClientRect(), t = document.querySelector('.gametabs').getBoundingClientRect(); return r.top >= t.bottom - 1 && r.bottom <= innerHeight; });
      assert.ok(seen, `at ${width} the chosen room is off the screen while its last button is on it`);
      await fits();

      await page.goto(at('solution'));
      const parts = page.locator('#so-pick button'), whole = await look('#so-map');
      assert.strictEqual(await parts.count(), 5);
      await page.locator('#so-map').scrollIntoViewIfNeeded();
      for (const k of [1, 2, 3, 4]) {
        await parts.nth(k).click();
        const a = await look('#so-map'); await clock.run(2000);
        assert.notStrictEqual(await look('#so-map'), a, `part ${k} of the route does not move`);
        await clock.run(12000); const b = await look('#so-map'); await clock.run(500);
        assert.strictEqual(await look('#so-map'), b, `part ${k} of the route never ends`);
      }
      await parts.nth(0).click();
      assert.strictEqual(await look('#so-map'), whole, 'the whole route does not come back');
      await fits();

      await page.goto(at('discoveries'));
      for (const [id, end] of [['ce', /the table stops him/], ['ng', /comes out into the camp/]]) {
        await page.locator(`#${id}-cv`).scrollIntoViewIfNeeded();
        const first = await look(`#${id}-cv`), go = page.locator(`#${id}-go`);
        await go.click(); await clock.run(18000);
        assert.notStrictEqual(await look(`#${id}-cv`), first, `#${id}-cv does not move`);
        assert.match(await page.locator(`#${id}-out`).textContent(), end);
        assert.strictEqual(await go.textContent(), 'Play it again');
      }
      await fits();
      assert.deepStrictEqual(errors, []);
      await page.close();
    }
    console.log('the hero\'s day, the rooms, the solution\'s route and the two bugs: ok at 1280 and 390');
  } finally { await stop(); }
})().catch(e => { console.error(e); process.exit(1); });
