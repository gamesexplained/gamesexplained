'use strict';
// The Play tab as the page runs it, on a clean checkout: the page's own blocks (the port, the page's
// machine, the pacing) and the memory the page carries, with nothing from work/. The port's own
// tests (port/test) hold each routine and the whole program to the game's code from the loader's
// hand-over and 518 moments of play; this one holds the page that is published.
// 1. The port, as the page carries it, runs beside the game's own code (port/test/lockstep.js): the
//    game is the page's memory at the hand-over with its code put back from listing.json, on the
//    kit's 48K Spectrum with SkoolKit's ROM. From the hand-over: 1 at the options and 1,500
//    passes of the sessions' player; and the options' tape: a game saved, played on and loaded
//    back. Every byte of memory is the same at every pass.
// 2. The page's machine from the hand-over: 1 at the options starts the game at the Altar of the
//    Seal, whose name sounds the beeper; A turns the view and S turns it back; X walks the hero;
//    6 goes back to the options, 2 saves the game to the page's tape under a letter, and after a
//    walk back, 3 loads it and the hero is where the save found him. No frame throws and every
//    stretch has a cost.
// 3. The pace: the game and the page given the same keys as each pass begins, from the hand-over:
//    each pass starts within 2 % of the game's T-states from the first.
// Needs SkoolKit (its 48K ROM); with KIT_REQUIRE_TOOLS set, fails without it rather than skips.
//   node games/spectrum/tir-na-nog/test_play.js
const path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
const lib = require('./port/test/lib.js');
let ROM = null;
try { ROM = lib.rom(); } catch (e) { ROM = null; }
if (!ROM) {
  if (process.env.KIT_REQUIRE_TOOLS) { console.log('FAIL: the game runs on the 48K ROM SkoolKit carries, and SkoolKit is not installed'); process.exit(1); }
  console.log('SKIP: the game runs on the 48K ROM SkoolKit carries; install SkoolKit (kit/INSTALL.md)');
  process.exit(0);
}
globalThis.window = globalThis;                    // the page's scripts hand over on window
const PAGE = 'play.html', page = g.read(PAGE);
const blocks = [...page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)].map(m => m[1]);
for (const b of ['port/src/core.js', 'port/page/runtime.js']) if (!blocks.includes(b)) { console.log('FAIL: play.html has no ' + b); process.exit(1); }
for (const b of blocks) g.run(PAGE, b, b === 'port/page/runtime.js' ? 'TNPage' : b === 'port/src/core.js' ? 'TNPort' : 'TNGroups');
const { TNPage } = globalThis;
const cost = JSON.parse(/^window\.TN_COST = ([\s\S]*?);\n<\/script>/m.exec(page)[1]);
const data = JSON.parse(/<script type="application\/json" id="tn-data">([^<]*)<\/script>/.exec(page)[1]);
const lockstep = require('./port/test/lockstep.js');
const { player } = require('./port/test/sessions.js');
const { describe } = require(path.join(ROOT, 'kit/spectrum/lockstep.js'));
const PASS = 0xF507, FRAME = TNPage.FRAME;

let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };
const b64 = s => new Uint8Array(Buffer.from(s, 'base64'));

// the ROM the page carries is the whole one's, byte for byte
{
  let bad = 0;
  for (const r of data.rom) { const b = b64(r.bytes); for (let i = 0; i < b.length; i++) if (b[i] !== ROM[r.from + i]) bad++; }
  if (bad) fail('the page\'s ROM excerpt differs from the 48K ROM in ' + bad + ' bytes');
}

// ---- the game: the page's memory at the hand-over, with the listing's bytes put back
const L = g.listing();
function gameMachine() {
  const ram = new Uint8Array(0x10000);
  ram.set(b64(data.ram), data.from);
  let put = 0;
  for (let a = 0; a < 0x10000; a++) if (L.has[a]) { ram[a] = L.ram[a]; put++; }
  const r = data.regs;
  const m = new lib.TNMachine({ ram, rom: ROM, passAt: PASS,
    regs: { pc: r.pc, sp: r.sp, iy: r.iy, i: r.i, im: r.im, iff1: data.iff1, iff2: data.iff1 } });
  m.portOut(0xFE, data.border);
  return { m, put };
}

// ---- 1. the lockstep
{
  const { m, put } = gameMachine();
  const t0 = Date.now();
  const out = lockstep.run({ machine: m, passes: 1500, seed: 31, maxFrames: 3000 });
  const r = out.res;
  const where = 'the lockstep from the hand-over (' + put + ' bytes of the listing put back)';
  if (!r.ok) fail(where + ': ' + describe(r).split('\n').slice(0, 2).join(' '));
  else console.log(where + ': ' + r.passes + ' passes in ' + m.frames + ' frames, identical (' + Math.round((Date.now() - t0) / 1000) + ' s)');
}
{
  const { m } = gameMachine();
  const out = lockstep.run({ machine: m, scenario: 'handover', seed: 32 });
  const r = out.res;
  if (!r.ok) fail('the lockstep, the tape: ' + describe(r).split('\n').slice(0, 2).join(' '));
  else if (!out.steps) fail('the lockstep, the tape: the script stopped at step ' + out.stepAt + ' (' + out.log.join(', ') + ')');
  else console.log('the lockstep, the tape: ' + r.passes + ' passes, identical; ' + (m.tape.log.join(', ') || 'nothing saved'));
  if (!m.tape.log.length) fail('the lockstep, the tape: nothing was saved');
}

