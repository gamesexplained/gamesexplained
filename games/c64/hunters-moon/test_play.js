'use strict';
// The Play tab as it is published, on a clean checkout: the page's own blocks (the port, the page's
// machine and its pacing) run in node, beside the game's own code on the kit's C64 (port/test/lib.js),
// started from listing.json at the game's cold start ($190C).
// - The page's port in lockstep with the game (port/test/lockstep.js): the title and its menu, one player
//   and two, the starts in the first four star systems, the pause menu and Off-Duty mode, levels of
//   every type, starmaps, bonus rounds, hits on every kind of brick, the three engines, scores and names,
//   and the ending. At every checkpoint, a stop before each routine of the main loop, all of RAM but the
//   stack, colour RAM and the registers written to the video chip and the SID are the same.
// - The memory the page carries, the game's code left out, plays as the whole memory does.
// - The page keeps the C64's pace, given the same stick: the world moves the same steps.
// - The page draws the C64's picture: of the frames of the title, of play and of the ending on which both
//   stand at the same moment, most are the same in every pixel, and none is far off for long.
// - The page alone, played for 6,000 frames with pauses and Q among the rest, never throws, and its clock
//   is never further ahead of the frame shown than the frames it keeps.
// - play.html is what port/scripts/build-play.js makes of the port, and port/src/names.js what
//   symbols.json gives.
//   node games/c64/hunters-moon/test_play.js [frames a session, default 800]
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
globalThis.window = globalThis;                    // the page's scripts hand over on window
g.lib('c64', 'sid');
const PAGE = 'play.html', page = g.read(PAGE);
const blocks = [...page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)].map(m => m[1]);
const GIVES = { 'port/src/core.js': 'HunterPort', 'port/src/names.js': 'HunterNames', 'port/page/runtime.js': 'HunterPage' };
for (const b of Object.keys(GIVES)) if (!blocks.includes(b)) { console.log('FAIL: play.html has no ' + b); process.exit(1); }
for (const b of blocks) g.run(PAGE, b, GIVES[b] || 'HunterGroups');
const { HunterPort, HunterPage, C64 } = globalThis;
const cost = JSON.parse(/^window\.HUNTER_COST = (.*);$/m.exec(page)[1]);
const data = JSON.parse(/<script type="application\/json" id="hunter-data">([^<]*)<\/script>/.exec(page)[1]);
const lib = require('./port/test/lib.js');
const { run } = require('./port/test/lockstep.js');
const { describe } = require(path.join(ROOT, 'kit/c64/lockstep.js'));
const { N, FRAME } = lib, FRAMES = +(process.argv[2] || 800);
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
  let looks = 0, n = 0, ok = true;
  const forced = ['levels', 'any', 'bonus', 'cells', 'scores', 'second', 'ending', 'carry', 'roam', 'hits', 'engines', 'swing', 'quit'];
  for (const kind of ['idle', 'menu', 'one', 'two', 'key2', 'key3', 'key4', 'pause', 'setup', ...forced]) {
    n++;
    const { res, checked, off } = run({ kind, seed: 1, frames: FRAMES, port: HunterPort });
    looks += checked;
    if (!res.ok) { ok = false; console.log('  ' + kind + ': ' + describe(res) + (off ? JSON.stringify(off).slice(0, 400) : '')); }
  }
  check(ok && looks > n * FRAMES * 20, n + ' sessions of ' + FRAMES + ' frames in step with the game\'s code, ' + looks + ' comparisons');
}

