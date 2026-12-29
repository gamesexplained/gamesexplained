'use strict';
// The Play tab as it is published, on a clean checkout: the page's own blocks (the port, the page's
// machine and its pacing) run in node, beside the game's own code on the kit's C64
// (port/test/lib.js), started from listing.json at the game's first instruction ($1000).
// - The page's port in lockstep with the game (port/test/lockstep.js): the title and its keys,
//   games, the capture probe on everything it can use, lifts with a captured robot along, every city
//   and the deeper levels, random contents in the traps, empty hatches, every weapon, pauses, games
//   ended with Q, names in the table. At every checkpoint, some 200 a frame of play, all of RAM but
//   the stack, colour RAM and the registers written to the chips are the same. One more session runs
//   with the interrupts where they fall, in the middle of a step too.
// - The port's routines alone (port/test/routines.js), on states play seldom makes.
// - The memory the page carries, the game's code left out, plays as the whole memory does.
// - The page draws the C64's picture, from moments of play with the same stick: all but a few frames
//   the same in every pixel, two lines left out. Those are where the timer cuts the panel off, and on
//   a C64 the cut comes up to eight cycles late, as the instruction under way has it.
// - The page keeps the C64's pace: the frame's work is done as often, and the title's pages turn when
//   the C64's do.
// - The City list: each city's map and traps as the game's own code builds them there.
// - The page alone, played for 4,000 frames with pauses and games ended with Q, never throws, and its
//   clock is never far ahead of the frame shown.
// - play.html is what port/scripts/build-play.js makes of the port, and port/src/names.js what
//   symbols.json gives.
//   node games/c64/citadel/test_play.js [frames a session, default 1500]
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
globalThis.window = globalThis;                    // the page's scripts hand over on window
g.lib('c64', 'sid');
const PAGE = 'play.html', page = g.read(PAGE);
const blocks = [...page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)].map(m => m[1]);
const GIVES = { 'port/src/core.js': 'CitadelPort', 'port/src/names.js': 'CitadelNames', 'port/page/runtime.js': 'CitadelPage' };
for (const b of Object.keys(GIVES)) if (!blocks.includes(b)) { console.log('FAIL: play.html has no ' + b); process.exit(1); }
for (const b of blocks) g.run(PAGE, b, GIVES[b] || 'CitadelGroups');
const { CitadelPort, CitadelPage, C64 } = globalThis;
const cost = JSON.parse(/^window\.CITADEL_COST = (.*);$/m.exec(page)[1]);
const data = JSON.parse(/<script type="application\/json" id="citadel-data">([^<]*)<\/script>/.exec(page)[1]);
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
  let looks = 0, n = 0, ok = true;
  const go = o => {
    n++;
    const { res, checked, off, races } = run(Object.assign({ seed: 1, frames: FRAMES, port: CitadelPort }, o));
    looks += checked;
    if (!res.ok) { ok = false; console.log('  ' + o.kind + (o.real ? ' real' : '') + ': ' + describe(res) + (off ? JSON.stringify(off).slice(0, 400) : '')); }
    return races.length;
  };
  for (const kind of ['keys', 'play', 'aim', 'pause', 'lifts', 'cities', 'deeper', 'carried', 'dealt', 'empty', 'weapons', 'robot', 'scores']) go({ kind });
  const races = go({ kind: 'robot', real: true });
  check(ok && races < 5 && looks > 1e6 * FRAMES / 1500, n + ' sessions of ' + FRAMES + ' frames in step with the game\'s code, ' + looks + ' comparisons');
}
{
  const r = require('child_process').spawnSync(process.execPath, [path.join(__dirname, 'port/test/routines.js'), '400'], { encoding: 'utf8' });
  check(r.status === 0, 'the port\'s routines alone: ' + (r.stdout.match(/^ok   /gm) || []).length + ' as the game\'s' + (r.status ? '\n' + r.stdout.slice(0, 1500) + r.stderr : ''));
}

