// R-Type's port: P, the game's routines on the game's memory. Each group of routines is a file of
// its own that adds its functions to P (RTGroups); this makes P and installs them.
//
// The conventions every routine keeps:
// - P.M is the 64 KB the Z80 sees, read and written at the game's addresses, self-modified
//   operands included (the shot lock at $95A5, the life-loss lock at $91F5, the sprite drawers'
//   clip column, the Force's steps written as INC and DEC instructions). The level in play sits at
//   $C4AE up, as the game's loader leaves it. Below $4000 it holds the ROM's bytes the game reads
//   (its random numbers walk through them, the sound's noise plays them and an alien's path can
//   point into them): the page holds an excerpt, the tests the whole ROM.
// - P.io is the machine around the processor: in(port) (the keyboard on any even port, the
//   Kempston joystick on port $1F), out(port, v) (the border and the beeper on port $FE),
//   irqByte(a) for the bytes the frame's interrupt moves on under the main program (the frame
//   counter at $7A8A), readR() for the refresh register, store(a, v), and loadLevel(), which gives
//   the bytes of the level the game asks the tape for (the page has no tape).
// - A routine is P.<its listing label>(...): its arguments are the registers it is entered with,
//   and it returns what its callers read: a number when that is one register, or an object of
//   registers. A routine that waits for the frame (a HALT) or reaches a checkpoint is a
//   generator, called with yield*: it yields { cp: a } at each checkpoint of the main loop
//   (kit/spectrum/lockstep.js), { halt: true, at } at each HALT (at, the address after it, where the
//   page's clock takes up the stretch again), { tstates: 32 } at each turn of the main loop's
//   wait for the frame counter (what a turn costs the game) and a bare yield at each turn of a
//   loop that polls the keys (the pause, a key being defined, a key waited for). P.GEN lists them.
// - The game leaves a routine by a jump that drops its return addresses in three places: a life
//   ends (JP $863D), a game ends (JP $8634) and the title starts a game (choose_controls pops two
//   returns). The port throws P.START_LIFE, P.NEW_GAME and P.PLAY there; P.program catches them.
(function (root) {
'use strict';
const G = root.RTGroups = root.RTGroups || {};
const tag = name => ({ jump: name, toString: () => name });
const START_LIFE = tag('start_life'), NEW_GAME = tag('new_game'), PLAY = tag('play');

function makePort(M, io, opts = {}) {
  const P = { M, GEN: new Set(), CODE: {}, START_LIFE, NEW_GAME, PLAY };
  const IO = Object.assign({}, io);
  Object.defineProperty(P, 'io', { enumerable: true, get: () => IO,
    set: v => { for (const k of Object.keys(IO)) delete IO[k]; Object.assign(IO, v); } });
  // the work the page's clock pays by the piece, counted by routine ('routine:what'): characters,
  // cells and bytes drawn, scrolled, copied and filled, and each step of an alien's moves
  P.N = {};
  P.count = (k, n = 1) => { P.N[k] = (P.N[k] || 0) + n; };
  P.irqByte = a => (IO.irqByte ? IO.irqByte(a) : M[a]);
  P.readR = () => (IO.readR ? IO.readR() : 0);
  P.store = (a, v) => { if (IO.store) IO.store(a, v & 255); else M[a] = v & 255; };
  P.in = port => (IO.in ? IO.in(port) : 0xFF) & 255;
  P.out = (port, v) => { if (IO.out) IO.out(port, v & 255); };
  P.ints = on => { if (IO.ints) IO.ints(on); };
  // a byte of the random walk through memory (random_byte, level 8's next_byte): the game's own
  // stack is among what it walks, which the port does not keep, so the lockstep hands over what
  // the game read (kit/spectrum/lockstep.js, readsAt); elsewhere, the port's memory
  P.readAt = a => (IO.readAt ? IO.readAt(a) : M[a]) & 255;
  P.w = a => M[a] | M[(a + 1) & 0xFFFF] << 8;
  P.setw = (a, v) => { M[a] = v & 255; M[(a + 1) & 0xFFFF] = (v >> 8) & 255; };
  // The colours: the buffer at $7800-$7A7F, which the frame's interrupt colours stars in while the
  // main program copies and shifts it, and the screen's at $5800-$5AFF, which the title's stripes
  // paint from the interrupt; and the sound channels' pointers at $FBCD-$FBD2, which the
  // interrupt moves on and clears as it plays and play_effect looks at for a free channel. The
  // main program reads the buffer and the pointers through irqByte and writes all three
  // through store (kit/spectrum/lockstep.js: the game's own race, the interrupt landing between
  // two of its reads); the interrupt's routines (P.inIrq) read and write M. Every block move and
  // fill goes through rd and wr
  const BUF = a => (a >= 0x7800 && a < 0x7A80) || (a >= 0xFBCD && a < 0xFBD3), COLOURS = a => (a >= 0x5800 && a < 0x5B00) || BUF(a);
  P.inIrq = false;
  P.rd = a => (!P.inIrq && BUF(a) ? P.irqByte(a) : M[a]);
  P.wr = (a, v) => { if (!P.inIrq && COLOURS(a)) P.store(a, v); else M[a] = v & 255; };
  P.fill = (a, n, v) => { for (let k = 0; k < n; k++) P.wr((a + k) & 0xFFFF, v); };
  P.copy = (s, d, n) => { for (let k = 0; k < n; k++) P.wr((d + k) & 0xFFFF, P.rd((s + k) & 0xFFFF)); };
  // name a routine: its address, its function; a generator is listed in GEN
  P.def = (a, name, f) => {
    P[name] = f;
    P.CODE[a] = name;
    if (f.constructor.name === 'GeneratorFunction') P.GEN.add(name);
    return f;
  };
  // call the routine at a (a JP (HL) or a table's entry), a generator or not
  P.call = function* (a, ...args) {
    const name = P.CODE[a];
    if (!name) throw new Error('the port has no routine at $' + a.toString(16).toUpperCase());
    if (P.GEN.has(name)) return yield* P[name](...args);
    return P[name](...args);
  };
  P.callPlain = (a, ...args) => {
    const name = P.CODE[a];
    if (!name) throw new Error('the port has no routine at $' + a.toString(16).toUpperCase());
    if (P.GEN.has(name)) throw new Error(name + ' waits for the frame; called where it may not');
    return P[name](...args);
  };
  const only = opts.only || null;
  for (const name of Object.keys(G)) if (!only || only.includes(name)) G[name](P);
  if (opts.standIn) opts.standIn(P);
  return P;
}
root.RTPort = { makePort, START_LIFE, NEW_GAME, PLAY };
})(typeof window !== 'undefined' ? window : globalThis);
