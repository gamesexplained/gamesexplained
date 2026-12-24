'use strict';
// The Play tab as it is published, on a clean checkout: the page's own blocks (the port, the page's
// machine and its pacing) run in node, beside the game's own code on the kit's NTSC C64
// (port/test/lib.js), started from listing.json at the game's first instruction ($6600).
// - The memory both sides start from is the disk's: the program, its shapes and the demonstration's
//   moves have the checksums of the disk's files in media.json. Lockstep can't see a wrong start,
//   which both sides share.
// - The page's port in lockstep with the game (port/test/lockstep.js): the options and the
//   demonstration, games for one and two at random, F5, RUN/STOP and S, hands full of traps and
//   remedies, rooms full of traps, ladders and holes, the guard, the trap limit, escapes to the airport, the last minutes with scores and penalties
//   at their ends, fights, time bombs, spies out of time, and the computer rich in items and at a
//   loss. At every checkpoint, the top of each pass and each end of every wait, all of RAM is the same
//   but the stack and 22 scratch bytes, with colour RAM and the registers written to the video chip
//   and the SID.
// - The memory the page carries, the game's code left out, plays as the whole memory does: every byte
//   outside the code and the stack the same on each of 900 frames.
// - The page keeps the C64's pace: over the demonstration's first minute its passes stay within 2 in
//   100 of the C64's.
// - The page draws the C64's picture: beside the page's nearest within eight frames, nearly half of
//   the demonstration's pictures are the same in every pixel, and nearly all but for a clock's digit
//   or a few lines of a spy, which one side has drawn a frame before the other.
// - The page alone, played for 4,000 frames with the three keys among the rest, never throws, and
//   its clock is never further ahead of the frame shown than the frames it keeps (it runs ahead while
//   an embassy is built, which takes the game some 30 frames).
// - play.html is what port/scripts/build-play.js makes of the port, and port/src/names.js what
//   listing.json gives.
//   node games/c64/spy-vs-spy/test_play.js [frames a session, default 2000]
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
globalThis.window = globalThis;                    // the page's scripts hand over on window
g.lib('c64');
const PAGE = 'play.html', page = g.read(PAGE);
const blocks = [...page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)].map(m => m[1]);
const GIVES = { 'port/src/core.js': 'SpyPort', 'port/src/names.js': 'SpyNames', 'port/page/runtime.js': 'SpyPage' };
for (const b of Object.keys(GIVES)) if (!blocks.includes(b)) { console.log('FAIL: play.html has no ' + b); process.exit(1); }
for (const b of blocks) g.run(PAGE, b, GIVES[b] || 'SpyGroups');
const { SpyPort, SpyPage, C64 } = globalThis, { V } = SpyPort;
const cost = JSON.parse(/^window\.SPY_COST = (.*);$/m.exec(page)[1]);
const data = JSON.parse(/<script type="application\/json" id="spy-data">([^<]*)<\/script>/.exec(page)[1]);
const lib = require('./port/test/lib.js');
const { run } = require('./port/test/lockstep.js');
const { describe } = require(path.join(ROOT, 'kit/c64/lockstep.js'));
const { FRAME } = SpyPage, FRAMES = +(process.argv[2] || 2000);
let fails = 0;
const T0 = Date.now(), took = () => ' (' + ((Date.now() - T0) / 1000).toFixed(0) + ' s)';
const check = (ok, what) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + what + took()); };

// ---- the start: the disk's own files, by their checksums (each of a file's load address and its bytes)
{
  const ram = lib.memory(), items = JSON.parse(fs.readFileSync(path.join(__dirname, 'media.json'), 'utf8')).items;
  for (const [file, at] of [['S4', 0x6600], ['S5', 0xC000], ['S6', 0x0900]]) {
    const it = items.find(i => i.label === file), sum = require('crypto').createHash('sha256').update(Uint8Array.of(at & 255, at >> 8)).update(ram.subarray(at, at + it.bytes)).digest('hex');
    check(sum === it.sha256, 'the memory the tests and the page start from is the disk\'s file ' + file + ', byte for byte');
  }
}
// ---- built from the port
{
  const built = fs.readFileSync(path.join(__dirname, 'port/src/names.js'), 'utf8') === require('./port/scripts/names.js').make();
  check(built, 'port/src/names.js holds the names listing.json gives');
  const texts = blocks.filter(b => !b.startsWith('port/page/') || b === 'port/page/runtime.js').every(b => page.includes('/* ' + b + ' */\n' + fs.readFileSync(path.join(__dirname, b), 'utf8').replace(/<\/script/gi, '<\\/script')));
  const srcs = fs.readdirSync(path.join(__dirname, 'port/src')).every(f => blocks.includes('port/src/' + f));
  check(texts && srcs, 'play.html carries the port as it is in port/');
}

