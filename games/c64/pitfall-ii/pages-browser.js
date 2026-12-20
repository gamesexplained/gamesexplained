'use strict';
// Drives the seven Pitfall II pages in Chromium and checks what each widget shows.
const assert = require('assert');
const {start, watchErrors} = require('../../../kit/scripts/play_browser.js');

const pixels = async (page, sel) => {
  await page.locator(sel).scrollIntoViewIfNeeded(); await page.waitForTimeout(300);
  return page.locator(sel).evaluate((cv) => Array.from(cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data));
};
const lit = (px) => { let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] + px[i + 1] + px[i + 2] > 120) n++; return n; };
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

(async () => {
  const {browser, base, stop} = await start(process.argv.slice(2));
  try {
    for (const width of [1100, 380]) {
      const page = await browser.newPage({viewport: {width, height: 900}});
      const errors = [];
      watchErrors(page, base, errors);
      const go = async (p) => { await page.goto(`${base}/c64/pitfall-ii/${p}`, {waitUntil: 'load'}); await page.waitForTimeout(1500); };

      // Overview: the three sections and the screenshots
      await go('index.html');
      for (const id of ['game', 'claims', 'people', 'reception']) assert(await page.locator('#' + id).count(), 'the Overview has #' + id);
      assert(await page.locator('#game img').first().evaluate((im) => im.complete && im.naturalWidth > 0), 'the screenshots load');

      await go('how-it-works.html');
      // the rebuilt frame, and its band lines
      const fr = await pixels(page, '#pf-frame');
      assert(lit(fr) > 20000, 'the frame drew');
      await page.locator('#pf-frame-bar button', {hasText: 'Show where'}).click();
      assert(!same(await pixels(page, '#pf-frame'), fr), 'the band lines show on the frame');
      // the band picker: Quickclaw in column 0 of map row 1, the surface in row 0
      assert.match(await page.locator('#pf-band-info').textContent(), /^Template 10\. .*Quickclaw here\./);
      const b1 = await pixels(page, '#pf-band');
      assert(lit(b1) > 2000, 'the band drew');
      await page.locator('#pf-row').selectOption('3');
      assert.match(await page.locator('#pf-band-info').textContent(), /a checkpoint cross/, 'map row 0, column 0 holds the starting cross');
      assert(!same(await pixels(page, '#pf-band'), b1), 'another band draws another picture');
      // Harry's states: picking state 18 shows the balloon's text
      await page.locator('#pf-states tr', {hasText: 'riding a balloon, facing right'}).click();
      assert.match(await page.locator('#pf-state-info').textContent(), /^State 18: Rises every frame/);
      assert(lit(await pixels(page, '#pf-harry')) > 100, 'Harry is drawn');
      // the score: a click hits Harry there; after 128 still frames he floats back, 7 points a frame
      await page.locator('#pf-float').scrollIntoViewIfNeeded();
      await page.locator('#pf-float').click({position: {x: 40, y: 40}}); await page.waitForTimeout(200);
      assert.match(await page.locator('#pf-cost').textContent(), /^Hit: still and flashing/);
      await page.waitForFunction(() => /^Back at the cross/.test(document.getElementById('pf-cost').textContent), null, {timeout: 20000});
      const back = (await page.locator('#pf-cost').textContent()).match(/after (\d+) frames .*: ([\d,]+) points lost\. Score ([\d,]+)\./);
      assert(back && 7 * +back[1] === +back[2].replace(/,/g, '') && 4000 - 7 * +back[1] === +back[3].replace(/,/g, ''), 'the float costs 7 points a frame');
      assert(lit(await pixels(page, '#pf-float')) > 1000, 'the screen is drawn');
      // Sound: tune 1 sets a voice going
      await go('sound.html');
      await page.locator('#pf-sid button', {hasText: 'Tune 1: the tune that repeats'}).click();
      await page.waitForTimeout(900);
      assert.match(await page.locator('#pf-sid').innerText(), /Frequency\s*\$(?!0000)[0-9A-F]{4}/, 'a voice plays a note');

      await page.locator('#pf-sfx button', {hasText: 'Sound 1: a jump'}).click();
      await page.waitForTimeout(300);
      assert.match(await page.locator('#pf-sfx').innerText(), /Frequency\s*\$(?!0000)[0-9A-F]{4}/, 'the jump sounds');

      // Controls: the joystick and key tables
      await go('controls.html');
      assert.match(await page.locator('#joystick').innerText(), /port 1/);
      assert.match(await page.locator('#keys').innerText(), /RUN\/STOP/);

      // Map: the whole cavern
      await go('levels.html');
      const map = await pixels(page, '#pf-map');
      assert(lit(map) > 50000, 'the map drew');
      await page.locator('#pf-grid').check();
      assert(!same(await pixels(page, '#pf-map'), map), 'the grid shows');
      assert.match(await page.locator('#pf-count').innerText(), /gold bar\s+28/);

      // Graphics: the shapes
      await go('graphics.html');
      assert(lit(await pixels(page, '#pf-sheet')) > 5000, 'the shapes drew');
      assert(lit(await pixels(page, '#pf-chars')) > 5000, 'the characters drew');

      // Discoveries: the four unused templates
      await go('discoveries.html');
      assert(lit(await pixels(page, '#pf-cut')) > 3000, 'the unused templates drew');

      assert.deepStrictEqual(errors, [], 'no errors on the pages');
      await page.close();
    }
    console.log('pitfall-ii pages: every widget drew and answered');
  } finally { await stop(); }
})().catch((e) => { console.log('FAIL:', e.message); process.exit(1); });
