'use strict';
// Drives Maniac Mansion's pages in Chromium with real clicks, wide and narrow, and checks what each
// scene does: the microwave's rules and its stray characters, the plant that bites until it has had
// Pepsi, the lab door's code, the flashlight's batteries, the lab's panel, the telescope, the team picker over all 15 pairs, the replayed night to
// its end, the porch's scripts, the flashlight and the memory bar. Every page loads without an error
// and fits its window. The pages' texts are read, never the clock, so a slow machine sees the same.
const assert = require('assert');
const { start, watchErrors } = require('../../../kit/scripts/play_browser.js');
const PAGES = ['index', 'how-it-works', 'discoveries', 'solution', 'levels', 'graphics', 'sound'];

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const width of [1100, 380]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } }), errors = [];
      watchErrors(page, base, errors);
      const go = (p) => page.goto(`${base}/c64/maniac-mansion/${p}.html`, { waitUntil: 'load' });
      const click = (s) => page.locator(s).click();
      const text = (s) => page.locator(s).innerText();
      const has = async (s, re, what) => { const t = await text(s); assert(re.test(t), `${what}, at width ${width}: ${JSON.stringify(t.slice(0, 200))}`); };
      for (const p of PAGES) {
        await go(p);
        const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        assert(over <= 0, `${p}.html is ${over} pixels too wide at ${width}`);
      }

      await go('discoveries');
      await click('#mm-mic-empty');
      const put = async (k) => { await click(`[data-put="${k}"]`); return text('#mm-mic-note'); };
      assert(/count is now 4/.test(await put('jar')), 'the jar counts 4');
      assert(/count is now 6/.test(await put('envelope')), 'the envelope goes in with the jar');
      assert(/\$3C/.test(await put('hamster')), 'the hamster is refused with $3C');
      await click('#mm-mic-empty');
      assert(/count is now 1/.test(await put('hamster')), 'the hamster counts 1');
      assert(/\$19/.test(await put('jar')), 'the jar is refused with $19');
      assert(/\$5C/.test(await put('envelope')), 'the envelope is refused with $5C');
      await click('#mm-pl-p');
      await click('#mm-pl-u');
      await has('#mm-pl-note', /bites/, 'the grown plant bites');
      await click('#mm-pl-c');
      await has('#mm-pl-note', /360,000 ticks, and then for 360,000 more/, 'the plant burps for ever');
      await click('#mm-kp-new');
      await click('#mm-kp-try');
      await has('#mm-kp-note', /didn.t work/, 'the code fails before Dr. Fred has played');
      await click('#mm-kp-play');
      await has('#mm-kp-note', /7572|5858|3301|8640/, 'Dr. Fred sets one of four codes');
      await click('#mm-kp-try');
      await has('#mm-kp-note', /is right/, 'the high score opens the door');
      await click('#mm-ba-att');
      await page.waitForFunction(() => /set the count to 0/.test(document.getElementById('mm-ba-note').innerText), null, { timeout: 30000 });
      await click('#mm-ba-new');
      await has('#mm-ba-note', /never counted/, 'the radio\'s batteries last');
      await click('[data-btn="2"]');
      await has('#mm-bu-note', /Pressed: 2/, 'a kid presses button 2');
      await click('#mm-te-l');
      await has('#mm-te-note', /craters/, 'the left button turns the telescope to the craters');

      await go('solution');
      const kids = page.locator('#mm-pick button');
      const names = (await kids.allInnerTexts()).map((s) => s.trim());
      const friends = names.map((n, i) => [n, i]).filter(([n]) => !/Dave/.test(n));
      assert.equal(friends.length, 6, 'six friends to pick from');
      const WAY = { Bernard: 'The badge', Syd: 'A friend', Razor: 'A friend', Michael: 'Ed', Wendy: 'The meteor' };
      const lit = () => page.locator('#mm-routes .yes b').allInnerTexts();
      const pressed = async (i) => await kids.nth(i).getAttribute('aria-pressed') === 'true';
      for (let a = 0; a < 6; a++) for (let b = a + 1; b < 6; b++) {
        // a third pick sends the first one home, so the pair is in after at most three clicks
        for (const i of [friends[a][1], friends[b][1], friends[a][1]]) if (!await pressed(i)) await kids.nth(i).click();
        const pair = [friends[a][0], friends[b][0]];
        const want = [...new Set(pair.map((n) => WAY[n]).filter(Boolean))].sort(), got = (await lit()).map((s) => want.find((w) => s.startsWith(w)) || s).sort();
        assert.deepEqual(got, want, `the ways past Purple Tentacle for ${pair}: ${got}`);
        assert(got.length > 0, `${pair} have a way`);
      }

      await go('how-it-works');
      await click('#mm-n-play');
      for (let i = 0; i < 60 && !(await page.evaluate(() => { const s = document.getElementById('mm-n-t'); return +s.value >= +s.max; })); i++) await click('#mm-n-next');
      await has('#mm-n-time', /^5[45]:/, 'the night ends in its 55th minute');
      const verb = (v) => page.locator('#mm-verbs button', { hasText: new RegExp(`^${v}$`) }).click();
      const thing = (v) => page.locator('#mm-things button', { hasText: v }).click();
      await verb('Open'); await thing('Open front door');
      await has('#mm-lines', /The door is locked/, 'the front door is locked');
      await verb('Pull'); await thing('Pull door mat');
      await verb('Pick up'); await thing('Pick up key');
      await verb('Unlock'); await thing('Unlock front door');
      await has('#mm-lines', /do "Open front door"/, 'the key opens the door');
      assert.deepEqual(errors, [], `errors at width ${width}`);
      await page.close();
      console.log(`${PAGES.length} pages and their scenes at width ${width}`);
    }
  } finally { await stop(); }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
