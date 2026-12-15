// The Play page's machine: the port (src/) run as a 48K Spectrum would run the game, on chips of
// its own. It runs in the browser and in node (../test_play.js), and refers to nothing but DDPort
// and the port's groups.
//
//   const rt = DDPage.create({ data, cost })
//     data     the machine as the BASIC loader hands over ($6908): ram, the bytes from from ($5B00)
//              to $FFFF as base64, every instruction blanked but those the port keeps state in
//              (scripts/pack-data.js), the system variables as the loader leaves them; border; and
//              rom, a list of { from, bytes }, the ROM's bytes the game reads (../rom-excerpt.json)
//     cost     the pacing (scripts/fit-cost.js, cost.json): { seg: { 'from>to': T-states }, call:
//              { routine: T-states, '#count': T-states }, irq }: each stretch's own, each routine's
//              and each count of the work inside them (P.N, src/core.js), fitted on the game, and the
//              interrupt's (the ROM's routine at $0038)
//   rt.runFrame()      one frame of time: the program runs until the clock reaches the frame's end;
//                      returns the frame that ends there, { frame, screen (the 6,912 bytes shown),
//                      border, flash, at (the clock's time when the picture was taken) }
//   rt.shown           that frame's number: the clock can be ahead of it
//   rt.input           { keys: Set of key names (kit/spectrum/machine.js's), reads: the game's reads
//                      of the keyboard, once a look at the keys }
//   rt.tape            the cassette: blocks ({ flag, bytes }), at (the next one to play), rewind(),
//                      onSave(f) calls f(block) as the game saves one, on the tape's end. A load
//                      plays the blocks from at, and goes round to the first after the last
//   rt.onBeep(f)       f(value, T-state) for each change of the beeper (bit 4 of the byte written
//                      to port $FE)
//   rt.missing         the stretches met that the cost model has no figure for, 'from>to' in hex
//   rt.restore(state, entry)   a machine in data's form, and the program started at entry(P), a
//                      generator
//
// The clock. A 48K: 312 lines of 224 T-states, the interrupt at each frame's start while the
// interrupts are on (P.io.ints: off while the game freezes and while the tape plays). The interrupt
// is the ROM's (P.MASK_INT): it moves FRAMES on and scans the keyboard into LAST_K, and takes its
// own T-states (irq). A frame start that passes while they are off is lost, as on the Spectrum.
// Each stretch of the program moves the clock on by its cost, and the interrupts that fall due on
// the way run there, their own time added. A stretch costs what it cost the game: its own T-states
// (seg, by the checkpoints it runs between), each routine the port called in it at its own (call),
// each count of the work inside them (P.N: the scenery's items, the rows of sprite slices, the
// bytes of a sprite turned round) at its own, fitted on the game's passes (scripts/fit-cost.js);
// the T-states the port yields for its own loops ({ tstates }: the waits for the next frame and for
// a key); and those it counts itself (P.T: the beeper's loops, counted from the ROM's
// instructions). The clock moves as the routines are called and as P.T grows, not once at the
// stretch's end, so each edge of the beeper lands at its own T-state. A HALT moves the clock to
// the next frame's start.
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
// the frames kept ahead of the one shown, and the least a stretch between two checkpoints costs
const AHEAD = 200, MIN_STRETCH = 10;
const b64 = s => typeof Buffer !== 'undefined' ? new Uint8Array(Buffer.from(s, 'base64')) : Uint8Array.from(atob(s), c => c.charCodeAt(0));

