// The location's tick and the actors ($8BF5-$917A): each kind of location's own routine (the table
// at $8BDD by kind: the letter wheels of a locked house, the gaming house's dice, the shelves of
// two kinds of room), then each actor on the active list: a door opening, a lamp or sign that
// lights at night.
//
// An actor's record is 15 bytes: the next record's address, its sprite (nought when it is free),
// its routine, its place (two words), its line in the view, the heading it was seen from, its
// sprite and mask, the room it is in, a counter and a flag.
(function (root) {
'use strict';
const G = root.DDGroups = root.DDGroups || {};
G.actors = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const copy = (s, d, n) => { for (let k = 0; k < n; k++) M[(d + k) & 0xFFFF] = M[(s + k) & 0xFFFF]; };

  // run_location_and_actors ($8BF5): the location's routine, then every actor's: a free one
  // (sprite nought) is unlinked as it is met
  P.def(0x8BF5, 'run_location_and_actors', () => {
    P.callFn(w(0x8BDD + 2 * M[0xB178]));
    let prev = 0xB133;
    for (;;) {
      const ix = w(prev);
      if (!ix) return;
      if (!M[ix + 2]) { P.free_actor(ix, prev); continue; }
      P.callFn(w(ix + 3), ix);
      prev = ix;
    }
  });
  // spawn_door_actor ($8C2D): an actor for the door being opened: its sprite the door's kind
  // ($B180), its place the door's, the heading and room it is seen from; false when no record is
  // free
  P.def(0x8C2D, 'spawn_door_actor', () => {
    const ix = P.alloc_actor();
    if (!ix) return false;
    M[0xB0EA]++;
    setw(ix + 3, 0x8CFE);
    M[ix + 2] = M[0xB180];
    let de = w(0xB17E), hl = w(0xB15A);
    const a = M[0xB160];
    M[ix + 0x0A] = a;
    if (a & 1) { hl = w(0xB15C); [de, hl] = [hl, de]; }
    setw(ix + 5, hl); setw(ix + 7, de);
    M[ix + 9] = 0x10;
    M[ix + 0x0C] = M[0xB16D];
    return true;
  });
  // expand_door_sprite ($8C72): frame a of the door sliding open, three bytes by 48 lines at $5B00,
  // cut from the door's sprite (five bytes wide, from its 41st byte): a whole byte more open each
  // two frames, half a byte on the odd ones
  P.def(0x8C72, 'expand_door_sprite', (a, ix) => {
    let hl = (w(0xBB8C + 4 * M[ix + 2]) + 0x29) & 0xFFFF, de = 0x5B00;
    if (a < 2) {
      for (let n = 0; n < 48; n++) { for (let k = 0; k < 3; k++) M[de++] = M[hl++]; hl += 2; }
    } else if (a < 4) {
      for (let n = 0; n < 48; n++) { hl++; M[de++] = M[hl++]; M[de++] = M[hl++]; M[de++] = 0xFF; hl += 2; }
    } else if (a < 6) {
      for (let n = 0; n < 48; n++) { hl += 2; M[de++] = M[hl++]; M[de++] = 0xFF; M[de++] = 0xFF; hl += 2; }
    } else {
      for (let k = 0; k < 0x90; k++) M[0x5B00 + k] = 0xFF;
    }
    if (!(a & 1)) return;
    for (let hl2 = 0x5B8F, b = 0x30; b; b--) {
      let c = 0xFF;
      for (let k = 0; k < 3; k++, hl2--) {
        const v = M[hl2];
        M[hl2] = ((v << 4) | (c & 15)) & 255;
        c = (c & 0xF0) | (v >> 4);
      }
    }
  });
  // door_actor ($8CFE): the door's frames from the table at $8CEA: the doorway open at frame 6
  // (bit 1 of $B19A), through it when the frames end (bit 2), the record freed; drawn when the
  // player is in the same room, facing the same way, on the door's line and within 35
  P.def(0x8CFE, 'door_actor', ix => {
    M[ix + 0x0D]++;
    const hl = 0x8CE9 + M[ix + 0x0D];
    const a = M[hl];
    if (a === 0xFF) {
      M[ix + 2] = 0;
      M[0xB0EA]--;
      if (!M[ix + 0x0E]) M[0xB19A] |= 4;
      return;
    }
    if (a === 6 && !M[ix + 0x0E]) M[0xB19A] |= 2;
    if (M[0xB16D] !== M[ix + 0x0C]) return;
    const h = M[0xB160];
    if (h !== M[ix + 0x0A]) return;
    let p, q;
    if (!(h & 1)) {
      if (w(0xB15A) !== w(ix + 5)) return;
      p = w(0xB15C); q = w(ix + 7);
    } else {
      if (w(0xB15C) !== w(ix + 7)) return;
      p = w(0xB15A); q = w(ix + 5);
    }
    if (P.abs_difference(p, q) >= 0x23) return;
    if (M[ix + 2] >= 0x94) return;
    P.expand_door_sprite(M[hl], ix);
    setw(0xBB8C, 0x5B00);
    M[0xBB8E] = 0x86;
    M[0xBB8F] = 3;
    P.draw_sprite_clipped(1, ix);
  });
  // lamp_actor ($8D9F): a lamp or sign in the street, kept while seen from the same heading and
  // within the view: its square of colour lit red, its sprite blank by day ($15), the flame flickering
  // between two by night ($A2, $A3) or in a room
  P.def(0x8D9F, 'lamp_actor', ix => {
    const a = M[0xB160];
    if (a !== M[ix + 0x0A]) { M[ix + 2] = 0; return; }
    let hl = (a & 1) ? w(0xB15A) : w(0xB15C), de = w(ix + 5);
    if (!(a & 2)) [hl, de] = [de, hl];
    let r = (hl - de + 0x21) & 0xFFFF;
    if (!r || (r & 0x8000) || r >= 0x42) { M[ix + 2] = 0; return; }
    const at = 0x5E24 + (r >> 1);
    const v = (M[at] & 0xF8) | 2;
    M[at] = v; M[at + 1] = v;
    let s;
    if (!M[0xB178]) {
      if (M[0xB0D6]) s = 0x15;
      else s = M[ix + 0x0B] === 0x15 ? 0xA2 : M[ix + 0x0B] ^ 1;
    } else s = M[ix + 0x0B] ^ 1;
    M[ix + 0x0B] = s;
    M[ix + 9] = 8;
    P.draw_sprite_clipped(1, ix);
  });
  // dice_board ($8E32): the gaming house's panel: the two bets, or the odds where nothing is bet
  P.def(0x8E32, 'dice_board', () => {
    P.show_text_window(0x8E14);
    if ((w(0xB0EE) + w(0xB0F0)) & 0xFFFF) { P.print_bcd(0xB0EE); P.print_inline(0x8E67); }
    else P.print_inline(0x8E47);
    P.print_inline(0x8E6F);
    if ((w(0xB0F2) + w(0xB0F4)) & 0xFFFF) { P.print_bcd(0xB0F2); P.print_inline(0x8E9A); }
    else P.print_inline(0x8E82);
  });
  // draw_die ($8EA0): a die or letter wheel (a record of 12 bytes): its glyph from the game's own
  // font at $FC00, (ix+0), from line (ix+4), one byte by one row, as sprite 0; seen only facing
  // heading 1, on its line and within 33
  P.def(0x8EA0, 'draw_die', ix => {
    if (M[0xB160] !== 1) return;
    setw(0xBB8C, (M[ix] * 8 + M[ix + 4] + 0xFC00) & 0xFFFF);
    if (w(0xB15C) !== w(ix + 7)) return;
    if (P.abs_difference(w(0xB15A), w(ix + 5)) >= 0x21) return;
    M[0xBB8F] = 1; M[0xBB8E] = 1;
    P.draw_sprite_clipped(1, ix);
  });
  // location_none ($8EED): kinds 0 to 3 have no routine of their own
  P.def(0x8EED, 'location_none', () => {});
  // letter_wheels ($8EEE): a locked house's three wheels, each turning on to the next letter (a to
  // z) while its shelf is empty, rolling two lines a tick
  P.def(0x8EEE, 'letter_wheels', () => {
    let hl = w(0xB16E) + 9, de = w(0xB170), ix = 0xBB3E;
    for (let b = 3; b; b--) {
      de++;
      let a;
      if (M[ix + 3] < 0x0D && M[de]) a = 0;
      else {
        a = (M[ix + 3] + 1) & 255;
        if (a >= 0x14) {
          let l = (M[hl] + 1) & 255;
          if (l >= 0x7B) l = 0x61;
          M[hl] = l;
          a = 0;
          M[ix + 4] = 0;
        } else if (a >= 0x11) M[ix + 4] = (M[ix + 4] + 2) & 255;
      }
      M[ix + 3] = a;
      M[ix] = M[hl];
      P.draw_die(ix);
      ix += 12; hl++;
    }
  });
  // gaming_house ($8F43): the dice: 80 ticks of "place your bets", "no more bets" and the two dice
  // set rolling for a count from FRAMES and the player's keys ($B11E), a die stopping as its count
  // runs out; then the throw: on 7 the house wins both bets; on 5, 6, 8 or 9 bet B is paid evens;
  // else bet A is paid two to one; a new round 41 ticks later
  P.def(0x8F43, 'gaming_house', () => {
    setw(0xB0EC, 0x0200);
    let ix = 0xBB62;
    const a = M[0xB0EB];
    if (!a) {
      M[0xB11D] = 0;
      for (let k = 0; k < 8; k++) M[0xBB7A + k] = 0xFF;
      P.show_message(0x8F67);
      return betting();
    }
    if (a < 0x50) return betting();
    if (a === 0x50) {
      M[0xB11D] = a;
      P.show_message(0x8FBC);
      const r = (M[0xB11E] + P.irqByte(0x5C78)) & 255;
      M[ix + 3] = ((r & 0x0F) + 0x12) & 255;
      M[ix + 0x0F] = (((r >> 4) & 0x0F) + 0x12) & 255;
      return betting();
    }
    if (a < 0x53) {
      for (let b = 2; b; b--, ix += 12) {
        if (!M[ix + 3]) continue;
        let v = (M[ix + 4] + 2) & 255;
        if (v >= 8) {
          let g = (M[ix] + 1) & 255;
          if (g >= M[ix + 2]) g = M[ix + 1];
          M[ix] = g;
          if (!--M[ix + 3]) M[0xB0EB]++;
          v = 0;
        }
        M[ix + 4] = v;
      }
      return showDice();
    }
    if (a !== 0x5A) return betting();
    M[0xB11D] = 0;
    M[0xB0EB] = 0xD7;
    P.show_message(0x9030);
    ix = 0xBB62;
    const sum = (M[ix] + M[ix + 0x0C] - 0xA0) & 255;
    P.OUT_NUM_1(sum);
    P.print_inline(0x9043);
    const back = at => { const v = M[at]; M[at] = 0; return v; };
    if (sum === 7) return houseWins();
    if (sum >= 5 && sum < 10) {
      if (P.all_zero(0x90A6)) return houseWins();
      copy(0xB0F2, 0xBB88, 4);
      P.bcd_add_capped(0xB0F2, 0xBB88);
      P.print_inline(0x90C2);
      P.print_bcd(0xBB88);
      P.zero_bytes(0x90D3);
      if (back(w(0xB170) + 1)) P.draw_whole_view();
      return betting();
    }
    if (P.all_zero(0x905A)) return houseWins();
    copy(0xB0EE, 0xBB88, 4);
    P.bcd_add_capped(0xBB88, 0xBB88);
    P.bcd_add_capped(0xB0EE, 0xBB88);
    P.print_inline(0x9080);
    P.print_bcd(0xBB88);
    P.zero_bytes(0x9091);
    if (back(w(0xB170) + 2)) P.draw_whole_view();
    return betting();
  });
  // $90E4: both bets lost
  const houseWins = () => {
    P.zero_bytes(0x90E7);
    const hl = w(0xB170) + 1;
    let a = M[hl]; M[hl] = 0;
    a |= M[hl + 1]; M[hl + 1] = 0;
    if (a) P.draw_whole_view();
    P.print_inline(0x90FB);
    return betting();
  };
  // $8F77: the round's tick counted; $8F7B: the two dice drawn, and the board's panel when the
  // bets have changed since it was last drawn ($BB7A) or the screen was drawn afresh ($7F6E)
  const betting = () => { M[0xB0EB]++; return showDice(); };
  const showDice = () => {
    for (let ix = 0xBB62, b = 2; b; b--, ix += 12) P.draw_die(ix);
    let k = 0;
    if (!M[0x7F6E]) {
      while (k < 8 && M[0xBB7A + k] === M[0xB0EE + k]) k++;
      if (k === 8) return;
    }
    copy(0xB0EE + k, 0xBB7A + k, 8 - k);
    M[0x7F6E] = 0;
    P.dice_board();
  };
  // shelf_room ($9109): a room with one shelf: the thing wanted put on it swaps for the room's prize
  P.def(0x9109, 'shelf_room', () => {
    const ix = w(0xB170);
    let a = M[ix + 1] & 0x7F;
    if (!a) return;
    if (a ^ M[ix + 4]) return;
    M[ix + 3] = 0;
    M[ix + 1] = M[ix + 2];
    copy(w(0xB16E) + 7, 0xB105, 3);
    P.draw_whole_view();
  });
  // four_shelves ($9132): a room of four shelves: a thing put on the first shelf that one of the four
  // wants is taken to its own; when all four are filled, the prize appears on the first
  P.def(0x9132, 'four_shelves', () => {
    let ix = w(0xB170);
    const a = M[ix + 1] & 0x7F;
    if (!a) return;
    let hl = 0xB0FD, b = 4;
    for (; b; b--, ix += 3, hl += 9) if (a === M[ix + 4]) break;
    if (!b) return;
    M[hl] = M[ix + 5];
    M[ix + 3] = 0;
    ix = w(0xB170);
    M[ix + 1] = 0;
    if (M[ix + 3] | M[ix + 6] | M[ix + 9] | M[ix + 0x0C]) return P.draw_whole_view();
    M[ix + 1] = M[ix + 2];
    return P.draw_whole_view();
  });
  // location_rooms ($917A): kinds 8 to 11 have no routine of their own
  P.def(0x917A, 'location_rooms', () => {});
};
})(typeof window !== 'undefined' ? window : globalThis);
