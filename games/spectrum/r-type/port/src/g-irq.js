// The frame's interrupt ($BE23) and what it runs: five timer slots at $BE60, five bytes each (the
// routine's address, an on switch in bit 0, a counter and what it starts again from). In play slot 0
// is the starfield (every third frame) and slots 1-3 the sound's three channels (every third frame,
// one a frame); slot 4 is the title's colour stripes.
(function (root) {
'use strict';
const G = root.RTGroups = root.RTGroups || {};
G.irq = function (P) {
  const M = P.M;
  // frame ($BE23): the frame counter ($7A8A) counts on, then each slot that is on counts down and
  // runs its routine when it reaches 0
  // (for the page's clock: P.Tirq, the T-states the port counted in the interrupt, the sound's
  // loops; P.NI, the slots' routines run)
  P.Tirq = 0;
  P.NI = {};
  P.def(0xBE23, 'frame', () => {
    P.inIrq = true;
    const T0 = P.T;
    try {
      M[0x7A8A] = (M[0x7A8A] + 1) & 255;
      for (let s = 0xBE60, n = 5; n; n--, s += 5) {
        if (!(M[s + 2] & 1)) continue;
        M[s + 3] = (M[s + 3] - 1) & 255;
        if (M[s + 3]) continue;
        M[s + 3] = M[s + 4];
        const name = P.CODE[P.w(s)];
        P.NI[name] = (P.NI[name] || 0) + 1;
        P.callPlain(P.w(s), s + 3);
      }
    } finally { P.inIrq = false; P.Tirq += P.T - T0; }
  });
  // stars_on ($73BC) and stars_off ($73C2): slot 0's switch
  P.def(0x73BC, 'stars_on', () => { M[0xBE62] = 1; });
  P.def(0x73C2, 'stars_off', () => { M[0xBE62] = 0; });
  // stars_for_title ($73C5) and stars_for_play ($73D8): on the title the stars stand still (a NOP
  // in place of the INC A at $BECB) and are drawn as one dot ($BF24: LD A,2 in place of EX AF,AF';
  // LD (HL),A), from the states at $7380; in play they move, from the states at $80D8
  P.def(0x73C5, 'stars_for_title', () => { M[0xBECB] = 0x00; M[0xBF24] = 0x3E; M[0xBF25] = 0x02; P.setw(0xBE7E, 0x7380); });
  P.def(0x73D8, 'stars_for_play', () => { M[0xBECB] = 0x3C; M[0xBF24] = 0x08; M[0xBF25] = 0x77; P.setw(0xBE7E, 0x80D8); });

  // stars ($BE79): one star on each of rows 1-19 (the row table from $8084), each with two bytes of
  // state (from ($BE7E)): its speed (0-3) and how many columns it is in from column 31. The tick
  // count $7A9D picks the dot's pixel; at some ticks the star moves a column left (a speed-3 star
  // every tick, speed 1 and 2 three ticks in four, speed 0 every other). One that passes column 0
  // starts again at column 30 with a new speed from the refresh register. A star is drawn only
  // where neither it nor the two characters to its right hold anything (a sprite shown, or
  // background, which the scroll would push into it), and its colour in the buffer at $7800 is a
  // bright blue, red, magenta or white from the refresh register.
  P.def(0xBE79, 'stars', () => {
    let de = P.w(0xBE7E);
    M[0x7A9D] = (M[0x7A9D] + 1) & 255;
    for (let ix = 0x8084; M[ix]; ix += 4) {
      const l0 = M[ix], h0 = M[ix + 1];
      const r = star(ix, l0, h0, de);
      de = r;
    }
  });
  // one star: returns the next star's state address
  const star = (ix, l, h, de) => {
    const speed = M[de]; de = (de & 0xFF00) | ((de + 1) & 255);
    const t = M[0x7A9D];
    let b = 1, move = true;
    if (speed === 0) { b = 4; if (t & 1) { b = 0x40; move = false; } }
    else if (speed < 3) {
      const k = t & 3;
      b = [0x20, 0x08, 0x02, 0x80][k];
      if (k === 3) move = false;
    }
    let hl = h << 8 | l;
    if (move) {
      let a = M[de];
      if (M[0xBECB] === 0x3C) a = (a + 1) & 255;
      else if (M[0xBECB] !== 0x00) throw new Error('stars: $BECB holds ' + M[0xBECB].toString(16));
      M[de] = a;
      if (a >= 0x20) {
        // past column 0: wipe it there, start again in column 30 at a new speed
        hl = h << 8 | (l ^ 0x1F);
        M[hl] = 0; M[((h + 1) & 255) << 8 | (hl & 255)] = 0;
        M[de] = 1;
        M[(de & 0xFF00) | ((de - 1) & 255)] = P.readR() & 3;
        return (de & 0xFF00) | ((de + 1) & 255);
      }
    }
    // the star's cell: hl on the screen, bc in the map of characters shown ($8100)
    const col = M[de]; de = (de & 0xFF00) | ((de + 1) & 255);
    hl = (hl - col) & 0xFFFF;
    let c = hl & 255;
    const shown = (M[ix + 3] + 0x29) & 255, map = (shown - 3) & 255;
    if (move) {
      // the dot it left, one column to the right, is wiped unless something is drawn there
      if (!M[shown << 8 | ((c + 1) & 255)] && M[map << 8 | ((c + 1) & 255)] < 0xDC && M[map << 8 | ((c + 2) & 255)] < 0xDC) {
        const r = (hl + 1) & 0xFFFF;
        M[r] = 0; M[(r + 0x100) & 0xFFFF] = 0;
      }
    }
    if (M[shown << 8 | c] || M[map << 8 | c] || M[map << 8 | ((c + 1) & 255)] || M[map << 8 | ((c + 2) & 255)]) return de;
    let a;
    if (M[0xBF24] === 0x08) { a = b; M[hl] = a; }
    else if (M[0xBF24] === 0x3E) a = M[0xBF25];
    else throw new Error('stars: $BF24 holds ' + M[0xBF24].toString(16));
    const hl2 = (hl + 0x100) & 0xFFFF;
    if (a === 1) { a = ((a << 1) | (a >> 7)) & 255; a |= M[hl]; M[hl] = a; M[hl2] = a; }
    else if (a !== 4 && a !== 0x40) M[hl2] = a;
    M[(map - 6) << 8 & 0xFF00 | c] = (P.readR() & 6) + 0x41;
    return de;
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
