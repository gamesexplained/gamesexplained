'use strict';
// The Play tab as it is published, on a clean checkout: the page's own blocks (the port, the page's
// machine and its pacing) run in node, beside the game's own code on the kit's C64
// (port/test/lib.js), started from listing.json at the game's first instruction, $0400.
// - The page's port in lockstep with the game (port/test/lockstep.js): the title and its hidden keys,
//   games driven at random, the pause, a game given up, and sessions that change both memories alike to
//   reach every stage, every kind of actor, the falls and jumps, both endings and the name entry. At
//   every checkpoint, several a step of play, all of RAM but the stack, colour RAM and the registers
//   written to the video chip and the SID are the same.
// - Single routines on random states (port/test/routines.js), for what play seldom reaches.
// - The memory the page carries, the game's code left out, plays as the whole memory does.
// - The page keeps the C64's pace and draws its picture: play begins within a few frames of the C64's,
//   and then, given the same stick from the same moment, the steps stay together on every stage looked
//   at and most pictures are the same in every pixel.
// - The page alone, played for 5,000 frames with the stage picker, never throws.
// - A stage picked before the page's first frame begins there, and the game's own pause holds the road.
// - play.html is what port/scripts/build-play.js makes of the port, and port/src/names.js what
//   symbols.json gives.
//   node games/c64/led-storm/test_play.js [frames a session, default 1500]
// The parts run side by side, in up to four threads.
const fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const { Worker, isMainThread, workerData, parentPort } = require('worker_threads');
const ROOT = path.resolve(__dirname, '../../..');
const FRAMES = isMainThread ? +(process.argv[2] || 1500) : workerData.frames;
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
globalThis.window = globalThis;                    // the page's scripts hand over on window
g.lib('c64', 'sid');
const PAGE = 'play.html', page = g.read(PAGE);
const blocks = [...page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)].map(m => m[1]);
const GIVES = { 'port/src/core.js': 'LedStormPort', 'port/src/names.js': 'LedStormNames', 'port/page/runtime.js': 'LedStormPage' };
for (const b of Object.keys(GIVES)) if (!blocks.includes(b)) { console.log('FAIL: play.html has no ' + b); process.exit(1); }
for (const b of blocks) g.run(PAGE, b, GIVES[b] || 'LedStormGroups');
const { LedStormPort, LedStormPage, C64 } = globalThis;
const cost = JSON.parse(/^window\.LEDSTORM_COST = (.*);$/m.exec(page)[1]);
const data = JSON.parse(/<script type="application\/json" id="ledstorm-data">([^<]*)<\/script>/.exec(page)[1]);
const lib = require('./port/test/lib.js');
const { run, KINDS, place } = require('./port/test/lockstep.js');
const { describe } = require(path.join(ROOT, 'kit/c64/lockstep.js'));
const { N, FRAME } = lib;

const create = (o = {}) => LedStormPage.create(Object.assign({ data, cost }, o));
// nothing on the title, then fire now and then until play begins, past the map
const opening = f => (f < 400 || f % 60 >= 8 ? 0x1F : 0x0F);
// the stage a new game starts at, set where the game has just cleared it
const onStage = (P, M, n) => { const start = P.start_stage; P.start_stage = function* () { M[N.stage_number] = n - 1; yield* start(); }; };
const picture = F => Buffer.from(C64.renderFrame(F).px.buffer);

