'use strict';
// The Play tab as the page runs it, on a clean checkout: the page's own blocks (the port, the page's
// machine and its pacing) run in node on the memory the page carries, from the game's cold start.
// The port's own tests hold each routine and the main loop to the game's code (port/test, with
// moments of play saved in work/); this one holds the page that is published, beside the game's
// own code on the kit's C64 (port/test/lib.js's machine, from listing.json), with nothing from
// work/. Each frame both are given the stick of the test player (lib.bot), as it chooses it on
// the C64.
// - The memory the page carries, every instruction of the game but the music driver's left out,
//   plays as the whole memory does: over 2,000 frames from the cold start, every byte the game
//   keeps outside its code and the stack is the same on each frame.
// - From the cold start, the title page and the practice field the test player's fire starts:
//   the main loop's first pass on the C64's frame, give or take two, and each change of Usagi's
//   health, his ryo, his karma and the next area on the C64's frame, give or take two.
// - Moments of play made here on the C64 as port/scripts/gen-states.js makes them (a new game,
//   its first area changed, Usagi's health kept at 5 or more while it plays to them), in six of
//   the areas: from each, for 400 frames, the same changes come on the C64's frames, give or take
//   two; Usagi's place on the page is the C64's on the same frame or the one before or after it,
//   but for at most three frames in a row; and until it parts, each pass of the main loop over
//   the figures comes on the C64's frame, give or take two. Here the stick is given to each at Usagi's own reads of
//   it (usagi_input), the n-th read the same on both: given by the frame, a read the page makes a
//   frame before or after the C64's would see another stick, and the two games would part for
//   good on what is only a frame's difference in pace.
//   The two may still part. The interrupts scroll the playfield while the main loop moves the
//   figures, so the frame a scroll step comes on can turn on a pass ending a few cycles before or
//   after an interrupt; the page counts cycles by the routine, not by the instruction, and such a
//   pass can end on the other side of it. From then on the camera is a step apart, and so is the
//   game. So the place must hold for at least 50 frames in every moment and for all 400 in at
//   least 9 of the 12: as many as the page held when it was published, so that a change to its
//   clock that loses one fails.
// - The page alone, playing from the cold start: no frame throws, the frame's first interrupt (the
//   title's, or the top of play's chain) comes once a frame, the clock keeps to the frames shown,
//   and while the main loop runs the playfield as play.html draws it only stands still or moves
//   left a few pixels from one frame to the next, as the game scrolls it.
//   node games/c64/samurai-warrior/test_play.js
const path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
globalThis.window = globalThis;                    // the page's scripts hand over on window
g.lib('c64'); g.lib('sid');
g.lib('cpu6502');                   // the 6502 the port's music driver runs on, as play.html loads it
const PAGE = 'play.html', page = g.read(PAGE);
const blocks = [...page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)].map(m => m[1]);
for (const b of ['port/src/core.js', 'port/src/names.js', 'port/page/runtime.js']) if (!blocks.includes(b)) { console.log('FAIL: play.html has no ' + b); process.exit(1); }
const GIVES = { 'port/src/core.js': 'SWPort', 'port/src/names.js': 'SWNames', 'port/page/runtime.js': 'SWPage' };
for (const b of blocks) g.run(PAGE, b, GIVES[b] || 'SWGroups');
const { SWPage, C64, SWNames } = globalThis;
const cost = JSON.parse(/^window\.SW_COST = (.*);$/m.exec(page)[1]);
const data = JSON.parse(/<script type="application\/json" id="sw-data">([^<]*)<\/script>/.exec(page)[1]);
const lib = require('./port/test/lib.js');
const { FRAME } = SWPage;
const { KEY } = lib;

let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };
const T0 = Date.now(), took = () => ' (' + ((Date.now() - T0) / 1000).toFixed(0) + ' s)';
// what the game keeps: the next area, Usagi's health, his ryo, his karma; his place: X (two bytes),
// height, and the camera's X
const NAMES = ['the next area', 'health', 'ryo', 'karma'];
const events = r => [r[0xAC], r[0x2714], r[0xF1], (r[0xCB] << 16 | r[0xCA] << 8 | r[0xC9]).toString(16)].join(',');
const place = r => [r[0x56], r[0x5A], r[0x5E], r[0xA4], r[0xA5]].join(',');
// the test player's stick and keys, as it chose them on the C64, given to the page
const KEYN = Object.fromEntries(Object.entries(KEY).map(([k, v]) => [v, k]));
function give(rt, m) { rt.input.joy = m.joy; rt.input.keys = new Set([...m.keys].map(k => KEYN[k])); }
// the page's view for the test player when it plays the page alone
const view = rt => ({ ram: rt.M, keys: { add: k => rt.input.keys.add(KEYN[k]), delete: k => rt.input.keys.delete(KEYN[k]) }, set joy(v) { rt.input.joy = v; } });

