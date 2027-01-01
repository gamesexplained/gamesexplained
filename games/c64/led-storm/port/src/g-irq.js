// The interrupts ($448F-$47AF, $4856-$4988): the frame's end, the panel's splits by timer, the
// sprites' second and third use, and the title's logo and bars. Each handler counts its cycles as it
// goes (P.tick), so that the page's clock has every write to a chip where the game's falls.
(function (root) {
'use strict';
const N = root.LedStormNames;
root.LedStormGroups.irq = function (P) {
  const M = P.M, r = P.r, w = P.w, vic = P.vic, tick = P.tick, beam = () => P.io.vicRead(0x12);
  // DEC on the flags writes back what it read, which is what clears them
  const acknowledge = () => { const v = P.io.vicRead(0x19); vic(0x19, v); vic(0x19, v - 1); };
  const nmiVector = a => { w(N.interrupt_vectors, a); w(N.interrupt_vectors + 1, a >> 8); };
  const timer = (latch, control) => { P.io.cia2Write(4, latch & 255); P.io.cia2Write(5, latch >> 8); if (control) P.io.cia2Write(14, control); };
  // the way out of most handlers ($4544): the next interrupt's line and handler
  const next = (line, at) => { tick(4); vic(0x12, line); w(0xFFFE, at); w(0xFFFF, at >> 8); tick(21); acknowledge(); tick(10); };
  const end_of_frame_next = () => next(0xFB, N.bottom_irq);                    // $453E

  P.timed({
    bottom_irq() { tick(20); P.bottom_of_frame(); },
    // from $4496, where the last of the sprites' interrupts can go on
    bottom_of_frame() {
      w(N.frame_count, M[N.frame_count] + 1);
      tick(8);
      if (M[N.hold_play_irq] === 0) { P.play_frame_irq(); return; }
      vic(0x18, 0x12); vic(0x11, 0x1B); vic(0x16, 0xD8); tick(20);
      const mode = M[N.picture_mode];
      if (mode === 0) {
        w(N.bar_list_pointer, M[N.bar_list_address]); w(N.bar_list_pointer_high, M[N.bar_list_address_high]);
        const at = M[N.bars_off];
        tick(20);
        if (at & 0x80) { P.music_next(); return; }
        w(N.bar_list_position, at);
        P.move_logo_colours();
        tick(32);
        if (M[N.title_bars_or_text] !== 0) P.next_bar(); else next(0x28, N.logo_irq);
      } else if (mode & 0x80) {
        vic(0x22, 6); vic(0x23, 0x0E); vic(0x16, 0xD0 | M[N.road_fine_column]); tick(25);
        P.music_next();
      } else { vic(0x16, 0xD0); tick(8); end_of_frame_next(); }
    },
    music_next() { next(0xF8, N.music_irq); },
    play_frame_irq() {
      nmiVector(N.panel_end_nmi);
      tick(23);
      timer(0x201F, 0x99); P.io.cia2Write(13, 0x81);
      tick(50);
      P.play_music();
      tick(20);
      vic(0x18, 0x10); vic(0x11, 0x1B); vic(0x16, 0xD8); vic(0x22, 6); vic(0x23, 0x0E);
      tick(87);
      if (M[N.background_off] === 0 && !(M[N.frame_count] & 1)) P.scroll_background();
      P.prepare_sprites();
      const split = P.set_first_sprites();
      if (split >= 0) next(split, N.next_sprites_irq); else end_of_frame_next();
    },
    // moves the sprites that are done to their next places, as many as are due
    next_sprites_irq() {
      tick(20);
      acknowledge();
      let x = M[N.next_sprite_ending], line;
      for (;;) {
        let y = M[N.next_sprite_to_show];
        if (y === 8) y = M[N.player_sprite_count];
        M[N.next_sprite_to_show] = y + 1;
        tick(18);
        vic(0x27 + y, r(N.sorted_reused_colour + x)); tick(9);
        P.show(0xC7F8 + y, r(N.sorted_reused_shape + x)); tick(15);
        vic(2 * y, r(N.sorted_reused_x + x)); tick(9);
        vic(2 * y + 1, r(N.sorted_reused_y + x)); tick(9);
        vic(0x10, r(N.sorted_reused_x_high + x)); tick(9);
        x++;
        line = M[N.sprite_split_lines + x];
        if (line === 0) { tick(12); if (beam() < 0xFA) end_of_frame_next(); else P.bottom_of_frame(); return; }
        tick(16);
        if (!((line - 2 & 255) < beam())) break;
      }
      M[N.next_sprite_ending] = x;
      vic(0x12, line);
      tick(25);
    },

    // --- the timer's three interrupts of a frame: the panel's end, the road below it, the step
    panel_end_nmi() {
      tick(20);
      if (!(P.io.cia2Read(13) & 1)) return;
      tick(24);
      while (0x49 >= beam()) tick(7);
      tick(60);
      vic(0x11, 0x7B); tick(4); vic(0x18, 0x12); tick(6);
      const down = M[N.road_scroll_y], across = M[N.road_scroll_x];
      while (0x4B >= beam()) tick(7);
      tick(4); vic(0x11, down); tick(4); vic(0x16, across);
      tick(25);
      nmiVector(N.show_road_nmi);
      timer(0x00BF); P.io.cia2Write(13, 0x81); P.io.cia2Write(14, 0x99);
      tick(23);
      vic(0x22, M[N.road_colour_1]); tick(6); vic(0x23, M[N.road_colour_2]);
      tick(18);
    },
    show_road_nmi() {
      tick(20);
      if (!(P.io.cia2Read(13) & 1)) return;
      tick(14);
      const on = P.io.vicRead(0x11) & 0x1F;
      while (0x52 >= beam()) tick(7);
      tick(5); vic(0x11, on);
      for (const i of [2, 3, 4, 5, 6, 7, 0, 1]) { tick(8); P.show(0xC7F8 + i, r(N.sorted_sprite_shape + i)); }
      tick(8);
      if (M[N.frame_count] & 1) {
        tick(21);
        timer(0x08DF); P.io.cia2Write(13, 0x81); P.io.cia2Write(14, 0x99);
        nmiVector(N.frame_tick_nmi);
        tick(29);
      } else P.nmi_off();
    },
    frame_tick_nmi() {
      tick(20);
      if (!(P.io.cia2Read(13) & 1)) return;
      w(N.frame_tick, M[N.frame_tick] + 1);
      tick(17);
      P.nmi_off();
    },
    // $4637: no more until the frame ends. $4556 is an RTI
    nmi_off() {
      w(N.interrupt_vectors, 0x56);
      P.io.cia2Write(13, 0x7F);
      nmiVector(0x4556);
      tick(33);
    },

    // --- the title
    logo_irq() {
      tick(20);
      vic(0x21, 0);
      tick(8);
      let y = 0x31;
      for (let x = 0x3E; x >= 0; x--) {
        M[N.logo_line_colour] = r(0x0440 + x);
        const a = r(0x0400 + x);
        tick(12);
        while (y >= beam()) tick(7);
        tick(5); vic(0x22, a); tick(6); vic(0x23, M[N.logo_line_colour]);
        y++;
        tick(7);
      }
      const at = P.word(N.bar_list_pointer);
      if (M[at + M[N.bar_list_position]] !== 0x73) {
        tick(12);
        while (beam() !== 0x73) tick(7);
        vic(0x21, 7);
      }
      P.draw_bar();
    },
    bar_irq() { tick(20); P.draw_bar(); },
    // a bar in the list is its line, where it starts in the bar's colours, and their address
    draw_bar() {
      const list = P.word(N.bar_list_pointer);
      let y = M[N.bar_list_position];
      M[N.bar_colours_offset] = M[list + y++];
      const x = M[list + y++], a = M[list + y++];
      M[N.bar_list_position] = y;
      tick(45);
      P.draw_colour_bar(x, a, M[N.bar_colours_offset]);
      P.next_bar();
    },
    next_bar() {
      for (;;) {
        const line = M[P.word(N.bar_list_pointer) + M[N.bar_list_position]];
        tick(12);
        if (line === 0xFF) { P.music_next(); return; }
        if (line !== 0) { tick(12); next(line - 2, N.bar_irq); return; }
        M[N.bar_list_position]++;
        M[N.bar_first_line] = 0x4F;
        tick(25);
        P.draw_colour_bar(0x18, 0xCD, M[N.bottom_bar_line]);
        M[N.bar_first_line] = 0x0F;
        tick(9);
      }
    },
    draw_colour_bar(low, high, y) {
      M[N.bar_colours_low] = low; M[N.bar_colours_operand] = high;
      tick(10);
      for (let x = M[N.bar_first_line]; x >= 0; x--) {
        const a = M[(low | high << 8) + x];
        tick(5);
        while (y !== beam()) tick(7);
        tick(4); vic(0x21, a);
        y = y + 1 & 255;
        tick(7);
      }
      tick(9);
    },
    music_irq() {
      tick(22);
      w(0xFFFE, N.bottom_irq); w(0xFFFF, N.bottom_irq >> 8);
      vic(0x12, 0xFB);
      tick(20);
      acknowledge();
      P.cli();
      const a = P.play_music();
      P.sei();
      w(N.fuel_left, a);
      tick(60);
    },
  });

  // every second frame: the two streams of colour through the logo, and the flash of a new entry
  // (a routine with little to do on some frames hands the rest on, since the page's clock charges a
  // routine its mean)
  P.move_logo_colours = () => { if (!(M[N.frame_count] & 1)) P.step_logo_colours(); };
  P.step_logo_colours = () => {
    const stream = (step, copy, to) => {
      let x = M[step] & 0x1F;
      w(step, x);
      for (let y = 0x3F; y >= 0; y--) { const a = M[N.logo_colours + x]; w(copy + y, a); w(to + y, a); x = x + 1 & 0x1F; }
    };
    stream(N.star_colour_step, 0xCD40, 0x0440);
    stream(N.star_colour_step_2, 0xCD00, 0x0400);
    w(N.star_colour_step, M[N.star_colour_step] + 1);
    w(N.star_colour_step_2, M[N.star_colour_step_2] - 1);
    const place = M[N.score_place];
    if (place >= 10) return;
    M[N.flash_line] = place << 3;
    const y = 0x48 - M[N.flash_line] & 255, x = M[N.flash_step] + 1 & 0x0F;
    w(N.flash_step, x);
    for (let i = 0; i < 8; i++) w(0xCD17 + (y + i & 255), M[N.flash_colours + x]);
  };
  P.scroll_background = () => {
    let x = M[N.background_line] + M[N.player_speed] & 0x1F;
    M[N.background_line] = x;
    for (let y = 0; y < 0x20; y++, x++) for (let c = 0; c < 4; c++) M[0xC800 + 0x20 * c + y] = M[0x0400 + 0x40 * c + x];
  };

  // --- the sprites: twenty in the lists, eight on the chip
  P.prepare_sprites = () => { if (r(N.new_list_ready) !== 0) P.take_new_list(); };
  P.take_new_list = () => {
    const own = M[N.sprite_count];
    M[N.player_sprite_count] = own;
    w(N.new_list_ready, 0);
    for (let x = 7; x >= 0; x--) w(N.sorted_sprite_y + x, 0);
    if (M[N.sprites_ready] === 0) { for (let y = 7; y >= 0; y--) vic(2 * y + 1, 0); return; }
    M[N.shown_sprite_count] = 0; M[N.hardware_sprite] = 0;
    let x = 0;
    do { P.list_sprite(x, own); x = x + 1 & 255; } while (x !== M[N.sprites_ready]);
  };
  P.list_sprite = (x, own) => {
    const y = M[N.sprite_order + x], left = M[N.sprite_x + y], chip = M[N.hardware_sprite];
    w(N.sorted_sprite_y + x, M[N.sprite_y + y]);
    w(N.sorted_sprite_colour + x, M[N.sprite_colour + y]);
    w(N.sorted_sprite_shape + x, M[N.sprite_shape + y]);
    w(N.sorted_sprite_x + x, left << 1);
    const high = M[N.shown_sprite_count] & M[N.x_high_clear_masks + chip] | (left & 0x80 ? M[N.x_high_set_masks + chip] : 0);
    M[N.shown_sprite_count] = high;
    w(N.sorted_sprite_x_high + x, high);
    M[N.hardware_sprite] = chip === 7 ? own : chip + 1;
  };
  // returns the line of the first split, or -1 when there are no more than eight sprites
  P.set_first_sprites = () => {
    for (let x = 7; x >= 0; x--) {
      vic(2 * x, r(N.sorted_sprite_x + x)); vic(2 * x + 1, r(N.sorted_sprite_y + x));
      vic(0x27 + x, r(N.sorted_sprite_colour + x));
      P.show(0xC7F8 + x, 0xFE);
    }
    const more = M[N.sprites_ready] - 9;
    if (more < 0) { vic(0x10, r(N.sorted_sprite_x_high + (M[N.sprites_ready] - 1 & 255))); return -1; }
    vic(0x10, r(N.sorted_x_high_8));
    M[N.sprite_split_lines_next + more] = 0;
    M[N.next_sprite_ending] = 0;
    const own = M[N.player_sprite_count];
    M[N.next_sprite_to_show] = own;
    for (let x = more; x >= 0; x--) {
      const y = r(N.sorted_sprite_y + x + own);
      M[N.sprite_split_lines + x] = y >= 0xDA ? 0 : y + 0x15;
    }
    return M[N.sprite_split_lines];
  };

  // the handlers by the address the game puts in $FFFE and $FFFA
  P.IRQS = {};
  for (const name of ['bottom_irq', 'logo_irq', 'bar_irq', 'music_irq', 'next_sprites_irq', 'panel_end_nmi', 'show_road_nmi', 'frame_tick_nmi']) P.IRQS[N[name]] = name;
  P.IRQS[0x4556] = null;
  P.interrupt = at => { const name = P.IRQS[at]; if (name) P[name](); };
};
})(typeof window !== 'undefined' ? window : globalThis);
