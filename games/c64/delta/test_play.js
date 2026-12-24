'use strict';
// The Play tab as it is published, on a clean checkout: the page's own blocks (the port, the page's
// machine and its pacing) run in node, beside the game's own code on the kit's C64
// (port/test/lib.js), started from listing.json at the game's entry, $1770.
// - The page's port in lockstep with the game (port/test/lockstep.js): the title and its
//   demonstration, one player and two, on sticks and on the keyboard, with effects and with music, and
//   sessions that change both memories alike to reach every stage, the ending, the shop, the boss,
//   the high-score table and every kind of enemy fire. Once a frame all of RAM, colour RAM and the
//   registers written to the video chip and the SID are the same.
// - The memory the page carries, the game's code left out, plays as the whole memory does: every byte
//   outside the code and the stack the same on each frame.
// - The page keeps the C64's pace and draws its picture: on the title and in play, given the same
//   stick on the same frames, its main loop goes round as often, and most pictures are the same in
//   every pixel, the rest but for two lines at most. With every weapon owned, when the C64 drops
//   frames, it stays within a few of them.
// - The page alone, played for 4,000 frames, never throws, and its clock is never more than two
//   frames ahead of the frame shown.
// - play.html is what port/scripts/build-play.js makes of the port.
//   node games/c64/delta/test_play.js [frames a session, default 900]
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
globalThis.window = globalThis;                    // the page's scripts hand over on window
g.lib('c64', 'collide');
const PAGE = 'play.html', page = g.read(PAGE);
const blocks = [...page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)].map(m => m[1]);
const GIVES = { 'port/src/core.js': 'DeltaPort', 'port/src/vars.js': 'DeltaVars', 'port/page/runtime.js': 'DeltaPage' };
for (const b of Object.keys(GIVES)) if (!blocks.includes(b)) { console.log('FAIL: play.html has no ' + b); process.exit(1); }
for (const b of blocks) g.run(PAGE, b, GIVES[b] || 'DeltaGroups');
const { DeltaPort, DeltaPage, C64 } = globalThis;
const cost = JSON.parse(/^window\.DELTA_COST = (.*);$/m.exec(page)[1]);
const data = JSON.parse(/<script type="application\/json" id="delta-data">([^<]*)<\/script>/.exec(page)[1]);
const lib = require('./port/test/lib.js');
const { run, KINDS, FORCED, KIND } = require('./port/test/lockstep.js');
const { describe } = require(path.join(ROOT, 'kit/c64/lockstep.js'));
const { FRAME } = lib, FRAMES = +(process.argv[2] || 900);
let fails = 0;
const T0 = Date.now(), took = () => ' (' + ((Date.now() - T0) / 1000).toFixed(0) + ' s)';
const check = (ok, what) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + what + took()); };

