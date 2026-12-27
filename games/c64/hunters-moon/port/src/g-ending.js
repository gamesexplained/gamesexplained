// The end of the game ($0500-$05BF, $125B-$17B3): the picture that falls down the sky, the saucer and
// the closing message. Its 23 shapes share eight sprites, put on each frame as the beam comes down.
(function (root) {
'use strict';
const N = root.HunterNames;
root.HunterGroups.ending = function (P) {
  const M = P.M, I = P.I, io = P.io, t = P.tick, vic = (r, v, c = 0) => { if (c) t(c); io.vicWrite(r, v); };
  const at = (table, x) => M[table + x];

  P.end_prepare = function* () {
    P.sei();
    io.sidWrite(0x18, 0);
    M.copyWithin(0xA000, 0xD000, 0xE000);          // the shapes, from the RAM under the chips
    P.bank(0x35);
    vic(0x17, 0); vic(0x1D, 0);
    yield* P.end_sequence();
  };
  P.end_sequence = function* () {
    P.sei();
    P.end_reset_vars();
    P.bank(0x36);                              // the KERNAL's entry takes the interrupts now
    P.end_build_screen();
    M[N.music_state] = 2;
    vic(0x25, 7); vic(0x26, 9);
    io.cia2Write(0, io.cia2Read(0) & 0xFC | 1);
    vic(0x18, 0xDE); vic(0x11, io.vicRead(0x11) & 0xF7);
    P.setWord(N.kernal_irq_lo, 0x137D);
    vic(0x12, 0x21);
    io.ciaWrite(13, 0x7F); vic(0x11, io.vicRead(0x11) & 0x7F); vic(0x1A, 0x81);
    for (const a of [N.end_hw_sprite, N.end_mux_count, N.end_irq_job, N.end_unused_b5]) M[a] = 0;
    vic(0x21, 0); vic(0x20, 0); vic(0x10, 0); vic(0x15, 0xFF); vic(0x1C, 0xFF);
    M[N.end_shape_count] = 0x17;
    P.cli();
    yield* P.end_shimmer_main();
  };
  P.end_reset_vars = () => {
    M.copyWithin(N.end_irq_job, N.end_vars_init, N.end_vars_init + 0x9A);
    vic(0x17, 0); vic(0x1D, 0); vic(0x15, 0);
  };
  const go = function* (a) { yield { cp: a }; if (P.leave) throw P.jump(); };
  P.end_shimmer_main = function* () {
    do { yield* go(0x0500); P.end_shimmer(); yield* go(0x0503); } while (I(N.end_hw_sprite));
    vic(0x16, io.vicRead(0x16) | 0x10);
    M.copyWithin(0xB900, N.panel_font, N.panel_font + 0x100); M.copyWithin(0xBA00, N.chars_40, N.chars_40 + 0x100);
    for (const c of [0x25E, 0x286, 0x2AE, 0x2FE, 0x326, 0x34E, 0x376, 0x39E]) for (let y = 27; y >= 0; y--) io.colourWrite(c + y, 9);
    vic(0x22, 11); vic(0x23, 12);
    const bar = (to, c) => M.fill(c, to, to + 28), text = (to, from) => M.copyWithin(to, from, from + 28);
    bar(0xB65E, 0x51); bar(0xB6FE, 0x51); bar(0xB6AE, 0x46); bar(0xB74E, 0x4D); bar(0xB79E, 0x50);
    text(0xB686, N.end_message_1); text(0xB726, N.end_message_2); text(0xB776, N.end_message_3);
    for (;;) { yield* go(0x0578); P.end_shimmer(); yield* go(0x057B); }
  };
  // the stars, characters below 7, take a new colour, black or white
  P.end_shimmer = () => {
    for (let i = 0; i < 256; i++) {
      const y = -i & 255;
      t(76);
      for (let n = 0; n < 4; n++) {
        const a = 0xB400 + 256 * n + y;
        if ((a >= 0xB7F8 ? I(a) : M[a]) < 7) io.colourWrite(256 * n + y, P.random() & 1);
      }
    }
  };
  P.end_build_screen = () => {
    P.colour_fill(15);
    M.fill(0, 0xB400, 0xB840);
    M[0xB809] = 2;
    for (let y = 1, x = 0; x < 0xC8; y++, x += 0x28) {
      for (const a of [0xB401, 0xB605, 0xB617, 0xB420, 0xB560, 0xB518, 0xB630, 0xB480, 0xB5F0, 0xB550, 0xB600]) M[a + x] = y;
      P.end_scatter(y, x);
    }
  };
  P.end_scatter = (v, x) => {
    for (const a of [0xB6F0, 0xB5E7, 0xB587, 0xB407, 0xB53E, 0xB567, 0xB45E, 0xB533, 0xB55E, 0xB666, 0xB627, 0xB563]) M[a + x] = v;
  };

  // ---- the interrupt, two jobs by turns: the sprites from line $FF on, and the frame's work
  P.end_irq = () => {
    t(40);                                         // the KERNAL's entry, 36 of them
    if (!(io.vicRead(0x19) & 1)) { io.ciaRead(13); return t(33); }
    vic(0x19, 1, 9);
    const x = M[N.end_irq_job];
    M[N.end_irq_job] = x === 1 ? 0 : x + 1;
    vic(0x12, at(N.end_irq_lines, x), 23);
    M[N.end_irq_jump] = at(N.end_irq_targets_lo, x); M[N.end_irq_jump_hi] = at(N.end_irq_targets_hi, x);
    t(29);
    if (x === 0) P.end_mux(); else P.end_frame();
    t(24);
  };
  P.end_mux = () => {
    M[N.end_hw_sprite] = M[N.end_mux_count] = 0;
    t(14); for (let n = 0; n < 8; n++) vic(2 * n + 1, 0, 4);
    P.setWord(N.kernal_irq_lo, 0x1300);
    t(12);
    P.end_shapes_place();
  };
  P.end_mux_next = () => { t(36); P.end_shapes_place(); t(24); };
  // shapes go on until the next would need a sprite still in use: then the interrupt comes back for it
  P.end_shapes_place = () => {
    for (;;) {
      vic(0x19, 1, 6);
      const x = M[N.end_mux_count];
      t(11);
      if (x >= M[N.end_shape_count]) { vic(0x12, 0, 9); return P.end_mux_done(); }
      const n = M[N.end_hw_sprite];
      t(8);
      for (;;) {                                   // is the beam past the sprite's last use?
        t(4);
        const line = io.vicRead(0x12), d = (line - 0x15 & 255) - io.vicRead(2 * n + 1) - (line >= 0x15 ? 0 : 1);
        t(10);
        if (d >= 0) break;
        t(3);
        if ((d & 255) >= 0xFD) { t(2); continue; } // within three lines: wait here
        t(6); vic(0x12, (d & 255 ^ 0xFF) + io.vicRead(0x12) & 255, 4);
        return t(3);
      }
      const s = at(N.end_order, x);
      t(1);
      vic(2 * n, at(N.end_shape_x, s), 15); vic(2 * n + 1, at(N.end_shape_y, s), 9);
      vic(0x27 + n, at(N.end_shape_colours, s), 13); t(9); M[0xB7F8 + n] = at(N.end_shape_frames, s);
      M[N.end_mux_count]++; M[N.end_hw_sprite] = n + 1 & 7;
      t(20);
    }
  };
  P.end_mux_done = () => { P.setWord(N.kernal_irq_lo, 0x137D); t(16); vic(0x12, 0xF8); };
  P.end_frame = () => {
    if (P.end_fire_check()) { P.leave = true; return; }
    P.music_play(); P.end_sort(); P.end_animate();
    if (M[N.end_half_rate]) { M[N.end_half_rate]--; return; }
    M[N.end_half_rate] = 1;
    if (!M[N.end_falling]) return;
    if (!M[N.end_fall_stage]) P.end_fall_groups(); else if (M[N.end_fall_stage] === 1) P.end_fall_all();
  };
  // true when fire takes the player back to the title, once the animation is over
  P.end_fire_check = () => {
    if (!M[N.end_stage] && (!(io.ciaRead(1) & 0x10) || !(io.ciaRead(0) & 0x10))) return true;
    if (!M[N.end_falling]) return false;
    if (M[N.end_twinkle_delay]) M[N.end_twinkle_delay]--; else { P.end_twinkle(); M[N.end_twinkle_delay] = 7; }
    return false;
  };
  P.end_twinkle = () => { M.copyWithin(0xB808, 0xB807, 0xB831); };
  // one pass of a bubble sort a frame keeps the shapes in the order the beam meets them
  P.end_sort = () => {
    for (let x = 1; x < M[N.end_shape_count]; x++) {
      const a = at(N.end_order, x), b = at(N.end_order, x - 1);
      M[N.end_sort_tmp] = a;
      if (at(N.end_shape_y, a) >= at(N.end_shape_y, b)) continue;
      M[N.end_order + x] = b; M[N.end_order + x - 1] = a;
    }
  };
  // the picture falls, the bottom row first
  const fall = (first, last) => { for (let y = first; y <= last; y++) M[N.end_shape_y + y]++; };
  P.end_fall_groups = () => {
    fall(12, 15);
    if (M[N.end_rows_released]) { fall(8, 11); if (M[N.end_row2_released]) { fall(4, 7); if (M[N.end_row3_released]) fall(0, 3); } }
    if (P.dec(N.end_fall_delay)) return;
    const x = M[N.end_rows_index] + 1 & 255;
    if (at(N.end_rows_released, x) === 0xFF) { M[N.end_fall_stage] = 1; return; }
    M[N.end_rows_index]++; M[N.end_rows_released + x]++; M[N.end_fall_delay] = 0x14;
  };
  P.end_fall_all = () => { fall(0, 15); if (M[N.end_y_15] === 0x80) { M[N.end_fall_stage] = 2; M[N.end_falling]--; } };

  P.end_animate = () => {
    const s = M[N.end_stage];
    if (s >= 1 && s <= 5) P['end_stage' + s]();
  };
  // counts a stage's delay down; true on the frame its next step is due
  const due = (a, n) => { if (M[a]) { M[a]--; return false; } M[a] = n; return true; };
  P.end_flash = () => {
    if (!due(N.end_flash_delay, 2)) return;
    if (P.dec(N.end_flash_index) & 0x80) M[N.end_flash_index] = 8;
    M[N.end_colour_flash] = M[N.end_colour_flash2] = at(N.end_flash_colours, M[N.end_flash_index]);
  };
  P.end_stage5 = () => {
    P.end_flash(); P.end_swap_frames();
    if (P.dec(N.end_stage5_time)) return;
    M[N.end_stage]--; M[N.end_colour_flash] = M[N.end_colour_flash2] = 7;
  };
  P.end_swap_frames = () => {
    const open = M[N.end_swap_count] < 14;
    if (open) M[N.end_swap_count] = 0x1C; else M[N.end_swap_count]--;
    M[N.end_frame_16] = open ? 0x97 : 0x90; M[N.end_frame_19] = open ? 0x98 : 0x93;
  };
  P.end_stage4 = () => P.end_stage4_step();
  P.end_stage4_step = () => {
    if (!due(N.end_stage4_delay, 3)) return;
    const k = M[N.end_stage4_key], put = (table, x, ...v) => v.forEach((b, i) => { M[table + x + i] = b; });
    if (k > 5) { M[N.end_stage]--; return; }
    if (k === 5) {
      put(N.end_shape_frames, 16, 0x99, 0x9A, 0x9B, 0x9C, 0xBF, 0xBF, 0xBF, 0xBF);
      put(N.end_shape_x, 16, 0x86, 0x9E, 0xB6, 0xCE); put(N.end_shape_y, 16, 0xB9, 0xB9, 0xB9, 0xB9);
    } else {
      const f = [0, 0xA6, 0xA3, 0xA0, 0x9D][k];
      if (k) put(N.end_shape_frames, 16, f + 1, f, f + 2); else put(N.end_shape_frames, 16, 0xA9, 0xBF, 0xBF);
      if (k === 4) { M[N.end_frame_19] = 0xBF; put(N.end_shape_x, 16, 0xAA, 0x92, 0xC2); }
      for (let i = 16; i < (k ? 19 : 17); i++) M[N.end_shape_y + i]--;
    }
    M[N.end_stage4_key]--;
  };
  P.end_stage3 = () => {
    if (!due(N.end_stage3_delay, 6)) return;
    const f = P.inc(N.end_frame_16);
    M[N.end_y_16]++;
    if (f < 0xB1) return;
    if (f !== 0xB3) { M[N.end_y_16]--; M[N.end_y_16]--; return; }
    M[N.end_stage]--; M[N.end_x_16]++; M[N.end_falling]++; M[N.end_unused_c4]++;
    vic(0x25, 15); vic(0x26, 6); M[N.end_colour_16] = 14;
  };
  P.end_stage2 = () => {
    if (!due(N.end_stage2_delay, 4)) return;
    const y = P.dec(N.end_y_16);
    if (y === 0xB2 || y === 0xA8) M[N.end_frame_16]++; else if (y === 0x8A) M[N.end_stage]--;
  };
  P.end_stage1 = () => {
    if (M[N.end_stage1_delay]) { M[N.end_stage1_delay]--; return; }
    M[N.end_colour_16] = 14; M[N.end_stage1_delay] = 4;
    if (P.inc(N.end_frame_16) === 0xBF) M[N.end_stage]--;
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
