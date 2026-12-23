'use strict';
// The Play tab as it is published, on a clean checkout: the page's own blocks (the port, the page's
// machine and its pacing) run in node, beside the game's own code on the kit's C64
// (port/test/lib.js), started from listing.json where the loader hands over ($1AED).
// - The page's port in lockstep with the game (port/test/lockstep.js): the demonstration, one and
//   two players on sticks and on the keyboard, a player who wins through the ranks and one who
//   loses, the bull, bouts that end by time and level, fighters at every height, names typed for
//   the high-score table, ranks past 10th dan, and the computer at every level. At each pass of the
//   exchange loop all of RAM, colour RAM and the registers written to the video chip and the SID
//   are the same.
// - The memory the page carries, the game's code left out, plays as the whole memory does: every
//   byte outside the code and the stack the same on each of 700 frames.
// - The page keeps the C64's pace: from the hand-over, given the same sticks and keys on the same
//   frames, its passes stay within 12 of the C64's over the demonstration's first 3,000 frames.
// - The page draws the C64's picture: of the frames on which both hold the same poses (but for
//   those on which a backdrop is being unpacked), most are the same in every pixel, and the rest
//   differ on a few lines of a sprite.
// - The page alone, played for 6,000 frames with F5 and the menu's keys among the rest, never
//   throws, and its clock is never further ahead of the frame shown than the frames it keeps (it runs
//   ahead while a backdrop unpacks, which takes the game some 17 frames).
// - play.html is what port/scripts/build-play.js makes of the port, and port/src/names.js what
//   symbols.json gives.
//   node games/c64/way-of-the-exploding-fist/test_play.js [frames a session, default 1200]
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
globalThis.window = globalThis;                    // the page's scripts hand over on window
g.lib('c64', 'sid', 'collide');
const PAGE = 'play.html', page = g.read(PAGE);
const blocks = [...page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)].map(m => m[1]);
const GIVES = { 'port/src/core.js': 'FistPort', 'port/src/names.js': 'FistNames', 'port/page/runtime.js': 'FistPage' };
for (const b of Object.keys(GIVES)) if (!blocks.includes(b)) { console.log('FAIL: play.html has no ' + b); process.exit(1); }
for (const b of blocks) g.run(PAGE, b, GIVES[b] || 'FistGroups');
const { FistPort, FistPage, C64 } = globalThis;
const cost = JSON.parse(/^window\.FIST_COST = (.*);$/m.exec(page)[1]);
const data = JSON.parse(/<script type="application\/json" id="fist-data">([^<]*)<\/script>/.exec(page)[1]);
const lib = require('./port/test/lib.js');
const { run } = require('./port/test/lockstep.js');
const { describe } = require(path.join(ROOT, 'kit/c64/lockstep.js'));
const { N, FRAME } = lib, FRAMES = +(process.argv[2] || 1200);
let fails = 0;
const T0 = Date.now(), took = () => ' (' + ((Date.now() - T0) / 1000).toFixed(0) + ' s)';
const check = (ok, what) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + what + took()); };

// ---- built from the port
{
  const built = fs.readFileSync(path.join(__dirname, 'port/src/names.js'), 'utf8') === require('./port/scripts/names.js').make();
  check(built, 'port/src/names.js holds the names symbols.json gives');
  const texts = blocks.filter(b => !b.startsWith('port/page/') || b === 'port/page/runtime.js').every(b => page.includes('/* ' + b + ' */\n' + fs.readFileSync(path.join(__dirname, b), 'utf8').replace(/<\/script/gi, '<\\/script')));
  const srcs = fs.readdirSync(path.join(__dirname, 'port/src')).every(f => blocks.includes('port/src/' + f));
  check(texts && srcs, 'play.html carries the port as it is in port/');
}

// ---- in lockstep with the game
{
  let passes = 0, n = 0, ok = true;
  for (const [kind, seed] of [['idle', 1], ['one', 1], ['two', 1], ['keys', 1], ['ace', 1], ['loser', 1], ['bull', 1], ['bull', 2], ['late', 1], ['high', 1], ['names', 1], ['ties', 1], ['tied', 1], ['dans', 1], ['levels', 1]]) {
    n++;
    const { res } = run({ kind, seed, frames: FRAMES, port: FistPort });
    passes += res.passes;
    if (!res.ok) { ok = false; console.log('  ' + kind + ' ' + seed + ': ' + describe(res)); }
  }
  check(ok && passes > n * 100, n + ' sessions of ' + FRAMES + ' frames in step with the game\'s code, ' + passes + ' passes');
}

