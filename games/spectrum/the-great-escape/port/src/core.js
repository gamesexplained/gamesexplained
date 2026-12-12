/* port/src/core.js */
// The Great Escape (Denton Designs, 1986) for the 48K Spectrum, ported to JavaScript routine by
// routine from the listing. Every routine is a function of P, named as the listing names it and
// working on the game's own memory P.M at the game's own addresses, self-modified operands
// included, so that the port and the game can be compared byte for byte at the start of every pass
// of the main loop (kit/spectrum/lockstep.js). The game runs with the interrupts off and times
// itself, so the port has no interrupt handler: time passes where the game spends it, and a
// routine that spends it in a loop of its own (the bell, the delay indoors, the menu's tune) yields
// { tstates } for the page's clock.
//
// The parts: each file of port/src adds its routines with TGE.parts.push(function (P, M) {...}).
// TGE.create(M, io) makes P on a 64 KB memory and the ULA io (in, out), as the lockstep's port or
// the page's. A routine that ends by resetting the stack and jumping to the main loop ($691A)
// throws TGE.RESTART, which the main loop catches.
(function (G) {
  'use strict';
  const TGE = G.TGE = G.TGE || { parts: [] };
  TGE.RESTART = { restart: true, toString() { return 'the stack reset and the main loop entered again ($691A)'; } };
  TGE.create = function (M, io) {
    // N: counts of the work inside the routines whose time varies with it, for a page's clock
    // (port/scripts/fit-cost.js gives each its T-states): rows of a sprite plotted (row16, row24),
    // the shifts in them (shift16, shift24) and the rows turned round (flip16, flip24); pieces of
    // scenery overlapping a sprite (mpiece), the cells of each mask walked (mcell) and drawn
    // (mtile) and the bytes of mask skipped (mskip); characters whose tiles are put back (rspr),
    // their rows (rrow) and tiles (rtile); a picture's bytes (bmbyte) and lines (bmline); the
    // window copied half a byte across (rrd); pieces of scenery tried against a sprite (mtest) and
    // the tests of a position against the camp's walls (wcmp)
    const P = { M, io, N: { row16: 0, shift16: 0, flip16: 0, row24: 0, shift24: 0, flip24: 0, mpiece: 0, mcell: 0, mtile: 0,
      mskip: 0, rspr: 0, rrow: 0, rtile: 0, bmbyte: 0, bmline: 0, rrd: 0, mtest: 0, wcmp: 0 } };
    for (const part of TGE.parts) part(P, M);
    return P;
  };
  // Little helpers on the game's memory: a word, and a word written.
  TGE.word = (M, a) => M[a] | (M[(a + 1) & 0xFFFF] << 8);
  TGE.setWord = (M, a, v) => { M[a] = v & 0xFF; M[(a + 1) & 0xFFFF] = (v >> 8) & 0xFF; };
})(typeof window !== 'undefined' ? window : globalThis);
// end of port/src/core.js
