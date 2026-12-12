// The Play page's machine: the port (src/) run as a 48K Spectrum would run the game, on chips of
// its own. It runs in the browser and in node (test/t-page.js, ../test_play.js), and refers to
// nothing but KLPort and the port's groups.
//
//   const rt = KLPage.create({ data, cost, rom })
//     data     the machine as the loader hands over ($6100): ram, the 48 KB from $4000 (from), as
//              base64, every instruction blanked but those the port keeps state in
//              (scripts/pack-data.js); border; and rom, { from, bytes } pieces, the ROM's bytes
//              whose values the game's sounds play (../rom-excerpt.json)
//     cost     the pacing (scripts/fit-cost.js, cost.json): { seg: { 'from>to': T-states }, call:
//              { routine: T-states, '#count': T-states } }: each stretch's own, each routine's and
//              each count of the work inside them (P.N, src/core.js), fitted on the game
//     rom      (tests only) the whole ROM, 16 KB, in place of the page's stand-in for it
//     onPass   (tests only) f(n), called as each pass begins on the clock, the keys then set
//              holding for the pass as the lockstep's do
//   rt.runFrame()      one frame of time: the program runs until the clock reaches the frame's end;
//                      returns the frame that ends there, { frame, screen (the 6,912 bytes shown),
//                      border, flash, at (the clock's time when the picture was taken) }
//   rt.now()           the screen as memory stands now, in runFrame's form
//   rt.input           { keys: Set of key names (kit/spectrum/machine.js's), joy: the Kempston
//                      interface's bits (right, left, down, up and fire in bits 0 to 4, set when
//                      held), reads: the game's reads of the keyboard's first half-row, once a
//                      look at the keys }
//   rt.onBeep(f)       f(value, T-state) for each change of the beeper (bit 4 of the byte written
//                      to port $FE)
//   rt.missing         the stretches met that the cost model has no figure for, 'from>to' in hex
//   rt.passes          the passes begun (the pass loop's head, $AFBD, reached on the clock)
//   rt.restore(state, entry)   a machine saved by the tests (kit/spectrum/machine.js's save()),
//                      and the program started at entry(P), a generator (test/t-page.js)
//
// The clock. A 48K: 312 lines of 224 T-states. The game runs with the interrupts off from its
// first instruction, so there is no interrupt to run: each stretch of the program moves the clock
// on by its cost, and a turn of a loop that polls the keys moves it to the next line. A stretch
// costs what it cost the game: its own T-states (seg, by the checkpoints it runs between), each
// routine the port called in it at its own (call), and each count of the work inside them (P.N:
// sprite rows and bytes drawn, records the collisions look at, bytes filled and copied) at its own,
// fitted on the game's passes (scripts/fit-cost.js). What the port keeps to the cycle itself, the
// sounds, the flash of a charm judged right and the wait at the end of a quick pass, moves the clock
// by exactly its T-states (P.T), each edge of the beeper at its own T-state.
//
// The ROM. The game's random numbers take a byte of memory each pass, from the address the pass
// count gives, which runs through the ROM, and one sound plays sixteen of its bytes from anywhere
// in its first 8 KB. The page carries only the 35 bytes the other sounds always play (the sparkle's
// clicks, $1234 on, and $0000 to $0003); the rest of the 16 KB below $4000 is a fixed sequence of
// bytes of the page's own, so the dice the game rolls fall differently from a Spectrum's.
(function (root) {
'use strict';
const LINE = 224, LINES = 312, FRAME = LINE * LINES;
// where the beam reaches the paper's first line, the T-state at which a frame's picture is taken
const PAPER = 64 * LINE;
// the keys by half-row and bit (half-row x 8 + bit), as kit/spectrum/machine.js names them
const KEY = {
  CAPS: 0x00, Z: 0x01, X: 0x02, C: 0x03, V: 0x04,
  A: 0x08, S: 0x09, D: 0x0A, F: 0x0B, G: 0x0C,
  Q: 0x10, W: 0x11, E: 0x12, R: 0x13, T: 0x14,
  '1': 0x18, '2': 0x19, '3': 0x1A, '4': 0x1B, '5': 0x1C,
  '0': 0x20, '9': 0x21, '8': 0x22, '7': 0x23, '6': 0x24,
  P: 0x28, O: 0x29, I: 0x2A, U: 0x2B, Y: 0x2C,
  ENTER: 0x30, L: 0x31, K: 0x32, J: 0x33, H: 0x34,
  SPACE: 0x38, SYMBOL: 0x39, M: 0x3A, N: 0x3B, B: 0x3C,
};
const PASS = 0xAFBD;
// the frames kept ahead of the one shown, and the least a stretch between two checkpoints costs
const AHEAD = 200, MIN_STRETCH = 10;
const b64 = s => typeof Buffer !== 'undefined' ? new Uint8Array(Buffer.from(s, 'base64')) : Uint8Array.from(atob(s), c => c.charCodeAt(0));
// the page's stand-in for the ROM: a fixed sequence (xorshift), the same on every visit
function standInROM() {
  const r = new Uint8Array(0x4000);
  let s = 0x2545F491;
  for (let i = 0; i < r.length; i++) { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; r[i] = s & 255; }
  return r;
}

function create(o) {
  const D = root.KLPort;
  const M = new Uint8Array(0x10000);
  const input = { keys: new Set(), joy: 0, reads: 0 }, beepers = [];
  let border = 7, ear = 0;

  // ---- the clock, and the frames as the beam shows them
  let t = 0, frameIdx = 0, taken = false, cur = null, target = null, passes = 0;
  const done = [];
  const frameNow = () => ({ frame: frameIdx, screen: M.slice(0x4000, 0x4000 + 6912), border, flash: (frameIdx >> 4) & 1, at: t });
  // the frames the clock has finished, each with the picture as the beam reached the paper
  function roll() {
    for (;;) {
      if (!taken && t >= frameIdx * FRAME + PAPER) { cur = frameNow(); taken = true; }
      if (t < (frameIdx + 1) * FRAME) break;
      if (!taken) cur = frameNow();
      done.push(cur); if (done.length > AHEAD) done.shift();
      frameIdx++; taken = false;
    }
  }
  function advance(dt) { t += dt; roll(); }

  // ---- the chips: the keyboard, the Kempston interface, the border and the beeper; the refresh
  // register, which on the page is the clock's
  const io = {
    in(port) {
      if ((port & 0x20) === 0 && (port & 1)) return input.joy & 0x1F;
      if (port & 1) return 0xFF;
      const high = port >> 8;
      if (high === 0xFE) input.reads++;
      let v = 0x1F;
      for (const name of input.keys) {
        const k = KEY[name];
        if (k !== undefined && !(high & (1 << (k >> 3)))) v &= ~(1 << (k & 7));
      }
      return 0xA0 | v;
    },
    out(port, v) {
      if (port & 1) return;
      // what came before paid, the edge lands at the clock's time
      pay();
      v &= 255;
      border = v & 7;
      const e = (v >> 4) & 1;
      if (e !== ear) for (const f of beepers) f(e, t);
      ear = e;
    },
    readR: () => (t >> 3) & 0x7F,
    readAt: a => M[a & 0xFFFF],
  };

  // ---- the program, and what its stretches cost
  const P = D.makePort(M, io, {});
  P.T = P.T || 0;
  const model = o.cost || { seg: {}, call: {} };
  let owed = 0, T0 = P.T;
  const GENERATOR = Object.getPrototypeOf(function* () {}).constructor;
  for (const name of Object.keys(model.call)) {
    const f = P[name];
    if (typeof f !== 'function' || name[0] === '#') continue;
    const c = model.call[name];
    P[name] = f instanceof GENERATOR
      ? function* (...a) { called(c); return yield* f.apply(this, a); }
      : function (...a) { called(c); return f.apply(this, a); };
  }
  // a routine called: what was called before it is paid for once it comes to a line's time
  function called(c) { owed += c; if (owed >= LINE) pay(); }
  // the time the port keeps to the cycle (P.T) since the clock last moved, then the routines
  // called and the work counted, at their cost
  function pay() {
    let c = P.T - T0;
    T0 = P.T;
    c += owed; owed = 0;
    for (const k in P.N) { if (k !== 'exact' && P.N[k]) c += (model.call['#' + k] || 0) * P.N[k]; P.N[k] = 0; }
    if (c >= 1) advance(Math.round(c));
  }
  // a stretch the fit never saw costs only its calls: the page's tests fail on any it meets
  const missing = new Set();
  function seg(from, to) {
    const k = from.toString(16) + '>' + to.toString(16);
    if (!(k in model.seg)) missing.add(k);
    return Math.round(model.seg[k] || 0);
  }

  let it = null, lastCp = null;
  function step() {
    const r = it.next();
    if (r.done) throw new Error('the program ended');
    const y = r.value;
    if (y && y.cp !== undefined) {
      // a stretch takes the game some T-states, whatever the fit gave it: a loop of nothing the
      // fit knows still lets the clock, and with it the keys, move on
      const before = t;
      if (lastCp !== null) advance(seg(lastCp, y.cp));
      pay();
      if (lastCp !== null && t - before < MIN_STRETCH) advance(MIN_STRETCH - (t - before));
      lastCp = y.cp;
      if (y.cp === PASS) { passes++; if (o.onPass) o.onPass(passes); }
    } else {
      // a turn of a loop that polls the keys: what the stretch has cost so far, then on to the
      // next line
      pay(); advance(LINE - t % LINE);
    }
  }
  function runUntil(until) {
    let guard = 0;
    while (t < until) {
      step();
      if (++guard > 2e6) throw new Error('runUntil: no progress');
    }
  }
  // the finished frame numbered n, or the nearest kept
  function frameAt(n) {
    if (!done.length) return undefined;
    const i = n - done[0].frame;
    return done[Math.max(0, Math.min(done.length - 1, i))];
  }
  function runFrame() {
    if (target === null) target = t;
    target += FRAME;
    if (t < target) runUntil(target);
    return frameAt(Math.floor(target / FRAME) - 1);
  }
  const now = () => ({ frame: frameIdx, screen: M.slice(0x4000, 0x4000 + 6912), border, flash: (frameIdx >> 4) & 1, at: t });

  // the ROM below $4000: the whole of it in the tests, else the page's stand-in with the bytes
  // the sounds play
  const low = o.rom ? new Uint8Array(o.rom) : standInROM();
  if (!o.rom) for (const p of [].concat(o.data.rom || [])) low.set(b64(p.bytes), p.from);
  // a machine: the hand-over (data) or a test's moment, the program started at entry(P)
  function restore(s, entry) {
    const ram = b64(s.ram);
    M.fill(0); M.set(low, 0); M.set(ram, s.from || 0);
    border = (s.border || 0) & 7; ear = (s.ear || 0) & 1;
    t = s.cpu ? s.cpu.tstates : s.tstates || 0; target = null; passes = 0;
    frameIdx = Math.floor(t / FRAME); taken = t >= frameIdx * FRAME + PAPER;
    if (taken) cur = frameNow();
    done.length = 0;
    it = entry(P); lastCp = null; owed = 0; T0 = P.T;
    for (const k in P.N) P.N[k] = 0;
  }
  restore(o.data, p => p.program('entry'));
  return {
    M, P, input, KEY,
    get t() { return t; }, get frame() { return frameIdx; }, get target() { return target; }, get passes() { return passes; },
    get shown() { return target === null ? frameIdx - 1 : Math.floor(target / FRAME) - 1; },
    get border() { return border; }, missing, now,
    runFrame, runUntil, restore, lastFrame: () => (target === null ? done[done.length - 1] : frameAt(Math.floor(target / FRAME) - 1)),
    onBeep: f => beepers.push(f),
  };
}
root.KLPage = { create, LINE, LINES, FRAME, KEY, PASS };
})(typeof window !== 'undefined' ? window : globalThis);
