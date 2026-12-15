/* amc-g1-ship */
// Attack of the Mutant Camels, the port's first group: the screen's row table and the panel, the
// mountains and the ground, the ship (its stick, speed, turns and engine), the scanner's box, the
// world's scroll, the stars, the bullet and the score ($1020-$13F0, $171E-$1729, $1750, $1800-$18F3,
// $19B3-$1A22, $1AD5-$1B49, $2449-$24DF, $24E6-$24F6 and $2E93). One function per label of the
// listing, on the game's memory; a JMP to another label is a call of it in tail position.
(function (root) {
  'use strict';
  function install(P, H, K, V) {
    const M = P.M, { rd, wr } = H;
    const vr = (r) => P.io.vicRead(r), vw = (r, v) => P.io.vicWrite(r, v & 255);
    const sw = (r, v) => P.io.sidWrite(r, v & 255);
    const msbOr = (b) => vw(0x10, vr(0x10) | b), msbAnd = (b) => vw(0x10, vr(0x10) & b);

    // $1020: the screen's 25 row addresses at $0340/$0360, every row filled with spaces, and the
    // panel drawn
    P.build_row_tables = function () {
      M[V.cell_column] = 0; M[V.cell_row] = 4;
      for (let y = 0; y < 25; y++) {
        M[V.row_addr_lo + y] = M[V.cell_column]; M[V.row_addr_hi + y] = M[V.cell_row];
        P.c = 0; M[V.cell_column] = H.adc(M[V.cell_column], 0x28); M[V.cell_row] = H.adc(M[V.cell_row], 0);
        H.cmp(y + 1, 0x19);
      }
      for (let x = 0; x < 25; x++) {
        M[V.cell_column] = M[V.row_addr_lo + x]; M[V.cell_row] = M[V.row_addr_hi + x];
        const p = M[V.cell_column] | M[V.cell_row] << 8;
        for (let y = 0; y < 40; y++) wr(p + y, 0x20);
        H.cmp(x + 1, 0x19);
      }
      return P.draw_panel();
    };
    // $1155: the top six rows from the text at $1065, in white
    P.draw_panel = function () {
      for (let y = 0xF0; y; y--) { M[V.f_03FF + y] = M[V.panel_text_base + y]; wr(0xD7FF + y, 1); }
    };
    // $1168: row_pointer at the start of row cell_row; X the row, Y the column
    P.point_at_cell = function () {
      const x = M[V.cell_row], y = M[V.cell_column];
      M[V.row_pointer] = M[V.row_addr_lo + x]; M[V.row_pointer_hi] = M[V.row_addr_hi + x];
      return { x, y };
    };
    // $1177: cell_char at (cell_column, cell_row), in cell_colour; row_pointer is left on colour RAM
    P.plot_char = function () {
      const r = P.point_at_cell();
      wr((M[V.row_pointer] | M[V.row_pointer_hi] << 8) + r.y, M[V.cell_char]);
      P.c = 0; M[V.row_pointer_hi] = H.adc(M[V.row_pointer_hi], 0xD4);
      wr((M[V.row_pointer] | M[V.row_pointer_hi] << 8) + r.y, M[V.cell_colour]);
      return r;
    };
    // $1196: the four rows of mountains from mountain_start, wrapping at 40, in orange
    P.draw_mountains = function () {
      let x = M[V.mountain_start];
      for (let y = 0x28; y; y--) {
        M[V.f_05B7 + y] = M[V.mountain_row_1 + x]; M[V.f_05DF + y] = M[V.mountain_row_2 + x];
        M[V.f_0607 + y] = M[V.mountain_row_3 + x]; M[V.f_062F + y] = M[V.mountain_row_4 + x];
        wr(0xD9B7 + y, 8); wr(0xD9DF + y, 8); wr(0xDA07 + y, 8); wr(0xDA2F + y, 8);
        x = (x - 1) & 255; H.cmp(x, 0);
        if (!x) x = 0x28;
      }
    };
    // $11CB: the mountains a character on, the way the ship faces
    P.scroll_mountains = function () {
      if (M[V.ship_facing]) {
        const m = (M[V.mountain_start] + 1) & 255; M[V.mountain_start] = m;
        if (H.cmp(m, 0x29) & 0x80) return P.draw_mountains();
        M[V.mountain_start] = 1; return P.draw_mountains();
      }
      const m = (M[V.mountain_start] - 1) & 255; M[V.mountain_start] = m;
      H.cmp(m, 0);
      if (m) return P.draw_mountains();
      M[V.mountain_start] = 0x28; return P.draw_mountains();
    };
    // $11ED: every eighth pass, the ship's shape and place, its colour one on, and the scroll
    P.place_ship = function () {
      const t = (M[V.place_timer] - 1) & 255; M[V.place_timer] = t;
      if (t) return;
      M[V.place_timer] = 8;
      M[V.sprite_pointers] = M[V.ship_shape];
      vw(0x25, vr(0x25) + 1);
      vw(0x01, M[V.ship_y]);
      P.c = 0; vw(0x00, H.asl(M[V.ship_x]));
      if (P.c) msbOr(1); else msbAnd(0xFE);
      return P.step_scroll();
    };
    // $1226
    P.count_scroll_delay = function () {
      const t = (M[V.scroll_countdown] - 1) & 255; M[V.scroll_countdown] = t;
      if (t) return;
      M[V.scroll_countdown] = M[V.scroll_delay];
      return P.scroll_if_flying();
    };
    // $1232: the stick read on the second pass of eight
    P.read_stick_up_down = function () {
      H.cmp(M[V.pass_step], 2);
      if (M[V.pass_step] === 2) P.read_stick_move_ship();
    };
    // $1239: the stick in port 1 (CIA 1's port B), the ship up or down a line, kept to $61-$DF
    P.read_stick_move_ship = function () {
      const s = (P.io.ciaRead(1) ^ 0xFF) & 255; M[V.stick_bits] = s;
      if (s & 1) {
        const y = (M[V.ship_y] - 1) & 255; M[V.ship_y] = y;
        H.cmp(y, 0x60); if (y === 0x60) M[V.ship_y] = 0x61;
      }
      if (M[V.stick_bits] & 2) {
        const y = (M[V.ship_y] + 1) & 255; M[V.ship_y] = y;
        H.cmp(y, 0xE0); if (y === 0xE0) M[V.ship_y] = 0xDF;
      }
    };
    // $1264: a push the way the ship faces speeds it up; the other way asks for a turn
    P.thrust_or_turn = function (a) {
      M[V.thrust_bit] = a;
      if (M[V.ship_facing]) M[V.thrust_bit] = 8;
      if (M[V.stick_bits] & M[V.thrust_bit]) return P.accelerate_ship();
      if (M[V.stick_bits] & 0x0C) return P.ask_for_turn();
    };
    // $127D
    P.ask_for_turn = function () {
      M[V.turn_state] = 0xFF;
      const s = M[V.ship_shape]; H.cmp(s, 0xCA);
      M[V.ship_shape] = s === 0xCA ? 0xCB : 0xCA;
    };
    // $1291
    P.accelerate_ship = function () {
      const s = (M[V.ship_speed] + 1) & 255; M[V.ship_speed] = s;
      H.cmp(s, 0x48);
      if (s === 0x48) M[V.ship_speed] = 0x47;
      return P.place_by_speed();
    };
    // $129D: the ship's place on the screen from its speed (an SBC and an ADC on whatever carry
    // came in), and the scroll's delay from the speed's top five bits
    P.place_by_speed = function () {
      if (!M[V.ship_facing]) M[V.ship_x] = H.sbc(0xA0, M[V.ship_speed]);
      else M[V.ship_x] = H.adc(0x0A, M[V.ship_speed]);
      let a = M[V.ship_speed];
      for (let i = 0; i < 3; i++) { P.c = 0; a = H.ror(a); }
      M[V.scroll_delay] = M[V.scroll_delays + a];
    };
    // $12C0: the pass's step, 8 down to 1
    P.count_pass_step = function () {
      const s = (M[V.pass_step] - 1) & 255; M[V.pass_step] = s;
      if (!s) M[V.pass_step] = 8;
    };
    // $12CA: on the first pass of eight, every fourth time, the stick's left and right, or slowing
    P.steer_ship = function () {
      H.cmp(M[V.pass_step], 1);
      if (M[V.pass_step] !== 1) return;
      const c = (M[V.steer_countdown] - 1) & 255; M[V.steer_countdown] = c;
      if (c) return;
      M[V.steer_countdown] = 4;
      if (!(M[V.stick_bits] & 0x0C)) return P.slow_ship();
      sw(0x04, 0); sw(0x04, 0x81);
      return P.thrust_or_turn(4);
    };
    // $12EE
    P.slow_ship = function () {
      const s = (M[V.ship_speed] - 1) & 255; M[V.ship_speed] = s;
      if (!s) M[V.ship_speed] = 1;
      return P.place_by_speed();
    };
    // $12F9: no scroll while the delay is $FF
    P.step_scroll = function () {
      const d = M[V.scroll_delay]; H.cmp(d, 0xFF);
      if (d !== 0xFF) return P.count_scroll_delay();
      M[V.scroll_countdown] = 0x10;
    };
    // $130A: on the third pass of eight, a turn asked for flips the ship's facing
    P.turn_ship = function () {
      H.cmp(M[V.pass_step], 3);
      if (M[V.pass_step] !== 3) return;
      const t = M[V.turn_state];
      if (!t) return;
      H.cmp(t, 0x80);
      if (t !== 0x80) M[V.ship_facing] = M[V.ship_facing] ? 0 : 1;
      return P.flip_speed();
    };
    // $132C: the engine's note on or off by turns while the ship turns, until it has slowed to 6
    P.switch_engine_sound = function (a) {
      if (a) { sw(0x04, 0); M[V.engine_control] = 0; }
      else { sw(0x04, 0x21); M[V.engine_control] = 0x21; }
      H.cmp(M[V.ship_speed], 6);
      if (M[V.ship_speed] === 6) M[V.turn_state] = 0;
      M[V.steer_countdown] = 4;
      return P.slow_ship();
    };
    // $1354
    P.mark_turning = function () {
      M[V.turn_state] = 0x80;
      return P.switch_engine_sound(M[V.engine_control]);
    };
    // $135D: at the start of a turn the speed becomes $90 less itself
    P.flip_speed = function () {
      const t = M[V.turn_state]; H.cmp(t, 0xFF);
      if (t === 0xFF) M[V.ship_speed] = H.sbc(0x90, M[V.ship_speed]);
      return P.mark_turning();
    };
    // $136C: rows 15 to 22, the desert, in light grey
    P.draw_ground = function () {
      for (let x = 0x0F; x < 0x17; x++) {
        M[V.row_pointer] = M[V.row_addr_lo + x]; M[V.row_pointer_hi] = M[V.row_addr_hi + x];
        for (let y = 0; y < 0x28; y++) {
          wr((M[V.row_pointer] | M[V.row_pointer_hi] << 8) + y, 0x2B);
          M[V.cell_column] = M[V.row_pointer_hi];
          P.c = 0; M[V.row_pointer_hi] = H.adc(M[V.row_pointer_hi], 0xD4);
          wr((M[V.row_pointer] | M[V.row_pointer_hi] << 8) + y, 0x0B);
          M[V.row_pointer_hi] = M[V.cell_column];
          H.cmp(y + 1, 0x28);
        }
        H.cmp(x + 1, 0x17);
      }
    };
    // $139F: the scanner's box a step the way the ship faces
    P.place_scanner_box = function () {
      M[V.count_21] = 0x13;
      if (!M[V.ship_facing]) return P.box_step_left();
      return P.box_step_right();
    };
    // $13B0
    P.box_step_left = function () {
      M[V.count_21] = 0x13;
      const b = (M[V.box_x] - 1) & 255; M[V.box_x] = b;
      H.cmp(b, 0);
      if (!b) M[V.box_x] = 0x9F;
      return P.put_box_sprite();
    };
    // $13C0: sprite 7 at box_x
    P.put_box_sprite = function () {
      vw(0x0E, H.asl(M[V.box_x]));
      if (P.c) msbOr(0x80); else msbAnd(0x7F);
    };
    // $13E4 (never reached: start_life faces the ship left first)
    P.box_step_right = function () {
      const b = (M[V.box_x] + 1) & 255; M[V.box_x] = b;
      H.cmp(b, 0xA0);
      if (b === 0xA0) M[V.box_x] = 1;
      return P.put_box_sprite();
    };
    // $171E: every eighth step of the world, the landscape
    P.scroll_world_step = function () {
      const d = (M[V.landscape_divider] - 1) & 255; M[V.landscape_divider] = d;
      if (!d) { P.scroll_landscape(); M[V.landscape_divider] = 8; }
      return P.move_world();
    };
    // $1750: no scrolling while the ship turns
    P.scroll_if_flying = function () {
      if (!M[V.turn_state]) return P.scroll_world_step();
    };
    // $19B3: the world's place, a step the way the ship faces, ten pages round
    P.move_world = function () {
      H.cmp(M[V.ship_facing], 0);
      if (M[V.ship_facing]) {
        const s = (M[V.world_step] + 1) & 255; M[V.world_step] = s;
        if (!s) {
          const p = (M[V.world_page] + 1) & 255; M[V.world_page] = p;
          H.cmp(p, 0x0A);
          if (p === 0x0A) M[V.world_page] = 0;
        }
      } else {
        const s = (M[V.world_step] - 1) & 255; M[V.world_step] = s;
        H.cmp(s, 0xFF);
        if (s === 0xFF) {
          const p = (M[V.world_page] - 1) & 255; M[V.world_page] = p;
          H.cmp(p, 0xFF);
          if (p === 0xFF) M[V.world_page] = 9;
        }
      }
      return P.find_camel_every_third();
    };
    // $19E3: the mountains a character on and the scanner's box where the world is: 5 + 16 a page
    // (a page of 0 goes 256 times round the loop, for the same 5) plus a sixteenth of the step
    P.scroll_landscape = function () {
      P.scroll_mountains();
      M[V.search_page] = 5;
      let x = M[V.world_page];
      do {
        P.landscape_page();
        P.c = 0; M[V.search_page] = H.adc(M[V.search_page], 0x10);
        x = (x - 1) & 255;
      } while (x);
      let a = M[V.world_step];
      for (let i = 0; i < 4; i++) { P.c = 0; a = H.ror(a); }
      P.c = 0; a = H.adc(a, M[V.search_page]);
      P.c = 0; vw(0x0E, H.asl(a));
      if (P.c) msbOr(0x80); else msbAnd(0x7F);
    };
    // a turn of scroll_landscape's loop at $19EC, counted for the page's clock
    P.landscape_page = function () {};
    // $1AD5: the sixteen stars, white
    P.draw_stars = function () {
      M[V.cell_char] = 0x2E; M[V.cell_colour] = 1;
      for (let x = 0x10; x; x--) {
        M[V.cell_column] = M[V.star_columns_base + x]; M[V.cell_row] = M[V.star_rows_base + x];
        M[V.search_page] = x;
        P.plot_char();
      }
    };
    // $1AF4: the star at star_index back to white, the next one red; then the bullet
    P.twinkle_star = function () {
      M[V.cell_char] = 0x2E; M[V.cell_colour] = 1;
      let x = M[V.star_index];
      M[V.cell_column] = M[V.star_columns + x]; M[V.cell_row] = M[V.star_rows + x];
      P.plot_char();
      M[V.star_index] = (M[V.star_index] + 1) & 0x0F;
      x = M[V.star_index];
      M[V.cell_column] = M[V.star_columns + x]; M[V.cell_row] = M[V.star_rows + x];
      M[V.cell_colour] = 2;
      P.plot_char();
      return P.move_bullet();
    };
    // $1800: fire, on the second pass of four, launches a bullet when none flies
    P.fire_button = function () {
      H.cmp(M[V.bullet_cycle], 2);
      if (M[V.bullet_cycle] !== 2) return;
      if (!(M[V.stick_bits] & 0x10)) { M[V.fire_latch] = 0; return; }
      if (M[V.bullet_direction]) return;
      return P.fire_gate();
    };
    // $181A
    P.launch_bullet = function () {
      P.set_bullet_height();
      M[V.bullet_pitch] = 0xA5;
      M[V.fire_latch] = 0;
      M[V.bullet_direction] = 1;
      vw(0x15, vr(0x15) | 2);
      if (M[V.ship_facing]) M[V.bullet_direction] = 2;
    };
    // $183C: the bullet a step, off at the screen's edge; a hit when the last collision sample
    // has the bullet with the camel's front half (sprite 3) or its head (sprite 4)
    P.move_bullet = function () {
      let d = M[V.bullet_direction]; H.cmp(d, 0);
      if (!d) return;
      d = M[V.bullet_direction]; H.cmp(d, 1);
      if (d !== 1) {
        const x = (M[V.bullet_x] + 1) & 255; M[V.bullet_x] = x;
        H.cmp(x, 0xA5);
        if (x === 0xA5) return P.remove_bullet();
      } else {
        const x = (M[V.bullet_x] - 1) & 255; M[V.bullet_x] = x;
        H.cmp(x, 0xF5);
        if (x === 0xF5) return P.remove_bullet();
      }
      vw(0x02, H.asl(M[V.bullet_x]));
      if (P.c) msbOr(2); else msbAnd(0xFD);
      vw(0x03, M[V.bullet_y]);
      const a = P.mid_jump_entry() & 0x7A;
      H.cmp(a, 0x0A);
      if (a !== 0x0A) {
        H.cmp(a, 0x12);
        if (a !== 0x12) return P.bullet_sound_step();
      }
      P.score_hit();
      P.hit_sound();
      return P.remove_bullet();
    };
    // $1894
    P.remove_bullet = function () {
      vw(0x03, 0);
      vw(0x15, vr(0x15) & 0xFD);
      return P.end_bullet(0);
    };
    // $18A6: every fourth pass, the bullet's work
    P.bullet_tick = function () {
      const c = (M[V.bullet_cycle] - 1) & 255; M[V.bullet_cycle] = c;
      if (c) return;
      M[V.bullet_cycle] = 4;
      return P.bullet_tick_work();
    };
    // $18B2: the bullet's falling note
    P.bullet_sound_step = function () {
      M[V.bullet_pitch] = (M[V.bullet_pitch] - 1) & 255;
      sw(0x01, M[V.bullet_pitch]);
      sw(0x04, 0); sw(0x04, 0x81);
    };
    // $18C4: a hit's noise on voice 3, falling into set_bullet_height
    P.hit_sound = function () {
      P.set_voice3_pitch(6);
      sw(0x12, 0); sw(0x12, 0x81);
      return P.set_bullet_height();
    };
    // $18D4
    P.set_bullet_height = function () {
      M[V.bullet_y] = M[V.ship_y];
      M[V.count_21] = 0x40;
    };
    // $18DD
    P.end_bullet = function (a) {
      M[V.bullet_direction] = a;
      sw(0x01, 0x19);
    };
    // $18E9: fire_latch is never set, so a bullet leaves whenever fire is held
    P.fire_if_ready = function () {
      if (M[V.fire_latch]) return;
      M[V.bullet_x] = M[V.ship_x];
      return P.launch_bullet();
    };
    // $1B28: count_21 down, a star's twinkle every 38th time, and the bullet
    P.bullet_tick_work = function () {
      P.count_down_21();
      const t = (M[V.twinkle_countdown] - 1) & 255; M[V.twinkle_countdown] = t;
      if (t) return P.move_bullet();
      M[V.twinkle_countdown] = 0x26;
      return P.twinkle_star();
    };
    // $1B39: LDA #0, BEQ: always on to fire_if_ready
    P.fire_gate = function () { return P.fire_if_ready(); };
    // $1B41
    P.count_down_21 = function () {
      if (M[V.count_21]) M[V.count_21] = (M[V.count_21] - 1) & 255;
    };
    // $2449 (from the interrupt): the score's colour, a step through four
    P.flash_score = function () {
      let s = (M[V.score_flash_step] - 1) & 255; M[V.score_flash_step] = s;
      if (!s) { M[V.score_flash_step] = 4; s = 4; }
      const a = M[V.score_colours_base + s], p = M[V.score_colour_pointer] | M[V.score_colour_pointer_hi] << 8;
      for (let y = 7; y; y--) wr(p + y, a);
    };
    // $2463: X ones added at score digit Y, carried left
    P.add_to_score = function (x, y) {
      do {
        M[V.scratch] = y;
        const p = M[V.score_pointer] | M[V.score_pointer_hi] << 8;
        for (;;) {
          P.c = 0;
          const a = H.adc(rd(p + y), 1); wr(p + y, a);
          H.cmp(a, 0x3A);
          if (a !== 0x3A) break;
          wr(p + y, 0x30);
          y = (y - 1) & 255;
          if (!y) break;
        }
        y = M[V.scratch];
        x = (x - 1) & 255;
      } while (x);
    };
    // $247D: a hit scores 1
    P.score_hit = function () {
      P.hit_camel();
      return P.add_to_score(1, 7);
    };
    // $2487: a camel destroyed scores the bonus in hundreds, which doubles up to 64
    P.award_bonus = function (a, x) {
      M[V.dying_camel] = a;
      P.add_to_score(M[V.bonus_hundreds], 5);
      let b = M[V.bonus_hundreds]; H.cmp(b, 0x40);
      if (b !== 0x40) b = H.asl(b);
      M[V.bonus_hundreds] = b;
      P.show_bonus();
      return x;
    };
    // $24AA: the bonus on the panel, counted up from " 0" a hundred at a time
    P.show_bonus = function () {
      M[V.bonus_digits] = 0x20; M[V.bonus_digits + 1] = 0x20; M[V.bonus_digits + 2] = 0x30;
      let y = M[V.bonus_hundreds];
      do {
        let x = 3;
        P.bonus_step();
        for (;;) {
          const v = (M[V.f_0462 + x] + 1) & 255; M[V.f_0462 + x] = v;
          H.cmp(v, 0x3A);
          if (v !== 0x3A) break;
          M[V.f_0462 + x] = 0x30;
          x--;
          if (!x) break;
          const w = M[V.f_0462 + x]; H.cmp(w, 0x20);
          if (w === 0x20) M[V.f_0462 + x] = 0x30;
        }
        y = (y - 1) & 255;
      } while (y);
    };
    // a turn of show_bonus's loop at $24B9, counted for the page's clock
    P.bonus_step = function () {};
    // $24E6, inside count_camel_destroyed's JMP: ORA $7E4C,Y and AND #$EA, then read_collision_sample:
    // collision_sample, which is all that is left in A
    P.mid_jump_entry = function () { return P.read_collision_sample(); };
    // $24EB
    P.read_collision_sample = function () { return M[V.collision_sample]; };
    // $2E93: voice 3's pitch, and the collision sample cleared
    P.set_voice3_pitch = function (a) {
      sw(0x0F, a);
      M[V.collision_sample] = 0;
    };
  }
  if (typeof module !== 'undefined') module.exports = install;
  (root.AMC_GROUPS = root.AMC_GROUPS || []).push(install);
})(typeof globalThis !== 'undefined' ? globalThis : this);
