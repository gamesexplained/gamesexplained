'use strict';
// The Play tab as the page runs it, on a clean checkout: the page's own blocks (the port, the page's
// machine and its pacing) run in node on the memory the page carries, from the loader's hand-over.
// The port's own tests hold each routine and the main loop to the game's code (port/test, with
// moments of play saved in work/); this one holds the page that is published, beside the game's own
// code on the kit's C64 (port/test/lib.js's machine, from listing.json and port/handover.json), with
// nothing from work/.
// - The memory the page carries, every instruction of the game but the music driver's left out,
//   plays as the whole memory does: over 3,000 frames of the scripted play (port/test/lib.js
//   script), every byte the game keeps outside its code is the same on each frame.
// - From the hand-over, the page given the carries the C64's frame interrupt finds (the game's
//   only chance, page/differences.html): the credits come up within four frames of the C64's
//   (the C64's first frame interrupt overruns on what the loader left and takes new ones inside
//   it, which the page, running each handler whole, cannot repeat: it does less of that work and
//   the credits come up three frames early), and the game starts within two; in play, until the first time the game copies its checkpoint while an
//   interrupt moves what it copies (a race the page cannot run the same way), the view, the map,
//   the lives and Jack's state on the page are the C64's on the same frame or the one before or
//   after it, but for at most three frames in a row; and the main loop's passes, counted once the
//   page's clock has paid for the stretch that leads to each, are the C64's in the same frames
//   within 2 %, in stretches of 250 frames.
// - The page alone, with its own random carries, driven through every way in and out of play
//   (port/scripts/paths.js: the credits, play, a pause let go with fire, a pause ended with
//   RUN/STOP, the last life lost and the way out reached), passes every stage within 30 frames of
//   the C64 driven the same way, is paused while the Commodore key's pause lasts and shows the
//   credits after each ending; over it no frame throws, every stretch it meets has a cost, the
//   raster's four bands come in each frame, and the clock keeps to the frames shown.
//   node games/c64/jack-the-nipper-ii/test_play.js
const path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
globalThis.window = globalThis;                    // the page's scripts hand over on window
g.lib('c64'); g.lib('sid'); g.lib('collide');
g.lib('cpu6502');                   // the 6502 the port's music driver runs on, as play.html loads it
const PAGE = 'play.html', page = g.read(PAGE);
const blocks = [...page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)].map(m => m[1]);
for (const b of ['port/src/core.js', 'port/page/runtime.js']) if (!blocks.includes(b)) { console.log('FAIL: play.html has no ' + b); process.exit(1); }
const GIVES = { 'port/src/core.js': 'JackPort', 'port/page/runtime.js': 'JackPage' };
for (const b of blocks) g.run(PAGE, b, GIVES[b] || 'JackGroups');
const { JackPage } = globalThis;
const COST = /^window\.JACK_COST = (.*);$/m.exec(page)[1];
const cost = () => JSON.parse(COST);
const data = JSON.parse(/<script type="application\/json" id="jack-data">([^<]*)<\/script>/.exec(page)[1]);
const lib = require('./port/test/lib.js');
const paths = require('./port/scripts/paths.js');
const { FRAME } = JackPage;

let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };
const check = (what, ok) => { if (ok) console.log(what); else fail(what); };

const SEED = 1, FRAMES = 3000;
const sticks = lib.script(FRAMES + 10, SEED);
const stick = f => 0x1F & ~(sticks[f] || 0);

// ---- the memory the page carries, beside the whole memory: the same game
{
  const whole = lib.boot().save();
  const a = JackPage.create({ data, cost: cost(), seed: 5 }), b = JackPage.create({ data, cost: cost(), seed: 5 });
  b.restore(whole, p => p.main());
  const L = g.json('listing.json'), code = new Uint8Array(65536);
  for (const r of L.records) if (r.t === 'code') for (let i = 0; i < r.b.length; i++) code[r.a + i] = 1;
  let first = -1;
  for (let f = 0; f < FRAMES && first < 0; f++) {
    a.input.joy = b.input.joy = stick(f);
    a.runFrame(); b.runFrame();
    for (let x = 2; x < 65536; x++) if (!code[x] && (x < 0x100 || x > 0x1FF) && a.M[x] !== b.M[x]) { first = f; fail('frame ' + f + ': $' + x.toString(16) + ' is ' + a.M[x] + ' on the memory the page carries, ' + b.M[x] + ' on the whole'); break; }
  }
  if (first < 0) console.log('the memory the page carries: ' + FRAMES + ' frames of play as the whole memory plays them');
}

