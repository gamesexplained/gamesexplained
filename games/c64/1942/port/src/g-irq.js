// The raster interrupts: four a frame in play ($200F-$21E2), six under a message ($82CF-$8431), four on
// the title ($881B-$8A04). Each handler counts its own cycles, 7 to take the interrupt and then each
// instruction's, a store's write on its last, so that the page's picture splits where the game's does.
(function (root) {
'use strict';
const N = root.Play1942Names;
root.Play1942Groups.irq = function (P) {
  const M = P.M, r = P.r, w = P.w, t = P.tick, POINTERS = 0x47F8;
  // lda #v, sta register; and a store of what is already in hand
  const vic = (g, v) => { t(6); P.io.vicWrite(g, v & 255); };
  const vsta = (g, v) => { t(4); P.io.vicWrite(g, v & 255); };
  const show = (x, v) => { t(6); P.show(POINTERS + x, v); };
  // the next handler and its line
  const next = (a, line) => { t(12); w(0xFFFE, a); w(0xFFFF, a >> 8); vic(0x12, line); };
  const exit = () => { t(3); vic(0x19, 1); t(10); };
  const modify = (g, and, or) => { t(10); P.io.vicWrite(g, P.io.vicRead(g) & and | or); };
  // the panel's setting, at the foot of the picture for the top of the next
  const panel = () => { vic(0x11, 0x1B); vic(0x21, 0); vsta(0x20, 0); vic(0x22, 12); vic(0x23, 15); };
  const hide = () => { t(4); for (let x = 6; x >= 0; x--) { t(10); P.show(POINTERS + x, 0xFF); } };

  // the fine scroll, a pixel a frame; at the end of a row the main program is asked for the next
  P.step_scroll = () => {
    if (r(N.paused) || !M[N.scroll_on]) return;
    w(N.row_scrolled, 0);
    if (r(N.scroll_fine) === 10) { w(N.scroll_fine, 3); w(N.row_scrolled, 3); } else P.inc(N.scroll_fine);
  };
  // under the panel: the scroll and the landscape's characters. delay is how long it waits first; the
  // second handler waits by turns, fewer when the join would shake
  const scroll_top = (delay, turns, fixed) => {
    t(14); vsta(0x22, 0); vsta(0x23, 0);
    t(3 + 5 * delay);
    t(15); P.io.vicWrite(0x11, (P.io.vicRead(0x11) & 0xE0 | r(N.scroll_fine)) & 0xF7);
    t(6); P.step_scroll();
    t(7); P.io.vicWrite(0x18, M[N.d018_value]);
    t(8);
    const few = (!fixed || M[N.scroll_on]) && r(N.scroll_fine) === 6;
    t(8); M[turns] = few ? 1 : 7;
    modify(0x16, 0xF7, 0);
  };
  const colours = turns => {
    t(13); t(5 * M[turns]);
    t(7); P.io.vicWrite(0x22, M[N.landscape_colour_1]);
    t(7); P.io.vicWrite(0x21, M[N.background_colour]);
    t(7); P.io.vicWrite(0x23, M[N.landscape_colour_2]);
    for (let x = 0; x < 7; x++) { t(8); P.show(POINTERS + x, r(N.sprite_pictures + x)); }
  };

  // --- play
  P.timed({
    irq_idle: () => { t(14); P.io.ciaRead(13); t(10); },
    irq_play_top: () => { scroll_top(14, 0x2060, false); next(0x205D, 0x55); exit(); },
    irq_play_colours: () => {
      colours(0x2060);
      t(8);
      if (!r(N.paused)) w(N.frame_passed, 1);
      next(0x20B8, 0x5A); exit();
    },
    irq_play_wave: () => {
      t(20);
      if (r(N.scroll_fine) >= 5) { t(26); P.load_wave(); }
      next(0x20DC, 0xE6); exit();
    },
    irq_panel_and_play: () => {
      t(22);
      if (M[N.controls_on]) P.read_controls();
      P.run_frame_work();
      panel(); modify(0x16, 0xFF, 8); vic(0x18, 0x11); hide();
      t(14); next(0x200F, 0x4A); exit();
    },
  });
  P.read_controls = () => {
    w(N.banking, 0);
    if (!r(N.paused)) {
      const stick = P.io.ciaRead(0);
      if (!(stick & 1)) P.steer_up();
      if (!(stick & 2)) P.steer_down();
      if (!(stick & 4)) P.steer_left();
      if (!(stick & 8)) P.steer_right();
      if (stick & 0x10) M[N.fire_held] = 0; else { if (!M[N.fire_held]) P.press_fire(); M[N.fire_held] = 1; }
      if (r(N.rolling)) return;
      if (!(r(N.rolls_left) & 0x80)) {
        P.io.ciaWrite(0, 0x7F);
        if (P.io.ciaRead(1) === 0xEF) {
          w(N.rolling, 1); P.dec(N.rolls_left); P.draw_lives_and_rolls();
          M[N.roll_timer] = M[N.roll_pace] = 8; w(N.roll_frame, 0);
        }
      }
    }
    P.read_pause_key();
  };
  // the pause key, once its initials have been entered
  P.read_pause_key = () => {
    if (!M[N.pause_unlocked]) return;
    P.io.ciaWrite(0, 0x7F);
    if (P.io.ciaRead(1) !== 0xDF) { M[N.pause_key_held] = 0; return; }
    if (M[N.pause_key_held]) return;
    M[N.pause_key_held] = 1;
    const was = r(N.paused);
    w(N.paused, was ? 0 : 1); P.io.sidWrite(0x18, was ? 15 : 0);
  };
  P.run_frame_work = () => {
    if (!r(N.paused)) { P.run_sound(); P.fly_to_carrier(); }
    P.animate_player();
    // a paused frame waits a little instead: 125 turns of a loop whose inner one ends at once
    if (r(N.paused)) t(2 + 125 * 11); else { P.draw_enemies(); P.move_wingmen(); }
  };

  // --- a message: three rows of text sprites over the landscape. Its time runs out here
  const exit_overlay = () => {
    t(3); vic(0x19, 1); t(8);
    if (P.dec(N.overlay_time_lo) === 0) { t(8); if (P.dec(N.overlay_time_hi) === 0) { t(6); P.end_overlay(); } }
    t(10);
  };
  P.end_overlay = () => {
    P.sei();
    w(0xFFFE, M[N.saved_irq_low]); w(0xFFFF, M[N.saved_irq_high]);
    P.vic(0x1C, 0xFF);
    for (let x = 0; x < 6; x++) P.vic(0x27 + x, M[N.saved_sprite_colours + x]);
    P.cli();
  };
  P.timed({
    irq_overlay_top: () => { scroll_top(10, 0x8324, true); next(0x8321, 0x55); exit_overlay(); },
    irq_overlay_row_1: () => { colours(0x8324); t(12); P.place_text_row(3); t(14); next(0x8381, 0x87); exit_overlay(); },
    irq_overlay_row_2: () => { t(22); P.place_text_row(4); t(14); next(0x83A1, 0xBB); exit_overlay(); },
    irq_overlay_row_3: () => { t(22); P.place_text_row(5); t(14); next(0x83C1, 0xCC); exit_overlay(); },
    irq_overlay_plane: () => { t(26); P.take_off_frame(); t(14); next(0x83DF, 0x25); exit_overlay(); },
    irq_overlay_panel: () => {
      t(20);
      panel(); vic(0x18, 0x11); modify(0x16, 0xFF, 8); hide();
      t(2); modify(0x1C, 0xC0, 0x80);
      t(14); next(0x82CF, 0x4A); exit_overlay();
    },
    // six sprites to row y's height, then its pictures and, if each row has its own, its colour
    place_text_row: y => {
      t(5); M[N.text_row_number] = y;
      for (let x = 0; x < 6; x++) {
        t(8); vsta(2 * x + 1, M[N.text_row_y + y] + 3);
        t(7); if (M[N.text_has_colours]) { t(8); M[N.text_colour] = M[N.text_row_colours + y]; }
        t(9);
      }
      t(12);
      for (let x = 0; x < 6; x++) {
        t(5); P.show(POINTERS + x, M[N.text_row_pictures + y] + x);
        t(9); if (M[N.text_has_colours]) { t(4); vsta(0x27 + x, M[N.text_colour]); }
        t(15);
      }
      t(5);
    },
  });

  // --- the player's plane on the GET READY screen: up the deck, a loop, and down to its place
  P.take_off_frame = () => {
    P.run_sound();
    if (M[N.take_off_on]) P.take_off_step();
    if (r(N.entering_name)) P.enter_name_frame();
  };
  P.take_off_step = () => {
    const phase = M[N.take_off_phase], plane = c => P.show(0x47FF, c), y = P.io.vicRead(15);
    const on = () => { M[N.take_off_timer] = 7; P.inc(N.take_off_phase); };
    if (phase === 0) {
      if (y >= 0x57) { P.vic(15, y - 2); plane(0x63); } else { on(); w(N.sfx_request, 3); }
    } else if (phase === 5) {
      if (y < 0xDC) { P.vic(15, y + 2); plane(0x68); } else { on(); w(N.sfx_request, 2); }
    } else if (phase < 9) {
      if (P.dec(N.take_off_timer) === 0) { if (phase === 8) w(N.sfx_request, 1); on(); return; }
      plane(0x63 + phase);
      if (phase === 4) w(N.sfx_request, 4);
    } else if (y >= 0xB2) { P.vic(15, y - 1); plane(0x63); }
  };

  // --- the title: the logo in two rows of eight sprites, the picture, and the credits in the lower
  // border, a colour a raster line
  P.timed({
    irq_title_logo_top: () => {
      t(10);
      vic(0x11, 0x19); vic(0x1D, 0); vic(0x15, 0xFF); vsta(0x1C, 0xFF); vic(0x22, 12); vic(0x23, 15);
      [0x5B, 0x73, 0x8B, 0xA3, 0xBB, 0xD3, 0xEB, 0x03].forEach((x, i) => vic(2 * i, x));
      t(2); for (let i = 0; i < 8; i++) vsta(2 * i + 1, 0x52);
      vic(0x10, 0x80);
      for (let i = 0; i < 8; i++) show(i, 0xDD + 2 * i);
      vic(0x25, 5); vic(0x26, 13);
      t(2); for (let i = 0; i < 8; i++) vsta(0x27 + i, 1);
      next(0x88DD, 0x65); exit();
    },
    irq_title_logo_bottom: () => {
      t(13 + 5 * 8);
      t(2); for (let i = 0; i < 8; i++) vsta(2 * i + 1, 0x67);
      for (let i = 0; i < 8; i++) show(i, M[POINTERS + i] + 1);
      vic(0x22, 0); vic(0x23, 15);
      next(0x8933, 0x80); exit();
    },
    irq_title_picture: () => { t(20); vic(0x18, 0x12); vic(0x21, 14); t(6); P.run_sound(); t(14); next(0x895B, 0xF8); exit(); },
    irq_title_credits: () => {
      t(10);
      vic(0x21, 0); vic(0x11, 0x17); vic(0x18, 0x10); vic(0x1C, 0);
      t(2); for (let i = 0; i < 6; i++) vsta(2 * i + 1, 0xFC);
      vic(0x15, 0x3F); vic(0x10, 0);
      for (let i = 0; i < 6; i++) vic(2 * i, 0x69 + 0x18 * i);
      for (let i = 0; i < 6; i++) show(i, 0xED + i);
      t(12);
      for (let y = 0; y < 0x1D; y++) { t(4); for (let i = 0; i < 6; i++) vsta(0x27 + i, M[N.credit_colours + y]); t(2 + 29 + 7); }
      t(11); next(0x881B, 0x2F); exit();
    },
  });

  // each handler gives the main program its carry back
  P.IRQS = { 0x0B01: 'irq_idle', 0x200F: 'irq_play_top', 0x205D: 'irq_play_colours', 0x20B8: 'irq_play_wave', 0x20DC: 'irq_panel_and_play',
    0x82CF: 'irq_overlay_top', 0x8321: 'irq_overlay_row_1', 0x8381: 'irq_overlay_row_2', 0x83A1: 'irq_overlay_row_3', 0x83C1: 'irq_overlay_plane', 0x83DF: 'irq_overlay_panel',
    0x881B: 'irq_title_logo_top', 0x88DD: 'irq_title_logo_bottom', 0x8933: 'irq_title_picture', 0x895B: 'irq_title_credits' };
  P.interrupt = a => { const c = P.carry; P[P.IRQS[a]](); P.carry = c; };
};
})(typeof window !== 'undefined' ? window : globalThis);
