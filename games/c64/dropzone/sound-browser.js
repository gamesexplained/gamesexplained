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
async function assertDirectButtons(page) {
  const buttons = page.locator('[data-tune]:not([data-silent-init])');
  assert.equal(await buttons.count(), 19);
  assert.equal(await page.locator('[data-tune]:not([data-silent-init]):disabled').count(), 0,
    'every recording button is enabled without a separate Enable gate');
  assert.equal(await page.locator('#dz-sound-enable').count(), 0);
  assert.equal(await page.locator('#dz-sound-stop-all').isVisible(), true);
  assert.equal(await page.locator('#dz-sound-stop-all').isEnabled(), true);
}
async function startRecording(page, root, tune) {
  const button = page.locator('#' + root + ' [data-tune="' + tune + '"]');
  assert.equal(await button.isEnabled(), true, root + ' tune ' + tune + ' is directly clickable');
  await button.click();
  await page.waitForFunction(({ root, tune }) =>
    document.querySelector('#' + root + ' [data-tune="' + tune + '"]').getAttribute('aria-pressed') === 'true' &&
    document.getElementById(root).dataset.audioReady === 'true', { root, tune }, { timeout: 20000 });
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
  await page.locator(selector).evaluate(el => {
    const details = el.closest('details');
    if (details) details.open = true;
    el.scrollIntoView({ block: 'start' });
  });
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
    await assertDirectButtons(page);
    assert.equal(await page.locator('.dz-sound-player [data-mute]:disabled').count(), 9, 'prompt Mute controls stay disabled before a real recording');
    assert.equal(await page.locator('[data-filter="none"]').allTextContents().then(x => x.every(t => t === 'Off (bypass)')), true);
    assert.match(await page.locator('#dz-sound-status').textContent(), /Choose any recording to start sound/);
    assert.match(await page.locator('#dz-sound-status').textContent(), /No sound has autoplayed/);
    assert.match(await page.locator('header.hero').textContent(), /collecting and delivering MAN, removing an Android, and losing a life/);
    assert.match(await page.locator('#channels').textContent(), /Sound: hear each effect on its own/);
    assert.match(await page.locator('#channels').textContent(), /The clearest moments are collecting MAN, delivering MAN, removing an Android and losing a life/);
    assert.match(await page.locator('#dz-verified-events').textContent(), /A short effect plays when an Android is removed/);
    assert.match(await page.locator('#dz-verified-events').textContent(), /A short signal plays when the hero collects MAN/);
    assert.match(await page.locator('#dz-verified-events').textContent(), /A separate signal plays on the verified MAN-delivery path/);
    assert.match(await page.locator('#dz-verified-events').textContent(), /holding UP and FIRE.*other delivery inputs remain untested/);
    assert.ok(await page.locator('#dz-sound-channels').evaluate(el =>
      !!(el.compareDocumentPosition(document.getElementById('dz-verified-events')) & Node.DOCUMENT_POSITION_FOLLOWING)), 'the player precedes the event cards');
    assert.equal(await page.locator('details.dz-technical').count(), 4);
    assert.equal(await page.locator('details.dz-technical[open]').count(), 0, 'technical reports start collapsed');
    assert.equal(await page.locator('#dz-channel-technical #dz-channel-ledger').count(), 1);
    assert.equal(await page.locator('#dz-sound-channels [data-tune="10"]').textContent(), '10 · Android removed');
    assert.equal(await page.locator('#dz-sound-channels [data-tune="11"]').textContent(), '11 · MAN collected');
    assert.equal(await page.locator('#dz-sound-channels [data-tune="12"]').textContent(), '12 · MAN delivered');
    assert.equal(await page.locator('#dz-sound-events [data-tune="0"]').textContent(), 'Life lost');
    assert.equal(await page.locator('#dz-sound-idle [data-tune="0"]').textContent(), 'Idle background noise');
    assert.match(await page.locator('#dz-channel-technical').textContent(), /replays a recording regenerated from the game’s routines/);
    assert.match(await page.locator('#dz-channel-technical').textContent(), /\$D404.*\$D40B.*\$D412/);
    assert.match(await page.locator('#dz-channel-technical').textContent(), /Seek controls are hidden and disabled for these fixed recordings/);
    assert.match(await page.locator('#dz-channel-technical').textContent(), /\$10 → \$40.*\$0F → \$3C.*\$0D → \$34/);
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
    console.log('OK - Sound: 19 directly enabled buttons, player-first copy, collapsed evidence and no autoplay');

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

    const channelPrompt = await page.locator('#dz-sound-channels canvas.sid-roll').evaluate(canvas => canvas.toDataURL());
    await startRecording(page, 'dz-sound-channels', '11');
    await assertDirectButtons(page);
    assert.equal(await page.locator('.sid-player[data-sid-audio]').count(), 1, 'the first click initializes only its own player');
    assert.equal(await page.locator('[data-silent-init]').count(), 2);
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
    await startRecording(page, 'dz-sound-idle', '0');
    assert.equal(await page.locator('.sid-player[data-sid-audio]').count(), 2);
    assert.equal(await page.locator('[data-silent-init]').count(), 1);
    assert.equal(await page.locator('#dz-sound-channels [data-tune="11"]').getAttribute('aria-pressed'), 'false', 'starting idle stops the channel player');
    assert.equal(await page.locator('#dz-sound-idle [data-tune="0"]').getAttribute('aria-pressed'), 'true');
    await page.locator('#dz-sound-idle [data-filter="8580"]').click();
    assert.equal(await page.locator('#dz-sound-idle [data-filter="8580"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#dz-sound-idle [data-filter="6581"]').getAttribute('aria-pressed'), 'false');
    await page.locator('#dz-sound-stop-all').click();
    assert.deepEqual(await pressedRecordings(page), [], 'Stop all clears every recording');
    await startRecording(page, 'dz-sound-events', '0');
    assert.equal(await page.locator('.sid-player[data-sid-audio]').count(), 3);
    assert.equal(await page.locator('[data-silent-init]').count(), 0);
    assert.equal(await page.locator('#dz-sound-idle [data-tune="0"]').getAttribute('aria-pressed'), 'false');
    await page.locator('#dz-sound-stop-all').click();
    await startRecording(page, 'dz-sound-channels', '11');
    await page.locator('#dz-sound-channels [data-stop]').click();
    assert.deepEqual(await pressedRecordings(page), [], 'a root Stop clears its own recording');
    assert.deepEqual(errors, []);
    await context.close();
    console.log('OK - Sound controls: direct first clicks in all three players, coordinated starts, filter, Mute and Stop');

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
    await assertDirectButtons(race);
    await race.locator('#dz-sound-channels [data-tune="11"]').click();
    await race.waitForFunction(() => window.__dzModuleGate.held.length === 1);
    await race.locator('#dz-sound-channels [data-tune="12"]').click();
    assert.equal(await race.evaluate(() => window.__dzModuleGate.held.length), 1, 'a newer choice in the same initializing player adds no module');
    await assertDirectButtons(race);
    assert.deepEqual(await pressedRecordings(race), [], 'no public recording starts while its module is pending');
    await race.evaluate(() => window.__dzModuleGate.release());
    await race.waitForFunction(() => document.querySelector('#dz-sound-channels [data-tune="12"]').getAttribute('aria-pressed') === 'true', null, { timeout: 20000 });
    assert.deepEqual(await pressedRecordings(race), ['dz-sound-channels:12'], 'the latest first-click choice wins');
    assert.equal(await race.locator('[data-silent-init]').count(), 2);
    const beforeCancel = await playerView(race);

    await race.locator('#dz-sound-idle [data-tune="0"]').click();
    await race.waitForFunction(() => window.__dzModuleGate.held.length === 1);
    await race.locator('#dz-sound-events [data-tune="0"]').click();
    await race.waitForFunction(() => window.__dzModuleGate.held.length === 2);
    await race.locator('#dz-sound-stop-all').click();
    await assertDirectButtons(race);
    assert.deepEqual(await pressedRecordings(race), [], 'Stop all clears the earlier real recording immediately');
    await race.evaluate(() => window.__dzModuleGate.release());
    await race.waitForFunction(() => document.getElementById('dz-sound-idle').dataset.audioReady === 'true', null, { timeout: 20000 });
    assert.deepEqual(await pressedRecordings(race), [], 'the older pending first click stays cancelled');
    await race.evaluate(() => window.__dzModuleGate.release());
    await race.waitForFunction(() => document.getElementById('dz-sound-events').dataset.audioReady === 'true', null, { timeout: 20000 });
    await race.waitForTimeout(100);
    assert.deepEqual(await pressedRecordings(race), [], 'Stop all cancels every pending first click');
    assert.equal(await race.locator('[data-silent-init]').count(), 0);
    assert.equal(await race.locator('[data-tune][aria-pressed="true"]').count(), 0, 'no real or initialization tune remains selected');
    const afterCancel = await playerView(race);
    assert.deepEqual(afterCancel.prompts.slice(1), beforeCancel.prompts.slice(1), 'cancelled initialization leaves the other prompt canvases pixel-identical');
    assert.deepEqual(afterCancel.readouts.slice(1), beforeCancel.readouts.slice(1), 'cancelled initialization preserves every other public readout and Mute state');
    assert.equal(await race.locator('.dz-sound-player .sid-fsw:visible').count(), 3);
    assert.equal(await race.locator('.dz-sound-player .sid-fnote:visible').count(), 0);
    await assertSeekParked(race);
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
    assert.deepEqual(await pressedRecordings(race), [], 'dispatched seek input/change starts nothing');
    await assertSeekParked(race);

    // Every root is ready now. Real starts must use resolved audio promises, not new modules.
    await race.evaluate(() => {
      document.querySelector('#dz-sound-channels [data-tune="11"]').click();
      document.querySelector('#dz-sound-idle [data-tune="0"]').click();
    });
    await race.waitForFunction(() => document.querySelector('#dz-sound-idle [data-tune="0"]').getAttribute('aria-pressed') === 'true');
    await race.waitForTimeout(100);
    assert.deepEqual(await pressedRecordings(race), ['dz-sound-idle:0'], 'A then B in one task leaves only B');
    assert.equal(await race.evaluate(() => window.__dzModuleGate.held.length), 0, 'ready real starts load no additional module');
    await race.evaluate(() => {
      const input = document.querySelector('#dz-sound-channels .sid-seek input');
      input.value = '1';
      input.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }));
      input.dispatchEvent(new Event('change', { bubbles: true, cancelable: true }));
    });
    await race.waitForTimeout(100);
    assert.deepEqual(await pressedRecordings(race), ['dz-sound-idle:0'], 'a stopped channel seek cannot restart behind idle');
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
    await startRecording(race, 'dz-sound-channels', '11');
    await race.evaluate(() => {
      const root = document.getElementById('dz-sound-channels'), input = root.querySelector('.sid-seek input');
      input.value = '1';
      input.dispatchEvent(new Event('change', { bubbles: true, cancelable: true }));
      root.querySelector('[data-stop]').click();
    });
    await race.waitForTimeout(150);
    assert.deepEqual(await pressedRecordings(race), [], 'seek then root Stop in one task leaves nothing playing');
    await startRecording(race, 'dz-sound-channels', '11');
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
    console.log('OK - Sound direct-start races: latest first click, pending Stop all, ready A/B, seek and Stop cancellation');

    const failureContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const failure = await failureContext.newPage();
    await failure.route('**/reference/dropzone-sounds.js', route => route.abort());
    await failure.goto(base + '/c64/dropzone/sound.html', { waitUntil: 'domcontentloaded' });
    await failure.waitForFunction(() => document.documentElement.classList.contains('load-failed'));
    assert.match(await failure.locator('#dz-sound-status').textContent(), /could not load/);
    assert.equal(await failure.locator('#dz-channel-ledger tbody tr').count(), 16);
    assert.equal(await failure.locator('.load-late:visible').count(), 3);
    assert.equal(await failure.locator('#dz-sound-stop-all').isVisible(), false);
    assert.equal(await failure.locator('#dz-sound-enable').count(), 0);
    assert.equal(await failure.locator('#dz-verified-events .dz-event-card').count(), 3);
    assert.match(await failure.locator('#evidence').textContent(), /Still open/);
    await failureContext.close();

    const audioContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const audioFailure = await audioContext.newPage();
    await audioFailure.addInitScript(() => {
      Object.defineProperty(window, 'AudioContext', { configurable: true, value: undefined });
      Object.defineProperty(window, 'webkitAudioContext', { configurable: true, value: undefined });
    });
    await audioFailure.goto(base + '/c64/dropzone/sound.html', { waitUntil: 'domcontentloaded' });
    await audioFailure.waitForFunction(() => document.getElementById('dz-sound-channels')?.dataset.ready === 'true');
    await audioFailure.locator('#dz-sound-channels [data-tune="11"]').click();
    await audioFailure.waitForFunction(() => document.getElementById('dz-sound-channels').dataset.audioFailed === 'true');
    assert.match(await audioFailure.locator('#dz-sound-status').textContent(), /Sound could not start/);
    assert.equal(await audioFailure.locator('[data-tune]:not([data-silent-init]):disabled').count(), 16, 'only the failed player disables its buttons');
    assert.equal(await audioFailure.locator('#dz-sound-stop-all').isEnabled(), true);
    assert.equal(await audioFailure.locator('#dz-channel-ledger tbody tr').count(), 16);
    assert.equal(await audioFailure.locator('#dz-channel-technical > summary').isVisible(), true);
    await audioContext.close();
    console.log('OK - Sound failures: explicit load/audio errors and all written evidence remain');

    const noJsContext = await browser.newContext({ viewport: { width: 1280, height: 900 }, javaScriptEnabled: false });
    const noJs = await noJsContext.newPage();
    await noJs.goto(base + '/c64/dropzone/sound.html', { waitUntil: 'load' });
    assert.equal(await noJs.locator('#dz-channel-ledger tbody tr').count(), 16);
    assert.equal(await noJs.locator('.load-late:visible').count(), 3);
    assert.equal(await noJs.locator('.sid-bar').count(), 0);
    assert.equal(await noJs.locator('#dz-sound-stop-all').isVisible(), false);
    assert.equal(await noJs.locator('#dz-sound-enable').count(), 0);
    assert.equal(await noJs.locator('#dz-verified-events .dz-event-card').count(), 3);
    for (const image of await noJs.locator('#dz-verified-events img,#dz-life-context img').all()) assert.ok(await image.evaluate(el => el.complete && el.naturalWidth > 0), 'no-JavaScript Sound event image loaded');
    assert.match(await noJs.locator('#life-and-state').textContent(), /Small-speaker warning/);
    assert.match(await noJs.locator('#background').textContent(), /8580 model’s output.*flat/);
    assert.match(await noJs.locator('#background').textContent(), /Off means filter bypass, not silence/);
    await noJs.locator('#dz-channel-technical > summary').click();
    assert.equal(await noJs.locator('#dz-channel-technical').getAttribute('open'), '');
    assert.equal(await noJs.locator('#dz-channel-ledger').isVisible(), true, 'native details exposes the ledger without JavaScript');
    await noJsContext.close();
    console.log('OK - Sound without JavaScript: event copy, native technical disclosures and speaker warnings remain readable');

    const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const small = await phone.newPage(); watchErrors(small, base, errors);
    await small.goto(base + '/c64/dropzone/sound.html', { waitUntil: 'domcontentloaded' });
    await small.waitForFunction(() => ['dz-sound-channels', 'dz-sound-events', 'dz-sound-idle'].every(id => document.getElementById(id).dataset.ready === 'true'));
    await assertLocalAnchors(small);
    await assertDirectButtons(small);
    for (const id of ['channels', 'life-and-state', 'background', 'evidence']) {
      await checkPhoneSection(small, id);
      await viewportShot(small, '#' + id, path.join(__dirname, 'work/pr-screenshots/after-phone-sound-' + id + '.png'));
    }
    for (const [selector, name] of [['#dz-life-context', 'life-context'], ['#life-and-state .dz-note', 'life-warning'], ['#dz-idle-filter-results', 'filter-results'], ['#background .dz-note', 'idle-warning'], ['#dz-spectral-method', 'spectral-method']])
      await viewportShot(small, selector, path.join(__dirname, 'work/pr-screenshots/after-phone-sound-' + name + '.png'));
    await small.locator('details.dz-technical').evaluateAll(nodes => nodes.forEach(node => { node.open = true; }));
    for (const id of ['channels', 'life-and-state', 'background', 'evidence']) await checkPhoneSection(small, id);
    await startRecording(small, 'dz-sound-channels', '11');
    await startRecording(small, 'dz-sound-idle', '0');
    assert.equal(await small.locator('#dz-sound-channels [data-tune="11"]').getAttribute('aria-pressed'), 'false', 'phone start stops the other player');
    await small.locator('#dz-sound-stop-all').click();
    assert.deepEqual(await pressedRecordings(small), [], 'phone Stop all clears every recording');
    await checkPhoneSection(small, 'channels');
    assert.deepEqual(errors, []);
    await phone.close();
    console.log('OK - Sound phone: direct controls, player-first sections and open technical disclosures fit 390px');
  } finally { await stop(); }
})().catch(error => { console.error(error); process.exit(1); });
