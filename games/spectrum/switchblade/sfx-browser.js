'use strict';
// Switchblade's Sound tab, section 02: the effects player has a button for each of the fourteen
// effects, and stop, above its picture, and a button plays its effect. node kit/spectrum/test_ay.js holds the sound model; this holds the page's use of it.
const assert = require('assert');
const { start, watchErrors } = require('../../../kit/scripts/play_browser.js');

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  let failed = false;
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
    const errors = watchErrors(page, base);
    await page.goto(`${base}/spectrum/switchblade/sound.html`, { waitUntil: 'load' });
    const buttons = page.locator('#sb-sfx .spay-bar > button');
    await buttons.nth(14).waitFor({ state: 'attached', timeout: 15000 });
    assert.strictEqual(await buttons.count(), 15, 'the effects player has a button for each of its fourteen effects, and stop');
    const music = await page.locator('#sb-music .spay-bar > button').count();
    assert.strictEqual(music, 4, 'the music player keeps a button for each of its three tunes, and stop');
    const effect = buttons.nth(3);
    await effect.scrollIntoViewIfNeeded();
    await effect.click();
    // while an effect plays, the player's clock reads "<time> / <length> s"
    await page.waitForFunction(() => / \/ /.test(document.querySelector('#sb-sfx .spay-clock').textContent), null, { timeout: 5000 });
    assert.deepStrictEqual(errors, [], 'errors');
    console.log('the effects player has its fourteen buttons, and a button plays its effect');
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
