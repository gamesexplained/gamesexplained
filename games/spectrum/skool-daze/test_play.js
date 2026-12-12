'use strict';
// The Play tab as the page runs it, on a clean checkout: the page's own blocks (the port, the page's
// machine, the pacing) and the memory the page carries, with nothing from work/. The port's own
// tests hold each routine and the whole program to the game's code from the moments of play a
// contributor's sessions saved (port/test); this one holds the page that is published.
// 1. The port, as the page carries it, runs beside the game's own code from the committed listing
//    (port/test/lockstep.js, the sessions' player at the keys) from the moment the game starts:
//    the opening tune, the demonstration, a key, the names question and play on the keyboard; and
//    the same with Y to the names, the Kempston joystick chosen, the cast, and play on the stick.
//    Every byte of memory is the same at every pass of the main loop.
// 2. The page's machine plays the same games from the page's memory, which has no code: given what
//    the port read in (1) (the keys and the joystick, the bytes of the ROM's interrupt the game
//    reads, and the bytes the random numbers read), its memory is the game's at every pass, but
//    for the code, the stack and the bytes the page's own interrupt writes (the keyboard's state
//    and FRAMES, which the main loop waits on by the page's own clock).
// 3. Its clock keeps the game's pace: from the first pass to the last it stands within 3 % of the
//    T-states the game took, half the passes within 5 % of theirs, and every stretch it met has a
//    cost.
// 4. The page's own keys, from the game's start: a key ends the demonstration, N at the names
//    question starts a game, P walks Eric right, P with CAPS SHIFT runs him faster, the beeper
//    plays, and the clock keeps to the frames.
//   node games/spectrum/skool-daze/test_play.js
const path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
globalThis.window = globalThis;                    // the page's scripts hand over on window
const PAGE = 'play.html', page = g.read(PAGE);
const blocks = [...page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)].map(m => m[1]);
for (const b of ['port/src/core.js', 'port/page/runtime.js']) if (!blocks.includes(b)) { console.log('FAIL: play.html has no ' + b); process.exit(1); }
for (const b of blocks) g.run(PAGE, b, 'SDPort');
const { SDPage } = globalThis;
const cost = JSON.parse(/^window\.SD_COST = ([\s\S]*?);\n<\/script>/m.exec(page)[1]);
const data = JSON.parse(/<script type="application\/json" id="sd-data">([^<]*)<\/script>/.exec(page)[1]);
const lib = require('./port/test/lib.js');

let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };
const PASS = 0x6767, ERIC = 0xAC00;

