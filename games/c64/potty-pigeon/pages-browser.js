'use strict';
// Drives Potty Pigeon's tabs other than Play in Chromium, on a wide and a narrow window, with real
// clicks and a pointer: every picture loads, every canvas the page draws holds a picture, each
// widget answers (the frame's bands, the landscape's buttons, the nest's twigs, the sprite cards'
// pause, the character set's names, the two loops, the level keys, the unused pictures, the memory
// map, the shop signs), both tune players are built, nothing is wider than the window, and no page
// raises an error. Run after building the site:
//   node games/c64/potty-pigeon/pages-browser.js [<site>] [--chromium <path>]
const assert = require('assert');
const path = require('path');
const { start, watchErrors } = require(path.join(__dirname, '..', '..', '..', 'kit', 'scripts', 'play_browser.js'));

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const width of [1100, 380]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const errors = [];
      watchErrors(page, base, errors);
      const at = ` at width ${width}`;
      const open = async (tab) => {
        await page.goto(`${base}/c64/potty-pigeon/${tab}`, { waitUntil: 'load' });
        await page.waitForTimeout(300);
        const broken = await page.$$eval('main img', (ims) => ims.filter((im) => !(im.complete && im.naturalWidth > 0)).map((im) => im.getAttribute('src')));
        assert.deepStrictEqual(broken, [], `${tab}: every picture loads${at}`);
        const wide = await page.evaluate(() => document.documentElement.scrollWidth);
        assert(wide <= width + 1, `${tab}: the page is ${wide} pixels wide${at}`);
      };
      // the pixels of a canvas that differ from its top-left pixel
      const drawn = (sel) => page.$eval(sel, (c) => {
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] !== d[0] || d[i + 1] !== d[1] || d[i + 2] !== d[2]) n++; return n;
      });
      // the canvases that hold nothing, by their captions; frame $F9 is empty in the game itself
      const blank = (sel) => page.$$eval(sel, (cs) => cs.filter((c) => {
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        for (let i = 0; i < d.length; i += 4) if (d[i] !== d[0] || d[i + 1] !== d[1] || d[i + 2] !== d[2] || d[i + 3] !== d[3]) return false;
        return true;
      }).map((c) => (c.closest('figure') || c).textContent.trim() || c.getAttribute('aria-label')).filter((t) => !/\$F9\b/.test(t)));
      const text = (sel) => page.locator(sel).textContent();
      const click = async (sel) => { await page.locator(sel).scrollIntoViewIfNeeded(); await page.click(sel); await page.waitForTimeout(150); };

      // Overview: the shops, and each sign button names its sign
      await open('index.html');
      assert(await drawn('#pp-shops') > 1000, `the shops drew${at}`);
      await click('[data-sign="just"]');
      assert.match(await text('#pp-shops-out'), /JUST MICRO/, `the JUST MICRO button${at}`);
      await click('[data-sign="wizard"]');
      assert.match(await text('#pp-shops-out'), /Wizard/, `the Wizard dev. button${at}`);

      // How it works: the frame and its bands, the landscape, the nest, the tables
      await open('how-it-works.html');
      assert(await drawn('#pp-frame') > 10000, `the frame drew${at}`);
      const bands = await page.$$('#pp-band-btns button');
      assert(bands.length >= 4, `the frame has its band buttons${at}`);
      const before = await text('#pp-band-out');
      await click('#pp-band-btns button:nth-child(2)');
      assert.notEqual(await text('#pp-band-out'), before, `a band button explains its band${at}`);
      assert(await drawn('#pp-bands') > 100, `a band button marks its band${at}`);
      assert(await drawn('#pp-map') > 1000, `the landscape drew${at}`);
      await click('[data-go="268"]');
      assert.match(await text('#pp-map-out'), /Columns 2\d\d to/, `The castle moves the view${at}`);
      await click('[data-go="196"]');
      assert.match(await text('#pp-map-out'), /Columns 19\d to/, `The shops moves the view${at}`);
      const nest0 = await page.$eval('#pp-nest', (c) => c.toDataURL());
      for (let i = 0; i < 10; i++) await click('#pp-twig');
      assert.match(await text('#pp-nest-out'), /10/, `ten twigs${at}`);
      assert.notEqual(await page.$eval('#pp-nest', (c) => c.toDataURL()), nest0, `the twigs build the nest${at}`);
      await click('#pp-twig-reset');
      assert.equal(await page.$eval('#pp-nest', (c) => c.toDataURL()), nest0, `Start again empties the nest${at}`);
      assert.deepStrictEqual(await blank('#pp-hazards canvas, #pp-levels canvas'), [], `every picture in the tables drew${at}`);

      // Sound: the tunes
      await open('sound.html');
      assert.equal(await page.$$eval('#pp-music [data-tune]', (b) => b.length), 5, `the five tunes${at}`);

      // Graphics: the cards, the stills, the unused sheet, the character set and its names
      await open('graphics.html');
      const cards = await page.$$eval('#pp-cards canvas', (c) => c.length);
      assert(cards >= 10, `${cards} sprite cards${at}`);
      assert.deepStrictEqual(await blank('#pp-cards canvas, #pp-stills canvas, #pp-unused-moving canvas, #pp-unused canvas'), [], `every sprite picture drew${at}`);
      const pressed = await page.$eval('#pp-pause', (b) => b.getAttribute('aria-pressed'));
      await click('#pp-pause');
      assert.notEqual(await page.$eval('#pp-pause', (b) => b.getAttribute('aria-pressed')), pressed, `Pause answers${at}`);
      assert(await drawn('#pp-chars') > 1000, `the character set drew${at}`);
      await page.locator('#pp-chars').scrollIntoViewIfNeeded();
      const box = await page.locator('#pp-chars').boundingBox();
      await page.locator('#pp-chars').hover({ position: { x: box.width * 0.55, y: box.height * 0.55 } });
      await page.waitForTimeout(150);
      assert.match(await text('#pp-char-out'), /\$[0-9A-F]{2}/, `pointing at a character names it${at}`);

      // Discoveries: the two loops, the level keys, the unused pictures, the memory map, the fall
      await open('discoveries.html');
      await click('[data-loop="meant"]');
      assert.equal(await page.$eval('[data-loop="meant"]', (b) => b.getAttribute('aria-pressed')), 'true', `the second loop${at}`);
      const loop = await text('#pp-loop-out');
      await click('[data-loop="sold"]');
      assert.notEqual(await text('#pp-loop-out'), loop, `the loops say different things${at}`);
      const img0 = await page.$eval('#pp-level-img', (i) => i.getAttribute('src'));
      await click('#pp-levels-pick [data-step="1"]');
      await page.waitForTimeout(300);
      assert.notEqual(await page.$eval('#pp-level-img', (i) => i.getAttribute('src')), img0, `the next level${at}`);
      assert(await page.$eval('#pp-level-img', (i) => i.complete && i.naturalWidth > 0), `the level picture loads${at}`);
      const n = await page.$$eval('#pp-unused-select option', (o) => o.length);
      for (let i = 0; i < n; i++) {
        await page.selectOption('#pp-unused-select', { index: i });
        await page.waitForTimeout(60);
        if (!/\$F9\b/.test(await text('#pp-unused-out'))) assert(await drawn('#pp-unused-cv') > 0, `unused picture ${i} drew${at}`);
      }
      assert(await drawn('#pp-mem') > 1000, `the memory map drew${at}`);
      const mem = await page.$$('#pp-mem-btns button');
      assert(mem.length >= 3, `the memory map's buttons${at}`);
      const m0 = await text('#pp-mem-out');
      await click('#pp-mem-btns button:nth-child(1)');
      assert.notEqual(await text('#pp-mem-out'), m0, `a memory button explains its leftover${at}`);
      assert(await page.$$eval('#pp-fall [data-tune]', (b) => b.length) >= 1, `the falling sparrow's player${at}`);

      assert.deepStrictEqual(errors, [], `console errors${at}`);
      await page.close();
    }
    console.log('OK - Overview, How it works, Sound, Graphics and Discoveries: pictures, widgets, players, wide and narrow');
  } finally { await stop(); }
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
