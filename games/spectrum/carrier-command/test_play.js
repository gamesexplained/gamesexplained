'use strict';
// The Play tab as the page runs it, on a clean checkout: the page's own blocks (the port, the page's
// machine, the pacing) run in node on the memory the page carries, from the loader's hand-over. The
// port's own tests hold each routine and the whole program to the game's code (port/test, with a
// contributor's moments of play and the start-up scripts); this one holds the page that is
// published, with nothing from work/.
// - the manual's question is asked, and its word, read from the game's pointer as the page shows
//   it, typed as the page's Type it types it; A starts the action game, and play begins on the
//   carrier's first page;
// - a pass of play takes nine frames or so, as on the 128 (eight to eleven allowed, on average);
// - the Sinclair stick's keys move the pointer, and a click on the first of the icons at the top
//   left opens another screen;
// - left alone, the title plays its tune on the AY, with the interrupts off; the options choose
//   the Kempston mouse, S starts the strategy game, and the mouse's counters move the pointer;
// - the view is drawn on the screen shown, and the sound effects write to the AY;
// - two wrong words wipe the machine, as the game does.
// No frame throws, and the clock keeps to the frames.
//   node games/spectrum/carrier-command/test_play.js
const path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
globalThis.window = globalThis;                    // the page's scripts hand over on window
const PAGE = 'play.html', page = g.read(PAGE);
const blocks = [...page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)].map(m => m[1]);
for (const b of ['port/src/core.js', 'port/page/runtime.js']) if (!blocks.includes(b)) { console.log('FAIL: play.html has no ' + b); process.exit(1); }
for (const b of blocks) g.run(PAGE, b, 'CCPort');
const { CCPage } = globalThis;
const cost = JSON.parse(/^window\.CC_COST = ([\s\S]*?);\n<\/script>/m.exec(page)[1]);
const data = JSON.parse(/<script type="application\/json" id="cc-data">([^<]*)<\/script>/.exec(page)[1]);

let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };
// the screen number, the section, the pointer's place and whether it shows, the controls chosen
const SCREEN = 0xB755, SECTION = 0xB753, PX = 0xB733, PY = 0xB734, SHOWN = 0xA76E, CONTROLS = 0xB748;

// a page's machine, counting the passes of play as the clock reaches them, and the AY's writes
function make() {
  const rt = CCPage.create({ data, cost });
  const s = { rt, passes: [], writes: 0, f: 0, threw: null, asking: false };
  const code = rt.P.code_word;
  rt.P.code_word = function* (r) { s.asking = true; try { return yield* code.call(this, r); } finally { s.asking = false; } };
  const clear = rt.P.frame_count_clear;
  rt.P.frame_count_clear = function (...a) { s.passes.push(rt.t); return clear.apply(this, a); };
  rt.onAY(() => { s.writes++; });
  s.run = (n, keys = [], joy = 0) => {
    rt.input.keys = new Set(keys); rt.input.joy = joy;
    for (let i = 0; i < n && !s.threw && !rt.wiped; i++, s.f++) {
      try { rt.runFrame(); } catch (e) { s.threw = e; fail('frame ' + s.f + ': ' + e.message); }
    }
  };
  // a key down until the interrupt has read it and ten frames have passed, then up as long
  s.tap = k => { const r = rt.input.reads; let n = 0; do { s.run(1, [k]); n++; } while (n < 10 || rt.input.reads <= r); s.run(10); };
  return s;
}
// the word the question asks for, as the page reads it: bank 7's pointer at $C176
function word(rt) {
  const b7 = rt.mem.bank(7), p = b7[0x176] | b7[0x177] << 8;
  let w = '';
  for (let a = p; a >= 0xC000 && a < 0x10000 && b7[a - 0xC000] && w.length < 16; a++) w += String.fromCharCode(b7[a - 0xC000]);
  return w;
}

// the question, the word, the title and A
const s = make(), rt = s.rt;
s.run(150);
if (!s.asking) fail('no question 150 frames from the hand-over');
const w = word(rt);
if (!/^[A-Z]+$/.test(w)) fail('the question\'s word reads "' + w + '"');
else console.log('the question asks for ' + w);
for (const ch of w) s.tap(ch);
s.tap('ENTER');
s.run(100);
if (s.asking) fail('the question is still asked after the word');
s.tap('A');
s.run(150);
if (!s.passes.length || rt.M[SCREEN] < 5) fail('no play 150 frames after A: screen ' + rt.M[SCREEN] + ', ' + s.passes.length + ' passes');
else console.log('play reached at frame ' + s.f + ': screen ' + rt.M[SCREEN] + ', section ' + rt.M[SECTION]);

