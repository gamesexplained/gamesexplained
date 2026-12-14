/* port/src/rooms.js */
// Rooms ($68A0-$6B78): moving a character from one room to another, entering a room, the stoves and
// the crate that can be pushed about, the doors of a room, and building a room's picture from its
// definition: the tiles of each object written into the 24 x 17 array of tile numbers at $F0F8,
// then drawn from it into the window buffer at $F290.
(function (G) {
  'use strict';
  const TGE = G.TGE;
  TGE.parts.push(function (P, M) {
    const word = a => TGE.word(M, a), setWord = (a, v) => TGE.setWord(M, a, v);
    const lo = (hl, n) => (hl & 0xFF00) | ((hl + n) & 0xFF);
    // $68A2: the character in the slot at iy moves to the room already in its slot (slot + $1C), at
    // the position whose three bytes are at hl: outdoors scaled up by 4 into the slot's words,
    // indoors copied. Anyone but the hero is then handed back to his record (release_slot); for
    // the hero the room is entered, or the map drawn again outdoors, and the main loop starts over.
    P.transition = function (iy, hl) {
      let de = hl;
      let p = lo(iy, 0x0F);
      if (M[(iy + 0x1C) & 0xFFFF] === 0) {
        for (let i = 0; i < 3; i++) {
          const bc = P.times4(M[de]);
          M[p] = bc & 0xFF; p = lo(p, 1); M[p] = bc >> 8; p = lo(p, 1);
          de = (de + 1) & 0xFFFF;
        }
      } else {
        for (let i = 0; i < 3; i++) {
          M[p] = M[de]; p = lo(p, 1); M[p] = 0; p = lo(p, 1);
          de = (de + 1) & 0xFFFF;
        }
      }
      if (iy & 0xFF) return P.release_slot(iy);
      M[iy + 1] &= 0x7F;
      const room = M[0x68A0] = M[0x801C];
      if (room) return P.enter_room();
      M[iy + 0x0D] = 0x80;
      M[iy + 0x0E] &= 0x03;
      P.redraw_outdoors();
      throw TGE.RESTART;
    };
    // $68F4: the hero enters the room in $68A0: the room built and drawn, the window's map position
    // set, his sprite chosen, his place on the screen worked out, the stove or crate and the other
    // characters set up, the scene drawn, a point scored, and the main loop started over ($691A).
    P.enter_room = function () {
      setWord(0xA7C7, 0);
      P.setup_room();
      P.draw_room_tiles();
      setWord(0x81BB, 0xEA74);
      P.hero_sprite_for_room();
      P.slot_screen_pos(0x8000);
      P.setup_movables();
      P.zoombox();
      P.add_score(1);
      throw TGE.RESTART;
    };
    // $6920: in a tunnel (room 29 on) the hero crawls (bit 2 of his direction) as a prisoner
    // ($CE2E); elsewhere he walks.
    P.hero_sprite_for_room = function () {
      M[0x800D] = 0x80;
      if (M[0x68A0] >= 0x1D) { M[0x800E] |= 0x04; setWord(0x8015, 0xCE2E); }
      else M[0x800E] &= ~0x04;
    };
    // $6939: the seven slots other than the hero's emptied, the stove (rooms 2 and 4) or the crate
    // (room 9) put in slot 1, then the characters around brought in, the items marked, everyone
    // animated, the map moved and the sprites drawn.
    P.setup_movables = function () {
      P.release_slots();
      const r = M[0x68A0];
      if (r === 2) P.movable(0x69AE, 0x1A);
      else if (r === 4) P.movable(0x69C0, 0x1B);
      else if (r === 9) P.movable(0x69B7, 0x1C);
      P.bring_in_characters();
      P.mark_nearby_items();
      P.animate_all();
      P.scroll_map();
      P.draw_sprites();
    };
    // $697D: slot 1 ($8020) given character a (26, 27 or 28), its position and sprite from the nine
    // bytes at hl, the rest of the slot from the fourteen at $69A0, the room, and its screen place.
    P.movable = function (hl, a) {
      M[0x8020] = a;
      M.copyWithin(0x802F, hl, hl + 9);
      M.copyWithin(0x8021, 0x69A0, 0x69AE);
      M[0x803C] = M[0x68A0];
      P.slot_screen_pos(0x8020);
    };
    // $69C9: the seven slots from $8020 handed back to their records.
    P.release_slots = function () {
      for (let hl = 0x8020; hl < 0x8100; hl += 0x20) P.release_slot(hl);
    };
    // $69DC: the doors of the room in $68A0 listed in the four bytes from $81D6 ($FF for none): each
    // door has two four-byte records at $78D6, one for each side, and the number stored is the pair's
    // number, with bit 7 set for the first of a pair.
    P.setup_doors = function () {
      for (let i = 0; i < 4; i++) M[0x81D6 + i] = 0xFF;
      let de = 0x81D6;
      const want = (M[0x68A0] * 4) & 0xFF;
      let c = 0;
      for (let i = 0, hl = 0x78D6; i < 0x7C; i++, hl += 4) {
        if ((M[hl] & 0xFC) === want) { M[de] = c ^ 0x80; de = (de + 1) & 0xFFFF; }
        const a = c ^ 0x80;
        c = (a & 0x80) ? a : (a + 1) & 0xFF;
      }
    };
    // $6A12: the address of door a's record: the pair a & $7F, the second record when bit 7 is set.
    P.door_record = function (a) {
      let hl = ((((a * 2) & 0xFF) * 4) + 0x78D6) & 0xFFFF;
      if (a & 0x80) hl = (hl & 0xFF00) + ((hl & 0xFF) + 4);
      return hl & 0xFFFF;
    };
    // $6A27: the tile array at $F0F8 (24 x 17) cleared.
    P.wipe_tiles = function () { M.fill(0, 0xF0F8, 0xF0F8 + 0x198); };
    // $6A35: the room in $68A0 built from its definition (address in the table at $6BAB): the tile
    // array cleared, the doors listed, the room's shape number copied to $81BE, its walls (four
    // bytes each) to $81BF on, its masks (seven bytes from $EA7C each, and $20) to $81DA on, and each
    // of its objects expanded into the tile array at its x and y.
    P.setup_room = function () {
      P.wipe_tiles();
      let hl = word(0x6BAB + ((M[0x68A0] * 2) & 0xFF));
      P.setup_doors();
      M[0x81BE] = M[hl]; hl++;
      const nb = M[hl];
      M[0x81BF] = nb;
      if (nb) { const n = (nb * 4 + 1) & 0xFF; M.copyWithin(0x81BF, hl, hl + n); hl += n; }
      else hl++;
      let de = 0x81DA;
      const nm = M[hl]; hl++;
      M[de] = nm;
      if (nm) {
        de++;
        for (let i = 0; i < nm; i++) {
          const src = 0xEA7C + M[hl + i] * 7;
          M.copyWithin(de, src, src + 7); de += 7;
          M[de++] = 0x20;
        }
        hl += nm;
      }
      const no = M[hl];
      if (!no) return;
      hl++;
      for (let i = 0; i < no; i++, hl += 3) {
        const obj = M[hl], x = M[hl + 1], y = M[hl + 2];
        P.expand_object(obj, (0xF0F8 + y * 24 + x) & 0xFFFF);
      }
    };
    // $6AB5: object a (its address in the table at $7095) written into the tile array at de, row by
    // row: a width and a height, then tile numbers, with $FF starting a run of one tile ($FF $8n t,
    // n times t), a rising run ($FF $4n t, t, t + 1 ... n of them) or a tile $FF ($FF $FF). Tile 0
    // leaves what is there, except in a rising run. The width is written into the code at $6AE7.
    P.expand_object = function (a, de) {
      let hl = word(0x7095 + ((a * 2) & 0xFF));
      const w = M[hl]; let c = M[hl + 1]; hl += 2;
      M[0x6AE7] = w;
      let b = w;
      const rowEnd = () => { b = M[0x6AE7]; de = (de + 0x18 - b) & 0xFFFF; c = (c - 1) & 0xFF; return c === 0; };
      for (;;) {
        let t = M[hl];
        if (t === 0xFF) {
          hl++;
          t = M[hl];
          if (t !== 0xFF) {
            const kind = t & 0xF0;
            if (kind >= 0x80) {
              let n = t & 0x7F; hl++; const tile = M[hl];
              for (;;) {
                if (tile) M[de] = tile;
                de = (de + 1) & 0xFFFF;
                if (--b === 0 && rowEnd()) return;
                n = (n - 1) & 0xFF;
                if (!n) break;
              }
              hl++; continue;
            }
            if (kind === 0x40) {
              M[0x6B28] = 0x3C;
              let n = t & 0x0F; hl++; let tile = M[hl];
              for (;;) {
                M[de] = tile; de = (de + 1) & 0xFFFF; tile = (tile + 1) & 0xFF;
                if (--b === 0 && rowEnd()) return;
                n = (n - 1) & 0xFF;
                if (!n) break;
              }
              hl++; continue;
            }
            t = kind;
          }
        }
        if (t) M[de] = t;
        hl++; de = (de + 1) & 0xFFFF;
        if (--b === 0 && rowEnd()) return;
      }
    };
    // $6B42: the tile array drawn into the window buffer at $F290: 16 rows of 24 tiles, each tile
    // eight bytes from $9768 (the tiles of the rooms), the buffer 24 bytes a line.
    P.draw_room_tiles = function () {
      let hl = 0xF290, de = 0xF0F8;
      for (let r = 0; r < 16; r++) {
        for (let x = 0; x < 24; x++) {
          let src = (M[de] * 8 + 0x9768) & 0xFFFF, dst = hl;
          for (let i = 0; i < 8; i++) { M[dst] = M[src]; dst = (dst + 0x18) & 0xFFFF; src = (src & 0xFF00) | ((src + 1) & 0xFF); }
          de++; hl++;
        }
        hl += 0xA8;
      }
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