// ---- 2. the page's machine
{
  const tape = new lib.Tape();
  const rt = TNPage.create({ data, cost, tape });
  const at = { passes: 0, options: 0, beeps: 0 };
  rt.restore(data, P => (function* () {
    for (const y of P.program('entry')) { if (y && y.cp === PASS) at.passes++; if (y && y.cp === 0xF48E) at.options++; yield y; }
  })());
  rt.onBeep(() => at.beeps++);
  const M = rt.M, w = a => M[a] | M[a + 1] << 8;
  let f = 0;
  const run = (n, keys = []) => {
    rt.input.keys = new Set(keys);
    for (let i = 0; i < n; i++, f++) rt.runFrame();
  };
  const text = (row, col, n) => {          // the letters of the screen's character row, as pixels' rows' sums
    let s = 0;
    for (let c = col; c < col + n; c++) for (let line = 0; line < 8; line++) s += M[0x4000 + ((row & 0x18) << 8) + (line << 8) + ((row & 7) << 5) + c];
    return s;
  };
  try {
    run(50);
    if (at.options !== 1) fail('the page: the options were not reached from the hand-over');
    const optionsShown = text(5, 0, 32);
    run(4, ['1']); run(100);
    const p0 = at.passes, area = M[0xDFDD], cam = M[0xDFD2];
    if (!p0) fail('the page: 1 at the options started no pass');
    if (area !== 5) fail('the page: the game began in area ' + area + ', not 5 (the Altar of the Seal)');
    if (!at.beeps) fail('the page: the place\'s name was shown without the beeper');
    if (!optionsShown) fail('the page: the options screen is blank');
    run(6, ['A']); run(30);
    if (M[0xDFD2] === cam) fail('the page: A did not turn the view');
    run(6, ['S']); run(30);
    if (M[0xDFD2] !== cam) fail('the page: S did not turn the view back');
    const x0 = w(0xDFC3), y0 = w(0xDFC5);
    run(60, ['X']); run(20);
    if (!(Math.abs(w(0xDFC3) - x0) + Math.abs(w(0xDFC5) - y0))) fail('the page: X did not walk the hero');
    // 6, then 2 and V saves to the tape; walk back; 6, 3 and V loads it, and the hero is where he was
    const saved = { x: w(0xDFC3), y: w(0xDFC5), area: M[0xDFDD] };
    run(4, ['6']); run(40); run(3, ['2']); run(20); run(3, ['V']); run(20); run(3, ['ENTER']); run(200);
    if (!tape.log.length) fail('the page: 2 at the options saved nothing to the tape');
    run(3, ['1']); run(30); run(100, ['Z']); run(20);
    const walked = w(0xDFC3) !== saved.x || w(0xDFC5) !== saved.y;
    run(4, ['6']); run(40); run(3, ['3']); run(20); run(3, ['V']); run(150);
    const back = w(0xDFC3) === saved.x && w(0xDFC5) === saved.y && M[0xDFDD] === saved.area;
    if (!walked || !back) fail('the page: the load did not put the hero back where the save found him (' + JSON.stringify(saved) + ', now ' + w(0xDFC3) + ', ' + w(0xDFC5) + ', area ' + M[0xDFDD] + ')');
    run(3, ['1']); run(40);
    if (at.options < 3) fail('the page: the options were reached ' + at.options + ' times, not 3');
    console.log('the page: ' + f + ' frames, ' + at.passes + ' passes, the options ' + at.options + ' times, ' + at.beeps + ' edges of the beeper; ' + tape.log.join(', ') + ', loaded back');
  } catch (e) { fail('the page, frame ' + f + ': ' + e.message); }
  if (rt.missing.size) fail('the page: stretches with no cost: ' + [...rt.missing].join(' '));
}

// ---- 3. the pace
{
  const PASSES = 1500, seed = 33;
  const input = player(lib.makeRnd(seed)), input2 = player(lib.makeRnd(seed));
  const { m } = gameMachine();
  const gT = [];
  m.onPass = mm => { gT.push(mm.cpu.tstates); input(gT.length - 1, mm); return false; };
  for (let f = 0; gT.length < PASSES && f < PASSES * 8; f++) { if (f >= 50 && f < 54) m.press('1'); else if (f === 54) m.releaseAll(); m.runFrames(1); }
  const rt = TNPage.create({ data, cost, tape: new lib.Tape() });
  const keys = { press: k => rt.input.keys.add(k), release: k => rt.input.keys.delete(k), releaseAll: () => rt.input.keys.clear() };
  const pT = [];
  rt.restore(data, P => (function* () {
    for (const y of P.program('entry')) { if (y && y.cp === PASS) { pT.push(rt.t); input2(pT.length - 1, keys); } yield y; }
  })());
  for (let f = 0; pT.length < PASSES && f < PASSES * 8; f++) { if (f >= 50 && f < 54) rt.input.keys = new Set(['1']); else if (f === 54) rt.input.keys = new Set(); rt.runFrame(); }
  if (rt.missing.size) fail('the pace: stretches with no cost: ' + [...rt.missing].join(' '));
  const k = Math.min(gT.length, pT.length);
  if (k < PASSES) fail('the pace: ' + gT.length + ' passes on the game, ' + pT.length + ' on the page');
  else {
    let worst = 0;
    for (let i = 10; i < k; i++) { const e = ((pT[i] - pT[0]) - (gT[i] - gT[0])) / (gT[i] - gT[0]); if (Math.abs(e) > Math.abs(worst)) worst = e; }
    const sec = t => (t / FRAME / 50).toFixed(2) + ' s';
    const said = 'the pace: ' + k + ' passes, ' + sec(gT[k - 1] - gT[0]) + ' on the game, ' + sec(pT[k - 1] - pT[0]) + ' on the page; the furthest a pass starts from the game\'s, ' + (worst * 100).toFixed(2) + ' %';
    if (Math.abs(worst) > 0.02) fail(said); else console.log(said);
  }
}
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
