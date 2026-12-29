'use strict';
// The Play tab as it is published, on a clean checkout: the page's own blocks (the port, the page's
// machine and its pacing) run in node, beside the game's own code on the kit's C64
// (port/test/lib.js), started from listing.json at the game's first instruction ($0900).
// - The page's port in lockstep with the game (port/test/lockstep.js): the title's round and the
//   demonstration, its keys, one player and two on one stick and on two, pauses, whole wave lists,
//   the fifteen Dreadnoughts, mines and bullets by the dozen, landings, the fuel rod chamber won and
//   run out, the take-off, the round past the fifteenth, the hall of fame, scores and lives going
//   round. At every checkpoint, one a frame or more, all of RAM but the stack, colour RAM and the
//   registers written to the video chip and the SID are the same.
// - The memory the page carries, the game's code left out, plays as the whole memory does: every
//   byte outside the code and the stack the same on each of 600 frames.
// - The page keeps the C64's pace, given the same random numbers and the same stick: a game's passes
//   stay within 6 of the C64's, and the title's round within 12 frames.
// - The page draws the C64's picture: of the frames of the title's round and the demonstration on
//   which both stand at the same moment, nearly all are the same in every pixel.
// - The page alone, played for 4,000 frames with pauses and CLR/HOME among the rest, never throws,
//   and its clock is never further ahead of the frame shown than the frames it keeps (it runs ahead
//   while a Dreadnought is built, which takes the game some 27 frames).
// - play.html is what port/scripts/build-play.js makes of the port, and port/src/names.js what
//   symbols.json gives.
//   node games/c64/uridium/test_play.js [frames a session, default 2000]
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
globalThis.window = globalThis;                    // the page's scripts hand over on window
g.lib('c64', 'sid');
const PAGE = 'play.html', page = g.read(PAGE);
const blocks = [...page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)].map(m => m[1]);
const GIVES = { 'port/src/core.js': 'UridiumPort', 'port/src/names.js': 'UridiumNames', 'port/page/runtime.js': 'UridiumPage' };
for (const b of Object.keys(GIVES)) if (!blocks.includes(b)) { console.log('FAIL: play.html has no ' + b); process.exit(1); }
for (const b of blocks) g.run(PAGE, b, GIVES[b] || 'UridiumGroups');
const { UridiumPort, UridiumPage, C64 } = globalThis;
const cost = JSON.parse(/^window\.URIDIUM_COST = (.*);$/m.exec(page)[1]);
const data = JSON.parse(/<script type="application\/json" id="uridium-data">([^<]*)<\/script>/.exec(page)[1]);
const lib = require('./port/test/lib.js');
const { run } = require('./port/test/lockstep.js');
const { describe } = require(path.join(ROOT, 'kit/c64/lockstep.js'));
const { N, FRAME } = lib, FRAMES = +(process.argv[2] || 2000);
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
  let passes = 0, looks = 0, n = 0, ok = true;
  for (const [kind, seed] of ['idle', 'tour', 'message', 'keys', 'one', 'two', 'sticks', 'pause', 'whole', 'levels', 'hot', 'land', 'late', 'round', 'scores', 'second', 'carry', 'flight'].map(k => [k, 1])) {
    n++;
    const { res, checked, off } = run({ kind, seed, frames: FRAMES, port: UridiumPort });
    passes += res.passes; looks += checked;
    if (!res.ok) { ok = false; console.log('  ' + kind + ' ' + seed + ': ' + describe(res) + (off ? JSON.stringify(off).slice(0, 400) : '')); }
  }
  check(ok && looks > n * FRAMES * 0.8, n + ' sessions of ' + FRAMES + ' frames in step with the game\'s code, ' + looks + ' comparisons, ' + passes + ' passes of play');
}

