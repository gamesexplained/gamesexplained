'use strict';
// Every tab of The Lords of Midnight in Chromium, from its first state: each widget is used and its
// visible result checked against the rule it shows.
//   node games/spectrum/the-lords-of-midnight/site-browser.js [<site>] [--chromium <path>]
const assert = require('assert');
const path = require('path');
const { start, watchErrors } = require(path.join(__dirname, '../../../kit/scripts/play_browser.js'));

const pixels = (page, sel) => page.locator(sel).evaluate(c => c.toDataURL());
const text = (page, sel) => page.locator(sel).textContent();
// how many pixels of a canvas are not the colour of its first pixel
const inked = (page, sel) => page.locator(sel).evaluate(c => {
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i] !== d[0] || d[i + 1] !== d[1] || d[i + 2] !== d[2]) n++;
  return n;
});
const slider = (page, sel, v) => page.locator(sel).evaluate((e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, String(v));

async function check(browser, base) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = watchErrors(page, base);
  const url = base + '/spectrum/the-lords-of-midnight/';

  // How it works opens on the tape load: it starts and paints the border. The Overview's old address for it leads there.
  await page.goto(url + 'index.html#tape-load');
  await page.waitForURL(/how-it-works\.html#tape-load$/);
  assert.equal(await page.locator('main section').first().getAttribute('id'), 'tape-load', 'the tape load is the first section');
  await page.locator('#tape-load').scrollIntoViewIfNeeded();
  let before = await pixels(page, '#tl-cv');
  await page.click('#tl-go');
  await page.waitForTimeout(1500);
  assert.notEqual(await pixels(page, '#tl-cv'), before, 'the tape load draws');
  await page.click('#tl-stop');
  assert(await page.locator('#tape-load a[href="play.html"]').count(), 'the tape load links to Play');

  // How it works: the view draws square by square, the map moves Luxor, the day and the fear add up.
  await page.goto(url + 'how-it-works.html');
  await page.locator('#landscaping').scrollIntoViewIfNeeded();
  assert(await inked(page, '#lv-view') > 2000, 'the finished view is drawn');
  const full = await pixels(page, '#lv-view');
  await slider(page, '#lv-k', 0);
  assert.equal(await text(page, '#lv-step'), 'Before the land: the sky, the shield, and the words.');
  assert.notEqual(await pixels(page, '#lv-view'), full, 'the view before the land differs');
  await slider(page, '#lv-k', 30);
  assert(/^Drawing 30 of 62: /.test(await text(page, '#lv-step')));
  // the map beside the view is drawn at four times its grid, so its numbers stay sharp, and its key names each mark
  assert.equal(await page.$eval('#lv-map', c => c.width), 960);
  assert.equal(await page.locator('#lv-key li').count(), 5);
  // as the Spectrum shows it, the land is white on white until the colours go on
  const coloured = await pixels(page, '#lv-view');
  await page.check('#lv-real');
  assert.notEqual(await pixels(page, '#lv-view'), coloured, 'the real screen hides the lines');
  await slider(page, '#lv-k', 63);
  assert.equal(await pixels(page, '#lv-view'), full, 'the colours go on at the end');
  await page.uncheck('#lv-real');
  await page.selectOption('#lv-place', '12,41');
  assert(/^Finished/.test(await text(page, '#lv-step')));
  const tower = await pixels(page, '#lv-view');
  await page.locator('#lv-dirs button').nth(4).click();
  assert.notEqual(await pixels(page, '#lv-view'), tower, 'turning south draws another view');
  assert.equal(await page.locator('#lv-dirs button').nth(4).getAttribute('aria-pressed'), 'true');
  // a day: two steps onto plains on horseback cost an hour each, a mountain on foot 8 half hours
  await page.locator('#time').scrollIntoViewIfNeeded();
  await page.locator('#dp-btns button', { hasText: /^Plains$/ }).click();
  assert(/costs 2 half hours/.test(await text(page, '#dp-log')));
  assert.equal(await page.locator('#dp-bar span.used').count(), 2);
  await page.uncheck('#dp-horse');
  await page.locator('#dp-btns button', { hasText: /^Mountains$/ }).click();
  assert(/costs 8 half hours/.test(await text(page, '#dp-log')));
  assert.equal(await page.locator('#dp-bar span.used').count(), 10);
  await page.locator('#dp-btns button', { hasText: 'Start the day again' }).click();
  assert.equal(await page.locator('#dp-bar span.used').count(), 0);
  // the fear: the Moon Ring sum of Discoveries, then Morkin's distance in place of Luxor's
  await page.locator('#fear').scrollIntoViewIfNeeded();
  await page.evaluate(() => { const set = (id, v) => { const e = document.getElementById(id); e.value = v; }; set('if-m', 53); set('if-l', 127); set('if-c', 12); set('if-s', 9); set('if-k', 255); document.getElementById('if-k').dispatchEvent(new Event('input')); });
  assert(/= 306\b/.test(await text(page, '#if-sum')), await text(page, '#if-sum'));
  assert(/quite cold/.test(await text(page, '#if-out')));
  await slider(page, '#if-l', 5);
  assert(/= 184\b/.test(await text(page, '#if-sum')));
  assert(/Ice Fear is mild/.test(await text(page, '#if-out')));
  // the choose page: every find on the map, the creatures and horses drawn from the game's figures
  await page.locator('#choose').scrollIntoViewIfNeeded();
  assert.equal(await page.locator('#ch-things tr').count(), 15, 'a heading and 14 things');
  assert.equal(await page.locator('#ch-things canvas').count(), 5);
  assert(await inked(page, '#ch-things canvas >> nth=1') > 50, 'the dragon is drawn');
  assert(/Waters of Life\s*78/.test(await text(page, '#ch-things')));
  // the words: an unused word shows its five-bit codes
  await page.locator('#words').scrollIntoViewIfNeeded();
  assert.equal(await page.locator('#wd-list button').count(), 251);
  assert.equal(await page.locator('#wd-list button.unused').count(), 8);
  await page.locator('#wd-list button', { hasText: /^163 land$/ }).click();
  assert(/Word 163, "land"/.test(await text(page, '#wd-bits')));
  assert.equal(await page.locator('#wd-bits span').count(), 5, 'a length code and four letters');

  // Play: Start, then 5 (south) and Q walk Luxor a square; the map follows him.
  await page.goto(url + 'play.html');
  await page.locator('#pl-over button', { hasText: 'Start' }).click();
  await page.waitForFunction(() => window.LOMPlay.rt && window.LOMPlay.rt.frame > 100);
  const lux = () => page.evaluate(() => [window.LOMPlay.rt.M[0x6C00], window.LOMPlay.rt.M[0x6C01]]);
  assert.deepEqual(await lux(), [12, 41]);
  const tap = async k => { await page.keyboard.down(k); await page.waitForTimeout(120); await page.keyboard.up(k); await page.waitForTimeout(1500); };
  await tap('Digit5'); await tap('KeyQ');
  await page.waitForFunction(() => window.LOMPlay.rt.M[0x6C01] === 42, null, { timeout: 15000 });
  assert.deepEqual(await lux(), [12, 42], "Luxor walked south a square");
  assert(await inked(page, '#pl-mapcv') > 1000, 'the war map is drawn');
  before = await pixels(page, '#pl-mapcv');
  await page.click('#pl-mapbar [data-layer="targets"]');
  assert.notEqual(await pixels(page, '#pl-mapcv'), before, 'the armies\' targets are drawn');

  // Discoveries: the overlay row and the unused words are built.
  await page.goto(url + 'discoveries.html');
  assert(/NEW GAME/.test(await text(page, '#dv-keys')));
  assert(/midnight/.test(await text(page, '#dv-words')) && /land/.test(await text(page, '#dv-words')));

  // Graphics: 17 figures by day and by night, the land's sizes, 32 shields, the font, the loading picture.
  await page.goto(url + 'graphics.html');
  assert.equal(await page.locator('#gx-figs canvas').count(), 17);
  const fig = '#gx-figs canvas >> nth=2';
  assert(await inked(page, fig) > 50, 'Doomdark\'s riders are drawn');
  before = await pixels(page, fig);
  await page.click('#gx-night');
  assert.equal(await page.locator('#gx-night').getAttribute('aria-pressed'), 'true');
  assert.notEqual(await pixels(page, fig), before, 'the night colours differ');
  assert.equal(await page.locator('#gx-sizes canvas').count(), 8, 'eight sizes of a kind of place');
  before = await pixels(page, '#gx-sizes canvas >> nth=0');
  await page.locator('#gx-kinds button').nth(3).click();
  assert.notEqual(await pixels(page, '#gx-sizes canvas >> nth=0'), before, 'another kind draws other pictures');
  assert(/16,618/.test(await text(page, '#gx-bytes')));
  assert.equal(await page.locator('#gx-shields canvas').count(), 32);
  assert(await inked(page, '#gx-font') > 1000, 'the font is drawn');
  assert(await inked(page, '#gx-load') > 5000, 'the loading picture is drawn');
  const marked = await pixels(page, '#gx-load');
  assert.equal(await page.locator('#gx-keys li').count(), 5);
  await page.uncheck('#gx-mark');
  assert.notEqual(await pixels(page, '#gx-load'), marked, 'the copies are marked');

  // Map: the whole land, a square clicked shows its view, the domains and the count of squares.
  await page.goto(url + 'levels.html');
  assert(await inked(page, '#mp-mapcv') > 5000, 'the map is drawn');
  await page.locator('#mp-mapcv').scrollIntoViewIfNeeded();
  const box = await page.locator('#mp-mapcv').boundingBox();
  await page.mouse.click(box.x + box.width * 12.5 / 64, box.y + box.height * (41.5 - 1) / 61);
  assert(/\(x 12, y 4[01]\)/.test(await text(page, '#mp-where')), await text(page, '#mp-where'));
  assert(await inked(page, '#mp-view') > 2000, 'the square\'s view is drawn');
  before = await pixels(page, '#mp-view');
  await page.locator('#mp-dirs button').nth(2).click();
  assert.notEqual(await pixels(page, '#mp-view'), before, 'looking east draws another view');
  before = await pixels(page, '#mp-mapcv');
  await page.click('#mp-layers [data-layer="things"]');
  assert.notEqual(await pixels(page, '#mp-mapcv'), before, 'the creatures and things are drawn');
  assert(await inked(page, '#mp-dom') > 5000, 'the domains are drawn');
  assert(/3,904/.test(await text(page, '#mp-count')));
  assert.equal(await page.locator('.pl-legend li').count(), 11, 'the map has a key');

  // A phone's width: no tab is wider than the screen.
  await page.setViewportSize({ width: 390, height: 844 });
  for (const file of ['index', 'how-it-works', 'play', 'discoveries', 'graphics', 'levels']) {
    await page.goto(url + file + '.html');
    await page.waitForTimeout(200);
    assert(!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), file + ' is wider than a phone');
  }
  assert.deepEqual(errors, []);
  await page.close();
  console.log('PASS: the tape load, the view drawn step by step, a day\'s steps, the Ice Fear, the choose page\'s finds, the words, Luxor walked on Play with the war map, the Discoveries widgets, every figure, size, shield, the font and the loading picture with its copies marked, the map and its key, a square\'s view and the domains; six tabs at a phone\'s width; no page errors.');
}

module.exports = { check };
if (require.main === module) {
  (async () => {
    const s = await start(process.argv.slice(2));
    try { await check(s.browser, s.base); } finally { await s.stop(); }
  })().catch(e => { console.error(e); process.exit(1); });
}
