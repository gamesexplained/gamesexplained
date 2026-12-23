'use strict';
// The Play tab as it is published, on a clean checkout: the page's own blocks (the port, the page's
// machine and its pacing) run in node, beside the game's own code on the kit's C64
// (port/test/lib.js), started from listing.json at the game's entry, $8000.
// - The page's port in lockstep with the game (port/test/lockstep.js): the title, the menu and the
//   demonstration, one player, two and practice, pauses, and sessions that change both memories
//   alike to reach every level, the split, the Sparx that chase, the last life, the high score and
//   the crash screen. At every checkpoint all of RAM, colour RAM and the registers written to the
//   video chip and the SID are the same.
// - The memory the page carries, the game's code left out, plays as the whole memory does: every byte
//   outside the code and the stack the same on each frame.
// - The page keeps the C64's pace and draws its picture. With the same numbers for chance on both,
//   the title, the demonstration and a game stay within a few frames of the C64, and each picture is
//   the C64's but for the step a sprite's flicker is on. In play the passes in the same frames are
//   compared as well, on high levels and with every Sparx out.
// - The page alone, played on each choice of the menu and from each level of the picker, never
//   throws, and its clock stays within the frames it keeps.
// - play.html is what port/scripts/build-play.js makes of the port.
//   node games/c64/qix/test_play.js [frames a session, default 600]
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
globalThis.window = globalThis;                    // the page's scripts hand over on window
g.lib('c64', 'collide');
const PAGE = 'play.html', page = g.read(PAGE);
const blocks = [...page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)].map(m => m[1]);
const GIVES = { 'port/src/core.js': 'QixPort', 'port/page/runtime.js': 'QixPage' };
for (const b of Object.keys(GIVES)) if (!blocks.includes(b)) { console.log('FAIL: play.html has no ' + b); process.exit(1); }
for (const b of blocks) g.run(PAGE, b, GIVES[b] || 'QixGroups');
const { QixPort, QixPage, C64 } = globalThis;
const cost = JSON.parse(/^window\.QIX_COST = (.*);$/m.exec(page)[1]);
const data = JSON.parse(/<script type="application\/json" id="qix-data">([^<]*)<\/script>/.exec(page)[1]);
const lib = require('./port/test/lib.js');
const { run, FORCED, KIND } = require('./port/test/lockstep.js');
const { describe } = require(path.join(ROOT, 'kit/c64/lockstep.js'));
const { FRAME } = lib, FRAMES = +(process.argv[2] || 600);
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
  let checked = 0, ok = true, P = null;
  const used = new Set(), KINDS = ['idle', 'cut', 'one', 'two', 'practice', 'pause', 'still', ...Object.keys(FORCED)];
  // the seeds and the lengths that reach every routine
  const SEED = { cut: 3, far: 3, chase: 3 };
  const LONG = { idle: 6400, cut: 4600, levels: 2000, hints: 2100, levels2: 2100, drill: 1500, far: 3200, sparx: 1100, scores: 1600, split: 1700, pause: 900, chase: 1900 };
  for (const kind of KINDS) {
    const out = run({ kind, seed: SEED[kind] || 1, frames: Math.max(LONG[kind] || 0, FRAMES), port: QixPort });
    checked += out.checked; P = out.P;
    for (const u of out.used) used.add(u);
    if (!out.res.ok) { ok = false; console.log('  ' + kind + ': ' + describe(out.res)); }
  }
  check(ok && checked > KINDS.length * 2000, KINDS.length + ' sessions in step with the game\'s code, ' + checked + ' comparisons');
  // finish_line's way out for a line with no edge at its start is port/test/routines.js's to check;
  // msg_drive_error answers a load that fails, and the page has no loads; line_start makes two others
  for (const u of ['chased_down', 'msg_drive_error', 'line_start']) used.add(u);
  const left = Object.keys(P).filter(k => typeof P[k] === 'function' && /_/.test(k) && !used.has(k));
  check(left.length === 0, 'they run ' + (used.size - 3) + ' of the port\'s routines' + (left.length ? ', all but ' + left.join(', ') : ''));
}
// ---- the page beside the C64
const KEYN = Object.fromEntries(Object.entries(lib.KEY).map(([k, v]) => [v, k]));
const give = (rt, v) => { rt.input.joy = v.joy; rt.input.joy1 = v.joy1; rt.input.keys = new Set([...v.keys].map(k => KEYN[k])); };
const machine = seed => { const m = lib.boot(), h = lib.hooks(seed, lib.newLog()); for (const a of [0xF4A5, 0xFFBD, 0xFFBA]) m.hooks[a] = h[a]; return m; };
const hand = M => ({ M, joy: 0x1F, joy1: 0x1F, keys: new Set() });
// f() at each pass of the page, once its clock reaches it
const onPass = (rt, f) => { const q = rt.P.qix_step; rt.P.qix_step = () => { f(); return q(); }; };
{
  const whole = Object.assign({}, data, { ram: lib.boot().save().ram }), code = new Uint8Array(65536);
  for (const r of g.json('listing.json').records) if (r.t === 'code') for (let i = 0; i < r.b.length; i++) { const a = r.a + i; code[a] = 1; if (a >= 0xE000 && a < 0xFF40) code[a - 0xA000] = 1; else if (a >= 0x4000 && a < 0x5F40) code[a + 0xA000] = 1; }
  for (let a = 0x1688; a <= 0x16BC; a++) code[a] = 1;
  let first = null, n = 0;
  for (const [kind, frames] of [['idle', 4200], ['levels', 2000], ['two', 1500], ['practice', 900], ['far', 1500]]) {
    const a = QixPage.create({ data, cost }), b = QixPage.create({ data: whole, cost }), v = hand(b.M), play = lib.player(KIND[kind] || kind, 5), r = lib.rng(162);
    for (let f = 1; f < frames && !first; f++) {
      play(v);
      if (FORCED[kind] && b.M[0xFFFF] === 0x83) FORCED[kind]((x, y) => { a.M[x] = y; b.M[x] = y; }, b.M, r, f, f);
      give(a, v); give(b, v); a.runFrame(); b.runFrame(); n++;
      if (f % 5) continue;
      for (let x = 2; x < 65536; x++) if (a.M[x] !== b.M[x] && !code[x] && (x < 0x100 || x > 0x1FF)) { first = kind + ', frame ' + f + ', $' + x.toString(16); break; }
    }
  }
  check(!first, 'the memory the page carries plays as the whole memory does, ' + n + ' frames' + (first ? ': ' + first : ''));
}
// chance the same on both: the raster line random_range and shuffle_tunes take (lib.js, beam), the
// noise by how often it was read, and the timers still
const pair = seed => {
  const m = lib.boot(), h = lib.hooks(seed, lib.newLog()), rt = QixPage.create({ data, cost });
  for (const a of [0xF4A5, 0xFFBD, 0xFFBA, 0xA5B9, 0x16D7, 0x16DD]) m.hooks[a] = h[a];
  const noise = () => { let n = 0; return () => { let x = Math.imul(++n * 1000 ^ 0x5BD1E995, 0x2C1B3C6D); x = Math.imul(x ^ x >>> 13, 0x297A2D39); return (x ^ x >>> 15) >>> 8 & 255; }; };
  const n1 = noise(), n2 = noise(), io = m.ioRead, sid = rt.P.io.sidRead;
  m.ioRead = function (a) { return (a & 0xFE0F) === 0xDC04 ? 0 : (a & 0xFC1F) === 0xD41B ? n1() : io.call(this, a); };
  rt.P.io.sidRead = r => ((r & 31) === 0x1B ? n2() : sid(r));
  rt.P.io.beam = () => lib.beam(rt.M, seed);
  return { m, rt };
};
for (const [kind, seed, frames, every] of [['idle', 1, 7300, 211], ['one', 3, 2360, 101]]) {
  const { m, rt } = pair(seed), rec = m.screen(), play = lib.player(kind, seed), v = lib.view(m), pic = F => C64.renderFrame(F).px.slice();
  const NEAR = 30, turns = [[], []], win = [];
  let want = null, drawn = 0, same = 0, worst = 0, off = 0, passes = [0, 0], apart = 0;
  m.onPass = () => { passes[0]++; return false; }; onPass(rt, () => { passes[1]++; });
  for (let i = 1; i < frames; i++) {
    play(v); give(rt, m);
    const F = rec.frame(), n = Math.floor(m.cpu.cycles / FRAME) - 1;
    rt.runUntil((n + 1) * FRAME);
    [m.ram, rt.M].forEach((M, k) => { const s = [0x83, 0xC4].includes(M[0xFFFF]) ? M[0xFFFF] : 0, T = turns[k]; if (!T.length || s !== T[T.length - 1][1]) { if (T.length && i - T[T.length - 1][0] < 5) T.pop(); if (!T.length || s !== T[T.length - 1][1]) T.push([i, s]); } });
    apart = Math.max(apart, Math.abs(passes[0] - passes[1]));
    // the C64's picture among the page's of the frames about it
    const k = i % every;
    if (k > every - NEAR || k <= NEAR) win.push(pic(rt.frameAt(n)));
    if (k === 0) want = pic(F);
    if (k !== NEAR || !want) { if (k === NEAR) win.length = 0; continue; }
    let best = Infinity;
    for (const q of win) { let d = 0; for (let x = 0; x < q.length && d < best; x++) if (q[x] !== want[x]) d++; best = Math.min(best, d); }
    drawn++; if (!best) same++; worst = Math.max(worst, best);
    want = null; win.length = 0;
  }
  const ok = turns[0].map(x => x[1]).join() === turns[1].map(x => x[1]).join(), late = turns[0].map((x, i) => Math.abs(x[0] - (turns[1][i] || [1e9])[0]));
  check(ok && Math.max(...late) <= 30 && apart <= 8 && drawn > 20 && worst <= 200, kind + ': each screen within ' + Math.max(...late) + ' frames of the C64\'s, ' + (passes[0] ? 'never more than ' + apart + ' of ' + passes[0] + ' passes apart, ' : '') + same + ' of ' + drawn + ' pictures the same in every pixel, the rest but for ' + worst + ' of the 104,448');
}
// play: passes in stretches of 200 frames with the marker alive and the field open on both
for (const [kind, seed] of [['practice', 2], ['far', 3], ['sparx', 3]]) {
  const rate = f => {
    let passes = 0, frames = 0, last = 0, quiet = 0;
    const got = [];
    return { pass() { passes++; quiet = 0; }, frame() { frames++; if (++quiet > 6) { last = passes; frames = 0; } else if (frames === 100) { got.push(passes - last); last = passes; frames = 0; } }, got };
  };
  const steady = a => { const s = a.slice().sort((x, y) => x - y); return s.reduce((x, y) => x + y, 0) / s.length; };
  const m = machine(seed), G = rate(), v = lib.view(m), play = lib.player(KIND[kind] || kind, seed), r = lib.rng(7);
  let n = 0;
  m.onPass = () => { G.pass(); if (FORCED[kind]) FORCED[kind]((a, x) => { m.ram[a] = x; }, m.ram, r, ++n, n); return false; };
  for (let i = 1; i < 3000; i++) { play(v); m.runFrames(1); G.frame(); }
  const rt = QixPage.create({ data, cost }), H = rate(), w = hand(rt.M), play2 = lib.player(KIND[kind] || kind, seed), r2 = lib.rng(7);
  let k = 0;
  onPass(rt, () => { H.pass(); if (FORCED[kind]) FORCED[kind]((a, x) => { rt.M[a] = x; }, rt.M, r2, ++k, k); });
  for (let i = 1; i < 3000; i++) { play2(w); give(rt, w); rt.runFrame(); H.frame(); }
  const a = steady(G.got), b = steady(H.got);
  check(G.got.length > 5 && H.got.length > 5 && Math.abs(a - b) < 1.5, kind + ': ' + b.toFixed(1) + ' passes in 100 frames of play on the page, ' + a.toFixed(1) + ' on the C64');
}
// ---- the page alone
{
  let ahead = 0, err = null, writes = 0, f = 0;
  const levels = new Set();
  for (const [kind, level] of [['one', 1], ['two', 1], ['practice', 1], ['pause', 1], ['still', 2], ...[3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(n => ['one', n])]) {
    const rt = QixPage.create({ data, cost }), play = lib.player(kind, 11 + level), v = hand(rt.M);
    rt.P.startLevel = level;
    rt.onSid(() => { writes++; });
    try { for (let i = 0; i < (level > 1 ? 800 : 2000) && !err; i++, f++) { play(v); give(rt, v); rt.runFrame(); if (rt.M[0xFFFF] === 0x83) levels.add(rt.M[0xB7]); ahead = Math.max(ahead, rt.t / FRAME - rt.shown - 1); } } catch (e) { err = e; console.log(e.stack); }
  }
  check(!err && ahead < 13 && writes > 4000 && [3, 7, 12].every(n => levels.has(n)), 'the page alone for ' + f + ' frames, from every level: ' + (err ? err.message : 'nothing thrown, the clock at most ' + ahead.toFixed(1) + ' frames ahead') + ', ' + writes + ' writes to the SID');
}
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
