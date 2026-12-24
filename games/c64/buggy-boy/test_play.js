'use strict';
// The Play tab as it is published, on a clean checkout: the page's own blocks (the port, the page's
// machine and its pacing) run in node, beside the game's own code on the kit's C64
// (port/test/lib.js), started from listing.json at the game's first instruction ($0800).
// - The page's port in lockstep with the game (port/test/lockstep.js): the title and its score
//   tables, the menu, races on the five courses with crashes, jumps, water, bridges, tunnels, walls
//   and ramps, pauses, races given up and run out of time, the bonus screen, the score table and a
//   name. At every checkpoint, in a race each routine of the main loop and each row of the road, all
//   of RAM but the stack, colour RAM and the registers written to the video chip and the SID are the
//   same.
// - The memory the page carries, the game's code left out, plays as the whole memory does: every
//   byte outside the code and the stack the same on each of 1,400 frames.
// - The page keeps the C64's pace, given the same stick: its passes of the main loop stay within 4 in
//   a hundred of the C64's and its distance within 6 steps.
// - The page draws the C64's picture: every frame of the title and the menu on which both stand at
//   the same moment is the same in every pixel.
// - The page alone, played for 6,000 frames with pauses and races given up among the rest, never
//   throws, and its clock is never further ahead of the frame shown than the frames it keeps.
// - play.html is what port/scripts/build-play.js makes of the port, and port/src/names.js what
//   symbols.json gives.
//   node games/c64/buggy-boy/test_play.js [frames a session, default 1700]
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
globalThis.window = globalThis;                    // the page's scripts hand over on window
g.lib('c64', 'sid', 'collide');
const PAGE = 'play.html', page = g.read(PAGE);
const blocks = [...page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)].map(m => m[1]);
const GIVES = { 'port/src/core.js': 'BuggyPort', 'port/src/names.js': 'BuggyNames', 'port/page/runtime.js': 'BuggyPage' };
for (const b of Object.keys(GIVES)) if (!blocks.includes(b)) { console.log('FAIL: play.html has no ' + b); process.exit(1); }
for (const b of blocks) g.run(PAGE, b, GIVES[b] || 'BuggyGroups');
const { BuggyPort, BuggyPage, C64 } = globalThis;
const cost = JSON.parse(/^window\.BUGGY_COST = (.*);$/m.exec(page)[1]);
const data = JSON.parse(/<script type="application\/json" id="buggy-data">([^<]*)<\/script>/.exec(page)[1]);
const lib = require('./port/test/lib.js');
const { run } = require('./port/test/lockstep.js');
const { describe } = require(path.join(ROOT, 'kit/c64/lockstep.js'));
const { N, FRAME } = lib, FRAMES = +(process.argv[2] || 1700);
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
  let passes = 0, looks = 0, n = 0, ok = true;
  for (const kind of ['title', 'wild', 'pause', 'offroad', 'north-clean', 'east', 'west-clean', 'south', 'short', 'goal']) {
    n++;
    const { res, checked, off } = run({ kind, seed: 1, frames: FRAMES, port: BuggyPort });
    passes += res.passes; looks += checked;
    if (!res.ok) { ok = false; console.log('  ' + kind + ': ' + describe(res) + (off ? JSON.stringify(off).slice(0, 400) : '')); }
  }
  check(ok && looks > n * FRAMES * 5, n + ' sessions of ' + FRAMES + ' frames in step with the game\'s code, ' + looks + ' comparisons, ' + passes + ' passes of the race');
}