const PARTS = {
  made() {
    const srcs = fs.readdirSync(path.join(__dirname, 'port/src')).every(f => blocks.includes('port/src/' + f));
    return [[srcs && page === require('./port/scripts/build-play.js').make(), 'play.html is what port/ makes'],
      [fs.readFileSync(path.join(__dirname, 'port/src/names.js'), 'utf8') === require('./port/scripts/names.js').make(), 'port/src/names.js holds the names symbols.json gives']];
  },
  step(kind) {
    const { res, checked, off } = run({ kind, seed: 1, frames: FRAMES, port: LedStormPort });
    return [[res.ok && checked > FRAMES / 2, kind + ': ' + FRAMES + ' frames in step with the game\'s code, ' + checked + ' comparisons' + (res.ok ? '' : '; ' + describe(res) + (off ? ' ' + place(off) : ''))]];
  },
  // every routine alone, and the actors' handlers one by one
  routines() {
    let ok = true, out;
    try { out = execFileSync(process.execPath, [path.join(__dirname, 'port/test/routines.js'), '150'], { encoding: 'utf8' }); } catch (e) { ok = false; out = e.stdout || e.message; }
    return [[ok, out.trim()]];
  },
  // the page's memory beside the whole of it
  data() {
    const numbers = () => { const r = lib.rng(3); return () => r(256); };
    const whole = Object.assign({}, data, { ram: lib.boot().save().ram }), a = create({ random: numbers() }), b = create({ data: whole, random: numbers() });
    const code = new Uint8Array(65536);
    for (const r of g.json('listing.json').records) if (r.t === 'code') code.fill(1, r.a, r.a + r.b.length);
    code.fill(1, 0xC800, 0xD000);                    // the characters the letters dissolve in, over code
    code.fill(0, 0xC800, 0xC880);                    // but not the ground below the road, drawn each frame
    onStage(a.P, a.M, 6); onStage(b.P, b.M, 6);
    let first = null, steps = 0;
    const s = a.P.run_schedule; a.P.run_schedule = () => { steps++; s(); };
    for (let f = 0; f < 1800 && !first; f++) {
      a.input.joy = b.input.joy = steps ? [0x1E, 0x1A, 0x16, 0x0E][f >> 5 & 3] : opening(f);
      a.runFrame(); b.runFrame();
      if (steps) for (let x = 2; x < 65536; x++) if (!code[x] && a.M[x] !== b.M[x]) { first = 'frame ' + f + ', $' + x.toString(16) + ' is ' + a.M[x] + ', was ' + b.M[x]; break; }
    }
    return [[!first && steps > 400, 'the memory the page carries plays as the whole memory does, ' + steps + ' steps' + (first ? ': ' + first : '')]];
  },
  // one stage on the page and on the C64, from the first step of play, with the same stick at each step
  picture(stage) {
    const SEED = 3, FRAMES_PLAYED = 700, m = lib.boot({ random: SEED });
    let at = 0, theirs = 0, ours = 0, both = false, f;
    const rt = create({ random: () => lib.series(SEED, at++) }), rec = m.screen();
    const r = lib.rng(5), way = Array.from({ length: 200 }, () => [0x1E, 0x1E, 0x1A, 0x16, 0x1E, 0x0E][r(6)]);
    // the C64 reads its chips as they stand, as the page does: only the chance timer comes from the series
    const chips = Object.getPrototypeOf(lib.Machine.prototype).ioRead;
    m.ioRead = function (a) { return a === 0xDC04 ? lib.series(SEED, this.drawn++) : chips.call(this, a); };
    const turn = (M, n) => { if (M[N.fuel_left] < 8) M[N.fuel_left] = 0x20; return way[Math.floor(n / 10)]; };
    onStage(rt.P, rt.M, stage);
    m.hooks[0x13E0] = () => { m.ram[N.stage_number] = stage - 1; return false; };
    m.hooks[0x13FA] = () => { if (++theirs === 1) m.ram[N.frame_tick] = 0; if (both) m.joy = turn(m.ram, theirs); return false; };
    const s = rt.P.run_schedule; rt.P.run_schedule = () => { if (++ours === 1) rt.M[N.frame_tick] = 0; if (both) rt.input.joy = turn(rt.M, ours); s(); };
    for (f = 0; f < 3000 && !theirs; f++) { m.joy = opening(f); rec.frame(); }
    const begun = f;
    for (f = 0; f < 3000 && !ours; f++) { rt.input.joy = opening(f); rt.runFrame(); }
    const late = f - begun;
    at = m.drawn; for (const k of ['random_low', 'random_high']) rt.M[N[k]] = m.ram[N[k]];
    both = true;
    let same = 0, apart = 0;
    for (f = 0; f < FRAMES_PLAYED; f++) {
      const A = rec.frame(), B = rt.runFrame();
      if (Buffer.compare(picture(A), picture(B)) === 0) same++;
      apart = Math.max(apart, Math.abs(theirs - ours));
    }
    return [[Math.abs(late) <= 25 && ours > 300 && apart <= 1 && same > 0.55 * FRAMES_PLAYED,
      'stage ' + stage + ': play begins ' + late + ' frames after the C64\'s; then ' + ours + ' steps on the page and ' + theirs + ' on the C64, never more than ' + apart + ' apart, and ' + same + ' of ' + FRAMES_PLAYED + ' pictures the same in every pixel']];
  },
  alone() {
    const rt = create({ seed: 12345 }), r = lib.rng(77), seen = new Set();
    let err = null, ahead = 0, notes = 0, f = 0, way = 0x1F;
    rt.onSid((q, x) => { if (q % 7 === 4 && x & 1) notes++; });
    try {
      for (; f < 5000; f++) {
        if (f % 700 === 599) rt.startAt(1 + r(9));
        if (f % 9 === 0) way = [15, 14, 14, 14, 10, 6, 13][r(7)] | (r(3) ? 0x10 : 0);
        rt.input.joy = way; rt.input.keys = new Set(r(400) ? [] : [r(2) ? 'CBM' : 'Q']);
        rt.runFrame();
        ahead = Math.max(ahead, rt.t / FRAME - rt.shown - 1);
        seen.add(rt.M[N.stage_number]);
      }
    } catch (e) { err = e; }
    return [[!err && ahead < 14 && notes > 100 && seen.size > 4, 'the page alone for ' + f + ' frames: ' + (err ? err.stack : 'nothing thrown, the clock at most ' + ahead.toFixed(1) + ' frames ahead') + ', ' + notes + ' sounds started, ' + seen.size + ' stages']];
  },
  // a stage picked before the first frame, and then the game's own pause
  pick() {
    const rt = create({ seed: 5 });
    let err = null, steps = 0, held = 0, after = 0, stage = 0;
    const s = rt.P.run_schedule; rt.P.run_schedule = () => { steps++; s(); };
    const press = () => { rt.input.keys = new Set(['CBM']); for (let i = 0; i < 6; i++) rt.runFrame(); rt.input.keys = new Set(); for (let i = 0; i < 6; i++) rt.runFrame(); };
    try {
      rt.startAt(7);
      for (let f = 0; f < 1500 && steps < 30; f++) { rt.input.joy = f % 60 < 8 ? 0x0F : 0x1F; rt.runFrame(); }
      stage = rt.M[N.stage_number] + 1;
      rt.input.joy = 0x1F;
      press(); held = steps; for (let i = 0; i < 100; i++) rt.runFrame(); held = steps - held;
      press(); after = steps; for (let i = 0; i < 100; i++) rt.runFrame(); after = steps - after;
    } catch (e) { err = e; }
    return [[!err && stage === 7 && held === 0 && after > 40, 'a stage picked before the start begins at ' + stage + '; the game\'s own pause holds the road (' + held + ' steps in 100 frames) and lets it go on (' + after + ')' + (err ? ': ' + err.stack : '')]];
  },
};
const ONLY = process.env.ONLY, JOBS = [['picture', 1], ['picture', 5], ['picture', 9], ...(process.env.ONLY ? [2, 3, 4, 6, 7, 8].map(n => ['picture', n]) : []), ['routines'], ['data'], ['alone'], ['pick'], ['made'], ...KINDS.map(k => ['step', k])].filter(j => !ONLY || ONLY.split(',').includes(j.join('')));

