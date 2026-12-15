// The Play page's machine: the port (src/) run as a 48K Spectrum would run the game, on chips of
// its own. It runs in the browser and in node (test/t-page.js, ../test_play.js), and refers to
// nothing but RTPort and the port's groups.
//
//   const rt = RTPage.create({ data, cost })
//     data     the machine as the loader hands over ($85FD): ram, the bytes from from ($5B00) to
//              $FFFF as base64, every instruction blanked but those the game also reads or rewrites
//              as data (scripts/pack-data.js), and blank, the ranges blanked; levels, the eight
//              levels' tape blocks as the game's loader asks for them (header, the 18 bytes it
//              loads at $6000, and data, the level at $C4AE, its code blanked the same way, with its
//              own blank); and rom, a list of { from, bytes }, the ROM's bytes the game reads
//              (../rom-excerpt.json)
//     cost     the pacing (scripts/fit-cost.js, cost.json): { seg: { 'from>to': T-states }, call:
//              { routine: T-states, '#count': T-states }, irq, irqN: { slot routine: T-states } }:
//              each stretch's own, each routine's and each count of the work inside them (P.N,
//              src/core.js), and the interrupt's ($BE23) with each of its slots' routines, fitted
//              on the game
//   rt.runFrame()      one frame of time: the program runs until the clock reaches the frame's end;
//                      returns the frame that ends there, { frame, screen (the 6,912 bytes shown),
//                      border, flash, loading (the tape running), at (the clock's time when the
//                      picture was taken) }
//   rt.shown           that frame's number: the clock can be ahead of it
//   rt.input           { keys: Set of key names (kit/spectrum/machine.js's), joy: the Kempston
//                      interface's bits (right, left, down, up and fire in bits 0 to 4, set when
//                      held), reads: the game's reads of the keyboard, once a look at the keys }
//   rt.onBeep(f)       f(value, T-state) for each change of the beeper (bit 4 of the byte written
//                      to port $FE)
//   rt.missing         the stretches met that the cost model has no figure for, 'from>to' in hex
//   rt.restore(state, entry)   a machine in data's form, and the program started at entry(P), a
//                      generator
//
// The clock. A 48K: 312 lines of 224 T-states, the interrupt at each frame's start while the
// interrupts are on (P.io.ints: off while a tape block loads and while the hand-over sets things
// up). The interrupt is the game's own (IM 2, P.frame): it moves the frame counter on and runs its
// five slots (the stars, the sound's three channels, the title's stripes), and takes its own
// T-states (irq, and irqN for each slot routine it ran) and those the port counts in it (P.T: the
// beeper's loops). A frame start that passes while they are off is lost, as on the Spectrum. Each
// stretch of the program moves the clock on by its cost, and the interrupts that fall due on the
// way run there, their own time added. A HALT moves the clock to the next frame's start, where the
// interrupt runs; a turn of the main loop's wait for the frame counter costs the 32 T-states it
// costs the game; a turn of any other polling loop (the pause, the keys being defined) moves it to
// the next line. A stretch costs what it cost the game: its own T-states (seg, by the checkpoints it
// runs between), each routine the port called in it at its own (call), each count of the work
// inside them (P.N: characters, rows, colour cells, scrolled and cleared bytes, each step of an
// alien's moves) at its own, fitted on the game's passes (scripts/fit-cost.js), and the T-states
// the port counts itself (P.T, the sound's loops). The clock moves as the routines are called and
// as P.T grows, not once at the stretch's end, so each edge of the beeper lands at its own T-state.
//
// The tape. The game loads each level from tape as the last one ends (load_level, $FE03). The page
// has the levels' blocks with it: io.tape puts the block asked for in place, and the clock runs on
// for LOAD frames with the interrupts off, the border striped as a tape's is while it loads.
//
// The random walk. The game's random numbers walk through memory a byte at a time (random_byte,
// $C05D, and level 8's next_byte): through the ROM, the game's own code and the stack. The page
// has none of those, so where the walk reads a byte the page does not hold (blank, the stack, and
// below $4000 all but the ROM's first 256 bytes), it reads a stand-in made from the address
// (standIn). The noise effect's pieces of the ROM are carried as the two bits it plays (masked).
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
// the frames kept ahead of the one shown, the least a stretch between two checkpoints costs, and
// the frames a tape block takes to load on the page
const AHEAD = 200, MIN_STRETCH = 10, LOAD = 40;
// the stack's bytes, which the port does not keep
const STACK = [0xFF80, 0xFFFF];
const b64 = s => typeof Buffer !== 'undefined' ? new Uint8Array(Buffer.from(s, 'base64')) : Uint8Array.from(atob(s), c => c.charCodeAt(0));
// a byte for the walk where the page has none: fixed for each address, spread over 0-255
const standIn = a => { let x = (a + 0x9E37) & 0xFFFF; x = Math.imul(x ^ (x >>> 7), 0x2C1B3C6D); x = Math.imul(x ^ (x >>> 12), 0x297A2D39); return (x ^ (x >>> 15)) >>> 24; };

