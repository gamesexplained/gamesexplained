// The screen's simple routines: the waits on the title, the clears, and the text printer with its
// font at $7BE5 ($8330-$844F).
(function (root) {
'use strict';
(root.SBGroups = root.SBGroups || {}).text = P => {
  const M = P.M;

  // wait_title ($831A): the title's objects run for a while (message_start with A = 4), then
  // up to $28 times five frames for fire; Z when fire was pressed.
  P.def(0x831A, 'wait_title', function* () {
    yield* P.message_start({ a: 4 });
    return yield* P.wait_fire({});
  });
  // $831F: H = $28 turns; $8321: H turns as given. Five frames a turn, fire checked first.
  P.def(0x831F, 'wait_fire', function* () { return yield* P.wait_fire_turns({ h: 0x28 }); }, false);
  P.def(0x8321, 'wait_fire_turns', function* (r) {
    let h = r.h;
    for (;;) {
      const z = P.read_controls({}).zf;
      P.ei();
      for (let b = 5; b; b--) yield { halt: true, at: 0x8328 };
      if (z) return { zf: true, h, b: 0 };
      h = (h - 1) & 255;
      if (h) continue;
      return { zf: false, h: 0xFF, b: 0 };
    }
  }, false);

  // delay ($8330): a busy wait of $6000 turns; $8333 one of BC turns, 26 T-states each.
  P.def(0x8330, 'delay', function* () { return yield* P.delay_bc({ bc: 0x6000 }); });
  P.def(0x8333, 'delay_bc', function* (r) {
    let bc = r.bc !== undefined ? r.bc : r.b << 8 | r.c;
    bc = (bc - 1) & 0xFFFF;
    const n = bc ? bc : 0x10000;
    yield { tstates: n * 26 };
    return { bc: 0, b: 0, c: 0, a: 0 };
  });

  // cls ($8339): the bitmap cleared and every attribute set to A; attrs_fill ($834A) the
  // attributes alone.
  P.def(0x8339, 'cls', r => {
    P.attrs_black({});
    M.fill(0, 0x4000, 0x5800);
    P.N.byte += 0x1800;
    return P.attrs_fill({ a: r.a });
  });
  P.def(0x834A, 'attrs_fill', r => {
    M.fill(r.a & 255, 0x5800, 0x5B00);
    P.N.byte += 0x300;
    return { hl: 0x5AFF, de: 0x5B00, bc: 0 };
  });
  P.def(0x8357, 'attrs_black', () => P.attrs_fill({ a: 0 }));
  // attrs_rows_1_22 ($835A): rows 1 to 22 of the attributes set to A.
  P.def(0x835A, 'attrs_rows_1_22', r => {
    M.fill(r.a & 255, 0x5820, 0x5AE0);
    P.N.byte += 0x2C0;
    return { hl: 0x5ADF, de: 0x5AE0, bc: 0 };
  });

  // print_panel_texts ($8365): the score and lives line at $6657, then the EXTRA and BONUS line.
  P.def(0x8365, 'print_panel_texts', () => { P.print_string({ hl: 0x6657 }); return P.print_colour_string({}); });
  // print_colour_string ($836B): the string at $6667; print_string_tall ($836E) any string at HL,
  // its letters a row taller: one row of each drawn twice and the font's blank bottom row left
  // out. A string on a character boundary repeats the fifth row (the operand at $8411 0), any
  // other the last row above the boundary (the operand at $841D 0).
  P.def(0x836B, 'print_colour_string', () => P.print_string_tall({ hl: 0x6667 }));
  P.def(0x836E, 'print_string_tall', r => {
    const hl = r.hl;
    M[(M[hl] & 7) ? 0x841D : 0x8411] = 0;
    return P.print_string({ hl });
  });
  // print_string ($837B): a record at HL: the row in pixels, the column in half-characters, the
  // attribute of the lower cell ($8436), the attribute of the upper ($83FB), then characters
  // until a 0. A code from $20 is a letter of the font at $7BE5, one below moves on by that many
  // bytes of the screen, $FF starts a new line eight rows below. At the 0 the four operands go
  // back to $FF.
  P.def(0x837B, 'print_string', r => {
    let hl = r.hl;
    let b = M[hl], c = M[hl + 1];
    M[0x8436] = M[hl + 2];
    M[0x83FB] = M[hl + 3];
    hl += 4;
    let de = P.text_pos({ b, c }).de;
    for (;;) {
      const a = M[hl]; hl = (hl + 1) & 0xFFFF;
      if (a === 0) {
        M[0x8436] = M[0x83FB] = M[0x841D] = M[0x8411] = 0xFF;
        return { a: 0xFF, hl, de };
      }
      if (a === 0xFF) { de = P.text_pos({ b: M[0x83C7], c: M[0x83C6] }).de; continue; }
      if (a < 0x20) { de = (de + a) & 0xFFFF; continue; }
      de = P.print_char({ hl: 0x7BE5 + (a - 0x20) * 8, de }).de;
      P.N.glyph++;
    }
  });
  // text_pos ($83CD): DE, the screen address of pixel row B and half-column C (the column is
  // C / 2); the row eight below is kept at $83C7 with C at $83C6 for the glyph $FF. $83E6 is the
  // next character row's address, row B in characters.
  P.def(0x83CD, 'text_pos', r => {
    M[0x83C6] = r.c; M[0x83C7] = (r.b + 8) & 255;
    const c = r.c >> 1, b = r.b;
    const d = 0x40 + ((b >> 3) & 0x18) + (b & 7) & 255;
    const e = ((b >> 3 & 7) << 5) + c & 255;
    return { de: d << 8 | e, d, e, b: b >> 3, c, a: e };
  });
  P.def(0x83E6, 'next_char_row', r => {
    const b = (r.b + 1) & 255, c = r.c;
    const d = ((b & 0xF8) + 0x40) & 255, e = (((b & 7) << 5) + c) & 255;
    return { de: d << 8 | e, d, e, b, c, a: e };
  }, false);
  // print_char ($83F9): the eight rows at HL drawn down from DE, carried into the cell below when
  // DE is not at a cell's top row, each cell coloured from the operands; DE + 1 after.
  P.def(0x83F9, 'print_char', r => {
    let hl = r.hl, de = r.de;
    const de0 = de;
    P.attr_of({ a: M[0x83FB], de });
    let c = (de >> 8) & 7, b = 8 - c;
    for (; b; b--) {
      M[de] = M[hl]; hl = (hl + 1) & 0xFFFF; de = (de + 0x100) & 0xFFFF;
      if (b === 4 && M[0x8411] === 0) hl = (hl - 1) & 0xFFFF;
    }
    if (c) {
      if (M[0x841D] === 0) { c++; hl = (hl - 1) & 0xFFFF; }
      let e = (de & 255) + 0x20, d = de >> 8;
      if (e < 256) d = (de0 >> 8) & 0xF8;
      de = (d << 8 | (e & 255)) & 0xFFFF;
      for (b = c; b; b--) { M[de] = M[hl]; hl = (hl + 1) & 0xFFFF; de = (de + 0x100) & 0xFFFF; }
      P.attr_of({ a: M[0x8436], de });
    }
    return { de: (de0 + 1) & 0xFFFF };
  });
  // attr_of ($843D): attribute A put in the cell of screen address DE, unless A is $FF.
  P.def(0x843D, 'attr_of', r => {
    const de = r.de;
    if ((r.a & 255) !== 0xFF) M[(((de >> 8) >> 3 & 3) | 0x58) << 8 | (de & 255)] = r.a;
    return {};
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
