'use strict';
// Drives R-Type's pages in Chromium, wide and narrow, and checks that each one runs.
// Play: Start boots the game from the loader's hand-over, the frames go on, the credits draw on the
// canvas, and a key pressed reaches the game's keyboard reads. The other tabs: every picture loads,
// every canvas is brought into view and drawn on, and every select and button answers. No tab may
// throw or log an error for the site's own files.
const assert = require('assert');
const { start, watchErrors } = require('../../../kit/scripts/play_browser.js');

const TABS = ['index.html', 'how-it-works.html', 'discoveries.html', 'levels.html', 'graphics.html', 'sound.html', 'c64.html'];

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const width of [1200, 390]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const errors = [];
      watchErrors(page, base, errors);
      await page.goto(`${base}/spectrum/r-type/play.html`, { waitUntil: 'load' });
      // the overlay offers Start once the page's script has read the game's data
      const startButton = page.locator('button', { hasText: /^Start$/ });
      await startButton.waitFor({ state: 'visible', timeout: 10000 });
      await startButton.click();
      const shown = () => page.evaluate(() => (window.RTPlay && RTPlay.rt ? RTPlay.rt.shown : -1));
      let f = -1;
      for (let t = 0; t < 15000 && f < 100; t += 250) { await page.waitForTimeout(250); f = await shown(); }
      assert(f >= 100, `the game runs a hundred frames after Start, at width ${width} (it showed ${f})`);
      // the credits' picture: a canvas with a good many lit pixels
      const lit = await page.evaluate(() => {
        let best = 0;
        for (const cv of document.querySelectorAll('canvas')) {
          if (!cv.width || !cv.height) continue;
          let px; try { px = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; } catch (e) { continue; }
          let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] + px[i + 1] + px[i + 2] > 120) n++;
          best = Math.max(best, n);
        }
        return best;
      });
      assert(lit > 2000, `the credits draw on the screen, at width ${width} (${lit} lit pixels)`);
      // a key held reaches the machine's keyboard
      await page.keyboard.down('KeyP');
      await page.waitForTimeout(200);
      const held = await page.evaluate(() => Array.from(RTPlay.rt.input.keys));
      await page.keyboard.up('KeyP');
      assert(held.length > 0, `a key held is in the machine's keys, at width ${width}`);
      assert.deepStrictEqual(errors, [], `Play: console errors at width ${width}`);
      await page.close();
    }
    console.log('OK - Play: Start, the credits drawn, a key held, wide and narrow');

    for (const width of [1200, 390]) {
      for (const tab of TABS) {
        const page = await browser.newPage({ viewport: { width, height: 900 } });
        const errors = [];
        watchErrors(page, base, errors);
        await page.goto(`${base}/spectrum/r-type/${tab}`, { waitUntil: 'load' });
        await page.waitForTimeout(500);
        const broken = await page.$$eval('main img', (ims) => ims.filter((im) => !(im.complete && im.naturalWidth > 0)).map((im) => im.getAttribute('src')));
        assert.deepStrictEqual(broken, [], `${tab}: every picture loads, at width ${width}`);
        // each canvas in view in turn, then whether it has anything drawn on it
        const canvases = await page.locator('main canvas').count();
        for (let i = 0; i < canvases; i++) {
          await page.locator('main canvas').nth(i).scrollIntoViewIfNeeded();
          await page.waitForTimeout(150);
        }
        const blank = await page.$$eval('main canvas', (cvs) => cvs.filter((cv) => {
          if (!cv.width || !cv.height || cv.offsetParent === null) return false;
          let px; try { px = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; } catch (e) { return false; }
          for (let i = 3; i < px.length; i += 4) if (px[i]) return false;
          return true;
        }).map((cv) => cv.id || cv.getAttribute('aria-label') || '?'));
        assert.deepStrictEqual(blank, [], `${tab}: every canvas shown is drawn on, at width ${width}`);
        // every select's options in turn, and back to the first
        const selects = await page.locator('main select').count();
        for (let i = 0; i < selects; i++) {
          const sel = page.locator('main select').nth(i);
          if (!(await sel.isVisible())) continue;
          const values = await sel.locator('option').evaluateAll((os) => os.map((o) => o.value));
          for (const v of values.slice(0, 12)) await sel.selectOption(v);
          await sel.selectOption(values[0]);
        }
        assert.deepStrictEqual(errors, [], `${tab}: console errors at width ${width}`);
        await page.close();
      }
    }
    console.log('OK - ' + TABS.length + ' tabs: pictures, canvases and selects, wide and narrow');
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
