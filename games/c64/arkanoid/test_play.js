'use strict';
// The Play tab as it is published, on a clean checkout: the page's own blocks (the port, the page's
// machine and its pacing) run in node, beside the game's own code on the kit's C64
// (port/test/lib.js), started from listing.json where the loader jumps ($9400).
// - The page's port in lockstep with the game (port/test/lockstep.js): the title with its drums, the
//   menu with every choice on it, the attract mode, games on the joystick, the keyboard, the paddles
//   and the mouse, one player and two, every capsule, rounds with silver and gold, enemies, lives lost, Doh won
//   and lost, and the ending. At every checkpoint, one a frame or more, all of RAM but the stack,
//   colour RAM and the registers written to the video chip and the SID are the same.
// - The memory the page carries, the game's code left out, plays as the whole memory does: every
//   byte that was not left out the same on each frame.
// - The page keeps the C64's pace and draws its picture: a game's score, lives and ball, frame by
//   frame, and nearly every frame the same in every pixel; and the attract mode after the title's
//   whole tune.
// - Going to a round takes the game there: its number, its bricks and its own way of ending the one
//   before; and the page alone, played with rounds chosen at random, never throws.
// - play.html is what port/scripts/build-play.js makes of the port, and port/src/names.js what
//   symbols.json gives.
//   node games/c64/arkanoid/test_play.js [frames a session, default 1500]
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
globalThis.window = globalThis;                    // the page's scripts hand over on window
g.lib('c64');
const PAGE = 'play.html', page = g.read(PAGE);
const blocks = [...page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)].map(m => m[1]);
const GIVES = { 'port/src/core.js': 'ArkanoidPort', 'port/src/names.js': 'ArkanoidNames', 'port/page/runtime.js': 'ArkanoidPage' };
for (const b of Object.keys(GIVES)) if (!blocks.includes(b)) { console.log('FAIL: play.html has no ' + b); process.exit(1); }
for (const b of blocks) g.run(PAGE, b, GIVES[b] || 'ArkanoidGroups');
const { ArkanoidPort, ArkanoidPage, C64 } = globalThis;
const cost = JSON.parse(/^window\.ARKANOID_COST = (.*);$/m.exec(page)[1]);
const data = JSON.parse(/<script type="application\/json" id="arkanoid-data">([^<]*)<\/script>/.exec(page)[1]);
const lib = require('./port/test/lib.js');
const { run } = require('./port/test/lockstep.js');
const { describe } = require(path.join(ROOT, 'kit/c64/lockstep.js'));
const { N, FRAME } = lib, FRAMES = +(process.argv[2] || 1500);
let fails = 0;
const T0 = Date.now(), took = () => ' (' + ((Date.now() - T0) / 1000).toFixed(0) + ' s)';
const check = (ok, what) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + what + took()); };

// ---- built from the port
{
  const built = fs.readFileSync(path.join(__dirname, 'port/src/names.js'), 'utf8') === require('./port/scripts/names.js').make();
  check(built, 'port/src/names.js holds the names symbols.json gives');
  const texts = blocks.every(b => page.includes('/* ' + b + ' */\n' + fs.readFileSync(path.join(__dirname, b), 'utf8').replace(/<\/script/gi, '<\\/script')));
  const srcs = fs.readdirSync(path.join(__dirname, 'port/src')).every(f => blocks.includes('port/src/' + f));
  check(texts && srcs, 'play.html carries the port as it is in port/');
}

// ---- in lockstep with the game
{
  const long = { doh: 3, lost2: 1.6 };           // Doh's round, its end and the texts after it
  let passes = 0, looks = 0, n = 0, ok = true;
  for (const kind of ['demo', 'joy', 'keys', 'paddles', 'mouse', 'sticks', 'both', 'menu', 'capsules', 'laser', 'three', 'doh', 'shots', 'metal', 'enemies', 'carry', 'bounces', 'lost', 'lost2']) {
    n++;
    const { res, checked, off } = run({ kind, seed: 1, frames: Math.round(FRAMES * (long[kind] || 1)), port: ArkanoidPort });
    passes += res.passes; looks += checked;
    if (!res.ok) { ok = false; console.log('  ' + kind + ': ' + describe(res) + (off ? JSON.stringify(off).slice(0, 400) : '')); }
  }
  check(ok && looks > n * FRAMES * 0.5, n + ' sessions of ' + FRAMES + ' frames or more in step with the game\'s code, ' + looks + ' comparisons, ' + passes + ' passes');
}

