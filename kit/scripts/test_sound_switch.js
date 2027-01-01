// Test of site/lib/sound.js, the sound switch every Play tab with sound has: each Play page that
// makes a sound, and the kit's template for one, loads it, gives it one "🔊 Sound" button, pressed in the page as written, and
// attaches it; the switch starts on unless the viewer switched it off on a Play tab before; the
// page's sound starts at the viewer's first click or key press, inside it, and only once; the
// button switches it off and on and keeps the choice for every Play tab; a browser with no sound
// shows the switch off without keeping that as the viewer's choice; and the page's own set is
// never called again before its last call has finished. A demonstration's switch on any other tab
// starts off: every one is written unpressed, every page or shared script that attaches one says
// widget, and such a switch is turned on by its own button alone and keeps no choice. The one
// exception is a tape load's (site/lib/spectrum-tape.js), which starts on and is written pressed:
// it makes no sound until the viewer presses Load. A demonstration's sound stops while its picture
// is off the screen, and comes back with it.
//   node kit/scripts/test_sound_switch.js
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
const LIB = path.join(ROOT, 'site', 'lib', 'sound.js');

let failed = 0;
const check = (ok, what) => { if (!ok) { failed++; console.log('FAIL ' + what); } };

// --- every Play page that makes a sound has the switch
const SOUND = /<script src="\.\.\/\.\.\/lib\/(?:sid|ay|sn76489)\.js"><\/script>|\bAudioContext\b/;
const TEMPLATE = path.join(ROOT, 'kit', 'skills', 'core', '70-minisite', 'play-page.html');   // what a new Play page starts from
function hasSwitch(p) {
  const page = fs.readFileSync(p, 'utf8'), name = path.relative(ROOT, p);
  check(page.includes('<script src="../../lib/sound.js"></script>'), name + ' loads ../../lib/sound.js');
  const buttons = page.match(/<button\b[^>]*\bdata-sound\b[^>]*>[^<]*<\/button>/g) || [];
  check(buttons.length === 1, name + ' has one button with data-sound');
  check(buttons.length !== 1 || (/>🔊 Sound<\/button>$/.test(buttons[0]) && /\baria-pressed="true"/.test(buttons[0])),
    name + ' labels it "🔊 Sound", pressed');
  check((page.match(/\bSound\.attach\(/g) || []).length === 1, name + ' calls Sound.attach once');
}
hasSwitch(TEMPLATE);
const games = path.join(ROOT, 'games');
let pages = 0;
for (const platform of fs.readdirSync(games)) {
  const dir = path.join(games, platform);
  if (!fs.statSync(dir).isDirectory()) continue;
  for (const slug of fs.readdirSync(dir)) {
    for (const file of ['play.html', path.join('port', 'play.template.html')]) {
      const p = path.join(dir, slug, file);
      if (!fs.existsSync(p)) continue;
      if (!SOUND.test(fs.readFileSync(p, 'utf8'))) continue;
      pages++;
      hasSwitch(p);
    }
  }
}
check(pages > 0, 'some Play page makes a sound');

// --- every other page's sound switch is a demonstration's, which starts off, but a tape load's
const SWITCH = /<button\b[^>]*\bdata-sound(?![=\w-])[^>]*>/g;
const ATTACH = /\bSound\.attach\(/g, WIDGET = /\bwidget: true \}/g, TAPE = /\bwidget: true, on: true \}/g;
let widgets = 0, tapes = 0;
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'work') walk(p); continue; }
    if (!e.name.endsWith('.html') || e.name === 'play.html' || e.name === 'play.template.html') continue;
    const page = fs.readFileSync(p, 'utf8'), name = path.relative(ROOT, p);
    // the buttons the page hands to SpectrumTape.player
    const tape = [...page.matchAll(/SpectrumTape\.player\(\{[^;]*?\bsound: \$\('([\w-]+)'\)/g)].map(m => m[1]);
    for (const b of page.match(SWITCH) || []) {
      const id = (b.match(/\bid="([\w-]+)"/) || [])[1];
      if (tape.includes(id) || id === 'tl-snd') {   // tl-snd: a port's page part, whose script is elsewhere
        tapes++;
        check(/\baria-pressed="true"/.test(b), name + ': a tape load\'s sound switch is written aria-pressed="true", since it starts on: ' + b);
        continue;
      }
      widgets++;
      check(/\baria-pressed="false"/.test(b), name + ': a demonstration\'s sound switch is written aria-pressed="false", since it starts off: ' + b);
    }
    const attach = (page.match(ATTACH) || []).length;
    check(attach <= (page.match(WIDGET) || []).length, name + ': each Sound.attach on a tab other than Play passes { widget: true }');
  }
})(games);
check(widgets > 0, 'some demonstration has a sound switch');
check(tapes > 0, 'some page has a tape load with a sound switch');
for (const f of fs.readdirSync(path.join(ROOT, 'site', 'lib'))) {
  if (!f.endsWith('.js') || f === 'sound.js') continue;
  const code = fs.readFileSync(path.join(ROOT, 'site', 'lib', f), 'utf8').replace(/^\s*\/\/.*$/gm, '');
  const attach = (code.match(ATTACH) || []).length;
  const tape = f === 'spectrum-tape.js';
  check(attach <= (code.match(tape ? TAPE : WIDGET) || []).length, 'site/lib/' + f + ' attaches its switch with ' +
    (tape ? '{ widget: true, on: true }: a tape load is there to be heard' : '{ widget: true }: its widgets sit on tabs other than Play'));
}

