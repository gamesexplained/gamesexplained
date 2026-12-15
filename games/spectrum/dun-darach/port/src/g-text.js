// Printing, money and words ($ACF1-$AF3B): the item tables' lookups, the text printer and its three
// show_message boxes, the four-byte decimal sums the game keeps money in, the word finder that builds
// every street and district name from the word list, and the district shown under the view.
//
// Text is the game's own bytes, printed through the ROM's RST $10 one character at a time; a '^'
// ends a text and a '+' ends a line of it. Capital letters and digits come from the ROM's font
// (CHARS $3C00), small letters from the game's own at $FC00.
(function (root) {
'use strict';
const G = root.DDGroups = root.DDGroups || {};
G.text = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const CHARS = 0x5C36, MEMBOT = 0x5C92;

  // item_record ($ACF1): the item's byte in the table at $7672 (item a, from 1)
  P.def(0xACF1, 'item_record', a => 0x7672 + ((a - 1) & 0x7F));
  // item_name ($ACFC): the address after the item's own '^' in the names at $76AE: the nth
  // '^' for item n (a CPIR each, with BC counting down from 0)
  P.def(0xACFC, 'item_name', a => {
    let e = a & 0x7F, hl = 0x76AE;
    do { while (M[hl] !== 0x5E) hl = (hl + 1) & 0xFFFF; hl = (hl + 1) & 0xFFFF; e = (e - 1) & 255; } while (e);
    return hl;
  });
  // print_string ($AD0D): the characters from hl to a '^' or a '+'; returns the address after it, and
  // the mark in a
  P.def(0xAD0D, 'print_string', hl => {
    for (;;) {
      const a = M[hl]; hl = (hl + 1) & 0xFFFF;
      if (a === 0x5E || a === 0x2B) { P.last = a; return hl; }
      P.print_char(a);
    }
  });
  // print_inline ($AD1A): the text after the CALL, which the game's code goes on after; the port
  // gives the text's address and gets the address after it
  P.def(0xAD1A, 'print_inline', at => P.print_string(at));
  // show_message ($AD1F): the show_message box on the view's top line: its row of colour blacked out, a
  // short beep, the box's timer set to 50 ticks, the upper screen, white on black at row 5, column
  // 6; then the text at 'at' (after the caller's CALL)
  P.def(0xAD1F, 'show_message', at => {
    P.zero_bytes(0xAD24);
    P.BEEPER(0x0005, 0x02BC);
    M[0xB19B] = 0x32;
    P.CHAN_OPEN(2);
    P.print_inline(0xAD3D);
    return P.print_inline(at);
  });
  // show_message_at_10 ($AD4B): the show_message, moved on to column 10
  P.def(0xAD4B, 'show_message_at_10', at => {
    P.show_message(0xAD4E);
    return P.print_inline(at);
  });
  // show_text_window ($AD54): the three rows of the panel at the top of the screen blacked out (25
  // columns from column 6), and the text at hl printed in yellow on them, a line to each row
  P.def(0xAD54, 'show_text_window', hl => {
    P.CHAN_OPEN(2);
    let de = 0x5826;
    for (let a = 3; a; a--) {
      for (let k = 0; k < 0x19; k++) M[de + k] = M[MEMBOT + k];
      de += 0x19 + 7;
    }
    P.print_inline(0xAD75);
    let e = 1;
    for (;;) {
      P.RST10(0x16); P.RST10(e); P.RST10(6);
      e++;
      for (;;) {
        const a = M[hl]; hl = (hl + 1) & 0xFFFF;
        if (a === 0x2B) break;
        if (a === 0x5E) return hl;
        P.print_char(a);
      }
    }
  });
  // print_char ($AD9B): one character through RST $10: below 'a' from the ROM's font, from 'a' on
  // from the game's
  P.def(0xAD9B, 'print_char', a => {
    setw(CHARS, a < 0x61 ? 0x3C00 : 0xFC00);
    P.RST10(a);
  });

  // ---- money: four bytes of binary-coded decimal, the lowest two digits first
  // ADC then DAA, and SBC then DAA, on one pair of digits; c is the carry in and out
  const adcDaa = (x, y, c) => {
    const r = x + y + c;
    return P.daa(r & 255, 0, ((x & 15) + (y & 15) + c) > 15, r > 255);
  };
  const sbcDaa = (x, y, c) => {
    const r = x - y - c;
    return P.daa(r & 255, 1, ((x & 15) - (y & 15) - c) < 0, r < 0);
  };
  // bcd_add ($ADAE): the number at de added to the one at hl; the carry out of the top pair
  P.def(0xADAE, 'bcd_add', (hl, de) => {
    let c = 0;
    for (let b = 0; b < 4; b++) {
      const d = adcDaa(M[de + b], M[hl + b], c);
      M[hl + b] = d.a; c = d.c;
    }
    return c;
  });
  // bcd_add_capped ($ADBA): the same, held at 99999999 when it overflows
  P.def(0xADBA, 'bcd_add_capped', (hl, de) => {
    if (!P.bcd_add(hl, de)) return 0;
    for (let b = 3; b >= 0; b--) M[hl + b] = 0x99;
    return 1;
  });
  // bcd_subtract ($ADC7): the number at de taken from the one at hl, unless that would go below
  // nothing: then it is added back, and the carry says so
  P.def(0xADC7, 'bcd_subtract', (hl, de) => {
    let c = 0;
    for (let b = 0; b < 4; b++) {
      const d = sbcDaa(M[hl + b], M[de + b], c);
      M[hl + b] = d.a; c = d.c;
    }
    if (!c) return 0;
    P.bcd_add(hl, de);
    return 1;
  });
  // bcd_add_de ($ADE1) and bcd_subtract_de ($ADEA): de, four digits, as the number at $ADDD
  P.def(0xADE1, 'bcd_add_de', (hl, de) => { setw(0xADDD, de); return P.bcd_add_capped(hl, 0xADDD); });
  P.def(0xADEA, 'bcd_subtract_de', (hl, de) => { setw(0xADDD, de); return P.bcd_subtract(hl, 0xADDD); });
  // print_bcd ($ADFB): the number at hl as up to eight digits, the leading noughts left out (the
  // digits are taken apart at $ADF3 with RLD, each byte put back after)
  P.def(0xADFB, 'print_bcd', hl => {
    let de = 0xADF3;
    for (let k = 3; k >= 0; k--) {
      const v = M[hl + k];
      M[de++] = v >> 4; M[de++] = v & 15;
    }
    let c = 0;
    for (let k = 0; k < 7; k++) {
      const a = M[0xADF3 + k];
      if (a | c) { c = 0x30; P.print_char(a | c); }
    }
    P.print_char(M[0xADFA] | 0x30);
  });
  // print_bcd_de ($AE2C): de as a number, through $ADDD; nothing in the game calls it
  P.def(0xAE2C, 'print_bcd_de', de => { setw(0xADDD, de); P.print_bcd(0xADDD); });
  // zero_bytes ($AE36): the three bytes after the CALL, an address and a count: that many
  // squares of colour from there set from $5C92, which holds noughts (black on black); the port
  // gives the three bytes' address and gets the address after them
  P.def(0xAE36, 'zero_bytes', at => {
    const de = w(at), c = M[at + 2];
    for (let k = 0; k < (c || 65536); k++) M[(de + k) & 0xFFFF] = M[MEMBOT + k];
    return at + 3;
  });
  // all_zero ($AE46): the three bytes after the CALL, an address and a count: whether all of that
  // many bytes from there are nought (the zero flag)
  P.def(0xAE46, 'all_zero', at => {
    let hl = w(at), b = M[at + 2];
    do { if (M[hl]) return false; hl = (hl + 1) & 0xFFFF; b = (b - 1) & 255; } while (b);
    return true;
  });
  // find_word ($AE56): word a of the word list: the groups at $69D7 (the first word's number and
  // the group's address) give its length c, and hl its first letter
  P.def(0xAE56, 'find_word', a => {
    let hl = 0x69D7, c = 0;
    while (a >= M[hl]) { hl += 3; c++; }
    hl -= 3;
    a = (a - M[hl]) & 255;
    let p = w(hl + 1);
    if (a) { do { p = (p + c) & 0xFFFF; a = (a - 1) & 255; } while (a); }
    return { hl: p, c };
  });
  // print_word ($AE74)
  P.def(0xAE74, 'print_word', a => {
    let { hl, c } = P.find_word(a);
    do { P.print_char(M[hl]); hl = (hl + 1) & 0xFFFF; c = (c - 1) & 255; } while (c);
  });
  // clear_district_rows ($AE80): the two lines of the district's name blacked out; clear_district_row_2
  // ($AE86) the second alone
  P.def(0xAE80, 'clear_district_rows', () => { P.zero_bytes(0xAE83); P.clear_district_row_2(); });
  P.def(0xAE86, 'clear_district_row_2', () => { P.zero_bytes(0xAE89); });
  // show_district ($AE8D): in the city, the district whose box holds the player's place (the
  // table at $696B); when it is a new one, its name, four words on two lines in green under the
  // view, and a beep
  // (the accumulator it leaves, which scroll_view rolls into the view: B158 less one, or nought)
  P.def(0xAE8D, 'show_district', () => {
    if (M[0xB158] !== 1) return (M[0xB158] - 1) & 255;
    let ix = 0x696B;
    const de = w(0xB15A), bc = w(0xB15C);
    for (;; ix += 12) {
      if (w(ix) >= de) continue;
      if (w(ix + 4) < de) continue;
      if (w(ix + 2) >= bc) continue;
      if (w(ix + 6) < bc) continue;
      break;
    }
    const at = ix + 8;
    if (w(0xB17C) === at) return 0;
    setw(0xB17C, at);
    P.clear_district_rows();
    P.CHAN_OPEN(1);
    P.print_inline(0xAEEF);
    let hl = at;
    for (let b = 2; b; b--) {
      P.print_word(M[hl++]);
      P.print_char(0x20);
      P.print_word(M[hl++]);
      P.RST10(0x16); P.RST10(7); P.RST10(0x13);
    }
    P.BEEPER(0x0007, 0x015E);
    return 0;
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
