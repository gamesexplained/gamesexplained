'use strict';
// Switchblade's Sound tab, section 02: the effects player shows only its stop button, since the
// table beside it plays each effect (SpectrumAY.mount with buttons: false), and a row's ▶ plays that
// effect. node kit/spectrum/test_ay.js holds the sound model; this holds the page's use of it.
const assert = require('assert');
const { start, watchErrors } = require('../../../kit/scripts/play_browser.js');

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  let failed = false;
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
    const errors = watchErrors(page, base);
    await page.goto(`${base}/spectrum/switchblade/sound.html`, { waitUntil: 'load' });
    await page.waitForFunction(() => document.querySelectorAll('#sb-sfx-table tbody tr').length === 14, null, { timeout: 15000 });
    // the text as written: innerText is empty while the browser leaves a section off the screen undrawn
    const bar = await page.locator('#sb-sfx .spay-bar > button').allTextContents();
    assert.deepStrictEqual(bar, ['■ Stop'], 'the effects player shows its stop button alone');
    const music = await page.locator('#sb-music .spay-bar > button').count();
    assert.strictEqual(music, 4, 'the music player keeps a button for each of its three tunes, and stop');
    const row = page.locator('#sb-sfx-table tbody tr').nth(3).locator('button');
    await row.scrollIntoViewIfNeeded();
    await row.click();
    // while an effect plays, the player's clock reads "<time> / <length> s"
    await page.waitForFunction(() => / \/ /.test(document.querySelector('#sb-sfx .spay-clock').textContent), null, { timeout: 5000 });
    assert.deepStrictEqual(errors, [], 'errors');
    console.log('the effects player shows only stop, and the table plays each effect');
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
