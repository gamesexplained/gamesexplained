'use strict';
// The Play tab's Fast CPU (site/lib/fast-cpu.js, with the game's table in port/page/fast-table.js)
// as the page runs it, in node on the memory the page carries. The machines start from moments of
// the action game reached from the loader's hand-over: the word typed, A, the carrier set going,
// and a few minutes of a seeded player's keys after it, each moment taken as a pass of play ends.
// A refresh is FastCPU.run for the real time since the last, as the page's tick calls it; K is the
// 7 ticks, frames of the 128, that a step of the world takes.
// - off means off: loaded but off, it changes nothing: the machine is the same, byte for byte and
//   T-state for T-state, as one without it, every 25 of 1,500 frames of play;
// - the frame limiter: a loop on each tick real time reaches and no more, never two on one tick,
//   no refresh running more than the cap, and the time past the cap dropped;
// - same keys, same game: keys given by the loop leave the same memory every 25 loops at 60
//   refreshes a second, at 144, 4 to 40 ms apart, and at a refresh each quarter second;
// - the clock's jobs: the game's seconds are counted in interrupts, the same number on and off;
//   Fast CPU runs every interrupt, 50 a second, where the 128 loses one a pass;
// - whole steps: from each moment, after a step of K loops every thing stands where one of the
//   128's passes puts it, and so it does when Fast CPU is switched off in the middle of the step;
// - speed: the world takes a step every K ticks, 50 / 7 a second, and the carrier covers 9 / 7 of
//   the ground a second it covers on the 128, where a pass takes nine frames;
// - keys: slower, held, sets the speed down at the press and once a step after; let go, no more;
//   a tap of faster, held the page's ten frames, once or twice;
// - random play: three minutes of a seeded player's keys, Fast CPU switched now and then, throw
//   nothing;
// - once a step: no byte of the game's state changes on a step's loops after its first unless it
//   is a move given in shares, the view's copy of the craft in control, the interrupt's own (keys,
//   pointer, sound, seconds) or the drawing's own; the islands' turn left every loop is caught.
//   node games/spectrum/carrier-command/test_fast.js [part: off, limiter, same, clock, whole, speed,
//     keys, random, once; or latency, the delay from a key to the screen, measured only when asked]
const path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
globalThis.window = globalThis;                    // the page's scripts hand over on window
g.lib('fast-cpu');
const PAGE = 'play.html', page = g.read(PAGE);
const blocks = [...page.matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)].map(m => m[1]);
if (!page.includes('<script src="../../lib/fast-cpu.js"></script>')) { console.log('FAIL: play.html does not load ../../lib/fast-cpu.js'); process.exit(1); }
if (!blocks.includes('port/page/fast-table.js')) { console.log('FAIL: play.html has no port/page/fast-table.js'); process.exit(1); }
for (const b of blocks) g.run(PAGE, b, 'CCPort');
const { CCPage, FastCPU, CC_FAST: T } = globalThis;
const cost = JSON.parse(/^window\.CC_COST = ([\s\S]*?);\n<\/script>/m.exec(page)[1]);
const data = JSON.parse(/<script type="application\/json" id="cc-data">([^<]*)<\/script>/.exec(page)[1]);
const K = T.speeds[0].K, FRAME = CCPage.FRAME, HZ = T.hz, REFRESH = 1000 / 60;

const ONLY = process.argv[2] || '', part = name => !ONLY || ONLY === name;
let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };
const hash = rt => crypto.createHash('md5').update(rt.M).update(rt.mem.bank(0)).update(rt.mem.bank(3)).update(rt.mem.bank(6))
  .update(rt.mem.bank(7)).digest('hex') + ':' + rt.t;
const rand = seed => n => { seed = (seed * 1103515245 + 12345) & 0x7FFFFFFF; return Math.floor(seed / 0x80000000 * n); };
// the seeded player's keys (port/test/sessions.js): the Sinclair stick's keys move the pointer, 0
// clicks, C swaps the pointer for steering, Z faster, X slower, S stop
const ACTIONS = [[['6'], 4], [['7'], 4], [['8'], 4], [['9'], 4], [['6', '8'], 1], [['7', '9'], 1], [['0'], 6], [['C'], 1],
  [['Z'], 1], [['X'], 1], [['S'], 1], [[], 4]];
