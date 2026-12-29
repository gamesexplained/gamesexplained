'use strict';
// The Play tab in Chromium: a key starts it, the game's picture is drawn, and real keys ride the
// lift, walk the agent, and open and close the pocket computer.
//   node games/c64/impossible-mission/play-browser.js [<site>] [--chromium <path>]
const path = require('path');
const { start } = require(path.resolve(__dirname, '../../../kit/scripts/play_browser.js'));
(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  let fails = 0;
  const no = (what, more) => { fails++; console.log('FAIL: ' + what + (more ? ' ' + more : '')); };
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::/.test(m.text())) errors.push(m.text()); });
    await page.goto(base + '/c64/impossible-mission/play.html');
    await page.waitForFunction(() => window.missionPlay, null, { timeout: 30000 });
    const M = (a) => page.evaluate((x) => window.missionPlay.play.M[x], a);
    const until = (f, what, ms = 40000) => page.waitForFunction(f, null, { timeout: ms }).then(() => true, () => { no(what); return false; });
    if (await page.evaluate(() => window.missionPlay.play.clock) !== 0) no('the game ran before a key was pressed');
    await page.keyboard.press('Space');
    // the greeting is over and the lift is his once passes come every frame
    if (!await until(() => window.missionPlay.play.passes > 45, 'the game did not reach the lift')) return;
    const shades = await page.$eval('#pl-cv', (c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, s = new Set();
      for (let i = 0; i < d.length; i += 16) s.add(d[i] << 16 | d[i + 1] << 8 | d[i + 2]); return s.size; });
    if (shades < 5) no('the picture has only', shades + ' colours');
    await page.keyboard.press('Space');                              // the pocket computer
    await until(() => window.missionPlay.play.M[0x9F] === 1 && window.missionPlay.play.vic[0x15] & 0x10, 'fire did not open the pocket computer');
    const x0 = await page.evaluate(() => window.missionPlay.play.vic[8]);
    await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(400); await page.keyboard.up('ArrowLeft');
    if (await page.evaluate(() => window.missionPlay.play.vic[8]) === x0) no('the hand did not move');
    await page.evaluate(() => { const v = window.missionPlay.play.vic; v[8] = 0x0C; v[9] = 0xD0; v[0x10] |= 0x10; });       // on the off button
    await page.keyboard.press('Space');
    await until(() => !(window.missionPlay.play.vic[0x15] & 0x10), 'the off button did not close the pocket computer');
    const lift = () => page.evaluate(() => 6 * window.missionPlay.play.M[0x28] + window.missionPlay.play.M[0x1C]);
    await page.waitForTimeout(300);
    const y0 = await lift();
    await page.keyboard.down('ArrowUp'); await page.waitForTimeout(1500); await page.keyboard.up('ArrowUp');
    if (await lift() === y0) { await page.keyboard.down('ArrowDown'); await page.waitForTimeout(1500); await page.keyboard.up('ArrowDown'); }
    if (await lift() === y0) no('the lift did not move');
    void M;
    if (errors.length) no('the page reported errors:', errors.join(' | '));
  } finally { await stop(); }
  console.log(fails ? fails + ' failed' : 'the Play tab starts, draws, and answers the keys');
  process.exitCode = fails ? 1 : 0;
})().catch((e) => { console.error(e); process.exit(1); });