// The bytes left out of the comparison: the code the page does not carry, the stack (the port
// keeps none), the bytes the ROM's interrupt writes (KSTATE and LAST_K $5C00-$5C08, FLAGS $5C3B,
// FRAMES $5C78-$5C7A), which the page's own interrupt writes by its own clock, and $7FFA, the value
// of FRAMES the main loop's wait last saw.
const SKIP = new Uint8Array(0x10000);
for (const [a, n] of data.blank) SKIP.fill(1, a, a + n);
SKIP.fill(1, 0x5CB6, 0x5CFE);
SKIP.fill(1, 0x5C00, 0x5C09); SKIP[0x5C3B] = 1; SKIP.fill(1, 0x5C78, 0x5C7B); SKIP[0x7FFA] = 1;
function hash(M) {
  let h = 0x811C9DC5;
  for (let a = 0x4000; a < 0x10000; a++) {
    if (SKIP[a]) continue;
    h ^= M[a]; h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

// --- 1 and 2: a game beside the game's code, then the same game on the page's machine
function game1(name, o) {
  const t0 = Date.now();
  const lsm = require('./port/test/lockstep.js');
  // what the port reads from outside its memory, in turn: in() outside the interrupt, the
  // interrupt's bytes outside the main loop's wait (as [address, value]), the random numbers' bytes
  const rec = { in: [], irq: [], at: [], hash: [], T: [] };
  let gameT = 0, inIrq = false, inWait = false;
  const out = lsm.run(Object.assign({ maxFrames: 3000,
    onPort: P => {
      const irq = P.interrupt, wait = P.frameCount;
      P.interrupt = function (r) { inIrq = true; try { return irq.call(this, r); } finally { inIrq = false; } };
      P.frameCount = () => { inWait = true; try { return wait(); } finally { inWait = false; } };
    },
    onLockstep: (ls, P) => {
      const IO = P.io, fin = IO.in, fib = IO.irqByte, fat = IO.readAt;
      IO.in = p => { const v = fin(p); if (!inIrq) rec.in.push(v); return v; };
      IO.irqByte = a => { const v = fib(a); if (!inIrq && !inWait) rec.irq.push([a, v]); return v; };
      IO.readAt = a => { const v = fat(a); rec.at.push(v); return v; };
    },
    timing: s => {
      gameT += s.tstates + (s.irqTstates || 0);
      if (s.to === PASS) rec.T.push(gameT);
    },
    onPass: (n, mm, P) => { rec.hash.push(hash(P.M)); } }, o));
  if (!out.res.ok) { fail(name + ': the port and the game parted: ' + JSON.stringify(out.res.diverged || out.res.diffs[0]).slice(0, 300)); return; }
  console.log(name + ': ' + out.res.passes + ' passes beside the game from its start, identical (' + Math.round((Date.now() - t0) / 1000) + ' s)');

  // the same game on the page's machine, fed what the port read
  const rt = SDPage.create({ data, cost });
  const P = rt.P, IO = P.io, fin = IO.in;
  let i = 0, j = 0, k = 0, over = null, irqNow = false;
  const irq = P.interrupt;
  P.interrupt = function (r) { irqNow = true; try { return irq.call(this, r); } finally { irqNow = false; } };
  P.frameCount = () => rt.M[0x5C78];
  IO.in = p => irqNow ? fin(p) : (i < rec.in.length ? rec.in[i++] : (over = over || 'in', 0xFF));
  IO.irqByte = a => {
    if (j >= rec.irq.length) { over = over || 'irqByte'; return rt.M[a]; }
    const [ra, v] = rec.irq[j++];
    if (ra !== a) over = over || ('the interrupt\'s byte $' + a.toString(16) + ' where the game read $' + ra.toString(16));
    return v;
  };
  IO.readAt = a => (k < rec.at.length ? rec.at[k++] : (over = over || 'readAt', 0));
  let beeps = 0, p = 0, diffAt = -1, firstT = null, firstG = null, lastT = null, lastG = null;
  const errs = [];
  rt.onBeep(() => beeps++);
  rt.onCheckpoint((cp, t) => {
    if (cp !== PASS || over || p >= rec.hash.length) return;
    if (diffAt < 0 && hash(rt.M) !== rec.hash[p]) diffAt = p;
    const G = rec.T[p];
    if (G !== undefined) {
      if (firstT === null) { firstT = t; firstG = G; }
      else {
        const dg = G - rec.T[p - 1], dt = t - lastT;
        if (dg > 0) errs.push((dt - dg) / dg);
      }
      lastT = t; lastG = G;
    }
    p++;
  });
  let f = 0;
  try {
    while (p < rec.hash.length && !over && f < 200000) { rt.runFrame(); f++; }
  } catch (e) { fail(name + ': the page\'s machine threw at pass ' + p + ': ' + e.message); return; }
  if (over) { fail(name + ': the page\'s machine read past what the port read at pass ' + p + ' (' + over + ')'); return; }
  if (p < rec.hash.length) { fail(name + ': the page\'s machine reached pass ' + p + ' of ' + rec.hash.length); return; }
  if (diffAt >= 0) fail(name + ': the page\'s memory differs from the game\'s at pass ' + diffAt);
  else console.log(name + ': the page\'s machine, on the page\'s memory, the same at all ' + p + ' passes');
  if (rt.missing.size) fail(name + ': stretches with no cost: ' + [...rt.missing].join(' '));
  if (!beeps) fail(name + ': the beeper never moved');
  // the pace, from the first pass to the last
  const G = lastG - firstG, T = lastT - firstT;
  const whole = (T - G) / G;
  errs.sort((a, b) => Math.abs(a) - Math.abs(b));
  const half = errs.length ? Math.abs(errs[errs.length >> 1]) : 0;
  const msg = name + ': the page took ' + (T / 3.5e6).toFixed(1) + ' s of the Spectrum\'s time where the game took ' + (G / 3.5e6).toFixed(1) +
    ' (' + (whole * 100).toFixed(2) + ' %); half the passes within ' + (half * 100).toFixed(1) + ' % of the game\'s';
  if (Math.abs(whole) > 0.03 || half > 0.05) fail(msg); else console.log(msg);
}

if (!lib.ROM && !process.env.KIT_REQUIRE_TOOLS) console.log('SKIP: 1 to 3 need the 48K ROM from SkoolKit (48.rom), not installed');
else {
  lib.needRom('the lockstep');
  game1('A game on the keyboard', { session: 'play1', passes: 1500, seed: 1 });
  game1('A game on the Kempston stick, the cast shown', { session: 'stick', passes: 1200, seed: 5 });
}

// --- 4. the page's own keys, from the game's start
{
  const rt = SDPage.create({ data, cost });
  let beeps = 0, f = 0, passes = 0, threw = null;
  rt.onBeep(() => beeps++);
  rt.onCheckpoint(cp => { if (cp === PASS) passes++; });
  const run = (n, keys = []) => {
    rt.input.keys = new Set(keys);
    for (let i = 0; i < n && !threw; i++, f++) {
      try { rt.runFrame(); } catch (e) { threw = e; fail('frame ' + f + ': ' + e.message); }
    }
  };
  const col = () => rt.M[ERIC | 0x62];
  // the tune, then the demonstration: its passes start once the tune is over
  for (let n = 0; !threw && passes < 50 && n < 3000; n++) run(1);
  if (passes < 50) fail('no demonstration ' + f + ' frames from the start');
  const tune = beeps;
  // a key ends it: the names question (yellow paper), then N, and a game
  run(4, ['SPACE']); run(200);
  const asked = rt.M[0x5800] === 0x30;
  if (!asked) fail('SPACE in the demonstration did not bring the names question');
  // N: the term's tune, the view scrolled in, the bell, and play
  run(4, ['N']);
  const p0 = passes, f0 = f;
  while (!threw && passes - p0 < 50 && f - f0 < 1500) run(1);
  if (passes - p0 < 50) fail('N at the names question gave ' + (passes - p0) + ' passes of play in ' + (f - f0) + ' frames');
  if (!threw && asked) console.log('the demonstration after ' + f0 + ' frames, ' + tune + ' changes of the beeper in the opening tune; SPACE, then N: play ' + (f - f0) + ' frames later');
  // P walks Eric right, and with CAPS SHIFT runs him: the game's passes for each column he moves,
  // counted from his first step (a lesson's bell can stop the passes for a while, and the ROM's
  // key repeat starts some frames after the press), and the key code he moves to ($7FFC, bit 5
  // set for a walk)
  const step = keys => {
    const c0 = col();
    run(1, keys);
    for (let i = 0; !threw && col() === c0 && i < 200; i++) run(1, keys);
    const c1 = col(), p1 = passes;
    for (let i = 0; !threw && col() - c1 < 3 && i < 400; i++) run(1, keys);
    const code = rt.M[0x7FFC], moved = col() - c1, each = moved > 0 ? (passes - p1) / moved : Infinity;
    run(30);
    return { moved: col() - c0, each, code };
  };
  const walked = step(['P']), ran = step(['CAPS', 'P']);
  if (walked.moved <= 0) fail('P held moved Eric ' + walked.moved + ' columns');
  if (!(walked.code & 0x20) || ran.code & 0x20) fail('the key codes for P and CAPS SHIFT P were $' + walked.code.toString(16) + ' and $' + ran.code.toString(16));
  if (!(ran.each < walked.each)) fail('CAPS SHIFT and P took ' + ran.each + ' passes a column, walking ' + walked.each);
  if (!threw && walked.moved > 0 && ran.each < walked.each) console.log('P: Eric walked a column in ' + walked.each.toFixed(1) + ' passes; with CAPS SHIFT he ran one in ' + ran.each.toFixed(1));
  if (!beeps) fail('the beeper never moved');
  if (rt.missing.size) fail('stretches with no cost: ' + [...rt.missing].join(' '));
  // the clock runs ahead of the frames shown only while a sound plays (the bell, a tune), as the
  // Spectrum's processor is busy with it, and no further
  const gap = () => rt.t / SDPage.FRAME - (rt.shown + 1);
  for (let n = 0; !threw && gap() > 2 && n < 400; n++) run(1);
  if (gap() > 2 || gap() < -0.01) fail('the clock at frame ' + (rt.t / SDPage.FRAME).toFixed(1) + ' with frame ' + rt.shown + ' shown');
}

console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
