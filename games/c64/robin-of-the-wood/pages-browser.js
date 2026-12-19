'use strict';
// Drive the four built tabs in Chromium and hold what they say against the game's own tables.
//   node games/c64/robin-of-the-wood/pages-browser.js [<site>] [--chromium <path>]
// The expected numbers are the game's, read off its bytes here: the map byte at $E9E8 for row 16,
// column 1 is $17, $CDB6's arithmetic gives "area covered" = bits / 8 * 5 and "overall" =
// that / 4 * (arrows + 1), and the Graphics tab's colours are the registers the game writes:
// $D025 = $09, $D026 = $0A and $D027 = $05 at $9A73-$9A82, the three character slots' own colours
// $0F, $02 and $01 at $B41B, $B50A and $BA45. work/sprite_colours.py holds the same colours
// against the emulator's own picture. A widget that stops agreeing with them fails this check.
const assert = require('assert/strict'), path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '../../..');
const { start, watchErrors } = require(path.join(ROOT, 'kit/scripts/play_browser.js'));

async function check(browser, base, out = null) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage(), errors = [];
  watchErrors(page, base, errors);
  const url = (file) => `${base}/c64/robin-of-the-wood/${file}.html`;
  const text = (id) => page.locator('#' + id).textContent();
  async function range(id, value) {
    await page.locator('#' + id).evaluate((el, n) => { el.value = n; el.dispatchEvent(new Event('input', { bubbles: true })); }, value);
  }
  // A canvas is drawn when it holds more than one colour.
  async function drawn(id) {
    const colours = await page.locator('#' + id).evaluate((el) => {
      const d = el.getContext('2d').getImageData(0, 0, el.width, el.height).data;
      const seen = new Set();
      for (let i = 0; i < d.length; i += 4) seen.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]);
      return seen.size;
    });
    assert(colours > 1, `#${id} is blank`);
  }
  // A figure is copied 32 bytes into its two-sprite window, so the window's first ten rows are
  // empty above it: ink at the top of the canvas means the picture was drawn from its own first
  // byte, which shears it. rows is how many 42-row window rows to check, rowPx their height.
  async function emptyTop(id, rows, rowPx) {
    const ink = await page.locator('#' + id).evaluate((el, [rows, rowPx]) => {
      const d = el.getContext('2d').getImageData(0, 0, el.width, el.height).data;
      let n = 0;
      for (let y = 0; y < rows * rowPx; y++) for (let x = 0; x < el.width; x++) {
        const i = (y * el.width + x) * 4;
        if (d[i] !== 0x15 || d[i + 1] !== 0x17 || d[i + 2] !== 0x1b) n++;
      }
      return n;
    }, [rows, rowPx]);
    assert.equal(ink, 0, `#${id} draws in the empty top of the sprite window`);
  }
  async function settled() {
    await page.waitForFunction(() => {
      const el = document.getElementById('mw-read') || document.getElementById('rw-pos');
      return el && !/Loading/.test(el.textContent);
    });
  }
  async function photos(file) {
    if (!out) return;
    fs.mkdirSync(out, { recursive: true });
    for (const section of await page.locator('main section').all()) {
      await section.scrollIntoViewIfNeeded();
      await section.screenshot({ path: path.join(out, `${file}-${await section.getAttribute('id')}.png`) });
    }
    await page.evaluate(() => scrollTo(0, 0));
  }

  // 01 · How it works. The map byte at $E9E8 + 16 * 16 + 1 is $17, and a step right moves the
  // column, a step down the row, wrapping at 16 and 20.
  await page.goto(url('index'));
  await settled();
  assert.match(await text('rw-pos'), /column 1, row 16/, 'the page opens on row 16, column 1');
  assert.match(await text('rw-pos'), /picture \$17/, 'row 16, column 1 is picture $17');
  await page.locator('[data-step="right"]').click();
  assert.match(await text('rw-pos'), /column 2, row 16/, 'a step right moves the column');
  await page.locator('[data-step="down"]').click();
  assert.match(await text('rw-pos'), /column 2, row 17/, 'a step down moves the row');
  for (let i = 0; i < 3; i++) await page.locator('[data-step="down"]').click();
  assert.match(await text('rw-pos'), /row 0/, 'the row wraps at 20');
  for (let i = 0; i < 3; i++) await page.locator('[data-step="up"]').click();
  assert.match(await text('rw-pos'), /column 2, row 17/, 'and back down again');
  // the swing's reach: ($76 >> 3) + 1 to + 5, against the character row 12
  await range('rw-row', 48);
  assert.match(await text('rw-reach-read'), /rows 7 to 11/, 'y 48 paints rows 7 to 11');
  assert.match(await text('rw-reach-read'), /not reached/, 'and stops above row 12');
  await range('rw-row', 56);
  assert.match(await text('rw-reach-read'), /rows 8 to 12/, 'y 56 paints rows 8 to 12');
  assert.match(await text('rw-reach-read'), /hit/, 'and covers row 12');
  // the shop: three bags a purchase, the sword first, the band at $CD6F
  await page.locator('[data-buy="sword"]').click();
  assert.match(await text('rw-shop-state'), /Sword held.*gold 5/s, 'the sword costs three of eight bags');
  await page.locator('[data-buy="bow"]').click();
  assert.match(await text('rw-shop-state'), /arrows 10.*gold 2/s, 'the bow brings ten arrows and costs three');
  await page.locator('[data-buy="magic"]').click();
  assert.match(await text('rw-shop-say'), /Three bags are the price. Robin has 2/, 'eight bags buy the sword and the bow, not a charmed arrow');
  await page.locator('[data-buy="reset"]').click();
  await page.locator('[data-buy="bow"]').click();
  assert.match(await text('rw-shop-say'), /until the sword/, 'the bow comes after the sword');
  await page.locator('[data-buy="sword"]').click();
  await page.locator('[data-buy="bow"]').click();
  await page.locator('#rw-band').uncheck();
  await page.locator('[data-buy="magic"]').click();
  assert.match(await text('rw-shop-say'), /does not look up/, 'outside the band the Ent does nothing');
  await page.locator('#rw-band').check();
  await page.locator('[data-buy="reset"]').click();
  assert.match(await text('rw-shop-state'), /Sword —.*gold 8/s, 'Start again restores the eight bags');
  for (const id of ['rw-screen', 'rw-map', 'rw-strips', 'rw-reach']) await drawn(id);
  await page.waitForTimeout(400);
  for (const id of ['rw-walk', 'rw-swing']) await drawn(id);
  // the walk picture is copied 32 bytes into its two-sprite window, so nothing above row 10
  await emptyTop('rw-walk', 10, 6);
  await page.waitForFunction(() => document.querySelectorAll('#rw-music [data-tune]').length > 0, null, { timeout: 15000 });
  await page.locator('#rw-music [data-tune="0"]').click();
  await page.waitForFunction(() => {
    const el = document.querySelector('#rw-music [data-g="vol"]');
    return el && /^\d+$/.test(el.textContent.trim());
  }, null, { timeout: 15000 });
  // $8DD4 sets $D418 = $1F, so the player has volume 15 to play a tune with
  assert.equal((await page.locator('#rw-music [data-g="vol"]').textContent()).trim(), '15', 'the player sets the chip\'s volume');
  await page.locator('#rw-music [data-stop]').click();
  await photos('index');

  // 02 · Maps. The picker walks the table in order and the readout names the map byte.
  await page.goto(url('levels'));
  await settled();
  assert.match(await text('mw-read'), /Map row 16, column 1/, 'the tab opens on row 16, column 1');
  assert.match(await text('mw-read'), /byte \$17/, 'whose map byte is $17');
  assert.match(await text('mw-read'), /picture \$17/, 'and whose picture is $17');
  assert.match(await text('mw-read'), /no path list/, 'rows 16 to 19 draw no path list');
  // the layer buttons would change nothing on a screen with no path list, so they are left out of use
  assert(await page.locator('[data-mw-layer="picture"]').isDisabled(), 'the layer buttons are off on a screen with no path');
  await page.locator('#mw-pick').selectOption('0');
  assert.match(await text('mw-read'), /Map row 0, column 0/, 'the picker jumps to the first screen');
  assert.match(await text('mw-read'), /a path list of its own/, 'row 0 draws one');
  await page.locator('#mw-next').click();
  assert.match(await text('mw-read'), /Map row 0, column 1/, 'and the arrow walks on');
  await page.locator('#mw-prev').click();
  assert.match(await text('mw-read'), /Map row 0, column 0/, 'and back');
  // the two lists apart, on a row that has a path: row 2, column 9 has two strips of its own
  await page.locator('#mw-pick').selectOption(String(2 * 16 + 9));
  assert(!(await page.locator('[data-mw-layer="picture"]').isDisabled()), 'the layer buttons are live on a screen that has a path');
  const both = await page.locator('#mw-view').evaluate((el) => el.toDataURL());
  await page.locator('[data-mw-layer="picture"]').click();
  assert.notEqual(await page.locator('#mw-view').evaluate((el) => el.toDataURL()), both, 'the path adds to the picture');
  await page.locator('[data-mw-layer="both"]').click();
  // and the same separation on the How it works tab, which draws row 2, column 9 for it
  await page.goto(url('index'));
  await settled();
  const strips = await page.locator('#rw-strips').evaluate((el) => el.toDataURL());
  await page.locator('[data-strip="picture"]').click();
  assert.notEqual(await page.locator('#rw-strips').evaluate((el) => el.toDataURL()), strips, 'the strip widget draws a screen with a path');
  await page.locator('[data-strip="ground"]').click();
  assert.notEqual(await page.locator('#rw-strips').evaluate((el) => el.toDataURL()), strips, 'and can draw the path alone');
  await page.locator('[data-strip="both"]').click();
  await page.goto(url('levels'));
  await settled();
  // the two $FF cells, rows 5 and 6 of column 9: the picture number is past the table, and the
  // canvas is left black because there is no picture to draw
  await page.locator('#mw-pick').selectOption(String(5 * 16 + 9));
  assert.match(await text('mw-read'), /byte \$ff/, 'row 5, column 9 is one of the two $FF cells');
  assert.match(await text('mw-read'), /past the picture table/, 'and says so');
  await page.locator('#mw-pick').selectOption('0');
  for (const id of ['mw-map', 'mw-view']) await drawn(id);
  await photos('levels');

  // 03 · Graphics. Every bank the page names is drawn, in the colours the game's own registers
  // hold: %01 the brown of $D025 = $09, %10 the sprite's own colour ($D027 = $05, green) and %11
  // the light red of $D026 = $0A (facts.md, "Graphics": a test sprite on the emulator drew the
  // pairs red, white and yellow with $D025 = 2, $D026 = 7 and $D027 = 1).
  await page.goto(url('graphics'));
  await page.waitForTimeout(500);
  for (const id of ['gx-hog', 'gx-walk', 'gx-swing', 'gx-creature', 'gx-walker']) await drawn(id);
  const coloursOf = (id) => page.locator('#' + id).evaluate((el) => {
    const d = el.getContext('2d').getImageData(0, 0, el.width, el.height).data, seen = new Set();
    for (let i = 0; i < d.length; i += 4) seen.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]);
    return [...seen].sort();
  });
  // C64.PAL: 5 green #56ac4d, 9 brown #553800, 10 light red #c46c71, on the plate's #15171b
  const ROBIN = ['196,108,113', '21,23,27', '85,56,0', '86,172,77'];
  assert.deepEqual(await coloursOf('gx-walk'), ROBIN, 'the walk is drawn in brown, green and light red');
  assert.deepEqual(await coloursOf('gx-swing'), ROBIN, 'and so is the swing');
  // the first character slot's colour is $0F, the light grey #b2b2b2 of C64.PAL 15
  assert((await coloursOf('gx-creature')).includes('178,178,178'), 'a character wears its own colour');
  await page.locator('[data-slot="1"]').click();
  await page.waitForTimeout(300);
  // the second slot is $02, the red #813338
  assert((await coloursOf('gx-creature')).includes('129,51,56'), 'the second slot colour is the red of $02');
  await page.locator('[data-slot="0"]').click();
  await page.waitForTimeout(300);
  const first = await page.locator('#gx-creature').evaluate((el) => el.toDataURL());
  await page.locator('[data-kind="1"]').click();
  await page.waitForTimeout(300);
  assert.notEqual(await page.locator('#gx-creature').evaluate((el) => el.toDataURL()), first, 'the last four pictures are drawn differently');
  assert(await page.locator('#gx-creature-sheet canvas').count() === 16, 'the sheet holds sixteen pictures');
  const hog = await page.locator('#gx-hog').evaluate((el) => el.toDataURL());
  await page.waitForTimeout(400);
  assert.notEqual(await page.locator('#gx-hog').evaluate((el) => el.toDataURL()), hog, 'the hedgehog walks through its four frames');
  const shifted = await page.locator('#gx-hog').evaluate((el) => el.toDataURL());
  await page.locator('[data-shift="2"]').click();
  assert.notEqual(await page.locator('#gx-hog').evaluate((el) => el.toDataURL()), shifted, 'the sub-cell shift moves the patch');
  await photos('graphics');

  // 04 · Discoveries. The Witch's five tiers and the panel's two figures.
  await page.goto(url('discoveries'));
  await page.locator('[data-flowers="0"]').click();
  assert.match(await text('dw-witch-read'), /clears the weapons/, 'no flowers: the weapons go');
  await page.locator('[data-flowers="1"]').click();
  assert.match(await text('dw-witch-read'), /column 11, row 6/, 'one flower: the fixed screen');
  await page.locator('[data-flowers="3"]').click();
  assert.match(await text('dw-witch-read'), /room of the castle/, 'three flowers: one of four screens, one of them the castle');
  await page.locator('[data-flowers="5"]').click();
  assert.match(await text('dw-witch-read'), /the shop stands on/, 'five flowers: the shop screen');
  await page.locator('[data-flowers="6"]').click();
  assert.match(await text('dw-witch-read'), /energy goes back to 38/, 'six flowers: the energy comes back');
  await range('dw-bits', 160);
  assert.match(await text('dw-numbers-read'), /“area covered” 100/, '160 bits are 100 per cent');
  await range('dw-arrows', 0);
  assert.match(await text('dw-numbers-read'), /“overall” 25/, '100 with no arrow is 25');
  await range('dw-bits', 16);
  assert.match(await text('dw-numbers-read'), /“area covered” 10/, '16 bits are 10 per cent');
  await range('dw-arrows', 2);
  assert.match(await text('dw-numbers-read'), /“overall” 06/, 'and two arrows make it 06, as the panel drew it');
  await photos('discoveries');

  // Every tab fits a phone and a tablet, and nothing threw.
  for (const width of [375, 768]) {
    await page.setViewportSize({ width, height: 900 });
    for (const file of ['index', 'levels', 'graphics', 'discoveries']) {
      await page.goto(url(file));
      await page.waitForTimeout(200);
      const size = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, viewport: innerWidth }));
      assert(size.scroll <= size.viewport + 1, `${file} overflows at ${width}: ${JSON.stringify(size)}`);
    }
  }
  assert.deepEqual(errors, [], 'browser errors');
  console.log('OK — four tabs: the map byte and its layers, the reach, the shop, the picker, the hedgehog walking with its sub-cell shift, every bank in the game\'s colours, the Witch and the panel, at 375 and 768 px');
  await ctx.close();
}

(async () => {
  const args = process.argv.slice(2), at = args.indexOf('--cdp');
  if (at >= 0) {
    const pw = require('playwright-core');
    const browser = await pw.chromium.connectOverCDP(args[at + 1]);
    try { await check(browser, args[at + 2] || 'http://127.0.0.1:8017', args[at + 3] || null); }
    finally { await browser.close(); }
  } else {
    const session = await start(args);
    try { await check(session.browser, session.base); } finally { await session.stop(); }
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
