/* amc-g2-camels */
// Attack of the Mutant Camels, the port's second group: the camel on the screen and its march, the
// scanner, hits and a camel's death, its walk (from the interrupt), its bolts and the ship's
// shields, the collisions and the camels getting through ($1600-$1665, $1766-$17ED, $18F4-$19B2,
// $1A23-$1AD2, $1B4A-$1DBD, $2400-$2448, $24E0, $27C2-$27D7, $2B19-$2B3C, $2DC8-$2DD6 and
// $2E13-$2E83), and the interrupt's two handlers. A routine that leads to the ship's destruction or
// to the hyperwarp, both long and drawn as they go, is a generator.
(function (root) {
  'use strict';
  function install(P, H, K, V) {
    const M = P.M, { wr } = H;
    const vr = (r) => P.io.vicRead(r), vw = (r, v) => P.io.vicWrite(r, v & 255);
    const sw = (r, v) => P.io.sidWrite(r, v & 255);
    const msbOr = (b) => vw(0x10, vr(0x10) | b), msbAnd = (b) => vw(0x10, vr(0x10) & b);
    const ABORT = -1;          // check_camel_number's PLA, PLA, JMP no_camel_on_screen

    // The interrupt, CIA 1's timer through $0314. In play ($1AA8): every sixteenth, the camel's walk
    // (tick_animation); then the KERNAL's from $EA31, its clock and keyboard. On the first title
    // page the vector still holds $EA34, the KERNAL's own handler past the clock. The carry is the
    // main program's again after, as the RTI leaves it. Each returns the cycles the KERNAL's part
    // took, which the page's clock charges as they are (amc-play.js).
    P.irqs[0x1AA8] = function () {
      const c = P.c;
      const d = (M[V.irq_divider] - 1) & 255; M[V.irq_divider] = d;
      if (!d) { M[V.irq_divider] = 0x10; P.tick_animation(); }
      const k = K.udtim() + K.tail();
      P.c = c;
      return k;
    };
    P.irqs[0xEA34] = function () { const c = P.c, k = K.tail(); P.c = c; return k; };

    // $1600: on the first pass of eight, the camel on the screen drawn
    P.place_camel = function () {
      H.cmp(M[V.pass_step], 1);
      if (M[V.pass_step] !== 1) return;
      const x = M[V.camel_on_screen]; H.cmp(x, 0xFF);
      if (x !== 0xFF) return P.colour_and_place_camel(x);
    };
    // $1610: the camel's colour and its four sprites: 4 (head) and 6 (back legs) at camel_x, 3 and 5
    // (the front half and its legs) 24 to the left, by an SBC that takes the carry the ASL before
    // left, so the halves sit 23 apart when camel_x is 128 or more
    P.colour_and_place_camel = function (x) {
      const c = M[(V.camel_colours_base + x) & 0xFFFF];
      vw(0x2D, c); vw(0x2A, c); vw(0x2B, c); vw(0x2C, c);
      vw(0x15, vr(0x15) | 0x78);
      let a = H.asl(M[V.camel_x]);
      vw(0x08, a); vw(0x0C, a);
      if (P.c) msbOr(0x50); else msbAnd(0xAF);
      a = H.asl(H.sbc(M[V.camel_x], 0x17));
      vw(0x06, a); vw(0x0A, a);
      if (P.c) msbOr(0x28); else msbAnd(0xD7);
    };
    // $1766 (from the interrupt): the score's colour, then the walk a step: sprite 5's legs and
    // sprite 6's, and the head's shape, or at the fifth step a footstep
    P.tick_animation = function () {
      P.flash_score();
      const w = (M[V.walk_step] + 1) & 255; M[V.walk_step] = w;
      H.cmp(w, 5);
      if (w === 5) return P.end_of_walk_cycle();
      P.c = 0; const a = H.adc(0xC1, w);
      M[0x07FD] = a;
      P.c = 0;
      return P.set_leg_and_head(H.adc(a, 4));
    };
    // $1781
    P.end_of_walk_cycle = function () { return P.footstep_check(0); };
    // $1786: the footstep's noise on voice 2
    P.footstep_sound = function () {
      sw(0x0B, 0x81);
      return P.reset_walk();
    };
    // $178B
    P.reset_walk = function () {
      M[0x07FD] = 0xC2;
      P.set_head_first(0xC6);
      M[V.walk_step] = 1;
    };
    // $179A: the camels march a step every march_delay passes
    P.march_camels = function () {
      const c = (M[V.march_countdown] - 1) & 255; M[V.march_countdown] = c;
      if (c) return;
      if (!P.reload_march()) M[V.march_counter] = 3;
      P.move_scanner_camels();
      const s = (M[V.march_step] + 1) & 255; M[V.march_step] = s;
      if (!s) M[V.march_page] = (M[V.march_page] + 1) & 255;
      return P.find_camel_on_screen();
    };
    // $17B7: every 64th march, each live camel's mark on the scanner a column right
    P.move_scanner_camels = function () {
      const c = (M[V.scanner_march_count] - 1) & 255; M[V.scanner_march_count] = c;
      if (c) return;
      M[V.scanner_march_count] = 0x40;
      for (let x = 6; x; x--) {
        const a = P.scanner_column(x);
        if (a === ABORT) continue;
        M[V.cell_column] = a; M[V.cell_row] = 4; M[V.cell_char] = 0x20; M[V.cell_colour] = 1;
        M[V.saved_index] = x;
        P.plot_char();
        x = M[V.saved_index];
        M[V.camel_columns + x] = (M[V.camel_columns + x] + 1) & 255;
        M[V.cell_column] = (M[V.cell_column] + 1) & 255;
        M[V.cell_char] = 0x24;
        P.plot_char();
        x = M[V.saved_index];
      }
    };
    // $1990: a dead camel's column is passed over (PLA, PLA, JMP to the loop's DEX)
    P.scanner_column = function (x) {
      if (P.is_camel_dead(x)) return ABORT;
      return M[V.camel_columns + x];
    };
    // $18F4: a hit on the camel on the screen: sixteen hits take a shield, its colour from
    // shield_colours; the last destroys it
    P.hit_camel = function () {
      const x = M[V.camel_on_screen];
      const h = (M[(V.camel_hits + x) & 0xFFFF] - 1) & 255; M[(V.camel_hits + x) & 0xFFFF] = h;
      if (h) return;
      M[(V.camel_hits + x) & 0xFFFF] = 0x10;
      const s = (M[(V.shield_levels + x) & 0xFFFF] - 1) & 255; M[(V.shield_levels + x) & 0xFFFF] = s;
      if (s) { M[(V.camel_colours_base + x) & 0xFFFF] = M[V.shield_colours + s]; return; }
      P.award_bonus(M[V.camel_on_screen], x);
      H.store(V.head_shape, 0xD5);
      M[V.destroy_countdown] = 0xFF;
    };
    // $1922: a camel dying, its colour and voice 1 from the countdown, voice 3's pitch falling;
    // at the end its scanner mark gone and the next camel counted
    P.camel_destroyed_step = function* () {
      const a = M[V.destroy_countdown];
      if (!a) return;
      sw(0x01, a);
      const x = M[V.dying_camel];
      M[(V.camel_colours_base + x) & 0xFFFF] = a;
      H.cmp(a, 0x80);
      if (a === 0x80) H.store(V.head_shape, 0xD6);
      H.cmp(M[V.pass_step], 1);
      if (M[V.pass_step] !== 1) {
        sw(0x04, 0); sw(0x04, 0x15);
        sw(0x0F, H.sbc(0xFF, M[V.destroy_countdown]));
        return;
      }
      const d = (M[V.destroy_countdown] - 1) & 255; M[V.destroy_countdown] = d;
      if (d) return;
      sw(0x01, 0x40);
      M[(V.camel_colours_base + x) & 0xFFFF] = 7;
      M[V.cell_column] = P.mark_camel_dead(x);
      M[V.cell_row] = 4; M[V.cell_char] = 0x20;
      P.plot_char();
      M[V.dying_camel] = 0xFF;
      vw(0x15, vr(0x15) & 0x87);
      vr(0x1F);
      return yield* P.count_camel_destroyed();
    };
    // $199E: on the first pass of eight, the head's shape into sprite 4's pointer. The interrupt
    // writes head_shape too: the read is the game's own (H.ib)
    P.show_head_shape = function* () {
      H.cmp(M[V.pass_step], 1);
      if (M[V.pass_step] !== 1) return;
      M[0x07FC] = H.ib(V.head_shape);
    };
    // $19AB
    P.reset_head_shape = function () { H.store(V.head_shape, 0xC1); };
    // $1A23: the camel on the screen, if any: the world's 192 steps from its left edge searched for
    // the march's step, the camel there the page's difference, kept only if it lives
    P.find_camel_on_screen = function () {
      let y = 0;
      M[V.search_page] = M[V.world_page]; M[V.search_step] = M[V.world_step];
      for (;;) {
        P.search_step();
        H.cmp(M[V.search_step], M[V.march_step]);
        if (M[V.search_step] === M[V.march_step]) {
          P.c = 1;
          const d = H.sbc(M[V.search_page], M[V.march_page]);
          M[V.camel_on_screen] = d;
          const r = P.check_camel_number(d);
          if (r === ABORT) return P.no_camel_on_screen();
          H.cmp(r, 0xFF);
          if (r !== 0xFF) { M[V.camel_x] = y; return; }
        }
        const s = (M[V.search_step] + 1) & 255; M[V.search_step] = s;
        if (!s) M[V.search_page] = (M[V.search_page] + 1) & 255;
        y++; H.cmp(y, 0xC0);
        if (y === 0xC0) return P.no_camel_on_screen();
      }
    };
    // a turn of find_camel_on_screen's loop at $1A2D, counted for the page's clock
    P.search_step = function () {};
    // $1A3E
    P.no_camel_on_screen = function () { return P.hide_camel(0xFF); };
    // $1A57: the search every third step of the world
    P.find_camel_every_third = function () {
      const d = (M[V.search_divider] - 1) & 255; M[V.search_divider] = d;
      if (d) return;
      M[V.search_divider] = 3;
      return P.find_camel_on_screen();
    };
    // $1A63: the camel's sprites off; A is left as the enable bits
    P.hide_camel = function (a) {
      M[V.camel_on_screen] = a;
      const e = vr(0x15) & 0x87; vw(0x15, e);
      return e;
    };
    // $1A70: a camel number of 7 to 134 ends the search with none; below 0 (a page ahead) the page
    // test, which goes to no_camel_on_screen and returns its A to the search
    P.check_camel_number = function (x) {
      if (!(H.cmp(x, 7) & 0x80)) return ABORT;
      return P.check_camel_page(x);
    };
    // $1A89: camel 0 ends the search; a camel's shield level, $FF for a dead one
    P.camel_alive_test = function (x) {
      H.cmp(x, 0);
      if (!x) return ABORT;
      return M[V.shield_levels + x];
    };
    // $1AB9
    P.mark_camel_dead = function (x) {
      M[(V.shield_levels + x) & 0xFFFF] = 0xFF;
      return M[(V.camel_columns + x) & 0xFFFF];
    };
    // $1AC3: Z set for a dead camel
    P.is_camel_dead = function (x) {
      const s = M[V.shield_levels + x]; H.cmp(s, 0xFF);
      return s === 0xFF;
    };
    // $1AC9
    P.check_camel_page = function (x) {
      if (H.cmp(M[V.world_page], M[V.march_page]) & 0x80) return P.no_camel_on_screen();
      return P.camel_alive_test(x);
    };
    // $1B4A (from the interrupt): sprite 6's legs, and the head's shape unless a camel is dying
    P.set_leg_and_head = function (a) {
      M[0x07FE] = a;
      if (M[V.destroy_countdown]) return;
      M[V.head_shape] = M[V.head_shapes_base + M[V.walk_step]];
    };
    // $1B5B
    P.set_head_first = function (a) {
      M[0x07FE] = a;
      if (M[V.destroy_countdown]) return;
      M[V.head_shape] = 0xC1;
    };
    // $1B68: every bolt_delay passes, a new bolt aimed at the ship or the one in flight moved
    P.camel_bolt = function* () {
      const c = (M[V.bolt_countdown] - 1) & 255; M[V.bolt_countdown] = c;
      if (c) return;
      M[V.bolt_countdown] = M[V.bolt_delay];
      if (M[V.bolt_state]) return yield* P.bolt_in_flight();
      vw(0x05, 0x88);
      return P.start_bolt_sound();
    };
    // $1B7F: the bolt's direction, from the camel's place and the ship's (A, the carry clear)
    P.aim_bolt = function (a) {
      const n = P.aim_compare(H.adc(a, 0x10)) & 0x80;
      return P.set_bolt_direction(n ? 1 : 3);
    };
    // $1B89
    P.set_bolt_direction = function (a) {
      M[V.bolt_direction] = a;
      return P.show_bolt();
    };
    // $1B93
    P.show_bolt = function () {
      M[V.bolt_state] = 1;
      return P.show_bolt_sprite(vr(0x15) | 4);
    };
    // $1BA0
    P.bolt_in_flight = function* () {
      const s = M[V.bolt_state]; H.cmp(s, 0xFF);
      if (s === 0xFF) return yield* P.nasty_bolt_sound();
      return yield* P.move_bolt();
    };
    // $1BA6: the bolt two to the right and one to the left (direction 1) or one to the left, gone
    // at the edges
    P.move_bolt = function* () {
      const d = M[V.bolt_direction]; H.cmp(d, 1);
      if (d === 1) M[V.bolt_x] = (M[V.bolt_x] + 2) & 255;
      const x = (M[V.bolt_x] - 1) & 255; M[V.bolt_x] = x;
      H.cmp(x, 4);
      if (x === 4) return P.end_bolt();
      H.cmp(x, 0xB0);
      if (x === 0xB0) return P.end_bolt();
      return yield* P.home_bolt();
    };
    // $1BC4
    P.end_bolt = function () {
      M[V.bolt_state] = 0;
      return P.hide_bolt();
    };
    // $1BD0: every homing_reload moves, the bolt a line toward the ship
    P.home_bolt = function* () {
      const c = (M[V.homing_countdown] - 1) & 255; M[V.homing_countdown] = c;
      if (!c) {
        M[V.homing_countdown] = M[V.homing_reload];
        if (H.cmp(vr(0x05), M[V.ship_y]) & 0x80) { vw(0x05, vr(0x05) + 1); vw(0x05, vr(0x05) + 1); }
        vw(0x05, vr(0x05) - 1);
      }
      return yield* P.place_bolt();
    };
    // $1BE8
    P.place_bolt = function* () {
      P.c = 0; vw(0x04, H.asl(M[V.bolt_x]));
      if (P.c) msbOr(4); else msbAnd(0xFB);
      return yield* P.turn_bolt_shape();
    };
    // $1C04: the bolt's shape through $D7, $D8, $D0 round
    P.turn_bolt_shape = function* () {
      let s = (M[V.bolt_shape] + 1) & 255; M[V.bolt_shape] = s;
      H.cmp(s, 0xD1);
      if (s === 0xD1) { M[V.bolt_shape] = 0xD7; s = 0xD7; }
      else { H.cmp(s, 0xD9); if (s === 0xD9) { M[V.bolt_shape] = 0xD0; s = 0xD0; } }
      return yield* P.show_bolt_shape(s);
    };
    // $1C1B
    P.show_bolt_shape = function* (a) {
      M[0x07FA] = a;
      return yield* P.bolt_sound_step();
    };
    // $1C24
    P.bolt_if_camel = function () {
      const c = M[V.camel_on_screen]; H.cmp(c, 0xFF);
      if (c === 0xFF) return;
      return P.aim_bolt(M[V.camel_x]);
    };
    // $1C30
    P.hide_bolt = function () { return P.silence_bolt(vr(0x15) & 0xFB); };
    // $1C39: a bolt only while the jiffy clock's low byte reads below 2 as a signed number: 128 of
    // its 256 values, the clock's half of every 4.3 seconds
    P.bolt_chance = function () {
      const a = H.ib(V.jiffy_clock_lo);
      if (H.cmp(a, 2) & 0x80) return P.bolt_if_camel();
    };
    // $1C43: every nasty_reload bolts, a nasty one
    P.count_to_nasty = function () {
      const c = (M[V.nasty_countdown] - 1) & 255; M[V.nasty_countdown] = c;
      if (c) return;
      M[V.bolt_state] = 0xFF;
      M[V.nasty_countdown] = M[V.nasty_reload];
      M[V.old_bolt_54] = 0; M[V.old_bolt_53] = 0;
    };
    // $1CB3
    P.show_bolt_sprite = function (a) {
      vw(0x15, a);
      return P.count_to_nasty();
    };
    // $1CC2 (from the interrupt): a footstep only while no bolt flies and nothing blocks it
    P.footstep_check = function (a) {
      if (M[V.bolt_state] || M[V.footstep_block]) return P.reset_walk();
      sw(0x0B, 0);
      return P.footstep_sound();
    };
    // $1CD5: a new bolt's note starts at $90; then the jiffy clock, which the interrupt counts, gives
    // the chance of a bolt
    P.start_bolt_sound = function () {
      M[V.bolt_pitch] = 0x90;
      return P.bolt_chance();
    };
    // $1CDC: the bolt's falling note on voice 2, then the test for a hit
    P.bolt_sound_step = function* () {
      M[V.bolt_pitch] = (M[V.bolt_pitch] - 1) & 255;
      sw(0x08, M[V.bolt_pitch]);
      sw(0x0B, 0); sw(0x0B, 0x21);
      return yield* P.bolt_hit_test();
    };
    // $1CF4
    P.silence_bolt = function (a) {
      vw(0x15, a);
      sw(0x0B, 0);
      return P.set_voice2_pitch(2);
    };
    // $1D01: a nasty bolt's note climbs by $57 a move, and it homes every move
    P.nasty_bolt_sound = function* () {
      M[V.bolt_pitch] = H.adc(M[V.bolt_pitch], 0x57);
      sw(0x0B, 0); sw(0x0B, 0x21);
      sw(0x08, M[V.bolt_pitch]);
      M[V.homing_countdown] = 1;
      return yield* P.move_bolt();
    };
    // $1D25
    P.set_voice2_pitch = function (a) { sw(0x08, a); };
    // $1D29: no hits while a camel dies
    P.bolt_hit_test = function* () {
      if (!M[V.destroy_countdown]) return yield* P.test_bolt_hit();
    };
    // $1D33: a hit when the bolt is within 8 across (by an SBC with the carry clear, one short) and
    // its sprite's line is one of the six from four above the ship's
    P.test_bolt_hit = function* () {
      P.c = 0;
      let d = H.sbc(M[V.ship_x], M[V.bolt_x]); M[V.hit_distance] = d;
      if (d & 0x80) { d = H.sbc(0xFF, M[V.hit_distance]); M[V.hit_distance] = d; }
      if (!(H.cmp(M[V.hit_distance], 9) & 0x80)) return;
      P.c = 0; M[V.hit_distance] = H.sbc(M[V.ship_y], 3);
      for (let x = 6; x; x--) {
        const y = vr(0x05); H.cmp(y, M[V.hit_distance]);
        if (y === M[V.hit_distance]) return yield* P.bolt_hits_ship();
        M[V.hit_distance] = (M[V.hit_distance] + 1) & 255;
      }
    };
    // $1D68: a hit's noise; an ordinary bolt takes a shield and flashes the sky, a nasty one or the
    // last shield destroys the ship
    P.bolt_hits_ship = function* () {
      sw(0x08, 2); sw(0x0B, 0); sw(0x0B, 0x81);
      vw(0x15, vr(0x15) & 0xFB);
      const s = M[V.bolt_state]; H.cmp(s, 1);
      if (s !== 1) return yield* P.destroy_ship();
      const h = (M[V.ship_shields] - 1) & 255; M[V.ship_shields] = h;
      if (!h) return yield* P.destroy_ship();
      return P.shield_hit();
    };
    // $1D8D
    P.shield_hit = function () { return P.start_flash(0x80); };
    // $1D92: the sky yellow and black by turns while flash_count counts down
    P.flash_background = function () {
      if (!M[V.flash_count]) return;
      const f = (M[V.flash_count] - 1) & 255; M[V.flash_count] = f;
      vw(0x21, f & 1 ? 7 : 0);
      sw(0x0B, 0); sw(0x0B, 0x81);
    };
    // $1DB7
    P.start_flash = function (a) {
      M[V.flash_count] = a;
      M[V.bolt_state] = 0;
    };
    // $2400: the six camels' columns, hits and shields from their tables, all yellow
    P.reset_camels = function () {
      for (let y = 8; y; y--) {
        M[V.camel_columns + y] = M[V.start_columns + y];
        M[V.camel_hits + y] = M[V.start_hits + y];
        M[V.shield_levels + y] = M[V.start_shields + y];
        P.set_camel_yellow(y);
      }
    };
    // $2440
    P.set_camel_yellow = function (y) { M[V.camel_colours_base + y] = 7; };
    // $24E0: the last camel destroyed clears the sector
    P.count_camel_destroyed = function* () {
      const c = (M[V.camels_left] - 1) & 255; M[V.camels_left] = c;
      if (!c) return yield* P.sector_cleared();
      return P.reset_head_shape();
    };
    // $27C2: Z clear while march_counter is not 0
    P.reload_march = function () {
      M[V.march_countdown] = M[V.march_delay];
      const c = (M[V.march_counter] - 1) & 255; M[V.march_counter] = c;
      return c !== 0;
    };
    // $27C9: the bolt's x and the ship's, halved, compared: N for the bolt to the ship's left
    P.aim_compare = function (a) {
      M[V.bolt_x] = a;
      P.c = 0; M[V.scratch] = H.ror(M[V.ship_x]);
      P.c = 0;
      return H.cmp(H.ror(M[V.bolt_x]), M[V.scratch]);
    };
    // $2B19: with collisions on, the ship touching a camel's sprite destroys it, unless the bullet
    // or a bolt was in the sample too, or a camel is dying
    P.collide_with_camel = function* () {
      if (M[V.destroy_countdown]) return;
      const s = M[V.collision_sample];
      if (s & 2) return;
      if (s & 4) return;
      if (!M[V.collisions_option]) return;
      if (!(s & 1)) return;
      return yield* P.destroy_ship();
    };
    // $2DC8: every 32nd pass, the sprite collisions read into collision_sample
    P.sample_collisions = function* () {
      const c = (M[V.sample_countdown] - 1) & 255; M[V.sample_countdown] = c;
      if (c) return;
      M[V.sample_countdown] = 0x20;
      M[V.collision_sample] = yield* H.live(0x2DD4, 'collide');
    };
    // $2E13: a camel's mark at the scanner's right end: the player in play left with one life,
    // PENETRATED on the bottom row, the screen flashed through every colour 256 times, and the ship
    // destroyed
    P.camels_got_through = function* () {
      const e = M[V.scanner_end_cell]; H.cmp(e, 0x24);
      if (e !== 0x24) return;
      const p = M[V.player_in_play]; H.cmp(p, 2);
      if (p !== 2) M[V.lives_player_1] = 1; else M[V.lives_player_2] = 1;
      for (let x = 0x1A; x; x--) { M[V.f_07C5 + x] = M[V.penetrated_text_base + x]; wr(0xDBC5 + x, 3); }
      let y = 0;
      do {
        let x = 0;
        do {
          vw(0x20, x); vw(0x21, x); sw(0x01, x);
          sw(0x04, 0); sw(0x04, 0x81);
          x = (x - 1) & 255;
          yield* H.wait(x ? 29 : 28);
        } while (x);
        y = (y - 1) & 255;
        yield* H.wait(y ? 7 : 6);
      } while (y);
      return yield* P.end_penetration();
    };
    // $2E79
    P.end_penetration = function* () {
      vw(0x20, 0); vw(0x21, 0);
      return yield* P.destroy_ship();
    };
  }
  (root.AMC_GROUPS = root.AMC_GROUPS || []).push(install);
  if (typeof module !== 'undefined') module.exports = install;
})(typeof globalThis !== 'undefined' ? globalThis : this);
