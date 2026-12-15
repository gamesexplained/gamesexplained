'use strict';
// The Play tab as the page runs it, on a clean checkout: the page's own blocks (the port, the page's
// machine, the pacing) run in node and held against the game's own code. The game runs on the kit's
// 48K machine (kit/spectrum/machine.js) from where the BASIC loader hands over ($6908), its memory
// built from listing.json (port/test/lib.js), with the ROM SkoolKit carries: the game's interrupt is
// the ROM's own routine, which scans the keyboard into LAST_K, and the game prints through the ROM.
// Needs SkoolKit (its 48.rom); with KIT_REQUIRE_TOOLS set, fails without it rather than skips.
// The port's own tests (port/test) go further, routine by routine.
// - The page is up to date: the memory it carries is the listing's with the program blanked
//   (port/scripts/pack-data.js), its pacing is port/cost.json, and its ROM bytes are the ROM's.
// - The page's port in lockstep (kit/spectrum/lockstep.js) with the game: from the hand-over
//   through the options screen into seeded play (port/test/t-lockstep.js's explorer, which walks
//   the streets and goes through doors), and from the doors of the locked house, the gaming house
//   and the pearl's room; every byte the same at every checkpoint. Then a game saved to tape and
//   restored (port/test/t-tape.js), both tapes the same.
// - The page's machine: 1 starts a game, X walks, A turns the view, 5 freezes it and 5 again lets
//   it go, 6 goes back to the options; 2 saves (a version letter, then a key) as two blocks on the
//   page's cassette, and 3 with the same letter reads the game back; no frame throws, every stretch
//   has a cost, the clock keeps to the frames.
// - The page's memory against the whole: the page with every byte of the program in place and the
//   page as it ships, the same seeded player on each, the same at every 25th frame.
// - The pace: the same seeded game on the game's machine and on the page, the keys set as each
//   pass begins, the same number of passes within 3 % of each other's time.
//   node games/spectrum/dun-darach/test_play.js
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const { describe } = require(path.join(ROOT, 'kit/spectrum/lockstep.js'));
const lib = require('./port/test/lib.js');
const g = game(__dirname);
globalThis.window = globalThis;                    // the page's scripts hand over on window
const PAGE = 'play.html', page = g.read(PAGE);
const blocks = [...page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)].map(m => m[1]);
for (const b of ['port/src/core.js', 'port/src/rom.js', 'port/page/runtime.js']) if (!blocks.includes(b)) { console.log('FAIL: play.html has no ' + b); process.exit(1); }
for (const b of blocks) g.run(PAGE, b, b === 'port/page/runtime.js' ? 'DDPage' : b === 'port/src/core.js' ? 'DDPort' : 'DDGroups');
const { DDPage, DDPort } = globalThis;
const cost = JSON.parse(/^window\.DD_COST = ([\s\S]*?);\n<\/script>/m.exec(page)[1]);
const data = JSON.parse(/<script type="application\/json" id="dd-data">([^<]*)<\/script>/.exec(page)[1]);
const FRAME = DDPage.FRAME, PASS = lib.PASS_AT;
const makePort = (M, io) => DDPort.makePort(M, io);

let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };

let ROM = null;
try { ROM = lib.rom(); } catch (e) { /* below */ }
if (!ROM) {
  if (process.env.KIT_REQUIRE_TOOLS) { console.log('FAIL: the game runs on the 48K ROM SkoolKit carries, and SkoolKit is not installed'); process.exit(1); }
  console.log('SKIP: the game runs on the 48K ROM SkoolKit carries (pip install skoolkit)');
  process.exit(0);
}

// ---- the page is up to date
{
  const { pack } = require('./port/scripts/pack-data.js');
  if (JSON.stringify(pack().state) !== JSON.stringify(data)) fail('the memory play.html carries is not the listing\'s: node port/scripts/build-play.js');
  if (JSON.stringify(JSON.parse(fs.readFileSync(path.join(__dirname, 'port/cost.json'), 'utf8'))) !== JSON.stringify(cost)) fail('the pacing play.html carries is not port/cost.json');
  for (const r of data.rom) {
    const b = Buffer.from(r.bytes, 'base64');
    for (let i = 0; i < b.length; i++) if (b[i] !== ROM[r.from + i]) { fail('the ROM byte at ' + lib.hex(r.from + i) + ' in play.html is not the ROM\'s'); break; }
  }
}

