'use strict';
// Drives Bomb Jack's Music tab in Chromium: plays the first tune and each of the seven sound
// effects with real clicks, and checks that no player reports that the sound stopped and that the
// page logs no error. sid.js rebuilds each driver from its function's text alone, so a driver that
// leans on anything outside its own function fails only here, not in test_music.js.
const assert = require('assert');
const { start, watchErrors } = require('../../../kit/scripts/play_browser.js');

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    const page = await browser.newPage({ viewport: { width: 1100, height: 900 } });
    const errors = [];
    watchErrors(page, base, errors);
    await page.goto(`${base}/c64/bomb-jack/music.html`, { waitUntil: 'load' });
    const play = async (root, name) => {
      await page.locator(`#${root}`).scrollIntoViewIfNeeded();
      await page.locator(`#${root} button`, { hasText: name }).first().click();
      await page.waitForTimeout(1200);
      const text = await page.locator(`#${root}`).innerText();
      assert(!/stopped/i.test(text), `${name}: the player says ${text.match(/[^\n]*stopped[^\n]*/i)}`);
    };
    await play('sidRoot', 'In-game');
    for (let n = 1; n <= 7; n++) await play('sfxRoot', `Effect ${n}`);
    assert.deepStrictEqual(errors, [], 'console errors');
    console.log('OK - Music: a tune and all seven effects play');
  } finally { await stop(); }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
