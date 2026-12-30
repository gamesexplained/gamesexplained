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
async function compareRescueTiles(page) {
  return page.evaluate(async () => {
    let different = 0, total = 0;
    for (const item of DZ_GRAPHICS.rescue.family) {
      const image = document.querySelector('.dz-family-grid img[src="' + item.image + '"]'); await image.decode();
      const actual = document.createElement('canvas'), expected = document.createElement('canvas');
      actual.width = expected.width = 8; actual.height = expected.height = 8;
      const a = actual.getContext('2d'), b = expected.getContext('2d'); a.drawImage(image, 0, 0);
      const bytes = dzBytes(item.bytes);
      for (let row = 0; row < 8; row++) for (let pair = 0; pair < 4; pair++) {
        const colour = DZ_GRAPHICS.rescue.palette[(bytes[row] >> (6 - 2 * pair)) & 3];
        b.fillStyle = 'rgb(' + colour.join(',') + ')'; b.fillRect(pair * 2, row, 2, 1);
      }
      const left = a.getImageData(0, 0, 8, 8).data, right = b.getImageData(0, 0, 8, 8).data;
      for (let i = 0; i < left.length; i += 4) {
        total++;
        if (left[i] !== right[i] || left[i + 1] !== right[i + 1] || left[i + 2] !== right[i + 2]) different++;
      }
    }
    return { different, total };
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
async function compareWorldCreature(page) {
  return page.evaluate(async () => {
    const image = document.querySelector('#recorded-context .dz-art-world img'); await image.decode();
    const canvas = document.createElement('canvas'); canvas.width = 16; canvas.height = 16;
    const ctx = canvas.getContext('2d'); ctx.drawImage(image, 0, 0);
    const actual = ctx.getImageData(0, 0, 16, 16).data, L = await C64.load('listing.json');
    const origin = DZ_GRAPHICS.worldCreature.crop;
    let different = 0, total = 0;
    for (const cell of DZ_GRAPHICS.worldCreature.cells) {
      const bytes = L.ram.slice(0x4800 + cell.code * 8, 0x4800 + cell.code * 8 + 8);
      const expected = [];
      for (const value of bytes) for (let pair = 0; pair < 4; pair++) {
        const index = (value >> (6 - 2 * pair)) & 3; expected.push(index, index);
      }
      const forward = new Map(), reverse = new Map();
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        const index = expected[y * 8 + x];
        const offset = ((cell.crop[1] - origin[1] + y) * 16 + cell.crop[0] - origin[0] + x) * 4;
        const rgb = [actual[offset], actual[offset + 1], actual[offset + 2]].join(',');
        if ((forward.has(index) && forward.get(index) !== rgb) || (reverse.has(rgb) && reverse.get(rgb) !== index)) different++;
        forward.set(index, rgb); reverse.set(rgb, index); total++;
      }
    }
    return { different, total };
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
    const go = async name => { await page.goto(base + '/c64/dropzone/' + name, { waitUntil: 'domcontentloaded' }); };

    await go('index.html');
    assert.equal(await page.locator('h1').textContent(), 'Dropzone');
    assert.equal(await page.locator('main section').count(), 4);
    assert.equal(await page.locator('body').textContent().then(t => t.includes('{{')), false);
    const overview = await page.locator('body').textContent();
    assert.match(overview, /MEN: OUT dropped from 8 to 6/);
    assert.match(overview, /supplied a Zzap!64 PDF on 30 December 2026 as secondary inspiration/);
    assert.match(overview, /earlier scan-download attempt failed/);
    assert.doesNotMatch(overview, /95% Gold Medal|93%|HTTP 500|CURRENT ZZAPBACK/);
    for (const image of await page.locator('img').all()) assert.ok(await image.evaluate(el => el.complete && el.naturalWidth > 0), 'Overview image loaded');
    await page.screenshot({ path: path.join(__dirname, 'work/pr-screenshots/after-overview.png') });
    console.log('OK - Overview: exact idle counter, sources and no unsupported reception claim');
    assert.deepEqual(errors, []);

    await go('how-it-works.html');
    await page.waitForFunction(() => document.querySelectorAll('#dz-score-code option').length === 256);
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
    assert.match(await page.locator('#shared-work').textContent(), /Vectors are data|vector words/);
    assert.match(await page.locator('#shared-work').textContent(), /boot recipe remains/);
    assert.match(await page.locator('#shared-work').textContent(), /SID oscillator 3/);

    await page.waitForFunction(() => document.querySelectorAll('#dz-hof-grid .dz-byte').length === 64);
    await page.locator('#dz-hof-block').selectOption('19');
    assert.equal(await page.locator('#dz-hof-grid .dz-stale').count(), 2);
    assert.match(await page.locator('#dz-hof-out').textContent(), /\$ECC8/);
    assert.match(await page.locator('#dz-hof-grid').textContent(), /old \$/);
    await page.locator('#dz-hof-mode').selectOption('alternative');
    assert.equal(await page.locator('#dz-hof-grid .dz-stale').count(), 60);
    assert.match(await page.locator('#dz-hof-out').textContent(), /2 calls, 80 stores/);
    await page.locator('#dz-hof-mode').selectOption('measured');
    await page.locator('[data-title-page="0"]').click();
    await page.waitForFunction(() => document.getElementById('dz-title-page-out').textContent.includes('256/256'));
    assert.equal(await page.locator('#dz-title-page-grid .dz-byte').count(), 256);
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

    assert.equal(await page.locator('#dz-sound-flow .dz-flow-card').count(), 4);
    await page.locator('#dz-sound-flow button').first().click(); assert.equal(await page.locator('#dz-sound-bytes').getAttribute('open'), '');
    await page.locator('#dz-sound-copy').selectOption('3'); await page.locator('#dz-sound-side').click();
    assert.equal(await page.locator('#dz-sound-grid .dz-byte').count(), 78);
    assert.match(await page.locator('#dz-sound-out').textContent(), /78\/78/);
    assert.match(await page.locator('#sound-data').textContent(), /\$B909/);
    assert.match(await page.locator('#sound-data').textContent(), /28 December 2026 probe session only/);
    assert.equal(await page.locator('#progression .dz-ranks .dz-rank').count(), 11);
    assert.equal(await page.locator('#dz-rank-next').count(), 0);
    assert.match(await page.locator('#progression').textContent(), /State 0 · init/);
    assert.match(await page.locator('#progression').textContent(), /State 3 · life loss/);
    assert.match(await page.locator('#progression').textContent(), /State 4 · hall-of-fame entry/);
    await sectionShot(page, '#score-awards', path.join(__dirname, 'work/pr-screenshots/after-how-score.png'));
    await sectionShot(page, '#split-frame', path.join(__dirname, 'work/pr-screenshots/after-how-frame.png'));
    console.log('OK - How it works: full X/carry/reset, real image pairs, raster bands, both HoF setups, title ports, sound and states');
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
    await page.waitForFunction(() => document.querySelectorAll('#dz-shape-grid .dz-sprite-card').length === 9);
    await page.waitForFunction(() => ['dz-title-player', 'dz-rescue-player'].every(id => document.getElementById(id).dataset.ready === 'true'));
    await page.waitForFunction(() => Array.from(document.images).every(image => image.complete));
    for (const image of await page.locator('img').all()) assert.ok(await image.evaluate(el => el.naturalWidth > 0), 'Graphics image loaded: ' + await image.getAttribute('src'));
    assert.equal(await page.locator('main section').count(), 11);
    assert.equal(await page.locator('#people-and-pickup .dz-people-gallery > figure').count(), 3);
    assert.equal(await page.locator('#creature-gallery .dz-creature-card').count(), 9);
    assert.equal(await page.locator('#recorded-context .dz-family-grid > figure').count(), 7);
    assert.equal(await page.locator('#terrain-tiles .dz-terrain-grid > figure').count(), 4);
    assert.equal(await page.locator('#dz-title-awards tbody tr').count(), 9);
    assert.equal(await page.locator('#dz-title-awards img').count(), 9);
    assert.equal(await page.locator('#dz-title-awards canvas').count(), 0);
    assert.equal(await page.locator('#creature-gallery .dz-creature-card figcaption').evaluateAll(nodes => nodes.some(node => /\$[0-9A-F]/i.test(node.textContent))), false, 'player cards lead with pictures, names and values, not hex');
    assert.match(await page.locator('#creature-gallery').textContent(), /MAN is the rescue entry, not an enemy/);
    assert.match(await page.locator('#people-and-pickup').textContent(), /pickup, not a shot/);
    assert.match(await page.locator('#dz-pickup-verdict').textContent(), /Pickup succeeded with no input, with FIRE, and with UP\|FIRE/);
    assert.match(await page.locator('#dz-pickup-verdict').textContent(), /Delivery was verified only on UP\|FIRE; other delivery paths remain untested/);
    assert.match(await page.locator('#dz-pickup-verdict').textContent(), /16 released-input frames below do not test delivery/);
    assert.match(await page.locator('#people-and-pickup').textContent(), /\$B8F2 is 0 at both recorded delivery endpoints/);
    assert.match(await page.locator('#people-and-pickup').textContent(), /Exact charset bytes; representative colours; isolated cell, not a recorded screen crop/);
    assert.match(await page.locator('#people-and-pickup').textContent(), /reference\/panel-band.png · crop \[40,206,48,21\]/);
    assert.match(await page.locator('#recorded-context').textContent(), /Species and animation consumer: unknown/);
    assert.match(await page.locator('#dz-context-conclusion').textContent(), /all 16 frames retain \$B8EC=1, \$B8F2=1 and OUT\/IN=\[5,0\]/);
    assert.match(await page.locator('#dz-context-conclusion').textContent(), /These frames do not test delivery and do not establish a general animation cycle/);
    assert.match(await page.locator('#terrain-tiles').textContent(), /Raster lines 178\/186\/194\/202/);
    assert.match(await page.locator('#terrain-tiles').textContent(), /\$6000\/\$6800\/\$7000\/\$7800/);
    assert.equal(await page.locator('#terrain-tiles a[href="how-it-works.html#split-frame"]').count(), 1);
    assert.match(await page.locator('#terrain-tiles').textContent(), /Colours are representative/);
    assert.match(await page.locator('#title-buildup').textContent(), /not the power-on disk load/);
    assert.match(await page.locator('#title-buildup').textContent(), /Frames 80, 84, 88, 92 and 96 are recorded black samples: 400 ms/);
    assert.match(await page.locator('#title-buildup').textContent(), /Frame 100 is the first visible artwork, a thin logo line/);
    assert.match(await page.locator('#title-icons').textContent(), /twelve icon cells plus six blank second cells/);
    assert.match(await page.locator('#panel-font').textContent(), /display-loop test input, not an established player control/);
    assert.equal(await page.locator('#panel-font a[href="source.html#compute_scroll_bits"]').count(), 1);
    assert.equal(await page.locator('#panel-font a[href="source.html#b_367B"]').count(), 1);

    assert.deepEqual(await compareHeroArtwork(page), { nontransparent: 128, matched: 128, different: 0, isolatedDifferent: 0, isolatedTotal: 504 });
    assert.deepEqual(await compareLifeArtwork(page), { nontransparent: 184, matched: 184, different: 0 });
    assert.deepEqual(await compareImageCrop(page, '#people-and-pickup .dz-art-lives img', 'reference/panel-band.png', 40, 206, 48, 21), { different: 0, total: 1008 });
    assert.deepEqual(await compareCreatureCrops(page), { cells: 12, different: 0, total: 768 });
    assert.deepEqual(await compareRescueTiles(page), { different: 0, total: 448 });
    assert.deepEqual(await compareTerrainSheets(page), { different: 0, total: 163840, rows: { 16: 0, 17: 0, 18: 0, 19: 0 } });
    assert.deepEqual(await compareWorldCreature(page), { different: 0, total: 256 });
    assert.deepEqual(await compareImageCrop(page, '#recorded-context .dz-art-world img', 'reference/world-creature-frame.png', 150, 59, 16, 16), { different: 0, total: 256 });

    // Neither recording autoplays. Scrubbing selects real sheet cells, and the page clock plays them.
    assert.equal(await page.locator('#dz-title-player').getAttribute('data-frame'), '420');
    assert.equal(await page.locator('#dz-title-player').getAttribute('data-playing'), 'false');
    assert.equal(await page.locator('#dz-rescue-player').getAttribute('data-frame'), '1');
    assert.equal(await page.locator('#dz-rescue-player').getAttribute('data-playing'), 'false');
    await page.waitForTimeout(200);
    assert.equal(await page.locator('#dz-title-player').getAttribute('data-frame'), '420');
    assert.equal(await page.locator('#dz-rescue-player').getAttribute('data-frame'), '1');
    assert.deepEqual(await compareCanvasCrop(page, '#dz-title-canvas', 'reference/title-build-final.png', 0, 0, 384, 272), { different: 0, total: 104448 });
    assert.deepEqual(await compareCanvasCrop(page, '#dz-rescue-canvas', 'reference/rescue-pickup-poster.png', 0, 0, 384, 272), { different: 0, total: 104448 });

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

    await setValue(page, '#dz-rescue-scrub', 15);
    assert.equal(await page.locator('#dz-rescue-player').getAttribute('data-frame'), '16');
    assert.deepEqual(await compareCanvasCrop(page, '#dz-rescue-canvas', 'reference/rescue-pickup-sheet.png', 3 * 384, 3 * 272, 384, 272), { different: 0, total: 104448 });
    await setValue(page, '#dz-rescue-scrub', 0);
    await page.locator('#dz-rescue-toggle').click();
    await page.waitForFunction(() => document.getElementById('dz-rescue-player').dataset.playing === 'true' && Number(document.getElementById('dz-rescue-player').dataset.frame) > 1);
    await page.locator('#dz-rescue-toggle').click();
    const rescuePaused = await page.locator('#dz-rescue-player').getAttribute('data-frame');
    await page.waitForTimeout(140);
    assert.equal(await page.locator('#dz-rescue-player').getAttribute('data-frame'), rescuePaused, 'context pause holds the actual frame');
    await setValue(page, '#dz-rescue-scrub', 14);
    await page.locator('#dz-rescue-toggle').click();
    await page.waitForFunction(() => document.getElementById('dz-rescue-player').dataset.frame === '16' && document.getElementById('dz-rescue-player').dataset.playing === 'false');
    await page.locator('#dz-rescue-replay').click();
    await page.waitForFunction(() => document.getElementById('dz-rescue-player').dataset.frame === '16' && document.getElementById('dz-rescue-player').dataset.playing === 'false', null, { timeout: 4000 });
    assert.deepEqual(await compareCanvasCrop(page, '#dz-rescue-canvas', 'reference/rescue-pickup-sheet.png', 3 * 384, 3 * 272, 384, 272), { different: 0, total: 104448 });

    for (const id of ['people-and-pickup', 'creature-gallery', 'recorded-context', 'terrain-tiles', 'title-buildup'])
      await sectionShot(page, '#' + id, path.join(__dirname, 'work/pr-screenshots/after-graphics-' + id + '.png'));
    await page.locator('#people-and-pickup details').evaluate(el => { el.open = true; });
    await sectionShot(page, '#people-and-pickup', path.join(__dirname, 'work/pr-screenshots/after-graphics-people-evidence.png'));
    await page.locator('#people-and-pickup details').evaluate(el => { el.open = false; });
    await page.locator('#creature-gallery details').evaluate(el => { el.open = true; });
    await sectionShot(page, '#creature-gallery', path.join(__dirname, 'work/pr-screenshots/after-graphics-creature-evidence.png'));
    await page.locator('#creature-gallery details').evaluate(el => { el.open = false; });
    console.log('OK - Graphics galleries: exact artwork/crops/tiles, 9 entries/12 cells, honest limits, no-JS images and timed title/context playback');

    assert.notEqual(await canvasInk(page, '#dz-shape-grid canvas'), 0);
    assert.match(await page.locator('#dz-shape-detail-out').textContent(), /Play bank-1 pointer target \$5240/);
    await page.locator('#dz-shape-grid .dz-sprite-card button').filter({ hasText: '$5B00' }).click();
    assert.match(await page.locator('#dz-shape-detail-out').textContent(), /63 zero bytes/);
    assert.match(await page.locator('#dz-shape-detail-out').textContent(), /excerpt contains 0\/63/);
    await page.locator('#dz-shape-category').selectOption('hof');
    await page.waitForFunction(() => document.querySelectorAll('#dz-shape-grid .dz-sprite-card').length === 9);
    await page.locator('#dz-shape-category').selectOption('bank1');
    await page.waitForFunction(() => document.querySelectorAll('#dz-shape-grid .dz-sprite-card').length === 64);
    assert.equal(await page.locator('#dz-shape-grid .dz-sprite-card').filter({ hasText: 'no bytes' }).count(), 12);
    await page.locator('#dz-shape-grid .dz-sprite-card button').filter({ hasText: '$5B40' }).click();
    assert.match(await page.locator('#dz-shape-detail-out').textContent(), /VIC slot.*\$5B6D-\$5B7E/);
    await page.locator('#dz-shape-category').selectOption('bank2');
    await page.waitForFunction(() => document.querySelectorAll('#dz-shape-grid .dz-sprite-card').length === 4);
    for (const [address, source] of [['$BC40', '$A503'], ['$BC80', '$A539'], ['$BCC0', '$A575']]) {
      await page.locator('#dz-shape-grid .dz-sprite-card button').filter({ hasText: address }).click();
      assert.match(await page.locator('#dz-shape-detail-out').textContent(), new RegExp(source.replace('$', '\\$')));
    }
    await page.locator('#dz-shape-category').selectOption('charset');
    await page.waitForFunction(() => !document.getElementById('dz-charset-widget').hidden);
    assert.notEqual(await canvasInk(page, '#dz-charset-sheet'), 0);
    await page.locator('#dz-charset-set').selectOption('6000');
    await page.waitForFunction(() => document.getElementById('dz-shape-out').textContent.includes('stratum row 16'));
    await setValue(page, '#dz-charset-code', 233);
    assert.match(await page.locator('#dz-shape-detail-out').textContent(), /Glyph \$E9/);
    await page.locator('[data-icon-frame="8"]').click(); assert.equal(await page.locator('#dz-icon-bands .dz-byte').count(), 18);
    assert.match(await page.locator('#dz-icon-out').textContent(), /18 writes fill nine two-cell fields in three bands: twelve icon cells plus six blank second cells/);
    assert.ok(await page.locator('#dz-icon-bands .dz-icon-grid').evaluateAll(grids => grids.length === 3 && grids.every(grid => getComputedStyle(grid).gridTemplateColumns.split(' ').length === 6)));
    await setValue(page, '#dz-icon-frame', 1); assert.equal(await page.locator('#dz-icon-bands .dz-byte').count(), 0);
    assert.match(await page.locator('#dz-icon-out').textContent(), /0 writes/);
    await page.locator('[data-icon-frame="8"]').click(); await page.locator('#dz-icon-path').selectOption('0');
    assert.equal(await page.locator('#dz-icon-bands .dz-byte').count(), 18);
    await page.locator('#dz-copy-chunk').selectOption('1'); await page.locator('#dz-copy-path').click(); await setValue(page, '#dz-copy-steps', 7);
    assert.match(await page.locator('#dz-copy-out').textContent(), /\$9CD1.*\$525A/);
    await page.locator('#dz-x-buttons button').nth(6).click();
    assert.doesNotMatch(await page.locator('#dz-x-out').textContent(), /\$\$/);
    assert.match(await page.locator('#dz-x-out').textContent(), /Illustrative shape \$BC80/);
    await page.locator('#dz-x-buttons button').last().click(); assert.match(await page.locator('#dz-x-out').textContent(), /out-of-range sentinel/);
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
    await page.locator('#dz-shape-category').selectOption('play');
    await page.waitForFunction(() => document.querySelectorAll('#dz-shape-grid .dz-sprite-card').length === 9);
    await page.locator('#dz-shape-grid .dz-sprite-card button').filter({ hasText: '$5240' }).click();
    assert.match(await page.locator('#dz-shape-detail-out').textContent(), /Play bank-1 pointer target \$5240/);
    await sectionShot(page, '#shape-viewer', path.join(__dirname, 'work/pr-screenshots/after-graphics-shapes.png'));
    await sectionShot(page, '#sprite-construction', path.join(__dirname, 'work/pr-screenshots/after-graphics-sprite-construction.png'));
    await sectionShot(page, '#title-icons', path.join(__dirname, 'work/pr-screenshots/after-graphics-title-icons.png'));
    await sectionShot(page, '#panel-font', path.join(__dirname, 'work/pr-screenshots/after-graphics-panel.png'));
    await sectionShot(page, '#font-map', path.join(__dirname, 'work/pr-screenshots/after-graphics-font.png'));
    await sectionShot(page, '#screen-construction', path.join(__dirname, 'work/pr-screenshots/after-graphics-screen-construction.png'));
    console.log('OK - Graphics: 9/9/64/4 inventories with provenance, construction, 15 glyphs, exact panel/title crops');
    assert.deepEqual(errors, []);

    await go('about.html');
    const about = await page.locator('body').textContent();
    assert.match(about, /100 % of 43,466 tracked bytes have a description/);
    assert.match(about, /Coverage is not whole-machine coverage/);
    assert.match(about, /55e9aa6c8df9ee47ae9b90faee56f22ddb1ddd291a3eef315d7bff804b111e1e/);
    assert.match(about, /e9c461f6dc8e7b9464c3382a327bd5a08de5395ed83c6e5ed0c1f952356615e2/);
    assert.match(about, /Archer Maclean/); assert.match(about, /Arena Graphics/);
    assert.match(about, /grouped here rather than promoted to individual page sections/);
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
    await failure.waitForFunction(() => ['dz-title-player', 'dz-rescue-player'].every(id => document.getElementById(id).dataset.ready === 'true'));
    assert.match(await failure.locator('#dz-panel-out').textContent(), /Panel font could not load/);
    assert.match(await failure.locator('#dz-panel-codes').textContent(), /panel codes have not loaded/);
    assert.ok(await failure.locator('#dz-panel-codes .load-late').isVisible(), 'load-late fallback is visible after a real listing failure');
    assert.equal(await failure.locator('#creature-gallery .dz-creature-card').count(), 9);
    assert.ok(await failure.locator('#dz-title-canvas').isVisible(), 'local title recording still works without the listing');
    assert.ok(await failure.locator('#dz-rescue-canvas').isVisible(), 'local context recording still works without the listing');
    await failureContext.close();
    console.log('OK - load failure: technical fallback remains; static galleries and local recording players stay usable');

    const imageFailureContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const imageFailure = await imageFailureContext.newPage();
    await imageFailure.route('**/reference/title-build-sheet.png', route => route.abort());
    await imageFailure.goto(base + '/c64/dropzone/graphics.html', { waitUntil: 'domcontentloaded' });
    await imageFailure.waitForFunction(() => document.getElementById('dz-title-player').dataset.error === 'true');
    assert.ok(await imageFailure.locator('#dz-title-poster').isVisible(), 'failed title sheet leaves its poster visible');
    assert.ok(await imageFailure.locator('#dz-title-canvas').isHidden(), 'failed title sheet does not leave a blank canvas');
    assert.match(await imageFailure.locator('#dz-title-status').textContent(), /could not load.*poster remains available/);
    assert.ok(await imageFailure.locator('#dz-title-toggle').isDisabled());
    await imageFailure.waitForFunction(() => document.getElementById('dz-rescue-player').dataset.ready === 'true');
    assert.ok(await imageFailure.locator('#dz-rescue-canvas').isVisible(), 'one failed sheet does not disable the other player');
    await imageFailureContext.close();
    console.log('OK - recording failure: poster and explicit error remain; the independent player still works');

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
    for (const image of await noJs.locator('#people-and-pickup img,#creature-gallery img,#terrain-tiles img').all())
      assert.ok(await image.evaluate(el => el.complete && el.naturalWidth > 0), 'no-JavaScript gallery image loaded');
    assert.ok(await noJs.locator('#dz-title-poster').isVisible());
    assert.ok(await noJs.locator('#dz-title-canvas').isHidden());
    assert.ok(await noJs.locator('#dz-title-status .load-late').isVisible());
    await sectionShot(noJs, '#creature-gallery', path.join(__dirname, 'work/pr-screenshots/after-graphics-nojs-gallery.png'));
    await noJsContext.close();
    console.log('OK - no JavaScript: names, values, pictures, terrain and recording posters remain readable');

    const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const small = await phone.newPage(); watchErrors(small, base, errors);
    for (const name of ['index.html', 'how-it-works.html', 'discoveries.html', 'graphics.html', 'about.html']) {
      await small.goto(base + '/c64/dropzone/' + name, { waitUntil: 'domcontentloaded' });
      await small.waitForTimeout(600);
      if (name === 'graphics.html') {
        await small.waitForFunction(() => document.querySelectorAll('#dz-shape-grid .dz-sprite-card').length === 9);
        await small.waitForFunction(() => ['dz-title-player', 'dz-rescue-player'].every(id => document.getElementById(id).dataset.ready === 'true'));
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
    await small.goto(base + '/c64/dropzone/graphics.html', { waitUntil: 'domcontentloaded' });
    await small.waitForFunction(() => document.querySelectorAll('#dz-shape-grid .dz-sprite-card').length === 9);
    await small.waitForFunction(() => ['dz-title-player', 'dz-rescue-player'].every(id => document.getElementById(id).dataset.ready === 'true'));
    await small.waitForFunction(() => Array.from(document.images).every(image => image.complete));
    await small.waitForFunction(() => document.getElementById('dz-panel-location').title.includes('x=83, y=207'));
    await small.waitForFunction(() => document.getElementById('dz-font-map-out').textContent.includes('8/8 bytes match'));
    await small.waitForFunction(() => document.getElementById('dz-baked-font-out').textContent.includes('2560/2560 RGB pixels match'));
    const phoneSectionIds = ['people-and-pickup', 'creature-gallery', 'recorded-context', 'terrain-tiles', 'title-buildup', 'shape-viewer', 'sprite-construction', 'title-icons', 'panel-font', 'font-map', 'screen-construction'];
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
    assert.equal(await small.locator('#dz-icon-bands .dz-icon-grid').first().evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length), 3);
    assert.equal(await small.locator('#dz-panel-codes').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length), 7);
    for (let band = 1; band <= 3; band++)
      await viewportShot(small, '#dz-icon-bands .dz-band:nth-child(' + band + ')', path.join(__dirname, 'work/pr-screenshots/after-phone-graphics-title-icons-band-' + band + '.png'));
    await viewportShot(small, '#dz-panel-location', path.join(__dirname, 'work/pr-screenshots/after-phone-graphics-panel-recorded.png'));
    await viewportShot(small, '#dz-panel-codes', path.join(__dirname, 'work/pr-screenshots/after-phone-graphics-panel-codes.png'));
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
    await small.locator('#dz-shape-category').selectOption('bank2');
    await small.waitForFunction(() => document.querySelectorAll('#dz-shape-grid .dz-sprite-card').length === 4);
    await small.locator('#dz-panel-diff').click();
    const phoneDimensions = await small.evaluate(() => ({ viewport: innerWidth, page: document.documentElement.scrollWidth, main: document.querySelector('main').scrollWidth }));
    assert.ok(phoneDimensions.page <= phoneDimensions.viewport + 2, `graphics expanded phone width ${JSON.stringify(phoneDimensions)}`);
    assert.ok(phoneDimensions.main <= phoneDimensions.viewport + 2, `graphics expanded phone main width ${JSON.stringify(phoneDimensions)}`);
    for (const id of phoneSectionIds) await checkPhoneSection(id, true);
    await viewportShot(small, '#people-and-pickup details', path.join(__dirname, 'work/pr-screenshots/after-phone-graphics-people-evidence.png'));
    await viewportShot(small, '#title-icons', path.join(__dirname, 'work/pr-screenshots/after-phone-graphics-title-icons-expanded.png'));
    await viewportShot(small, '#dz-panel-diff-grid', path.join(__dirname, 'work/pr-screenshots/after-phone-graphics-panel-expanded.png'));
    console.log('OK - phone: all five pages, touch playback and all 11 Graphics sections plus expanded evidence fit 390px after scrolling');
    assert.deepEqual(errors, []);
  } finally { await stop(); }
})().catch(error => { console.error(error); process.exit(1); });
