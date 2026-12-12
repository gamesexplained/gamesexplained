/* port/src/items.js */
// The items the hero carries ($7AC9-$7CBD): fire with a direction picks up, drops or uses one; each
// item has a seven-byte record at $76C8 (its number and flags, its room, x, y and height, and two
// bytes of screen position).
(function (G) {
  'use strict';
  const TGE = G.TGE;
  TGE.parts.push(function (P, M) {
    const word = a => TGE.word(M, a), setWord = (a, v) => TGE.setWord(M, a, v);
    // $7AC9: fire with up picks up, with down drops, with left uses the first item, with right
    // the second.
    P.fire_action = function (a) {
      if (a === 0x0A) P.pick_up();
      else if (a === 0x0B) P.drop_item();
      else if (a === 0x0C) P.use_first();
      else if (a === 0x0F) P.use_second();
    };
    P.use_second = function () { P.use_item(M[0x8216]); };
    P.use_first = function () { P.use_item(M[0x8215]); };
    // $7AF8: item a's routine from the table at $7B16, after the hero's position is copied to $81A4.
    const USES = { 0xB417: 'use_snips', 0xB3F6: 'use_shovel', 0xB495: 'use_lockpick', 0xEFCB: 'use_papers',
      0xB3A8: 'use_bribe', 0xB3E1: 'use_uniform', 0xB3C4: 'use_poison', 0xB4AE: 'use_red_key',
      0xB4B2: 'use_yellow_key', 0xB4B6: 'use_green_key', 0xB387: 'use_parcel', 0x7AEF: 'nothing' };
    P.nothing = function () {};
    P.use_item = function (a) {
      if (a === 0xFF) return;
      const h = word(0x7B16 + ((a * 2) & 0xFF));
      M.copyWithin(0x81A4, 0x800F, 0x8015);
      // The flags the routine starts with, which the keys' routine pushes and queues its message
      // with: sign and zero from doubling a, and bits 3 and 5 as the LDIR leaves them, from the
      // routine's low byte plus the last byte copied.
      const s = ((h & 0xFF) + M[0x8014]) & 0xFF, a2 = (a * 2) & 0xFF;
      P.leak.f = (a2 & 0x80) | (a2 ? 0 : 0x40) | (s & 0x08) | ((s & 0x02) << 4);
      P.call_at(h, USES);
    };
    // $7B36: an item near enough picked up into a free hand.
    P.pick_up = function () {
      if (M[0x8215] !== 0xFF && M[0x8216] !== 0xFF) return;
      const hl = P.find_nearby_item();
      if (hl === null) return;
      const de = M[0x8215] === 0xFF ? 0x8215 : 0x8216;
      M[de] = M[hl] & 0x1F;
      if (M[0x68A0] === 0) P.redraw_map();
      else { P.setup_room(); P.draw_room_tiles(); P.set_window_colour(P.window_colour()); }
      if (!(M[hl] & 0x80)) { M[hl] |= 0x80; P.reward_small(); }
      M[hl + 1] = 0; M[hl + 5] = 0; M[hl + 6] = 0;
      P.draw_hands();
      P.beep(0x30, 0x30);
    };
    // $7B8B: the first item held dropped where the hero stands.
    P.drop_item = function () {
      const a = M[0x8215];
      if (a === 0xFF) return;
      if (a === 6) setWord(0x8015, 0xCE2E);
      M[0x8215] = M[0x8216]; M[0x8216] = 0xFF;
      P.draw_hands();
      P.beep(0x30, 0x40);
      P.set_window_colour(P.window_colour());
      P.drop_at_hero(a);
    };
    // $7BB5: item a put down in the hero's room, at his place.
    P.drop_at_hero = function (a) {
      let hl = P.item_record(a) + 1;
      const room = M[hl] = M[0x68A0];
      if (room) return P.drop_indoors(hl);
      P.pos_to_small(0x800F, hl + 1);
      M[hl + 3] = 0;
      P.item_screen_pos_out(hl + 3);
    };
    // $7BD0: an item's screen position outdoors, hl at its height.
    P.item_screen_pos_out = function (hl) {
      const x = M[hl - 2], y = M[hl - 1], h = M[hl];
      M[hl + 1] = P.leak.c = ((0x40 + y - x) * 2) & 0xFF;
      M[hl + 2] = (0 - x - y - h) & 0xFF;
    };
    // $7BE4: indoors, at the low bytes of the hero's x and y, height 5.
    P.drop_indoors = function (hl) {
      M[hl + 1] = M[0x800F]; M[hl + 2] = M[0x8011]; M[hl + 3] = 5;
      P.item_screen_pos_in(hl + 3);
    };
    // $7BF2: an item's screen position indoors, hl at its height, divided down by 8 and rounded.
    P.item_screen_pos_in = function (hl) {
      const x = M[hl - 2], y = M[hl - 1], h = M[hl];
      let v = ((0x200 + y - x) * 2) & 0xFFFF;
      const first = P.div8_round(v & 0xFF, v >> 8).a;
      v = (0x800 - x - y - h) & 0xFFFF;
      M[hl + 2] = P.div8_round(v & 0xFF, v >> 8).a;
      P.leak.c = (((v >> 8) + ((v & 0xFF) + 4 > 0xFF ? 1 : 0)) & 0xFF) >> 3;
      M[hl + 1] = first;
    };
    // $7C26: item a's record.
    P.item_record = function (a) { return (0x76C8 + ((a * 7) & 0xFF)) & 0xFFFF; };
    // $7C33: both hands drawn.
    P.draw_hands = function () { P.draw_held(0x5087, M[0x8215]); P.draw_held(0x508A, M[0x8216]); };
    // $7C46: held item a drawn at hl, 2 bytes by 16 lines, with its colour.
    P.draw_held = function (hl, a) {
      P.wipe_block(2, 0x10, hl);
      if (a === 0xFF) return;
      const at = 0x5A00 | (hl & 0xFF), col = M[(0xDD69 + a) & 0xFFFF];
      M[at] = col; M[at + 1] = col; M[at | 0x20] = col; M[(at | 0x20) + 1] = col;
      const r = 0xDD7D + ((a * 6) & 0xFF);
      P.plot_bitmap(M[r], M[r + 1], word(r + 2), hl);
    };
    // $7C82: the first item marked near (bit 7 of its room byte) within reach of the hero: its
    // record, or null.
    P.find_nearby_item = function () {
      const c = M[0x68A0] ? 6 : 1;
      for (let i = 0, hl = 0x76C9; i < 16; i++, hl += 7) {
        if (!(M[hl] & 0x80)) continue;
        let ok = true;
        for (let k = 0; k < 2; k++) {
          const v = M[0x81B8 + k], it = M[hl + 1 + k];
          if (((v - c) & 0xFF) >= it) { ok = false; break; }
          if (((v - c + 2 * c) & 0xFF) < it) { ok = false; break; }
        }
        if (ok) return hl - 1;
      }
      return null;
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