const pick = rnd => { let x = rnd(ACTIONS.reduce((s, a) => s + a[1], 0)); for (const [k, w] of ACTIONS) { if (x < w) return k; x -= w; } return []; };
const CARRIER = 0xBD20;
// a thing's place, height and heading (its 24-bit x and z, its height, its heading word)
const pose = (M, ix) => Array.from(M.slice(ix + 1, ix + 12)).join(',');

// The page's machine as a moment to start from, taken as a pass of play ends (message_timer, the
// main loop's last call): the next pass starts at the loop's top ($8715)
function snapshot(rt) {
  const b64 = a => Buffer.from(a).toString('base64');
  return { banks: [0, 1, 2, 3, 4, 5, 6, 7].map(n => b64(rt.mem.bank(n))), paging: rt.paging, border: rt.border, ear: 0,
    ay: { sel: 0, regs: Array.from(rt.ay) }, cpu: { tstates: rt.t, iff1: 1 } };
}
// The moments: play reached from the hand-over, the carrier at speed 40, then every 40 passes of the
// seeded player, six in all
const MOMENTS = (() => {
  const rt = CCPage.create({ data, cost });
  const run = (n, keys = []) => { rt.input.keys = new Set(keys); for (let i = 0; i < n; i++) rt.runFrame(); };
  const tap = k => { const r = rt.input.reads; let n = 0; do { run(1, [k]); n++; } while (n < 10 || rt.input.reads <= r); run(10); };
  run(150);
  const b7 = rt.mem.bank(7), p = b7[0x176] | b7[0x177] << 8;
  let w = '';
  for (let a = p; b7[a - 0xC000] && w.length < 16; a++) w += String.fromCharCode(b7[a - 0xC000]);
  for (const ch of w) tap(ch);
  tap('ENTER'); run(100); tap('A'); run(200);
  for (let i = 0; i < 60; i++) run(1, ['Z']);
  run(30);
  if (rt.M[0xB755] < 5 || rt.M[CARRIER + 0x15] < 20) { console.log('FAIL: no carrier under way to start from'); process.exit(1); }
  const out = [];
  let want = true, passes = 0;
  const mt = rt.P.message_timer;
  rt.P.message_timer = function (...a) { const r = mt.apply(this, a); passes++; if (want && rt.M[0xB755] >= 5) { out.push(snapshot(rt)); want = false; } return r; };
  const rnd = rand(17);
  let keys = [];
  for (let f = 0; out.length < 6 && f < 20000; f++) {
    if (f % 20 === 0) keys = pick(rnd);
    if (passes >= 40 * out.length) want = true;
    run(1, keys);
  }
  if (out.length < 6) { console.log('FAIL: six moments of play not reached'); process.exit(1); }
  return out;
})();

// a machine at a moment, with Fast CPU loaded (off) as the page loads it, unless bare
function machine(at = 0, bare = false) {
  const rt = CCPage.create({ data, cost });
  rt.restore(MOMENTS[at], P => P.program());
  const fx = bare ? null : FastCPU.attach(rt, T);
  const M = rt.M, P = rt.P;
  const press = (keys = []) => { rt.input.keys = new Set(keys); rt.input.joy = 0; };
  const run = (n, keys, each) => { press(keys); for (let i = 0; i < n; i++) { rt.runFrame(); if (each) each(); } press(); };
  // refreshes ms apart for secs of real time, the keys held
  const refresh = (secs, keys, each, ms = REFRESH) => {
    press(keys);
    let loops = 0;
    for (let i = 0, n = Math.round(secs * 1000 / ms); i < n; i++) loops += FastCPU.run(fx, ms, each);
    press();
    return loops;
  };
  // the world's turns (objects_turn), and its full turns (objects_pass)
  const hooks = { turns: 0, worlds: 0, onTurn: null };
  const ot = P.objects_turn, op = P.objects_pass;
  P.objects_turn = function (...a) { const r = ot.apply(this, a); hooks.turns++; if (hooks.onTurn) hooks.onTurn(); return r; };
  P.objects_pass = function (...a) { hooks.worlds++; return op.apply(this, a); };
  return { rt, fx, M, P, press, run, refresh, hooks, on: () => FastCPU.set(fx, true, 0) };
}

