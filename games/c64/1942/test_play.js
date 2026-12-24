'use strict';
// The Play tab as it is published, on a clean checkout: the page's own blocks (the port, the page's
// machine and its pacing) run in node, beside the game's own code on the kit's C64
// (port/test/lib.js), started from listing.json where the loader hands over, $0A50.
// - The page's port in lockstep with the game (port/test/lockstep.js): the title and the high scores, a
//   game flown at random, the hidden pause and stage select, and sessions that change both memories
//   alike to reach every kind of plane, the pickups, the giant's stages, lives lost, the name entry
//   and its two secrets, RESTORE and the page's stage picker. At every checkpoint, several a frame,
//   all of RAM but the stack, colour RAM and the registers written to the video chip and the SID are
//   the same.
// - Single routines on random states (port/test/routines.js), for what play seldom reaches.
// - The memory the page carries, the game's code left out, plays as the whole memory does.
// - The page keeps the C64's pace and draws its picture: the title and the high scores change within a
//   few frames of the C64's over 2,500, and in play, given the same stick from the same moment, the
//   passes stay within a few and most pictures are the same in every pixel.
// - The page alone, played for 5,000 frames with RESTORE and the stage picker, never throws.
// - A stage picked before the page's first frame begins there, and the game's own pause keeps its picture.
// - play.html is what port/scripts/build-play.js makes of the port, and port/src/names.js what
//   symbols.json gives.
//   node games/c64/1942/test_play.js [frames a session, default 900]
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
globalThis.window = globalThis;                    // the page's scripts hand over on window
g.lib('c64', 'sid', 'collide');
const PAGE = 'play.html', page = g.read(PAGE);
const blocks = [...page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)].map(m => m[1]);
const GIVES = { 'port/src/core.js': 'Play1942Port', 'port/src/names.js': 'Play1942Names', 'port/page/runtime.js': 'Play1942Page' };
for (const b of Object.keys(GIVES)) if (!blocks.includes(b)) { console.log('FAIL: play.html has no ' + b); process.exit(1); }
for (const b of blocks) g.run(PAGE, b, GIVES[b] || 'Play1942Groups');
const { Play1942Port, Play1942Page, C64 } = globalThis;
const cost = JSON.parse(/^window\.PLAY1942_COST = (.*);$/m.exec(page)[1]);
const data = JSON.parse(/<script type="application\/json" id="play1942-data">([^<]*)<\/script>/.exec(page)[1]);
const lib = require('./port/test/lib.js');
const { run, KINDS, place } = require('./port/test/lockstep.js');
const { describe } = require(path.join(ROOT, 'kit/c64/lockstep.js'));
const { N, FRAME } = lib, FRAMES = +(process.argv[2] || 900);
let fails = 0;
const T0 = Date.now(), took = () => ' (' + ((Date.now() - T0) / 1000).toFixed(0) + ' s)';
const check = (ok, what) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + what + took()); };

{
  const srcs = fs.readdirSync(path.join(__dirname, 'port/src')).every(f => blocks.includes('port/src/' + f));
  check(srcs && page === require('./port/scripts/build-play.js').make(), 'play.html is what port/ makes');
  check(fs.readFileSync(path.join(__dirname, 'port/src/names.js'), 'utf8') === require('./port/scripts/names.js').make(), 'port/src/names.js holds the names symbols.json gives');
}

// ---- in lockstep with the game
{
  let passes = 0, looks = 0, ok = true;
  for (const kind of KINDS) {
    const { res, checked, off } = run({ kind, seed: 1, frames: FRAMES, port: Play1942Port });
    passes += res.passes; looks += checked;
    if (!res.ok) { ok = false; console.log('  ' + kind + ': ' + describe(res) + (off ? ' ' + place(off) : '')); }
  }
  check(ok && looks > KINDS.length * FRAMES, KINDS.length + ' sessions of ' + FRAMES + ' frames in step with the game\'s code, ' + looks + ' comparisons, ' + passes + ' frames of play');
}
{
  let ok = true, out;
  try { out = execFileSync(process.execPath, [path.join(__dirname, 'port/test/routines.js'), '200'], { encoding: 'utf8' }); } catch (e) { ok = false; console.log(e.stdout); }
  check(ok, (out || '').split('\n').length - 2 + ' routines alone on 200 random states each');
}

