/* port/src/escape.js */
// Reaching the edge of the map ($A51C-$A5CD): the screen of messages that says how the escape ended,
// decided by the two items the hero carries.
(function (G) {
  'use strict';
  const TGE = G.TGE;
  TGE.parts.push(function (P, M) {
    const word = a => TGE.word(M, a);
    // $A51C: WELL DONE / YOU HAVE ESCAPED / FROM THE CAMP, then by the items held: compass and
    // papers, or compass and purse, cross the border and the game starts again; the uniform gets him
    // shot as a spy and the game starts again; anything else and he is recaptured and sent to
    // solitary. PRESS ANY KEY waits for a key to be let go and another pressed.
    P.escaped = function* () {
      P.clear_screen();
      let hl = P.plot_text(0xA5CE); hl = P.plot_text(hl); P.plot_text(hl);
      let c = P.add_item_bit(0x8215, 0);
      c = P.add_item_bit(0x8216, c);
      let a = c;
      if (a === 5 || a === 3) {
        P.plot_text(P.plot_text(0xA5FD));
        a = 0xFF;
      } else {
        const next = P.plot_text(0xA628);
        let s;
        if (a >= 8) s = next;
        else if (a === 0) s = 0xA652;
        else if (!(a & 1)) s = 0xA667;
        else s = 0xA676;
        P.plot_text(s);
      }
      P.plot_text(0xA68E);
      while (P.any_key()) yield;
      while (!P.any_key()) yield;
      if (a === 0xFF || a >= 8) return P.reset_game();
      return P.solitary();
    };
    // $A58C: whether any key is down: every half-row read from port $FEFE to $7FFE.
    P.any_key = function () {
      for (let b = 0xFE; ; ) {
        if ((~P.io.in((b << 8) | 0xFE)) & 0x1F) return true;
        const carry = b & 0x80;
        b = ((b << 1) | (carry ? 1 : 0)) & 0xFF;
        if (!carry) return false;
      }
    };
    // $A59C: the escape bit of the item at hl added to c.
    P.add_item_bit = function (hl, c) { return (c + P.item_bit(M[hl])) & 0xFF; };
    // $A5A3: what an item is worth to an escape: compass 1, papers 2, purse 4, uniform 8, others 0.
    P.item_bit = function (a) {
      if (a === 0x0F) return 1;
      if (a === 0x03) return 2;
      if (a === 0x0E) return 4;
      return a === 0x06 ? 8 : 0;
    };
    // $A5BF: a line of text: the screen address, the number of glyphs and the glyphs; gives back the
    // address after it.
    P.plot_text = function (hl) {
      let de = word(hl);
      let b = M[hl + 2];
      hl += 3;
      do { de = P.plot_char(hl, de); hl++; b = (b - 1) & 0xFF; } while (b);
      return hl;
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