// ---- the C64 from the hand-over: the carry its frame interrupt finds each time it calls
// random_tick, and, frame by frame, the game's state and the passes begun
const C64 = (() => {
  const m = lib.boot(), carries = [], state = [], passes = [];
  m.hooks[0xCFC9] = () => {
    const sp = m.cpu.sp, ret = m.ram[0x101 + sp] | m.ram[0x102 + sp] << 8;
    if (ret >= 0x814C && ret < 0x823A) carries.push(m.cpu.p & 1);   // called from game_frame_band
    return false;
  };
  for (let f = 0; f < FRAMES; f++) {
    m.joy = stick(f);
    m.runFrames(1);
    state.push(Array.from(m.ram.subarray(0, 0x0500)).concat([m.ram[0x8014]]));
    passes.push(m.passes);
  }
  return { carries, state, passes };
})();

// what the reader sees of the game: the credits, the view and the map, the lives, Jack's state
const ON_CREDITS = 0x04BF;
const place = r => [r[0x02B5] | r[0x02B6] << 8, r[0x02B7] | r[0x02B8] << 8, r[0x02A9] | r[0x02AA] << 8, r[0x0499], r[0x02C5]].join(',');

// ---- the page beside the C64, given its carries
{
  let k = 0, passes = 0;
  const rt = JackPage.create({ data, cost: cost(), carry: () => (k < C64.carries.length ? C64.carries[k++] : 0) });
  // a pass counted once the clock has paid for the stretch to it: when the port goes on from it
  rt.restore(data, p => (function* () {
    const it = p.main();
    let r = it.next();
    for (;;) {
      if (r.done) return r.value;
      const y = r.value, v = yield y;
      if (y && y.cp === lib.PASS) passes++;
      r = it.next(v);
    }
  })());
  const state = [], count = [];
  for (let f = 0; f < FRAMES; f++) {
    rt.input.joy = stick(f);
    rt.runFrame();
    const F = rt.frameAt(f + 1).mem;              // as the frame after it began: the C64's moment
    state.push(Array.from(F.subarray(0, 0x0500)).concat([F[0x8014]]));
    count.push(passes);
  }
  // the credits up, and the game started
  const first = (S, from, ok) => { for (let f = from; f < S.length; f++) if (ok(S[f])) return f; return -1; };
  const upA = first(C64.state, 0, s => s[ON_CREDITS] === 1), upB = first(state, 0, s => s[ON_CREDITS] === 1);
  const goA = first(C64.state, upA, s => s[ON_CREDITS] === 0), goB = first(state, upB, s => s[ON_CREDITS] === 0);
  check('from the hand-over: the credits on frame ' + upB + ' (the C64: ' + upA + '), the game started on frame ' + goB + ' (the C64: ' + goA + ')',
    upA >= 0 && goA >= 0 && Math.abs(upA - upB) <= 4 && Math.abs(goA - goB) <= 2);
  // in play, until the first checkpoint the game copies across an interrupt: the frame the C64's
  // memory first differs from the page's for more than three frames in a row
  const pa = state.map(place), pb = C64.state.map(place);
  let run = 0, apart = -1, near = 0, same = 0;
  for (let f = goA; f < FRAMES && apart < 0; f++) {
    if (pa[f] === pb[f]) { same++; run = 0; } else if (pa[f] === pb[f - 1] || pa[f] === pb[f + 1]) { near++; run = 0; } else if (++run > 3) apart = f - 3;
  }
  const IN_STEP = 320;
  check('in play beside the C64: the view, the map, the lives and Jack\'s state the same for ' + ((apart < 0 ? FRAMES : apart) - goA) + ' frames from the start (' + same + ' on the same frame, ' + near +
    ' a frame apart)', apart < 0 || apart >= IN_STEP);
  // the passes in stretches of 250 frames, while the two are in step
  const W = 250;
  let worst = 0;
  const rows = [];
  for (let f0 = 0; f0 + W <= IN_STEP + W && f0 + W <= (apart < 0 ? FRAMES : apart) + W; f0 += W) {
    const a = count[f0 + W - 1] - (f0 ? count[f0 - 1] : 0), b = C64.passes[f0 + W - 1] - (f0 ? C64.passes[f0 - 1] : 0);
    const d = a / b - 1;
    worst = Math.max(worst, Math.abs(d));
    rows.push('frames ' + f0 + '-' + (f0 + W) + ': ' + a + ' passes, the C64 ' + b);
  }
  check('the pace beside the C64, ' + rows.join('; ') + ': at most ' + (worst * 100).toFixed(1) + ' % apart', rows.length >= 2 && worst <= 0.02);
}