// ---- the memory the page carries, beside the whole memory: the same game
{
  const whole = lib.boot().save();
  const a = SWPage.create({ data, cost }), b = SWPage.create({ data, cost });
  b.restore(whole, p => p.main());
  const L = g.json('listing.json'), code = new Uint8Array(65536);
  for (const r of L.records) if (r.t === 'code') for (let i = 0; i < r.b.length; i++) code[r.a + i] = 1;
  const pa = lib.bot(5), pb = lib.bot(5), va = view(a), vb = view(b);
  let first = -1;
  for (let f = 0; f < 2000 && first < 0; f++) {
    pa(va); pb(vb);
    a.runFrame(); b.runFrame();
    for (let x = 2; x < 65536; x++) if (!code[x] && (x < 0x100 || x > 0x1FF) && a.M[x] !== b.M[x]) { first = f; fail('frame ' + f + ': $' + x.toString(16) + ' is ' + a.M[x] + ' on the memory the page carries, ' + b.M[x] + ' on the whole'); break; }
  }
  if (first < 0) console.log('the memory the page carries: 2,000 frames from the cold start as the whole memory plays them' + took());
}

// The page and the C64 side by side from a moment, frame by frame, the C64's test player choosing
// the stick: the C64's memory as each frame begins, beside the page's frame's (what the page draws
// it from), and the changes in what each keeps. A frame here is the clock's (19,656 cycles).
function beside(m, rt, frames, play, each) {
  const n0 = Math.floor(m.cpu.cycles / FRAME), A = [], B = [];
  let la = null, lb = null;
  for (let f = 1; f <= frames; f++) {
    if (play) { play(m); give(rt, m); }
    const n = n0 + f, at = n * FRAME;
    rt.runUntil(at);
    m.runCycles(at - m.cpu.cycles);
    const F = rt.frameAt(n);
    if (!F || F.frame !== n) throw new Error('the page kept no frame ' + n);
    const ka = events(F.mem), kb = events(m.ram);
    if (ka !== la) { A.push([f, ka]); la = ka; }
    if (kb !== lb) { B.push([f, kb]); lb = kb; }
    if (each) each(f, F.mem, m.ram);
  }
  return { A, B };
}
// The C64's changes beside the page's, each of the things kept on its own: the same values in
// order, each within two frames. A change made and undone within one pass shows on a frame's
// memory on one side only, where the pass spans the frame's start: left out.
function changes(E, k) {
  const out = [];
  for (const [f, v] of E) { const x = v.split(',')[k]; if (!out.length || out[out.length - 1][1] !== x) out.push([f, x]); }
  for (let i = 1; i + 1 < out.length; i++) if (out[i + 1][0] === out[i][0] + 1 && out[i + 1][1] === out[i - 1][1]) { out.splice(i, 2); i--; }
  for (let i = 1; i < out.length; i++) if (out[i][1] === out[i - 1][1]) { out.splice(i, 1); i--; }
  return out.slice(1);
}
function sameEvents(what, r) {
  let n = 0;
  for (let k = 0; k < NAMES.length; k++) {
    const a = changes(r.A, k), b = changes(r.B, k);
    const show = E => E.map(e => e[0] + ':' + e[1]).join(' ');
    if (a.map(e => e[1]).join(' ') !== b.map(e => e[1]).join(' ')) { fail(what + ': ' + NAMES[k] + ' on the page ' + show(a) + ', on the C64 ' + show(b)); return false; }
    const off = a.map((e, i) => e[0] - b[i][0]);
    if (off.some(o => Math.abs(o) > 2)) { fail(what + ': ' + NAMES[k] + ' on the page ' + off.join(', ') + ' frames from the C64'); return false; }
    n += a.length;
  }
  return n;
}

