// R-Type's port: P, the game's routines on the game's memory. Each group of routines is a file of
// its own that adds its functions to P (RTGroups); this makes P and installs them.
//
// The conventions every routine keeps:
// - P.M is the 64 KB the Z80 sees, read and written at the game's addresses, self-modified
//   operands included (the shot lock at $95A5, the life-loss lock at $91F5, the sprite drawers'
//   clip column, the Force's steps written as INC and DEC instructions). The level in play sits at
//   $C4AE up, as the game's loader leaves it.
// - P.io is the machine around the processor: in(port) (the keyboard on any even port, the
//   Kempston joystick on port $1F), out(port, v) (the border and the beeper on port $FE),
//   irqByte(a) for the bytes the frame's interrupt moves on under the main program (the frame
//   counter at $7A8A), readR() for the refresh register, store(a, v), and loadLevel(), which gives
//   the bytes of the level the game asks the tape for (the page has no tape).
// - A routine is P.<its listing label>(...): its arguments are the registers it is entered with,
//   and it returns what its callers read: a number when that is one register, or an object of
//   registers. A routine that waits for the frame (a HALT) or reaches a checkpoint is a
//   generator, called with yield*: it yields { cp: a } at each checkpoint of the main loop
//   (kit/spectrum/lockstep.js), { halt: true } at each HALT and a bare yield at each turn of a loop
//   that polls the frame counter. P.GEN lists them.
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
  P.N = { char: 0, row: 0, cell: 0, scroll: 0, clear: 0 };
  P.irqByte = a => (IO.irqByte ? IO.irqByte(a) : M[a]);
  P.readR = () => (IO.readR ? IO.readR() : 0);
  P.readAt = a => (IO.readAt ? IO.readAt(a) : M[a]);
  P.store = (a, v) => { if (IO.store) IO.store(a, v & 255); else M[a] = v & 255; };
  P.in = port => (IO.in ? IO.in(port) : 0xFF) & 255;
  P.out = (port, v) => { if (IO.out) IO.out(port, v & 255); };
  P.ints = on => { if (IO.ints) IO.ints(on); };
  P.w = a => M[a] | M[(a + 1) & 0xFFFF] << 8;
  P.setw = (a, v) => { M[a] = v & 255; M[(a + 1) & 0xFFFF] = (v >> 8) & 255; };
  P.fill = (a, n, v) => { for (let k = 0; k < n; k++) M[(a + k) & 0xFFFF] = v; };
  P.copy = (s, d, n) => { for (let k = 0; k < n; k++) M[(d + k) & 0xFFFF] = M[(s + k) & 0xFFFF]; };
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