// ---- in lockstep with the game
{
  let passes = 0, looks = 0, n = 0, ok = true;
  // the demonstration starts after 2,440 frames of the options; levels and IQs go by the seed
  for (const [kind, seed, more] of [['idle', 1, 2.2], ['one', 5, 1.5], ['one', 8], ['two', 3], ['keys', 2], ['armed', 1], ['trapped', 2], ['escape', 1, 1.5], ['late', 2], ['fight', 1], ['bombs', 1], ['climb', 4], ['guard', 1], ['limit', 2], ['rich', 2, 1.5], ['lost', 3]]) {
    n++;
    const { res, checked, off } = run({ kind, seed, frames: FRAMES * (more || 1), port: SpyPort });
    passes += res.passes; looks += checked;
    if (!res.ok) { ok = false; console.log('  ' + kind + ' ' + seed + ': ' + describe(res) + (off ? JSON.stringify(off).slice(0, 400) : '')); }
  }
  check(ok && passes > n * FRAMES * 0.25, n + ' sessions in step with the game\'s code, ' + looks + ' comparisons, ' + passes + ' passes of play');
}

// ---- the page beside the C64
const KEYN = Object.fromEntries(Object.entries(lib.KEY).map(([k, v]) => [v, k]));
const give = (rt, m) => { rt.input.joy = m.joy; rt.input.joy1 = m.joy1; rt.input.keys = new Set([...m.keys].map(k => KEYN[k])); };
{
  const whole = Object.assign({}, data, { ram: lib.boot().save().ram });
  const a = SpyPage.create({ data, cost }), b = SpyPage.create({ data: whole, cost }), m = lib.boot();
  const code = new Uint8Array(65536);
  for (const r of g.json('listing.json').records) if (r.t === 'code') code.fill(1, r.a, r.a + r.b.length);
  const play = lib.player('one', 5), v = lib.view(m);
  let first = null;
  for (let f = 0; f < 900 && !first; f++) {
    m.ram.set(b.M); play(v); give(a, m); give(b, m);
    a.runFrame(); b.runFrame();
    for (let x = 2; x < 65536; x++) if (!code[x] && (x < 0x100 || x > 0x1FF) && a.M[x] !== b.M[x]) { first = 'frame ' + f + ', $' + x.toString(16); break; }
  }
  check(!first && b.M[V.irq_mode] === 2, 'the memory the page carries plays as the whole memory does' + (first ? ': ' + first : ''));
}
{
  // the demonstration: each C64 picture beside the page's nearest within AWAY frames of it
  const m = lib.boot(), rt = SpyPage.create({ data, cost, wait: true }), rec = m.screen(), AWAY = 8, START = 2440, END = START + 1300;
  let g_ = 0, p_ = 0, g0 = 0, p0 = 0, looked = 0, same = 0, near = 0;
  m.onPass = () => { if (!g_) g0 = m.frames; g_++; return false; };
  const next = rt.P.next_spy; rt.P.next_spy = () => { if (!p_) p0 = rt.frame; p_++; next(); };
  const ours = [], theirs = new Map();
  const apart = (a, b, most) => { let d = 0; for (let i = 0; i < a.length && d < most; i++) if (a[i] !== b[i]) d++; return d; };
  for (let f = 1; f < END; f++) {
    const F = rec.frame(), H = rt.runFrame();
    if (f < START + 60) continue;
    ours.push(C64.renderFrame(H).px.slice()); if (ours.length > 2 * AWAY + 1) ours.shift();
    if (f % 4 === 0) theirs.set(f, C64.renderFrame(F).px.slice());
    const t = theirs.get(f - AWAY);
    if (!t || ours.length <= 2 * AWAY) continue;
    theirs.delete(f - AWAY);
    let d = 200;
    for (const o of ours) { d = Math.min(d, apart(t, o, d)); if (!d) break; }
    looked++; if (!d) same++; if (d < 200) near++;
  }
  const rate = (p_ / (END - p0)) / (g_ / (END - g0));
  check(Math.abs(rate - 1) < 0.02 && Math.abs(g0 - p0) < 6, 'the pace: ' + p_ + ' passes on the page and ' + g_ + ' on the C64 in the demonstration\'s first ' + (END - g0) + ' frames, begun ' + (p0 - g0) + ' frames apart');
check(looked > 250 && near > looked * 0.97 && same > looked * 0.4, 'the picture: of ' + looked + ' of the demonstration\'s frames ' + same + ' the same in every pixel and ' + near + ' within 200 of the 94,848, a clock\'s digit or a spy\'s step a frame apart');
}

// ---- the page alone
{
  const rt = SpyPage.create({ data, cost }), play = lib.player('keys', 11);
  const keys = { add: k => rt.input.keys.add(KEYN[k]), delete: k => rt.input.keys.delete(KEYN[k]), clear: () => rt.input.keys.clear() };
  const v = { M: rt.M, keys, set joy(x) { rt.input.joy = x; }, set joy1(x) { rt.input.joy1 = x; } };
  let ahead = 0, err = null, notes = 0, f = 0;
  rt.onSid((r, x) => { if (r % 7 === 4 && x & 1) notes++; });
  try { for (; f < 4000; f++) { play(v); rt.runFrame(); ahead = Math.max(ahead, rt.t / FRAME - rt.shown - 1); } } catch (e) { err = e; }
  check(!err && ahead < 56 && notes > 100, 'the page alone for ' + f + ' frames: ' + (err ? err.message : 'nothing thrown, the clock at most ' + ahead.toFixed(1) + ' frames ahead') + ', ' + notes + ' sounds started');
}
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
