'use strict';
// Reach Play as a reader does. Observe the memory passed to the site's actual
// drawing routine without replacing the port, supplying keys or editing state.
const assert = require('node:assert/strict');
const { start, pageClock, watchErrors } = require('../../../kit/scripts/play_browser.js');
(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const touch of [false, true]) {
      const page = await browser.newPage({ hasTouch: touch, isMobile: touch,
        viewport: { width: touch ? 390 : 1200, height: 900 } });
      const clock = await pageClock(page);
      await page.route('**/favicon.ico', r => r.fulfill({status:204}));
      const errors = watchErrors(page,base);
      await page.goto(base + '/c64/paperboy/index.html');
      await page.getByRole('link',{name:'Play',exact:true}).first().click();
      await page.waitForSelector('#pl-over button');
      await clock.hold();
      await page.evaluate(() => {
        const draw = C64.drawFrame;
        C64.drawFrame = (canvas, f) => {
          window.rider = Array.from([0x35ab,0x36f4,0x36f5,0x35c5,0x36fb],a => f.mem[a]);
          return draw(canvas,f);
        };
      });
      const fire = () => touch ? page.locator('.pc-fires').tap() : page.keyboard.press('Space');
      const picture = () => page.locator('#pl-cv').evaluate(c => c.toDataURL());
      const rider = () => page.evaluate(() => window.rider);
      await page.locator('#pl-over button').click();
      await clock.run(100);
      const front = await picture();
      await fire(); await clock.run(150);
      assert.notEqual(await picture(),front);
      await clock.run(3500);
      assert.equal(await page.locator('#pl-status').innerText(),'Monday');
      const before = await rider();
      assert.equal(before[0],0);
      await fire(); await clock.run(100);
      const thrown = await rider();
      assert.equal(thrown[0],1);
      assert.equal(thrown[1]+thrown[2],1);
      await page.locator('#pl-pause').click();
      const still = await picture();
      await clock.run(150); assert.equal(await picture(),still);
      await page.locator('#pl-pause').click();
      if (touch) {
        const pad = page.locator('.pc-pad');
        await pad.scrollIntoViewIfNeeded();
        const b = await pad.boundingBox();
        const session = await page.context().newCDPSession(page);
        await session.send('Input.dispatchTouchEvent',{type:'touchStart',
          touchPoints:[{x:b.x+b.width/4,y:b.y+b.height/4}]});
        await clock.run(700);
        await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      } else {
        await page.keyboard.down('ArrowLeft'); await page.keyboard.down('ArrowUp');
        await clock.run(700);
      }
      assert.notEqual((await rider())[4],before[4]);
      assert((await rider())[3] > before[3]);
      assert.notEqual(await picture(),still);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      assert.deepEqual(errors,[]);
      await page.close();
    }
    console.log('Paperboy: Play opens from Overview, throws, pauses and steers at both widths');
  } finally { await stop(); }
})().catch(e => { console.error(e); process.exit(1); });