// ---- the page beside the C64
const KEYN = Object.fromEntries(Object.entries(lib.KEY).map(([k, v]) => [v, k]));
const give = (rt, m) => { rt.input.joy = m.joy; rt.input.joy1 = m.joy1; rt.input.keys = new Set([...m.keys].map(k => KEYN[k])); };
const passesOf = rt => { const c = { n: 0 }, f = rt.P.poll_function_keys; rt.P.poll_function_keys = () => { c.n++; return f(); }; return c; };
{
  const whole = Object.assign({}, data, { ram: lib.boot().save().ram });
  const a = FistPage.create({ data, cost }), b = FistPage.create({ data: whole, cost }), m = lib.boot();
  const code = new Uint8Array(65536);
  for (const r of g.json('listing.json').records) if (r.t === 'code') code.fill(1, r.a, r.a + r.b.length);
  const play = lib.player('one', 5), v = Object.assign(lib.view(m), {});
  let first = null;
  for (let f = 0; f < 700 && !first; f++) {
    m.ram.set(b.M); play(v); give(a, m); give(b, m);
    a.runFrame(); b.runFrame();
    for (let x = 2; x < 65536; x++) if (!code[x] && (x < 0x100 || x > 0x1FF) && a.M[x] !== b.M[x]) { first = 'frame ' + f + ', $' + x.toString(16); break; }
  }
  check(!first, 'the memory the page carries plays as the whole memory does' + (first ? ': ' + first : ''));
}
{
  const m = lib.boot(), rt = FistPage.create({ data, cost }), count = passesOf(rt), rec = m.screen();
  let game_ = 0, apart = 0, drawn = 0, same = 0, worst = 0;
  m.onPass = () => { game_++; return false; };
  const POSE = [0x14, 0x15, 0x16, 0x17, 0x24, 0x51, 0x52, 0x76, 0x77];
  for (let a = 2; a < 0x14; a++) POSE.push(a);
  const F2 = 3000;
  for (let i = 1; i < F2; i++) {
    give(rt, m);
    const F = rec.frame(), n = Math.floor(m.cpu.cycles / FRAME) - 1;
    rt.runUntil((n + 1) * FRAME);
    apart = Math.max(apart, Math.abs(count.n - game_));
    if (i < 40 || i % 5) continue;
    const H = rt.frameAt(n);
    if (!H || H.frame !== n || F.mem[0x2FEC] !== 1 || H.mem[0x2FEC] !== 1 || POSE.some(a => F.mem[a] !== H.mem[a])) continue;
    const p = C64.renderFrame(F).px, q = C64.renderFrame(H).px, rows = new Set();
    for (let k = 384 * 48; k < p.length; k++) if (p[k] !== q[k]) rows.add(Math.floor(k / 384));
    drawn++; if (!rows.size) same++; worst = Math.max(worst, rows.size);
  }
  check(apart <= 12, 'the pace: ' + count.n + ' passes on the page and ' + game_ + ' on the C64 in ' + F2 + ' frames, never more than ' + apart + ' apart');
  check(drawn > 100 && same > drawn * 0.8 && worst <= 10, 'the picture below the panel: ' + same + ' of ' + drawn + ' frames the same in every pixel, the rest on ' + worst + ' lines at most');
}

// ---- the page alone
{
  const rt = FistPage.create({ data, cost }), play = lib.player('one', 11);
  const keys = { add: k => rt.input.keys.add(KEYN[k]), delete: k => rt.input.keys.delete(KEYN[k]), clear: () => rt.input.keys.clear() };
  const v = { M: rt.M, keys, set joy(x) { rt.input.joy = x; }, set joy1(x) { rt.input.joy1 = x; } };
  let ahead = 0, err = null, says = 0, f = 0;
  rt.onSid((r) => { if (r === 0x18) says++; });
  try { for (; f < 6000; f++) { play(v); rt.runFrame(); ahead = Math.max(ahead, rt.t / FRAME - rt.shown - 1); } } catch (e) { err = e; }
  check(!err && ahead < 26, 'the page alone for ' + f + ' frames: ' + (err ? err.message : 'nothing thrown, the clock at most ' + ahead.toFixed(1) + ' frames ahead') + ', ' + says + ' turns of the volume');
}
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
