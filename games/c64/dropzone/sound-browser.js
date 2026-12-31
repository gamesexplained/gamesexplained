// Dropzone Sound-tab browser checks. Run after kit/scripts/build.py:
//   node games/c64/dropzone/sound-browser.js
// The output checks render the page's own mount options through its AudioWorklet driver, then Stop.
const assert = require('assert/strict'), path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { start, watchErrors } = require(path.join(ROOT, 'kit/scripts/play_browser.js'));
const { CATCH, CHECKER } = require(path.join(ROOT, 'kit/c64/sid_check.js'));

async function playerView(page) {
  return page.evaluate(() => ({
    prompts: [...document.querySelectorAll('.dz-sound-player canvas.sid-roll')].map(canvas => canvas.toDataURL()),
    readouts: [...document.querySelectorAll('.dz-sound-player')].map(root => ({
      volume: root.querySelector('[data-g="vol"]').textContent,
      bars: [...root.querySelectorAll('.sid-vol i')].map(bar => bar.className),
      voices: [...root.querySelectorAll('.sid-v')].map(panel => ({
        rows: [...panel.querySelectorAll('[data-row]')].map(row => [row.dataset.row, row.textContent]),
        envelopes: [...panel.querySelectorAll('.sid-env i')].map(envelope => ({
          className: envelope.className, width: envelope.style.width
        })),
        muteDisabled: panel.querySelector('[data-mute]').disabled
      }))
    }))
  }));
}
async function assertPromptView(page, view) {
  const current = await playerView(page);
  assert.deepEqual(current.prompts, view.prompts, 'silent initialization leaves the prompt canvases pixel-identical');
  assert.deepEqual(current.readouts, view.readouts, 'silent initialization leaves every public readout at its captured initial value');
  assert.equal(await page.locator('.dz-sound-player .sid-fsw:visible').count(), 3, 'all filter switches return after initialization');
  assert.equal(await page.locator('.dz-sound-player .sid-fnote:visible').count(), 0, 'no silent-tune filter note remains');
}
async function enableSound(page) {
  const view = await playerView(page);
  await page.locator('#dz-sound-enable').click();
  await page.waitForFunction(() => {
    const buttons = [...document.querySelectorAll('[data-tune]:not([data-silent-init])')];
    return buttons.length === 19 && buttons.every(button => !button.disabled) &&
      document.getElementById('dz-sound-enable').hidden &&
      !document.getElementById('dz-sound-stop-all').hidden &&
      !document.getElementById('dz-sound-stop-all').disabled &&
      document.querySelectorAll('[data-silent-init]').length === 0 &&
      [...document.querySelectorAll('.dz-sound-player .sid-seek input')].every(input => input.disabled);
  }, null, { timeout: 20000 });
  await assertPromptView(page, view);
  assert.equal(await page.locator('.dz-sound-player [data-mute]:disabled').count(), 9, 'all prompt Mute controls remain disabled at readiness');
}
async function assertSeekParked(page) {
  await page.waitForFunction(() => {
    const inputs = [...document.querySelectorAll('.dz-sound-player .sid-seek input')];
    return inputs.length === 3 && inputs.every(input => input.disabled && input.closest('.sid-seek').style.display === 'none' &&
      input.closest('.sid-seek').getAttribute('aria-hidden') === 'true');
  });
}
async function pressedRecordings(page) {
  return page.locator('[data-tune]:not([data-silent-init])[aria-pressed="true"]').evaluateAll(buttons =>
    buttons.map(button => button.closest('.dz-sound-player').id + ':' + button.dataset.tune));
}
async function renderWorklet(page, mount, tune, filter) {
  return page.evaluate(async ({ checker, mount, tune, filter }) => {
    const o = window.__sidMounts[mount].o, rate = 22050, seconds = 1.25, after = 0.25;
    const stopAt = Math.round(rate * seconds);
    const url = URL.createObjectURL(new Blob([C64Sid.worklet(o.driver) + checker], { type: 'text/javascript' }));
    const result = { error: null, after: null, heard: false };
    try {
      const ctx = new OfflineAudioContext(1, stopAt + Math.round(rate * after), rate);
      await ctx.audioWorklet.addModule(url);
      const node = new AudioWorkletNode(ctx, 'c64-sid-check', { numberOfInputs: 0, outputChannelCount: [1],
        processorOptions: { data: o.data, opts: { gain: o.gain, filter, ntsc: !!o.ntsc, period: o.period, digi: o.digi },
          frames: false, tune, stopAt } });
      node.port.onmessage = e => {
        if (e.data && e.data.driverError) result.error = result.error || e.data.driverError;
        else if (e.data && e.data.after) result.after = e.data.after;
        else if (e.data && e.data.heard) result.heard = true;
      };
      node.connect(ctx.destination);
      const samples = (await ctx.startRendering()).getChannelData(0);
      await new Promise(resolve => setTimeout(resolve, 40));
      let lo = samples[0], hi = samples[0], sum = 0;
      for (let i = 0; i < stopAt; i++) { const y = samples[i]; lo = Math.min(lo, y); hi = Math.max(hi, y); sum += y * y; }
      result.range = hi - lo; result.rms = Math.sqrt(sum / stopAt);
    } catch (e) { result.error = e.message; }
    URL.revokeObjectURL(url);
    return result;
  }, { checker: CHECKER, mount, tune, filter });
}
async function assertLocalAnchors(page) {
  const failures = await page.evaluate(async () => {
    const cache = new Map(), failures = [];
    for (const anchor of document.querySelectorAll('a[href]')) {
      const url = new URL(anchor.href, location.href);
      if (url.origin !== location.origin || !url.pathname.endsWith('.html') || !url.hash) continue;
      if (url.pathname.endsWith('/source.html')) continue; // Source rows are rendered from listing.json.
      const key = url.pathname + url.search;
      if (!cache.has(key)) {
        const response = await fetch(key);
        cache.set(key, response.ok ? new DOMParser().parseFromString(await response.text(), 'text/html') : null);
      }
      const target = cache.get(key), id = decodeURIComponent(url.hash.slice(1));
      if (!target || !target.getElementById(id)) failures.push(location.pathname + ' → ' + url.pathname + url.hash);
    }
    return failures;
  });
  assert.deepEqual(failures, [], 'local HTML anchors on ' + page.url());
}
async function viewportShot(page, selector, file) {
  await page.locator(selector).evaluate(el => el.scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(60);
  const chrome = page.locator('.gametabs,.pagenav,.pagenav-btn,.pagenav-scrim,.sitesearch,.react'), count = await chrome.count();
  for (let i = 0; i < count; i++) await chrome.nth(i).evaluate(el => el.style.setProperty('visibility', 'hidden', 'important'));
  try { await page.screenshot({ path: file }); }
  finally { for (let i = 0; i < count; i++) await chrome.nth(i).evaluate(el => el.style.removeProperty('visibility')); }
}
async function checkPhoneSection(page, id) {
  await page.locator('#' + id).evaluate(section => section.scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(60);
  const result = await page.locator('#' + id).evaluate(section => {
    const bounds = section.getBoundingClientRect(), failures = [];
    if (bounds.left < -1 || bounds.right > innerWidth + 1) failures.push('section bounds');
    for (const el of section.querySelectorAll('*')) {
      if (el.parentElement && el.parentElement.closest('.dz-tablewrap')) continue;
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
  assert.deepEqual(result.failures, [], id + ' phone descendant overflow');
  assert.ok(result.page <= result.viewport + 2 && result.main <= result.viewport + 2, id + ' phone page width ' + JSON.stringify(result));
}

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  const errors = [];
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage(); watchErrors(page, base, errors);
    await page.addInitScript(CATCH);
    await page.goto(base + '/c64/dropzone/sound.html', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => ['dz-sound-channels', 'dz-sound-events', 'dz-sound-idle'].every(id => document.getElementById(id).dataset.ready === 'true'));
    await assertLocalAnchors(page);
    assert.equal(await page.locator('main section').count(), 4);
    assert.equal(await page.locator('#dz-sound-channels [data-tune]:not([data-silent-init])').count(), 16);
    assert.equal(await page.locator('#dz-sound-events [data-tune]:not([data-silent-init])').count(), 2);
    assert.equal(await page.locator('#dz-sound-idle [data-tune]:not([data-silent-init])').count(), 1);
    assert.equal(await page.locator('#dz-channel-ledger tbody tr').count(), 16);
    assert.equal(await page.locator('#dz-verified-events .dz-event-card').count(), 3);
    for (const image of await page.locator('#dz-verified-events img,#dz-life-context img').all()) assert.ok(await image.evaluate(el => el.complete && el.naturalWidth > 0), 'Sound event image loaded');
    assert.equal(await page.locator('#dz-life-context .dz-life-score').textContent(), '150 → 160');
    assert.equal(await page.locator('.sid-player[data-sid-audio]').count(), 0, 'no AudioContext is created before a reader click');
    assert.equal(await page.locator('[data-silent-init]').count(), 3);
    assert.equal(await page.locator('[data-silent-init]:visible').count(), 0);
    assert.equal(await page.locator('.dz-sound-player .sid-seek input:disabled').count(), 3);
    assert.equal(await page.locator('.dz-sound-player .sid-seek:visible').count(), 0);
    assert.equal(await page.locator('[data-tune]:not([data-silent-init]):disabled').count(), 19);
    assert.equal(await page.locator('.dz-sound-player [data-mute]:disabled').count(), 9, 'prompt Mute controls stay disabled before a real recording');
    assert.equal(await page.locator('#dz-sound-enable').isVisible(), true);
    assert.equal(await page.locator('#dz-sound-enable').isEnabled(), true);
    assert.equal(await page.locator('#dz-sound-stop-all').isVisible(), false);
    assert.equal(await page.locator('#dz-sound-stop-all').isEnabled(), false);
    assert.equal(await page.locator('[data-filter="none"]').allTextContents().then(x => x.every(t => t === 'Off (bypass)')), true);
    assert.match(await page.locator('#dz-sound-status').textContent(), /19 recordings in three players/);
    assert.match(await page.locator('#dz-sound-status').textContent(), /No sound has autoplayed/);
    assert.match(await page.locator('#channels').textContent(), /Enable sound initializes all three players before any recording button is enabled/);
    assert.match(await page.locator('#channels').textContent(), /replays a recording regenerated from the game’s routines/);
    assert.match(await page.locator('#channels').textContent(), /\$D404.*\$D40B.*\$D412/);
    assert.match(await page.locator('#channels').textContent(), /Starting any recording then stops the other two players/);
    assert.match(await page.locator('#channels').textContent(), /Seek controls are hidden and disabled for these fixed recordings/);
    assert.match(await page.locator('#channels').textContent(), /\$10 → \$40.*\$0F → \$3C.*\$0D → \$34/);
    assert.match(await page.locator('#channels').textContent(), /67\.31% and 24\.40%.*below 100 Hz/);
    assert.match(await page.locator('#life-and-state').textContent(), /40\.20%.*below 100 Hz/);
    assert.match(await page.locator('#background').textContent(), /15\.06%.*below 100 Hz/);
    assert.match(await page.locator('#background').textContent(), /Off means filter bypass, not silence/);
    assert.match(await page.locator('#background').textContent(), /0\.005345.*exactly 0.*0\.016463/);
    assert.match(await page.locator('#evidence').textContent(), /all 3,384 SID writes across the sixteen slots/);
    assert.match(await page.locator('#evidence').textContent(), /8,192-sample Hann windows/);
    assert.match(await page.locator('#evidence').textContent(), /normalized over 20–10,000 Hz/);
    assert.match(await page.locator('#evidence').textContent(), /slots 1, 6, 9 and 13/);
    assert.equal(await page.evaluate(() => window.__sidMounts.length), 3);
    assert.equal(await page.evaluate(() => window.__sidMounts.reduce((n, m) => n + m.o.tunes.length, 0)), 19);
    assert.ok(await page.evaluate(() => window.__sidMounts.every(m => m.o.tunes.length === m.o.data.tunes.length && !m.o.tunes.includes('Silent initialization'))), 'silent initialization is not a public mount tune');
    assert.ok(await page.evaluate(() => window.__sidMounts.every(m => m.o.message.length <= 20)), 'canvas instructions fit the phone piano roll');
    await viewportShot(page, '#dz-verified-events', path.join(__dirname, 'work/pr-screenshots/after-sound-verified-events.png'));
    await viewportShot(page, '#channels', path.join(__dirname, 'work/pr-screenshots/after-sound-channels.png'));
    await viewportShot(page, '#dz-sound-channels', path.join(__dirname, 'work/pr-screenshots/after-sound-channels-player.png'));
    await viewportShot(page, '#life-and-state', path.join(__dirname, 'work/pr-screenshots/after-sound-life.png'));
    await viewportShot(page, '#dz-life-context', path.join(__dirname, 'work/pr-screenshots/after-sound-life-context.png'));
    await viewportShot(page, '#background', path.join(__dirname, 'work/pr-screenshots/after-sound-idle.png'));
    await viewportShot(page, '#dz-idle-filter-results', path.join(__dirname, 'work/pr-screenshots/after-sound-filter-results.png'));
    await viewportShot(page, '#dz-spectral-method', path.join(__dirname, 'work/pr-screenshots/after-sound-spectral-method.png'));
    console.log('OK - Sound: 19 recording buttons, static ledger, warnings and no autoplay');

    const cases = [
      { name: 'MAN pickup', mount: 0, tune: 11, filter: '6581', silent: false },
      { name: 'random-pitch column', mount: 0, tune: 13, filter: '6581', silent: false },
      { name: 'life loss 6581', mount: 1, tune: 0, filter: '6581', silent: false },
      { name: 'life loss 8580', mount: 1, tune: 0, filter: '8580', silent: false },
      { name: 'state-2 excerpt', mount: 1, tune: 1, filter: '6581', silent: false },
      { name: 'idle 6581', mount: 2, tune: 0, filter: '6581', silent: false },
      { name: 'idle 8580', mount: 2, tune: 0, filter: '8580', silent: true },
      { name: 'idle filter bypass', mount: 2, tune: 0, filter: 'none', silent: false }
    ];
    const heard = {};
    for (const c of cases) {
      const r = await renderWorklet(page, c.mount, c.tune, c.filter); heard[c.name] = r;
      assert.equal(r.error, null, c.name + ' AudioWorklet error');
      assert.ok(r.after && r.after.playing === false, c.name + ' Stop leaves the driver playing');
      if (c.silent) assert.ok(r.range === 0 && r.rms === 0, c.name + ' should be exactly flat: ' + JSON.stringify(r));
      else assert.ok(r.range > 0.01 && r.rms > 0.00001, c.name + ' should be non-flat: ' + JSON.stringify(r));
    }
    assert.ok(Math.abs(heard['life loss 6581'].range - heard['life loss 8580'].range) > 0.001, 'life loss really changes with the filter model');
    assert.ok(heard['idle 6581'].range > 0.01 && heard['idle 8580'].range === 0, 'idle comparison is audible in the worklet, not only in node');
    assert.ok(heard['idle filter bypass'].range > heard['idle 6581'].range && heard['idle filter bypass'].rms > heard['idle 6581'].rms,
      'filter Off is audible bypass, not silence');
    console.log('OK - Sound AudioWorklet: eight selected outputs and Stop, including all three idle filter choices');

    // The visible controls use the same players. Starting idle must stop the channel transport,
    // Filter changes the selected chip, and Stop all clears every pressed recording.
    await enableSound(page);
    await assertSeekParked(page);
    assert.equal(await page.locator('[data-silent-init]').count(), 0);
    assert.ok(await page.locator('.dz-sound-player .sid-seek input').evaluateAll(inputs => inputs.every(input => input.value === '0')), 'initialization clears every public seek');
    const channelPrompt = await page.locator('#dz-sound-channels canvas.sid-roll').evaluate(canvas => canvas.toDataURL());
    await page.locator('#dz-sound-channels [data-tune="11"]').click();
    await page.waitForFunction(() => document.querySelector('#dz-sound-channels [data-tune="11"]').getAttribute('aria-pressed') === 'true');
    await page.waitForFunction(prompt => document.querySelector('#dz-sound-channels canvas.sid-roll').toDataURL() !== prompt, channelPrompt, { timeout: 5000 });
    await page.waitForFunction(() => document.querySelector('#dz-sound-channels .sid-v[data-voice="0"] [data-row="freq"]').textContent !== '-');
    const mute = page.locator('#dz-sound-channels [data-mute="0"]');
    assert.equal(await mute.isEnabled(), true, 'the real voice controls are enabled after the prompt swap');
    await mute.click();
    assert.equal(await mute.getAttribute('aria-pressed'), 'true');
    await mute.click();
    assert.equal(await mute.getAttribute('aria-pressed'), 'false');
    assert.equal(await page.locator('#dz-sound-channels [data-tune="11"]').getAttribute('aria-pressed'), 'true');
    await assertSeekParked(page);
    await page.locator('#dz-sound-idle [data-tune="0"]').click();
    await page.waitForFunction(() => document.querySelector('#dz-sound-idle [data-tune="0"]').getAttribute('aria-pressed') === 'true');
    assert.equal(await page.locator('#dz-sound-channels [data-tune="11"]').getAttribute('aria-pressed'), 'false', 'starting idle stops the channel player');
    assert.equal(await page.locator('#dz-sound-idle [data-tune="0"]').getAttribute('aria-pressed'), 'true');
    await page.locator('#dz-sound-idle [data-filter="8580"]').click();
    assert.equal(await page.locator('#dz-sound-idle [data-filter="8580"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#dz-sound-idle [data-filter="6581"]').getAttribute('aria-pressed'), 'false');
    await page.locator('#dz-sound-stop-all').click();
    assert.deepEqual(await pressedRecordings(page), [], 'Stop all clears every recording');
    await page.locator('#dz-sound-channels [data-tune="11"]').click();
    await page.waitForFunction(() => document.querySelector('#dz-sound-channels [data-tune="11"]').getAttribute('aria-pressed') === 'true');
    await page.locator('#dz-sound-channels [data-stop]').click();
    assert.deepEqual(await pressedRecordings(page), [], 'a root Stop clears its own recording');
    assert.deepEqual(errors, []);
    await context.close();
    console.log('OK - Sound controls: reader-started audio, coordinated starts, filter selection, root Stop and Stop all');

    const raceContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const race = await raceContext.newPage(); watchErrors(race, base, errors);
    await race.addInitScript(CATCH);
    await race.goto(base + '/c64/dropzone/sound.html', { waitUntil: 'domcontentloaded' });
    await race.waitForFunction(() => ['dz-sound-channels', 'dz-sound-events', 'dz-sound-idle'].every(id => document.getElementById(id).dataset.ready === 'true'));
    await race.evaluate(() => {
      const original = AudioWorklet.prototype.addModule;
      const gate = window.__dzModuleGate = { held: [], original };
      AudioWorklet.prototype.addModule = function (...args) {
        return new Promise((resolve, reject) => {
          gate.held.push(() => original.apply(this, args).then(resolve, reject));
        });
      };
      gate.release = () => {
        const next = gate.held.shift();
        if (!next) throw new Error('No held addModule call');
        next();
      };
    });
    const raceView = await playerView(race);
    await race.locator('#dz-sound-enable').click();
    await race.waitForFunction(() => window.__dzModuleGate.held.length === 1);
    assert.equal(await race.locator('[data-tune]:not([data-silent-init]):disabled').count(), 19);
    assert.equal(await race.locator('#dz-sound-stop-all').isVisible(), false);
    assert.equal(await race.locator('#dz-sound-stop-all').isEnabled(), false);
    await race.evaluate(() => {
      // dispatchEvent reaches the capture guard even on a disabled button, unlike .click().
      for (const selector of ['#dz-sound-channels [data-tune="11"]', '#dz-sound-idle [data-tune="0"]', '#dz-sound-stop-all'])
        document.querySelector(selector).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    });
    assert.deepEqual(await pressedRecordings(race), [], 'no recording starts while initialization is pending');
    for (let released = 1; released <= 3; released++) {
      await race.evaluate(() => window.__dzModuleGate.release());
      if (released < 3) await race.waitForFunction(() => window.__dzModuleGate.held.length === 1);
    }
    await race.waitForFunction(() => {
      const buttons = [...document.querySelectorAll('[data-tune]:not([data-silent-init])')];
      return buttons.every(button => !button.disabled) && !document.getElementById('dz-sound-stop-all').hidden;
    }, null, { timeout: 20000 });
    assert.equal(await race.locator('#dz-sound-enable').isVisible(), false);
    assert.equal(await race.locator('#dz-sound-stop-all').isEnabled(), true);
    assert.equal(await race.locator('[data-silent-init]').count(), 0, 'initialization buttons are removed after startup');
    assert.equal(await race.locator('.dz-sound-player [data-mute]:disabled').count(), 9, 'delayed initialization leaves every prompt Mute disabled');
    await assertSeekParked(race);
    await assertPromptView(race, raceView);
    assert.ok(await race.locator('.dz-sound-player .sid-seek input').evaluateAll(inputs => inputs.every(input => input.value === '0')), 'startup leaves every public seek cleared');
    assert.ok(await race.evaluate(() => window.__sidMounts.every(m => m.o.tunes.length === m.o.data.tunes.length && !m.o.tunes.includes('Silent initialization'))), 'initialization tunes are removed from mount options');
    const seekEvents = await race.evaluate(() => {
      const results = [];
      for (const input of document.querySelectorAll('.dz-sound-player .sid-seek input')) {
        for (const type of ['input', 'change']) {
          input.value = '1';
          const event = new Event(type, { bubbles: true, cancelable: true });
          input.dispatchEvent(event);
          results.push({ type, prevented: event.defaultPrevented, value: input.value });
        }
      }
      return results;
    });
    assert.ok(seekEvents.every(result => result.prevented && result.value === '0'), 'seek events are cancelled and cleared synchronously');
    await race.waitForTimeout(100);
    assert.deepEqual(await pressedRecordings(race), [], 'dispatched seek input/change starts nothing after initialization');
    assert.equal(await race.locator('[data-tune][aria-pressed="true"]').count(), 0, 'no real or initialization tune is selected');
    await assertSeekParked(race);
    // The gate remains installed: a real recording must use the already-resolved audio promise,
    // not a new addModule call. Two intents in one JavaScript task leave only the second playing.
    await race.evaluate(() => {
      document.querySelector('#dz-sound-channels [data-tune="11"]').click();
      document.querySelector('#dz-sound-idle [data-tune="0"]').click();
    });
    await race.waitForFunction(() => document.querySelector('#dz-sound-idle [data-tune="0"]').getAttribute('aria-pressed') === 'true');
    await race.waitForTimeout(100);
    assert.deepEqual(await pressedRecordings(race), ['dz-sound-idle:0'], 'A then B in one task leaves only B');
    await assertSeekParked(race);
    assert.equal(await race.evaluate(() => window.__dzModuleGate.held.length), 0, 'real starts do not load another module');
    // The channel was stopped by idle, but its old tune and seek remain in the shared closure.
    // Neither may restart it behind the idle recording.
    await race.evaluate(() => {
      const input = document.querySelector('#dz-sound-channels .sid-seek input');
      input.value = '1';
      input.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }));
      input.dispatchEvent(new Event('change', { bubbles: true, cancelable: true }));
    });
    await race.waitForTimeout(100);
    assert.deepEqual(await pressedRecordings(race), ['dz-sound-idle:0'], 'a stopped channel seek cannot restart behind idle');
    await assertSeekParked(race);
    await race.evaluate(() => {
      document.querySelector('#dz-sound-channels [data-tune="11"]').click();
      document.querySelector('#dz-sound-stop-all').click();
    });
    await race.waitForTimeout(150);
    assert.deepEqual(await pressedRecordings(race), [], 'A then Stop all in one task leaves nothing playing');
    await race.evaluate(() => {
      document.querySelector('#dz-sound-channels [data-tune="11"]').click();
      document.querySelector('#dz-sound-channels [data-stop]').click();
    });
    await race.waitForTimeout(150);
    assert.deepEqual(await pressedRecordings(race), [], 'A then its root Stop in one task leaves nothing playing');
    await race.locator('#dz-sound-channels [data-tune="11"]').click();
    await race.waitForFunction(() => document.querySelector('#dz-sound-channels [data-tune="11"]').getAttribute('aria-pressed') === 'true');
    await race.evaluate(() => {
      const root = document.getElementById('dz-sound-channels'), input = root.querySelector('.sid-seek input');
      input.value = '1';
      input.dispatchEvent(new Event('change', { bubbles: true, cancelable: true }));
      root.querySelector('[data-stop]').click();
    });
    await race.waitForTimeout(150);
    assert.deepEqual(await pressedRecordings(race), [], 'seek then root Stop in one task leaves nothing playing');
    await race.locator('#dz-sound-channels [data-tune="11"]').click();
    await race.waitForFunction(() => document.querySelector('#dz-sound-channels [data-tune="11"]').getAttribute('aria-pressed') === 'true');
    await race.evaluate(() => {
      const input = document.querySelector('#dz-sound-channels .sid-seek input');
      input.value = '1';
      input.dispatchEvent(new Event('change', { bubbles: true, cancelable: true }));
      document.getElementById('dz-sound-stop-all').click();
    });
    await race.waitForTimeout(150);
    assert.deepEqual(await pressedRecordings(race), [], 'seek then Stop all in one task leaves nothing playing');
    await assertSeekParked(race);
    assert.equal(await race.evaluate(() => window.__dzModuleGate.held.length), 0);
    assert.deepEqual(errors, []);
    await raceContext.close();
    console.log('OK - Sound startup race: delayed addModule, disabled controls, A/B, seek and Stop cancellation');

    const failureContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const failure = await failureContext.newPage();
    await failure.route('**/reference/dropzone-sounds.js', route => route.abort());
    await failure.goto(base + '/c64/dropzone/sound.html', { waitUntil: 'domcontentloaded' });
    await failure.waitForFunction(() => document.documentElement.classList.contains('load-failed'));
    assert.match(await failure.locator('#dz-sound-status').textContent(), /could not load/);
    assert.equal(await failure.locator('#dz-channel-ledger tbody tr').count(), 16);
    assert.equal(await failure.locator('.load-late:visible').count(), 3);
    assert.equal(await failure.locator('#dz-sound-stop-all').isVisible(), false);
    assert.equal(await failure.locator('#dz-sound-enable').isVisible(), false);
    assert.equal(await failure.locator('#dz-verified-events .dz-event-card').count(), 3);
    assert.match(await failure.locator('#evidence').textContent(), /Still open/);
    await failureContext.close();
    console.log('OK - Sound recording failure: explicit error and all written evidence remain');

    const noJsContext = await browser.newContext({ viewport: { width: 1280, height: 900 }, javaScriptEnabled: false });
    const noJs = await noJsContext.newPage();
    await noJs.goto(base + '/c64/dropzone/sound.html', { waitUntil: 'load' });
    assert.equal(await noJs.locator('#dz-channel-ledger tbody tr').count(), 16);
    assert.equal(await noJs.locator('.load-late:visible').count(), 3);
    assert.equal(await noJs.locator('.sid-bar').count(), 0);
    assert.equal(await noJs.locator('#dz-sound-stop-all').isVisible(), false);
    assert.equal(await noJs.locator('#dz-sound-enable').isVisible(), false);
    assert.equal(await noJs.locator('#dz-verified-events .dz-event-card').count(), 3);
    for (const image of await noJs.locator('#dz-verified-events img,#dz-life-context img').all()) assert.ok(await image.evaluate(el => el.complete && el.naturalWidth > 0), 'no-JavaScript Sound event image loaded');
    assert.match(await noJs.locator('#life-and-state').textContent(), /Speaker warning/);
    assert.match(await noJs.locator('#background').textContent(), /8580 model’s output.*flat/);
    assert.match(await noJs.locator('#background').textContent(), /Off means filter bypass, not silence/);
    await noJsContext.close();
    console.log('OK - Sound without JavaScript: ledger, limits and speaker warnings remain readable');

    const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const small = await phone.newPage(); watchErrors(small, base, errors);
    await small.goto(base + '/c64/dropzone/sound.html', { waitUntil: 'domcontentloaded' });
    await small.waitForFunction(() => ['dz-sound-channels', 'dz-sound-events', 'dz-sound-idle'].every(id => document.getElementById(id).dataset.ready === 'true'));
    await assertLocalAnchors(small);
    for (const id of ['channels', 'life-and-state', 'background', 'evidence']) {
      await checkPhoneSection(small, id);
      await viewportShot(small, '#' + id, path.join(__dirname, 'work/pr-screenshots/after-phone-sound-' + id + '.png'));
    }
    for (const [selector, name] of [['#dz-life-context', 'life-context'], ['#life-and-state .dz-note', 'life-warning'], ['#dz-idle-filter-results', 'filter-results'], ['#background .dz-note', 'idle-warning'], ['#dz-spectral-method', 'spectral-method']])
      await viewportShot(small, selector, path.join(__dirname, 'work/pr-screenshots/after-phone-sound-' + name + '.png'));
    await enableSound(small);
    await small.locator('#dz-sound-channels [data-tune="11"]').click();
    await small.waitForFunction(() => document.querySelector('#dz-sound-channels [data-tune="11"]').getAttribute('aria-pressed') === 'true');
    await small.locator('#dz-sound-idle [data-tune="0"]').click();
    await small.waitForFunction(() => document.querySelector('#dz-sound-idle [data-tune="0"]').getAttribute('aria-pressed') === 'true');
    assert.equal(await small.locator('#dz-sound-channels [data-tune="11"]').getAttribute('aria-pressed'), 'false', 'phone start stops the other player');
    await small.locator('#dz-sound-stop-all').click();
    assert.deepEqual(await pressedRecordings(small), [], 'phone Stop all clears every recording');
    await checkPhoneSection(small, 'channels');
    assert.deepEqual(errors, []);
    await phone.close();
    console.log('OK - Sound phone: all four sections, event cards, coordinated starts and Stop all fit 390px after scrolling');
  } finally { await stop(); }
})().catch(error => { console.error(error); process.exit(1); });
