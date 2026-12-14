'use strict';
// The Play tab as the page runs it, on a clean checkout: the page's own blocks (the port, the page's
// machine, the pacing) and the memory the page carries, with nothing from work/. The port's own
// tests (port/test) hold each routine and the whole program to the game's code from a
// contributor's snapshot and tape; this one holds the page that is published.
// 1. The port, as the page carries it, runs beside the game's own code (port/test/lockstep.js): the
//    game is the page's memory at the engine's first instruction with its code put back from the
//    engine's listing, on the kit's Spectrum with SkoolKit's ROMs, and the typist plays: the
//    opening on the 48K; on the 128K SCRIPT, whose first character waits for a printer until
//    BREAK; and a position saved to tape and the other parts loaded, on the 128K, with its wrong
//    file name and BREAK. Every byte of memory is the same at every turn of the main loop.
// 2. The page's machine plays the same games, given each key the game took, in the game's order,
//    after as long a wait: it reaches every turn the game did, and its clock keeps the game's pace:
//    each turn's start within 15 % of the game's T-states from the first (port/cost.json measures
//    each routine's own T-states on the game's code, port/scripts/profile.js; the page runs ahead
//    most in the turn that opens the icons and in SCRIPT's wait for a printer).
// 3. The page's own keys from the engine's first instruction: the title answered, LOOK typed, the
//    key click heard and the reply on the screen.
// 4. The solution on the page (its walkthrough, mf-walk, typed by port/page/walk.js as the page types
//    it) plays all four parts on the page's machine and reaches THE END; and each stage, played
//    after the stages before it at once, as the page's button plays it, types every line it has.
// Needs SkoolKit (its ROMs); with KIT_REQUIRE_TOOLS set, fails without it rather than skips.
//   node games/spectrum/mindfighter/test_play.js
const path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
const wl = require('./port/test/wl.js');
if (!wl.haveRoms()) {
  if (process.env.KIT_REQUIRE_TOOLS) { console.log('FAIL: the game runs on the ROMs SkoolKit carries, and SkoolKit is not installed'); process.exit(1); }
  console.log('SKIP: the game runs on the ROMs SkoolKit carries; install SkoolKit (kit/INSTALL.md)');
  process.exit(0);
}
globalThis.window = globalThis;                    // the page's scripts hand over on window
const PAGE = 'play.html', page = g.read(PAGE);
const blocks = [...page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)].map(m => m[1]);
for (const b of ['port/src/core.js', 'port/page/runtime.js']) if (!blocks.includes(b)) { console.log('FAIL: play.html has no ' + b); process.exit(1); }
for (const b of ['port/page/walk.js']) if (!blocks.includes(b)) { console.log('FAIL: play.html has no ' + b); process.exit(1); }
for (const b of blocks) g.run(PAGE, b, b === 'port/page/runtime.js' ? 'MFPage' : b === 'port/page/walk.js' ? 'MFWalk' : 'MFGroups');
const { MFPage, MFPort, MFWalk } = globalThis;
const cost = JSON.parse(/^window\.MF_COST = ([\s\S]*?);$/m.exec(page)[1]);
const romEx = JSON.parse(/^window\.MF_ROM = ([\s\S]*?);$/m.exec(page)[1]);
const data = JSON.parse(/<script type="application\/json" id="mf-data">([^<]*)<\/script>/.exec(page)[1]);
const M = require('./port/test/machine.js');
const L = require('./port/test/lockstep.js');
const { describe } = require(path.join(ROOT, 'kit/spectrum/lockstep.js'));

let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };
const PASS = 0x6E9F;

// the ROM the page carries holds what the port reads of the whole one, byte for byte
{
  const whole = wl.rom128().subarray(0x4000), ex = MFPort.romFrom(romEx);
  let bad = 0;
  for (const part of romEx.parts) for (let i = 0; i < part.hex.length / 2; i++) if (ex[part.from + i] !== whole[part.from + i]) bad++;
  if (bad) fail('the page\'s ROM excerpt differs from SkoolKit\'s 128-1.rom in ' + bad + ' bytes');
}

