'use strict';
// Drives the demonstrations on Arkanoid's How it works, Discoveries, Levels, Graphics, Controls and
// Music tabs in Chromium. Each one draws its scene and moves; and those whose outcome a page
// promises are played to it: the Vaus sweeps its six zones, the ball at the left wall destroys the
// enemy and at the right wall does not, the S capsule is undone late in a life and works early in one,
// a painted brick changes the wall's bytes, a silver brick loses its hits and then breaks when the
// ball is slow, each kind of enemy comes in and aims at the Vaus, a background's character is chosen
// and its shadows go, the second gate stays shut, the exit leaves the score alone, and the menu takes its
// keys. Wide and on a phone's width, with no errors. The pages run on their own clock (pageClock), so
// that a slow machine sees the same frames.
const assert = require('assert');
const { start, watchErrors, pageClock } = require('../../../kit/scripts/play_browser.js');

const SCENES = {
  'how-it-works': ['w-bat', 'w-speed', 'w-caps', 'w-foes', 'w-mux', 'w-doh'],
  discoveries: ['w-far', 'w-dial', 'w-slow', 'w-catch', 'w-floor', 'w-end', 'w-exit', 'w-gate', 'w-lives', 'w-old'],
  levels: ['w-round', 'w-silver', 'w-face'],
  graphics: ['w-acts', 'w-intro'],
  controls: ['w-race'],
  music: ['w-fx'],
};

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const width of [1100, 390]) for (const [tab, scenes] of Object.entries(SCENES)) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const errors = [];
      watchErrors(page, base, errors);
      const clock = await pageClock(page);
      await page.goto(`${base}/c64/arkanoid/${tab}.html`, { waitUntil: 'networkidle' });
      await clock.hold();
      const where = id => `${tab} ${id} at width ${width}`;
      // a sum over the canvas's pixels, and how many of them are lit
      const look = id => page.locator(`#${id} canvas`).last().evaluate((_, id) => {
        const cv = [...document.querySelectorAll(`#${id} canvas.ak-c`)][0], d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
        let sum = 0, lit = 0;
        for (let i = 0; i < d.length; i += 4) { const v = d[i] * 3 + d[i + 1] * 5 + d[i + 2]; if (v > 300) lit++; sum = (sum * 31 + v) >>> 0; }
        return { sum, lit: lit / (d.length / 4) };
      }, id);
      const text = (id, k) => page.locator(`#${id} [data-k="${k}"]`).textContent();
      const press = (id, k) => page.locator(`#${id} [data-k="${k}"]`).click();
      const set = (id, k, v) => page.locator(`#${id} [data-k="${k}"]`).evaluate((e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, String(v));
      const until = async (f, ms, id, what) => assert(await clock.until(f, ms, page.locator(`#${id} canvas`).first(), 40), `${what}, ${where(id)}`);
      const show = id => page.locator(`#${id} canvas`).first().scrollIntoViewIfNeeded();
      for (const id of scenes) {
        await show(id);
        await until(async () => (await look(id)).lit > 0.03, 8000, id, 'the scene is drawn');
        const seen = new Set();
        await until(async () => { seen.add((await look(id)).sum); return seen.size >= (id === 'w-end' ? 3 : 4); }, 12000, id, 'and it moves');
      }
      if (tab === 'how-it-works') {
        await show('w-bat'); const zones = new Set();
        await until(async () => { zones.add(/: (\w+)$/.exec(await text('w-bat', 'out') || '')?.[1]); return ['steep', 'diagonal', 'shallow'].every(z => zones.has(z)); }, 30000, 'w-bat', 'the sweep shows all three bounces');
        const cv = page.locator('#w-wall canvas.ak-c'); await cv.scrollIntoViewIfNeeded();
        await press('w-wall', 'empty'); const empty = await text('w-wall', 'hex');
        await until(async () => { await cv.click({ position: { x: 60, y: 60 } }); return (await text('w-wall', 'hex')) !== empty; }, 3000, 'w-wall', 'a painted brick changes the bytes');
        assert(/^(00 00 {2}(00 ?){8})+$/.test(empty), 'an empty wall is all zeros');
        await press('w-wall', 'play'); assert(/Back/.test(await text('w-wall', 'play')) || /no brick/.test(await text('w-wall', 'out')), where('w-wall') + ' plays');
      }
      if (tab === 'how-it-works') {
        await show('w-foes');
        for (const kind of [1, 2, 3, 4]) {
          await set('w-foes', 'kind', kind);
          await until(async () => /^(down|along|pushed|up)/.test(await text('w-foes', 'out')), 12000, 'w-foes', `enemy ${kind} comes in through the gate`);
          await until(async () => /aimed once/.test(await text('w-foes', 'out')), 40000, 'w-foes', `and enemy ${kind} aims at the Vaus`);
        }
      }
      if (tab === 'graphics') {
        const cv = page.locator('#w-tiles canvas[data-k="screen"]'), pic = () => cv.evaluate(e => e.toDataURL()), picks = page.locator('#w-tiles [data-k="pick"] button');
        await cv.scrollIntoViewIfNeeded(); assert.strictEqual(await picks.count(), 5, 'five backgrounds');
        const lit = page.locator('#w-tiles canvas[data-k="lit"]'); await lit.press('ArrowRight'); await lit.press('ArrowDown');
        assert(/^Character \$45, shaded \$55\./.test(await text('w-tiles', 'out')), 'the arrow keys choose a character');
        const on = await pic(); await press('w-tiles', 'shadow'); assert((await pic()) !== on, 'the shadows go'); assert(/shaded 0\./.test(await text('w-tiles', 'out')), 'and none is counted');
        await picks.nth(4).click(); assert(/on Doh's screen/.test(await text('w-tiles', 'out')), "Doh's tile"); assert((await pic()) !== on, 'and his screen');
      }
      if (tab === 'discoveries') {
        await show('w-far'); await until(async () => /Destroyed from (\d+)/.test(await text('w-far', 'out')) && +RegExp.$1 > 60, 12000, 'w-far', 'the ball at the left wall destroys the enemy');
        await press('w-far', 'right'); await until(async () => /safe/.test(await text('w-far', 'out')), 12000, 'w-far', 'at the right wall it does not');
        await show('w-slow'); await set('w-slow', 'time', 90); await until(async () => /put it back/.test(await text('w-slow', 'out')), 12000, 'w-slow', 'the clock undoes a late S');
        await set('w-slow', 'time', 30); await until(async () => /Down from 2 to 1/.test(await text('w-slow', 'out')), 12000, 'w-slow', 'an early S works');
        await show('w-floor'); await until(async () => /turns along/.test(await text('w-floor', 'out')), 12000, 'w-floor', 'the enemy finds a brick below the screen');
        await show('w-gate'); await press('w-gate', 'g1'); await until(async () => /stays shut/.test(await text('w-gate', 'out')), 12000, 'w-gate', 'the second gate stays shut');
        await show('w-exit'); await press('w-exit', 'again'); const score = async () => /([\d,]+)$/.exec(await text('w-exit', 'out'))?.[1];
        await until(async () => /door is open/.test(await text('w-exit', 'out')), 4000, 'w-exit', 'the door opens');
        await until(async () => /round 2/.test(await text('w-exit', 'out')), 20000, 'w-exit', 'and the Vaus goes out'); assert(await score(), 'the score is told');
      }
      if (tab === 'levels') {
        assert.strictEqual(await page.locator('#grid a').count(), 32, 'every wall is drawn');
        await show('w-silver'); await set('w-silver', 'speed', 6);
        await until(async () => +/, (\d+) of them lost/.exec(await text('w-silver', 'out') || '')?.[1] > 12, 12000, 'w-silver', 'a quick ball loses its hits');
        await set('w-silver', 'gap', 3); await set('w-silver', 'speed', 2);
        await until(async () => /Broken by hit 2\. Every hit counted/.test(await text('w-silver', 'out')), 12000, 'w-silver', 'a slow one breaks the brick');
      }
      if (tab === 'controls') {
        await page.locator('#w-menu button', { hasText: 'K' }).click(); assert(/keyboard/.test(await text('w-menu', 'out')), 'K chooses the keyboard');
      }
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${tab} fits a width of ${width}`);
      assert.deepStrictEqual(errors, [], `console errors on ${tab} at width ${width}`);
      await page.close();
    }
    console.log('OK - the demonstrations on How it works, Discoveries, Levels, Graphics, Controls and Music draw, move, and do what they say, wide and narrow');
  } finally {
    await stop();
  }
})().catch(e => { console.log('FAIL: ' + e.message); process.exit(1); });
