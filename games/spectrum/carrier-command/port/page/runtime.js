// The Play page's machine: the port (src/) run as the 128 would run the game, on chips of its own.
// It runs in the browser and in node (../test_play.js), and refers to nothing but CCPort and the
// port's groups.
//
//   const rt = CCPage.create({ data, cost, tape })
//     data     the machine as the loader hands over ($84D0), in the form kit/spectrum/machine.js
//              saves a 128: the eight banks of 16 KB, the paging, the AY, the border and the
//              clock; scripts/pack-data.js makes it from the listings, every instruction blanked
//              but those the game also reads as data; and rom, { from, bytes }, the 48K BASIC
//              ROM's bytes the game reads (its character set, for the manual's question)
//     cost     the pacing (scripts/fit-cost.js, cost.json): { seg: { 'from>to': T-states },
//              call: { routine: T-states, '#count': T-states } }: each stretch's own, each
//              routine's and each count of the work inside them (P.N, src/core.js), fitted on the
//              game; the interrupt is the stretch 'irq>irq', with its own routines and counts
//     tape     where a saved game goes: { save(flag, bytes), load(flag, length) }, as the port's
//              P.io.tapeSave and tapeLoad (src/c-b0save.js); none, and saving does nothing
//   rt.runFrame()      one frame of time: the program runs until the clock reaches the frame's end;
//                      returns the frame that ends there, { frame, screen (the 6,912 bytes shown),
//                      border, flash, at (the clock's time when the picture was taken) }
//   rt.input           { keys: Set of key names (kit/spectrum/machine.js's), joy: the Kempston
//                      stick's bits (right, left, down, up and fire in bits 0 to 4, set when held),
//                      mouse: the Kempston mouse, { x, y (its counters, 0 to 255, y counting up
//                      as the mouse goes up), buttons (bit 0 the right, bit 1 the left, set when
//                      held) } }
//   rt.input.reads     the interrupts run so far: each reads the keys, the stick and the mouse
//   rt.wiped           true once a second wrong word has reset the machine (the program has ended)
//   rt.onAY(f)         f(register, value, T-state) for each write to the AY and each change of the
//                      beeper (register 16, the value bit 4 of the byte written to port $FE)
//   rt.ay              the AY's registers as last written
//   rt.restore(state, entry)   a machine saved by the tests (kit/spectrum/machine.js's save()),
//                      and the program started at entry(P), a generator
//   rt.runTicks(tstates, loop)   Fast CPU's clock (site/lib/fast-cpu.js), in place of runFrame: real
//                      time owed, in T-states; the main loop goes round once on each tick, its own
//                      work taking no time; returns the loops run (below)
//   rt.ticks           Fast CPU's ticks so far, one a frame of the 128's, a line before its interrupt
//   rt.now()           the screen as the clock has left it, for Fast CPU's refreshes
//
// The clock. A 128: 311 lines of 228 T-states, the interrupt at each frame's start. Each stretch of
// the program moves the clock on by its cost, and the interrupts that fall due on the way run
// there, their own time added; a turn of a polling loop moves it to the next line. A stretch costs
// what it cost the game: its own T-states (seg, by the checkpoints it runs between), each routine
// the port called in it at its own (call), and each count of the work inside them (P.N: the bytes
// a polygon's rows fill, a line's steps, the characters of bank 4's text) at its own, fitted on the
// game's passes (scripts/fit-cost.js). The clock moves as the routines are called, not once at the
// stretch's end. An interrupt costs the same way, from the routines the port's interrupt called.
// The 128 loses an interrupt that falls due while its interrupts are off, and so does the page:
// while the interrupt before it still runs (the one that shows the view takes nearly a frame, and
// often more), and while the main program has them off (a routine called with the pointer hidden,
// $8A4A; a click's work, $8A81; the title tune, which plays with no interrupts for up to half a
// minute).
//
// Fast CPU's clock is the same clock with the work of play free: as a 128 with a much faster
// processor would, the game goes round its main loop as soon as the loop starts, the interrupt's
// own work (the view's copy to the screen, nearly a frame on the 128) taking no time either, and
// then waits for the next tick. The game's frame limiter, which wants 7 frames a pass, then holds
// the loop to its own speed (plug-in point wait, src/c-main.js), and Fast CPU holds it instead: a
// tick each frame of the 128, a line before the interrupt, so that each loop asks the interrupt to
// show its view ($B756) just before the interrupt comes, and goes on with the keys the interrupt
// has just read. What the interrupt counts (the seconds, the fire button's repeat, the pointer)
// keeps the 128's time. Away from play (the title, the front end, the files below screen 5, the
// end of a game), the program takes the 128's time and the port keeps its own plug-in points.
(function (root) {
'use strict';
const LINE = 228, LINES = 311, FRAME = LINE * LINES;
// where the beam reaches the paper's first line, the T-state at which a frame's picture is taken
const PAPER = 63 * LINE;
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
// the bits each AY register keeps (kit/spectrum/machine.js)
const AY_MASK = [0xFF, 0x0F, 0xFF, 0x0F, 0xFF, 0x0F, 0x1F, 0xFF, 0x1F, 0x1F, 0x1F, 0xFF, 0xFF, 0x0F, 0xFF, 0xFF];
// the frames kept ahead of the one shown, and the least a stretch between two checkpoints costs
const AHEAD = 200, MIN_STRETCH = 10;
// an interrupt's EI ($8706) to the end of its RETI
const AFTER_EI = 18;
// Fast CPU's ticks: tick k a line before the k-th frame's interrupt
const EARLY = LINE;
const ticksAt = t => Math.floor((t + EARLY) / FRAME), tickAt = k => k * FRAME - EARLY;
// the main loop's checkpoints in play (src/c-main.js, screen 5 and up): the stretches that start at
// them are the loop's own work, but the wait for the interrupt to show the view ($875C, wait_frame),
// which is where a loop starts
const LOOP_CPS = new Set([0x8715, 0x873F, 0x8742, 0x874C, 0x874F, 0x8752, 0x8759, 0x875C, 0x875F, 0x8762,
  0x8765, 0x876B, 0x8771, 0x8777, 0x877A, 0x877D]);
const LOOP_START = 0x875C;
const b64 = s => typeof Buffer !== 'undefined' ? new Uint8Array(Buffer.from(s, 'base64')) : Uint8Array.from(atob(s), c => c.charCodeAt(0));

// The 128's banks behind M (kit/spectrum/machine.js's Banks128): bank 5 at $4000, 2 at $8000 and
// the one paged in at $C000; the others kept in store.
class Banks {
  constructor(ram, banks, paged = 0) {
    this.ram = ram;
    this.store = [];
    for (let n = 0; n < 8; n++) this.store.push(banks && banks[n] ? Uint8Array.from(banks[n]) : new Uint8Array(0x4000));
    this.paged = paged & 7;
    this.shift = this.paged === 5 ? 0x8000 : this.paged === 2 ? 0x4000 : 0;
  }
  page(n) {
    n &= 7;
    if (n === this.paged) return;
    if (!this.shift) this.store[this.paged].set(this.ram.subarray(0xC000));
    this.paged = n;
    this.shift = n === 5 ? 0x8000 : n === 2 ? 0x4000 : 0;
    if (this.shift) this.ram.copyWithin(0xC000, 0xC000 - this.shift, 0x10000 - this.shift);
    else this.ram.set(this.store[n], 0xC000);
  }
  alias(a) { return a >= 0xC000 ? a - this.shift : a; }
  bank(n) {
    n &= 7;
    if (n === 5) return this.ram.subarray(0x4000, 0x8000);
    if (n === 2) return this.ram.subarray(0x8000, 0xC000);
    if (n === this.paged) return this.ram.subarray(0xC000);
    return this.store[n];
  }
}

function create(o) {
  const C = root.CCPort;
  const M = new Uint8Array(new ArrayBuffer(0x10000));
  const ay = { sel: 0, regs: new Uint8Array(16) }, ayListeners = [];
  const input = { keys: new Set(), joy: 0, mouse: { x: 0, y: 0, buttons: 0 }, reads: 0 };
  let mem = null, paging = 0, border = 7, ear = 0;

  // ---- the clock, and the frames as the beam shows them
  let t = 0, nextInt = 1, frameIdx = 0, taken = false, cur = null, target = null;
  let di = false;
  // Fast CPU's clock (runTicks): loop is its settings while it runs the clock, else null; inLoop
  // from the main loop's first checkpoint in play to leaving play; free while the loop's own work
  // runs, taking no time; parked at the loop's start, waiting for the tick
  let loop = null, inLoop = false, free = false, parked = false, going = false;
  const done = [];
  const frameNow = () => {
    const s = paging & 8 ? mem.bank(7) : M.subarray(0x4000, 0x8000);
    return { frame: frameIdx, screen: s.slice(0, 6912), border, flash: (frameIdx >> 4) & 1, at: t };
  };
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

  // ---- the chips: the keyboard, the Kempston stick and mouse, the paging, the AY, the border and
  // beeper; the refresh register, which the game's random numbers start from
  const io = {
    in(port) {
      // the Kempston mouse ($FADF the buttons, low when held; $FBDF across; $FFDF down)
      if ((port & 0xFF) === 0xDF) {
        const h = port >> 8, ms = input.mouse;
        if (h === 0xFA) return 0xFF & ~(ms.buttons & 3);
        if (h === 0xFB) return ms.x & 255;
        if (h === 0xFF) return ms.y & 255;
        return 0xFF;
      }
      if ((port & 0x20) === 0 && (port & 1)) return input.joy & 0x1F;
      if ((port & 0xC002) === 0xC000) return ay.sel < 14 ? ay.regs[ay.sel] : 0xFF;
      if (port & 1) return 0xFF;
      const high = port >> 8;
      let v = 0x1F;
      for (const name of input.keys) {
        const k = KEY[name];
        if (k !== undefined && !(high & (1 << (k >> 3)))) v &= ~(1 << (k & 7));
      }
      return 0xA0 | (ear << 6) | v;
    },
    out(port, v) {
      v &= 255;
      if (!(port & 0x8002) && !(paging & 0x20)) { paging = v; mem.page(v & 7); }
      if ((port & 0xC002) === 0xC000) ay.sel = v & 15;
      else if ((port & 0xC002) === 0x8000) {
        const r = ay.sel;
        ay.regs[r] = v & AY_MASK[r];
        if (r < 14) for (const f of ayListeners) f(r, ay.regs[r], t);
      }
      if (port & 1) return;
      border = v & 7;
      const e = (v >> 4) & 1;
      if (e !== ear) for (const f of ayListeners) f(16, e, t);
      ear = e;
    },
    irqByte: a => irqByte(a),
    readR: () => (Math.floor(t / 4) + 0x2D) & 0x7F,
    tapeSave: (flag, bytes) => (o.tape ? o.tape.save(flag, bytes) : true),
    tapeLoad: (flag, n) => (o.tape ? o.tape.load(flag, n) : null),
  };

  // ---- the program, and what its stretches cost
  const P = C.makePort(M, io, {});
  // the plug-in points: the game's own (src/core.js) but while the loop's own work runs under Fast
  // CPU's clock
  const gamePlug = P.plug;
  let fastPlug = null;
  Object.defineProperty(P, 'plug', {
    get: () => (fastPlug && loop && free ? fastPlug : gamePlug),
    set: v => { fastPlug = v === gamePlug ? null : v; },
  });
  const ROM = o.data.rom ? { from: o.data.rom.from, bytes: b64(o.data.rom.bytes) } : null;
  const model = o.cost || { seg: {}, call: {} };
  const IRQ = model.seg['irq>irq'] || 0;
  let calls = Object.create(null), owed = 0, inIrq = false, irqOwed = 0;
  const GENERATOR = Object.getPrototypeOf(function* () {}).constructor;
  for (const name of Object.keys(model.call)) {
    const f = P[name];
    if (typeof f !== 'function' || name === 'interrupt') continue;
    const c = model.call[name];
    P[name] = f instanceof GENERATOR
      ? function* (...a) { called(name, c); return yield* f.apply(this, a); }
      : function (...a) { called(name, c); return f.apply(this, a); };
  }
  // a routine called: in the interrupt, added to its cost; in the main program, what was called
  // before it is paid for once it comes to a line's time
  function called(name, c) {
    if (inIrq) { irqOwed += c; return; }
    calls[name] = (calls[name] || 0) + 1;
    owed += c;
    if (owed >= LINE) pay();
  }
  const counts = () => {
    let c = 0;
    for (const k in P.N) { if (P.N[k]) c += (model.call['#' + k] || 0) * P.N[k]; P.N[k] = 0; }
    return c;
  };
  // the routines called and the work counted since the clock last moved, at their cost
  function callsCost() {
    const c = owed + counts();
    owed = 0; calls = Object.create(null);
    return c;
  }
  function pay() { if (inIrq) return; const c = callsCost(); if (c >= 1 && !free) advance(Math.round(c)); }
  function cost(from, to) { return Math.round((model.seg[from.toString(16) + '>' + to.toString(16)] || 0) + callsCost()); }
  // A byte the interrupt writes, read in the middle of a stretch: the clock first moves on by what
  // the stretch has cost so far, so that the interrupts due in that time have run
  function irqByte(a) { pay(); return M[a]; }
  // The routines the game runs with its interrupts off: what came before paid, then their own time
  // with an interrupt that falls due meanwhile lost
  const quiet = f => f instanceof GENERATOR
    ? function* (...a) { if (inIrq) return yield* f.apply(this, a); pay(); const was = di; di = true; try { const r = yield* f.apply(this, a); pay(); return r; } finally { di = was; } }
    : function (...a) { if (inIrq) return f.apply(this, a); pay(); const was = di; di = true; try { const r = f.apply(this, a); pay(); return r; } finally { di = was; } };
  P.call_no_pointer = quiet(P.call_no_pointer);
  P.click_icon = quiet(P.click_icon);
  P.title_music = quiet(P.title_music);
  // the interrupt: its routines and counts costed on their own, the main program's kept aside
  const irqOwn = P.interrupt;
  function interrupt() {
    const n = Object.assign({}, P.N);
    for (const k in P.N) P.N[k] = 0;
    inIrq = true; irqOwed = IRQ;
    // the interrupt reads the keys, the stick and the mouse
    input.reads++;
    try { irqOwn({}); } finally { inIrq = false; }
    const c = irqOwed + counts();
    Object.assign(P.N, n);
    // under Fast CPU's clock in play, the interrupt's own work takes no time either
    return loop && inLoop ? 0 : Math.round(c);
  }

  // ---- the interrupt: at each frame's start, the game's handler ($8585) unless the interrupts are
  // off, its own time added; one still running at the next frame's start loses that frame's
  function advance(dt) {
    let end = t + dt;
    while (nextInt * FRAME <= end) {
      t = Math.max(t, nextInt * FRAME); nextInt++;
      roll();
      if (di) continue;
      const c = interrupt(), after = loop && inLoop ? 0 : AFTER_EI;
      while (nextInt * FRAME < t + c) nextInt++;
      t += c + after; end += c + after;
      roll();
    }
    t = Math.max(t, end); roll();
  }

  let it = null, lastCp = null, wiped = false;
  function step() {
    const r = it.next();
    if (r.done) {
      // two wrong words: the game clears the memory from $4000 up and the 128 resets (code_word)
      if (r.value === P.RESET) { wiped = true; return; }
      throw new Error('the program ended');
    }
    const y = r.value;
    if (y && y.cp !== undefined) {
      // a stretch takes the game some T-states, whatever the fit gave it: a loop of nothing the
      // fit knows still lets the clock, and with it the keys, move on. Under Fast CPU's clock the
      // loop's own work takes none
      const dt = lastCp === null ? 0 : Math.max(MIN_STRETCH, cost(lastCp, y.cp));
      const was = free;
      lastCp = y.cp;
      if (y.cp === 0x873F) inLoop = true;
      else if (!LOOP_CPS.has(y.cp)) inLoop = false;
      free = !!loop && inLoop && y.cp !== LOOP_START;
      if (!was) advance(dt);
      if (loop && inLoop && y.cp === LOOP_START) parked = true;
    } else if (y && y.tstates !== undefined) {
      pay(); advance(y.tstates);
    } else {
      // a turn of a polling loop: what the stretch has cost so far, then on to the next line
      pay(); advance(LINE - t % LINE);
    }
  }
  function runUntil(until) {
    let guard = 0;
    while (t < until && !wiped) {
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
    // Fast CPU off: the loop goes on from where it waited for its tick, and the world's moves
    // still to come in the step are given at once
    if (loop) { loop = null; free = false; parked = false; going = false; P.shares.settle(); }
    if (target === null) target = t;
    target += FRAME;
    if (t < target) runUntil(target);
    return frameAt(Math.floor(target / FRAME) - 1);
  }

  // Fast CPU's clock: the real time owed banked, and a loop run on each tick it reaches, up to the
  // cap; less than a tick stays in the bank, and what is owed past the cap is dropped
  function runTicks(tstates, o) {
    if (loop !== o) {
      loop = o;
      // switched on: Fast CPU's from the loop's next start
      free = false; parked = false; going = false;
    }
    if (target === null) target = t;
    target += tstates;
    let loops = 0, guard = 0;
    for (;;) {
      if (++guard > 2e6) throw new Error('runTicks: no progress');
      if (!parked) {
        // in the wait for the view to be shown, or away from play: the 128's time, as far as owed
        if (t >= target || wiped) break;
        step();
        if (parked && going) { going = false; if (o.between) o.between(); }
        continue;
      }
      const tick = tickAt(ticksAt(t) + 1);
      if (tick > target) break;
      if (loops === o.cap) { target = t; break; }
      advance(tick - t);
      parked = false; going = true; loops++;
    }
    return loops;
  }

  function restore(s, entry) {
    const banks = s.banks.map(b64);
    paging = s.paging; border = s.border & 7; ear = s.ear & 1;
    const n = paging & 7;
    M.fill(0); M.set(banks[5], 0x4000); M.set(banks[2], 0x8000); M.set(banks[n], 0xC000);
    if (ROM) M.set(ROM.bytes, ROM.from);
    mem = new Banks(M, banks, n);
    P.mem = mem;
    ay.sel = s.ay.sel; ay.regs.set(s.ay.regs);
    t = s.cpu ? s.cpu.tstates : s.tstates || 0; target = null; di = false;
    frameIdx = Math.floor(t / FRAME); nextInt = frameIdx + 1; taken = t >= frameIdx * FRAME + PAPER;
    if (taken) cur = frameNow();
    done.length = 0;
    it = entry(P); lastCp = null; calls = Object.create(null); owed = 0; wiped = false;
    inLoop = false; free = false; parked = false; going = false;
    P.shares.moves.length = 0; P.shares.fresh.clear();
    for (const k in P.N) P.N[k] = 0;
  }
  restore(o.data, p => p.program(true));
  return {
    M, P, input, KEY, ay: ay.regs, get mem() { return mem; },
    get t() { return t; }, get frame() { return frameIdx; }, get target() { return target; },
    get shown() { return target === null ? frameIdx - 1 : Math.floor(target / FRAME) - 1; },
    get paging() { return paging; }, get border() { return border; }, get wiped() { return wiped; },
    get ticks() { return ticksAt(t); }, runTicks, now: frameNow,
    runFrame, runUntil, restore, lastFrame: () => (target === null ? done[done.length - 1] : frameAt(Math.floor(target / FRAME) - 1)),
    onAY: f => ayListeners.push(f),
  };
}
root.CCPage = { create, LINE, LINES, FRAME, KEY, Banks };
})(typeof window !== 'undefined' ? window : globalThis);