// ---- the page beside the C64
const KEYN = Object.fromEntries(Object.entries(lib.KEY).map(([k, v]) => [v, k]));
const give = (rt, m) => { rt.input.joy = m.joy; rt.input.joy1 = m.joy1; rt.input.keys = new Set([...m.keys].map(k => KEYN[k])); };
// the noise voice's bytes, the same for the game and the page
const noise = seed => { const r = lib.rng(seed); return () => r(256); };
const listen = (m, seed) => { const next = noise(seed), rd = m.ioRead; m.ioRead = function (a) { return a === 0xD41B ? next() : rd.call(this, a); }; return m; };
{
  const whole = Object.assign({}, data, { ram: lib.boot().save().ram });
  const a = UridiumPage.create({ data, cost, noise: noise(3) }), b = UridiumPage.create({ data: whole, cost, noise: noise(3) }), m = lib.boot();
  const code = new Uint8Array(65536);
  for (const r of g.json('listing.json').records) if (r.t === 'code') code.fill(1, r.a, r.a + r.b.length);
  const play = lib.player('one', 5), v = Object.assign(lib.view(m), {});
  let first = null;
  for (let f = 0; f < 600 && !first; f++) {
    m.ram.set(b.M); play(v); give(a, m); give(b, m);
    a.runFrame(); b.runFrame();
    for (let x = 2; x < 65536; x++) if (!code[x] && (x < 0x100 || x > 0x1FF) && a.M[x] !== b.M[x]) { first = 'frame ' + f + ', $' + x.toString(16); break; }
  }
  check(!first, 'the memory the page carries plays as the whole memory does' + (first ? ': ' + first : ''));
}
{
  // a game: fire on the title, and the stick to and fro after
  const m = listen(lib.boot(), 5), rt = UridiumPage.create({ data, cost, noise: noise(5) });
  let game_ = 0, page_ = 0, apart = 0, f = 1;
  m.onPass = () => { game_++; return false; };
  const f0 = rt.P.manta_animate; rt.P.manta_animate = () => { page_++; f0(); };
  for (; f <= 1500; f++) {
    m.joy = f > 160 && f < 210 ? 0x0F : f > 700 ? [0x1F, 0x17, 0x0F, 0x1B][f >> 6 & 3] : 0x1F;
    give(rt, m);
    m.runCycles(f * FRAME - m.cpu.cycles); rt.runFrame();
    if (m.ram[N.manta_lost] || rt.M[N.manta_lost]) break;            // from here the still screens' pace
    apart = Math.max(apart, Math.abs(game_ - page_));
  }
  check(game_ > 300 && apart <= 6, 'the pace: ' + page_ + ' passes of play on the page and ' + game_ + ' on the C64 in ' + f + ' frames, never more than ' + apart + ' apart');
}
{
  // the title's round and its demonstration, picture by picture, the page's looked for within LAG
  // frames of the C64's
  const m = listen(lib.boot(), 7), rt = UridiumPage.create({ data, cost, noise: noise(7) }), rec = m.screen(), LAG = 12;
  const at = F => [N.frame, N.counter, N.map_pos, N.map_pos_hi, N.game_mode, N.count, N.frame_flag, N.playfield_bg, N.status_msg].map(a => F.mem[a]).join();
  const ours = new Map(), theirs = new Map(), kinds = {};
  let looked = 0, same = 0, lag = 0;
  for (let i = 1; i < 2700; i++) {
    const H = rt.runFrame(), F = rec.frame();
    if (i < 1480) continue;                                          // the last of the giant message on
    ours.set(i, [at(H), C64.renderFrame(H).px.slice()]); theirs.set(i, [at(F), C64.renderFrame(F).px.slice()]);
    ours.delete(i - 2 * LAG - 1); theirs.delete(i - 2 * LAG - 1);
    const t = theirs.get(i - LAG);
    if (!t) continue;
    for (let d = 0; d <= 2 * LAG; d++) {
      const k = i - LAG + (d & 1 ? d + 1 >> 1 : -(d >> 1)), o = ours.get(k);
      if (!o || o[0] !== t[0]) continue;
      looked++; lag = Math.max(lag, Math.abs(k - i + LAG)); kinds[t[0].split(',')[4]] = 1;
      if (Buffer.compare(Buffer.from(o[1]), Buffer.from(t[1])) === 0) same++;
      break;
    }
  }
  check(looked > 700 && same > looked * 0.95 && kinds[1], 'the picture: ' + same + ' of ' + looked + ' frames of the title\'s round and the demonstration the same in every pixel, at most ' + lag + ' frames apart');
}

// ---- the page alone
{
  const rt = UridiumPage.create({ data, cost, seed: 12345 }), play = lib.player('pause', 11);
  const keys = { add: k => rt.input.keys.add(KEYN[k]), delete: k => rt.input.keys.delete(KEYN[k]), clear: () => rt.input.keys.clear() };
  const v = { M: rt.M, keys, set joy(x) { rt.input.joy = x; }, set joy1(x) { rt.input.joy1 = x; } };
  let ahead = 0, err = null, notes = 0, f = 0;
  rt.onSid((r, x) => { if (r % 7 === 4 && x & 1) notes++; });
  try { for (; f < 4000; f++) { play(v); rt.runFrame(); ahead = Math.max(ahead, rt.t / FRAME - rt.shown - 1); } } catch (e) { err = e; }
  check(!err && ahead < 56, 'the page alone for ' + f + ' frames: ' + (err ? err.message : 'nothing thrown, the clock at most ' + ahead.toFixed(1) + ' frames ahead') + ', ' + notes + ' sounds started');
}
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
