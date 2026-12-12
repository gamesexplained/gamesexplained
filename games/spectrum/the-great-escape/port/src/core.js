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
    const P = { M, io };
    for (const part of TGE.parts) part(P, M);
    return P;
  };
  // Little helpers on the game's memory: a word, and a word written.
  TGE.word = (M, a) => M[a] | (M[(a + 1) & 0xFFFF] << 8);
  TGE.setWord = (M, a, v) => { M[a] = v & 0xFF; M[(a + 1) & 0xFFFF] = (v >> 8) & 0xFF; };
})(typeof window !== 'undefined' ? window : globalThis);
// end of port/src/core.js
