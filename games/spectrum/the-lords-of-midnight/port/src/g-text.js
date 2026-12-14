// The text ($F689-$F81E, $FF80-$FFD0): the dictionary's words unpacked five bits a letter, the
// token buffer the game builds its sentences in ($5B20 up, its end at $FF43), and the printing of
// a buffer word by word into the text window, wrapped at its right edge.
(function (root) {
'use strict';
const G = root.LOMGroups = root.LOMGroups || {};

G.text = function (P) {
  const M = P.M, def = P.def, w = P.w, setw = P.setw;

  // read_code: the five-bit code HL of the dictionary at ($FF50)
  def(0xFF80, 'read_code', r => {
    const hl = r.hl & 0xFFFF;
    const x = (hl * 5) & 0xFFFF;
    const a = (w(0xFF50) + (x >> 3)) & 0xFFFF;
    const de = M[a] | M[(a + 1) & 0xFFFF] << 8;
    return { a: (de >> (x & 7)) & 0x1F };
  });
  // copy_letter: the code at HL, + $60, to DE; both moved on
  def(0xFFAC, 'copy_letter', r => {
    const a = P.read_code({ hl: r.hl }).a | 0x60;
    M[r.de & 0xFFFF] = a;
    return { a, hl: (r.hl + 1) & 0xFFFF, de: (r.de + 1) & 0xFFFF };
  });
  // find_word: word ($FF36) into the word buffer at ($FF38), its letters added to $FF40
  def(0xF690, 'find_word', () => {
    let hl = 0, b = (M[0xFF36] + 1) & 255, a;
    for (;;) {
      const c = b;
      a = P.read_code({ hl }).a;
      b = (c - 1) & 255;
      if (b === 0) break;
      hl = (hl + a) & 0xFFFF;
    }
    let n = (a - 1) & 255;
    M[0xFF40] = (M[0xFF40] + n) & 255;
    hl = (hl + 1) & 0xFFFF;
    let de = w(0xFF38);
    do {
      const o = P.copy_letter({ hl, de });
      hl = o.hl; de = o.de;
      n = (n - 1) & 255;
    } while (n !== 0);
    setw(0xFF38, de);
    return {};
  });
  // capitalise: A as printed, a capital when $FF42 is set or $FF41 asks for one (and is cleared)
  def(0xF781, 'capitalise', r => {
    const b = r.a & 255;
    if (M[0xFF42] === 0) {
      if (M[0xFF41] === 0) return { a: b };
      M[0xFF41] = 0;
    }
    if (((b - 0x61) & 0x80) !== 0) return { a: b };
    if (((b - 0x7B) & 0x80) === 0) return { a: b };
    return { a: b & 0xDF };
  });
  // print_word: the word buffer at $5B00, $FF40 letters, after a space at the cursor, wrapped
  def(0xF6C0, 'print_word', () => {
    const c = (M[0xFF3A] + M[0xFF40]) & 255;
    if (((M[0xFF3D] - c) & 0x80) !== 0) {
      M[0xFF3A] = (M[0xFF3C] - 1) & 255;
      M[0xFF3B] = (M[0xFF3B] + 1) & 255;
    }
    M[0xFF2B] = (M[0xFF3A] + 1) & 255;
    M[0xFF2C] = M[0xFF3B];
    if (M[0xFF3B] === 0x18) return {};
    let hl = 0x5B00;
    do {
      M[0xFF2E] = P.capitalise({ a: M[hl] }).a;
      hl++;
      P.print_char({});
      M[0xFF2B] = (M[0xFF2B] + 1) & 255;
      M[0xFF40] = (M[0xFF40] - 1) & 255;
    } while (M[0xFF40] !== 0);
    M[0xFF3A] = M[0xFF2B];
    return {};
  });
  // print_tokens: the tokens from ($FF3E) into the window, a word at a time. A token below $FB is a
  // word; $FE c joins the character c to the word; $FD joins the next word on; $FC makes the next
  // letter a capital; $FB starts a line at the window's left edge; $FF ends.
  def(0xF717, 'print_tokens', () => {
    let hl = w(0xFF3E), a = 0, st = 'start';
    for (;;) {
      switch (st) {
        case 'start':                                   // $F71A
          setw(0xFF38, 0x5B00); M[0xFF41] = 0; M[0xFF40] = 0;
          st = 'token'; break;
        case 'token':                                   // $F728
          a = M[hl]; st = 'test'; break;
        case 'test':                                    // $F729
          if (a === 0xFF) return {};
          if (a === 0xFE) { st = 'char'; break; }
          if (a === 0xFC) { M[0xFF41] = a; hl = (hl + 1) & 0xFFFF; a = M[hl]; break; }
          if (a === 0xFB) {
            M[0xFF3A] = M[0xFF3C]; M[0xFF3B] = (M[0xFF3B] + 1) & 255;
            hl = (hl + 1) & 0xFFFF; st = 'token'; break;
          }
          st = 'word'; break;
        case 'word':                                    // $F738
          M[0xFF36] = a; P.find_word(); st = 'after'; break;
        case 'char': {                                  // $F768
          hl = (hl + 1) & 0xFFFF; a = M[hl];
          const de = w(0xFF38);
          M[de] = a; setw(0xFF38, de + 1);
          M[0xFF40] = (M[0xFF40] + 1) & 255;
          st = 'after'; break;
        }
        case 'after':                                   // $F740
          hl = (hl + 1) & 0xFFFF; a = M[hl];
          if (a === 0xFE) { st = 'char'; break; }
          if (a === 0xFD) { hl = (hl + 1) & 0xFFFF; a = M[hl]; st = 'word'; break; }
          P.print_word(); st = 'start'; break;
      }
    }
  });
  // append_tokens: the tokens at HL to the buffer, up to their end marker, which ($FF43) is left at
  def(0xF7A0, 'append_tokens', r => {
    let hl = r.hl & 0xFFFF, de = w(0xFF43);
    for (;;) {
      const a = M[hl];
      M[de] = a;
      if (a === 0xFF) break;
      hl = (hl + 1) & 0xFFFF; de = (de + 1) & 0xFFFF;
    }
    setw(0xFF43, de);
    return { hl };
  });
  // say_inline: the tokens at the address given (the bytes after the game's CALL $F689); returns the
  // address past their end marker, where the game's code goes on
  def(0xF689, 'say_inline', r => ({ hl: (P.append_tokens({ hl: r.at }).hl + 1) & 0xFFFF }));
  // append: the token A
  def(0xF7C6, 'append', r => {
    const hl = w(0xFF43);
    M[hl] = r.a & 255;
    setw(0xFF43, hl + 1);
    return {};
  });
  def(0xF7C4, 'append_capital', () => P.append({ a: 0xFC }));
  def(0xF7D1, 'append_newline', () => P.append({ a: 0xFB }));
  def(0xF7D5, 'append_joined', r => { P.append({ a: 0xFD }); P.append({ a: r.a }); return {}; });
  def(0xF7E2, 'append_char', r => { P.append({ a: 0xFE }); P.append({ a: r.a }); return {}; });
  def(0xF7EF, 'append_end', () => P.append({ a: 0xFF }));
  def(0xF7F3, 'append_s', () => P.append_char({ a: 0x73 }));
  def(0xF7F7, 'append_stop', () => P.append_char({ a: 0x2E }));
  def(0xF7FB, 'append_comma', () => P.append_char({ a: 0x2C }));
  def(0xF7FF, 'append_open_quote', () => P.append_char({ a: 0x25 }));
  def(0xF803, 'append_close_quote', () => P.append_char({ a: 0x26 }));
  def(0xF807, 'append_exclamation', () => P.append_char({ a: 0x21 }));
  def(0xF80B, 'append_box', () => P.append_char({ a: 0x23 }));
  // print_buffer: end the buffer, print it from $5B20 and empty it
  def(0xF7B5, 'print_buffer', () => {
    P.append_end();
    setw(0xFF43, 0x5B20);
    setw(0xFF3E, 0x5B20);
    return P.print_tokens();
  });
  // append_plural: the word A, and s when the plural flag ($FF45) is set
  def(0xF813, 'append_plural', r => {
    P.append({ a: r.a });
    if (M[0xFF45] === 0) return {};
    return P.append_s();
  });
  // terrain_plural: the terrain ($FF15) as named (plains with an army as plains), the plural flag
  // set for mountains, downs, frozen wastes and plains
  def(0xF81E, 'terrain_plural', () => {
    let a = M[0xFF15];
    if (a !== 0 && a !== 6 && a !== 0x0A) {
      if (a === 0x0E) a++;
      if (a !== 0x0F) { M[0xFF45] = 0; return { a: M[0xFF15] }; }
    }
    M[0xFF45] = 0xFF;
    return { a: M[0xFF15] };
  });
  // set_window: the six bytes at the address given (after the game's CALL $FFB8)
  def(0xFFB8, 'set_window', r => {
    const at = r.at;
    for (let k = 0; k < 4; k++) M[0xFF3A + k] = M[at + k];
    M[0xFF2D] = M[at + 4];
    M[0xFF2F] = M[at + 5];
    M[0xFF42] = 0;
    return { hl: (at + 6) & 0xFFFF };
  });
  // init_text: the buffer at $5B20, the dictionary at $5CB0
  def(0xFD15, 'init_text', () => { setw(0xFF43, 0x5B20); setw(0xFF50, 0x5CB0); return {}; });
};
})(typeof window !== 'undefined' ? window : globalThis);
