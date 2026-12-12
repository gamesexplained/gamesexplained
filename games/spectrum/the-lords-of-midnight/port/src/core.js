// The Lords of Midnight's port: P, the game's routines on the game's memory. Each group of routines
// is a file of its own that adds its functions to P (LOMGroups); this makes P and installs them.
//
// The conventions every routine keeps:
// - P.M is the 64 KB the Z80 sees, read and written at the game's addresses: the game's state, its
//   variables (many of them in the font's unprinted characters and at $FF00 up), the printer buffer
//   it builds its text in, the system variables the ROM's interrupt keeps, and the screen.
// - P.io is the machine around the processor: in(port) (the keyboard), out(port, v) (the border),
//   irqByte(a) (LAST-K and FRAMES, which the interrupt writes), store(a, v) (the main program's
//   write of LAST-K), readR() (the refresh register, read once, by random at $FDA1), readAt(a) (the
//   byte random adds in, anywhere in the 64 KB), tape (the cassette the game saves to and loads
//   from) and printer (the ZX Printer, when one is attached; COPY-BUFF finds none otherwise).
// - A routine is P.<its listing label>(r): r holds the registers it is entered with that it reads,
//   and it returns the registers its callers read (a, b, c, d, e, h, l, hl, de, bc, and the flags
//   zf, cf as booleans).
// - A routine that waits for a key (get_key, and every routine that calls it) is a generator: it
//   yields { cp: $FD6A } before each read of LAST-K, as kit/spectrum/lockstep.js describes, and is
//   called with yield*. P.GEN lists them.
// - A routine reached by a JP from the main loop's commands never returns to it: the game's main
//   loop is a web of jumps. The port's commands return the name of the routine the game jumps to
//   next ({ go: 'look' }), and P.run runs that, for ever, as the game's code does.
// - A byte the interrupt writes and the main program reads is read through P.irqByte(a): on the
//   page that is M[a]; in the lockstep it is what the game's code read there.
(function (root) {
'use strict';
const G = root.LOMGroups = root.LOMGroups || {};

function makePort(M, io, opts = {}) {
  const P = { M, GEN: new Set(), CODE: {} };
  const IO = Object.assign({}, io);
  Object.defineProperty(P, 'io', { enumerable: true, get: () => IO,
    set: v => { for (const k of Object.keys(IO)) delete IO[k]; Object.assign(IO, v); } });
  // counts of the work inside routines whose length varies, for the page's pacing
  P.N = {};
  P.count = (k, n = 1) => { P.N[k] = (P.N[k] || 0) + n; };
  P.irqByte = a => (IO.irqByte ? IO.irqByte(a) : M[a]);
  P.store = (a, v) => { if (IO.store) IO.store(a, v & 255); else M[a] = v & 255; };
  P.readR = () => (IO.readR ? IO.readR() : 0);
  P.readAt = a => (IO.readAt ? IO.readAt(a) : M[a]);
  P.w = a => M[a] | M[(a + 1) & 0xFFFF] << 8;
  P.setw = (a, v) => { M[a] = v & 255; M[(a + 1) & 0xFFFF] = (v >> 8) & 255; };
  // name a routine: its address, its function; a generator is listed in GEN
  P.def = (a, name, f) => {
    if (P[name] && P[name] !== f) throw new Error('P.def: two routines named ' + name);
    P[name] = f;
    P.CODE[a] = name;
    if (f.constructor.name === 'GeneratorFunction') P.GEN.add(name);
    return f;
  };
  P.addressOf = name => {
    for (const [a, n] of Object.entries(P.CODE)) if (n === name) return +a;
    throw new Error('the port has no routine ' + name);
  };
  // call a routine by name, with yield* when it waits
  P.cw = function* (name, r) { return P.GEN.has(name) ? yield* P[name](r || {}) : P[name](r || {}); };
  // The game's commands end in a jump to the next (look, think, main_loop, ...): each returns
  // { go: name } and P.run follows the jumps for ever, as the game's code does.
  P.run = function* (name, r) {
    for (;;) {
      const out = yield* P.cw(name, r);
      if (!out || !out.go) throw new Error('P.run: ' + name + ' returned with nowhere to go');
      name = out.go; r = out.r || {};
    }
  };
  // the T-states of work the page's clock counts that no stretch of the game measured
  P.T = 0;
  P.clock = n => { P.T += n; };
  for (const name of Object.keys(G)) G[name](P);
  if (opts.standIn) opts.standIn(P);
  return P;
}
root.LOMPort = { makePort };
})(typeof window !== 'undefined' ? window : globalThis);