{
  const texts = blocks.every(b => page.includes('/* ' + b + ' */\n' + fs.readFileSync(path.join(__dirname, b), 'utf8').replace(/<\/script/gi, '<\\/script')));
  const srcs = fs.readdirSync(path.join(__dirname, 'port/src')).every(f => blocks.includes('port/src/' + f));
  check(texts && srcs && page === require('./port/scripts/build-play.js').make(), 'play.html is what port/ makes');
}
// ---- in lockstep with the game
{
  let passes = 0, ok = true;
  const used = new Set();
  let P = null;
  for (const kind of KINDS) {
    const out = run({ kind, seed: 1, frames: { idle: 2600, ending: 3000, sharp: 1500, odd: 1800 }[kind] || FRAMES, port: DeltaPort });
    passes += out.res.passes; P = out.P;
    for (const u of out.used) used.add(u);
    if (!out.res.ok) { ok = false; console.log('  ' + kind + ': ' + describe(out.res)); }
  }
  check(ok && passes > KINDS.length * 800, KINDS.length + ' sessions in step with the game\'s code, ' + passes + ' passes');
  const left = Object.keys(P).filter(k => typeof P[k] === 'function' && /_/.test(k) && !used.has(k));
  check(!left.length, 'they run ' + used.size + ' of the port\'s routines' + (left.length ? ', all but ' + left.join(', ') : ''));
}
// ---- the page beside the C64
const KEYN = Object.fromEntries(Object.entries(lib.KEY).map(([k, v]) => [v, k]));
const give = (rt, m) => { rt.input.joy = m.joy; rt.input.joy1 = m.joy1; rt.input.keys = new Set([...m.keys].map(k => KEYN[k])); };
const passesOf = rt => { const c = { n: 0 }, f = rt.P.sfx_queue_service; rt.P.sfx_queue_service = () => { c.n++; return f(); }; return c; };
{
  const whole = Object.assign({}, data, { ram: lib.boot().save().ram }), code = new Uint8Array(65536);
  for (const r of g.json('listing.json').records) if (r.t === 'code') code.fill(1, r.a, r.a + r.b.length);
  let first = null, n = 0;
  for (const [kind, frames] of [['idle', 1600], ['armed', 1500], ['music', 700]]) {
    const a = DeltaPage.create({ data, cost }), b = DeltaPage.create({ data: whole, cost }), m = lib.boot();
    const play = lib.player(KIND[kind] || kind, 5), v = lib.view(m), r = lib.rng(162);
    for (let f = 1; f < frames && !first; f++) {
      m.ram.set(b.M); play(v);
      if (FORCED[kind]) FORCED[kind](f, (x, y) => { m.ram[x] = y; a.M[x] = y; b.M[x] = y; }, m.ram, r);
      give(a, m); give(b, m); a.runFrame(); b.runFrame(); n++;
      for (let x = 2; x < 65536; x++) if (a.M[x] !== b.M[x] && !code[x] && (x < 0x100 || x > 0x1FF)) { first = kind + ', frame ' + f + ', $' + x.toString(16); break; }
    }
  }
  check(!first, 'the memory the page carries plays as the whole memory does, ' + n + ' frames' + (first ? ': ' + first : ''));
}
for (const [kind, seed, frames] of [['idle', 1, 1800], ['one', 1, 1500]]) {
  const m = lib.boot(), rt = DeltaPage.create({ data, cost }), count = passesOf(rt), rec = m.screen(), play = lib.player(kind, seed), v = lib.view(m);
  let game_ = 0, apart = 0, drawn = 0, same = 0, worst = 0;
  m.onPass = () => { game_++; return false; };
  for (let i = 1; i < frames; i++) {
    play(v); give(rt, m);
    const F = rec.frame(), n = Math.floor(m.cpu.cycles / FRAME) - 1;
    rt.runUntil((n + 1) * FRAME);
    apart = Math.max(apart, Math.abs(count.n - game_));
    if (i < 5 || i % 7) continue;
    const H = rt.frameAt(n);
    if (!H || H.frame !== n) continue;
    const p = C64.renderFrame(F).px, q = C64.renderFrame(H).px, rows = new Set();
    for (let k = 0; k < p.length; k++) if (p[k] !== q[k]) rows.add(Math.floor(k / 384));
    drawn++; if (!rows.size) same++; worst = Math.max(worst, rows.size);
  }
  check(apart <= 1 && drawn > 180 && same > drawn * 0.9 && worst <= 2, kind + ': ' + count.n + ' passes on the page and ' + game_ + ' on the C64, never more than ' + apart + ' apart; ' + same + ' of ' + drawn + ' pictures the same in every pixel, the rest but for ' + worst + ' lines');
}
{
  const m = lib.boot(), rt = DeltaPage.create({ data, cost }), count = passesOf(rt), play = lib.player('one', 1), v = lib.view(m), r = lib.rng(38);
  let game_ = 0, apart = 0;
  m.onPass = () => { game_++; return false; };
  for (let i = 1; i < 3300; i++) {
    play(v); FORCED.armed(i, (a, x) => { m.ram[a] = x; rt.M[a] = x; }, m.ram, r); give(rt, m);
    m.runFrames(1); rt.runUntil(m.cpu.cycles);
    apart = Math.max(apart, Math.abs(count.n - game_));
  }
  check(apart <= 8, 'every weapon owned: ' + count.n + ' passes on the page and ' + game_ + ' on the C64, never more than ' + apart + ' apart');
}
// ---- the page alone
{
  const rt = DeltaPage.create({ data, cost }), play = lib.player('one', 11);
  const keys = { add: k => rt.input.keys.add(KEYN[k]), clear: () => rt.input.keys.clear() };
  const v = { M: rt.M, keys, set joy(x) { rt.input.joy = x; }, set joy1(x) { rt.input.joy1 = x; } };
  let ahead = 0, err = null, writes = 0, f = 0;
  rt.onSid(() => { writes++; });
  try { for (; f < 4000; f++) { play(v); rt.runFrame(); ahead = Math.max(ahead, rt.t / FRAME - rt.shown - 1); } } catch (e) { err = e; }
  check(!err && ahead < 2 && writes > 4000, 'the page alone for ' + f + ' frames: ' + (err ? err.message : 'nothing thrown, the clock at most ' + ahead.toFixed(1) + ' frames ahead') + ', ' + writes + ' writes to the SID');
}
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