if (isMainThread) {
  const t0 = Date.now();
  let fails = 0, next = 0, done = 0;
  const end = () => { if (done < JOBS.length) { console.log('FAIL: ' + (JOBS.length - done) + ' parts never reported'); fails++; } console.log(fails ? 'FAIL: ' + fails : 'ok, ' + done + ' parts'); process.exitCode = fails ? 1 : 0; };
  let left = Math.min(4, Math.max(1, os.cpus().length));
  for (let n = left; n > 0; n--) {
    const w = new Worker(__filename, { workerData: { frames: FRAMES } });
    const give = () => w.postMessage(next < JOBS.length ? next++ : -1);
    w.on('message', out => {
      if (out) { done++; for (const [ok, what] of out) { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + what + ' (' + ((Date.now() - t0) / 1000).toFixed(0) + ' s)'); } }
      give();
    });
    w.on('error', e => { fails++; console.log('FAIL ' + e.stack); });
    w.on('exit', () => { if (--left === 0) end(); });
  }
} else {
  parentPort.on('message', i => {
    if (i < 0) { parentPort.close(); return; }
    const [part, arg] = JOBS[i];
    let out;
    try { out = PARTS[part](arg); } catch (e) { out = [[false, part + ' ' + (arg === undefined ? '' : arg) + ': ' + (e.stack || JSON.stringify(e))]]; }
    parentPort.postMessage(out);
  });
  parentPort.postMessage(null);
}
