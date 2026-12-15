// Tir Na Nog's port: P, the game's routines on the game's memory. Each group of routines is a file
// of its own that adds its functions to P (TNGroups); this makes P and installs them.
//
// The conventions every routine keeps:
// - P.M is the 64 KB the Z80 sees, read and written at the game's addresses, the operands the game
//   rewrites in its own code included. A write below $4000 is lost, as on the machine (P.wr).
// - P.io is the machine around the processor: in(port) (the keyboard), out(port, v, t) (the border
//   and the beeper, with t the port's own count of T-states, P.T, for the beeper's notes),
//   irqByte(a) (a byte the frame's interrupt writes and the main program reads: the frame counter)
//   and store(a, v) (the main program's write of such a byte).
// - The game runs in interrupt mode 1 on the ROM's handler, which counts the frames and reads the
//   keyboard, and it prints through the ROM's channel K and beeps through the ROM's BEEPER. Those
//   three pieces of the ROM are ported too (rom.js), on the system variables where the ROM keeps
//   them, since the game reads them back.
// - A routine is P.<its listing label>(r): r holds the registers it is entered with, and it
//   returns the registers its callers read. The registers are a, f, b, c, d, e, h, l, ix, iy; a pair
//   may also be given and read as bc, de or hl, and a flag as zf or cf, a boolean. That is the
//   tests' stand-in's form (port/test/standin.js), so the game's own code can stand in for any
//   routine not yet written (in the tests only).
// - A routine that polls the keys or the frame counter, or calls one that does, is a generator: it
//   yields where time passes, as kit/spectrum/lockstep.js describes (a bare yield for each turn of
//   a polling loop, { cp: a } at a checkpoint, { halt: true } after a HALT), and is called with
//   yield*. P.GEN lists them.
// - The game leaves its main loop for the options by a jump that keeps the stack as it is: the
//   port throws P.MENU, which the main program catches.
(function (root) {
'use strict';
const G = root.TNGroups = root.TNGroups || {};
const PAIRS = [['bc', 'b', 'c'], ['de', 'd', 'e'], ['hl', 'h', 'l']];
const signal = name => ({ signal: name, toString: () => 'the game jumped: ' + name });
const MENU = signal('options');

function makePort(M, io, opts = {}) {
  const P = { M, GEN: new Set(), CODE: {}, MENU, INLINE: new Set() };
  const IO = Object.assign({}, io);
  Object.defineProperty(P, 'io', { enumerable: true, get: () => IO,
    set: v => { for (const k of Object.keys(IO)) delete IO[k]; Object.assign(IO, v); } });
  // counts of the work inside routines whose length varies, for the page's pacing
  P.N = {};
  P.count = (k, n = 1) => { P.N[k] = (P.N[k] || 0) + n; };
  // the T-states of the routines the port times to the cycle (the beeper), counted on
  P.T = 0;
  P.w = a => M[a & 0xFFFF] | M[(a + 1) & 0xFFFF] << 8;
  P.setw = (a, v) => { P.wr(a, v & 255); P.wr(a + 1, (v >> 8) & 255); };
  P.wr = (a, v) => { a &= 0xFFFF; if (a >= 0x4000) M[a] = v & 255; };
  P.irqByte = a => (IO.irqByte ? IO.irqByte(a) : M[a]) & 255;
  P.store = (a, v) => { if (IO.store) IO.store(a, v & 255); else P.wr(a, v); };
  P.inp = port => IO.in(port & 0xFFFF) & 255;
  P.outp = (port, v) => IO.out(port, v & 255, P.T);
  // the interrupts turned off (DI) and on (EI) where the game's main program does it, for the
  // page's clock: a frame that begins while they are off is not counted
  P.ints = on => { if (IO.ints) IO.ints(on); };
  // A routine in P.INLINE reads its text from the bytes after the CALL to it: the port passes
  // their address as r.text and the routine returns in r.after the address past them.
  // the text at a, up to its ^, printed: the bytes after a CALL to print_inline ($6D3C); the
  // address after the ^ is returned
  P.printInline = a => {
    for (;;) {
      const c = M[a & 0xFFFF]; a = (a + 1) & 0xFFFF;
      if (c === 0x5E) return a;
      P.print_char({ a: c });
    }
  };
  // Each routine is given its registers both as pairs and as bytes (bc and b, c; de and d, e;
  // hl and h, l), whichever form its caller gave.
  const norm = r => {
    r = r || {};
    for (const [p, hi, lo] of PAIRS) {
      if (r[p] !== undefined) { if (r[hi] === undefined) r[hi] = (r[p] >> 8) & 255; if (r[lo] === undefined) r[lo] = r[p] & 255; }
      else if (r[hi] !== undefined || r[lo] !== undefined) r[p] = ((r[hi] & 255) << 8) | (r[lo] & 255);
    }
    return r;
  };
  P.def = (a, name, f0) => {
    const gen = f0.constructor.name === 'GeneratorFunction';
    const f = gen ? function* (r) { return yield* f0(norm(r)); } : r => f0(norm(r));
    P[name] = f;
    P.CODE[a] = name;
    if (gen) P.GEN.add(name);
    return f;
  };
  P.jump = (a, r) => {
    const name = P.CODE[a];
    if (name && P.GEN.has(name)) throw new Error('P.jump: $' + a.toString(16) + ' waits');
    if (name && P[name]) return P[name](r || {});
    if (P.at) return P.at(a, r || {});
    throw new Error('the port has no routine at $' + a.toString(16));
  };
  const only = opts.only || null;
  for (const name of Object.keys(G)) if (!only || only.includes(name)) G[name](P);
  if (opts.standIn) opts.standIn(P);
  return P;
}
root.TNPort = { makePort, MENU };
})(typeof window !== 'undefined' ? window : globalThis);
