// Dun Darach's port: P, the game's routines on the game's memory. Each group of routines is a file
// of its own that adds its functions to P (DDGroups); this makes P and installs them.
//
// The conventions every routine keeps:
// - P.M is the 64 KB the Z80 sees, read and written at the game's addresses, self-modified bytes
//   included (draw_view_column keeps three registers in its own code). The ROM's bytes the game
//   reads are there too: its font, which RST $10 prints with CHARS at $3C00, and the keyboard's
//   tables the ROM's interrupt decodes keys with.
// - P.io is the machine around the processor: in(port) (the keyboard on any even port), out(port,
//   v) (the border, MIC and the beeper on port $FE), irqByte(a) for the bytes the frame's
//   interrupt moves on under the main program (FRAMES, LAST_K, FLAGS), and store(a, v).
// - A routine is P.<its listing label>(...): its arguments are the registers it is entered with
//   (an object r of register names where it takes several), and it returns what its callers read:
//   a number when that is one register or a flag, an object of registers otherwise. A routine that
//   waits (a poll of FRAMES or of the keyboard, a HALT, the beeper's loop, the tape) is a generator,
//   called with yield*: it yields { cp: a } at each checkpoint of the main loop
//   (kit/spectrum/lockstep.js), { halt: true, at } at a HALT, a bare yield for each turn of a
//   polling loop, and { tstates: n } for the T-states its own timed loops take. P.GEN lists them.
// - The ROM's routines the game calls (RST $10 and the channels, the beeper, the keyboard's
//   interrupt, the number printer, the tape) are ported too, in rom.js, under the names The
//   Complete Spectrum ROM Disassembly gives them.
// - P.N counts the work inside routines whose length varies, for the page's pacing.
// - The game goes back to its options screen by jumping to $79B8 from the middle of its main
//   loop's stack; the port throws P.TO_OPTIONS, which P.program catches.
(function (root) {
'use strict';
const G = root.DDGroups = root.DDGroups || {};
const TO_OPTIONS = { toOptions: true, toString: () => 'back to the options screen' };

function makePort(M, io, opts = {}) {
  const P = { M, GEN: new Set(), CODE: {}, TO_OPTIONS };
  const IO = Object.assign({}, io);
  Object.defineProperty(P, 'io', { enumerable: true, get: () => IO,
    set: v => { for (const k of Object.keys(IO)) delete IO[k]; Object.assign(IO, v); } });
  P.N = {};
  P.count = (k, n = 1) => { P.N[k] = (P.N[k] || 0) + n; };
  P.irqByte = a => (IO.irqByte ? IO.irqByte(a) : M[a]);
  P.store = (a, v) => { if (IO.store) IO.store(a, v & 255); else M[a] = v & 255; };
  P.w = a => M[a & 0xFFFF] | M[(a + 1) & 0xFFFF] << 8;
  P.setw = (a, v) => { M[a & 0xFFFF] = v & 255; M[(a + 1) & 0xFFFF] = (v >> 8) & 255; };
  // DAA after an addition (n 0) or a subtraction (n 1) that left a with half carry h and carry c
  P.daa = (a, n, h, c) => {
    let d = 0, cf = c ? 1 : 0;
    if (h || (a & 15) > 9) d = 6;
    if (c || a > 0x99) { d |= 0x60; cf = 1; }
    return { a: (n ? a - d : a + d) & 255, c: cf };
  };
  // name a routine: its address, its function; a generator is listed in GEN
  P.def = (a, name, f) => {
    P[name] = f;
    P.CODE[a] = name;
    if (f.constructor.name === 'GeneratorFunction') P.GEN.add(name);
    return f;
  };
  // a call through a word in a table (JP (HL) at $7907): the routine at a, generator or not
  P.callAt = function* (a, ...args) {
    const name = P.CODE[a];
    if (!name) throw new Error('the port has no routine at $' + a.toString(16));
    if (P.GEN.has(name)) return yield* P[name](...args);
    return P[name](...args);
  };
  const only = opts.only || null;
  for (const name of Object.keys(G)) if (!only || only.includes(name)) G[name](P);
  if (opts.standIn) opts.standIn(P);
  return P;
}
root.DDPort = { makePort, TO_OPTIONS };
})(typeof window !== 'undefined' ? window : globalThis);