// ---- from the cold start: the title page, and the practice field once the test player's fire
// starts it
{
  const m = lib.boot(), rt = SWPage.create({ data, cost });
  let pageFirst = -1, c64First = -1;
  const mp = rt.P.main_loop_pass;
  rt.P.main_loop_pass = function* () { if (pageFirst < 0) pageFirst = rt.frame; return yield* mp.apply(this, arguments); };
  m.onPass = mm => { if (c64First < 0) c64First = Math.floor(mm.cpu.cycles / FRAME); return false; };
  const r = beside(m, rt, 1500, lib.bot(5));
  if (c64First < 0) fail('from the cold start: the C64 never reaches the main loop in 1,500 frames');
  else if (pageFirst < 0 || Math.abs(pageFirst - c64First) > 2) fail('from the cold start: the main loop\'s first pass on the page on frame ' + pageFirst + ', on the C64 on ' + c64First);
  else {
    const n = sameEvents('from the cold start', r);
    if (n !== false) console.log('from the cold start: the main loop\'s first pass ' + (pageFirst - c64First) + ' frames from the C64 (frame ' + c64First + '), and ' + n + ' changes of health, ryo, karma and area on its frames' + took());
  }
}

// The test player's stick by Usagi's reads of it: the player's choice for its n-th call, held for
// 4 to 40 of them (lib.bot), the n-th read's the same however late or early it comes
function reads(seed) {
  const play = lib.bot(seed), view = { joy: 0 }, out = [];
  return n => { while (out.length <= n) out.push(play(view)); return out[n]; };
}

// ---- moments of play in six areas, made on the C64 as gen-states.js makes them
{
  const AREAS = [1, 4, 7, 10, 13, 16], AT = [450, 900], HOLD = 400;
  const moments = [];
  for (const area of AREAS) {
    const m = lib.boot(), play = lib.bot(31 * area + 7);
    let first = true;
    m.hooks[0x3858] = () => { if (first) { m.ram[0xAC] = area; first = false; } return false; };
    m.runFrames(60);
    m.press(KEY.F1); m.runFrames(4); m.release(KEY.F1); m.runFrames(10);
    m.joy = 0x1F & ~16; m.runFrames(4); m.joy = 0x1F;
    for (let k = 1; k <= AT[AT.length - 1]; k++) {
      if (m.ram[0x2714] < 5 && m.ram[0x2714] > 0) m.ram[0x2714] = 5;
      play(m);
      m.runFrames(1);
      if (AT.includes(k) && m.passes) {
        const c = lib.restore(m.save());
        c.onPass = () => true;
        if (c.runUntilPass(() => true, 600)) moments.push([area, k, c.save()]);
      }
    }
  }
  const LEAST = 50, HELD = 9;
  let held = 0, evs = 0, passes = 0, shortest = HOLD;
  const parted = [];
  for (const [area, k, s] of moments) {
    const c = lib.restore(s), rt = SWPage.create({ data, cost });
    rt.restore(s, p => p.resume());
    const what = 'area ' + area + ', frame ' + k + ' of play';
    const PA = [], PB = [], QA = [], QB = [], n0 = Math.floor(c.cpu.cycles / FRAME);
    // the frame each of the main loop's passes over the figures begins on (figure_step for the
    // first figure, as many a frame as the interrupt has counted frames since the last)
    const fs = rt.P.figure_step;
    rt.P.figure_step = function* (r) { if (!r.x) QA.push(rt.frame - n0); return yield* fs.apply(this, arguments); };
    const was = c.hooks[SWNames.figure_step];
    c.hooks[SWNames.figure_step] = cc => { if (!cc.lookahead && !cc.x) QB.push(Math.floor(c.cpu.cycles / FRAME) - n0); return was ? was(cc) : false; };
    // the stick at Usagi's n-th read of it, on each
    const sticks = reads(7919 + 13 * area + k);
    let na = 0, nb = 0;
    c.hooks[0x5195] = () => { c.joy = 0x1F & ~sticks(nb++); return false; };
    const ui = rt.P.usagi_input;
    rt.P.usagi_input = function () { rt.input.joy = 0x1F & ~sticks(na++); return ui.apply(this, arguments); };
    let r;
    try { r = beside(c, rt, HOLD, null, (f, a, b) => { PA.push(place(a)); PB.push(place(b)); }); }
    catch (e) { fail(what + ': ' + e.message); continue; }
    let run = 0, lasting = -1;
    for (let i = 0; i < PA.length; i++) {
      if (PA[i] !== PB[i] && PA[i] !== PB[i - 1] && PA[i] !== PB[i + 1]) { if (++run > 3 && lasting < 0) lasting = i - 3; } else run = 0;
    }
    const n = sameEvents(what, r);
    if (n !== false) evs += n;
    if (lasting >= 0 && lasting < LEAST) fail(what + ': Usagi\'s place apart from the C64\'s from frame ' + lasting);
    if (lasting >= 0) { parted.push(area + ' at ' + k + ' from frame ' + lasting); shortest = Math.min(shortest, lasting); } else held++;
    const until = lasting >= 0 ? lasting : HOLD;
    for (let i = 0; i < QB.length && QB[i] < until - 1; i++, passes++) {
      if (QA[i] === undefined || Math.abs(QA[i] - QB[i]) > 2) { fail(what + ': the main loop\'s pass ' + (i + 1) + ' on the page on frame ' + QA[i] + ', on the C64 on ' + QB[i]); break; }
    }
  }
  if (held < HELD) fail('Usagi in step for ' + HOLD + ' frames in ' + held + ' of ' + moments.length + ' moments, fewer than ' + HELD);
  console.log(held + ' of ' + moments.length + ' moments of play (areas ' + AREAS.join(', ') + ') held for ' + HOLD + ' frames, the rest for ' + shortest + ' at least (' + parted.join(', ') + '): Usagi in step, ' + passes + ' passes of the main loop on the C64\'s frames until he parts, ' + evs + ' changes of health, ryo, karma and area on its frames' + took());
}

