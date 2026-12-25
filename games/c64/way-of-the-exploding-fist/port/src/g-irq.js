// The raster interrupts ($2D62-$3119, $31F2-$37BC): six sprites used again down the picture for
// two fighters of three by three, with a fourth row on line $DA; the bitmap's top edge; the panel
// and the music at the bottom.
(function (root) {
'use strict';
const N = root.FistNames;
root.FistGroups.irq = function (P) {
  const M = P.M, io = P.io;
  const vic = (r, v) => io.vicWrite(r, v);
  const A = [0, 1, 2], B = [3, 4, 5], BOTH = [0, 1, 2, 3, 4, 5];
  const PTR = 0xCFF8;
  P.vector = a => { M[0xFFFE] = a & 255; M[0xFFFF] = a >> 8; };
  // The address the game's STAs hold are the handlers' own operands: the port keeps its numbers in
  // the same bytes. [y operand, line operand, next handler's low and high, the sprites' pointers]
  // The cycles: LDA # 2, STA of a chip, a pointer or the vector 4, its write on the last of them;
  // PLA and RTI 10
  const t = P.tick, END = 10;
  const setY = (sprites, v) => { if (sprites.length) t(2); for (const s of sprites) { t(4); vic(1 + 2 * s, v); } };
  const setPtrs = (sprites, ops) => sprites.forEach((s, i) => { t(6); M[PTR + s] = M[ops[i]]; });
  const ack = line => { t(6); vic(0x19, 1); t(6); vic(0x12, M[line]); };
  const next = (line, lo, hi) => { ack(line); t(12); M[0xFFFE] = M[lo]; M[0xFFFF] = M[hi]; };
  const nextIs = (line, at) => { t(6); vic(0x19, 1); t(6); vic(0x12, line); t(12); P.vector(at); };
  const untilLine = line => { t(2); for (;;) { t(4); if (io.vicRead(0x12) === line) break; t(3); } t(2); };
  // An interrupt, by its handler's name: seven cycles to take it and BIT $DC0D. The speech goes
  // first if its timer has run out, with the other interrupts let in
  P.interrupt = name => {
    t(11);
    if (io.ciaRead(13) & 0x80) { t(4); P.cli(); t(3); P.speech_irq(); } else P[name]();
  };

  // one row of one fighter
  const row = (sprites, y, line, lo, hi, ptrs) => () => {
    t(6);                                          // BPL, PHA
    setY(sprites, M[y]);
    ack(line);
    t(sprites === B ? 8 : 6); M[0xFFFE] = M[lo];   // a NOP more for sprites 3-5
    setPtrs(sprites, ptrs);
    t(6); M[0xFFFF] = M[hi];
    t(END);
  };
  P.irq_spr012_row2 = row(A, 0x2D6D, 0x2D7D, 0x2D82, 0x2D96, [0x2D87, 0x2D8C, 0x2D91]);
  P.irq_spr012_row3 = row(A, 0x2DA7, 0x2DB7, 0x2DBC, 0x2DD0, [0x2DC1, 0x2DC6, 0x2DCB]);
  P.irq_spr345_row2 = row(B, 0x2DE1, 0x2DF1, 0x2DF6, 0x2E0B, [0x2DFC, 0x2E01, 0x2E06]);
  P.irq_spr345_row3 = row(B, 0x2E1C, 0x2E2C, 0x2E31, 0x2E46, [0x2E37, 0x2E3C, 0x2E41]);
  // both fighters' rows on the same lines
  const both = (wait, y, line, lo, hi, ptrs) => () => {
    t(6);
    untilLine(M[wait]);
    setY(BOTH, M[y]);
    ack(line);
    t(4);                                          // two NOPs
    setPtrs(BOTH, ptrs);
    t(12); M[0xFFFE] = M[lo]; M[0xFFFF] = M[hi];
    t(END);
  };
  P.irq_all_row2 = both(0x2E57, 0x2E5E, 0x2E77, 0x2E9C, 0x2EA1, [0x2E7E, 0x2E83, 0x2E88, 0x2E8D, 0x2E92, 0x2E97]);
  P.irq_all_row3 = both(0x2EB2, 0x2EB9, 0x2ED2, 0x2EF7, 0x2EFC, [0x2ED9, 0x2EDE, 0x2EE3, 0x2EE8, 0x2EED, 0x2EF2]);
  // one fighter's second row a line above the other's third
  P.irq_spr345_row2_spr012_row3 = () => {
    t(6);
    setY(B, M[0x2F0D]); setY(A, M[0x2F18]);
    next(0x2F28, 0x2F2D, 0x2F32);
    setPtrs(B, [0x2F37, 0x2F3C, 0x2F41]); t(6); setPtrs(A, [0x2F49, 0x2F4E, 0x2F53]);
    t(END);
  };
  P.irq_spr012_row2_spr345_row3 = () => {
    t(6);
    setY(A, M[0x2F64]); setY(B, M[0x2F6F]);
    next(0x2F7F, 0x2F84, 0x2F89);
    setPtrs(A, [0x2F8E, 0x2F93, 0x2F98]); t(6); setPtrs(B, [0x2FA0, 0x2FA5, 0x2FAA]);
    t(END);
  };
  // the fourth row, or none, then the bottom of the picture
  const row4 = (sprites, ptrs) => () => {
    t(6);
    setY(sprites, 0xDA);
    setPtrs(sprites, ptrs);
    nextIs(0xFF, 0x30E5);
    t(END);
  };
  P.irq_shadow_spr012 = row4(A, [0x3015, 0x301A, 0x301F]);
  P.irq_row4_back = row4(B, [0x304F, 0x3054, 0x3059]);
  P.irq_row4_both = row4(BOTH, [0x3092, 0x3097, 0x309C, 0x30A1, 0x30A6, 0x30AB]);
  P.irq_row4_none = row4([], []);
  // line 90: the bitmap on under the panel, and CIA 2's timer started for the floor's colour
  P.irq_line90_bitmap = () => {
    t(6);
    untilLine(0x5A);
    next(0x2FC7, 0x2FCC, 0x2FD1);
    t(6); io.cia2Write(7, 0x16); t(6); io.cia2Write(6, 0xBC); t(6); io.cia2Write(15, 9);
    t(10); vic(0x11, 0x3B); t(6); vic(0x21, M[0x2FEC]);
    t(END);
  };
  P.nmi_bg_yellow = () => {
    t(11);
    if (io.cia2Read(13) & 0x80) { t(11); vic(0x21, 7); t(4); } else t(3);
    t(6);
  };
  P.irq_frame_end = () => {
    t(6);
    nextIs(0, 0x31F2);
    t(6); vic(0x11, 0x1B); t(7); vic(0x21, M[N.panel_bg]);
    t(16);
    P.music_play();
    t(22);
  };

  // --- line 0: the frame's chain of handlers, for the fighters where they stand. Sprites 0-2 are
  // the fighter in front, 3-5 the other
  P.irq_frame_top = () => {
    vic(0x19, 1);
    P.vector(0x2FB0);
    vic(0x12, 0x59);
    const window_ = () => { P.cli(); P.sei(); };           // CLI, SEI: the speech, if it is due
    window_();
    vic(0x25, 0); vic(0x26, 0x0A);
    const a = M[N.spr012_fighter] ? 1 : 0, b = 1 - a;
    M[N.mux_a_fighter] = a; M[N.mux_b_fighter] = b;
    M[N.mux_a_y] = M[N.fighter_spr_y + a]; M[N.mux_a_x] = M[N.fighter_spr_x + a]; M[N.mux_a_xhi] = M[N.fighter_spr_x_hi + a];
    M[N.mux_b_y] = M[N.fighter_spr_y + b]; M[N.mux_b_x] = M[N.fighter_spr_x + b]; M[N.mux_b_xhi] = M[N.fighter_spr_x_hi + b];
    P.mux_pick_row4_handler();
    P.mux_pick_chain();
    P.mux_set_row1(window_);
  };
  // the fourth row is there for a fighter off the ground
  P.mux_pick_row4_handler = () => {
    const upA = M[N.mux_a_y] !== 0xA0, upB = M[N.mux_b_y] !== 0xA0;
    P.setWord(N.after_mux_irq, upA ? (upB ? 0x3073 : 0x2FFF) : upB ? 0x3039 : 0x30C5);
    if (upA || upB) P.mux_copy_row4_ptrs();
  };
  // three pointers of fighter f, two bytes apart from from, into the operands to
  const three = (f, from, to) => to.forEach((t, i) => { M[t] = M[from + 2 * i + f]; });
  P.mux_copy_row4_ptrs = () => {
    const a = M[N.mux_a_fighter], b = M[N.mux_b_fighter], from = N.fighter_row4_ptr_c1;
    three(a, from, [0x3015, 0x301A, 0x301F]); three(a, from, [0x3092, 0x3097, 0x309C]);
    three(b, from, [0x30A1, 0x30A6, 0x30AB]); three(b, from, [0x304F, 0x3054, 0x3059]);
  };
  const ROW2 = N.fighter_ptr_r2c1, ROW3 = N.fighter_ptr_r3c1;
  const front = () => M[N.mux_a_fighter], back = () => M[N.mux_b_fighter];
  P.patch_ptrs_front_row2 = () => three(front(), ROW2, [0x2D87, 0x2D8C, 0x2D91]);
  P.patch_ptrs_front_row3 = () => three(front(), ROW3, [0x2DC1, 0x2DC6, 0x2DCB]);
  P.patch_ptrs_back_row2 = () => three(back(), ROW2, [0x2DFC, 0x2E01, 0x2E06]);
  P.patch_ptrs_back_row3 = () => three(back(), ROW3, [0x2E37, 0x2E3C, 0x2E41]);
  P.patch_ptrs_both_row2 = () => { three(front(), ROW2, [0x2E7E, 0x2E83, 0x2E88]); three(back(), ROW2, [0x2E8D, 0x2E92, 0x2E97]); };
  P.patch_ptrs_both_row3 = () => { three(front(), ROW3, [0x2ED9, 0x2EDE, 0x2EE3]); three(back(), ROW3, [0x2EE8, 0x2EED, 0x2EF2]); };
  P.patch_ptrs_mixed_a = () => { three(front(), ROW3, [0x2F49, 0x2F4E, 0x2F53]); three(back(), ROW2, [0x2F37, 0x2F3C, 0x2F41]); };
  P.patch_ptrs_mixed_b = () => { three(front(), ROW2, [0x2F8E, 0x2F93, 0x2F98]); three(back(), ROW3, [0x2FA0, 0x2FA5, 0x2FAA]); };

  // which fighter is lower and by how much picks the order the rows come in
  P.mux_pick_chain = () => {
    const a = M[N.mux_a_y], b = M[N.mux_b_y];
    if (a === b) P.mux_same_y();
    else if (a < b) (b - a >= 0x16 ? P.mux_back_low_far : b - a === 0x14 ? P.mux_back_low_14 : P.mux_back_low_near)();
    else (a - b >= 0x16 ? P.mux_front_low_far : a - b === 0x14 ? P.mux_front_low_14 : P.mux_front_low_near)();
  };
  // The handlers' operands, for the chains: each row's [y, line, next low, next high]
  const LINE90 = [0, 0x2FC7, 0x2FCC, 0x2FD1];
  const A2 = [0x2D6D, 0x2D7D, 0x2D82, 0x2D96, 0x2D62], A3 = [0x2DA7, 0x2DB7, 0x2DBC, 0x2DD0, 0x2D9C];
  const B2 = [0x2DE1, 0x2DF1, 0x2DF6, 0x2E0B, 0x2DD6], B3 = [0x2E1C, 0x2E2C, 0x2E31, 0x2E46, 0x2E11];
  const to = (row, handler) => { M[row[2]] = handler & 255; M[row[3]] = handler >> 8; };
  // The rows in the order the beam meets them, each handler naming the next. A row is set by the
  // handler that comes in on its last line, and that line is the operand of the handler before
  const chain = (...rows) => {
    let before = LINE90;
    for (const r of rows) { to(before, r[4]); before = r; }
    M[before[2]] = M[N.after_mux_irq]; M[before[3]] = M[N.after_mux_irq_hi];
    M[before[1]] = 0xD9;
    before = LINE90;
    for (const r of rows) {
      const y = (r === A2 || r === A3 ? M[N.mux_a_y] : M[N.mux_b_y]) + (r === A2 || r === B2 ? 0x14 : 0x29);
      M[before[1]] = y; M[r[0]] = y + 1;
      before = r;
    }
  };
  const patch4 = () => { P.patch_ptrs_front_row2(); P.patch_ptrs_back_row2(); P.patch_ptrs_front_row3(); P.patch_ptrs_back_row3(); };
  P.mux_back_low_near = () => { patch4(); chain(A2, B2, A3, B3); };
  P.mux_front_low_near = () => { patch4(); chain(B2, A2, B3, A3); };
  P.mux_back_low_far = () => { patch4(); chain(A2, A3, B2, B3); };
  P.mux_front_low_far = () => { patch4(); chain(B2, B3, A2, A3); };
  P.mux_same_y = () => {
    P.patch_ptrs_both_row2(); P.patch_ptrs_both_row3();
    to(LINE90, 0x2E4C);
    M[0x2E9C] = 0xA7; M[0x2EA1] = 0x2E;
    M[0x2EF7] = M[N.after_mux_irq]; M[0x2EFC] = M[N.after_mux_irq_hi];
    const y = M[N.mux_a_y];
    M[0x2FC7] = y + 0x12; M[0x2E57] = y + 0x14; M[0x2E5E] = y + 0x15;
    M[0x2E77] = y + 0x27; M[0x2EB2] = y + 0x29; M[0x2EB9] = y + 0x2A;
    M[0x2ED2] = 0xD9;
  };
  // the two fighters $14 lines apart: the second row of the lower and the third of the higher in one
  P.mux_back_low_14 = () => {
    P.patch_ptrs_front_row2(); P.patch_ptrs_mixed_a(); P.patch_ptrs_back_row3();
    to(LINE90, A2[4]); to(A2, 0x2F02);
    M[0x2F2D] = 0x11; M[0x2F32] = 0x2E;
    M[B3[2]] = M[N.after_mux_irq]; M[B3[3]] = M[N.after_mux_irq_hi];
    const y = M[N.mux_a_y], z = M[N.mux_b_y] + 0x29;
    M[LINE90[1]] = y + 0x14; M[A2[0]] = y + 0x15;
    M[A2[1]] = y + 0x28; M[0x2F0D] = y + 0x29; M[0x2F18] = y + 0x2A;
    M[0x2F28] = z; M[B3[0]] = z + 1;
    M[B3[1]] = 0xD9;
  };
  P.mux_front_low_14 = () => {
    P.patch_ptrs_back_row2(); P.patch_ptrs_mixed_b(); P.patch_ptrs_front_row3();
    to(LINE90, B2[4]); to(B2, 0x2F59);
    M[0x2F84] = 0x9C; M[0x2F89] = 0x2D;
    M[A3[2]] = M[N.after_mux_irq]; M[A3[3]] = M[N.after_mux_irq_hi];
    const y = M[N.mux_b_y], z = M[N.mux_a_y] + 0x29;
    M[LINE90[1]] = y + 0x14; M[B2[0]] = y + 0x15;
    M[B2[1]] = y + 0x28; M[0x2F64] = y + 0x29; M[0x2F6F] = y + 0x2A;
    M[0x2F7F] = z; M[A3[0]] = z + 1;
    M[A3[1]] = 0xD9;
  };
  // the first row: pointers, lines, colours, and each fighter's three sprites side by side
  P.mux_set_row1 = speechWindow => {
    const a = M[N.mux_a_fighter], b = M[N.mux_b_fighter];
    speechWindow();
    for (let i = 0; i < 3; i++) M[PTR + i] = M[N.fighter_ptr_r1c1 + 2 * i + a];
    for (let i = 0; i < 3; i++) M[PTR + 3 + i] = M[N.fighter_ptr_r1c1 + 2 * i + b];
    speechWindow();
    setY(B, M[N.mux_b_y]); setY(A, M[N.mux_a_y]);
    for (const s of A) vic(0x27 + s, M[N.fighter_colour + a]);
    for (const s of B) vic(0x27 + s, M[N.fighter_colour + b]);
    // three across from x; how many of them are past 255, as an index into the bits for $D010
    const across = (sprites, x, far) => {
      vic(2 * sprites[0], x);
      if (x + 0x18 > 255) far = 2;
      x = (x + 0x18) & 255; vic(2 * sprites[1], x);
      if (x + 0x18 > 255) far = 3;
      vic(2 * sprites[2], (x + 0x18) & 255);
      return far;
    };
    speechWindow();
    const fa = across(A, M[N.mux_a_x], M[N.mux_a_xhi]);
    vic(0x10, (io.vicRead(0x10) & 0xC0) | M[N.xmsb_bits_spr012 + fa]);
    speechWindow();
    const fb = across(B, M[N.mux_b_x], M[N.mux_b_xhi]);
    vic(0x10, io.vicRead(0x10) | M[N.xmsb_bits_spr345 + fb]);
  };
  // the handlers by the address the game puts in its vector
  P.IRQS = { 0x2D62: 'irq_spr012_row2', 0x2D9C: 'irq_spr012_row3', 0x2DD6: 'irq_spr345_row2', 0x2E11: 'irq_spr345_row3',
    0x2E4C: 'irq_all_row2', 0x2EA7: 'irq_all_row3', 0x2F02: 'irq_spr345_row2_spr012_row3', 0x2F59: 'irq_spr012_row2_spr345_row3',
    0x2FB0: 'irq_line90_bitmap', 0x2FFF: 'irq_shadow_spr012', 0x3039: 'irq_row4_back', 0x3073: 'irq_row4_both',
    0x30C5: 'irq_row4_none', 0x30E5: 'irq_frame_end', 0x31F2: 'irq_frame_top', 0x2FF2: 'nmi_bg_yellow' };
};
})(typeof window !== 'undefined' ? window : globalThis);