// --- the switch in node: a window with listeners and storage, a button, the page's set
function page(opts) {
  opts = opts || {};
  // the plate's pictures, and the observer the switch watches them with
  const pictures = opts.pictures || [], eyes = new Set();
  globalThis.IntersectionObserver = class { constructor(f) { this.f = f; this.on = []; eyes.add(this); } observe(t) { this.on.push(t); } disconnect() { eyes.delete(this); } };
  const plate = { querySelectorAll: () => pictures };
  const scroll = (seen) => { for (const e of [...eyes]) e.f(e.on.map((target, i) => ({ target, isIntersecting: !!(Array.isArray(seen) ? seen[i] : seen) }))); };
  const store = new Map(opts.stored ? [['gamesexplained.sound', opts.stored]] : []), listeners = {};
  globalThis.localStorage = { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) };
  globalThis.addEventListener = (t, f, capture) => { if (capture) (listeners[t] = listeners[t] || new Set()).add(f); };
  globalThis.removeEventListener = (t, f, capture) => { if (capture && listeners[t]) listeners[t].delete(f); };
  delete globalThis.navigator;
  const inside = {};
  const button = { attrs: {}, handlers: [], setAttribute(k, v) { this.attrs[k] = String(v); },
    addEventListener(t, f) { if (t === 'click') this.handlers.push(f); }, contains: e => e === button || e === inside,
    closest: s => (s === '.plate' ? plate : null) };
  const calls = [];
  let answer = opts.answer || (on => on);
  const set = on => { calls.push(on); return answer(on); };
  delete require.cache[require.resolve(LIB)];
  require(LIB);
  const sw = opts.widget ? globalThis.Sound.attach(button, set, { widget: true, on: opts.on }) : globalThis.Sound.attach(button, set);
  // an event as the browser dispatches it to the window's capturing listeners
  const fire = (type, more) => { const e = Object.assign({ type, isTrusted: true, target: {} }, more); for (const f of [...(listeners[type] || [])]) f(e); };
  // a click on the button: its mousedown and click pass the window first
  const click = () => { fire('mousedown', { target: inside }); fire('click', { target: inside }); for (const f of button.handlers) f({}); };
  const listening = () => Object.values(listeners).reduce((n, s) => n + s.size, 0);
  return { scroll, watching: () => eyes.size, plate, eyes, sw, button, store, calls, fire, click, listening, answer: f => { answer = f; } };
}
const settle = () => new Promise(r => setTimeout(r, 0));

