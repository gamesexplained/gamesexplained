// Mindfighter's port: P, the game's routines on the game's memory. Each group of routines is a
// file of its own that adds its functions to P (MFGroups); this makes P and installs them.
//
// The conventions every routine keeps:
// - P.M is the 64 KB the Z80 sees, read and written at the game's addresses, self-modified
//   operands included. On the 128, P.mem pages banks into $C000 as the game's writes to $7FFD do
//   (the lockstep's Banks128, or the page's own).
// - P.io is the machine around the processor: in(port) (the keyboard; on the 128 the sound chip's
//   registers, which its keypad scan reads) and out(port, v) (the border and the beeper; on the 128
//   the paging and the sound chip). P.io.tape is the cassette (core.js, "The tape").
// - IX is always $8C93 in the game's own code, the base of its flags: F(n) is the byte at IX+n.
//   IY is always $5C3A, as the ROM wants it.
// - A routine that waits for a key or for the frame (a HALT) is a generator, called with yield*;
//   it yields as kit/spectrum/lockstep.js describes: { cp: a } at a checkpoint, { halt: true } at
//   a HALT (with at, the address the game goes on from, for the page's clock), a bare yield for
//   each turn of a polling loop, { tstates: n } for time spent with the interrupts off (the
//   beeper, the tape).
// - P.sp is the stack pointer the game's code would have, kept where the game stores it in memory
//   (the interpreter's saved stack, ERR_SP), never the stack's contents, which the port keeps as
//   JavaScript's own.
// - The ROM's error (P.ERROR_3) throws P.ZXError; the game's handler, whose address the game put
//   at ERR_SP, catches it (g-main.js).
// - P.romByte(a) is a byte of the ROM the game reads (rom-excerpt.json): the keyboard's tables,
//   the tape's messages and the glyphs the ROM prints for it, and $004B, which tells the 128.
(function (root) {
'use strict';
const G = root.MFGroups = root.MFGroups || {};

class ZXError extends Error {
  constructor(code) { super('ZX error ' + code); this.code = code; }
}
// A jump out of the interpreter to a place in the main loop, as the game's LD SP,($8BCA) / POP HL
// / JP does (core of g-interp.js): to is the address.
class Unwind extends Error {
  constructor(to) { super('unwind to $' + to.toString(16)); this.to = to; }
}
const RESET = { reset: true, toString: () => 'the machine reset' };

function makePort(M, io, opts = {}) {
  const P = { M, ZXError, Unwind, RESET, model: opts.model === 128 ? 128 : 48 };
  const IO = Object.assign({}, io);
  Object.defineProperty(P, 'io', { enumerable: true, get: () => IO,
    set: v => { for (const k of Object.keys(IO)) delete IO[k]; Object.assign(IO, v); } });
  P.w = a => M[a & 0xFFFF] | M[(a + 1) & 0xFFFF] << 8;
  P.setw = (a, v) => { M[a & 0xFFFF] = v & 255; M[(a + 1) & 0xFFFF] = (v >> 8) & 255; };
  const ROM = opts.rom || {};
  P.romByte = a => {
    const v = ROM[a];
    if (v === undefined) throw new Error('port: the ROM byte at $' + a.toString(16) + ' is not in the excerpt');
    return v;
  };
  P.irqByte = a => (IO.irqByte ? IO.irqByte(a) : M[a]);
  P.store = (a, v) => { if (IO.store) IO.store(a, v); else M[a] = v; };
  P.sp = opts.sp === undefined ? 0x6078 : opts.sp;
  // counts of the work the page's clock charges for (page/runtime.js)
  P.N = {};
  P.count = (k, n = 1) => { P.N[k] = (P.N[k] || 0) + n; };
  for (const name of Object.keys(G)) G[name](P);
  return P;
}
// The excerpt of the ROM, { address: byte } from rom-excerpt.json's parts (each its first address,
// from, and its bytes as hex)
function romFrom(excerpt) {
  const r = {};
  for (const part of excerpt.parts) for (let i = 0; i < part.hex.length / 2; i++) r[part.from + i] = parseInt(part.hex.substr(2 * i, 2), 16);
  return r;
}
root.MFPort = { makePort, romFrom, ZXError, Unwind, RESET };
})(typeof window !== 'undefined' ? window : globalThis);
