// The Play page's machine: the port (src/) run as the 48K Spectrum would run the game, on a clock
// of its own. It runs in the browser and in node (test/t-page.js, ../test_play.js), and refers to
// nothing but TGE and the port's parts.
//
//   const rt = TGPage.create({ data, cost })
//     data     the 48 KB from $4000 as the loader hands over ($F068), every instruction blanked but
//              those the game also keeps state in (scripts/pack-data.js): { ram (base64), from,
//              border }
//     cost     the pacing (scripts/fit-cost.js, cost.json): { seg: { 'from>to': T-states }, call:
//              { routine: T-states, '#count': T-states } }: each stretch's own, each routine's and
//              each count of the work inside them (P.N, src/core.js), fitted on the game
//   rt.runFrame()      one frame of time: the program runs until the clock reaches the frame's end;
//                      returns the frame that ends there, { frame, screen (the 6,912 bytes shown),
//                      border, flash, at (the clock's time when the picture was taken) }
//   rt.shown           that frame's number: the clock can be ahead of it
//   rt.input           { keys: Set of key names (kit/spectrum/machine.js's), joy: the Kempston
//                      interface's bits (right, left, down, up and fire in bits 0 to 4, set when
//                      held), reads: how many times the game has read the keyboard }
//   rt.onBeep(f)       f(v, t) for each change of the beeper, v being bit 4 of the byte written to
//                      port $FE and t the clock's T-state
//   rt.unmeasured      the stretches met that the fit never measured, each 'from>to'
//   rt.restore(state, entry)   a machine saved by the tests (kit/spectrum/machine.js's save()), and
//                      the program started at entry(P), a generator (test/t-page.js)
//
// The clock. A 48K: 312 lines of 224 T-states, 69,888 to a frame. The game runs with the interrupts
// off and times itself, so nothing happens at a frame's start: each stretch of the program moves
// the clock on by its cost, a turn of a polling loop moves it to the next line, and the T-states
// the port yields ({ tstates }: the menu's tune) or spends (P.spend: the beeper's delays, the delay
// indoors) move it by those. A stretch costs what it cost the game: its own T-states (seg, by the
// checkpoints it runs between), each routine the port called in it at its own (call), and each
// count of the work inside them (P.N) at its own. The clock moves as the routines are called, not
// once at the stretch's end, and a change of the beeper is timed after what came before it is paid.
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
// the frames kept ahead of the one shown; the program's entry, where the loader hands over
const AHEAD = 200, ENTRY = 0xF068;
const b64 = s => typeof Buffer !== 'undefined' ? new Uint8Array(Buffer.from(s, 'base64')) : Uint8Array.from(atob(s), c => c.charCodeAt(0));

function create(o) {
  const TGE = root.TGE;
  const M = new Uint8Array(new ArrayBuffer(0x10000));
  const input = { keys: new Set(), joy: 0, reads: 0 };
  const beepers = [], unmeasured = new Set();
  let border = 7, ear = 0;

  // ---- the clock, and the frames as the beam shows them
  let t = 0, frameIdx = 0, taken = false, cur = null, target = null;
  const done = [];
  const frameNow = () => ({ frame: frameIdx, screen: M.slice(0x4000, 0x5B00), border, flash: (frameIdx >> 4) & 1, at: t });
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

  // ---- the chips: the keyboard, the Kempston interface, the border and the beeper
  const io = {
    in(port) {
      if ((port & 0xFF) === 0x1F) return input.joy & 0x1F;
      if (port & 1) return 0xFF;
      input.reads++;
      const high = port >> 8;
      let v = 0x1F;
      for (const name of input.keys) {
        const k = KEY[name];
        if (k !== undefined && !(high & (1 << (k >> 3)))) v &= ~(1 << (k & 7));
      }
      return 0xA0 | (ear << 6) | v;
    },
    out(port, v) {
      if (port & 1) return;
      pay();
      border = v & 7;
      const e = (v >> 4) & 1;
      if (e !== ear) for (const f of beepers) f(e, t);
      ear = e;
    },
    // T-states the game spends in a loop of its own: what came before them is paid first
    spend(n) { pay(); advance(n); },
  };

  // ---- the program, and what its stretches cost
  const P = TGE.create(M, io);
  const model = o.cost || { seg: {}, call: {} };
  let owed = 0;
  const GENERATOR = Object.getPrototypeOf(function* () {}).constructor;
  for (const name of Object.keys(model.call)) {
    const f = P[name];
    if (typeof f !== 'function') continue;
    const c = model.call[name];
    P[name] = f instanceof GENERATOR
      ? function* (...a) { owe(c); return yield* f.apply(this, a); }
      : function (...a) { owe(c); return f.apply(this, a); };
  }
  // a routine called: what was called before it is paid for once it comes to a line's time
  function owe(c) { owed += c; if (owed >= LINE) pay(); }
  // the routines called and the work counted since the clock last moved, at their cost
  function callsCost() {
    let c = owed;
    owed = 0;
    for (const k in P.N) { if (P.N[k]) c += (model.call['#' + k] || 0) * P.N[k]; P.N[k] = 0; }
    return c;
  }
  function pay() { const c = callsCost(); if (c >= 1) advance(Math.round(c)); }
  // a stretch the fit never measured costs a line, so that a path no session reached runs slow
  // rather than holding the clock still
  function cost(from, to) {
    const k = from.toString(16) + '>' + to.toString(16), s = model.seg[k];
    if (s === undefined && !(k in model.seg)) unmeasured.add(k);
    return Math.round((s === undefined ? LINE : s) + callsCost());
  }

  let it = null, lastCp = null;
  function step() {
    const r = it.next();
    if (r.done) throw new Error('the program ended');
    const y = r.value;
    if (y && y.cp !== undefined) {
      // the first checkpoint of a program started there costs only the calls before it
      advance(lastCp === null ? Math.round(callsCost()) : cost(lastCp, y.cp));
      lastCp = y.cp;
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

  // the machine as the page carries it (data) or as the tests saved it, the program's entry, and
  // the address the program starts from when that is not its first checkpoint (the hand-over)
  function restore(s, entry, at) {
    M.fill(0);
    const ram = b64(s.ram);
    M.set(ram.length > 0xC000 ? ram.subarray(0x4000) : ram, 0x4000);
    border = (s.border || 0) & 7; ear = (s.ear || 0) & 1;
    t = s.cpu ? s.cpu.tstates : 0; target = null;
    frameIdx = Math.floor(t / FRAME); taken = t >= frameIdx * FRAME + PAPER;
    if (taken) cur = frameNow();
    done.length = 0;
    it = entry(P); lastCp = at === undefined ? null : at; owed = 0;
    for (const k in P.N) P.N[k] = 0;
  }
  restore(o.data, p => p.start(), ENTRY);
  return {
    M, P, input, KEY, unmeasured,
    get t() { return t; }, get frame() { return frameIdx; }, get target() { return target; },
    get shown() { return target === null ? frameIdx - 1 : Math.floor(target / FRAME) - 1; },
    get border() { return border; },
    runFrame, runUntil, restore, lastFrame: () => (target === null ? done[done.length - 1] : frameAt(Math.floor(target / FRAME) - 1)),
    onBeep: f => beepers.push(f),
  };
}
root.TGPage = { create, LINE, LINES, FRAME, KEY };
})(typeof window !== 'undefined' ? window : globalThis);
