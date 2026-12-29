'use strict';
// The built pages in a browser: every canvas draws, every widget answers its controls, nothing throws.
const assert = require('assert');
const { start } = require('../../../kit/scripts/play_browser.js');

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const open = async (name) => { await page.goto(`${base}/c64/on-court-tennis/${name}.html`, { waitUntil: 'load' }); await page.waitForTimeout(500); };
    // a canvas that drew nothing is of one colour
    const blank = () => page.evaluate(async () => { const out = []; for (const c of document.querySelectorAll('main canvas[id^=oct]')) { c.scrollIntoView(); await new Promise((r) => setTimeout(r, 150)); const d = new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer); if (d.every((v) => v === d[0])) out.push(c.id); } return out; });
    const text = (id) => page.locator(id).innerText();

    for (const p of ['how-it-works', 'discoveries', 'controls', 'graphics']) { await open(p); assert.deepStrictEqual(await blank(), [], p); }

    await open('controls');
    await page.locator('#oct-toss').scrollIntoViewIfNeeded();
    await page.locator('#oct-serve').click(); await page.waitForTimeout(200); await page.locator('#oct-swing').click();
    await page.waitForFunction(() => /Met at height/.test(document.getElementById('oct-tosssay').textContent));
    // an unswung ball is caught and tossed again
    await page.locator('#oct-serve').click();
    await page.waitForFunction(() => /tosses it again/.test(document.getElementById('oct-tosssay').textContent), null, { timeout: 60000 });

    await open('discoveries');
    assert(/deep one lands \d+ lines inside/i.test(await text('#oct-deepsay')));
    await open('music'); await page.waitForFunction(() => document.querySelectorAll('main button').length > 12);
    assert.deepStrictEqual(errors, []);
    console.log('OK - the pages draw and their widgets answer');
  } finally { await stop(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
