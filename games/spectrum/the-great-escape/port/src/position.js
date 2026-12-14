/* port/src/position.js */
// Positions ($E542-$E55E): the map keeps a character's place in words, eight units to a map cell;
// these turn them into bytes, one unit to a cell.
(function (G) {
  'use strict';
  const TGE = G.TGE;
  TGE.parts.push(function (P, M) {
    // $E542: the three words at hl (x, y and height) divided by 8, rounded, into the three bytes
    // at de. Gives back the carry the last division leaves, which check_bounds goes on to use.
    P.pos_to_small = function (hl, de) {
      let cf = false;
      for (let i = 0; i < 3; i++) {
        const r = P.div8_round(M[hl], M[(hl & 0xFF00) | ((hl + 1) & 0xFF)]);
        M[de] = r.a; cf = r.cf;
        hl = (hl & 0xFF00) | ((hl + 2) & 0xFF);
        de = (de + 1) & 0xFFFF;
      }
      return cf;
    };
    // $E550: the word (c, a) plus 4, divided by 8: the nearest whole number.
    P.div8_round = function (a, c) {
      a += 4;
      if (a > 0xFF) { a &= 0xFF; c = (c + 1) & 0xFF; }
      return P.div8(a, c);
    };
    // $E555: the word (c, a) divided by 8, the low byte of the result, and the carry the last shift
    // leaves (bit 2 of the word).
    P.div8 = function (a, c) {
      const v = (c << 8) | a;
      return { a: (v >> 3) & 0xFF, cf: !!(v & 4) };
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
