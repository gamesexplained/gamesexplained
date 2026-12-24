'use strict';
// The Play tab as the page runs it, on a clean checkout: the page's own blocks (the port, the page's
// machine and its pacing) run in node on the data the page carries, from the game's first
// instruction. The port's lockstep (port/test/lockstep.js) holds each pass of the main program to
// the game's code; this one holds the page that is published, beside the game's own code on the
// kit's C64 (kit/c64/machine.js, from listing.json), with nothing from work/:
// - left alone: the first screen, then the attract screen with its credits and Harry walking by
//   himself. Each change of the game's state (the game's mode, the screen, the view's row, Harry's
//   state, the score, the tune, the pause) the C64's, in the same order, within three frames and
//   one in 300 of those played;
// - a game started with F1 and played with a stick held as a player might, the same, and the C64's
//   passes of the main loop within a percent;
// - from three moments of that game, Harry sent back to a cross in another part of the cavern
//   (the last cross moved and Harry hit, so that the game's own float carries him there), 900
//   frames each with the same stick, the same;
// - the keys: F1 starts a game, RUN/STOP pauses and pauses no more, F1 again starts a new game;
// - in play, the band interrupt five times a frame;
// - the screen as the page draws it: from one drawing to the next the cavern stands still or moves
//   up to three lines up or down (the scroll, or the shake of a hard landing), never anything else,
//   but in a change of screen.
// - the page's own port (its blocks of play.html) in the lockstep with the game's code from the cold
//   start, every pass's memory and chips the same: a game played by the explorer, and one where
//   Harry is put into states play seldom reaches (port/test/lockstep.js);
// No frame throws, and the clock keeps to the frames, ahead of them by at most the start's.
//   node games/c64/pitfall-ii/test_play.js
const path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
globalThis.window = globalThis;                    // the page's scripts hand over on window
g.lib('c64'); g.lib('collide'); g.lib('sid');
const C64 = globalThis.C64;
const lib = require('./port/test/lib.js');         // first: it loads port/src, which the page's blocks then replace
const PAGE = 'play.html', page = g.read(PAGE);
const blocks = [...page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)].map(m => m[1]);
for (const b of ['port/src/core.js', 'port/page/runtime.js']) if (!blocks.includes(b)) { console.log('FAIL: play.html has no ' + b); process.exit(1); }
for (const b of blocks) g.run(PAGE, b, 'PFPort');
const { PFPage } = globalThis;
const cost = JSON.parse(/^window\.PF_COST = (.*);$/m.exec(page)[1]);
const data = JSON.parse(/<script type="application\/json" id="pf-data">([^<]*)<\/script>/.exec(page)[1]);
const { UP, DOWN, LEFT, RIGHT, FIRE } = lib;
const PFPort = globalThis.PFPort;                  // the page's port

let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };

// ---- beside the C64: the game's state as each frame begins, the page's from the frame it shows
// (its memory is ahead of it), each part's changes on their own
const PARTS = {
  mode: M => M[0x02], screen: M => M[0x4E], view: M => M[0x1D], state: M => M[0xA1] & 0x7F,
  score: M => (M[0x47] << 16 | M[0x46] << 8 | M[0x45]).toString(16), tune: M => M[0x70], pause: M => M[0x4B] >> 7, won: M => M[0x4C] >> 7,
};
// the clock runs ahead of the frame shown by at most the longest stretch: a new game's set-up,
// some two frames
const AHEAD = 4, LEAD = AHEAD + 1;
const SLACK = f => 3 + f / 300, HOW = 'three frames and one in 300 of those played';
// The input of each frame is chosen LEAD frames ahead, from the C64's state then, and each reads it
// as it stands when it reads it: the C64 the frame it is in, the page the frame its clock is in.
function beside(frames, input, o = {}) {
  const rt = PFPage.create({ data, cost });
  if (o.onPage) o.onPage(rt);
  const m = o.from ? lib.Machine.restore(o.from.state) : lib.boot();
  if (o.from) rt.restore(o.from.state, P => (function* () { for (;;) yield* P.main_loop(); })(), lib.PASS);
  const t0 = rt.t, chosen = [];
  const now = () => chosen[Math.max(0, Math.min(chosen.length - 1, Math.floor((rt.t - t0) / lib.FRAME)))] || {};
  Object.defineProperty(rt.input, 'joy', { get: () => 0x1F & ~(now().joy || 0), set() {} });
  Object.defineProperty(rt.input, 'keys', { get: () => new Set(now().keys || []), set() {} });
  const A = {}, B = {};
  for (const k of Object.keys(PARTS)) { A[k] = []; B[k] = []; }
  const note = (L, f, M) => {
    for (const [k, v] of Object.entries(PARTS)) { const x = v(M); if (!L[k].length || L[k][L[k].length - 1][1] !== x) L[k].push([f, x]); }
  };
  let pa = 0, pb = 0;
  const ml = rt.P.main_loop;
  rt.P.main_loop = function* (...a) { pa++; return yield* ml.apply(this, a); };
  m.onPass = () => { pb++; return false; };
  for (let f = 0; f < LEAD; f++) chosen.push(input(f, m));
  for (let f = 0; f < frames; f++) {
    chosen.push(input(f + LEAD, m));
    const { keys = [], joy = 0 } = chosen[f];
    m.keys = new Set(keys.map(k => lib.KEY[k]));
    m.joy1 = 0x1F & ~joy;
    // from frame 60, once both have run the cold start (memory before it is the loader's)
    if (f >= 60) note(B, f, m.ram);
    let F;
    try { F = rt.runFrame(); } catch (e) { fail((o.what || '') + ' frame ' + f + ': ' + e.message); break; }
    m.runCycles(lib.FRAME);
    if (F && f >= 60) note(A, f, F.mem);
    if (rt.t < rt.target || rt.t > rt.target + AHEAD * lib.FRAME) { fail((o.what || '') + ' frame ' + f + ': the clock at ' + rt.t + ', the frame\'s end at ' + rt.target); break; }
  }
  return { A, B, pa, pb, rt, m };
}
// each part's changes the same, in the same order, each within slack(frame) frames of the C64's
function sameEvents(what, A, B, slack, how) {
  let worst = 0, n = 0, where = '';
  for (const k of Object.keys(A)) {
    const a = A[k], b = B[k];
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      const say = x => (x ? JSON.stringify(x[1]) + ' at frame ' + x[0] : 'none');
      if (!a[i] || !b[i] || a[i][1] !== b[i][1]) { fail(what + ': ' + k + ', change ' + i + ': on the page ' + say(a[i]) + ', on the C64 ' + say(b[i])); return; }
      const off = Math.abs(a[i][0] - b[i][0]) - slack(b[i][0]);
      if (off > worst) { worst = off; where = k + ' ' + JSON.stringify(b[i][1]) + ' at the C64\'s frame ' + b[i][0] + ', ' + Math.abs(a[i][0] - b[i][0]) + ' frames from it'; }
    }
    n += a.length;
  }
  if (worst > 0) fail(what + ': a change further from the C64\'s than it may be (' + where + ')');
  else console.log(what + ': ' + n + ' changes of state, each on the C64\'s frame' + (n > 1 ? 's' : '') + ' within ' + how);
}
const passesClose = (what, pa, pb) => {
  const d = (pa - pb) / pb;
  if (Math.abs(d) > 0.01) fail(what + ': passes of the main loop: ' + pa + ' on the page, ' + pb + ' on the C64');
  else console.log(what + ': ' + pa + ' passes of the main loop on the page, ' + pb + ' on the C64');
};

{
  // the first screen, and after 2,048 frames the attract screen, where Harry walks by himself
  const r = beside(3200, () => ({}), { what: 'left alone' });
  if (!r.A.mode.some(([, v]) => v === 0xC0)) fail('left alone: no attract screen in 3,200 frames');
  sameEvents('left alone: the first screen, then the attract screen', r.A, r.B, SLACK, HOW);
}