// the pace: the passes of the next 600 frames
if (!s.threw) {
  const p0 = s.passes.length;
  s.run(600);
  const ps = s.passes.slice(p0 - 1), per = (ps[ps.length - 1] - ps[0]) / (ps.length - 1) / CCPage.FRAME;
  if (!(per >= 8 && per <= 11)) fail('a pass takes ' + per.toFixed(2) + ' frames');
  console.log(ps.length - 1 + ' passes, ' + per.toFixed(2) + ' frames each');
}

// the pointer: the Sinclair stick's 7 (right) and 8 (down) move it
const at = () => [rt.M[PX], rt.M[PY]];
if (!s.threw) {
  const a = at(); s.run(40, ['7']); s.run(10); const b = at(); s.run(40, ['8']); s.run(10); const c = at();
  if (!(b[0] > a[0])) fail('7 held left the pointer across at ' + a[0] + ', then ' + b[0]);
  if (!(c[1] > b[1])) fail('8 held left the pointer down at ' + b[1] + ', then ' + c[1]);
  console.log('the pointer from ' + a + ' to ' + b + ' to ' + c);
  // to the first icon at the top left (16, 16), then 0, the stick's fire
  for (let n = 0; n < 400 && !s.threw; n++) {
    const [x, y] = at(), k = [];
    if (x > 18) k.push('6'); else if (x < 14) k.push('7');
    if (y > 18) k.push('9'); else if (y < 14) k.push('8');
    if (!k.length) break;
    s.run(1, k);
  }
  s.run(10);
  const scr = rt.M[SCREEN];
  s.tap('0'); s.run(30);
  console.log('a click at ' + at() + ': screen ' + scr + ' to ' + rt.M[SCREEN]);
  if (rt.M[SCREEN] === scr) fail('the click on the first icon left the screen at ' + scr);
}

// the screen shown has the view on it, the effects write to the AY, and the clock keeps to the frames
if (!s.threw) {
  const F = rt.lastFrame(), set = F ? F.screen.subarray(0, 6144).reduce((a, b) => a + (b ? 1 : 0), 0) : 0;
  if (set < 1000) fail('the screen shown has ' + set + ' bytes of picture set');
  const w1 = s.writes; s.run(100);
  if (s.writes === w1) fail('no writes to the AY in 100 frames of play');
  if (Math.abs(rt.t / CCPage.FRAME - (rt.shown + 1)) > 50) fail('the clock at frame ' + Math.round(rt.t / CCPage.FRAME) + ' with frame ' + rt.shown + ' shown');
  console.log(s.f + ' frames, ' + s.passes.length + ' passes, ' + s.writes + ' writes to the AY; ' + set + ' bytes of picture set');
}

// the options: O, 3 (the Kempston mouse), S starts the strategy game; the mouse moves the pointer
{
  const m = make(), r = m.rt;
  m.run(150);
  for (const ch of word(r)) m.tap(ch);
  m.tap('ENTER');
  const w0 = m.writes, i0 = r.input.reads;
  let n = 0;
  while (m.writes === w0 && n < 1500 && !m.threw) { m.run(1); n++; }
  if (m.writes === w0) fail('the title wrote nothing to the AY in 1,500 frames');
  else {
    const i1 = r.input.reads; m.run(100);
    console.log('the title\'s tune began ' + n + ' frames after the word; ' + (r.input.reads - i1) + ' interrupts in its first 100 frames');
    if (r.input.reads - i1 > 2) fail('the interrupts ran while the title\'s tune played');
  }
  m.tap('O'); m.run(30); m.tap('3'); m.run(30);
  if (r.M[CONTROLS] !== 2) fail('O and 3 chose controls ' + r.M[CONTROLS] + ', not the mouse (2)');
  m.tap('S'); m.run(200);
  if (r.M[SCREEN] < 5) fail('S on the options reached screen ' + r.M[SCREEN]);
  const a = [r.M[PX], r.M[PY]];
  for (let n = 0; n < 20; n++) { r.input.mouse.x = (r.input.mouse.x + 2) & 0x7F; r.input.mouse.y = (r.input.mouse.y - 2) & 255; m.run(1); }
  m.run(10);
  const b = [r.M[PX], r.M[PY]];
  if (!(b[0] > a[0] && b[1] > a[1])) fail('the mouse moved right and down, and the pointer from ' + a + ' to ' + b);
  else console.log('the mouse: the pointer from ' + a + ' to ' + b);
}

// two wrong words wipe the machine
{
  const m = make();
  m.run(150);
  for (let k = 0; k < 2 && !m.rt.wiped; k++) { for (const ch of 'ZZZ') m.tap(ch); m.tap('ENTER'); m.run(60); }
  if (!m.rt.wiped) fail('two wrong words did not reset the machine');
  else console.log('two wrong words: the machine resets');
}
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