// ---- the page's machine
const numbers = seed => { const r = lib.rng(seed); return () => r(256); };
const boot = seed => { const m = lib.boot(), next = numbers(seed), rd = m.ioRead; m.ioRead = function (a) { return a === 0xDC04 ? next() : rd.call(this, a); }; return m; };
const create = (seed, d = data) => Play1942Page.create({ data: d, cost, random: numbers(seed) });
// fire on the title, then to and fro with taps of fire
const stick = f => (f < 60 ? 0x1F : f < 90 ? 0x0F : f < 400 ? 0x1F : [15, 14, 11, 13, 7, 7, 11, 15][f >> 4 & 7] | ((f & 7) < 4 ? 0 : 0x10));
{
  const whole = Object.assign({}, data, { ram: lib.boot().save().ram }), a = create(3), b = create(3, whole);
  const skip = new Uint8Array(65536);
  for (const r of g.json('listing.json').records) if (r.t === 'code') skip.fill(1, r.a, r.a + r.b.length);
  for (const [x, y] of require('./port/scripts/pack-data.js').LEFT) skip.fill(1, x, y + 1);
  for (const x of [N.text_sprites, N.text_sprites_5]) skip.fill(0, x, x + 256);      // written before it is read
  let first = null;
  for (let f = 0; f < 1000 && !first; f++) {
    a.input.joy = b.input.joy = stick(f);
    a.runFrame(); b.runFrame();
    if (f < 20) continue;
    for (let x = 2; x < 65536; x++) if (!skip[x] && a.M[x] !== b.M[x]) { first = 'frame ' + f + ', $' + x.toString(16); break; }
  }
  check(!first && a.M[N.stages_left] === 24, 'the memory the page carries plays as the whole memory does' + (first ? ': ' + first : ''));
}
{
  // the title and the high scores: the frames at which one gives way to the other
  const m = boot(7), rt = create(7), changes = M => { const out = []; let was = -1; return f => { const v = M()[0xFFFF] >> 3; if (v !== was) { was = v; out.push(f); } return out; }; };
  const a = changes(() => m.ram), b = changes(() => rt.M);
  let x, y;
  for (let f = 1; f <= 2600; f++) { m.runFrames(1); rt.runFrame(); x = a(f); y = b(f); }
  const apart = Math.max(...x.map((f, i) => Math.abs(f - y[i])));
  check(x.length === y.length && x.length > 8 && apart <= 10, 'the title and the high scores change ' + x.length + ' times in 2,600 frames, at most ' + apart + ' frames apart');
}
{
  // play from its first frame, the plane kept rolling so that both play on: each side is run there alone
  const m = boot(9), rt = create(9), rec = m.screen();
  let theirs = 0, ours = 0, f = 0;
  const plays = M => M[0xFFFF] >> 4 === 2 && M[N.controls_on];     // GET READY has gone
  m.onPass = () => { if (plays(m.ram)) theirs++; };
  const shots = rt.P.move_enemy_shots; rt.P.move_enemy_shots = () => { if (plays(rt.M)) ours++; shots(); };
  for (f = 0; f < 2000 && !theirs; f++) { m.joy = stick(Math.min(f, 200)); rec.frame(); }
  for (f = 0; f < 2000 && !ours; f++) { rt.input.joy = stick(Math.min(f, 200)); rt.runFrame(); }
  let same = 0, apart = 0;
  const FRAMES_PLAYED = 1500;
  for (f = 1; f <= FRAMES_PLAYED; f++) {
    for (const M of [m.ram, rt.M]) { M[N.rolling] = 1; M[N.roll_timer] = 5; if (M[N.roll_frame] > 8) M[N.roll_frame] = 5; }
    m.joy = rt.input.joy = f < 100 ? 0x1F : stick(f + 400);
    const H = rt.runFrame(), F = rec.frame();
    apart = Math.max(apart, Math.abs(theirs - ours));
    if (Buffer.compare(Buffer.from(C64.renderFrame(H).px), Buffer.from(C64.renderFrame(F).px)) === 0) same++;
  }
  check(ours > 1200 && apart <= 4 && same > 0.85 * FRAMES_PLAYED, 'play: ' + ours + ' frames of play on the page and ' + theirs + ' on the C64, never more than ' + apart + ' apart; ' + same + ' of ' + FRAMES_PLAYED + ' pictures the same in every pixel');
}

// ---- the page alone
{
  const rt = Play1942Page.create({ data, cost, seed: 12345 }), r = lib.rng(77), seen = new Set();
  let err = null, ahead = 0, notes = 0, f = 0, way = 15;
  rt.onSid((q, x) => { if (q % 7 === 4 && x & 1) notes++; });
  try {
    for (; f < 5000; f++) {
      if (f % 600 === 599) { if (f % 1200 === 599) rt.startAt(1 + r(24)); else rt.restoreKey(); }
      if (f % 9 === 0) way = [15, 14, 13, 11, 7, 10, 6][r(7)] | (r(2) ? 0x10 : 0);
      rt.input.joy = way; rt.input.keys = new Set(r(150) ? [] : ['SPACE']);
      rt.runFrame();
      ahead = Math.max(ahead, rt.t / FRAME - rt.shown - 1);
      seen.add(rt.M[N.stages_left]);
    }
  } catch (e) { err = e; }
  check(!err && ahead < 14 && notes > 100 && seen.size > 4, 'the page alone for ' + f + ' frames: ' + (err ? err.stack : 'nothing thrown, the clock at most ' + ahead.toFixed(1) + ' frames ahead') + ', ' + notes + ' sounds started, ' + seen.size + ' stages');
}
{
  // the stage picked before the first frame, and then the game's own pause, unlocked: its picture stays
  const rt = Play1942Page.create({ data, cost, seed: 5 }), black = F => C64.renderFrame(F).px.every(c => c === 0);
  let err = null, f = 0, dark = 0, moved = 0, was = 0;
  try {
    rt.startAt(17);
    for (; f < 900 && !(rt.M[0xFFFF] >> 4 === 2 && rt.M[N.controls_on]); f++) rt.runFrame();
    for (let i = 0; i < 30; i++) rt.runFrame();
    rt.M[N.pause_unlocked] = 1; rt.input.keys = new Set(['CBM']);
    for (let i = 0; i < 5; i++) rt.runFrame();
    rt.input.keys = new Set(); was = rt.M[N.map_row];
    for (let i = 0; i < 100; i++) { if (black(rt.runFrame())) dark++; if (rt.M[N.map_row] !== was) moved++; }
  } catch (e) { err = e; }
  check(!err && rt.M[N.stages_left] === 17 && rt.M[N.paused] === 1 && !dark && !moved, 'a stage picked before the start begins at ' + rt.M[N.stages_left] + ', and the game\'s own pause holds the picture: ' + (err ? 'threw ' + (err.message || err.go) : dark + ' black frames, ' + moved + ' that moved'));
}
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
