// The game's arithmetic: map squares from coordinates, the signed division, the distance and the
// bearing between two places (whose four coordinates the game passes on the stack), the random
// numbers, and the scaling by the speed and to degrees.
(function (root) {
'use strict';
const G = root.ATGroups = root.ATGroups || {};

G.maths = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const s16 = v => (v << 16) >> 16;

  // The routines that take their coordinates on the stack, and how many words: the stand-ins hand
  // them over as r.args, the last pushed first (standin.js).
  P.STACK_ARGS = Object.assign(P.STACK_ARGS || {}, { distance: 4, bearing_and_range: 4 });

  // world_to_square ($AD7C): a coordinate's map square, HL / 16 (the 1,024 or 2,048 units of a
  // side in 64 or 128 squares); H is left shifted too
  P.def(0xAD7C, 'world_to_square', function (r) {
    const hl = r.hl !== undefined ? r.hl : (r.h << 8 | r.l);
    return { a: (hl >> 4) & 255, h: (hl >> 12) & 15, l: hl & 255 };
  });

  // negate_hl ($AB47)
  P.def(0xAB47, 'negate_hl', function (r) {
    const hl = r.hl !== undefined ? r.hl : (r.h << 8 | r.l);
    return { hl: (-hl) & 0xFFFF, a: (~hl) & 255 };
  });

  // divide_signed ($F0D7): A = 128 x HL / DE as a signed byte, when |HL| < |DE|; $80 (and D = $FF)
  // when it is not, $80 when DE is 0
  P.def(0xF0D7, 'divide_signed', function (r) {
    let hl = r.hl !== undefined ? r.hl : (r.h << 8 | r.l);
    let de = r.de !== undefined ? r.de : (r.d << 8 | r.e);
    const neg = ((de >> 8) ^ (hl >> 8)) & 0x80;
    if (!de) return { a: 0x80, hl, de, zf: true };
    if (hl & 0x8000) hl = (-hl) & 0xFFFF;
    if (de & 0x8000) de = (-de) & 0xFFFF;
    if (hl >= de) return { a: 0x80, hl: (hl - de) & 0xFFFF, d: 0xFF, e: de & 255 };
    let a = 1;
    for (let k = 0; k < 7; k++) {
      let t = hl * 2;
      const cy = t > 0xFFFF ? 1 : 0;
      t &= 0xFFFF;
      const u = t - de - cy;
      let bit;
      if (u < 0) { bit = 1; } else { t = u; bit = 0; }
      hl = t;
      a = ((a << 1) | bit) & 255;
    }
    a = (~a) & 255;
    return { a: neg ? (-a) & 255 : a, hl, de, l: a };
  });

  // distance ($B976): from the four coordinates on the stack (y2, y1, x2, x1, the last pushed
  // first): the differences y1 - y2 at $BADD and x1 - x2 at $BADB, taken the short way round the
  // world (1,024 units north to south, 2,048 east to west), their sizes at $BAD9 and $BAD7 (the
  // difference turned round when the subtraction borrows), and HL = (4 x the larger + the
  // smaller) / 4
  P.def(0xB976, 'distance', function (r) {
    const [y2, y1, x2, x1] = r.args;
    let dy = (y1 - y2) & 0xFFFF;
    setw(0xBADD, dy);
    let ay = y1 >= y2 ? dy : (-dy) & 0xFFFF;
    if (ay & 0x200) {
      ay = (0x400 - ay) & 0xFFFF;
      setw(0xBADD, w(0xBADD) & 0x8000 ? (w(0xBADD) + 0x400) & 0xFFFF : (w(0xBADD) - 0x400) & 0xFFFF);
    }
    setw(0xBAD9, ay);
    let dx = (x1 - x2) & 0xFFFF;
    setw(0xBADB, dx);
    let ax = x1 >= x2 ? dx : (-dx) & 0xFFFF;
    if (ax & 0x400) {
      ax = (0x800 - ax) & 0xFFFF;
      setw(0xBADB, w(0xBADB) & 0x8000 ? (w(0xBADB) + 0x800) & 0xFFFF : (w(0xBADB) - 0x800) & 0xFFFF);
    }
    setw(0xBAD7, ax);
    const big = ax >= ay ? ax : ay;
    const hl = (((3 * big + ax + ay) & 0xFFFF) >> 2) & 0xFFFF;
    return { hl, de: ay };
  });

  // bearing ($BA0F): the bearing from the second place to the first of the last distance, 0-255
  // for a turn, from the ratio of the two sizes through the arctangent table at $BA95 (operands at
  // $BA42 or $BA55), the quadrant from the signs; the result kept at $BA94
  P.def(0xBA0F, 'bearing', function (r) {
    const ay = w(0xBAD9), ax = w(0xBAD7);
    if (!ay && !ax) return { a: 0, hl: ax, cf: false };
    let a;
    if (ay < ax) {
      const q = P.divide_signed({ hl: ay, de: ax }).a >> 1;
      M[0xBA55] = q;
      a = (0x40 - M[0xBA95 + q]) & 255;
    } else {
      const q = P.divide_signed({ hl: ax, de: ay }).a >> 1;
      M[0xBA42] = q;
      a = M[0xBA95 + q];
    }
    if (!(M[0xBADC] & 0x80)) a = (a + 0x80) & 255;
    M[0xBA94] = a;
    const dyh = M[0xBADE];
    // the carry the game's routine returns with (a caller reads it): set only by the last SUB
    let cf = false;
    if ((M[0xBADC] ^ dyh) & 0x80) {
      if (dyh & 0x80) M[0xBA94] = (0x180 - M[0xBA94]) & 255;
      else { cf = M[0xBA94] > 0x80; M[0xBA94] = (0x80 - M[0xBA94]) & 255; }
    }
    return { a: M[0xBA94], cf };
  });

  // bearing_and_range ($B96A): the distance (HL) and the bearing (A) together
  P.def(0xB96A, 'bearing_and_range', function (r) {
    const d = P.distance({ args: r.args });
    const b = P.bearing({});
    return { hl: d.hl, a: b.a, cf: b.cf };
  });

  // random_step ($F147): the 16-bit shift register at $F167 moved on a bit (the bit in at the
  // bottom made from bits of both bytes); A = its two bytes added
  P.def(0xF147, 'random_step', function (r) {
    let hl = w(0xF167), h = hl >> 8, l = hl & 255;
    let a = h;
    a = ((a >> 1) | ((a & 1) << 7)) & 255;          // RRCA
    a ^= l; a ^= h;
    let b = h, cy = 0;
    const rlb = () => { const o = b >> 7; b = ((b << 1) | cy) & 255; cy = o; };
    cy = 0; rlb(); a ^= b; cy = 0;
    rlb(); a ^= b; cy = 0;
    rlb(); rlb(); a ^= b; cy = 0;
    cy = a >> 7; a = (a << 1) & 255;               // RLA, carry in 0
    const ol = l >> 7; l = ((l << 1) | cy) & 255;
    h = ((h << 1) | ol) & 255;
    setw(0xF167, h << 8 | l);
    return { a: (l + h) & 255, b };
  });

  // random_byte ($F13B): eight steps of the shift register, A from the last
  P.def(0xF13B, 'random_byte', function (r) {
    let a = 0;
    for (let k = 0; k < 8; k++) a = P.random_step({}).a;
    return { a };
  });

  // scale_by_speed ($AA90): A x the speed ($FF19, its low five bits) / 32
  P.def(0xAA90, 'scale_by_speed', function (r) {
    const hl = ((r.a & 255) * (M[0xFF19] & 31)) >> 5;
    return { a: hl & 255, hl, b: 0, d: 0, e: r.a & 255 };
  });

  // heading_to_degrees ($AB1E): HL (twice the heading, 0-510) x 45 / 64, keeping its sign
  P.def(0xAB1E, 'heading_to_degrees', function (r) {
    let x = r.hl !== undefined ? r.hl : (r.h << 8 | r.l);
    const neg = x & 0x8000;
    if (neg) x = (-x) & 0xFFFF;
    let t = (x >> 2);
    t = (t + x) & 0xFFFF; t >>= 1;
    t = (t + x) & 0xFFFF; t >>= 2;
    t = (t + x) & 0xFFFF; t >>= 1;
    if (neg) return { hl: (-t) & 0xFFFF, a: (~t) & 255, de: x };
    return { hl: t, a: r.a, de: x };
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
