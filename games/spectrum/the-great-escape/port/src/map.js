/* port/src/map.js */
// The map outdoors ($A7C9-$AB6A) and the zoom box ($AB6B-$AD28). The camp is a grid of
// supertiles, 54 across, at $BCB8; each supertile is 4 x 4 tiles, its tile numbers at $5B00 + 16
// x its number, and each tile is 8 bytes of picture in one of three banks. The window shows 24
// x 17 tiles: the supertiles in view are copied to $FF58 (7 x 5), the tile numbers in view to the
// array at $F0F8 and their pictures to the window buffer at $F290 (24 bytes by 136 lines). When
// the hero walks the window's map position at $81BB (x) and $81BC (y) moves by a tile, the
// buffer is shifted by a tile and only the new row or column drawn.
(function (G) {
  'use strict';
  const TGE = G.TGE;
  TGE.parts.push(function (P, M) {
    const word = a => TGE.word(M, a), setWord = (a, v) => TGE.setWord(M, a, v);
    const lo = (hl, n) => (hl & 0xFF00) | ((hl + n) & 0xFF);
    const supertile = n => (0x5B00 + n * 16) & 0xFFFF;

    // $A7C9: the 7 x 5 supertiles in view copied from the map at $BCB8 to $FF58: the window's map
    // position divided by 4, the map 54 supertiles across.
    P.copy_map_view = function () {
      const y = M[0x81BC] & 0xFC;
      let hl = (((y + ((y >> 1) & 0x7F)) * 9) + 0xBCB8 + ((M[0x81BB] >> 2) & 0x3F)) & 0xFFFF;
      let de = 0xFF58;
      for (let r = 0; r < 5; r++) {
        for (let i = 0; i < 7; i++) M[de++] = M[hl++];
        hl = (hl + 0x2F) & 0xFFFF;
      }
    };

    // $A80A and $A819: the bottom and top rows of tiles drawn.
    P.draw_bottom_row = function () { P.draw_tile_row(0xF278, 0xFF74, 0xFE90, M[0x81BC]); };
    P.draw_top_row = function () { P.draw_tile_row(0xF0F8, 0xFF58, 0xF290, M[0x81BC]); };

    // $A826: a row of 24 tiles: their numbers to the array at de, their pictures to the buffer at
    // win, from the supertiles listed at list, a row y & 3 of each (planted at $A86A). The first
    // supertile gives 4 - (x & 3) tiles, five whole ones follow, and the seventh the rest.
    P.draw_tile_row = function (de, list, win, y) {
      const row = M[0xA86A] = (y & 3) * 4;
      const off = row + (M[0x81BB] & 3);
      let hl = lo(supertile(M[list]), off);
      let n = (-off) & 3 || 4;
      for (; n; n--, hl = lo(hl, 1), de++, win++) { M[de] = M[hl]; P.plot_tile(M[hl], M[list], win); }
      list++;
      for (let b = 5; b; b--, list++) {
        hl = lo(supertile(M[list]), M[0xA86A]);
        for (let i = 4; i; i--, hl++, de++, win++) { M[de] = M[hl]; P.plot_tile(M[hl], M[list], win); }
      }
      hl = lo(supertile(M[list]), M[0xA86A]);
      for (let i = M[0x81BB] & 3; i; i--, hl = lo(hl, 1), de++, win++) { M[de] = M[hl]; P.plot_tile(M[hl], M[list], win); }
    };

    // $A8A2: every column drawn, the whole window from the map.
    P.redraw_map = function () {
      let de = 0xF0F8, list = 0xFF58, win = 0xF290, a = M[0x81BB];
      for (let b = 24; b; b--) {
        P.draw_tile_column(de, list, win, a);
        de++; win++;
        a = (a + 1) & 0xFF;
        if (!(a & 3)) list++;
      }
    };

    // $A8CF and $A8E7: the rightmost and leftmost columns of tiles drawn.
    P.draw_right_column = function () {
      const x = M[0x81BB];
      P.draw_tile_column(0xF10F, (x & 3) ? 0xFF5E : 0xFF5D, 0xF2A7, (x - 1) & 0xFF);
    };
    P.draw_left_column = function () { P.draw_tile_column(0xF0F8, 0xFF58, 0xF290, M[0x81BB]); };

    // $A8F4: a column of 17 tiles, column a & 3 of each supertile (planted at $A94D): 4 - (y & 3)
    // from the first, three whole ones, and (y & 3) + 1 from the fifth.
    P.draw_tile_column = function (de, list, win, a) {
      const col = M[0xA94D] = a & 3;
      const off = (M[0x81BC] & 3) * 4 + col;
      let sp = lo(supertile(M[list]), off);
      let t = de;
      const run = n => {
        for (; n; n--) {
          M[t] = M[sp];
          P.plot_tile_down(M[sp], M[list], win); win = (win + 0xC0) & 0xFFFF;
          sp = lo(sp, 4); t = (t + 0x18) & 0xFFFF;
        }
      };
      run((-((off >> 2) & 3)) & 3 || 4);
      list = (list + 7) & 0xFFFF;
      for (let b = 3; b; b--) { sp = lo(supertile(M[list]), M[0xA94D]); run(4); list = (list + 7) & 0xFFFF; }
      sp = lo(supertile(M[list]), M[0xA94D]);
      run((M[0x81BC] & 3) + 1);
    };

    // $A9A0: a tile drawn, the buffer address then moved a row of tiles down (192 bytes).
    P.plot_tile_down = function (a, s, win) { P.plot_tile(a, s, win); };

    // $A9AD: tile a drawn into the buffer at win, 8 lines 24 bytes apart, from the bank its
    // supertile s says: $8590 below supertile 45, $8A18 below 139 and from 204, $90F8 between.
    P.plot_tile = function (a, s, win) {
      const bank = s < 0x2D ? 0x8590 : s < 0x8B ? 0x8A18 : s >= 0xCC ? 0x8A18 : 0x90F8;
      let src = (a * 8 + bank) & 0xFFFF;
      for (let i = 0; i < 8; i++) {
        M[win] = M[src];
        win = (win + 0x18) & 0xFFFF;
        src = lo(src, 1);
      }
    };

    // $A9E4 to $AA8D: the window moved a tile across the map, the tiles and the picture shifted by
    // one and the new edge drawn. Named by the way the picture moves: left (x + 1), right (x - 1),
    // up and right (x - 1, y + 1), up (y + 1), down (y - 1), down and left (x + 1, y - 1).
    P.shift_left = function () {
      M[0x81BB] = (M[0x81BB] + 1) & 0xFF;
      P.copy_map_view();
      M.copyWithin(0xF0F8, 0xF0F9, 0xF0F9 + 0x197);
      M.copyWithin(0xF290, 0xF291, 0xF291 + 0xCBF);
      P.draw_right_column();
    };
    P.shift_right = function () {
      M[0x81BB] = (M[0x81BB] - 1) & 0xFF;
      P.copy_map_view();
      M.copyWithin(0xF0F9, 0xF0F8, 0xF0F8 + 0x197);
      M.copyWithin(0xF291, 0xF290, 0xF290 + 0xCC0);
      P.draw_left_column();
    };
    P.shift_up_right = function (hl) {
      setWord(0x81BB, (((hl >> 8) + 1) & 0xFF) << 8 | ((hl - 1) & 0xFF));
      P.copy_map_view();
      M.copyWithin(0xF0F9, 0xF110, 0xF110 + 0x180);
      M.copyWithin(0xF291, 0xF350, 0xF350 + 0xC00);
      P.draw_bottom_row();
      P.draw_left_column();
    };
    P.shift_up = function () {
      M[0x81BC] = (M[0x81BC] + 1) & 0xFF;
      P.copy_map_view();
      M.copyWithin(0xF0F8, 0xF110, 0xF110 + 0x180);
      M.copyWithin(0xF290, 0xF350, 0xF350 + 0xC00);
      P.draw_bottom_row();
    };
    P.shift_down = function () {
      M[0x81BC] = (M[0x81BC] - 1) & 0xFF;
      P.copy_map_view();
      M.copyWithin(0xF110, 0xF0F8, 0xF0F8 + 0x180);
      M.copyWithin(0xF350, 0xF290, 0xF290 + 0xC00);
      P.draw_top_row();
    };
    P.shift_down_left = function (hl) {
      setWord(0x81BB, (((hl >> 8) - 1) & 0xFF) << 8 | ((hl + 1) & 0xFF));
      P.copy_map_view();
      M.copyWithin(0xF110, 0xF0F9, 0xF0F9 + 0x17F);
      M.copyWithin(0xF350, 0xF291, 0xF291 + 0xBFF);
      P.draw_top_row();
      P.draw_right_column();
    };

    // $AAB2: outdoors, while the hero walks (not when bit 6 of $8007 holds him), the window follows
    // him. The direction comes from the fourth byte of his animation ($800A), turned round when his
    // animation runs backwards (bit 7 of $800C). Unless the window is at that edge of the map
    // (x 0 or $C0, y 0 or $7C), the phase at $A7C6 steps round 0-3 (forwards for directions 0 and
    // 1), the window's offset in the buffer at $A7C7 is set for the phase (0, $60, $FF30, $FF90),
    // and on some phases the window moves a tile (scroll_dir0 to scroll_dir3, through $AB31).
    P.scroll_map = function () {
      if (M[0x68A0]) return;
      if (M[0x8007] & 0x40) return;
      const de = (word(0x800A) + 3) & 0xFFFF;
      let a = M[de];
      if (a === 0xFF) return;
      if (M[0x800C] & 0x80) a ^= 0x02;
      const handler = word(0xAB31 + ((a * 2) & 0xFF));
      let b = a >= 2 ? 0x00 : 0x7C, c = (a === 1 || a === 2) ? 0x00 : 0xC0;
      const v = word(0x81BB);
      if ((v & 0xFF) === c || (v >> 8) === b) return;
      let ph = M[0xA7C6];
      ph = (a < 2 ? ph + 1 : ph - 1) & 3;
      M[0xA7C6] = ph;
      setWord(0xA7C7, [0x0000, 0xFF30, 0x0060, 0xFF90][ph]);
      const f = SCROLL[handler];
      if (!f) throw new Error('scroll_map: no handler at $' + handler.toString(16));
      f(word(0x81BB));
    };
    // $AB39 to $AB5A: what each direction does on each phase.
    P.scroll_dir0 = hl => { const a = M[0xA7C6]; if (!a) return P.shift_up(); if (a & 1) P.shift_left(); };
    P.scroll_dir1 = hl => { const a = M[0xA7C6]; if (!a) return P.shift_up_right(hl); if (a === 2) P.shift_right(); };
    P.scroll_dir2 = hl => { const a = M[0xA7C6]; if (a === 3) return P.shift_down(); if (!(a & 1)) P.shift_right(); };
    P.scroll_dir3 = hl => { const a = M[0xA7C6]; if (a === 1) return P.shift_left(); if (a === 3) P.shift_down_left(hl); };
    const SCROLL = { 0xAB39: h => P.scroll_dir0(h), 0xAB44: h => P.scroll_dir1(h), 0xAB4F: h => P.scroll_dir2(h), 0xAB5A: h => P.scroll_dir3(h) };

    // $AB6B: the window's colour, kept at $AB6A: white on black by day, at night $41 (bright
    // blue) outdoors and 5 (cyan) indoors. In the tunnels (rooms 29 and up) red on black with the
    // torch (item 4) in hand; without it the room's tiles are wiped and drawn (blank) and the
    // colour is blue.
    P.window_colour = function () {
      let a;
      if (M[0x68A0] >= 0x1D) {
        if (M[0x8215] === 4 || M[0x8216] === 4) a = 0x02;
        else { P.wipe_tiles(); P.draw_room_tiles(); a = 0x01; }
      } else if (!M[0xA146]) a = 0x07;
      else a = M[0x68A0] ? 0x05 : 0x41;
      M[0xAB6A] = a;
      return a;
    };

    // $ABA0: the zoom box: a box growing out from the middle of the window (at column 12, row 8 of
    // the screen's character cells) in which the window buffer is shown, its border drawn round it
    // each step, until it fills the window (22 columns by 15 rows). Its left column, width, top row
    // and height are kept at $AB66-$AB69.
    P.zoombox = function () {
      M[0xAB66] = 0x0C; M[0xAB68] = 0x08;
      const a = P.window_colour();
      M[0x5932] = a; M[0x5933] = a; M[0x5952] = a; M[0x5953] = a;
      M[0xAB67] = 0; M[0xAB69] = 0;
      do {
        let a2 = M[0xAB66];
        if (a2 !== 1) { M[0xAB66]--; a2--; M[0xAB67]++; }
        if (((a2 + M[0xAB67]) & 0xFF) < 0x16) M[0xAB67]++;
        a2 = M[0xAB68];
        if (a2 !== 1) { M[0xAB68]--; a2--; M[0xAB69]++; }
        if (((a2 + M[0xAB69]) & 0xFF) < 0x0F) M[0xAB69]++;
        P.zoombox_fill();
        P.zoombox_border();
      } while (((M[0xAB69] + M[0xAB67]) & 0xFF) < 0x23);
    };

    // $ABF9: the inside of the box copied from the window buffer to the screen, a character row
    // at a time; the screen address of each row comes from the table at $EDD3. The width is
    // planted at $AC55 and the rest of a buffer line (24 - width) at $AC4D.
    P.zoombox_fill = function () {
      const y = M[0xAB68], x = M[0xAB66];
      let src = (((y * 192) & 0xFFFF) + x + 0xF291) & 0xFFFF;
      let scr = word((0xEDD3 + ((y * 16) & 0xFF)) & 0xFFFF);
      scr = lo(scr, x);
      const wd = M[0xAC55] = M[0xAB67];
      M[0xAC4D] = (0x18 - wd) & 0xFF;
      for (let b = M[0xAB69]; b; b--) {
        let de = scr;
        for (let i = 8; i; i--) {
          for (let k = 0; k < wd; k++) M[(de + k) & 0xFFFF] = M[(src + k) & 0xFFFF];
          src = (src + wd + M[0xAC4D]) & 0xFFFF;
          de = (((de >> 8) + 1) & 0xFF) << 8 | (de & 0xFF);
        }
        scr = (scr + ((scr & 0xFF) >= 0xE0 ? 0x0720 : 0x0020)) & 0xFFFF;
      }
    };

    // $AC6F: the box's border, from the eight-byte tiles at $AF5E: the corners 0, 2, 4 and 5,
    // the top and bottom 1, the sides 3, drawn round from the top left (zoombox_tile).
    P.zoombox_border = function () {
      let hl = word((0xEDD3 + (((M[0xAB68] - 1) * 16) & 0xFF)) & 0xFFFF);
      hl = lo(hl, (M[0xAB66] - 1) & 0xFF);
      const down = () => { hl = (hl + ((hl & 0xFF) >= 0xE0 ? 0x0720 : 0x0020)) & 0xFFFF; };
      const up = () => { hl = (hl + ((hl & 0xFF) < 0x20 ? 0xF8E0 : 0xFFE0)) & 0xFFFF; };
      P.zoombox_tile(hl, 0); hl = lo(hl, 1);
      for (let b = M[0xAB67]; b; b--) { P.zoombox_tile(hl, 1); hl = lo(hl, 1); }
      P.zoombox_tile(hl, 2); down();
      for (let b = M[0xAB69]; b; b--) { P.zoombox_tile(hl, 3); down(); }
      P.zoombox_tile(hl, 4); hl = lo(hl, -1);
      for (let b = M[0xAB67]; b; b--) { P.zoombox_tile(hl, 1); hl = lo(hl, -1); }
      P.zoombox_tile(hl, 5); up();
      for (let b = M[0xAB69]; b; b--) { P.zoombox_tile(hl, 3); up(); }
    };

    // $ACFC: border tile a drawn at the screen address hl, and its character cell coloured with
    // the window's colour ($AB6A).
    P.zoombox_tile = function (hl, a) {
      let de = hl, src = (0xAF5E + a * 8) & 0xFFFF;
      for (let i = 0; i < 8; i++, src++) { M[de] = M[src]; de = (de + 0x100) & 0xFFFF; }
      const d = ((de >> 8) - 1) & 0xFF;
      const h = 0x58 + (d >= 0x48 ? 1 : 0) + (d >= 0x50 ? 1 : 0);
      M[(h << 8) | (de & 0xFF)] = M[0xAB6A];
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
// end of port/src/map.js
