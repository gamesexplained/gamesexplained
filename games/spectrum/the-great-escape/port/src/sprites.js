/* port/src/sprites.js */
// Drawing the people and the items ($B75A-$BCED, $DB9E-$DD68, $E102-$E541, $EED3-$EF99). The
// picture is built each pass in the window buffer at $F290, 24 bytes to a pixel line and 128 lines,
// before blit_window copies it to the screen. restore_tiles first puts back the map's tiles where
// each character was drawn; draw_sprites then draws whatever is furthest back first: of the
// characters and nearby items not yet drawn it takes the one whose x and y are both at least the
// best so far. Each is masked by the scenery in front of it (mask_sprite builds a mask of it in
// the buffer at $8100, four bytes by forty lines) and plotted through that mask, by routines that
// the setup rewrites: the shift is the operand of a JR into a run of shifts, and each column's
// LD (HL),A is put back or turned into a NOP to clip the sprite at the window's edges.
(function (G) {
  'use strict';
  const TGE = G.TGE;
  TGE.parts.push(function (P, M) {
    const word = a => TGE.word(M, a), setWord = (a, v) => TGE.setWord(M, a, v);
    const lo = (hl, n) => (hl & 0xFF00) | ((hl + n) & 0xFF);
    const rev = v => M[0x7F00 | v];

    // $B75A: a new game. Every item goes home (each one found again, at a cost to morale), the
    // message queue empties, the people are put back (reset_people), the score is cleared, morale
    // is $70, the hands are empty, the hero wears his own clothes and wakes in bed in hut 2.
    P.reset_game = function () {
      for (let c = 0; c < 16; c++) P.item_discovered(c);
      setWord(0x7D11, 0x7CFE);
      P.reset_people();
      M[0x8001] = 0;
      for (let i = 0; i < 10; i++) M[0xA132 + i] = 0;
      M[0xA13C] = 0x70;
      P.draw_score();
      setWord(0x8215, 0xFFFF);
      P.draw_hands();
      setWord(0x8015, 0xCE2E);
      M[0x68A0] = 2;
      P.hero_sleeps();
      P.enter_room();
    };

    // $B79B: the seven slots after the hero's let go; the clock to 7 and the day to its start;
    // the tunnel's collapse put back; the nine locked doors locked; the six beds made; the seven
    // benches empty; and ten prisoners back where the day starts, from the table at $B819: four
    // records from $7667 and six from $769F, each a room, x and y, the height $12 and route 0.
    P.reset_people = function () {
      for (let i = 0, hl = 0x8020; i < 7; i++, hl = lo(hl, 0x20)) P.release_slot(hl);
      M[0xA13D] = 7; M[0xA146] = 0; M[0x8001] = 0;
      M[0x708C] = 0x14; M[0x7077] = 0x34;
      for (let i = 0; i < 9; i++) M[0xF05D + i] |= 0x80;
      for (let i = 0; i < 6; i++) M[word(0x6B79 + 2 * i)] = 0x17;
      for (const a of [0x6F17, 0x6F1A, 0x6F1D, 0x6F4F, 0x6F52, 0x6F55, 0x6F58]) M[a] = 0x0D;
      let de = 0x7667, hl = 0xB819;
      for (let c = 10; c; c--) {
        for (let k = 0; k < 3; k++) M[de++] = M[hl++];
        M[de] = 0x12; M[de + 1] = 0; de += 4;
        if (c === 7) de = 0x769F;
      }
    };

    // $B83B: the hero, caught in a searchlight. While any of eight bytes of his mask (one column
    // down the middle) shows him, the count at $81BD stays at $1F; once he is hidden it runs down,
    // and at $FF the window takes its colour back.
    P.hero_in_light = function (iy) {
      if (iy & 0xFF) return;
      for (let k = 0, hl = 0x8131; k < 8; k++, hl = lo(hl, 4)) if (M[hl]) { M[0x81BD] = 0x1F; return; }
      M[0x81BD] = (M[0x81BD] - 1) & 0xFF;
      if (M[0x81BD] !== 0xFF) return;
      P.set_window_colour(P.window_colour());
    };

    // $B866: draw everything waiting to be drawn, furthest back first.
    P.draw_sprites = function () {
      for (;;) {
        const r = P.next_drawable();
        if (!r) return;
        const iy = r.iy;
        if (r.a & 0x40) {
          if (!P.setup_item_plotting(iy, r.a)) continue;
          P.mask_sprite();
          P.plot_item_sprite();
        } else {
          if (!P.setup_plotting(iy)) continue;
          P.mask_sprite();
          if (M[0x81BD] !== 0xFF) P.hero_in_light(iy);
          if (M[iy + 0x1E] === 3) P.plot_sprite_16(iy); else P.plot_sprite_24(iy);
        }
      }
    };

    // $B89C: of the slots marked to draw (bit 7 of the flags at +7) and the items marked nearby
    // and undrawn (bits 7 and 6 of the room byte), the last whose x and y are both at least the
    // best so far: a character from x + 4 and y + 4, an item from more than it. The one chosen is
    // marked drawn; a = its index, with bit 6 set for an item, and iy its record.
    P.next_drawable = function () {
      let bx = 0, by = 0, sel = 0xFF, iy = 0;
      for (let b = 8, hl = 0x8007; b; b--, hl = lo(hl, 0x20)) {
        if (!(M[hl] & 0x80)) continue;
        const s = hl - 7;
        const x = word(s + 0x0F), y = word(s + 0x11);
        if (((x + 4) & 0xFFFF) < bx) continue;
        if (((y + 4) & 0xFFFF) < by) continue;
        sel = 8 - b; iy = s; bx = x; by = y;
      }
      // $DBEB: the items
      for (let b = 16, hl = 0x76C9; b; b--, hl = (hl + 7) & 0xFFFF) {
        if ((M[hl] & 0xC0) !== 0xC0) continue;
        if (P.times8(M[hl + 1]) <= bx) continue;
        if (P.times8(M[hl + 2]) <= by) continue;
        by = P.times8(M[hl + 2]); bx = P.times8(M[hl + 1]);
        iy = hl - 1; sel = (16 - b) | 0x40;
      }
      if (sel & 0x80) return null;
      if (sel & 0x40) M[iy + 1] &= 0xBF; else M[iy + 7] &= 0x7F;
      return { a: sel, iy };
    };

    // $B916: the sprite's mask, a buffer of four bytes by forty lines at $8100 that starts all
    // set (everything shows) and is cleared wherever a piece of scenery in front covers it.
    // Outdoors the 59 pieces are listed at $EC01, indoors the room's at $81DB; each is eight
    // bytes: the mask's number, its extent across (x0, x1) and down (y0, y1) the screen in
    // cells, and three map positions the sprite must be beyond to be behind it.
    P.mask_sprite = function () {
      for (let i = 0; i < 160; i++) M[0x8100 + i] = 0xFF;
      let b, hl;
      if (M[0x68A0]) { b = M[0x81DA]; if (!b) return; hl = 0x81DD; }
      else { b = 0x3B; hl = 0xEC03; }
      do {
        mask_one(hl);
        hl = (hl + 8) & 0xFFFF;
        b = (b - 1) & 0xFF;
      } while (b);
    };

    // one piece of scenery: hl points at its x1. The overlap is worked out into the operands at
    // $B837-$B83A (columns and lines of the mask to skip, lines and columns to draw), then the
    // mask's run-length data, whose bytes with bit 7 set repeat the next byte, is skipped to the
    // first cell needed and drawn into the buffer one tile of eight lines at a time.
    function mask_one(hl) {
      P.N.mtest++;
      const sx = M[0x81B5], sy = M[0x81B6];
      let a = (sx - 1) & 0xFF;
      if (a >= M[hl]) return;
      a = (a + 4) & 0xFF;
      if (a < M[(hl - 1) & 0xFFFF]) return;
      a = (sy - 1) & 0xFF;
      if (a >= M[hl + 2]) return;
      a = (a + 5) & 0xFF;
      if (a < M[hl + 1]) return;
      if (M[0x81B2] <= M[hl + 3]) return;
      if (M[0x81B3] < M[hl + 4]) return;
      a = M[0x81B4]; if (a) a--;
      if (a >= M[hl + 5]) return;
      const q = (hl - 1) & 0xFFFF;
      const x0 = M[q], x1 = M[q + 1], y0 = M[q + 2], y1 = M[q + 3];
      if (sx >= x0) {
        M[0xB837] = (sx - x0) & 0xFF;
        a = (x1 - sx) & 0xFF; if (a >= 3) a = 3;
        M[0xB83A] = (a + 1) & 0xFF;
      } else {
        M[0xB837] = 0;
        const c = (4 - ((x0 - sx) & 0xFF)) & 0xFF;
        a = (x1 - x0 + 1) & 0xFF; if (a >= c) a = c;
        M[0xB83A] = a;
      }
      if (sy >= y0) {
        M[0xB838] = (sy - y0) & 0xFF;
        a = (y1 - sy) & 0xFF; if (a >= 4) a = 4;
        M[0xB839] = (a + 1) & 0xFF;
      } else {
        M[0xB838] = 0;
        const c = (5 - ((y0 - sy) & 0xFF)) & 0xFF;
        a = (y1 - y0 + 1) & 0xFF; if (a >= c) a = c;
        M[0xB839] = a;
      }
      let bb = 0, cc = 0;
      if (!M[0xB838]) cc = (y0 - sy) & 0xFF;
      if (!M[0xB837]) bb = (x0 - sx) & 0xFF;
      const index = M[(q - 1) & 0xFFFF];
      P.N.mpiece++;
      let dst = 0x8100 | ((cc * 32 + bb) & 0xFF);
      setWord(0x81A0, dst);
      let de = word((0xEBC5 + ((index * 2) & 0xFF)) & 0xFFFF);
      M[0xBA70] = M[0xB839]; M[0xBA72] = M[0xB83A];
      M[0xBA90] = (M[de] - M[0xB83A]) & 0xFF;
      M[0xBABA] = (0x20 - M[0xB83A]) & 0xFF;
      // $BA3D: skip the lines and columns before the overlap; the first byte is the width
      let skip = (M[0xB838] * M[de] + M[0xB837] + 1) & 0xFFFF;
      let a1, a2 = dst & 0xFF;
      for (;;) {
        let v = M[de];
        P.N.mskip++;
        if (v & 0x80) {
          v &= 0x7F; de = (de + 1) & 0xFFFF;
          const r = skip - v;
          if (r < 0) { a1 = (-r) & 0xFF; break; }
          skip = r; de = (de + 1) & 0xFFFF;
          if (!skip) { a1 = 0; break; }
        } else {
          de = (de + 1) & 0xFFFF;
          skip = (skip - 1) & 0xFFFF;
          if (!skip) { a1 = 0; break; }
        }
      }
      // $BA6C: a1 is what is left of a run, a2 the register it swaps with
      let t;
      dst = word(0x81A0);
      let c = M[0xBA70];
      do {
        let b = M[0xBA72];
        do {
          t = a1; a1 = a2; a2 = t;
          a1 = M[de];
          if (a1 & 0x80) {
            a1 &= 0x7F; t = a1; a1 = a2; a2 = t;
            de = (de + 1) & 0xFFFF; a1 = M[de];
          }
          if (a1) mask_tile(dst, a1);
          P.N.mcell++;
          dst = lo(dst, 1);
          t = a1; a1 = a2; a2 = t;
          if (a1) { a1 = (a1 - 1) & 0xFF; if (a1) de = (de - 1) & 0xFFFF; }
          de = (de + 1) & 0xFFFF;
          b = (b - 1) & 0xFF;
        } while (b);
        // $BA8E: skip the columns of the mask past the overlap
        let bs = M[0xBA90];
        t = a1; a1 = a2; a2 = t;
        a1 = bs;
        if (a1) {
          t = a1; a1 = a2; a2 = t;
          let inRun = a1 !== 0;
          for (;;) {
            P.N.mskip++;
            if (!inRun) {
              a1 = M[de];
              if (!(a1 & 0x80)) {
                de = (de + 1) & 0xFFFF;
                bs = (bs - 1) & 0xFF;
                if (bs) continue;
                a1 = 0; t = a1; a1 = a2; a2 = t;
                break;
              }
              a1 &= 0x7F; de = (de + 1) & 0xFFFF;
            }
            const r = bs - a1;
            if (r < 0) { bs = r & 0xFF; a1 = (-r) & 0xFF; t = a1; a1 = a2; a2 = t; break; }
            bs = r; a1 = r; de = (de + 1) & 0xFFFF;
            if (bs) { inRun = false; continue; }
            t = a1; a1 = a2; a2 = t;
            break;
          }
        }
        // $BAB9: on to the next line of tiles in the buffer
        a1 = (M[0xBABA] + (dst & 0xFF)) & 0xFF;
        dst = (dst & 0xFF00) | a1;
        t = a1; a1 = a2; a2 = t;
        c = (c - 1) & 0xFF;
      } while (c);
    }

    // $BADC: one cell of the buffer (eight lines, four bytes apart) ANDed with tile mask a, the
    // eight bytes at $8218 + 8a.
    function mask_tile(d, a) {
      P.N.mtile++;
      let t = (0x8218 + a * 8) & 0xFFFF;
      for (let k = 0; k < 8; k++) {
        M[d] &= M[t];
        t = lo(t, 1); d = lo(d, 4);
      }
    }

    // $BAF7: whether the sprite in slot iy, at the cell ($81B5, $81B6) with the width and height
    // at +$1E and +$1F, is in the window, whose top left cell is ($81BB, $81BC). Gives back how
    // many columns to leave out on the left (b) and draw (c), and lines to leave out at the top
    // (d) and draw (e); null when none shows.
    P.sprite_visible = function (iy) {
      const w = M[iy + 0x1E], h = M[iy + 0x1F], mx = M[0x81BB], x = M[0x81B5];
      let b, c, d, e;
      let a8 = (mx + 0x18) & 0xFF;
      if (a8 <= x) return null;
      let a = a8 - x;
      if (a < w) { b = 0; c = a; }
      else {
        a8 = (x + w) & 0xFF;
        if (a8 <= mx) return null;
        a = a8 - mx;
        if (a >= w) { b = 0; c = w; } else { c = a; b = (w - a) & 0xFF; }
      }
      const top = M[0x81BC] * 8, sy = word(iy + 0x1A);
      let r = ((M[0x81BC] + 0x11) & 0xFF) * 8 - sy;
      if (r <= 0 || r > 0xFF) return null;
      if (r < h) { e = r; d = 0; }
      else {
        r = ((h + sy) & 0xFFFF) - top;
        if (r <= 0 || r > 0xFF) return null;
        if (r < h) { e = r; d = (h - r) & 0xFF; } else { d = 0; e = h; }
      }
      return { b, c, d, e };
    };

    // $BB98: the map's tiles put back over each character in the window, from the tile numbers
    // at $F0F8 (24 to a row) into the window buffer: as many rows as it is tall, plus two, and at
    // most five. The counts are written into the loop's own operands ($BC5F, $BC61, $BC89,
    // $BC8E, $BC95).
    P.restore_tiles = function () {
      for (let b = 8, iy = 0x8000; b; b--, iy = (iy + 0x20) & 0xFFFF) {
        if (M[iy + 1] === 0xFF) continue;
        M[0x81B6] = (word(iy + 0x1A) >> 3) & 0xFF;
        M[0x81B5] = (word(iy + 0x18) >> 3) & 0xFF;
        const v = P.sprite_visible(iy);
        if (!v) continue;
        let a = ((v.e >> 3) & 0x1F) + 2;
        const s = (a + M[0x81B6]) & 0xFF;
        if (s >= M[0x81BC]) {
          const r = s - M[0x81BC];
          if (r > 0x11) {
            const e = r - 0x11;
            if (a < e) continue;
            a -= e;
            if (!a) continue;
          }
        }
        if (a > 5) a = 5;
        M[0xBC5F] = a;
        M[0xBC61] = v.c; M[0xBC89] = v.c;
        M[0xBC8E] = (0x18 - v.c) & 0xFF;
        M[0xBC95] = (0x18 - v.c + 0xA8) & 0xFF;
        const col = v.b ? 0 : (M[0x81B5] - M[0x81BB]) & 0xFF;
        const row = v.d ? 0 : (M[0x81B6] - M[0x81BC]) & 0xFF;
        let win = (row * 192 + col + 0xF290) & 0xFFFF;
        let tiles = (row * 24 + col + 0xF0F8) & 0xFFFF;
        P.N.rspr++;
        let h = col, l = row;
        for (let c = M[0xBC5F]; ; ) {
          for (let bb = M[0xBC61]; ; ) {
            const tile = M[tiles];
            P.N.rtile++;
            const bank = tile_bank(h, l);
            let src = (tile * 8 + bank) & 0xFFFF, dst = win;
            for (let k = 0; k < 8; k++) {
              M[dst] = M[src];
              dst = (dst + 24) & 0xFFFF; src = lo(src, 1);
            }
            h = (h + 1) & 0xFF;
            tiles = (tiles + 1) & 0xFFFF; win = (win + 1) & 0xFFFF;
            bb = (bb - 1) & 0xFF; if (!bb) break;
          }
          P.N.rrow++;
          h = (h - M[0xBC89]) & 0xFF; l = (l + 1) & 0xFF;
          tiles = (tiles + M[0xBC8E]) & 0xFFFF;
          win = (win + M[0xBC95]) & 0xFFFF;
          c = (c - 1) & 0xFF; if (!c) break;
        }
      }
    };

    // $BCAA: which bank of tiles the tile at column h, row l of the window comes from: the
    // room's ($9768) indoors; outdoors by the supertile there in the view at $FF58 (seven to a
    // row), as plot_tile chooses.
    function tile_bank(h, l) {
      if (M[0x68A0]) return 0x9768;
      const r = (((M[0x81BC] & 3) + l) >> 2) & 0x3F;
      const cl = (((M[0x81BB] & 3) + h) >> 2) & 0x3F;
      const st = M[0xFF00 | ((0x58 + ((r * 7) & 0xFF) + cl) & 0xFF)];
      if (st < 0x2D) return 0x8590;
      if (st < 0x8B || st >= 0xCC) return 0x8A18;
      return 0x90F8;
    }

    // $DB9E: each item in this room (outdoors, room 0) within reach of the window, from two
    // columns left of it to 23 right and a row above to 16 below, marked nearby and to draw
    // (bits 7 and 6 of its room byte); every other item's marks cleared.
    P.mark_nearby_items = function () {
      let c = M[0x68A0]; if (c === 0xFF) c = 0;
      const e = M[0x81BB], d = M[0x81BC];
      for (let b = 16, hl = 0x76C9; b; b--, hl = (hl + 7) & 0xFFFF) {
        let near = false;
        if ((M[hl] & 0x3F) === c) {
          const x = M[hl + 4], y = M[hl + 5];
          let a = (e - 2) & 0xFF;
          if (a <= x && ((a + 0x19) & 0xFF) >= x) {
            a = (d - 1) & 0xFF;
            if (a <= y && ((a + 0x11) & 0xFF) >= y) near = true;
          }
        }
        M[hl] = near ? M[hl] | 0xC0 : M[hl] & 0x3F;
      }
    };

    // the columns of a plotter switched on ($77, LD (HL),A) or off ($00, NOP): the first n
    // columns on and the rest off when nothing is cut on the left, else the first ones off.
    function enables(table, cols, b, c) {
      let a, cnt;
      if (!b) { a = 0x77; cnt = c; } else { a = 0; cnt = (cols - c) & 0xFF; }
      for (let k = 0; k < cols; k++) {
        M[word(table + 4 * k)] = a; M[word(table + 4 * k + 2)] = a;
        cnt = (cnt - 1) & 0xFF;
        if (!cnt) a ^= 0x77;
      }
    }

    // $DC41: an item ready to plot: its position into $81B2-$81B6, its picture from the table
    // at $DD7D (six bytes each: width, height, picture, mask), clipped to the window like a
    // character but in whole cells.
    P.setup_item_plotting = function (iy, a) {
      const idx = a & 0x3F;
      M[0x8213] = idx;
      for (let k = 0; k < 5; k++) M[0x81B2 + k] = M[(iy + 2 + k) & 0xFFFF];
      M[0x81B7] = 0;
      const p = (0xDD7D + ((idx * 6) & 0xFF)) & 0xFFFF;
      M[0x8214] = M[p + 1];
      for (let k = 0; k < 4; k++) M[0x81AC + k] = M[p + 2 + k];
      const v = P.item_visible();
      if (!v) return false;
      M[0xE2C2] = v.e;
      enables(0xE0E0, 3, v.b, v.c);
      const de = v.d ? 0 : (((M[0x81B6] - M[0x81BC]) & 0xFF) * 192) & 0xFFFF;
      window_ptr(de);
      setWord(0x81B0, 0x8100 | ((v.d * 4) & 0xFF));
      const skip = v.d ? (2 * v.d) & 0xFF : 0;
      setWord(0x81AC, word(0x81AC) + skip);
      setWord(0x81AE, word(0x81AE) + skip);
      return true;
    };

    // $81A2: where in the window buffer the sprite's top left byte goes
    function window_ptr(de) {
      const a = M[0x81B5] - M[0x81BB];
      const hl = (a & 0xFF) | (a < 0 ? 0xFF00 : 0);
      setWord(0x81A2, (hl + de + 0xF290) & 0xFFFF);
    }

    // $DD02: sprite_visible for an item, three bytes wide and $8214 lines tall, the lines cut
    // in whole cells.
    P.item_visible = function () {
      const mx = M[0x81BB], my = M[0x81BC], x = M[0x81B5], y = M[0x81B6];
      let b, c, d, e;
      let a8 = (mx + 0x18) & 0xFF;
      if (a8 <= x) return null;
      let a = a8 - x;
      if (a < 3) { b = 0; c = a; }
      else {
        a8 = (x + 3) & 0xFF;
        if (a8 <= mx) return null;
        a = a8 - mx;
        if (a < 3) { c = a; b = 3 - a; } else { b = 0; c = 3; }
      }
      a8 = (my + 0x11) & 0xFF;
      if (a8 <= y) return null;
      a = a8 - y;
      if (a < 2) { e = 8; d = 0; }
      else {
        a8 = (y + 2) & 0xFF;
        if (a8 <= my) return null;
        a = a8 - my;
        if (a < 2) { e = (M[0x8214] - 8) & 0xFF; d = 8; } else { d = 0; e = M[0x8214]; }
      }
      return { b, c, d, e };
    };

    // $E420: a character ready to plot: its position in cells into $81B2-$81B6 (indoors the
    // low bytes, outdoors divided by 8), the frame from its sprite set (six bytes each: width,
    // height, picture, mask), clipped to the window. False when it does not show.
    P.setup_plotting = function (iy) {
      if (M[0x68A0]) {
        M[0x81B2] = M[iy + 0x0F]; M[0x81B3] = M[iy + 0x11]; M[0x81B4] = M[iy + 0x13];
      } else {
        M[0x81B2] = P.div8_round(M[iy + 0x0F], M[iy + 0x10]).a;
        M[0x81B3] = P.div8(M[iy + 0x11], M[iy + 0x12]).a;
        M[0x81B4] = P.div8(M[iy + 0x13], M[iy + 0x14]).a;
      }
      const set = word(iy + 0x15);
      M[0x81B7] = M[iy + 0x17];
      M[0x81B5] = P.div8(M[iy + 0x18], M[iy + 0x19]).a;
      M[0x81B6] = P.div8(M[iy + 0x1A], M[iy + 0x1B]).a;
      const def = (set + ((M[0x81B7] * 6) & 0xFF)) & 0xFFFF;
      M[iy + 0x1E] = M[def]; M[iy + 0x1F] = M[def + 1];
      for (let k = 0; k < 4; k++) M[0x81AC + k] = M[def + 2 + k];
      const v = P.sprite_visible(iy);
      if (!v) return false;
      let table, n;
      if (M[iy + 0x1E] === 3) { M[0xE2C2] = v.e; M[0xE363] = v.e; n = 3; table = 0xE0E0; }
      else { M[0xE121] = v.e; M[0xE1E2] = v.e; n = 4; table = 0xE0EC; }
      M[0xE4C0] = n;
      enables(table, n, v.b, v.c);
      const de = v.d ? 0 : (((word(iy + 0x1A) - M[0x81BC] * 8) & 0xFFFF) * 24) & 0xFFFF;
      window_ptr(de);
      let l = (v.d * 4) & 0xFF;
      l = (((M[iy + 0x1A] & 7) * 4) + l) & 0xFF;
      setWord(0x81B0, 0x8100 | l);
      let skip = 0;
      if (v.d) for (let k = v.d; k; k--) skip = (skip + M[iy + 0x1E] - 1) & 0xFF;
      setWord(0x81AC, word(0x81AC) + skip);
      setWord(0x81AE, word(0x81AE) + skip);
      return true;
    };

    // One line of a plotter: each byte of the window buffer keeps what the sprite's mask lets
    // through where the scenery's mask shows it, and takes the sprite's picture there.
    function plot_line(bm, mk, n, enable) {
      let mb = word(0x81B0), win = word(0x81A2);
      for (let k = 0; k < n; k++) {
        const sh = 8 * (n - 1 - k);
        const b = (bm >>> sh) & 0xFF, m = (mk >>> sh) & 0xFF, buf = M[mb];
        const res = ((((~buf) & 0xFF) | m) & M[win]) | (b & buf);
        mb = lo(mb, 1);
        if (M[enable[k]]) M[win] = res;
        if (k < n - 1) win = (win + 1) & 0xFFFF;
      }
      if (n === 3) mb = lo(mb, 1);
      setWord(0x81B0, mb);
      setWord(0x81A2, (win + (n === 3 ? 22 : 21)) & 0xFFFF);
    }

    // $E102: a sprite three bytes wide plotted four bytes wide, shifted right by x & 7 when that
    // is under 4 (the JR operands at $E143 and $E161 skip the shifts not wanted) and otherwise
    // left by 8 - (x & 7) into the byte before ($E204, $E22A). Bit 7 of the frame ($81B7) flips
    // it, through the table of reversed bytes at $7F00.
    P.plot_sprite_24 = function (iy) {
      const s = M[iy + 0x18] & 7;
      let n, left, rows, enable;
      if (s < 4) {
        const off = ((~s) & 3) * 8; M[0xE161] = off; M[0xE143] = off;
        n = 3 - off / 8; left = false; rows = M[0xE121]; enable = [0xE188, 0xE199, 0xE1AA, 0xE1BF];
      } else {
        const off = (s - 4) * 8; M[0xE22A] = off; M[0xE204] = off;
        n = 4 - off / 8; left = true; rows = M[0xE1E2]; enable = [0xE259, 0xE26A, 0xE27B, 0xE290];
      }
      let mp = word(0x81AE), bp = word(0x81AC), r = rows;
      const flip = M[0x81B7] & 0x80 ? 1 : 0, nr = r || 256;
      P.N.row24 += nr; P.N.shift24 += nr * n; P.N.flip24 += nr * flip;
      do {
        let b0 = M[bp], b1 = M[(bp + 1) & 0xFFFF], b2 = M[(bp + 2) & 0xFFFF]; bp = (bp + 3) & 0xFFFF;
        let m0 = M[mp], m1 = M[(mp + 1) & 0xFFFF], m2 = M[(mp + 2) & 0xFFFF]; mp = (mp + 3) & 0xFFFF;
        if (M[0x81B7] & 0x80) {
          [m0, m1, m2] = [rev(m2), rev(m1), rev(m0)];
          [b0, b1, b2] = [rev(b2), rev(b1), rev(b0)];
        }
        let bm, mk;
        if (!left) {
          bm = (((b0 << 24) | (b1 << 16) | (b2 << 8)) >>> 0) >>> n;
          mk = ((((m0 << 24) | (m1 << 16) | (m2 << 8) | 0xFF) >>> 0) >>> n | ~(0xFFFFFFFF >>> n)) >>> 0;
        } else {
          bm = (((b0 << 16) | (b1 << 8) | b2) << n) >>> 0;
          mk = ((((0xFF << 24) | (m0 << 16) | (m1 << 8) | m2) << n) | ((1 << n) - 1)) >>> 0;
        }
        plot_line(bm, mk, 4, enable);
        r = (r - 1) & 0xFF;
      } while (r);
    };

    // $E2A2: a sprite two bytes wide plotted three bytes wide, as plot_sprite_24 ($E2DC, $E2F4
    // to the right; $E37D, $E39A to the left).
    P.plot_sprite_16 = function (iy) { plot16(M[iy + 0x18] & 7); };
    // $E29F: an item, plotted as a sprite at a whole cell.
    P.plot_item_sprite = function () { plot16(0); };
    function plot16(s) {
      let n, left, rows, enable;
      if (s < 4) {
        const off = ((~s) & 3) * 6; M[0xE2DC] = off; M[0xE2F4] = off;
        n = 3 - off / 6; left = false; rows = M[0xE2C2]; enable = [0xE319, 0xE32A, 0xE340];
      } else {
        const off = (s - 4) * 6; M[0xE39A] = off; M[0xE37D] = off;
        n = 4 - off / 6; left = true; rows = M[0xE363]; enable = [0xE3C5, 0xE3D6, 0xE3EC];
      }
      let mp = word(0x81AE), bp = word(0x81AC), r = rows;
      const flip = M[0x81B7] & 0x80 ? 1 : 0, nr = r || 256;
      P.N.row16 += nr; P.N.shift16 += nr * n; P.N.flip16 += nr * flip;
      do {
        let d0 = M[bp], d1 = M[(bp + 1) & 0xFFFF]; bp = (bp + 2) & 0xFFFF;
        let m0 = M[mp], m1 = M[(mp + 1) & 0xFFFF]; mp = (mp + 2) & 0xFFFF;
        if (M[0x81B7] & 0x80) { [m0, m1] = [rev(m1), rev(m0)]; [d0, d1] = [rev(d1), rev(d0)]; }
        let bm, mk;
        if (!left) {
          bm = ((d0 << 16) | (d1 << 8)) >>> n;
          mk = ((((m0 << 16) | (m1 << 8) | 0xFF) >>> n) | (0xFFFFFF ^ (0xFFFFFF >>> n))) & 0xFFFFFF;
        } else {
          bm = (((d0 << 8) | d1) << n) & 0xFFFFFF;
          mk = ((((0xFF << 16) | (m0 << 8) | m1) << n) | ((1 << n) - 1)) & 0xFFFFFF;
        }
        plot_line(bm, mk, 3, enable);
        r = (r - 1) & 0xFF;
      } while (r);
    }

    // $EED3: the window buffer to the screen, 23 bytes of each of 128 lines through the table
    // of screen addresses at $EDD3, read by popping it (the stack pointer is kept at $EDD1:
    // sp is the value it has here). Starting $A7C7 bytes in; when $A7C8 is set, half a byte
    // further, each byte made from the low half of one and the high half of the next (RRD).
    P.blit_window = function (sp = 0xFFFD) {
      setWord(0xEDD1, sp);
      if (!M[0xA7C8]) {
        let hl = (0xF291 + M[0xA7C7]) & 0xFFFF;
        for (let r = 0; r < 128; r++) {
          let de = word(0xEDD3 + 2 * r);
          for (let k = 0; k < 23; k++) { M[de] = M[hl]; de = (de + 1) & 0xFFFF; hl = (hl + 1) & 0xFFFF; }
          hl = (hl + 1) & 0xFFFF;
        }
        return;
      }
      let hl = (0xF290 + M[0xA7C7]) & 0xFFFF;
      P.N.rrd++;
      let a = M[hl]; hl = lo(hl, 1);
      for (let r = 0; r < 128; r++) {
        let de = word(0xEDD3 + 2 * r);
        for (let k = 0; k < 23; k++) {
          const c = M[hl];
          M[de] = ((a & 0x0F) << 4) | (c >> 4);
          a = (a & 0xF0) | (c & 0x0F);
          hl = (hl + 1) & 0xFFFF; de = lo(de, 1);
        }
        a = M[hl]; hl = (hl + 1) & 0xFFFF;
      }
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
// end of port/src/sprites.js