function create(o) {
  const R = root.RTPort;
  const M = new Uint8Array(0x10000);
  // held[a]: 1 where the page holds the game's own byte (the walk reads M there)
  const held = new Uint8Array(0x10000);
  const input = { keys: new Set(), joy: 0, reads: 0 }, beepers = [];
  let border = 0, ear = 0, loading = false;
  const LEVELS = (o.data.levels || []).map(l => l && { header: b64(l.header), data: b64(l.data), blank: l.blank || [], at: l.at || 0xC4AE });

  // ---- the clock, and the frames as the beam shows them
  let t = 0, nextInt = 1, frameIdx = 0, taken = false, cur = null, target = null;
  let irqsOn = false;
  const done = [];
  const frameNow = () => ({ frame: frameIdx, screen: M.slice(0x4000, 0x4000 + 6912), border, flash: (frameIdx >> 4) & 1, loading, at: t });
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

  // ---- the chips: the keyboard, the Kempston interface, the border, the beeper and the tape. The
  // beeper's edge lands where the clock stands once what came before it is paid for, the port's own
  // count of its loops (P.T) included; in the interrupt, at its start and the T-states the port has
  // counted in it since
  let inIrq = false, irqAt = 0, irqT0 = 0;
  const io = {
    in(port) {
      if ((port & 0xFF) === 0x1F) return input.joy & 0x1F;
      if (port & 1) return 0xFF;
      const high = port >> 8;
      input.reads++;
      let v = 0x1F;
      for (const name of input.keys) {
        const k = KEY[name];
        if (k !== undefined && !(high & (1 << (k >> 3)))) v &= ~(1 << (k & 7));
      }
      return 0xA0 | v;
    },
    out(port, v) {
      if (port & 1) return;
      v &= 255;
      border = v & 7;
      const e = (v >> 4) & 1;
      if (e !== ear) {
        let at = t;
        if (inIrq) at = irqAt + (P.T - irqT0);
        else if (counting) { pay(); at = t; }
        for (const f of beepers) f(e, at);
      }
      ear = e;
    },
    irqByte: a => { if (counting) pay(); return M[a]; },
    // the refresh register: the page cannot count the game's instructions, so it gives a value that
    // moves on with the clock as R does, about once every four T-states
    readR: () => { if (counting) pay(); return (Math.floor(t / 4) + 0x2D) & 0x7F; },
    readAt: a => (held[a] ? M[a] : standIn(a)),
    store: (a, v) => { if (counting) pay(); M[a] = v; },
    ints: on => { if (counting) pay(); irqsOn = on; },
    // a block from the tape: the level whose digit is at $719C, its header (to $6000) or its data
    tape(ix, de) {
      const L = LEVELS[M[0x719C] - 0x31];
      if (!L) return false;
      const bytes = ix === 0x6000 ? L.header : L.data;
      if (bytes.length < de) return false;
      if (counting) pay();
      M.set(bytes.subarray(0, de), ix);
      for (let a = ix; a < ix + de; a++) held[a] = 1;
      if (ix !== 0x6000) for (const [a, b] of L.blank) held.fill(0, a, b + 1);
      loading = true; advance(LOAD * FRAME); loading = false;
      return true;
    },
  };

  // ---- the program, and what its stretches cost
  const P = R.makePort(M, io, {});
  P.T = 0;
  const ROM = (o.data.rom || []).map(r => ({ from: r.from, bytes: b64(r.bytes), masked: r.masked }));
  const model = o.cost || { seg: {}, call: {} };
  const IRQ = model.irq || 0, IRQN = model.irqN || {};
  let counting = true, owed = 0, Tpaid = 0;
  const GENERATOR = Object.getPrototypeOf(function* () {}).constructor;
  for (const name of Object.keys(model.call)) {
    const f = P[name];
    if (typeof f !== 'function') continue;
    const c = model.call[name];
    P[name] = f instanceof GENERATOR
      ? function* (...a) { if (counting) called(c); return yield* f.apply(this, a); }
      : function (...a) { if (counting) called(c); return f.apply(this, a); };
  }
  // a routine called: what was called before it is paid for once it comes to a line's time
  function called(c) { owed += c; if (owed >= LINE) pay(); }
  // the work counted, each count at its cost (the counts' names are kept as they come)
  const counts = [];
  function countsCost() {
    let c = 0;
    for (const k in P.N) {
      const n = P.N[k];
      if (!n) continue;
      let v = model.call['#' + k];
      if (v === undefined) v = 0;
      c += v * n; P.N[k] = 0;
    }
    return c;
  }
  // the routines called, the work counted and the T-states the port counted since the clock last
  // moved, at their cost
  function callsCost() {
    const c = owed + (P.T - Tpaid) + countsCost();
    owed = 0; Tpaid = P.T;
    return c;
  }
  function pay() { const c = callsCost(); if (c >= 1) advance(Math.round(c)); }
  // a stretch the fit never saw costs only its calls: test/t-page.js fails on any it meets
  const missing = new Set();
  function cost(from, to) {
    const k = from.toString(16) + '>' + to.toString(16);
    if (!(k in model.seg)) missing.add(k);
    return Math.round((model.seg[k] || 0) + callsCost());
  }

  // ---- the interrupt: at each frame's start, the game's handler unless the interrupts are off;
  // its own time added. A frame start that passes while they are off, or while it runs, is lost
  function interrupt() {
    counting = false; inIrq = true; irqAt = t; irqT0 = P.T;
    const before = {};
    for (const k in P.NI) before[k] = P.NI[k];
    try { P.frame(); } finally { counting = true; inIrq = false; }
    let dt = IRQ + (P.T - irqT0);
    for (const k in P.NI) { const n = P.NI[k] - (before[k] || 0); if (n) dt += (IRQN['#' + k] || 0) * n; }
    Tpaid += P.T - irqT0;                    // the main program's count goes on from here
    return Math.round(dt);
  }
  function advance(dt) {
    let end = t + dt;
    while (nextInt * FRAME <= end) {
      t = Math.max(t, nextInt * FRAME); nextInt++;
      roll();
      if (irqsOn) {
        const d = interrupt();
        t += d; end += d;
        while (nextInt * FRAME < t) nextInt++;
      }
    }
    t = Math.max(t, end); roll();
  }

  let it = null, lastCp = null;
  function step() {
    const r = it.next();
    if (r.done) throw new Error('the program ended');
    const y = r.value;
    if (y && y.cp !== undefined) {
      // a stretch takes the game some T-states, whatever the fit gave it: a loop of nothing the fit
      // knows still lets the clock, and with it the keys, move on
      const dt = lastCp === null ? callsCost() : Math.max(MIN_STRETCH, cost(lastCp, y.cp));
      lastCp = y.cp;
      advance(dt);
    } else if (y && y.halt) {
      // a HALT: what the stretch has cost so far, then on to the next frame's start, where the
      // interrupt runs (with the interrupts off the Spectrum would wait for ever: so does the page)
      pay();
      if (!irqsOn) throw new Error('a HALT with the interrupts off');
      advance(nextInt * FRAME - t);
      lastCp = y.at;
    } else if (y && y.tstates !== undefined) {
      pay(); advance(y.tstates);
    } else {
      // a turn of a polling loop (the pause, a key being defined): what the stretch has cost so
      // far, then on to the next line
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

  // a machine: the hand-over (data) or a test's moment, the program started at entry(P)
  function restore(s, entry) {
    M.fill(0); held.fill(0);
    const ram = b64(s.ram), from = s.from || 0;
    M.set(ram, from);
    held.fill(1, from, from + ram.length);
    for (const [a, b] of s.blank || []) held.fill(0, a, b + 1);
    held.fill(0, STACK[0], STACK[1] + 1);
    for (const r of ROM) { M.set(r.bytes, r.from); if (!r.masked) held.fill(1, r.from, r.from + r.bytes.length); }
    border = (s.border || 0) & 7; ear = (s.ear || 0) & 1; loading = false;
    t = s.tstates || 0; target = null; irqsOn = !!s.iff1;
    frameIdx = Math.floor(t / FRAME); nextInt = frameIdx + 1; taken = t >= frameIdx * FRAME + PAPER;
    if (taken) cur = frameNow();
    done.length = 0;
    it = entry(P); lastCp = null; owed = 0; Tpaid = P.T;
    for (const k in P.N) P.N[k] = 0;
  }
  restore(o.data, p => p.program());
  return {
    M, P, input, KEY, held,
    get t() { return t; }, get frame() { return frameIdx; }, get target() { return target; },
    get shown() { return target === null ? frameIdx - 1 : Math.floor(target / FRAME) - 1; },
    get border() { return border; }, get irqsOn() { return irqsOn; }, missing,
    runFrame, runUntil, restore, lastFrame: () => (target === null ? done[done.length - 1] : frameAt(Math.floor(target / FRAME) - 1)),
    onBeep: f => beepers.push(f),
  };
}
root.RTPage = { create, LINE, LINES, FRAME, KEY, LOAD, standIn };
})(typeof window !== 'undefined' ? window : globalThis);
