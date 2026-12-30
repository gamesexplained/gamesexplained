'use strict';
// Drives the Yie Ar Kung-Fu pages in Chromium: every scene draws and its controls do what they say,
// at a desktop and a phone width.
const assert = require('assert');
const { start, watchErrors, pictures } = require('../../../kit/scripts/play_browser.js');
(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const width of [1100, 380]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } }), errors = [];
      watchErrors(page, base, errors);
      const go = async (p) => {
        await page.goto(`${base}/c64/yie-ar-kung-fu/${p}.html`, { waitUntil: 'load' });
        assert((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, p + ' fits the width');
      };
      const see = (id) => page.locator('#' + id).evaluate((e) => e.scrollIntoView({ block: 'center' }));
      const says = (id, re) => page.waitForFunction(([i, r]) => new RegExp(r).test(document.querySelector('#' + i + ' .yk-stat').textContent), [id, re.source], { timeout: 90000 });
      const press = (id, v) => page.locator(`#${id} [data-go="${v}"]`).click();
      const moves = async (id, what) => assert(await pictures(page.locator(`#${id} canvas`).first(), 1500) > 3, what);
      await go('index');

      await go('sound');
      await page.waitForFunction(() => document.querySelectorAll('#yk-tunes [data-tune]').length === 10 && document.querySelectorAll('#yk-effects [data-tune]').length === 11, null, { timeout: 20000 });

      await go('how-it-works');
      await see('yk-practice'); await says('yk-practice', /High kick, 15 steps apart: it reaches Star, and the game ignores it/);
      await page.locator('#yk-moves button').nth(4).click(); await says('yk-practice', /Roundhouse kick, 15 steps apart: it lands/);
      await page.locator('#yk-apart').fill('30'); await says('yk-practice', /30 steps apart: the point that strikes misses/);
      await page.locator('#yk-moves button').nth(8).click(); await says('yk-practice', /passes over Star/);
      await see('yk-duel'); await says('yk-duel', /Star, [3-9] seconds: 0 blows landed. Round the list/); await moves('yk-duel', 'the fight moves');
      assert((await page.locator('#yk-list span').evaluateAll((e) => e.findIndex((x) => x.className === 'yk-on'))) > 0, 'the marker walks');
      await press('yk-duel', 'near'); await says('yk-duel', /Star, \d+ seconds: [1-9]\d* blows landed/);
      assert.strictEqual(await page.locator('#yk-list span').count(), 12);
      await page.locator('#yk-foe select').selectOption('9'); await says('yk-duel', /Blues/); assert.strictEqual(await page.locator('#yk-list span').count(), 16);
      await press('yk-duel', 'far'); await says('yk-duel', /He leaps across/); await page.locator('#yk-foe select').selectOption('1'); await says('yk-duel', /[1-9]\d* blows? landed. She throws a star/);
      await see('yk-reachbox'); assert(await page.locator('#yk-reach .yk-meets').count() > 0);
      await page.locator('#yk-target select').selectOption('1'); assert.strictEqual(await page.locator('#yk-reach .yk-lands').count(), 4); assert.strictEqual(await page.locator('#yk-reach .yk-ignored').count(), 4);

      await see('yk-ask'); await says('yk-ask', /the flying kick never comes/); await press('yk-ask', 'late'); await says('yk-ask', /starts at once/); await press('yk-ask', 'hold'); await says('yk-ask', /starts as soon as he is free/); await press('yk-ask', 'same'); await says('yk-ask', /second roundhouse never comes/);

      await go('discoveries');
      await see('yk-dead'); await says('yk-dead', /it reaches Star, and nothing happens/); await press('yk-dead', '1'); await says('yk-dead', /it lands/); await press('yk-dead', 'swat'); await says('yk-dead', /knocks the star out/);
      assert.strictEqual(await page.locator('#yk-lookup tr').count(), 11);
      await see('yk-overbox'); await says('yk-overbox', /passes over the Chain/); await press('yk-overbox', '17'); await says('yk-overbox', /it lands/);
      await see('yk-side'); await says('yk-side', /goes through her/); await press('yk-side', 'left'); await says('yk-side', /leg sweep, and it lands/);
      await see('yk-meet'); await says('yk-meet', /the kick lands/); await press('yk-meet', '1'); await says('yk-meet', /A white star/);
      await see('yk-throwing'); await says('yk-throwing', /^Star throws low. Next: high, middle, low/); assert.strictEqual(await page.locator('#yk-sixteen .yk-on').count(), 1); await press('yk-throwing', '6'); await says('yk-throwing', /^Fan throws/);
      await see('yk-dive'); await says('yk-dive', /line 196 every time/); await moves('yk-dive', 'Buchu flies'); await press('yk-dive', '176'); await says('yk-dive', /twenty lines higher/);
      await see('yk-twice'); await says('yk-twice', /PERFECT adds 10,500. With the energy left: 17,700/); await press('yk-twice', 'flying'); await says('yk-twice', /adds 12,000. With the energy left: 20,700/); await press('yk-twice', 'fixed'); await says('yk-twice', /adds 10,000. With the energy left: 17,200/);
      await see('yk-rounds'); await page.waitForFunction(() => { const m = document.querySelector('#yk-rounds .yk-stat').textContent.match(/: (\d+) blows .* (\d+) on/); return m && +m[1] > 1 && m[1] === m[2]; }, null, { timeout: 90000 });
      await see('yk-life'); await says('yk-life', /no life came/); await press('yk-life', 'low'); await says('yk-life', /extra life has arrived/);
      await press('yk-life', 'even'); await says('yk-life', /no life came/); await press('yk-life', 'zero'); await says('yk-life', /extra life has arrived/);

      await go('levels');
      await see('yk-stage'); await says('yk-stage', /Stage 1: Buchu/); await moves('yk-stage', 'the stage moves');
      await page.locator('#yk-n [data-step="-1"]').click(); await says('yk-stage', /Stage 10: Blues/);
      await press('yk-stage', 'history'); await says('yk-stage', /Before stage 10: Blues is next/); await moves('yk-stage', 'Blues practises');
      await page.waitForTimeout(4000); await moves('yk-stage', 'and goes on doing it');
      await see('yk-scores'); await says('yk-scores', /before anybody has played/);
      assert.strictEqual(await page.locator('#yk-ten tr').count(), 11);

      await go('graphics');
      await page.waitForFunction(() => document.querySelectorAll('#yk-cast figure').length > 60);
      await see('yk-armed'); await says('yk-armed', /Chain throws his chain/); await moves('yk-armed', 'the chain moves');
      await see('yk-turn'); const first = await page.locator('#yk-turn-t').textContent(); await page.locator('#yk-pose [data-step="1"]').click(); assert.notStrictEqual(await page.locator('#yk-turn-t').textContent(), first);
      await see('yk-bands'); await says('yk-bands', /Sky and trees/); await press('yk-bands', '1'); await says('yk-bands', /The rock/);
      assert.strictEqual(await page.locator('#yk-unused figure').count(), 4);
      assert.deepStrictEqual(errors, []);
      await page.close();
    }
    console.log('yie-ar-kung-fu: the pages hold in the browser');
  } finally { await stop(); }
})().catch((e) => { console.error(e); process.exit(1); });