// ---- the lockstep, the page's port against the game
const { session } = require('./port/test/t-lockstep.js');
const DOORS = require('./port/test/doors.json');
for (const o of [{ seed: 1, passes: 1500 }, { seed: 8, passes: 1700, room: 76, reach: 78, what: 'the locked house' },
  { seed: 2, passes: 1500, room: 41, what: 'the gaming house' }, { seed: 3, passes: 1200, room: 97, reach: 101, what: 'the pearl\'s room' }]) {
  const rooms = new Set();
  const { r, m } = session({ seed: o.seed, passes: o.passes, start: o.room === undefined ? undefined : DOORS[o.room], sna: false, makePort,
    onFrame: (f, mm) => rooms.add(mm.ram[0xB16D]) });
  const what = 'the lockstep, seed ' + o.seed + (o.what ? ', from the door of ' + o.what + ' (' + o.room + ')' : '');
  const seen = [...rooms].sort((a, b) => a - b).join(' ');
  if (!r.ok) fail(what + ': ' + [].concat(describe(r)).join('\n'));
  else if (o.reach !== undefined && !rooms.has(o.reach)) fail(what + ': room ' + o.reach + ' never reached (rooms ' + seen + ')');
  else console.log(what + ': ' + o.passes + ' passes in ' + m.frames + ' frames, the same; rooms ' + seen);
}
{
  const t = require('./port/test/t-tape.js').run(300, { makePort, sna: false });
  const loads = JSON.stringify(t.tm.loaded) === JSON.stringify(['0:17', '255:2732']) && JSON.stringify(t.tp.loaded) === JSON.stringify(t.tm.loaded);
  const said = 'the lockstep through a save and a restore: ' + t.m.frames + ' frames, blocks saved ' + t.tm.blocks.map(b => b.flag + ':' + b.bytes.length).join(' ') + ', loaded ' + t.tm.loaded.join(' ');
  if (!t.r.ok) fail(said + ': ' + [].concat(describe(t.r)).join('\n'));
  else if (!t.same || t.tm.blocks.length !== 2 || !loads) fail(said + (t.same ? '' : ', the tapes differ'));
  else console.log(said + ', the same');
}

// ---- the page's machine
const W = (M, a) => M[a] | M[a + 1] << 8;
{
  const rt = DDPage.create({ data, cost }), M = rt.M;
  let f = 0, threw = null, beeps = 0;
  rt.onBeep(() => beeps++);
  const run = (n, keys = []) => {
    rt.input.keys = new Set(keys);
    for (let i = 0; i < n && !threw; i++, f++) {
      try { rt.runFrame(); } catch (e) { threw = e; fail('frame ' + f + ': ' + e.message); }
    }
  };
  const pos = () => (M[0xB160] & 1 ? W(M, 0xB15A) : W(M, 0xB15C));
  run(50); run(6, ['1']); run(60);
  const p0 = pos();
  run(100, ['X']); run(10);
  if (pos() === p0) fail('X walked nowhere: the place along the street stayed at ' + p0);
  const h0 = M[0xB160];
  run(30, ['A']); run(30);
  if (M[0xB160] === h0) fail('A left the view facing ' + h0);
  // 5 freezes the game with the interrupts off: FRAMES stands still until 5 is pressed again
  run(6, ['5']); run(20);
  const fr = W(M, 0x5C78);
  run(50);
  if (W(M, 0x5C78) !== fr) fail('frozen, FRAMES still moved: ' + fr + ' to ' + W(M, 0x5C78));
  run(6, ['5']); run(30);
  if (W(M, 0x5C78) === fr) fail('5 again left the game frozen');
  if (!threw) console.log('the page: 1 starts a game, X walks from ' + p0 + ' to ' + pos() + ', A turns the view, 5 freezes it and 5 again lets it go');
  // a save: 6, 2, the version letter, a key; two blocks on the cassette
  const saved = [];
  rt.tape.onSave(b => saved.push(b));
  run(6, ['6']); run(20); run(6, ['2']); run(20); run(6, ['A']); run(20); run(6, ['P']); run(200);
  const state = Array.from(M.subarray(0xB0D6, 0xB0D6 + 2732));
  if (saved.length !== 2 || saved[0].flag !== 0 || saved[0].bytes.length !== 17 || saved[1].flag !== 255 || saved[1].bytes.length !== 2732) {
    fail('the save put ' + saved.map(b => b.flag + ':' + b.bytes.length).join(' ') + ' on the cassette');
  } else if (JSON.stringify(Array.from(saved[1].bytes)) !== JSON.stringify(state)) fail('the block saved is not the game\'s state at $B0D6');
  // play on, then read it back: 3 and the same letter, and the state is the save's again
  run(6, ['1']); run(40); run(300, ['Z']); run(10);
  const moved = JSON.stringify(Array.from(M.subarray(0xB0D6, 0xB0D6 + 2732))) !== JSON.stringify(state);
  rt.tape.rewind();
  run(6, ['6']); run(20); run(6, ['3']); run(20); run(6, ['A']); run(200);
  const back = JSON.stringify(Array.from(M.subarray(0xB0D6, 0xB0D6 + 2732))) === JSON.stringify(state);
  if (!moved) fail('300 frames of play after the save left the state as saved');
  else if (!back) fail('3 and the letter A did not read the saved state back');
  else if (!threw) console.log('the page\'s cassette: 2 saved the game as two blocks, 3 read it back after 300 frames of play');
  run(6, ['1']); run(100, ['X']);
  if (!beeps) fail('the beeper never moved');
  const F = rt.lastFrame();
  let set = 0;
  for (let i = 0; i < 6144; i++) if (F.screen[i]) set++;
  if (set < 500) fail('the screen shown has ' + set + ' bytes set');
  if (Math.abs(rt.t / FRAME - (rt.shown + 1)) > 50) fail('the clock at frame ' + Math.round(rt.t / FRAME) + ' with frame ' + rt.shown + ' shown');
  if (rt.missing.size) fail('stretches with no cost: ' + [...rt.missing].join(', '));
  console.log(f + ' frames on the page, ' + beeps + ' changes of the beeper');
}