// --- 1 and 2
function session(name, model, script) {
  const t0 = Date.now();
  const tape = new M.Tape(M.cleanFiles(data));
  const machine = M.makeClean({ model, data, tape });
  const keys = [], passes = [], taken = [];
  let gameT = 0, waitFrom = 0;
  // each key the game takes (at $816F, the wait's end): its code (LAST_K) and the frames it waited
  // for it (from WAIT_KEY's $813B or WAIT_KEY_TIMED's $8144). The lockstep runs stretches of the
  // game again from a copy of the machine, so a moment is counted once, by its T-state.
  let seen = -1;
  const hook = (a, f) => { const prev = machine.hooks[a]; machine.hooks[a] = m => { f(m); if (prev) return prev(m); }; };
  const watchGame = () => {
    hook(0x813B, m => { waitFrom = m.frames; }); hook(0x8144, m => { waitFrom = m.frames; });
    hook(0x816F, m => { if (m.cpu.tstates <= seen) return; seen = m.cpu.tstates; taken.push({ code: m.ram[0x5C08], wait: m.frames - waitFrom }); });
  };
  const out = L.run({ model, machine, tape, MF: MFPort, lines: L.script(script), craft: true, maxFrames: 4000, keyLog: keys, onLockstep: watchGame,
    timing: s => { gameT += s.tstates + s.irqTstates; if (s.to === PASS) passes.push({ T: gameT, frame: machine.frames }); } });
  const r = out.res;
  if (!r.ok) { fail(name + ': the port and the game parted: ' + describe(r).split('\n').slice(0, 2).join(' ')); return; }
  console.log(name + ': ' + r.passes + ' turns beside the game, identical (' + Math.round((Date.now() - t0) / 1000) + ' s; ' + keys.length + ' keys, BREAK ' + (out.typist.breaks || 0) + ')');

  // the page's machine, the same keys on the same frames, the saves the session made on its cassette
  const saves = {};
  for (const [n, s] of Object.entries(tape.saves)) saves[n] = { header: s.header, bytes: s.bytes };
  const rt = MFPage.create({ data, rom: MFPort.romFrom(romEx), cost, model, tape: { find: n => saves[n] || null, save: (n, h, b) => { saves[n] = { header: h, bytes: b }; } } });
  const at = [];
  let beeps = 0;
  rt.onBeep(() => beeps++);
  rt.onCheckpoint((cp, t) => { if (cp === PASS) at.push(t); });
  // The page is given each key the game took, in the game's order: when it waits for a key
  // (WAIT_KEY, WAIT_KEY_TIMED) and has waited as many frames as the game did, the key is put where
  // the ROM's keyboard routine puts a new one (LAST_K, and FLAGS bit 5), so that the two take the
  // same path and their clocks can be compared turn by turn. (Typed on the page's keyboard, a key
  // held while the page pays a long stretch at once is seen again by the ROM's repeat, and the two
  // games part; the page's own keys are section 3.) BREAK, which the game reads from the keyboard
  // and never takes as a key, is pressed as the game's typist pressed it: when the tape has been
  // searched for a file it lacks for 50 frames, or the 128 has waited 50 for a printer.
  const where = { wait: 0, printer: 0, from: 0 };
  let next = 0, wrapped = null;
  function watch() {
    if (wrapped === rt.P) return;
    wrapped = rt.P;
    const inside = (name, key, isWait) => {
      const f = rt.P[name];
      rt.P[name] = function* (...a) {
        if (isWait) where.from = rt.frame;
        where[key]++;
        let r;
        try { r = yield* f.apply(this, a); return r; } finally { where[key]--; if (isWait && (typeof r === 'number' || (r && r.key))) next++; }
      };
    };
    inside('WAIT_KEY', 'wait', true); inside('WAIT_KEY_TIMED', 'wait', true); inside('RS232_SEND', 'printer');
  }
  const limit = (passes.length ? passes[passes.length - 1].frame : 0) * 2 + 500;
  let hold = 0, tapeFor = 0, printFor = 0;
  try {
    for (let f = 0; f < limit && at.length < passes.length; f++) {
      watch();
      rt.runFrame();
      watch();
      if (hold > 0) { if (--hold === 0) rt.input.keys = new Set(); continue; }
      tapeFor = rt.searching ? tapeFor + 1 : 0;
      if (tapeFor > 50) { rt.input.keys = new Set(['SPACE']); hold = 4; tapeFor = 0; continue; }
      printFor = where.printer ? printFor + 1 : 0;
      if (printFor > 50) { rt.input.keys = new Set(['CAPS', 'SPACE']); hold = 4; printFor = 0; continue; }
      const k = taken[next];
      if (where.wait && k && !(rt.M[0x5C3B] & 0x20) && rt.frame - where.from >= k.wait) { rt.M[0x5C08] = k.code; rt.M[0x5C3B] |= 0x20; }
    }
  } catch (e) { fail(name + ': the page\'s machine threw: ' + e.message); return; }
  if (at.length < passes.length) { fail(name + ': the page reached ' + at.length + ' turns of the game\'s ' + passes.length); return; }
  if (rt.missing.size) fail(name + ': stretches with no cost: ' + [...rt.missing].join(' '));
  if (!beeps) fail(name + ': the key click never sounded');
  const errs = [];
  for (let i = 1; i < passes.length; i++) errs.push((at[i] - at[0] - (passes[i].T - passes[0].T)) / (passes[i].T - passes[0].T));
  const worst = errs.reduce((w, e) => Math.abs(e) > Math.abs(w) ? e : w, 0);
  const msg = name + ': the page\'s turns start where the game\'s do, the furthest ' + (worst * 100).toFixed(2) + ' % and the last ' +
    (errs.length ? (errs[errs.length - 1] * 100).toFixed(2) : '0') + ' % of the T-states from the first';
  if (Math.abs(worst) > 0.15) fail(msg); else console.log(msg);
}
session('the opening, 48K', 48, 'opening');
session('SCRIPT and its wait for a printer, 128K', 128, 'script');
session('a position saved and the four parts loaded, 128K', 128, 'tape');