// ---- the page alone, from the cold start: no frame throws, the frame's first interrupt once a
// frame, the clock keeps to the frames shown, and the playfield as drawn moves only as the game
// scrolls it
{
  const N = 6000, DRAW = 3000, rt = SWPage.create({ data, cost }), play = lib.bot(11), v = view(rt);
  let threw = null, tops = 0, inPlay = false, drawn = 0, moved = 0, jumps = 0, ahead = 0;
  for (const name of ['title_irq', 'frame_top_irq']) {
    const f = rt.P[name];
    rt.P[name] = function () { tops++; return f.apply(this, arguments); };
  }
  // the frame each part of the program was last entered on: the main loop's passes, or a new area,
  // the end of a game or the title, which draw the screen afresh
  let entered = 0;
  for (const name of ['main_loop', 'area_enter', 'game_over', 'game_restart']) {
    const f = rt.P[name];
    rt.P[name] = function* () { inPlay = name === 'main_loop'; entered = rt.frame; return yield* f.apply(this, arguments); };
  }
  let prev = null;
  for (let f = 0; f < N && !threw; f++) {
    if (rt.M[0x2714] < 5 && rt.M[0x2714] > 0) rt.M[0x2714] = 5;
    play(v);
    let F;
    try { F = rt.runFrame(); } catch (e) { threw = e; fail('the page alone, frame ' + rt.shown + ': ' + e.message); break; }
    ahead = Math.max(ahead, rt.t / FRAME - (rt.shown + 1));
    if (f >= DRAW) continue;
    // the playfield, every third of raster lines 120-243, as play.html draws it
    const steady = inPlay && entered < F.frame - 1;
    const p = C64.renderFrame(F).px, rows = [];
    for (let y = 104; y < 228; y += 3) rows.push(p.subarray(y * 384 + 40, y * 384 + 344).slice());
    if (prev && steady) {
      let best = 0, bestErr = Infinity, still = 0;
      for (let d = -16; d <= 16; d++) {
        let err = 0;
        for (let i = 0; i < rows.length && (d === 0 || err < bestErr); i++) for (let x = 20; x < 284; x++) if (rows[i][x] !== prev[i][x + d]) err++;
        if (d === 0) still = err;
        if (err < bestErr) { bestErr = err; best = d; }
      }
      drawn++;
      if (best > 0) moved++;
      if ((best < 0 || best > 4) && bestErr < still) { jumps++; if (jumps <= 3) fail('the page alone, frame ' + F.frame + ': the playfield moves ' + (best < 0 ? -best + ' pixels right' : best + ' pixels left') + ' from the frame before'); }
    }
    prev = steady ? rows : null;
  }
  if (Math.abs(tops - N) > N / 50) fail(tops + ' first interrupts of a frame in ' + N + ' frames');
  if (ahead > 40) fail('the clock ' + ahead.toFixed(1) + ' frames ahead of the frame shown');
  if (!drawn || !moved) fail('the page alone: the playfield never scrolled in ' + DRAW + ' frames');
  if (!threw) console.log(N + ' frames of the page alone, none threw; ' + tops + ' first interrupts of a frame; the clock at most ' + ahead.toFixed(1) +
    ' frames ahead; the playfield drawn ' + drawn + ' times in play, moving left on ' + moved + (jumps ? '' : ', never further than four pixels or right') + took());
}
console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