// ---- the page beside the C64
const KEYN = Object.fromEntries(Object.entries(lib.KEY).map(([k, v]) => [v, k]));
const give = (rt, m) => { rt.input.joy = m.joy; rt.input.keys = new Set([...m.keys].map(k => KEYN[k])); };
{
  const whole = Object.assign({}, data, { ram: lib.boot().save().ram });
  const a = CitadelPage.create({ data, cost }), b = CitadelPage.create({ data: whole, cost }), m = lib.boot();
  const code = new Uint8Array(65536);
  for (const r of g.json('listing.json').records) if (r.t === 'code') code.fill(1, r.a, r.a + r.b.length);
  const play = lib.player('play', 5), v = lib.view(m);
  let first = null;
  for (let f = 0; f < 900 && !first; f++) {
    m.ram.set(b.M); play(v); give(a, m); give(b, m);
    a.runFrame(); b.runFrame();
    for (let x = 2; x < 65536; x++) if (!code[x] && (x < 0x100 || x > 0x1FF) && a.M[x] !== b.M[x]) { first = 'frame ' + f + ', $' + x.toString(16); break; }
  }
  check(!first, 'the memory the page carries plays as the whole memory does' + (first ? ': ' + first : ''));
}
{
  // from moments of play, and from the page's own machine started there
  let looked = 0, same = 0, work = 0, workC64 = 0;
  for (const kind of ['play', 'probe', 'cities']) {
    const m = lib.boot(), play = lib.player(kind === 'cities' ? 'play' : kind, 3), v = lib.view(m);
    for (let q = 0; q < 3; q++) {
      for (let f = 0; f < 350 || m.ram[N.game_paused] || m.ram[N.leaving_level]; f++) { play(v); m.runFrames(1); }
      m.runUntilPass(() => true);
      const s = m.save(), c = lib.Machine.restore(JSON.parse(JSON.stringify(s))), rec = c.screen();
      const rt = CitadelPage.create({ data: JSON.parse(JSON.stringify(s)), cost }), again = lib.player(kind === 'cities' ? 'still' : kind, 50 + q), u = lib.view(c);
      const sort = rt.P.time_the_split;
      rt.P.time_the_split = () => { work++; sort(); };
      c.hooks[0x12F3] = () => { workC64++; return false; };
      rt.runFrame();                               // the page's first is the frame it starts in, the C64's the next
      for (let f = 0; f < 100; f++) {
        again(u); give(rt, c);
        const F = rec.frame(), H = rt.runFrame();
        if (f < 2) continue;
        const a = C64.renderFrame(F).px, b = C64.renderFrame(H).px;
        let bad = false;
        for (let y = 0; y < 272 && !bad; y++) if (y !== 62 - 16 && y !== 71 - 16) for (let x = 0; x < 384; x++) if (a[y * 384 + x] !== b[y * 384 + x]) { bad = true; break; }
        looked++; if (!bad) same++;
      }
    }
  }
  check(same > looked * 0.93, 'the picture: ' + same + ' of ' + looked + ' frames of play the same in every pixel but for the panel\'s two edges');
  check(Math.abs(work - workC64) <= 9, 'the pace: the frame\'s work done ' + work + ' times on the page and ' + workC64 + ' on the C64');
}
{
  const m = lib.boot(), rt = CitadelPage.create({ data, cost });
  let apart = 0;
  for (let f = 1; f <= 2600; f++) { m.runCycles(f * FRAME - m.cpu.cycles); rt.runFrame(); if (m.ram[N.credits_line] !== rt.M[N.credits_line] || m.ram[N.drone_index] !== rt.M[N.drone_index] || m.ram[N.drones_showing] !== rt.M[N.drones_showing]) apart++; }
  check(apart <= 12, 'the title\'s pages turn with the C64\'s: apart for ' + apart + ' frames of 2600');
}

// ---- the City list
{
  const wrong = [];
  for (let k = 1; k <= 8; k++) {
    const rt = CitadelPage.create({ data, cost, seed: k * 1234567 });
    rt.enterCity(k);
    for (let f = 0; f < 400 && !(f > 60 && !rt.M[N.leaving_level]); f++) { rt.input.joy = f > 20 && f < 30 ? 0x0F : 0x1F; rt.runFrame(); }
    const { CPU } = require(path.join(ROOT, 'kit/cpu/cpu6502.js')), A = lib.memory();
    // the page's variables on the game's code, which builds the level again
    for (let x = 2; x < 0x100; x++) A[x] = rt.M[x];
    A[N.next_city_flag] = 0xFF; A[N.random_traps] = 0;
    new CPU(A, { port: { dir: 0x2F, data: 0x35 }, io: { read: () => 0, write: () => {} } }).call(0x341C, {}, { maxSteps: 5e6 });
    if (rt.M[N.current_level] !== 2 * k - 2 || rt.M[N.leaving_level] || rt.M[N.monitors_left] !== 3) wrong.push(k + ': level ' + rt.M[N.current_level]);
    let d = 0;
    for (let x = 0x8000; x < 0xA000; x++) if (A[x] !== rt.M[x]) d++;
    if (d > 8) wrong.push(k + ': ' + d + ' characters of the map differ');   // a shaft pulses
  }
  check(!wrong.length, 'the City list: eight cities entered, each map as the game builds it' + (wrong.length ? ': ' + wrong.join(', ') : ''));
}

// ---- the page alone
{
  const rt = CitadelPage.create({ data, cost, seed: 12345 }), play = lib.player('pause', 11);
  const keys = { add: k => rt.input.keys.add(KEYN[k]), clear: () => rt.input.keys.clear() };
  const v = { M: rt.M, keys, set joy(x) { rt.input.joy = x; } };
  let ahead = 0, err = null, notes = 0, f = 0;
  rt.onSid((r, x) => { if (r % 7 === 4 && x & 1) notes++; });
  try { for (; f < 4000; f++) { play(v); rt.runFrame(); ahead = Math.max(ahead, rt.t / FRAME - rt.shown - 1); } } catch (e) { err = e; }
  check(!err && ahead < 10, 'the page alone for ' + f + ' frames: ' + (err ? err.stack : 'nothing thrown, the clock at most ' + ahead.toFixed(1) + ' frames ahead') + ', ' + notes + ' sounds started');
}
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