// a player: F1 at the start, then a stick that walks left and right, climbs, and jumps now and then
const stick = f => {
  const p = f % 1100;
  return (p < 260 ? RIGHT : p < 300 ? 0 : p < 520 ? LEFT : p < 600 ? DOWN : p < 700 ? UP : p < 900 ? RIGHT : LEFT) | (f % 53 < 2 ? FIRE : 0);
};
const player = f => (f >= 100 && f < 106 ? { keys: ['F1'] } : { joy: f > 140 ? stick(f) : 0 });
{
  const r = beside(2500, player, { what: 'a game' });
  if (!r.A.mode.some(([, v]) => v === 0x80)) fail('a game: F1 did not start a game');
  sameEvents('a game started with F1, 2,500 frames', r.A, r.B, SLACK, HOW);
  passesClose('a game', r.pa, r.pb);
}
{
  // moments of a game, saved at the main loop's head; at each, Harry sent to a cross elsewhere in the
  // cavern as the game's float takes him (port/test/lockstep.js's explorer does the same)
  const m = lib.boot();
  let pa = 0, pb = 0;
  for (let f = 0; f < 200; f++) { m.keys = new Set(f >= 100 && f < 106 ? [lib.KEY.F1] : []); m.joy1 = 0x1F; m.runCycles(lib.FRAME); }
  const places = [[13, 0], [26, 5], [7, 3]];
  for (let k = 0; k < places.length; k++) {
    for (let f = 0; f < 700; f++) { m.joy1 = 0x1F & ~stick(f + 700 * k); m.runCycles(lib.FRAME); }
    lib.stopAt(m, lib.PASS);
    const [row, col] = places[k];
    m.ram[0x4F] = col; m.ram[0x1B] = 3 + row; m.ram[0xA1] = 0x98;
    const from = { state: m.save() };
    const r = beside(900, f => ({ joy: f > 700 ? stick(f) : 0 }), { from, what: 'moment ' + k });
    sameEvents('a game from frame ' + (200 + 700 * (k + 1)) + ', sent to the cross at row ' + row + ', column ' + col + ', 900 frames', r.A, r.B, () => 3, 'three frames');
    pa += r.pa; pb += r.pb;
  }
  passesClose('moments of a game', pa, pb);
}
{
  // the keys: F1 starts, RUN/STOP pauses, RUN/STOP again goes on, F1 starts a new game
  const keys = f => {
    if (f >= 100 && f < 106) return { keys: ['F1'] };
    if (f >= 400 && f < 406) return { keys: ['STOP'] };
    if (f >= 700 && f < 706) return { keys: ['STOP'] };
    if (f >= 1000 && f < 1006) return { keys: ['F1'] };
    return { joy: f > 150 && f < 380 ? RIGHT : f > 800 && f < 980 ? LEFT : 0 };
  };
  // the frames on which the page's game ran init_vars with a new game's 47 start values (F1)
  const news = [];
  const r = beside(1300, keys, { what: 'keys', onPage: rt => {
    const iv = rt.P.init_vars;
    rt.P.init_vars = function (x) { if (x === 0x2E) news.push(rt.frame); return iv.apply(this, arguments); };
  } });
  if (!r.A.mode.some(([f, v]) => f > 100 && v === 0x80)) fail('keys: F1 did not start a game');
  if (!r.A.pause.find(([f, v]) => f > 400 && v === 1)) fail('keys: RUN/STOP did not pause');
  if (!r.A.pause.find(([f, v]) => f > 700 && v === 0)) fail('keys: RUN/STOP did not go on');
  if (!news.some(f => f > 1000)) fail('keys: F1 in play did not start a new game (new games at frames ' + news.join(', ') + ')');
  sameEvents('keys: F1, RUN/STOP twice, F1', r.A, r.B, () => 3, 'three frames');
}
{
  // the band interrupt in play: five a frame
  const rt = PFPage.create({ data, cost });
  let n = 0;
  const irq = rt.P.irq_band;
  rt.P.irq_band = function () { n++; return irq.apply(this, arguments); };
  for (let f = 0; f < 300; f++) { rt.input.keys = new Set(f >= 100 && f < 106 ? ['F1'] : []); rt.runFrame(); }
  n = 0;
  for (let f = 0; f < 300; f++) rt.runFrame();
  if (n !== 1500) fail('interrupts: ' + n + ' in 300 frames of play, 1,500 expected');
  else console.log('interrupts: five a frame in play, 1,500 in 300 frames');
}
{
  // the screen as drawn: the cavern's characters (sprites left out by comparing the text screen's
  // pixels only where no sprite is drawn is not possible from the picture, so the rows are matched
  // by their share of equal pixels): from one drawing to the next it stands still, moves one or two
  // lines up or down, or changes as a whole on a change of screen
  const rt = PFPage.create({ data, cost });
  const keep = {};
  let prev = null, prevCol = -1, compared = 0, wrong = 0, why = '', moved = 0, changes = 0;
  for (let f = 0; f < 2400; f++) {
    rt.input.keys = new Set(f >= 100 && f < 106 ? ['F1'] : []);
    rt.input.joy = 0x1F & ~(f > 140 ? stick(f) : 0);
    if (f > 140 && f % 400 === 399 && !rt.M[0x51] && (rt.M[0xA1] & 0x7F) !== 0x18) { rt.M[0x4F] = (f / 400) & 7; rt.M[0x1B] = 3 + ((f / 37) % 26 | 0); rt.M[0xA1] = 0x98; }
    const F = rt.runFrame();
    if (!F || f < 160) continue;
    const r = C64.renderFrame(Object.assign({}, F, { keep }));
    // the cavern between the score at the top and the logo at the bottom: lines 90-220 of the
    // picture, columns 32-352
    const rows = [];
    for (let y = 90; y < 220; y++) rows.push(r.px.subarray(y * r.w + 32, y * r.w + 352).slice());
    // a change of screen (phases 1 to 4, and the new column shown) is a new picture: not compared
    const col = F.mem[0x4E], changing = F.mem[0x51] !== 0 || col !== prevCol;
    prevCol = col;
    if (changing) { changes++; prev = rows; continue; }
    if (prev) {
      let best = 0, bestErr = Infinity;
      for (let d = -3; d <= 3; d++) {
        let e = 0;
        for (let i = 3; i < rows.length - 3; i++) for (let x = 0; x < 320; x++) if (rows[i][x] !== prev[i + d][x]) e++;
        if (e < bestErr) { bestErr = e; best = d; }
      }
      const share = bestErr / ((rows.length - 6) * 320);
      compared++;
      if (best) moved++;
      // sprites, the river's animation and a row drawn in at the edge leave a small share unequal
      if (share > 0.08) { wrong++; if (!why) why = 'frame ' + f + ': best shift ' + best + ' lines, ' + (share * 100).toFixed(1) + '% of pixels unequal'; }
    }
    prev = rows;
  }
  if (wrong) fail('the screen: ' + wrong + ' of ' + compared + ' drawings neither still, nor scrolled by up to three lines, nor new (' + why + ')');
  else console.log('the screen: ' + compared + ' drawings, ' + moved + ' of them scrolled, each still or scrolled by up to three lines; ' + changes + ' in changes of screen left out');
}
{
  const { run } = require('./port/test/lockstep.js');
  const { describe } = require(path.join(ROOT, 'kit/c64/lockstep.js'));
  for (const session of ['cold', 'states']) {
    const out = run({ session, passes: 1500, seed: 1, PF: PFPort });
    if (!out.res.ok) fail('the page\'s port in lockstep, ' + session + ': ' + describe(out.res));
    else console.log('the page\'s port in lockstep, ' + session + ': ' + describe(out.res));
  }
}
if (fails) { console.log(fails + ' failed'); process.exit(1); }
console.log('test_play: all passed');
