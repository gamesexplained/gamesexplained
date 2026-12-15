'use strict';
// Attack of the Mutant Camels' pages in Chromium: each tab's widgets from their first state, and
// what they must show.
// Play: the title, and fire (Z) starting a game in sector 1 with the ground drawn.
// How it works: the first scene's still, the hit buttons, the 31 sectors' table, a scene replayed.
// Discoveries: the camel_x stepper's four presets and what each says about a hit; the replay of a
// camel close to the ship counting hits only while it is left of camel_x 128; the clock's replay
// marking its four bolts on the dial; the camels let through leaving the high score 0000000.
// Graphics: the sprite cells and the chips for the shapes seen, the logo slider, the mountains.
// Overview: every link to another tab lands on a section that is there.
// On every page, no error.
// Run after kit/scripts/build.py; argv as play_browser.js.
const assert = require('assert/strict'), path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { start, watchErrors } = require(path.join(ROOT, 'kit/scripts/play_browser.js'));

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  const errors = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    watchErrors(page, base, errors);
    const url = (f) => base + '/c64/attack-of-the-mutant-camels/' + f;
    const text = (sel) => page.locator(sel).textContent();
    // the number of a canvas's pixels in one colour, and how many differ from its top-left one
    const colour = (sel, rgb) => page.locator(sel).evaluate((c, rgb) => {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] === rgb[0] && d[i + 1] === rgb[1] && d[i + 2] === rgb[2]) n++;
      return n;
    }, rgb);
    const drawn = (sel) => page.locator(sel).evaluate((c) => {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] !== d[0] || d[i + 1] !== d[1] || d[i + 2] !== d[2]) n++;
      return n;
    });
    const waitText = (sel, re, ms, what) => page.waitForFunction(([s, r]) => {
      const e = document.querySelector(s); return e && new RegExp(r).test(e.textContent);
    }, [sel, re.source], { timeout: ms }).catch(() => assert.fail(what));
    // wait for a test on the page to come true, as a slower machine runs the port later
    const until = async (test, ms, what) => {
      for (const end = Date.now() + ms; !(await test()); await page.waitForTimeout(250)) {
        if (Date.now() > end) assert.fail(what);
      }
    };

    // Play
    await page.goto(url('play.html'));
    await page.locator('#amc-screen').scrollIntoViewIfNeeded();
    const GROUND = [74, 74, 74];
    await until(async () => await drawn('#amc-screen') > 20000, 30000, 'the title page is drawn');
    assert.equal(await colour('#amc-screen', GROUND), 0, 'the title page has no ground');
    await page.keyboard.down('KeyZ'); await page.waitForTimeout(300); await page.keyboard.up('KeyZ');
    await waitText('#amc-out', /sector 1 · player 1 · jets 5/, 10000, 'fire on the title starts a game');
    await until(async () => await colour('#amc-screen', GROUND) > 50000, 30000, 'the game draws the ground');

    // How it works
    await page.goto(url('how-it-works.html'));
    await waitText('#amc-scene-out', /\S/, 60000, 'the first scene shows a still');
    const hit0 = await text('#amc-hit-read');
    await page.click('#amc-hit-16');
    assert.notEqual(await text('#amc-hit-read'), hit0, '16 hits change the camel');
    await page.click('#amc-hit-next');
    assert.equal(await page.locator('#amc-sectors tbody tr').count(), 31, 'a row for each of the 31 sectors');
    await page.click('[data-scene="warp"]');
    await waitText('#amc-scene-out', /frame/, 60000, 'the hyperwarp scene plays');

    // Discoveries
    await page.goto(url('discoveries.html'));
    const says = {
      127: /carry is clear[\s\S]*48 pixels apart[\s\S]*a hit\./,
      128: /carry is set[\s\S]*overlap by 2 pixels[\s\S]*no hit\./,
      10: /wraps round[\s\S]*front's first 8 pixels[\s\S]*no hit\./,
      21: /never draws the back[\s\S]*a hit\./,
    };
    for (const [x, re] of Object.entries(says)) {
      await page.click(`[data-x="${x}"]`);
      assert.match(await text('#amc-x-read'), re, 'camel_x ' + x);
    }
    assert(await drawn('#amc-strip') > 1000 && await drawn('#amc-zoom') > 1000, 'the strip and the zoom are drawn');
    // the ship at the right, a camel walking up close: bullets reach it at 128 or more, none scores
    await page.click('[data-range="near:790:1040"]');
    await page.waitForFunction(() => document.querySelector('[data-range="near:790:1040"]').getAttribute('aria-pressed') !== 'true'
      && /below 128: [1-9]/.test(document.getElementById('amc-range-out').textContent), null, { timeout: 60000 })
      .catch(() => assert.fail('the replay of a camel close to the ship plays to its end'));
    const counts = (await text('#amc-range-out')).match(/128 or more: (\d+) bullets reached its top half, (\d+) scored · below 128: (\d+) reached it, (\d+) scored/);
    assert(counts, 'the replay counts the bullets: ' + await text('#amc-range-out'));
    assert(+counts[1] > 0 && +counts[2] === 0, 'at 128 or more bullets reach the camel and none scores: ' + counts[0]);
    assert(+counts[4] > 0, 'below 128 bullets score: ' + counts[0]);
    // the clock: the replay's bolts start in the open half, two at its first tick
    await page.locator('#amc-spell').scrollIntoViewIfNeeded();
    await page.click('#amc-spell-go');
    await waitText('#amc-dial-read', /bolts started at 243, 130, 209, 130/, 60000, 'the dial marks the four bolts of the replay');
    assert(await drawn('#amc-dial') > 500, 'the clock dial is drawn');
    assert(await drawn('#amc-bolts') > 200, 'the two bolts are drawn');
    await page.click('#amc-llama-go');
    await waitText('#amc-llama-out', /0000000/, 60000, 'letting the camels through ends with the high score 0000000');

    // Graphics
    await page.goto(url('graphics.html'));
    await waitText('#amc-gfx-out', /frame/, 60000, 'the sprites scene shows a frame');
    assert.equal(await page.locator('#amc-gfx-seen span').count(), 35, 'a chip for every shape from $C0 to $E2');
    await page.click('[data-gfx="fight"]');
    await until(async () => await page.locator('#amc-gfx-seen span.on').count() >= 14, 60000,
      'the fight shows the camel, the ship and the bullet');
    for (const c of ['#amc-pieces', '#amc-logo', '#amc-charset']) {
      if (await page.locator(c).count()) assert(await drawn(c) > 500, c + ' is drawn');
    }
    const mtn = await page.locator('#amc-mtn').evaluate((e) => e.value);
    await page.click('#amc-mtn-right');
    assert.notEqual(await page.locator('#amc-mtn').evaluate((e) => e.value), mtn, 'the mountains step');

    // Overview: the links into other tabs land on sections that are there
    await page.goto(url('index.html'));
    const links = await page.$$eval('main a[href*=".html#"]', (as) => as.map((a) => a.getAttribute('href')));
    assert(links.length >= 5, 'the Overview links into the other tabs');
    for (const href of links) {
      const [file, id] = href.split('#');
      const p2 = await ctx.newPage();
      watchErrors(p2, base, errors);
      await p2.goto(url(file));
      assert.equal(await p2.locator('#' + id).count(), 1, href + ' lands on a section');
      await p2.close();
    }

    assert.deepEqual(errors, [], 'no errors on the pages');
    console.log('ok: Attack of the Mutant Camels: Play, How it works, Discoveries, Graphics and the Overview');
  } catch (e) {
    console.log('FAIL: ' + e.message);
    process.exitCode = 1;
  } finally {
    await stop();
  }
})();
