// Mindfighter's pictures and icons ($85E6-$89CB): the 128's banks, the picture for each place
// decoded into a buffer ($8E93, 28 bytes by 64 lines) and slid onto the screen a bit at a time,
// the frame round it, and the icon screen that stands in for typing.
(function (root) {
'use strict';
const G = root.MFGroups = root.MFGroups || {};

G.pics = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const X = n => (0x8C93 + n) & 0xFFFF;
  const bit = (a, n) => (M[a] >> n) & 1;
  const set = (a, n) => { M[a] |= 1 << n; };
  const res = (a, n) => { M[a] &= ~(1 << n) & 255; };
  const BUF = 0x8E93, BANKM = 0x5B5C;

  // $85E6: a HALT, the wait for the frame's interrupt; at, the address the game goes on from (the
  // HALT's exit: $85E7 here, $8691 in SLIDE's own, $0992 in the ROM's SA-CONTRL), which the page's
  // clock names a stretch by (page/runtime.js)
  P.HALT = function* (at = 0x85E7) { yield { halt: true, at }; };
  // $85E8: whether the game runs on a 128 in 128 BASIC (the 48K ROM has $BF at $004B; the 128's
  // ROM 1 sends its interrupt to the keypad first, and FLAGS bit 4 says 128 BASIC)
  P.IS128 = function () {
    if (P.romByte(0x004B) === 0xBF) return false;
    return !!(P.irqByte(0x5C3B) & 0x10);
  };
  // $85F3, $85F4: bank a paged in at $C000 (BANKM and port $7FFD); on a 48K any bank but 0 is
  // report 4, out of memory
  P.PAGE = function (a) {
    if (a >= 8) P.ERROR_3(3);
    if (!P.IS128()) {
      if (a) P.ERROR_3(3);
      return;
    }
    const v = (M[BANKM] & 0xF8) | a;
    M[BANKM] = v;
    P.io.out(0x7FFD, v);
  };

  // $8618: the picture brought up to date: none in TEXT mode (F(29) bit 6); dark (flag 0 set and
  // no light, object 0, here or carried) a blank one; else the place's
  P.PIC_UPDATE = function* () {
    if (bit(X(29), 6)) return;
    yield* P.PIC_SHOW();
  };
  // $861D
  P.PIC_SHOW = function* () {
    const lit = !M[X(0)] || M[0x8D93] === M[X(38)] || M[0x8D93] >= 0xFD;
    if (lit) return yield* P.PIC_PLACE();
    yield* P.PIC_DARK();
  };
  // $862F: a blank picture, unless one is shown already
  P.PIC_DARK = function* () {
    if (!M[X(-8)]) return;
    set(X(-4), 2);
    M[X(-8)] = 0;
    P.BUF_CLEAR();
    yield* P.PIC_SLIDE_IN();
  };
  // $8647: the place's picture ($6BA4), unless it is shown already: wiped off (when one was
  // shown) and the new one slid on. A picture the story does not have is picture 1.
  P.PIC_PLACE = function* () {
    let a = M[(0x6BA4 + M[X(38)]) & 0xFFFF];
    for (;;) {
      if (a === M[X(-8)]) return;
      set(X(-4), 2);
      if (!M[0x8C8B]) res(X(-4), 2);
      if (bit(X(29), 3)) P.CURSOR_OFF();
      const r = P.PIC_DECODE(a);
      if (r.found) { M[0x8C8B] = r.c; break; }
      if (r.c === 1) return;
      a = 1;
    }
    yield* P.PIC_SLIDE_IN();
  };
  // $8679: the old picture wiped off when F(-4) bit 2 asks, the colours set, the new one slid on
  P.PIC_SLIDE_IN = function* () {
    if (bit(X(-4), 2)) yield* P.SLIDE(true);
    yield* P.PIC_COLOURS(0x8BDE);
    yield* P.SLIDE(false);
  };
  // $8686, $8689: eight passes, one a frame, each moving every byte of the picture's rows (1 to
  // 8) a pixel left and bringing in a bit of the buffer's byte, or with wipe a 0: the AND A the
  // code writes over its own NOP at $86A7 clears the carry the buffer's bit would bring
  P.SLIDE = function* (wipe) {
    M[0x86A7] = wipe ? 0xA7 : 0x00;
    for (let pass = 8; pass; pass--) {
      yield* P.HALT(0x8691);
      let hl = BUF;
      for (let row = 1; row < 9; row++) {
        let de = (P.CL_ADDR_A(row) + 1) & 0xFFFF;
        for (let line = 8; line; line--) {
          let d = de;
          for (let b = 0x1C; b; b--) {
            const v = M[hl];
            let cy = v >> 7;
            M[hl] = ((v << 1) | cy) & 255;
            if (M[0x86A7] === 0xA7) cy = 0;
            const s = M[d];
            M[d] = ((s << 1) | cy) & 255;
            hl = (hl + 1) & 0xFFFF; d = (d + 1) & 0xFFFF;
          }
          de = (de + 0x100) & 0xFFFF;
        }
      }
      P.count('slide');
    }
  };
  // $86CB: picture a found in the story's list ($961F) or, on the 128, in bank 1's at $C000, and
  // decoded into the buffer: { found, c the picture's number }
  P.PIC_DECODE = function (a) {
    let r = P.PIC_SEARCH(w(0x961F), a);
    if (r) return r;
    if (!P.IS128()) return { found: false, c: a };
    P.PAGE(1);
    r = P.PIC_SEARCH(0xC000, a);
    return r || { found: false, c: a };
  };
  // $86E2: each entry its number, the length to the next and the picture; $FF ends the list
  P.PIC_SEARCH = function (ix, c) {
    for (;;) {
      const a = M[ix];
      if (a === c) break;
      if (a === 0xFF) { P.PAGE(0); return null; }
      ix = (ix + w((ix + 1) & 0xFFFF)) & 0xFFFF;
      P.count('picskip');
    }
    // $86FB: the picture's five bytes of header give how many marker bytes it uses (0: stored
    // whole) and the markers; a marker in the data is followed by a count of the byte before it
    let hl = (ix + 8) & 0xFFFF, de = BUF;
    ix = (ix + 3) & 0xFFFF;
    if (!M[ix]) {
      M.copyWithin(de, hl, hl + 0x700);
    } else {
      while (de !== 0x9593) {
        const a = M[hl]; hl = (hl + 1) & 0xFFFF;
        M[de] = a; de = (de + 1) & 0xFFFF;
        let b = M[ix], run = false;
        P.count('picbyte');
        for (; b; b--) {
          P.count('marker');
          M[0x8732] = b;
          if (a === M[(ix + b) & 0xFFFF]) { run = true; break; }
        }
        if (!run) continue;
        b = M[hl]; hl = (hl + 1) & 0xFFFF;
        for (b = (b - 1) & 255; b; b--) { M[de] = a; de = (de + 1) & 0xFFFF; }
        P.count('rle');
      }
    }
    // $8743: every other line of the buffer, from the second, stored backwards
    let h = 0x8EAF, d = 0x8ECA;
    for (let n = 0x20; n; n--) {
      for (let b = 0x0E; b; b--) {
        const t = M[h]; M[h] = M[d]; M[d] = t;
        h = (h + 1) & 0xFFFF; d = (d - 1) & 0xFFFF;
      }
      h = (h + 0x2A) & 0xFFFF;
      d = (d + 0x46) & 0xFFFF;
    }
    P.PAGE(0);
    return { found: true, c };
  };
  // $89B9: the buffer cleared
  P.BUF_CLEAR = function () { M.fill(0, BUF, BUF + 0x700); };

  // $876B: the frame round the picture, the user-defined graphic $92 printed (channel 2) round
  // rows 0 to 9 and columns 0 to 29 in the colours at $8BD2, through PRINT-OUT ($09F4) itself
  P.PIC_FRAME = function* () {
    P.CHAN_OPEN(2);
    yield* P.WIN_COLOURS(0x8BD2);
    const at = function* (b, c) { yield* P.PO_AT_SET(b, c); yield* P.PRINT_OUT(0x92); };
    const row = function* (b) {
      yield* at(b, 0);
      for (let n = 0x1D; n; n--) yield* P.PRINT_OUT(0x92);
    };
    yield* row(0);
    for (let b = 9; b; b--) { yield* at(b, 0x1D); yield* at(b, 0); }
    yield* row(9);
  };

  // ---- The icon screen ----
  // $89CC holds twelve icons, three bytes each: what kind (bits 0-3: 1 a verb, 2 a verb with the
  // direction icon's noun, 3 that direction turned, 4 a switch whose state is a bit of flag 29
  // named by bits 5-7, 15 back to typing; bit 4 flash the pointer), the picture ($664C on, 72
  // bytes each) and the word. $8B98 is the pointer's place, $8B93 the direction's noun, $89D6 its
  // turns.
  // $87A4: the icons, from the typed line (ENTER on an empty line). An icon's sentence leaves
  // for the main loop ($6EB3) with the line's calls still open: the port yields { icons: true }
  // there, which g-main.js keeps (the game's stack keeps the calls), and the line goes on when
  // the icons are left.
  P.ICONS = function* () {
    set(X(29), 3);
    M[0x8C8B] = 0xFF;
    M.copyWithin(0x8C72, 0x8C7E, 0x8C7E + 11);
    P.ICON_BUILD();
    setw(0x8B98, 0x070F);
    P.CURSOR_OFF();
    if (bit(X(29), 6)) {
      yield* P.WINDOW_ONLY(0x8C04);
      P.CLEAR_WIN();
      yield* P.PIC_FRAME();
    } else yield* P.SLIDE(true);
    yield* P.PIC_COLOURS();
    yield* P.SLIDE(false);
    return yield* P.ICON_LOOP();
  };
  // $87E3: the icons again, from the main loop while they are up (F(29) bit 3)
  P.ICONS_AGAIN = function* () {
    P.ICON_BUILD();
    if (bit(X(-4), 1)) yield* P.ANYKEY();
    P.CURSOR_OFF();
    P.ICON_DRAW();
    yield* P.PIC_COLOURS();
    return yield* P.ICON_LOOP();
  };
  // $87F6: the pointer moved by the cursor keys (up and down between the rows, left and right
  // round them) until ENTER picks an icon
  P.ICON_LOOP = function* () {
    for (;;) {
      yield* P.POINTER();
      let a;
      for (;;) {
        a = yield* P.WAIT_KEY();
        let c = M[0x8B98], b = M[0x8B99];
        if (a === 0x0B || a === 0x0A) { b = b === 3 ? 7 : 3; }
        else if (a === 0x08) { c = (c - 4) & 255; if (c === 3) c = 0x1B; }
        else if (a === 0x09) { c = (c + 4) & 255; if (c === 0x1F) c = 7; }
        else if (a !== 0x0D) continue;
        if (a !== 0x0D) {
          M[0x8B98] = c; M[0x8B99] = b;
          P.ICON_DRAW();
          break;
        }
        // $883C: the icon under the pointer
        const e = b === 3 ? 0 : 6;
        const n = ((((c - 7) & 255) >> 2) + e) & 255;
        let hl = (0x89CC + 3 * n) & 0xFFFF;
        const kind = M[hl] & 0x0F;
        if (!kind) continue;
        if (kind === 0x0F) return yield* P.ICONS_LEAVE();
        if (kind === 3) {                            // the direction turned
          M[0x8B93] = (M[0x8B93] + 1) & 255;
          let t = (M[0x89D6] + 1) & 255;
          if (t === 3) { t = 0; M[0x8B93] = 0xFC; }
          M[0x89D6] = t;
          P.ICON_DRAW();
          break;
        }
        let d = 0xFF;
        if (kind === 2) d = M[0x8B93];
        let cy = kind >= 4;
        if (kind === 4) cy = P.ICON_STATE(hl);
        let v = M[(hl + 2) & 0xFFFF];
        if (cy) v = (v + 1) & 255;
        M[0x8CB4] = v; M[0x8CB5] = d;
        setw(0x8CB6, 0xFFFF); setw(0x8CBE, 0xFFFF); setw(0x8CBF, 0xFFFF);
        if (bit(hl, 4)) {
          yield* P.POINTER_FLASH(); yield* P.POINTER_FLASH();
          yield* P.POINTER();
        }
        set(X(-4), 0);
        res(X(-4), 1);
        yield { icons: true };
        return;
      }
    }
  };
  // $88A5: the pointer drawn over (OVER 1, so taken off or put back) and ten frames waited
  P.POINTER_FLASH = function* () {
    yield* P.POINTER();
    for (let b = 0x0A; b; b--) yield* P.HALT();
  };
  // $88C8: back to typing: the picture or the text window put back, the window's place restored
  P.ICONS_LEAVE = function* () {
    set(X(-4), 0);
    if (bit(X(29), 6)) {
      yield* P.WINDOW_ONLY(0x8C04);
      P.CLEAR_WIN();
    } else yield* P.PIC_SHOW();
    M.copyWithin(0x8C7E, 0x8C72, 0x8C72 + 11);
    yield* P.WINDOW_ONLY(bit(X(29), 6) ? 0x8BFA : 0x8BF0);
    P.CURSOR_ON();
    M[0x8C81] = 0xFF;
    res(0x8C89, 6);
    res(X(-4), 0);
    res(X(29), 3);
  };
  // $890F: the pointer, graphics $90 and $91 one above the other at $8B98, in the colours at
  // $8BEA
  P.POINTER = function* () {
    const c = M[0x8B98], b = M[0x8B99];
    yield* P.PO_AT_SET(b, c);
    yield* P.WIN_COLOURS(0x8BEA);
    yield* P.RST10(0x90);
    yield* P.PO_AT_SET((b + 1) & 255, c);
    yield* P.RST10(0x91);
  };
  // $8929: the icons built and copied from the buffer to the screen's rows 1 to 8
  P.ICON_DRAW = function () {
    P.ICON_BUILD();
    set(0x8C89, 2);
    let hl = BUF;
    for (let c = 1; c < 9; c++) {
      const de = (P.CL_ADDR_A(c) + 1) & 0xFFFF;
      for (let line = 0; line < 8; line++) {
        for (let i = 0; i < 0x1C; i++) M[(de + line * 0x100 + i) & 0xFFFF] = M[(hl + i) & 0xFFFF];
        hl = (hl + 0x1C) & 0xFFFF;
      }
      P.count('rowbytes', 8 * 0x1C);
    }
    res(0x8C89, 2);
  };
  // $894D: the twelve icons drawn into the buffer, six to a row, each 24 pixels by 24; a switch
  // shows its other picture when its state is on
  P.ICON_BUILD = function () {
    P.BUF_CLEAR();
    let hl = 0x89CC;
    for (let n = 0; n < 0x0C; n++) {
      let pic;
      if ((M[hl] & 0x0F) === 4) {
        const cy = P.ICON_STATE(hl);
        pic = M[(hl + 1) & 0xFFFF];
        if (cy) pic = (pic + 1) & 255;
      } else pic = M[(hl + 1) & 0xFFFF];
      hl = (hl + 3) & 0xFFFF;
      let g = (0x664C + 0x48 * (pic + 1)) & 0xFFFF;
      let a = n, at = 0x0073;
      if (a >= 6) { at = 0x0383; a -= 6; }
      let de = (BUF + at + 4 * a) & 0xFFFF;
      for (let row = 0x18; row; row--) {
        for (let i = 0; i < 3; i++) { M[de] = M[g]; de = (de + 1) & 0xFFFF; g = (g + 1) & 0xFFFF; }
        de = (de + 0x19) & 0xFFFF;
      }
    }
  };
  // $89AB: a switch's state: the bit of flag 29 its bits 5-7 name, rotated into the carry
  P.ICON_STATE = function (hl) {
    let b = (M[hl] >> 5) & 7;
    let a = M[X(29)], cy = 0;
    for (let k = b || 256; k; k--) { cy = a >> 7; a = ((a << 1) | cy) & 255; }
    return !!cy;
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
