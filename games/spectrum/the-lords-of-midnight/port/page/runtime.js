// The Play page's machine: the port (src/) run as a 48K Spectrum would run the game, on chips of
// its own. It runs in the browser and in node (../test_play.js), and refers to nothing but
// LOMPort and the port's groups.
//
//   const rt = LOMPage.create({ data, cost })
//     data     the machine as the loader hands over ($6075): ram, the 48 KB from $4000 as base64,
//              every byte of an instruction a zero (scripts/pack-data.js), the system variables
//              as the BASIC loader leaves them; rom, { from, bytes }, the ROM's key tables the
//              frame interrupt reads (../rom-excerpt.json)
//     cost     the pacing (scripts/fit-cost.js, cost.json): { call: { routine: T-states a call },
//              irq: the frame interrupt's T-states }, measured on the game's own code
//     io       (the tests) readR and readAt in place of the page's own: a refresh register, and
//              the byte random adds in
//   rt.runFrame()      one frame of time: the program runs until the clock reaches the frame's end;
//                      returns the frame that ends there, { frame, screen (the 6,912 bytes shown),
//                      border, flash, at (the clock's time when the picture was taken), state (the
//                      bytes from $676E to $7F3F then: the war as the god's-eye map draws it) }
//   rt.input           { keys: Set of key names (kit/spectrum/machine.js's), reads: the game's reads
//                      of the keyboard, one for each half-row the frame interrupt scans }
//   rt.tape            the cassette: block, the one block on it ({ flag, bytes }, or null);
//                      onSave(f) calls f(block) when the game saves; put(block) puts one there
//   rt.missing         the routines called that the cost model has no figure for
//   rt.onCheckpoint(f) f(cp, t) as the clock reaches each checkpoint the program yields (get_key's
//                      $FD6A, look's $6283), the stretch before it paid
//   rt.restore(state, entry)   a machine saved by the tests, and the program started at entry(P)
//
// The clock. A 48K: 312 lines of 224 T-states, the frame interrupt (the ROM's, in IM 1) at each
// frame's start. The program moves the clock on by what each routine it calls cost the game, as
// it calls them; the interrupts that fall due on the way run there, their own time added. A read of
// a byte the interrupt writes (LAST-K, FRAMES) first moves the clock on by what has been called
// since it last moved, so that the interrupts due by then have run.
//
// The refresh register, which random reads ($FDA1), counts the instructions the processor has
// run: no port can know it, so the page draws a byte of its own each time.
(function (root) {
'use strict';
const LINE = 224, LINES = 312, FRAME = LINE * LINES;
// where the beam reaches the paper's first line, the T-state at which a frame's picture is taken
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
// the frames kept ahead of the one shown: the longest stretch with no read of the keyboard, a
// night with its battles, runs for some twenty seconds
const AHEAD = 2000;
// what a stretch between two reads of the keyboard costs when nothing in it has a cost: a line, so
// that a path the cost model never met runs slow rather than holding the clock still
const MIN_STRETCH = LINE;
// the game's state the god's-eye map draws, kept with each frame: the day ($676E) and the current
// lord, the strongholds' garrisons, the points, Doomdark's armies, the lords and the terrain map
const STATE = [0x676E, 0x7F40];
const b64 = s => typeof Buffer !== 'undefined' ? new Uint8Array(Buffer.from(s, 'base64')) : Uint8Array.from(atob(s), c => c.charCodeAt(0));

function create(o) {
  const D = root.LOMPort;
  const M = new Uint8Array(0x10000);
  const input = { keys: new Set(), reads: 0 };
  let border = 7;

  // ---- the clock, and the frames as the beam shows them
  let t = 0, nextInt = 1, frameIdx = 0, taken = false, cur = null, target = null;
  const done = [];
  // the state as the beam reached the paper, shared with the frame before when nothing changed
  let kept = null;
  function stateNow() {
    const s = M.subarray(STATE[0], STATE[1]);
    if (kept) {
      let same = true;
      for (let i = 0; i < s.length; i++) if (s[i] !== kept[i]) { same = false; break; }
      if (same) return kept;
    }
    return (kept = s.slice());
  }
  const frameNow = () => ({ frame: frameIdx, screen: M.slice(0x4000, 0x4000 + 6912), border, flash: (frameIdx >> 4) & 1, at: t, state: stateNow() });
  function roll() {
    for (;;) {
      if (!taken && t >= frameIdx * FRAME + PAPER) { cur = frameNow(); taken = true; }
      if (t < (frameIdx + 1) * FRAME) break;
      if (!taken) cur = frameNow();
      done.push(cur); if (done.length > AHEAD) done.shift();
      frameIdx++; taken = false;
    }
  }

  // ---- the cassette: the one block the game saves, which every load and verify plays
  const savers = [];
  const tape = {
    block: null,
    next() { return this.block; },
    save(flag, bytes) { this.block = { flag, bytes: Uint8Array.from(bytes) }; for (const f of savers) f(this.block); },
    put(b) { this.block = b ? { flag: b.flag, bytes: Uint8Array.from(b.bytes) } : null; },
    onSave(f) { savers.push(f); },
  };

  // ---- the chips: the keyboard and the border
  const io = {
    in(port) {
      if (port & 1) return 0xFF;
      input.reads++;
      const high = port >> 8;
      let v = 0x1F;
      for (const name of input.keys) {
        const k = KEY[name];
        if (k !== undefined && !(high & (1 << (k >> 3)))) v &= ~(1 << (k & 7));
      }
      return 0xA0 | v;
    },
    out(port, v) { if (!(port & 1)) border = v & 7; },
    irqByte: a => irqByte(a),
    store: (a, v) => { M[a] = v & 255; },
    readAt: a => M[a],
    readR: () => (Math.random() * 256) | 0,
    tape,
  };
  Object.assign(io, o.io || {});

  // ---- the program, and what its routines cost
  const P = D.makePort(M, io, {});
  const ROM = o.data.rom ? { from: o.data.rom.from, bytes: b64(o.data.rom.bytes) } : null;
  const model = o.cost || { call: {}, irq: 0 };
  const IRQ = model.irq || 0;
  const missing = new Set();
  let counting = true, owed = 0;
  const GENERATOR = Object.getPrototypeOf(function* () {}).constructor;
  for (const name of Object.values(P.CODE)) {
    const f = P[name];
    if (typeof f !== 'function') continue;
    const c = model.call[name];
    if (c === undefined) {
      // a routine the sessions never saw the game run: it costs the page nothing, and says so
      P[name] = f instanceof GENERATOR
        ? function* (...a) { if (counting) missing.add(name); return yield* f.apply(this, a); }
        : function (...a) { if (counting) missing.add(name); return f.apply(this, a); };
      continue;
    }
    P[name] = f instanceof GENERATOR
      ? function* (...a) { if (counting) called(c); return yield* f.apply(this, a); }
      : function (...a) { if (counting) called(c); return f.apply(this, a); };
  }
  // a routine called: what was called before it is paid for once it comes to a line's time
  function called(c) {
    owed += c;
    if (owed >= LINE) pay();
  }
  function pay() {
    const c = owed;
    owed = 0;
    if (c >= 1) advance(Math.round(c));
  }
  function irqByte(a) { if (counting) pay(); return M[a]; }

  // ---- the frame interrupt, at each frame's start: the ROM's MASK-INT (FRAMES and the keyboard)
  function advance(dt) {
    let end = t + dt;
    while (nextInt * FRAME <= end) {
      t = Math.max(t, nextInt * FRAME); nextInt++;
      roll();
      counting = false;
      try { P.mask_int({}); } finally { counting = true; }
      t += IRQ; end += IRQ;
      while (nextInt * FRAME < t) nextInt++;
    }
    t = Math.max(t, end); roll();
  }

  let it = null, started = false;
  const cpHooks = [];
  function step() {
    const r = it.next();
    if (r.done) throw new Error('the program ended');
    const y = r.value;
    if (y && y.cp !== undefined) {
      // a stretch takes the game some T-states, whatever the model gave it: a loop of nothing the
      // model knows still lets the clock, and with it the keys, move on
      const c = owed >= 1 || !started ? Math.round(owed) : MIN_STRETCH;
      owed = 0; started = true;
      advance(c);
      for (const f of cpHooks) f(y.cp, t);
    } else {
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
    const ram = b64(s.ram);
    M.fill(0); M.set(ram, s.from || 0);
    if (ROM) M.set(ROM.bytes, ROM.from);
    border = (s.border === undefined ? 7 : s.border) & 7;
    t = s.cpu ? s.cpu.tstates : s.tstates || 0; target = null;
    frameIdx = Math.floor(t / FRAME); nextInt = frameIdx + 1; taken = t >= frameIdx * FRAME + PAPER;
    if (taken) cur = frameNow();
    done.length = 0;
    it = entry(P); owed = 0; started = false;
  }
  restore(o.data, p => p.run('start'));
  return {
    M, P, input, KEY, tape, missing,
    onCheckpoint(f) { cpHooks.push(f); },
    get t() { return t; }, get frame() { return frameIdx; },
    get shown() { return target === null ? frameIdx - 1 : Math.floor(target / FRAME) - 1; },
    get border() { return border; },
    runFrame, runUntil, restore, lastFrame: () => (target === null ? done[done.length - 1] : frameAt(Math.floor(target / FRAME) - 1)),
  };
}
root.LOMPage = { create, LINE, LINES, FRAME, KEY, STATE };
})(typeof window !== 'undefined' ? window : globalThis);
