'use strict';
// Drives Ancipital's pages in Chromium with real keys and clicks and checks what each one does.
// Play: the title from the loader's hand-over, fire to start, the help (H) and back, the bomb (B),
// on a wide and a narrow window, with no errors. The other tabs, wide and narrow: their pictures
// load and their widgets answer (a Jump-Turn, the win, room 68's crash, the G goat, the key chain, every
// creature, the map), and the site switches no section on the screen to skipping. Play is watched
// on the page's own clock (pageClock), so a slow machine sees the same frames as a fast one.
const assert = require('assert');
const { start, watchErrors, pageClock } = require('../../../kit/scripts/play_browser.js');

// the machine as a look sees it: the screen's 25 rows as text (the game's screen codes 1-26 are
// A-Z, 32-63 as ASCII), the frozen flag at $5E56, the lives at $5E6A and the turns of play
const look = () => {
  const p = document.getElementById('an-screen').anPlay;
  if (!p) return null;
  const text = (c) => (c >= 1 && c <= 26 ? String.fromCharCode(c + 64) : c >= 32 && c < 64 ? String.fromCharCode(c) : ' ');
  const rows = Array.from({ length: 25 }, (_, r) => Array.from(p.M.slice(0x0400 + r * 40, 0x0428 + r * 40), text).join(''));
  return { rows, frozen: p.M[0x5E56], lives: p.M[0x5E6A], passes: p.passes };
};
const shows = (s, words) => s.rows.some((r) => r.includes(words));
const lit = (px) => { let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] + px[i + 1] + px[i + 2] > 120) n++; return n; };

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const width of [1100, 380]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const errors = [];
      watchErrors(page, base, errors);
      const clock = await pageClock(page);
      await page.goto(`${base}/c64/ancipital/play.html`, { waitUntil: 'load' });
      const screen = page.locator('#an-screen');
      await screen.scrollIntoViewIfNeeded();
      const until = async (f, ms, what) => {
        let s = null;
        if (await clock.until(async () => { s = await page.evaluate(look); return s && f(s); }, ms, screen)) return s;
        assert.fail(`${what}, at width ${width}`);
      };
      // a key held for 150 ms of the page's time, so the game's frames in between see it
      const tap = async (key) => { await page.keyboard.down(key); await clock.run(150); await page.keyboard.up(key); };

      // the page's files load in real time, before its clock is held
      await page.waitForFunction(() => document.getElementById('an-screen').anPlay, null, { timeout: 20000 })
        .catch(() => assert.fail(`the game loads, at width ${width}`));
      await clock.hold();
      // the title, from the loader's hand-over
      const title = await until((s) => shows(s, 'PRESS FIRE TO START'), 8000, 'the title shows PRESS FIRE TO START');
      assert.equal(title.passes, 0, 'no turn of play on the title');
      const px = await page.locator('#an-screen').evaluate((cv) => Array.from(cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data));
      assert(lit(px) > 20000, 'the title drew on the canvas');

      // fire starts the game in the first room, FRUITFUL, with nine lives
      await tap('Space');
      const play = await until((s) => s.passes > 50, 8000, 'fire starts the game');
      assert(play.rows[2].includes('FRUITFUL'), 'the first room\'s wave is FRUITFUL');
      assert.equal(play.lives, 9, 'nine lives');

      // H: the action stops and the room's help shows; Enter goes back to the game
      await tap('KeyH');
      await until((s) => s.frozen !== 0, 4000, 'H stops the action');
      const help = await until((s) => shows(s, 'APPLES TO OPEN WALLS'), 6000, 'the help for FRUITFUL shows');
      await tap('Enter');
      await until((s) => s.frozen === 0 && s.passes > help.passes, 4000, 'a key leaves the help');

      // B: the body bomb costs a life. The burst of noise and the death sweep come first, and the
      // lives go down about 490 frames after the key, nearly 10 seconds at the game's speed, so the
      // wait is longer than the others
      await tap('KeyB');
      await until((s) => s.lives === 8, 30000, 'the bomb costs a life');

      assert.deepStrictEqual(errors, [], `console errors at width ${width}`);
      await page.close();
    }
    console.log('OK - Play: the title, fire, the help and the bomb, wide and narrow');

    for (const width of [1100, 380]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const errors = [];
      watchErrors(page, base, errors);
      // Once a page settles, the site stops drawing the sections off the screen (site/lib/site.js), and a
      // section on the screen only once it has left. Switched on the screen, a section holds nothing a
      // click can reach until the next frame; Playwright retries such a click with the page scrolled
      // another way, which can leave a widget that runs only on the screen, as the win does, off it
      await page.addInitScript(() => {
        window.switchedOnScreen = [];
        new MutationObserver((ms) => {
          for (const { target: s } of ms) {
            if (s.tagName !== 'SECTION' || !s.classList.contains('cv')) continue;
            const r = s.getBoundingClientRect();
            if (r.bottom > 0 && r.top < innerHeight) window.switchedOnScreen.push(s.id);
          }
        }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'] });
      });
      let tab = null;
      const checkSections = async () => {
        if (tab) assert.deepStrictEqual(await page.evaluate(() => window.switchedOnScreen), [], `${tab}: no section is switched on the screen, at width ${width}`);
      };
      const open = async (next) => {
        await checkSections();
        tab = next;
        await page.goto(`${base}/c64/ancipital/${tab}`, { waitUntil: 'load' });
        const broken = await page.$$eval('main img', (ims) => ims.filter((im) => !(im.complete && im.naturalWidth > 0)).map((im) => im.getAttribute('src')));
        assert.deepStrictEqual(broken, [], `${tab}: every picture loads, at width ${width}`);
      };
      const text = (sel) => page.locator(sel).textContent();
      // what the widget says goes in the message, so a failure shows how far it got
      const until = async (f, ms, what, says) => {
        for (let t = 0; t < ms; t += 250) { if (await f()) return; await page.waitForTimeout(250); }
        assert.fail(`${what}, at width ${width}` + (says ? `: "${await text(says)}"` : ''));
      };

      await open('index.html');

      // How it works: a Jump-Turn to the left wall lands the player there
      await open('how-it-works.html');
      await page.locator('#an-g').scrollIntoViewIfNeeded();
      await until(async () => (await text('#an-g-out')).includes('object_gravity'), 15000, 'the gravity view starts', '#an-g-out');
      await page.click('#an-g-btns [data-g="t6"]');
      await until(async () => (await text('#an-g-out')).includes('standing on the left wall'), 15000, 'a Jump-Turn lands on the left wall', '#an-g-out');
      // the win: room 68, with its byte put back, as the hundredth room
      await page.locator('#an-won').scrollIntoViewIfNeeded();
      await page.click('#an-won-go');
      await until(async () => (await text('#an-won-out')).includes('SIMULATION: COMPLETE'), 30000, 'the hundredth room wins the game', '#an-won-out');
      assert(await page.locator('section.cv').count() > 0, `how-it-works.html: the site has stopped drawing the sections off the screen, at width ${width}`);

      // Sound: the drums
      await open('sound.html');
      await until(async () => (await page.locator('#an-drums button').count()) >= 100, 15000, 'a drum button for every room');

      // Discoveries: the seven keys, room 68's crash, and the G goat that never comes back
      await open('discoveries.html');
      await until(async () => (await page.locator('#an-keys tr').count()) === 9, 15000, 'the key table has the seven keys');
      await page.locator('#an-68').scrollIntoViewIfNeeded();
      await page.click('#an-68-btns [data-r="asis"]');
      await until(async () => (await text('#an-68-out')).includes('crashed'), 20000, 'room 68 crashes this copy', '#an-68-out');
      await page.locator('#an-goat').scrollIntoViewIfNeeded();
      await page.click('#an-goat-btns button');
      await until(async () => /goat stays away.*\$0F/.test(await text('#an-goat-out')), 30000, 'the G goat stays away after a death', '#an-goat-out');

      // Map and Graphics: the map, a room, and every creature
      await open('levels.html');
      await until(async () => (await text('#an-out')).includes('Room'), 15000, 'the Map tab describes a room', '#an-out');
      await open('graphics.html');
      await until(async () => (await page.locator('#an-cast canvas').count()) > 100, 15000, 'the Graphics tab draws every creature');

      await checkSections();
      assert.deepStrictEqual(errors, [], `console errors at width ${width}`);
      await page.close();
    }
    console.log('OK - Overview, How it works, Discoveries, Map, Graphics and Sound, wide and narrow');
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
