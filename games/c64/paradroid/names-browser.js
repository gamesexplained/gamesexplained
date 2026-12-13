'use strict';
// The pages name routines rather than give their addresses: each name is a link to the Source tab
// by the name (source.html#choose_way), with the address in its title. Every such link names the
// label the listing has at that address, and following one opens the routine whole, with
// "explained only" left on: its comment explains every row down to the next routine.
const assert = require('assert/strict'), path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { start, watchErrors } = require(path.join(ROOT, 'kit/scripts/play_browser.js'));

async function check(browser, base) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } }), page = await ctx.newPage(), errors = [];
  watchErrors(page, base, errors);
  const url = f => `${base}/c64/paradroid/${f}`;
  let links = 0;
  for (const tab of ['index', 'how-it-works', 'discoveries', 'levels', 'graphics']) {
    await page.goto(url(tab + '.html'));
    const bad = await page.evaluate(async () => {
      const L = await (await fetch('listing.json')).json(), at = new Map();
      L.records.forEach(r => { if (r.l && !at.has(r.l)) at.set(r.l, r.a); });
      const out = [], found = [...document.querySelectorAll('code > a[href^="source.html#"]')]
        .filter(a => !/#[0-9A-F]{4}$/.test(a.getAttribute('href')));
      for (const a of found) {
        const name = a.getAttribute('href').slice(12), want = at.get(name);
        const title = want === undefined ? null : '$' + want.toString(16).toUpperCase().padStart(4, '0');
        if (a.textContent !== name || a.title !== title) out.push(`${name}: "${a.textContent}", title ${a.title}, listing ${title}`);
      }
      return { n: found.length, out };
    });
    assert.deepEqual(bad.out, [], `${tab}: name links that do not match the listing`);
    links += bad.n;
  }
  assert(links > 100, `only ${links} name links`);
  await page.goto(url('source.html#choose_way'));
  await page.waitForSelector('#\\31 CAD.hl');
  assert.equal(await page.locator('#explained').isChecked(), true);
  // $1CF3 follows four branch targets inside choose_way: shown, as its routine's comment covers it
  assert.equal(await page.locator('#\\31 CF3').isVisible(), true, 'choose_way is cut short at a branch target');
  assert.deepEqual(errors, [], 'browser errors');
  console.log(`OK - ${links} name links match the listing; source.html#choose_way opens the whole routine`);
  await ctx.close();
}

(async () => {
  const session = await start(process.argv.slice(2));
  try { await check(session.browser, session.base); } finally { await session.stop(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