// --- 3. the page's own keys
{
  const rt = MFPage.create({ data, rom: MFPort.romFrom(romEx), cost, model: 128 });
  let beeps = 0;
  rt.onBeep(() => beeps++);
  const run = (n, k = []) => { rt.input.keys = new Set(k); for (let i = 0; i < n; i++) rt.runFrame(); };
  const text = () => { let s = 0; for (let a = 0x4800; a < 0x5000; a++) s += rt.M[a] ? 1 : 0; return s; };
  run(400);
  run(5, ['SPACE']); run(200);
  const before = text();
  for (const k of 'LOOK') { run(4, [k]); run(8); }
  run(4, ['ENTER']); run(300);
  if (rt.missing.size) fail('the page\'s keys: stretches with no cost: ' + [...rt.missing].join(' '));
  if (!beeps) fail('the page\'s keys: no key click');
  if (text() === before) fail('the page\'s keys: LOOK changed nothing on the screen');
  else console.log('the page\'s keys: the title answered, LOOK typed with ' + beeps + ' edges of the key click, and the reply on the screen');
}

// --- 4. the solution
{
  const walk = JSON.parse(/<script type="application\/json" id="mf-walk">([^]*?)<\/script>/.exec(page)[1]);
  const t0 = Date.now();
  const rt = MFPage.create({ data, rom: MFPort.romFrom(romEx), cost, model: 128 });
  MFWalk.attach(rt);
  // each stage typed at the page's pace after the stages before it typed at once, on one machine:
  // the same keys the page's buttons give, one stage after another
  let f = 0, ok = true;
  const PACE = /const PACE = (\{[^}]*\});/.exec(page);
  const pace = PACE ? Function('return ' + PACE[1])() : null;
  if (!pace) fail('the solution: play.html sets no PACE for the typist');
  for (let i = 0; i < walk.length && ok; i++) {
    const w = MFWalk.create(rt, MFWalk.groupsOf(walk, i, i + 1), i === walk.length - 1 ? pace : null);
    const lines = new Set();
    for (; f < 200000; f++) {
      rt.runFrame();
      if (!w.frame()) break;
      if (w.now) lines.add(w.now.k + '.' + w.now.j);
      if (rt.searching) { fail('the solution: stage ' + (i + 1) + ' made the tape look for ' + rt.searching); ok = false; break; }
    }
    const want = walk[i].groups.reduce((a, g) => a + g.cmds.length, 0);
    if (w.failed) { fail('the solution: stage ' + (i + 1) + ', ' + walk[i].title + ': ' + w.failed); ok = false; }
    else if (!w.done) { fail('the solution: stage ' + (i + 1) + ' did not finish in 200,000 frames'); ok = false; }
    else if (lines.size !== want) { fail('the solution: stage ' + (i + 1) + ' typed ' + lines.size + ' of its ' + want + ' lines'); ok = false; }
    if (i === walk.length - 1 && ok && !/They had won/.test(w.said)) { fail('the solution: the last stage ended without the win'); ok = false; }
  }
  if (rt.missing.size) fail('the solution: stretches with no cost: ' + [...rt.missing].join(' '));
  if (ok) console.log('the solution: ' + walk.length + ' stages typed into the page\'s machine, all four parts, to THE END and the win (' + f + ' frames, ' + Math.round((Date.now() - t0) / 1000) + ' s)');
}

console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
