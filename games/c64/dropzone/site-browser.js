// Dropzone's built pages in Chromium: real controls, canvas outcomes, VICE picture comparisons,
// pause-image pixel counts, and desktop/phone layout. Run after kit/scripts/build.py:
//   node games/c64/dropzone/site-browser.js
const assert = require('assert/strict'), path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { start, watchErrors } = require(path.join(ROOT, 'kit/scripts/play_browser.js'));

async function imagePixels(page, url) {
  return page.evaluate(async url => {
    const image = new Image(); image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
    const ctx = canvas.getContext('2d'); ctx.drawImage(image, 0, 0);
    return { width: canvas.width, height: canvas.height, data: Array.from(ctx.getImageData(0, 0, canvas.width, canvas.height).data) };
  }, new URL(url, page.url()).href);
}
async function compareImages(page, first, second) {
  const a = await imagePixels(page, first), b = await imagePixels(page, second);
  assert.equal(a.width, b.width); assert.equal(a.height, b.height); assert.equal(a.data.length, b.data.length);
  let different = 0;
  for (let i = 0; i < a.data.length; i += 4) if (a.data[i] !== b.data[i] || a.data[i + 1] !== b.data[i + 1] || a.data[i + 2] !== b.data[i + 2]) different++;
  return { different, total: a.data.length / 4 };
}
async function compareCanvas(page, selector, url, kind) {
  return page.locator(selector).evaluate(async (canvas, { url, kind }) => {
    const image = new Image(); image.src = url; await image.decode();
    if (canvas.width !== image.naturalWidth || canvas.height !== image.naturalHeight) throw new Error('reference dimensions differ');
    const reference = document.createElement('canvas'); reference.width = image.naturalWidth; reference.height = image.naturalHeight;
    const ctx = reference.getContext('2d'); ctx.drawImage(image, 0, 0);
    const rgba = ctx.getImageData(0, 0, reference.width, reference.height).data;
    const frame = DZ_FRAMES[kind], rendered = C64.renderFrame(frame), result = dzCompareFrame(frame, rendered, rgba, reference.width, reference.height);
    return { different: result.different, total: result.total };
  }, { url: new URL(url, page.url()).href, kind });
}
async function compareCanvasCrop(page, selector, url, x, y, width, height) {
  return page.locator(selector).evaluate(async (canvas, crop) => {
    const image = new Image(); image.src = crop.url; await image.decode();
    if (canvas.width !== crop.width || canvas.height !== crop.height) throw new Error('Canvas and requested crop dimensions differ');
    const expected = document.createElement('canvas'); expected.width = crop.width; expected.height = crop.height;
    const ctx = expected.getContext('2d'); ctx.imageSmoothingEnabled = false;
    ctx.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, crop.width, crop.height);
    const a = canvas.getContext('2d').getImageData(0, 0, crop.width, crop.height).data;
    const b = ctx.getImageData(0, 0, crop.width, crop.height).data;
    let different = 0;
    for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) different++;
    return { different, total: crop.width * crop.height };
  }, { url: new URL(url, page.url()).href, x, y, width, height });
}
async function compareCanvasSourceCrop(page, selector, sourceSelector, x, y, width, height) {
  return page.locator(selector).evaluate((canvas, crop) => {
    const source = document.querySelector(crop.sourceSelector);
    if (canvas.width !== crop.width || canvas.height !== crop.height) throw new Error('Canvas and requested crop dimensions differ');
    const expected = document.createElement('canvas'); expected.width = crop.width; expected.height = crop.height;
    const ctx = expected.getContext('2d'); ctx.imageSmoothingEnabled = false;
    ctx.drawImage(source, crop.x, crop.y, crop.width, crop.height, 0, 0, crop.width, crop.height);
    const a = canvas.getContext('2d').getImageData(0, 0, crop.width, crop.height).data;
    const b = ctx.getImageData(0, 0, crop.width, crop.height).data;
    let different = 0;
    for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) different++;
    return { different, total: crop.width * crop.height };
  }, { sourceSelector, x, y, width, height });
}
async function compareImageCrop(page, selector, url, x, y, width, height) {
  return page.locator(selector).evaluate(async (image, crop) => {
    await image.decode();
    if (image.naturalWidth !== crop.width || image.naturalHeight !== crop.height) throw new Error('Image and requested crop dimensions differ');
    const source = new Image(); source.src = crop.url; await source.decode();
    const actual = document.createElement('canvas'), expected = document.createElement('canvas');
    actual.width = expected.width = crop.width; actual.height = expected.height = crop.height;
    const a = actual.getContext('2d'), b = expected.getContext('2d');
    a.drawImage(image, 0, 0); b.drawImage(source, crop.x, crop.y, crop.width, crop.height, 0, 0, crop.width, crop.height);
    const left = a.getImageData(0, 0, crop.width, crop.height).data, right = b.getImageData(0, 0, crop.width, crop.height).data;
    let different = 0;
    for (let i = 0; i < left.length; i += 4) if (left[i] !== right[i] || left[i + 1] !== right[i + 1] || left[i + 2] !== right[i + 2]) different++;
    return { different, total: crop.width * crop.height };
  }, { url: new URL(url, page.url()).href, x, y, width, height });
}
async function compareHeroArtwork(page) {
  return page.evaluate(async () => {
    async function read(selector) {
      const image = document.querySelector(selector); await image.decode();
      if (image.naturalWidth !== 24 || image.naturalHeight !== 21) throw new Error('Hero dimensions differ');
      const canvas = document.createElement('canvas'); canvas.width = 24; canvas.height = 21;
      const ctx = canvas.getContext('2d'); ctx.drawImage(image, 0, 0);
      return ctx.getImageData(0, 0, 24, 21).data;
    }
    const actual = await read('#people-and-pickup .dz-person-hero img');
    const isolated = await read('#people-and-pickup .dz-inline-art img');
    const bytes = dzBytes(DZ_GRAPHICS.hero.bytes);
    let nontransparent = 0, matched = 0, different = 0, isolatedDifferent = 0, isolatedTotal = 0;
    for (let y = 0; y < 21; y++) for (let bx = 0; bx < 3; bx++) for (let pair = 0; pair < 4; pair++) {
      const index = (bytes[y * 3 + bx] >> (6 - 2 * pair)) & 3;
      const expected = index === 2 ? [205, 205, 205] : index === 3 ? [44, 61, 236] : index === 0 ? [0, 0, 0] : null;
      if (index && !expected) throw new Error('Unexpected hero colour index ' + index);
      for (let dx = 0; dx < 2; dx++) {
        const offset = (y * 24 + bx * 8 + pair * 2 + dx) * 4;
        if (index) {
          nontransparent++;
          if (actual[offset] === expected[0] && actual[offset + 1] === expected[1] && actual[offset + 2] === expected[2]) matched++;
          else different++;
        }
        isolatedTotal++;
        if (isolated[offset] !== expected[0] || isolated[offset + 1] !== expected[1] || isolated[offset + 2] !== expected[2]) isolatedDifferent++;
      }
    }
    return { nontransparent, matched, different, isolatedDifferent, isolatedTotal };
  });
}
async function compareLifeArtwork(page) {
  return page.locator('#people-and-pickup .dz-art-lives img').evaluate(async image => {
    await image.decode();
    if (image.naturalWidth !== 48 || image.naturalHeight !== 21) throw new Error('Life-panel dimensions differ');
    const canvas = document.createElement('canvas'); canvas.width = 48; canvas.height = 21;
    const ctx = canvas.getContext('2d'); ctx.drawImage(image, 0, 0);
    const actual = ctx.getImageData(0, 0, 48, 21).data, bytes = dzBytes(DZ_GRAPHICS.lives.bytes);
    let nontransparent = 0, matched = 0, different = 0;
    for (let y = 1; y <= 20; y++) for (let bx = 0; bx < 3; bx++) for (let bit = 0; bit < 8; bit++) {
      if (!(bytes[y * 3 + bx] & (0x80 >> bit))) continue;
      for (let dx = 0; dx < 2; dx++) {
        const offset = (y * 48 + (bx * 8 + bit) * 2 + dx) * 4;
        nontransparent++;
        if (actual[offset] === 170 && actual[offset + 1] === 64 && actual[offset + 2] === 245) matched++;
        else different++;
      }
    }
    return { nontransparent, matched, different };
  });
}
async function compareCreatureCrops(page) {
  return page.evaluate(async () => {
    const source = new Image(); source.src = 'reference/title.png'; await source.decode();
    let cells = 0, different = 0, total = 0;
    for (const creature of DZ_GRAPHICS.creatures) {
      const image = document.querySelector('#dz-creature-' + creature.slug + ' img'); await image.decode();
      const actual = document.createElement('canvas'), expected = document.createElement('canvas');
      actual.width = expected.width = image.naturalWidth; actual.height = expected.height = image.naturalHeight;
      const a = actual.getContext('2d'), b = expected.getContext('2d'); a.drawImage(image, 0, 0);
      creature.crops.forEach((crop, index) => {
        b.drawImage(source, crop[0], crop[1], crop[2], crop[3], index * 8, 0, 8, 8); cells++;
      });
      const left = a.getImageData(0, 0, actual.width, actual.height).data, right = b.getImageData(0, 0, expected.width, expected.height).data;
      for (let i = 0; i < left.length; i += 4) {
        total++;
        if (left[i] !== right[i] || left[i + 1] !== right[i + 1] || left[i + 2] !== right[i + 2]) different++;
      }
    }
    return { cells, different, total };
  });
}
async function compareTerrainSheets(page) {
  return page.evaluate(async () => {
    let different = 0, total = 0; const rows = {};
    for (const terrain of DZ_GRAPHICS.terrain) {
      const image = document.querySelector('#dz-terrain-row-' + terrain.row + ' img'); await image.decode();
      if (image.naturalWidth !== 256 || image.naturalHeight !== 160) throw new Error('Terrain sheet dimensions differ');
      const actual = document.createElement('canvas'), expected = document.createElement('canvas');
      actual.width = expected.width = 256; actual.height = expected.height = 160;
      const a = actual.getContext('2d'), b = expected.getContext('2d'); a.drawImage(image, 0, 0);
      const bytes = dzBytes(terrain.bytes);
      for (let tile = 0; tile < 40; tile++) for (let row = 0; row < 8; row++) for (let pair = 0; pair < 4; pair++) {
        const colour = DZ_GRAPHICS.terrainPalette[(bytes[tile * 8 + row] >> (6 - 2 * pair)) & 3];
        b.fillStyle = 'rgb(' + colour.join(',') + ')';
        b.fillRect(((tile % 8) * 8 + pair * 2) * 4, (Math.floor(tile / 8) * 8 + row) * 4, 8, 4);
      }
      const left = a.getImageData(0, 0, 256, 160).data, right = b.getImageData(0, 0, 256, 160).data;
      let rowDifferent = 0;
      for (let i = 0; i < left.length; i += 4) if (left[i] !== right[i] || left[i + 1] !== right[i + 1] || left[i + 2] !== right[i + 2]) { different++; rowDifferent++; }
      total += 256 * 160; rows[terrain.row] = rowDifferent;
    }
    return { different, total, rows };
  });
}
async function sectionShot(page, selector, file) {
  const section = page.locator(selector); await section.scrollIntoViewIfNeeded();
  const chrome = page.locator('.gametabs,.pagenav,.pagenav-btn,.pagenav-scrim,.sitesearch'), count = await chrome.count();
  // Playwright's tall element capture otherwise paints the sticky bar through its middle.
  for (let i = 0; i < count; i++) await chrome.nth(i).evaluate(el => el.style.setProperty('visibility', 'hidden', 'important'));
  try { await section.screenshot({ path: file }); }
  finally { for (let i = 0; i < count; i++) await chrome.nth(i).evaluate(el => el.style.removeProperty('visibility')); }
}
async function viewportShot(page, selector, file) {
  await page.locator(selector).evaluate(el => el.scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(60);
  const chrome = page.locator('.gametabs,.pagenav,.pagenav-btn,.pagenav-scrim,.sitesearch'), count = await chrome.count();
  for (let i = 0; i < count; i++) await chrome.nth(i).evaluate(el => el.style.setProperty('visibility', 'hidden', 'important'));
  try { await page.screenshot({ path: file }); }
  finally { for (let i = 0; i < count; i++) await chrome.nth(i).evaluate(el => el.style.removeProperty('visibility')); }
}
async function canvasInk(page, selector) {
  return page.locator(selector).first().evaluate(el => {
    const data = el.getContext('2d').getImageData(0, 0, el.width, el.height).data;
    let hash = 0; for (let i = 0; i < data.length; i += 4) hash = (hash * 31 + data[i] + 7 * data[i + 1] + 13 * data[i + 2]) >>> 0;
    return hash;
  });
}
async function canvasPixelStats(page, selector) {
  return page.locator(selector).evaluate(canvas => {
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    const colours = new Set();
    let nonblack = 0, minX = canvas.width, minY = canvas.height, maxX = -1, maxY = -1;
    for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
      const offset = (y * canvas.width + x) * 4;
      const rgb = [data[offset], data[offset + 1], data[offset + 2]];
      colours.add(rgb.join(','));
      if (rgb.every(value => value === 0)) continue;
      nonblack++; minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
    }
    return { nonblack, colours: colours.size, bbox: nonblack ? [minX, minY, maxX + 1, maxY + 1] : null };
  });
}
async function setValue(page, selector, value, event = 'input') {
  await page.locator(selector).evaluate((el, { value, event }) => { el.value = value; el.dispatchEvent(new Event(event, { bubbles: true })); }, { value: String(value), event });
}
const scoreNumber = async page => Number((await page.locator('#dz-score-value').textContent()).replace(/ /g, ''));
const compact = text => text.replace(/[\s,]/g, '');
async function assertLocalAnchors(page) {
  const failures = await page.evaluate(async () => {
    const cache = new Map(), failures = [];
    for (const anchor of document.querySelectorAll('a[href]')) {
      const url = new URL(anchor.href, location.href);
      if (url.origin !== location.origin || !url.pathname.endsWith('.html') || !url.hash) continue;
      // Source rows and label aliases are rendered from listing.json after load.
      // build.py --addresses audits that population; live Source navigation below
      // checks the newly added routine links instead of reading an empty shell.
      if (url.pathname.endsWith('/source.html')) continue;
      const key = url.pathname + url.search;
      if (!cache.has(key)) {
        const response = await fetch(key);
        cache.set(key, response.ok ? new DOMParser().parseFromString(await response.text(), 'text/html') : null);
      }
      const documentTarget = cache.get(key), id = decodeURIComponent(url.hash.slice(1));
      if (!documentTarget || !documentTarget.getElementById(id)) failures.push(location.pathname + ' → ' + url.pathname + url.hash);
    }
    return failures;
  });
  assert.deepEqual(failures, [], 'local HTML anchors on ' + page.url());
}
async function checkGlyphNotes(page, selector) {
  const notes = await page.locator(selector + ' [data-score-glyph-card]').evaluateAll(cards => Object.fromEntries(cards.map(card => [card.dataset.scoreGlyphCard, card.querySelector('p.cap').textContent])));
  assert.deepEqual(notes, {
    android: 'Exact shape match: 0/64 expanded pixels different.',
    planter: 'Approximate shape match: 8/64 expanded pixels different; next-nearest Nemesite at 28/64.',
    nemesite: 'Approximate shape match: 8/64 expanded pixels different; Planter and SPORE’s second cell tied at 28/64.'
  });
}

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  const errors = [];
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage(); watchErrors(page, base, errors);
    const go = async name => {
      await page.goto(base + '/c64/dropzone/' + name, { waitUntil: 'domcontentloaded' });
      await assertLocalAnchors(page);
    };

    await go('index.html');
    assert.equal(await page.locator('h1').textContent(), 'Dropzone');
    assert.equal(await page.locator('main section').count(), 4);
    assert.equal(await page.locator('body').textContent().then(t => t.includes('{{')), false);
    const overview = await page.locator('body').textContent();
    assert.match(overview, /MEN: OUT dropped from 8 to 6/);
    assert.match(overview, /No reception score, medal or review verdict is published here/);
    assert.doesNotMatch(overview, /This run|this run|secondary inspiration|scan-download|Zzap!64 PDF/);
    assert.doesNotMatch(overview, /95% Gold Medal|93%|HTTP 500|CURRENT ZZAPBACK/);
    assert.equal(await page.locator('#game a[href="sound.html"]').count(), 1);
    for (const image of await page.locator('img').all()) assert.ok(await image.evaluate(el => el.complete && el.naturalWidth > 0), 'Overview image loaded');
    await page.screenshot({ path: path.join(__dirname, 'work/pr-screenshots/after-overview.png') });
    console.log('OK - Overview: exact idle counter, sources and no unsupported reception claim');
    assert.deepEqual(errors, []);

    await go('how-it-works.html');
    await page.waitForFunction(() => document.querySelectorAll('#dz-score-code option').length === 256);
    assert.equal(await page.locator('#dz-score-table thead th').nth(3).textContent(), 'Recorded event');
    assert.equal(await page.locator('#dz-score-table tbody tr').filter({ hasText: 'Not observed' }).count(), 8);
    assert.doesNotMatch(await page.locator('main').textContent(), /This run|this run/);
    const expected = [270, 150, 260, 410, 160];
    for (let i = 0; i < expected.length; i++) {
      await page.locator(`[data-score-event="${i}"]`).click();
      assert.equal(await scoreNumber(page), expected[i], 'recorded score event ' + i);
      assert.match(await page.locator('#dz-score-event-out').textContent(), /Matches the recorded transition/);
    }
    assert.equal(await page.locator('#dz-score-glyphs [data-score-glyph-card]').count(), 3);
    await checkGlyphNotes(page, '#dz-score-glyphs');
    assert.notEqual(await canvasInk(page, '#dz-score-glyphs canvas'), 0);
    await page.locator('#dz-score-reset').click();
    assert.equal(await scoreNumber(page), 0); assert.equal(await page.locator('#dz-score-event-out').textContent(), '');
    await page.locator('#dz-score-code').selectOption('5'); await page.locator('#dz-score-add').click(); assert.equal(await scoreNumber(page), 50);
    await page.locator('#dz-score-code').selectOption('128'); await setValue(page, '#dz-score-preset', 10); await page.locator('#dz-score-add').click(); assert.equal(await scoreNumber(page), 60);
    await page.locator('#dz-score-code').selectOption('12'); await page.locator('#dz-score-add').click(); assert.equal(await scoreNumber(page), 60);
    assert.match(await page.locator('#dz-score-sandbox-out').textContent(), /no-score-change path/);
    await page.locator('#dz-score-code').selectOption('255'); await setValue(page, '#dz-score-preset', 1); await page.locator('#dz-score-add').click(); assert.equal(await scoreNumber(page), 61);
    await page.locator('#dz-score-reset').click();
    await setValue(page, '#dz-score-lives', 0, 'change'); await setValue(page, '#dz-score-bombs', 0, 'change');
    await page.locator('#dz-score-code').selectOption('128'); await setValue(page, '#dz-score-preset', 9999); await page.locator('#dz-score-add').click();
    assert.equal(await scoreNumber(page), 9999);
    await setValue(page, '#dz-score-preset', 1); await page.locator('#dz-score-add').click(); assert.equal(await scoreNumber(page), 10000);
    const counters = compact(await page.locator('#dz-score-counters').textContent());
    assert.match(counters, /Livesbyte\$00\(0\)→\$01\(1\)/); assert.match(counters, /bombsbyte\$00\(0\)→\$01\(1\)/); assert.match(counters, /Low-scorecarry:yes/);
    await page.locator('[data-score-event="4"]').click(); await page.locator('#dz-score-reset').click();
    assert.equal(await page.locator('#dz-score-event-out').textContent(), '', 'reset clears the recorded-event readout');

    let comparison = await compareCanvas(page, '#dz-frame', 'reference/frame-play.png', 'play');
    assert.deepEqual(comparison, { different: 120, total: 104448 });
    await page.locator('#dz-frame-band').selectOption('strata'); assert.match(await page.locator('#dz-frame-out').textContent(), /\$C8-\$EF/);
    await page.locator('#dz-frame-band').selectOption('mcOff'); assert.match(await page.locator('#dz-frame-out').textContent(), /multicolour is off/);
    for (let row = 16; row <= 19; row++) {
      assert.notEqual(await canvasInk(page, '#dz-terrain-' + row), 0, 'terrain row ' + row);
      assert.deepEqual(await compareCanvasSourceCrop(page, '#dz-terrain-' + row, '#dz-frame', 0, 163 + (row - 16) * 8, 384, 8), { different: 0, total: 3072 }, 'terrain row ' + row + ' uses canonical Y=163 origin');
    }
    assert.notEqual(await canvasInk(page, '#dz-terrain-16'), await canvasInk(page, '#dz-terrain-17'), 'same codes render differently by band');
    await page.locator('#dz-frame-band').selectOption('all'); await page.locator('#dz-frame-compare').click();
    await page.waitForFunction(() => document.getElementById('dz-frame-out').textContent.includes('pixels match'));
    assert.match(compact(await page.locator('#dz-frame-out').textContent()), /104328of104448.*120differ/);
    await page.locator('#dz-frame-hof').click();
    comparison = await compareCanvas(page, '#dz-frame', 'reference/frame-hof.png', 'hof');
    assert.deepEqual(comparison, { different: 0, total: 104448 });
    await page.locator('#dz-frame-band').selectOption('hofMiddle'); assert.match(await page.locator('#dz-frame-out').textContent(), /\$F800.*multicolour off/);
    await page.locator('#dz-frame-band').selectOption('hofBottom'); assert.match(await page.locator('#dz-frame-out').textContent(), /\$E800.*multicolour on/);
    await page.locator('#dz-frame-compare').click(); await page.waitForFunction(() => document.getElementById('dz-frame-out').textContent.replace(/[\s,]/g, '').includes('104448of104448'));
    assert.match(await page.locator('#dz-frame-out').textContent(), /0 differ/);
    await page.locator('#dz-frame-play').click();

    const resumeCases = [
      ['control-running', 'reference/resume-control-running-before.png', 'reference/resume-control-running-after.png', 247],
      ['control-paused', 'reference/resume-control-paused-before.png', 'reference/resume-control-paused-after.png', 0],
      ['key-a', 'reference/resume-key-a-before.png', 'reference/resume-key-a-after.png', 206],
      ['key-space', 'reference/resume-key-space-before.png', 'reference/resume-key-space-after.png', 249],
      ['key-f1', 'reference/resume-key-f1-before.png', 'reference/resume-key-f1-after.png', 249],
      ['joy-fire', 'reference/pause-fire-before.png', 'reference/pause-fire-after.png', 0],
      ['joy-left', 'reference/pause-left-before.png', 'reference/pause-left-after.png', 6351]
    ];
    for (const [name, before, after, changed] of resumeCases) {
      await page.locator(`[data-resume="${name}"]`).click();
      await page.waitForFunction(() => ['dz-resume-before', 'dz-resume-after'].every(id => { const image = document.getElementById(id); return image.complete && image.naturalWidth > 0; }));
      assert.deepEqual(await compareImages(page, before, after), { different: changed, total: 104448 }, name + ' image pair');
      assert.match(compact(await page.locator('#dz-resume-out').textContent()), new RegExp(String(changed) + 'raw-RGBpixelschanged'));
    }
    assert.equal(await page.locator('#shared-work .dz-flow-card').count(), 4);
    assert.equal(await page.locator('#sprite-x-example tbody tr').count(), 8);
    assert.match(compact(await page.locator('#sprite-x-example').textContent()), /\$90\$120\(288\)\$201/);
    assert.match(await page.locator('#sprite-x-example').textContent(), /not a separate MSB trace/);
    assert.equal(await page.locator('#sprite-copy-example tbody tr').count(), 2);
    assert.match(await page.locator('#sprite-copy-example').textContent(), /\$50C6, \$50C9, \$50CC, \$50CF, \$50D2, \$50D5, \$50D8/);
    assert.match(await page.locator('#sprite-copy-example').textContent(), /\$5248, \$524B, \$524E, \$5251, \$5254, \$5257, \$525A/);
    assert.match(await page.locator('#shared-work').textContent(), /Vectors are data|vector words/);
    assert.match(await page.locator('#shared-work').textContent(), /boot recipe remains/);
    assert.match(await page.locator('#shared-work').textContent(), /SID oscillator 3/);
    await sectionShot(page, '#shared-work', path.join(__dirname, 'work/pr-screenshots/after-how-shared-work.png'));

    await page.waitForFunction(() => document.querySelectorAll('#dz-hof-grid .dz-byte').length === 64);
    await page.locator('#dz-hof-block').selectOption('19');
    assert.equal(await page.locator('#dz-hof-grid .dz-stale').count(), 2);
    assert.match(await page.locator('#dz-hof-out').textContent(), /\$ECC8/);
    assert.match(await page.locator('#dz-hof-grid').textContent(), /old \$/);
    await page.locator('#dz-hof-mode').selectOption('alternative');
    assert.equal(await page.locator('#dz-hof-grid .dz-stale').count(), 60);
    assert.match(await page.locator('#dz-hof-out').textContent(), /2 calls, 80 stores/);
    await page.locator('#dz-hof-mode').selectOption('measured');
    const titlePageCopies = [
      [0, '$4280 → $FA80: 256/256'], [1, '$4300 → $FB00: 256/256'],
      [2, '$B000 → $FC00: 256/256'], [3, '$B100 → $FD00: 256/256'],
      [4, '$B200 → $FE00: 256/256']
    ];
    for (const [index, expectedText] of titlePageCopies) {
      await page.locator(`[data-title-page="${index}"]`).click();
      await page.waitForFunction(text => document.getElementById('dz-title-page-out').textContent.includes(text), expectedText);
      assert.equal(await page.locator('#dz-title-page-grid .dz-byte').count(), 256);
      assert.equal(await page.locator('#dz-title-page-grid .dz-stale').count(), 0);
      assert.match(await page.locator('#dz-title-page-out').textContent(), /1280 writes/);
    }
    await page.locator('[data-title-page="5"]').click();
    await page.waitForFunction(() => !document.getElementById('dz-transpose-widget').hidden && document.getElementById('dz-title-page-out').textContent.includes('200 writes'));
    assert.equal(await page.locator('#dz-transpose-group option').count(), 40);
    assert.equal(await page.locator('#dz-transpose-bytes .dz-byte').count(), 8);
    assert.match(await page.locator('#dz-title-page-out').textContent(), /320 bytes match/);
    assert.equal(await canvasInk(page, '#dz-transpose-before'), 0);
    assert.equal(await canvasInk(page, '#dz-transpose-after'), 0, 'slice 0 is a recorded blank column, not missing data');
    await page.locator('#dz-transpose-group').selectOption('1');
    assert.match(await page.locator('#dz-title-page-out').textContent(), /\$F948/);
    assert.notEqual(await canvasInk(page, '#dz-transpose-after'), 0);
    await page.locator('#dz-transpose-group').selectOption('39'); assert.match(await page.locator('#dz-title-page-out').textContent(), /\$FA78/);
    await page.locator('#dz-transpose-group').selectOption('1');
    await sectionShot(page, '#screen-construction', path.join(__dirname, 'work/pr-screenshots/after-how-construction.png'));

    assert.equal(await page.locator('#sound-data .dz-actions,#sound-data select,#sound-data canvas').count(), 0);
    assert.match(await page.locator('#sound-data').textContent(), /Sixteen event channels and life loss are recorded/);
    assert.match(await page.locator('#sound-data').textContent(), /do not settle the wiki’s “no music” wording/);
    assert.match(await page.locator('#sound-data').textContent(), /slots 1, 6, 9 and 13 were not reached/);
    assert.equal(await page.locator('#sound-data a[href="sound.html"]').count(), 1);
    assert.equal(await page.locator('#sound-data a[href="sound.html#channels"]').count(), 1);
    assert.equal(await page.locator('#sound-data a[href="sound.html#evidence"]').count(), 1);
    assert.equal(await page.locator('#sound-data a[href="source.html#select_sound_voice"]').count(), 1);
    assert.equal(await page.locator('#sound-data a[href="source.html#main_loop"]').count(), 1);
    assert.equal(await page.locator('#dz-sound-flow,#dz-sound-bytes,#dz-sound-copy,#dz-sound-side,#dz-sound-grid,#dz-sound-out').count(), 0);
    await sectionShot(page, '#sound-data', path.join(__dirname, 'work/pr-screenshots/after-how-sound.png'));
    assert.equal(await page.locator('#progression .dz-ranks .dz-rank').count(), 11);
    assert.equal(await page.locator('#dz-rank-next').count(), 0);
    assert.match(await page.locator('#progression').textContent(), /State 0 · init/);
    assert.match(await page.locator('#progression').textContent(), /State 3 · life loss/);
    assert.match(await page.locator('#progression').textContent(), /State 4 · hall-of-fame entry/);
    await sectionShot(page, '#score-awards', path.join(__dirname, 'work/pr-screenshots/after-how-score.png'));
    await sectionShot(page, '#split-frame', path.join(__dirname, 'work/pr-screenshots/after-how-frame.png'));
    for (const [hash, id, address] of [['copy_title_creature_icons', '88F6', 35062], ['select_sound_voice', '411A', 16666], ['main_loop', '0858', 2136]]) {
      await page.goto(base + '/c64/dropzone/source.html#' + hash, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(({ id, address }) => {
        const row = document.getElementById(id);
        return row && Number(row.dataset.a) === address;
      }, { id, address }, { timeout: 30000 });
    }
    console.log('OK - How it works: full X/carry/reset, real image pairs, raster bands, both HoF setups, five title pages, static X/copy examples, verified sound summary and states');
    assert.deepEqual(errors, []);

    await go('discoveries.html');
    assert.doesNotMatch(await page.locator('#pause-fire h2').textContent(), /^Bug:/);
    assert.match(await page.locator('#pause-fire h2').textContent(), /Pause exception/);
    assert.equal(await page.locator('#dz-score-glyph-evidence [data-score-glyph-card]').count(), 3);
    await checkGlyphNotes(page, '#dz-score-glyph-evidence');
    comparison = await compareImages(page, 'reference/pause-fire-before.png', 'reference/pause-fire-after.png');
    assert.deepEqual(comparison, { different: 0, total: 104448 });
    await page.locator('#dz-pause-left').click();
    comparison = await compareImages(page, 'reference/pause-left-before.png', 'reference/pause-left-after.png');
    assert.deepEqual(comparison, { different: 6351, total: 104448 });
    assert.match(compact(await page.locator('#dz-pause-out').textContent()), /6351/);
    await page.locator('[data-life="1"]').click(); assert.equal(await page.locator('#dz-life-score').textContent(), '410 → 420');
    assert.match(await page.locator('#dz-life-out').textContent(), /event 5/);
    await page.locator('#dz-hof-eight').click(); assert.equal(await page.locator('#dz-hof-list li:visible').count(), 8);
    await page.locator('#dz-hof-nine').click(); assert.equal(await page.locator('#dz-hof-list li:visible').count(), 9);
    assert.match(await page.locator('#nine-eight').textContent(), /14 seconds/); assert.match(await page.locator('#nine-eight').textContent(), /Y=\$52/);
    assert.equal(await page.locator('#dz-adm-grid .dz-rank').count(), 9);
    assert.equal(await page.locator('#dz-banner-recorded').textContent(), 'HALL OF 2010');
    assert.equal(await page.locator('#dz-banner-stored').textContent(), 'HALL OF FAME');
    assert.equal(await page.locator('#hall-of-2010 .plate button').count(), 0);
    assert.match(await page.locator('#hall-of-2010').textContent(), /Message data — not shown in this capture/);
    assert.match(await page.locator('#hall-of-2010').textContent(), /\$40.*space.*\$00.*terminator/);
    await sectionShot(page, '#score-reversal', path.join(__dirname, 'work/pr-screenshots/after-discoveries-score.png'));
    await sectionShot(page, '#hall-of-2010', path.join(__dirname, 'work/pr-screenshots/after-discoveries-banner.png'));
    await sectionShot(page, '#pause-fire', path.join(__dirname, 'work/pr-screenshots/after-discoveries-pause.png'));
    console.log('OK - Discoveries: observed pause label, glyph evidence, life +10, HoF route, ADM and banner encoding');
    assert.deepEqual(errors, []);

    await go('graphics.html');
    await page.waitForFunction(() => document.getElementById('dz-title-player').dataset.ready === 'true');
    await page.waitForFunction(() => Array.from(document.images).every(image => image.complete));
    for (const image of await page.locator('img').all()) assert.ok(await image.evaluate(el => el.naturalWidth > 0), 'Graphics image loaded: ' + await image.getAttribute('src'));
    assert.equal(await page.locator('main section').count(), 8);
    assert.equal(await page.locator('#people-and-pickup .dz-people-gallery > figure').count(), 3);
    assert.equal(await page.locator('#creature-gallery .dz-creature-card').count(), 9);
    assert.equal(await page.locator('#recorded-context .dz-rescue-earlier > figure').count(), 1);
    assert.equal(await page.locator('#recorded-context .dz-rescue-closeups > figure').count(), 3);
    assert.equal(await page.locator('#recorded-context .dz-family-grid,#recorded-context .dz-art-world,#dz-rescue-player').count(), 0);
    assert.equal(await page.locator('#terrain-tiles .dz-terrain-grid > figure').count(), 4);
    assert.equal(await page.locator('#dz-title-awards tbody tr').count(), 9);
    assert.equal(await page.locator('#dz-title-awards img').count(), 9);
    assert.equal(await page.locator('#dz-title-awards canvas').count(), 0);
    assert.equal(await page.locator('#shape-viewer,#sprite-construction,#title-icons').count(), 0);
    assert.equal(await page.locator('#dz-title-awards tbody tr').filter({ hasText: 'Not observed' }).count(), 6);
    const graphicsText = await page.locator('main').textContent();
    assert.doesNotMatch(graphicsText, /Start with the pictures|this run|One world creature|recorded pickup-cell family|Frames you can watch|different times/);
    assert.equal(await page.locator('#people-and-pickup .dz-art-cell + figcaption strong').textContent(), 'MAN');
    assert.match(await page.locator('#people-and-pickup .dz-art-cell + figcaption').textContent(), /Exact \$6C cell bytes · representative colours · not a screen crop/);
    assert.match(await page.locator('#people-and-pickup .lede').textContent(), /The manual’s mission/);
    assert.equal(await page.locator('#dz-pickup-verdict').evaluate(el => el.tagName), 'P');
    assert.match(await page.locator('#dz-pickup-verdict').textContent(), /The recorded pickup does not require FIRE/);
    assert.equal(await page.locator('.dz-pickup-layout,#people-and-pickup aside').count(), 0);
    assert.match(await page.locator('#recorded-context').textContent(), /MAN rides underneath the hero/);
    assert.match(await page.locator('#recorded-context').textContent(), /MAN is still underneath the hero/);
    assert.match(await page.locator('#recorded-context .lede').textContent(), /These selected crops do not show the path or rate of the change/);
    assert.match(await page.locator('#panel-font h2').textContent(), /The recorded bottom strip: status and minimap/);
    assert.match(await page.locator('#panel-font .lede').textContent(), /MEN OUT\/IN counters, CLOAK meter, reserve lives and base minimap/);
    assert.match(await page.locator('#panel-font .lede').textContent(), /This is the player’s view; the display-loop evidence is secondary/);
    assert.match(await page.locator('#screen-construction h2').textContent(), /Play and a second hall-of-fame copy share \$4400/);
    assert.match(await page.locator('#screen-construction').textContent(), /Title and the primary hall-of-fame display use the active \$F000 matrix/);
    assert.match(await page.locator('#screen-construction').textContent(), /The second HoF copy is not the active display matrix/);
    assert.equal(await page.locator('#screen-construction .dz-grid > figure').count(), 3);
    assert.match(await page.locator('#creature-gallery').textContent(), /MAN is the rescue entry/);
    assert.match(await page.locator('#people-and-pickup').textContent(), /pickup, not a shot/);
    assert.match(await page.locator('#people-and-pickup').textContent(), /\$B8F2 is 0 at both recorded delivery endpoints/);
    assert.match(await page.locator('#terrain-tiles').textContent(), /Raster lines 178\/186\/194\/202/);
    assert.match(await page.locator('#terrain-tiles').textContent(), /\$6000\/\$6800\/\$7000\/\$7800/);
    assert.equal(await page.locator('#terrain-tiles a[href="how-it-works.html#split-frame"]').count(), 1);
    assert.match(await page.locator('#terrain-tiles').textContent(), /Colours are representative/);
    assert.match(await page.locator('#title-buildup').textContent(), /not the power-on disk load/);
    assert.match(await page.locator('#title-buildup').textContent(), /Frames 80, 84, 88, 92 and 96 are recorded black samples: 400 ms/);
    assert.match(await page.locator('#title-buildup').textContent(), /Frame 100 is the first visible artwork, a thin logo line/);
    assert.match(await page.locator('#panel-font').textContent(), /display-loop test input, not an established player control/);
    assert.equal(await page.locator('#panel-font a[href="source.html#compute_scroll_bits"]').count(), 1);
    assert.equal(await page.locator('#panel-font a[href="source.html#b_367B"]').count(), 1);
    assert.match(await page.locator('#font-map .lede').textContent(), /\$B000-\$B3FF.*\$FC00-\$FEFF/);
    assert.match(await page.locator('#font-map').textContent(), /768\/768 bytes/);
    assert.match(await page.locator('#font-map').textContent(), /outside the copied pages/);

    assert.deepEqual(await compareHeroArtwork(page), { nontransparent: 128, matched: 128, different: 0, isolatedDifferent: 0, isolatedTotal: 504 });
    assert.deepEqual(await compareLifeArtwork(page), { nontransparent: 184, matched: 184, different: 0 });
    assert.deepEqual(await compareImageCrop(page, '#people-and-pickup .dz-art-lives img', 'reference/panel-band.png', 40, 206, 48, 21), { different: 0, total: 1008 });
    assert.deepEqual(await compareCreatureCrops(page), { cells: 12, different: 0, total: 768 });
    assert.deepEqual(await compareTerrainSheets(page), { different: 0, total: 163840, rows: { 16: 0, 17: 0, 18: 0, 19: 0 } });
    for (const frame of await page.evaluate(() => DZ_GRAPHICS.manSequence.frames)) {
      const selector = '#recorded-context img[src="' + frame.image + '"]';
      assert.deepEqual(await compareImageCrop(page, selector, frame.sourceImage, ...frame.crop), { different: 0, total: frame.crop[2] * frame.crop[3] }, frame.label + ' exact recorded crop');
    }
    assert.deepEqual(await compareImageCrop(page, '#panel-font > figure img', 'reference/frame-play.png', 0, 192, 384, 48), { different: 0, total: 18432 });

    // The title recording does not autoplay. Scrubbing selects real sheet cells, and the page clock plays them.
    assert.equal(await page.locator('#dz-title-player').getAttribute('data-frame'), '420');
    assert.equal(await page.locator('#dz-title-player').getAttribute('data-playing'), 'false');
    await page.waitForTimeout(200);
    assert.equal(await page.locator('#dz-title-player').getAttribute('data-frame'), '420');
    assert.deepEqual(await compareCanvasCrop(page, '#dz-title-canvas', 'reference/title-build-final.png', 0, 0, 384, 272), { different: 0, total: 104448 });

    const openingSamples = [
      [80, 0, 1], [84, 0, 1], [88, 0, 1], [92, 0, 1], [96, 0, 1],
      [100, 720, 3], [104, 698, 3], [108, 736, 3], [112, 1010, 3],
      [116, 1200, 3], [120, 1252, 3], [124, 1486, 3]
    ];
    for (let index = 0; index < openingSamples.length; index++) {
      const [frame, nonblack, colours] = openingSamples[index];
      await setValue(page, '#dz-title-scrub', index);
      assert.equal(await page.locator('#dz-title-player').getAttribute('data-frame'), String(frame));
      const stats = await canvasPixelStats(page, '#dz-title-canvas');
      assert.equal(stats.nonblack, nonblack, 'title frame ' + frame + ' nonblack pixels');
      assert.equal(stats.colours, colours, 'title frame ' + frame + ' colours');
      if (!nonblack) {
        assert.equal(stats.bbox, null);
        assert.equal(await page.locator('#dz-title-status').textContent(), 'Recorded black frame ' + frame + ': no visible artwork in this sample.');
        if (frame === 80) await sectionShot(page, '#title-buildup', path.join(__dirname, 'work/pr-screenshots/after-graphics-title-frame-80.png'));
      }
      if (frame === 100) {
        assert.deepEqual(stats.bbox, [34, 42, 348, 45]);
        assert.equal(await page.locator('#dz-title-status').textContent(), 'Recorded frame 100: the first visible logo line.');
        assert.deepEqual(await compareCanvasCrop(page, '#dz-title-canvas', 'reference/title-build-sheet.png', 5 * 384, 0, 384, 272), { different: 0, total: 104448 });
        await sectionShot(page, '#title-buildup', path.join(__dirname, 'work/pr-screenshots/after-graphics-title-frame-100.png'));
      }
    }
    await setValue(page, '#dz-title-scrub', 0);
    assert.equal(await page.locator('#dz-title-player').getAttribute('data-frame'), '80');
    assert.deepEqual(await compareCanvasCrop(page, '#dz-title-canvas', 'reference/title-build-sheet.png', 0, 0, 384, 272), { different: 0, total: 104448 });
    await setValue(page, '#dz-title-scrub', 40);
    assert.equal(await page.locator('#dz-title-player').getAttribute('data-frame'), '240');
    assert.deepEqual(await compareCanvasCrop(page, '#dz-title-canvas', 'reference/title-build-sheet.png', 0, 5 * 272, 384, 272), { different: 0, total: 104448 });
    await setValue(page, '#dz-title-scrub', 85);
    assert.equal(await page.locator('#dz-title-player').getAttribute('data-frame'), '420');
    assert.deepEqual(await compareCanvasCrop(page, '#dz-title-canvas', 'reference/title-build-final.png', 0, 0, 384, 272), { different: 0, total: 104448 });
    await setValue(page, '#dz-title-scrub', 40);
    await page.locator('#dz-title-toggle').click();
    await page.waitForFunction(() => document.getElementById('dz-title-player').dataset.playing === 'true' && Number(document.getElementById('dz-title-player').dataset.frame) > 240);
    assert.equal(await page.locator('#dz-title-toggle').textContent(), 'Pause');
    await page.locator('#dz-title-toggle').click();
    const titlePaused = await page.locator('#dz-title-player').getAttribute('data-frame');
    await page.waitForTimeout(180);
    assert.equal(await page.locator('#dz-title-player').getAttribute('data-frame'), titlePaused, 'title pause holds the actual frame');
    assert.equal(await page.locator('#dz-title-toggle').textContent(), 'Resume');
    await setValue(page, '#dz-title-scrub', 84);
    await page.locator('#dz-title-toggle').click();
    await page.waitForFunction(() => document.getElementById('dz-title-player').dataset.frame === '420' && document.getElementById('dz-title-player').dataset.playing === 'false');
    assert.deepEqual(await compareCanvasCrop(page, '#dz-title-canvas', 'reference/title-build-final.png', 0, 0, 384, 272), { different: 0, total: 104448 });
    await page.locator('#dz-title-replay').click();
    await page.waitForTimeout(500);
    assert.equal(await page.locator('#dz-title-player').getAttribute('data-playing'), 'true');
    assert.ok(Number(await page.locator('#dz-title-player').getAttribute('data-frame')) > 80, 'title replay advances on the page clock');
    await page.waitForFunction(() => document.getElementById('dz-title-player').dataset.frame === '420' && document.getElementById('dz-title-player').dataset.playing === 'false', null, { timeout: 10000 });
    assert.deepEqual(await compareCanvasCrop(page, '#dz-title-canvas', 'reference/title-build-final.png', 0, 0, 384, 272), { different: 0, total: 104448 });


    // The bottom panel starts with the recorded player view; its technical evidence is expandable.
    await page.locator('#panel-font details').evaluate(el => { el.open = true; });
    await setValue(page, '#dz-panel-input', 255);
    await page.waitForFunction(() => document.getElementById('dz-panel-out').textContent.includes('84 stores'));
    assert.match(await page.locator('#dz-panel-out').textContent(), /Display-loop test input/); assert.match(await page.locator('#dz-panel-out').textContent(), /26, 26, 26/);
    assert.equal(await page.locator('#dz-panel-codes .dz-byte').count(), 84);
    assert.equal(await page.locator('#dz-panel-codes').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length), 14);
    assert.notEqual(await canvasInk(page, '#dz-panel-canvas'), 0);
    await page.waitForFunction(() => document.getElementById('dz-panel-location').title.includes('x=83, y=207'));
    assert.deepEqual(await compareCanvasCrop(page, '#dz-panel-location', 'reference/frame-play.png', 83, 207, 224, 24), { different: 0, total: 5376 });
    assert.notEqual(await canvasInk(page, '#dz-panel-location'), 0);
    await page.locator('#dz-panel-diff').click();
    assert.equal(await page.locator('#dz-panel-diff-grid [data-panel-glyph]').count(), 15);
    assert.equal(await page.locator('#dz-panel-diff-grid .dz-diff-byte').count(), 25);
    assert.equal(await page.locator('#dz-panel-diff-grid canvas').count(), 30);
    assert.match(await page.locator('#dz-font-map-out').textContent(), /8\/8 bytes match/);
    await page.waitForFunction(() => document.getElementById('dz-baked-font-out').textContent.includes('2560/2560 RGB pixels match'));
    assert.match(await page.locator('#dz-baked-font-out').textContent(), /40 eight-pixel column slices/);
    assert.match(await page.locator('#dz-baked-font-out').textContent(), /not one letter per code/);
    for (const selector of ['#dz-baked-font', '#dz-baked-font-vice'])
      assert.deepEqual(await compareCanvasCrop(page, selector, 'reference/title.png', 32, 97, 320, 8), { different: 0, total: 2560 }, selector + ' title-row pixels');
    assert.equal(await page.locator('#dz-title-awards tbody tr').count(), 9);
    assert.equal(await page.locator('#dz-title-awards img').count(), 9);
    assert.equal(await page.locator('#dz-title-awards canvas').count(), 0);
    assert.equal(await page.locator('#dz-graphics-compare').count(), 0);
    for (const image of await page.locator('#screen-construction img').all()) assert.ok(await image.evaluate(el => el.complete && el.naturalWidth > 0), 'shared-screen image loaded');

    await page.locator('#panel-font details').evaluate(el => { el.open = false; });
    for (const id of ['people-and-pickup', 'creature-gallery', 'recorded-context', 'terrain-tiles', 'title-buildup', 'panel-font', 'font-map', 'screen-construction'])
      await sectionShot(page, '#' + id, path.join(__dirname, 'work/pr-screenshots/after-graphics-' + id + '.png'));
    await page.locator('#people-and-pickup details').evaluate(el => { el.open = true; });
    await sectionShot(page, '#people-and-pickup', path.join(__dirname, 'work/pr-screenshots/after-graphics-people-evidence.png'));
    await page.locator('#people-and-pickup details').evaluate(el => { el.open = false; });
    await page.locator('#creature-gallery details').evaluate(el => { el.open = true; });
    await sectionShot(page, '#creature-gallery', path.join(__dirname, 'work/pr-screenshots/after-graphics-creature-evidence.png'));
    await page.locator('#creature-gallery details').evaluate(el => { el.open = false; });
    await page.locator('#recorded-context details').evaluate(el => { el.open = true; });
    await sectionShot(page, '#recorded-context', path.join(__dirname, 'work/pr-screenshots/after-graphics-rescue-evidence.png'));
    await page.locator('#recorded-context details').evaluate(el => { el.open = false; });
    await page.locator('#panel-font details').evaluate(el => { el.open = true; });
    await sectionShot(page, '#panel-font', path.join(__dirname, 'work/pr-screenshots/after-graphics-panel-expanded.png'));
    console.log('OK - Graphics: 8 player-first sections, exact MAN/panel crops, title playback, font and shared-screen evidence');
    assert.deepEqual(errors, []);

    await go('about.html');
    const about = await page.locator('body').textContent();
    assert.match(about, /100 % of 43,466 tracked bytes have a description/);
    assert.match(about, /Coverage is not whole-machine coverage/);
    assert.match(about, /55e9aa6c8df9ee47ae9b90faee56f22ddb1ddd291a3eef315d7bff804b111e1e/);
    assert.match(about, /e9c461f6dc8e7b9464c3382a327bd5a08de5395ed83c6e5ed0c1f952356615e2/);
    assert.match(about, /Archer Maclean/); assert.match(about, /Arena Graphics/);
    assert.match(about, /grouped here rather than promoted to individual page sections/);
    assert.match(about, /Graphics follow-up: eight player-first sections/);
    assert.match(about, /35,894 assertions; nine Chromium browser groups passed/);
    assert.match(about, /70 passed, 1 skipped, 0 failed across 71 affected kit tests/);
    assert.match(about, /Zzap!64 browser-print PDF as secondary inspiration/);
    assert.match(about, /earlier scan-download attempt failed on 29 December 2026/);
    assert.match(about, /independent read-only explore agent for the 31 December 2026 Sound review; model unknown/);
    assert.match(about, /Node.js v22.22.1 for the 31 December 2026 Sound checks/);
    assert.match(about, /31 December 2026 Sound pass: sound.html adds sixteen event channels/);
    assert.match(about, /all 3,384 SID writes with zero mismatches/);
    assert.match(about, /passed 121 checks/);
    assert.match(about, /sound-browser.js passed seven Chromium groups/);
    assert.match(about, /nine initial weaknesses and three follow-up transport findings/);
    assert.match(about, /nested-click root Stop regression/);
    assert.match(about, /preserved the initial prompt\/readout view until real activation/);
    assert.match(about, /The reviewer returned CLOSED on the transport and final visual state/);
    assert.match(about, /71 passed, 1 skipped, 0 failed across 72 affected kit tests/);
    assert.match(about, /Tier remains bronze pending the proven-model maintainer check/);
    assert.match(about, /31 December 2026 Sound player-first follow-up: all 19 recording buttons are enabled/);
    assert.match(about, /no Enable gate/);
    assert.match(about, /holding UP and FIRE/);
    assert.match(about, /other delivery inputs remain untested/);
    assert.match(about, /returned NOT CLOSED on the dropped UP\|FIRE limit, then CLOSED/);
    assert.match(about, /found no concrete older-public-recording async path/);
    assert.match(about, /Which ordinary-play events drive sound slots 1, 6, 9 and 13/);
    assert.match(about, /complete state-2 transition/);
    assert.equal(await page.locator('a[href="symbols.json"]').count(), 2);
    assert.equal(await page.locator('body').textContent().then(text => text.includes('{{')), false);
    await sectionShot(page, '.wrap', path.join(__dirname, 'work/pr-screenshots/after-about.png'));
    console.log('OK - About: build identity, scoped coverage, credits, region ledger and grouped open questions');
    assert.deepEqual(errors, []);

    const failureContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const failure = await failureContext.newPage();
    await failure.route('**/listing.json', route => route.abort());
    await failure.goto(base + '/c64/dropzone/graphics.html', { waitUntil: 'domcontentloaded' });
    await failure.waitForFunction(() => document.documentElement.classList.contains('load-failed'));
    await failure.waitForFunction(() => document.getElementById('dz-title-player').dataset.ready === 'true');
    await failure.locator('#panel-font details').evaluate(el => { el.open = true; });
    assert.match(await failure.locator('#dz-panel-out').textContent(), /Panel font could not load/);
    assert.match(await failure.locator('#dz-panel-codes').textContent(), /panel codes have not loaded/);
    assert.ok(await failure.locator('#dz-panel-codes .load-late').isVisible(), 'load-late fallback is visible after a real listing failure');
    assert.equal(await failure.locator('#creature-gallery .dz-creature-card').count(), 9);
    assert.ok(await failure.locator('#dz-title-canvas').isVisible(), 'local title recording still works without the listing');
    assert.equal(await failure.locator('#recorded-context .dz-rescue-closeups img').count(), 3);
    for (const image of await failure.locator('#recorded-context img').all()) assert.ok(await image.evaluate(el => el.complete && el.naturalWidth > 0), 'static MAN image works without the listing');
    await failureContext.close();
    console.log('OK - load failure: technical fallback remains; static galleries, MAN sequence and local title recording stay usable');

    const imageFailureContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const imageFailure = await imageFailureContext.newPage();
    await imageFailure.route('**/reference/title-build-sheet.png', route => route.abort());
    await imageFailure.goto(base + '/c64/dropzone/graphics.html', { waitUntil: 'domcontentloaded' });
    await imageFailure.waitForFunction(() => document.getElementById('dz-title-player').dataset.error === 'true');
    assert.ok(await imageFailure.locator('#dz-title-poster').isVisible(), 'failed title sheet leaves its poster visible');
    assert.ok(await imageFailure.locator('#dz-title-canvas').isHidden(), 'failed title sheet does not leave a blank canvas');
    assert.match(await imageFailure.locator('#dz-title-status').textContent(), /could not load.*poster remains available/);
    assert.ok(await imageFailure.locator('#dz-title-toggle').isDisabled());
    assert.ok(await imageFailure.locator('#recorded-context .dz-rescue-closeups').isVisible(), 'static MAN sequence remains visible after a title-sheet failure');
    await imageFailureContext.close();
    console.log('OK - recording failure: poster and explicit error remain; the static MAN sequence still works');

    const noJsContext = await browser.newContext({ viewport: { width: 1280, height: 900 }, javaScriptEnabled: false });
    const noJs = await noJsContext.newPage();
    await noJs.goto(base + '/c64/dropzone/discoveries.html', { waitUntil: 'load' });
    assert.equal(await noJs.locator('#dz-banner-recorded').textContent(), 'HALL OF 2010');
    assert.equal(await noJs.locator('#dz-banner-stored').textContent(), 'HALL OF FAME');
    assert.match(await noJs.locator('#hall-of-2010').textContent(), /Message data — not shown in this capture/);
    await noJs.goto(base + '/c64/dropzone/graphics.html', { waitUntil: 'load' });
    assert.equal(await noJs.locator('#creature-gallery .dz-creature-card').count(), 9);
    assert.equal(await noJs.locator('#dz-title-awards tbody tr').count(), 9);
    assert.equal(await noJs.locator('#terrain-tiles .dz-terrain-grid > figure').count(), 4);
    assert.equal(await noJs.locator('#recorded-context .dz-rescue-closeups > figure').count(), 3);
    assert.ok(await noJs.locator('#panel-font > figure img').isVisible());
    for (const image of await noJs.locator('#people-and-pickup img,#creature-gallery img,#recorded-context img,#terrain-tiles img,#panel-font > figure img,#screen-construction img').all())
      assert.ok(await image.evaluate(el => el.complete && el.naturalWidth > 0), 'no-JavaScript gallery image loaded');
    assert.ok(await noJs.locator('#dz-title-poster').isVisible());
    assert.ok(await noJs.locator('#dz-title-canvas').isHidden());
    assert.ok(await noJs.locator('#dz-title-status .load-late').isVisible());
    await sectionShot(noJs, '#creature-gallery', path.join(__dirname, 'work/pr-screenshots/after-graphics-nojs-gallery.png'));
    await noJsContext.close();
    console.log('OK - no JavaScript: names, values, MAN sequence, minimap, terrain and title poster remain readable');

    const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const small = await phone.newPage(); watchErrors(small, base, errors);
    for (const name of ['index.html', 'how-it-works.html', 'discoveries.html', 'graphics.html', 'sound.html', 'about.html']) {
      await small.goto(base + '/c64/dropzone/' + name, { waitUntil: 'domcontentloaded' });
      await small.waitForTimeout(600);
      if (name === 'graphics.html') {
        await small.waitForFunction(() => document.getElementById('dz-title-player').dataset.ready === 'true');
      }
      const dimensions = await small.evaluate(() => ({ viewport: innerWidth, page: document.documentElement.scrollWidth, main: (document.querySelector('main') || document.querySelector('.wrap')).scrollWidth }));
      assert.ok(dimensions.page <= dimensions.viewport + 2, `${name} phone page width ${JSON.stringify(dimensions)}`);
      assert.ok(dimensions.main <= dimensions.viewport + 2, `${name} phone main width ${JSON.stringify(dimensions)}`);
    }
    await small.goto(base + '/c64/dropzone/how-it-works.html', { waitUntil: 'domcontentloaded' });
    await small.waitForFunction(() => document.querySelectorAll('#dz-score-code option').length === 256);
    await small.locator('[data-score-event="4"]').click(); assert.equal(await scoreNumber(small), 160);
    await small.locator('[data-resume="joy-left"]').click();
    await small.waitForFunction(() => document.getElementById('dz-resume-after').complete && document.getElementById('dz-resume-after').naturalWidth > 0);
    await small.locator('#controls').evaluate(el => window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 112));
    await small.screenshot({ path: path.join(__dirname, 'work/pr-screenshots/after-phone-how.png') });
    for (const id of ['shared-work', 'sprite-x-example', 'sprite-copy-example', 'sound-data']) {
      const file = path.join(__dirname, 'work/pr-screenshots/after-phone-how-' + id + '.png');
      await viewportShot(small, '#' + id, file);
      const bounds = await small.locator('#' + id).evaluate(section => {
        const rect = section.getBoundingClientRect();
        return { left: rect.left, right: rect.right, page: document.documentElement.scrollWidth, main: document.querySelector('main').scrollWidth, viewport: innerWidth };
      });
      assert.ok(bounds.left >= -1 && bounds.right <= bounds.viewport + 1, id + ' phone section bounds ' + JSON.stringify(bounds));
      assert.ok(bounds.page <= bounds.viewport + 2 && bounds.main <= bounds.viewport + 2, id + ' phone page width ' + JSON.stringify(bounds));
    }
    await small.goto(base + '/c64/dropzone/graphics.html', { waitUntil: 'domcontentloaded' });
    await small.waitForFunction(() => document.getElementById('dz-title-player').dataset.ready === 'true');
    await small.waitForFunction(() => Array.from(document.images).every(image => image.complete));
    await small.waitForFunction(() => document.getElementById('dz-panel-location').title.includes('x=83, y=207'));
    await small.waitForFunction(() => document.getElementById('dz-font-map-out').textContent.includes('8/8 bytes match'));
    await small.waitForFunction(() => document.getElementById('dz-baked-font-out').textContent.includes('2560/2560 RGB pixels match'));
    const phoneSectionIds = ['people-and-pickup', 'creature-gallery', 'recorded-context', 'terrain-tiles', 'title-buildup', 'panel-font', 'font-map', 'screen-construction'];
    async function checkPhoneSection(id, expanded) {
      await small.locator('#' + id).evaluate(section => section.scrollIntoView({ block: 'start' }));
      await small.waitForTimeout(80);
      const result = await small.locator('#' + id).evaluate(section => {
        const bounds = section.getBoundingClientRect(), failures = [];
        if (bounds.left < -1 || bounds.right > innerWidth + 1) failures.push('section bounds ' + JSON.stringify({ left: bounds.left, right: bounds.right, viewport: innerWidth }));
        for (const el of section.querySelectorAll('*')) {
          if (el.parentElement && el.parentElement.closest('.dz-tablewrap,.dz-byte-grid.dz-long')) continue;
          const style = getComputedStyle(el);
          if (style.display === 'none' || style.visibility === 'hidden' || !el.getClientRects().length) continue;
          const rect = el.getBoundingClientRect(), label = el.tagName + (el.id ? '#' + el.id : '') + (el.className ? '.' + String(el.className).replace(/ /g, '.') : '');
          if (rect.width && (rect.left < -1 || rect.right > innerWidth + 1)) failures.push(label + ' viewport bounds ' + JSON.stringify({ left: rect.left, right: rect.right }));
          const intentionalScroller = style.overflowX === 'auto' || style.overflowX === 'scroll';
          const screenReaderOnly = el.classList.contains('rx-l') && style.position === 'absolute' && style.clipPath === 'inset(50%)';
          if (!intentionalScroller && !screenReaderOnly && el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1) failures.push(label + ' content width ' + el.scrollWidth + ' > ' + el.clientWidth);
        }
        return { failures, page: document.documentElement.scrollWidth, main: document.querySelector('main').scrollWidth, viewport: innerWidth };
      });
      assert.deepEqual(result.failures, [], id + (expanded ? ' expanded' : '') + ' phone descendant overflow');
      assert.ok(result.page <= result.viewport + 2, id + ' scrolled phone page width ' + JSON.stringify(result));
      assert.ok(result.main <= result.viewport + 2, id + ' scrolled phone main width ' + JSON.stringify(result));
    }
    for (const id of phoneSectionIds) {
      await checkPhoneSection(id, false);
      await viewportShot(small, '#' + id, path.join(__dirname, 'work/pr-screenshots/after-phone-graphics-' + id + '.png'));
    }
    await small.locator('#panel-font details').evaluate(el => { el.open = true; });
    assert.equal(await small.locator('#dz-panel-codes').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length), 7);
    await viewportShot(small, '#dz-panel-location', path.join(__dirname, 'work/pr-screenshots/after-phone-graphics-panel-recorded.png'));
    await viewportShot(small, '#dz-panel-codes', path.join(__dirname, 'work/pr-screenshots/after-phone-graphics-panel-codes.png'));
    await small.locator('#panel-font details').evaluate(el => { el.open = false; });
    await setValue(small, '#dz-title-scrub', 0);
    assert.equal(await small.locator('#dz-title-status').textContent(), 'Recorded black frame 80: no visible artwork in this sample.');
    await viewportShot(small, '#title-buildup', path.join(__dirname, 'work/pr-screenshots/after-phone-graphics-title-frame-80.png'));
    await setValue(small, '#dz-title-scrub', 5);
    assert.equal(await small.locator('#dz-title-status').textContent(), 'Recorded frame 100: the first visible logo line.');
    await viewportShot(small, '#title-buildup', path.join(__dirname, 'work/pr-screenshots/after-phone-graphics-title-frame-100.png'));
    await setValue(small, '#dz-title-scrub', 85);
    await small.locator('#dz-title-toggle').click();
    await small.waitForFunction(() => document.getElementById('dz-title-player').dataset.playing === 'true' && Number(document.getElementById('dz-title-player').dataset.frame) < 420);
    await small.locator('#dz-title-toggle').click();
    const phonePaused = await small.locator('#dz-title-player').getAttribute('data-frame');
    await small.waitForTimeout(140);
    assert.equal(await small.locator('#dz-title-player').getAttribute('data-frame'), phonePaused, 'phone touch pause holds the title frame');
    await viewportShot(small, '#title-buildup', path.join(__dirname, 'work/pr-screenshots/after-phone-graphics-title-paused.png'));
    await small.locator('details.dz-evidence').evaluateAll(nodes => nodes.forEach(node => { node.open = true; }));
    await small.locator('#dz-panel-diff').click();
    const phoneDimensions = await small.evaluate(() => ({ viewport: innerWidth, page: document.documentElement.scrollWidth, main: document.querySelector('main').scrollWidth }));
    assert.ok(phoneDimensions.page <= phoneDimensions.viewport + 2, `graphics expanded phone width ${JSON.stringify(phoneDimensions)}`);
    assert.ok(phoneDimensions.main <= phoneDimensions.viewport + 2, `graphics expanded phone main width ${JSON.stringify(phoneDimensions)}`);
    for (const id of phoneSectionIds) await checkPhoneSection(id, true);
    await viewportShot(small, '#people-and-pickup details', path.join(__dirname, 'work/pr-screenshots/after-phone-graphics-people-evidence.png'));
    await viewportShot(small, '#recorded-context details', path.join(__dirname, 'work/pr-screenshots/after-phone-graphics-rescue-evidence.png'));
    await viewportShot(small, '#dz-panel-diff-grid', path.join(__dirname, 'work/pr-screenshots/after-phone-graphics-panel-expanded.png'));
    console.log('OK - phone: all six pages, touch playback and all 8 Graphics sections plus expanded evidence fit 390px after scrolling');
    assert.deepEqual(errors, []);
  } finally { await stop(); }
})().catch(error => { console.error(error); process.exit(1); });
