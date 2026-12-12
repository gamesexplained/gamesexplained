// Mindfighter's text: the messages, the word wrap, the six-pixel font and the windows it prints
// in ($6CAB, $7990-$7A4E, $7DA5-$7DB9, $7E43-$7E8E, $8178-$8475, $8485-$85E5). Every routine that
// may reach the "More..." prompt is a generator, since the prompt waits for a key.
//
// The bytes the text keeps, at IX = $8C93 (F(n) is the byte at IX+n):
// - $8C83-$8C86, the window: its width in six-pixel columns, its last row counted from its top,
//   its top row and its left column. $8C87 and $8C88 are the column and row printing has reached,
//   $8C7F the screen address of the row's first pixel line, $8C81 the rows left before "More...",
//   $8C82 a count the window's routines share (a row's bytes, or the window's first byte).
// - $8C89 (F(-10)), how text goes out: bit 7 bold, bit 6 words held back for the wrap, bit 5 a
//   space due after a wrap left out, bit 4 the cursor being drawn, bit 3 the cursor shown, bits
//   0-2 how a row is copied (clear, into a buffer, from one).
// - $8B9B the length of the word held back and $8B9C on the word itself; $8BC4 the next free byte.
(function (root) {
'use strict';
const G = root.MFGroups = root.MFGroups || {};

G.text = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const X = n => (0x8C93 + n) & 0xFFFF;
  const bit = (a, n) => (M[a] >> n) & 1;
  const set = (a, n) => { M[a] |= 1 << n; };
  const res = (a, n) => { M[a] &= ~(1 << n) & 255; };
  const MODE = 0x8C89, COL = 0x8C87, ROW = 0x8C88, ROWADDR = 0x8C7F, LINES = 0x8C81, NBYTES = 0x8C82,
    WIDTH = 0x8C83, HEIGHT = 0x8C84, TOP = 0x8C85, LEFT = 0x8C86, WLEN = 0x8B9B, WBUF = 0x8B9C, WPTR = 0x8BC4,
    ATTR_T = 0x5C8F, P_FLAG = 0x5C91;

  // $79CC, $79D4, $79DC: the address of process, object text or system message l, from the story's
  // tables of pointers ($960B, $960D, $9613)
  const entry = (table, l) => w((w(table) + 2 * (l & 255)) & 0xFFFF);
  P.PROC_ADDR = l => entry(0x960B, l);
  P.OBJ_TEXT = l => entry(0x960D, l);
  P.SYS_ADDR = l => entry(0x9613, l);

  // $6CAB: a character sent to the printer as well (SCRIPT), through channel 3, and the screen's
  // channel opened again
  P.PRINTER_ECHO = function* (a) {
    P.CHAN_OPEN(3);
    yield* P.RST10(a);
    P.CHAN_OPEN(2);
  };

  // $7E43: system message l, with a new line after it; $7E48: without
  P.SYSMESS_NL = function* (l) { set(X(-1), 6); yield* P.PRINT_TEXT(P.SYS_ADDR(l)); };
  P.SYSMESS = function* (l) { yield* P.PRINT_TEXT(P.SYS_ADDR(l)); };
  // $7E4D, $7E51: the text at hl, each byte inverted, to the $0A that ends it. A $0D in a place's
  // description ends it in BRIEF (F(29) bit 5) and is a space otherwise; the story's object
  // character ($8C8D, "_") prints the name of the object the sentence is about ($8CC6).
  P.PRINT_TEXT_NL = function* (hl) { set(X(-1), 6); yield* P.PRINT_TEXT(hl); };
  P.PRINT_TEXT = function* (hl) {
    for (;;) {
      let a = ~M[hl] & 255;
      if (a === 0x0A) {
        if (!bit(X(-1), 6)) return;
        res(X(-1), 6);
        return yield* P.NEWLINE();
      }
      if (a === 0x0D) {
        if (bit(X(-1), 7)) {
          res(X(-1), 7);
          if (bit(X(29), 5)) return;
          a = 0x20;
        }
        yield* P.CHAR_OUT(a);
      } else if (a === M[X(-6)]) {
        set(X(-3), 4);
        yield* P.OBJ_NAME(M[0x8CC6]);
      } else yield* P.CHAR_OUT(a);
      hl = (hl + 1) & 0xFFFF;
    }
  };

  // $7990: object a's name, to its full stop: with its article and a small first letter, or with
  // F(-3) bit 4 set, from its second word (no article)
  P.OBJ_NAME = function* (a) {
    if (a >= M[0x9604]) return;
    let hl = P.OBJ_TEXT(a);
    const next = () => { const v = M[hl]; if (v === 0xF5) return -1; hl = (hl + 1) & 0xFFFF; return v; };
    let v;
    do { v = next(); if (v < 0) return; } while (v === 0xDF);
    if (!bit(X(-3), 4)) v &= 0xDF;
    else {
      do { v = next(); if (v < 0) return; } while (v !== 0xDF);
      do { v = next(); if (v < 0) return; } while (v === 0xDF);
    }
    for (;;) {
      yield* P.CHAR_OUT(~v & 255);
      v = next();
      if (v < 0 || v === 0xD1) return;
    }
  };

  // $7A0E: de as a decimal number, without its leading zeros
  P.NUMBER = function* (de) {
    res(X(-3), 1);
    let hl = de & 0xFFFF;
    for (const p of [10000, 1000, 100, 10]) {
      let a = 0;
      while (hl >= p) { hl -= p; a++; }
      if (a === 0 && !bit(X(-3), 1)) continue;
      set(X(-3), 1);
      yield* P.CHAR_OUT((a + 0x30) & 255);
    }
    yield* P.CHAR_OUT(((hl & 255) + 0x30) & 255);
  };

  // $7DB0: the text at hl to its '$' (the tape's messages, not inverted); gives the address after.
  // $7DA5: two such texts with the part's file name ($6CA0) between them.
  P.PRINT_DOLLAR = function* (hl) {
    for (;;) {
      const a = M[hl]; hl = (hl + 1) & 0xFFFF;
      if (a === 0x24) return hl;
      yield* P.CHAR_OUT(a);
    }
  };
  P.PRINT_TAPE_MSG = function* (hl) {
    hl = yield* P.PRINT_DOLLAR(hl);
    yield* P.PRINT_DOLLAR(0x6CA0);
    return yield* P.PRINT_DOLLAR(hl);
  };

  // $81A0: a new line; $81A2: a character out. A token ($80 up, when the story has them, F(-3)
  // bit 2) is the text the token table ($9609) holds for it, its last byte marked by bit 7.
  P.NEWLINE = function* () { yield* P.CHAR_OUT(0x0D); };
  P.CHAR_OUT = function* (a) {
    if (a >= 0x80 && bit(X(-3), 2)) {
      let hl = w(0x9609), k = (a - 0x7F) & 255;
      do {
        let v;
        do { v = M[hl]; hl = (hl + 1) & 0xFFFF; } while (!(v & 0x80));
        k = (k - 1) & 255;
      } while (k);
      for (;;) {
        const v = M[hl];
        if (v & 0x80) return yield* P.CHAR_BODY(v & 0x7F);
        yield* P.CHAR_BODY(v);
        hl = (hl + 1) & 0xFFFF;
      }
    }
    yield* P.CHAR_BODY(a);
  };
  // $81D2: the story's bold character ($8C8E, "@") turns bold on and off; the frame is drawn
  // first after the icons (F(-4) bit 0); a new line ends the word held back and starts a line
  // unless a wrap has just done it (F(-4) bit 7); with the wrap on, letters are held back as a
  // word, a space prints the word and then itself (unless a wrap took its place).
  P.CHAR_BODY = function* (a) {
    if (a === M[X(-5)]) { M[X(40)] ^= 0x80; return; }
    if (bit(X(-4), 0)) yield* P.FRAME_TEXT();
    set(X(-4), 1);
    if (a === 0x0D) {
      yield* P.FLUSH_WORD();
      const wrapped = bit(X(-4), 7);
      res(X(-4), 7);
      if (!wrapped) yield* P.NEW_LINE();
      return;
    }
    if (!bit(MODE, 6)) return yield* P.PUT_CHAR(a);
    if (a === 0x20) {
      if (bit(MODE, 5)) return;
      yield* P.FLUSH_WORD();
      if (!bit(MODE, 5)) yield* P.PUT_CHAR(a);
      return;
    }
    if (M[WLEN] === 0x28) yield* P.FLUSH_WORD();
    res(MODE, 5);
    if (bit(X(40), 7)) a |= 0x80;
    const hl = w(WPTR);
    M[hl] = a;
    setw(WPTR, hl + 1);
    M[WLEN] = (M[WLEN] + 1) & 255;
  };

  // $8246: a new line on the screen; $824B: what follows every line: the printer's copy, and
  // "More..." when the window has filled since the last key (unless F(-4) bit 6 or F(40) bit 1
  // keep it away), waited on with the story's time limit when F(49) bit 1 asks for one
  P.NEW_LINE = function* () {
    P.GLYPH_OUT(0x0D);
    yield* P.LINE_DONE();
  };
  P.LINE_DONE = function* () {
    if (bit(X(29), 7) && !bit(X(29), 3)) yield* P.PRINTER_ECHO(0x0D);
    M[LINES] = (M[LINES] - 1) & 255;
    if (M[LINES]) return;
    M[LINES] = M[HEIGHT];
    if (bit(X(-4), 6)) return;
    if (bit(X(40), 1)) return;
    let hl = P.SYS_ADDR(0x20);
    const e = M[X(40)], d = M[MODE];
    set(X(40), 1);
    const f29 = M[X(29)];
    res(X(29), 7);
    M[MODE] = 0;
    res(X(40), 7);
    for (;;) {
      const a = ~M[hl] & 255;
      if (a === 0x0A) break;
      hl = (hl + 1) & 0xFFFF;
      yield* P.CHAR_OUT(a);
    }
    M[X(29)] = f29;
    M[MODE] = d;
    M[X(40)] = e;
    if (bit(X(49), 1) && M[X(48)]) yield* P.WAIT_KEY_TIMED();
    else yield* P.WAIT_KEY();
    while (M[COL] !== M[X(-13)]) { P.GLYPH_OUT(8); P.GLYPH_OUT(0x20); P.GLYPH_OUT(8); }
  };

  // $82D2: a character printed now, bold when F(40) bit 7 says; $82DA: with bold in its bit 7.
  // A character that fills the line ends it (a space that does so stands for the space after a
  // word, F(-10) bit 5).
  P.PUT_CHAR = function* (a) {
    if (bit(X(40), 7)) a |= 0x80;
    yield* P.PUT_CHAR_B(a);
  };
  P.PUT_CHAR_B = function* (a) {
    const e = a;
    P.GLYPH_OUT(a);
    if (bit(X(29), 7) && !bit(X(29), 3)) yield* P.PRINTER_ECHO(e & 0x7F);
    res(X(-4), 7);
    if (M[COL] !== M[X(-13)]) return;
    if ((e & 0x7F) === 0x20 && bit(MODE, 6)) set(MODE, 5);
    yield* P.LINE_DONE();
    set(X(-4), 7);
  };

  // $8318: the word held back printed, on a new line when it would not fit on this one (and a
  // word that fills the line exactly takes the space after it with it, F(-10) bit 5)
  P.FLUSH_WORD = function* () {
    if (!bit(MODE, 6)) return;
    if (M[WLEN] === 0) return;
    const room = (M[LEFT] + M[WIDTH] - M[COL]) & 255;
    const len = M[WLEN];
    if (room === len) set(MODE, 5);
    else if (room < len) { if (M[COL] !== M[X(-13)]) yield* P.NEW_LINE(); }
    let hl = WBUF;
    for (let b = M[WLEN] || 256; b; b--) {
      yield* P.PUT_CHAR_B(M[hl]);
      hl = (hl + 1) & 0xFFFF;
    }
    P.WORD_EMPTY();
  };
  // $8357: no word held back, and no space due; $835B: no word held back
  P.WORD_RESET = function () { res(MODE, 5); P.WORD_EMPTY(); };
  P.WORD_EMPTY = function () { setw(WPTR, WBUF); M[WLEN] = 0; };

  // $8366: a character on the screen now: bit 7 bold; 8 back a column, $0D a new row, the rest a
  // glyph; the cursor taken off first and put back after
  P.GLYPH_OUT = function (a) {
    res(MODE, 7);
    M[MODE] = (a & 0x80) | M[MODE];
    P.CURSOR_TOGGLE();
    a &= 0x7F;
    if (a === 8) a = P.BACK_COLUMN();
    if (a === 0x0D) a = P.NEXT_ROW();
    if (a >= 0x20) P.PLOT_GLYPH(a);
    P.CURSOR_TOGGLE();
  };
  // $8392: the cursor, an underline drawn over the next column and drawn again to take it off,
  // when it is shown (F(-10) bit 3); $8397 draws it whatever
  P.CURSOR_TOGGLE = function () {
    if (!bit(MODE, 3)) return;
    P.CURSOR_DRAW();
  };
  P.CURSOR_DRAW = function () {
    set(MODE, 4);
    P.PLOT_GLYPH(0x5F);
    res(MODE, 4);
    P.BACK_COLUMN();
  };
  // $83A4: back a column, to the end of the row above from the first column (not above the
  // window's top)
  P.BACK_COLUMN = function () {
    if (M[COL] !== M[LEFT]) { M[COL] = (M[COL] - 1) & 255; return 0; }
    if (M[ROW] === M[TOP]) return 0;
    const a = (M[ROW] - 1) & 255;
    M[ROW] = a;
    setw(ROWADDR, P.CL_ADDR_A(a));
    M[COL] = (M[LEFT] + M[WIDTH] - 1) & 255;
    return 0;
  };
  // $83CF: the next row, the window scrolled up a row from its last one; the first column
  P.NEXT_ROW = function () {
    if (((M[TOP] + M[HEIGHT]) & 255) !== M[ROW]) {
      M[ROW] = (M[ROW] + 1) & 255;
      setw(ROWADDR, P.CL_ADDR_A(M[ROW]));
    } else P.SCROLL();
    M[COL] = M[LEFT];
    return 0;
  };
  // $83EE: glyph a drawn at the column: six pixels from the font at $607C (bold $300 on), shifted
  // into the two bytes the column covers by one of four routines ($845D-$8475) whose address the
  // code writes into its own CALL ($8439); the pixels around kept by the masks at $847D, or none
  // kept for the cursor, which is drawn over with XOR. Then the next column, or the next row.
  P.SHIFTS = { 0x845D: g => g << 8, 0x8465: g => g << 2, 0x846D: g => g << 4, 0x8475: g => g >> 2 };
  P.PLOT_GLYPH = function (a) {
    const col = M[COL];
    let hl = (w(ROWADDR) + 3 * (col >> 2)) & 0xFFFF;
    const k = col & 3;
    if (k & 2) hl = (hl + 1) & 0xFFFF;
    let b = 0xFF, c = 0xFF;
    if (!bit(MODE, 4)) { c = M[0x847D + 2 * k]; b = M[0x847E + 2 * k]; }
    setw(0x843A, 0x845D + 8 * k);
    const shift = P.SHIFTS[w(0x843A)];
    let font = 0x5F7C;
    if (bit(MODE, 7)) font += 0x300;
    let g = (font + a * 8) & 0xFFFF, de = hl;
    P.count('glyph');
    for (let n = 8; n; n--) {
      const v = shift(M[g]);
      M[de] = (M[de] & b) ^ ((v >> 8) & 255);
      const d1 = (de + 1) & 0xFFFF;
      M[d1] = (M[d1] & c) ^ (v & 255);
      de = (de + 0x100) & 0xFFFF;
      g = (g + 1) & 0xFFFF;
    }
    const end = (M[LEFT] + M[WIDTH] - 1) & 255;
    if (end === M[COL]) return P.NEXT_ROW();
    M[COL] = (M[COL] + 1) & 255;
  };

  // $8485: the cursor shown; $8495: taken off
  P.CURSOR_ON = function () {
    if (bit(MODE, 3)) return;
    set(MODE, 3);
    P.CURSOR_DRAW();
  };
  P.CURSOR_OFF = function () {
    P.CURSOR_TOGGLE();
    res(MODE, 3);
  };

  // $8550: a row's bytes in the window, kept at $8C82 ($8553: the bytes before column a)
  P.ROW_BYTES = function () { return P.BYTE_OFS(M[WIDTH]); };
  P.BYTE_OFS = function (a) { const v = (a >> 2) * 3 & 255; M[NBYTES] = v; return v; };
  // $855E: the screen address of row a's first pixel line at the window's left
  P.ROW_ADDR = function (a) { return (P.CL_ADDR_A(a & 255) + 3 * (M[LEFT] >> 2)) & 0xFFFF; };
  // $849F: the window's rows moved up a row and its last row cleared
  P.SCROLL = function () {
    P.ROW_BYTES();
    let c = M[X(-14)];
    for (let b = M[X(-15)] || 256; b; b--) {
      const to = P.ROW_ADDR(c), from = P.ROW_ADDR(c + 1);
      P.COPY_ROW(from, to);
      c = (c + 1) & 255;
    }
    P.CLEAR_ROWS(1, c);
  };
  // $84BF: the window cleared and its attributes made the temporary colours ($5C8F)
  P.CLEAR_WIN = function () {
    const b = (M[X(-15)] + 1) & 255;
    P.CLEAR_ROWS(b, M[X(-14)]);
    const c = M[NBYTES];
    const a = P.BYTE_OFS(M[LEFT]);
    let hl = (0x5800 + M[X(-14)] * 32 + a) & 0xFFFF;
    P.FILL_ATTRS(hl, b, c);
  };
  // $84DA: b rows of c + 1 attribute bytes from hl, the temporary colours
  P.FILL_ATTRS = function (hl, b, c) {
    for (let n = b || 256; n; n--) {
      for (let i = 0; i <= c; i++) M[(hl + i) & 0xFFFF] = M[ATTR_T];
      hl = (hl + 32) & 0xFFFF;
    }
  };
  // $84FF: b rows from row c cleared
  P.CLEAR_ROWS = function (b, c) {
    const a = P.ROW_BYTES();
    M[NBYTES] = (a - 1) & 255;
    set(MODE, 0);
    for (let n = b || 256; n; n--) {
      const hl = P.ROW_ADDR(c);
      P.COPY_ROW(hl, (hl + 1) & 0xFFFF);
      c = (c + 1) & 255;
    }
    res(MODE, 0);
  };
  // $851E: a row's eight pixel lines copied from hl to de, $8C82 bytes each (with $8522, c); by
  // $8C89's bits 0-2, the first byte cleared first (so the copy fills), the source or the
  // destination read as one run of bytes (a buffer) rather than line by line
  P.COPY_ROW = function (hl, de, c) {
    if (c === undefined) c = M[NBYTES];
    const n = c || 0x10000;
    for (let line = 8; line; line--) {
      const h0 = hl, d0 = de, mode = M[MODE];
      if (mode & 1) M[hl] = 0;
      for (let i = 0; i < n; i++) { M[de] = M[hl]; hl = (hl + 1) & 0xFFFF; de = (de + 1) & 0xFFFF; }
      P.count('rowbytes', n);
      if (mode & 2) hl = (h0 + 0x100) & 0xFFFF;
      else if (mode & 4) de = (d0 + 0x100) & 0xFFFF;
      else { de = (d0 + 0x100) & 0xFFFF; hl = (h0 + 0x100) & 0xFFFF; }
    }
  };

  // $856F: the text window ($8C0E) and its colours ($8BE4) set, and the frame round the picture
  // and the text drawn with DRAW-LINE from the table at $8C18 (three boxes rubbed out with
  // INVERSE, two drawn)
  P.FRAME_TEXT = function* () {
    yield* P.SET_WINDOW(0x8C0E);
    yield* P.WIN_COLOURS(0x8BE4);
    let hl = 0x8C18;
    hl = P.DRAW_BOX(hl); hl = P.DRAW_BOX(hl); hl = P.DRAW_BOX(hl);
    res(P_FLAG, 2);
    hl = P.DRAW_BOX(hl); P.DRAW_BOX(hl);
  };
  // $8594: from the point at hl, four lines, each its x and y steps and their signs
  P.DRAW_BOX = function (hl) {
    setw(0x5C7D, w(hl)); hl = (hl + 2) & 0xFFFF;
    for (let n = 4; n; n--) {
      const c = M[hl], b = M[hl + 1], e = M[hl + 2], d = M[hl + 3];
      hl = (hl + 4) & 0xFFFF;
      P.count('drawline');
      P.DRAW_LINE(b, c, d, e);
    }
    return hl;
  };
  // $85B1: the window at hl set and cleared, the text started at its top; $85BE: set only.
  // $85C6: the six colour codes (INK to OVER) printed with the six bytes at hl.
  P.SET_WINDOW = function* (hl) {
    res(X(-4), 0);
    yield* P.WINDOW_ONLY(hl);
    P.WIN_HOME();
  };
  P.WINDOW_ONLY = function* (hl) {
    for (let i = 0; i < 4; i++) M[WIDTH + i] = M[(hl + i) & 0xFFFF];
    yield* P.WIN_COLOURS((hl + 4) & 0xFFFF);
  };
  P.WIN_COLOURS = function* (hl) {
    P.CHAN_OPEN(2);
    for (let c = 0x10; c < 0x16; c++) {
      yield* P.RST10(c);
      yield* P.RST10(M[hl]);
      hl = (hl + 1) & 0xFFFF;
    }
  };
  // $8178: the window cleared and the text started again at its top, unless F(40) bit 0 keeps
  // it; $817D whatever
  P.WIN_CLEAR = function () { if (bit(X(40), 0)) return; P.WIN_HOME(); };
  P.WIN_HOME = function () {
    P.WORD_RESET();
    M[ROW] = M[TOP];
    setw(ROWADDR, P.CL_ADDR_A(M[TOP]));
    M[COL] = M[LEFT];
    M[LINES] = M[HEIGHT];
    P.CLEAR_WIN();
  };
  // $85D7: the icons' colours ($8BD8) over the picture's 28 x 8 cells; $85DA with the colours at
  // hl (a picture's, $8BDE, from PIC_SLIDE_IN)
  P.PIC_COLOURS = function* (hl) {
    if (hl === undefined) hl = 0x8BD8;
    yield* P.WIN_COLOURS(hl);
    P.FILL_ATTRS(0x5821, 8, 0x1B);
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
