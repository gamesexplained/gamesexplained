'use strict';
// The Play tab as the page runs it, on a clean checkout: the page's own blocks (the port, the page's
// machine and its pacing) run in node on the memory the page carries, from the game's first
// instruction. The port's lockstep (port/test/lockstep.js) holds each pass of the main program to
// the game's code; this one holds the page that is published, beside the game's own code on the
// kit's C64 (kit/c64/machine.js, from listing.json), with nothing from work/:
// - left alone: the title, its tune, the attract mode's levels and the title again. Each change of
//   the game's state (the interrupt's handler, the level, the score, the lives, the pause flag, the
//   flight's direction) the C64's, in the same order, within three frames and one in 300 of those
//   played;
// - a game started with fire and played with a stick held as a player might, the same, and the
//   C64's passes of the main loop within a percent;
// - from three moments of that game, 600 frames each with the same stick, the same;
// - the game with the twigs and nest put back (the switch), the same, until the rival pigeon has
//   knocked off the twig the pigeon picked up;
// - the keys: 5 on the title starts at level 5, S pauses and E goes on, RESTORE brings back the
//   title;
// - in play, the raster's six interrupts once each a frame;
// - the landscape as the page draws it: from one drawing to the next it stands still or moves the
//   way the pigeon flies, at most the eight pixels of the top speed, never a character back.
// No frame throws, and the clock keeps to the frames, ahead of them by at most the start's five.
//   node games/c64/potty-pigeon/test_play.js
const path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
globalThis.window = globalThis;                    // the page's scripts hand over on window
g.lib('c64'); g.lib('collide');
const C64 = globalThis.C64;
const PAGE = 'play.html', page = g.read(PAGE);
const blocks = [...page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)].map(m => m[1]);
for (const b of ['port/src/core.js', 'port/page/runtime.js']) if (!blocks.includes(b)) { console.log('FAIL: play.html has no ' + b); process.exit(1); }
for (const b of blocks) g.run(PAGE, b, 'PPPort');
const { PPPage } = globalThis;
const cost = JSON.parse(/^window\.PP_COST = (.*);$/m.exec(page)[1]);
const data = JSON.parse(/<script type="application\/json" id="pp-data">([^<]*)<\/script>/.exec(page)[1]);
const lib = require('./port/test/lib.js');
const { repair, RING } = require('./port/test/lockstep.js');

let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };
const UP = 1, DOWN = 2, LEFT = 4, RIGHT = 8, FIRE = 16;

