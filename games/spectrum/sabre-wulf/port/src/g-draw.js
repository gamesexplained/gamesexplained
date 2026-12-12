// The screen ($B81C-$BC59, $B52D-$B5FB, $B7CD-$B813): the scenery's collisions, screen and attribute
// addresses, the sprites drawn with exclusive-or through the shift tables, their colours, the
// room's graphics, the text and the scores.
(function (root) {
'use strict';
const G = root.SWGroups = root.SWGroups || {};

G.draw = function (P) {
  const M = P.M, w = P.w, poke = P.poke;

  // screen_address ($B8AD): the byte of pixel (x in L, y in H)
  const scr = (x, y) => (0x40 | ((y >> 3) & 0x18) | (y & 7)) << 8 | ((x >> 3) & 0x1F) | ((y << 2) & 0xE0);
  P.def(0xB8AD, 'screen_address', r => { const hl = scr(r.l & 255, r.h & 255); return { hl, h: hl >> 8, l: hl & 255 }; });
  // next_line_down ($B8CC)
  const down = hl => {
    let h = (hl >> 8) + 1 & 255, l = hl & 255;
    if (h & 7) return h << 8 | l;
    l = (l + 0x20) & 255;
    if (!(l & 0xE0)) return h << 8 | l;
    return ((h - 8) & 255) << 8 | l;
  };
  P.def(0xB8CC, 'next_line_down', r => { const hl = down(r.hl !== undefined ? r.hl : (r.h << 8 | r.l)); return { hl, h: hl >> 8, l: hl & 255 }; });
  // attribute_address ($B8DD): the attribute of pixel (x in L, y in H)
  const attr = (x, y) => {
    const c = ((y << 2) | (y >> 6)) & 255;
    return (0x58 | (c & 3)) << 8 | (c & 0xE0) | ((x >> 3) & 0x1F);
  };
  P.def(0xB8DD, 'attribute_address', r => { const hl = attr(r.l & 255, r.h & 255); return { hl, h: hl >> 8, l: hl & 255 }; });
  P.scr = scr; P.down = down; P.attr = attr;

  // make_shift_tables ($B902): for each byte and each shift k of 1 to 8, the byte shifted right by
  // k across two bytes, the left half at page $F0 + 2(k - 1) and the right at the page after
  P.def(0xB902, 'make_shift_tables', () => {
    for (let l = 0; l < 256; l++) {
      let de = l, h = 0xFF;
      for (let b = 0; b < 8; b++) {
        M[h << 8 | l] = de & 255; h--;
        M[h << 8 | l] = (de >> 8) & 255; h--;
        de = (de << 1) & 0xFFFF;
      }
    }
    return {};
  });

  // sprite_address ($B925): the sprite of type $969F, through the table at $BF84
  P.def(0xB925, 'sprite_address', () => { const de = w(0xBF84 + 2 * M[0x969F]); return { de }; });
  P.def(0xB934, 'sprite_address_ix', r => { const de = w(0xBF84 + 2 * M[r.ix]); return { de }; });
  // The shift page and the jump into the column code for a sprite at x: the page from x - 1, the
  // jump 12 bytes a column short of eight, 6 more when x is on a byte's edge
  const page = x => 0xF0 | (((x - 1) & 7) << 1);
  const jumpOf = (wd, x) => { let c = ((-wd & 7) << 2) * 3 & 255; if (!(x & 7)) c = (c + 6) & 255; return c; };
  // setup_old_sprite ($B939): the remembered sprite ($969F at $96A0, $96A1)
  const setupOld = () => {
    let de = w(0xBF84 + 2 * M[0x969F]);
    const x = M[0x96A0], y = M[0x96A1];
    const wd = M[de]; de = (de + 1) & 0xFFFF;
    M[0xBA13] = jumpOf(wd, x);
    M[0x96A3] = M[de]; de = (de + 1) & 0xFFFF;
    return { b: page(x), de, hl: scr(x, y), c: 0 };
  };
  P.def(0xB939, 'setup_old_sprite', () => setupOld());
  // setup_new_sprite ($B969): the object at IX
  const setupNew = ix => {
    let de = w(0xBF84 + 2 * M[ix]);
    const x = M[ix + 3], y = M[ix + 4];
    const wd = M[de];
    M[0x96A6] = (x & 7) ? (wd + 1) & 255 : wd;
    de = (de + 1) & 0xFFFF;
    M[0xBA92] = jumpOf(wd, x);
    M[0x96A4] = M[de]; M[0x96A5] = M[de]; de = (de + 1) & 0xFFFF;
    return { b: page(x), de, hl: scr(x, y), c: 0 };
  };
  P.def(0xB969, 'setup_new_sprite', r => setupNew(r.ix));

  // One pixel line of a sprite ($BA0D, $BA8C): the columns of the unrolled code from the jump at
  // $BA13 or $BA92 on, each byte exclusive-ored through the shift page in B into two screen bytes
  // (L moving on within its page), the last column's right half left out when L has wrapped to a
  // new row; then HL moves up a pixel line. Returns HL and DE.
  const line = (hl, de, b, jump) => {
    const h = hl >> 8;
    let l = hl & 255, i = (jump / 12) | 0, half = jump % 12 !== 0;
    for (; i <= 7; i++) {
      const c = M[de];
      if (!half) {
        const a = h << 8 | l;
        if (a >= 0x4000) M[a] ^= M[b << 8 | c];
        l = (l + 1) & 255;
      }
      half = false;
      if (i < 7 || (l & 0x1F)) { const a = h << 8 | l; if (a >= 0x4000) M[a] ^= M[(b + 1) << 8 | c]; }
      de = (de + 1) & 0xFFFF;
    }
    P.count('cols', 8 - ((jump / 12) | 0));
    // up a pixel line
    let H = (h - 1) & 255, L = hl & 255;
    if (((~H) & 7) === 0) {
      const s = L - 0x20;
      L = s & 255;
      if (s >= 0) H = (H + 8) & 255;
    }
    return { hl: H << 8 | L, de };
  };
  // blit_line_old ($BA0D) and blit_line_new ($BA8C): one line, the jump at $BA13 or $BA92; their
  // column code ($BA14, $BA93) alone leaves HL where the line ends
  P.def(0xBA0D, 'blit_line_old', r => line(r.hl, r.de, r.b & 255, M[0xBA13]));
  P.def(0xBA8C, 'blit_line_new', r => line(r.hl, r.de, r.b & 255, M[0xBA92]));
  P.def(0xBA14, 'blit_columns_old', r => line(r.hl, r.de, r.b & 255, M[0xBA13]));
  P.def(0xBA93, 'blit_columns_new', r => line(r.hl, r.de, r.b & 255, M[0xBA92]));
  const blit = (s, lines, jump) => {
    let hl = s.hl, de = s.de;
    for (let n = 0; n < lines; n++) { const o = line(hl, de, s.b, jump); hl = o.hl; de = o.de; }
    P.count('lines', lines);
  };
  // The sprites drawn with exclusive-or: the old one's lines and the new one's, both from the
  // bottom line up. The game interleaves the two, a line of each, so that a sprite moved up or down
  // draws each screen line's two images together; with exclusive-or the order leaves the same
  // bytes. $96A3 and $96A4 end at 0.
  // blit_lines ($B9DA): the old sprite's lines ($96A3 left) and the new one's ($96A4), set up by
  // $B939 and $B969
  P.def(0xB9DA, 'blit_lines', r => {
    blit(r.old, M[0x96A3], M[0xBA13]);
    blit(r.new, M[0x96A4], M[0xBA92]);
    M[0x96A3] = 0; M[0x96A4] = 0;
    return {};
  });
  // draw_sprite ($B919)
  P.def(0xB919, 'draw_sprite', r => {
    const s = setupNew(r.ix);
    M[0x96A3] = 0;
    blit(s, M[0x96A4], M[0xBA92]);
    M[0x96A4] = 0;
    P.count('sprite');
    return {};
  });
  // erase_sprite ($B8F5)
  P.def(0xB8F5, 'erase_sprite', () => {
    const s = setupOld();
    M[0x96A4] = 0;
    blit(s, M[0x96A3], M[0xBA13]);
    M[0x96A3] = 0;
    P.count('sprite');
    return {};
  });
  // move_sprite ($B9A9)
  P.def(0xB9A9, 'move_sprite', r => {
    const n = setupNew(r.ix), o = setupOld();
    blit(o, M[0x96A3], M[0xBA13]);
    blit(n, M[0x96A4], M[0xBA92]);
    M[0x96A3] = 0; M[0x96A4] = 0;
    P.count('sprite', 2);
    return {};
  });

  // remember_sprite ($BB0B)
  P.def(0xBB0B, 'remember_sprite', r => {
    const ix = r.ix;
    M[0x96A0] = M[ix + 3]; M[0x96A1] = M[ix + 4]; M[0x969F] = M[ix]; M[0x96A2] = M[ix + 1];
    return {};
  });
  // colour_object ($BB24): the object's colour into each cell its new sprite covers whose ink is
  // black, $96A6 cells across, enough rows up from the bottom line's
  const paint = (hl, b, c, d) => {
    for (; c; c = (c - 1) & 255) {
      let l = hl & 255;
      const h = hl & 0xFF00;
      for (let k = b || 256; k; k--) {
        const a = h | l;
        if (!(M[a] & 0x38)) poke(a, d);
        l = (l + 1) & 255;
      }
      P.count('cells', b || 256);
      hl = (hl - 0x20) & 0xFFFF;
    }
    return hl;
  };
  P.def(0xBB24, 'colour_object', r => {
    const ix = r.ix, x = M[ix + 3], y = M[ix + 4];
    const c = ((((~y) & 7) + M[0x96A5] + 8) & 255) >> 3 & 0x1F;
    paint(attr(x, y), M[0x96A6], c, M[ix + 5]);
    return {};
  });
  // colour_object's loop entered at $BB45 (the orchid, $A6D1): HL, B cells across, C rows, D
  P.def(0xBB45, 'colour_cells', r => ({ hl: paint(r.hl, r.b & 255, r.c & 255, r.d & 255) }));

  // the fills: clear_play_pixels ($BB5C), clear_play_colours ($BB7C), clear_screen ($BB81),
  // fill ($BB84), clear_colours ($BB8F), clear_variables ($BB9F) and its loop ($BBA5)
  const fill = (hl, b, c) => {
    let n = 0;
    do { M[hl] = c; hl = (hl + 1) & 0xFFFF; n++; } while ((hl >> 8) !== b);
    P.count('fill', n);
  };
  P.def(0xBB84, 'fill', r => { fill(r.hl, r.b, r.c); return {}; });
  P.def(0xBB5C, 'clear_play_pixels', () => {
    for (let h = 0x40; h < 0x48; h++) for (let l = 0x40; l < 0x100; l++) M[h << 8 | l] = 0;
    P.count('fill', 8 * 192);
    fill(0x4800, 0x58, 0);
    return {};
  });
  P.def(0xBB7C, 'clear_play_colours', () => { fill(0x5840, 0x5B, 0x40); return {}; });
  P.def(0xBB81, 'clear_screen', () => { fill(0x4000, 0x58, 0); return {}; });
  P.def(0xBB8F, 'clear_colours', () => { fill(0x5800, 0x5B, 0x40); return {}; });
  const zero = (hl, bc) => { do { poke(hl, 0); hl = (hl + 1) & 0xFFFF; bc = (bc - 1) & 0xFFFF; } while (bc); };
  P.def(0xBBA5, 'clear_bytes', r => { zero(r.hl, r.bc); return {}; });
  P.def(0xBB9F, 'clear_variables', () => { zero(0x9692, 0x02C8); return {}; });

  // draw_graphic ($BC0B): a graphic at pixel (L, H): its height in lines and width in bytes, its
  // pixels inverted, then its colour block's rows and width and the colours; with $96B2 set, the
  // first colour block is passed over for the second (and $96B2 cleared)
  P.def(0xBC0B, 'draw_graphic', r => {
    const x = r.l & 255, y = r.h & 255;
    let de = r.de & 0xFFFF, hl = scr(x, y);
    let c = M[de], b = M[de + 1 & 0xFFFF];
    de = (de + 2) & 0xFFFF;
    do {
      let l = hl & 255;
      for (let k = b || 256; k; k--) { poke((hl & 0xFF00) | l, ~M[de]); l = (l + 1) & 255; de = (de + 1) & 0xFFFF; }
      P.count('gfx', b || 256);
      hl = down(hl);
      c = (c - 1) & 255;
    } while (c);
    hl = attr(x, y);
    c = M[de]; de = (de + 1) & 0xFFFF;
    b = M[de]; de = (de + 1) & 0xFFFF;
    if (M[0x96B2]) {
      M[0x96B2] = 0;
      de = (de + ((c * b) & 255)) & 0xFFFF;
    }
    do {
      let l = hl & 255;
      for (let k = b || 256; k; k--) { poke((hl & 0xFF00) | l, M[de]); l = (l + 1) & 255; de = (de + 1) & 0xFFFF; }
      P.count('gfxc', b || 256);
      hl = (hl + 0x20) & 0xFFFF;
      c = (c - 1) & 255;
    } while (c);
    return { de };
  });
  // draw_graphics ($BBF7): the list at HL, a graphic's address and its x and y, to a zero word
  P.def(0xBBF7, 'draw_graphics', r => {
    let hl = r.hl & 0xFFFF;
    for (;;) {
      const de = w(hl);
      if (!de) return {};
      const at = w(hl + 2);
      hl = (hl + 4) & 0xFFFF;
      P.draw_graphic({ de, l: at & 255, h: at >> 8 });
      P.count('graphic');
    }
  });
  // the graphics list of the room of the object at IX: its kind from the map at $6066
  P.roomList = ix => w(0x6166 + 2 * M[0x6066 + M[ix + 1]]);
  // draw_room ($BBDD): the room of the object at IX, then its contents ($BBAE)
  P.def(0xBBDD, 'draw_room', r => {
    P.draw_graphics({ hl: P.roomList(r.ix) });
    return P.room_contents({ ix: r.ix });
  });
  // room_contents ($BBAE)
  P.def(0xBBAE, 'room_contents', r => {
    P.orchid_save({ ix: r.ix });
    P.orchid_setup({ ix: r.ix });
    P.room_objects({ ix: r.ix });
    return P.draw_room_objects({ ix: r.ix });
  });
  // draw_room_objects ($BBBB): every slot from $970E in Sabre Man's room
  P.def(0xBBBB, 'draw_room_objects', r => {
    for (let ix = 0x970E; ix < 0x982E; ix += 12) if (M[0x9703] === M[ix + 1]) P.draw_sprite({ ix });
    return {};
  });

  // hits_scenery ($B873): carry when the box at (E, D), C wide to the left and H... of the list
  // at IX overlaps a graphic: each entry a graphic's address (its height and width first) and its
  // x and y; a zero address ends the list
  const hits = (list, e, d, b, c) => {
    for (let ix = list; ; ix = (ix + 4) & 0xFFFF) {
      const g = w(ix);
      P.count('hit');
      if (!g) return false;
      const ht = M[g], wd = (M[g + 1 & 0xFFFF] << 3) & 0xF8;
      let a = (e - M[ix + 2 & 0xFFFF]) & 255;
      if (!(a & 0x80)) { if (a >= wd) continue; } else { a = ~a & 255; if (a >= c) continue; }
      a = (d - ht - M[ix + 3 & 0xFFFF]) & 255;
      if (!(a & 0x80)) { if (a < b) return true; } else { a = ~a & 255; if (a < ht) return true; }
    }
  };
  P.def(0xB873, 'hits_scenery', r => ({ cf: hits(r.ix, r.e & 255, r.d & 255, r.b & 255, r.c & 255) }));
  // scenery_block ($B81C): the object at IX moving to (E, D) with the box B, C: where the scenery
  // stops it, it keeps its old x, or its old y, or both. Carry when its y was kept.
  P.def(0xB81C, 'scenery_block', r => {
    const ix = r.ix, b = r.b & 255, c = r.c & 255;
    let e = r.e & 255, d = r.d & 255;
    M[0x96AE] = M[ix + 3]; M[0x96AF] = M[ix + 4];
    const list = P.roomList(ix);
    let cf = false;
    if (hits(list, e, d, b, c)) {
      if (hits(list, e, M[0x96AF], b, c)) e = M[0x96AE];
      if (hits(list, M[0x96AE], d, b, c)) { d = M[0x96AF]; cf = true; }
    }
    return { e, d, de: d << 8 | e, cf };
  });

  // print_char ($B589): character A of the font CHARS ($5C36) points at, at screen address HL;
  // HL moves on a cell (L only)
  const glyph = (hl, de) => {
    let h = hl >> 8;
    for (let k = 0; k < 8; k++) { poke(h << 8 | (hl & 255), M[de]); de = (de + 1) & 0xFFFF; h = (h + 1) & 255; }
    P.count('char');
    return (hl & 0xFF00) | ((hl + 1) & 255);
  };
  P.glyph = glyph;
  const putc = (a, hl) => glyph(hl, (w(0x5C36) + (a & 255) * 8) & 0xFFFF);
  P.putc = putc;
  P.def(0xB589, 'print_char', r => { const hl = putc(r.a, r.hl); return { hl, h: hl >> 8, l: hl & 255 }; });
  // The text at DE printed from pixel (L, H) in colour A: each character's cell takes the colour;
  // the last has bit 7 set. Returns DE at the last character.
  const text = (x, y, de, colour) => {
    let s = scr(x, y), at = attr(x, y);
    for (;;) {
      const a = M[de];
      s = putc(a & 0x7F, s);
      poke(at, colour);
      if (a & 0x80) return de;
      de = (de + 1) & 0xFFFF;
      at = (at & 0xFF00) | ((at + 1) & 255);
    }
  };
  P.text = text;
  // print_text ($B52D): in the colour at $96A8
  P.def(0xB52D, 'print_text', r => ({ de: text(r.l & 255, r.h & 255, r.de, M[0x96A8]) }));
  // print_coloured ($B53D): the colour first, then the text
  P.def(0xB53D, 'print_coloured', r => ({ de: text(r.l & 255, r.h & 255, (r.de + 1) & 0xFFFF, M[r.de]) }));
  // print_lines ($B47F): B lines, each with its colour from the list at DE, its place from the list
  // at HL' and its text from DE'
  P.printLines = (cols, places, texts, b) => {
    for (; b; b--) {
      M[0x96A8] = M[cols]; cols++;
      const at = w(places); places += 2;
      texts = (text(at & 255, at >> 8, texts, M[0x96A8]) + 1) & 0xFFFF;
    }
  };
  // print_menu ($B473)
  P.def(0xB47F, 'print_lines', r => { P.printLines(r.de, r.hl_, r.de_, r.b & 255 || 256); return {}; });
  P.def(0xB473, 'print_menu', () => { P.printLines(0xB498, 0xB4A0, 0xB4B0, 8); return {}; });
  // print_hud ($B563)
  P.def(0xB563, 'print_hud', () => {
    P.print_coloured({ l: 0x10, h: 0x00, de: 0xB57E });
    P.print_coloured({ l: 0x78, h: 0x00, de: 0xB586 });
    P.print_coloured({ l: 0xD8, h: 0x00, de: 0xB582 });
    return {};
  });
  // print_lines ($A036): B lines, each a place, a colour and the text
  P.def(0xA036, 'print_list', r => {
    let de = r.de & 0xFFFF;
    for (let b = r.b & 255 || 256; b; b--) {
      const at = w(de);
      de = (de + 2) & 0xFFFF;
      de = (P.print_coloured({ l: at & 255, h: at >> 8, de }).de + 1) & 0xFFFF;
    }
    return {};
  });

  // The scores: add_score ($B5A9) adds BC (decimal) to the player's, which is then printed
  const addDaa = (a, v, cin) => {
    const sum = a + v + cin, half = ((a & 15) + (v & 15) + cin) > 15;
    let r = sum & 255, cy = sum > 255, corr = 0;
    if (half || (r & 15) > 9) corr |= 0x06;
    if (cy || r > 0x99) { corr |= 0x60; cy = true; }
    return [(r + corr) & 255, cy ? 1 : 0];
  };
  P.addDaa = addDaa;
  P.def(0xB5A9, 'add_score', r => {
    const hl = M[0x969E] ? 0x969D : 0x969A;
    let [v, cy] = addDaa(M[hl], r.c & 255, 0); M[hl] = v;
    [v, cy] = addDaa(M[hl - 1], r.b & 255, cy); M[hl - 1] = v;
    [v, cy] = addDaa(M[hl - 2], 0, cy); M[hl - 2] = v;
    return P.print_score({});
  });
  // print_bcd ($B5E4): B bytes at DE as two digits each at screen address HL; $B5F0 starts at the
  // first byte's second digit
  const bcd = (de, hl, b, second) => {
    for (; b; b = (b - 1) & 255) {
      if (!second) hl = putc((M[de] >> 4) + 0x30, hl);
      second = false;
      hl = putc((M[de] & 15) + 0x30, hl);
      de = (de + 1) & 0xFFFF;
    }
    return { de, hl };
  };
  P.def(0xB5E4, 'print_bcd', r => bcd(r.de, r.hl, r.b & 255 || 256, false));
  P.def(0xB5F0, 'print_bcd_B5F0', r => bcd(r.de, r.hl, r.b & 255 || 256, true));
  P.def(0xB5CC, 'print_score_1', () => bcd(0x9698, 0x4021, 3, false));
  P.def(0xB5D4, 'print_score_2', () => bcd(0x969B, 0x4039, 3, false));
  P.def(0xB5DC, 'print_high', () => bcd(0xB304, 0x402D, 3, false));
  P.def(0xB5C6, 'print_score', () => (M[0x969E] ? P.print_score_2({}) : P.print_score_1({})));

  // print_lives ($B7CD): each player's lives and the little man at $B814, or two spaces for none
  const lives = (hl, n) => {
    if (!n) { hl = putc(0x20, hl); putc(0x20, hl); return; }
    hl = putc(n + 0x30, hl);
    glyph(hl, 0xB814);
  };
  P.def(0xB7FE, 'lives_player_1', () => { const a = M[0x969E] ? M[0x96E0] : M[0x96BD]; return { a, zf: !a }; });
  P.def(0xB80C, 'lives_player_2', () => { const a = M[0x969E] ? M[0x96BD] : M[0x96E0]; return { a, zf: !a }; });
  P.def(0xB7CD, 'print_lives', () => {
    lives(0x4008, P.lives_player_1({}).a);
    lives(0x4016, P.lives_player_2({}).a);
    return {};
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
