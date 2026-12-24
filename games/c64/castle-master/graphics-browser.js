'use strict';
// Drives graphics.html in Chromium. The dragon must draw, take a rock where the reader clicks, count
// 21 of them in the face and go; with 19 spirits destroyed no rock may count. Every one of the 20
// other spirits must draw in its room and be destroyed by the page's own throw, and the last must
// say that the dragon can now be hurt. Turning the view must change the picture, and the page must
// raise no error. The page's time runs on Playwright's clock, so a slow machine sees the same frames.
//   node games/c64/castle-master/graphics-browser.js [<site>] [--chromium <path>]
const path = require('path');
const { start, pageClock, watchErrors } = require(path.join(__dirname, '..', '..', '..', 'kit', 'scripts', 'play_browser.js'));
(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  let fail = 0;
  const no = (...a) => { fail++; console.log('FAIL', ...a); };
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
    const errors = watchErrors(page, base), clock = await pageClock(page);
    await page.goto(base + '/c64/castle-master/graphics.html', { waitUntil: 'load' });
    await page.waitForFunction(() => document.querySelectorAll('.cm-cast button').length === 4, null, { timeout: 20000 });
    await clock.hold();
    const say = (box) => page.textContent(box + ' .cm-say');
    // a cheap fingerprint of a canvas: its colours on a grid, and how many differ
    const look = (box) => page.$eval(box + ' .cm-3d', (c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, out = [];
      for (let y = 8; y < c.height; y += 16) for (let x = 8; x < c.width; x += 16) { const i = 4 * (y * c.width + x); out.push(d[i] << 16 | d[i + 1] << 8 | d[i + 2]); } return out; });
    const show = async (box) => { await page.locator(box + ' .cm-3d').scrollIntoViewIfNeeded(); await clock.until(async () => new Set(await look(box)).size > 2, 3000); };
    // a throw lands a fifth of a second after it is made
    const press = async (box, what) => { await page.$eval(`${box} ${what}`, (b) => b.click()); await clock.run(400); };

    // the dragon
    await show('#cm-dragon');
    if (new Set(await look('#cm-dragon')).size < 4) no('the dragon\'s lair is not drawn');
    await press('#cm-dragon', '[data-n="19"]'); await press('#cm-dragon', '[data-throw]');
    if (!/does not count/.test(await say('#cm-dragon'))) no('with 19 destroyed:', await say('#cm-dragon'));
    await press('#cm-dragon', '[data-n="20"]');
    for (let n = 1; n <= 20; n++) { await press('#cm-dragon', '[data-throw]'); if (!(await say('#cm-dragon')).includes(`${n} of 21`)) { no('hit', n, await say('#cm-dragon')); break; } }
    const before = await look('#cm-dragon');
    await press('#cm-dragon', '[data-throw]');
    if (!/disappears/.test(await say('#cm-dragon'))) no('hit 21:', await say('#cm-dragon'));
    if ((await look('#cm-dragon')).filter((v, i) => v !== before[i]).length < 100) no('the dragon is still drawn after hit 21');
    // a click throws, a drag turns
    await press('#cm-dragon', '[data-back]');
    const at = await page.locator('#cm-dragon .cm-3d').boundingBox();
    await page.mouse.click(at.x + 6, at.y + 6); await clock.run(400);
    if (!/misses/.test(await say('#cm-dragon'))) no('a rock at the corner of the view:', await say('#cm-dragon'));
    const front = await look('#cm-dragon');
    await page.mouse.move(at.x + 200, at.y + 100); await page.mouse.down(); await page.mouse.move(at.x + 420, at.y + 100, { steps: 4 }); await page.mouse.up(); await clock.run(100);
    if ((await look('#cm-dragon')).filter((v, i) => v !== front[i]).length < 200) no('dragging did not turn the view');

    // the 20 others
    await show('#cm-spirits');
    const n = await page.$$eval('#cm-spirits option', (o) => o.length);
    if (n !== 20) no(n, 'spirits in the list, not 20');
    for (let i = 0; i < n; i++) {
      await page.selectOption('#cm-spirits select', String(i)); await clock.run(100);
      const name = await page.$eval('#cm-spirits select', (s) => s.selectedOptions[0].textContent);
      if (new Set(await look('#cm-spirits')).size < 2) no(name, 'is not drawn');
      await press('#cm-spirits', '[data-throw]');
      if (!(await say('#cm-spirits')).includes(`${i + 1} of 20`)) no(name, 'was not hit:', await say('#cm-spirits'));
    }
    if (!/can now be hurt/.test(await say('#cm-spirits'))) no('after all 20:', await say('#cm-spirits'));
    for (const e of errors) no('page error:', e);
    console.log(`the dragon and ${n} spirits: ${fail ? fail + ' failures' : 'all drawn, all destroyed, no errors'}`);
  } finally { await stop(); }
  process.exit(fail ? 1 : 0);
})();
