// The game's tick and the player's actions ($8121-$8BDC): the day and the bank's interest, the
// message box's timer, then whichever the tick is busy with (going through a door, being caught,
// an offer waiting for its answer, a search) or the keys: turning, selecting, offering, picking up
// and dropping, walking along the street and turning into another; going through doors into
// rooms, shops and houses; buying, selling and trading with the characters.
//
// The game often ends a tick by jumping to a routine that draws and returns for it (draw_scene,
// $9F13; draw_scene_pose, $9F16); the port calls it and returns.
(function (root) {
'use strict';
const G = root.DDGroups = root.DDGroups || {};
G.actions = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const copy = (s, d, n) => { for (let k = 0; k < n; k++) M[(d + k) & 0xFFFF] = M[(s + k) & 0xFFFF]; };
  // CPIR over the three things carried ($B14F) for a: the address after the match, or 0
  const carried = a => { for (let k = 0; k < 3; k++) if (M[0xB14F + k] === a) return 0xB150 + k; return 0; };
  // a call through a word of a table (JP (HL) at $7907) to a routine that does not wait
  const callFn = (a, ...args) => {
    const name = P.CODE[a];
    if (!name) throw new Error('the port has no routine at $' + a.toString(16));
    return P[name](...args);
  };
  P.callFn = callFn;

  // game_tick ($8121): the tick's work; see the file's head
  P.def(0x8121, 'game_tick', () => {
    // day and night: FRAMES's bit 13 (about 164 seconds each); at each nightfall the bank's interest, a
    // hundredth of the balance, and the panel drawn again when there is a balance
    if (P.irqByte(0x5C79) & 0x20) M[0xB0D6] = 1;
    else if (M[0xB0D6]) {
      M[0xB0D6] = 0;
      P.bcd_add_capped(0xB0D7, 0xB0D8);
      if (!P.all_zero(0x813C)) P.draw_inventory_panel();
    }
    if (M[0xB19B]) {
      M[0xB19B]--;
      if (!M[0xB19B]) P.zero_bytes(0x8155);
    }
    if (M[0xB19A] & 1) return P.doorway_mode();
    if (M[0xB0E8]) return P.caught_stealing();
    if (M[0xB0DC]) return P.offer_countdown();
    if (M[0xB0E9]) return P.search_view();
    P.read_controls();
    if (M[0xB12A] && P.try_door()) return;
    if (M[0xB15E] === 0x10 && M[0xB120]) M[0xB129] = M[0xB120] | 8;
    let a = M[0xB129] & 0x0C;
    if (a) {
      // turning: once for each press
      if (M[0xBB2D] & 0x0C) return P.draw_scene_with_player();
      M[0xBB2D] = M[0xB129];
      a = M[0xB129] & 0x0C;
      if (a === 0x0C) return P.draw_scene_with_player();
      M[0xB160] = (a & 4 ? M[0xB160] + 1 : M[0xB160] - 1) & 3;
      return P.draw_screen();
    }
    if ((M[0xB129] & 0xF0) && !(M[0xBB2D] & 0x70)) {
      if ((M[0xB129] & 0x80) && !(M[0xBB2D] & 0x80)) P.select_next();
      else {
        M[0xBB2D] = M[0xB129];
        if (M[0xB129] & 0x10) P.offer_selected();
        if (M[0xB0DC]) return P.draw_player_pose();
        a = M[0xB129] & 0x60;
        if (a !== 0x60) {
          if (a & 0x20) P.pick_up();
          else if (a & 0x40) P.drop();
        }
      }
    }
    M[0xBB2D] = M[0xB129];
    // walking: only in the poses that can (the table at $811A)
    let k = 0;
    while (k < 7 && M[0x811A + k] !== M[0xB15E]) k++;
    if (k === 7) return P.advance_walk_pose();
    let hl = (M[0xB160] & 1) ? w(0xB15A) : w(0xB15C);
    const de = (M[0xB160] & 2) ? 0xFFF9 : 7;
    a = M[0xB129] & 3;
    if (a === 3) a = 0;
    M[0xBB88] = a;
    const pose = M[0xB15E];
    const ix = w(0xB165);
    if (pose === 4 || pose === 0x0B) {
      // in mid stride: on, or a turn into the street ahead where the street ends
      M[0xBB2E] = M[0xB15E];
      const r = (M[0xB162] === 2 ? hl - de : hl + de) & 0xFFFF;
      // strictly inside the street (or the sum at or below nought): on if the keys still say so
      const on = (r & 0x8000) || !r || (w(ix + 2) < r && r < w(ix + 4));
      if (on && M[0xBB88] === M[0xB162]) return P.advance_walk_pose();
      M[0xB15E] = 0x10;
      return P.walk_step();
    }
    if (pose === 7 || pose === 0x0E) return P.advance_walk_pose();
    if (!M[0xBB88]) return P.draw_player_pose();
    if (M[0xBB88] !== M[0xB162] && M[0xB15E] === 0x10) {
      M[0xB15E] = 0x13;
      M[0xB163] = M[0xB160] ^ 2;
      return P.draw_player_pose();
    }
    const r = (M[0xBB88] === 2 ? hl - de : hl + de) & 0xFFFF;
    let walk = true;
    if (!(r & 0x8000) && r) walk = !(r < w(ix + 2)) && r <= w(ix + 4);
    M[0xB162] = M[0xBB88];
    const c = M[0xBB88] === 1 ? 1 : 0xFF;
    M[0xB163] = (M[0xB160] + c) & 3;
    if (!walk) { M[0xB15E] = 0x10; return P.draw_player_pose(); }
    M[0xB15E] = (M[0xBB2E] + 2) & 255;
    return P.walk_step();
  });
  // advance_walk_pose ($8336): the next frame of the walk, $02 to $0E (not 1 or 8), a step, the
  // player drawn
  P.def(0x8336, 'advance_walk_pose', () => {
    let a = M[0xB15E];
    do { a = (a + 1) & 255; if (a === 0x0F) a = 2; } while (a === 1 || a === 8);
    M[0xB15E] = a;
    return P.walk_step();
  });
  // walk_step ($834B) and draw_player_pose ($834E)
  P.def(0x834B, 'walk_step', () => { P.scroll_view(); return P.draw_player_pose(); });
  P.def(0x834E, 'draw_player_pose', () => P.draw_scene_pose(M[0xB15E]));

  // offer_selected ($8354): an offer begins: the player faces the camera (or away), 22 ticks to
  // wait for the answer, the selected line of the panel flashing, and what is offered asked:
  // "iridi?" for money, "searching..." for the telestone, else the thing's name
  P.def(0x8354, 'offer_selected', () => {
    if (M[0xB0DC]) return;
    M[0xB15E] = 0x12;
    const a = M[0x5E56] | M[0x5E57];
    if (!(a & 0x10) && (M[0xB160] & 2)) M[0xB15E]++;
    M[0xB0DC] = 0x16;
    setw(0xB0E2, 0);
    M[0x5A81 + 32 * M[0xB152]] |= 0x80;
    if (!M[0xB152]) {
      M[0xB0DD] = 0;
      P.show_message(0x8397);
      return;
    }
    P.show_message(0x83A2);
    const it = M[0xB14E + M[0xB152]];
    M[0xB0DD] = it;
    if (it === 0x18) {
      M[0xB0E9] = 0x3C;
      P.print_inline(0x83BC);
      return;
    }
    P.print_string(P.item_name(it));
    P.print_char(0x3F);
  });
  // offer_countdown ($83D5): the wait; then the answer: from the shop's keeper when something is in
  // front, from the character the offer reached, or "no answer!"
  P.def(0x83D5, 'offer_countdown', () => {
    if (--M[0xB0DC]) return P.draw_scene_with_player();
    if (M[0xB0DD] === 0x18) return P.search_view();
    if (!((M[0x5E56] | M[0x5E57]) & 0x10)) {
      if (w(0xB0E2)) return P.offer_to_character();
      P.show_message_at_10(0x83F8);
      return after();
    }
    const kind = M[0xB178];
    if (kind === 1) {
      // a shop: the thing on sale bought for its price, or offered money for nothing
      if (!carried(M[0xB0DE] | 0x80)) { P.show_message_at_10(0x841F); return after(); }
      if (!M[0xB152]) {
        if (P.bcd_subtract(0xB153, 0xB0E4)) { P.not_enough(); return after(); }
        const hl = carried(M[0xB0DE] | 0x80) - 1;
        M[hl] &= 0x7F;
        return thankYou();
      }
      return refuse();
    }
    if (kind === 2) {
      // a buyer: the thing it buys, sold for the price
      if (!M[0xB152]) return refuse();
      const hl = 0xB14E + M[0xB152];
      if ((M[hl] & 0x7F) !== M[0xB0DE]) return refuse();
      M[hl] = 0;
      P.bcd_add_capped(0xB153, 0xB0E4);
      return thankYou();
    }
    return thankYou();
  });
  // $8429: the panel drawn again, and the scene
  const after = () => { P.draw_inventory_panel(); return P.draw_scene_with_player(); };
  P.offer_done = after;
  // $8435: "no thank you" for money, "i dont want <thing>s" for a thing
  const refuse = () => {
    if (!M[0xB152]) { P.show_message_at_10(0x845E); return after(); }
    P.show_message_at_10(0x843E);
    P.print_string(P.item_name(M[0xB0DD]));
    P.print_char(0x73);
    return after();
  };
  P.offer_refused = refuse;
  // $848D: "thank you"
  const thankYou = () => { P.show_message_at_10(0x8490); return after(); };
  // offer_to_character ($84E2): the character the offer reached: a rat takes nothing; money is
  // all given away ("how generous!"); a thing goes to the character's own handler in the table at
  // $84CA, with bc the panel's slot
  P.def(0x84E2, 'offer_to_character', () => {
    const ix = w(0xB0E2);
    setw(0xB0E2, 0);
    if (M[ix + 0x13] & 0x10) { P.show_message_at_10(0x8530); return after(); }
    if (!M[0xB152]) {
      setw(0xB153, 0); setw(0xB155, 0);
      return generous();
    }
    const bc = 0xB14E + M[0xB152];
    return callFn(w(0x84CA + 2 * M[ix + 0x0E]), bc, ix);
  });
  // $8501: "how generous!"
  const generous = () => { P.show_message_at_10(0x8504); return after(); };
  // search_view ($8544): the telestone: for 60 ticks the view from skar's place (the first
  // character's record), the player's own place kept at $BCB4 and put back after
  P.def(0x8544, 'search_view', () => {
    if (M[0xB0E9] === 0x3C) {
      M[0xB0E9]--;
      copy(0xB158, 0xBCB4, 0x18);
      copy(0xB94A, 0xB15A, 4);
      P.enter_location(1);
      M[0xB16D] = M[0xB95D];
      M[0xB160] = M[0xB947] ^ 1;
      P.find_segment();
      M[0xB17B] = 8;
      P.draw_whole_view();
      P.fill_view_attrs();
      return P.draw_scene_pose(0);
    }
    if (--M[0xB0E9]) return P.draw_scene_with_player();
    copy(0xBCB4, 0xB158, 0x18);
    P.enter_location(M[0xB158]);
    return P.draw_screen();
  });
  // try_door ($85AE): ENTER: a door within four of the player among the six in view ($B182); its
  // room's record in the graph at $B5C4 ($BB2F) and the door's own in it ($BB31, $BB33): "locked"
  // without its key; the location's exit check; a door actor to open it; then the doorway. True
  // when the tick ends here (the player drawn facing the door)
  P.def(0x85AE, 'try_door', () => {
    const de = (M[0xB160] & 1) ? w(0xB15A) : w(0xB15C);
    let ix = 0xB182, n = 6;
    for (; n; n--, ix += 4) if (P.abs_difference(w(ix), de) < 4) break;
    if (!n) return false;
    copy(ix, 0xB17E, 4);
    ix = 0xB5C4;
    for (let b = M[0xB181]; b; b--) ix += M[ix];
    setw(0xBB2F, ix);
    let c = M[ix + 1];
    ix += M[0x85A0 + (c >> 4)];
    if (!(c & 0x0F)) ix = 0x85AC;
    setw(0xBB31, ix);
    const b = M[0xB160] ^ 2;
    for (let k = b; k; k--) {
      const out = c & 1;
      c = (c >> 1) | (out << 7);
      if (out) {
        const t = M[ix] & 0x0F;
        ix += t === 0 ? 7 : t === 1 ? 3 : 2;
      }
    }
    const key = M[ix + 1];
    if (key && !carried(key)) { P.show_message(0x8659); return false; }
    setw(0xBB33, ix);
    if (callFn(w(0xB179))) return false;
    if (!P.spawn_door_actor()) return false;
    M[0xB19A] = 1;
    M[0xB163] = M[0xB160];
    M[0xB15E] = 0x12;
    P.draw_scene_pose(0x12);
    return true;
  });
  // doorway_mode ($8684): the door opening: through it once it is open (bit 2), the player drawn
  // facing it meanwhile, or as nothing (bit 1, the door's frame drawn instead)
  P.def(0x8684, 'doorway_mode', () => {
    if (M[0xB19A] & 4) return P.go_through_door();
    if (!(M[0xB19A] & 2)) return P.draw_player_pose();
    return P.draw_scene_pose(0);
  });
  // go_through_door ($871A): out to a street (the door's own place and location), or into a room
  // built from its record: nine wall textures from the room's number, the four walls' doors and
  // shelves set in the room's template ($8695), then enter_room
  P.def(0x871A, 'go_through_door', () => {
    M[0xB19A] = 0; M[0xB0E8] = 0;
    let ix = w(0xBB2F);
    const shape = (M[ix + 1] >> 4) & 0x0F;
    M[0x8719] = shape;
    if (!shape) {
      ix = w(0xBB33);
      copy(ix + 3, 0xB15A, 4);
      P.enter_location(M[ix + 2]);
      M[0xB16D] = 0;
      M[0xB15E] = 0x12;
      return P.draw_screen();
    }
    return P.build_room_exits(ix);
  });
  // build_room_exits ($8759)
  P.def(0x8759, 'build_room_exits', ix => {
    let c = M[0xB181], hl = 0xB0F9;
    for (let b = 9; b; b--) {
      c = (c + 0x6F) & 255;
      let a = c & 0x0F;
      if (a >= 9) a = 3;
      M[hl++] = (a + 0x58) & 255;
      c = ((c >> 1) | (c << 7)) & 255;
    }
    copy(0xB0F9, 0xB102, 0x1B);
    c = M[0x8715 + M[0xB160]];
    if (M[ix + 1] & 0x0F) c = M[ix + 1] & 0x0F;
    const t = 0x86A5 + 8 * M[0x8719];
    copy(t, 0x869D, 4);
    copy(t + 4, 0x86A9, 4);
    hl = 0x8695;
    ix = w(0xBB31);
    for (let b = 4; b; b--) {
      const out = c & 1;
      c = ((c >> 1) | (out << 7)) & 255;
      let a, bc;
      if (!out) { hl += 4; a = 5; bc = 0; }
      else {
        const kind = M[ix] & 0x0F;
        if (kind === 0) {
          const de = w(hl); hl += 2;
          copy(ix, de, 7);
          a = 0; bc = 7;
        } else if (kind === 1) {
          hl += 2; bc = 3; a = M[ix + 2];
        } else {
          const d = w(hl); hl += 2;
          M[d + 1] = M[ix + 1];
          M[d] = 0;
          M[d + 2] = M[0xB158];
          let e = w(w(0xB165)), h = w(0xB17E);
          if (!(M[0xB160] & 1)) [e, h] = [h, e];
          setw(d + 3, h); setw(d + 5, e);
          bc = 2; a = 0;
        }
        M[w(hl)] = a; hl += 2;
        a = (((M[ix] >> 4) & 0x0F) + 0x92) & 255;
      }
      M[w(hl)] = a; hl += 2;
      ix += bc;
    }
    return P.enter_room();
  });
  // enter_room ($884B): the room's number and record, the player at the door's place for the
  // heading ($8705), the location of the room's shape, a beep, the room's colour; then the
  // room's things by its kind (a shop's thing and its price, ten to the power of the price's top
  // digit; a buyer's; the dice; the shelves), and the screen drawn
  P.def(0x884B, 'enter_room', () => {
    let ix = w(0xBB2F);
    M[0xB16D] = M[0xB181];
    setw(0xB16E, ix);
    copy(0x8705 + 4 * M[0xB160], 0xB15A, 4);
    P.enter_location((M[0x8719] + 1) & 255);
    P.BEEPER(0x0007, 0x0159);
    ix = w(0xBB2F);
    M[0xB17B] = M[ix + 2];
    const k = M[0x8719];
    let hl;
    const shop = () => {
      setw(0xB170, 0xBB37);
      M[0xB0DE] = M[ix + 3];
      setw(0xB0E6, 0);
      setw(0xB0E4, w(ix + 4));
      if (M[ix + 5]) return P.draw_screen();
      const l = M[ix + 4];
      M[0xB0E4] = l & 0x0F;
      let c = (l >> 4) & 0x0F;
      do {
        let a = 0;
        for (let b = 0; b < 4; b++) {
          const v = M[0xB0E4 + b];
          M[0xB0E4 + b] = ((v << 4) | (a & 15)) & 255;
          a = v >> 4;
        }
        c = (c - 1) & 255;
      } while (c);
      return P.draw_screen();
    };
    if (k === 1) {
      const a = M[ix + 3] | 0x80;
      M[0xBB38] = a; M[0xBB39] = a; M[0xBB3A] = 0; M[0xBB3B] = 0;
      return shop();
    }
    if (k === 2) { P.zero_bytes(0x88E4); return shop(); }
    if (k === 0x0B || k === 3) {
      const a = M[ix + 3];
      if (a) { for (let n = 0; n < 9; n++) M[0xB102 + n] = 0x7C; M[0xB106] = a; }
      hl = w(0xBB2F) + 3;
    } else if (k === 4 || k === 8 || k === 9 || k === 0x0A || k === 5 || k === 6) {
      if (k === 5) P.zero_bytes(0x8926);
      if (k === 6) {
        for (let n = 0; n < 9; n++) M[0xB102 + n] = 0x7C;
        M[0xB106] = M[ix + 5];
        if (!M[ix + 5]) copy(w(0xBB2F) + 7, 0xB105, 3);
      }
      hl = w(0xBB2F) + 2;
    } else {
      for (let n = 0; n < 0x24; n++) M[0xB0F9 + n] = 0x7C;
      let d = 0xB0FD;
      for (let b = 4; b; b--, d += 9, ix += 3) M[d] = M[ix + 5] || M[ix + 7];
      hl = w(0xBB2F) + 2;
    }
    setw(0xB170, hl & 0xFFFF);
    copy(0xB14F, 0xBB38, 3);
    return P.draw_screen();
  });
  // caught_stealing ($8997): the yeoman's 15 ticks: "halt for the yeoman!", the player facing the
  // camera; then "thievery is costly..": everything carried and all the money taken
  P.def(0x8997, 'caught_stealing', () => {
    let a = M[0xB0E8];
    if (a === 1) {
      P.show_message_at_10(0x89A1);
      M[0xB15E] = 0x12;
      if (M[0xB160] & 2) M[0xB15E]++;
      a = 1;
    }
    a = (a + 1) & 255;
    M[0xB0E8] = a;
    if (a < 0x0F) return P.draw_player_pose();
    P.show_message_at_10(0x89D1);
    M[0xB0E8] = 0;
    P.zero_bytes(0x89ED);
    P.zero_bytes(0x89F3);
    return after();
  });

  // ---- the exit checks, one for each kind of location (the record's word at +5, $B179): true
  // (not zero) when the player may not leave
  // exit_free ($89F9): money selected if nothing is
  P.def(0x89F9, 'exit_free', () => { if (!M[0xB152]) M[0xB152] = 1; return false; });
  // exit_shop ($8A04): leaving with the shop's thing unpaid: "locked" for the two the shops lock
  // in ($14 and $37), else "stop thief!" and out
  P.def(0x8A04, 'exit_shop', () => {
    const a = M[0xB0DE] | 0x80;
    if (!carried(a)) return P.exit_free();
    if (a === 0x94 || a === 0xB7) return locked();
    P.show_message_at_10(0x8A20);
    return P.exit_free();
  });
  // exit_deposit ($8A2E): a deposit house: leaving without what was brought in costs 50
  P.def(0x8A2E, 'exit_deposit', () => {
    copy(0xBB38, 0xBB3B, 3);
    for (let de = 0xB14F, c = 3; c; c--, de++) {
      for (let hl = 0xBB3B, b = 3; b; b--, hl++) if (M[de] === M[hl]) { M[hl] = 0; b = 1; }
    }
    let n = 0;
    for (let k = 0; k < 3; k++) if (M[0xBB3B + k]) n++;
    if (!n) return P.exit_free();
    if (P.bcd_subtract_de(0xB153, 0x0050)) return P.not_enough();
    P.show_message_at_10(0x8A84);
    return P.exit_free();
  });
  // not_enough ($8A6F)
  P.def(0x8A6F, 'not_enough', () => { P.show_message_at_10(0x8A72); return true; });
  // exit_locked ($8A9A): through the door facing the right way, open only when the room's three
  // things are as its three wanted ones
  P.def(0x8A9A, 'exit_locked', () => {
    if (M[0xB160] !== 1) return P.exit_free();
    const ix = w(0xB16E);
    for (let k = 0; k < 3; k++) if (M[ix + 6 + k] !== M[ix + 9 + k]) return locked();
    return P.exit_free();
  });
  // $8AB7: "locked"
  const locked = () => { P.show_message(0x8ABA); return true; };
  // exit_portal ($8AC4): through it the right way, a fee of 200
  P.def(0x8AC4, 'exit_portal', () => {
    if (M[0xB160] !== 1) return P.exit_free();
    if (P.bcd_subtract_de(0xB153, 0x0200)) return P.not_enough();
    P.show_message(0x8ADB);
    return P.exit_free();
  });
  // exit_pearl ($8AF1): with the pearl ($32) only with $14 too
  P.def(0x8AF1, 'exit_pearl', () => {
    if (!carried(0x32)) return P.exit_free();
    if (carried(0x14)) return P.exit_free();
    return locked();
  });

  // ---- the characters' answers to an offer (the table at $84CA by character), bc the panel's
  // slot, ix the character's record; e the thing wanted, d the thing given for it
  // offer_exchange ($8B0E): the wanted thing for the given one, and the character free to walk;
  // otherwise refused, or, to a pickpocket, lost
  P.def(0x8B0E, 'offer_exchange', (bc, ix, e, d) => {
    if ((M[bc] & 0x7F) === e) {
      M[bc] = d;
      M[ix + 0x13] &= ~0x40;
      P.draw_inventory_panel();
      P.show_message_at_10(0x8B2C);
      return P.draw_scene_with_player();
    }
    if (!(M[ix + 0x13] & 8)) return refuse();
    M[bc] = 0;
    return generous();
  });
  // offer_skar ($8B40): while unseen, only the spell $31, which makes him seen; then the pearl for
  // the scroll
  P.def(0x8B40, 'offer_skar', (bc, ix) => {
    if (!(M[ix + 0x13] & 1)) return P.offer_exchange(bc, ix, 0x32, 0x33);
    const a = (M[bc] & 0x7F) ^ 0x31;
    if (a) return refuse();
    M[bc] = 0;
    M[ix + 0x13] &= ~1;
    M[ix + 0x17] = 1;
    P.draw_inventory_panel();
    P.show_message_at_10(0x8B61);
    return P.draw_scene_with_player();
  });
  const pair = (a, name, e, d) => P.def(a, name, (bc, ix) => P.offer_exchange(bc, ix, e, d));
  pair(0x8B6F, 'offer_ryde', 0x2A, 0x23);
  pair(0x8B76, 'offer_kara', 0x2B, 0x34);
  pair(0x8B7D, 'offer_keli', 0x2B, 0x35);
  pair(0x8B84, 'offer_kahn', 0x2B, 0x36);
  pair(0x8B8B, 'offer_dain', 0x1D, 0x22);
  pair(0x8B92, 'offer_mhor', 0x0F, 0x2C);
  pair(0x8B99, 'offer_teth', 0x28, 0x27);
  // offer_pita ($8BA0): any of the four jewels $1E-$21 (paid for), for its scrip
  P.def(0x8BA0, 'offer_pita', (bc, ix) => {
    const a = M[bc];
    if (a < 0x1E || a >= 0x22) return refuse();
    return P.offer_exchange(bc, ix, a, a + 0x0F);
  });
  // offer_bren ($8BB2): the moleskin for one map while he wants a fur, platina for the other
  P.def(0x8BB2, 'offer_bren', (bc, ix) => {
    const a = M[bc];
    if (M[ix + 0x13] & 0x20) {
      if (a !== 2) return refuse();
      M[ix + 0x13] &= ~0x20;
      return P.offer_exchange(bc, ix, 2, 0x29);
    }
    if (a !== 0x37) return refuse();
    M[ix + 0x13] |= 0x20;
    return P.offer_exchange(bc, ix, 0x37, 0x2A);
  });
  // offer_loeg ($8BD7): the l-key, which he gives back
  pair(0x8BD7, 'offer_loeg', 0x3B, 0x3B);
  // $848D, entry 0 of the table: "thank you"
  P.def(0x848D, 'offer_thanks', () => thankYou());
};
})(typeof window !== 'undefined' ? window : globalThis);
