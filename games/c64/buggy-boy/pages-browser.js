'use strict';
// Opens Buggy Boy's How it works, Music, Controls, Levels and Graphics tabs in Chromium, wide and narrow, brings each
// widget into view and checks that it drew: every canvas has lit pixels, every table and player
// holds rows or buttons, and no page throws. A page whose shared scripts fail to load shows only
// its fallback line, and this check fails on it.
const assert = require('assert');
const { start, watchErrors } = require('../../../kit/scripts/play_browser.js');

const PAGES = {
  'how-it-works.html': ['canvas#bb-frame', 'canvas#bb-bands', 'canvas#bb-road', 'canvas#bb-obj',
    '#bb-clock tr', 'canvas#bb-gears', '#bb-points tr', 'canvas#bb-goal'],
  'music.html': ['#bb-tunes button', '#bb-sfx button'],
  'controls.html': ['#bb-kb .k', '#bb-st-stages div', 'canvas#bb-st-rates'],
  'levels.html': ['canvas#bb-map', '#bb-legs tr'],
  'graphics.html': ['canvas#bb-grow', 'canvas#bb-buggy', 'canvas#bb-other', 'canvas#bb-sheet'],
};

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const width of [1100, 390]) {
      for (const [file, wants] of Object.entries(PAGES)) {
        const page = await browser.newPage({ viewport: { width, height: 900 } });
        const errors = [];
        watchErrors(page, base, errors);
        await page.goto(`${base}/c64/buggy-boy/${file}`, { waitUntil: 'load' });
        for (const sel of wants) {
          const loc = page.locator(sel).first();
          assert.ok(await loc.count(), `${file}: nothing matches ${sel}, at width ${width}`);
          await loc.scrollIntoViewIfNeeded();
          await page.waitForTimeout(400);
          if (sel.endsWith('canvas') || sel.startsWith('canvas')) {
            const lit = await loc.evaluate((cv) => {
              if (!cv.width || !cv.height) return 0;
              const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
              let n = 0;
              for (let i = 0; i < d.length; i += 4) if (d[i + 3] && d[i] + d[i + 1] + d[i + 2] > 60) n++;
              return n / (d.length / 4);
            });
            assert.ok(lit > 0.002, `${file}: ${sel} is blank, at width ${width}`);
          }
        }
        const text = await page.locator('main').textContent();
        assert.ok(!/did not run|shared scripts/.test(text), `${file}: a widget fell back to its message, at width ${width}`);
        assert.deepStrictEqual(errors, [], `${file}: errors at width ${width}`);
        await page.close();
      }
    }
    console.log('OK - every widget on How it works, Music, Controls, Levels and Graphics draws, wide and narrow');
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
