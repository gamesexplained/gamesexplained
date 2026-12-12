// Jetpac's port: P, the game's routines on the game's memory. Each group of routines is a file of
// its own that adds its functions to P (JPGroups); this makes P and installs them.
//
// The conventions every routine keeps:
// - P.M is the 64 KB the Z80 sees, read and written at the game's addresses, self-modified
//   operands included (the frame tick's patches of the main loop, the menu's flashing, the game
//   over message's digit). The ROM's bytes the game reads are there too: its font, through CHARS,
//   and the bytes its random numbers add ($0000-$00FF and $0244).
// - P.io is the machine around the processor: in(port) (the keyboard on any even port, the
//   Kempston joystick on port $1F), out(port, v) (the border and the beeper on port $FE, and the
//   writes to port $FD every keyboard read makes first), irqByte(a) for FRAMES, which the frame's
//   interrupt moves on under the main program, readR() for the refresh register, and store(a, v).
// - A routine is P.<its listing label>(...): its arguments are the registers it is entered with,
//   the object's record as ix (its address), and it returns what its callers read: a number when
//   that is one register, or an object of registers. A routine that runs for a measured time (a
//   sound, a delay) or reaches a checkpoint is a generator, called with yield*: it yields
//   { cp: a } at each checkpoint of the main loop (kit/spectrum/lockstep.js) and { tstates: n } for
//   the T-states its own loops take, counted from the game's instructions. P.GEN lists them.
// - P.N counts the work inside routines whose length varies, for the page's pacing: pixel rows
//   erased and drawn and their bytes, colour cells, characters printed, records cleared.
// - A new game, which the game starts by jumping to its menu with the stack reset, throws
//   P.RESTART; P.program catches it and goes to the menu afresh.
(function (root) {
'use strict';
const G = root.JPGroups = root.JPGroups || {};
const RESTART = { restart: true, toString: () => 'back to the menu' };

function makePort(M, io, opts = {}) {
  const P = { M, GEN: new Set(), CODE: {}, RESTART };
  const IO = Object.assign({}, io);
  Object.defineProperty(P, 'io', { enumerable: true, get: () => IO,
    set: v => { for (const k of Object.keys(IO)) delete IO[k]; Object.assign(IO, v); } });
  P.N = { row: 0, rowbyte: 0, cell: 0, char: 0, clear: 0 };
  P.irqByte = a => (IO.irqByte ? IO.irqByte(a) : M[a]);
  P.readR = () => (IO.readR ? IO.readR() : 0);
  P.store = (a, v) => { if (IO.store) IO.store(a, v & 255); else M[a] = v & 255; };
  P.w = a => M[a] | M[(a + 1) & 0xFFFF] << 8;
  P.setw = (a, v) => { M[a] = v & 255; M[(a + 1) & 0xFFFF] = (v >> 8) & 255; };
  // name a routine: its address, its function; a generator is listed in GEN
  P.def = (a, name, f) => {
    P[name] = f;
    P.CODE[a] = name;
    if (f.constructor.name === 'GeneratorFunction') P.GEN.add(name);
    return f;
  };
  // the handler at a, for the main loop's jump through the table at $6374
  P.jump = function* (a, ix) {
    const name = P.CODE[a];
    if (!name) throw new Error('the port has no routine at $' + a.toString(16));
    if (P.GEN.has(name)) return yield* P[name](ix);
    return P[name](ix);
  };
  const only = opts.only || null;
  for (const name of Object.keys(G)) if (!only || only.includes(name)) G[name](P);
  if (opts.standIn) opts.standIn(P);
  return P;
}
root.JPPort = { makePort, RESTART };
})(typeof window !== 'undefined' ? window : globalThis);