// ---- beside the C64: the game's state as each frame begins, the page's from the frame it shows
// (its memory is ahead of it), each part's changes on their own
const PARTS = {
  handler: M => M[0x0315], level: M => M[0x562C], lives: M => M[0x0415], pause: M => M[0x0800],
  score: M => String.fromCharCode(...M.subarray(0x0407, 0x040D)), direction: M => M[0x17BB], twig: M => M[0x5624],
};
// The input of each frame is chosen LEAD frames ahead, from the C64's state then, and each reads it
// as it stands when it reads it: the C64 the frame it is in, the page the frame its clock is in, as
// a page in the browser reads the keys as they are when it reads them. The page's clock runs ahead
// of the frame it shows by up to a stretch (AHEAD), so the input of the frames it runs into is
// already chosen.
function beside(frames, input, o = {}) {
  const rt = PPPage.create({ data, cost, repaired: !!o.repaired });
  const m = o.from ? lib.Machine.restore(o.from.state) : lib.boot();
  lib.hook(m);
  Object.assign(m.hooks, RING);                      // RESTORE's empty stack, one place round (port/test/lockstep.js)
  if (o.repaired && !o.from) repair(m.ram);
  if (o.from) rt.restore(o.from.state, P => P.main({ at: o.from.at }), o.from.at);
  // the frames counted from where both start, a saved moment's mid-frame too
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
  // RESTORE: the page takes its NMI between two stretches, the C64 here at the start of its next
  // pass, through the KERNAL's entry to the game's handler once start_play_interrupt has set it
  let nmi = false;
  m.onPass = mm => {
    pb++;
    if (nmi) { nmi = false; if (mm.ram[0x0318] === 0x85 && mm.ram[0x0319] === 0x13) mm.take(0xFFFA); }
    return false;
  };
  for (let f = 0; f < LEAD; f++) chosen.push(input(f, m));
  for (let f = 0; f < frames; f++) {
    chosen.push(input(f + LEAD, m));
    const { keys = [], joy = 0, restore = false } = chosen[f];
    m.keys = new Set(keys.map(k => lib.KEY[k]));
    m.joy = 0x1F & ~joy;
    if (restore) { rt.restoreKey(); nmi = true; }
    note(B, f, m.ram);
    let F;
    try { F = rt.runFrame(); } catch (e) { fail((o.what || '') + ' frame ' + f + ': ' + e.message); break; }
    m.runCycles(lib.FRAME);
    if (F) note(A, f, F.mem);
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
      const o = Math.abs(a[i][0] - b[i][0]) - slack(b[i][0]);
      if (o > worst) { worst = o; where = k + ' ' + JSON.stringify(b[i][1]) + ' at the C64\'s frame ' + b[i][0] + ', ' + Math.abs(a[i][0] - b[i][0]) + ' frames from it'; }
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
// the clock runs ahead of the frame shown by at most the longest stretch: the start's, some five
// frames, in which the game draws the landscape and the panel
const AHEAD = 6, LEAD = AHEAD + 1;
const SLACK = f => 3 + f / 300, HOW = 'three frames and one in 300 of those played';

{
  // the title's tune runs some 2,500 frames before the attract mode, which shows each level in turn
  const r = beside(6000, () => ({}), { what: 'left alone' });
  if (!r.A.level.some(([, v]) => v >= 3)) fail('left alone: the attract mode did not reach level 3 in 6,000 frames');
  sameEvents('left alone: the title, the attract mode, the title', r.A, r.B, SLACK, HOW);
}

// a player: on the title and the game over, fire held for ten frames in sixty; in play, a stick
// flying left and right at different speeds, up and down, and dropping now and then
const MENU = m => m.ram[0x0315] === 0x5F || m.ram[0x0315] === 0xCD;
const stick = f => {
  const p = f % 900;
  return (p < 200 ? LEFT : p < 260 ? 0 : p < 500 ? RIGHT : p < 520 ? LEFT : 0) | (f % 300 < 60 ? UP : f % 300 < 130 ? DOWN : 0) | (f % 37 < 3 ? FIRE : 0);
};
const player = (f, m) => ({ joy: MENU(m) ? (f % 60 < 10 ? FIRE : 0) : stick(f) });
{
  const r = beside(1500, player, { what: 'a game' });
  if (!r.A.lives.some(([, v]) => v === 0x31)) fail('a game: no life lost in 1,500 frames');
  sameEvents('a game started with fire, 1,500 frames', r.A, r.B, SLACK, HOW);
  passesClose('a game', r.pa, r.pb);
}
{
  // moments of a game, saved at the main loop's head every 1,000 frames; from each both play on
  const m = lib.boot();
  let pa = 0, pb = 0;
  for (let f = 0; f < 200; f++) { m.joy = 0x1F & ~(f > 120 && f < 124 ? FIRE : 0); m.runCycles(lib.FRAME); }
  for (let k = 0; k < 3; k++) {
    for (let f = 0; f < 1000; f++) { m.joy = 0x1F & ~player(f + 1000 * k, m).joy; m.runCycles(lib.FRAME); }
    lib.stopAt(m, lib.PASS);
    const from = { state: m.save(), at: lib.PASS };
    const r = beside(600, (f, mm) => player(f + 1000 * (k + 1), mm), { from, what: 'moment ' + k });
    sameEvents('a game from frame ' + (1200 + k * 1000) + ', 600 frames', r.A, r.B, () => 3, 'three frames');
    pa += r.pa; pb += r.pb;
  }
  passesClose('moments of a game', pa, pb);
}
{
  // the twigs and nest put back: with no twig the pigeon flies low over the road, where the twigs
  // lie; with one it climbs. Compared until the rival pigeon knocks the first twig off and 30
  // frames more: whether a twig is taken turns on two lines of height, so a pass a frame later,
  // which the pacing allows, sends the two games apart once the pigeon goes down for the next
  const low = (f, m) => {
    if (MENU(m)) return { joy: f % 60 < 10 ? FIRE : 0 };
    return { joy: (m.ram[0x5624] ? UP : m.vic[1] < 0xD0 ? DOWN : 0) | (f % 700 < 350 ? LEFT : RIGHT) };
  };
  const r = beside(1500, low, { repaired: true, what: 'twigs and nest' });
  const off = r.B.twig.find(([f, v], i) => v === 0 && i > 1 && r.B.twig[i - 1][1] === 1);
  if (!off) fail('twigs and nest: no twig picked up and knocked off in 1,500 frames (' + JSON.stringify(r.B.twig) + ')');
  else {
    const upTo = (L, n) => Object.fromEntries(Object.entries(L).map(([k, v]) => [k, v.filter(([f]) => f <= n)]));
    const end = off[0] + 30;
    sameEvents('twigs and nest, ' + end + ' frames, to a twig knocked off by the rival', upTo(r.A, end + SLACK(end)), upTo(r.B, end), SLACK, HOW);
  }
}
{
  // the keys: 5 on the title, S and E in play, then RESTORE
  const keys = f => {
    if (f >= 100 && f < 106) return { keys: ['5'] };
    if (f >= 600 && f < 606) return { keys: ['S'] };
    if (f >= 800 && f < 806) return { keys: ['E'] };
    return { joy: f > 900 && f < 1100 ? LEFT : 0, restore: f === 1200 };
  };
  const r = beside(1500, keys, { what: 'keys' });
  const lv = r.A.level.find(([f]) => f > 100), pz = r.A.pause.find(([f, v]) => f > 600 && v === 0);
  const back = r.A.handler.find(([f, v]) => f > 1200 && v === 0x5F);
  if (!lv || lv[1] !== 5) fail('keys: 5 on the title did not start level 5 (' + JSON.stringify(r.A.level) + ')');
  if (!pz) fail('keys: S did not pause');
  if (!r.A.pause.find(([f, v]) => f > 800 && v === 1)) fail('keys: E did not go on');
  if (!back) fail('keys: RESTORE did not bring back the title');
  sameEvents('keys: 5 on the title, S, E, RESTORE', r.A, r.B, () => 3, 'three frames');
}
{
  // the interrupts in play: six bands a frame
  const rt = PPPage.create({ data, cost });
  let n = 0;
  const irq = rt.P.irq_play;
  rt.P.irq_play = function () { n++; return irq.apply(this, arguments); };
  for (let f = 0; f < 400; f++) { rt.input.joy = 0x1F & ~(f > 100 && f < 104 ? FIRE : 0); rt.runFrame(); }
  n = 0;
  for (let f = 0; f < 300; f++) rt.runFrame();
  if (n !== 1800) fail('interrupts: ' + n + ' in 300 frames of play, 1,800 expected');
  else console.log('interrupts: six a frame in play, 1,800 in 300 frames');
}
{
  // the landscape as drawn: lines 150-190, the houses and trees above the road
  const rt = PPPage.create({ data, cost });
  const keep = {};
  let prev = null, dir = 0, compared = 0, wrong = 0, why = '';
  for (let f = 0; f < 1700; f++) {
    rt.input.joy = 0x1F & ~(f > 100 && f < 104 ? FIRE : f > 300 && f < 1000 ? LEFT : f >= 1000 ? RIGHT : 0);
    const F = rt.runFrame();
    if (!F || f < 320) continue;
    const r = C64.renderFrame(Object.assign({}, F, { lines: 312, cycles: 63, keep }));
    const rows = [];
    for (let y = 150 - 16 + 0; y < 190 - 16; y++) rows.push(r.px.subarray(y * r.w + 40, y * r.w + 344).slice());
    if (prev) {
      let best = 0, bestErr = Infinity;
      for (let d = -12; d <= 12; d++) {
        let e = 0;
        for (let i = 0; i < rows.length; i++) for (let x = 16; x < 288; x++) if (rows[i][x] !== prev[i][x - d]) e++;
        if (e < bestErr) { bestErr = e; best = d; }
      }
      const d = F.mem[0x17BB];
      // the landscape moves right while the pigeon flies left (direction 1), left while it flies right
      const ok = best === 0 || (d === 1 && best > 0 && best <= 8) || (d === 2 && best < 0 && best >= -8);
      compared++;
      if (!ok) { wrong++; if (!why) why = 'frame ' + f + ': moved ' + best + ' pixels, direction ' + d; }
    }
    prev = rows;
  }
  if (wrong) fail('the landscape: ' + wrong + ' of ' + compared + ' drawings moved the wrong way or too far (' + why + ')');
  else console.log('the landscape: ' + compared + ' drawings, each still or moved the way the pigeon flies');
}
if (fails) { console.log(fails + ' failed'); process.exit(1); }
console.log('test_play: all passed');
