/* port/src/input.js */
// The controls. The menu copies one of four input routines ($FE00-$FEF3) to $F075, and the game
// calls it there: the keys the player chose, a Kempston, a Sinclair or a Protek (cursor) joystick.
// A fifth, for a Fuller joystick, is never offered. Each gives one number: 0 nothing, 1 up, 2 down,
// 3 left, 4 up and left, 5 down and left, 6 right, 7 up and right, 8 down and right, and 9 more
// with fire.
(function (G) {
  'use strict';
  const TGE = G.TGE;
  TGE.parts.push(function (P, M) {
    // $F075: the input routine the menu copied there, told apart by its first bytes. (The menu's
    // choice at $F445 cannot say: it lies in the window buffer, $F290-$FE8F, which the game
    // draws over, as it does the four routines' own copies from $FE00.)
    P.read_input = function () {
      const a = M[0xF075], b = M[0xF076], c = M[0xF077];
      if (a === 0x21) return P.input_keys();
      if (b === 0x1F) return P.input_kempston();
      if (b === 0x7F) return P.input_fuller();
      if (c === 0xF7) return P.input_protek();
      return P.input_sinclair();
    };
    const pressed = (row, mask) => (~P.io.in((row << 8) | 0xFE)) & mask;
    // $FE00: the five keys defined at $F06B, a half-row and a bit each: left, right, up, down, fire.
    P.input_keys = function () {
      let e;
      if (pressed(M[0xF06B], M[0xF06C])) e = 3;
      else if (pressed(M[0xF06D], M[0xF06E])) e = 6;
      else e = 0;
      if (pressed(M[0xF06F], M[0xF070])) e += 1;
      else if (pressed(M[0xF071], M[0xF072])) e += 2;
      return pressed(M[0xF073], M[0xF074]) ? e + 9 : e;
    };
    // $FE47: a Protek joystick, the keys 5 (left), 8 (right), 7 (up), 6 (down) and 0 (fire).
    P.input_protek = function () {
      let e = pressed(0xF7, 0x10) ? 3 : pressed(0xEF, 0x04) ? 6 : 0;
      const d = (~P.io.in(0xEFFE)) & 0xFF;
      e += (d & 0x08) ? 1 : (d & 0x10) ? 2 : 0;
      return e + ((d & 0x01) ? 9 : 0);
    };
    // $FE7E: a Kempston joystick at port $1F, its bits set for right, left, down, up and fire.
    P.input_kempston = function () {
      const v = P.io.in(0x001F);
      let b = 0, c = 0;
      if (v & 1) b = 6;
      if (v & 2) b = 3;
      if (v & 4) c = 2;
      if (v & 8) c = 1;
      return ((v & 0x10) ? 9 : 0) + b + c;
    };
    // $FEA3: a Fuller joystick at port $7F, its bits low for up, down, left, right and fire (bit 7);
    // the value is inverted when bit 4 reads high.
    P.input_fuller = function () {
      let v = P.io.in(0x007F);
      if (v & 0x10) v = ~v & 0xFF;
      let b = 0, c = 0;
      if (v & 1) c = 1;
      if (v & 2) c = 2;
      if (v & 4) b = 3;
      if (v & 8) b = 6;
      return ((v >> 4) & 0x08 ? 9 : 0) + b + c;
    };
    // $FECD: a Sinclair joystick, the keys 6 (left), 7 (right), 9 (up), 8 (down) and 0 (fire).
    P.input_sinclair = function () {
      const v = (~P.io.in(0xEFFE)) & 0xFF;
      let b = 0, c = 0;
      if (v & 2) c = 1;
      if (v & 4) c = 2;
      if (v & 8) b = 6;
      if (v & 0x10) b = 3;
      return ((v & 1) ? 9 : 0) + b + c;
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