// ---- off means off
if (part('off')) {
  const trace = bare => {
    const m = machine(0, bare), out = [];
    if (!bare) { FastCPU.set(m.fx, true, 0); m.refresh(0.5); FastCPU.set(m.fx, false, 0); m.rt.restore(MOMENTS[0], P => P.program()); }
    let f = 0;
    const each = () => { if (f++ % 25 === 0) out.push(hash(m.rt)); };
    for (const [n, keys] of [[200, []], [150, ['7']], [100, ['0']], [100, ['8']], [60, ['0']], [100, ['Z']], [150, ['C']], [200, ['6']],
      [100, ['X']], [140, ['9']], [100, ['0']], [100, []]]) m.run(n, keys, each);
    return out;
  };
  const a = trace(true), b = trace(false);
  const i = a.findIndex((h, k) => h !== b[k]);
  if (i >= 0 || a.length !== b.length) fail('off means off: with Fast CPU loaded and off, the machine differs at sample ' + i + ' of ' + a.length);
  else console.log('off means off: ' + a.length + ' samples over ' + 25 * a.length + ' frames of play, the same machine with Fast CPU loaded and off');
}

// ---- the frame limiter
if (part('limiter')) {
  const m = machine(0);
  m.on();
  m.refresh(0.5);
  // at 60 refreshes a second: a loop on each tick, never two on one
  let last = m.rt.ticks, twice = 0, most = 0;
  const loops0 = m.fx.loops, t0 = m.rt.ticks;
  for (let i = 0; i < 600; i++) {
    const n = FastCPU.run(m.fx, REFRESH, () => { const k = m.rt.ticks; if (k === last) twice++; last = k; });
    most = Math.max(most, n);
  }
  const loops = m.fx.loops - loops0, ticks = m.rt.ticks - t0;
  if (twice) fail('the limiter: ' + twice + ' ticks started two loops');
  if (Math.abs(loops - ticks) > 2) fail('the limiter: ' + loops + ' loops in ' + ticks + ' ticks at 60 Hz');
  if (most > 1) fail('the limiter: a refresh at 60 Hz ran ' + most + ' loops');
  // at 15 Hz up to the cap, and at 4 Hz the cap, the time past it dropped
  let cap15 = 0;
  for (let i = 0; i < 60; i++) cap15 = Math.max(cap15, FastCPU.run(m.fx, 1000 / 15));
  const tA = m.rt.t;
  let cap4 = 0;
  for (let i = 0; i < 20; i++) cap4 = Math.max(cap4, FastCPU.run(m.fx, 250));
  const owed = 20 * 250 * HZ / 1000, ran = m.rt.t - tA;
  if (cap15 > T.cap || cap4 !== T.cap) fail('the cap: ' + cap15 + ' loops at most a refresh at 15 Hz, ' + cap4 + ' at 4 Hz, the cap ' + T.cap);
  if (ran > owed * 0.5) fail('the cap: at 4 Hz the clock ran ' + Math.round(ran) + ' T-states of ' + owed + ' owed');
  if (!fails) console.log('the limiter: ' + loops + ' loops in ' + ticks + ' ticks at 60 Hz, none two on one tick; at most ' + cap15 + ' a refresh at 15 Hz, the cap of ' + T.cap + ' at 4 Hz, the clock ' + (100 * ran / owed).toFixed(0) + ' % of real time');
}

// ---- same keys, same game
if (part('same')) {
  // keys by loop: a plan of presses, given in between loops
  const rnd = rand(5), plan = [];
  for (let n = 0; n < 1200; n += 15 + rnd(30)) plan.push([n, pick(rnd)]);
  const trace = refreshMs => {
    const m = machine(1);
    m.on();
    const out = [];
    let at = 0;
    const each = () => {
      const n = m.fx.loops;
      while (at < plan.length && plan[at][0] <= n) { m.press(plan[at][1]); at++; }
      if (n % 25 === 0) out.push(hash(m.rt));
    };
    for (let i = 0; m.fx.loops < 1200 && i < 100000; i++) FastCPU.run(m.fx, refreshMs(i), each);
    return out;
  };
  const r = rand(9);
  const runs = { '60 Hz': () => REFRESH, '144 Hz': () => 1000 / 144, '4 to 40 ms': () => 4 + r(37), '4 Hz': () => 250 };
  const base = trace(runs['60 Hz']);
  for (const [name, f] of Object.entries(runs).slice(1)) {
    const o = trace(f), i = o.findIndex((h, k) => h !== base[k]);
    if (i >= 0) fail('same keys: at ' + name + ' the memory differs from 60 Hz at loop ' + 25 * i);
  }
  if (!fails) console.log('same keys, same game: ' + base.length + ' samples over 1,200 loops alike at 60 and 144 Hz, 4 to 40 ms apart and every quarter second');
}

