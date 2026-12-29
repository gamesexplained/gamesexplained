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
async function sectionShot(page, selector, file) {
  const section = page.locator(selector); await section.scrollIntoViewIfNeeded();
  const chrome = page.locator('.gametabs,.pagenav'), count = await chrome.count();
  // Playwright's tall element capture otherwise paints the sticky bar through its middle.
  for (let i = 0; i < count; i++) await chrome.nth(i).evaluate(el => el.style.setProperty('visibility', 'hidden', 'important'));
  try { await section.screenshot({ path: file }); }
  finally { for (let i = 0; i < count; i++) await chrome.nth(i).evaluate(el => el.style.removeProperty('visibility')); }
}
async function canvasInk(page, selector) {
  return page.locator(selector).first().evaluate(el => {
    const data = el.getContext('2d').getImageData(0, 0, el.width, el.height).data;
    let hash = 0; for (let i = 0; i < data.length; i += 4) hash = (hash * 31 + data[i] + 7 * data[i + 1] + 13 * data[i + 2]) >>> 0;
    return hash;
  });
}
async function setValue(page, selector, value, event = 'input') {
  await page.locator(selector).evaluate((el, { value, event }) => { el.value = value; el.dispatchEvent(new Event(event, { bubbles: true })); }, { value: String(value), event });
}
const scoreNumber = async page => Number((await page.locator('#dz-score-value').textContent()).replace(/ /g, ''));
const compact = text => text.replace(/[\s,]/g, '');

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
    assert.doesNotMatch(overview, /Zzap!64|95% Gold Medal|HTTP 500/);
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
    for (let row = 16; row <= 19; row++) assert.notEqual(await canvasInk(page, '#dz-terrain-' + row), 0, 'terrain row ' + row);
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
    await page.locator('#dz-banner-stored').click(); assert.equal(await page.locator('#dz-banner-text').textContent(), 'HALL OF FAME');
    await page.locator('#dz-banner-printed').click(); assert.equal(await page.locator('#dz-banner-text').textContent(), 'HALL OF 2010');
    assert.match(await page.locator('#hall-of-2010').textContent(), /\$40.*space.*\$00.*terminator/);
    await sectionShot(page, '#pause-fire', path.join(__dirname, 'work/pr-screenshots/after-discoveries-pause.png'));
    console.log('OK - Discoveries: observed pause label, glyph evidence, life +10, HoF route, ADM and banner encoding');
    assert.deepEqual(errors, []);

    await go('graphics.html');
    await page.waitForFunction(() => document.querySelectorAll('#dz-shape-grid .dz-sprite-card').length === 9);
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
    assert.match(await page.locator('#dz-panel-out').textContent(), /Display-loop input/); assert.match(await page.locator('#dz-panel-out').textContent(), /26, 26, 26/);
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
    assert.equal(await page.locator('#dz-title-awards canvas').count(), 12);
    assert.equal(await page.locator('#dz-graphics-compare').count(), 0);
    for (const image of await page.locator('#screen-construction img').all()) assert.ok(await image.evaluate(el => el.complete && el.naturalWidth > 0), 'shared-screen image loaded');
    await page.locator('#dz-shape-category').selectOption('play');
    await page.waitForFunction(() => document.querySelectorAll('#dz-shape-grid .dz-sprite-card').length === 9);
    await page.locator('#dz-shape-grid .dz-sprite-card button').filter({ hasText: '$5240' }).click();
    assert.match(await page.locator('#dz-shape-detail-out').textContent(), /Play bank-1 pointer target \$5240/);
    await sectionShot(page, '#shape-viewer', path.join(__dirname, 'work/pr-screenshots/after-graphics-shapes.png'));
    await sectionShot(page, '#panel-font', path.join(__dirname, 'work/pr-screenshots/after-graphics-panel.png'));
    await sectionShot(page, '#font-map', path.join(__dirname, 'work/pr-screenshots/after-graphics-font.png'));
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
    assert.match(await failure.locator('#dz-panel-out').textContent(), /Panel font could not load/);
    assert.match(await failure.locator('#dz-panel-codes').textContent(), /panel codes have not loaded/);
    assert.ok(await failure.locator('#dz-panel-codes .load-late').isVisible(), 'load-late fallback is visible after a real listing failure');
    await failureContext.close();
    console.log('OK - load failure: aborted listing shows an error and the load-late fallback');

    const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const small = await phone.newPage(); watchErrors(small, base, errors);
    for (const name of ['index.html', 'how-it-works.html', 'discoveries.html', 'graphics.html', 'about.html']) {
      await small.goto(base + '/c64/dropzone/' + name, { waitUntil: 'domcontentloaded' });
      await small.waitForTimeout(600);
      if (name === 'graphics.html') await small.waitForFunction(() => document.querySelectorAll('#dz-shape-grid .dz-sprite-card').length === 9);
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
    await small.locator('#dz-shape-category').selectOption('bank2');
    await small.waitForFunction(() => document.querySelectorAll('#dz-shape-grid .dz-sprite-card').length === 4);
    await small.locator('#dz-panel-diff').click();
    const phoneDimensions = await small.evaluate(() => ({ viewport: innerWidth, page: document.documentElement.scrollWidth }));
    assert.ok(phoneDimensions.page <= phoneDimensions.viewport + 2, `graphics expanded phone width ${JSON.stringify(phoneDimensions)}`);
    console.log('OK - phone: all five pages and expanded controls fit 390px; touch score, images and collections work');
    assert.deepEqual(errors, []);
  } finally { await stop(); }
})().catch(error => { console.error(error); process.exit(1); });
