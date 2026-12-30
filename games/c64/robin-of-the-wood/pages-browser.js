'use strict';
// Drive the built tabs in Chromium and hold what their scenes say against the game's own outcome.
//   node games/c64/robin-of-the-wood/pages-browser.js [<site>] [--chromium <path>]
// Every widget runs the game's code through reference/robin-page.js; test_scenes.js checks the
// same scenes in node. This check is that the pages load the machine, draw, and report what the
// game did: a soldier's bolt costs 5, the Ent sells the sword, a swing from the bank passes over a
// soldier, three charmed arrows win and a second press goes back to the room, the staff and the
// sword fell one at the same moment, six flowers refill Robin's energy, the King's soldiers take
// him to the blue rooms, the Hermit heals him, the map draws 318 screens and the four pictures it
// never names, and the Graphics tab's figures move, each tile keeping its size as its notes
// change. No tab may overflow a phone's width or log an error.
const assert = require('assert/strict'), path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { start, watchErrors } = require(path.join(ROOT, 'kit/scripts/play_browser.js'));

async function check(browser, base) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage(), errors = [];
  watchErrors(page, base, errors);
  const url = (file) => `${base}/c64/robin-of-the-wood/${file}.html`;
  // a widget runs only while it is on the screen
  async function show(id) { await page.locator('#' + id).scrollIntoViewIfNeeded(); }
  async function says(id, re, what, timeout = 30000) {
    await show(id);
    await page.waitForFunction(([id, src]) => new RegExp(src).test(document.getElementById(id).textContent),
      [id, re.source], { timeout }).catch(async () => {
      assert.fail(`${what}: #${id} reads "${await page.locator('#' + id).textContent()}"`);
    });
  }
  // A canvas is drawn when it holds more than one colour; a widget starts its machine when it
  // comes on the screen, so give it a while.
  async function drawn(id, timeout = 30000) {
    await show(id);
    await page.waitForFunction((id) => {
      const el = document.getElementById(id);
      const d = el.getContext('2d').getImageData(0, 0, el.width, el.height).data;
      const seen = new Set();
      for (let i = 0; i < d.length; i += 4 * 7) seen.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]);
      return seen.size > 1;
    }, id, { timeout }).catch(() => assert.fail(`#${id} is blank`));
  }

  await page.goto(url('index'));
  for (const img of await page.locator('main img').all()) {
    assert(await img.evaluate((el) => el.complete && el.naturalWidth > 0), 'an Overview picture did not load');
  }

  await page.goto(url('how-it-works'));
  await show('rw-hurt-cv');
  await page.locator('[data-hurt="soldier"]').click();
  await says('rw-hurt-say', /\b33\b/, 'a bolt leaves 33 of 38');
  await drawn('rw-hurt-cv');
  await show('rw-shop-cv');
  await page.locator('[data-buy="sword"]').click();
  await says('rw-shop-say', /the sword/, 'the Ent sells the sword');
  await drawn('rw-swing-cv');
  await show('rw-swing-cv');
  await page.locator('[data-y="46"]').click();
  await page.locator('#rw-swing-soldier').click();
  await says('rw-swing-say', /passes over/, 'up the bank the blade passes over the soldier', 60000);
  // the ending: the button wins the game, a second press goes back to the room, a third wins again
  await show('rw-win-cv');
  await page.waitForFunction(() => !document.getElementById('rw-win-go').disabled, null, { timeout: 30000 });
  await page.locator('#rw-win-go').click();
  await says('rw-win-say', /CONGRATULATIONS/, 'three charmed arrows in the room win', 60000);
  await page.locator('#rw-win-go').click();
  await says('rw-win-say', /before Robin has the arrows/, 'a second press goes back to the room');
  assert.match(await page.locator('#rw-win-go').textContent(), /Carry three/, 'the button offers the arrows again');
  await page.locator('#rw-win-go').click();
  await says('rw-win-say', /CONGRATULATIONS/, 'a third press wins again', 60000);

  await page.goto(url('discoveries'));
  await show('rw-witch-cv');
  await page.locator('[data-flowers="6"]').click();
  await says('rw-witch-say', /38/, 'six flowers fill Robin back up to 38', 60000);
  await drawn('rw-witch-pic');
  await show('rw-king-cv');
  await page.locator('#rw-king-go').click();
  await says('rw-king-say', /blue rooms/, 'the King has Robin taken to the blue rooms', 60000);
  await show('rw-hermit-cv');
  await page.locator('#rw-hermit-go').click();
  await says('rw-hermit-say', /38/, 'the Hermit heals Robin to 38', 60000);
  await show('rw-sword-staff');
  await page.waitForFunction(() => !document.getElementById('rw-sword-go').disabled, null, { timeout: 30000 });
  await page.locator('#rw-sword-go').click();
  await says('rw-sword-say0', /falls after/, 'the staff fells the soldier', 60000);
  await says('rw-sword-say1', /falls after/, 'the sword fells the soldier', 60000);
  const after = await page.evaluate(() => ['rw-sword-say0', 'rw-sword-say1'].map((id) => document.getElementById(id).textContent.match(/after ([\d.]+)/)[1]));
  assert.equal(after[0], after[1], 'the staff and the sword fell the soldier at the same moment');
  await drawn('rw-crash-cv');
  await drawn('rw-rooms-cv');

  await page.goto(url('levels'));
  await says('lv-map-say', /318 drawn/, 'the map draws 318 screens', 60000);
  await drawn('lv-map-cv');
  await drawn('lv-one');
  await says('lv-unused-say', /4 of 4/, 'the four unused pictures are drawn');

  await page.goto(url('graphics'));
  await show('gx-cast');
  await page.waitForFunction(() => document.querySelectorAll('#gx-cast canvas').length > 6, null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  for (const id of ['gx-robin', 'gx-soldier', 'gx-bishop', 'gx-hermit', 'gx-hog']) {
    await show(id);
    const ink = await page.locator('#' + id + ' canvas').first().evaluate((el) => {
      const d = el.getContext('2d').getImageData(0, 0, el.width, el.height).data;
      const seen = new Set();
      for (let i = 0; i < d.length; i += 4 * 3) seen.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]);
      return seen.size;
    });
    assert(ink > 2, `#${id} draws no figure`);
  }
  // the tiles keep their size and place as the notes under them change: five seconds take in
  // the Bishop walking left and Robin's first swing
  await show('gx-robin');
  const boxes = new Map();
  for (let i = 0; i < 50; i++) {
    const now = await page.evaluate(() => [...document.querySelectorAll('#gx-cast .gx-tile')].map((t) => {
      const b = t.getBoundingClientRect();
      return [t.querySelector('span').textContent, [b.left, b.top + scrollY, b.width, b.height].map(Math.round).join(',')];
    }));
    for (const [name, box] of now) boxes.set(name, (boxes.get(name) || new Set()).add(box));
    await page.waitForTimeout(100);
  }
  for (const [name, seen] of boxes) assert.equal(seen.size, 1, `the cast's tile "${name}" moves or changes size: ${[...seen].join(' / ')}`);
  await drawn('gx-load-cv');

  for (const width of [375, 768]) {
    await page.setViewportSize({ width, height: 900 });
    for (const file of ['index', 'how-it-works', 'discoveries', 'levels', 'graphics', 'sound']) {
      await page.goto(url(file));
      await page.waitForTimeout(200);
      const size = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, viewport: innerWidth }));
      assert(size.scroll <= size.viewport + 1, `${file} overflows at ${width}: ${JSON.stringify(size)}`);
    }
  }
  assert.deepEqual(errors, [], 'browser errors');
  console.log('OK — six tabs: the bolt, the shop, the bank, the ending and its replay, the staff and the sword, the Witch, the King, the Hermit, 318 screens of the map, the unused pictures and the moving cast, run by the game\'s own code');
  await ctx.close();
}

(async () => {
  const args = process.argv.slice(2), at = args.indexOf('--cdp');
  if (at >= 0) {
    const pw = require('playwright-core');
    const browser = await pw.chromium.connectOverCDP(args[at + 1]);
    try { await check(browser, args[at + 2] || 'http://127.0.0.1:8017'); }
    finally { await browser.close(); }
  } else {
    const session = await start(args);
    try { await check(session.browser, session.base); } finally { await session.stop(); }
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
