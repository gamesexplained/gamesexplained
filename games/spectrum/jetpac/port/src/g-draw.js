// The drawing ($608A, $6E9D-$6F90, $70A4-$7326, $766D-$7795): screen and colour addresses, the
// sprites (each move erases the old frame and draws the new, a pixel row of each in turn), the
// colours, the text in the ROM's font, the scores and lives, the ledges, and the shifted copies of
// the aliens and of the next part the game builds in $5E00-$5FFF.
(function (root) {
'use strict';
const G = root.JPGroups = root.JPGroups || {};
G.draw = function (P) {
  const M = P.M, w = P.w, setw = P.setw;

  // screen_address ($7308): the screen byte for pixel x (L), y (H)
  const screenAddr = P.def(0x7308, 'screen_address', (x, y) =>
    ((0x40 | ((y >> 3) & 0x18) | (y & 7)) << 8) | (((x >> 3) & 0x1F) | ((y << 2) & 0xE0)));
  // colour_address ($720E): the colour cell for pixel x, y
  const colourAddr = P.def(0x720E, 'colour_address', (x, y) =>
    ((0x58 | ((y >> 6) & 3)) << 8) | (((x >> 3) & 0x1F) | ((y << 2) & 0xE0)));
  // row_up ($72EE): the screen address a pixel row up
  const rowUp = P.def(0x72EE, 'row_up', hl => {
    let h = (hl >> 8) - 1 & 255, l = hl & 255;
    if ((h & 7) === 7) {
      l = (l - 0x20) & 255;
      if ((l & 0xE0) !== 0xE0) h = (h + 8) & 255;
    }
    return h << 8 | l;
  });

  // save_old ($7327): the object's place and type, for the redraw
  P.def(0x7327, 'save_old', ix => { M[0x5DC0] = M[ix + 1]; M[0x5DC1] = M[ix + 2]; M[0x5DC2] = M[ix]; });

  // frame_lookup ($72CA): the frame's address from the table at $76FA, by type byte a and c (bits 1-2
  // of x); old_frame ($72C1) for the saved type and place, new_frame ($72E3) for the object's own
  const frameLookup = (a, c) => {
    if (a & 0x40) c |= 8;
    a = (a - 1) & 255;
    a = ((a << 4) | (a >> 4)) & 0xF0;
    return w(0x76FA + (a | c));
  };
  P.def(0x72C1, 'old_frame', () => frameLookup(M[0x5DC2], M[0x5DC0] & 6));
  P.def(0x72E3, 'new_frame', ix => frameLookup(M[ix], M[ix + 1] & 6));

  // A sprite being drawn or erased, as one of the two register sets holds it: hl the screen byte of
  // its bottom row's left, b its width in bytes, c the rows to do now, de its next row's bytes.
  // old_sprite_at ($722A): the sprite at de at pixel x, y, its rows in $5DC5
  const oldAt = (x, y, de) => {
    x = (x + M[de]) & 255; de = (de + 1) & 0xFFFF;
    const s = { hl: screenAddr(x, y), b: M[de] };
    de = (de + 1) & 0xFFFF;
    M[0x5DC5] = M[de];
    s.c = 0; s.de = (de + 1) & 0xFFFF;
    return s;
  };
  // old_sprite_de ($7227): at the old place; old_sprite ($7224): its old frame there
  const oldSprite = de => oldAt(M[0x5DC0], M[0x5DC1], de);
  P.def(0x7227, 'old_sprite_de', oldSprite);
  P.def(0x7224, 'old_sprite', () => oldSprite(P.old_frame()));
  P.def(0x722A, 'old_sprite_at', oldAt);
  // new_sprite_de ($723F): the sprite at de at the object's place; its place in $5DCF, its width in
  // $5DC4, its rows in $5DC6 and $5DC3. new_sprite ($723C): its own frame
  const newSprite = (ix, de) => {
    const x = (M[ix + 1] + M[de]) & 255, y = M[ix + 2];
    de = (de + 1) & 0xFFFF;
    setw(0x5DCF, x | y << 8);
    const s = { hl: screenAddr(x, y), b: M[de] };
    M[0x5DC4] = s.b;
    de = (de + 1) & 0xFFFF;
    M[0x5DC6] = M[de]; M[0x5DC3] = M[de];
    s.c = 0; s.de = (de + 1) & 0xFFFF;
    return s;
  };
  P.def(0x723F, 'new_sprite_de', newSprite);
  P.def(0x723C, 'new_sprite', ix => newSprite(ix, P.new_frame(ix)));

  // a row: b bytes from de, each ANDed out (erase) or ORed in (draw), along the screen row and back
  // to its start past the right edge; then the set moves a pixel row up
  const row = (s, draw) => {
    let l = s.hl & 255;
    const h = s.hl & 0xFF00;
    let n = s.b || 256;
    P.N.row++; P.N.rowbyte += n;
    while (n--) {
      const a = h | l;
      if (a >= 0x4000) M[a] = draw ? M[a] | M[s.de] : M[a] & ~M[s.de] & 255;   // the ROM keeps its bytes
      s.de = (s.de + 1) & 0xFFFF;
      l = (l + 1) & 255;
      if (!(l & 0x1F)) l = (l - 0x20) & 255;
    }
    s.hl = rowUp(s.hl);
  };
  // draw_rows_both ($773A): with main the set to erase (the old sprite) and alt the set to draw, a
  // row of each in turn while each has rows to do now; then the rows left in $5DC5 and $5DC6
  const rowsBoth = (main, alt) => {
    for (;;) {
      if (main.c) {
        main.c--; row(main, false);
        if (alt.c) { alt.c--; row(alt, true); }
        continue;
      }
      if (alt.c) { alt.c--; row(alt, true); continue; }
      // rows_done ($777D)
      const c = M[0x5DC5], d = M[0x5DC6];
      if (!(c | d)) return;
      main.c = c; M[0x5DC5] = 0;
      alt.c = d; M[0x5DC6] = 0;
    }
  };
  P.def(0x773A, 'draw_rows_both', rowsBoth);
  // move_rows ($7271): the old sprite (main) to erase and the new (alt) to draw. Moved up, the old
  // sprite's rows below the new one's bottom are erased first; moved down, the new one's rows below
  // the old one's bottom are drawn first; then the two go up together. Apart, one after the other.
  const moveRows = (ix, main, alt) => {
    const d = (M[0x5DC1] - M[ix + 2]) & 255;
    if (d === 0) return rowsBoth(main, alt);
    if (!(d & 0x80)) {
      main.c = d;
      if (M[0x5DC5] < d) { main.c = 0; return rowsBoth(main, alt); }
      M[0x5DC5] = M[0x5DC5] - d;
      return rowsBoth(main, alt);
    }
    // moved down
    const e = (-d) & 255;
    alt.c = e;
    if (M[0x5DC6] < e) { alt.c = 0; return rowsBoth(main, alt); }
    M[0x5DC6] = M[0x5DC6] - e;
    alt.c = e;
    return rowsBoth(main, alt);
  };
  P.def(0x7271, 'move_rows', moveRows);
  // move_sprite ($726A): the object's sprite from its old frame and place to its new
  P.def(0x726A, 'move_sprite', ix => {
    const nw = P.new_sprite(ix);
    const old = P.old_sprite();
    moveRows(ix, old, nw);
  });
  // move_sprite_de ($725E): the sprite at de, from the old place to the object's
  P.def(0x725E, 'move_sprite_de', (ix, de) => {
    const old = oldSprite(de);
    const nw = newSprite(ix, de);
    moveRows(ix, old, nw);
  });
  // draw_sprite_de ($729B): the sprite at de at the object's place, nothing erased
  P.def(0x729B, 'draw_sprite_de', (ix, de) => {
    const nw = newSprite(ix, de);
    M[0x5DC5] = 0;
    rowsBoth({ c: 0 }, nw);
  });
  // erase_rows ($72A8): only the old sprite (main)
  const eraseRows = old => {
    M[0x5DC6] = 0; M[0x5DC3] = 0;
    rowsBoth(old, { c: 0 });
  };
  P.def(0x72A8, 'erase_rows', eraseRows);
  P.def(0x72A0, 'erase_sprite_de', de => eraseRows(oldSprite(de)));
  P.def(0x72A5, 'erase_sprite', () => eraseRows(P.old_sprite()));

  // colour_sprite ($71CF): the cells the new sprite covers (its place at $5DCF, its width and rows)
  // in the object's colour, up from its bottom row of cells; a row of cells off the colour area is
  // left out
  P.def(0x71CF, 'colour_sprite', ix => {
    const p = w(0x5DCF);
    let hl = colourAddr(p & 255, p >> 8);
    const width = M[0x5DC4];
    let a = M[0x5DC3];
    a = ((a >> 1) | (a << 7)) & 255;
    a = ((a >> 1) | (a << 7)) & 255;
    a = (a + 1) & 255;
    a = ((a >> 1) | (a << 7)) & 255;
    let rows = ((a & 0x1F) + 1) & 255;
    const colour = M[ix + 3];
    do {
      let l = hl & 255, n = width || 256;
      const h = hl >> 8;
      if (h < 0x5B && h >= 0x58) {
        while (n--) {
          M[h << 8 | l] = colour; P.N.cell++;
          l = (l + 1) & 255;
          if (!(l & 0x1F)) l = (l - 0x20) & 255;
        }
      }
      hl = (hl - 0x20) & 0xFFFF;
      rows = (rows - 1) & 255;
    } while (rows);
  });

  // ---- text
  // print_char ($714C): character a of the ROM's font (CHARS) at screen byte hl; the next cell's
  // address. draw_glyph ($715C): the 8 bytes at de there
  const glyph = (hl, de) => {
    let h = hl >> 8;
    for (let k = 0; k < 8; k++) { if (h >= 0x40) M[h << 8 | (hl & 255)] = M[de]; de = (de + 1) & 0xFFFF; h = (h + 1) & 255; }
    h = (h - 8) & 255;
    return h << 8 | ((hl + 1) & 255);
  };
  P.def(0x715C, 'draw_glyph', glyph);
  const printChar = P.def(0x714C, 'print_char', (a, hl) => {
    P.N.char++;
    return glyph(hl, (a * 8 + w(0x5C36)) & 0xFFFF);
  });
  // the characters from de to the one with bit 7 set, at screen byte hl, each cell in colour, from
  // colour cell ca on; the address after the last
  const printFrom = (de, hl, ca, colour) => {
    for (;;) {
      const a = M[de];
      hl = printChar(a & 0x7F, hl);
      M[ca] = colour;
      if (a & 0x80) return de;
      de = (de + 1) & 0xFFFF;
      ca = (ca & 0xFF00) | ((ca + 1) & 255);
    }
  };
  // print_text ($716C): the string at de (a colour, then the characters) at pixel x, y
  P.def(0x716C, 'print_text', (de, x, y) => {
    const colour = M[de];
    return printFrom((de + 1) & 0xFFFF, screenAddr(x, y), colourAddr(x, y), colour);
  });
  P.def(0x62FF, 'print_menu_line', (de, x, y) => printFrom(de, screenAddr(x, y), colourAddr(x, y), M[0x5DD6]));
  // draw_labels ($7192): 1UP, HI and 2UP
  P.def(0x7192, 'draw_labels', () => {
    P.print_text(0x71AD, 0x18, 0);
    P.print_text(0x71B5, 0x78, 0);
    P.print_text(0x71B1, 0xD8, 0);
  });
  // fill ($71BD): from hl to page b, c
  const fill = P.def(0x71BD, 'fill', (hl, b, c) => {
    do { M[hl] = c; hl = (hl + 1) & 0xFFFF; } while ((hl >> 8) < b);
    return hl;
  });
  P.def(0x71B8, 'clear_screen', () => fill(0x4000, 0x58, 0));
  P.def(0x71C6, 'clear_colours', () => fill(0x5800, 0x5B, 0x47));

  // ---- scores and lives
  // a binary-coded decimal add, as ADD or ADC then DAA give it
  const daaAdd = (a, b, cin) => {
    const r = a + b + cin, half = ((a & 15) + (b & 15) + cin) > 15;
    let v = r & 255, c = r > 255, corr = 0;
    if (half || (v & 15) > 9) corr |= 6;
    if (c || v > 0x99) { corr |= 0x60; c = true; }
    return { v: (v + corr) & 255, c: c ? 1 : 0 };
  };
  // print_bcd ($7132): the 3 bytes at de as 6 digits at hl
  const printBcd = (hl, de) => {
    for (let k = 0; k < 3; k++, de++) {
      hl = printChar(((M[de] >> 4) & 15) + 0x30, hl);
      hl = printChar((M[de] & 15) + 0x30, hl);
    }
  };
  P.def(0x711C, 'print_score_p1', () => printBcd(0x4021, 0x5CF4));
  P.def(0x7124, 'print_score_p2', () => printBcd(0x4039, 0x5CF7));
  P.def(0x712C, 'print_high_score', () => printBcd(0x402D, 0x5CF0));
  // add_score ($70F9): bc points to the player playing's score, printed
  P.def(0x70F9, 'add_score', bc => {
    const p2 = M[0x5DD1] !== 0;
    let hl = p2 ? 0x5CF9 : 0x5CF6;
    let r = daaAdd(M[hl], bc & 255, 0); M[hl] = r.v; hl--;
    r = daaAdd(M[hl], bc >> 8, r.c); M[hl] = r.v; hl--;
    r = daaAdd(M[hl], 0, r.c); M[hl] = r.v;
    if (p2) P.print_score_p2(); else P.print_score_p1();
  });
  // lives_p1 ($70E3) and lives_p2 ($70F1): the playing player's lives are at $5DF1, the other's at
  // $5DF9, so each picks by who is playing
  P.def(0x70E3, 'lives_p1', () => (M[0x5DD1] ? M[0x5DF9] : M[0x5DF1]));
  P.def(0x70F1, 'lives_p2', () => (M[0x5DD1] ? M[0x5DF1] : M[0x5DF9]));
  // draw_lives ($70A4): each player's lives, a digit and the icon at $70DB, or two blanks for none
  const lifeAt = (hl, n) => {
    if (!n) { hl = printChar(0x20, hl); printChar(0x20, hl); return; }
    hl = printChar((n + 0x30) & 255, hl);
    glyph(hl, 0x70DB);
  };
  P.def(0x70A4, 'draw_lives', () => {
    lifeAt(screenAddr(0x40, 0), P.lives_p1());
    lifeAt(screenAddr(0xB0, 0), P.lives_p2());
  });

  // draw_panel ($608A): the border black, the screen cleared, the labels, the scores' line yellow,
  // the scores
  P.def(0x608A, 'draw_panel', () => {
    P.io.out(0x00FE, 0);
    P.clear_screen(); P.clear_colours(); P.draw_labels();
    for (let l = 0x20; l < 0x40; l++) M[0x5800 | l] = 0x46;
    P.print_score_p1(); P.print_score_p2(); P.print_high_score();
  });

  // ---- the ledges
  // draw_platforms ($766D): each of the four at $6000: its left end, (reach / 4 - 4) middles and
  // its right end, then (reach / 4 - 2) cells of its colour
  P.def(0x766D, 'draw_platforms', () => {
    for (let p = 0x6000; p < 0x6010; p += 4) {
      if (!M[p]) continue;
      const x = M[p + 1], y = M[p + 2], reach = M[p + 3], colour = M[p];
      const left = (x - (reach & 0xFC) + 0x10) & 255;
      let hl = screenAddr(left, y);
      hl = glyph(hl, 0x76E2);
      let n = ((reach >> 2) - 4) & 255 || 256;
      while (n--) hl = glyph(hl, 0x76EA);
      glyph(hl, 0x76F2);
      let ca = colourAddr(left, y);
      n = ((reach >> 2) - 2) & 255 || 256;
      while (n--) { M[ca] = colour; ca = (ca + 1) & 0xFFFF; }
    }
  });

  // ---- shifted copies
  const mirror = a => { let c = 0; for (let k = 0; k < 8; k++) { c = (c << 1) | (a & 1); a >>= 1; } return c; };
  // shift_rows ($6EDC): rows rows of the sprite at src into dst, 3 bytes a row, each shifted right
  // by shift (or mirrored and shifted left, with $5DD2 set)
  const shiftRows = (dst, src, rows, shift) => {
    do {
      const b0 = M[src], b1 = M[(src + 1) & 0xFFFF];
      src = (src + 2) & 0xFFFF;
      let v;
      if (M[0x5DD2]) v = ((mirror(b1) << 8 | mirror(b0)) << shift) & 0xFFFFFF;
      else v = ((b0 << 16 | b1 << 8) >> shift) & 0xFFFFFF;
      M[dst] = v >> 16; M[dst + 1] = (v >> 8) & 255; M[dst + 2] = v & 255;
      dst += 3;
      rows = (rows - 1) & 255;
    } while (rows);
  };
  // shift_frames ($6F57): n sprites, from the table entry at hl on, into the buffers from de, $33
  // bytes apart, the first shifted by shift and each next by $5DD3 more; the shift after the last.
  // An alien's frame is its height and rows; skip 2 passes over an item sprite's x offset and width
  // (shift_sprite, $6F42)
  const shiftFrames = (hl, de, n, shift, skip = 0) => {
    do {
      const src = w(hl) + skip;
      const h = M[src] >= 0x11 ? 0x10 : M[src];
      M[de] = 0; M[de + 1] = 3; M[de + 2] = h;
      shiftRows(de + 3, src + 1, h, shift);
      de += 0x33; hl += 2;
      shift = (M[0x5DD3] + shift) & 255;
    } while (--n);
    return shift;
  };
  // load_aliens ($6929): the level's two alien frames into $5E00 (facing right) and $5E66 (left)
  P.def(0x6929, 'load_aliens', () => {
    const hl = 0x6945 + ((M[0x5DF0] << 2) & 0x1C);
    M[0x5DD3] = 4; M[0x5DD2] = 0;
    shiftFrames(hl, 0x5E00, 2, 0);
    M[0x5DD2] = 1;
    shiftFrames(hl, 0x5E66, 2, 0);
  });
  // build_rocket ($6EF9): the four shifted frames at $5ECC of sprite a (a byte offset in the table
  // at $67C3, the level's rocket model added), 2 pixels apart
  P.def(0x6EF9, 'build_rocket', a => {
    const hl = 0x67C3 + (((M[0x5DF0] >> 1 | M[0x5DF0] << 7) & 6) | a);
    M[0x5DD3] = 2; M[0x5DD2] = 0;
    let de = 0x5ECC, shift = 0;
    for (let k = 0; k < 4; k++) { shift = shiftFrames(hl, de, 1, shift, 2); de += 0x33; }
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