// ---- the paths: the page alone, and the C64, driven through every way in and out of play
const PATH_FRAMES = 2700;
function stagesOn(run) {
  const drive = paths.driver(), at = [];
  let was = null;
  for (let f = 0; f < PATH_FRAMES; f++) {
    const d = run(f, drive);
    if (d.stage !== was) { at.push([d.stage, f]); was = d.stage; }
  }
  return at;
}
{
  const m = lib.boot();
  const onC64 = stagesOn((f, drive) => {
    const d = drive(f, m.ram);
    for (const [a, v] of d.poke) m.ram[a] = v;
    m.joy = 0x1F & ~d.joy; m.releaseAll(); for (const k of d.keys) m.press(k);
    m.runFrames(1);
    return d;
  });
  const c = cost(), missing = new Set();
  c.seg = new Proxy(c.seg, { get(t, k) { if (typeof k === 'string' && !(k in t)) missing.add(k); return t[k]; } });
  const rt = JackPage.create({ data, cost: c, seed: 99 });
  const BANDS = ['game_frame_band', 'panel_band', 'border_band', 'sprites_band'], bands = {};
  for (const n of BANDS) { const f = rt.P[n]; bands[n] = 0; rt.P[n] = function () { bands[n]++; return f.apply(this, arguments); }; }
  // the pause: paused from a few frames after the Commodore key until fire (pause) or RUN/STOP
  // (quit), and going on after fire
  const PAUSE = { pause: [[5, 48, 1], [58, 59, 0]], quit: [[5, 29, 1]] };
  let threw = null, pauseOff = [], stageAt = { stage: null, f: 0 }, ahead = [Infinity, -Infinity];
  const onPage = stagesOn((f, drive) => {
    const d = drive(f, rt.M);
    for (const [a, v] of d.poke) rt.M[a] = v;
    rt.input.joy = 0x1F & ~d.joy; rt.input.keys = new Set(d.keys);
    if (!threw) try { rt.runFrame(); } catch (e) { threw = e; fail('the paths, frame ' + f + ': ' + e.message); }
    if (d.stage !== stageAt.stage) stageAt = { stage: d.stage, f };
    for (const [from, to, on] of PAUSE[d.stage] || []) {
      const t = f - stageAt.f;
      if (t >= from && t <= to && rt.M[0x02CB] !== on) pauseOff.push(d.stage + ' ' + t);
    }
    const a = rt.t / FRAME - (rt.shown + 1);
    ahead = [Math.min(ahead[0], a), Math.max(ahead[1], a)];
    return d;
  });
  const got = onPage.map(([s]) => s).join(', '), want = paths.STAGES.join(', ');
  const late = onPage.length === onC64.length ? Math.max(...onPage.map(([, f], i) => Math.abs(f - onC64[i][1]))) : Infinity;
  check('the paths on the page alone: ' + got + (got === want ? '' : ' (wanted ' + want + ')') + ', each at most ' + late + ' frames from the C64', got === want && late <= 30);
  check('the pause: paused with the Commodore key, going on with fire, ended with RUN/STOP' + (pauseOff.length ? '; not so at ' + pauseOff.slice(0, 6).join(', ') : ''), !pauseOff.length);
  check('no stretch without a cost' + (missing.size ? ': none for ' + [...missing].join(', ') : ''), !missing.size);
  const n = PATH_FRAMES, off = BANDS.filter(b => Math.abs(bands[b] - n) > n / 20);
  check(PATH_FRAMES + ' frames of the page alone' + (threw ? '' : ', none threw') + '; the bands ' + BANDS.map(b => b + ' ' + bands[b]).join(', '), !threw && !off.length);
  check('the clock from ' + ahead[0].toFixed(1) + ' to ' + ahead[1].toFixed(1) + ' frames ahead of the frame shown', ahead[0] >= 0 && ahead[1] <= 40);
}
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