// ---- the clock's jobs
if (part('clock')) {
  // the interrupt's countdown to a second ($A97D, 49 interrupts) against the interrupts run: the
  // game's seconds are the interrupt's own, Fast CPU on or off. On the 128 a pass loses one
  // interrupt of its nine (the one that falls due while the view is shown or cleared), so its
  // seconds run slow; a much faster 128 loses none, and Fast CPU runs every one, 50 a second.
  const wraps = fast => {
    const m = machine(2);
    if (fast) m.on();
    const v0 = m.M[0xA97D];
    let n = 0, was = v0;
    const r0 = m.rt.input.reads;
    const each = () => { const v = m.M[0xA97D]; if (v > was) n++; was = v; };
    if (fast) { for (let i = 0; i < 1200; i++) FastCPU.run(m.fx, REFRESH, each); } else m.run(1000, [], each);
    const secs = (m.rt.t - MOMENTS[2].cpu.tstates) / HZ;
    // the whole seconds counted, and the part of one the countdown has gone through since the start
    const counted = n + (v0 - m.M[0xA97D]) / 49;
    return { rate: counted / secs, irqs: (m.rt.input.reads - r0) / secs };
  };
  const a = wraps(false), b = wraps(true);
  const frames = HZ / FRAME;
  if (Math.abs(b.irqs / frames - 1) > 0.01) fail('the clock: with Fast CPU ' + b.irqs.toFixed(2) + ' interrupts a second ran, of ' + frames.toFixed(2));
  if (Math.abs(a.rate / a.irqs - b.rate / b.irqs) > 0.002) fail('the clock: ' + (a.rate / a.irqs * 49).toFixed(3) + ' seconds counted in 49 interrupts on the 128, ' + (b.rate / b.irqs * 49).toFixed(3) + ' with Fast CPU');
  if (!fails) console.log('the clock: the game counts a second each ' + (b.irqs / b.rate).toFixed(1) + ' interrupts on or off; the 128 ran ' + a.irqs.toFixed(1) + ' interrupts a second (' + a.rate.toFixed(3) + ' of the game\'s seconds), Fast CPU ' + b.irqs.toFixed(1) + ' (' + b.rate.toFixed(3) + ')');
}

// ---- whole steps
if (part('whole')) {
  let n = 0, same = 0, off = 0, carrier = 0, carriers = 0;
  for (let at = 0; at < MOMENTS.length; at++) {
    const things = M => { const out = []; for (let k = 0; k < 24; k++) { const ix = 0xBD00 + 32 * k; out.push(M[ix] & 1 ? pose(M, ix) : null); } return out; };
    const a = machine(at);
    let A = null;
    a.hooks.onTurn = () => { if (!A) A = things(a.M); };
    for (let i = 0; i < 40 && !A; i++) a.rt.runFrame();
    const b = machine(at);
    b.on();
    let B = null;
    b.hooks.onTurn = () => { if (b.hooks.turns === K && !B) B = things(b.M); };
    for (let i = 0; i < 200 && !B; i++) FastCPU.run(b.fx, 20);
    // switched off three loops into the step: the rest of the step given at once
    const c = machine(at);
    c.on();
    let C = null;
    c.hooks.onTurn = () => { if (c.hooks.turns === 3 && !C) { FastCPU.set(c.fx, false, 0); c.P.shares.settle(); C = things(c.M); } };
    for (let i = 0; i < 200 && !C; i++) FastCPU.run(c.fx, 20);
    if (!A || !B || !C) { fail('whole steps: no world turn from moment ' + at); continue; }
    for (let k = 0; k < 24; k++) {
      if (A[k] === null && B[k] === null) continue;
      n++;
      if (A[k] === B[k]) same++;
      if (A[k] === C[k]) off++;
      if (k === 1) { carriers++; if (A[k] === B[k]) carrier++; }
    }
  }
  if (carrier !== carriers) fail('whole steps: the carrier ends a step where the 128\'s pass puts it from ' + carrier + ' of ' + carriers + ' moments');
  if (same !== n) fail('whole steps: ' + same + ' of ' + n + ' things end a step where the 128\'s pass puts them');
  if (off !== n) fail('whole steps: switched off in a step, ' + off + ' of ' + n + ' things stand where the 128\'s pass puts them');
  if (!fails) console.log('whole steps: after ' + K + ' loops all ' + n + ' things from ' + MOMENTS.length + ' moments stand where one pass on the 128 puts them, and where Fast CPU is switched off three loops into a step');
}