// ---- the page beside the C64
const KEYN = Object.fromEntries(Object.entries(lib.KEY).map(([k, v]) => [v, k]));
const give = (rt, m) => { rt.input.joy = m.joy; rt.input.joy1 = m.joy1; rt.input.pot = m.pot.slice(); rt.input.keys = new Set([...m.keys].map(k => KEYN[k])); };
{
  const whole = Object.assign({}, data, { ram: lib.boot().save().ram }), { blanked } = require('./port/scripts/pack-data.js').pack();
  const a = ArkanoidPage.create({ data, cost }), b = ArkanoidPage.create({ data: whole, cost }), m = lib.boot();
  const play = lib.player('joy', 5), v = Object.assign(Object.create(null), { M: b.M, keys: m.keys, pot: m.pot, set joy(x) { m.joy = x; }, get joy() { return m.joy; }, set joy1(x) { m.joy1 = x; }, get joy1() { return m.joy1; }, get stage() { return lib.stage(b.M, b.vic); } });
  let first = null, f = 0;
  for (; f < 3000 && !first; f++) {
    play(v); give(a, m); give(b, m);
    a.runFrame(); b.runFrame();
    if (f === 1500) { a.pick(33); b.pick(33); }
    for (let x = 2; x < 65536; x++) if (a.M[x] !== b.M[x] && !blanked[x]) { first = 'frame ' + f + ', $' + x.toString(16); break; }
  }
  check(!first, 'the memory the page carries plays as the whole memory does for ' + f + ' frames' + (first ? ': ' + first : ''));
}
{
  // A game on both, the stick to and fro whatever happens, picture by picture
  const m = lib.boot(), rt = ArkanoidPage.create({ data, cost }), rec = m.screen();
  let same = 0, apart = 0, f = 1;
  const at = M => [N.score_p1, N.score_p1 + 1, N.lives_p1, N.bricks_left, N.round_p1, N.ball_x, N.ball_y, N.vaus_x].map(a => M[a]).join();
  for (; f <= 3000; f++) {
    m.joy = f > 400 && f < 430 ? 0x0F : 0x1F;
    m.keys = new Set(f > 520 && f < 530 ? [lib.KEY.J] : []);
    m.joy1 = f > 560 && f < 575 ? 0x0F : f > 1500 ? [0x1F, 0x1B, 0x0F, 0x17][f >> 4 & 3] : 0x1F;
    give(rt, m);
    const F = rec.frame(), H = rt.runFrame();
    if (Buffer.compare(Buffer.from(C64.renderFrame(F).px), Buffer.from(C64.renderFrame(H).px)) === 0) same++;
    if (at(m.ram) !== at(rt.M)) apart++;
  }
  check(m.ram[N.score_p1] > 0 && apart < (f - 1) * 0.02, 'the pace: the score, the lives, the wall and the ball the same as the C64\'s on ' + (f - 1 - apart) + ' of ' + (f - 1) + ' frames');
  check(same > (f - 1) * 0.98, 'the picture: ' + same + ' of ' + (f - 1) + ' frames the same in every pixel');
}
{
  // the title's tune to its end, and the game that plays itself after it
  const m = lib.boot(), rt = ArkanoidPage.create({ data, cost });
  let ok = true, scores = 0, was = -1;
  const score = M => M[N.score_p1] | M[N.score_p1 + 1] << 8 | M[N.lives_p1] << 16;
  for (let f = 1; f <= 9000; f++) {
    m.runCycles(f * FRAME - m.cpu.cycles); rt.runFrame();
    if (f % 50 === 0 && lib.stage(m.ram, m.vic) === 'play') { const s = score(m.ram); if (s !== was) { was = s; scores++; } if (s !== score(rt.M) && score(rt.M) - s > 0x20) ok = false; }
  }
  check(ok && scores > 3 && rt.stage === 'attract' && score(rt.M) === score(m.ram), 'the attract mode scores as the C64\'s does: ' + rt.M[N.score_p1 + 1].toString(16) + rt.M[N.score_p1].toString(16).padStart(2, '0') + '0 after 9,000 frames');
}

// ---- the page alone, and the list of rounds
{
  const rt = ArkanoidPage.create({ data, cost }), r = lib.rng(77), m = { joy: 0x1F, joy1: 0x1F, pot: [0x80, 0x80], keys: new Set() };
  const play = lib.player('paddles', 11), v = { M: rt.M, keys: m.keys, pot: m.pot, get joy() { return m.joy; }, set joy(x) { m.joy = x; }, get joy1() { return m.joy1; }, set joy1(x) { m.joy1 = x; }, get stage() { return lib.stage(rt.M, rt.vic); } };
  let err = null, ahead = 0, f = 0, want = 0, came = 0, asked = 0, wrong = 0, notes = 0;
  rt.onSid((k, x) => { if (k % 7 === 4 && x & 1) notes++; });
  try {
    for (; f < 9000; f++) {
      play(v); give(rt, m); rt.runFrame();
      ahead = Math.max(ahead, rt.t / FRAME - rt.shown - 1);
      if (rt.stage !== 'play') continue;
      if (want && !rt.wanted) {
        // the round is there once the game has drawn it and begun it
        if (rt.M[N.round_p1] === want - 1 && rt.M[N.bricks_left]) { came++; if (rt.M[N.lives_p1] < 3) rt.M[N.lives_p1] = 4; want = 0; } else if (++wrong > 400) throw new Error('round ' + want + ' did not come');
      } else if (!want && f % 300 === 0) { want = 1 + r(33); if (asked === 0) want = 33; if (asked === 1) want = 1; asked++; wrong = 0; rt.pick(want); }
    }
  } catch (e) { err = e; }
  check(!err && asked > 10 && came >= asked - 1 && ahead < 56, 'the page alone for ' + f + ' frames: ' + (err ? err.stack : came + ' of ' + asked + ' rounds chosen came up, the clock at most ' + ahead.toFixed(1) + ' frames ahead') + ', ' + notes + ' notes started');
}
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
