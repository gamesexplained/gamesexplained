// Sabre Man ($A985-$AAC0, $ADBF-$B169, $B187-$B1AA, $9CC6-$9D40, $A18C-$A254, $A61B): walking,
// fighting, knocked down and tumbling, lying, the orchids' effects, his lives and the game's end,
// the controls, and the moves that take him (or a creature) from room to room. His handlers run in
// his slot ($9702) once a frame, with the interrupts off; the ones that can show a screen and wait
// (the amulet, the end, the game over) are generators.
(function (root) {
'use strict';
const G = root.SWGroups = root.SWGroups || {};

G.sabre = function (P) {
  const M = P.M, sb = P.sb, rlc = P.rlc, rrc = P.rrc;
  const neg = v => (-v) & 255;
  const same = (ix, e, d) => e === M[ix + 3] && d === M[ix + 4];

  // read_controls ($B0A3): C bit 0 left, 1 right, 2 up, 3 down, 4 fire, from the controls the menu
  // chose (bits 1-2 of $9692): the keys Q W E R T, the Kempston joystick, the cursor keys 5-8 with 0,
  // or 6-0 (the Interface 2's)
  P.def(0xB0A3, 'read_controls', () => {
    const k = rrc(M[0x9692], 1) & 3;
    let c = 0, a;
    if (k === 0) {
      P.out(0xFBFD, 0xFB);
      c = (~P.in(0xFBFE)) & 255;
      return { c, a: c };
    }
    if (k === 1) {
      a = P.in(0x001F);
      if (a & 1) c |= 2;
      if (a & 2) c |= 1;
      if (a & 4) c |= 8;
      if (a & 8) c |= 4;
      c |= a & 0x10;
      return { c, a: c };
    }
    if (k === 2) {
      P.out(0xF7FD, 0xF7);
      a = P.in(0xF7FE);
      if (!(a & 0x10)) c |= 1;
      P.out(0xEFFD, 0xEF);
      a = P.in(0xEFFE);
      if (!(a & 0x10)) c |= 8;
      if (!(a & 8)) c |= 4;
      if (!(a & 4)) c |= 2;
      if (!(a & 1)) c |= 0x10;
      return { c, a };
    }
    P.out(0xEFFD, 0xEF);
    a = P.in(0xEFFE);
    if (!(a & 1)) c |= 0x10;
    if (!(a & 2)) c |= 4;
    if (!(a & 4)) c |= 8;
    if (!(a & 8)) c |= 2;
    if (!(a & 0x10)) c |= 1;
    return { c, a: c };
  });

  // accelerate ($AFAC): E and D added to the speeds, each kept to $30 (or $20 when his colour is
  // $42, $40 when $45) by speed_limit ($AFC1)
  P.def(0xAFC1, 'speed_limit', r => {
    const c = M[r.ix + 5], b = c === 0x42 ? 0x20 : c === 0x45 ? 0x40 : 0x30;
    return P.clamp_speed({ a: r.a, b });
  });
  P.def(0xAFAC, 'accelerate', r => {
    const ix = r.ix;
    M[ix + 6] = P.speed_limit({ ix, a: (r.e + M[ix + 6]) & 255 }).a;
    M[ix + 7] = P.speed_limit({ ix, a: (r.d + M[ix + 7]) & 255 }).a;
    return {};
  });
  // friction ($B047): A moved B toward zero, stopping there
  P.def(0xB047, 'friction', r => {
    const a = r.a & 255, b = r.b & 255;
    if (!(a & 0x80)) return { a: a >= b ? a - b : 0 };
    const s = a + b;
    return { a: s > 255 ? 0 : s };
  });
  // step_legs ($B078) and walk_animation ($B053): his frame by the way he moves
  P.def(0xB078, 'step_legs', r => {
    const ix = r.ix;
    if (P.frames() & 1) return {};
    if (((r.d ^ M[ix + 4]) | (r.e ^ M[ix + 3])) & 255) {
      const c = M[ix];
      M[ix] = (c & 0xFC) | ((c + 1) & 3);
    }
    return {};
  });
  P.def(0xB053, 'walk_animation', r => {
    const ix = r.ix, e = r.e & 255, d = r.d & 255;
    P.step_legs({ ix, e, d });
    if (d !== M[ix + 4]) M[ix] = d < M[ix + 4] ? (M[ix] & 0xF3) | 0x08 : M[ix] | 0x0C;
    if (e === M[ix + 3]) return {};
    M[ix] = e < M[ix + 3] ? M[ix] & 0xF3 : (M[ix] & 0xF3) | 0x04;
    return {};
  });

  // move_across_rooms ($AFE8): the place the speeds take the object at IX to, in E and D; past an
  // edge of the room it goes into the next room ($B12F, $B187, $B19F, $B1AB), and Sabre Man's new
  // room is drawn ($B148). The room left is kept in $96AB.
  P.def(0xAFE8, 'move_across_rooms', r => {
    const ix = r.ix;
    M[0x96AB] = M[ix + 1];
    let d = M[ix + 4], e;
    let a = P.pixels(M[ix + 6]);
    if (a & 0x80) {
      const s = M[ix + 3] - neg(a);
      e = s & 255;
      if (s < 0) return P.room_left({ ix, e, d });
    } else {
      e = (a + M[ix + 3]) & 255;
      if (M[0x96AD] + e > 255) return P.room_right({ ix, e, d });
    }
    a = P.pixels(M[ix + 7]);
    d = (a + M[ix + 4]) & 255;
    if (a & 0x80) { if (d < 0x28) return P.room_up({ ix, e, d }); }
    else if (d >= 0xC0) return P.room_down({ ix, e, d });
    return { e, d, de: d << 8 | e };
  });
  // room_change ($B148): when the object is Sabre Man, his new room drawn, its contents set up, him
  // drawn where he was, the room marked seen, and the fire's wait set again
  P.def(0xB148, 'room_change', r => {
    const ix = r.ix, e = r.e & 255, d = r.d & 255;
    if (((M[ix] - 0x10) & 255) < 0x20) {
      P.clear_play_colours({});
      P.clear_play_pixels({});
      P.draw_room({ ix });
      P.remember_sprite({ ix });
      P.draw_sprite({ ix });
      P.mark_visited({ ix });
      M[0x96B4] = 0x80;
      P.count('room');
    }
    return { e, d, de: d << 8 | e };
  });
  // room_down ($B12F), room_left ($B187), room_right ($B19F), room_up ($B1AB): the next room in the
  // 16 by 16 map, wrapping; coming in from above, x is the new room's kind's way in ($6036)
  P.def(0xB12F, 'room_down', r => {
    const ix = r.ix;
    M[ix + 1] = (M[ix + 1] + 0x10) & 255;
    return P.room_change({ ix, d: 0x27, e: M[0x6036 + M[0x6066 + M[ix + 1]]] });
  });
  P.def(0xB187, 'room_left', r => {
    const ix = r.ix, c = M[ix + 1];
    M[ix + 1] = (c & 0xF0) | ((c - 1) & 0x0F);
    return P.room_change({ ix, d: r.d, e: (neg(M[0x96AD]) - 1) & 255 });
  });
  P.def(0xB19F, 'room_right', r => {
    const ix = r.ix, c = M[ix + 1];
    M[ix + 1] = (c & 0xF0) | ((c + 1) & 0x0F);
    return P.room_change({ ix, d: r.d, e: 0 });
  });
  P.def(0xB1AB, 'room_up', r => {
    const ix = r.ix;
    M[ix + 1] = (M[ix + 1] - 0x10) & 255;
    return P.room_change({ ix, d: 0xBF, e: r.e });
  });
  // mark_visited ($9D23): the room's bit in the map at $96BF, set by a SET whose operand it writes
  P.def(0x9D23, 'mark_visited', r => {
    const room = M[r.ix + 1];
    M[0x9D3F] = ((room & 7) << 3) | 0xC6;
    M[0x96BF + (room >> 3)] |= 1 << (room & 7);
    return {};
  });
  // explored_percent ($9CC6): the rooms seen and the pieces found, 260 in all, as a percentage
  // in decimal ($96B6, $96B7), printed
  P.def(0x9CC6, 'explored_percent', () => {
    let n = 0;
    for (let i = 0; i < 32; i++) for (let k = 0; k < 8; k++) if (M[0x96BF + i] & (1 << k)) n++;
    for (let k = 0; k < 4; k++) if (M[0x970D] & (1 << k)) n++;
    let hl = 0, a = 0, cy = 0;
    n = n & 0xFFFF || 0x10000;
    for (let k = 0; k < n; k++) {
      hl += 0x6276; const c = hl > 0xFFFF ? 1 : 0; hl &= 0xFFFF;
      [a] = P.addDaa(a, 0, c);
    }
    P.count('percent', n);
    hl += 0x28; const c = hl > 0xFFFF ? 1 : 0;
    [a, cy] = P.addDaa(a, 0, c);
    M[0x96B7] = a;
    [a] = P.addDaa(0, 0, cy);
    M[0x96B6] = a;
    if (M[0x96B6]) return P.print_bcd_B5F0({ de: 0x96B6, hl: 0x48F8, b: 2 });
    return P.print_bcd({ de: 0x96B7, hl: 0x48F9, b: 1 });
  });

  // knocked_start ($A985): A is +2, the knock: 1 or 2 tumbles him one way or the other (kinds $40,
  // $44), $80 (the guardian) throws him back to x $78
  P.def(0xA985, 'knocked_start', r => {
    const ix = r.ix, a = r.a & 255;
    M[ix + 2] = 0x20;
    if (a & 0x80) { M[ix] = 0x40; M[ix + 6] = 0; M[ix + 7] = 4; M[ix + 3] = 0x78; }
    else {
      M[ix + 7] = 0;
      if (a === 2) { M[ix] = 0x44; M[ix + 6] = 0xFD; } else { M[ix] = 0x40; M[ix + 6] = 3; }
    }
    return P.draw_and_colour({ ix });
  });
  // tumble_handler ($A9BE): kinds $40, $44
  P.def(0xA9BE, 'tumble_handler', r => {
    const ix = r.ix;
    P.remember_sprite({ ix });
    let e = (M[ix + 6] + M[ix + 3]) & 255, d = (M[ix + 4] + M[ix + 7]) & 255;
    ({ e, d } = P.scenery_block({ ix, e, d, b: 0x17, c: 0x0F }));
    if (!same(ix, e, d) && e >= 4 && e < 0xEC && d >= 0x28 && d < 0xC0) {
      M[ix + 3] = e; M[ix + 4] = d;
      P.draw_and_colour({ ix });
      M[ix + 2] = (M[ix + 2] + 1) & 255;
      return P.tone({ b: M[ix + 2], c: 4 });
    }
    M[ix] = (M[ix] + 1) & 255;
    M[ix + 2] = 0x3F;
    P.draw_and_colour({ ix });
    return P.sweep_tumble({});
  });
  // lying_handler ($AA0D): kinds $41, $42, $45, $46: counts down +2; with no lives left he turns at
  // $30; at 0 the life is lost
  P.def(0xAA0D, 'lying_handler', function* (r) {
    const ix = r.ix;
    P.remember_sprite({ ix });
    M[ix + 2] = (M[ix + 2] - 1) & 255;
    if (!M[ix + 2]) return yield* P.life_lost({ ix });
    if (!M[0x96BD] && M[ix + 2] === 0x30) M[ix] = (M[ix] + 1) & 255;
    return P.draw_and_colour({ ix });
  });
  // life_lost ($AA27): with lives left he stands up again in the room, the counters set as at a new
  // life; with none the game is over ($AAA4); in a game for two the other player takes over ($B205)
  P.def(0xAA5A, 'two_player_turn', function* (r) {
    if (!M[0x96BD]) yield* P.game_over_message_current({});
    return P.next_player({ ix: r.ix });
  });
  P.def(0xAA27, 'life_lost', function* (r) {
    const ix = r.ix;
    if ((M[0x9692] & 1) && M[0x96E0]) return yield* P.two_player_turn({ ix });
    if (!M[0x96BD]) return yield* P.game_over({ ix });
    M[0x96BD]--;
    P.print_lives({});
    M[ix] = (M[ix] & 7) | 0x10;
    M[ix + 5] = 0x47;
    M[0x96B0] = 0;
    M[0x96B1] = 0x10;
    M[0x96B4] = 0x80;
    return P.draw_and_colour({ ix });
  });
  // game_over_message ($AA6A): GAME OVER for player 1 ($AA98: 2), its digit written into the text
  // at $AAD3, the share seen, the tune and a pause
  const gameOverMessage = function* (digit) {
    M[0xAAD3] = digit;
    P.clear_play_colours({});
    P.clear_play_pixels({});
    P.print_coloured({ de: 0xAAD4, l: 0x20, h: 0x78 });
    P.print_coloured({ de: 0xAAC1, l: 0x38, h: 0x60 });
    P.explored_percent({});
    yield* P.play_tune({ de: 0xBD28 });
    return yield* P.delay({ b: 2, hl: 0 });
  };
  P.def(0xAA6A, 'game_over_message', function* () { return yield* gameOverMessage(0xB1); });
  P.def(0xAA98, 'game_over_message_2', function* () { return yield* gameOverMessage(0xB2); });
  P.def(0xAA9C, 'game_over_message_current', function* () {
    return yield* gameOverMessage(M[0x969E] ? 0xB2 : 0xB1);
  });
  // game_over ($AAA4): the message, the scores entered in the hall of fame, the hall shown if a
  // score went in, and back to the menu
  P.def(0xAAA4, 'game_over', function* () {
    yield* gameOverMessage(M[0x969E] ? 0xB2 : 0xB1);
    yield* P.enter_scores({});
    if (M[0x96BA]) yield* P.hall_of_fame_wait({});
    throw P.MENU;
  });

  // The orchids' effects: orchid_countdown ($AE7A) runs $96B0 down on even frames, his colour
  // white again at 0 (zero then, or when it was 0); sickness ($AE8F), the orchid that stops him
  // (kind $43 or $47) for $60; sabreman_sick ($A61B)
  P.def(0xAE7A, 'orchid_countdown', r => {
    if (P.frames() & 1) return { zf: false };
    if (!M[0x96B0]) return { zf: true };
    M[0x96B0]--;
    if (M[0x96B0]) return { zf: false };
    M[r.ix + 5] = 0x47;
    return { zf: true };
  });
  const sick = ix => {
    if (P.orchid_countdown({ ix }).zf) M[ix] = (M[ix] & 7) | 0x10;
    return P.draw_sabreman({ ix });
  };
  P.def(0xA61B, 'sabreman_sick', r => { P.remember_sprite({ ix: r.ix }); return sick(r.ix); });
  P.def(0xAE8F, 'sickness', r => {
    const ix = r.ix;
    M[ix] = (M[ix] & 4) | 0x43;
    M[0x96B0] = 0x60;
    return sick(ix);
  });
  // draw_sabreman ($AF7A): moved and coloured; in the effect's last $2F counts he flashes white,
  // with a beep every eighth ($BEC6)
  P.def(0xAF7A, 'draw_sabreman', r => {
    const ix = r.ix;
    P.move_sprite({ ix });
    let a = M[0x96B0];
    if (!a || a >= 0x2F) return P.colour_object({ ix });
    a &= 0x0F;
    if (a >= 8) {
      if (!(a & 7)) P.tone_warning({});
      return P.colour_object({ ix });
    }
    if (!(a & 7)) P.tone_warning({});
    const colour = M[ix + 5];
    M[ix + 5] = 0x47;
    P.colour_object({ ix });
    M[ix + 5] = colour;
    return {};
  });

  // The flash of the player's name while Sabre Man waits to come into a room: entry_delay_flash
  // ($AEA1) and flash_off ($AEBD), three cells from x $10 (player 1) or $D8 (player 2)
  const flash = (x, on) => {
    let hl = P.attr(x, 0);
    for (let b = 0; b < 3; b++, hl = (hl & 0xFF00) | ((hl + 1) & 255)) M[hl] = on ? M[hl] | 0x80 : M[hl] & 0x7F;
  };
  P.def(0xAEA1, 'entry_delay_flash', () => {
    if (!(M[0x96B5] & 0x0F)) P.tone_high({});
    flash(M[0x969E] ? 0xD8 : 0x10, true);
    return {};
  });
  P.def(0xAEBD, 'flash_off', r => { flash(r.l & 255, false); return {}; });

  // exit_and_amulet_check ($A18C): Sabre Man in room $88 above y $80, past the guardian, ends the
  // game ($9F6A), leaving his handler; a piece just taken (+11 bit 7) shows the amulet ($A207).
  // Returns true when the handler is left.
  P.def(0xA18C, 'exit_and_amulet_check', function* (r) {
    const ix = r.ix;
    if (M[ix + 1] === 0x88 && M[ix + 4] < 0x80) { yield* P.end_screen({ ix }); return true; }
    if (!(M[ix + 0x0B] & 0x80)) return false;
    M[ix + 0x0B] &= 0x7F;
    yield* P.amulet_screen({ ix });
    return false;
  });

  // The walking: walking_handler ($AECF), kinds $10-$1F. While $96B5 counts down he has not come
  // in yet; then the controls push his speeds ($AFAC), he moves ($AFE8), slides along the scenery
  // ($B81C), turns to the way he moves, makes his footsteps, and with fire held starts fighting
  const walk = function* (ix, c) {
    M[0x96AC] = c;
    let e = 0, d = 0;
    if (c & 2) e = (e + 7) & 255;
    if (c & 1) e = (e - 7) & 255;
    if (c & 8) d = (d + 7) & 255;
    if (c & 4) d = (d - 7) & 255;
    P.accelerate({ ix, e, d });
    ({ e, d } = P.move_across_rooms({ ix }));
    ({ e, d } = P.scenery_block({ ix, e, d, b: 0x16, c: 0x0E }));
    P.walk_animation({ ix, e, d });
    const moved = !same(ix, e, d);
    M[ix + 3] = e; M[ix + 4] = d;
    if (moved) P.footsteps_fast({ ix });
    if (M[ix + 5] === 0x47 && (M[0x96AC] & 0x10)) P.start_fighting({ ix });
    M[ix + 6] = P.friction({ a: M[ix + 6], b: 1 }).a;
    M[ix + 7] = P.friction({ a: M[ix + 7], b: 1 }).a;
    return P.draw_sabreman({ ix });
  };
  P.def(0xAECF, 'walking_handler', function* (r) {
    const ix = r.ix;
    if (M[0x96B5]) {
      M[0x96B5]--;
      if (M[0x96B5]) return P.entry_delay_flash({});
      P.flash_off({ l: M[0x969E] ? 0xD8 : 0x10, h: 0 });
      P.draw_sprite({ ix });
    }
    P.remember_sprite({ ix });
    if (yield* P.exit_and_amulet_check({ ix })) return {};
    if (M[ix + 5] === 0x46) return P.sickness({ ix });
    P.orchid_countdown({ ix });
    M[0x96AD] = 0x10;
    if (M[ix + 2]) return P.knocked_start({ ix, a: M[ix + 2] });
    let c = P.read_controls({}).c;
    if (M[ix + 5] === 0x43) c ^= 0x0F;
    return yield* walk(ix, c);
  });
  // start_fighting ($ADBF): the fighting kind facing the same way
  P.def(0xADBF, 'start_fighting', r => {
    M[r.ix] = (rlc(M[r.ix], 1) & 0x0F) | 0x20;
    M[0x96AD] = 0x18;
    return {};
  });
  // fight_facing ($AE4B): faces the way he moves; every fourth frame a random swing
  P.def(0xAE4B, 'fight_facing', r => {
    const ix = r.ix, a = M[ix + 6];
    if (a) M[ix] = (a & 0x80) ? M[ix] & 0xF7 : M[ix] | 0x08;
    if (P.frames() & 3) return {};
    M[ix] = (M[ix] & 0xF8) | (M[0x9695] & 7);
    return {};
  });
  // fighting_handler ($ADD0), kinds $20-$2F: while fire is held he swings, moving a step of $20
  // each way pressed; released, or with his colour not white, he walks again
  P.def(0xADD0, 'fighting_handler', function* (r) {
    const ix = r.ix;
    P.remember_sprite({ ix });
    if (yield* P.exit_and_amulet_check({ ix })) return {};
    M[0x96AD] = 0x10;
    if (M[ix + 2]) return P.knocked_start({ ix, a: M[ix + 2] });
    const c = P.read_controls({}).c;
    if (M[ix + 5] !== 0x47 || !(c & 0x10)) {
      M[ix] = (M[ix] & 8) ? 0x14 : 0x10;
      M[0x96AD] = 0x10;
      return yield* walk(ix, c);
    }
    let e = 0, d = 0;
    if (c & 2) e = (e + 0x20) & 255;
    if (c & 1) e = (e - 0x20) & 255;
    if (c & 4) d = (d - 0x20) & 255;
    if (c & 8) d = (d + 0x20) & 255;
    M[ix + 6] = e; M[ix + 7] = d;
    ({ e, d } = P.move_across_rooms({ ix }));
    ({ e, d } = P.scenery_block({ ix, e, d, b: 0x16, c: 0x0E }));
    P.fight_facing({ ix });
    const moved = !same(ix, e, d);
    M[ix + 3] = e; M[ix + 4] = d;
    if (moved) P.footsteps_fast({ ix });
    return P.draw_and_colour({ ix });
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