// ---- speed
if (part('speed')) {
  const dist = (M, a) => Math.hypot((((M[CARRIER + 1] | M[CARRIER + 2] << 8 | M[CARRIER + 3] << 16) - a[0]) << 8) >> 8,
    (((M[CARRIER + 6] | M[CARRIER + 7] << 8 | M[CARRIER + 8] << 16) - a[1]) << 8) >> 8);
  const where = M => [M[CARRIER + 1] | M[CARRIER + 2] << 8 | M[CARRIER + 3] << 16, M[CARRIER + 6] | M[CARRIER + 7] << 8 | M[CARRIER + 8] << 16];
  const a = machine(0);
  const t0 = a.rt.t, w0 = where(a.M);
  a.run(1000);
  const offRate = dist(a.M, w0) / ((a.rt.t - t0) / HZ), offPasses = a.hooks.turns / ((a.rt.t - t0) / HZ);
  const b = machine(0);
  b.on();
  const t1 = b.rt.t, w1 = where(b.M);
  b.refresh(20);
  const secs = (b.rt.t - t1) / HZ, onRate = dist(b.M, w1) / secs, steps = b.hooks.worlds / secs;
  if (Math.abs(steps - 50 / K) > 0.1) fail('speed: ' + steps.toFixed(2) + ' steps a second with Fast CPU, not ' + (50 / K).toFixed(2));
  const want = steps / offPasses;
  if (Math.abs(onRate / offRate / want - 1) > 0.05) fail('speed: the carrier covers ' + (onRate / offRate).toFixed(3) + ' times the ground a second, against ' + want.toFixed(3) + ' times the steps');
  console.log('speed: ' + steps.toFixed(2) + ' steps a second with Fast CPU, ' + offPasses.toFixed(2) + ' passes a second on the 128; the carrier covers ' + (onRate / offRate).toFixed(3) + ' times the ground a second');
}

// ---- keys
if (part('keys')) {
  // slower held: the set speed of the craft in control (byte $17) down at the press and once a
  // step after; let go, no more; a tap of ten frames, the page's least hold, once or twice
  const m = machine(0);
  m.on();
  m.refresh(0.2);
  // the carrier taken off the course it was set on (bit 5 of byte $19), which keeps its speed
  const ix = m.P.w(0xB8F9);
  m.M[ix + 0x19] &= ~0x20;
  let changes = 0, v = m.M[ix + 0x17];
  const each = () => { if (m.M[ix + 0x17] !== v) changes++; v = m.M[ix + 0x17]; };
  const l0 = m.fx.loops;
  m.refresh(2, ['X'], each);
  const held = m.fx.loops - l0, want = 1 + Math.floor((held - 1) / K), downs = changes;
  if (downs !== want) fail('keys: slower held for ' + held + ' loops set the speed down ' + downs + ' times, not ' + want);
  changes = 0;
  m.refresh(1, [], each);
  if (changes) fail('keys: the speed went on changing after slower came up');
  m.refresh(0.5, ['Z'], each);
  changes = 0;
  m.press(['Z']); for (let i = 0; i < 10; i++) FastCPU.run(m.fx, 20, each); m.press(); m.refresh(0.5, [], each);
  if (changes < 1 || changes > 2) fail('keys: a ten-frame tap of faster set the speed up ' + changes + ' times');
  if (!fails) console.log('keys: slower held ' + held + ' loops set the speed down ' + downs + ' times, at the press and once a step, and no more once let go; a tap of faster, ' + changes);
}

