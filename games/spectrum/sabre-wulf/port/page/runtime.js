// The Play page's machine: the port (src/) run as a 48K Spectrum would run the game, on chips of
// its own. It runs in the browser and in node (test/t-page.js, ../test_play.js), and refers to
// nothing but SWPort and the port's groups.
//
//   const rt = SWPage.create({ data, cost })
//     data     the machine as the loader hands over ($6000): ram, the 48 KB from $4000 (from), as
//              base64, every instruction blanked but those the game also reads or writes as data
//              (scripts/pack-data.js); border; and rom, the ROM's bytes the game reads, as parts
//              [{ from, bytes }] (../rom-excerpt.json)
//     cost     the pacing (scripts/fit-cost.js, cost.json): { seg: { 'from>to': T-states }, call:
//              { routine: T-states, '#count': T-states }, irq }: each stretch's own, each routine's
//              and each count of the work inside them (P.N, src/core.js), fitted on the game, and
//              the ROM's interrupt's (irq)
//   rt.runFrame()      one frame of time: the program runs until the clock reaches the frame's end;
//                      returns the frame that ends there, { frame, screen (the 6,912 bytes shown),
//                      border, flash, at (the clock's time when the picture was taken) }
//   rt.now()           the screen as memory stands now, in runFrame's form
//   rt.input           { keys: Set of key names (kit/spectrum/machine.js's), joy: the Kempston
//                      interface's bits (right, left, down, up and fire in bits 0 to 4, set when
//                      held), reads: the game's reads of the keys (a look at them) }
//   rt.onBeep(f)       f(value, T-state) for each change of the beeper (bit 4 of the byte written
//                      to port $FE)
//   rt.missing         the stretches met that the cost model has no figure for, 'from>to' in hex
//   o.readR()          the tests' refresh register, in place of the clock's (below)
//   o.onCheckpoint(a, t)   called as the clock reaches each checkpoint the port yields, the stretch
//                      that leads there paid (the tests count the passes by it)
//   rt.restore(state, entry)   a machine saved by the tests (kit/spectrum/machine.js's save()),
//                      and the program started at entry(P), a generator (test/t-page.js)
//
// The clock. A 48K: 312 lines of 224 T-states, the ROM's interrupt at each frame's start (FRAMES
// counted on), unless the interrupts are off: the game turns them off for Sabre Man's turn and for
// its tunes, and a frame that begins meanwhile is lost, as on the Spectrum, so FRAMES moves on
// once. Each stretch of the program moves the clock on by its cost, and the interrupts that fall due
// on the way run there, their own time added. A stretch costs what it cost the game: its own
// T-states (seg, by the checkpoints it runs between), each routine the port called in it at its own
// (call), and each count of the work inside them at its own, fitted on the game's turns
// (scripts/fit-cost.js). The clock moves as the routines are called, not once at the stretch's end,
// and before each read of FRAMES: the main loop gives Sabre Man his turn when FRAMES has moved, so
// which creature's turn the frame begins in depends on when each turn ends. A sound effect moves
// the clock on by the T-states its loops take, each edge of the beeper at its own T-state; a tune
// and a delay yield their own T-states, and the pause's waits theirs.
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
// the sound effects (src/g-sound.js), which count their own T-states into P.T
const EFFECTS = ['tone_warning', 'fire_crackle', 'death_noise', 'sparkle_tone', 'snort', 'tone_short', 'tone_high',
  'sweep_tumble', 'native_call', 'footsteps', 'footsteps_fast', 'tone', 'wave'];
const b64 = s => typeof Buffer !== 'undefined' ? new Uint8Array(Buffer.from(s, 'base64')) : Uint8Array.from(atob(s), c => c.charCodeAt(0));

