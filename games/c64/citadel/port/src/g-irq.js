// The interrupts. In play the raster's come at line $25 (the split under the panel and the first six
// sprites) and line $FC (the frame's work), with as many between as the multiplexer asks for, and
// two of CIA 2's timer that make the split; on the title they come at lines $8F and $FC.
// The cycles: 7 to take the interrupt, then each instruction's, a chip's write on its last.
(function (root) {
'use strict';
const N = root.CitadelNames;
root.CitadelGroups.irq = function (P) {
  const M = P.M, io = P.io, t = P.tick;
  const vic = (r, v, n = 4) => { t(n); io.vicWrite(r, v); };
  const line = () => io.vicRead(0x12);
  P.IRQS = { 0x1326: 'frame_interrupt', 0x13F4: 'multiplex_interrupt', 0xA533: 'title_interrupt',
    0x1003: 'hide_split_line', 0x1030: 'show_playfield', 0x1099: 'ignore_nmi' };
  const enter = () => { t(7 + 9 + 2); vic(0x19, 1, 6); };

  // --- the split: two timer interrupts
  P.hide_split_line = () => {
    t(7);
    t(4); if (!(io.cia2Read(0x0D) & 0x80)) { t(9); return; }
    t(5);
    vic(0x11, M[N.playfield_scroll_mode], 6); vic(0x16, M[N.playfield_scroll_x], 6);
    vic(0x22, M[N.playfield_colour_1], 6); vic(0x21, M[N.playfield_background], 6); vic(0x23, M[N.playfield_colour_2], 6);
    M[0xFFFA] = 0x30; M[0xFFFB] = 0x10;
    t(12 + 3 + 6);
  };
  P.show_playfield = () => {
    t(7);
    t(4); if (!(io.cia2Read(0x0D) & 0x80)) { t(9); return; }
    t(5 + 2); t(4); io.cia2Write(0x0E, 0);
    t(6);
    const b = M[N.shown_screen] ? 0x77F9 : 0x73F9;
    t(M[N.shown_screen] ? 2 : 3);
    for (let i = 0; i < 7; i++) { t(7); M[b + i] = M[i ? N.next_pointer_2 + i - 1 : N.lid_or_probe_picture]; }
    vic(0x11, M[M[N.shown_screen] ? N.playfield_mode_b : N.playfield_mode_a], 6);
    t(3 + 6);
  };
  P.ignore_nmi = () => { t(7 + 4); io.cia2Read(0x0D); t(6); };

  // --- play
  P.frame_interrupt = () => {
    enter();
    t(5 + 2);
    let k = --M[N.interrupt_index];
    if (k & 0x80) { t(3); k = M[N.interrupt_index] = 1; }
    t(3 + 4); vic(0x12, M[N.interrupt_lines + k]);
    t(4);
    if (k === 0) { t(3); P.frame_update(); return; }
    t(3); t(6); io.cia2Write(4, 0xFD); t(6); io.cia2Write(5, 5); t(6); io.cia2Write(0x0E, 0x11);
    t(6); io.cia2Write(4, M[N.split_timer_low]); t(6); io.cia2Write(5, 1);
    const y = M[N.fine_scroll_y] | 0x70;
    M[N.playfield_scroll_mode] = y; M[N.playfield_mode_a] = M[N.playfield_mode_b] = y & 0x9F;
    M[N.playfield_scroll_x] = M[N.fine_scroll_x] & 7 | 0x10;
    t(4 + 2 + 4 + 2 + 8 + 4 + 2 + 4);
    vic(0, M[N.monitor_x], 8); vic(1, M[N.monitor_y], 8); vic(2, M[N.lid_x], 8); vic(3, M[N.lid_y], 8);
    t(2 + 3); M[N.next_sprite] = 0;
    for (let i = 5; i < 16; i += 2) vic(i, 0);
    vic(0x10, M[N.monitor_x_high] | M[N.lid_x_high], 12);
    t(6); io.vicWrite(0x15, io.vicRead(0x15) - 1);
    M[0xFFFE] = 0xF4; M[0xFFFF] = 0x13; t(12);
    const s = M[N.shown_screen] ? 0x77F9 : 0x73F9;
    t(2 + 3 + 2);
    for (let i = 0; i < 7; i++) { t(4); M[s + i] = 0x25; }
    t(6);
    P.multiplex_sprites();
  };
  P.multiplex_interrupt = () => { enter(); t(6); P.multiplex_next(); };
  const leave = () => t(9 + 6);

  // the next object with a type, in the order of the sort from place y down; y goes below 0 when
  // there is none
  let y = 0;
  const next = () => { for (; y >= 0; y--) { t(4 + 4); if (M[N.object_type + M[N.sprite_order + y]]) { t(3); return M[N.sprite_order + y]; } t(2 + 2 + 3); } return -1; };
  P.multiplex_sprites = () => {
    y = 15; M[N.next_in_order] = 15; t(5);
    for (let s = 2; s < 8; s++) {
      const x = next();
      if (x < 0) { P.draw_panel_bars(); P.end_multiplexing(); return; }
      vic(2 * s + 1, M[N.object_y + x], 8); vic(2 * s, M[N.object_x + x], 8);
      M[N.next_pointer_2 + s - 2] = M[N.object_picture + x]; t(7);
      t(6); if (M[N.object_x_high + x]) { t(6); vic(0x10, io.vicRead(0x10) | 1 << s); }
      vic(0x27 + s, M[N.object_colour + x], 8);
      y--; t(5);
      if (s === 7) M[N.next_in_order] = y;
      if (y < 0) { P.draw_panel_bars(); P.end_multiplexing(); return; }
    }
    // when the first of them is done with, 22 lines down from its top
    for (;;) {
      t(4); const d = line() - 0x16, e = (d & 255) - io.vicRead(5) - (d < 0 ? 1 : 0); t(2 + 4 + 2);
      if (e >= 0) { t(1); P.multiplex_next(); return; }
      t(4); if ((e & 255) >= 0xFD) continue;
      t(2 + 4); vic(0x12, (e & 255 ^ 0xFF) + line());
      break;
    }
    t(6); P.draw_panel_bars(); t(3); leave();
  };
  P.multiplex_next = () => {
    y = M[N.next_in_order]; t(3 + 3 + 3 + 2);
    y = y & 0x80 ? y - 256 : y;
    for (let s = Math.min(M[N.next_sprite], 6) % 6 + 2; ; s = s === 7 ? 2 : s + 1) {
      let e;
      do {
        t(4); const d = line() - 0x16; e = (d & 255) - io.vicRead(2 * s + 1) - (d < 0 ? 1 : 0); t(2 + 4 + 2);
        if (e < 0) t(4);
      } while (e < 0 && (e & 255) >= 0xFE);
      if (e < 0) { t(3 + 2 + 4); vic(0x12, (e & 255 ^ 0xFF) + line()); t(3); leave(); return; }
      const x = next();
      if (x < 0) { P.end_multiplexing(); return; }
      vic(2 * s + 1, M[N.object_y + x], 8); vic(2 * s, M[N.object_x + x], 8);
      const p = 0x73F8 + s; t(4 + 4); M[p] = M[N.object_picture + x]; t(4); M[p + 0x400] = M[p];
      t(4 + 2 + 2 + 4 + 3); vic(0x10, M[N.object_x_high + x] ? io.vicRead(0x10) | 1 << s : io.vicRead(0x10) & ~(1 << s) & 255);
      vic(0x27 + s, M[N.object_colour + x], 8);
      if (s === 7) M[N.next_sprite] = 0; else M[N.next_sprite]++;
      y--; M[N.next_in_order] = y; t(5 + 2 + 3 + 3);
      if (y < 0) { P.end_multiplexing(); return; }
    }
  };
  P.end_multiplexing = () => {
    M[0xFFFE] = M[N.frame_vector]; M[0xFFFF] = M[N.frame_vector_high]; t(14);
    vic(0x12, 0xFC, 6); t(3); leave();
  };
  // the panel's shading: a colour for each of eleven lines from $34
  P.draw_panel_bars = () => {
    let x = 10, a = 6, v = 0x34;
    t(6 + 6 + 4); if (v < line()) { t(9); return; }
    t(2);
    for (;;) {
      do t(7); while (line() !== v);
      vic(0x22, a, 3); t(4);
      if (--x < 0) { t(7); return; }
      a = M[N.panel_bar_colours + x]; v++; t(4 + 2 + 3);
    }
  };

  // the frame's work, at line $FC
  P.frame_update = () => {
    vic(0x15, 0, 6);
    M[0xFFFA] = 3; M[0xFFFB] = 0x10; t(12);
    if (P.read_controls()) return;
    M[N.frame_count]++; t(5);
    t(6);
    if (M[N.entering_level] & 0x80) {
      if (!(M[N.objects_placed] & 0x80)) { P.place_carried_robot(P.place_queued()); M[N.objects_placed] = 0xFF; }
    } else if (!(M[N.game_paused] & 0x80)) {
      P.choose_direction(); P.scroll_and_move(); P.move_objects(); P.place_or_remove(); P.animate_all(); P.run_weapon();
    }
    if (M[N.leaving_level] & 0x80) { if (M[N.intro_music_on] & 0x80) P.play_music(); else P.play_sound(); }
    P.sort_sprites();
    P.time_the_split();
    vic(0x16, 0x10, 6); vic(0x11, 0x18, 6); vic(0x21, 2, 6); vic(0x22, 4, 6); vic(0x23, 1, 6);
    leave();
  };
  // sixteen heights into buckets on the stack page, a byte a pair of lines, and out again from the top
  P.sort_sprites = () => {
    const S = 0x0100;
    for (let i = 15; i >= 0; i--) {
      let s = M[N.object_y + i] >> 1;
      do s = s + 1 & 255; while (!(M[S + s] & 0x80));
      M[S + s] = i;
    }
    let s = 0x19;
    for (let i = 15; i >= 0; i--) {
      do s = s + 1 & 255; while (M[S + s] & 0x80);
      M[N.sprite_order + i] = M[S + s]; M[S + s] = 0xFF;
    }
  };
  P.time_the_split = () => {
    let n = M[N.lid_y] < 0x48 ? 1 : 0;
    for (let x = 5; x >= 0; x--) if (M[N.object_y + M[N.sprite_order_10 + x]] < 0x48) n++;
    M[N.sprites_near_split] = n;
    M[N.split_timer_low] = M[N.split_timing + (M[N.fine_scroll_y] << 3) + n];
  };

  // --- the title
  P.title_interrupt = () => {
    enter();
    t(5 + 2);
    let k = --M[N.interrupt_index];
    if (k & 0x80) { t(3); k = M[N.interrupt_index] = 1; }
    t(3 + 4); vic(0x12, M[N.title_interrupt_lines + k]);
    t(4);
    if (k) { t(1 + 6); P.draw_title_bars(); t(3); leave(); return; }
    t(3 + 6); P.play_music();
    const f = M[N.frame_count] = M[N.frame_count] + 1; t(12);
    if ((f & 255) >= 0xFC) M[N.frame_count] = 0;
    t(6); P.run_drones_page(); t(6); P.read_title_keys(); leave();
  };
  P.draw_title_bars = () => {
    vic(0x22, M[N.title_bar_colour_1], 6); vic(0x23, M[N.title_bar_colour_2], 6);
    let x = 0x69, a = 0, v = 0x90; t(6);
    for (;;) {
      do t(7); while (v >= line());
      vic(0x21, a, 3); t(4);
      if (--x < 0) break;
      v++; t(6 + 3);
      if (!(M[N.drones_showing] & 0x80) || x >= 0x51 || x < 9) { a = M[N.title_bars + x]; t(4 + 3); } else { a = M[N.title_bar_background]; t(8 + 2 + 3); }
    }
    vic(0x21, 7, 6); vic(0x22, 9, 6); vic(0x23, 0x0C, 6); t(6);
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