// ---- random play
if (part('random')) {
  const rnd = rand(23);
  let loops = 0, frames = 0;
  for (let at = 0; at < MOMENTS.length; at += 2) {
    const m = machine(at);
    let on = true;
    m.on();
    try {
      for (let i = 0; i < 1800; i++) {
        if (i % 25 === 0) m.press(pick(rnd));
        if (i % 400 === 399) { on = !on; FastCPU.set(m.fx, on, 0); }
        if (on) loops += FastCPU.run(m.fx, REFRESH); else { m.rt.runFrame(); frames++; }
      }
    } catch (e) { fail('random play from moment ' + at + ': ' + e.message); }
  }
  if (!fails) console.log('random play: three runs of 30 s, Fast CPU switched now and then: ' + loops + ' loops and ' + frames + ' frames, nothing thrown');
}

// ---- once a step
if (part('once')) {
  // the bytes of the state that change on a step's later loops: main memory from $5B00 but the
  // view's buffers and the stacks, and banks 1, 3, 6 and 7 (bank 0 is the 3D view's code and its
  // workspace, bank 4 the panel's text)
  const rangesOf = () => {
    const out = [];
    for (let a = 0x5B00; a < 0xC000; a++) if (!(a >= 0x6000 && a <= 0x6A1F) && !(a >= 0x7E00 && a <= 0x7FFF) && !(a >= 0x8400 && a <= 0x8584)) out.push([-1, a]);
    for (const n of [1, 3, 6, 7]) for (let a = 0xC000; a < 0x10000; a++) out.push([n, a]);
    return out;
  };
  const SPOTS = rangesOf();
  const snap = rt => { const b = [null, rt.mem.bank(1), null, rt.mem.bank(3), null, null, rt.mem.bank(6), rt.mem.bank(7)]; return Uint8Array.from(SPOTS, ([n, a]) => (n < 0 ? rt.M[a] : b[n][a - 0xC000])); };
  // what is meant to change every loop: a thing's place, height and heading, a share a loop; its
  // drawing's own bytes (+$0E to +$14); the view's copy of the craft in control ($B723-$B730);
  // the interrupt's (the pointer $B731-$B734, $B743-$B744, the fire button $B90C, the frame
  // counters $B93B-$B93C, the keys $B950-$B956, the sound $8FB1 and $B9EA-$B9FD, the seconds
  // $A97D, the pointer's picture and the place under it $A72B-$A76D, $B700-$B70F); and the drawing's
  // workspace ($7800-$79FF, $8200-$82FF, $A4B0-$A4CB, $AD86-$AD90, $B749-$B74F, $B75F-$B760,
  // $B92F (the panel's figures, one a loop in turn), $B930-$B933, $B94A-$B94D, $B9BD, $BB3E-$BB4B);
  // and a click's, taken once a press on whichever loop it comes (the icon $B750, the attribute
  // under the pointer $B8FC)
  const MEANT = [[0x7800, 0x79FF], [0x8200, 0x82FF], [0x8FB1, 0x8FB1], [0xA4B0, 0xA4CB], [0xA72B, 0xA76D], [0xA97D, 0xA97D],
    [0xAD86, 0xAD90], [0xB700, 0xB70F], [0xB723, 0xB734], [0xB743, 0xB744], [0xB749, 0xB74F], [0xB750, 0xB750], [0xB75F, 0xB760],
    [0xB8FC, 0xB8FC],
    [0xB90C, 0xB90C], [0xB92F, 0xB933], [0xB93B, 0xB93C], [0xB94A, 0xB94D], [0xB950, 0xB956], [0xB9BD, 0xB9BD],
    [0xB9EA, 0xB9FD], [0xBB3E, 0xBB4B]];
  const meant = (n, a) => {
    if (n >= 0) return false;
    if (MEANT.some(([x, y]) => a >= x && a <= y)) return true;
    // a thing's place, height and heading; the pitch and the turning of the craft in control, which
    // the view gives back each loop (view_angle_back); its drawing's own bytes
    if (a >= 0xBD00 && a < 0xC000) return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15, 16, 17, 18, 19, 20].includes(a & 31);
    return false;
  };
  const listing = (broken) => {
    const later = new Uint32Array(SPOTS.length);
    const rnd = rand(31);
    for (let at = 0; at < MOMENTS.length; at += 2) {
      const m = machine(at);
      m.on();
      let prev = null, first = false;
      const op = m.P.objects_pass;
      m.P.objects_pass = function (...a) { first = true; return op.apply(this, a); };
      if (broken) {
        // a job counted in loops left every loop: the islands' turn on the step's later loops too
        const ot = m.P.objects_turn;
        m.P.objects_turn = function (...a) { const r = ot.apply(this, a); if (!first) m.P.far(3, 0xC3F6, {}); return r; };
      }
      for (let i = 0; i < 700; i++) {
        if (i % 30 === 0) m.press(pick(rnd));
        FastCPU.run(m.fx, REFRESH, () => {
          const s = snap(m.rt);
          if (prev && !first) for (let k = 0; k < s.length; k++) if (s[k] !== prev[k]) later[k]++;
          prev = s; first = false;
        });
      }
    }
    const out = [];
    for (let k = 0; k < SPOTS.length; k++) if (later[k] >= 5 && !meant(...SPOTS[k])) out.push(SPOTS[k]);
    return out;
  };
  const name = ([n, a]) => (n < 0 ? '' : 'bank ' + n + ' ') + '$' + a.toString(16).toUpperCase();
  const left = listing(false);
  if (left.length) fail('once a step: ' + left.length + ' bytes change on a step\'s later loops: ' + left.slice(0, 12).map(name).join(', '));
  const caught = listing(true);
  if (!caught.length) fail('once a step: the islands\' turn left every loop was not caught');
  if (!fails) console.log('once a step: no byte of the state left changing every loop; the islands\' turn left every loop is caught (' + caught.slice(0, 3).map(name).join(', ') + ')');
}

