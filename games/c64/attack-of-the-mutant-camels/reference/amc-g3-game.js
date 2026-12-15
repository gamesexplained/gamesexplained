/* amc-g3-game */
// Attack of the Mutant Camels, the port's third group: the start, the title page and its options, a
// new game, a life's start and the main loop, the ship's destruction and its debris, the two players'
// turns and lives, the sectors, the hyperwarp and its rockets, the arrival in the next sector, the
// pause and the game's end ($1000-$1019, $1400-$1568, $1DBE-$1FF2, $24F7-$27BC, $27D8-$2B18,
// $2B3D-$2DC7, $2DD7-$2E12 and $2E84-$2ECB). The places the game goes on at after its stack is reset
// (or left two bytes deep) are P.places, which P.program runs. A routine that waits (the title's keys,
// the pause), runs a long time drawn as it goes (the logo, the turn's sweep, the explosion, the
// hyperwarp) or leads to one is a generator.
(function (root) {
  'use strict';
  function install(P, H, K, V) {
    const M = P.M, { wr } = H;
    const vr = (r) => P.io.vicRead(r), vw = (r, v) => P.io.vicWrite(r, v & 255);
    const sw = (r, v) => P.io.sidWrite(r, v & 255);
    const cw = (i, v) => wr(0xD800 + i, v);
    const msbOr = (b) => vw(0x10, vr(0x10) | b), msbAnd = (b) => vw(0x10, vr(0x10) & b);
    const DELAY = 1281;                // LDY #0 and a DEY, BNE loop of 256

    P.places = {
      // $1000: the start, from the loader
      0x1000: function* () { P.start_program(); yield* P.title_then_game(); },
      // $1016: after the game's end, its stack two bytes deep
      0x1016: function* () { yield* P.title_then_game(); },
      // $28AC: a life starts again (LDX #$F6, TXS)
      0x28AC: function* () { yield* P.start_life(); },
      // $298B: the next sector, after the hyperwarp (LDX #$F6, TXS)
      0x298B: function* () { yield* P.next_sector_start(); },
    };

    // $1000: the border and the sky black, the character set at $2000 (a STA ($06),Y with $D000 in
    // $06 and $18 in Y), and the row tables and the panel
    P.start_program = function () {
      M[V.scratch] = 0xD0; M[V.chip_pointer] = 0;
      vw(0x20, 0); vw(0x21, 0);
      wr((M[V.chip_pointer] | M[V.scratch] << 8) + 0x18, 0x18);
      P.build_row_tables();
    };
    // $1016
    P.title_then_game = function* () {
      yield* P.show_title();
      yield* P.new_game();
    };

    // ---- the title page
    // $2B3D: the screen below the panel spaces from $04F0, every colour white. The rows of $0700
    // run to $07FF, the sprites' pointers among them, and two of those the interrupt writes too.
    P.clear_lower_screen = function () {
      let x = 0;
      do {
        M[0x04F0 + x] = 0x20; M[0x0500 + x] = 0x20; M[0x0600 + x] = 0x20;
        if (x === 0xFD || x === 0xFE) H.store(0x0700 + x, 0x20); else M[0x0700 + x] = 0x20;
        cw(x, 1); cw(0x100 + x, 1); cw(0x200 + x, 1); cw(0x300 + x, 1);
        x = (x - 1) & 255;
      } while (x);
    };
    // $2B5F: the credit line, then the logo
    P.show_title = function* () {
      P.clear_lower_screen();
      for (let x = 0x14; x; x--) M[V.f_0549 + x] = M[V.title_credit_base + x];
      yield* P.title_logo();
    };
    // $2B84: the logo's two halves, four expanded sprites, drawn in from the top and the bottom a line
    // at a time until they meet (each line after a delay of 16 x 256 turns), then the title's text,
    // start sector 1, collisions off. bolt_state $40 keeps the interrupt's footsteps quiet.
    P.title_logo = function* () {
      vw(0x15, 0); vw(0x17, 0x0F); vw(0x1D, 0x0F); vw(0x1C, 0); vw(0x10, 0);
      M[V.bolt_state] = 0x40;
      vw(0x27, 7); vw(0x28, 7); vw(0x29, 7); vw(0x2A, 7);
      vw(0x01, 0); vw(0x03, 0); vw(0x05, 0); vw(0x07, 0);
      vw(0x00, 0x94); vw(0x04, 0x94); vw(0x02, 0xC0); vw(0x06, 0xC0);
      M[V.sprite_pointers] = 0xDF; M[V.sprite_pointers + 1] = 0xE0; M[V.sprite_pointers + 2] = 0xE1; M[V.sprite_pointers + 3] = 0xE2;
      vw(0x15, 0x0F);
      for (;;) {
        yield* H.wait(2 + 16 * 1286 - 1);
        vw(0x01, vr(0x01) + 1); vw(0x03, vr(0x03) + 1); vw(0x05, vr(0x05) - 1); vw(0x07, vr(0x07) - 1);
        H.cmp(vr(0x01), vr(0x05));
        if (vr(0x01) === vr(0x05)) break;
      }
      for (let x = 0x20; x; x--) {
        M[V.f_065C + x] = M[V.title_name_base + x];
        M[V.f_06AC + x] = M[V.title_creator_base + x];
        M[V.f_06FC + x] = M[V.title_options_base + x];
        M[V.f_074C + x] = M[V.title_collisions_base + x];
        M[V.f_079C + x] = M[V.title_fire_base + x];
      }
      M[V.scratch] = 1;
      M[V.collisions_option] = 0;
      yield { cp: H.cp(0x2C2B) };                              // its JMP to the keys' loop
      return yield* P.title_keys();
    };
    // $2CD8: the title's loop: F1, F3 and F5 by the key the KERNAL's scan left in $C5, each waiting
    // for the key to be let go; and the fire button, or SPACE, as $DC11 reads $EF (port 1's fire and
    // SPACE pull the same line, the keyboard's row 7 selected). The game goes round many times a
    // raster line; the port once, with a bare yield (a polling loop's turn), reading $C5 from P.M,
    // which the interrupts run at each yield keep as the game's.
    P.title_keys = function* () {
      for (;;) {
        const k = M[V.last_key];
        H.cmp(k, 4);
        if (k === 4) { P.toggle_players(); yield* P.wait_key_release(); }
        else if (H.cmp(k, 5), k === 5) { P.next_start_sector(); yield* P.wait_key_release(); }
        else if (H.cmp(k, 6), k === 6) { P.toggle_collisions(); yield* P.wait_key_release(); }
        if (P.title_fire_check()) return P.start_from_title();
        yield;
      }
    };
    // $2CEF: true for the fire button
    P.title_fire_check = function () {
      const v = P.io.ciaRead(1);
      H.cmp(v, 0xEF);
      return v === 0xEF;
    };
    // $2D00: the players' digit 1, 2, 1...
    P.toggle_players = function () {
      let v = (M[V.players_digit] + 1) & 255; M[V.players_digit] = v;
      H.cmp(v, 0x33);
      if (v === 0x33) v = 0x31;
      M[V.players_digit] = v;
    };
    // $2D0F: until no key is down; then title_fire_check
    P.wait_key_release = function* () {
      for (;;) {
        const k = M[V.last_key];
        H.cmp(k, 0x40);
        if (k === 0x40) return;
        yield;
      }
    };
    // $2D18: the start sector one on, from 31 back to 1
    P.next_start_sector = function () {
      const s = (M[V.scratch] + 1) & 255; M[V.scratch] = s;
      H.cmp(s, 0x20);
      if (s === 0x20) return P.wrap_start_sector();
      return P.show_start_sector();
    };
    // $2D22: the start sector's two digits counted up from "00"
    P.show_start_sector = function () {
      M[V.start_sector_tens] = 0x30; M[V.start_sector_units] = 0x30;
      let x = M[V.scratch];
      do {
        const u = (M[V.start_sector_units] + 1) & 255; M[V.start_sector_units] = u;
        H.cmp(u, 0x3A);
        if (u === 0x3A) { M[V.start_sector_units] = 0x30; M[V.start_sector_tens] = (M[V.start_sector_tens] + 1) & 255; }
        x = (x - 1) & 255;
      } while (x);
    };
    // $2D44
    P.wrap_start_sector = function () { M[V.scratch] = 1; return P.show_start_sector(); };
    // $2D4B: COLLISIONS " NO" or "YES" (the space in front of NO is what options_to_game tests)
    P.toggle_collisions = function () {
      const t = M[V.collisions_text]; H.cmp(t, 0x20);
      if (t === 0x20) return P.collisions_yes();
      M[V.collisions_text] = 0x20; M[0x0768] = 0x0E; M[0x0769] = 0x0F;
    };
    // $2D64
    P.collisions_yes = function () { M[V.collisions_text] = 0x19; M[0x0768] = 0x05; M[0x0769] = 0x13; };
    // $2DB6: the sprites' places all 0, every sprite off
    P.start_from_title = function () {
      for (let x = 0x10; x; x--) wr(0xCFFF + x, 0);
      vw(0x15, 0);
      return P.start_with_options();
    };
    // $2D76: five lives each, the players, and the options taken
    P.start_with_options = function () {
      M[V.lives_player_1] = 5; M[V.lives_player_2] = 5;
      P.set_player_count();
      return P.options_to_game();
    };
    // $2D87: the start sector and the collisions option from the title, and the screen cleared
    P.options_to_game = function () {
      M[V.sector_number] = M[V.scratch];
      M[V.collisions_option] = 0;
      const t = M[V.collisions_text]; H.cmp(t, 0x20);
      if (t !== 0x20) M[V.collisions_option] = 0xFF;
      P.clear_lower_screen();
      P.build_row_tables();
    };
    // $2DA1: player 2 in play first with 6 lives, or with 1 in a game for one; the first life
    // counted (count_down_lives) then goes to player 1
    P.set_player_count = function () {
      M[V.lives_player_2] = 6; M[V.player_in_play] = 2;
      const d = M[V.players_digit]; H.cmp(d, 0x31);
      if (d === 0x31) M[V.lives_player_2] = 1;
    };

    // ---- a new game and a life
    // $27D8: sector and march from the title, both players' stores begun with the camels' state
    P.new_game = function* () {
      P.c = 0; M[V.lives_player_2] = H.adc(M[V.lives_player_2], 0);
      M[V.p1_store_sector] = M[V.sector_number];
      M[V.p1_store_march_step] = 0; M[V.p1_store_march_page] = 0;
      P.set_march_and_camels(0);
      for (let x = 0x30; x; x--) M[V.player_1_store + x] = M[V.camel_colours_base + x];
      return yield* P.start_life();
    };
    // $2939
    P.set_march_and_camels = function (a) {
      M[V.march_step] = a; M[V.march_page] = a;
      return P.start_sector_camels();
    };
    // $2E84: voice 3's pitch (the ship's engine), then six camels in their places
    P.start_sector_camels = function () { sw(0x0F, 0x8A); return P.mark_life_start(); };
    // $296A: the next life's start counts the lives
    P.mark_life_start = function () { M[V.count_lives_flag] = 0xDD; return P.six_camels_left(); };
    // $2896
    P.six_camels_left = function () {
      M[V.camels_left] = 6; M[V.p1_store_camels_left] = 6;
      return P.reset_camels();
    };
    // $1400: the ship in the middle facing left, the mountains and the ground, the scanner's box,
    // the camel's four sprites, its walk and march begun, the voices set
    P.start_life = function* () {
      vw(0x15, 0x81);
      M[V.ship_speed] = 1; M[V.ship_shape] = 0xCA;
      M[V.scroll_delay] = 0x20; M[V.scroll_countdown] = 0x20;
      M[V.ship_x] = 0xA0; M[V.ship_y] = 0x70;
      vw(0x17, 0x78); vw(0x1D, 0x78);
      vw(0x25, 7); vw(0x26, 0x0E); vw(0x27, 1);
      M[V.ship_facing] = 0; M[V.mountain_start] = 2;
      vw(0x1B, 0); vw(0x1C, 3);
      P.draw_mountains();
      M[V.pass_step] = 1; M[V.steer_countdown] = 1;
      sw(0x04, 0); sw(0x0B, 0); sw(0x13, 0); sw(0x18, 0x0F); sw(0x05, 0x0A); sw(0x0C, 0x0A);
      sw(0x06, 0); sw(0x0D, 0); sw(0x01, 0x19);
      P.draw_ground();
      M[V.box_x] = 0x9F; vw(0x0F, 0x52); M[0x07FF] = 0xD1; vw(0x2E, 1);
      M[V.count_21] = 0x0A; M[V.turn_state] = 0;
      P.place_scanner_box();
      vw(0x07, 0x84); vw(0x09, 0x84); vw(0x0B, 0xAE); vw(0x0D, 0xAE);
      M[0x07FB] = 0xC0; M[0x07FC] = 0xC1; H.store(0x07FD, 0xC2); H.store(0x07FE, 0xC6);
      M[V.camel_on_screen] = 0xFF;
      vr(0x1F);
      M[V.landscape_divider] = 8; M[V.unread_27] = 0x0A;
      H.store(V.walk_step, 4);
      M[V.march_counter] = 1;
      sw(0x08, 2);
      M[V.scanner_march_count] = 0x40;
      return yield* P.start_life_part_2();
    };
    // $1F00: the bolts, the stars and the bonus; the game's interrupt installed; the lives counted
    // when a life was lost (count_lives_flag), and the sector's speeds and the bottom row
    P.start_life_part_2 = function* () {
      M[V.fire_latch] = 0; M[V.bullet_direction] = 0;
      M[0x07F9] = 0xCC;
      sw(0x13, 0x0A); sw(0x14, 0);
      M[V.destroy_countdown] = 0;
      H.store(V.head_shape, 0xC1);
      M[V.world_step] = 0xFF; M[V.world_page] = 9;
      M[V.unread_ff] = 0;
      M[V.search_divider] = 4;
      M[V.irq_vector] = 0xA8; M[V.irq_vector + 1] = 0x1A;
      H.store(V.irq_divider, 0x10);
      P.draw_stars();
      M[V.star_index] = 0; M[V.twinkle_countdown] = 3; M[V.count_21] = 0;
      M[V.bolt_countdown] = 0x10; M[V.bolt_delay] = 0x10;
      M[V.homing_countdown] = 3; M[V.homing_reload] = 3;
      M[V.nasty_countdown] = 7; M[V.nasty_reload] = 7;
      M[V.bolt_state] = 0; M[V.bolt_shape] = 0xD0;
      vw(0x29, 1); M[V.old_bolt_timer_count] = 1;
      M[V.footstep_block] = 0; M[V.flash_count] = 0;
      M[V.ship_shields] = 4; M[V.score_flash_step] = 4; M[V.score_pointer_hi] = 4;
      vw(0x21, 0);
      M[V.score_colour_pointer_hi] = 0xD8;
      vr(0x1E);
      M[V.bonus_hundreds] = 1;
      M[V.rocket_delay] = 0x30; M[V.march_delay] = 0x80;
      if (M[V.count_lives_flag]) yield* P.count_lives();
      M[V.count_lives_flag] = 0xDD;
      P.show_bonus();
      P.set_sector_speeds();
      sw(0x01, 0x19);
      M[V.collision_sample] = 0;
      return yield* P.main_loop();
    };
    // $1500: the main loop, seventeen calls and 45 NOPs, about 29 passes a frame
    P.main_loop = function* () {
      for (;;) {
        yield { cp: 0x1500 }; P.place_ship();
        yield { cp: 0x1503 }; P.read_stick_up_down();
        yield { cp: 0x1506 }; P.count_pass_step();
        yield { cp: 0x1509 }; P.steer_ship();
        yield { cp: 0x150C }; P.turn_ship();
        yield { cp: 0x150F }; P.place_camel();
        yield { cp: 0x1512 }; P.march_camels();
        yield { cp: 0x1515 }; P.fire_button();
        yield { cp: 0x1518 }; P.bullet_tick();
        yield { cp: 0x151B }; yield* P.camel_destroyed_step();
        yield { cp: 0x151E }; yield* P.show_head_shape();
        yield { cp: 0x1521 }; yield* P.camel_bolt();
        yield { cp: 0x1524 }; P.flash_background();
        yield { cp: 0x1527 }; yield* P.sample_collisions();
        yield { cp: 0x152A }; yield* P.collide_with_camel();
        yield { cp: 0x152D }; yield* P.camels_got_through();
        yield { cp: 0x1530 }; yield* P.commodore_key_check();
      }
    };

    // ---- the ship destroyed
    // $1DBE: the voices off but voice 2's noise, the explosion's shape, the border through every
    // colour, the shape two on at colours $A0 and $50 (and back to the first after), then the
    // debris: four pieces, sprites 0-3 expanded, flying apart from the ship
    P.destroy_ship = function* () {
      sw(0x04, 0); sw(0x0B, 0); sw(0x12, 0);
      M[V.bolt_state] = 0xFF;
      sw(0x09, 1); sw(0x0B, 0x81);
      vw(0x27, 1); vw(0x1C, 0);
      yield* P.show_explosion_shape(0xD2);
      let x = 0;
      do {
        vw(0x20, x);
        let n = 4 + DELAY + 2 + 3 + 2 + 3 + 2 + 3;
        if (x === 0xA0) { M[V.sprite_pointers] = (M[V.sprite_pointers] + 1) & 255; n += 5; }
        if (x === 0x50) { M[V.sprite_pointers] = (M[V.sprite_pointers] + 1) & 255; n += 5; }
        x = (x - 1) & 255;
        if (!x) n--;
        yield* H.wait(n);
      } while (x);
      return yield* P.after_border_flash(0xD2);
    };
    // $1EE3
    P.show_explosion_shape = function* (a) {
      M[V.sprite_pointers] = a;
      yield* H.wait(DELAY);
    };
    // $1E04: the four pieces' places from the ship's, in eight bytes from $40 (one of them the
    // interrupt's counter at $45, which it goes on counting), and 96 steps
    P.after_border_flash = function* (a) {
      M[V.sprite_pointers] = a;
      vw(0x1D, 0x79); vw(0x17, 0x79); vw(0x20, 0);
      P.show_sprites_set_timer(0x81);
      const sx = M[V.ship_x], sy = M[V.ship_y];
      M[V.search_page] = sx; M[V.search_step] = sx; M[V.camel_x] = sx; M[V.search_divider] = sx;
      M[V.debris_y] = sy; H.store(V.irq_divider, sy); M[V.dying_camel] = sy; M[V.star_index] = sy;
      return yield* P.fly_debris();
    };
    // $1EEC
    P.show_sprites_set_timer = function (a) { vw(0x15, a); M[V.box_x] = 0x60; };
    // $1E2D: each step, every byte not yet 0 a step on (the x of two pieces up, two down; the y of
    // two down, two up), a delay, the pieces placed; the steps end early when $45 and $44 are both 0
    P.fly_debris = function* () {
      for (;;) {
        yield { cp: H.cp(0x1E2D) };
        if (M[V.search_page]) M[V.search_page] = (M[V.search_page] + 1) & 255;
        if (M[V.search_step]) M[V.search_step] = (M[V.search_step] + 1) & 255;
        if (M[V.camel_x]) M[V.camel_x] = (M[V.camel_x] - 1) & 255;
        if (M[V.search_divider]) M[V.search_divider] = (M[V.search_divider] - 1) & 255;
        if (M[V.debris_y]) M[V.debris_y] = (M[V.debris_y] + 1) & 255;
        if (H.ib(V.irq_divider)) H.store(V.irq_divider, H.ib(V.irq_divider) - 1);
        if (M[V.dying_camel]) M[V.dying_camel] = (M[V.dying_camel] + 1) & 255;
        if (M[V.star_index]) M[V.star_index] = (M[V.star_index] - 1) & 255;
        yield* H.wait(DELAY);
        M[0x07F9] = 0xD2; M[0x07FA] = 0xD2; M[0x07FB] = 0xD2;
        vw(0x28, 1); vw(0x29, 1); vw(0x2A, 1);
        vw(0x17, 0x0F); vw(0x1D, 0x0F); vw(0x15, 0x0F);
        if (!H.ib(V.irq_divider) && !M[V.debris_y]) H.jump(0x28AC);
        P.place_debris();
        if (!P.count_debris_steps()) return P.end_of_death();
      }
    };
    // $1E90: pieces 4 to 1 are sprites 3 to 0, their y from $47-$44 and their x from $43-$40,
    // doubled; piece 0's two bytes go to $CFFF and $CFFE, under the chips, after a shift loop of 256
    P.place_debris = function () {
      for (let x = 4; ; ) {
        M[V.cell_char] = x;
        P.c = 0; M[V.cell_colour] = H.asl(x);
        const y = x === 2 ? H.ib(V.irq_divider) : M[V.search_divider + x];
        wr(0xCFFF + M[V.cell_colour], y);
        let a = 1, n = M[V.cell_char];
        do { a = H.asl(a); n = (n - 1) & 255; } while (n);
        M[V.chip_pointer] = H.ror(a);
        P.c = 0; a = H.asl(M[V.march_page + M[V.cell_char]]);
        wr(0xCFFE + M[V.cell_colour], a);
        if (P.c) vw(0x10, vr(0x10) | M[V.chip_pointer]);
        else vw(0x10, (M[V.chip_pointer] ^ 0xFF) & vr(0x10));
        x = (M[V.cell_char] - 1) & 255;
        H.cmp(x, 0xFF);
        if (x === 0xFF) break;
      }
      sw(0x0B, 0); sw(0x0B, 0x81);
    };
    // $1EF4: false at the last of the 96 steps
    P.count_debris_steps = function () {
      const b = (M[V.box_x] - 1) & 255; M[V.box_x] = b;
      return b !== 0;
    };
    // $1563: only the scanner's box left on, and the life starts again
    P.end_of_death = function () {
      vw(0x15, 0x80);
      H.jump(0x28AC);
    };

    // ---- the players and their lives
    // $2971: the bottom two rows spaces, then the lives counted
    P.count_lives = function* () {
      for (let x = 0x50; x; x--) M[V.f_0797 + x] = 0x20;
      return yield* P.count_down_lives();
    };
    // $2AF0: with both players alive, the turn changes; with one, it plays on; the game ends when
    // both are out
    P.count_down_lives = function* () {
      if (M[V.lives_player_1] && M[V.lives_player_2]) return yield* P.switch_players();
      const a = M[V.lives_player_1]; H.cmp(a, M[V.lives_player_2]);
      if (a !== M[V.lives_player_2]) return yield* P.take_life_in_play();
      return P.game_over();
    };
    // $2B04: a life off the player in play (player 1's by DEC, INC and DEC of the two counts)
    P.take_life_in_play = function* () {
      const p = M[V.player_in_play]; H.cmp(p, 2);
      if (p !== 2) {
        M[V.lives_player_1] = (M[V.lives_player_1] - 1) & 255;
        M[V.lives_player_2] = (M[V.lives_player_2] + 1) & 255;
      }
      M[V.lives_player_2] = (M[V.lives_player_2] - 1) & 255;
      const a = M[V.lives_player_1]; H.cmp(a, M[V.lives_player_2]);
      if (a === M[V.lives_player_2]) return P.game_over();
      return yield* P.show_turn_and_return();
    };
    // $2807: the other player's turn, a life off theirs
    P.switch_players = function* () {
      const p = M[V.player_in_play]; H.cmp(p, 2);
      if (p === 2 || !M[V.lives_player_1]) return yield* P.take_player_two_life();
      M[V.lives_player_1] = (M[V.lives_player_1] - 1) & 255;
      M[V.player_in_play] = 2;
      return yield* P.swap_player_state();
    };
    // $281A
    P.take_player_two_life = function* () {
      M[V.lives_player_2] = (M[V.lives_player_2] - 1) & 255;
      return yield* P.set_player_one();
    };
    // $2827
    P.set_player_one = function* () {
      M[V.player_in_play] = 1;
      return yield* P.swap_player_state();
    };
    // $282B: the player who was in play's camels, march, sector and camels left saved at $38C0
    // (player 1) or $39C0 (player 2), through the pointer at $07; the other's loaded; the score that
    // flashes is the new player's
    P.swap_player_state = function* () {
      M[V.row_pointer] = 0x38; M[V.scratch] = 0xC0;
      const p = M[V.player_in_play]; H.cmp(p, 1);
      if (p === 1) M[V.row_pointer] = (M[V.row_pointer] + 1) & 255;
      let s = M[V.scratch] | M[V.row_pointer] << 8;
      for (let y = 0x30; y; y--) M[(s + y) & 0xFFFF] = M[V.camel_colours_base + y];
      M[s + 0x31] = M[V.march_step]; M[s + 0x32] = M[V.march_page]; M[s + 0x33] = M[V.sector_number];
      P.save_camels_left(0x33);
      const q = M[V.player_in_play]; H.cmp(q, 2);
      if (q !== 2) { M[V.row_pointer] = 0x38; M[V.score_pointer] = 0x4F; M[V.score_colour_pointer] = 0x4F; }
      else { M[V.row_pointer] = 0x39; M[V.score_pointer] = 0x70; M[V.score_colour_pointer] = 0x70; }
      s = M[V.scratch] | M[V.row_pointer] << 8;
      for (let y = 0x30; y; y--) M[V.camel_colours_base + y] = M[(s + y) & 0xFFFF];
      M[V.march_step] = M[s + 0x31]; M[V.march_page] = M[s + 0x32]; M[V.sector_number] = M[s + 0x33];
      P.load_camels_left(0x33);
      return yield* P.show_turn_and_return();
    };
    // $28A0 and $28A6: camels_left at Y + 1 of the store
    P.save_camels_left = function (y) { M[((M[V.scratch] | M[V.row_pointer] << 8) + y + 1) & 0xFFFF] = M[V.camels_left]; };
    P.load_camels_left = function (y) { M[V.camels_left] = M[((M[V.scratch] | M[V.row_pointer] << 8) + y + 1) & 0xFFFF]; };
    // $2892
    P.show_turn_and_return = function* () { yield* P.show_whose_turn(); };
    // $28B6: both scores white, "PLAYER ONE'S TURN" (or TWO'S) under the panel, voice 1 swept down
    // from a high note 240 times, each sweep shorter, the line cleared, the scanner's camels drawn
    P.show_whose_turn = function* () {
      for (let x = 7; x; x--) { cw(0x4F + x, 1); cw(0x70 + x, 1); }
      for (let x = 0x28; x; x--) M[V.f_049F + x] = 0x20;
      for (let x = 0x0B; x; x--) { M[V.f_04AB + x] = M[V.turn_text_base + x]; cw(0xAB + x, 0x0E); }
      let x = 0x0D;
      const p = M[V.player_in_play]; H.cmp(p, 2);
      if (p === 2) x = 0x10;
      for (let y = 3; y; y--) { M[V.f_04B8 + y] = M[V.turn_text_base + x]; cw(0xB8 + y, 7); x++; }
      M[V.scratch] = 0xF0;
      let a = 0xF0;
      do {
        let n = M[V.scratch];
        do {
          sw(0x01, n);
          sw(0x00, a);                                          // sixteen times, the same byte
          sw(0x04, 0); a = 0x11; sw(0x04, a);
          n = (n - 1) & 255;
          yield* H.wait(n ? 164 : 163);
        } while (n);
        M[V.scratch] = (M[V.scratch] - 1) & 255;
        yield* H.wait(M[V.scratch] ? 11 : 10);
      } while (M[V.scratch]);
      for (let i = 0x28; i; i--) M[V.f_049F + i] = 0x20;
      return P.draw_scanner_camels();
    };
    // $2940: each live camel's mark on the scanner's row
    P.draw_scanner_camels = function () {
      for (let x = 6; x; x--) {
        const s = M[V.shield_levels + x]; H.cmp(s, 0xFF);
        if (s === 0xFF) continue;
        M[V.cell_row] = P.camel_column_row4(x);
        M[V.cell_char] = 0x24; M[V.cell_colour] = 1;
        M[V.saved_index] = x;
        P.plot_char();
        x = M[V.saved_index];
      }
    };
    // $2962
    P.camel_column_row4 = function (x) { M[V.cell_column] = M[V.camel_columns + x]; return 4; };

    // ---- the sectors
    // $297E: the sector one on, to 31 at most; the camels again, and the hyperwarp
    P.sector_cleared = function* () {
      let s = (M[V.sector_number] + 1) & 255; M[V.sector_number] = s;
      H.cmp(s, 0x20);
      if (s === 0x20) M[V.sector_number] = (s - 1) & 255;
      return yield* P.next_sector_camels();
    };
    // $2995
    P.next_sector_camels = function* () {
      P.reset_camels();
      M[V.march_step] = 0; M[V.march_page] = 0;
      P.draw_scanner_camels();
      return yield* P.six_left_then_warp();
    };
    // $29B4
    P.six_left_then_warp = function* () {
      M[V.camels_left] = 6;
      return yield* P.start_hyperwarp();
    };
    // $298B (after the stack's reset): the next sector's life, its lives not counted
    P.next_sector_start = function* () {
      M[V.count_lives_flag] = 0;
      return yield* P.clear_march();
    };
    // $29A4
    P.clear_march = function* () {
      M[V.march_step] = 0; M[V.march_page] = 0;
      M[V.count_lives_flag] = 0;
      return yield* P.start_life();
    };
    // $29BB: the sector's march, bolt, homing, rocket and nasty-bolt speeds from its tables, and the
    // bottom row
    P.set_sector_speeds = function () {
      const x = M[V.sector_number];
      M[V.march_delay] = M[V.march_delays + x];
      M[V.bolt_countdown] = M[V.bolt_delays + x]; M[V.bolt_delay] = M[V.bolt_delays + x];
      M[V.homing_countdown] = M[V.homing_delays + x]; M[V.homing_reload] = M[V.homing_delays + x];
      M[V.rocket_delay] = M[V.rocket_delays + x];
      M[V.nasty_countdown] = M[V.nasty_counts + x]; M[V.nasty_reload] = M[V.nasty_counts + x];
      for (let i = 0x28; i; i--) { M[V.f_0797 + i] = M[V.bottom_row_base + i]; cw(0x397 + i, 7); }
      return P.show_jets_and_sector();
    };
    // $2A17: the two players' jets (lives) and the sector, counted up from "00" by its number
    P.show_jets_and_sector = function () {
      P.c = 0; M[V.p1_jets_digit] = H.adc(M[V.lives_player_1], 0x30);
      P.c = 0; M[V.p2_jets_digit] = H.adc(M[V.lives_player_2], 0x30);
      cw(0x39D, 4); cw(0x3BF, 4);
      let x = M[V.sector_number];
      do {
        P.sector_digit_step();
        const u = (M[V.sector_units] + 1) & 255; M[V.sector_units] = u;
        H.cmp(u, 0x3A);
        if (u === 0x3A) { M[V.sector_units] = 0x30; M[V.sector_tens] = (M[V.sector_tens] + 1) & 255; }
        x = (x - 1) & 255;
      } while (x);
      cw(0x3B0, 3); cw(0x3AF, 3);
    };
    // a turn of show_jets_and_sector's loop, counted for the page's clock
    P.sector_digit_step = function () {};

    // ---- the game's end
    // $2DF8: each player's score against the high score, then the title page (the stack left two
    // bytes deep)
    P.game_over = function () {
      M[V.chip_pointer] = 4; M[V.cell_colour] = 0x4F;
      P.check_high_score();
      M[V.cell_colour] = 0x70;
      P.check_high_score();
      H.jump(0x1016);
    };
    // $2DD7: the score at ($05) digit by digit against the high score's (BPL on the difference)
    P.check_high_score = function () {
      const s = M[V.cell_colour] | M[V.chip_pointer] << 8;
      for (let y = 1; y < 8; y++) {
        const a = M[s + y], d = H.cmp(a, M[V.high_score_text + y]);
        if (!d) continue;
        if (!(d & 0x80)) return P.copy_high_score();
        return;
      }
    };
    // $2DEA: the new high score, on the panel too
    P.copy_high_score = function () {
      const s = M[V.cell_colour] | M[V.chip_pointer] << 8;
      for (let y = 1; ; ) {
        M[V.high_score_text + y] = M[s + y]; M[V.f_0412 + y] = M[s + y];
        y++; H.cmp(y, 8);
        if (y === 8) return;
      }
    };

    // ---- the pause
    // $2EC4: the Commodore key ($028D, 2)
    P.commodore_key_check = function* () {
      const f = H.ib(V.shift_flags); H.cmp(f, 2);
      if (f === 2) return yield* P.pause_check();
    };
    // $2E9B: with F1 too, the screen white until no key is down and F1 is pressed and let go again.
    // The three loops are polled as the title's is ($2EA6 is the checkpoint before them).
    P.pause_check = function* () {
      const k = H.ib(V.last_key); H.cmp(k, 4);
      if (k !== 4) return;
      vw(0x20, 1); vw(0x21, 1);
      yield { cp: H.cp(0x2EA6) };
      yield* P.wait_last_key(0x40);
      yield* P.wait_last_key(4);
      vw(0x20, 0); vw(0x21, 0);
      yield* P.wait_last_key(0x40);
    };
    // the pause's three loops: LDA $C5, CMP, BNE back, until $C5 holds k
    P.wait_last_key = function* (k) {
      for (;;) {
        const v = M[V.last_key]; H.cmp(v, k);
        if (v === k) return;
        yield;
      }
    };

    // ---- the hyperwarp
    // $24F7: the ship's sprite at (ship_x x 2, ship_y)
    P.place_ship_sprite = function () {
      vw(0x01, M[V.ship_y]);
      vw(0x00, H.asl(M[V.ship_x]));
      if (P.c) msbOr(0x01); else msbAnd(0xFE);
    };
    // $2516: the voices off, the ship in the middle (the sprites' enable set to ship_y for a
    // moment), HYPERDRIVE on the bottom row, and the drive's sound: voice 1's pitch swept from 0 up
    // in steps of $30 with its gate opened at each, 32 times, the border the pitch's high byte
    P.start_hyperwarp = function* () {
      sw(0x04, 0); sw(0x0B, 0); sw(0x12, 0);
      M[V.bolt_state] = 0x80;
      M[V.ship_x] = 0xA0;
      P.show_ship_for_warp(M[V.ship_y]);
      P.place_ship_sprite();
      for (let x = 0x20; x; x--) { M[V.f_07C2 + x] = M[V.hyperdrive_text_base + x]; cw(0x3C2 + x, 1); }
      for (let x = 0x20; x; x--) {
        M[V.scratch] = 0; M[V.row_pointer] = 0;
        yield* H.wait(8);
        for (;;) {
          sw(0x00, M[V.row_pointer]); sw(0x01, M[V.scratch]);
          sw(0x04, 0); sw(0x04, 0x21);
          P.c = 0; M[V.row_pointer] = H.adc(M[V.row_pointer], 0x30);
          M[V.scratch] = H.adc(M[V.scratch], 0);
          vw(0x20, M[V.scratch]);
          const done = M[V.scratch] === 0xFF; H.cmp(M[V.scratch], 0xFF);
          yield* H.wait(done ? 52 : 53);
          if (done) break;
        }
        yield* H.wait(x > 1 ? 5 : 4);
      }
      return yield* P.warp_through_rockets();
    };
    // $27B0
    P.show_ship_for_warp = function (a) {
      vw(0x15, a);
      M[V.ship_shape] = 0xCA; M[V.sprite_pointers] = 0xCA;
      return P.show_rocket_sprite();
    };
    // $259A: the rocket is sprite 2, its second colour yellow
    P.show_rocket_sprite = function () { vw(0x25, 7); vw(0x15, 5); };
    // $25A5: the flight through the rockets: the ship drifts left as the mountains scroll, steered
    // up and down; a rocket that touches it destroys it; at x $40 the flight ends
    P.warp_through_rockets = function* () {
      vw(0x20, 0); sw(0x04, 0);
      vr(0x1E);
      M[V.ship_facing] = 0;
      M[V.box_x] = 0x80; M[V.count_21] = 0x80;
      M[V.camel_on_screen] = 0x10;
      P.set_up_rocket();
      for (;;) {
        P.hyperwarp_steer();
        P.warp_scroll();
        yield* P.move_rocket();
        if (yield* H.live(0x25CF, 'collide')) return yield* P.destroy_ship();
        const x = M[V.ship_x]; H.cmp(x, 0x40);
        if (x === 0x40) return yield* P.warp_exit_loop();
      }
    };
    // $25E0: every count_21 turns, the ship placed and steered, voice 1's pitch from its x (an SBC
    // on the carry the stick's routine left)
    P.hyperwarp_steer = function () {
      const b = (M[V.box_x] - 1) & 255; M[V.box_x] = b;
      if (b) return;
      M[V.box_x] = M[V.count_21];
      P.place_ship_sprite();
      P.read_stick_move_ship();
      sw(0x01, H.sbc(0xA1, M[V.ship_x]));
      sw(0x04, 0); sw(0x04, 0x81);
    };
    // $2607: every 16 turns warp_step_count counts down; at 0 it starts again one shorter, the
    // mountains scroll and the ship moves a step left
    P.warp_scroll = function () {
      const t = (M[V.warp_tick] - 1) & 255; M[V.warp_tick] = t;
      if (t) return;
      M[V.warp_tick] = M[V.camel_on_screen];
      const c = (M[V.warp_step_count] - 1) & 255; M[V.warp_step_count] = c;
      if (c) return;
      M[V.warp_step_count] = M[V.warp_step_reload];
      P.scroll_mountains();
      M[V.ship_x] = (M[V.ship_x] - 1) & 255;
      M[V.warp_step_reload] = (M[V.warp_step_reload] - 1) & 255;
      return P.place_ship_sprite();
    };
    // $2623
    P.set_warp_timers = function () {
      M[V.warp_step_count] = 0x60; M[V.warp_step_reload] = 0x60; M[V.warp_tick] = 0x10;
    };
    // $262E: the ship and the mountains on, to x $E0: the ship's two colours from its x, voice 2's
    // pitch from the raster
    P.warp_exit = function* () {
      vw(0x1D, 1);
      const x = M[V.ship_x]; H.cmp(x, 0xE0);
      if (x === 0xE0) return yield* P.flash_after_warp();
      M[V.warp_step_reload] = 1;
      vw(0x25, M[V.ship_x]);
      vw(0x26, H.adc(M[V.ship_x], 8));
      sw(0x08, yield* H.live(0x264A, 'raster'));
      sw(0x0B, 0); sw(0x0B, 0x21);
      P.warp_exit_step();
      return yield* P.warp_exit_loop();
    };
    // $2660
    P.warp_exit_step = function () {
      const t = M[V.warp_tick]; H.cmp(t, 1);
      if (t === 1) M[V.ship_x] = (M[V.ship_x] - 1) & 255;
      P.scroll_mountains();
      return P.warp_scroll();
    };
    // $27A8: only the ship on
    P.warp_exit_loop = function* () {
      vw(0x15, 1);
      return yield* P.warp_exit();
    };
    // $266E: the border and the sky black and white by turns, 256 times, voice 1 at the raster's
    // line, the mountains scrolling
    P.flash_after_warp = function* () {
      sw(0x0B, 0);
      let x = 0;
      do {
        const a = x & 1;
        vw(0x20, a); vw(0x21, a ^ 1);
        sw(0x01, yield* P.scroll_and_read_raster());
        sw(0x04, 0); sw(0x04, 0x81);
        x = (x - 1) & 255;
      } while (x);
      vw(0x20, 0); vw(0x21, 0);
      return yield* P.set_arrival_height();
    };
    // $26A3
    P.scroll_and_read_raster = function* () {
      P.scroll_mountains();
      return yield* H.live(0x26AD, 'raster');
    };
    // $2E8C
    P.set_arrival_height = function* () {
      M[V.ship_y] = 0x70;
      return yield* P.arrive_in_sector();
    };
    // $26AE: the ship flown in from the left edge to the middle 160 times, each from one step
    // further on, its colour one on at every step, two voices at its x and x + $80
    P.arrive_in_sector = function* () {
      vw(0x17, 0x78); vw(0x1D, 0x78);
      for (let x = 0x20; x; x--) M[V.f_07C2 + x] = 0x20;
      vw(0x26, 0x0E);
      M[V.box_x] = 0; M[V.count_21] = 0;
      for (;;) {
        const a = M[V.box_x];
        M[V.ship_x] = a;
        sw(0x01, a);
        sw(0x08, H.adc(a, 0x80));
        sw(0x04, 0); sw(0x0B, 0); sw(0x04, 0x21); sw(0x0B, 0x21);
        P.warp_ship_colour_step();
        const c = P.c;
        M[V.box_x] = (M[V.box_x] + 1) & 255;
        const b = M[V.box_x]; H.cmp(b, 0xA0);
        let n = c ? 98 : 99;
        if (b !== 0xA0) { yield* H.wait(n); continue; }
        M[V.count_21] = (M[V.count_21] + 1) & 255;
        const k = M[V.count_21]; H.cmp(k, 0xA0);
        if (k === 0xA0) { yield* H.wait(n + 12); return yield* P.end_arrival(); }
        M[V.box_x] = M[V.count_21];
        yield* H.wait(n + 20);
      }
    };
    // $2704
    P.warp_ship_colour_step = function () {
      vw(0x25, vr(0x25) + 1);
      return P.place_ship_sprite();
    };
    // $270A: the voices off, and the next sector (TXS)
    P.end_arrival = function* () {
      sw(0x04, 0); sw(0x0B, 0);
      H.jump(0x298B);
    };
    // $2715: the rocket from the right edge ($F0), expanded across, its speed the sector's
    P.set_up_rocket = function () {
      M[V.search_page] = 0xF0;
      vw(0x1D, 4);
      M[V.scanner_march_count] = M[V.rocket_delay];
      M[V.march_counter] = 7; M[V.world_page] = 7;
      return P.set_warp_timers();
    };
    // $272D: every rocket_delay turns the rocket a step on (x from search_page); a new one, at x
    // $F0, starts 16 lines above the ship and up to 31 below that by the raster; it turns through
    // seven shapes and homes on the ship's line every seventh step
    P.move_rocket = function* () {
      const c = (M[V.scanner_march_count] - 1) & 255; M[V.scanner_march_count] = c;
      if (c) return;
      M[V.scanner_march_count] = M[V.rocket_delay];
      const s = M[V.search_page]; H.cmp(s, 0xF0);
      if (s === 0xF0) {
        vw(0x05, H.sbc(M[V.ship_y], 0x10));
        const r = yield* H.live(0x2746, 'raster');
        P.c = 0; vw(0x05, H.adc(r & 0x1F, vr(0x05)));
      }
      M[V.search_page] = (M[V.search_page] + 1) & 255;
      vw(0x04, H.asl(M[V.search_page]));
      if (P.c) msbOr(0x04); else msbAnd(0xFB);
      M[0x07FA] = M[V.rocket_shapes_base + M[V.march_counter]];
      const w = (M[V.world_page] - 1) & 255; M[V.world_page] = w;
      if (!w) return P.home_rocket();
    };
    // $2781
    P.rocket_shape_step = function () {
      M[V.world_page] = 7;
      const m = (M[V.march_counter] - 1) & 255; M[V.march_counter] = m;
      if (m) return;
      M[V.march_counter] = 7;
    };
    // $2795: the rocket's line a step toward the ship's (two up and one down when it is above)
    P.home_rocket = function () {
      if (H.cmp(vr(0x05), M[V.ship_y]) & 0x80) { vw(0x05, vr(0x05) + 1); vw(0x05, vr(0x05) + 1); }
      vw(0x05, vr(0x05) - 1);
      return P.rocket_shape_step();
    };
  }
  (root.AMC_GROUPS = root.AMC_GROUPS || []).push(install);
  if (typeof module !== 'undefined') module.exports = install;
})(typeof globalThis !== 'undefined' ? globalThis : this);
