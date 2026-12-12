// The Play page's machine: the port (src/mm.js) run as a 48K Spectrum runs the game, on chips of
// its own. It runs in the browser and in node (../test_play.js), and refers to nothing but MMPort.
//
//   const rt = MMPage.create({ data, cost })
//     data     the machine at the game's entry ($8400), as the BASIC loader hands over: ram, the 32 KB
//              from $8000 (from) as base64, with the code and the remnant of its source blanked, since
//              the game reads neither (scripts/pack-data.js); and rom, { from, hex }, the ROM's font (../rom-excerpt.json)
//     cost     the pacing (scripts/fit-cost.js, cost.json): { seg: { 'from>to': T-states }, call:
//              { routine: T-states, '#count': T-states } }, fitted on the game
//   rt.runFrame()   one frame of time: the program runs until the clock reaches the frame's end;
//                   returns the frame that ends there, { frame, screen (the 6,912 bytes shown),
//                   border, flash }
//   rt.input        { keys: Set of key names (kit/spectrum/machine.js's), joy: the Kempston
//                   interface's bits (right, left, down, up and fire in bits 0 to 4, set when held),
//                   reads: the game's reads of the half-row H to ENTER, once a pass and once a look
//                   at ENTER on the title screen }
//   rt.onBeep(f)    f(value, T-state) for each change of the beeper (bit 4 of the byte written to $FE)
//   rt.missing      the stretches met that the cost model has no figure for, 'from>to' in hex
//   rt.restore(state, entry)   a machine from a test, the program started at entry(P), a generator
//   onCheckpoint(cp, t), an option: called once the clock has reached each checkpoint, the stretch
//     that leads there paid, before the program goes on (a test sets a pass's keys there)
//
// The clock. A 48K: 312 lines of 224 T-states. The game turns the interrupts off at its entry and
// never turns them on, so nothing but its own work keeps time: each stretch of the program between
// two checkpoints moves the clock on by its cost, and the loops that time a sound or a wait (the
// notes, the effects, the flashes) by the T-states the port counts for them (P.T), exactly, each
// edge of the beeper at its own T-state. A stretch's cost is what it cost the game: its own T-states
// (seg, by the checkpoints it runs between), each routine the port called in it at its own (call),
// and each count of the work inside them (P.N: compares, sprite rows, bytes, table entries, cells
// of the beam) at its own, fitted on the game's passes (scripts/fit-cost.js). A turn of the pause's
// wait moves the clock to the next line. A frame's picture is the screen as it stands when the
// clock passes the start of the paper's first line.
(function (root) {
'use strict';
const LINE = 224, LINES = 312, FRAME = LINE * LINES;
const PAPER = 64 * LINE;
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
// frames kept ahead of the one shown, and the least a stretch between two checkpoints costs
const AHEAD = 400, MIN_STRETCH = 10;
const b64 = s => typeof Buffer !== 'undefined' ? new Uint8Array(Buffer.from(s, 'base64')) : Uint8Array.from(atob(s), c => c.charCodeAt(0));
const hexBytes = h => { const u = new Uint8Array(h.length / 2); for (let i = 0; i < u.length; i++) u[i] = parseInt(h.substr(2 * i, 2), 16); return u; };

function create(o) {
  const D = root.MMPort;
  const M = new Uint8Array(0x10000);
  const input = { keys: new Set(), joy: 0, reads: 0 };
  const beepers = [];
  let border = 0, ear = 0;

  // ---- the clock, and the frames as the beam shows them
  let t = 0, frameIdx = 0, taken = false, cur = null, target = null;
  const done = [];
  const frameNow = () => ({ frame: frameIdx, screen: M.slice(0x4000, 0x4000 + 6912), border, flash: (frameIdx >> 4) & 1 });
  function roll() {
    for (;;) {
      if (!taken && t >= frameIdx * FRAME + PAPER) { cur = frameNow(); taken = true; }
      if (t < (frameIdx + 1) * FRAME) break;
      if (!taken) cur = frameNow();
      done.push(cur); if (done.length > AHEAD) done.shift();
      frameIdx++; taken = false;
    }
  }
  function advance(dt) { t += Math.max(0, dt); roll(); }

  // ---- what the stretches cost: each routine as it is called, each count of work and the loops'
  // own T-states (P.T) as the stretch ends; Tpaid is the part of P.T the clock has had
  const model = o.cost || { seg: {}, call: {} };
  let owed = 0, Tpaid = 0;

  // ---- the chips: the keyboard, the Kempston interface (port $1F), the border and the beeper. A
  // write a loop times (with P.T) lands that far into the stretch; any other, where it stands
  const io = {
    in(port) {
      if ((port & 0xFF) === 0x1F) return input.joy & 0x1F;
      if (port & 1) return 0xFF;
      const high = port >> 8;
      if (!(high & 0x40)) input.reads++;           // the half-row H to ENTER
      let v = 0x1F;
      for (const name of input.keys) {
        const k = KEY[name];
        if (k !== undefined && !(high & (1 << (k >> 3)))) v &= ~(1 << (k & 7));
      }
      return 0xA0 | v;
    },
    out(port, v, T) {
      if (port & 1) return;
      v &= 255;
      border = v & 7;
      const e = (v >> 4) & 1;
      if (e !== ear) {
        const at = t + owed + (T !== undefined ? T - Tpaid : P.T - Tpaid);
        for (const f of beepers) f(e, at);
      }
      ear = e;
    },
  };
  const P = D.makePort(M, io);
  const GENERATOR = Object.getPrototypeOf(function* () {}).constructor;
  for (const name of Object.keys(model.call)) {
    if (name[0] === '#') continue;
    const f = P[name];
    if (typeof f !== 'function') continue;
    const c = model.call[name];
    P[name] = f instanceof GENERATOR
      ? function* (...a) { owed += c; return yield* f.apply(this, a); }
      : function (...a) { owed += c; return f.apply(this, a); };
  }
  function counts() {
    let c = 0;
    for (const k in P.N) { if (P.N[k]) c += (model.call['#' + k] || 0) * P.N[k]; P.N[k] = 0; }
    return c;
  }
  // a stretch the fit never saw costs only its calls: the page's test fails on any it meets
  const missing = new Set();
  function seg(from, to) {
    const k = from.toString(16) + '>' + to.toString(16);
    if (!(k in model.seg)) { missing.add(k); return 0; }
    return model.seg[k];
  }

  let it = null, lastCp = null;
  function step() {
    const r = it.next();
    if (r.done) throw new Error('the program ended');
    const y = r.value;
    const loops = P.T - Tpaid;
    if (y && y.cp !== undefined) {
      const own = lastCp === null ? 0 : seg(lastCp, y.cp);
      const dt = Math.round(own + owed + counts()) + loops;
      owed = 0; Tpaid = P.T; lastCp = y.cp;
      advance(Math.max(MIN_STRETCH, dt));
      if (o.onCheckpoint) o.onCheckpoint(y.cp, t);
    } else {
      // a turn of the pause's wait: what the stretch has cost so far, then on to the next line
      const dt = Math.round(owed + counts()) + loops;
      owed = 0; Tpaid = P.T;
      advance(dt);
      advance(LINE - t % LINE);
    }
  }
  function runUntil(until) {
    let guard = 0;
    while (t < until) {
      step();
      if (++guard > 2e6) throw new Error('runUntil: no progress');
    }
  }
  function frameAt(n) {
    if (!done.length) return frameNow();
    const i = n - done[0].frame;
    return done[Math.max(0, Math.min(done.length - 1, i))];
  }
  function runFrame() {
    if (target === null) target = t;
    target += FRAME;
    if (t < target) runUntil(target);
    return frameAt(Math.floor(target / FRAME) - 1);
  }

  // a machine: the entry (data) or a test's moment, the program started at entry(P)
  function restore(s, entry) {
    M.fill(0);
    M.set(b64(s.ram), s.from || 0);
    if (s.screen) M.set(b64(s.screen), 0x4000);
    if (o.data.rom) M.set(hexBytes(o.data.rom.hex), o.data.rom.from);
    border = (s.border || 0) & 7; ear = 0;
    t = s.tstates || 0; target = null; owed = 0; P.T = 0; Tpaid = 0;
    frameIdx = Math.floor(t / FRAME); taken = t >= frameIdx * FRAME + PAPER;
    if (taken) cur = frameNow();
    done.length = 0;
    for (const k in P.N) P.N[k] = 0;
    it = entry(P); lastCp = null;
  }
  restore(o.data, p => p.program('begin'));
  return {
    M, P, input, KEY, missing,
    get t() { return t; }, get frame() { return frameIdx; },
    get shown() { return target === null ? frameIdx - 1 : Math.floor(target / FRAME) - 1; },
    get border() { return border; },
    runFrame, runUntil, restore, onBeep: f => beepers.push(f),
  };
}
root.MMPage = { create, LINE, LINES, FRAME, KEY };
})(typeof window !== 'undefined' ? window : globalThis);
