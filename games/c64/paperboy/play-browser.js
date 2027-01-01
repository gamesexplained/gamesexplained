'use strict';
// Reach Play as a reader does. Observe the memory passed to the site's actual
// drawing routine without replacing the port, supplying keys or editing state.
const assert = require('node:assert/strict');
const { start, pageClock, watchErrors } = require('../../../kit/scripts/play_browser.js');
const { game } = require('../../../kit/scripts/port_check.js');
const g = game(__dirname);
g.lib('c64', 'cpu6502');
globalThis.C64Machine = require('../../../kit/c64/machine.js');
const { pb } = g.run('discoveries.html', 'pb-game', 'pb');

// Compare the two character screens, sprite list, working tables, lives
// and score that reached drawFrame in Chromium. The simulated C64 gets
// the same steady press of Up, from the first joystick read.
const ranges = [[0x2a91,0x2a94],[0x3209,0x35dd],[0x35ec,0x379f],
  [0x3ef2,0x3f7d],[0xe000,0xe3e7],[0xe400,0xe7e7]];
async function checkRide(page) {
  const frames = await page.evaluate(() => window.ride);
  assert(frames.length >= 120, 'at least 120 drawn frames on Monday');
  const m = pb.start(g.listing().ram);
  pb.stick(m,1);
  for (const [i,frame] of frames.entries()) {
    assert(m.runPasses(1,100));
    const expected = Buffer.concat(ranges.map(([a,b]) => m.ram.subarray(a,b+1)));
    const actual = Buffer.from(frame,'base64');
    assert.equal(actual.length,expected.length);
    const offset = expected.findIndex((v,j) => v !== actual[j]);
    assert.equal(offset,-1,'drawn frame ' + i + ' differs at byte ' + offset);
  }
  console.log('Paperboy: ' + frames.length + ' browser frames match the C64');
}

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
      await page.evaluate(ranges => {
        window.ride = [];
        const draw = C64.drawFrame;
        C64.drawFrame = (canvas, f) => {
          window.rider = Array.from([0x35ab,0x36f4,0x36f5,0x35c5,0x36fb],a => f.mem[a]);
          if (ranges && f.vic[0x11] !== 0x1b && window.ride.length < 122) {
            const bytes = ranges.map(([a,b]) => String.fromCharCode(...f.mem.subarray(a,b+1)));
            window.ride.push(btoa(bytes.join('')));
          }
          return draw(canvas,f);
        };
      }, touch ? null : ranges);
      const fire = () => touch ? page.locator('.pc-fires').tap() : page.keyboard.press('Space');
      const picture = () => page.locator('#pl-cv').evaluate(c => c.toDataURL());
      const rider = () => page.evaluate(() => window.rider);
      await page.locator('#pl-over button').click();
      await clock.run(100);
      const front = await picture();
      await fire(); await clock.run(150);
      assert.notEqual(await picture(),front);
      if (!touch) await page.keyboard.down('ArrowUp');
      await clock.run(touch ? 3500 : 5700);
      if (!touch) await checkRide(page);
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