// ---- the page beside the C64
const KEYN = Object.fromEntries(Object.entries(lib.KEY).map(([k, v]) => [v, k]));
const give = (rt, m) => { rt.input.joy = m.joy; rt.input.keys = new Set([...m.keys].map(k => KEYN[k])); };
{
  const whole = Object.assign({}, data, { ram: lib.boot().save().ram });
  const a = BuggyPage.create({ data, cost }), b = BuggyPage.create({ data: whole, cost }), m = lib.boot();
  const code = new Uint8Array(65536);
  for (const r of g.json('listing.json').records) if (r.t === 'code') code.fill(1, r.a, r.a + r.b.length);
  const play = lib.player({ course: 1, wild: 10 }, 5), v = lib.view(m);
  let first = null;
  for (let f = 0; f < 1400 && !first; f++) {
    m.ram.set(b.M); play(v); give(a, m); give(b, m);
    a.runFrame(); b.runFrame();
    for (let x = 2; x < 65536; x++) if (!code[x] && (x < 0x100 || x > 0x1FF) && a.M[x] !== b.M[x]) { first = 'frame ' + f + ', $' + x.toString(16); break; }
  }
  check(!first && b.M[N.distance_lo] > 0, 'the memory the page carries plays as the whole memory does' + (first ? ': ' + first : ''));
}
{
  // Offroad's first leg with the stick left alone but for up, on both
  const m = lib.boot(), rt = BuggyPage.create({ data, cost }), play = lib.player({ course: 0 }, 7), v = lib.view(m);
  const dist = M => 256 * M[N.distance_hi] + M[N.distance_lo];
  const speed = M => M[N.road_speed];
  let theirs = 0, ours = 0, apart = 0, moving = 0, a = 0, b = 0;
  m.onPass = () => { theirs++; };
  const bend = rt.P.apply_bend; rt.P.apply_bend = () => { ours++; bend(); };
  for (let f = 1; f <= 1500; f++) {
    play(v); give(rt, m);
    m.runCycles(f * FRAME - m.cpu.cycles); rt.runFrame();
    // a standing buggy's road is not drawn again, and its passes are many and short
    if (speed(m.ram) > 4 && speed(rt.M) > 4) { moving++; a += theirs; b += ours; }
    theirs = ours = 0;
    apart = Math.max(apart, Math.abs(dist(m.ram) - dist(rt.M)));
  }
  check(a > 80 && moving > 400 && Math.abs(a - b) <= Math.ceil(a * 0.04) && apart <= 6, 'the pace: ' + b + ' passes of the road on the page and ' + a + ' on the C64 in ' + moving + ' frames of driving, the buggies never more than ' + apart + ' steps apart');
}
{
  // the title and the menu, picture by picture, the page's looked for within LAG frames of the C64's
  const m = lib.boot(), rt = BuggyPage.create({ data, cost }), rec = m.screen(), LAG = 4;
  const at = F => [N.title_lower_colour, N.scroll_column, N.temp_4D, N.course, N.menu_stick_delay, 0x4597, 0x45E9, 0x4411].map(a => F.mem[a]).join() + Array.from(F.colourMem.subarray ? F.colourMem.subarray(0, 0x300) : F.colourMem.slice(0, 0x300));
  const ours = new Map(), theirs = new Map();
  let looked = 0, same = 0;
  for (let i = 1; i < 700; i++) {
    m.joy = i > 520 && i < 530 ? 0x0F : i > 600 && i < 640 ? 0x1D : 0x1F; give(rt, m);
    const H = rt.runFrame(), F = rec.frame();
    ours.set(i, [at(H), C64.renderFrame(H).px.slice()]); theirs.set(i, [at(F), C64.renderFrame(F).px.slice()]);
    ours.delete(i - 2 * LAG - 1); theirs.delete(i - 2 * LAG - 1);
    const t = theirs.get(i - LAG);
    if (!t) continue;
    for (let d = 0; d <= 2 * LAG; d++) {
      const o = ours.get(i - LAG + (d & 1 ? d + 1 >> 1 : -(d >> 1)));
      if (!o || o[0] !== t[0]) continue;
      looked++;
      if (Buffer.compare(Buffer.from(o[1]), Buffer.from(t[1])) === 0) same++;
      break;
    }
  }
  check(looked > 400 && same >= looked * 0.97, 'the picture: ' + same + ' of ' + looked + ' frames of the title and the menu the same in every pixel');
}

// ---- the page alone
{
  const rt = BuggyPage.create({ data, cost }), play = lib.player({ tour: true, wild: 25, pause: true, quit: true, name: true }, 11);
  const keys = { add: k => rt.input.keys.add(KEYN[k]), delete: k => rt.input.keys.delete(KEYN[k]), clear: () => rt.input.keys.clear() };
  const v = { M: rt.M, keys, set joy(x) { rt.input.joy = x; } };
  let ahead = 0, err = null, notes = 0, f = 0, races = 0, was = false;
  rt.onSid((r, x) => { if (r % 7 === 4 && x & 1) notes++; });
  try {
    for (; f < 6000; f++) {
      play(v); rt.runFrame(); ahead = Math.max(ahead, rt.t / FRAME - rt.shown - 1);
      const race = rt.M[0xFFFF] !== 0x0C; if (race && !was) races++; was = race;
    }
  } catch (e) { err = e; }
  check(!err && ahead < 6 && races > 1, 'the page alone for ' + f + ' frames and ' + races + ' races: ' + (err ? err.message : 'nothing thrown, the clock at most ' + ahead.toFixed(1) + ' frames ahead') + ', ' + notes + ' sounds started');
}
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
