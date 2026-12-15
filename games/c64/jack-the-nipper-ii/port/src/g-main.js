// The main program: cold_start ($8015), which shows the credits until fire and sets up a game, and
// main_loop ($8B9F), one pass after another with no wait: the pause, the map decoded when the view
// has crossed a tile, the warp, the restart at the last checkpoint after a death, the slower jobs,
// and the sound requests. Every call it makes is a checkpoint.
(function (root) {
'use strict';
const G = root.JackGroups = root.JackGroups || {};
G.main = function (P) {
  const M = P.M, io = P.io;
  const vr = r => io.vicRead(r), vw = (r, v) => io.vicWrite(r, v & 255);
  P.CHECKPOINTS.push(0x801A, 0x801D, 0x8020, 0x802D, 0x8030, 0x8033, 0x8036, 0x8039, 0x804D, 0x8050,
    0x8053, 0x8074, 0x8077, 0x807A, 0x807D,
    0x8B9F, 0x8BC1, 0x8BF7, 0x8BFA, 0x8BFD, 0x8C00, 0x8CF2, 0x8CF5,
    0x8D3B, 0x8D3E, 0x8D41, 0x8D44, 0x8D4C, 0x8D54, 0x8D57, 0x8D5A, 0x8D6C, 0x8D86);

  // The game: from cold_start, again after every restart.
  P.main = function* () {
    for (;;) {
      try { yield* P.cold_start(); } catch (e) { if (e !== P.RESTART) throw e; }
    }
  };
  // The main loop taken up where a pass starts, for a moment of play saved there.
  P.resume = function* () {
    try { yield* P.main_loop(); } catch (e) { if (e !== P.RESTART) throw e; }
    yield* P.main();
  };

  // cold_start ($8015)
  P.cold_start = function* () {
    M[0x8014] = 1;                                         // screen_blank
    yield* P.cp(0x801A); P.set_vectors_and_video();
    yield* P.cp(0x801D); P.start_raster_irq();
    yield* P.cp(0x8020); P.draw_panel_once(); P.clear_game_variables();
    vw(0x25, 0x0B); vw(0x26, 0x07);
    yield* P.cp(0x802D); yield* P.credits_screen();
    yield* P.cp(0x8030); P.clear_game_variables();
    yield* P.cp(0x8033); P.hide_all_sprites();
    yield* P.cp(0x8036); P.start_position();
    yield* P.cp(0x8039); P.init_world_tables();
    M[0x02F8] = 0x07; M[0x02F9] = 0x08; M[0x02FA] = 0x05;
    yield* P.cp(0x804D); P.fill_colour_ram({ a: 0x08 });
    yield* P.cp(0x8050); yield* P.decode_map_to_buffer();
    yield* P.cp(0x8053); P.copy_buffer_to_screen();
    vw(0x27, 0x0A); vw(0x10, 0x00); vw(0x00, 0xAC); vw(0x01, 0x92);
    M[0x02BC] = 0x76;
    M[0x0499] = 0x09;
    yield* P.cp(0x8074); P.draw_lives();
    yield* P.cp(0x8077); P.draw_score();
    yield* P.cp(0x807A); P.draw_naughtyometer();
    yield* P.cp(0x807D); P.save_checkpoint();
    M[0x8014] = 0;
    M[0x04BF] = 0;
    yield* P.main_loop();
  };

  // set_vectors_and_video ($80A8): the game's own vectors at $FFFA-$FFFF, the video chip's bank 1
  // ($4000-$7FFF), the screen at $4400 and the playfield's characters at $4800, every sprite on and
  // multicolour, 24 rows, multicolour characters, a black border.
  P.set_vectors_and_video = function () {
    P.sei();
    M[0xFFFE] = 0xA0; M[0xFFFF] = 0x80;
    M[0xFFFC] = 0x91; M[0xFFFD] = 0x80;
    M[0xFFFA] = 0x90; M[0xFFFB] = 0x80;
    io.cia2Write(0x02, io.cia2Read(0x02) | 0x03);
    io.cia2Write(0x00, (io.cia2Read(0x00) & 0xFC) | 0x02);
    vw(0x18, (vr(0x18) & 0xF0) | 0x02);
    vw(0x15, 0xFF); vw(0x1C, 0xFF);
    vw(0x11, vr(0x11) & 0xF7);
    vw(0x16, 0x10);
    vw(0x20, 0x00);
  };
  // start_raster_irq ($8113): CIA 1's interrupts off, the raster's on at line $CC with
  // game_frame_band, all RAM but the chips, and I cleared.
  P.start_raster_irq = function () {
    io.ciaWrite(0x0D, 0x7F);
    vw(0x11, 0x7F & vr(0x11));
    vw(0x19, 0x01); vw(0x1A, 0x01);
    M[0x0314] = M[0x810B]; M[0x0315] = M[0x810C];
    vw(0x12, 0xCC);
    M[0x00] = 0x2F; M[0x01] = 0x05;
    P.cli();
  };

  // clear_game_variables ($8AD8): $02A7-$02FF and $0340-$063F cleared.
  P.clear_game_variables = function () {
    M.fill(0, 0x02A7, 0x0300);
    M.fill(0, 0x0340, 0x0640);
    return { a: 0, x: 0 };
  };
  // hide_all_sprites ($8AF3): every sprite's picture the empty one, $70.
  P.hide_all_sprites = function () { M.fill(0x70, 0x02BC, 0x02C4); return { a: 0x70, x: 8 }; };
  // fill_colour_ram ($8B00): colour RAM's first 800 cells, the playfield's, filled with A.
  P.fill_colour_ram = function (r) {
    for (let i = 0; i < 0x320; i++) io.colourWrite(i, r.a);
    return { a: r.a, x: 0x20 };
  };
  // draw_panel_once ($8B17): the panel's characters ($FD80) and colours ($FE20) under the
  // playfield, the first time only (panel_drawn).
  P.draw_panel_once = function () {
    if (M[0x8013]) return;
    for (let x = 0; x < 0xA0; x++) { M[0x471F + x] = M[0xFD80 + x]; io.colourWrite(0x31F + x, M[0xFE20 + x]); }
    M[0x8013] = 1;
  };
  // init_world_tables ($8B35): 40 bytes from $FF38 to $4FA8, and the objects' table from $F880 to
  // $0500.
  P.init_world_tables = function () {
    for (let x = 0; x < 0x28; x++) M[0x4FA8 + x] = M[0xFF38 + x];
    for (let x = 0; x < 0xF0; x++) M[0x0500 + x] = M[0xF880 + x];
    return { x: 0xF0 };
  };
  // start_position ($8B50): the view at the game's start, and two sprite pictures cleared.
  P.start_position = function () {
    P.sw(0x02A7, 0x0989); P.sw(0x02A9, 0x20A8);
    M[0x02B3] = 1; M[0x02B4] = 1;
    P.sw(0x02B5, 0x0210); P.sw(0x02B7, 0x0090);
    M[0x03C2] = 0xFA;
    M[0x045B] = 0x70; M[0x045F] = 0x70;
    M.fill(0, 0x5250, 0x5270); M.fill(0, 0x5270, 0x5290);
    return { a: 0, x: 0x20 };
  };

  // main_loop ($8B9F)
  P.main_loop = function* () {
    for (;;) {
      yield* P.cp(0x8B9F);
      // the Commodore key pauses; RUN/STOP then ends the game, fire goes on
      if (io.ciaRead(0x01) === 0xDF) {
        M[0x02CB] = 1;
        for (;;) {
          if (io.ciaRead(0x01) === 0x7F) throw P.RESTART;
          if (!(io.ciaRead(0x00) & 0x10)) break;
          yield;
        }
        M[0x02CB] = 0;
      }
      yield* P.cp(0x8BC1); yield* P.decode_if_asked();
      if (P.irqByte(0x02F2)) {
        // the warp: the view moved two half pixels a step, with the frame held
        do {
          M[0x02AF] = 0; M[0x02B0] = 0;
          if (P.irqByte(0x02F3)) { M[0x02B1] = P.irqByte(0x02F4); M[0x02AF] = 2; M[0x02F3] = (P.irqByte(0x02F3) - 1) & 255; }
          if (P.irqByte(0x02F5)) { M[0x02B2] = P.irqByte(0x02F6); M[0x02B0] = 2; M[0x02F5] = (P.irqByte(0x02F5) - 1) & 255; }
          yield* P.cp(0x8BF7); P.scroll_view();
          yield* P.cp(0x8BFA); P.shift_sprites_with_view();
          yield* P.cp(0x8BFD); P.shift_buffer_window();
          yield* P.cp(0x8C00); yield* P.decode_if_asked();
        } while (P.irqByte(0x02F3) || P.irqByte(0x02F5));
        M[0x02CB] = 0; M[0x02F2] = 0; M[0x02AF] = 0; M[0x02B0] = 0;
      }
      if (P.irqByte(0x02FF)) yield* P.restore_checkpoint();
      yield* P.cp(0x8D3B); P.despawn_far_creatures();
      yield* P.cp(0x8D3E); P.checkpoint_if_safe();
      yield* P.cp(0x8D41); P.draw_pocket();
      yield* P.cp(0x8D44); if ((yield* P.game_won_check()).c) throw P.RESTART;
      yield* P.cp(0x8D4C); if ((yield* P.game_over_check()).c) throw P.RESTART;
      yield* P.cp(0x8D54); P.add_points();
      yield* P.cp(0x8D57); P.trick_done();
      yield* P.cp(0x8D5A); P.draw_lives();
      if (!P.irqByte(0x04BB)) {
        if (!P.irqByte(0xE006)) {
          M[0x04BD] = 0;
          yield* P.cp(0x8D6C); P.start_tune({ a: 0 });
        }
      } else {
        M[0x04BB] = 0;
        const n = P.irqByte(0x04BC);
        if (n >= P.irqByte(0x04BD)) {
          M[0x04BD] = n;
          yield* P.cp(0x8D86); P.start_tune({ a: M[0x8D8C + n], x: n });
        }
      }
    }
  };

  // The restart at the last checkpoint ($8C23): the view, the sprites, the creatures' slots, the
  // colours and the objects' table put back as the checkpoint saved them, Jack standing.
  P.restore_checkpoint = function* () {
    M[0x8014] = 1;
    M.fill(0x70, 0x02BC, 0x02C4);
    P.sw(0x02A7, P.w(0x03E1)); P.sw(0x02A9, P.w(0x03E3));
    M[0x02B3] = M[0x03E5]; M[0x02B4] = M[0x03E6];
    P.sw(0x02B5, P.w(0x03E7)); P.sw(0x02B7, P.w(0x03E9));
    M[0x02AC] = M[0x03EB]; M[0x02AD] = M[0x03EC];
    for (let x = 0; x < 0x11; x++) vw(x, M[0x03ED + x]);
    for (let x = 0; x < 8; x++) M[0x02BC + x] = M[0x0446 + x];
    for (let x = 0; x < 0x48; x++) M[0x0340 + x] = M[0x03FE + x];
    M[0x02F8] = M[0x044E]; M[0x02F9] = M[0x044F]; M[0x02FA] = M[0x0450];
    for (let x = 0; x < 6; x++) vw(0x29 + x, M[0x0476 + x]);
    vw(0x1D, M[0x047C]); vw(0x17, M[0x047D]); vw(0x1C, M[0x04A1]);
    for (let x = 0; x < 0xF0; x++) M[0x0500 + x] = M[0x05F0 + x];
    M[0x02BC] = M[0xFC20 + M[0x02C6]];
    M[0x02B9] = 1; M[0x02E1] = 1;
    yield* P.cp(0x8CF2); yield* P.decode_if_asked();
    yield* P.cp(0x8CF5); P.redraw_if_moved();
    for (const a of [0x02C5, 0x02AF, 0x02B0, 0x02EC, 0x02F7, 0x046F, 0x0472, 0x0461]) M[a] = 0;
    M[0x02BD] = 0x70;
    for (let x = 0; x < 0x12; x++) M[0x0388 + x] = M[0x0487 + x];
    yield { cycles: 247296 };                              // a delay loop, 192 x 256 turns
    M[0x8014] = 0; M[0x02FF] = 0; M[0x02CB] = 0;
  };

  // credits_screen ($8DA4): the title logo's sprites swapped in, the credits drawn, the title tune
  // played again and again until fire.
  P.credits_screen = function* () {
    P.swap_title_sprites();
    M[0x04BF] = 1;
    P.draw_credits_frame();
    P.draw_credits_text();
    M[0x8014] = 0;
    for (;;) {
      P.start_tune({ a: 1 });
      let fire = false;
      for (let turn = 0; ; turn++) {
        if (!(io.ciaRead(0x00) & 0x10)) { fire = true; break; }
        if (!(turn ? M[0xE006] : P.irqByte(0xE006))) break;  // as game_won_check reads it
        yield;
      }
      if (fire) break;
    }
    M[0x8014] = 1;
    P.swap_title_sprites();
    M[0xE006] = 0;
  };

  // swap_title_sprites ($8DD9): the nine sprites at $F200-$F43F exchanged with those at
  // $5380-$55BF, the title logo's, through operands it moves itself.
  P.swap_title_sprites = function () {
    M[0x04C0] = 1;
    for (let i = 0; i < 0x240; i++) { const t = M[0xF200 + i]; M[0xF200 + i] = M[0x5380 + i]; M[0x5380 + i] = t; }
    M[0x8DF2] = M[0x8DF9] = 0xF4; M[0x8DF6] = M[0x8DFD] = 0x55;
    M[0x04C0] = 0;
    return { a: 0, x: 0x40 };
  };
  // draw_credits_frame ($8E22): the screen cleared in white, the frame's top and bottom rows from
  // $F56E and $F596, its sides from $F5BE and $F5CE.
  P.draw_credits_frame = function () {
    for (const a of [0x02F8, 0x02AC, 0x02FB, 0x02AD, 0x02FC]) M[a] = 0;
    for (let x = 0; x < 0x300; x++) { M[0x4400 + x] = 0x20; io.colourWrite(x, 7); }
    for (let x = 0; x < 0x20; x++) { M[0x4700 + x] = 0x20; io.colourWrite(0x300 + x, 7); }
    for (let x = 0; x < 0x28; x++) { M[0x4428 + x] = M[0xF56E + x]; M[0x46D0 + x] = M[0xF596 + x]; }
    let hi = 0x44, y = 0;
    for (let x = 0; ; ) {
      M[(hi << 8 | 0x51) + y] = M[0xF5BE + x];
      M[(hi << 8 | 0x76) + y] = M[0xF5CE + x];
      if (++x === 0x10) break;
      y += 0x28;
      if (y > 255) { y &= 255; hi++; }
    }
    M[0x8E80] = M[0x8E86] = hi;
    return { a: M[0xF5CE + 15], x: 0x10, y };
  };
  // draw_credits_text ($8E9D): credits_text printed from row 5.
  P.draw_credits_text = function () {
    M[0x13] = 0xE5; M[0x14] = 0x8E;
    return P.print_text({ a: 0xC8, y: 0x44, x: 0x10 });
  };
  // print_text ($8EAD): the text at ($13) printed at the screen address in A (low) and Y (high),
  // from column X: $F0 and a column start the next row, $FF ends it, and every other character
  // but the space is the panel set's, the code less $20.
  P.print_text = function (r) {
    M[0x8EC7] = r.a; M[0x8EC8] = r.y;
    let y = 0, x = r.x;
    const p = P.w(0x13);
    for (;;) {
      const c = M[(p + y) & 0xFFFF];
      if (c === 0xFF) return { a: c, x, y };
      if (c === 0xF0) {
        P.sw(0x8EC7, P.w(0x8EC7) + 0x28);
        y++; x = M[(p + y) & 0xFFFF]; y++;
        continue;
      }
      M[(P.w(0x8EC7) + x) & 0xFFFF] = c === 0x20 ? c : (c - 0x20) & 255;
      x = (x + 1) & 255; y++;
    }
  };

  // jack_update ($8F9A): Jack's state's handler, unless he is dying or being put back.
  P.jack_update = function () {
    if (M[0x02FF] || M[0x02F7]) return;
    const x = M[0x02C5] * 2;
    M[0x8FB7] = M[0x8F86 + x]; M[0x8FB8] = M[0x8F87 + x];
    P[P.JACK_STATES[M[0x02C5]]]();
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
