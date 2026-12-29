// Pitfall II's port: P, the game's routines on the game's memory. Each group of routines is a file
// of its own that adds its functions to P (PFGroups); this makes P and installs them.
//
// The conventions every routine keeps:
// - P.M is the game's 64 KB, read and written at the game's addresses. The game runs with the
//   processor port at $06 from its first instruction on: RAM at $8000-$BFFF, the chips at $D000
//   and the KERNAL ROM at $E000, so the port writes the video chip, the SID, colour RAM and the
//   CIAs through P.io (kit/c64/lockstep.js lists its functions) and reads them through it too.
//   P.rd and P.wr take an address and go to the chips at $D000-$DFFF and to M elsewhere, for the
//   game's stores through a pointer.
// - A routine is P.<its listing label>. Its registers in and out are arguments and return values
//   where a caller uses them (buffer_of returns Y, floor_zones returns A, first_frame returns the
//   carry); the zero-page bytes a routine uses as scratch are written as it writes them, since the
//   lockstep compares them.
// - A routine that lets time pass (a raster poll, the wait for the interrupt's bands) is a
//   generator, called with yield*: a bare yield for each turn of a loop that polls, { cp: a } at a
//   checkpoint. P.CHECKPOINTS lists the places the main program yields.
// - The game keeps the KERNAL banked in and takes its one interrupt through the KERNAL's entry,
//   which saves the registers and jumps through $0314: irq_band ($9DBC, src/g-irq.js), a plain
//   function run whole. It sets I itself and clears it only as it returns.
(function (root) {
'use strict';
const G = root.PFGroups = root.PFGroups || {};
// The bytes an interrupt writes that the main program reads in a stretch. irq_band clears
// band_busy ($07) after the frame's last band, which wait_frame polls; and latch_hits keeps the
// first band's collisions at $93, which is also taken_bits for map row 28 (the main program reads
// and writes the taken bits by the row of the band Harry is in, check_hits).
const IRQ_BYTES = [0x07, 0x93];
const IRQ_SET = new Set(IRQ_BYTES);
// bytes the main program writes that the interrupt may have left with the same value: none
const STORE_BYTES = new Set([]);

// The 6502's decimal-mode add and subtract (the game's score: lose_100, lose_7, add_points), on
// the valid BCD bytes the score holds. Each returns [result, carry].
function adcBCD(a, b, c) {
  let lo = (a & 15) + (b & 15) + (c ? 1 : 0);
  if (lo > 9) lo += 6;
  let hi = (a >> 4) + (b >> 4) + (lo > 15 ? 1 : 0);
  if (hi > 9) hi += 6;
  return [((hi << 4) | (lo & 15)) & 255, hi > 15];
}
function sbcBCD(a, b, c) {
  const bin = a - b - (c ? 0 : 1);
  let lo = (a & 15) - (b & 15) - (c ? 0 : 1), hi = (a >> 4) - (b >> 4);
  if (lo < 0) { lo -= 6; hi--; }
  if (hi < 0) hi -= 6;
  return [((hi << 4) | (lo & 15)) & 255, bin >= 0];
}

function makePort(M, io, opts = {}) {
  const P = { M, CHECKPOINTS: [], opts: Object.assign({}, opts.game || {}) };
  P.N = {};
  const IO = Object.assign({}, io);
  Object.defineProperty(P, 'io', { enumerable: true, get: () => IO,
    set: v => { for (const k of Object.keys(IO)) delete IO[k]; Object.assign(IO, v); } });
  P.irqByte = a => (IO.irqByte && IRQ_SET.has(a) ? IO.irqByte(a) : M[a]);
  P.store = (a, v) => { v &= 255; if (IO.store && STORE_BYTES.has(a)) IO.store(a, v); else M[a] = v; };
  P.sei = () => { if (IO.sei) IO.sei(); };
  P.cli = () => { if (IO.cli) IO.cli(); };
  P.count = (k, n = 1) => { P.N[k] = (P.N[k] || 0) + n; };
  // the chips at $D000-$DFFF and RAM everywhere else, as the processor port shows them ($06)
  P.rd = a => (a >= 0xD000 && a < 0xE000 ? IO.read(a) : M[a]);
  P.wr = (a, v) => { a &= 0xFFFF; if (a >= 0xD000 && a < 0xE000) IO.write(a, v & 255); else M[a] = v & 255; };
  // a zero-page byte at a + x, wrapping in the zero page as the 6502's zp,X does
  P.zp = (a, x) => M[(a + x) & 255];
  P.zpw = (a, x, v) => { M[(a + x) & 255] = v & 255; };
  P.adcBCD = adcBCD; P.sbcBCD = sbcBCD;
  const only = opts.only || null;
  for (const name of Object.keys(G)) if (!only || only.includes(name)) G[name](P);
  if (opts.standIn) opts.standIn(P);
  return P;
}

root.PFPort = { makePort, IRQ_BYTES, STORE_BYTES: [...STORE_BYTES], adcBCD, sbcBCD };
})(typeof window !== 'undefined' ? window : globalThis);