function create(o) {
  const D = root.DDPort;
  const M = new Uint8Array(0x10000);
  const input = { keys: new Set(), reads: 0 }, beepers = [];
  let border = 7, ear = 0;

  // ---- the clock, and the frames as the beam shows them
  let t = 0, nextInt = 1, frameIdx = 0, taken = false, cur = null, target = null;
  let irqsOn = false;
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

  // ---- the cassette: the blocks the game saved, played back from at, round to the first again
  const saves = [];
  const tape = {
    blocks: [], at: 0,
    rewind() { tape.at = 0; },
    onSave: f => saves.push(f),
    // a block saved goes on the end, and the tape stands after it
    save(b) {
      const blk = { flag: b.flag & 255, bytes: Uint8Array.from(b.bytes) };
      tape.blocks.push(blk); tape.at = tape.blocks.length;
      for (const f of saves) f(blk);
    },
    // the next block: the one asked for when its flag is the load's, else none (the ROM's LD-BYTES
    // gives up on a block with another flag), the tape moved on past it either way
    load(flag) {
      if (!tape.blocks.length) return null;
      if (tape.at >= tape.blocks.length) tape.at = 0;
      const b = tape.blocks[tape.at++];
      return b.flag === (flag & 255) ? b : null;
    },
  };

  // ---- the chips: the keyboard, the border and the beeper. The beeper's edge lands where the
  // clock stands once what came before it is paid for, plus dt, its T-state in the ROM's BEEPER
  const io = {
    in(port) {
      if (port & 1) return 0xFF;
      const high = port >> 8;
      // a look at the controls: every read of the half-rows the game's keys are on
      if (high === 0xFE || high === 0x7F || high === 0xF7 || high === 0xEF) input.reads++;
      let v = 0x1F;
      for (const name of input.keys) {
        const k = KEY[name];
        if (k !== undefined && !(high & (1 << (k >> 3)))) v &= ~(1 << (k & 7));
      }
      return 0xA0 | v;
    },
    out(port, v, dt) {
      if (port & 1) return;
      v &= 255;
      border = v & 7;
      const e = (v >> 4) & 1;
      if (e !== ear) { if (counting) pay(); for (const f of beepers) f(e, t + (dt || 0)); }
      ear = e;
    },
    irqByte: a => irqByte(a),
    ints: on => { if (counting) pay(); irqsOn = on; },
    tape,
  };

  // ---- the program, and what its stretches cost
  const P = D.makePort(M, io, {});
  P.T = 0;
  const ROM = (o.data.rom || []).map(r => ({ from: r.from, bytes: b64(r.bytes) }));
  const model = o.cost || { seg: {}, call: {} };
  const IRQ = model.irq || 0;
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
  // the routines called, the work counted and the T-states the port counted since the clock last
  // moved, at their cost
  function callsCost() {
    let c = owed + (P.T - Tpaid);
    owed = 0; Tpaid = P.T;
    for (const k in P.N) { if (P.N[k]) c += (model.call['#' + k] || 0) * P.N[k]; P.N[k] = 0; }
    return c;
  }
  function pay() { const c = callsCost(); if (c >= 1) advance(Math.round(c)); }
  // a stretch the fit never saw costs only its calls: ../test_play.js fails on any it meets
  const missing = new Set();
  function cost(from, to) {
    const k = from.toString(16) + '>' + to.toString(16);
    if (!(k in model.seg)) missing.add(k);
    return (model.seg[k] || 0) + callsCost();
  }
  // FRAMES, LAST_K and FLAGS, which the interrupt moves on, read in the middle of a stretch: the
  // clock first moves on by what the stretch has cost so far, so that the interrupts due in that
  // time have run
  function irqByte(a) { if (counting) pay(); return M[a]; }

  // ---- the interrupt: at each frame's start, the ROM's routine unless the interrupts are off; its
  // own time added. A frame start that passes while they are off, or while the routine runs, is lost
  function advance(dt) {
    let end = t + dt;
    while (nextInt * FRAME <= end) {
      t = Math.max(t, nextInt * FRAME); nextInt++;
      roll();
      if (irqsOn) {
        counting = false;
        try { P.MASK_INT(); } finally { counting = true; }
        t += IRQ; end += IRQ;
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
      const dt = (lastCp === null ? callsCost() : cost(lastCp, y.cp)) + (y.tstates || 0);
      lastCp = y.cp;
      advance(Math.max(MIN_STRETCH, Math.round(dt)));
    } else if (y && y.halt) {
      // a HALT: what the stretch has cost so far, then on to the next frame's start, where the
      // interrupt wakes it; the next stretch starts at the HALT's exit (at), as the fit's do
      pay();
      if (y.at !== undefined) lastCp = y.at;
      advance(nextInt * FRAME - t);
    } else if (y && y.tstates !== undefined) {
      pay(); advance(y.tstates);
    } else {
      // a turn of a polling loop: what the stretch has cost so far, then on to the next line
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
    M.fill(0); M.set(b64(s.ram), s.from || 0);
    for (const r of ROM) M.set(r.bytes, r.from);
    border = (s.border || 0) & 7; ear = (s.ear || 0) & 1;
    t = s.tstates || 0; target = null; irqsOn = !!s.iff1;
    frameIdx = Math.floor(t / FRAME); nextInt = frameIdx + 1; taken = t >= frameIdx * FRAME + PAPER;
    if (taken) cur = frameNow();
    done.length = 0;
    it = entry(P); lastCp = null; owed = 0; Tpaid = P.T;
    for (const k in P.N) P.N[k] = 0;
  }
  restore(o.data, p => p.program());
  return {
    M, P, input, KEY, tape,
    get t() { return t; }, get frame() { return frameIdx; }, get target() { return target; },
    get shown() { return target === null ? frameIdx - 1 : Math.floor(target / FRAME) - 1; },
    get border() { return border; }, get irqsOn() { return irqsOn; }, missing,
    runFrame, runUntil, restore, lastFrame: () => (target === null ? done[done.length - 1] : frameAt(Math.floor(target / FRAME) - 1)),
    onBeep: f => beepers.push(f),
  };
}
root.DDPage = { create, LINE, LINES, FRAME, KEY };
})(typeof window !== 'undefined' ? window : globalThis);