(async () => {
  // a viewer new to the site: on, started by their first click or key press, once
  {
    const p = page();
    check(p.sw.on === true && p.button.attrs['aria-pressed'] === 'true', 'the switch starts on');
    check(p.calls.length === 0, 'nothing is started before the viewer clicks or presses a key');
    p.fire('keydown', { key: 'a', isTrusted: false });
    check(p.calls.length === 0, 'an event the page made itself starts nothing');
    p.fire('keydown', { key: 'Escape' });
    check(p.calls.length === 0, 'Escape starts nothing: browsers do not let it start sound');
    p.fire('pointerdown', { pointerType: 'touch' });
    check(p.calls.length === 0, 'a finger going down starts nothing: browsers start sound when it comes up');
    p.fire('mousedown');
    check(p.calls.join() === 'true', 'the first click starts the sound, inside the click');
    check(p.listening() === 0, 'then the page stops listening');
    p.fire('keydown', { key: 'a' });
    await settle();
    check(p.calls.join() === 'true', 'a later key press starts nothing more');
    check(!p.store.has('gamesexplained.sound'), 'starting by default keeps no choice');
  }
  {
    const p = page();
    p.fire('keydown', { key: ' ' });
    check(p.calls.join() === 'true', 'a first key press starts the sound');
  }
  {
    const p = page();
    globalThis.navigator = { userActivation: { isActive: false } };
    p.fire('keydown', { key: 'a' });
    check(p.calls.length === 0, 'where the browser says the page is not activated, nothing starts');
    globalThis.navigator.userActivation.isActive = true;
    p.fire('touchend');
    check(p.calls.join() === 'true', 'where the browser says it is, the sound starts');
  }

  // the button: its own click switches the sound, never starts it first
  {
    const p = page();
    p.click();
    check(p.calls.join() === 'false', 'a first click on the button switches the sound off, without starting it');
    check(p.sw.on === false && p.button.attrs['aria-pressed'] === 'false', 'the button shows off');
    check(p.store.get('gamesexplained.sound') === '0', 'switching off is kept for every Play tab');
    check(p.listening() === 0, 'the page stops listening for a first click');
    await settle();
    p.click();
    check(p.calls.join() === 'false,true' && p.sw.on && p.button.attrs['aria-pressed'] === 'true', 'a second click switches it on again');
    check(p.store.get('gamesexplained.sound') === '1', 'switching on is kept');
  }

  // the viewer switched it off on another Play tab
  {
    const p = page({ stored: '0' });
    check(p.sw.on === false && p.button.attrs['aria-pressed'] === 'false', 'a kept choice starts the switch off');
    p.fire('mousedown');
    check(p.calls.length === 0 && p.listening() === 0, 'with the switch off a click starts nothing');
    p.click();
    check(p.calls.join() === 'true' && p.sw.on, 'the button switches it on, inside its click');
  }

  // a demonstration's switch on a tab other than Play
  for (const stored of [undefined, '1']) {
    const p = page({ widget: true, stored });
    check(p.sw.on === false && p.button.attrs['aria-pressed'] === 'false',
      'a demonstration\'s switch starts off' + (stored ? ', even where the viewer switched sound on before' : ''));
    check(p.listening() === 0, 'and waits for no first click or key press');
    p.fire('mousedown'); p.fire('keydown', { key: 'a' });
    check(p.calls.length === 0, 'so a click or key press elsewhere starts nothing');
    p.click();
    check(p.calls.join() === 'true' && p.sw.on && p.button.attrs['aria-pressed'] === 'true', 'its own button switches it on, inside its click');
    await settle();
    p.click();
    check(p.calls.join() === 'true,false' && !p.sw.on, 'and off again');
    check(p.store.get('gamesexplained.sound') === stored, 'keeping no choice for any other switch');
  }

  // a tape load's: on from the start, whatever was chosen on a Play tab, and starting nothing itself
  for (const stored of [undefined, '0']) {
    const p = page({ widget: true, on: true, stored });
    check(p.sw.on === true && p.button.attrs['aria-pressed'] === 'true',
      'a tape load\'s switch starts on' + (stored ? ', even where the viewer switched a Play tab\'s off' : ''));
    p.fire('mousedown'); p.fire('keydown', { key: 'a' });
    check(p.calls.length === 0 && p.listening() === 0, 'and a click or key press elsewhere starts nothing');
    p.click();
    check(p.calls.join() === 'false' && !p.sw.on, 'its button switches it off');
    check(p.store.get('gamesexplained.sound') === stored, 'keeping no choice for any other switch');
  }

  // a demonstration's sound stops while its picture is off the screen; a Play tab's does not
  {
    const p = page({ widget: true, pictures: ['a', 'b'] });
    check(p.watching() === 0, 'a switch that is off watches nothing');
    p.click(); p.scroll(true);
    check(p.calls.join() === 'true', 'switched on with its picture on the screen, it starts once');
    p.scroll([false, true]); await settle();
    check(p.calls.join() === 'true', 'with one of two pictures off the screen it plays on');
    p.scroll(false); await settle();
    check(p.calls.join() === 'true,false', 'with every picture off the screen the sound stops');
    check(p.sw.on && p.button.attrs['aria-pressed'] === 'true', 'and the switch still shows on');
    p.scroll([true, false]); await settle();
    check(p.calls.join() === 'true,false,true', 'a picture back on the screen starts it again');
    p.scroll(false); await settle();
    p.click(); await settle();
    check(!p.sw.on && p.watching() === 0, 'switched off while it is away, it stops watching');
    p.scroll(true); await settle();
    check(p.calls[p.calls.length - 1] === false, 'and stays off when its picture comes back');
  }
  {
    const p = page({ widget: true });
    p.click();
    check([...p.eyes].every((e) => e.on.length === 1 && e.on[0] === p.plate), 'a plate with no canvas is watched whole');
  }
  {
    const p = page({ widget: true, on: true, pictures: ['a'] });
    p.scroll(false); await settle(); p.scroll(true); await settle();
    check(p.calls.join() === 'false,true' && p.sw.on, 'a tape load, on from the start, is watched from the start');
  }
  {
    const p = page({ pictures: ['a'] });
    p.fire('mousedown');
    check(p.watching() === 0, 'a Play tab\'s sound is not tied to the screen');
  }

  // a browser with no sound
  {
    const p = page({ answer: () => Promise.resolve(false) });
    p.fire('mousedown');
    await settle();
    check(p.sw.on === false && p.button.attrs['aria-pressed'] === 'false', 'no sound to be had: the switch shows off');
    check(!p.store.has('gamesexplained.sound'), 'and that is not kept as the viewer\'s choice');
  }
  {
    const p = page({ answer: () => { throw new Error('no Web Audio'); } });
    p.fire('mousedown');
    await settle();
    check(p.sw.on === false, 'a set that throws shows the switch off');
  }

  // one call of the page's set at a time
  {
    let open = 0, most = 0;
    const p = page({ answer: on => { open++; most = Math.max(most, open); return new Promise(r => setTimeout(() => { open--; r(on); }, 5)); } });
    p.fire('mousedown');
    p.click(); p.click(); p.click();
    check(p.calls.join() === 'true', 'calls wait while the first one runs');
    await new Promise(r => setTimeout(r, 40));
    check(p.calls.join() === 'true,false,true,false' && most === 1, 'then run one at a time, in order');
    check(p.sw.on === false && p.button.attrs['aria-pressed'] === 'false', 'and the switch ends where the viewer left it');
  }

  if (failed) { console.log(failed + ' failed'); process.exit(1); }
  console.log('sound.js: every check passed (' + pages + ' Play pages with sound, ' + widgets + ' demonstrations\' switches)');
})();
