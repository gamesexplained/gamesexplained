// The small helpers ($D4F2-$D59E): adding A to HL, the multiply, filling and clearing memory, the
// screen cleared and the picture buffer copied to it.
(function (root) {
'use strict';
const G = root.KLGroups = root.KLGroups || {};

G.util = function (P) {
  const M = P.M;
  // add_a_hl ($D4F2): HL + A, A left as H
  P.def(0xD4F2, 'add_a_hl', r => {
    const hl = ((r.hl & 0xFFFF) + (r.a & 255)) & 0xFFFF;
    return { hl, a: hl >> 8 };
  });
  // multiply ($D4F9): HL = A x DE (the low 16 bits), shifted in from A's top bit; A comes back
  // rotated round to where it was
  P.def(0xD4F9, 'multiply', r => {
    const a = r.a & 255;
    return { hl: (a * (r.de & 0xFFFF)) & 0xFFFF, a, b: r.b, c: r.c };
  });
  // zero_bytes ($D508), fill_bytes ($D509): B bytes from DE (0 is 256), with 0 or with A
  const fill = (de, b, a) => {
    let n = (b & 255) || 256;
    for (; n; n--) { P.wr(de, a); de = (de + 1) & 0xFFFF; }
    return { de, b: 0, a };
  };
  P.def(0xD508, 'zero_bytes', r => fill(r.de, r.b, 0));
  P.def(0xD509, 'fill_bytes', r => fill(r.de, r.b, r.a & 255));
  // clear_bytes ($D53A), fill_bytes_e ($D53C): BC bytes from HL (0 is 65,536) with 0 or with E
  const fillE = (hl, bc, e) => {
    let n = (bc & 0xFFFF) || 0x10000;
    P.count('fill', n);
    for (; n; n--) { P.wr(hl, e); hl = (hl + 1) & 0xFFFF; }
    return { hl, bc: 0, e, a: 0, zf: true };
  };
  P.def(0xD53A, 'clear_bytes', r => fillE(r.hl, r.bc, 0));
  P.def(0xD53C, 'fill_bytes_e', r => fillE(r.hl, r.bc, r.e & 255));
  P.def(0xD544, 'clear_bitmap', () => fillE(0x4000, 0x1800, 0));
  P.def(0xD54C, 'attrs_yellow', () => fillE(0x5800, 0x300, 0x46));
  P.def(0xD556, 'attrs_fill', r => fillE(0x5800, 0x300, r.a & 255));
  // clear_screen ($D55F): the border black and the speaker off, the attributes yellow on black,
  // the bitmap cleared
  P.def(0xD55F, 'clear_screen', () => {
    P.io.out(0xFE, 0, P.T);
    P.attrs_yellow({});
    return P.clear_bitmap({});
  });
  // clear_buffer ($D567): the 6,144-byte picture buffer at $D8F3
  P.def(0xD567, 'clear_buffer', () => fillE(0xD8F3, 0x1800, 0));
  // copy_buffer ($D56F): the whole picture buffer onto the screen and cleared behind it. The buffer
  // holds the picture's 192 rows of 32 bytes from the bottom row up; the screen's rows are
  // followed from the bottom ($57E0) up through the thirds as the screen lays them out.
  P.def(0xD56F, 'copy_buffer', () => {
    let hl = 0xD8F3, d = 0x57, e = 0xE0;
    for (let c = 0xC0; c; c--) {
      for (let k = 0; k < 32; k++) { M[(d << 8) | ((e + k) & 255)] = M[hl + k]; M[hl + k] = 0; }
      hl += 32;
      d = (d - 1) & 255;
      if (((~d) & 7) === 0) {
        const s = e - 0x20;
        e = s & 255;
        if (s >= 0) d = (d + 8) & 255;
      }
    }
    P.count('copyAll');
    return { hl, de: d << 8 | e, bc: 0x2000, a: 0 };
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
