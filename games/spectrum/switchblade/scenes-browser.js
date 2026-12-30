'use strict';
// Switchblade's How it works tab: the three moves and the four guardians' fights run while they are
// on the screen, and the button, held and let go, strikes the blow its meter gives.
// node games/spectrum/switchblade/test_scenes.js holds what the scenes play; this holds the page.
const assert = require('assert');
const { start, watchErrors, pageClock } = require('../../../kit/scripts/play_browser.js');

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  let failed = false;
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
    const errors = watchErrors(page, base), clock = await pageClock(page);
    await page.goto(`${base}/spectrum/switchblade/how-it-works.html`, { waitUntil: 'load' });
    await page.locator('#sb-fights figure').nth(3).waitFor({ state: 'attached', timeout: 30000 });
    const hold = page.locator('#sb-hold'), blow = page.locator('#sb-blow');
    await hold.scrollIntoViewIfNeeded();
    await clock.hold();
    await clock.run(500);
    // the pictures a canvas shows over the page's next `ms` milliseconds
    const pictures = async (canvas, ms) => {
      const seen = new Set();
      for (let t = 0; t < ms; t += 100) { seen.add(await canvas.evaluate(c => c.toDataURL())); await clock.run(100); }
      return seen.size;
    };
    for (let k = 0; k < 3; k++) assert.ok(await pictures(page.locator('#sb-moves canvas').nth(k), 2000) >= 3, 'move ' + (k + 1) + ' is animated');
    // about ms of fire held, then the blow
    const strike = async ms => {
      await hold.dispatchEvent('pointerdown', { button: 0, pointerId: 1 });
      await clock.run(ms);
      await hold.dispatchEvent('pointerup', { button: 0, pointerId: 1 });
      await clock.run(1000);
      return blow.textContent();
    };
    assert.match(await strike(80), /a punch/);
    assert.match(await strike(320), /a high kick/);
    assert.match(await strike(900), /Let go at 32: a low sweep/);
    await page.locator('#sb-power').selectOption('4');
    await clock.run(100);
    assert.match(await strike(48), /a high kick.*falls back to 8/, 'with four power-up shields the punch is gone');
    for (let k = 0; k < 4; k++) {
      const room = page.locator('#sb-fights canvas.sb-room').nth(k);
      await room.scrollIntoViewIfNeeded();
      await clock.run(500);
      assert.ok(await pictures(room, 2000) >= 3, 'fight ' + (k + 1) + ' moves');
    }
    assert.deepStrictEqual(errors, [], 'errors');
    console.log('the moves, the button and the four fights run');
    await page.close();
  } catch (e) {
    console.log('FAIL: ' + e.message);
    failed = true;
  } finally {
    await stop();
  }
  if (failed) process.exit(1);
  console.log('ok');
})();