// ---- the page's memory against the whole: the program blanked changes nothing the port does
{
  const { pack } = require('./port/scripts/pack-data.js');
  const whole = pack({ whole: true });
  for (const o of [{ seed: 3, frames: 3000 }, { seed: 8, frames: 2500, room: 76 }]) {
    const a = DDPage.create({ data, cost }), b = DDPage.create({ data: whole.state, cost });
    const shim = rt => { const k = new Set(); return { ram: rt.M, press: x => k.add(x), release: x => k.delete(x), releaseAll: () => k.clear(), keys: k }; };
    const sa = shim(a), sb = shim(b);
    const start = o.room === undefined ? undefined : DOORS[o.room];
    const pa = lib.explorer(o.seed, { start }), pb = lib.explorer(o.seed, { start });
    let bad = null;
    const rooms = new Set();
    for (let f = 0; f < o.frames && !bad; f++) {
      pa(f, sa); pb(f, sb);
      a.input.keys = new Set(sa.keys); b.input.keys = new Set(sb.keys);
      try { a.runFrame(); b.runFrame(); } catch (e) { bad = 'frame ' + f + ': ' + e.message; break; }
      rooms.add(a.M[0xB16D]);
      if (f % 25 === 0) for (let x = 0x4000; x < 0x10000; x++) if (!whole.blank[x] && a.M[x] !== b.M[x]) { bad = 'frame ' + f + ', ' + lib.hex(x) + ': ' + a.M[x] + ' on the page, ' + b.M[x] + ' with the program in place'; break; }
    }
    const what = 'the page against the whole memory, seed ' + o.seed + (o.room === undefined ? '' : ' from the door of ' + o.room);
    if (bad) fail(what + ': ' + bad);
    else if (a.missing.size) fail(what + ': stretches with no cost: ' + [...a.missing].join(', '));
    else console.log(what + ': ' + o.frames + ' frames the same; rooms ' + [...rooms].sort((x, y) => x - y).join(' '));
  }
}

// ---- the pace: the explorer's keys set as each pass begins, on the game's machine and on the page,
// the time to each 100th pass compared. Before the first pass the options screen polls for a key,
// so the 1 is held for frames, on both
{
  const N = 600, STEP = 100;
  const shim = () => { const k = new Set(); return { ram: null, press: x => k.add(x), release: x => k.delete(x), releaseAll: () => k.clear(), keys: k }; };
  const OPTION = f => (f >= 40 && f < 46 ? ['1'] : []);
  // the game
  const m = lib.boot({ sna: false });
  const sg = shim(); sg.ram = m.ram;
  const pg = lib.explorer(7, {});
  const gT = [], gRooms = new Set();
  let n = -1;
  m.onPass = mm => {
    n++; gRooms.add(mm.ram[0xB16D]);
    if (n % STEP === 0) gT.push(mm.cpu.tstates);
    pg(60 + 5 * n, sg); mm.releaseAll(); for (const k of sg.keys) mm.press(k);
    return n >= N;
  };
  for (let f = 0; n < 0 && f < 400; f++) { m.releaseAll(); for (const k of OPTION(f)) m.press(k); m.runFrames(1); }
  m.runUntilPass(() => n >= N, 20000);
  // the page
  const B = DDPage.create({ data, cost });
  const sp = shim(); sp.ram = B.M;
  const pp = lib.explorer(7, {});
  const pT = [];
  let j = -1;
  B.restore(data, P => (function* () {
    for (const y of P.program()) {
      if (y && y.cp === PASS) {
        j++;
        if (j % STEP === 0) pT.push(B.t);
        pp(60 + 5 * j, sp); B.input.keys = new Set(sp.keys);
      }
      yield y;
    }
  })());
  for (let f = 0; j < 0 && f < 400; f++) { B.input.keys = new Set(OPTION(f)); B.runFrame(); }
  for (let f = 0; j < N && f < 20000; f++) B.runFrame();
  const k = Math.min(gT.length, pT.length) - 1;
  if (k < 3) fail('the pace: ' + gT.length + ' marks on the game, ' + pT.length + ' on the page');
  else {
    const gs = gT[k] - gT[0], ps = pT[k] - pT[0], off = (gs - ps) / ps, sec = t => (t / FRAME / 50).toFixed(1) + ' s';
    const rooms = 'rooms ' + [...gRooms].sort((x, y) => x - y).join(' ');
    const said = 'the pace: ' + (k * STEP) + ' passes, ' + sec(gs) + ' on the game, ' + sec(ps) + ' on the page, the page ' + Math.abs(off * 100).toFixed(1) + ' % ' + (off < 0 ? 'slower' : 'faster') + ' (' + rooms + ')';
    if (Math.abs(off) > 0.03) fail(said); else console.log(said);
  }
}
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
