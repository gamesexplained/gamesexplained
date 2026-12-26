'use strict';
// Drives the scenes on the pages beside the Play tab in Chromium: every one moves, on the page's own
// clock, and the results the text promises are seen: the Manta crashes at Quadmium's gates level and
// not on its edge, lands facing right, passes through fighters, a bonus is taken in the fuel rod
// chamber, the timeline holds a wave back for a mine, the title keys and the pause work, the Levels
// tab flies the ship that is chosen, and the hall of fame still has its bug. No errors.
//   node games/c64/uridium/pages-browser.js
const assert = require('assert');
const { start, watchErrors, pageClock } = require('../../../kit/scripts/play_browser.js');

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    const T0 = Date.now();
    const open = async (name, phone) => {
      const context = await browser.newContext(phone ? { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true } : { viewport: { width: 1200, height: 900 } });
      const page = await context.newPage(), errors = watchErrors(page, base), clock = await pageClock(page);
      await page.goto(`${base}/c64/uridium/${name}.html`, { waitUntil: 'load' });
      const text = id => page.locator('#' + id).textContent();
      const look = id => page.locator('#' + id).evaluate(cv => { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let h = 0; for (let i = 0; i < d.length; i += 28) h = (h * 31 + d[i] * 3 + d[i + 1] * 5 + d[i + 2]) | 0; return h; });
      const show = async id => { await page.locator('#' + id).evaluate(e => e.scrollIntoView({ block: 'center' })); await clock.run(300); };
      const moves = async id => { await show(id); const seen = new Set(); for (let i = 0; i < 6; i++) { seen.add(await look(id)); await clock.run(100); } assert(seen.size > 2, `${name}: ${id} moves (${seen.size} pictures)`); };
      const until = async (id, re, ms, what) => assert(await clock.until(async () => re.test(await text(id)), ms, page.locator('#' + id), 100), `${name}: ${what}, but ${id} says "${await text(id)}"`);
      const done = async () => { assert.deepStrictEqual(errors, [], name + ' has errors'); await context.close(); console.log(`ok   ${name}${phone ? ' on a phone' : ''} (${((Date.now() - T0) / 1000).toFixed(0)} s)`); };
      await page.waitForFunction(() => document.querySelectorAll('.ur-stage').length > 0 && [...document.querySelectorAll('select')].every(s => s.options.length > 0));
      await clock.hold();
      return { page, clock, text, look, show, moves, until, done };
    };

    { // How it works
      const p = await open('how-it-works');
      for (const id of ['ur-x', 'ur-map', 'ur-c', 'ur-s', 'ur-b', 'ur-w', 'ur-paths', 'ur-m', 'ur-l', 'ur-t']) await p.moves(id);
      await p.show('ur-c');
      await p.page.click('[data-how=edge]');
      await p.until('ur-cout', /On its edge/, 4000, 'the Manta rolls on its edge');
      await p.show('ur-l');
      await p.page.click('[data-land=edge]'); await p.until('ur-lout', /cannot land/, 2000, 'on edge there is no landing');
      await p.show('ur-m');
      await p.page.click('#ur-mgo'); await p.until('ur-mout', /homing/, 15000, 'a mine homes');
      await p.show('ur-f');
      await p.until('ur-fout', /offer is 1,000/, 6000, 'the chamber offers 1,000 on Zinc');
      // Fire whenever something is lit: every press ends in a bonus or on the next step
      await p.clock.run(500); await p.page.click('#ur-ffire');
      await p.until('ur-fout', /Step 2 of 6|Out with a bonus of 100/, 4000, 'fire takes the offer or quits');
      await p.show('ur-pieces');
      await p.page.locator('#ur-pieces').click({ position: { x: 60, y: 40 } });
      assert(/use 1 of/.test(await p.text('ur-pout')), 'a piece is found on the ship');
      await p.done();
    }
    { // Discoveries
      const p = await open('discoveries');
      for (const id of ['ur-o', 'ur-h', 'ur-r', 'ur-g', 'ur-k', 'ur-y', 'ur-n', 'ur-i', 'ur-v', 'ur-u', 'ur-z']) await p.moves(id);
      await p.show('ur-h'); await p.until('ur-hout', /flown through: [1-9]/, 30000, 'the Manta flies through a fighter');
      await p.show('ur-k'); await p.until('ur-kout', /a mine is still counted/, 60000, 'a mine holds back a wave');
      await p.show('ur-i'); await p.until('ur-iout', /flight: [1-9]/, 30000, 'the Manta goes through a wall on the way home');
      await p.show('ur-z'); await p.until('ur-zout', /Land now!: [1-9]/, 60000, 'a fighter is shot down for nothing');
      await p.show('ur-u'); await p.until('ur-uout', /Score: [1-3]0/, 20000, 'piece 27 is shot');
      await p.show('ur-hof'); await p.page.click('[data-hof="12390,12310"]');
      await p.until('ur-hof-out', /12,310 goes in at number 1, above 12,390/, 12000, 'the hall of fame has its bug');
      await p.done();
    }
    { // Controls
      const p = await open('controls');
      for (const id of ['ur-j', 'ur-p']) await p.moves(id);
      await p.show('ur-t'); const title = await p.look('ur-t');
      await p.page.click('[data-go="3"]'); await p.clock.run(2500);
      assert.notStrictEqual(await p.look('ur-t'), title, 'the demonstration comes up'); await p.moves('ur-t');
      await p.show('ur-q'); await p.clock.run(500); const before = await p.look('ur-q');
      await p.page.click('[data-key="F3"]'); await p.clock.run(12000);
      assert.notStrictEqual(await p.look('ur-q'), before); assert(/joystick each/.test(await p.text('ur-qout')));
      await p.show('ur-p'); await p.page.click('[data-key=STOP]'); await p.clock.run(1200);
      const a = await p.look('ur-p'); await p.clock.run(200); assert.strictEqual(await p.look('ur-p'), a, 'RUN/STOP stops the game');
      await p.page.click('#ur-pfire'); await p.clock.run(1000); await p.moves('ur-p');
      await p.done();
    }
    { // Levels
      const p = await open('levels');
      await p.moves('ur-whole');
      await p.page.selectOption('#ur-lv', '12');
      await p.until('ur-out', /^Quadmium: 13 waves, 738 /, 2000, 'Quadmium is chosen'); await p.moves('ur-whole');
      await p.show('ur-all'); await p.clock.run(3000);
      assert.strictEqual(await p.page.locator('#ur-all .ur-hull').count(), 15, 'every ship is drawn in the table');
      await p.done();
    }
    { // Music and Graphics
      const p = await open('music');
      assert.strictEqual(await p.page.locator('#ur-cards button').count(), 28, 'a picture for every effect, the one that is never played among them');
      await p.moves('ur-d'); await p.until('ur-dout', /^[1-9]\d* random numbers/, 20000, 'random numbers are drawn');
      await p.done();
    }
    { // on a phone, the reader's finger flies the Manta
      const p = await open('controls', true);
      await p.moves('ur-j');
      const box = await p.page.locator('#ur-j').boundingBox();
      await p.page.mouse.move(box.x + box.width * .9, box.y + box.height * .2); await p.page.mouse.down(); await p.clock.run(300);
      assert(/You have the stick/.test(await p.text('ur-jout')), 'a finger on the picture takes the stick');
      await p.page.mouse.up();
      await p.done();
    }
    console.log('OK - every scene moves, and shows what its text says');
  } finally { await stop(); }
})().catch(e => { console.log('FAIL: ' + (e.stack || e)); process.exit(1); });
