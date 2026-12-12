// The Play page's machine: the port (src/) run as a 48K Spectrum would run the game, on chips of
// its own. It runs in the browser and in node (test/t-page.js, ../test_play.js), and refers to
// nothing but ATPort and the port's groups.
//
//   const rt = ATPage.create({ data, cost })
//     data     the machine as the loader hands over to the security check ($E800):
//              { ram: the 48 KB from $4000 (base64), border, tstates, noise }, made by
//              scripts/pack-data.js from the listing, every instruction blanked but those the game
//              also reads as data; noise, the table the missile's noise computes from the ROM
//              (ATSound.noiseTable), which is all the page carries of the ROM
//     cost     the pacing (scripts/fit-cost.js, cost.json): { seg: { 'from>to': T-states }, call:
//              { routine: T-states, '#count': T-states }, irq, copy, clear }: each stretch's own,
//              each routine's and each count of the work inside them (P.N, src/core.js), fitted on
//              the game, and the interrupt's and the two copies', measured
//   rt.runFrame()      one frame of time: the program runs until the clock reaches the frame's end;
//                      returns the frame that ends there, { frame, screen (the 6,912 bytes shown),
//                      border, flash, at (the clock's time when the picture was taken) }
//   rt.shown           that frame's number: the clock can be ahead of it
//   rt.input           { keys: Set of key names (kit/spectrum/machine.js's), joy: a Kempston
//                      joystick's bits (1 right, 2 left, 4 down, 8 up, 16 fire) }
//   rt.onBeep(f)       f(level, T-state) for each change of the beeper (bit 4 of the byte written
//                      to port $FE), T on the clock
//   rt.question()      the security check's question while it waits for its answer, else null
//
// The clock. A 48K: 312 lines of 224 T-states, the interrupt at each frame's start. Each stretch
// of the program moves the clock on by its cost, and the interrupts that fall due on the way run
// there, their own time added; a turn of a polling loop moves it to the next line; a HALT to the
// next frame. A stretch costs what it cost the game: the T-states the port counts itself, where
// it yields them (the security check, the tunes, the delays, the turns of the loops that wait on
// the frame counter), its own (seg, by the checkpoints it runs between), each routine the port
// called in it at its own (call), and each count of the work inside them at its own, fitted on the
// game's passes (scripts/fit-cost.js). The clock moves as the routines are called, not once at the
// stretch's end. The interrupts are off in the security check, in the three reports' drawing and
// in the two copies of the view ($BF36, $C029): an interrupt that falls due then is lost, as on
// the Spectrum. The interrupt's beeper effects run inside it, from timing loops: the port counts
// their T-states (P.NI.beep), and they add to the interrupt's own.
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
// the security check's loop that waits for a key ($E863-$E867) and its key scan ($EA10)
const b64 = s => typeof Buffer !== 'undefined' ? new Uint8Array(Buffer.from(s, 'base64')) : Uint8Array.from(atob(s), c => c.charCodeAt(0));

