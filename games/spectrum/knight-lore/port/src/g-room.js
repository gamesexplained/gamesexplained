// Lives and rooms ($B544-$B565, $C46D-$C4A9, $C525-$C5C7, $D12A-$D236, $D320-$D3B4, $D3C6-$D4F1):
// a new game's start room and charms, a new life, and each room as Sabreman enters it: the room's
// fixed objects built from the room table, the charms and other things that can be carried brought
// in from the movables table and saved back on leaving, and Sabreman placed in the doorway he came
// through.
(function (root) {
'use strict';
const G = root.KLGroups = root.KLGroups || {};

G.room = function (P) {
  const M = P.M;
  const add = (a, b) => (a + b) & 255, sub = (a, b) => (a - b) & 255;
  const zero = (de, n) => { for (; n; n--) { P.wr(de, 0); de = (de + 1) & 0xFFFF; } return de; };

  // rotate_charm_list ($B544): the fourteen charms the cauldron asks for ($C27D) rotated by four to
  // seven places, from the seed
  P.def(0xB544, 'rotate_charm_list', () => {
    for (let c = (M[0x5BA0] & 3) | 4; c; c--) {
      const e = M[0xC27D];
      for (let k = 0; k < 13; k++) M[0xC27D + k] = M[0xC27E + k];
      M[0xC27D + 13] = e;
    }
    return { iy: 0xC27D + 13 };
  });
  // init_sun ($C46D): the sun at the start of its window
  P.def(0xC46D, 'init_sun', () => {
    const ix = 0xC44D;
    M[ix] = 0x58; M[ix + 0x1A] = 0xB0; M[ix + 0x1B] = 0x09;
    return { ix };
  });
  // scatter_charms ($C47E): each of the 32 movables ($6FF2, nine bytes each: type, where it starts,
  // where it is) a charm or an extra life by the seed plus the refresh register, counting on by
  // one, and put where it starts
  P.def(0xC47E, 'scatter_charms', () => {
    let e = add(M[0x5BA0], P.readR());
    for (let hl = 0x6FF2; hl < 0x7112; hl += 9) {
      M[hl] = (e & 7) | 0x60;
      e = add(e, 1);
      for (let k = 1; k <= 4; k++) M[hl + 4 + k] = M[hl + k];
    }
    return {};
  });
  // new_life ($D12A): Sabreman's two records from player_start, no change due, a life gone (none
  // left is the end of the game), and at night the types he materialises as moved on to the wolf's
  P.def(0xD12A, 'new_life', () => {
    for (let k = 0; k < 0x40; k++) M[0x5C08 + k] = M[0xD161 + k];
    M[0x5BB1] = 0;
    const lives = sub(M[0x5BBA], 1);
    M[0x5BBA] = lives;
    if (lives & 0x80) throw P.OVER;
    const ix = 0x5C08, c = ((M[0xC44D] >> 3) | (M[0xC44D] << 5)) & 0x20;
    M[ix + 0x10] = add(M[ix + 0x10] & 0x1F, c);
    M[ix + 0x30] = add(add(M[ix + 0x30] & 0x0F, c), 0x20);
    return { ix };
  });
  // init_player_records ($D1B1): player_start as a new game has it: Sabreman's legs and head
  // (player_init) materialising as a man (+$10, types $12 and $22) in the start room picked by the
  // seed (start_rooms)
  P.def(0xD1B1, 'init_player_records', () => {
    for (let k = 0; k < 8; k++) { M[0xD161 + k] = M[0xD1A1 + k]; M[0xD181 + k] = M[0xD1A9 + k]; }
    M[0xD171] = 0x12; M[0xD191] = 0x22;
    const a = M[0xD1E2 + (M[0x5BA0] & 3)];
    M[0xD169] = a; M[0xD189] = a;
    return { a };
  });
  // enter_room ($D1E6): the room left saved, the buffer cleared, the room built, its movables
  // brought in, Sabreman placed at the door, the room's state cleared, and the room drawn whole
  // at the end of the pass; the room marked visited
  P.def(0xD1E6, 'enter_room', r => {
    const ix = r.ix === undefined ? 0x5C08 : r.ix & 0xFFFF;
    if (M[0x5BB2]) P.save_movables({});
    P.clear_buffer({});
    P.build_room({ ix });
    P.load_movables({ ix });
    P.place_at_door({ ix });
    M[0x5BAF] = 0; M[0x5BB0] = 0; M[0x5BBD] = 0; M[0x5BBF] = 0;
    M[0x5BB7] = 1;
    M[0x5BC0] = M[0x5C10] & 1;
    P.mark_visited({});
    return { ix };
  });
  // mark_visited ($D219): the room's bit in rooms_visited set, by a SET whose bit the game writes
  // into its own code ($D235)
  P.def(0xD219, 'mark_visited', () => {
    const c = M[0x5C10];
    M[0xD235] = ((c & 7) << 3) | 0xC6;
    const hl = 0x5BE8 + (c >> 3);
    M[hl] |= 1 << ((M[0xD235] >> 3) & 7);
    return { hl };
  });

  // door_height ($D38C): of the room's arches (records 4, 6, 8 and 10, while their type is under 6),
  // the one whose X + Y is C: Sabreman (IX) stands at its height, his head 12 above
  const doorHeight = (ix, c) => {
    for (let b = 4, iy = 0x5C88; b; b--, iy += 0x40) {
      if (M[iy] >= 6) return;
      if (add(M[iy + 1], M[iy + 2]) === c) { M[ix + 3] = M[iy + 3]; M[ix + 0x23] = add(M[iy + 3], 0x0C); return; }
    }
  };
  // place_at_door ($D320): Sabreman (IX), who left the last room at one of its edges (X or Y 0 or
  // $FF), put just inside the matching edge of this one, at the doorway's height, his head over his
  // legs, both to be drawn
  P.def(0xD320, 'place_at_door', r => {
    const ix = r.ix & 0xFFFF;
    const l = sub(M[0x5BAB], 2), h = sub(M[0x5BAC], 2);
    const done = () => {
      M[ix + 7] |= 0x10; M[ix + 0x27] |= 0x10;
      M[ix + 0x21] = M[ix + 1]; M[ix + 0x22] = M[ix + 2];
      return {};
    };
    if (M[ix + 1] === 0) { doorHeight(ix, 0x37); M[ix + 1] = add(add(l, 0x80), M[ix + 4]); return done(); }
    if (M[ix + 1] === 0xFF) { doorHeight(ix, 0xAE); M[ix + 1] = sub(sub(0x80, l), M[ix + 4]); return done(); }
    if (M[ix + 2] === 0) { doorHeight(ix, 0x51); M[ix + 2] = add(add(h, 0x80), M[ix + 5]); return done(); }
    if (M[ix + 2] === 0xFF) { doorHeight(ix, 0xC8); M[ix + 2] = sub(sub(0x80, h), M[ix + 5]); return done(); }
    return {};
  });

  // build_room ($D3C6): the room IX stands in (+8) looked up in the room table ($6251: the room's
  // number, its length, its colour and size, its background groups, $FF, its object groups), its
  // colour, size and floor set, each background group's blocks ($6CE2) and each object group's
  // records ($6BD1), at the positions the room gives, written as records from $5C88, and the
  // records left over to $6107 cleared
  P.def(0xD3C6, 'build_room', r => {
    const ix = r.ix & 0xFFFF, room = M[ix + 8];
    let de = 0x5C88, hl = 0x6251;
    const rest = () => { while (de !== 0x6108) { de = zero(de, 32); P.count('zero32'); } return {}; };
    for (;;) {
      const a = M[hl]; hl = (hl + 1) & 0xFFFF;
      if (a === room) break;
      hl = (hl + M[hl]) & 0xFFFF;
      if (hl >= 0x6BD1) return rest();
    }
    let b = M[hl]; hl++;
    M[0x5BAD] = (M[hl] & 7) | 0x40;
    const c = M[hl] >> 3; hl++;
    const sz = 0x6248 + 3 * c;
    M[0x5BAB] = M[sz]; M[0x5BAC] = M[sz + 1]; M[0x5BAE] = M[sz + 2];
    b = sub(b, 2);
    for (;;) {
      const a = M[hl]; hl = (hl + 1) & 0xFFFF;
      if (a === 0xFF) break;
      let g = P.w(0x6CE2 + 2 * a);
      do {
        for (let k = 0; k < 8; k++) P.wr(de + k, M[g + k]);
        g = (g + 8) & 0xFFFF; de = (de + 8) & 0xFFFF;
        P.wr(de, room); de = (de + 1) & 0xFFFF;
        de = zero(de, 0x17);
        P.count('records');
      } while (M[g]);
      b = sub(b, 1);
      if (!b) return rest();
    }
    // the object groups: a byte of the group's template (bits 3-7) and count less one (bits 0-2),
    // then a position byte for each object
    b = sub(b, 1);
    let iy = de;
    for (;;) {
      let c2 = (M[hl] & 7) + 1;
      const a = M[hl]; hl++;
      b = sub(b, 1);
      let d = M[hl]; hl++;
      const tpl = P.w(0x6BD1 + ((a >> 2) & 0x3E));
      for (;;) {
        let t = tpl;
        do {
          M[iy] = M[t]; M[iy + 4] = M[t + 1]; M[iy + 5] = M[t + 2]; M[iy + 6] = M[t + 3]; M[iy + 7] = M[t + 4];
          t += 5;
          M[iy + 8] = room;
          M[iy + 1] = add(add(((d & 7) << 4), (M[t] & 1) << 3), 0x48);
          M[iy + 2] = add(add((((d >> 3) & 7) << 4), (M[t] & 2) << 2), 0x48);
          M[iy + 3] = add(M[0x5BAE], add((d >> 6) * 12, M[t]) & 0xFC);
          t++;
          for (let k = 9; k < 32; k++) P.wr(iy + k, 0);
          iy = (iy + 32) & 0xFFFF;
          P.count('records');
        } while (M[t]);
        b = sub(b, 1);
        if (!b) { de = iy; return rest(); }
        c2 = sub(c2, 1);
        if (!c2) break;
        d = M[hl]; hl++;
      }
    }
  });

  // load_movables ($C525): the movables in the room (+8 of IX) copied into the two records from $5C48,
  // with their sizes (5, 5, 12) and flags ($14) and a pointer back to their entry (+$10); the
  // records not used cleared
  P.def(0xC525, 'load_movables', r => {
    const ix = r.ix & 0xFFFF, room = M[ix + 8];
    let de = 0x5C48;
    for (let iy = 0x6FF2; iy < 0x7112; iy += 9) {
      if (!M[iy] || M[iy + 8] !== room) continue;
      P.wr(de, M[iy]);
      for (let k = 0; k < 3; k++) P.wr(de + 1 + k, M[iy + 5 + k]);
      P.wr(de + 4, 5); P.wr(de + 5, 5); P.wr(de + 6, 0x0C); P.wr(de + 7, 0x14);
      P.wr(de + 8, M[iy + 8]);
      zero(de + 9, 7);
      P.wr(de + 0x10, iy & 255); P.wr(de + 0x11, iy >> 8);
      zero(de + 0x12, 0x0E);
      de = (de + 32) & 0xFFFF;
    }
    while (de !== 0x5C88) de = zero(de, 32);
    return {};
  });
  // save_movables ($C591): the two movable records' types, places and rooms written back to their
  // entries in the movables table
  P.def(0xC591, 'save_movables', () => {
    for (let iy = 0x5C48; iy < 0x5C88; iy += 32) {
      if (!M[iy]) continue;
      const de = P.w(iy + 0x10);
      P.wr(de, M[iy]);
      for (let k = 0; k < 3; k++) P.wr(de + 5 + k, M[iy + 1 + k]);
      P.wr(de + 8, M[iy + 8]);
    }
    return {};
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