// ---- the delay from a key to the screen (a measure, not a test; only when asked for)
if (ONLY === 'latency') {
  // From a moment with the carrier steered by the keys (C swaps the pointer for steering), two
  // machines alike; one holds left (6) from a refresh. The delay to the first refresh whose screen
  // differs, at refreshes of 50, 60 and 144 Hz, from 21 starting refreshes in turn, Fast CPU on and
  // off (off: the page's frames, as many as the clock owes each refresh). The rudder stays where
  // the keys leave it, so letting go stops nothing on screen.
  const SCREEN = rt => rt.mem.bank(5).subarray(0, 6144);
  const differ = (a, b) => { const x = SCREEN(a), y = SCREEN(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return true; return false; };
  for (const fast of [true, false]) {
    for (const hz of [50, 60, 144]) {
      const ms = 1000 / hz, firsts = [];
      for (let k = 0; k < 21; k++) {
        const pair = [machine(1), machine(1)];
        for (const m of pair) {
          m.M[CARRIER + 0x19] &= ~0x20;
          if (fast) m.on();
          let owed = 0;
          m.step = keys => {
            m.press(keys);
            if (fast) FastCPU.run(m.fx, ms);
            else { owed += ms * HZ / 1000; while (owed >= FRAME) { m.rt.runFrame(); owed -= FRAME; } }
          };
          m.step(['C']); for (let i = 0; i < 5; i++) m.step(['C']);
          for (let i = 0; i < Math.round(hz / 2) + k; i++) m.step([]);
        }
        const [a, b] = pair;
        let first = null;
        for (let i = 1; i <= hz && first === null; i++) { a.step(['6']); b.step([]); if (differ(a.rt, b.rt)) first = i * ms; }
        if (first !== null) firsts.push(first);
      }
      const mean = v => v.reduce((x, y) => x + y, 0) / v.length;
      console.log((fast ? 'Fast CPU' : 'the 128 ') + ' at ' + hz + ' Hz: first frame that moves ' + mean(firsts).toFixed(0) + ' ms on average, ' +
        Math.min(...firsts).toFixed(0) + ' to ' + Math.max(...firsts).toFixed(0) + ' (' + firsts.length + ' of 21 moved)');
    }
  }
}

console.log(fails ? 'FAIL: ' + fails : 'ok');
process.exitCode = fails ? 1 : 0;