function create(o) {
  const A = root.ATPort;
  const M = new Uint8Array(new ArrayBuffer(0x10000));
  const beepers = [];
  const input = { keys: new Set(), joy: 0 };
  let border = 7, ear = 0, lastBeep = -Infinity;

  // ---- the clock, and the frames as the beam shows them
  let t = 0, nextInt = 1, frameIdx = 0, taken = false, cur = null, target = null;
  let di = false, inIrq = false, tAt = 0, pAt = 0, irqT = 0, irqP = 0;
  const done = [];
  const frameNow = () => ({ frame: frameIdx, screen: M.slice(0x4000, 0x5B00), border, flash: (frameIdx >> 4) & 1, at: t });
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

  // ---- the chips: the keyboard, a Kempston joystick ($1F), the border and the beeper. No sound
  // chip answers: the game plays its tune and effects on the beeper, as on a 48K
  const io = {
    in(port) {
      if ((port & 0xFF) === 0x1F) return input.joy & 0x1F;
      if (port & 1) return 0xFF;
      const high = port >> 8;
      let v = 0x1F;
      for (const name of input.keys) {
        const k = KEY[name];
        if (k !== undefined && !(high & (1 << (k >> 3)))) v &= ~(1 << (k & 7));
      }
      return 0xA0 | (ear << 6) | v;
    },
    // T, where the port gives one, is its own count of T-states (P.T) at the write: inside the
    // interrupt from the interrupt's start, else from the program's last yield
    out(port, v, T) {
      if (port & 1) return;
      v &= 255;
      border = v & 7;
      const e = (v >> 4) & 1;
      if (e !== ear) {
        let at = t;
        if (T !== undefined) at = inIrq ? irqT + (T - irqP) : tAt + (T - pAt);
        at = Math.max(at, lastBeep);
        lastBeep = at;
        for (const f of beepers) f(e, at);
      }
      ear = e;
    },
    readR: () => (Math.random() * 256) & 255,
    irqByte: a => irqByte(a),
  };

  // ---- the program, and what its stretches cost
  const P = A.makePort(M, io, {});
  const model = o.cost || { seg: {}, call: {} };
  const IRQ = model.irq || 0, COPY = model.copy || 0, CLEAR = model.clear || 0;
  let calls = Object.create(null), counting = true, owed = 0;
  const GENERATOR = Object.getPrototypeOf(function* () {}).constructor;
  for (const name of Object.keys(model.call)) {
    const f = P[name];
    if (typeof f !== 'function') continue;
    const c = model.call[name];
    P[name] = f instanceof GENERATOR
      ? function* (...a) { if (counting) called(name, c); return yield* f.apply(this, a); }
      : function (...a) { if (counting) called(name, c); return f.apply(this, a); };
  }
  // a routine called: what was called before it is paid for once it comes to a line's time
  function called(name, c) {
    calls[name] = (calls[name] || 0) + 1;
    owed += c;
    if (owed >= LINE) pay();
  }
  // the routines called and the work counted since the clock last moved, at their cost
  function callsCost() {
    let c = owed;
    owed = 0; calls = Object.create(null);
    for (const k in P.N) { if (P.N[k]) c += (model.call['#' + k] || 0) * P.N[k]; P.N[k] = 0; }
    return c;
  }
  function pay() { const c = callsCost(); if (c >= 1) advance(Math.round(c)); }
  function cost(from, to) { return Math.round((model.seg[from.toString(16) + '>' + to.toString(16)] || 0) + callsCost()); }
  // A byte the interrupt writes, read in the middle of a stretch: the clock first moves on by what
  // the stretch has cost so far, so that the interrupts due in that time have run
  function irqByte(a) { if (counting) pay(); return M[a]; }
  // the two copies that run with the interrupts off: what came before paid, then their own time,
  // in which an interrupt that falls due is lost
  for (const [name, dt] of [['copy_view', COPY], ['clear_view_buffer', CLEAR]]) {
    const f = P[name];
    P[name] = function (r) {
      if (counting) { pay(); di = true; try { advance(dt); } finally { di = false; } }
      return f.call(this, r);
    };
  }

  // ---- the interrupt: at each frame's start, the game's handler ($831F) unless the interrupts
  // are off; its own time added, and the beeper's loops inside it
  function advance(dt) {
    let end = t + dt;
    while (nextInt * FRAME <= end) {
      t = Math.max(t, nextInt * FRAME); nextInt++;
      roll();
      if (!di && P.iff !== false) {
        counting = false; inIrq = true; irqT = t; irqP = P.T || 0;
        const b0 = P.NI.beep || 0;
        try { P.interrupt({}); } finally { counting = true; inIrq = false; }
        const dt2 = IRQ + ((P.NI.beep || 0) - b0);
        t += dt2; end += dt2;
        // a handler that ran past the next frame's start held the interrupts off through it
        while (nextInt * FRAME <= t) nextInt++;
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
      // a stretch takes the game some T-states, whatever the fit gave it: a loop of nothing the
      // fit knows still lets the clock, and with it the keys, move on
      const own = y.tstates || 0;
      const dt = lastCp === null ? own : Math.max(MIN_STRETCH, own + cost(lastCp, y.cp));
      lastCp = y.cp;
      advance(dt);
    } else if (y && y.halt) {
      // a HALT: what came before it, then the next interrupt; the stretch after starts at its exit
      advance(cost(lastCp === null ? 0 : lastCp, y.at === undefined ? 0 : y.at));
      lastCp = y.at === undefined ? lastCp : y.at;
      advance(nextInt * FRAME - t);
    } else if (y && y.tstates !== undefined) {
      pay();
      if (y.di) { di = true; try { advance(y.tstates); } finally { di = false; } } else advance(y.tstates);
      if (y.at !== undefined) lastCp = y.at;
    } else {
      // a turn of a polling loop: what the stretch has cost so far, then on to the next line
      pay(); advance(LINE - t % LINE);
    }
    tAt = t; pAt = P.T || 0;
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

  function restore(s, entry) {
    M.fill(0);
    M.set(b64(s.ram), 0x4000);
    // the byte the interrupt's JR at $FFFF takes its offset from, $0000 of the ROM
    M[0] = 0xF3;
    border = s.border & 7; ear = 0; lastBeep = -Infinity;
    P.NOISE = s.noise ? b64(s.noise) : null;
    t = s.tstates || 0; target = null; di = false; P.iff = true;
    frameIdx = Math.floor(t / FRAME); nextInt = frameIdx + 1; taken = t >= frameIdx * FRAME + PAPER;
    if (taken) cur = frameNow();
    done.length = 0;
    it = entry(P); lastCp = null; calls = Object.create(null); owed = 0;
    for (const k in P.N) P.N[k] = 0;
    tAt = t; pAt = P.T || 0;
  }
  restore(o.data, p => p.program('security'));
  return {
    M, P, input, KEY,
    get t() { return t; }, get frame() { return frameIdx; }, get target() { return target; },
    get shown() { return target === null ? frameIdx - 1 : Math.floor(target / FRAME) - 1; },
    get border() { return border; }, get wiped() { return !!P.wiped; },
    runFrame, runUntil, restore, lastFrame: () => (target === null ? done[done.length - 1] : frameAt(Math.floor(target / FRAME) - 1)),
    onBeep: f => beepers.push(f),
    // the question on the screen while the check waits for its answer: its number, and the code
    // the sheet gives for it (P.securityAnswer works it out as the check does)
    question: () => (P.inSecurity ? { q: M[0xE9A2] | M[0xE9A3] << 8, code: P.securityAnswer(M[0xE9A2] | M[0xE9A3] << 8) } : null),
  };
}
root.ATPage = { create, LINE, LINES, FRAME, KEY };
})(typeof window !== 'undefined' ? window : globalThis);