function create(o) {
  const S = root.SWPort;
  const M = new Uint8Array(0x10000);
  const input = { keys: new Set(), joy: 0, reads: 0 }, beepers = [];
  let border = 7, ear = 0;

  // ---- the clock, and the frames as the beam shows them
  let t = 0, nextInt = 1, frameIdx = 0, taken = false, cur = null, target = null, ie = false;
  // where the sounds' T-states (P.T) meet the clock: P.T stood at syncT when the clock was at syncAt
  let syncAt = 0, syncT = 0;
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

  // ---- the chips: the keyboard, the Kempston interface, the border and the beeper. An edge lands
  // as far past the clock's last move as the sounds have counted T-states since
  const io = {
    in(port) {
      if ((port & 0x20) === 0 && (port & 1)) return input.joy & 0x1F;
      if (port & 1) return 0xFF;
      const high = port >> 8;
      input.reads++;
      let v = 0x1F;
      for (const name of input.keys) {
        const k = KEY[name];
        if (k !== undefined && !(high & (1 << (k >> 3)))) v &= ~(1 << (k & 7));
      }
      return 0xA0 | (ear << 6) | v;
    },
    out(port, v, T) {
      if (port & 1) return;
      v &= 255;
      border = v & 7;
      const e = (v >> 4) & 1;
      if (e !== ear) {
        const at = T !== undefined && T > syncT ? syncAt + (T - syncT) : t;
        for (const f of beepers) f(e, at);
      }
      ear = e;
    },
    irqByte: a => { if (counting) pay(); return M[a]; },
    readR: () => readR(),
    di: () => { if (counting) pay(); ie = false; },
    // a frame that began while they were off is lost: the next is the one after the clock
    ei: () => { if (counting) pay(); if (!ie) nextInt = Math.max(nextInt, Math.floor(t / FRAME) + 1); ie = true; },
  };
  // The refresh register: the game reads it for its random byte ($99D0, $9E24, $A2EB). Its value
  // follows from every instruction run since the machine started, which the port does not run; the
  // clock stands in, as the T-states since the start shared among the instructions (four each,
  // about the Z80's mean), so the random byte stirs as it does on the Spectrum
  let rBase = 0;
  function readR() { if (counting) pay(); return o.readR ? o.readR() : (rBase + Math.floor(t / 4)) & 0x7F; }

  // ---- the program, and what its stretches cost
  const P = S.makePort(M, io, {});
  const parts = o.data.rom ? o.data.rom.map(p => ({ from: p.from, bytes: b64(p.bytes) })) : [];
  const model = o.cost || { seg: {}, call: {} };
  const IRQ = model.irq || 0;
  let counting = true, owed = 0;
  const GENERATOR = Object.getPrototypeOf(function* () {}).constructor;
  for (const name of Object.keys(model.call)) {
    const f = P[name];
    if (typeof f !== 'function' || EFFECTS.includes(name)) continue;
    const c = model.call[name];
    P[name] = f instanceof GENERATOR
      ? function* (...a) { if (counting) called(c); return yield* f.apply(this, a); }
      : function (...a) { if (counting) called(c); return f.apply(this, a); };
  }
  // a routine called: what was called before it is paid for once it comes to a line's time
  function called(c) {
    owed += c;
    if (owed >= LINE) pay();
  }
  // the routines called and the work counted since the clock last moved, at their cost; the
  // effects' and the tunes' own T-states (beepT, noteT) are paid where they are made
  function callsCost() {
    let c = owed;
    owed = 0;
    for (const k in P.N) { if (P.N[k] && k !== 'beepT' && k !== 'noteT') c += (model.call['#' + k] || 0) * P.N[k]; P.N[k] = 0; }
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
  // a sound effect: what came before it paid, its edges from now, then its length
  for (const name of EFFECTS) {
    const f = P[name];
    if (typeof f !== 'function') continue;
    const c = model.call[name] || 0;
    P[name] = function (r) {
      if (!counting) return f.call(this, r);
      owed += c;
      pay();
      const T0 = P.T;
      counting = false;
      let res;
      try { res = f.call(this, r); } finally { counting = true; }
      advance(P.T - T0);
      return res;
    };
  }

  // ---- the interrupt: at each frame's start, the ROM's handler ($0038) unless the interrupts are
  // off: FRAMES ($5C78, three bytes) counted on, its own time added
  function advance(dt) {
    let end = t + dt;
    while (nextInt * FRAME <= end) {
      t = Math.max(t, nextInt * FRAME); nextInt++;
      roll();
      if (ie) {
        const v = (M[0x5C78] | M[0x5C79] << 8) + 1;
        M[0x5C78] = v & 255; M[0x5C79] = (v >> 8) & 255;
        if (v > 0xFFFF) M[0x5C7A] = (M[0x5C7A] + 1) & 255;
        t += IRQ; end += IRQ;
      }
    }
    t = Math.max(t, end); roll();
    syncAt = t; syncT = P.T;
  }

  let it = null, lastCp = null;
  function step() {
    const r = it.next();
    if (r.done) throw new Error('the program ended');
    const y = r.value;
    if (y && y.cp !== undefined) {
      // a stretch takes the game some T-states, whatever the fit gave it: a loop of nothing the
      // fit knows still lets the clock, and with it the keys, move on
      const dt = lastCp === null ? callsCost() : Math.max(MIN_STRETCH, cost(lastCp, y.cp));
      lastCp = y.cp;
      advance(dt);
      if (o.onCheckpoint) o.onCheckpoint(y.cp, t);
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
  const now = () => frameNow();

  // a machine: the hand-over (data) or a test's moment, the program started at entry(P)
  function restore(s, entry) {
    const ram = b64(s.ram);
    M.fill(0); M.set(ram, s.from || 0);
    for (const p of parts) M.set(p.bytes, p.from);
    border = (s.border || 0) & 7; ear = (s.ear || 0) & 1;
    t = s.cpu ? s.cpu.tstates : s.tstates || 0; target = null;
    ie = s.cpu ? !!s.cpu.iff1 : false;
    rBase = s.cpu ? s.cpu.r : 0;
    frameIdx = Math.floor(t / FRAME); nextInt = frameIdx + 1; taken = t >= frameIdx * FRAME + PAPER;
    if (taken) cur = frameNow();
    done.length = 0;
    it = entry(P); lastCp = null; owed = 0; counting = true;
    syncAt = t; syncT = P.T;
    for (const k in P.N) P.N[k] = 0;
  }
  restore(o.data, p => p.program());
  return {
    M, P, input, KEY,
    get t() { return t; }, get frame() { return frameIdx; }, get target() { return target; }, now,
    get shown() { return target === null ? frameIdx - 1 : Math.floor(target / FRAME) - 1; },
    get border() { return border; }, missing,
    runFrame, runUntil, restore, lastFrame: () => (target === null ? done[done.length - 1] : frameAt(Math.floor(target / FRAME) - 1)),
    onBeep: f => beepers.push(f),
  };
}
root.SWPage = { create, LINE, LINES, FRAME, KEY };
})(typeof window !== 'undefined' ? window : globalThis);
