'use strict';
// The built pages in a browser: every canvas draws, the towers turn, the jump, the two-player bug, the
// maps and the source text show what their captions promise.
const assert = require('assert');
const { start, watchErrors, pageClock, pictures } = require('../../../kit/scripts/play_browser.js');
(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    const page = await browser.newPage(), errors = watchErrors(page, base);
    const open = async (name, ready) => { await page.goto(`${base}/c64/nebulus/${name}.html`, { waitUntil: 'load' }); await page.waitForFunction(ready); };
    const blank = () => page.evaluate(async () => { const out = []; for (const c of document.querySelectorAll('main canvas')) { c.scrollIntoView(); await new Promise((r) => setTimeout(r, 60)); const d = new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer); if (d.every((v) => v === d[0])) out.push(c.id || c.parentNode.textContent); } return out; });

    await open('how-it-works', () => document.getElementById('nb-j-out').textContent);
    assert.deepStrictEqual(await blank(), []);
    const out = page.locator('#nb-j-out');
    await page.locator('#nb-j-g').selectOption('1'); assert.match(await out.textContent(), /lands on the next ledge/);
    await page.locator('#nb-j-g').selectOption('2'); assert.match(await out.textContent(), /misses/);
    await page.locator('#nb-j-g').selectOption('0'); await page.locator('#nb-j-r').selectOption('2'); assert.match(await out.textContent(), /lands on the next ledge/);
    await page.locator('#nb-j-r').selectOption('3'); assert.match(await out.textContent(), /lands back on the ledge he left/);
    await page.locator('#nb-hit-go').click(); await page.waitForFunction(() => /tumble took him 8 rows down in 20 steps/.test(document.getElementById('nb-hit-out').textContent));
    await page.locator('#nb-hit-by').selectOption('15'); await page.waitForFunction(() => /tumble took him 3 rows down in 15 steps/.test(document.getElementById('nb-hit-out').textContent));
    await page.locator('#nb-mask').scrollIntoViewIfNeeded(); assert(await pictures(page.locator('#nb-mask'), 1500) > 3, 'the robot moves behind the ledge');
    await page.locator('#nb-tw').scrollIntoViewIfNeeded(); assert(await pictures(page.locator('#nb-tw'), 1000) > 3, 'the tower turns');
    await page.locator('#nb-tw-k').fill('4'); assert.match(await page.locator('#nb-tw-out').innerText(), /4 of the 8 columns at the back/);
    await page.locator('#nb-mk button').first().click(); assert.match(await page.locator('#nb-mk-out').innerText(), /10 01 00 01 = character 145 \(\$91\)/);

    await open('discoveries', () => document.getElementById('nb-src').textContent.includes('no_of_towers'));
    for (let i = 0; i < 2; i++) await page.locator('#nb-s50').click();
    assert.match(await page.locator('#nb-sc-out').innerText(), /still has 3 lives. Player one went from 4,900 to 14,900/);
    await page.locator('#nb-s90').click(); for (let i = 0; i < 2; i++) await page.locator('#nb-s50').click();
    assert.match(await page.locator('#nb-sc-out').innerText(), /went from 94,900 to 84,900/);
    await page.locator('#nb-sr').click(); await page.locator('#nb-pl').selectOption('0'); await page.locator('#nb-s500').click();
    assert.match(await page.locator('#nb-sc-out').innerText(), /now has 4 lives/);
    assert.deepStrictEqual(await blank(), []);

    await open('levels', () => document.querySelectorAll('#nb-tab tr').length === 9);
    for (let i = 0; i < 8; i++) { await page.locator('#nb-lv').selectOption(String(i)); assert.deepStrictEqual(await blank(), []); }
    assert.match(await page.locator('#nb-lv-out').innerText(), /Edge of Doom: 96 rows, 240 seconds/);
    await open('graphics', () => document.querySelectorAll('#nb-unused canvas').length === 10);
    assert.deepStrictEqual(await blank(), []);
    await open('music', () => document.querySelectorAll('main button').length > 28);
    assert.deepStrictEqual(errors, []);
    console.log('OK - the pages draw and answer');
  } finally { await stop(); }
})().catch((e) => { console.error(e); process.exitCode = 1; });