// ---- the page beside the C64
const KEYN = Object.fromEntries(Object.entries(lib.KEY).map(([k, v]) => [v, k]));
const give = (rt, m) => { rt.input.joy = m.joy; rt.input.joy1 = m.joy1; rt.input.keys = new Set([...m.keys].map(k => KEYN[k])); };
// random numbers that go by the frame, the same for the game and the page however often each asks
const noise = M => Math.imul(M[N.frames] * 197 + M[N.title_ticks] * 31 + 91, 0x9E3779B1) >>> 13 & 255;
const listen = m => { const rd = m.ioRead; m.ioRead = function (a) { return a === 0xD41B ? noise(m.ram) : rd.call(this, a); }; return m; };
const open = d => { const rt = HunterPage.create({ data: d, cost, noise: () => noise(rt.M) }); return rt; };
{
  // the page's memory without the game's code, beside the whole of it
  const a = open(data), b = open(lib.boot().save()), play = lib.player('one', 5), v = lib.view({ ram: a.M, keys: new Set(), joy: 0x1F, joy1: 0x1F });
  const code = new Uint8Array(65536);
  for (const r of JSON.parse(g.read('listing.json')).records) if (r.t === 'code' && r.a >= 0x100) for (let i = 0; i < r.b.length; i++) code[r.a + i] = 1;
  const { UNREAD } = require('./port/scripts/pack-data.js');
  for (const [x, y] of UNREAD) code.fill(1, x, y + 1);
  let bad = -1, at = 0;
  for (let f = 0; f < 700 && bad < 0; f++) {
    play(v); a.input.joy = b.input.joy = v.joy;
    a.runFrame(); b.runFrame(); at = f;
    for (let i = 0; i < 65536; i++) if (a.M[i] !== b.M[i] && !code[i] && (i < 0x100 || i > 0x1FF)) { bad = i; break; }
  }
  check(bad < 0, 'the page\'s memory, the game\'s code left out, plays as the whole does' + (bad < 0 ? '' : ': $' + bad.toString(16) + ' differs at frame ' + at));
}
{
  // the steps the world has moved in ten seconds of a level, one level in every nine, the ship standing
  // still under a shield
  let far = 0, steps = 0, levels = 0;
  for (let level = 2; level < 128; level += 9) {
    const m = listen(lib.boot()), rt = open(data), count = rt.P.count, both = [m.ram, rt.M];
    let a = 0, b = 0, f = 0;
    m.hooks[0x3547] = () => { a++; return false; };
    rt.P.count = function (k, n) { if (k === 'erase') b++; return count.call(this, k, n); };
    const go = joy => { m.joy = rt.input.joy = joy; m.runFrames(1); rt.runFrame(); f++; };
    const inPlay = () => both.every(M => !(M[N.level_frozen] & 0x80) && M[0xFFFF] === 0x1A);
    const launch = () => { const by = f + 1200; while (!inPlay() && f < by) go(f % 40 < 6 ? 0x0F : 0x1F); };
    launch(); go(0x1F);
    for (const M of both) { M[N.level] = level; M[N.ship_lost] = 0xFF; M[N.frames] = 0; }
    for (let i = 0; i < 60; i++) go(0x1F);
    launch();
    a = b = 0;
    for (let i = 0; i < 500 && inPlay(); i++) { for (const M of both) M[N.shield_on] = 0xFF; go(0x1F); }
    steps += a; levels++; far = Math.max(far, Math.abs(a - b));
  }
  check(steps > 700 && far <= 2, 'the pace: ' + steps + ' steps of the world on ' + levels + ' levels of the C64\'s, and the page never more than ' + far + ' away');
}
{
  // picture by picture, the page's looked for within LAG frames of the C64's
  const LAG = 5;
  const PLAY = F => 'p' + [N.frames, N.step_frame, N.view_col, N.view_row, N.level, N.fine_x, N.fine_y, N.star_pattern, N.level_frozen].map(a => F.mem[a]).join();
  const END = F => ((F.cia2[0] & 3) === 1 ? 'e' + [N.end_stage, N.end_stage5_time, N.end_stage4_key, N.end_stage4_delay, N.end_stage3_delay, N.end_stage2_delay, N.end_stage1_delay, N.end_y_16, N.end_y_1, N.end_y_15, N.end_twinkle_delay, N.end_half_rate].map(a => F.mem[a]).join() : null);
  // the share of the frames looked at that must be the same, and the pixels one may differ by when it is
  // not: in play the ship's top layer and the shield gauge can blink a frame apart, 60 or so of them
  for (const [name, kind, key, from, to, want, few, rate] of [['the title', 'idle', PLAY, 60, 700, 500, 0.7, 0.98], ['play', 'one', PLAY, 160, 900, 600, 0.4, 0.85], ['the ending', 'ending', END, 340, 900, 300, 0.6, 0.95]]) {
    const m = listen(lib.boot()), rt = open(data), rec = m.screen(), play = lib.player(kind === 'ending' ? 'one' : kind, 1), v = lib.view(m), T = [], O = [];
    let looked = 0, same = 0, near = 0, forced = false;
    for (let f = 0; f < to; f++) {
      play(v); give(rt, m);
      if (kind === 'ending' && !forced && f > 300 && !m.ram[N.level_frozen]) { forced = true; for (const M of [m.ram, rt.M]) { M[N.level] = 0x80; M[N.system] = 15; M[N.ship_lost] = 0xFF; M[N.frames] = 0; } }
      const F = rec.frame(), H = rt.runFrame();
      if (f < from) continue;
      T.push([key(F), C64.renderFrame(F).px.slice()]); O.push([key(H), C64.renderFrame(H).px.slice()]);
      if (T.length <= 2 * LAG) continue;
      const t = T[LAG]; let o = null;
      if (t[0]) for (let d = 0; d <= 2 * LAG && !o; d++) { const c = O[LAG + (d & 1 ? d + 1 >> 1 : -(d >> 1))]; if (c && c[0] === t[0]) o = c; }
      T.shift(); O.shift();
      if (!o) continue;
      looked++;
      let d = 0; for (let i = 0; i < t[1].length; i++) if (t[1][i] !== o[1][i]) d++;
      if (!d) same++;
      if (d < 100) near++;
    }
    check(looked >= want && same >= looked * few && near >= looked * rate, 'the picture of ' + name + ': of ' + looked + ' frames ' + same + ' the same in every pixel, ' + near + ' but for fewer than 100');
  }
}

// ---- the page alone
{
  let ahead = 0, err = null, notes = 0, f = 0;
  for (const kind of ['pause', 'quit', 'setup']) {
    const rt = HunterPage.create({ data, cost, seed: 12345 }), play = lib.player(kind, 11);
    const keys = { add: k => rt.input.keys.add(KEYN[k]), clear: () => rt.input.keys.clear() };
    const v = { M: rt.M, keys, set joy(x) { rt.input.joy = x; }, set joy1(x) { rt.input.joy1 = x; } };
    rt.onSid((r, x) => { if (r % 7 === 4 && x & 1) notes++; });
    try { for (let i = 0; i < 2000; i++, f++) { play(v); rt.runFrame(); ahead = Math.max(ahead, rt.t / FRAME - rt.shown - 1); } } catch (e) { err = err || e; }
  }
  check(!err && ahead < 11, 'the page alone for ' + f + ' frames: ' + (err ? err.stack : 'nothing thrown, the clock at most ' + ahead.toFixed(1) + ' frames ahead') + ', ' + notes + ' sounds started');
}
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
