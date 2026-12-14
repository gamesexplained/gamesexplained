// The start, the menu and the main loop ($608A-$6373, $6398-$63D9, $6965-$6A63): the menu's keys,
// a new game, the levels, Jetman's lives and the game's end; the main loop over the object records
// with its frame tick, and the end of each pass (the pause, the random number, new aliens, fuel
// and bonus items).
//
// The main loop's checkpoints (kit/spectrum/lockstep.js): $6345 where each pass starts, $6351
// where each record's turn starts (in the frame tick too, which runs the same code over Jetman, the
// lasers and the sound), $69C7 past the pause at a pass's end (and the tick's), $61F5 where the menu
// starts and $6201 at each turn of the menu's loop.
(function (root) {
'use strict';
const G = root.JPGroups = root.JPGroups || {};
G.main = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const copy = (s, d, n) => { for (let k = 0; k < n; k++) M[d + k] = M[s + k]; };
  // DI and EI, for the page's clock (P.io.ints): a frame's interrupt that falls due while they are
  // off is lost
  const ints = on => { if (P.io.ints) P.io.ints(on); };

  // ---- levels and lives
  // new_rocket ($60CD): the rocket and its two loose parts from $6018, and the next part's frames
  P.def(0x60CD, 'new_rocket', () => { copy(0x6018, 0x5D30, 0x18); P.build_rocket(8); });
  // place_jetman ($619A): Jetman from $6010, a wait before he can move ($80, or $FF in a game for
  // two), a life taken
  P.def(0x619A, 'place_jetman', () => {
    copy(0x6010, 0x5D00, 8);
    M[0x5DD7] = M[0x5CF3] & 1 ? 0xFF : 0x80;
    M[0x5DF1] = (M[0x5DF1] - 1) & 255;
    P.draw_lives();
  });
  // draw_level ($60BA): the level's aliens, the panel, the ledges, the lives; the frame noted
  P.def(0x60BA, 'draw_level', () => {
    P.load_aliens(); P.draw_panel(); P.draw_platforms(); P.draw_lives();
    M[0x5DD4] = P.irqByte(0x5C78);
  });
  // start_level ($60A9): every fourth level a new rocket and a life, then Jetman placed
  P.def(0x60A9, 'start_level', () => {
    if (!(M[0x5DF0] & 3)) {
      P.new_rocket();
      M[0x5DF1] = (M[0x5DF1] + 1) & 255;
      P.place_jetman();
    }
    P.draw_level();
  });
  // swap_players ($616A): the level and lives, and the rocket's three records, with the other
  // player's
  const swap = (a, b, n) => { for (let k = 0; k < n; k++) { const t = M[a + k]; M[a + k] = M[b + k]; M[b + k] = t; } };
  P.def(0x616A, 'swap_players', () => { swap(0x5DF0, 0x5DF8, 2); swap(0x5D30, 0x5D98, 0x18); });
  // game_over_p1 ($612B), game_over_p2 ($6149): the panel and GAME OVER PLAYER n, and a wait of
  // four turns of a 65,536-turn loop
  const gameOverMsg = digit => {
    M[0x6199] = digit;
    P.draw_panel();
    P.print_text(0x6187, 0x38, 0x70);
    for (let b = 4; b; b--) { P.delay(0); P.T += b > 1 ? 13 : 8; }
  };
  P.def(0x612B, 'game_over_p1', () => gameOverMsg(0xB1));
  P.def(0x6149, 'game_over_p2', () => gameOverMsg(0xB2));
  P.def(0x614D, 'game_over_this', () => (M[0x5DD1] ? P.game_over_p2() : P.game_over_p1()));
  // update_high_score ($6398): the higher of the two scores, when it beats the high score
  P.def(0x6398, 'update_high_score', () => {
    const p1 = M[0x5CF4] << 8 | M[0x5CF5], p2 = M[0x5CF7] << 8 | M[0x5CF8];
    let hl;
    if (p1 < p2) hl = 0x5CF7;
    else if (p1 !== p2) hl = 0x5CF4;
    else hl = M[0x5CF9] < M[0x5CF6] ? 0x5CF4 : 0x5CF7;
    for (let k = 0; k < 3; k++) {
      if (M[0x5CF0 + k] < M[hl + k]) { copy(hl, 0x5CF0, 3); return; }
      if (M[0x5CF0 + k] !== M[hl + k]) return;
    }
  });
  // game_over ($6155): the high score, the message for the player playing, and the menu
  P.def(0x6155, 'game_over', () => {
    P.update_high_score();
    P.game_over_this();
    throw P.RESTART;
  });
  // life_lost ($60DD): the records from $5D48 emptied, the parts let go; the game ends, or goes on
  // for the same player, or the other player takes over
  P.def(0x60DD, 'life_lost', () => {
    let hl = 0x5D48;
    for (let b = 10; b; b--, hl += 8) { M[hl] = 0; P.N.clear++; }
    M[0x5D3C] &= 0xFD; M[0x5D44] &= 0xFD;
    if ((M[0x5CF3] & 1) && M[0x5DF9]) {
      if (!M[0x5DF1]) P.game_over_this();
      P.swap_players();
      M[0x5DD1] = (~M[0x5DD1]) & 255;
      P.build_rocket(((M[0x5D34] << 3) | (M[0x5D34] >> 5)) & 0x38);
      P.draw_level();
      return P.place_jetman();
    }
    if (!M[0x5DF1]) return P.game_over();
    P.draw_level();
    P.place_jetman();
  });

  // ---- the menu
  // draw_menu ($6260): its six lines, each in its colour from $628D, and the copyright line
  P.def(0x6260, 'draw_menu', () => {
    let de = 0x6299;
    for (let k = 0; k < 6; k++) {
      M[0x5DD6] = M[0x628D + k];
      de = P.print_menu_line(de, 0x30, M[0x6293 + k]) + 1;
    }
    P.print_text(0x6040, 0x00, 0xB8);
  });
  // new_game_players ($630F): both players at level 0 with 4 lives and a new rocket; player 2's
  // lives 5, or none in a game for one
  P.def(0x630F, 'new_game_players', () => {
    for (let b = 2; b; b--) {
      M[0x5DF0] = 0; M[0x5DF1] = 4;
      P.new_rocket(); P.swap_players();
    }
    M[0x5DF9] = 5;
    if (!(M[0x5CF3] & 1)) M[0x5DF9] = 0;
  });
  // unpatch ($698B): the main loop's end back to $5D88, and the instruction at $69D3 back to
  // LD A,(nn), whose operand it writes as $0244
  P.def(0x698B, 'unpatch', () => { setw(0x69B5, 0x5D88); M[0x69D3] = 0x3A; setw(0x69D4, 0x0244); });
  // game_selection ($61F5): the menu until 5 is pressed, then a new game; it never returns
  P.def(0x61F5, 'game_selection', function* () {
    yield { cp: 0x61F5 };
    ints(false);
    P.draw_panel();
    M[0x5DCA] = 4;
    for (;;) {
      yield { cp: 0x6201 };
      P.draw_menu();
      let d = M[0x5CF3];
      P.io.out(0xF7FD, 0xF7);
      const k = (~P.io.in(0xF7FE)) & 255;
      if (k & 1) d &= 0xFE;
      if (k & 2) d |= 1;
      if (k & 4) d &= 0xFD;
      if (k & 8) d |= 2;
      if (k & 0x10) break;
      M[0x5CF3] = d;
      const c = M[0x5CF3];
      M[0x628E] = c & 1 ? M[0x628E] & 0x7F : M[0x628E] | 0x80;
      M[0x628F] = c & 1 ? M[0x628F] | 0x80 : M[0x628F] & 0x7F;
      M[0x6290] = c & 2 ? M[0x6290] & 0x7F : M[0x6290] | 0x80;
      M[0x6291] = c & 2 ? M[0x6291] | 0x80 : M[0x6291] & 0x7F;
    }
    // start_game ($6333): the scores, variables and buffers from $5CF4 cleared, the players set up
    P.fill(0x5CF4, 0x60, 0);
    P.new_game_players();
    P.unpatch();
    P.start_level();
    yield* P.main_loop();
  });

  // ---- the main loop
  // the records from ix to the end of the list ($69B5): each one's turn, the frame tick first
  // when FRAMES has moved on, and its handler by type from the table at $6374
  const records = function* (ix) {
    do {
      yield { cp: 0x6351 };
      if (P.irqByte(0x5C78) !== M[0x5DD4]) yield* P.frame_tick();
      const a = w(0x6374 + ((M[ix] << 1) & 0x7E));
      yield* P.jump(a, ix);
      // next_record ($69A8)
      M[0x5DCE] = (M[0x5DCE] + 1) & 255;
      ix = (ix + 8) & 0xFFFF;
    } while (ix < w(0x69B5));
  };
  // end_of_pass ($69BD): the pause while CAPS SHIFT is held, the pass counter up; and R read
  const endOfPass = function* () {
    for (;;) {
      P.io.out(0xFEFD, 0xFE);
      if (P.io.in(0xFEFE) & 1) break;
      yield;
    }
    // past the pause ($69C7): a checkpoint, so that the refresh register's read comes in a stretch
    // of its own, after the key that ended the pause
    yield { cp: 0x69C7 };
    setw(0x5DCC, (w(0x5DCC) + 1) & 0xFFFF);
    return P.readR();
  };
  // frame_tick ($6965): Jetman, the lasers and the sound, with the interrupts off; the pause and
  // the pass counter as at a pass's end
  P.def(0x6965, 'frame_tick', function* () {
    M[0x5DD4] = P.irqByte(0x5C78);
    M[0x5DD5] = 1;
    setw(0x69B5, 0x5D30); M[0x69D3] = 0xC3; setw(0x69D4, 0x699D);
    ints(false);
    yield* records(0x5D00);
    yield* endOfPass();
    // tick_done ($699D)
    P.unpatch();
    M[0x5DD5] = 0;
    ints(true);
  });
  // main_loop ($6345): a pass over the records from the rocket ($5D30) to $5D88, then the end of
  // the pass, new aliens and the items
  P.def(0x6345, 'main_loop', function* () {
    for (;;) {
      yield { cp: 0x6345 };
      ints(true);
      M[0x5DCB] = 0;
      yield* records(0x5D30);
      const r = yield* endOfPass();
      // next_random ($69C7)
      let a = M[w(0x69D4)];
      a = (a + M[M[0x5DCC]]) & 255;
      a = (a + r) & 255;
      M[0x5DCE] = a;
      // alien_census ($69DB)
      const n = M[0x5DCB];
      if (n < 3 || (!(a & 0x1F) && n < 6)) {
        const t = M[0x5D00] & 0x3F;
        if (!M[0x5DD7] && (t === 1 || t === 2)) {
          for (let hl = 0x5D50, b = 6; b; b--, hl += 8) if (!M[hl]) { P.spawn_alien(hl); break; }
        }
      }
      // spawn_items ($6A10)
      P.spawn_fuel();
      P.spawn_bonus();
    }
  });
  // spawn_alien ($6A19): the template at $6DCB in the empty slot ix: facing and height from the pass
  // counter, the colour from the slot, the type from the table at $6A64 by the level
  P.def(0x6A19, 'spawn_alien', ix => {
    copy(0x6DCB, ix, 8);
    const e = M[0x5DCC];
    M[ix + 4] = e & 0x40; M[ix] = e & 0x40;
    M[ix + 2] = ((e & 0x7F) + 0x28) & 255;
    const a = (((ix & 255) >> 3) & 3) + 2;
    M[ix + 3] = a; M[ix + 6] = a & 1;
    M[ix] = (M[ix] & 0xC0) | M[0x6A64 + (M[0x5DF0] & 7)];
  });
  // empty_slot ($691B): type 0, outside the frame tick a wait of 192 turns
  P.def(0x691B, 'empty_slot', () => { if (!M[0x5DD5]) P.delay(0xC0); });

  // the interrupt: the ROM's routine at $0038 moves FRAMES on (and scans the keyboard into system
  // variables the game never reads)
  P.frames_irq = () => {
    const v = (M[0x5C78] | M[0x5C79] << 8) + 1;
    M[0x5C78] = v & 255; M[0x5C79] = (v >> 8) & 255;
    if (v > 0xFFFF) M[0x5C7A] = (M[0x5C7A] + 1) & 255;
  };
  // start ($61E5): FRAMES's middle byte checked ($83, from tape block "3"), the high score, the
  // options and the scores cleared; then the menu, and a game, again and again
  P.def(0x61E5, 'start', function* () {
    if (M[0x5C79] !== 0x83) return;
    for (let k = 0; k < 10; k++) M[0x5CF0 + k] = 0;
    for (;;) {
      try { yield* P.game_selection(); } catch (e) { if (e !== P.RESTART) throw e; }
    }
  });
  P.program = () => P.start();
};
})(typeof window !== 'undefined' ? window : globalThis);
